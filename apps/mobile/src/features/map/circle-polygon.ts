import type { LocationType } from "@nghe-ke/shared";

const EARTH_RADIUS_M = 6_371_008.8;
const DEFAULT_CIRCLE_STEPS = 64;
const MIN_CIRCLE_STEPS = 3;

export interface LatLngPoint {
  readonly lat: number;
  readonly lng: number;
}

export type GeoJsonPosition = readonly [number, number];

export interface GeoJsonPolygon {
  readonly type: "Polygon";
  readonly coordinates: readonly [readonly GeoJsonPosition[]];
}

export interface UnlockCircleFeatureProperties {
  readonly id: string;
  readonly location_type: LocationType;
  readonly unlock_radius_m: number;
  readonly fill_opacity: number;
}

export interface GeoJsonFeature<G, P> {
  readonly type: "Feature";
  readonly properties: P;
  readonly geometry: G;
}

export interface GeoJsonFeatureCollection<G, P> {
  readonly type: "FeatureCollection";
  readonly features: readonly GeoJsonFeature<G, P>[];
}

export interface UnlockCirclePinInput {
  readonly id: string;
  readonly lat: number;
  readonly lng: number;
  readonly unlock_radius_m: number;
  readonly location_type: LocationType;
}

/** Độ trong suốt lớp tô vòng tròn mở khóa theo docs/15 S2-01. */
export const UNLOCK_CIRCLE_FILL_OPACITY = 0.14;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

function normalizeLongitude(lngDeg: number): number {
  return ((((lngDeg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Tính điểm đích trên hình cầu WGS84 cách `center` đúng `distanceM` mét theo góc phương vị `bearingRad`.
 */
function destinationOnSphere(
  center: LatLngPoint,
  distanceM: number,
  bearingRad: number,
): GeoJsonPosition {
  const lat1 = toRadians(center.lat);
  const lng1 = toRadians(center.lng);
  const angularDistance = distanceM / EARTH_RADIUS_M;

  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinD = Math.sin(angularDistance);
  const cosD = Math.cos(angularDistance);

  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat1 * cosD + cosLat1 * sinD * Math.cos(bearingRad))));
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearingRad) * sinD * cosLat1,
      cosD - sinLat1 * Math.sin(lat2),
    );

  return [normalizeLongitude(toDegrees(lng2)), toDegrees(lat2)];
}

/**
 * Sinh đa giác GeoJSON Polygon khép kín (mặc định 64 cạnh → 65 điểm, điểm cuối trùng điểm đầu)
 * đại diện cho vòng tròn mở khóa quanh tọa độ hiển thị trên hình cầu WGS84 (docs/15 S2-01).
 * Tọa độ trả ra đúng chuẩn GeoJSON `[lng, lat]` (kinh độ trước, vĩ độ sau).
 */
export function buildCirclePolygon(
  center: LatLngPoint,
  radiusM: number,
  steps: number = DEFAULT_CIRCLE_STEPS,
): GeoJsonPolygon {
  if (!Number.isFinite(center.lat) || !Number.isFinite(center.lng)) {
    throw new RangeError("Center coordinates must be finite numbers");
  }
  if (center.lat < -90 || center.lat > 90 || center.lng < -180 || center.lng > 180) {
    throw new RangeError("Center coordinates are out of WGS84 bounds");
  }
  if (!Number.isFinite(radiusM) || radiusM <= 0) {
    throw new RangeError("radiusM must be a positive finite number");
  }

  const resolvedSteps = Number.isFinite(steps)
    ? Math.max(MIN_CIRCLE_STEPS, Math.floor(steps))
    : DEFAULT_CIRCLE_STEPS;

  const ring: GeoJsonPosition[] = [];
  for (let i = 0; i < resolvedSteps; i += 1) {
    const bearingRad = (2 * Math.PI * i) / resolvedSteps;
    ring.push(destinationOnSphere(center, radiusM, bearingRad));
  }

  // Khép kín đa giác: điểm cuối trùng khớp tuyệt đối điểm đầu
  const firstPoint = ring[0];
  if (firstPoint !== undefined) {
    ring.push([firstPoint[0], firstPoint[1]]);
  }

  return {
    type: "Polygon",
    coordinates: [ring],
  };
}

/** Tạo Feature vòng tròn mở khóa cho một ghim truyện ở mức zoom ≥ 14. */
export function buildUnlockCircleFeature(
  pin: UnlockCirclePinInput,
  steps: number = DEFAULT_CIRCLE_STEPS,
): GeoJsonFeature<GeoJsonPolygon, UnlockCircleFeatureProperties> {
  return {
    type: "Feature",
    properties: {
      id: pin.id,
      location_type: pin.location_type,
      unlock_radius_m: pin.unlock_radius_m,
      fill_opacity: UNLOCK_CIRCLE_FILL_OPACITY,
    },
    geometry: buildCirclePolygon({ lat: pin.lat, lng: pin.lng }, pin.unlock_radius_m, steps),
  };
}

/** Tạo FeatureCollection cho toàn bộ vòng tròn mở khóa trong khung nhìn hiện tại. */
export function buildUnlockCirclesFeatureCollection(
  pins: readonly UnlockCirclePinInput[],
  steps: number = DEFAULT_CIRCLE_STEPS,
): GeoJsonFeatureCollection<GeoJsonPolygon, UnlockCircleFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: pins.map((pin) => buildUnlockCircleFeature(pin, steps)),
  };
}
