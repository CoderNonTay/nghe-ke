import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ARTIFACT_CATALOG } from "@nghe-ke/shared";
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
  FlatList: "FlatList",
  Linking: { openURL: vi.fn(async () => undefined) },
  Modal: "Modal",
  PanResponder: { create: () => ({ panHandlers: {} }) },
  Platform: { OS: "android" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
  Text: "Text",
  TextInput: "TextInput",
  Vibration: { vibrate: vi.fn() },
  View: "View",
  useColorScheme: () => "light",
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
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

vi.mock("react-native-mmkv", () => ({
  createMMKV: () => {
    const entries = new Map<string, string | number | boolean>();
    return {
      set: (k: string, v: string | number | boolean) => entries.set(k, v),
      getString: (k: string) => {
        const v = entries.get(k);
        return typeof v === "string" ? v : undefined;
      },
      getNumber: (k: string) => {
        const v = entries.get(k);
        return typeof v === "number" ? v : undefined;
      },
      getBoolean: (k: string) => {
        const v = entries.get(k);
        return typeof v === "boolean" ? v : undefined;
      },
      contains: (k: string) => entries.has(k),
      remove: (k: string) => entries.delete(k),
    };
  },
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

import { DoPaperGrainOverlay } from "../src/components/DoPaperGrainOverlay";
import { EdgeFadeScrollView } from "../src/components/EdgeFadeScrollView";
import { MORPH_ICON_DURATION_MS, MorphIcon } from "../src/components/MorphIcon";
import { resolveArtifactBentoMaterial } from "../src/features/artifacts/ArtifactCabinetView";
import {
  ELEVATION,
  MINI_DOCK_CLEARANCE_PX,
  PAPER_GRAIN_OPACITY,
  RADII,
} from "../src/theme/design-system";

const TEST_DIR = fileURLToPath(new URL(".", import.meta.url));
const MOBILE_ROOT = join(TEST_DIR, "..");

function readMobileFile(relPath: string): string {
  return readFileSync(join(MOBILE_ROOT, relPath), "utf8");
}

describe("TD-69 Parity — @nghe-ke/mobile (R2 & R3)", () => {
  it("Tokens TD-69: ELEVATION (low/med/high + aliases), RADII đồng tâm (28 > 20 > 14 > 10 + aliases), MINI_DOCK_CLEARANCE_PX === 88 & PAPER_GRAIN_OPACITY === 0.03", () => {
    // Warm 3-tier elevation + backward aliases
    expect(ELEVATION.low).toEqual(ELEVATION.card);
    expect(ELEVATION.med).toEqual(ELEVATION.floating);
    expect(ELEVATION.high).toEqual(ELEVATION.sheet);
    expect(ELEVATION.low.shadowColor).toBe("#1E1915");
    expect(ELEVATION.med.shadowColor).toBe("#1E1915");
    expect(ELEVATION.high.shadowColor).toBe("#1E1915");
    expect(Number(ELEVATION.low.elevation)).toBeLessThan(Number(ELEVATION.med.elevation));
    expect(Number(ELEVATION.med.elevation)).toBeLessThan(Number(ELEVATION.high.elevation));

    // Concentric radii + backward aliases
    expect(RADII.outer).toBe(28);
    expect(RADII.card).toBe(20);
    expect(RADII.inner).toBe(14);
    expect(RADII.badge).toBe(10);
    expect(RADII.outer).toBeGreaterThan(RADII.card);
    expect(RADII.card).toBeGreaterThan(RADII.inner);
    expect(RADII.inner).toBeGreaterThan(RADII.badge);
    expect(RADII.sheet).toBe(28);
    expect(RADII.lg).toBe(20);
    expect(RADII.md).toBe(14);
    expect(RADII.sm).toBe(10);
    expect(RADII.xs).toBe(8);
    expect(RADII.xl).toBe(24);
    expect(RADII.full).toBe(9999);

    expect(MINI_DOCK_CLEARANCE_PX).toBe(88);
    expect(PAPER_GRAIN_OPACITY).toBe(0.03);
  });

  it("MorphIcon 2 lớp + 260ms + reduced-motion & gắn trên TabGlyph, Play/Pause và ReactionBar", () => {
    expect(typeof MorphIcon).toBe("function");
    expect(MORPH_ICON_DURATION_MS).toBe(260);

    const morphSrc = readMobileFile("src/components/MorphIcon.tsx");
    expect(morphSrc).toContain("useReducedMotion");
    expect(morphSrc).toContain('"regular"');
    expect(morphSrc).toContain('"solid"');
    expect(morphSrc).toContain("0.35");

    expect(readMobileFile("src/components/TabGlyph.tsx")).toContain("MorphIcon");
    expect(readMobileFile("src/features/audio/MobileAudioMiniDock.tsx")).toContain("MorphIcon");
    expect(readMobileFile("src/features/audio/StoryAudioPlayerCard.tsx")).toContain("MorphIcon");
    expect(readMobileFile("src/features/social/ReactionBar.tsx")).toContain("MorphIcon");
  });

  it("EdgeFadeScrollView tắt fade tại 2 mép đầu/cuối & tích hợp trên FilterChips, ProvinceGazetteerSheet, PassportGrid", () => {
    expect(typeof EdgeFadeScrollView).toBe("function");
    const edgeSrc = readMobileFile("src/components/EdgeFadeScrollView.tsx");
    expect(edgeSrc).toContain("scrollX > 2");
    expect(edgeSrc).toContain("scrollX + layoutWidth < contentWidth - 2");

    expect(readMobileFile("src/features/map/FilterChips.tsx")).toContain("EdgeFadeScrollView");
    const gazetteerSrc = readMobileFile("src/features/gazetteer/ProvinceGazetteerSheet.tsx");
    expect(gazetteerSrc).toContain("EdgeFadeScrollView");
    expect(gazetteerSrc).toContain("VIETNAM_PROVINCES");
    expect(gazetteerSrc).toContain("onSelectProvinceCode");

    expect(readMobileFile("src/features/quests/PassportGrid.tsx")).toContain("EdgeFadeScrollView");
  });

  it("QuestStation Ví Đốm Lửa 2 tầng gọn (numberOfLines={1} + MINI_DOCK_CLEARANCE_PX) & các danh sách cuộn cộng đủ 88px", () => {
    const questSrc = readMobileFile("src/features/quests/QuestStation.tsx");
    expect(questSrc).toContain("MINI_DOCK_CLEARANCE_PX");
    expect(questSrc).toContain("numberOfLines={1}");
    expect(questSrc).toContain("walletBottomTier");

    expect(readMobileFile("src/features/feed/FeedScreen.tsx")).toContain("MINI_DOCK_CLEARANCE_PX");
    expect(readMobileFile("src/features/pocket/PocketScreen.tsx")).toContain("MINI_DOCK_CLEARANCE_PX");
    expect(readMobileFile("src/features/profile/ProfileScreen.tsx")).toContain("MINI_DOCK_CLEARANCE_PX");
    expect(readMobileFile("src/features/composer/ComposeWizard.tsx")).toContain("MINI_DOCK_CLEARANCE_PX");
  });

  it("ArtifactCabinetView 4 chất liệu di sản Việt, PassportGrid 3 ấn xòe quạt, StoryFeedCard Editorial Cover Card & DoPaperGrainOverlay", () => {
    // 4 chất liệu di sản Việt
    const seenLabels = new Set<string>();
    for (const mode of ["day", "night"] as const) {
      ARTIFACT_CATALOG.forEach((artifact, idx) => {
        const tone = resolveArtifactBentoMaterial(artifact, idx, mode);
        seenLabels.add(tone.label);
      });
    }
    expect(seenLabels.has("Sơn mài son trầm")).toBe(true);
    expect(seenLabels.has("Đồng hun")).toBe(true);
    expect(seenLabels.has("Gốm men ngọc")).toBe(true);
    expect(seenLabels.has("Giấy Dó ngà")).toBe(true);

    // PassportGrid 3 ấn xòe quạt
    const passportSrc = readMobileFile("src/features/quests/PassportGrid.tsx");
    expect(passportSrc).toContain("fanOutSeals");
    expect(passportSrc).toContain("fanOutStage");

    // StoryFeedCard Editorial Cover Card (isHeroSpotlight + motif 0.08)
    const feedCardSrc = readMobileFile("src/features/feed/StoryFeedCard.tsx");
    expect(feedCardSrc).toContain("isHeroSpotlight");
    expect(feedCardSrc).toContain("heroCoverCard");
    expect(feedCardSrc).toContain("heroWoodblockMotif");
    expect(feedCardSrc).toContain("opacity: 0.08");

    // DoPaperGrainOverlay + PreviewSheet / UnlockGate lantern glow
    expect(typeof DoPaperGrainOverlay).toBe("function");
    expect(readMobileFile("src/components/DoPaperGrainOverlay.tsx")).toContain(
      "PAPER_GRAIN_OPACITY",
    );
    const previewSrc = readMobileFile("src/features/story/PreviewSheet.tsx");
    expect(previewSrc).toContain("DoPaperGrainOverlay");
    expect(previewSrc).toContain("RadialGradient");
    expect(readMobileFile("src/features/story/UnlockGate.tsx")).toContain("DoPaperGrainOverlay");
  });
});
