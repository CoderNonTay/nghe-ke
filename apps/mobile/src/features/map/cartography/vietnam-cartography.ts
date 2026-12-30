import cartographyRaw from "./vietnam-cartography.json";

export interface MercatorPoint {
  readonly x: number;
  readonly y: number;
}

export interface CanvasPoint {
  readonly x: number;
  readonly y: number;
}

export interface LngLatPoint {
  readonly lng: number;
  readonly lat: number;
}

export interface GeographicBounds {
  readonly minLng: number;
  readonly maxLng: number;
  readonly minLat: number;
  readonly maxLat: number;
}

export interface ProvinceCartographyFeature {
  readonly code: string;
  readonly name: string;
  readonly displayName: string;
  readonly unitType: "TINH" | "THANH_PHO";
  readonly region: "BAC" | "TRUNG" | "NAM";
  readonly centerLat: number;
  readonly centerLng: number;
  readonly cx: number;
  readonly cy: number;
  readonly d: string;
}

export interface NeighborCartographyFeature {
  readonly iso: string;
  readonly name: string;
  readonly d: string;
}

export interface RiverCartographyFeature {
  readonly name: string;
  readonly d: string;
}

export interface ArchipelagoRingFeature {
  readonly id: string;
  readonly group: string;
  readonly name: string;
  readonly provinceCode: string;
  readonly d: string;
}

export interface IslandPointFeature {
  readonly name: string;
  readonly group: string;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
  readonly cx: number;
  readonly cy: number;
}

export interface SovereigntyAnchor {
  readonly id: "hoang-sa" | "truong-sa";
  readonly nameVi: string;
  readonly adminUnit: string;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
  readonly cx: number;
  readonly cy: number;
}

export interface CityLabelFeature {
  readonly name: string;
  readonly tier: number;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
  readonly cx: number;
  readonly cy: number;
}

export interface GraticuleFeature {
  readonly axis: "lon" | "lat";
  readonly degree: number;
  readonly label: string;
  readonly d: string;
}

export interface VietnamCartographyDataset {
  readonly version: number;
  readonly projection: string;
  readonly canvasSize: number;
  readonly bounds: GeographicBounds;
  readonly mercator: {
    readonly originX: number;
    readonly originY: number;
    readonly span: number;
  };
  readonly provinces: readonly ProvinceCartographyFeature[];
  readonly neighbors: readonly NeighborCartographyFeature[];
  readonly rivers: readonly RiverCartographyFeature[];
  readonly archipelagoRings: readonly ArchipelagoRingFeature[];
  readonly sovereigntyIslands: readonly IslandPointFeature[];
  readonly sovereigntyAnchors: readonly SovereigntyAnchor[];
  readonly cities: readonly CityLabelFeature[];
  readonly graticules: readonly GraticuleFeature[];
}

export const VIETNAM_CARTOGRAPHY_DATA = cartographyRaw as unknown as VietnamCartographyDataset;

export const VIETNAM_BOUNDS: GeographicBounds = VIETNAM_CARTOGRAPHY_DATA.bounds;
export const CARTOGRAPHY_CANVAS_SIZE: number = VIETNAM_CARTOGRAPHY_DATA.canvasSize;
export const CARTOGRAPHY_MERCATOR_FRAME = VIETNAM_CARTOGRAPHY_DATA.mercator;

export const PROVINCE_CARTOGRAPHY: readonly ProvinceCartographyFeature[] =
  VIETNAM_CARTOGRAPHY_DATA.provinces;
export const NEIGHBOR_PATHS: readonly NeighborCartographyFeature[] =
  VIETNAM_CARTOGRAPHY_DATA.neighbors;
export const SOVEREIGNTY_ANCHORS: readonly SovereigntyAnchor[] =
  VIETNAM_CARTOGRAPHY_DATA.sovereigntyAnchors;

export const GEOGRAPHY_FEATURES = Object.freeze({
  rivers: VIETNAM_CARTOGRAPHY_DATA.rivers,
  archipelagoRings: VIETNAM_CARTOGRAPHY_DATA.archipelagoRings,
  sovereigntyIslands: VIETNAM_CARTOGRAPHY_DATA.sovereigntyIslands,
  cities: VIETNAM_CARTOGRAPHY_DATA.cities,
  graticules: VIETNAM_CARTOGRAPHY_DATA.graticules,
});

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MAX_MERCATOR_LAT = 85.05112878;
const WORLD_TILE_PX = 256;

/** Chuyển tọa độ kinh/vĩ độ (WGS84) sang không gian Web Mercator chuẩn hóa `[0..1]`. */
export function lngLatToMercator(lng: number, lat: number): MercatorPoint {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const rad = clampedLat * DEG_TO_RAD;
  const x = (lng + 180) / 360;
  const y = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
  return { x, y };
}

/** Chuyển tọa độ Web Mercator chuẩn hóa `[0..1]` ngược về kinh/vĩ độ (WGS84). */
export function mercatorToLngLat(x: number, y: number): LngLatPoint {
  const lng = x * 360 - 180;
  const n = Math.PI - 2 * Math.PI * y;
  const lat = RAD_TO_DEG * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lng, lat };
}

/** Chuyển tọa độ Web Mercator `[0..1]` sang không gian SVG pre-compiled `[0..canvasSize]`. */
export function mercatorToCanvas(x: number, y: number): CanvasPoint {
  const { originX, originY, span } = CARTOGRAPHY_MERCATOR_FRAME;
  return {
    x: ((x - originX) / span) * CARTOGRAPHY_CANVAS_SIZE,
    y: ((y - originY) / span) * CARTOGRAPHY_CANVAS_SIZE,
  };
}

/** Chuyển trực tiếp kinh/vĩ độ (WGS84) sang tọa độ SVG `[0..canvasSize]`. */
export function lngLatToCanvas(lng: number, lat: number): CanvasPoint {
  const m = lngLatToMercator(lng, lat);
  return mercatorToCanvas(m.x, m.y);
}

/** Chuyển ngược tọa độ SVG `[0..canvasSize]` về kinh/vĩ độ (WGS84). */
export function canvasToLngLat(cx: number, cy: number): LngLatPoint {
  const { originX, originY, span } = CARTOGRAPHY_MERCATOR_FRAME;
  const mx = originX + (cx / CARTOGRAPHY_CANVAS_SIZE) * span;
  const my = originY + (cy / CARTOGRAPHY_CANVAS_SIZE) * span;
  return mercatorToLngLat(mx, my);
}

export interface MapViewportTransform {
  readonly scale: number;
  readonly translateX: number;
  readonly translateY: number;
  readonly svgTransform: string;
  readonly canvasToScreen: (cx: number, cy: number) => CanvasPoint;
  readonly lngLatToScreen: (lng: number, lat: number) => CanvasPoint;
  readonly screenToLngLat: (sx: number, sy: number) => LngLatPoint;
}

/**
 * Tính ma trận biến đổi 2D thuần (`translate + scale`) cho một khung hình `[width x height]`
 * để `VietnamGeoMap2D` render mượt 60fps chỉ bằng một `<G transform={...}>`.
 */
export function computeMapViewportTransform(params: {
  readonly centerLng: number;
  readonly centerLat: number;
  readonly zoom: number;
  readonly width: number;
  readonly height: number;
}): MapViewportTransform {
  const safeWidth = Number.isFinite(params.width) && params.width > 0 ? params.width : 390;
  const safeHeight = Number.isFinite(params.height) && params.height > 0 ? params.height : 844;
  const safeZoom = Number.isFinite(params.zoom) ? params.zoom : 5.2;

  const worldPx = WORLD_TILE_PX * 2 ** safeZoom;
  const scale = (CARTOGRAPHY_MERCATOR_FRAME.span * worldPx) / CARTOGRAPHY_CANVAS_SIZE;
  const centerCanvas = lngLatToCanvas(params.centerLng, params.centerLat);

  const translateX = safeWidth / 2 - centerCanvas.x * scale;
  const translateY = safeHeight / 2 - centerCanvas.y * scale;

  return {
    scale,
    translateX,
    translateY,
    svgTransform: `translate(${translateX.toFixed(2)}, ${translateY.toFixed(2)}) scale(${scale.toFixed(4)})`,
    canvasToScreen: (cx: number, cy: number): CanvasPoint => ({
      x: cx * scale + translateX,
      y: cy * scale + translateY,
    }),
    lngLatToScreen: (lng: number, lat: number): CanvasPoint => {
      const c = lngLatToCanvas(lng, lat);
      return {
        x: c.x * scale + translateX,
        y: c.y * scale + translateY,
      };
    },
    screenToLngLat: (sx: number, sy: number): LngLatPoint => {
      const cx = (sx - translateX) / scale;
      const cy = (sy - translateY) / scale;
      return canvasToLngLat(cx, cy);
    },
  };
}
