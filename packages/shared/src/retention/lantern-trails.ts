import { haversineDistanceM } from "../fuzzy-pinning.js";
import {
  computeCompassBearingDeg,
  formatCompassDirectionVi,
  formatDistanceVi,
} from "./fog-and-clues.js";
import type {
  ArtifactId,
  LanternTrail,
  LanternTrailProgress,
  LanternTrailStageMeta,
  LanternTrailStop,
  RetentionStoryInput,
} from "./types.js";

export type {
  LanternTrail,
  LanternTrailProgress,
  LanternTrailStageMeta,
  LanternTrailStop,
} from "./types.js";

export const ROMAN_STOP_NUMERALS = ["I", "II", "III", "IV", "V"] as const;

const MIN_TRAIL_STOPS = 3;
const MAX_TRAIL_STOPS = 5;
const MIN_STOP_SEPARATION_M = 60;
const NEARBY_CITY_FALLBACK_M = 100_000;

interface CityTrailSpec {
  readonly kind: "city";
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly anchorLat: number;
  readonly anchorLng: number;
  readonly targetStops: number;
  readonly completionSealTitle: string;
  readonly rewardArtifactId: ArtifactId;
}

interface MaritimeTrailSpec {
  readonly kind: "maritime";
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly provinceCodes: readonly string[];
  readonly coastalFallbackCodes: readonly string[];
  readonly targetStops: number;
  readonly completionSealTitle: string;
  readonly rewardArtifactId: ArtifactId;
}

type TrailSpec = CityTrailSpec | MaritimeTrailSpec;

export const CURATED_TRAIL_SPECS: readonly TrailSpec[] = [
  {
    kind: "city",
    id: "thang-long-ho-guom",
    title: "Đêm Thăng Long Quanh Hồ Gươm",
    subtitle: "Men theo vòm gạch cổ, mặt hồ và những ngõ phố trăm năm",
    provinceCode: "01",
    provinceName: "TP. Hà Nội",
    anchorLat: 21.0285,
    anchorLng: 105.8542,
    targetStops: 5,
    completionSealTitle: "Ấn Đèn Thăng Long",
    rewardArtifactId: "khue-van-cac",
  },
  {
    kind: "city",
    id: "dau-xua-song-huong",
    title: "Dấu Xưa Sông Hương",
    subtitle: "Từ kinh thành rêu phong đến bến nước trầm mặc đôi bờ Hương Giang",
    provinceCode: "46",
    provinceName: "TP. Huế",
    anchorLat: 16.4637,
    anchorLng: 107.5909,
    targetStops: 4,
    completionSealTitle: "Ấn Hương Giang Cổ",
    rewardArtifactId: "non-la-bai-tho",
  },
  {
    kind: "city",
    id: "da-lat-man-suong",
    title: "Đà Lạt Trong Màn Sương",
    subtitle: "Lối thông đêm sương phủ quanh hồ Xuân Hương và biệt thự cổ",
    provinceCode: "68",
    provinceName: "Lâm Đồng",
    anchorLat: 11.9404,
    anchorLng: 108.4583,
    targetStops: 4,
    completionSealTitle: "Ấn Ngàn Thông Sương",
    rewardArtifactId: "dan-da-tay-nguyen",
  },
  {
    kind: "city",
    id: "sai-gon-dem-mua",
    title: "Sài Gòn Đêm Mưa",
    subtitle: "Ánh đèn vàng hẻm nhỏ, bến sông cũ và ký ức phố thị phương Nam",
    provinceCode: "79",
    provinceName: "TP. Hồ Chí Minh",
    anchorLat: 10.7769,
    anchorLng: 106.7009,
    targetStops: 5,
    completionSealTitle: "Ấn Bến Nghé Đêm Mưa",
    rewardArtifactId: "gom-bien-hoa",
  },
  {
    kind: "maritime",
    id: "hai-trinh-bien-dao",
    title: "Hải Trình Biển Đảo",
    subtitle: "Hải đăng và ký ức chủ quyền từ Hoàng Sa, Trường Sa đến Côn Đảo",
    provinceCode: "48",
    provinceName: "Biển Đông · Việt Nam",
    provinceCodes: ["48", "56"],
    coastalFallbackCodes: ["22", "31", "51", "91", "96"],
    targetStops: 5,
    completionSealTitle: "Ấn Hải Trình Biển Đông",
    rewardArtifactId: "hai-dang-bien-dao",
  },
];

const HOANG_SA_PATTERN = /hoàng\s*sa|hoang\s*sa/i;
const TRUONG_SA_PATTERN = /trường\s*sa|truong\s*sa|song\s*tử\s*tây|đảo\s*sinh\s*tồn/i;
const CON_DAO_PATTERN = /côn\s*đảo|con\s*dao|hàng\s*dương/i;
const COASTAL_ISLAND_PATTERN =
  /lý\s*sơn|cù\s*lao|sơn\s*trà|hải\s*đăng|phú\s*quốc|cát\s*bà|hòn\s*khoai|đảo|biển/i;

function storySearchBlob(story: RetentionStoryInput): string {
  const ward = story.ward_display_name ?? story.ward_or_commune_name ?? "";
  const place = story.place_label ?? "";
  return `${story.title} ${place} ${ward}`;
}

function isStoryUnlocked(
  story: RetentionStoryInput,
  unlockedIds?: ReadonlySet<string>,
): boolean {
  if (unlockedIds?.has(story.id)) return true;
  if (story.unlock_state && story.unlock_state !== "LOCKED") return true;
  if (story.viewer && story.viewer.unlock_state !== "LOCKED") return true;
  return false;
}

function isValidCoordinateStory(story: RetentionStoryInput): boolean {
  return Number.isFinite(story.lat) && Number.isFinite(story.lng);
}

function getTrendingScore(story: RetentionStoryInput): number {
  return typeof story.trending_score === "number" && Number.isFinite(story.trending_score)
    ? story.trending_score
    : 0;
}

export function formatTrailStopRoman(order: number): string {
  const index = Math.max(0, Math.min(ROMAN_STOP_NUMERALS.length - 1, Math.floor(order) - 1));
  return ROMAN_STOP_NUMERALS[index] ?? String(order);
}

function selectDistinctStops<T extends RetentionStoryInput>(
  rankedCandidates: readonly T[],
  targetCount: number,
): T[] {
  const cappedTarget = Math.min(MAX_TRAIL_STOPS, Math.max(1, targetCount));
  const chosen: T[] = [];
  const deferred: T[] = [];

  for (const candidate of rankedCandidates) {
    if (chosen.length >= cappedTarget) break;
    const tooClose = chosen.some(
      (existing) =>
        haversineDistanceM(existing.lat, existing.lng, candidate.lat, candidate.lng) <
        MIN_STOP_SEPARATION_M,
    );
    if (tooClose) {
      deferred.push(candidate);
      continue;
    }
    chosen.push(candidate);
  }

  for (const fallback of deferred) {
    if (chosen.length >= cappedTarget) break;
    chosen.push(fallback);
  }

  return chosen;
}

function orderNearestNeighbor<T extends RetentionStoryInput>(
  stops: readonly T[],
  startIndex: number,
): T[] {
  if (stops.length <= 1) return [...stops];
  const remaining = [...stops];
  const safeStart = Math.max(0, Math.min(remaining.length - 1, startIndex));
  const first = remaining.splice(safeStart, 1)[0];
  if (!first) return [];
  const ordered: T[] = [first];

  while (remaining.length > 0) {
    const current = ordered[ordered.length - 1];
    if (!current) break;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i];
      if (!candidate) continue;
      const dist = haversineDistanceM(current.lat, current.lng, candidate.lat, candidate.lng);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    if (next) ordered.push(next);
  }

  return ordered;
}

function computeTrailDistanceKm(orderedStops: readonly RetentionStoryInput[]): number {
  if (orderedStops.length < 2) return 0;
  let totalMeters = 0;
  for (let i = 0; i < orderedStops.length - 1; i += 1) {
    const a = orderedStops[i];
    const b = orderedStops[i + 1];
    if (!a || !b) continue;
    totalMeters += haversineDistanceM(a.lat, a.lng, b.lat, b.lng);
  }
  const km = totalMeters / 1000;
  if (km === 0) return 0;
  return Math.max(0.1, Math.round(km * 10) / 10);
}

function buildCityTrail<T extends RetentionStoryInput>(
  spec: CityTrailSpec,
  pool: readonly T[],
  unlockedIds?: ReadonlySet<string>,
): LanternTrail<T> | null {
  const sortByAnchorAndScore = (a: T, b: T) => {
    const distA = haversineDistanceM(spec.anchorLat, spec.anchorLng, a.lat, a.lng);
    const distB = haversineDistanceM(spec.anchorLat, spec.anchorLng, b.lat, b.lng);
    if (Math.abs(distA - distB) > 25) return distA - distB;
    return getTrendingScore(b) - getTrendingScore(a);
  };

  const inProvince = pool.filter((s) => s.province_code === spec.provinceCode).sort(sortByAnchorAndScore);
  const candidates: T[] = [...inProvince];

  if (candidates.length < MIN_TRAIL_STOPS) {
    const seenIds = new Set(candidates.map((s) => s.id));
    const nearbyFallback = pool
      .filter(
        (s) =>
          !seenIds.has(s.id) &&
          haversineDistanceM(spec.anchorLat, spec.anchorLng, s.lat, s.lng) <= NEARBY_CITY_FALLBACK_M,
      )
      .sort(sortByAnchorAndScore);
    for (const s of nearbyFallback) {
      candidates.push(s);
      if (candidates.length >= MIN_TRAIL_STOPS) break;
    }
  }

  if (candidates.length === 0) return null;

  const target =
    candidates.length >= MIN_TRAIL_STOPS
      ? Math.min(spec.targetStops, candidates.length)
      : candidates.length;
  const selected = selectDistinctStops(candidates, target);
  if (selected.length === 0) return null;

  const ordered = orderNearestNeighbor(selected, 0);
  const stops: LanternTrailStop<T>[] = ordered.map((story, idx) => ({
    story,
    order: idx + 1,
    unlocked: isStoryUnlocked(story, unlockedIds),
  }));

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    provinceCode: spec.provinceCode,
    provinceName: spec.provinceName,
    totalDistanceKm: computeTrailDistanceKm(ordered),
    stops,
    completionSealTitle: spec.completionSealTitle,
    rewardArtifactId: spec.rewardArtifactId,
  };
}

function buildMaritimeTrail<T extends RetentionStoryInput>(
  spec: MaritimeTrailSpec,
  pool: readonly T[],
  unlockedIds?: ReadonlySet<string>,
): LanternTrail<T> | null {
  const provinceSet = new Set(spec.provinceCodes);
  const coastalSet = new Set(spec.coastalFallbackCodes);

  const hoangSa: T[] = [];
  const truongSa: T[] = [];
  const conDao: T[] = [];
  const islandFallback: T[] = [];
  const provinceFallback: T[] = [];
  const coastalProvinceFallback: T[] = [];

  for (const story of pool) {
    const text = storySearchBlob(story);
    if (HOANG_SA_PATTERN.test(text)) {
      hoangSa.push(story);
    } else if (TRUONG_SA_PATTERN.test(text)) {
      truongSa.push(story);
    } else if (CON_DAO_PATTERN.test(text)) {
      conDao.push(story);
    } else if (COASTAL_ISLAND_PATTERN.test(text)) {
      islandFallback.push(story);
    } else if (provinceSet.has(story.province_code)) {
      provinceFallback.push(story);
    } else if (coastalSet.has(story.province_code)) {
      coastalProvinceFallback.push(story);
    }
  }

  const byScoreDesc = (a: T, b: T) => getTrendingScore(b) - getTrendingScore(a);
  hoangSa.sort(byScoreDesc);
  truongSa.sort(byScoreDesc);
  conDao.sort(byScoreDesc);
  islandFallback.sort(byScoreDesc);
  provinceFallback.sort(byScoreDesc);
  coastalProvinceFallback.sort(byScoreDesc);

  const prioritized: T[] = [];
  const seenIds = new Set<string>();
  const pushUnique = (story: T | undefined) => {
    if (!story || seenIds.has(story.id)) return;
    seenIds.add(story.id);
    prioritized.push(story);
  };

  pushUnique(hoangSa[0]);
  pushUnique(truongSa[0]);
  pushUnique(conDao[0]);
  pushUnique(truongSa[1]);
  pushUnique(hoangSa[1]);
  for (const s of hoangSa.slice(2)) pushUnique(s);
  for (const s of truongSa.slice(2)) pushUnique(s);
  for (const s of conDao.slice(1)) pushUnique(s);
  for (const s of islandFallback) pushUnique(s);
  for (const s of provinceFallback) pushUnique(s);
  for (const s of coastalProvinceFallback) pushUnique(s);

  if (prioritized.length === 0) return null;

  const target =
    prioritized.length >= MIN_TRAIL_STOPS
      ? Math.min(spec.targetStops, prioritized.length)
      : prioritized.length;
  const selected = selectDistinctStops(prioritized, target);
  if (selected.length === 0) return null;

  let northIdx = 0;
  for (let i = 1; i < selected.length; i += 1) {
    const candidate = selected[i];
    const currentNorth = selected[northIdx];
    if (candidate && currentNorth && candidate.lat > currentNorth.lat) {
      northIdx = i;
    }
  }

  const ordered = orderNearestNeighbor(selected, northIdx);
  const stops: LanternTrailStop<T>[] = ordered.map((story, idx) => ({
    story,
    order: idx + 1,
    unlocked: isStoryUnlocked(story, unlockedIds),
  }));

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    provinceCode: spec.provinceCode,
    provinceName: spec.provinceName,
    totalDistanceKm: computeTrailDistanceKm(ordered),
    stops,
    completionSealTitle: spec.completionSealTitle,
    rewardArtifactId: spec.rewardArtifactId,
  };
}

export function buildLanternTrails<T extends RetentionStoryInput>(
  allStories: readonly T[],
  unlockedIds?: ReadonlySet<string>,
): readonly LanternTrail<T>[] {
  const uniqueStories: T[] = [];
  const seen = new Set<string>();
  for (const story of allStories) {
    if (!isValidCoordinateStory(story) || seen.has(story.id)) continue;
    seen.add(story.id);
    uniqueStories.push(story);
  }

  if (uniqueStories.length === 0) return [];

  const trails: LanternTrail<T>[] = [];
  for (const spec of CURATED_TRAIL_SPECS) {
    const built =
      spec.kind === "city"
        ? buildCityTrail(spec, uniqueStories, unlockedIds)
        : buildMaritimeTrail(spec, uniqueStories, unlockedIds);
    if (built) {
      trails.push(built);
    }
  }
  return trails;
}

export function computeTrailBounds<T extends RetentionStoryInput>(
  trail: LanternTrail<T> | null,
): [[number, number], [number, number]] | null {
  if (!trail || trail.stops.length === 0) return null;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;

  for (const stop of trail.stops) {
    const { lat, lng } = stop.story;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  if (!Number.isFinite(minLng) || !Number.isFinite(minLat)) return null;

  const padLng = Math.max(0.008, (maxLng - minLng) * 0.14);
  const padLat = Math.max(0.006, (maxLat - minLat) * 0.14);
  return [
    [minLng - padLng, minLat - padLat],
    [maxLng + padLng, maxLat + padLat],
  ];
}

export function computeTrailProgress<T extends RetentionStoryInput>(
  trail: LanternTrail<T>,
): LanternTrailProgress {
  const spec = CURATED_TRAIL_SPECS.find((item) => item.id === trail.id);
  const completionSealTitle =
    trail.completionSealTitle ?? spec?.completionSealTitle ?? "Ấn Hoàn Thành Cung Đường";
  const rewardArtifactId =
    trail.rewardArtifactId ?? spec?.rewardArtifactId ?? "ong-que-son-mai";

  let completedCount = 0;
  const stages: LanternTrailStageMeta[] = trail.stops.map((stop, idx) => {
    if (stop.unlocked) {
      completedCount += 1;
    }
    const roman = formatTrailStopRoman(stop.order);
    const placeLabel =
      stop.story.place_label?.trim() ||
      stop.story.ward_display_name?.trim() ||
      "điểm hẹn bản địa";
    const ward = stop.story.ward_display_name?.trim();
    const prevStop = idx > 0 ? trail.stops[idx - 1] : undefined;
    const isClueOpen = stop.unlocked || idx === 0 || Boolean(prevStop?.unlocked);

    let cluePrompt: string;
    if (stop.unlocked) {
      cluePrompt = `Đã khai ấn Chặng ${roman} tại ${placeLabel}: «${stop.story.title}».`;
    } else if (!isClueOpen) {
      cluePrompt = `Hoàn thành Chặng ${formatTrailStopRoman(stop.order - 1)} để hé lộ manh mối chặng này.`;
    } else if (idx === 0) {
      cluePrompt = `Điểm khởi hành tại ${placeLabel}${ward ? ` (${ward})` : ""} — khai ấn «${stop.story.title}» để thắp sáng chặng đầu.`;
    } else {
      cluePrompt = `Manh mối Chặng ${roman}: theo ánh đèn tới ${placeLabel}${ward ? ` (${ward})` : ""} để mở câu chuyện «${stop.story.title}».`;
    }

    let directionalHint: string;
    if (!prevStop) {
      directionalHint = `Khởi điểm tại ${placeLabel} (${trail.provinceName})`;
    } else if (
      Number.isFinite(prevStop.story.lat) &&
      Number.isFinite(prevStop.story.lng) &&
      Number.isFinite(stop.story.lat) &&
      Number.isFinite(stop.story.lng)
    ) {
      const distMeters = Math.round(
        haversineDistanceM(
          prevStop.story.lat,
          prevStop.story.lng,
          stop.story.lat,
          stop.story.lng,
        ),
      );
      const bearingDeg = computeCompassBearingDeg(
        prevStop.story.lat,
        prevStop.story.lng,
        stop.story.lat,
        stop.story.lng,
      );
      const dirVi = formatCompassDirectionVi(bearingDeg);
      const distLabel = formatDistanceVi(distMeters);
      directionalHint = `Từ Chặng ${formatTrailStopRoman(prevStop.order)} đi hướng ${dirVi} khoảng ${distLabel}`;
    } else {
      directionalHint = `Tiếp nối từ Chặng ${formatTrailStopRoman(prevStop.order)} tới ${placeLabel}`;
    }

    return {
      order: stop.order,
      milestoneLabel: `Chặng ${roman} · ${placeLabel}`,
      cluePrompt,
      directionalHint,
    };
  });

  const totalCount = trail.stops.length;
  return {
    trailId: trail.id,
    completedCount,
    totalCount,
    isCompleted: totalCount > 0 && completedCount === totalCount,
    completionSealTitle,
    rewardArtifactId,
    stages,
  };
}
