import { Inject, Injectable } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  ScanNearbyBodySchema,
  type ScanNearbyResponse,
  ScanNearbyResponseSchema,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";
import {
  countFieldUnlocksToday,
  LocationTrustService,
  lockUserWallet,
} from "./location-trust.service.js";

export type ScanNearbyOutput = ScanNearbyResponse;

// Trần trên cột `stories.unlock_radius_m` (CHECK BETWEEN 50 AND 1000) + GPS_ACCURACY_BUFFER_M = 1030 m
// làm bộ lọc thô hằng số kích hoạt chỉ mục GiST `idx_stories_display_geog` (TECH-P1-01).
const MAX_UNLOCK_RADIUS_M = Math.max(BUSINESS_RULES.FUZZY_RADIUS_MAX_M * 2, 1000);
const COARSE_SCAN_DWITHIN_M = MAX_UNLOCK_RADIUS_M + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M;

interface NearbyStoryRow {
  id: string;
  title: string;
  category: string;
  ward_display_name: string;
  place_label: string;
  unlock_radius_m: number;
  distance_m: number | string;
}

/**
 * Dịch vụ quét truyện quanh vị trí hiện tại (`POST /unlocks/scan-nearby`, docs/06 mục 4.1 & docs/15 S3-02).
 * Chỉ truy vấn tọa độ hiển thị công khai `stories.display_geog` và không trả mã ô H3 ra client.
 */
@Injectable()
export class ScanService {
  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(LocationTrustService)
    private readonly locationTrust: LocationTrustService,
  ) {}

  async scanNearby(userId: string, rawBody: unknown): Promise<ScanNearbyOutput> {
    const fix = ScanNearbyBodySchema.parse(rawBody);
    const normalizedUserId = userId.toLowerCase();

    const txResult = await this.db.transaction(async (tx) => {
      await lockUserWallet(tx, normalizedUserId);

      const trust = await this.locationTrust.evaluate(tx, normalizedUserId, fix);
      if (!trust.trusted) {
        return { ok: false as const, trust };
      }

      const usedToday = await countFieldUnlocksToday(
        tx,
        normalizedUserId,
        trust.checkedAt,
      );
      const remainingToday = Math.max(
        0,
        BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT - usedToday,
      );

      const storiesRes = await tx.query<NearbyStoryRow>(
        `SELECT s.id,
                s.title,
                s.category,
                s.ward_display_name,
                s.place_label,
                s.unlock_radius_m,
                ROUND(
                  ST_Distance(
                    s.display_geog,
                    ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography
                  )::numeric,
                  1
                )::float8 AS distance_m
           FROM stories s
           LEFT JOIN story_unlocks su
             ON su.story_id = s.id AND su.user_id = $3::uuid
          WHERE s.status = 'PUBLISHED'
            AND s.author_id <> $3::uuid
            AND su.id IS NULL
            AND NOT EXISTS (
              SELECT 1
                FROM user_blocks ub
               WHERE (ub.blocker_id = $3::uuid AND ub.blocked_id = s.author_id)
                  OR (ub.blocker_id = s.author_id AND ub.blocked_id = $3::uuid)
            )
            AND ST_DWithin(
                  s.display_geog,
                  ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography,
                  $6::int
                )
            AND ST_DWithin(
                  s.display_geog,
                  ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography,
                  s.unlock_radius_m + $4::int
                )
          ORDER BY distance_m ASC, s.id ASC
          LIMIT $5::int`,
        [
          fix.lng,
          fix.lat,
          normalizedUserId,
          BUSINESS_RULES.GPS_ACCURACY_BUFFER_M,
          BUSINESS_RULES.SCAN_NEARBY_LIMIT,
          COARSE_SCAN_DWITHIN_M,
        ],
      );

      let pioneerCellOpen = false;
      if (storiesRes.rows.length === 0) {
        const h3Res7 = latLngToCell(fix.lat, fix.lng, 7);
        const cellRes = await tx.query<{ has_story: boolean }>(
          `SELECT EXISTS (
             SELECT 1
               FROM stories
              WHERE status = 'PUBLISHED'
                AND h3_res7 = $1::varchar
           ) AS has_story`,
          [h3Res7],
        );
        pioneerCellOpen = cellRes.rows[0]?.has_story !== true;
      }

      return {
        ok: true as const,
        data: ScanNearbyResponseSchema.parse({
          stories: storiesRes.rows.map((row) => ({
            id: row.id,
            title: row.title,
            category: row.category,
            ward_display_name: row.ward_display_name,
            place_label: row.place_label,
            unlock_radius_m: Number(row.unlock_radius_m),
            distance_m: Number(row.distance_m),
          })),
          remaining_today: remainingToday,
          pioneer_cell_open: pioneerCellOpen,
        }),
      };
    });

    if (!txResult.ok) {
      throw new AppError(txResult.trust.code, txResult.trust.message);
    }

    return txResult.data;
  }
}
