import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { DEMO_HOTSPOTS, formatProvinceDisplay } from "../../demo/demo-data";
import {
  type CameraPadding,
  haversineDistanceMeters,
  isWithinVietnam,
  type LatLngPoint,
  LT_OVERVIEW_BOUNDS,
  resolveNearestPlaceLabel,
  type ViewportSize,
} from "../../demo/map/camera";

export type { CameraPadding, LatLngPoint, ViewportSize };
export { haversineDistanceMeters, isWithinVietnam, resolveNearestPlaceLabel };

export interface ChronicleCityPreset {
  readonly id: "ha-noi" | "hue" | "da-nang" | "hoi-an" | "da-lat" | "tp-hcm";
  readonly buttonLabel: string;
  readonly focusLabel: string;
  readonly subtitle: string;
  readonly lat: number;
  readonly lng: number;
  readonly provinceCode: string;
  readonly zoom: number;
}

export const CHRONICLE_FOCUS_ZOOM = 12.2;
export const CHRONICLE_FOCUS_ZOOM_MIN = 11.4;
export const CHRONICLE_FOCUS_ZOOM_MAX = 13.4;
export const CHRONICLE_OVERVIEW_ZOOM = 5.15;
export const CHRONICLE_FOCUS_PITCH = 40;
export const CHRONICLE_FLAT_PITCH = 0;
export const CHRONICLE_OVERVIEW_PITCH = 0;
export const CHRONICLE_OVERVIEW_DURATION_MS = 840;
export const CHRONICLE_FLY_DURATION_MS = 860;
export const CHRONICLE_CLUSTER_EXPAND_DURATION_MS = 480;
export const CHRONICLE_PROVINCE_INTERACT_MAX_ZOOM = 8.4;
export const CHRONICLE_LABEL_COLLISION_PX = 40;
export const CHRONICLE_LANDMARK_MIN_ZOOM = 11.4;
export const CHRONICLE_SOV_COLLISION_HALF_W_PX = 104;
export const CHRONICLE_SOV_COLLISION_HALF_H_PX = 30;

export const VIETNAM_OVERVIEW_BOUNDS: [[number, number], [number, number]] = LT_OVERVIEW_BOUNDS;

const HOTSPOT_BY_ID = new Map(DEMO_HOTSPOTS.map((spot) => [spot.id, spot]));

function requireHotspot(id: string) {
  const spot = HOTSPOT_BY_ID.get(id);
  if (!spot) {
    throw new Error(`Thiếu địa điểm ${id} trong DEMO_HOTSPOTS`);
  }
  return spot;
}

export const CHRONICLE_CITY_PRESETS: readonly ChronicleCityPreset[] = [
  {
    id: "ha-noi",
    buttonLabel: "Hà Nội",
    focusLabel: "Hà Nội Cổ · Hồ Gươm",
    subtitle: requireHotspot("ha-noi").subtitle,
    lat: requireHotspot("ha-noi").lat,
    lng: requireHotspot("ha-noi").lng,
    provinceCode: "01",
    zoom: CHRONICLE_FOCUS_ZOOM,
  },
  {
    id: "hue",
    buttonLabel: "Huế",
    focusLabel: "Sông Hương, TP. Huế",
    subtitle: requireHotspot("hue").subtitle,
    lat: requireHotspot("hue").lat,
    lng: requireHotspot("hue").lng,
    provinceCode: "46",
    zoom: CHRONICLE_FOCUS_ZOOM,
  },
  {
    id: "da-nang",
    buttonLabel: "Đà Nẵng",
    focusLabel: "Sông Hàn, TP. Đà Nẵng",
    subtitle: "Cầu Rồng & Ngũ Hành Sơn",
    lat: 16.0611,
    lng: 108.2275,
    provinceCode: "48",
    zoom: CHRONICLE_FOCUS_ZOOM,
  },
  {
    id: "hoi-an",
    buttonLabel: "Hội An",
    focusLabel: "Phố Cổ Hội An, Đà Nẵng",
    subtitle: requireHotspot("hoi-an").subtitle,
    lat: requireHotspot("hoi-an").lat,
    lng: requireHotspot("hoi-an").lng,
    provinceCode: "48",
    zoom: 12.6,
  },
  {
    id: "da-lat",
    buttonLabel: "Đà Lạt",
    focusLabel: "Hồ Xuân Hương, Đà Lạt",
    subtitle: requireHotspot("da-lat").subtitle,
    lat: requireHotspot("da-lat").lat,
    lng: requireHotspot("da-lat").lng,
    provinceCode: "68",
    zoom: CHRONICLE_FOCUS_ZOOM,
  },
  {
    id: "tp-hcm",
    buttonLabel: "TP.HCM",
    focusLabel: "Bến Nghé, TP.HCM",
    subtitle: requireHotspot("tp-hcm").subtitle,
    lat: requireHotspot("tp-hcm").lat,
    lng: requireHotspot("tp-hcm").lng,
    provinceCode: "79",
    zoom: CHRONICLE_FOCUS_ZOOM,
  },
];

export const CHRONICLE_DEFAULT_PRESET: ChronicleCityPreset = CHRONICLE_CITY_PRESETS[0];

const DEFAULT_DESKTOP_VIEWPORT: ViewportSize = { width: 1440, height: 900 };
const MAPLIBRE_Z0_METERS_PER_PX = 78_271.484;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function roundZoom(z: number): number {
  return Math.round(z * 10) / 10;
}

export function resolveVnVectorTileStyleUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_VN_TILE_STYLE_URL?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function computeChronicleCameraPadding(options: {
  readonly dockCollapsed: boolean;
  readonly isMobileLayout: boolean;
  readonly viewport?: ViewportSize;
}): CameraPadding {
  const vp = options.viewport ?? DEFAULT_DESKTOP_VIEWPORT;
  const safeW = Math.max(240, vp.width);
  const safeH = Math.max(320, vp.height);

  let raw: CameraPadding;
  if (options.isMobileLayout || safeW < 768) {
    raw = { top: 98, bottom: 192, left: 16, right: 16 };
  } else if (options.dockCollapsed) {
    raw = { top: 88, bottom: 44, left: 48, right: 48 };
  } else {
    const dockLeft = safeW < 1080 ? 356 : 416;
    raw = { top: 88, bottom: 44, left: dockLeft, right: 32 };
  }

  const maxLeft = Math.floor(safeW * 0.44);
  const maxRight = Math.floor(safeW * 0.25);
  const maxVerticalSum = Math.floor(safeH * 0.56);
  const vSum = raw.top + raw.bottom;
  const vScale = vSum > maxVerticalSum && vSum > 0 ? maxVerticalSum / vSum : 1;

  return {
    top: Math.round(raw.top * vScale),
    bottom: Math.round(raw.bottom * vScale),
    left: Math.min(raw.left, maxLeft),
    right: Math.min(raw.right, maxRight),
  };
}

export function computeChronicleOverviewPadding(options: {
  readonly dockCollapsed: boolean;
  readonly isMobileLayout: boolean;
  readonly viewport?: ViewportSize;
}): CameraPadding {
  const vp = options.viewport ?? DEFAULT_DESKTOP_VIEWPORT;
  if (options.isMobileLayout || vp.width < 768) {
    return computeChronicleCameraPadding({
      dockCollapsed: true,
      isMobileLayout: true,
      viewport: vp,
    });
  }
  const base = computeChronicleCameraPadding(options);
  return {
    top: Math.max(base.top, 92),
    bottom: Math.max(base.bottom, 52),
    left: base.left,
    right: Math.max(base.right, 56),
  };
}

function estimateViewportRadiusMeters(
  lat: number,
  zoom: number,
  viewport: ViewportSize,
  padding: CameraPadding,
): number {
  const usableW = Math.max(160, viewport.width - padding.left - padding.right);
  const usableH = Math.max(200, viewport.height - padding.top - padding.bottom);
  const cosLat = Math.max(Math.cos(toRad(lat)), 0.15);
  const metersPerPx = (MAPLIBRE_Z0_METERS_PER_PX * cosLat) / 2 ** zoom;
  return Math.sqrt((usableW * usableH) / Math.PI) * metersPerPx;
}

export function computeChronicleFocusZoom(
  center: LatLngPoint,
  stories: readonly LatLngPoint[],
  options: {
    readonly dockCollapsed: boolean;
    readonly isMobileLayout: boolean;
    readonly viewport?: ViewportSize;
  },
): number {
  const viewport = options.viewport ?? DEFAULT_DESKTOP_VIEWPORT;
  const padding = computeChronicleCameraPadding(options);

  const countInView = (z: number): number => {
    const radiusM = estimateViewportRadiusMeters(center.lat, z, viewport, padding);
    let count = 0;
    for (const story of stories) {
      if (!Number.isFinite(story.lat) || !Number.isFinite(story.lng)) continue;
      if (haversineDistanceMeters(center, story) <= radiusM) {
        count += 1;
      }
    }
    return count;
  };

  let zoom = CHRONICLE_FOCUS_ZOOM;
  if (stories.length === 0) return zoom;

  const initialCount = countInView(zoom);
  if (initialCount < 2) {
    while (zoom > CHRONICLE_FOCUS_ZOOM_MIN) {
      const next = Math.max(CHRONICLE_FOCUS_ZOOM_MIN, roundZoom(zoom - 0.3));
      if (next === zoom) break;
      zoom = next;
      if (countInView(zoom) >= 2) break;
    }
  } else if (initialCount > 18) {
    while (zoom < CHRONICLE_FOCUS_ZOOM_MAX) {
      const next = Math.min(CHRONICLE_FOCUS_ZOOM_MAX, roundZoom(zoom + 0.2));
      if (next === zoom) break;
      zoom = next;
      if (countInView(zoom) <= 18) break;
    }
  }

  return Math.min(CHRONICLE_FOCUS_ZOOM_MAX, Math.max(CHRONICLE_FOCUS_ZOOM_MIN, roundZoom(zoom)));
}

export function resolveNearestChroniclePlaceLabel(lat: number, lng: number): string {
  const pt: LatLngPoint = { lat, lng };
  for (const preset of CHRONICLE_CITY_PRESETS) {
    if (haversineDistanceMeters(pt, preset) <= 16_000) {
      return preset.focusLabel;
    }
  }
  let closest = VIETNAM_PROVINCES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const prov of VIETNAM_PROVINCES) {
    const d = haversineDistanceMeters(pt, { lat: prov.centerLat, lng: prov.centerLng });
    if (d < bestDist) {
      bestDist = d;
      closest = prov;
    }
  }
  return formatProvinceDisplay(closest);
}
