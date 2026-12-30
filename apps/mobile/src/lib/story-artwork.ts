import type { StoryCategory } from "@nghe-ke/shared";
import { CATEGORY_ACCENTS } from "../theme/design-system";
import type { ThemeMode } from "../theme/resolve-theme";

export type HeritageArtKey =
  | "hanoi-o-quan-chuong"
  | "hue-cau-truong-tien"
  | "saigon-cau-mong"
  | "dalat-rung-thong"
  | "mekong-rung-tram"
  | "biendong-hai-dang"
  | "vietnam-mystery-lantern"
  | "artifact-wax-seal"
  | "passport-lacquer-emblem"
  | "texture-giay-do";

export interface StoryArtworkAsset {
  readonly key: HeritageArtKey;
  readonly source: null;
  readonly fallbackTint: string;
  readonly accentHex: string;
  readonly monogram: string;
  readonly caption: string;
}

export interface ResolveStoryArtworkInput {
  readonly slug?: string | null;
  readonly category?: StoryCategory | null;
  readonly provinceCode?: string | null;
  readonly coverImageUrl?: string | null;
}

export interface ResolvedStoryArtwork extends StoryArtworkAsset {
  readonly imageSource: null;
}

function buildEditorialEntry(
  key: HeritageArtKey,
  fallbackTint: string,
  accentHex: string,
  monogram: string,
  caption: string,
): StoryArtworkAsset {
  return {
    key,
    source: null,
    fallbackTint,
    accentHex,
    monogram,
    caption,
  };
}

/**
 * Bảng màu & ký hiệu ấn bản địa chí thuần túy (KHÔNG chứa ảnh AI `.webp`).
 * Giữ khóa chuẩn cho các màn hình biên tập và bản đồ 2D.
 */
export const HERITAGE_ARTWORKS: Readonly<Record<HeritageArtKey, StoryArtworkAsset>> = {
  "hanoi-o-quan-chuong": buildEditorialEntry(
    "hanoi-o-quan-chuong",
    "#EDE4D2",
    "#9A4F12",
    "HN",
    "Thăng Long · Ký ức cửa ô",
  ),
  "hue-cau-truong-tien": buildEditorialEntry(
    "hue-cau-truong-tien",
    "#EAE5DC",
    "#2A5C55",
    "HU",
    "Cố đô Huế · Đêm sông Hương",
  ),
  "saigon-cau-mong": buildEditorialEntry(
    "saigon-cau-mong",
    "#EBE6DA",
    "#9A4F12",
    "SG",
    "Sài Gòn · Nhịp bến cũ",
  ),
  "dalat-rung-thong": buildEditorialEntry(
    "dalat-rung-thong",
    "#E7ECE8",
    "#2A5C55",
    "DL",
    "Đà Lạt · Sương mù cao nguyên",
  ),
  "mekong-rung-tram": buildEditorialEntry(
    "mekong-rung-tram",
    "#E6EBE4",
    "#2A5C55",
    "MN",
    "Phương Nam · Mùa nước nổi",
  ),
  "biendong-hai-dang": buildEditorialEntry(
    "biendong-hai-dang",
    "#E6EAEF",
    "#9A4F12",
    "BĐ",
    "Biển Đông · Hoàng Sa & Trường Sa",
  ),
  "vietnam-mystery-lantern": buildEditorialEntry(
    "vietnam-mystery-lantern",
    "#F0E5E2",
    "#991B1B",
    "BT",
    "Truyền thuyết · Chuyện đêm sương",
  ),
  "artifact-wax-seal": buildEditorialEntry(
    "artifact-wax-seal",
    "#F2E4E1",
    "#991B1B",
    "印",
    "Triện sáp son · Khai ấn ký ức",
  ),
  "passport-lacquer-emblem": buildEditorialEntry(
    "passport-lacquer-emblem",
    "#EDE4D2",
    "#9A4F12",
    "34",
    "Ấn triện địa chí · 34 tỉnh thành",
  ),
  "texture-giay-do": buildEditorialEntry(
    "texture-giay-do",
    "#F7F3E8",
    "#9A4F12",
    "NK",
    "Giấy Dó · Ấn bản biên tập",
  ),
};

const PROVINCE_ART_MAP: Readonly<Record<string, HeritageArtKey>> = {
  "01": "hanoi-o-quan-chuong",
  "46": "hue-cau-truong-tien",
  "48": "vietnam-mystery-lantern",
  "56": "biendong-hai-dang",
  "68": "dalat-rung-thong",
  "79": "saigon-cau-mong",
  "91": "mekong-rung-tram",
  "92": "mekong-rung-tram",
  "96": "mekong-rung-tram",
};

function matchSlugToArtKey(slug: string): HeritageArtKey | null {
  const s = slug.toLowerCase();
  if (
    s.includes("hoang-sa") ||
    s.includes("truong-sa") ||
    s.includes("bien-dong") ||
    s.includes("hai-dang")
  ) {
    return "biendong-hai-dang";
  }
  if (
    s.includes("ha-noi") ||
    s.includes("pho-co") ||
    s.includes("long-bien") ||
    s.includes("ho-guom") ||
    s.includes("quan-chuong")
  ) {
    return "hanoi-o-quan-chuong";
  }
  if (s.includes("hue") || s.includes("huong") || s.includes("truong-tien")) {
    return "hue-cau-truong-tien";
  }
  if (s.includes("sai-gon") || s.includes("saigon") || s.includes("cau-mong") || s.includes("ben-nghe")) {
    return "saigon-cau-mong";
  }
  if (s.includes("da-lat") || s.includes("dalat") || s.includes("thong") || s.includes("lam-dong")) {
    return "dalat-rung-thong";
  }
  if (s.includes("mekong") || s.includes("tram") || s.includes("can-tho") || s.includes("ca-mau") || s.includes("mien-tay")) {
    return "mekong-rung-tram";
  }
  if (s.includes("hoi-an") || s.includes("den-long") || s.includes("bi-an") || s.includes("lieu-trai")) {
    return "vietnam-mystery-lantern";
  }
  return null;
}

/** Trả về màu nhấn danh mục khớp chế độ Giấy Dó (`day`) hoặc Đêm Phố Cổ (`night`). */
export function resolveCategoryAccent(
  category: StoryCategory | null | undefined,
  mode: ThemeMode = "day",
): string {
  const palette = CATEGORY_ACCENTS[mode];
  if (category === "LEGEND_MYSTERY") return palette.LEGEND_MYSTERY;
  if (category === "CULTURE_HISTORY") return palette.CULTURE_HISTORY;
  return palette.STREET_LIFE;
}

/** Tạo monogram 2 ký tự từ mã tỉnh / tên tỉnh cho thẻ biên tập (không dùng ảnh AI). */
export function resolveRegionCodeMonogram(
  provinceCode?: string | null,
  provinceName?: string | null,
): string {
  const code = provinceCode?.trim();
  if (code === "01") return "HN";
  if (code === "46") return "HU";
  if (code === "48") return "ĐN";
  if (code === "56") return "KH";
  if (code === "68") return "LĐ";
  if (code === "79") return "SG";
  if (code === "92") return "CT";

  const trimmedName = provinceName?.normalize("NFC").trim() ?? "";
  if (trimmedName.length > 0) {
    const words = trimmedName.split(/\s+/).filter((w) => w.length > 0);
    if (words.length >= 2) {
      const a = Array.from(words[0] ?? "")[0] ?? "";
      const b = Array.from(words[words.length - 1] ?? "")[0] ?? "";
      const combo = `${a}${b}`.toLocaleUpperCase("vi-VN");
      if (combo.length > 0) return combo;
    }
    const chars = Array.from(trimmedName.slice(0, 2)).join("").toLocaleUpperCase("vi-VN");
    if (chars.length > 0) return chars;
  }

  return code && code.length > 0 ? code.slice(0, 2) : "VN";
}

/**
 * Ánh xạ câu chuyện sang metadata biên tập thuần túy (màu nhấn, monogram vùng đất, chú thích).
 * Luôn trả `imageSource: null` và `source: null` — tuyệt đối không nạp ảnh `.webp` AI.
 */
export function resolveStoryArtwork(input: ResolveStoryArtworkInput): ResolvedStoryArtwork {
  const slugKey = input.slug ? matchSlugToArtKey(input.slug) : null;
  const provinceKey = input.provinceCode ? PROVINCE_ART_MAP[input.provinceCode] : undefined;
  const categoryKey: HeritageArtKey =
    input.category === "LEGEND_MYSTERY"
      ? "vietnam-mystery-lantern"
      : input.category === "CULTURE_HISTORY"
        ? "hanoi-o-quan-chuong"
        : "saigon-cau-mong";

  const key: HeritageArtKey = slugKey ?? provinceKey ?? categoryKey;
  const base = HERITAGE_ARTWORKS[key];

  return {
    ...base,
    source: null,
    imageSource: null,
  };
}
