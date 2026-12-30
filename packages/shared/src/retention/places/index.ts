import { VIETNAM_PROVINCES } from "../../provinces.js";
import type { RawExpandedPlaceTuple, VignetteArchetypeId } from "../antique-vignette-archetypes.js";
import type { AntiqueLandmarkVignetteSpec, VietnamFamousPlaceEntry } from "../types.js";
import { PLACES_CENTRAL } from "./places-central.js";
import { PLACES_NORTH } from "./places-north.js";
import { PLACES_SOUTH } from "./places-south.js";

const RAW_EXPANDED_PLACES: readonly RawExpandedPlaceTuple[] = [
  ...PLACES_NORTH,
  ...PLACES_CENTRAL,
  ...PLACES_SOUTH,
];

function clampExpandedMinZoom(rawMinZoom: number): number {
  if (!Number.isFinite(rawMinZoom)) return 9.0;
  return Math.max(5.8, Math.min(14.8, rawMinZoom));
}

export const EXPANDED_VIGNETTE_SPECS: readonly AntiqueLandmarkVignetteSpec[] =
  RAW_EXPANDED_PLACES.map(([id, nameVi, provinceCode, lat, lng, minZoom, priority, archetype, summary, aliases]) => ({
    id,
    nameVi,
    provinceCode,
    lat,
    lng,
    minZoom: clampExpandedMinZoom(minZoom),
    priority,
    drawingId: archetype,
    summary,
    aliases: aliases ?? [],
  }));

export const EXPANDED_VIGNETTE_ARCHETYPE_MAP: Readonly<Record<string, VignetteArchetypeId>> =
  Object.fromEntries(RAW_EXPANDED_PLACES.map(([id, , , , , , , archetype]) => [id, archetype]));

export const EXPANDED_FAMOUS_PLACES: readonly VietnamFamousPlaceEntry[] =
  RAW_EXPANDED_PLACES.map(([id, nameVi, provinceCode, lat, lng, minZoom, , , summary, aliases]) => ({
    id,
    nameVi,
    provinceCode,
    lat,
    lng,
    summary,
    targetZoom: Math.max(13.6, Math.min(15.8, minZoom + 3.2)),
    aliases: aliases ?? [],
    hasVignette: true,
  }));

function stripDiacritics(input: string): string {
  return input
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const PROVINCE_NAME_BY_CODE = new Map<string, string>(
  VIETNAM_PROVINCES.map((p) => [p.code, p.name]),
);

export interface SearchVietnamFamousPlacesOptions {
  readonly places?: readonly VietnamFamousPlaceEntry[];
  readonly provinceCode?: string;
  readonly limit?: number;
}

/**
 * Tìm kiếm địa danh nổi tiếng Việt Nam (không phân biệt dấu, xử lý riêng đ/Đ).
 * Dùng chung giữa Mobile và Web `/demo`.
 */
export function searchVietnamFamousPlaces(
  query: string,
  options: SearchVietnamFamousPlacesOptions = {},
): VietnamFamousPlaceEntry[] {
  const places = options.places ?? EXPANDED_FAMOUS_PLACES;
  const q = stripDiacritics(query);
  if (q.length === 0) return [];

  const limit = Math.max(1, options.limit ?? 20);
  const scored: Array<{ readonly score: number; readonly place: VietnamFamousPlaceEntry }> = [];

  for (const place of places) {
    if (options.provinceCode && place.provinceCode !== options.provinceCode) {
      continue;
    }
    const nameNorm = stripDiacritics(place.nameVi);
    const provinceName = stripDiacritics(PROVINCE_NAME_BY_CODE.get(place.provinceCode) ?? "");
    const summaryNorm = stripDiacritics(place.summary);
    const aliasNorms = place.aliases.map(stripDiacritics).filter((a) => a.length > 0);

    let score = 0;
    if (nameNorm === q) {
      score = 100;
    } else if (nameNorm.startsWith(q)) {
      score = 88;
    } else if (aliasNorms.some((a) => a === q)) {
      score = 84;
    } else if (aliasNorms.some((a) => a.startsWith(q))) {
      score = 76;
    } else if (nameNorm.includes(` ${q}`) || nameNorm.includes(q)) {
      score = 70;
    } else if (aliasNorms.some((a) => a.includes(q))) {
      score = 60;
    } else if (provinceName.includes(q) || summaryNorm.includes(q)) {
      score = 52;
    } else {
      const tokens = q.split(" ").filter((t) => t.length > 0);
      if (tokens.length > 1) {
        const haystack = `${nameNorm} ${provinceName} ${aliasNorms.join(" ")} ${summaryNorm}`;
        if (tokens.every((t) => haystack.includes(t))) {
          score = 46;
        }
      }
    }

    if (score > 0) {
      scored.push({ score, place });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.place.nameVi.localeCompare(b.place.nameVi, "vi");
  });

  return scored.slice(0, limit).map((item) => item.place);
}

export interface SelectViewportVignettesBbox {
  readonly minLng: number;
  readonly minLat: number;
  readonly maxLng: number;
  readonly maxLat: number;
}

export interface SelectViewportVignettesOptions {
  readonly bbox?: SelectViewportVignettesBbox;
  readonly zoom: number;
  readonly maxCount?: number;
  readonly minDxPx?: number;
  readonly minDyPx?: number;
  readonly includeSovereignty?: boolean;
  readonly padRatio?: number;
  readonly project?: (lng: number, lat: number) => { readonly x: number; readonly y: number };
}

/**
 * Lọc tiểu họa theo khung nhìn (`bbox`), mức zoom (LOD) và độ ưu tiên để giữ DOM gọn nhẹ (<65 mục)
 * ngay cả khi danh mục địa danh vượt 1.000 điểm. Luôn ưu tiên giữ biểu tượng Hoàng Sa & Trường Sa.
 */
export function selectViewportVignettes<T extends AntiqueLandmarkVignetteSpec>(
  vignettes: readonly T[],
  options: SelectViewportVignettesOptions,
): T[] {
  const {
    bbox,
    zoom,
    maxCount = 60,
    minDxPx = 0,
    minDyPx = 0,
    includeSovereignty = true,
    padRatio = 0.14,
    project,
  } = options;

  let minLng = -180;
  let maxLng = 180;
  let minLat = -90;
  let maxLat = 90;

  if (bbox) {
    const spanLng = Math.max(0.05, bbox.maxLng - bbox.minLng);
    const spanLat = Math.max(0.05, bbox.maxLat - bbox.minLat);
    minLng = bbox.minLng - spanLng * padRatio;
    maxLng = bbox.maxLng + spanLng * padRatio;
    minLat = bbox.minLat - spanLat * padRatio;
    maxLat = bbox.maxLat + spanLat * padRatio;
  }

  const sovereignty: T[] = [];
  const candidates: T[] = [];

  for (const item of vignettes) {
    if (item.isSovereigntyBeacon) {
      if (includeSovereignty && (item.maxZoom === undefined || zoom <= item.maxZoom)) {
        sovereignty.push(item);
      }
      continue;
    }

    if (zoom < item.minZoom) continue;
    if (item.maxZoom !== undefined && zoom > item.maxZoom) continue;

    if (bbox) {
      if (
        item.lng < minLng ||
        item.lng > maxLng ||
        item.lat < minLat ||
        item.lat > maxLat
      ) {
        continue;
      }
    }

    candidates.push(item);
  }

  candidates.sort((a, b) => (b.priority ?? 50) - (a.priority ?? 50));

  const selected: T[] = [...sovereignty];
  if (selected.length >= maxCount) {
    return selected.slice(0, maxCount);
  }

  const placedPoints: Array<{ readonly x: number; readonly y: number }> = [];
  const checkCollision = project !== undefined && minDxPx > 0 && minDyPx > 0;

  for (const item of candidates) {
    if (selected.length >= maxCount) break;
    if (checkCollision) {
      const pt = project(item.lng, item.lat);
      const overlaps = placedPoints.some(
        (prev) => Math.abs(pt.x - prev.x) < minDxPx && Math.abs(pt.y - prev.y) < minDyPx,
      );
      if (overlaps) continue;
      placedPoints.push(pt);
    }
    selected.push(item);
  }

  return selected;
}
