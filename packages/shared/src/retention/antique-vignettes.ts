import {
  ARCHETYPE_DRAWINGS,
  type VignetteArchetypeId,
} from "./antique-vignette-archetypes.js";
import {
  EXTRA_ANTIQUE_LANDMARK_VIGNETTES,
  EXTRA_LANDMARK_DRAWINGS,
} from "./antique-vignettes-extra.js";
import { PROVINCE_GAZETTEER_CATALOG } from "./gazetteer.js";
import {
  EXPANDED_VIGNETTE_ARCHETYPE_MAP,
  EXPANDED_VIGNETTE_SPECS,
  type SearchVietnamFamousPlacesOptions,
  searchVietnamFamousPlaces as searchExpandedFamousPlaces,
} from "./places/index.js";
import type {
  AntiqueLandmarkVignetteId,
  AntiqueLandmarkVignetteSpec,
  AntiqueMapArtStyle,
  AntiquePaletteColorKey,
  AntiqueVignetteDrawing,
  AntiqueVignettePrimitive,
  VietnamFamousPlaceEntry,
} from "./types.js";

export type AntiqueMapThemeMode = "day" | "night";

export interface AntiqueVignettePalette {
  readonly ink: string;
  readonly inkMuted: string;
  readonly stroke: string;
  readonly fillMain: string;
  readonly fillRoof: string;
  readonly fillAccent: string;
  readonly fillWater: string;
  readonly fillMoss: string;
  readonly ember: string;
  readonly paper: string;
  readonly land: string;
  readonly sea: string;
  readonly neighbor: string;
  readonly roadMajor: string;
  readonly roadMinor: string;
  readonly roadLine: string;
  readonly buildingFill: string;
  readonly buildingHatch: string;
  readonly buildingInk: string;
  readonly parkFill: string;
  readonly fogBase: string;
  readonly trail: string;
}

/**
 * Bảng màu thống nhất cho 3 phong cách Bản đồ 2D Cổ × 2 chế độ Sáng (Giấy Dó) / Tối (Đêm Mực Tàu).
 * Khóa cứng Chàm (#2A5C55 / #4B7F78 / #8CBAB2), Son Ta (#A83429), không dùng xanh lá tươi hay neon.
 */
export function getAntiqueMapPalette(
  style: AntiqueMapArtStyle,
  mode: AntiqueMapThemeMode,
): AntiqueVignettePalette {
  const dark = mode === "night";

  if (style === "woodblock") {
    return dark
      ? {
          ink: "#DCD4C4",
          inkMuted: "#8C877C",
          stroke: "#DCD4C4",
          fillMain: "#1D2228",
          fillRoof: "#2D2321",
          fillAccent: "#C8513F",
          fillWater: "#173C3A",
          fillMoss: "#25453F",
          ember: "#E8A849",
          paper: "#13181E",
          land: "#13181E",
          sea: "#0E2225",
          neighbor: "#0D1116",
          roadMajor: "#2F3946",
          roadMinor: "#232B36",
          roadLine: "#525F6E",
          buildingFill: "#1E252E",
          buildingHatch: "rgba(220, 200, 162, 0.22)",
          buildingInk: "#545F6D",
          parkFill: "#1A2E2B",
          fogBase: "rgba(11, 15, 20, 0.56)",
          trail: "#D9933B",
        }
      : {
          ink: "#2A231C",
          inkMuted: "#6C6052",
          stroke: "#2A231C",
          fillMain: "#F5EFE0",
          fillRoof: "#E2D4B8",
          fillAccent: "#A83429",
          fillWater: "#2A5C55",
          fillMoss: "#B6C9B4",
          ember: "#C86D1F",
          paper: "#F5EFE0",
          land: "#F5EFE0",
          sea: "#2A5C55",
          neighbor: "#E2DAC8",
          roadMajor: "#FCF8EE",
          roadMinor: "#EBE2CF",
          roadLine: "#9A8B74",
          buildingFill: "#EBE2CF",
          buildingHatch: "rgba(52, 42, 32, 0.28)",
          buildingInk: "#6B5D4C",
          parkFill: "#CAD6C0",
          fogBase: "rgba(232, 222, 200, 0.52)",
          trail: "#A83429",
        };
  }

  if (style === "inkwash") {
    return dark
      ? {
          ink: "#0B0E12",
          inkMuted: "#626E78",
          stroke: "#9AA9B2",
          fillMain: "#1D242C",
          fillRoof: "#12171D",
          fillAccent: "#A83B2E",
          fillWater: "#132A2C",
          fillMoss: "#1B302E",
          ember: "#F2AE44",
          paper: "#0E1217",
          land: "#0E1217",
          sea: "#09171B",
          neighbor: "#0A0D12",
          roadMajor: "#29333F",
          roadMinor: "#1F2731",
          roadLine: "#3B4756",
          buildingFill: "#182029",
          buildingHatch: "rgba(140, 186, 178, 0.14)",
          buildingInk: "#344250",
          parkFill: "#142322",
          fogBase: "rgba(7, 10, 14, 0.78)",
          trail: "#D9933B",
        }
      : {
          ink: "#24292E",
          inkMuted: "#6E767C",
          stroke: "#24292E",
          fillMain: "#555E65",
          fillRoof: "#2F363B",
          fillAccent: "#9E372B",
          fillWater: "#365E59",
          fillMoss: "#7E968B",
          ember: "#C86D1F",
          paper: "#EBE5D7",
          land: "#EBE5D7",
          sea: "#2D5651",
          neighbor: "#DCD5C6",
          roadMajor: "#E4DDCD",
          roadMinor: "#D9D1C0",
          roadLine: "#898D8E",
          buildingFill: "#CEC7B8",
          buildingHatch: "rgba(42, 48, 54, 0.16)",
          buildingInk: "#6B7278",
          parkFill: "#BCC6B7",
          fogBase: "rgba(220, 213, 198, 0.72)",
          trail: "#9E372B",
        };
  }

  // hybrid (Mặc định): Phố khắc nét sắc + tiểu họa tô màu sơn mài/đá/Chàm + sương mực âm u
  return dark
    ? {
        ink: "#E3DAC8",
        inkMuted: "#96A0AA",
        stroke: "#E3DAC8",
        fillMain: "#8D7C63",
        fillRoof: "#A83A2D",
        fillAccent: "#CF4A3A",
        fillWater: "#173D3A",
        fillMoss: "#2D5950",
        ember: "#F5B64C",
        paper: "#12171E",
        land: "#12171E",
        sea: "#0E2327",
        neighbor: "#0C1016",
        roadMajor: "#303A46",
        roadMinor: "#232B36",
        roadLine: "#4C5868",
        buildingFill: "#1F2630",
        buildingHatch: "rgba(220, 194, 150, 0.18)",
        buildingInk: "#4D5764",
        parkFill: "#1A2E2B",
        fogBase: "rgba(10, 14, 19, 0.68)",
        trail: "#D9933B",
      }
    : {
        ink: "#231D17",
        inkMuted: "#675C4F",
        stroke: "#231D17",
        fillMain: "#E6D4B3",
        fillRoof: "#A83429",
        fillAccent: "#B83A2D",
        fillWater: "#2A5C55",
        fillMoss: "#6F9482",
        ember: "#E29834",
        paper: "#F4EDE0",
        land: "#F4EDE0",
        sea: "#2A5C55",
        neighbor: "#E1D9C7",
        roadMajor: "#FBF7EC",
        roadMinor: "#EBE2CF",
        roadLine: "#968771",
        buildingFill: "#E6D8BE",
        buildingHatch: "rgba(92, 68, 46, 0.22)",
        buildingInk: "#6C5D4B",
        parkFill: "#C9D6BF",
        fogBase: "rgba(228, 220, 204, 0.62)",
        trail: "#A83429",
      };
}

/**
 * 113 địa danh tiểu họa kiến trúc & danh thắng 2D vẽ tay phủ kín 100% 34/34 tỉnh/thành Việt Nam
 * từ Cột Cờ Lũng Cú đến Mũi Cà Mau cùng Quần đảo Hoàng Sa & Quần đảo Trường Sa (TD-63).
 * Sắp xếp ưu tiên `priority` giảm dần để tránh đè nhãn gọn gàng ở mọi mức zoom.
 */
const CORE_ANTIQUE_LANDMARK_VIGNETTES: readonly AntiqueLandmarkVignetteSpec[] = [
  // Chủ quyền Biển Đông — luôn ưu tiên hiển thị
  {
    id: "hai-dang-hs",
    nameVi: "Quần đảo Hoàng Sa (Việt Nam)",
    provinceCode: "48",
    lat: 16.5333,
    lng: 111.6167,
    minZoom: 4,
    maxZoom: 11.5,
    priority: 100,
    isSovereigntyBeacon: true,
  },
  {
    id: "hai-dang-ts",
    nameVi: "Quần đảo Trường Sa (Việt Nam)",
    provinceCode: "56",
    lat: 9.65,
    lng: 114.25,
    minZoom: 4,
    maxZoom: 11.5,
    priority: 100,
    isSovereigntyBeacon: true,
  },

  // Tầng biểu tượng quốc gia (hiện ngay từ toàn cảnh Việt Nam 4.6+)
  { id: "thap-rua", nameVi: "Tháp Rùa", provinceCode: "01", lat: 21.02789, lng: 105.85228, minZoom: 4.6, priority: 95 },
  { id: "ngo-mon", nameVi: "Ngọ Môn Huế", provinceCode: "46", lat: 16.4698, lng: 107.5784, minZoom: 4.6, priority: 94 },
  { id: "ben-nha-rong", nameVi: "Bến Nhà Rồng", provinceCode: "79", lat: 10.7682, lng: 106.7068, minZoom: 4.6, priority: 94 },
  { id: "cot-co-lung-cu", nameVi: "Cột Cờ Lũng Cú", provinceCode: "08", lat: 23.3642, lng: 105.3189, minZoom: 4.6, priority: 92 },
  { id: "vinh-ha-long", nameVi: "Vịnh Hạ Long", provinceCode: "22", lat: 20.9101, lng: 107.1839, minZoom: 4.6, priority: 91 },
  { id: "fansipan", nameVi: "Đỉnh Fansipan", provinceCode: "15", lat: 22.3033, lng: 103.7751, minZoom: 4.8, priority: 90 },
  { id: "mui-ca-mau", nameVi: "Mũi Cà Mau", provinceCode: "96", lat: 8.6048, lng: 104.7276, minZoom: 4.8, priority: 90 },
  { id: "cau-rong", nameVi: "Cầu Rồng", provinceCode: "48", lat: 16.0611, lng: 108.2275, minZoom: 5.0, priority: 89 },
  { id: "ga-da-lat", nameVi: "Ga Đà Lạt", provinceCode: "68", lat: 11.942, lng: 108.4547, minZoom: 5.2, priority: 88 },
  { id: "cho-noi", nameVi: "Chợ Nổi Cái Răng", provinceCode: "92", lat: 10.002, lng: 105.745, minZoom: 5.2, priority: 88 },
  { id: "thap-ponagar", nameVi: "Tháp Bà Ponagar", provinceCode: "56", lat: 12.2654, lng: 109.1955, minZoom: 5.4, priority: 87 },
  { id: "phong-nha", nameVi: "Động Phong Nha", provinceCode: "44", lat: 17.5906, lng: 106.2836, minZoom: 5.4, priority: 86 },
  { id: "dinh-cau-phu-quoc", nameVi: "Dinh Cậu Phú Quốc", provinceCode: "91", lat: 10.2173, lng: 103.9569, minZoom: 5.5, priority: 85 },

  // Tầng vùng miền — đủ 34/34 tỉnh/thành (hiện mượt từ 5.8–7.6)
  { id: "thac-ban-gioc", nameVi: "Thác Bản Giốc", provinceCode: "04", lat: 22.8558, lng: 106.7224, minZoom: 5.8, priority: 84 },
  { id: "trang-an", nameVi: "Tràng An Ninh Bình", provinceCode: "37", lat: 20.2508, lng: 105.9375, minZoom: 5.8, priority: 83 },
  { id: "nha-dai-tay-nguyen", nameVi: "Nhà Dài Tây Nguyên", provinceCode: "66", lat: 12.6797, lng: 108.0378, minZoom: 5.8, priority: 83 },
  { id: "thap-banh-it", nameVi: "Tháp Bánh Ít", provinceCode: "52", lat: 13.8861, lng: 109.138, minZoom: 6.0, priority: 82 },
  { id: "dien-bien-phu", nameVi: "Đồi A1 Điện Biên", provinceCode: "11", lat: 21.3858, lng: 103.0258, minZoom: 6.0, priority: 82 },
  { id: "lang-sen", nameVi: "Làng Sen Kim Liên", provinceCode: "40", lat: 18.6742, lng: 105.5546, minZoom: 6.0, priority: 81 },
  { id: "thanh-nha-ho", nameVi: "Thành Nhà Hồ", provinceCode: "38", lat: 20.0778, lng: 105.6047, minZoom: 6.2, priority: 80 },
  { id: "dao-ly-son", nameVi: "Cổng Tò Vò Lý Sơn", provinceCode: "51", lat: 15.3836, lng: 109.1047, minZoom: 6.2, priority: 80 },
  { id: "den-hung", nameVi: "Đền Hùng Phú Thọ", provinceCode: "25", lat: 21.3676, lng: 105.3238, minZoom: 6.4, priority: 79 },
  { id: "nha-hat-hai-phong", nameVi: "Cảng Hải Phòng", provinceCode: "31", lat: 20.8561, lng: 106.6822, minZoom: 6.4, priority: 79 },
  { id: "cao-nguyen-moc-chau", nameVi: "Đồi Chè Mộc Châu", provinceCode: "14", lat: 20.8482, lng: 104.6395, minZoom: 6.5, priority: 78 },
  { id: "ho-ba-be", nameVi: "Hồ Ba Bể", provinceCode: "19", lat: 22.4167, lng: 105.6167, minZoom: 6.5, priority: 78 },
  { id: "nui-ba-den", nameVi: "Núi Bà Đen", provinceCode: "80", lat: 11.3736, lng: 106.1745, minZoom: 6.6, priority: 77 },
  { id: "ai-chi-lang", nameVi: "Ải Chi Lăng", provinceCode: "20", lat: 21.6531, lng: 106.592, minZoom: 6.8, priority: 76 },
  { id: "chua-khmer", nameVi: "Chùa Khmer Nam Bộ", provinceCode: "86", lat: 10.025, lng: 106.342, minZoom: 6.8, priority: 76 },
  { id: "dong-sen-thap-muoi", nameVi: "Đồng Sen Tháp Mười", provinceCode: "82", lat: 10.455, lng: 105.6327, minZoom: 6.8, priority: 75 },
  { id: "nui-hong-linh", nameVi: "Núi Hồng Lĩnh", provinceCode: "42", lat: 18.4975, lng: 105.7586, minZoom: 7.0, priority: 74 },
  { id: "deo-o-quy-ho", nameVi: "Đèo Ô Quy Hồ", provinceCode: "12", lat: 22.3568, lng: 103.52, minZoom: 7.0, priority: 74 },
  { id: "chua-keo", nameVi: "Gác Chuông Chùa Keo", provinceCode: "33", lat: 20.3694, lng: 106.2981, minZoom: 7.2, priority: 73 },
  { id: "lang-gom-bien-hoa", nameVi: "Trấn Biên – Đồng Nai", provinceCode: "75", lat: 10.9574, lng: 106.8427, minZoom: 7.4, priority: 72 },
  { id: "chua-dau", nameVi: "Chùa Dâu Kinh Bắc", provinceCode: "24", lat: 21.0355, lng: 106.0389, minZoom: 7.6, priority: 72 },

  // Tầng đô thị di sản cận cảnh (hiện khi phóng to vào các đô thị cổ)
  { id: "chua-cau", nameVi: "Chùa Cầu Hội An", provinceCode: "48", lat: 15.8771, lng: 108.3261, minZoom: 9.2, priority: 85 },
  { id: "chua-thien-mu", nameVi: "Chùa Thiên Mụ", provinceCode: "46", lat: 16.4533, lng: 107.545, minZoom: 9.8, priority: 84 },
  { id: "cho-ben-thanh", nameVi: "Chợ Bến Thành", provinceCode: "79", lat: 10.7725, lng: 106.698, minZoom: 10.4, priority: 84 },
  { id: "khue-van-cac", nameVi: "Khuê Văn Các", provinceCode: "01", lat: 21.0276, lng: 105.8355, minZoom: 10.8, priority: 83 },
  { id: "cau-the-huc", nameVi: "Cầu Thê Húc", provinceCode: "01", lat: 21.0307, lng: 105.85266, minZoom: 11.8, priority: 82 },
  { id: "nha-tho-lon", nameVi: "Nhà Thờ Lớn", provinceCode: "01", lat: 21.02875, lng: 105.8489, minZoom: 12.2, priority: 81 },
  { id: "o-quan-chuong", nameVi: "Ô Quan Chưởng", provinceCode: "01", lat: 21.03652, lng: 105.85482, minZoom: 12.2, priority: 81 },
] as const;

const BASE_LANDMARK_VIGNETTES: readonly AntiqueLandmarkVignetteSpec[] = [
  ...CORE_ANTIQUE_LANDMARK_VIGNETTES,
  ...EXTRA_ANTIQUE_LANDMARK_VIGNETTES,
].map((spec) => ({
  ...spec,
  drawingId: spec.id,
}));

export const ANTIQUE_LANDMARK_VIGNETTES: readonly AntiqueLandmarkVignetteSpec[] = (() => {
  const seen = new Set<string>(BASE_LANDMARK_VIGNETTES.map((v) => v.id));
  const out: AntiqueLandmarkVignetteSpec[] = [...BASE_LANDMARK_VIGNETTES];
  for (const spec of EXPANDED_VIGNETTE_SPECS) {
    if (seen.has(spec.id)) continue;
    seen.add(spec.id);
    out.push(spec);
  }
  return out;
})();

const VIGNETTE_SPEC_BY_ID = new Map<string, AntiqueLandmarkVignetteSpec>(
  ANTIQUE_LANDMARK_VIGNETTES.map((v) => [v.id, v]),
);

const CORE_LANDMARK_DRAWINGS = {
  "thap-rua": {
    viewBox: "0 0 112 108",
    width: 76,
    height: 73,
    primitives: [
      { tag: "ellipse", cx: 56, cy: 84, rx: 46, ry: 14, fill: "none", stroke: "inkMuted", strokeWidth: 1, strokeDasharray: "5,4", opacity: 0.65 },
      { tag: "path", d: "M22 83 C26 73,40 70,56 70 C72 70,86 73,90 83 C84 91,70 94,56 94 C42 94,28 91,22 83 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 33, y: 53, width: 46, height: 23, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M39 76 V64 A4 4 0 0 1 47 64 V76 Z M51.5 76 V62 A4.5 4.5 0 0 1 60.5 62 V76 Z M65 76 V64 A4 4 0 0 1 73 64 V76 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "path", d: "M25 53 Q40 50 56 46 Q72 50 87 53 L81 56 H31 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 39, y: 34, width: 34, height: 16, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M44 50 V41 A3 3 0 0 1 50 41 V50 Z M53 50 V40 A3 3 0 0 1 59 40 V50 Z M62 50 V41 A3 3 0 0 1 68 41 V50 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1 },
      { tag: "path", d: "M32 34 Q44 31 56 27 Q68 31 80 34 L75 37 H37 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 46, y: 20, width: 20, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M40 20 Q49 16 56 9 Q63 16 72 20 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "circle", cx: 56, cy: 5, r: 2.4, fill: "ember", stroke: "stroke", strokeWidth: 1 },
    ],
  },

  "cau-the-huc": {
    viewBox: "0 0 156 88",
    width: 106,
    height: 60,
    primitives: [
      { tag: "ellipse", cx: 48, cy: 64, rx: 38, ry: 14, fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 30, y: 45, width: 34, height: 16, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M22 45 Q47 36 72 45 L67 48 H27 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 37, y: 32, width: 20, height: 9, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M31 32 Q47 23 63 32 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M72 60 Q106 38 138 62", fill: "none", stroke: "fillAccent", strokeWidth: 5.2, strokeLinecap: "round" },
      { tag: "path", d: "M72 60 Q106 38 138 62", fill: "none", stroke: "stroke", strokeWidth: 1.2, strokeLinecap: "round" },
      { tag: "path", d: "M84 54 V66 M95 49 V64 M106 47 V63 M117 49 V64 M128 54 V66", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M138 64 L141 36 L144 26 L147 36 L150 64 Z", fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
    ],
  },

  "nha-tho-lon": {
    viewBox: "0 0 96 96",
    width: 64,
    height: 64,
    primitives: [
      { tag: "rect", x: 20, y: 24, width: 16, height: 54, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 60, y: 24, width: 16, height: 54, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "18,24 28,10 38,24", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "polygon", points: "58,24 68,10 78,24", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "rect", x: 36, y: 42, width: 24, height: 36, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "35,42 48,28 61,42", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "circle", cx: 48, cy: 52, r: 5.2, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M43 78 V66 Q48 60 53 66 V78 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "o-quan-chuong": {
    viewBox: "0 0 104 88",
    width: 68,
    height: 58,
    primitives: [
      { tag: "rect", x: 16, y: 40, width: 72, height: 32, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M16 40 V35 H22 V40 H28 V35 H34 V40 H70 V35 H76 V40 H82 V35 H88 V40", fill: "fillMain", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M22 72 V58 A5 5 0 0 1 32 58 V72 Z M43 72 V54 A9 9 0 0 1 61 54 V72 Z M72 72 V58 A5 5 0 0 1 82 58 V72 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 34, y: 24, width: 36, height: 16, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M27 24 Q52 12 77 24 L72 27 H32 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "khue-van-cac": {
    viewBox: "0 0 104 96",
    width: 66,
    height: 61,
    primitives: [
      { tag: "rect", x: 18, y: 74, width: 68, height: 8, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 26, y: 52, width: 9, height: 22, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 69, y: 52, width: 9, height: 22, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 24, y: 34, width: 56, height: 20, fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "circle", cx: 52, cy: 44, r: 7.5, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M52 34 V37 M52 51 V54 M42 44 H45 M59 44 H62", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M16 34 Q52 24 88 34 L82 37 H22 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M26 24 Q52 10 78 24 L72 28 H32 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 34, y: 26, width: 36, height: 8, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "cot-co-lung-cu": {
    viewBox: "0 0 104 100",
    width: 66,
    height: 64,
    primitives: [
      { tag: "path", d: "M10 86 Q34 62 52 66 Q70 60 94 86 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M24 86 Q52 72 80 86 Z", fill: "fillMain", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "polygon", points: "41,72 45,32 59,32 63,72", fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 43, y: 46, width: 18, height: 4, fill: "fillRoof", stroke: "stroke", strokeWidth: 1 },
      { tag: "rect", x: 44, y: 30, width: 16, height: 5, fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "line", x1: 52, y1: 30, x2: 52, y2: 10, stroke: "stroke", strokeWidth: 2, strokeLinecap: "round" },
      { tag: "path", d: "M52 11 Q66 8 78 14 Q68 22 52 22 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "circle", cx: 63, cy: 16, r: 2.3, fill: "ember" },
    ],
  },

  "thac-ban-gioc": {
    viewBox: "0 0 116 86",
    width: 74,
    height: 55,
    primitives: [
      { tag: "path", d: "M10 58 L28 24 L46 42 L64 16 L84 36 L104 28 L108 58 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M28 42 Q40 38 52 44 V66 H28 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M56 36 Q72 32 88 40 V66 H56 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M35 44 V64 M43 45 V64 M64 38 V64 M73 39 V64 M81 41 V64", stroke: "fillWater", strokeWidth: 1.5, strokeLinecap: "round" },
      { tag: "ellipse", cx: 58, cy: 69, rx: 46, ry: 9, fill: "fillWater", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M28 70 Q58 75 88 70", fill: "none", stroke: "paper", strokeWidth: 1.2, opacity: 0.7 },
    ],
  },

  fansipan: {
    viewBox: "0 0 112 90",
    width: 72,
    height: 58,
    primitives: [
      { tag: "polygon", points: "10,74 42,26 70,74", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "36,74 64,18 102,74", fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "56,34 64,18 73,34 64,31", fill: "paper", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "polygon", points: "61,18 64,9 67,18", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "path", d: "M16 66 Q28 58 40 64 Q54 56 68 64 Q82 58 98 66", fill: "none", stroke: "paper", strokeWidth: 3.2, strokeLinecap: "round", opacity: 0.85 },
      { tag: "path", d: "M16 66 Q28 58 40 64 Q54 56 68 64 Q82 58 98 66", fill: "none", stroke: "stroke", strokeWidth: 1.1, strokeLinecap: "round" },
    ],
  },

  "dien-bien-phu": {
    viewBox: "0 0 108 88",
    width: 68,
    height: 56,
    primitives: [
      { tag: "path", d: "M12 74 Q54 52 96 74 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 34, y: 54, width: 40, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 42, y: 42, width: 24, height: 12, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M48 42 L51 22 L57 22 L60 42 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "line", x1: 54, y1: 22, x2: 54, y2: 11, stroke: "stroke", strokeWidth: 1.8 },
      { tag: "path", d: "M54 11 L70 15 L54 20 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "line", x1: 44, y1: 64, x2: 44, y2: 74, stroke: "stroke", strokeWidth: 1.1 },
      { tag: "line", x1: 64, y1: 64, x2: 64, y2: 74, stroke: "stroke", strokeWidth: 1.1 },
    ],
  },

  "deo-o-quy-ho": {
    viewBox: "0 0 112 84",
    width: 70,
    height: 52,
    primitives: [
      { tag: "polygon", points: "8,70 36,20 62,70", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "46,70 78,16 104,70", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M22 70 Q46 58 56 44 Q64 34 74 42 Q54 52 86 70", fill: "none", stroke: "paper", strokeWidth: 4.2, strokeLinecap: "round" },
      { tag: "path", d: "M22 70 Q46 58 56 44 Q64 34 74 42 Q54 52 86 70", fill: "none", stroke: "stroke", strokeWidth: 1.2, strokeLinecap: "round" },
      { tag: "circle", cx: 56, cy: 24, r: 5.5, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.1 },
    ],
  },

  "cao-nguyen-moc-chau": {
    viewBox: "0 0 112 80",
    width: 70,
    height: 50,
    primitives: [
      { tag: "path", d: "M10 66 Q38 40 68 58 Q88 46 104 66 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M20 62 Q40 50 62 60 M28 66 Q48 56 72 64", fill: "none", stroke: "stroke", strokeWidth: 1.1, opacity: 0.65 },
      { tag: "rect", x: 56, y: 38, width: 32, height: 14, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M50 38 Q72 22 94 38 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M60 52 V62 M72 52 V62 M84 52 V62", stroke: "stroke", strokeWidth: 1.4 },
    ],
  },

  "ho-ba-be": {
    viewBox: "0 0 112 82",
    width: 70,
    height: 52,
    primitives: [
      { tag: "path", d: "M14 54 L28 28 L44 46 L62 24 L82 44 L98 30 L102 54 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "ellipse", cx: 56, cy: 61, rx: 44, ry: 12, fill: "fillWater", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M34 61 Q56 68 78 61 L72 65 Q56 69 40 65 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "line", x1: 52, y1: 61, x2: 52, y2: 51, stroke: "stroke", strokeWidth: 1.3 },
      { tag: "circle", cx: 52, cy: 49, r: 2.2, fill: "ember" },
    ],
  },

  "ai-chi-lang": {
    viewBox: "0 0 112 86",
    width: 70,
    height: 54,
    primitives: [
      { tag: "polygon", points: "10,72 24,20 42,72", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "70,72 88,18 102,72", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 34, y: 46, width: 44, height: 26, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M47 72 V57 A9 9 0 0 1 65 57 V72 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M32 46 Q56 36 80 46 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "vinh-ha-long": {
    viewBox: "0 0 120 84",
    width: 78,
    height: 54,
    primitives: [
      { tag: "path", d: "M18 62 L24 30 L38 22 L44 38 L38 62 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M46 62 L44 40 L56 26 L66 36 L60 62 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M74 62 Q90 66 106 60 L100 66 Q88 70 78 66 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M88 60 L90 26 Q102 36 100 58 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M88 60 L82 36 Q74 44 76 58 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M10 68 Q32 63 54 68 Q76 73 110 67", fill: "none", stroke: "fillWater", strokeWidth: 2, strokeLinecap: "round" },
    ],
  },

  "den-hung": {
    viewBox: "0 0 112 90",
    width: 70,
    height: 56,
    primitives: [
      { tag: "path", d: "M12 76 Q56 58 100 76 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 26, y: 46, width: 60, height: 24, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M46 70 V56 A10 10 0 0 1 66 56 V70 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M18 46 Q56 34 94 46 L88 50 H24 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 38, y: 28, width: 36, height: 14, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M28 29 Q56 14 84 29 L78 32 H34 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "chua-dau": {
    viewBox: "0 0 92 98",
    width: 60,
    height: 64,
    primitives: [
      { tag: "rect", x: 24, y: 60, width: 44, height: 24, fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M40 84 V70 A6 6 0 0 1 52 70 V84 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M20 60 H72 L66 56 H26 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 30, y: 40, width: 32, height: 16, fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M26 40 H66 L61 36 H31 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 36, y: 24, width: 20, height: 12, fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "32,24 46,10 60,24", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "nha-hat-hai-phong": {
    viewBox: "0 0 116 84",
    width: 74,
    height: 54,
    primitives: [
      { tag: "rect", x: 18, y: 42, width: 80, height: 28, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M28 70 V52 M42 70 V52 M58 70 V52 M74 70 V52 M88 70 V52", stroke: "stroke", strokeWidth: 2 },
      { tag: "polygon", points: "22,42 58,24 94,42", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M44 28 Q58 14 72 28 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M12 75 Q36 72 58 75 Q80 78 104 75", fill: "none", stroke: "fillWater", strokeWidth: 1.6 },
    ],
  },

  "chua-keo": {
    viewBox: "0 0 96 102",
    width: 62,
    height: 66,
    primitives: [
      { tag: "rect", x: 26, y: 66, width: 44, height: 20, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M14 66 Q48 56 82 66 L74 70 H22 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 32, y: 46, width: 32, height: 16, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M20 46 Q48 36 76 46 L68 50 H28 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 38, y: 28, width: 20, height: 14, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M26 28 Q48 14 70 28 L62 32 H34 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "circle", cx: 48, cy: 14, r: 2.5, fill: "ember", stroke: "stroke", strokeWidth: 1 },
    ],
  },

  "trang-an": {
    viewBox: "0 0 120 86",
    width: 76,
    height: 55,
    primitives: [
      { tag: "path", d: "M10 62 L24 30 L42 46 L60 18 L80 42 L98 26 L110 62 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M48 62 V50 A12 12 0 0 1 72 50 V62 Z", fill: "fillWater", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "path", d: "M42 66 Q60 72 78 66 L72 70 Q60 73 48 70 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M14 70 Q40 65 60 70 Q80 75 106 70", fill: "none", stroke: "fillWater", strokeWidth: 1.8 },
    ],
  },

  "thanh-nha-ho": {
    viewBox: "0 0 120 82",
    width: 76,
    height: 52,
    primitives: [
      { tag: "rect", x: 14, y: 34, width: 92, height: 34, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "line", x1: 14, y1: 44, x2: 106, y2: 44, stroke: "inkMuted", strokeWidth: 1 },
      { tag: "line", x1: 14, y1: 54, x2: 106, y2: 54, stroke: "inkMuted", strokeWidth: 1 },
      { tag: "path", d: "M24 68 V54 A7 7 0 0 1 38 54 V68 Z M50 68 V48 A10 10 0 0 1 70 48 V68 Z M82 68 V54 A7 7 0 0 1 96 54 V68 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "path", d: "M12 34 H108 V30 H12 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "lang-sen": {
    viewBox: "0 0 116 84",
    width: 72,
    height: 52,
    primitives: [
      { tag: "rect", x: 24, y: 46, width: 68, height: 22, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "16,46 58,24 100,46", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 51, y: 53, width: 14, height: 15, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "ellipse", cx: 58, cy: 74, rx: 40, ry: 6, fill: "fillWater", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "circle", cx: 36, cy: 73, r: 3.2, fill: "fillAccent" },
      { tag: "circle", cx: 80, cy: 73, r: 3.2, fill: "fillAccent" },
    ],
  },

  "nui-hong-linh": {
    viewBox: "0 0 112 84",
    width: 70,
    height: 52,
    primitives: [
      { tag: "path", d: "M10 68 L28 36 L44 50 L58 22 L74 46 L90 32 L104 68 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 48, y: 48, width: 20, height: 12, fill: "fillMain", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M42 48 Q58 38 74 48 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M18 68 Q56 62 96 68", fill: "none", stroke: "paper", strokeWidth: 2, opacity: 0.7 },
    ],
  },

  "phong-nha": {
    viewBox: "0 0 116 86",
    width: 74,
    height: 55,
    primitives: [
      { tag: "path", d: "M12 66 Q24 20 58 18 Q92 20 104 66 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M32 66 Q38 36 58 34 Q78 36 84 66 Z", fill: "ink", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "path", d: "M46 36 L49 46 L52 36 M58 34 L60 48 L63 34 M68 37 L70 45 L73 37", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 0.9 },
      { tag: "ellipse", cx: 58, cy: 69, rx: 42, ry: 8, fill: "fillWater", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "ngo-mon": {
    // Chuẩn 5 cửa vòm của Ngọ Môn Huế + Lầu Ngũ Phụng 2 tầng mái
    viewBox: "0 0 128 88",
    width: 84,
    height: 58,
    primitives: [
      { tag: "rect", x: 12, y: 46, width: 104, height: 30, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M20 76 V61 A4.5 4.5 0 0 1 29 61 V76 Z M37 76 V59 A5 5 0 0 1 47 59 V76 Z M57 76 V56 A7 7 0 0 1 71 56 V76 Z M81 76 V59 A5 5 0 0 1 91 59 V76 Z M99 76 V61 A4.5 4.5 0 0 1 108 61 V76 Z", fill: "paper", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "rect", x: 26, y: 31, width: 76, height: 15, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "path", d: "M18 32 Q64 21 110 32 L104 35 H24 Z", fill: "ember", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 40, y: 18, width: 48, height: 11, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M32 19 Q64 8 96 19 Z", fill: "ember", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "chua-thien-mu": {
    viewBox: "0 0 88 106",
    width: 58,
    height: 70,
    primitives: [
      { tag: "rect", x: 24, y: 78, width: 40, height: 14, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M18 78 H70 L66 74 H22 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "rect", x: 27, y: 64, width: 34, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M22 64 H66 L62 60 H26 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "rect", x: 30, y: 50, width: 28, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M25 50 H63 L59 46 H29 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "rect", x: 33, y: 36, width: 22, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M28 36 H60 L56 32 H32 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "rect", x: 36, y: 22, width: 16, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "polygon", points: "32,22 44,10 56,22", fill: "ember", stroke: "stroke", strokeWidth: 1.3 },
    ],
  },

  "cau-rong": {
    viewBox: "0 0 128 76",
    width: 84,
    height: 50,
    primitives: [
      { tag: "path", d: "M12 52 H116", stroke: "stroke", strokeWidth: 4, strokeLinecap: "round" },
      { tag: "path", d: "M22 52 Q36 22 52 44 Q68 18 86 42 Q98 28 110 34", fill: "none", stroke: "ember", strokeWidth: 5, strokeLinecap: "round" },
      { tag: "path", d: "M22 52 Q36 22 52 44 Q68 18 86 42 Q98 28 110 34", fill: "none", stroke: "stroke", strokeWidth: 1.3, strokeLinecap: "round" },
      { tag: "circle", cx: 111, cy: 33, r: 4, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M34 52 V64 M64 52 V64 M94 52 V64", stroke: "stroke", strokeWidth: 2.2 },
    ],
  },

  "chua-cau": {
    viewBox: "0 0 116 82",
    width: 76,
    height: 54,
    primitives: [
      { tag: "path", d: "M14 58 Q58 42 102 58 V66 H14 Z", fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M28 66 V54 M58 66 V50 M88 66 V54", stroke: "stroke", strokeWidth: 2 },
      { tag: "path", d: "M22 48 Q58 32 94 48 V54 Q58 40 22 54 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M16 44 Q58 20 100 44 L94 48 Q58 28 22 48 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "circle", cx: 42, cy: 46, r: 2.2, fill: "ember" },
      { tag: "circle", cx: 58, cy: 42, r: 2.2, fill: "ember" },
      { tag: "circle", cx: 74, cy: 46, r: 2.2, fill: "ember" },
    ],
  },

  "dao-ly-son": {
    viewBox: "0 0 112 78",
    width: 70,
    height: 49,
    primitives: [
      { tag: "path", d: "M14 60 Q28 24 56 26 Q84 24 98 60 H78 Q72 40 56 40 Q40 40 34 60 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "circle", cx: 56, cy: 52, r: 6.5, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "path", d: "M10 64 Q34 59 56 64 Q78 69 102 64", fill: "none", stroke: "fillWater", strokeWidth: 2.2, strokeLinecap: "round" },
      { tag: "path", d: "M22 70 Q44 66 64 70 Q80 73 94 70", fill: "none", stroke: "fillWater", strokeWidth: 1.5, strokeLinecap: "round", opacity: 0.72 },
    ],
  },

  "thap-banh-it": {
    viewBox: "0 0 112 94",
    width: 70,
    height: 59,
    primitives: [
      { tag: "path", d: "M10 78 Q56 62 102 78 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 24, y: 48, width: 22, height: 24, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "polygon", points: "24,48 35,32 46,48", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "rect", x: 48, y: 36, width: 28, height: 36, fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "46,36 62,14 78,36", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M58 72 V58 A4 4 0 0 1 66 58 V72 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.1 },
    ],
  },

  "nha-dai-tay-nguyen": {
    viewBox: "0 0 112 94",
    width: 72,
    height: 60,
    primitives: [
      { tag: "path", d: "M24 58 L38 14 Q56 20 74 14 L88 58 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 30, y: 58, width: 52, height: 14, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M36 72 V84 M56 72 V84 M76 72 V84", stroke: "stroke", strokeWidth: 2 },
      { tag: "circle", cx: 56, cy: 40, r: 5.5, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "thap-ponagar": {
    viewBox: "0 0 112 96",
    width: 72,
    height: 62,
    primitives: [
      { tag: "rect", x: 16, y: 72, width: 80, height: 10, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 22, y: 48, width: 18, height: 24, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "polygon", points: "22,48 31,34 40,48", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "rect", x: 43, y: 34, width: 26, height: 38, fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "41,34 56,12 71,34", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 72, y: 50, width: 18, height: 22, fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "polygon", points: "72,50 81,36 90,50", fill: "fillRoof", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M52 72 V57 A4 4 0 0 1 60 57 V72 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.1 },
    ],
  },

  "ga-da-lat": {
    viewBox: "0 0 112 80",
    width: 74,
    height: 53,
    primitives: [
      { tag: "rect", x: 16, y: 48, width: 80, height: 22, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "18,48 34,20 50,48", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "40,48 56,14 72,48", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "62,48 78,20 94,48", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "circle", cx: 56, cy: 36, r: 4, fill: "ember", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "rect", x: 49, y: 56, width: 14, height: 14, fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "lang-gom-bien-hoa": {
    viewBox: "0 0 104 86",
    width: 66,
    height: 55,
    primitives: [
      { tag: "path", d: "M34 72 C24 62, 26 42, 40 34 L38 22 H66 L64 34 C78 42, 80 62, 70 72 Z", fill: "fillWater", stroke: "stroke", strokeWidth: "sw" },
      { tag: "ellipse", cx: 52, cy: 22, rx: 14, ry: 4, fill: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M36 52 Q52 44 68 52 M38 60 Q52 54 66 60", fill: "none", stroke: "ember", strokeWidth: 1.5 },
      { tag: "rect", x: 35, y: 72, width: 34, height: 5, rx: 2, fill: "fillMain", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "nui-ba-den": {
    viewBox: "0 0 112 86",
    width: 72,
    height: 55,
    primitives: [
      { tag: "path", d: "M10 72 Q38 26 56 16 Q74 26 102 72 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 46, y: 46, width: 20, height: 12, fill: "fillMain", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M40 46 Q56 36 72 46 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "circle", cx: 56, cy: 22, r: 3.5, fill: "ember", stroke: "stroke", strokeWidth: 1 },
    ],
  },

  "ben-nha-rong": {
    viewBox: "0 0 112 86",
    width: 74,
    height: 57,
    primitives: [
      { tag: "rect", x: 18, y: 34, width: 76, height: 40, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "line", x1: 18, y1: 54, x2: 94, y2: 54, stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M26 74 V61 A4 4 0 0 1 34 61 V74 Z M42 74 V61 A4 4 0 0 1 50 61 V74 Z M62 74 V61 A4 4 0 0 1 70 61 V74 Z M78 74 V61 A4 4 0 0 1 86 61 V74 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "polygon", points: "14,34 56,16 98,34", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M44 18 Q50 10 56 16 Q62 10 68 18", fill: "none", stroke: "ember", strokeWidth: 2.4, strokeLinecap: "round" },
    ],
  },

  "cho-ben-thanh": {
    viewBox: "0 0 116 86",
    width: 74,
    height: 55,
    primitives: [
      { tag: "rect", x: 14, y: 48, width: 88, height: 24, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 42, y: 20, width: 32, height: 52, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M48 72 V54 A10 10 0 0 1 68 54 V72 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "circle", cx: 58, cy: 36, r: 7, fill: "paper", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "path", d: "M58 32 V36 L61 38", fill: "none", stroke: "stroke", strokeWidth: 1.3, strokeLinecap: "round" },
      { tag: "polygon", points: "38,20 58,10 78,20", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
    ],
  },

  "dong-sen-thap-muoi": {
    viewBox: "0 0 112 78",
    width: 70,
    height: 49,
    primitives: [
      { tag: "ellipse", cx: 56, cy: 58, rx: 42, ry: 10, fill: "fillWater", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M56 54 Q40 42 44 26 Q54 34 56 54 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M56 54 Q72 42 68 26 Q58 34 56 54 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M56 54 Q48 34 56 18 Q64 34 56 54 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "ellipse", cx: 34, cy: 57, rx: 11, ry: 4, fill: "fillMoss", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "ellipse", cx: 78, cy: 57, rx: 11, ry: 4, fill: "fillMoss", stroke: "stroke", strokeWidth: 1.1 },
    ],
  },

  "chua-khmer": {
    viewBox: "0 0 108 94",
    width: 68,
    height: 59,
    primitives: [
      { tag: "rect", x: 22, y: 52, width: 64, height: 24, fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M16 52 Q54 38 92 52 L84 55 H24 Z", fill: "ember", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M26 42 Q54 26 82 42 L74 45 H34 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "47,30 54,8 61,30", fill: "ember", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M48 76 V62 A6 6 0 0 1 60 62 V76 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.2 },
    ],
  },

  "cho-noi": {
    viewBox: "0 0 112 72",
    width: 74,
    height: 48,
    primitives: [
      { tag: "path", d: "M18 48 Q56 62 94 48 L86 58 Q56 66 26 58 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "line", x1: 46, y1: 50, x2: 46, y2: 18, stroke: "stroke", strokeWidth: 2 },
      { tag: "circle", cx: 46, cy: 18, r: 4.5, fill: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "path", d: "M56 49 Q68 38 80 49 Z", fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M16 64 Q36 60 56 64 Q76 68 96 64", fill: "none", stroke: "inkMuted", strokeWidth: 1.1 },
    ],
  },

  "dinh-cau-phu-quoc": {
    viewBox: "0 0 112 86",
    width: 72,
    height: 55,
    primitives: [
      { tag: "path", d: "M18 68 L30 44 L78 46 L94 68 Z", fill: "fillMoss", stroke: "stroke", strokeWidth: "sw" },
      { tag: "rect", x: 34, y: 32, width: 32, height: 14, fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M28 32 Q50 20 72 32 Z", fill: "fillRoof", stroke: "stroke", strokeWidth: "sw" },
      { tag: "polygon", points: "74,46 77,20 83,20 86,46", fill: "fillMain", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "circle", cx: 80, cy: 17, r: 3.5, fill: "ember", stroke: "stroke", strokeWidth: 1.1 },
      { tag: "path", d: "M10 73 Q34 69 56 73 Q78 77 102 73", fill: "none", stroke: "fillWater", strokeWidth: 2 },
    ],
  },

  "mui-ca-mau": {
    viewBox: "0 0 116 86",
    width: 74,
    height: 55,
    primitives: [
      { tag: "path", d: "M20 58 H96 L84 70 H32 Z", fill: "fillMain", stroke: "stroke", strokeWidth: "sw" },
      { tag: "line", x1: 58, y1: 58, x2: 58, y2: 14, stroke: "stroke", strokeWidth: 2.2 },
      { tag: "path", d: "M58 16 Q84 26 88 52 H58 Z", fill: "fillAccent", stroke: "stroke", strokeWidth: "sw" },
      { tag: "path", d: "M58 22 Q36 32 32 52 H58 Z", fill: "ember", fillOpacity: "ember", stroke: "stroke", strokeWidth: 1.3 },
      { tag: "path", d: "M12 75 Q36 70 58 75 Q80 80 104 75", fill: "none", stroke: "fillWater", strokeWidth: 2 },
    ],
  },

  "hai-dang-hs": {
    viewBox: "0 0 44 52",
    width: 32,
    height: 38,
    primitives: [
      { tag: "ellipse", cx: 22, cy: 44, rx: 16, ry: 5, fill: "fillMoss", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "polygon", points: "16,42 18,18 26,18 28,42", fill: "fillMain", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "rect", x: 17, y: 25, width: 10, height: 6, fill: "fillAccent" },
      { tag: "rect", x: 18.5, y: 12, width: 7, height: 6, fill: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "polygon", points: "16,12 22,5 28,12", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
    ],
  },

  "hai-dang-ts": {
    viewBox: "0 0 44 52",
    width: 32,
    height: 38,
    primitives: [
      { tag: "ellipse", cx: 22, cy: 44, rx: 16, ry: 5, fill: "fillMoss", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "polygon", points: "16,42 18,18 26,18 28,42", fill: "fillMain", stroke: "stroke", strokeWidth: 1.4 },
      { tag: "rect", x: 17, y: 25, width: 10, height: 6, fill: "fillAccent" },
      { tag: "rect", x: 18.5, y: 12, width: 7, height: 6, fill: "ember", stroke: "stroke", strokeWidth: 1.2 },
      { tag: "polygon", points: "16,12 22,5 28,12", fill: "fillAccent", stroke: "stroke", strokeWidth: 1.3 },
    ],
  },
} as const satisfies Record<string, AntiqueVignetteDrawing>;

const LANDMARK_DRAWINGS: Readonly<Record<string, AntiqueVignetteDrawing>> = {
  ...CORE_LANDMARK_DRAWINGS,
  ...EXTRA_LANDMARK_DRAWINGS,
};

function normalizePlaceKey(name: string): string {
  return name
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const FAMOUS_PLACE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "thap-rua": ["ho guom", "ho hoan kiem", "bo ho"],
  "cau-the-huc": ["den ngoc son", "ho guom"],
  "khue-van-cac": ["van mieu", "quoc tu giam"],
  "quang-truong-ba-dinh": ["lang bac", "lang chu tich ho chi minh"],
  "chua-mot-cot": ["dien huu"],
  "pho-co-dong-van": ["cao nguyen da dong van", "ha giang"],
  "deo-ma-pi-leng": ["song nho que", "hem tu san"],
  "fansipan": ["sa pa", "sapa", "hoang lien son", "noc nha dong duong"],
  "vinh-ha-long": ["ha long", "hon trong mai"],
  "chua-cau": ["pho co hoi an", "hoi an"],
  "cau-vang-ba-na": ["ba na hills", "ba na", "banahills"],
  "ngo-mon": ["dai noi hue", "kinh thanh hue", "hoang thanh hue"],
  "cho-ben-thanh": ["ben thanh", "sai gon"],
  "dinh-doc-lap": ["hoi truong thong nhat", "dinh thong nhat"],
  "nha-tho-duc-ba-sg": ["nha tho duc ba", "sai gon"],
  "buu-dien-tphcm": ["buu dien trung tam sai gon", "buu dien sai gon"],
  "dinh-cau-phu-quoc": ["dao ngoc", "phu quoc"],
  "cho-noi": ["cai rang", "can tho"],
  "ga-da-lat": ["da lat", "thanh pho ngan hoa"],
  "doi-cat-mui-ne": ["mui ne", "phan thiet", "doi cat bay"],
  "con-dao": ["con son", "dao con dao"],
  "hai-dang-hs": ["hoang sa", "quan dao hoang sa"],
  "hai-dang-ts": ["truong sa", "quan dao truong sa"],
};

/**
 * Danh mục tổng hợp full địa danh & danh lam thắng cảnh nổi tiếng Việt Nam (>1.000 địa danh):
 * Gộp toàn bộ tiểu họa 2D (113 vẽ riêng + >950 địa danh mở rộng 34 tỉnh/thành + Hoàng Sa, Trường Sa)
 * cùng danh thắng trong Dư Địa Chí 34 tỉnh/thành (loại trùng theo tên + mã tỉnh), phục vụ tìm kiếm tức thì.
 */
export const VIETNAM_FAMOUS_PLACES_CATALOG: readonly VietnamFamousPlaceEntry[] = (() => {
  const result: VietnamFamousPlaceEntry[] = [];
  const seenKeys = new Set<string>();

  for (const v of ANTIQUE_LANDMARK_VIGNETTES) {
    const key = `${v.provinceCode}:${normalizePlaceKey(v.nameVi)}`;
    seenKeys.add(key);
    result.push({
      id: v.id,
      nameVi: v.nameVi,
      provinceCode: v.provinceCode,
      lat: v.lat,
      lng: v.lng,
      summary:
        v.summary ??
        (v.isSovereigntyBeacon
          ? "Chủ quyền thiêng liêng của Việt Nam trên Biển Đông"
          : "Địa danh nổi tiếng có biểu tượng 2D trên bản đồ"),
      targetZoom: v.isSovereigntyBeacon ? 8.2 : Math.max(13.8, Math.min(15.6, v.minZoom + 3.2)),
      aliases: v.aliases ?? FAMOUS_PLACE_ALIASES[v.id] ?? [],
      hasVignette: true,
    });
  }

  for (const province of PROVINCE_GAZETTEER_CATALOG) {
    for (const lm of province.landmarks) {
      const normalized = normalizePlaceKey(lm.name);
      const key = `${province.code}:${normalized}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      result.push({
        id: `gz-${province.code}-${normalized.replace(/\s+/g, "-")}`,
        nameVi: lm.name,
        provinceCode: province.code,
        lat: lm.lat,
        lng: lm.lng,
        summary: lm.summary,
        targetZoom: 14.4,
        aliases: [],
        hasVignette: true,
      });
    }
  }

  return result;
})();

export function searchVietnamFamousPlaces(
  query: string,
  options: SearchVietnamFamousPlacesOptions = {},
): VietnamFamousPlaceEntry[] {
  return searchExpandedFamousPlaces(query, {
    places: options.places ?? VIETNAM_FAMOUS_PLACES_CATALOG,
    provinceCode: options.provinceCode,
    limit: options.limit,
  });
}

export function getAntiqueLandmarkDrawingId(id: AntiqueLandmarkVignetteId): string {
  if (LANDMARK_DRAWINGS[id] !== undefined) return id;
  if (ARCHETYPE_DRAWINGS[id as VignetteArchetypeId] !== undefined) return id;
  const fromMap = EXPANDED_VIGNETTE_ARCHETYPE_MAP[id];
  if (fromMap !== undefined) return fromMap;
  const spec = VIGNETTE_SPEC_BY_ID.get(id);
  if (spec?.drawingId) return spec.drawingId;
  return "historic-stele-pavilion";
}

export function getAntiqueLandmarkDrawing(id: AntiqueLandmarkVignetteId): AntiqueVignetteDrawing {
  const bespoke = LANDMARK_DRAWINGS[id];
  if (bespoke !== undefined) return bespoke;

  const directArchetype = ARCHETYPE_DRAWINGS[id as VignetteArchetypeId];
  if (directArchetype !== undefined) return directArchetype;

  const mappedArchetype = EXPANDED_VIGNETTE_ARCHETYPE_MAP[id];
  if (mappedArchetype !== undefined) {
    return ARCHETYPE_DRAWINGS[mappedArchetype];
  }

  const spec = VIGNETTE_SPEC_BY_ID.get(id);
  if (spec?.drawingId) {
    const byDrawingId =
      LANDMARK_DRAWINGS[spec.drawingId] ??
      ARCHETYPE_DRAWINGS[spec.drawingId as VignetteArchetypeId];
    if (byDrawingId !== undefined) return byDrawingId;
  }

  return ARCHETYPE_DRAWINGS["historic-stele-pavilion"];
}

function resolveColor(
  palette: AntiqueVignettePalette,
  key: AntiquePaletteColorKey | undefined,
): string | undefined {
  if (key === undefined) return undefined;
  if (key === "none") return "none";
  return palette[key];
}

function serializePrimitive(
  prim: AntiqueVignettePrimitive,
  palette: AntiqueVignettePalette,
  sw: number,
  emberOp: number,
): string {
  const attrs: string[] = [];
  const fill = resolveColor(palette, "fill" in prim ? prim.fill : undefined);
  const stroke = resolveColor(palette, prim.stroke);
  const strokeWidth = prim.strokeWidth === "sw" ? sw : prim.strokeWidth;
  const fillOpacity =
    "fillOpacity" in prim
      ? prim.fillOpacity === "ember"
        ? emberOp
        : prim.fillOpacity
      : undefined;

  if (prim.tag === "path") {
    attrs.push(`d="${prim.d}"`);
    if (prim.strokeDasharray) attrs.push(`stroke-dasharray="${prim.strokeDasharray}"`);
    if (prim.strokeLinecap) attrs.push(`stroke-linecap="${prim.strokeLinecap}"`);
  } else if (prim.tag === "rect") {
    attrs.push(`x="${prim.x}"`, `y="${prim.y}"`, `width="${prim.width}"`, `height="${prim.height}"`);
    if (prim.rx !== undefined) attrs.push(`rx="${prim.rx}"`);
  } else if (prim.tag === "circle") {
    attrs.push(`cx="${prim.cx}"`, `cy="${prim.cy}"`, `r="${prim.r}"`);
  } else if (prim.tag === "ellipse") {
    attrs.push(`cx="${prim.cx}"`, `cy="${prim.cy}"`, `rx="${prim.rx}"`, `ry="${prim.ry}"`);
    if (prim.strokeDasharray) attrs.push(`stroke-dasharray="${prim.strokeDasharray}"`);
  } else if (prim.tag === "polygon") {
    attrs.push(`points="${prim.points}"`);
  } else if (prim.tag === "line") {
    attrs.push(`x1="${prim.x1}"`, `y1="${prim.y1}"`, `x2="${prim.x2}"`, `y2="${prim.y2}"`);
    if (prim.strokeLinecap) attrs.push(`stroke-linecap="${prim.strokeLinecap}"`);
  }

  if (fill !== undefined) attrs.push(`fill="${fill}"`);
  if (fillOpacity !== undefined) attrs.push(`fill-opacity="${fillOpacity}"`);
  if (stroke !== undefined) attrs.push(`stroke="${stroke}"`);
  if (strokeWidth !== undefined) attrs.push(`stroke-width="${strokeWidth}"`);
  if (prim.opacity !== undefined) attrs.push(`opacity="${prim.opacity}"`);

  return `<${prim.tag} ${attrs.join(" ")}/>`;
}

/**
 * Sinh chuỗi SVG thuần vector cho từng tiểu họa địa danh theo phong cách & chế độ Sáng/Tối.
 * Dùng chung duy nhất bảng vẽ `LANDMARK_DRAWINGS` với Mobile `AntiqueVignetteGlyph`.
 */
export function buildAntiqueLandmarkSvg(
  id: AntiqueLandmarkVignetteId,
  style: AntiqueMapArtStyle,
  mode: AntiqueMapThemeMode,
): string {
  const palette = getAntiqueMapPalette(style, mode);
  const sw = style === "woodblock" ? 1.5 : style === "inkwash" ? 1.25 : 1.6;
  const emberOp = mode === "night" ? 0.95 : 0.44;
  const drawing = getAntiqueLandmarkDrawing(id);
  const inner = drawing.primitives
    .map((prim) => serializePrimitive(prim, palette, sw, emberOp))
    .join("");
  return `<svg viewBox="${drawing.viewBox}" width="${drawing.width}" height="${drawing.height}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}

export function buildAntiqueCompassRoseSvg(
  style: AntiqueMapArtStyle,
  mode: AntiqueMapThemeMode,
): string {
  const p = getAntiqueMapPalette(style, mode);
  return `<svg viewBox="0 0 72 72" width="48" height="48" xmlns="http://www.w3.org/2000/svg"><circle cx="36" cy="36" r="28" fill="none" stroke="${p.stroke}" stroke-width="1" stroke-dasharray="2 3" opacity="0.65"/><circle cx="36" cy="36" r="22" fill="none" stroke="${p.stroke}" stroke-width="1.1" opacity="0.78"/><polygon points="36,8 40,32 36,36 32,32" fill="${p.fillAccent}" stroke="${p.stroke}" stroke-width="1"/><polygon points="36,64 40,40 36,36 32,40" fill="${p.fillMain}" stroke="${p.stroke}" stroke-width="1"/><polygon points="64,36 40,40 36,36 40,32" fill="${p.fillMain}" stroke="${p.stroke}" stroke-width="1"/><polygon points="8,36 32,40 36,36 32,32" fill="${p.fillMain}" stroke="${p.stroke}" stroke-width="1"/><circle cx="36" cy="36" r="3.4" fill="${p.ember}" stroke="${p.stroke}" stroke-width="1"/></svg>`;
}

/**
 * Biểu tượng vị trí hiện tại (GPS) độc bản của Nghe Kể (TD-62):
 * "Ngọn Đèn Lữ Khách Đêm Sương" — vòng thiên văn mảnh, dáng đèn lồng thám hiểm thanh thoát,
 * tim lửa sống động tỏa sáng ấm và chấm neo tọa độ chính xác, không thô kệch hay che lấp con ngõ.
 */
export function buildAntiqueUserBeaconSvg(
  style: AntiqueMapArtStyle,
  mode: AntiqueMapThemeMode,
): string {
  const p = getAntiqueMapPalette(style, mode);
  const auraOpacity = mode === "night" ? "0.24" : "0.14";
  const ringStroke = mode === "night" ? p.ember : p.stroke;
  const lanternFill = mode === "night" ? "#261B12" : "#FBF4E3";
  const flameOuter = mode === "night" ? "#E8A642" : "#B85A22";
  const flameCore = mode === "night" ? "#FFF7DF" : "#FFFDF6";
  return `<svg viewBox="0 0 48 48" width="38" height="38" xmlns="http://www.w3.org/2000/svg"><circle cx="24" cy="24" r="20.5" fill="none" stroke="${ringStroke}" stroke-width="0.75" stroke-dasharray="2 4" opacity="0.58"/><circle cx="24" cy="3.5" r="1.15" fill="${p.fillAccent}"/><circle cx="44.5" cy="24" r="0.95" fill="${ringStroke}" opacity="0.65"/><circle cx="24" cy="44.5" r="0.95" fill="${ringStroke}" opacity="0.65"/><circle cx="3.5" cy="24" r="0.95" fill="${ringStroke}" opacity="0.65"/><circle cx="24" cy="24" r="13.5" fill="${p.ember}" fill-opacity="${auraOpacity}"/><circle cx="24" cy="10.2" r="1.7" fill="none" stroke="${p.stroke}" stroke-width="1.1"/><path d="M19.2 15.2 Q24 11.4 28.8 15.2 Z" fill="${p.fillAccent}" stroke="${p.stroke}" stroke-width="1.05"/><path d="M24 14.5 C29.4 17.6 30.8 23.6 28.6 30 Q24 33.4 19.4 30 C17.2 23.6 18.6 17.6 24 14.5 Z" fill="${lanternFill}" stroke="${p.stroke}" stroke-width="1.25"/><path d="M21.4 16.4 C19.8 21.6 20 26.2 21.4 30.6 M26.6 16.4 C28.2 21.6 28 26.2 26.6 30.6" fill="none" stroke="${p.ember}" stroke-width="0.75" opacity="0.72"/><path d="M24 18.6 C26.8 22 27.3 25.8 24 29.2 C20.7 25.8 21.2 22 24 18.6 Z" fill="${flameOuter}"/><path d="M24 21.6 C25.4 23.6 25.6 25.7 24 27.6 C22.4 25.7 22.6 23.6 24 21.6 Z" fill="${flameCore}"/><path d="M20.4 31.6 Q24 33.6 27.6 31.6" fill="none" stroke="${p.stroke}" stroke-width="1.25" stroke-linecap="round"/><circle cx="24" cy="37.2" r="2.1" fill="${p.fillAccent}" stroke="${flameCore}" stroke-width="1.1"/></svg>`;
}
