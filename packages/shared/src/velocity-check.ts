import { BUSINESS_RULES } from "./business-rules.js";
import { haversineDistanceM } from "./fuzzy-pinning.js";

export type LocationVerificationFailure =
  | "MOCK_LOCATION_DETECTED"
  | "LOW_GPS_ACCURACY"
  | "VELOCITY_EXCEEDED"
  | "OUTSIDE_UNLOCK_RADIUS";

export interface GpsSignalInput {
  lat: number;
  lng: number;
  accuracyM: number;
  isMocked?: boolean;
  checkedAt: Date;
}

export interface PreviousCheckin {
  lat: number;
  lng: number;
  checkedAt: Date;
}

/**
 * Kiểm tra tính hợp lệ của tín hiệu GPS và vận tốc di chuyển so với lần quét gần nhất (PRD Mục 1.3):
 * - Từ chối vị trí giả lập hoặc sai số > 100 m.
 * - Nếu cách lần quét trước > 5 km và vận tốc suy ra > 150 km/h → từ chối;
 *   ngoại lệ: cách nhau >= 2 giờ thì cho phép tới 900 km/h (đi máy bay).
 */
export function verifyGpsSignalAndVelocity(
  current: GpsSignalInput,
  previous?: PreviousCheckin | null,
): { ok: true } | { ok: false; reason: LocationVerificationFailure; impliedSpeedKmh?: number } {
  if (current.isMocked) {
    return { ok: false, reason: "MOCK_LOCATION_DETECTED" };
  }

  if (
    !Number.isFinite(current.accuracyM) ||
    current.accuracyM < 0 ||
    current.accuracyM > BUSINESS_RULES.GPS_MAX_ACCEPTED_ACCURACY_M
  ) {
    return { ok: false, reason: "LOW_GPS_ACCURACY" };
  }

  if (!previous) {
    return { ok: true };
  }

  const distKm =
    haversineDistanceM(previous.lat, previous.lng, current.lat, current.lng) / 1000;
  if (distKm <= BUSINESS_RULES.VELOCITY_CHECK_MIN_DISTANCE_KM) {
    return { ok: true };
  }

  const elapsedMs = Math.max(1_000, current.checkedAt.getTime() - previous.checkedAt.getTime());
  const elapsedHours = elapsedMs / 3_600_000;
  const impliedSpeedKmh = distKm / elapsedHours;

  const maxAllowedKmh =
    elapsedHours >= BUSINESS_RULES.VELOCITY_FLIGHT_MIN_ELAPSED_HOURS
      ? BUSINESS_RULES.VELOCITY_MAX_FLIGHT_KMH
      : BUSINESS_RULES.VELOCITY_MAX_GROUND_KMH;

  if (impliedSpeedKmh > maxAllowedKmh) {
    return { ok: false, reason: "VELOCITY_EXCEEDED", impliedSpeedKmh };
  }

  return { ok: true };
}

/**
 * Kiểm tra người dùng có đứng trong vùng mở khóa GPS (đã cộng bù sai số +30 m) hay không.
 */
export function isWithinGpsUnlockZone(params: {
  userLat: number;
  userLng: number;
  storyDisplayLat: number;
  storyDisplayLng: number;
  unlockRadiusM: number;
}): { withinZone: boolean; distanceM: number; effectiveRadiusM: number } {
  const distanceM = haversineDistanceM(
    params.userLat,
    params.userLng,
    params.storyDisplayLat,
    params.storyDisplayLng,
  );
  const effectiveRadiusM = params.unlockRadiusM + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M;
  return {
    withinZone: distanceM <= effectiveRadiusM,
    distanceM,
    effectiveRadiusM,
  };
}
