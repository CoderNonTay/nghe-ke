import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  GpsUnlockBodySchema,
  type UnlockResult,
  UnlockResultSchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { ReferralsService } from "../quests/referrals.service.js";
import { IdempotencyResponseCache } from "./idempotency-cache.js";
import {
  countFieldUnlocksToday,
  LocationTrustService,
  lockUserWallet,
  vnStampDate,
} from "./location-trust.service.js";
import { StoryBodyReader, type StoryBodyViewer } from "./story-body.reader.js";

const GPS_UNLOCK_ENDPOINT = "POST /unlocks/gps";

interface CachedGpsUnlockMeta {
  readonly story_id: string;
  readonly unlock_method: UnlockResult["unlock_method"];
  readonly stamp_label: string | null;
  readonly already_unlocked: boolean;
}

interface GpsUnlockStoryRow {
  id: string;
  author_id: string;
  status: string;
  ward_display_name: string;
  unlock_radius_m: number;
  distance_m: number | string;
  within_range: boolean;
  existing_unlock_method: UnlockResult["unlock_method"] | null;
  existing_stamp_label: string | null;
  is_blocked: boolean;
}

/**
 * Mở khóa thực địa tại chỗ một câu chuyện (`POST /unlocks/gps`, docs/15 S3-02).
 * - Bộ đệm idempotency CHỈ lưu siêu dữ liệu mở khóa (~150 B, kèm `storyId` trong khóa cache),
 *   tuyệt đối KHÔNG lưu `full_body_content`, và LUÔN đọc lại toàn văn qua `StoryBodyReader` (TECH-P0-04).
 * - Thưởng mời bạn chạy hậu-commit best-effort để loại trừ AB-BA deadlock `40P01` (TECH-P0-02).
 */
@Injectable()
export class GpsUnlockService {
  private readonly idempotencyCache: IdempotencyResponseCache<CachedGpsUnlockMeta>;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(LocationTrustService)
    private readonly locationTrust: LocationTrustService,
    @Inject(StoryBodyReader) private readonly storyBodyReader: StoryBodyReader,
    @Optional() @Inject(ReferralsService) private readonly referrals?: ReferralsService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.idempotencyCache = new IdempotencyResponseCache<CachedGpsUnlockMeta>(clock ?? SYSTEM_CLOCK);
  }

  async unlockByGps(
    viewer: StoryBodyViewer,
    rawBody: unknown,
    idempotencyKey?: string,
  ): Promise<UnlockResult> {
    const input = GpsUnlockBodySchema.parse(rawBody);
    const userId = viewer.id.toLowerCase();
    const storyId = input.story_id.toLowerCase();

    const meta = await this.idempotencyCache.execute(
      userId,
      GPS_UNLOCK_ENDPOINT,
      idempotencyKey,
      async () => {
        const txResult = await this.db.transaction(async (tx) => {
          await lockUserWallet(tx, userId);

          const trust = await this.locationTrust.evaluate(tx, userId, input);
          if (!trust.trusted) {
            return { kind: "TRUST_FAILED" as const, trust };
          }

          const storyRes = await tx.query<GpsUnlockStoryRow>(
            `SELECT s.id,
                    s.author_id,
                    s.status,
                    s.ward_display_name,
                    s.unlock_radius_m,
                    ST_Distance(
                      s.display_geog,
                      ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography
                    )::float8 AS distance_m,
                    ST_DWithin(
                      s.display_geog,
                      ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography,
                      s.unlock_radius_m + $5::int
                    ) AS within_range,
                    su.unlock_method AS existing_unlock_method,
                    su.stamp_label AS existing_stamp_label,
                    EXISTS (
                      SELECT 1
                        FROM user_blocks ub
                       WHERE (ub.blocker_id = $4::uuid AND ub.blocked_id = s.author_id)
                          OR (ub.blocker_id = s.author_id AND ub.blocked_id = $4::uuid)
                    ) AS is_blocked
               FROM stories s
               LEFT JOIN story_unlocks su
                 ON su.story_id = s.id AND su.user_id = $4::uuid
              WHERE s.id = $1::uuid
              LIMIT 1`,
            [
              storyId,
              input.lng,
              input.lat,
              userId,
              BUSINESS_RULES.GPS_ACCURACY_BUFFER_M,
            ],
          );

          const row = storyRes.rows[0];
          if (row?.status !== "PUBLISHED" || row.is_blocked) {
            throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
          }

          // Chính tác giả mở truyện mình: không tạo dòng mở khóa, không tiêu hạn mức ngày.
          if (row.author_id.toLowerCase() === userId) {
            return {
              kind: "UNLOCKED" as const,
              unlock_method: "OWN" as const,
              stamp_label: null,
              already_unlocked: true,
              did_new_unlock: false,
            };
          }

          // Đã mở khóa trước đó: trả lại toàn văn ngay, không tiêu hạn mức ngày.
          if (row.existing_unlock_method !== null) {
            return {
              kind: "UNLOCKED" as const,
              unlock_method: row.existing_unlock_method,
              stamp_label: row.existing_stamp_label,
              already_unlocked: true,
              did_new_unlock: false,
            };
          }

          const requiredM =
            Number(row.unlock_radius_m) + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M;
          const distanceM = Number(row.distance_m);
          if (!row.within_range || distanceM > requiredM) {
            const roundedDistance = Math.round(distanceM);
            throw new AppError(
              "OUT_OF_RANGE",
              `Bạn còn cách vùng kể chuyện khoảng ${roundedDistance} m.`,
              {
                distance_m: roundedDistance,
                required_m: requiredM,
              },
            );
          }

          const usedToday = await countFieldUnlocksToday(tx, userId, trust.checkedAt);
          const remainingToday = Math.max(
            0,
            BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT - usedToday,
          );
          if (remainingToday <= 0) {
            throw new AppError(
              "DAILY_LIMIT_REACHED",
              `Bạn đã mở khóa miễn phí đủ ${BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT} truyện thực địa trong hôm nay. Bạn vẫn có thể mở truyện bằng Đốm Lửa hoặc quay lại vào ngày mai nhé.`,
            );
          }

          const stampLabel = `Đã thu thập thực địa tại ${row.ward_display_name} – ${vnStampDate(trust.checkedAt)}`;
          const insRes = await tx.query<{ id: string }>(
            `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, stamp_label, unlocked_at)
             VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0, $3::varchar, $4::timestamptz)
             ON CONFLICT (user_id, story_id) DO NOTHING
             RETURNING id`,
            [userId, storyId, stampLabel, trust.checkedAt.toISOString()],
          );

          if (insRes.rows.length > 0) {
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
              kind: "UNLOCKED" as const,
              unlock_method: "GPS_DIRECT" as const,
              stamp_label: stampLabel,
              already_unlocked: false,
              did_new_unlock: true,
            };
          }

          const existingRes = await tx.query<{
            unlock_method: UnlockResult["unlock_method"];
            stamp_label: string | null;
          }>(
            `SELECT unlock_method, stamp_label
               FROM story_unlocks
              WHERE user_id = $1::uuid AND story_id = $2::uuid
              LIMIT 1`,
            [userId, storyId],
          );
          return {
            kind: "UNLOCKED" as const,
            unlock_method: existingRes.rows[0]?.unlock_method ?? ("GPS_DIRECT" as const),
            stamp_label: existingRes.rows[0]?.stamp_label ?? stampLabel,
            already_unlocked: true,
            did_new_unlock: false,
          };
        });

        if (txResult.kind === "TRUST_FAILED") {
          throw new AppError(txResult.trust.code, txResult.trust.message);
        }

        // Thưởng mời bạn chạy hậu-commit trong tx riêng (best-effort + retry 40P01/40001).
        if (txResult.did_new_unlock && this.referrals) {
          await this.referrals.tryGrantReferralRewardAfterCommit(userId);
        }

        return {
          story_id: storyId,
          unlock_method: txResult.unlock_method,
          stamp_label: txResult.stamp_label,
          already_unlocked: txResult.already_unlocked,
        };
      },
      storyId,
    );

    // LUÔN gọi lại StoryBodyReader.readFor(...) kể cả khi hit cache idempotency.
    const story = await this.storyBodyReader.readFor(viewer, storyId);
    return UnlockResultSchema.parse({
      story,
      unlock_method: meta.unlock_method,
      stamp_label: meta.stamp_label,
      already_unlocked: meta.already_unlocked,
    });
  }
}
