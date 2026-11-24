import { type ProvinceInfo, VIETNAM_PROVINCES } from "@nghe-ke/shared";

/** Mục phường/xã/đặc khu tùy chọn để nạp bổ sung cho tìm kiếm địa danh offline (docs/15 S2-05). */
export interface WardSearchEntry {
  readonly code: string;
  readonly name: string;
  readonly provinceCode: string;
  readonly provinceName?: string;
  readonly lat: number;
  readonly lng: number;
}

export interface PlaceSearchResult {
  readonly code: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly subtitle: string;
  readonly targetZoom: number;
  readonly kind: "province" | "ward";
}

export interface PlaceSearchOptions {
  readonly wards?: readonly WardSearchEntry[];
  readonly limit?: number;
}

const PROVINCE_TARGET_ZOOM = 11;
const WARD_TARGET_ZOOM = 14.5;
const DEFAULT_SEARCH_LIMIT = 8;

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
}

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
        // Hỗ trợ gõ tắt bỏ tiền tố "tp." / "tp " trong tên trước sáp nhập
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
    },
    normalizedName,
    normalizedFullLabel,
    normalizedAliases: aliases,
  };
}

const PROVINCE_BY_CODE = new Map<string, ProvinceInfo>(
  VIETNAM_PROVINCES.map((province) => [province.code, province]),
);

const INDEXED_PROVINCES: readonly IndexedPlace[] = VIETNAM_PROVINCES.map(indexProvince);

function indexWard(ward: WardSearchEntry): IndexedPlace {
  const province = PROVINCE_BY_CODE.get(ward.provinceCode);
  const provinceName = ward.provinceName ?? province?.name ?? "";
  const subtitle = provinceName.length > 0 ? provinceName : "Việt Nam";
  const normalizedName = stripVietnameseDiacritics(ward.name);
  // Tách bỏ tiền tố "phuong " / "xa " / "dac khu " để gõ "hoi an" khớp nhanh "Phường Hội An"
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
    },
    normalizedName,
    normalizedFullLabel: normalizedName,
    normalizedAliases: aliases,
  };
}

function scoreIndexedPlace(item: IndexedPlace, query: string): number {
  if (item.normalizedName === query) return 100;
  if (item.normalizedName.startsWith(query)) return 88;
  if (item.normalizedFullLabel === query) return 84;

  // Khớp theo tiền tố của tên viết tắt / tên tỉnh cũ trước sáp nhập 34 tỉnh
  for (const alias of item.normalizedAliases) {
    if (alias === query) return 82;
    if (alias.startsWith(query)) return 74;
  }

  // Khớp ranh giới từ bên trong tên (ví dụ "hoi an" trong "phuong hoi an")
  if (item.normalizedName.includes(` ${query}`) || item.normalizedName.includes(query)) {
    return 70;
  }
  if (item.normalizedFullLabel.includes(query)) {
    return 62;
  }

  for (const alias of item.normalizedAliases) {
    if (alias.includes(query)) return 55;
  }

  // Hỗ trợ nhiều từ rời rạc đều xuất hiện trong tên + tên tỉnh sáp nhập
  const tokens = query.split(" ").filter((token) => token.length > 0);
  if (tokens.length > 1) {
    const haystack = `${item.normalizedFullLabel} ${item.normalizedAliases.join(" ")}`;
    if (tokens.every((token) => haystack.includes(token))) {
      return 45;
    }
  }

  return 0;
}

/**
 * Tìm địa danh hoàn toàn trên máy (offline 100%, không gọi dịch vụ ngoài):
 * - Tìm trên toàn bộ 34 tỉnh/thành Việt Nam (kể cả tên cũ trước sáp nhập như "quang nam" → "Đà Nẵng").
 * - Hỗ trợ tìm kèm danh sách phường/xã/đặc khu truyền thêm qua `options.wards`.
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
  const candidates: IndexedPlace[] =
    options.wards !== undefined && options.wards.length > 0
      ? [...INDEXED_PROVINCES, ...options.wards.map(indexWard)]
      : [...INDEXED_PROVINCES];

  const scored: Array<{ readonly score: number; readonly result: PlaceSearchResult }> = [];
  for (const candidate of candidates) {
    const score = scoreIndexedPlace(candidate, normalizedQuery);
    if (score > 0) {
      scored.push({ score, result: candidate.result });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.result.kind !== b.result.kind) {
      return a.result.kind === "province" ? -1 : 1;
    }
    return a.result.name.localeCompare(b.result.name, "vi");
  });

  return scored.slice(0, limit).map((entry) => entry.result);
}
