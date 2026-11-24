import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  type GpsFix,
  GpsFixSchema,
  type UnlockResult,
  UnlockResultSchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK, vnDateOf, vnDayStartUtc } from "../../common/clock.js";
import { CLOCK_TOKEN } from "../../common/db.tokens.js";

export type GpsFixInput = GpsFix;
export const GpsFixInputSchema = GpsFixSchema;
export const UnlockResultGuardSchema = UnlockResultSchema;
export type UnlockResultOutput = UnlockResult;

export const LOCATION_NOT_TRUSTED_MESSAGE =
  "Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa.";
export const GPS_ACCURACY_TOO_LOW_MESSAGE =
  "Tín hiệu định vị đang yếu. Bạn thử ra chỗ thoáng hơn nhé.";

export type VelocityEvaluation =
  | { ok: true }
  | { ok: false; reason: "VELOCITY"; speedKmh?: number };

export type LocationTrustResult =
  | { trusted: true; checkedAt: Date }
  | {
      trusted: false;
      code: "LOCATION_NOT_TRUSTED" | "GPS_ACCURACY_TOO_LOW";
      message: string;
    };

interface PreviousCheckinRow {
  dist_km: number | string;
  hours: number | string;
}

/**
 * Định dạng ngày đóng dấu mộc thực địa theo múi giờ Việt Nam (dd/mm/yyyy — docs/15 mục 2.7 & S3-02).
 */
export function vnStampDate(d: Date): string {
  const parts = vnDateOf(d).split("-");
  const year = parts[0] ?? "";
  const month = parts[1] ?? "";
  const day = parts[2] ?? "";
  return `${day}/${month}/${year}`;
}

/**
 * Kiểm tra vận tốc thuần theo docs/15 S3-02 & PRD mục 1.3:
 * - Khoảng cách <= 5 km → luôn đạt.
 * - Thời gian chênh lệch <= 0 → từ chối.
 * - Ngưỡng 150 km/h (mặt đất); nếu cách nhau >= 2 giờ → ngưỡng 900 km/h (máy bay).
 */
export function evaluateVelocity(
  distKm: number,
  hours: number,
): VelocityEvaluation {
  if (distKm <= BUSINESS_RULES.VELOCITY_CHECK_MIN_DISTANCE_KM) {
    return { ok: true };
  }
  if (!(hours > 0)) {
    return { ok: false, reason: "VELOCITY" };
  }
  const limit =
    hours >= BUSINESS_RULES.VELOCITY_FLIGHT_MIN_ELAPSED_HOURS
      ? BUSINESS_RULES.VELOCITY_MAX_FLIGHT_KMH
      : BUSINESS_RULES.VELOCITY_MAX_GROUND_KMH;
  const speed = distKm / hours;
  return speed > limit
    ? { ok: false, reason: "VELOCITY", speedKmh: Math.round(speed) }
    : { ok: true };
}

/**
 * Khóa dòng ví làm mutex tuần tự hóa mọi thao tác có hạn mức ngày / vị trí của một người dùng
 * (docs/15 mục 2.6 & S3-02). Khóa `wallets` trước rồi JOIN `users` (`FOR UPDATE OF u`) để đồng nhất
 * thứ tự khóa với `AccountDeletionService` và chặn ghi dữ liệu "ma" khi tài khoản không còn `ACTIVE`.
 */
export async function lockUserWallet(
  tx: SqlExecutor,
  userId: string,
): Promise<void> {
  const res = await tx.query<{ status: string }>(
    `WITH locked_wallet AS MATERIALIZED (
       SELECT user_id
         FROM wallets
        WHERE user_id = $1::uuid
          FOR UPDATE
     )
     SELECT u.status
       FROM locked_wallet w
       JOIN users u ON u.id = w.user_id
        FOR UPDATE OF u`,
    [userId],
  );
  const row = res.rows[0];
  if (!row) {
    throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ.");
  }
  if (row.status !== "ACTIVE") {
    throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
  }
}

/** Đếm số lượt mở khóa thực địa (GPS_DIRECT + WALK_BY_POCKET) từ 00:00 giờ Việt Nam. */
export async function countFieldUnlocksToday(
  tx: SqlExecutor,
  userId: string,
  now: Date,
): Promise<number> {
  const dayStartIso = vnDayStartUtc(now).toISOString();
  const res = await tx.query<{ n: number }>(
    `SELECT count(*)::int AS n
       FROM story_unlocks
      WHERE user_id = $1::uuid
        AND unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')
        AND unlocked_at >= $2::timestamptz`,
    [userId, dayStartIso],
  );
  return Number(res.rows[0]?.n ?? 0);
}

/**
 * Đánh giá độ tin cậy của tín hiệu GPS & cập nhật dòng duy nhất `user_last_checkins`
 * (AGENTS.md Quy tắc 5 & docs/15 S3-02).
 * Trả `{ trusted: false }` thay vì ném lỗi trực tiếp để caller commit mức tăng `spoof_flag_count`
 * trước khi trả mã lỗi 409/422 về cho client.
 */
@Injectable()
export class LocationTrustService {
  private readonly clock: Clock;

  constructor(@Optional() @Inject(CLOCK_TOKEN) clock?: Clock) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async evaluate(
    tx: SqlExecutor,
    userId: string,
    fix: GpsFixInput,
  ): Promise<LocationTrustResult> {
    if (fix.is_mock) {
      return {
        trusted: false,
        code: "LOCATION_NOT_TRUSTED",
        message: LOCATION_NOT_TRUSTED_MESSAGE,
      };
    }

    if (
      !Number.isFinite(fix.accuracy_m) ||
      fix.accuracy_m < 0 ||
      fix.accuracy_m > BUSINESS_RULES.GPS_MAX_ACCEPTED_ACCURACY_M
    ) {
      return {
        trusted: false,
        code: "GPS_ACCURACY_TOO_LOW",
        message: GPS_ACCURACY_TOO_LOW_MESSAGE,
      };
    }

    const now = this.clock.now();
    const nowIso = now.toISOString();

    const prevRes = await tx.query<PreviousCheckinRow>(
      `SELECT ST_Distance(
                last_geog,
                ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography
              ) / 1000.0 AS dist_km,
              EXTRACT(EPOCH FROM ($4::timestamptz - last_checked_at)) / 3600.0 AS hours
         FROM user_last_checkins
        WHERE user_id = $1::uuid
          FOR UPDATE`,
      [userId, fix.lng, fix.lat, nowIso],
    );

    const prev = prevRes.rows[0];
    if (prev) {
      const verdict = evaluateVelocity(Number(prev.dist_km), Number(prev.hours));
      if (!verdict.ok) {
        // Tăng cờ cảnh báo nhưng TUYỆT ĐỐI giữ nguyên vị trí hợp lệ trước đó.
        await tx.query(
          `UPDATE user_last_checkins
              SET spoof_flag_count = spoof_flag_count + 1
            WHERE user_id = $1::uuid`,
          [userId],
        );
        return {
          trusted: false,
          code: "LOCATION_NOT_TRUSTED",
          message: LOCATION_NOT_TRUSTED_MESSAGE,
        };
      }
    }

    // Luôn giữ đúng 1 dòng duy nhất cho mỗi người dùng (không lưu lịch sử di chuyển).
    await tx.query(
      `INSERT INTO user_last_checkins (user_id, last_geog, last_accuracy_m, last_checked_at)
       VALUES (
         $1::uuid,
         ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography,
         $4::int,
         $5::timestamptz
       )
       ON CONFLICT (user_id) DO UPDATE
          SET last_geog = EXCLUDED.last_geog,
              last_accuracy_m = EXCLUDED.last_accuracy_m,
              last_checked_at = EXCLUDED.last_checked_at`,
      [userId, fix.lng, fix.lat, Math.round(fix.accuracy_m), nowIso],
    );

    return { trusted: true, checkedAt: now };
  }
}
