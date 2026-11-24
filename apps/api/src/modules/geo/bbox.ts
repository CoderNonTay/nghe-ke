import { AppError, type StoryCategory, StoryCategorySchema } from "@nghe-ke/shared";

export interface GeoBbox {
  readonly minLng: number;
  readonly minLat: number;
  readonly maxLng: number;
  readonly maxLat: number;
}

export type ResolvedMapMode = "province" | "cell" | "pins";
export type ResolvedMapSort = "hot" | "new";

export const MAP_ZOOM_PROVINCE_MAX = 8;
export const MAP_ZOOM_PINS_MIN = 14;
export const MAP_ZOOM_MIN = 0;
export const MAP_ZOOM_MAX = 22;
export const MAP_PINS_MAX_BBOX_SPAN_DEG = 0.5;
export const MAP_CELL_MAX_LNG_SPAN_DEG = 180;

const FINITE_DECIMAL_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function parseStrictFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || !FINITE_DECIMAL_REGEX.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

/**
 * Phân tích tham số `bbox=minLng,minLat,maxLng,maxLat` theo docs/15 S2-02.
 * Kinh độ trước, vĩ độ sau (WGS84). Sai định dạng hoặc biên → 422 VALIDATION_FAILED.
 */
export function parseBbox(raw: string | undefined): GeoBbox {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new AppError("VALIDATION_FAILED", "Thiếu tham số bbox (minLng,minLat,maxLng,maxLat).");
  }
  const parts = raw.split(",");
  if (parts.length !== 4) {
    throw new AppError("VALIDATION_FAILED", "Tham số bbox phải gồm đúng 4 số: minLng,minLat,maxLng,maxLat.");
  }

  const parsed = parts.map((part) => parseStrictFiniteNumber(part));
  if (parsed.some((n) => n === null)) {
    throw new AppError("VALIDATION_FAILED", "Tham số bbox chứa giá trị không phải số hữu hạn hợp lệ.");
  }

  const minLng = parsed[0] as number;
  const minLat = parsed[1] as number;
  const maxLng = parsed[2] as number;
  const maxLat = parsed[3] as number;

  if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90) {
    throw new AppError(
      "VALIDATION_FAILED",
      "Tọa độ bbox nằm ngoài phạm vi hợp lệ (lng trong [-180, 180], lat trong [-90, 90]).",
    );
  }
  if (minLng >= maxLng || minLat >= maxLat) {
    throw new AppError("VALIDATION_FAILED", "Tham số bbox yêu cầu minLng < maxLng và minLat < maxLat.");
  }

  return { minLng, minLat, maxLng, maxLat };
}

/**
 * Phân tích mức `zoom` (số thực hữu hạn trong [0, 22]) và luôn làm tròn xuống theo docs/15 S2-02.
 */
export function parseZoom(raw: string | number | undefined): number {
  let value: number | null = null;
  if (typeof raw === "number") {
    value = Number.isFinite(raw) ? raw : null;
  } else if (typeof raw === "string") {
    value = parseStrictFiniteNumber(raw);
  }

  if (value === null || value < MAP_ZOOM_MIN || value > MAP_ZOOM_MAX) {
    throw new AppError(
      "VALIDATION_FAILED",
      `Tham số zoom phải là số hữu hạn trong khoảng [${MAP_ZOOM_MIN}, ${MAP_ZOOM_MAX}].`,
    );
  }

  return Math.floor(value);
}

/**
 * Xác định chế độ trả dữ liệu theo mức zoom đã làm tròn xuống và kích thước khung nhìn.
 * - Khi zoom >= 14 nhưng chiều rộng hoặc cao khung nhìn > 0.5° → hạ xuống 'cell' để tránh trả hàng nghìn ghim.
 * - Nếu chế độ sau cùng là 'cell' nhưng bề ngang kinh độ >= 180° → hạ tiếp xuống 'province'
 *   để tránh đa giác đảo bán cầu khi ép `ST_MakeEnvelope(...)::geography` trong PostGIS.
 */
export function resolveMapMode(bbox: GeoBbox, zoomFloor: number): ResolvedMapMode {
  if (zoomFloor <= MAP_ZOOM_PROVINCE_MAX) {
    return "province";
  }
  const lngSpan = bbox.maxLng - bbox.minLng;
  const latSpan = bbox.maxLat - bbox.minLat;
  if (
    zoomFloor < MAP_ZOOM_PINS_MIN ||
    lngSpan > MAP_PINS_MAX_BBOX_SPAN_DEG ||
    latSpan > MAP_PINS_MAX_BBOX_SPAN_DEG
  ) {
    return lngSpan >= MAP_CELL_MAX_LNG_SPAN_DEG ? "province" : "cell";
  }
  return "pins";
}

export function parseOptionalCategory(raw: string | undefined): StoryCategory | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const parsed = StoryCategorySchema.safeParse(trimmed);
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED", "Tham số category không thuộc danh mục hợp lệ.");
  }
  return parsed.data;
}

export function parseMapSort(raw: string | undefined): ResolvedMapSort {
  if (raw === undefined) return "hot";
  const trimmed = raw.trim();
  if (trimmed.length === 0) return "hot";
  if (trimmed === "hot" || trimmed === "new") {
    return trimmed;
  }
  throw new AppError("VALIDATION_FAILED", "Tham số sort chỉ chấp nhận 'hot' hoặc 'new'.");
}

function formatCoord2(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(2);
}

/** Làm tròn bbox 2 chữ số thập phân để gom khóa bộ nhớ đệm ở chế độ province/cell. */
export function formatRoundedBboxKey(bbox: GeoBbox): string {
  return `${formatCoord2(bbox.minLng)},${formatCoord2(bbox.minLat)},${formatCoord2(bbox.maxLng)},${formatCoord2(bbox.maxLat)}`;
}
