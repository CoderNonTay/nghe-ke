import type { StoryCategory } from "@nghe-ke/shared";
import { normalizeVietnameseSearch, PROVINCE_BY_CODE } from "../../demo/demo-data";
import { getProvinceSealMotifId, type RegionalSealMotifId } from "./RegionalSealGlyphs";

export type StoryArtworkId =
  | "hanoi-o-quan-chuong"
  | "hue-cau-truong-tien"
  | "dalat-rung-thong"
  | "saigon-cau-mong"
  | "mekong-rung-tram"
  | "biendong-hai-dang"
  | "vietnam-mystery-lantern";

export interface StoryArtworkAsset {
  readonly id: StoryArtworkId;
  readonly monogram: string;
  readonly regionBadge: string;
  readonly regionMood: string;
  readonly sealMotifId: RegionalSealMotifId;
  readonly accentDay: string;
  readonly accentNight: string;
  readonly tintDay: string;
  readonly tintNight: string;
  readonly coordLabel: string;
  readonly provinceBadge: string;
  readonly safeTextZone: "left" | "top-left" | "top" | "bottom";
}

export const STORY_ARTWORK_ASSETS: Readonly<Record<StoryArtworkId, StoryArtworkAsset>> = {
  "hanoi-o-quan-chuong": {
    id: "hanoi-o-quan-chuong",
    monogram: "HN",
    regionBadge: "Kinh Kỳ · Bắc Bộ",
    regionMood: "Kinh kỳ phố cổ · Bắc Bộ",
    sealMotifId: "thap-rua",
    accentDay: "#9E3B28",
    accentNight: "#C98A3A",
    tintDay: "#EFE8DA",
    tintNight: "#1D1815",
    coordLabel: "21.03°N · 105.85°E",
    provinceBadge: "Đồng Bằng Sông Hồng",
    safeTextZone: "bottom",
  },
  "hue-cau-truong-tien": {
    id: "hue-cau-truong-tien",
    monogram: "H",
    regionBadge: "Cố Đô · Miền Trung",
    regionMood: "Sông Hương cố đô · Miền Trung",
    sealMotifId: "ngo-mon",
    accentDay: "#9E3B28",
    accentNight: "#C98A3A",
    tintDay: "#EFE8DA",
    tintNight: "#1D1815",
    coordLabel: "16.46°N · 107.59°E",
    provinceBadge: "Duyên Hải Miền Trung",
    safeTextZone: "top-left",
  },
  "dalat-rung-thong": {
    id: "dalat-rung-thong",
    monogram: "CN",
    regionBadge: "Cao Nguyên · Tây Nguyên",
    regionMood: "Đồi thông sương mù · Cao nguyên",
    sealMotifId: "rung-thong",
    accentDay: "#2A5C55",
    accentNight: "#8CBAB2",
    tintDay: "#EFE8DA",
    tintNight: "#1A1714",
    coordLabel: "11.94°N · 108.44°E",
    provinceBadge: "Tây Nguyên & Miền Núi",
    safeTextZone: "top-left",
  },
  "saigon-cau-mong": {
    id: "saigon-cau-mong",
    monogram: "SG",
    regionBadge: "Bến Nghé · Đông Nam Bộ",
    regionMood: "Phố cũ Bến Nghé · Đông Nam Bộ",
    sealMotifId: "cau-vong",
    accentDay: "#9E3B28",
    accentNight: "#C98A3A",
    tintDay: "#EFE8DA",
    tintNight: "#1D1815",
    coordLabel: "10.77°N · 106.70°E",
    provinceBadge: "Đông Nam Bộ",
    safeTextZone: "top",
  },
  "mekong-rung-tram": {
    id: "mekong-rung-tram",
    monogram: "CL",
    regionBadge: "Cửu Long · Tây Nam Bộ",
    regionMood: "Sông nước rừng tràm · Tây Nam Bộ",
    sealMotifId: "song-nuoc",
    accentDay: "#2A5C55",
    accentNight: "#8CBAB2",
    tintDay: "#EFE8DA",
    tintNight: "#1A1714",
    coordLabel: "9.25°N · 105.15°E",
    provinceBadge: "Đồng Bằng Sông Cửu Long",
    safeTextZone: "top",
  },
  "biendong-hai-dang": {
    id: "biendong-hai-dang",
    monogram: "BĐ",
    regionBadge: "Biển Đảo Việt Nam",
    regionMood: "Hải đăng sóng bạc · Biển Đảo Việt Nam",
    sealMotifId: "hai-dang",
    accentDay: "#9E3B28",
    accentNight: "#C98A3A",
    tintDay: "#EFE8DA",
    tintNight: "#1D1815",
    coordLabel: "16.53°N · 111.62°E",
    provinceBadge: "Hoàng Sa · Trường Sa · Duyên Hải",
    safeTextZone: "top-left",
  },
  "vietnam-mystery-lantern": {
    id: "vietnam-mystery-lantern",
    monogram: "VN",
    regionBadge: "Dạ Đàm Đất Việt",
    regionMood: "Ngõ cổ đèn lồng · Dạ Đàm Đất Việt",
    sealMotifId: "mai-dinh",
    accentDay: "#9E3B28",
    accentNight: "#E07A68",
    tintDay: "#EFE8DA",
    tintNight: "#1D1815",
    coordLabel: "15.88°N · 108.33°E",
    provinceBadge: "34 Tỉnh/Thành Việt Nam",
    safeTextZone: "left",
  },
};

export const PROVINCE_ARTWORK_MAP: Readonly<Record<string, StoryArtworkId>> = {
  "01": "hanoi-o-quan-chuong",
  "24": "hanoi-o-quan-chuong",
  "25": "hanoi-o-quan-chuong",
  "33": "hanoi-o-quan-chuong",
  "37": "hanoi-o-quan-chuong",
  "19": "vietnam-mystery-lantern",
  "20": "vietnam-mystery-lantern",
  "38": "vietnam-mystery-lantern",
  "40": "vietnam-mystery-lantern",
  "42": "vietnam-mystery-lantern",
  "04": "dalat-rung-thong",
  "08": "dalat-rung-thong",
  "11": "dalat-rung-thong",
  "12": "dalat-rung-thong",
  "14": "dalat-rung-thong",
  "15": "dalat-rung-thong",
  "52": "dalat-rung-thong",
  "66": "dalat-rung-thong",
  "68": "dalat-rung-thong",
  "44": "hue-cau-truong-tien",
  "46": "hue-cau-truong-tien",
  "48": "hue-cau-truong-tien",
  "22": "biendong-hai-dang",
  "31": "biendong-hai-dang",
  "51": "biendong-hai-dang",
  "56": "biendong-hai-dang",
  "75": "saigon-cau-mong",
  "79": "saigon-cau-mong",
  "80": "saigon-cau-mong",
  "82": "mekong-rung-tram",
  "86": "mekong-rung-tram",
  "91": "mekong-rung-tram",
  "92": "mekong-rung-tram",
  "96": "mekong-rung-tram",
};

const HIGHLAND_PROVINCES = new Set(["04", "08", "11", "12", "14", "15", "52", "66", "68"]);
const MEKONG_PROVINCES = new Set(["82", "86", "91", "92", "96"]);
const MARITIME_PROVINCES = new Set(["22", "31", "51", "56"]);
const CENTRAL_HERITAGE_PROVINCES = new Set(["44", "46", "48"]);
const SOUTHEAST_PROVINCES = new Set(["75", "79", "80"]);

type EditorialArtCycle = readonly [StoryArtworkId, StoryArtworkId, StoryArtworkId, StoryArtworkId];

const REGION_EDITORIAL_CYCLES: Readonly<Record<StoryArtworkId, EditorialArtCycle>> = {
  "hanoi-o-quan-chuong": [
    "hanoi-o-quan-chuong",
    "vietnam-mystery-lantern",
    "dalat-rung-thong",
    "hue-cau-truong-tien",
  ],
  "dalat-rung-thong": [
    "dalat-rung-thong",
    "vietnam-mystery-lantern",
    "hanoi-o-quan-chuong",
    "mekong-rung-tram",
  ],
  "hue-cau-truong-tien": [
    "hue-cau-truong-tien",
    "vietnam-mystery-lantern",
    "biendong-hai-dang",
    "dalat-rung-thong",
  ],
  "biendong-hai-dang": [
    "biendong-hai-dang",
    "vietnam-mystery-lantern",
    "hue-cau-truong-tien",
    "mekong-rung-tram",
  ],
  "saigon-cau-mong": [
    "saigon-cau-mong",
    "vietnam-mystery-lantern",
    "mekong-rung-tram",
    "dalat-rung-thong",
  ],
  "mekong-rung-tram": [
    "mekong-rung-tram",
    "vietnam-mystery-lantern",
    "saigon-cau-mong",
    "biendong-hai-dang",
  ],
  "vietnam-mystery-lantern": [
    "hanoi-o-quan-chuong",
    "vietnam-mystery-lantern",
    "dalat-rung-thong",
    "hue-cau-truong-tien",
  ],
};

interface KeywordRule {
  readonly id: StoryArtworkId;
  readonly lockVariant?: boolean;
  readonly keywords: readonly string[];
}

const TIER1_KEYWORD_RULES: readonly KeywordRule[] = [
  {
    id: "biendong-hai-dang",
    lockVariant: true,
    keywords: [
      "hoang sa",
      "truong sa",
      "hai dang",
      "song tu",
      "con dao",
      "phu quy",
      "ly son",
      "bach long vi",
      "cat ba",
      "co to",
      "phu quoc",
      "bien dong",
      "quan dao",
      "hai dao",
      "hon khoai",
      "tho chu",
      "cu lao",
    ],
  },
  {
    id: "vietnam-mystery-lantern",
    keywords: ["hoi an", "chua cau", "lai vien kieu", "pho hoi", "song hoai"],
  },
  {
    id: "hanoi-o-quan-chuong",
    keywords: [
      "o quan chuong",
      "hoan kiem",
      "thap rua",
      "long bien",
      "kim ma",
      "van mieu",
      "thang long",
      "co loa",
      "ha noi",
      "pho co",
    ],
  },
  {
    id: "hue-cau-truong-tien",
    keywords: ["truong tien", "song huong", "thien mu", "kim long", "dai noi", "co do", "hue"],
  },
  {
    id: "dalat-rung-thong",
    keywords: [
      "da lat",
      "doi thong",
      "rung thong",
      "langbiang",
      "ga co",
      "trai mat",
      "biet thu",
      "cao nguyen",
      "lam dong",
    ],
  },
  {
    id: "saigon-cau-mong",
    keywords: [
      "cau mong",
      "ben nghe",
      "sai gon",
      "cho lon",
      "hai thuong lan ong",
      "nha rong",
      "ben thanh",
      "ho chi minh",
    ],
  },
  {
    id: "mekong-rung-tram",
    keywords: [
      "u minh",
      "rung tram",
      "ca mau",
      "song nuoc",
      "cho noi",
      "rach",
      "xuong",
      "dong thap muoi",
      "dat mui",
      "cuu long",
      "ninh kieu",
    ],
  },
  {
    id: "vietnam-mystery-lantern",
    keywords: [
      "den long",
      "ngo co",
      "lang co",
      "gieng lang",
      "ngoi am duong",
      "ma troi",
      "tieng go cua",
      "canh ba",
    ],
  },
];

const DIACRITIC_ISLAND_RE = /(?:^|[\s,.;:!?()\-_/])đảo(?=$|[\s,.;:!?()\-_/])/i;

export interface StoryArtworkInput {
  readonly slug?: string | null;
  readonly title?: string | null;
  readonly place_label?: string | null;
  readonly ward_display_name?: string | null;
  readonly province_name?: string | null;
  readonly province_code?: string | null;
  readonly category?: StoryCategory | string | null;
}

export interface ResolveStoryArtworkOptions {
  readonly variantIndex?: number;
}

function buildNormalizedHaystack(story: StoryArtworkInput): string {
  const raw = [story.slug, story.title, story.place_label, story.ward_display_name]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(" ");
  if (!raw) return "";
  return ` ${normalizeVietnameseSearch(raw).replace(/[^a-z0-9]+/g, " ").trim()} `;
}

function hasDiacriticIslandWord(story: StoryArtworkInput): boolean {
  const text = `${story.title ?? ""} ${story.place_label ?? ""} ${story.ward_display_name ?? ""}`;
  return DIACRITIC_ISLAND_RE.test(text);
}

function resolveMysteryCompanion(provinceCode: string | null | undefined): StoryArtworkId {
  if (provinceCode && HIGHLAND_PROVINCES.has(provinceCode)) return "dalat-rung-thong";
  if (provinceCode && MEKONG_PROVINCES.has(provinceCode)) return "mekong-rung-tram";
  if (provinceCode && MARITIME_PROVINCES.has(provinceCode)) return "biendong-hai-dang";
  return "vietnam-mystery-lantern";
}

function resolveRegionCycleKey(
  baseId: StoryArtworkId,
  provinceCode: string | null | undefined,
): StoryArtworkId {
  if (provinceCode) {
    if (HIGHLAND_PROVINCES.has(provinceCode)) return "dalat-rung-thong";
    if (MEKONG_PROVINCES.has(provinceCode)) return "mekong-rung-tram";
    if (SOUTHEAST_PROVINCES.has(provinceCode)) return "saigon-cau-mong";
    if (CENTRAL_HERITAGE_PROVINCES.has(provinceCode)) return "hue-cau-truong-tien";
    if (MARITIME_PROVINCES.has(provinceCode)) return "biendong-hai-dang";
    return "hanoi-o-quan-chuong";
  }
  return baseId;
}

function pickEditorialAlternate(
  baseId: StoryArtworkId,
  provinceCode: string | null | undefined,
  variantIndex: number,
): StoryArtworkId {
  if (variantIndex <= 0) return baseId;
  const cycleKey = resolveRegionCycleKey(baseId, provinceCode);
  const cycle = REGION_EDITORIAL_CYCLES[cycleKey];
  return cycle[variantIndex % cycle.length] ?? baseId;
}

function enrichWithProvinceMetadata(
  base: StoryArtworkAsset,
  story: StoryArtworkInput,
): StoryArtworkAsset {
  const code = story.province_code ?? null;
  const province = code ? PROVINCE_BY_CODE.get(code) : undefined;
  const category = story.category ?? null;
  const accentDay =
    category === "LEGEND_MYSTERY"
      ? "#9E3B28"
      : category === "CULTURE_HISTORY"
        ? "#9E3B28"
        : category === "STREET_LIFE"
          ? "#2A5C55"
          : base.accentDay;
  const accentNight =
    category === "LEGEND_MYSTERY"
      ? "#E07A68"
      : category === "CULTURE_HISTORY"
        ? "#C98A3A"
        : category === "STREET_LIFE"
          ? "#8CBAB2"
          : base.accentNight;

  if (!province) {
    return {
      ...base,
      accentDay,
      accentNight,
      provinceBadge: story.province_name?.trim() || base.provinceBadge,
    };
  }

  const latLabel = `${province.centerLat.toFixed(2)}°N`;
  const lngLabel = `${province.centerLng.toFixed(2)}°E`;
  const shortProv = province.name.replace(/^(Thành phố|TP\.?|Tỉnh)\s+/i, "").trim();
  const words = shortProv.split(/\s+/).filter(Boolean);
  const monogram =
    words.length >= 2
      ? `${words[0]?.[0] ?? ""}${words[words.length - 1]?.[0] ?? ""}`.toLocaleUpperCase("vi-VN")
      : shortProv.slice(0, 2).toLocaleUpperCase("vi-VN");

  return {
    ...base,
    monogram: monogram || base.monogram,
    sealMotifId: getProvinceSealMotifId(province.code),
    accentDay,
    accentNight,
    coordLabel: `${latLabel} · ${lngLabel}`,
    provinceBadge: province.name,
  };
}

export function getStoryArtworkById(id: StoryArtworkId): StoryArtworkAsset {
  return STORY_ARTWORK_ASSETS[id];
}

export function resolveStoryArtwork(
  story: StoryArtworkInput,
  options?: ResolveStoryArtworkOptions,
): StoryArtworkAsset {
  const haystack = buildNormalizedHaystack(story);
  const provinceCode = story.province_code ?? null;
  const isMystery = story.category === "LEGEND_MYSTERY";
  const variantIndex = options?.variantIndex ?? 0;

  let resolvedId: StoryArtworkId | null = null;

  if (haystack) {
    for (const rule of TIER1_KEYWORD_RULES) {
      const matched = rule.keywords.some((kw) => haystack.includes(` ${kw} `));
      if (matched) {
        resolvedId = rule.lockVariant
          ? rule.id
          : pickEditorialAlternate(rule.id, provinceCode, variantIndex);
        break;
      }
    }
  }

  if (!resolvedId && hasDiacriticIslandWord(story)) {
    resolvedId = "biendong-hai-dang";
  }

  if (!resolvedId && isMystery) {
    const mysteryBase = resolveMysteryCompanion(provinceCode);
    resolvedId = pickEditorialAlternate(mysteryBase, provinceCode, variantIndex);
  }

  if (!resolvedId) {
    const provinceDefault: StoryArtworkId =
      (provinceCode ? PROVINCE_ARTWORK_MAP[provinceCode] : undefined) ?? "vietnam-mystery-lantern";
    resolvedId = pickEditorialAlternate(provinceDefault, provinceCode, variantIndex);
  }

  return enrichWithProvinceMetadata(STORY_ARTWORK_ASSETS[resolvedId], story);
}
