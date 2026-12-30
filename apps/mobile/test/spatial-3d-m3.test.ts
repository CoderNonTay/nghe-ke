import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUSINESS_RULES,
  buildLanternTrails,
  CreateStoryInputSchema,
  checkTier1HardRules,
  computeFogLightingState,
  countWords,
  getProvinceSealMotifId,
  pickOracleCards,
  REGIONAL_SEAL_MOTIF_IDS,
  type RetentionStoryInput,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: vi.fn(async () => false),
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
  },
  ActivityIndicator: "ActivityIndicator",
  Animated: {
    Value: class MockValue {
      value: number;
      constructor(v: number) {
        this.value = v;
      }
      setValue(v: number) {
        this.value = v;
      }
      interpolate() {
        return 0;
      }
    },
    View: "Animated.View",
    timing: () => ({ start: (cb?: () => void) => cb?.() }),
    spring: () => ({ start: (cb?: () => void) => cb?.() }),
    parallel: () => ({ start: (cb?: () => void) => cb?.() }),
    sequence: () => ({ start: (cb?: () => void) => cb?.() }),
    loop: () => ({ start: () => undefined, stop: () => undefined }),
  },
  Keyboard: { dismiss: vi.fn() },
  Modal: "Modal",
  PanResponder: {
    create: () => ({ panHandlers: {} }),
  },
  Platform: { OS: "android" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
  Text: "Text",
  Vibration: { vibrate: vi.fn() },
  View: "View",
  useColorScheme: () => "dark",
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}));

vi.mock("react-native-svg", () => ({
  default: "Svg",
  Svg: "Svg",
  G: "G",
  Path: "Path",
  Circle: "Circle",
  Defs: "Defs",
  Ellipse: "Ellipse",
  Line: "Line",
  Pattern: "Pattern",
  Polygon: "Polygon",
  RadialGradient: "RadialGradient",
  Rect: "Rect",
  Stop: "Stop",
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));

vi.mock("expo-constants", () => ({
  default: {
    expoConfig: {
      extra: {
        appEnv: "preview",
        apiUrl: "https://api.staging.ngheke.vn/api/v1",
      },
    },
  },
}));

vi.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, High: 5 },
  getForegroundPermissionsAsync: vi.fn(async () => ({ status: "undetermined", canAskAgain: true })),
  requestForegroundPermissionsAsync: vi.fn(async () => ({ status: "denied", canAskAgain: true })),
  getLastKnownPositionAsync: vi.fn(async () => null),
  getCurrentPositionAsync: vi.fn(async () => ({
    coords: { latitude: 21.0285, longitude: 105.8542, accuracy: 20 },
    mocked: false,
    timestamp: Date.now(),
  })),
}));

import {
  resolveMedallionTone,
  snapMedallionAngle,
  wrapMedallionAngleDeg,
} from "../src/components/Medallion3D";
import { computeCardTiltFromTouch } from "../src/components/PerspectiveCard3D";
import { RegionalSealSvg } from "../src/components/RegionalSealSvg";
import {
  MAP_STAGE_PERSPECTIVE,
  MAP_TRUE_3D_PITCH_DEG,
  projectStagePoint,
  resolveEffectivePitchDeg,
  resolveEffectiveTrue3DPitchDeg,
} from "../src/features/map/VietnamGeoMap2D";
import { PROVINCE_CARTOGRAPHY } from "../src/features/map/cartography/vietnam-cartography";
import {
  computeSpatialArBeacons,
  resolveArRenderTier,
} from "../src/features/ar/ar-capabilities";
import { parseSvgSubpaths } from "../src/three/three-bridge";
import { extractOracleHookPreview } from "../src/features/quests/NightOracleModal";
import { formatTrailDistanceKmVi } from "../src/features/quests/TrailProgressBar";
import {
  createSandboxState,
  handleSandboxRequest,
  RAW_SEED_STORIES,
} from "../src/lib/staging-sandbox";
import { HERITAGE_ARTWORKS } from "../src/lib/story-artwork";
import {
  CARTOGRAPHY_PALETTE,
  CATEGORY_ACCENTS,
  LT_AUDIO_ENABLED,
  SURFACE_LAYERS,
} from "../src/theme/design-system";
import { MAP_3D_PITCH_DEG, MAP_FLAT_PITCH_DEG } from "../src/theme/motion";
import { THEME_TOKENS } from "../src/theme/tokens";

const MOBILE_ROOT = fileURLToPath(new URL("..", import.meta.url));

function readMobileFile(relPath: string): string {
  return readFileSync(join(MOBILE_ROOT, relPath), "utf8");
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

describe("M3 — Bảng màu Chàm & RN 0.88.1 Safety", () => {
  it("loại bỏ hoàn toàn xanh lá sáng #22C55E / #166534 và dùng đúng hệ Chàm", () => {
    expect(THEME_TOKENS.day.secondaryField).toBe("#2A5C55");
    expect(THEME_TOKENS.night.secondaryField).toBe("#8CBAB2");
    expect(SURFACE_LAYERS.day.jadeSignal).toBe("#2A5C55");
    expect(SURFACE_LAYERS.night.jadeSignal).toBe("#4B7F78");
    expect(SURFACE_LAYERS.night.jadeText).toBe("#8CBAB2");
    expect(CARTOGRAPHY_PALETTE.day.userGpsDot).toBe("#2A5C55");
    expect(CARTOGRAPHY_PALETTE.night.userGpsDot).toBe("#8CBAB2");
    expect(CATEGORY_ACCENTS.day.STREET_LIFE).toBe("#2A5C55");
    expect(CATEGORY_ACCENTS.night.STREET_LIFE).toBe("#8CBAB2");
    expect(LT_AUDIO_ENABLED).toBe(true);

    const tokenDump = JSON.stringify({
      THEME_TOKENS,
      SURFACE_LAYERS,
      CARTOGRAPHY_PALETTE,
      CATEGORY_ACCENTS,
      HERITAGE_ARTWORKS,
    }).toLowerCase();
    expect(tokenDump).not.toContain("#22c55e");
    expect(tokenDump).not.toContain("#166534");
  });

  it("các file M3 tuân thủ bất biến RN 0.88.1 (không fontWeight, absoluteFillObject, allowFontScaling={false}, không nhúng audio cục bộ)", () => {
    const m3Files = [
      "src/theme/tokens.ts",
      "src/theme/design-system.ts",
      "src/theme/motion.ts",
      "src/lib/story-artwork.ts",
      "src/lib/staging-sandbox.ts",
      "src/components/RegionalSealSvg.tsx",
      "src/components/PerspectiveCard3D.tsx",
      "src/components/Medallion3D.tsx",
      "src/components/WaxSealHoldButton.tsx",
      "src/components/SpringBottomSheet.tsx",
      "src/features/map/VietnamGeoMap2D.tsx",
      "src/features/map/VietnamMap3DCanvas.tsx",
      "src/features/map/MapScreen.tsx",
      "src/features/ar/ar-capabilities.ts",
      "src/features/ar/ArExplorerModal.tsx",
      "src/three/three-bridge.ts",
      "src/three/ThreeWebViewHost.tsx",
      "src/three/map-3d-scene.ts",
      "src/three/objects-3d-scene.ts",
      "src/three/ar-3d-scene.ts",
      "src/three/bundle-html.ts",
      "src/features/quests/NightOracleModal.tsx",
      "src/features/quests/TrailProgressBar.tsx",
      "app/(tabs)/index.tsx",
    ];

    for (const relPath of m3Files) {
      const code = stripComments(readMobileFile(relPath));
      expect(code, `${relPath} không được dùng fontWeight`).not.toContain("fontWeight");
      expect(code, `${relPath} không được dùng StyleSheet.absoluteFillObject`).not.toContain(
        "StyleSheet.absoluteFillObject",
      );
      expect(code, `${relPath} không được dùng allowFontScaling={false}`).not.toContain(
        "allowFontScaling={false}",
      );
      expect(code, `${relPath} không được require file audio cục bộ`).not.toMatch(
        /require\([^)]*\.(?:m4a|mp3|wav|ogg|aac|flac)/i,
      );
      expect(code.toLowerCase(), `${relPath} không được còn #22c55e`).not.toContain("#22c55e");
      expect(code.toLowerCase(), `${relPath} không được còn #166534`).not.toContain("#166534");
    }
  });
});

describe("M3 — Thành phần 3D (RegionalSealSvg, PerspectiveCard3D, Medallion3D, WaxSealHoldButton)", () => {
  it("RegionalSealSvg hỗ trợ đủ 8 họa tiết mộc bản trên 34 tỉnh/thành không dùng emoji thô", () => {
    expect(typeof RegionalSealSvg).toBe("function");
    const usedMotifs = new Set(VIETNAM_PROVINCES.map((p) => getProvinceSealMotifId(p.code)));
    expect(usedMotifs.size).toBe(REGIONAL_SEAL_MOTIF_IDS.length);

    const svgSrc = readMobileFile("src/components/RegionalSealSvg.tsx");
    for (const motif of REGIONAL_SEAL_MOTIF_IDS) {
      expect(svgSrc).toContain(`"${motif}"`);
    }
    expect(svgSrc).not.toContain("currentColor");
  });

  it("PerspectiveCard3D tính góc nghiêng thụ động ±5° và tuyệt đối không cướp responder cuộn", () => {
    const topLeft = computeCardTiltFromTouch({
      locationX: 0,
      locationY: 0,
      width: 300,
      height: 160,
      maxTiltDeg: 5,
    });
    expect(topLeft.rotateXDeg).toBe(5);
    expect(topLeft.rotateYDeg).toBe(-5);
    expect(topLeft.sheenTranslateX).toBe(28);

    const center = computeCardTiltFromTouch({
      locationX: 150,
      locationY: 80,
      width: 300,
      height: 160,
      maxTiltDeg: 5,
    });
    expect(Math.abs(center.rotateXDeg)).toBe(0);
    expect(Math.abs(center.rotateYDeg)).toBe(0);

    const src = readMobileFile("src/components/PerspectiveCard3D.tsx");
    expect(src).toContain("{ perspective: 900 }");
    expect(src).toContain("onTouchStart");
    expect(src).toContain("onTouchMove");
    expect(src).toContain("useReducedMotion");
    expect(src).toContain('width: "100%"');
    expect(src).not.toContain("pressableFill: {\n    flex: 1");
    expect(stripComments(src)).not.toContain("PanResponder.create");
  });

  it("Medallion3D phân biệt đúng 3 bậc vật liệu, bám góc 0°/180° theo quán tính và đổi mặt qua opacity ±90°", () => {
    const stamped = resolveMedallionTone("field_stamped", "night");
    const remote = resolveMedallionTone("remote_unlocked", "night");
    const unexplored = resolveMedallionTone("unexplored", "day");

    expect(stamped.statusLabel).toContain("Triện Son Ta");
    expect(remote.statusLabel).toContain("Ánh Vàng Quỳ");
    expect(unexplored.statusLabel).toContain("Chưa khai ấn");

    expect(snapMedallionAngle(20, 0)).toEqual({ targetDeg: 0, face: "front" });
    expect(snapMedallionAngle(110, 0)).toEqual({ targetDeg: 180, face: "back" });
    expect(snapMedallionAngle(-115, 0)).toEqual({ targetDeg: -180, face: "back" });
    expect(snapMedallionAngle(40, 1.2)).toEqual({ targetDeg: 180, face: "back" });

    // Kéo hai chiều từ initialFace="back" (180°) xoay vòng mượt quanh ±180° không kẹt biên
    expect(wrapMedallionAngleDeg(185)).toBe(-175);
    expect(wrapMedallionAngleDeg(175)).toBe(175);
    expect(wrapMedallionAngleDeg(-185)).toBe(175);
    expect(wrapMedallionAngleDeg(0)).toBe(0);

    const src = readMobileFile("src/components/Medallion3D.tsx");
    expect(src).toContain("{ perspective: 900 }");
    expect(src).toContain("[-180, -91, -90, -89, 0, 89, 90, 91, 180]");
    expect(src).toContain("Lật mặt sau");
    expect(src).toContain("RegionalSealSvg");
    expect(src).toContain("wrapMedallionAngleDeg(rawY)");
    expect(src).not.toContain("Math.max(-180, Math.min(180, rawY))");
  });

  it("WaxSealHoldButton nâng cấp ấn sáp nghiêng 3D, họa tiết SVG và vỡ 4 mảnh", () => {
    const src = readMobileFile("src/components/WaxSealHoldButton.tsx");
    expect(src).toContain("{ perspective: 700 }");
    expect(src).toContain("waxShard");
    expect(src).toContain("<Svg");
    expect(src).toContain("HOLD_TO_UNLOCK_DURATION_MS");
  });
});

describe("M3 — Bản đồ nổi 2.5D/3D (VietnamGeoMap2D), Quẻ Đêm 3D & 5 Cung Đường", () => {
  it("resolveEffectivePitchDeg mặc định 28° ở 3D, hạ về 0° khi flat hoặc bật reduceMotion", () => {
    expect(MAP_3D_PITCH_DEG).toBe(28);
    expect(MAP_FLAT_PITCH_DEG).toBe(0);
    expect(resolveEffectivePitchDeg("3d", false)).toBe(28);
    expect(resolveEffectivePitchDeg("flat", false)).toBe(0);
    expect(resolveEffectivePitchDeg("3d", true)).toBe(0);
  });

  it("projectStagePoint giữ nguyên tọa độ khi 0° và chiếu phối cảnh nhất quán khi nghiêng 28°", () => {
    const flat = projectStagePoint({
      x: 120,
      y: 220,
      width: 390,
      height: 844,
      pitchDeg: 0,
    });
    expect(flat).toEqual({ x: 120, y: 220 });

    const centerTilted = projectStagePoint({
      x: 195,
      y: 422,
      width: 390,
      height: 844,
      pitchDeg: 28,
      perspective: MAP_STAGE_PERSPECTIVE,
    });
    expect(Math.abs(centerTilted.x - 195)).toBeLessThan(0.01);
    expect(Math.abs(centerTilted.y - 422)).toBeLessThan(0.01);

    const topTilted = projectStagePoint({
      x: 195,
      y: 120,
      width: 390,
      height: 844,
      pitchDeg: 28,
      perspective: MAP_STAGE_PERSPECTIVE,
    });
    // Điểm phía trên tâm co về phía tâm do foreshortening và xa mắt hơn
    expect(topTilted.y).toBeGreaterThan(120);
    expect(topTilted.y).toBeLessThan(422);
  });

  it("VietnamGeoMap2D tích hợp 3 phong cách bản đồ 2D cổ (TD-60), lõi đô thị OSM, 12 tiểu họa, sương mực, sợi chỉ Cung Đường & ấn triện/đèn lồng", () => {
    const src = readMobileFile("src/features/map/VietnamGeoMap2D.tsx");
    expect(src).toContain("MAP_STAGE_PERSPECTIVE");
    expect(src).toContain("ANTIQUE_URBAN_CORES");
    expect(src).toContain("AntiqueVignetteGlyph");
    expect(src).toContain("AntiqueStoryPinGlyph");
    expect(src).toContain("AntiqueCompassRoseGlyph");
    expect(src).toContain("fogPoolPaths");
    expect(src).toContain("trailPathD");
    expect(src).toContain("SOVEREIGNTY_ANCHORS");
    expect(src).toContain("hitSlop={8}");

    const trailBarSrc = readMobileFile("src/features/quests/TrailProgressBar.tsx");
    expect(trailBarSrc).toContain("hitSlop={8}");
  });

  it("NightOracleModal dùng pickOracleCards, cross-gate ±90° và không bao giờ hiển thị body", () => {
    const src = readMobileFile("src/features/quests/NightOracleModal.tsx");
    expect(src).toContain("pickOracleCards");
    expect(src).toContain("{ perspective: 1000 }");
    expect(src).toContain("[0, 89, 90, 91, 180]");
    expect(src).toContain("Đi tới câu chuyện");
    expect(src).toContain("Xóc lại ống quẻ");
    expect(formatTrailDistanceKmVi(3.4)).toBe("3,4 km");

    const sampleHook = extractOracleHookPreview({
      id: "s1",
      slug: "s1",
      title: "Chuyện thử",
      category: "CULTURE_HISTORY",
      province_code: "01",
      lat: 21.02,
      lng: 105.85,
      hook_preview_content: "   Đoạn mở đầu ngắn trên phố cổ Hà Nội   ",
    });
    expect(sampleHook).toBe("Đoạn mở đầu ngắn trên phố cổ Hà Nội");
  });

  it("MapHomeTab nạp /feed?tab=trending&limit=50, truyền ?province= và bảo vệ Thắp Đèn Đêm Nay qua requireAuth + /quests/DAILY_CHECKIN/claim", () => {
    const indexSrc = readMobileFile("app/(tabs)/index.tsx");
    expect(indexSrc).toContain("/feed?tab=trending&limit=50");
    expect(indexSrc).toContain("/quests/DAILY_CHECKIN/claim");
    expect(indexSrc).toContain("body: {}");
    expect(indexSrc).toContain("requireAuth");
    expect(indexSrc).toContain("useLocalSearchParams");
    expect(indexSrc).toContain("requestedProvinceCode={requestedProvinceCode}");
    expect(indexSrc).toContain("pitchMode={props.pitchMode}");
    expect(indexSrc).toContain("fogState={props.fogState}");
    expect(indexSrc).toContain("activeTrail={props.activeTrail}");

    const mapScreenSrc = readMobileFile("src/features/map/MapScreen.tsx");
    expect(mapScreenSrc).toContain("requestedProvinceCode");
    expect(mapScreenSrc).toContain("PROVINCE_CARTOGRAPHY");
    expect(mapScreenSrc).toContain("zoom: 8.6");
    expect(mapScreenSrc).not.toContain("<PerspectiveCard3D");
  });
});

describe("M3 — Kho sandbox mở rộng >= 24 truyện phủ đủ 5 Cung Đường, 3+ tỉnh & Biển Đảo", () => {
  it("RAW_SEED_STORIES có >= 24 truyện hợp lệ (250–2500 từ, đạt CreateStoryInputSchema & Tier-1, 0 chuỗi cấm)", () => {
    expect(RAW_SEED_STORIES.length).toBeGreaterThanOrEqual(24);

    const bannedRegexes = [
      /(?:^|[^\p{L}])63\s*tỉnh(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])quận\/huyện(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])quận(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])huyện(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])xu\s*vàng(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])vip(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])ngọc\s*kể(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])quảng\s*cáo(?=$|[^\p{L}])/iu,
    ];
    const provinceCodes = new Set<string>();

    for (const raw of RAW_SEED_STORIES) {
      provinceCodes.add(raw.provinceCode);
      const words = countWords(raw.body);
      expect(words, `${raw.slug} (${words} từ)`).toBeGreaterThanOrEqual(
        BUSINESS_RULES.STORY_MIN_WORDS,
      );
      expect(words, `${raw.slug} (${words} từ)`).toBeLessThanOrEqual(
        BUSINESS_RULES.STORY_MAX_WORDS,
      );

      const schemaCheck = CreateStoryInputSchema.safeParse({
        title: raw.title,
        category: raw.category,
        originDeclaration: raw.originDeclaration,
        sourceNote: raw.sourceNote ?? undefined,
        locationType: raw.locationType,
        isWardUrban: true,
        lat: raw.lat,
        lng: raw.lng,
        provinceCode: raw.provinceCode,
        wardDisplayName: raw.wardDisplayName,
        placeLabel: raw.placeLabel,
        bodyContent: raw.body,
        composeSeconds: 180,
        pasteRatio: 0,
      });
      expect(schemaCheck.success, `${raw.slug} schema`).toBe(true);

      const tier1 = checkTier1HardRules({
        title: raw.title,
        body: raw.body,
        locationType: raw.locationType,
      });
      expect(tier1, `${raw.slug} tier1`).toEqual([]);

      const haystack = `${raw.title} ${raw.wardDisplayName} ${raw.placeLabel} ${raw.body}`;
      for (const regex of bannedRegexes) {
        expect(regex.test(haystack), `${raw.slug} khớp từ cấm ${regex.source}`).toBe(false);
      }
    }

    expect(provinceCodes.size).toBeGreaterThanOrEqual(6);
    expect(provinceCodes.has("48")).toBe(true);
    expect(provinceCodes.has("56")).toBe(true);
  });

  it("GET /feed?tab=trending&limit=50 dựng đủ 5 Cung Đường Đèn Lồng, 3 tỉnh Quẻ Đêm & Fog-of-War không lưu GPS", async () => {
    const state = createSandboxState();
    const res = (await handleSandboxRequest({
      method: "GET",
      path: "/feed?tab=trending&limit=50",
      state,
    })) as { items: RetentionStoryInput[] };

    expect(res.items.length).toBeGreaterThanOrEqual(24);

    const trails = buildLanternTrails(res.items);
    expect(trails.map((t) => t.id)).toEqual([
      "thang-long-ho-guom",
      "dau-xua-song-huong",
      "da-lat-man-suong",
      "sai-gon-dem-mua",
      "hai-trinh-bien-dao",
    ]);
    for (const trail of trails) {
      expect(trail.stops.length).toBeGreaterThanOrEqual(4);
    }

    const oracleCards = pickOracleCards(res.items, 7);
    expect(oracleCards).toHaveLength(3);
    const oracleProvinces = new Set(oracleCards.map((c) => c.story.province_code));
    expect(oracleProvinces.size).toBe(3);
    for (const card of oracleCards) {
      expect("body" in (card.story as unknown as Record<string, unknown>)).toBe(false);
    }

    const guestFog = computeFogLightingState(res.items, new Set(), []);
    expect(guestFog.illuminatedCount).toBe(0);
    expect(guestFog.unlockedPools).toHaveLength(0);

    const nonDaNangStory = res.items.find((s) => s.province_code !== "48");
    if (!nonDaNangStory) throw new Error("Expected story outside province 48");
    const activeFog = computeFogLightingState(res.items, new Set([nonDaNangStory.id]), [
      { province_code: "48", stamped: true, count: 1 },
    ]);
    expect(activeFog.fieldStampedProvinces).toContain("48");
    expect(activeFog.remoteIlluminatedProvinces).toContain(nonDaNangStory.province_code);
    expect(activeFog.unlockedPools).toHaveLength(1);
  });
});

describe("TD-59 M2 — True 3D Three.js Engine, Multi-Island Extrusion, WaxSeal Non-Blocking & Mobile AR", () => {
  it("resolveEffectiveTrue3DPitchDeg mặc định 42°, hạ về 0° khi flat hoặc reduceMotion, giữ nguyên 28° fallback", () => {
    expect(MAP_TRUE_3D_PITCH_DEG).toBe(42);
    expect(resolveEffectiveTrue3DPitchDeg("3d", false)).toBe(42);
    expect(resolveEffectiveTrue3DPitchDeg("flat", false)).toBe(0);
    expect(resolveEffectiveTrue3DPitchDeg("3d", true)).toBe(0);
    expect(resolveEffectivePitchDeg("3d", false)).toBe(28);
  });

  it("parseSvgSubpaths tách sạch đa đảo của đủ 34 tỉnh (gồm Quảng Ninh 22 & Hải Phòng 31) không tạo đa giác suy biến", () => {
    expect(PROVINCE_CARTOGRAPHY).toHaveLength(34);
    for (const province of PROVINCE_CARTOGRAPHY) {
      const rings = parseSvgSubpaths(province.d);
      expect(rings.length, `Tỉnh ${province.code} (${province.name}) phải có ít nhất 1 vòng hợp lệ`).toBeGreaterThanOrEqual(1);
      for (const ring of rings) {
        expect(ring.points.length).toBeGreaterThanOrEqual(3);
        expect(ring.area).toBeGreaterThanOrEqual(1e-4);
      }
    }

    const quangNinh = PROVINCE_CARTOGRAPHY.find((p) => p.code === "22");
    const haiPhong = PROVINCE_CARTOGRAPHY.find((p) => p.code === "31");
    expect(parseSvgSubpaths(quangNinh?.d ?? "").length).toBeGreaterThan(5);
    expect(parseSvgSubpaths(haiPhong?.d ?? "").length).toBeGreaterThan(3);

    // Lọc bỏ chuỗi suy biến (< 3 đỉnh hoặc diện tích < 1e-4)
    expect(parseSvgSubpaths("M10 10L10.00001 10.00001Z")).toEqual([]);
    expect(parseSvgSubpaths("M0 0L10 0L20 0Z")).toEqual([]);
  });

  it("bundle-html.ts ngoại tuyến 100%, không gọi mạng ngoài và không chứa // hay chuỗi cấm", () => {
    const bundleSrc = readMobileFile("src/three/bundle-html.ts");
    expect(bundleSrc).toContain("MOBILE_3D_RUNTIME_JS");
    expect(bundleSrc).not.toContain("http://");
    expect(bundleSrc).not.toContain("https://");
    expect(bundleSrc).not.toContain("//");

    const demGrid = JSON.parse(
      readMobileFile("src/features/map/cartography/vietnam-dem-grid.json"),
    ) as { cols: number; rows: number; elevations: number[] };
    expect(demGrid.cols).toBe(80);
    expect(demGrid.rows).toBe(108);
    expect(demGrid.elevations).toHaveLength(80 * 108);
  });

  it("ThreeWebViewHost, WaxSealHoldButton, Medallion3D, NightOracleModal & MapScreen giữ an toàn chạm và paused", () => {
    const hostSrc = readMobileFile("src/three/ThreeWebViewHost.tsx");
    expect(hostSrc).toContain('interactive ? "auto" : "none"');
    expect(hostSrc).toContain("SET_PAUSED");
    expect(hostSrc).toContain('androidLayerType="hardware"');
    expect(hostSrc).toContain('originWhitelist={["*"]}');

    const waxSrc = readMobileFile("src/components/WaxSealHoldButton.tsx");
    expect(waxSrc).toContain('phase === "holding" || phase === "committed"');
    expect(waxSrc).toContain("interactive={false}");
    expect(waxSrc).toContain('sceneKind="wax-seal"');

    const medallionSrc = readMobileFile("src/components/Medallion3D.tsx");
    expect(medallionSrc).toContain('sceneKind="medallion"');
    expect(medallionSrc).toContain("MEDALLION_FLIP");

    const oracleSrc = readMobileFile("src/features/quests/NightOracleModal.tsx");
    expect(oracleSrc).toContain('sceneKind="oracle"');
    expect(oracleSrc).toContain("ORACLE_SLIP_TAP");

    const mapScreenSrc = readMobileFile("src/features/map/MapScreen.tsx");
    expect(mapScreenSrc).toContain("NativeMapRenderPropsAdditions");
    expect(mapScreenSrc).toContain("MapScreenPropsAdditions");
    expect(mapScreenSrc).toContain("onOpenProvinceGazetteer");
    expect(mapScreenSrc).toContain("artStyle");
    expect(mapScreenSrc).not.toContain("ArExplorerModal");
    expect(mapScreenSrc).toContain("Xem Dư Địa Chí");
  });

  it("AR capability detection chọn đúng Sensor-AR / Touch-Look / 3D-Studio Fallback và bảo vệ quyền riêng tư", () => {
    expect(
      resolveArRenderTier({
        platformSupported: true,
        cameraAvailable: true,
        cameraGranted: true,
        deviceMotionAvailable: true,
        magnetometerAvailable: true,
        reduceMotion: false,
      }).tier,
    ).toBe("sensor-ar");

    expect(
      resolveArRenderTier({
        platformSupported: true,
        cameraAvailable: true,
        cameraGranted: true,
        deviceMotionAvailable: true,
        magnetometerAvailable: false,
        reduceMotion: false,
      }).tier,
    ).toBe("touch-look-ar");

    expect(
      resolveArRenderTier({
        platformSupported: true,
        cameraAvailable: true,
        cameraGranted: false,
        deviceMotionAvailable: true,
        magnetometerAvailable: true,
        reduceMotion: false,
      }).tier,
    ).toBe("studio-3d-fallback");

    expect(
      resolveArRenderTier({
        platformSupported: true,
        cameraAvailable: true,
        cameraGranted: true,
        deviceMotionAvailable: true,
        magnetometerAvailable: true,
        reduceMotion: true,
      }).tier,
    ).toBe("studio-3d-fallback");

    const beacons = computeSpatialArBeacons({
      stories: RAW_SEED_STORIES.slice(0, 6).map((s) => ({
        id: s.slug,
        slug: s.slug,
        title: s.title,
        category: s.category,
        province_code: s.provinceCode,
        lat: s.lat,
        lng: s.lng,
        hook_preview: s.title,
      })),
      userFix: {
        lat: 21.0285,
        lng: 105.8542,
        accuracy_m: 15,
        is_mock: false,
        timestampMs: Date.now(),
      },
    });
    expect(beacons.length).toBeGreaterThan(0);
    for (const b of beacons) {
      expect(b.bearingDeg).toBeGreaterThanOrEqual(0);
      expect(b.bearingDeg).toBeLessThan(360);
      expect("body" in (b as unknown as Record<string, unknown>)).toBe(false);
    }

    const arSrc = readMobileFile("src/features/ar/ArExplorerModal.tsx");
    expect(arSrc).toContain("if (!visible) return null;");
    expect(arSrc).toContain("cameraActive");
    expect(arSrc).not.toContain("takePictureAsync");
    expect(arSrc).not.toContain("recordAsync");

    const appConfigSrc = readMobileFile("app.config.ts");
    expect(appConfigSrc).toContain("expo-camera");
    expect(appConfigSrc).toContain("recordAudioAndroid: false");
    expect(appConfigSrc).toContain("microphonePermission: false");
    expect(appConfigSrc).toContain("android.permission.RECORD_AUDIO");
    expect(appConfigSrc).toContain("android.permission.ACCESS_BACKGROUND_LOCATION");
  });
});
