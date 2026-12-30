import { StyleSheet, type ViewStyle } from "react-native";

/** Bật trình phát âm thanh truyền trực tiếp từ máy chủ (`LT_AUDIO_ENABLED = true`). */
export const LT_AUDIO_ENABLED = true;

/**
 * Hệ thống token Cartographic Editorial Monograph cho Nghe Kể Mobile (MOBILE-DESIGN.md).
 * Kiến trúc 2 lớp bề mặt lì:
 * - Lớp 1 (Canvas): `THEME_TOKENS.{day,night}.background`
 * - Lớp 2 (Editorial Surface / Sheet): `THEME_TOKENS.{day,night}.surface` + viền 1px sắc nét.
 */
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const RADII = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  sheet: 28,
  full: 9999,
} as const;

export const MOTION = {
  pressScale: 0.97,
  fastMs: 120,
  baseMs: 220,
  sheetMs: 320,
  springSettle: { duration: 400, dampingRatio: 1 },
  springSheet: { duration: 300, dampingRatio: 0.8 },
} as const;

/** Thông số bố cục chuẩn Cartographic Editorial Monograph (Apple Maps / AllTrails / Bear). */
export const MONOGRAPH_METRICS = {
  mapTopBarMaxHeight: 104,
  mapMinVisibleRatio: 0.72,
  categoryStripeWidth: 3,
  minTouchTarget: 44,
  borderWidth: 1,
} as const;

/**
 * Hai lớp bề mặt lì chuẩn Cartographic Editorial Monograph:
 * - Tránh đặt kính lên kính hay viền trang trí lồng nhiều lớp.
 * - Thanh nổi bản đồ dùng nền bán đục gọn nhẹ; thẻ nội dung dùng bề mặt lì + hairline border.
 */
export const SURFACE_LAYERS = {
  night: {
    canvasDeep: "#0B0E13",
    lacquerDeep: "#0A0D12",
    lacquerPlate: "#161A22",
    surfaceElevated: "#232830",
    glassFill: "rgba(22, 26, 34, 0.92)",
    glassBorder: "#2C313A",
    goldHairline: "rgba(201, 155, 86, 0.28)",
    glassHighlight: "rgba(255, 255, 255, 0.05)",
    amberTint: "rgba(245, 158, 11, 0.12)",
    amberBorder: "rgba(245, 158, 11, 0.34)",
    oilLampGlow: "rgba(245, 158, 11, 0.16)",
    jadeTint: "rgba(75, 127, 120, 0.18)",
    jadeBorder: "rgba(75, 127, 120, 0.42)",
    jadeSignal: "#4B7F78",
    jadeText: "#8CBAB2",
    crimsonTint: "rgba(168, 52, 41, 0.16)",
    crimsonBorder: "rgba(230, 148, 134, 0.34)",
    waxCrimson: "#A83429",
    hairline: "#2C313A",
    pressedBg: "rgba(234, 230, 223, 0.06)",
    scrim: "rgba(8, 10, 14, 0.72)",
  },
  day: {
    canvasDeep: "#EFE8D6",
    doPaperDeep: "#ECE4D4",
    doPaperPlate: "#FCF9F2",
    surfaceElevated: "#FFFFFF",
    glassFill: "rgba(252, 249, 242, 0.94)",
    glassBorder: "#E2DCCB",
    brassHairline: "rgba(143, 93, 30, 0.22)",
    glassHighlight: "rgba(255, 255, 255, 0.65)",
    amberTint: "rgba(200, 109, 31, 0.10)",
    amberBorder: "rgba(154, 79, 18, 0.28)",
    oilLampGlow: "rgba(200, 109, 31, 0.10)",
    jadeTint: "rgba(42, 92, 85, 0.10)",
    jadeBorder: "rgba(42, 92, 85, 0.28)",
    jadeSignal: "#2A5C55",
    jadeText: "#2A5C55",
    crimsonTint: "rgba(154, 45, 34, 0.08)",
    crimsonBorder: "rgba(154, 45, 34, 0.28)",
    vermilionSeal: "#9A2D22",
    hairline: "#E2DCCB",
    pressedBg: "rgba(31, 35, 40, 0.05)",
    scrim: "rgba(22, 18, 13, 0.54)",
  },
} as const;

export type SurfaceLayerPalette = (typeof SURFACE_LAYERS)["night"] | (typeof SURFACE_LAYERS)["day"];

/** Bảng màu bản đồ địa lý 2.5D/3D (`VietnamGeoMap2D`) đồng bộ Day/Night. */
export const CARTOGRAPHY_PALETTE = {
  day: {
    sea: "#DFD7C5",
    neighborLand: "#EAE3D3",
    neighborStroke: "#CFC6B2",
    vietnamFill: "#F7F3E8",
    vietnamSlab: "#B8AC94",
    vietnamProvinceStroke: "#C9BFA8",
    vietnamCoastStroke: "#8F7E62",
    riverStroke: "#9DB5B2",
    graticuleStroke: "rgba(143, 126, 98, 0.16)",
    archipelagoRing: "rgba(154, 79, 18, 0.42)",
    islandDot: "#9A4F12",
    sovereigntyText: "#1F2328",
    sovereigntyBg: "rgba(255, 253, 249, 0.92)",
    cityLabel: "#5B5F66",
    userGpsDot: "#2A5C55",
    userGpsHalo: "rgba(42, 92, 85, 0.16)",
    fogFieldFill: "rgba(154, 45, 34, 0.14)",
    fogFieldStroke: "#9A2D22",
    fogRemoteFill: "rgba(200, 109, 31, 0.11)",
    fogPoolFill: "rgba(200, 109, 31, 0.16)",
    fogPoolStroke: "rgba(154, 79, 18, 0.45)",
    trailGold: "#9A4F12",
    trailGlow: "rgba(200, 109, 31, 0.22)",
  },
  night: {
    sea: "#0D1117",
    neighborLand: "#141921",
    neighborStroke: "#232A35",
    vietnamFill: "#1A2029",
    vietnamSlab: "#06080C",
    vietnamProvinceStroke: "#2E3644",
    vietnamCoastStroke: "#586274",
    riverStroke: "#2A4348",
    graticuleStroke: "rgba(156, 163, 175, 0.10)",
    archipelagoRing: "rgba(245, 158, 11, 0.42)",
    islandDot: "#F59E0B",
    sovereigntyText: "#EAE6DF",
    sovereigntyBg: "rgba(28, 32, 38, 0.92)",
    cityLabel: "#9CA3AF",
    userGpsDot: "#8CBAB2",
    userGpsHalo: "rgba(75, 127, 120, 0.24)",
    fogFieldFill: "rgba(168, 52, 41, 0.24)",
    fogFieldStroke: "#C99B56",
    fogRemoteFill: "rgba(201, 155, 86, 0.14)",
    fogPoolFill: "rgba(245, 158, 11, 0.18)",
    fogPoolStroke: "rgba(245, 158, 11, 0.55)",
    trailGold: "#F59E0B",
    trailGlow: "rgba(245, 158, 11, 0.28)",
  },
} as const;

/** Nhấn màu danh mục cho vạch mảnh 3px trên thẻ biên tập và ghim bản đồ. */
export const CATEGORY_ACCENTS = {
  day: {
    CULTURE_HISTORY: "#9A4F12",
    STREET_LIFE: "#2A5C55",
    LEGEND_MYSTERY: "#991B1B",
  },
  night: {
    CULTURE_HISTORY: "#F59E0B",
    STREET_LIFE: "#8CBAB2",
    LEGEND_MYSTERY: "#EF4444",
  },
} as const;

/** Đổ bóng tối giản đồng bộ iOS (shadow*) + Android (elevation), ưu tiên đường viền 1px lì. */
export const ELEVATION: Readonly<Record<"card" | "floating" | "sheet", ViewStyle>> = {
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  floating: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  sheet: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 10,
  },
};

export const HAIRLINE_WIDTH = StyleSheet.hairlineWidth;
