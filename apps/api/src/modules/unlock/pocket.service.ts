import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  PocketClaimBodySchema,
  type PocketClaimResponse,
  PocketClaimResponseSchema,
  type PocketClaimSkipReason,
  type PocketIdsResponse,
  PocketIdsResponseSchema,
  type PocketPage,
  PocketPageSchema,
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_POCKET_LIMIT = 20;
const MAX_POCKET_LIMIT = 50;
const ANONYMOUS_AUTHOR_NAME = "Người kể ẩn danh";
const POCKET_CLAIM_ENDPOINT = "POST /unlocks/pocket-claim";

export type { PocketClaimSkipReason };
export type PocketClaimOutput = PocketClaimResponse;
export type PocketPageOutput = PocketPage;
export type PocketIdsOutput = PocketIdsResponse;

interface ClaimCandidateRow {
  id: string;
  author_id: string;
  status: string;
  distance_m: number | string;
  within_range: boolean;
  is_unlocked: boolean;
  is_blocked: boolean;
}

interface PocketRow {
  unlock_id: string;
  unlock_method: string;
  stamp_label: string | null;
  unlocked_at: string | Date;
  unlocked_at_cursor: string;
  story_id: string;
  slug: string;
  title: string;
  category: string;
  origin_declaration: string;
  place_label: string;
  ward_display_name: string;
  province_code: string;
  word_count: number;
  author_display_name: string;
}

interface DecodedPocketCursor {
  unlockedAt: string;
  id: string;
}

function encodePocketCursor(unlockedAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ u: unlockedAt, i: id }), "utf8").toString(
    "base64url",
  );
}

function decodePocketCursor(rawCursor: string): DecodedPocketCursor {
  const trimmed = rawCursor.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError(
      "VALIDATION_FAILED",
      "Con trỏ phân trang (cursor) không hợp lệ.",
    );
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(trimmed, "base64url").toString("utf8"),
    ) as { u?: unknown; i?: unknown };
    if (
      typeof parsed?.u !== "string" ||
      typeof parsed?.i !== "string" ||
      !UUID_REGEX.test(parsed.i) ||
      Number.isNaN(Date.parse(parsed.u))
    ) {
      throw new Error("invalid cursor payload");
    }
    return {
      unlockedAt: parsed.u,
      id: parsed.i.toLowerCase(),
    };
  } catch {
    throw new AppError(
      "VALIDATION_FAILED",
      "Con trỏ phân trang (cursor) không hợp lệ.",
    );
  }
}

/**
 * Dịch vụ bỏ túi thực địa (`POST /unlocks/pocket-claim`, S3-02) và Túi Ký Ức (`GET /me/pocket`, `GET /me/pocket/ids`, S3-05).
 * Không chứa toàn văn truyện và không bao giờ lộ tọa độ gốc.
 */
@Injectable()
export class PocketService {
  private readonly idempotencyCache: IdempotencyResponseCache<PocketClaimOutput>;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(LocationTrustService)
    private readonly locationTrust: LocationTrustService,
    @Optional() @Inject(ReferralsService) private readonly referrals?: ReferralsService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.idempotencyCache = new IdempotencyResponseCache<PocketClaimOutput>(clock ?? SYSTEM_CLOCK);
  }

  async claimPocket(
    userId: string,
    rawBody: unknown,
    idempotencyKey?: string,
  ): Promise<PocketClaimOutput> {
    const input = PocketClaimBodySchema.parse(rawBody);
    const normalizedUserId = userId.toLowerCase();

    return this.idempotencyCache.execute(
      normalizedUserId,
      POCKET_CLAIM_ENDPOINT,
      idempotencyKey,
      async () => {
        // Loại trùng danh sách story_ids, giữ thứ tự ban đầu.
        const uniqueStoryIds: string[] = [];
        const seen = new Set<string>();
        for (const rawId of input.story_ids) {
          const normalizedId = rawId.toLowerCase();
          if (!seen.has(normalizedId)) {
            seen.add(normalizedId);
            uniqueStoryIds.push(normalizedId);
          }
        }

        const txResult = await this.db.transaction(async (tx) => {
          await lockUserWallet(tx, normalizedUserId);

          const trust = await this.locationTrust.evaluate(
            tx,
            normalizedUserId,
            input,
          );
          if (!trust.trusted) {
            return { ok: false as const, trust };
          }

          const usedToday = await countFieldUnlocksToday(
            tx,
            normalizedUserId,
            trust.checkedAt,
          );
          const remainingBefore = Math.max(
            0,
            BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT - usedToday,
          );

          // Kiểm tra lại từng truyện ở server với vị trí hiện tại để phân loại skipped chính xác.
          const candidatesRes = await tx.query<ClaimCandidateRow>(
            `SELECT s.id,
                    s.author_id,
                    s.status,
                    ST_Distance(
                      s.display_geog,
                      ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography
                    )::float8 AS distance_m,
                    ST_DWithin(
                      s.display_geog,
                      ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography,
                      s.unlock_radius_m + $4::int
                    ) AS within_range,
                    (su.id IS NOT NULL) AS is_unlocked,
                    EXISTS (
                      SELECT 1
                        FROM user_blocks ub
                       WHERE (ub.blocker_id = $5::uuid AND ub.blocked_id = s.author_id)
                          OR (ub.blocker_id = s.author_id AND ub.blocked_id = $5::uuid)
                    ) AS is_blocked
               FROM stories s
               LEFT JOIN story_unlocks su
                 ON su.story_id = s.id AND su.user_id = $5::uuid
              WHERE s.id = ANY($1::uuid[])`,
            [
              uniqueStoryIds,
              input.lng,
              input.lat,
              BUSINESS_RULES.GPS_ACCURACY_BUFFER_M,
              normalizedUserId,
            ],
          );

          const rowById = new Map(
            candidatesRes.rows.map((r) => [r.id.toLowerCase(), r]),
          );

          const skipped: Array<{ story_id: string; reason: PocketClaimSkipReason }> =
            [];
          const eligibleCandidates: Array<{ id: string; distanceM: number }> = [];

          for (const storyId of uniqueStoryIds) {
            const row = rowById.get(storyId);
            if (row?.status !== "PUBLISHED" || row.is_blocked) {
              skipped.push({ story_id: storyId, reason: "NOT_AVAILABLE" });
              continue;
            }
            if (row.author_id.toLowerCase() === normalizedUserId || row.is_unlocked) {
              skipped.push({ story_id: storyId, reason: "ALREADY_UNLOCKED" });
              continue;
            }
            if (!row.within_range) {
              skipped.push({ story_id: storyId, reason: "OUT_OF_RANGE" });
              continue;
            }
            eligibleCandidates.push({
              id: storyId,
              distanceM: Number(row.distance_m),
            });
          }

          // Ưu tiên truyện gần nhất nếu số lượng hợp lệ vượt quá hạn mức còn lại trong ngày.
          eligibleCandidates.sort((a, b) =>
            a.distanceM !== b.distanceM
              ? a.distanceM - b.distanceM
              : a.id.localeCompare(b.id),
          );

          const claimed: string[] = [];
          if (remainingBefore > 0 && eligibleCandidates.length > 0) {
            const eligibleIds = eligibleCandidates.map((c) => c.id);
            const stampDate = vnStampDate(trust.checkedAt);
            const unlockedAtIso = trust.checkedAt.toISOString();

            const cteRes = await tx.query<{ story_id: string }>(
              `WITH eligible AS (
                 SELECT s.id, s.ward_display_name
                   FROM stories s
                  WHERE s.id = ANY($1::uuid[])
                    AND s.status = 'PUBLISHED'
                    AND s.author_id <> $6::uuid
                    AND NOT EXISTS (
                      SELECT 1
                        FROM user_blocks ub
                       WHERE (ub.blocker_id = $6::uuid AND ub.blocked_id = s.author_id)
                          OR (ub.blocker_id = s.author_id AND ub.blocked_id = $6::uuid)
                    )
                    AND ST_DWithin(
                          s.display_geog,
                          ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography,
                          s.unlock_radius_m + $4::int
                        )
                    AND NOT EXISTS (
                      SELECT 1
                        FROM story_unlocks u
                       WHERE u.user_id = $6::uuid AND u.story_id = s.id
                    )
                  ORDER BY ST_Distance(
                             s.display_geog,
                             ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography
                           ) ASC,
                           s.id ASC
                  LIMIT $5::int
               ), ins AS (
                 INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, stamp_label, unlocked_at)
                 SELECT $6::uuid,
                        e.id,
                        'WALK_BY_POCKET',
                        0,
                        'Đã thu thập thực địa tại ' || e.ward_display_name || ' – ' || $7::text,
                        $8::timestamptz
                   FROM eligible e
                 ON CONFLICT (user_id, story_id) DO NOTHING
                 RETURNING story_id
               ), bump AS (
                 UPDATE stories
                    SET unlock_count = unlock_count + 1
                  WHERE id IN (SELECT story_id FROM ins)
               )
               SELECT story_id FROM ins`,
              [
                eligibleIds,
                input.lng,
                input.lat,
                BUSINESS_RULES.GPS_ACCURACY_BUFFER_M,
                remainingBefore,
                normalizedUserId,
                stampDate,
                unlockedAtIso,
              ],
            );

            const insertedSet = new Set(
              cteRes.rows.map((r) => r.story_id.toLowerCase()),
            );
            for (const candidate of eligibleCandidates) {
              if (insertedSet.has(candidate.id)) {
                claimed.push(candidate.id);
              } else {
                skipped.push({ story_id: candidate.id, reason: "DAILY_LIMIT" });
              }
            }
          } else {
            for (const candidate of eligibleCandidates) {
              skipped.push({ story_id: candidate.id, reason: "DAILY_LIMIT" });
            }
          }

          const remainingToday = Math.max(0, remainingBefore - claimed.length);
          return {
            ok: true as const,
            data: PocketClaimResponseSchema.parse({
              claimed,
              skipped,
              remaining_today: remainingToday,
            }),
          };
        });

        if (!txResult.ok) {
          throw new AppError(txResult.trust.code, txResult.trust.message);
        }

        // Thưởng mời bạn chạy hậu-commit trong tx riêng (best-effort + retry 40P01/40001).
        if (txResult.data.claimed.length > 0 && this.referrals) {
          await this.referrals.tryGrantReferralRewardAfterCommit(normalizedUserId);
        }

        return txResult.data;
      },
    );
  }

  async listPocket(
    userId: string,
    params: { cursor?: string; limit?: number } = {},
  ): Promise<PocketPageOutput> {
    const normalizedUserId = userId.toLowerCase();
    const limit = Math.min(
      MAX_POCKET_LIMIT,
      Math.max(1, Math.trunc(params.limit ?? DEFAULT_POCKET_LIMIT)),
    );
    const decodedCursor = params.cursor
      ? decodePocketCursor(params.cursor)
      : null;

    const res = await this.db.query<PocketRow>(
      `SELECT su.id AS unlock_id,
              su.unlock_method,
              su.stamp_label,
              su.unlocked_at,
              to_char(su.unlocked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS unlocked_at_cursor,
              s.id AS story_id,
              s.slug,
              s.title,
              s.category,
              s.origin_declaration,
              s.place_label,
              s.ward_display_name,
              s.province_code,
              s.word_count,
              CASE WHEN u.status = 'DELETED' THEN $5::varchar ELSE u.display_name END AS author_display_name
         FROM story_unlocks su
         JOIN stories s ON s.id = su.story_id
         JOIN users u ON u.id = s.author_id
        WHERE su.user_id = $1::uuid
          AND s.status = 'PUBLISHED'
          AND NOT EXISTS (
            SELECT 1
              FROM user_blocks ub
             WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = s.author_id)
                OR (ub.blocker_id = s.author_id AND ub.blocked_id = $1::uuid)
          )
          AND (
            $2::timestamptz IS NULL
            OR (su.unlocked_at, su.id) < ($2::timestamptz, $3::uuid)
          )
        ORDER BY su.unlocked_at DESC, su.id DESC
        LIMIT $4::int`,
      [
        normalizedUserId,
        decodedCursor?.unlockedAt ?? null,
        decodedCursor?.id ?? null,
        limit + 1,
        ANONYMOUS_AUTHOR_NAME,
      ],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? encodePocketCursor(lastRow.unlocked_at_cursor, lastRow.unlock_id)
        : null;

    return PocketPageSchema.parse({
      items: pageRows.map((row) => ({
        story: {
          id: row.story_id,
          slug: row.slug,
          title: row.title,
          category: row.category,
          origin_declaration: row.origin_declaration,
          place_label: row.place_label,
          ward_display_name: row.ward_display_name,
          province_code: row.province_code,
          author_display_name: row.author_display_name,
          word_count: Number(row.word_count),
        },
        unlock_method: row.unlock_method,
        stamp_label: row.stamp_label,
        unlocked_at: new Date(row.unlocked_at).toISOString(),
      })),
      next_cursor: nextCursor,
    });
  }

  async listPocketIds(userId: string): Promise<PocketIdsOutput> {
    const normalizedUserId = userId.toLowerCase();
    const res = await this.db.query<{ story_id: string }>(
      `SELECT su.story_id
         FROM story_unlocks su
         JOIN stories s ON s.id = su.story_id
        WHERE su.user_id = $1::uuid
          AND s.status = 'PUBLISHED'
          AND NOT EXISTS (
            SELECT 1
              FROM user_blocks ub
             WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = s.author_id)
                OR (ub.blocker_id = s.author_id AND ub.blocked_id = $1::uuid)
          )
        ORDER BY su.unlocked_at DESC, su.id DESC`,
      [normalizedUserId],
    );

    return PocketIdsResponseSchema.parse({
      ids: res.rows.map((r) => r.story_id),
    });
  }
}
