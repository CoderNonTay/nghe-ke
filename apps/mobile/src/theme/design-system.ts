import { StyleSheet, type ViewStyle } from "react-native";

/** Bật trình phát âm thanh truyền trực tiếp từ máy chủ (`LT_AUDIO_ENABLED = true`). */
export const LT_AUDIO_ENABLED = true;

/** Khoảng đệm đáy động cộng thêm khi thanh phát âm thanh thu gọn (`MobileAudioMiniDock`) đang mở. */
export const MINI_DOCK_CLEARANCE_PX = 88;

/** Độ mờ vân hạt Giấy Dó tĩnh trên nền sáng & tấm niêm phong khóa 20% (TD-69). */
export const PAPER_GRAIN_OPACITY = 0.03;

/**
 * Hệ thống token Nghe Kể Mobile (nguồn chân lý: docs/DESIGN_RULES.md).
 * Phân lớp bằng khoảng trắng, độ sáng nhẹ và kẻ ngang mảnh — không lồng thẻ, không viền sáng chói.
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
  // Bán kính đồng tâm TD-69 (outer: 28 > card: 20 > inner: 14 > badge: 10)
  outer: 28,
  card: 20,
  inner: 14,
  badge: 10,
} as const;

export const MOTION = {
  pressScale: 0.97,
  fastMs: 120,
  baseMs: 220,
  sheetMs: 300,
  springSettle: { duration: 360, dampingRatio: 1 },
  springSheet: { duration: 280, dampingRatio: 0.85 },
} as const;

/** Thông số bố cục chuẩn Dư Địa Chí thanh lịch (bản đồ thoáng >= 75%). */
export const MONOGRAPH_METRICS = {
  mapTopBarMaxHeight: 96,
  mapMinVisibleRatio: 0.75,
  categoryStripeWidth: 3,
  minTouchTarget: 44,
  borderWidth: 1,
} as const;

/**
 * Hai bộ vật liệu đồng bộ hoàn toàn Giấy Dó (mặc định) và Đêm Phố Cổ ấm (gỗ mun/nâu mực).
 * Cấm tuyệt đối slate/navy và vàng neon.
 */
export const SURFACE_LAYERS = {
  night: {
    canvasDeep: "#14110F",
    lacquerDeep: "#14110F",
    lacquerPlate: "#1D1815",
    surfaceElevated: "#26201C",
    glassFill: "rgba(29, 24, 21, 0.95)",
    surfaceGlass: "rgba(29, 24, 21, 0.88)",
    specularTop: "rgba(255, 240, 220, 0.08)",
    glassBorder: "rgba(239, 231, 218, 0.10)",
    goldHairline: "rgba(201, 138, 58, 0.24)",
    glassHighlight: "rgba(239, 231, 218, 0.04)",
    amberTint: "rgba(201, 138, 58, 0.14)",
    amberBorder: "rgba(201, 138, 58, 0.30)",
    oilLampGlow: "rgba(201, 138, 58, 0.16)",
    jadeTint: "rgba(140, 186, 178, 0.14)",
    jadeBorder: "rgba(140, 186, 178, 0.32)",
    jadeSignal: "#4B7F78",
    jadeText: "#8CBAB2",
    crimsonTint: "rgba(224, 122, 104, 0.14)",
    crimsonBorder: "rgba(224, 122, 104, 0.32)",
    waxCrimson: "#9E3B28",
    hairline: "rgba(239, 231, 218, 0.09)",
    pressedBg: "rgba(239, 231, 218, 0.06)",
    scrim: "rgba(20, 17, 15, 0.68)",
  },
  day: {
    canvasDeep: "#EFE8DA",
    doPaperDeep: "#EFE8DA",
    doPaperPlate: "#FDFBF7",
    surfaceElevated: "#FDFBF7",
    glassFill: "rgba(253, 251, 247, 0.96)",
    surfaceGlass: "rgba(253, 251, 247, 0.88)",
    specularTop: "rgba(255, 255, 255, 0.75)",
    glassBorder: "rgba(30, 25, 21, 0.08)",
    brassHairline: "rgba(158, 59, 40, 0.18)",
    glassHighlight: "rgba(255, 255, 255, 0.55)",
    amberTint: "rgba(158, 59, 40, 0.09)",
    amberBorder: "rgba(158, 59, 40, 0.24)",
    oilLampGlow: "rgba(158, 59, 40, 0.10)",
    jadeTint: "rgba(42, 92, 85, 0.09)",
    jadeBorder: "rgba(42, 92, 85, 0.24)",
    jadeSignal: "#2A5C55",
    jadeText: "#2A5C55",
    crimsonTint: "rgba(158, 59, 40, 0.08)",
    crimsonBorder: "rgba(158, 59, 40, 0.24)",
    vermilionSeal: "#9E3B28",
    hairline: "rgba(30, 25, 21, 0.08)",
    pressedBg: "rgba(30, 25, 21, 0.04)",
    scrim: "rgba(30, 25, 21, 0.44)",
  },
} as const;

export type SurfaceLayerPalette = (typeof SURFACE_LAYERS)["night"] | (typeof SURFACE_LAYERS)["day"];

/** Bảng màu bản đồ địa lý 2D (`VietnamGeoMap2D`) đồng bộ Giấy Dó / Đêm Phố Cổ ấm. */
export const CARTOGRAPHY_PALETTE = {
  day: {
    sea: "#E4DDD0",
    neighborLand: "#EDE6D9",
    neighborStroke: "#D4CBB9",
    vietnamFill: "#F6F1E7",
    vietnamSlab: "#C4B9A5",
    vietnamProvinceStroke: "#CEC4B2",
    vietnamCoastStroke: "#8C7D6B",
    riverStroke: "#9DB5B2",
    graticuleStroke: "rgba(107, 96, 86, 0.14)",
    archipelagoRing: "rgba(158, 59, 40, 0.36)",
    islandDot: "#9E3B28",
    sovereigntyText: "#1E1915",
    sovereigntyBg: "rgba(253, 251, 247, 0.92)",
    cityLabel: "#6B6056",
    userGpsDot: "#2A5C55",
    userGpsHalo: "rgba(42, 92, 85, 0.16)",
    fogFieldFill: "rgba(158, 59, 40, 0.12)",
    fogFieldStroke: "#9E3B28",
    fogRemoteFill: "rgba(158, 59, 40, 0.08)",
    fogPoolFill: "rgba(201, 138, 58, 0.14)",
    fogPoolStroke: "rgba(158, 59, 40, 0.38)",
    trailGold: "#9E3B28",
    trailGlow: "rgba(158, 59, 40, 0.18)",
  },
  night: {
    sea: "#14110F",
    neighborLand: "#191512",
    neighborStroke: "#2E2621",
    vietnamFill: "#1D1815",
    vietnamSlab: "#0F0C0A",
    vietnamProvinceStroke: "#3B312A",
    vietnamCoastStroke: "#6B5E52",
    riverStroke: "#2A423E",
    graticuleStroke: "rgba(239, 231, 218, 0.07)",
    archipelagoRing: "rgba(201, 138, 58, 0.40)",
    islandDot: "#C98A3A",
    sovereigntyText: "#EFE7DA",
    sovereigntyBg: "rgba(29, 24, 21, 0.92)",
    cityLabel: "#A39688",
    userGpsDot: "#8CBAB2",
    userGpsHalo: "rgba(140, 186, 178, 0.20)",
    fogFieldFill: "rgba(158, 59, 40, 0.22)",
    fogFieldStroke: "#C98A3A",
    fogRemoteFill: "rgba(201, 138, 58, 0.12)",
    fogPoolFill: "rgba(201, 138, 58, 0.16)",
    fogPoolStroke: "rgba(201, 138, 58, 0.48)",
    trailGold: "#C98A3A",
    trailGlow: "rgba(201, 138, 58, 0.22)",
  },
} as const;

/** Nhấn màu danh mục tinh giản đồng bộ Giấy Dó (#9E3B28) / Đêm Phố Cổ (#C98A3A). */
export const CATEGORY_ACCENTS = {
  day: {
    CULTURE_HISTORY: "#9E3B28",
    STREET_LIFE: "#2A5C55",
    LEGEND_MYSTERY: "#9E3B28",
  },
  night: {
    CULTURE_HISTORY: "#C98A3A",
    STREET_LIFE: "#8CBAB2",
    LEGEND_MYSTERY: "#E07A68",
  },
} as const;

/** Đổ bóng 3 tầng ấm chuẩn TD-69 (`low` / `med` / `high`) cùng các alias tương thích ngược (`card` / `floating` / `sheet`). */
const ELEVATION_LOW: ViewStyle = {
  shadowColor: "#1E1915",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.07,
  shadowRadius: 8,
  elevation: 2,
};

const ELEVATION_MED: ViewStyle = {
  shadowColor: "#1E1915",
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.12,
  shadowRadius: 16,
  elevation: 5,
};

const ELEVATION_HIGH: ViewStyle = {
  shadowColor: "#1E1915",
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.18,
  shadowRadius: 24,
  elevation: 10,
};

export const ELEVATION: Readonly<
  Record<"card" | "floating" | "sheet" | "low" | "med" | "high", ViewStyle>
> = {
  low: ELEVATION_LOW,
  med: ELEVATION_MED,
  high: ELEVATION_HIGH,
  card: ELEVATION_LOW,
  floating: ELEVATION_MED,
  sheet: ELEVATION_HIGH,
};

export const HAIRLINE_WIDTH = StyleSheet.hairlineWidth;
