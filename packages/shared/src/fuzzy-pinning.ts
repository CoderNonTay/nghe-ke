import { BUSINESS_RULES } from "./business-rules.js";
import type { LocationType } from "./schemas.js";

const EARTH_RADIUS_M = 6_371_008.8;

export interface FuzzyPinResult {
  displayLat: number;
  displayLng: number;
  unlockRadiusM: number;
  appliedOffsetM: number;
}

/**
 * Khoảng cách Haversine tính bằng mét giữa hai tọa độ WGS84.
 */
export function haversineDistanceM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

function secureUniform01(): number {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  return (arr[0] ?? 0) / 0x1_0000_0000;
}

/**
 * Tính tọa độ hiển thị công khai và bán kính mở khóa (PRD Mục 1.2):
 * - PUBLIC_LANDMARK: giữ nguyên tọa độ địa danh công cộng; bán kính 100 m (phường) hoặc 300 m (xã/đặc khu).
 * - FUZZY_ZONE: dịch tâm ngẫu nhiên MỘT LẦN DUY NHẤT trong [80 m, min(200 m, radius - 50 m)]
 *   để tọa độ gốc luôn nằm trọn bên trong vòng tròn hiển thị và không bao giờ lộ ra API.
 */
export function computeDisplayLocation(params: {
  rawLat: number;
  rawLng: number;
  locationType: LocationType;
  isWardUrban?: boolean;
  requestedFuzzyRadiusM?: number;
}): FuzzyPinResult {
  const {
    rawLat,
    rawLng,
    locationType,
    isWardUrban = true,
    requestedFuzzyRadiusM = BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
  } = params;

  if (locationType === "PUBLIC_LANDMARK") {
    return {
      displayLat: rawLat,
      displayLng: rawLng,
      unlockRadiusM: isWardUrban
        ? BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M
        : BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
      appliedOffsetM: 0,
    };
  }

  const unlockRadiusM = Math.min(
    BUSINESS_RULES.FUZZY_RADIUS_MAX_M,
    Math.max(BUSINESS_RULES.FUZZY_RADIUS_MIN_M, Math.round(requestedFuzzyRadiusM)),
  );

  const minOffset = BUSINESS_RULES.FUZZY_OFFSET_MIN_M;
  const maxOffset = Math.min(
    BUSINESS_RULES.FUZZY_OFFSET_MAX_M,
    unlockRadiusM - BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M,
  );

  const offsetM = minOffset + secureUniform01() * (maxOffset - minOffset);
  const bearingRad = secureUniform01() * 2 * Math.PI;

  const lat1 = (rawLat * Math.PI) / 180;
  const lng1 = (rawLng * Math.PI) / 180;
  const angularDist = offsetM / EARTH_RADIUS_M;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDist) +
      Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearingRad),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(angularDist) * Math.cos(lat1),
      Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2),
    );

  const displayLat = Number(((lat2 * 180) / Math.PI).toFixed(6));
  const displayLng = Number(((lng2 * 180) / Math.PI).toFixed(6));

  return {
    displayLat,
    displayLng,
    unlockRadiusM,
    appliedOffsetM: haversineDistanceM(rawLat, rawLng, displayLat, displayLng),
  };
}
