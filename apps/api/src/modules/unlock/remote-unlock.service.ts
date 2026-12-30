import { Inject, Injectable, Optional } from "@nestjs/common";
import {
  applyWalletDelta,
  type SqlExecutor,
  WalletDbError,
} from "@nghe-ke/db";
import {
  AppError,
  RemoteUnlockBodySchema,
  type RemoteUnlockResponse,
  RemoteUnlockResponseSchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { ReferralsService } from "../quests/referrals.service.js";
import { IdempotencyResponseCache } from "./idempotency-cache.js";
import { lockUserWallet } from "./location-trust.service.js";
import { StoryBodyReader, type StoryBodyViewer } from "./story-body.reader.js";

export type RemoteUnlockOutput = RemoteUnlockResponse;

const REMOTE_UNLOCK_ENDPOINT = "POST /unlocks/remote";

interface CachedRemoteUnlockMeta {
  readonly story_id: string;
  readonly unlock_method: RemoteUnlockOutput["unlock_method"];
  readonly stamp_label: string | null;
  readonly already_unlocked: boolean;
  readonly balance: number;
}

interface RemoteUnlockStoryRow {
  id: string;
  author_id: string;
  status: string;
  price_dom_lua: number;
  is_premium: boolean;
  is_blocked: boolean;
}

/**
 * Mở khóa từ xa bằng Đốm Lửa (`POST /unlocks/remote`, docs/06a mục A7 & docs/15 S3-03).
 * - Mọi biến động số dư đi qua `applyWalletDelta` (bọc hàm `wallet_apply`).
 * - Bộ đệm idempotency CHỈ lưu siêu dữ liệu mở khóa (~150 B, kèm `storyId` trong khóa cache),
 *   tuyệt đối KHÔNG lưu `full_body_content`, và LUÔN đọc lại toàn văn qua `StoryBodyReader`
 *   để chặn truyện vừa bị `REMOVED`/`HIDDEN_PENDING_REVIEW` hoặc vừa bị chặn (TECH-P0-04).
 * - Thưởng mời bạn chạy hậu-commit best-effort để loại trừ AB-BA deadlock `40P01` (TECH-P0-02).
 */
@Injectable()
export class RemoteUnlockService {
  private readonly clock: Clock;
  private readonly idempotencyCache: IdempotencyResponseCache<CachedRemoteUnlockMeta>;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(StoryBodyReader) private readonly storyBodyReader: StoryBodyReader,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(ReferralsService) private readonly referrals?: ReferralsService,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
    this.idempotencyCache = new IdempotencyResponseCache<CachedRemoteUnlockMeta>(this.clock);
  }

  async unlockRemote(
    viewer: StoryBodyViewer,
    rawBody: unknown,
    idempotencyKey?: string,
  ): Promise<RemoteUnlockOutput> {
    const input = RemoteUnlockBodySchema.parse(rawBody);
    const userId = viewer.id.toLowerCase();
    const storyId = input.story_id.toLowerCase();

    const meta = await this.idempotencyCache.execute(
      userId,
      REMOTE_UNLOCK_ENDPOINT,
      idempotencyKey,
      async () => {
        const nowIso = this.clock.now().toISOString();

        const txResult = await this.db.transaction(async (tx) => {
          // Bước 0: Luôn khóa dòng ví FOR UPDATE + kiểm user ACTIVE (kể cả khi price_dom_lua === 0).
          await lockUserWallet(tx, userId);

          // Bước 1: Đọc truyện + kiểm trạng thái, chặn hai chiều, cờ premium và quyền tác giả.
          const storyRes = await tx.query<RemoteUnlockStoryRow>(
            `SELECT s.id,
                    s.author_id,
                    s.status,
                    s.price_dom_lua,
                    s.is_premium,
                    EXISTS (
                      SELECT 1
                        FROM user_blocks ub
                       WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                          OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
                    ) AS is_blocked
               FROM stories s
              WHERE s.id = $1::uuid
              LIMIT 1`,
            [storyId, userId],
          );

          const storyRow = storyRes.rows[0];
          if (storyRow?.status !== "PUBLISHED" || storyRow.is_blocked) {
            throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
          }

          if (storyRow.is_premium) {
            throw new AppError(
              "VALIDATION_FAILED",
              "Truyện này không hỗ trợ mở khóa bằng Đốm Lửa.",
            );
          }

          if (storyRow.author_id.toLowerCase() === userId) {
            const balance = await this.readDomLuaBalance(tx, userId);
            return {
              unlock_method: "OWN" as const,
              stamp_label: null,
              already_unlocked: true,
              did_new_unlock: false,
              balance,
            };
          }

          const price = Number(storyRow.price_dom_lua);

          // Bước 2: Chèn dòng mở khóa trước; khóa duy nhất (user_id, story_id) tuần tự hóa bấm lặp.
          const insRes = await tx.query<{ id: string }>(
            `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
             VALUES ($1::uuid, $2::uuid, 'DOM_LUA', $3::int, $4::timestamptz)
             ON CONFLICT (user_id, story_id) DO NOTHING
             RETURNING id`,
            [userId, storyId, price, nowIso],
          );

          // Bước 3: Không chèn được dòng mới → đã mở khóa trước đó → chạy tuần tự trên tx, không gọi wallet_apply.
          if (insRes.rows.length === 0) {
            const existingRes = await tx.query<{
              unlock_method: RemoteUnlockOutput["unlock_method"];
              stamp_label: string | null;
            }>(
              `SELECT unlock_method, stamp_label
                 FROM story_unlocks
                WHERE user_id = $1::uuid AND story_id = $2::uuid
                LIMIT 1`,
              [userId, storyId],
            );
            const balance = await this.readDomLuaBalance(tx, userId);
            return {
              unlock_method: existingRes.rows[0]?.unlock_method ?? ("DOM_LUA" as const),
              stamp_label: existingRes.rows[0]?.stamp_label ?? null,
              already_unlocked: true,
              did_new_unlock: false,
              balance,
            };
          }

          // Bước 4: Khóa chống trùng dựng ở TypeScript; lỗi thiếu điểm sẽ rollback cả dòng story_unlocks.
          let balance: number;
          if (price > 0) {
            const idempotencyLedgerKey = `unlock:${userId}:${storyId}`;
            try {
              balance = await applyWalletDelta(tx, {
                userId,
                currency: "DOM_LUA",
                delta: -price,
                txType: "UNLOCK_SPEND",
                referenceType: "STORY",
                referenceId: storyId,
                idempotencyKey: idempotencyLedgerKey,
              });
            } catch (err) {
              if (err instanceof WalletDbError) {
                if (err.code === "INSUFFICIENT_BALANCE") {
                  throw new AppError(
                    "INSUFFICIENT_BALANCE",
                    "Bạn chưa đủ Đốm Lửa để mở truyện này.",
                    { required: price },
                  );
                }
                if (err.code === "WALLET_NOT_FOUND") {
                  throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ.");
                }
              }
              throw err;
            }
          } else {
            balance = await this.readDomLuaBalance(tx, userId);
          }

          // Bước 5: Tăng bộ đếm lượt mở khóa và xác nhận truyện vẫn đang PUBLISHED (rollback hoàn Đốm Lửa nếu bị gỡ giữa chừng).
          const bumpRes = await tx.query<{ id: string }>(
            `UPDATE stories
                SET unlock_count = unlock_count + 1
              WHERE id = $1::uuid
                AND status = 'PUBLISHED'
             RETURNING id`,
            [storyId],
          );
          if (bumpRes.rows.length === 0) {
            throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
          }

          return {
            unlock_method: "DOM_LUA" as const,
            stamp_label: null,
            already_unlocked: false,
            did_new_unlock: true,
            balance,
          };
        });

        // Bước 6 (TECH-P0-02): Thưởng mời bạn chạy hậu-commit trong tx riêng (best-effort + retry 40P01/40001).
        let finalBalance = txResult.balance;
        if (txResult.did_new_unlock && this.referrals) {
          const referralReward = await this.referrals.tryGrantReferralRewardAfterCommit(userId);
          if (referralReward.inviteeRewarded) {
            try {
              finalBalance = await this.readDomLuaBalance(this.db, userId);
            } catch {
              // Giữ số dư đã commit nếu lần đọc cập nhật tạm thời lỗi.
            }
          }
        }

        return {
          story_id: storyId,
          unlock_method: txResult.unlock_method,
          stamp_label: txResult.stamp_label,
          already_unlocked: txResult.already_unlocked,
          balance: finalBalance,
        };
      },
      storyId,
    );

    // Bước 7 (TECH-P0-04): LUÔN gọi lại StoryBodyReader.readFor(...) kể cả khi hit cache idempotency.
    const story = await this.storyBodyReader.readFor(viewer, storyId);
    return RemoteUnlockResponseSchema.parse({
      story,
      unlock_method: meta.unlock_method,
      stamp_label: meta.stamp_label,
      already_unlocked: meta.already_unlocked,
      balance: meta.balance,
    });
  }

  private async readDomLuaBalance(
    tx: SqlExecutor,
    userId: string,
  ): Promise<number> {
    const res = await tx.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ.");
    }
    return Number(row.dom_lua_balance);
  }
}
