import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { DEMO_HOTSPOTS, type DemoHotspot, formatProvinceDisplay } from "../demo-data";

export interface LatLngPoint {
  readonly lat: number;
  readonly lng: number;
}

export interface CameraPadding {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

export interface LocationPreset {
  readonly id: "ha-noi" | "hue" | "da-lat" | "tp-hcm";
  readonly buttonLabel: string;
  readonly focusLabel: string;
  readonly subtitle: string;
  readonly lat: number;
  readonly lng: number;
  readonly provinceCode: string;
}

/** Hằng số camera bản đồ Liêu Trai (§4.2) */
export const LT_FOCUS_ZOOM = 11.2;
export const LT_FOCUS_ZOOM_MIN = 10.2;
export const LT_FOCUS_ZOOM_MAX = 11.8;
export const LT_FOCUS_PITCH = 20;
export const LT_OVERVIEW_PITCH = 0;
export const LT_OVERVIEW_DURATION_MS = 900;
export const LT_GPS_FLY_DURATION_MS = 1200;
export const LT_GPS_MIN_SHIFT_M = 500;
export const LT_CLUSTER_EXPAND_DURATION_MS = 520;
export const LT_LABEL_COLLISION_PX = 36;
export const LT_SOV_COLLISION_HALF_W_PX = 96;
export const LT_SOV_COLLISION_HALF_H_PX = 28;
export const LT_PROVINCE_INTERACT_MAX_ZOOM = 7.8;

export const LT_CAMERA_PADDING: CameraPadding = {
  top: 122,
  bottom: 184,
  left: 24,
  right: 24,
} as const;

/** Bao trọn 34 tỉnh/thành Việt Nam cùng Quần đảo Hoàng Sa và Quần đảo Trường Sa */
export const LT_OVERVIEW_BOUNDS: [[number, number], [number, number]] = [
  [101.8, 6.4],
  [117.6, 23.6],
];

/** Khung kiểm tra tọa độ GPS có nằm trong lãnh thổ / vùng biển Việt Nam hay không */
export const LT_VIETNAM_GEO_BOUNDS = {
  minLat: 7.0,
  maxLat: 23.6,
  minLng: 101.8,
  maxLng: 117.8,
} as const;

const PRESET_SPECS: ReadonlyArray<{
  readonly id: LocationPreset["id"];
  readonly buttonLabel: string;
  readonly focusLabel: string;
}> = [
  { id: "ha-noi", buttonLabel: "Hà Nội", focusLabel: "Hồ Gươm, Hà Nội" },
  { id: "hue", buttonLabel: "Huế", focusLabel: "Sông Hương, TP. Huế" },
  { id: "da-lat", buttonLabel: "Đà Lạt", focusLabel: "Đà Lạt, Lâm Đồng" },
  { id: "tp-hcm", buttonLabel: "TP.HCM", focusLabel: "Trung tâm TP.HCM" },
];

const HOTSPOT_BY_ID: ReadonlyMap<string, DemoHotspot> = new Map(
  DEMO_HOTSPOTS.map((spot) => [spot.id, spot]),
);

/** 4 điểm đặt sẵn lấy trực tiếp tọa độ từ `DEMO_HOTSPOTS` (không nhập tay trùng lặp) */
export const LT_PRESETS: readonly LocationPreset[] = PRESET_SPECS.map((spec) => {
  const spot = HOTSPOT_BY_ID.get(spec.id);
  if (!spot) {
    throw new Error(`Thiếu địa điểm mặc định ${spec.id} trong DEMO_HOTSPOTS`);
  }
  return {
    id: spec.id,
    buttonLabel: spec.buttonLabel,
    focusLabel: spec.focusLabel,
    subtitle: spot.subtitle,
    lat: spot.lat,
    lng: spot.lng,
    provinceCode: spot.provinceCode,
  };
});

export const LT_DEFAULT_PRESET: LocationPreset = LT_PRESETS[0];

const EARTH_RADIUS_M = 6_378_137;
const MAPLIBRE_Z0_METERS_PER_PX = 78_271.484; // 512px tile base của MapLibre GL
const DEFAULT_VIEWPORT: ViewportSize = { width: 402, height: 874 };
const LOW_DENSITY_THRESHOLD = 3;
const HIGH_DENSITY_THRESHOLD = 14;
const ZOOM_OUT_STEP = 0.5;
const ZOOM_IN_STEP = 0.3;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function roundZoom(z: number): number {
  return Math.round(z * 10) / 10;
}

/** Khoảng cách Haversine (mét) giữa hai tọa độ bề mặt Trái Đất */
export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Kiểm tra tọa độ có nằm trong phạm vi lãnh thổ & biển đảo Việt Nam hay không */
export function isWithinVietnam(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= LT_VIETNAM_GEO_BOUNDS.minLat &&
    lat <= LT_VIETNAM_GEO_BOUNDS.maxLat &&
    lng >= LT_VIETNAM_GEO_BOUNDS.minLng &&
    lng <= LT_VIETNAM_GEO_BOUNDS.maxLng
  );
}

/** Giữ padding an toàn nếu khung nhìn quá thấp, tránh MapLibre báo lỗi fitBounds */
export function clampCameraPadding(
  padding: CameraPadding,
  viewport: ViewportSize = DEFAULT_VIEWPORT,
): CameraPadding {
  const safeW = Math.max(120, viewport.width);
  const safeH = Math.max(200, viewport.height);
  const maxHorizontal = Math.floor(safeW * 0.25);
  const maxVerticalSum = Math.floor(safeH * 0.52);
  const verticalSum = padding.top + padding.bottom;
  const vScale = verticalSum > maxVerticalSum && verticalSum > 0 ? maxVerticalSum / verticalSum : 1;

  return {
    top: Math.round(padding.top * vScale),
    bottom: Math.round(padding.bottom * vScale),
    left: Math.min(padding.left, maxHorizontal),
    right: Math.min(padding.right, maxHorizontal),
  };
}

/** Padding gọn cho chế độ Toàn cảnh 34 tỉnh + Hoàng Sa & Trường Sa (trên khung dọc mở rộng ngang hơn) */
export function computeOverviewPadding(viewport: ViewportSize = DEFAULT_VIEWPORT): CameraPadding {
  const base: CameraPadding =
    viewport.width <= 480
      ? { top: 112, bottom: 174, left: 10, right: 10 }
      : LT_CAMERA_PADDING;
  return clampCameraPadding(base, viewport);
}

/** Ước lượng bán kính khung nhìn hiệu dụng (mét) tại vĩ độ & mức zoom nhất định */
export function estimateViewportRadiusMeters(
  lat: number,
  zoom: number,
  viewport: ViewportSize = DEFAULT_VIEWPORT,
): number {
  const padding = clampCameraPadding(LT_CAMERA_PADDING, viewport);
  const usableW = Math.max(120, viewport.width - padding.left - padding.right);
  const usableH = Math.max(160, viewport.height - padding.top - padding.bottom);
  const cosLat = Math.max(Math.cos(toRad(lat)), 0.15);
  const metersPerPx = (MAPLIBRE_Z0_METERS_PER_PX * cosLat) / 2 ** zoom;
  // Bán kính hình học tương đương vùng trống bản đồ giữa thanh tìm kiếm và Peek sheet
  return Math.sqrt((usableW * usableH) / Math.PI) * metersPerPx;
}

/**
 * Tính mức zoom mở đầu vừa phải theo mật độ câu chuyện quanh vị trí đang đứng (§4.2):
 * - Bắt đầu tại `LT_FOCUS_ZOOM` (11.2), kẹp trong `[10.2, 11.8]`.
 * - Nếu số truyện trong khung nhìn ước tính `< 3`: lùi từng bước `0.5` tối đa tới `10.2`.
 * - Nếu số truyện trong khung nhìn ước tính `> 14`: tăng từng bước `0.3` tối đa tới `11.8`.
 */
export function computeFocusZoom(
  center: LatLngPoint,
  stories: readonly LatLngPoint[],
  viewport: ViewportSize = DEFAULT_VIEWPORT,
): number {
  const countInView = (z: number): number => {
    const radiusM = estimateViewportRadiusMeters(center.lat, z, viewport);
    let count = 0;
    for (const story of stories) {
      if (!Number.isFinite(story.lat) || !Number.isFinite(story.lng)) continue;
      if (haversineDistanceMeters(center, story) <= radiusM) {
        count += 1;
      }
    }
    return count;
  };

  let zoom = LT_FOCUS_ZOOM;
  const initialCount = countInView(zoom);

  if (initialCount < LOW_DENSITY_THRESHOLD) {
    while (zoom > LT_FOCUS_ZOOM_MIN) {
      const next = Math.max(LT_FOCUS_ZOOM_MIN, roundZoom(zoom - ZOOM_OUT_STEP));
      if (next === zoom) break;
      zoom = next;
      if (countInView(zoom) >= LOW_DENSITY_THRESHOLD) break;
    }
  } else if (initialCount > HIGH_DENSITY_THRESHOLD) {
    while (zoom < LT_FOCUS_ZOOM_MAX) {
      const next = Math.min(LT_FOCUS_ZOOM_MAX, roundZoom(zoom + ZOOM_IN_STEP));
      if (next === zoom) break;
      zoom = next;
      if (countInView(zoom) <= HIGH_DENSITY_THRESHOLD) break;
    }
  }

  return Math.min(LT_FOCUS_ZOOM_MAX, Math.max(LT_FOCUS_ZOOM_MIN, roundZoom(zoom)));
}

/** Suy diễn tên địa danh gần nhất (34 tỉnh/thành, không gọi API ngoài) cho vị trí GPS thật */
export function resolveNearestPlaceLabel(lat: number, lng: number): string {
  const point: LatLngPoint = { lat, lng };

  for (const preset of LT_PRESETS) {
    if (haversineDistanceMeters(point, preset) <= 18_000) {
      return preset.focusLabel;
    }
  }

  let closest = VIETNAM_PROVINCES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const province of VIETNAM_PROVINCES) {
    const dist = haversineDistanceMeters(point, {
      lat: province.centerLat,
      lng: province.centerLng,
    });
    if (dist < bestDist) {
      bestDist = dist;
      closest = province;
    }
  }

  return formatProvinceDisplay(closest);
}
