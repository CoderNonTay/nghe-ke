import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError, ApplyReferralBodySchema, BUSINESS_RULES } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK, vnDateOf } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { WalletService } from "../wallet/wallet.service.js";

const MAX_REFERRAL_CYCLE_DEPTH = 20;
const RETRYABLE_PG_LOCK_CODES = new Set(["40P01", "40001"]);

function readPgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export interface ReferralRewardResult {
  rewarded: boolean;
  inviteeRewarded: boolean;
  inviterRewarded: boolean;
}

function vnMonthStartUtc(now: Date): Date {
  return new Date(`${vnDateOf(now).slice(0, 7)}-01T00:00:00+07:00`);
}

/**
 * Service mời bạn nhận Đốm Lửa (docs/06 mục 5.3 & docs/15 S5-06).
 * - Chỉ nhận mã trong 7 ngày đầu kể từ `users.created_at`, cấm tự nhập và cấm vòng tròn A↔B.
 * - Thưởng chỉ kích hoạt sau khi người được mời xác thực SĐT và mở khóa truyện đầu tiên;
 *   người mời tối đa 10 lượt thưởng mỗi tháng theo giờ Việt Nam.
 */
@Injectable()
export class ReferralsService {
  private readonly clock: Clock;
  private readonly logger = new Logger(ReferralsService.name);

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(WalletService) private readonly walletService: WalletService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  /**
   * Cấp thưởng mời bạn (+40 Đốm Lửa) trong giao dịch hậu-commit độc lập (TECH-P0-02):
   * - Tách khỏi transaction mở khóa / xác thực SĐT để cắt hoàn toàn AB-BA deadlock `40P01`.
   * - Tự thử lại 1 lần nếu gặp `40P01` (deadlock_detected) hoặc `40001` (serialization_failure).
   * - Best-effort: bắt mọi lỗi để không bao giờ làm hỏng phản hồi của giao dịch chính đã commit.
   */
  async tryGrantReferralRewardAfterCommit(inviteeId: string): Promise<ReferralRewardResult> {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await this.db.transaction((tx) => this.tryGrantReferralReward(tx, inviteeId));
      } catch (err) {
        const pgCode = readPgErrorCode(err);
        if (pgCode && RETRYABLE_PG_LOCK_CODES.has(pgCode) && attempt < maxAttempts) {
          continue;
        }
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Thưởng mời bạn hậu-commit không thành công (best-effort, attempt=${attempt}): ${msg}`,
        );
        return { rewarded: false, inviteeRewarded: false, inviterRewarded: false };
      }
    }
    return { rewarded: false, inviteeRewarded: false, inviterRewarded: false };
  }

  async applyReferralCode(inviteeId: string, rawBody: unknown): Promise<{ ok: true }> {
    const input = ApplyReferralBodySchema.parse(rawBody);
    const normalizedCode = input.referral_code.toUpperCase();
    const now = this.clock.now();
    const nowIso = now.toISOString();
    const windowMs = BUSINESS_RULES.REFERRAL_CODE_WINDOW_DAYS * 24 * 60 * 60 * 1000;

    return this.db.transaction(async (tx) => {
      const inviterLookup = await tx.query<{ id: string }>(
        `SELECT id
           FROM users
          WHERE UPPER(referral_code) = $1::varchar
            AND status = 'ACTIVE'
          LIMIT 1`,
        [normalizedCode],
      );
      const inviterCandidate = inviterLookup.rows[0];
      if (!inviterCandidate) {
        throw new AppError("VALIDATION_FAILED", "Mã giới thiệu không tồn tại hoặc không còn hiệu lực.");
      }

      if (inviterCandidate.id.toLowerCase() === inviteeId.toLowerCase()) {
        throw new AppError("VALIDATION_FAILED", "Bạn không thể tự nhập mã giới thiệu của chính mình.");
      }

      // Khóa cả 2 dòng người dùng theo thứ tự UUID tăng dần để tránh deadlock và chống race tạo vòng tròn A↔B.
      const pairIds = [inviteeId.toLowerCase(), inviterCandidate.id.toLowerCase()].sort();
      const lockedUsers = await tx.query<{
        id: string;
        status: string;
        referral_code: string;
        referred_by: string | null;
        created_at: string | Date;
      }>(
        `SELECT id, status, referral_code, referred_by, created_at
           FROM users
          WHERE id IN ($1::uuid, $2::uuid)
          ORDER BY id ASC
            FOR UPDATE`,
        pairIds,
      );

      const invitee = lockedUsers.rows.find((u) => u.id.toLowerCase() === inviteeId.toLowerCase());
      const inviter = lockedUsers.rows.find(
        (u) => u.id.toLowerCase() === inviterCandidate.id.toLowerCase(),
      );

      if (invitee?.status !== "ACTIVE") {
        throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
      }
      if (inviter?.status !== "ACTIVE") {
        throw new AppError("VALIDATION_FAILED", "Mã giới thiệu không tồn tại hoặc không còn hiệu lực.");
      }

      const createdAtMs = new Date(invitee.created_at).getTime();
      if (now.getTime() - createdAtMs > windowMs) {
        throw new AppError(
          "VALIDATION_FAILED",
          `Chỉ có thể nhập mã giới thiệu trong vòng ${BUSINESS_RULES.REFERRAL_CODE_WINDOW_DAYS} ngày kể từ khi tạo tài khoản.`,
        );
      }

      if (invitee.referral_code.toUpperCase() === normalizedCode || inviter.id === invitee.id) {
        throw new AppError("VALIDATION_FAILED", "Bạn không thể tự nhập mã giới thiệu của chính mình.");
      }

      const existingRefRes = await tx.query<{ ok: number }>(
        `SELECT 1 AS ok
           FROM referrals
          WHERE invitee_id = $1::uuid
          LIMIT 1`,
        [invitee.id],
      );
      if (invitee.referred_by !== null || existingRefRes.rows.length > 0) {
        throw new AppError("VALIDATION_FAILED", "Tài khoản này đã áp dụng mã giới thiệu trước đó.");
      }

      const reverseRefRes = await tx.query<{ ok: number }>(
        `SELECT 1 AS ok
           FROM referrals
          WHERE invitee_id = $1::uuid
            AND inviter_id = $2::uuid
          LIMIT 1`,
        [inviter.id, invitee.id],
      );
      if (
        inviter.referred_by?.toLowerCase() === invitee.id.toLowerCase() ||
        reverseRefRes.rows.length > 0
      ) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Không thể tạo chuỗi giới thiệu vòng tròn giữa các tài khoản.",
        );
      }

      // Chặn vòng tròn nhiều tầng A → B → C → A bằng cách đi ngược chuỗi `referred_by` tối đa 20 bước.
      const targetInviteeId = invitee.id.toLowerCase();
      let ancestorId = inviter.referred_by?.toLowerCase() ?? null;
      const visited = new Set<string>([inviter.id.toLowerCase()]);
      for (let step = 0; step < MAX_REFERRAL_CYCLE_DEPTH && ancestorId !== null; step += 1) {
        if (ancestorId === targetInviteeId) {
          throw new AppError(
            "VALIDATION_FAILED",
            "Không thể tạo chuỗi giới thiệu vòng tròn giữa các tài khoản.",
          );
        }
        if (visited.has(ancestorId)) {
          break;
        }
        visited.add(ancestorId);
        const parentRes = await tx.query<{ referred_by: string | null }>(
          `SELECT referred_by
             FROM users
            WHERE id = $1::uuid
            LIMIT 1`,
          [ancestorId],
        );
        ancestorId = parentRes.rows[0]?.referred_by?.toLowerCase() ?? null;
      }
      if (ancestorId !== null) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Chuỗi giới thiệu vượt quá độ sâu cho phép để kiểm tra vòng tròn.",
        );
      }

      await tx.query(
        `INSERT INTO referrals (invitee_id, inviter_id, rewarded_at, created_at)
         VALUES ($1::uuid, $2::uuid, NULL, $3::timestamptz)`,
        [invitee.id, inviter.id, nowIso],
      );

      await tx.query(
        `UPDATE users
            SET referred_by = $2::uuid
          WHERE id = $1::uuid`,
        [invitee.id, inviter.id],
      );

      return { ok: true };
    });
  }

  /**
   * Kiểm tra và cấp thưởng mời bạn (+40 Đốm Lửa) bên trong giao dịch (`tx`) cuối luồng mở khóa truyện.
   * Thứ tự khóa chuẩn hóa chống AB-BA deadlock với `AccountDeletionService`:
   *   1. Đọc nhanh `inviter_id` từ `referrals` (chưa khóa).
   *   2. Khóa 2 dòng `wallets` theo `ORDER BY user_id ASC FOR UPDATE`.
   *   3. Khóa 2 dòng `users` theo `ORDER BY id ASC FOR UPDATE`.
   *   4. Khóa dòng `referrals ... FOR UPDATE`, kiểm điều kiện và gọi `walletService.apply`.
   */
  async tryGrantReferralReward(tx: SqlExecutor, inviteeId: string): Promise<ReferralRewardResult> {
    const now = this.clock.now();
    const nowIso = now.toISOString();
    const monthStartIso = vnMonthStartUtc(now).toISOString();

    const peekRes = await tx.query<{ invitee_id: string; inviter_id: string }>(
      `SELECT invitee_id, inviter_id
         FROM referrals
        WHERE invitee_id = $1::uuid
          AND rewarded_at IS NULL
        LIMIT 1`,
      [inviteeId],
    );
    const peek = peekRes.rows[0];
    if (!peek) {
      return { rewarded: false, inviteeRewarded: false, inviterRewarded: false };
    }

    const pairIds = [peek.invitee_id.toLowerCase(), peek.inviter_id.toLowerCase()].sort();

    await tx.query<{ user_id: string }>(
      `SELECT user_id
         FROM wallets
        WHERE user_id IN ($1::uuid, $2::uuid)
        ORDER BY user_id ASC
          FOR UPDATE`,
      pairIds,
    );

    const lockedUsersRes = await tx.query<{
      id: string;
      status: string;
      phone_verified_at: string | Date | null;
    }>(
      `SELECT id, status, phone_verified_at
         FROM users
        WHERE id IN ($1::uuid, $2::uuid)
        ORDER BY id ASC
          FOR UPDATE`,
      pairIds,
    );

    const refRes = await tx.query<{ invitee_id: string; inviter_id: string }>(
      `SELECT invitee_id, inviter_id
         FROM referrals
        WHERE invitee_id = $1::uuid
          AND rewarded_at IS NULL
          FOR UPDATE`,
      [inviteeId],
    );
    const referral = refRes.rows[0];
    if (!referral) {
      return { rewarded: false, inviteeRewarded: false, inviterRewarded: false };
    }

    const invitee = lockedUsersRes.rows.find(
      (u) => u.id.toLowerCase() === referral.invitee_id.toLowerCase(),
    );
    if (invitee?.status !== "ACTIVE" || invitee.phone_verified_at === null) {
      return { rewarded: false, inviteeRewarded: false, inviterRewarded: false };
    }

    const unlockRes = await tx.query<{ ok: number }>(
      `SELECT 1 AS ok
         FROM story_unlocks
        WHERE user_id = $1::uuid
        LIMIT 1`,
      [referral.invitee_id],
    );
    if (unlockRes.rows.length === 0) {
      return { rewarded: false, inviteeRewarded: false, inviterRewarded: false };
    }

    const inviter = lockedUsersRes.rows.find(
      (u) => u.id.toLowerCase() === referral.inviter_id.toLowerCase(),
    );

    let inviterEligible = false;
    if (inviter && inviter.status === "ACTIVE") {
      const monthlyCountRes = await tx.query<{ cnt: number | string }>(
        `SELECT count(*)::int AS cnt
           FROM referrals
          WHERE inviter_id = $1::uuid
            AND rewarded_at IS NOT NULL
            AND rewarded_at >= $2::timestamptz`,
        [referral.inviter_id, monthStartIso],
      );
      const monthlyCount = Number(monthlyCountRes.rows[0]?.cnt ?? 0);
      inviterEligible = monthlyCount < BUSINESS_RULES.REFERRAL_MONTHLY_INVITE_LIMIT;
    }

    await this.walletService.apply(tx, {
      userId: referral.invitee_id,
      currency: "DOM_LUA",
      delta: BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA,
      txType: "REFERRAL_REWARD",
      refType: "REFERRAL",
      refId: referral.invitee_id,
      idempotencyKey: `referral:${referral.invitee_id}:invitee`,
    });

    if (inviterEligible) {
      await this.walletService.apply(tx, {
        userId: referral.inviter_id,
        currency: "DOM_LUA",
        delta: BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA,
        txType: "REFERRAL_REWARD",
        refType: "REFERRAL",
        refId: referral.invitee_id,
        idempotencyKey: `referral:${referral.invitee_id}:inviter`,
      });
    }

    await tx.query(
      `UPDATE referrals
          SET rewarded_at = $2::timestamptz
        WHERE invitee_id = $1::uuid`,
      [referral.invitee_id, nowIso],
    );

    return {
      rewarded: true,
      inviteeRewarded: true,
      inviterRewarded: inviterEligible,
    };
  }
}
