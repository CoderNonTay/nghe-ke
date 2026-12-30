import {
  haversineDistanceM,
  type ProvinceInfo,
  type RetentionStoryInput,
  VIETNAM_FAMOUS_PLACES_CATALOG,
  VIETNAM_PROVINCES,
  type VietnamFamousPlaceEntry,
} from "@nghe-ke/shared";

/** Mục phường/xã/đặc khu tùy chọn để nạp bổ sung cho tìm kiếm địa danh offline (docs/15 S2-05). */
export interface WardSearchEntry {
  readonly code: string;
  readonly name: string;
  readonly provinceCode: string;
  readonly provinceName?: string;
  readonly lat: number;
  readonly lng: number;
}

export type PlaceSearchKind = "province" | "ward" | "landmark" | "story" | "street";

export interface PlaceSearchResult {
  readonly code: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly subtitle: string;
  readonly targetZoom: number;
  readonly kind: PlaceSearchKind;
  readonly provinceCode?: string;
  readonly storyId?: string;
}

export interface PlaceSearchOptions {
  readonly wards?: readonly WardSearchEntry[];
  readonly stories?: readonly RetentionStoryInput[];
  readonly limit?: number;
}

const PROVINCE_TARGET_ZOOM = 11;
const WARD_TARGET_ZOOM = 14.5;
const STORY_TARGET_ZOOM = 15.2;
const STREET_TARGET_ZOOM = 16.0;
const DEFAULT_SEARCH_LIMIT = 12;

/**
 * Bỏ dấu tiếng Việt chuẩn hóa để tìm kiếm không dấu, không phân biệt hoa thường.
 * Xử lý riêng chữ `đ` / `Đ` trước khi tách dấu `NFD` vì `đ` không phải ký tự tổ hợp (docs/15 S2-05).
 */
export function stripVietnameseDiacritics(input: string): string {
  return input
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

interface IndexedPlace {
  readonly result: PlaceSearchResult;
  readonly normalizedName: string;
  readonly normalizedFullLabel: string;
  readonly normalizedAliases: readonly string[];
  readonly kindPriorityBonus: number;
}

const PROVINCE_BY_CODE = new Map<string, ProvinceInfo>(
  VIETNAM_PROVINCES.map((province) => [province.code, province]),
);

function getProvinceUnitLabel(unitType: ProvinceInfo["unitType"]): string {
  return unitType === "THANH_PHO" ? "Thành phố" : "Tỉnh";
}

function buildProvinceSubtitle(province: ProvinceInfo): string {
  const unitLabel = getProvinceUnitLabel(province.unitType);
  if (province.mergedFrom !== null && province.mergedFrom.trim().length > 0) {
    return `${unitLabel} · ${province.mergedFrom}`;
  }
  return `${unitLabel} · Việt Nam`;
}

function indexProvince(province: ProvinceInfo): IndexedPlace {
  const unitLabel = getProvinceUnitLabel(province.unitType);
  const normalizedName = stripVietnameseDiacritics(province.name);
  const normalizedFullLabel = stripVietnameseDiacritics(`${unitLabel} ${province.name}`);

  const aliases: string[] = [];
  if (province.unitType === "THANH_PHO") {
    aliases.push(stripVietnameseDiacritics(`tp ${province.name}`));
    aliases.push(stripVietnameseDiacritics(`tp. ${province.name}`));
  }
  if (province.mergedFrom !== null) {
    for (const part of province.mergedFrom.split(",")) {
      const normalizedPart = stripVietnameseDiacritics(part);
      if (normalizedPart.length > 0) {
        aliases.push(normalizedPart);
        const withoutTp = normalizedPart.replace(/^tp\.?\s+/, "").trim();
        if (withoutTp.length > 0 && withoutTp !== normalizedPart) {
          aliases.push(withoutTp);
        }
      }
    }
  }

  return {
    result: {
      code: province.code,
      name: province.name,
      lat: province.centerLat,
      lng: province.centerLng,
      subtitle: buildProvinceSubtitle(province),
      targetZoom: PROVINCE_TARGET_ZOOM,
      kind: "province",
      provinceCode: province.code,
    },
    normalizedName,
    normalizedFullLabel,
    normalizedAliases: aliases,
    kindPriorityBonus: 4,
  };
}

function indexFamousPlace(place: VietnamFamousPlaceEntry): IndexedPlace {
  const province = PROVINCE_BY_CODE.get(place.provinceCode);
  const provinceName = province?.name ?? "Việt Nam";
  const normalizedName = stripVietnameseDiacritics(place.nameVi);
  const normalizedFullLabel = stripVietnameseDiacritics(`${place.nameVi} ${provinceName}`);
  const aliases = place.aliases
    .map((alias) => stripVietnameseDiacritics(alias))
    .filter((alias) => alias.length > 0);
  if (place.summary.trim().length > 0) {
    aliases.push(stripVietnameseDiacritics(place.summary));
  }

  return {
    result: {
      code: place.id,
      name: place.nameVi,
      lat: place.lat,
      lng: place.lng,
      subtitle: `${provinceName} · ${place.hasVignette ? "Biểu tượng 2D" : "Danh thắng"}`,
      targetZoom: place.targetZoom,
      kind: "landmark",
      provinceCode: place.provinceCode,
    },
    normalizedName,
    normalizedFullLabel,
    normalizedAliases: aliases,
    kindPriorityBonus: place.hasVignette ? 2 : 1,
  };
}

const INDEXED_PROVINCES: readonly IndexedPlace[] = VIETNAM_PROVINCES.map(indexProvince);
const INDEXED_FAMOUS_PLACES: readonly IndexedPlace[] =
  VIETNAM_FAMOUS_PLACES_CATALOG.map(indexFamousPlace);

/** 8 điểm đến tiêu biểu gợi ý nhanh khi người dùng vừa chạm vào ô tìm kiếm. */
export const QUICK_POPULAR_PLACES: readonly PlaceSearchResult[] = [
  "thap-rua",
  "chua-mot-cot",
  "ngo-mon",
  "cau-vang-ba-na",
  "chua-cau",
  "ga-da-lat",
  "cho-ben-thanh",
  "dinh-cau-phu-quoc",
  "hai-dang-hs",
  "hai-dang-ts",
]
  .map((id) => INDEXED_FAMOUS_PLACES.find((item) => item.result.code === id)?.result)
  .filter((item): item is PlaceSearchResult => item !== undefined);

function indexWard(ward: WardSearchEntry): IndexedPlace {
  const province = PROVINCE_BY_CODE.get(ward.provinceCode);
  const provinceName = ward.provinceName ?? province?.name ?? "";
  const subtitle = provinceName.length > 0 ? provinceName : "Việt Nam";
  const normalizedName = stripVietnameseDiacritics(ward.name);
  const shortName = normalizedName.replace(/^(?:phuong|xa|dac khu)\s+/, "").trim();
  const aliases: string[] = [];
  if (shortName.length > 0 && shortName !== normalizedName) {
    aliases.push(shortName);
  }
  if (provinceName.length > 0) {
    aliases.push(stripVietnameseDiacritics(`${ward.name} ${provinceName}`));
  }

  return {
    result: {
      code: ward.code,
      name: ward.name,
      lat: ward.lat,
      lng: ward.lng,
      subtitle,
      targetZoom: WARD_TARGET_ZOOM,
      kind: "ward",
      provinceCode: ward.provinceCode,
    },
    normalizedName,
    normalizedFullLabel: normalizedName,
    normalizedAliases: aliases,
    kindPriorityBonus: 3,
  };
}

function indexStory(story: RetentionStoryInput): IndexedPlace {
  const province = PROVINCE_BY_CODE.get(story.province_code);
  const provinceName = story.province_name ?? province?.name ?? "Việt Nam";
  const wardName = story.ward_display_name ?? story.ward_or_commune_name ?? "";
  const subtitle = wardName ? `${wardName}, ${provinceName}` : provinceName;
  const normalizedName = stripVietnameseDiacritics(story.title);
  const aliases: string[] = [];
  if (story.place_label) aliases.push(stripVietnameseDiacritics(story.place_label));
  if (wardName) aliases.push(stripVietnameseDiacritics(wardName));

  return {
    result: {
      code: `story-${story.id}`,
      name: story.title,
      lat: story.lat,
      lng: story.lng,
      subtitle,
      targetZoom: STORY_TARGET_ZOOM,
      kind: "story",
      provinceCode: story.province_code,
      storyId: story.id,
    },
    normalizedName,
    normalizedFullLabel: stripVietnameseDiacritics(`${story.title} ${subtitle}`),
    normalizedAliases: aliases,
    kindPriorityBonus: 0,
  };
}

function scoreIndexedPlace(item: IndexedPlace, query: string): number {
  const bonus = item.kindPriorityBonus;
  if (item.normalizedName === query) return 100 + bonus;
  if (item.normalizedName.startsWith(query)) return 88 + bonus;
  if (item.normalizedFullLabel === query) return 85 + bonus;

  for (const alias of item.normalizedAliases) {
    if (alias === query) return 82 + bonus;
    if (alias.startsWith(query)) return 74 + bonus;
  }

  if (item.normalizedName.includes(` ${query}`) || item.normalizedName.includes(query)) {
    return 70 + bonus;
  }
  if (item.normalizedFullLabel.includes(query)) {
    return 62 + bonus;
  }

  for (const alias of item.normalizedAliases) {
    if (alias.includes(query)) return 55 + bonus;
  }

  const tokens = query.split(" ").filter((token) => token.length > 0);
  if (tokens.length > 1) {
    const haystack = `${item.normalizedFullLabel} ${item.normalizedAliases.join(" ")}`;
    if (tokens.every((token) => haystack.includes(token))) {
      return 45 + bonus;
    }
  }

  return 0;
}

/**
 * Tìm full địa danh trên máy (offline 100%, phản hồi tức thì 0ms):
 * - Toàn bộ 34 tỉnh/thành mới (kèm tên tỉnh trước sáp nhập).
 * - Toàn bộ >1.000 địa danh & danh lam thắng cảnh nổi tiếng Việt Nam (phủ 34 tỉnh/thành + Hoàng Sa, Trường Sa).
 * - Phường/xã/đặc khu truyền thêm qua `options.wards` và kho câu chuyện địa phương `options.stories`.
 */
export function searchPlaces(
  query: string,
  options: PlaceSearchOptions = {},
): PlaceSearchResult[] {
  const normalizedQuery = stripVietnameseDiacritics(query);
  if (normalizedQuery.length === 0) {
    return [];
  }

  const limit = Math.max(1, options.limit ?? DEFAULT_SEARCH_LIMIT);
  const candidates: IndexedPlace[] = [...INDEXED_PROVINCES, ...INDEXED_FAMOUS_PLACES];

  if (options.wards !== undefined && options.wards.length > 0) {
    for (const ward of options.wards) {
      candidates.push(indexWard(ward));
    }
  }
  if (options.stories !== undefined && options.stories.length > 0) {
    for (const story of options.stories) {
      candidates.push(indexStory(story));
    }
  }

  const scored: Array<{ readonly score: number; readonly result: PlaceSearchResult }> = [];
  for (const candidate of candidates) {
    const score = scoreIndexedPlace(candidate, normalizedQuery);
    if (score > 0) {
      scored.push({ score, result: candidate.result });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.result.name.localeCompare(b.result.name, "vi");
  });

  const seen = new Set<string>();
  const deduped: PlaceSearchResult[] = [];
  for (const entry of scored) {
    const key = `${entry.result.kind}:${stripVietnameseDiacritics(entry.result.name)}:${entry.result.provinceCode ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(entry.result);
    if (deduped.length >= limit) break;
  }

  return deduped;
}

function findNearestProvinceName(lat: number, lng: number): ProvinceInfo {
  let nearest = VIETNAM_PROVINCES[0] as ProvinceInfo;
  let minDist = Number.POSITIVE_INFINITY;
  for (const province of VIETNAM_PROVINCES) {
    const dist = haversineDistanceM(lat, lng, province.centerLat, province.centerLng);
    if (dist < minDist) {
      minDist = dist;
      nearest = province;
    }
  }
  return nearest;
}

function sanitizeOnlineSubtitle(raw: string): string {
  // Loại bỏ đơn vị hành chính cũ nếu nhà cung cấp OSM vẫn còn gắn trong chuỗi trả về
  return raw
    .replace(/\b(?:Qu\u1eadn|Huy\u1ec7n|Th\u1ecb x\u00e3)\s+[^,]+,?\s*/gi, "")
    .replace(/\s*,\s*,/g, ",")
    .replace(/^,\s*|,\s*$/g, "")
    .trim();
}

interface PhotonFeature {
  readonly geometry?: { readonly coordinates?: readonly [number, number] };
  readonly properties?: {
    readonly osm_id?: number;
    readonly name?: string;
    readonly street?: string;
    readonly locality?: string;
    readonly city?: string;
    readonly state?: string;
    readonly countrycode?: string;
  };
}

/**
 * Tìm địa chỉ, tên đường, con ngõ và điểm đến mở rộng trực tuyến trong phạm vi Việt Nam (TD-63):
 * - Chỉ gửi từ khóa công khai người dùng gõ (tuyệt đối không gửi GPS cá nhân).
 * - Khóa phạm vi tọa độ Việt Nam (`8.1..23.5`, `102.1..117.5`) và gắn chuẩn tên 34 tỉnh/thành mới.
 * - Trả mảng rỗng an toàn khi ngoại tuyến hoặc hủy yêu cầu.
 */
export async function searchVietnamOnlinePlaces(
  query: string,
  signal?: AbortSignal,
): Promise<PlaceSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  if (typeof fetch !== "function") return [];

  try {
    const url =
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}` +
      "&bbox=102.1,8.1,117.5,23.5&limit=6";
    const res = await fetch(url, {
      method: "GET",
      signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { readonly features?: readonly PhotonFeature[] };
    if (!Array.isArray(payload?.features)) return [];

    const out: PlaceSearchResult[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < payload.features.length; i += 1) {
      const f = payload.features[i];
      const coords = f?.geometry?.coordinates;
      const props = f?.properties;
      if (!coords || coords.length < 2 || !props) continue;
      const [lng, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      if (lat < 8.1 || lat > 23.5 || lng < 102.1 || lng > 117.5) continue;
      if (props.countrycode && props.countrycode.toUpperCase() !== "VN") continue;

      const primaryName = (props.name ?? props.street ?? "").trim();
      if (primaryName.length === 0) continue;

      const nearestProvince = findNearestProvinceName(lat, lng);
      const rawLocality = [props.street, props.locality]
        .filter((s): s is string => Boolean(s && s.trim().length > 0 && s.trim() !== primaryName))
        .join(", ");
      const cleanedLocality = sanitizeOnlineSubtitle(rawLocality);
      const subtitle = cleanedLocality
        ? `${cleanedLocality} · ${nearestProvince.name}`
        : `${nearestProvince.name} · Việt Nam`;

      const dedupeKey = `${stripVietnameseDiacritics(primaryName)}:${nearestProvince.code}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      out.push({
        code: `osm-${props.osm_id ?? i}-${i}`,
        name: primaryName,
        lat,
        lng,
        subtitle,
        targetZoom: STREET_TARGET_ZOOM,
        kind: "street",
        provinceCode: nearestProvince.code,
      });
    }
    return out;
  } catch {
    return [];
  }
}
