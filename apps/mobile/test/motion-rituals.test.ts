import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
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
        return "0deg";
      }
    },
    View: "Animated.View",
    timing: () => ({ start: (cb?: () => void) => cb?.() }),
    spring: () => ({ start: (cb?: () => void) => cb?.() }),
    parallel: () => ({ start: (cb?: () => void) => cb?.() }),
    sequence: () => ({ start: (cb?: () => void) => cb?.() }),
    loop: () => ({ start: () => undefined, stop: () => undefined }),
  },
  Image: "Image",
  Linking: {
    openURL: vi.fn(async () => undefined),
  },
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
  TextInput: "TextInput",
  Vibration: {
    vibrate: vi.fn(),
  },
  View: "View",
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

vi.mock("expo-constants", () => ({
  default: {
    expoConfig: {
      extra: {
        appEnv: "development",
        apiUrl: "http://localhost:4000/api/v1",
      },
    },
  },
}));

import { computeSegmentThumbLayout } from "../src/components/AnimatedSegmentedControl";
import {
  getSovereigntyCompassText,
  isOverviewZoom,
} from "../src/components/AtmosphericMapStage";
import { splitTactileStyles } from "../src/components/TactilePressable";
import {
  computeDualRingAngles,
  createWaxSealHoldController,
  resolveWaxSealLabel,
  type WaxSealPhase,
} from "../src/components/WaxSealHoldButton";
import {
  SOVEREIGNTY_ANCHORS,
} from "../src/features/map/cartography/vietnam-cartography";
import {
  CURATED_SHOWCASE_STORIES,
  filterShowcaseStories,
  resolveShowcaseStoryTarget,
} from "../src/features/map/curated-showcase";
import { MIN_PIN_ZOOM } from "../src/features/map/useMapFilters";
import {
  CITY_CAMERA_PRESETS,
  DEFAULT_MAP_CAMERA,
  INITIAL_FOCUS_CAMERA,
} from "../src/features/map/useMapViewport";
import {
  buildPassportGridData,
  filterPassportCellsByRegion,
  PASSPORT_REGION_FILTERS,
} from "../src/features/quests/PassportGrid";
import { formatOilLampStreakTitle } from "../src/features/quests/QuestStation";
import {
  HERITAGE_ARTWORKS,
  type HeritageArtKey,
  resolveStoryArtwork,
} from "../src/lib/story-artwork";
import { LT_AUDIO_ENABLED, MONOGRAPH_METRICS } from "../src/theme/design-system";
import {
  computeRubberBandOffset,
  computeSheetDetentOffsets,
  computeStaggerDelayMs,
  HOLD_REWIND_DURATION_MS,
  HOLD_TO_UNLOCK_DURATION_MS,
  MOTION_DURATIONS,
  resolveNextDetent,
  SPRING_CONFIGS,
} from "../src/theme/motion";

const MOBILE_ROOT = fileURLToPath(new URL("..", import.meta.url));

function collectSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(name)) {
      results.push(full);
    }
  }
  return results;
}

describe("M2 — Chuyển động vật lý & Ngăn kéo 3 nấc (motion.ts)", () => {
  it("tính đúng 3 nấc SpringBottomSheet giữ >= 65% bản đồ thoáng ở nấc peek", () => {
    for (const viewportHeight of [667, 844, 932]) {
      const offsets = computeSheetDetentOffsets(viewportHeight);
      expect(offsets.expanded).toBe(0);
      expect(offsets.peek).toBeGreaterThan(offsets.expanded);
      expect(offsets.collapsed).toBeGreaterThan(offsets.peek);

      const sheetHeight = Math.round(viewportHeight * 0.68);
      const visibleAtPeek = sheetHeight - offsets.peek;
      const freeMapRatio = 1 - visibleAtPeek / viewportHeight;
      expect(freeMapRatio).toBeGreaterThanOrEqual(0.65);
    }
  });

  it("resolveNextDetent xử lý mượt vuốt lên, vuốt xuống, hủy kéo nhẹ và kéo mạnh", () => {
    expect(resolveNextDetent("collapsed", -80, -0.5)).toBe("peek");
    expect(resolveNextDetent("peek", -80, -0.5)).toBe("expanded");
    expect(resolveNextDetent("expanded", 80, 0.5)).toBe("peek");
    expect(resolveNextDetent("peek", 80, 0.5)).toBe("collapsed");

    // Kéo nhẹ rồi thả: giữ nguyên nấc hiện tại
    expect(resolveNextDetent("peek", -18, -0.05)).toBe("peek");
    expect(resolveNextDetent("peek", 20, 0.1)).toBe("peek");

    // Kéo dứt khoát hết cỡ
    expect(resolveNextDetent("collapsed", -220, -1.2)).toBe("expanded");
    expect(resolveNextDetent("expanded", 220, 1.2)).toBe("collapsed");
  });

  it("khai báo đúng ngưỡng Nghi lễ Khai Ấn 950ms, thu hồi 220ms và SPRING_CONFIGS chuẩn Vita", () => {
    expect(HOLD_TO_UNLOCK_DURATION_MS).toBe(950);
    expect(HOLD_REWIND_DURATION_MS).toBe(220);
    expect(SPRING_CONFIGS.sheet.tension).toBeGreaterThan(0);
    expect(SPRING_CONFIGS.sealPress.tension).toBeGreaterThan(0);
    expect(SPRING_CONFIGS.vitaSnappy.tension).toBeGreaterThan(SPRING_CONFIGS.vitaSmooth.tension);
    expect(SPRING_CONFIGS.vitaSmooth.tension).toBeGreaterThan(SPRING_CONFIGS.vitaGentle.tension);
    expect(SPRING_CONFIGS.vitaBouncy.friction).toBeLessThan(SPRING_CONFIGS.vitaSnappy.friction);
    expect(MOTION_DURATIONS.pressInMs).toBeLessThanOrEqual(120);
  });

  it("computeRubberBandOffset cản lực dây chun mượt vượt biên ngăn kéo và không vượt maxOvershoot", () => {
    expect(computeRubberBandOffset(120, 0, 400)).toBe(120);
    const overTop = computeRubberBandOffset(-200, 0, 400, 0.28, 44);
    expect(overTop).toBeLessThan(0);
    expect(overTop).toBeGreaterThan(-44);

    const overBottom = computeRubberBandOffset(650, 0, 400, 0.28, 44);
    expect(overBottom).toBeGreaterThan(400);
    expect(overBottom).toBeLessThan(444);
  });

  it("computeStaggerDelayMs giới hạn tối đa mục đầu để không gây trễ trên danh sách dài", () => {
    expect(computeStaggerDelayMs(0)).toBe(0);
    expect(computeStaggerDelayMs(2, 40, 6)).toBe(80);
    expect(computeStaggerDelayMs(25, 40, 6)).toBe(240);
  });

  it("splitTactileStyles tách định vị ngoài khỏi bề mặt để nút flexDirection row không bị vỡ bố cục", () => {
    const { outerStyle, surfaceStyle } = splitTactileStyles([
      {
        flex: 1,
        marginHorizontal: 8,
        minHeight: 44,
        backgroundColor: "#1C2026",
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        paddingHorizontal: 12,
      },
      null,
      false,
    ]);

    expect(outerStyle.flex).toBe(1);
    expect(outerStyle.marginHorizontal).toBe(8);
    expect(outerStyle.backgroundColor).toBeUndefined();
    expect(surfaceStyle.backgroundColor).toBe("#1C2026");
    expect(surfaceStyle.flexDirection).toBe("row");
    expect(surfaceStyle.justifyContent).toBe("space-between");
    expect(surfaceStyle.gap).toBe(6);
    expect(surfaceStyle.width).toBe("100%");
    expect(surfaceStyle.minHeight).toBe(44);
  });

  it("computeSegmentThumbLayout tính đúng bề rộng & translateX viên thuốc trượt lò xo", () => {
    const m0 = computeSegmentThumbLayout(306, 3, 0, 3);
    expect(m0).toEqual({ itemWidth: 100, translateX: 0 });
    const m2 = computeSegmentThumbLayout(306, 3, 2, 3);
    expect(m2).toEqual({ itemWidth: 100, translateX: 200 });
    expect(computeSegmentThumbLayout(0, 3, 1, 3)).toEqual({ itemWidth: 0, translateX: 0 });
  });
});

describe("M2 — Nghi lễ Khai Ấn WaxSealHoldButton & Giảm chuyển động", () => {
  it("tính góc quay vòng đồng kép 0 -> 1 mượt không gãy ở mốc 50%", () => {
    expect(computeDualRingAngles(0)).toEqual({ rightDeg: -135, leftDeg: -135 });
    expect(computeDualRingAngles(0.5)).toEqual({ rightDeg: 45, leftDeg: -135 });
    expect(computeDualRingAngles(1)).toEqual({ rightDeg: 45, leftDeg: 45 });
  });

  it("hiển thị đúng nhãn theo từng trạng thái và chuyển 1-chạm khi bật reduceMotion", () => {
    expect(
      resolveWaxSealLabel({
        phase: "idle",
        label: "Giữ triện mở miễn phí",
        holdingLabel: "Đang phá triện...",
        doneLabel: "Đã khai ấn",
        reduceMotion: false,
      }),
    ).toBe("Giữ triện mở miễn phí");

    expect(
      resolveWaxSealLabel({
        phase: "holding",
        label: "Giữ triện mở miễn phí",
        holdingLabel: "Đang phá triện...",
        doneLabel: "Đã khai ấn",
        reduceMotion: false,
      }),
    ).toBe("Đang phá triện...");

    expect(
      resolveWaxSealLabel({
        phase: "idle",
        label: "Giữ triện mở miễn phí",
        holdingLabel: "Đang phá triện...",
        doneLabel: "Đã khai ấn",
        reduceMotion: true,
      }),
    ).toContain("Chạm để khai ấn");
  });

  it("UnlockGate tích hợp WaxSealHoldButton cho cả GPS thực địa và Đốm Lửa", () => {
    const unlockGateSrc = readFileSync(
      join(MOBILE_ROOT, "src/features/story/UnlockGate.tsx"),
      "utf8",
    );
    expect(unlockGateSrc).toContain("WaxSealHoldButton");
    expect(unlockGateSrc).toContain("Mở chỉ đường tới vùng truyện");
    expect(unlockGateSrc).toContain("Giữ triện mở bằng");
  });

  it("hành vi nhấn giữ < 950ms rồi thả tự thu hồi và KHÔNG gọi onCommit", () => {
    vi.useFakeTimers();
    try {
      const phases: WaxSealPhase[] = [];
      const progresses: number[] = [];
      const onCommit = vi.fn();

      const controller = createWaxSealHoldController({
        onPhaseChange: (p) => phases.push(p),
        onProgressChange: (f) => progresses.push(f),
        onCommit,
      });

      controller.startHold({ reduceMotion: false, disabled: false, isBusy: false });
      expect(phases).toEqual(["holding"]);

      vi.advanceTimersByTime(600);
      expect(onCommit).not.toHaveBeenCalled();

      controller.cancelHold({ reduceMotion: false });
      expect(phases.at(-1)).toBe("idle");
      expect(progresses.at(-1)).toBe(0);

      vi.advanceTimersByTime(1_000);
      expect(onCommit).not.toHaveBeenCalled();
      controller.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("hành vi nhấn giữ >= 950ms gọi onCommit đúng 1 lần và dọn sạch timer khi unmount", async () => {
    vi.useFakeTimers();
    try {
      const phases: WaxSealPhase[] = [];
      const onCommit = vi.fn();

      const controller = createWaxSealHoldController({
        onPhaseChange: (p) => phases.push(p),
        onProgressChange: () => undefined,
        onCommit,
      });

      controller.startHold({ reduceMotion: false, disabled: false, isBusy: false });
      vi.advanceTimersByTime(950);
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(phases).toEqual(["holding", "committed"]);

      // Chờ promise finally đặt lịch timer reset 650ms rồi unmount giữa chừng
      await Promise.resolve();
      controller.dispose();
      vi.advanceTimersByTime(1_000);
      // Không được gọi lại reset về idle sau khi đã dispose
      expect(phases).toEqual(["holding", "committed"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("khi bật reduceMotion = true thì hỗ trợ chạm 1 lần khai ấn tức thời", () => {
    vi.useFakeTimers();
    try {
      const phases: WaxSealPhase[] = [];
      const onCommit = vi.fn();

      const controller = createWaxSealHoldController({
        onPhaseChange: (p) => phases.push(p),
        onProgressChange: () => undefined,
        onCommit,
      });

      // startHold bỏ qua khi reduceMotion = true; tapQuickConfirm mở ngay lập tức
      controller.startHold({ reduceMotion: true, disabled: false, isBusy: false });
      expect(phases).toEqual([]);

      controller.tapQuickConfirm({ disabled: false, isBusy: false });
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(phases).toEqual(["committed"]);
      controller.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("M2 — Bản đồ khởi tạo tập trung, Hoàng Sa/Trường Sa & Curated Deck", () => {
  it("khởi tạo ở INITIAL_FOCUS_CAMERA (Hà Nội zoom 12.2) mà vẫn giữ nguyên DEFAULT_MAP_CAMERA & MIN_PIN_ZOOM = 14", () => {
    expect(INITIAL_FOCUS_CAMERA.zoom).toBe(12.2);
    expect(INITIAL_FOCUS_CAMERA.center).toEqual([105.8542, 21.0285]);
    expect(DEFAULT_MAP_CAMERA.zoom).toBe(5.2);
    expect(MIN_PIN_ZOOM).toBe(14);

    const presetIds = CITY_CAMERA_PRESETS.map((p) => p.id);
    expect(presetIds).toContain("hoang-sa");
    expect(presetIds).toContain("truong-sa");
    expect(presetIds).toContain("overview");
  });

  it("luôn hiển thị Hoàng Sa và Trường Sa ở cả zoom tập trung lẫn toàn cảnh VN", () => {
    expect(isOverviewZoom(5.2)).toBe(true);
    expect(isOverviewZoom(12.2)).toBe(false);

    for (const island of SOVEREIGNTY_LABELS) {
      expect(getSovereigntyCompassText(island.nameVi, 12.2)).toContain(island.nameVi);
      expect(getSovereigntyCompassText(island.nameVi, 5.2)).toContain(island.nameVi);
    }

    expect(SOVEREIGNTY_ANCHORS.map((a) => a.nameVi)).toEqual([
      "Quần đảo Hoàng Sa (Việt Nam)",
      "Quần đảo Trường Sa (Việt Nam)",
    ]);

    const mapScreenSrc = readFileSync(
      join(MOBILE_ROOT, "src/features/map/MapScreen.tsx"),
      "utf8",
    );
    expect(MONOGRAPH_METRICS.mapTopBarMaxHeight).toBeLessThanOrEqual(104);
    expect(mapScreenSrc).toContain("INITIAL_FOCUS_CAMERA");
    expect(mapScreenSrc).toContain("VietnamGeoMap2D");
    expect(mapScreenSrc).toContain("MONOGRAPH_METRICS.mapTopBarMaxHeight");
    expect(mapScreenSrc).toContain("Phóng to xem ghim (14.5×)");
    expect(mapScreenSrc).toContain("Toàn cảnh VN");
    expect(mapScreenSrc).toMatch(/>\s*VN\s*</);
    expect(mapScreenSrc).toContain("SOVEREIGNTY_LABELS");
    expect(mapScreenSrc).toContain("topOverlayHeight");
    expect(mapScreenSrc).toContain('overflow: "hidden"');

    const geoMapSrc = readFileSync(
      join(MOBILE_ROOT, "src/features/map/VietnamGeoMap2D.tsx"),
      "utf8",
    );
    expect(geoMapSrc).toContain("SOVEREIGNTY_ANCHORS");
    expect(geoMapSrc).toContain("anchor.nameVi");
  });

  it("cung cấp khay Câu chuyện quanh bạn phong phú ở cả chế độ cell lẫn ngoại tuyến và định tuyến slug hợp lệ", () => {
    expect(CURATED_SHOWCASE_STORIES.length).toBeGreaterThanOrEqual(4);
    expect(filterShowcaseStories("ALL").length).toBe(CURATED_SHOWCASE_STORIES.length);
    expect(filterShowcaseStories("LEGEND_MYSTERY").length).toBeGreaterThanOrEqual(1);
    for (const item of CURATED_SHOWCASE_STORIES) {
      expect(item.preview.hook_preview.length).toBeGreaterThan(100);
      expect(item.preview.viewer.unlock_state).toBe("LOCKED");
      expect(resolveShowcaseStoryTarget(item.preview)).toBe(item.preview.slug);
    }
    expect(
      resolveShowcaseStoryTarget({
        id: "11111111-1111-4111-8111-111111111111",
        slug: "real-story",
      }),
    ).toBe("11111111-1111-4111-8111-111111111111");
  });
});

describe("M2 — Editorial Monograph thuần chữ (không ảnh AI .webp), Hộ chiếu 34 tỉnh & Tắt âm thanh", () => {
  it("đã gỡ bỏ hoàn toàn thư mục assets/art/*.webp và không render <Image hay .webp trên thẻ/đọc/bản đồ/hộ chiếu", () => {
    expect(existsSync(join(MOBILE_ROOT, "assets", "art"))).toBe(false);

    const artKeys = Object.keys(HERITAGE_ARTWORKS) as HeritageArtKey[];
    expect(artKeys).toHaveLength(10);

    for (const key of artKeys) {
      const entry = HERITAGE_ARTWORKS[key];
      expect(entry.source).toBeNull();
      expect("webPreviewPath" in entry).toBe(false);
      expect(entry.fallbackTint).toMatch(/^#/);
      expect(entry.accentHex).toMatch(/^#/);
      expect(entry.monogram.length).toBeGreaterThan(0);
      expect(entry.caption.length).toBeGreaterThan(4);
    }

    const resolved = resolveStoryArtwork({
      slug: "suong-dem-o-quan-chuong",
      category: "CULTURE_HISTORY",
      provinceCode: "01",
    });
    expect(resolved.key).toBe("hanoi-o-quan-chuong");
    expect(resolved.source).toBeNull();
    expect(resolved.imageSource).toBeNull();

    const noAiArtFiles = [
      "src/features/feed/StoryFeedCard.tsx",
      "src/features/story/PreviewSheet.tsx",
      "src/features/story/ReaderScreen.tsx",
      "src/features/pocket/PocketScreen.tsx",
      "src/features/quests/PassportGrid.tsx",
      "src/features/map/MapScreen.tsx",
      "src/lib/story-artwork.ts",
    ];

    for (const relPath of noAiArtFiles) {
      const content = readFileSync(join(MOBILE_ROOT, relPath), "utf8");
      const codeOnly = content
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      expect(codeOnly, `${relPath} không được render <Image`).not.toContain("<Image");
      expect(codeOnly, `${relPath} không được tham chiếu .webp`).not.toMatch(/\.webp/i);
    }
  });

  it("LT_AUDIO_ENABLED=true kích hoạt trình phát âm thanh phát luồng từ máy chủ và không đóng gói audio vào APK", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);
    const rootLayoutSrc = readFileSync(join(MOBILE_ROOT, "app/_layout.tsx"), "utf8");
    expect(rootLayoutSrc).toContain("AudioPlayerProvider");
    const tabsLayoutSrc = readFileSync(join(MOBILE_ROOT, "app/(tabs)/_layout.tsx"), "utf8");
    expect(tabsLayoutSrc).toContain("MobileAudioMiniDock");
    const readerSrc = readFileSync(join(MOBILE_ROOT, "src/features/story/ReaderScreen.tsx"), "utf8");
    expect(readerSrc).toContain("StoryAudioPlayerCard");

    const files = [
      ...collectSourceFiles(join(MOBILE_ROOT, "src")),
      ...collectSourceFiles(join(MOBILE_ROOT, "app")),
    ];
    for (const file of files) {
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      const content = readFileSync(file, "utf8");
      expect(content, `${rel} không được dùng RadioAudioPlayer của web`).not.toContain(
        "RadioAudioPlayer",
      );
      expect(content, `${rel} không được nhúng audio cục bộ`).not.toMatch(
        /require\([^)]*\.(?:m4a|mp3|wav|ogg|aac|flac)/i,
      );
    }
  });

  it("PassportGrid lọc đúng các vùng trên đủ 34 tỉnh/thành (không mất tỉnh nào)", () => {
    const grid = buildPassportGridData([]);
    expect(grid.total).toBe(34);
    expect(PASSPORT_REGION_FILTERS.map((f) => f.id)).toEqual([
      "all",
      "north",
      "central",
      "south",
      "islands",
    ]);

    const north = filterPassportCellsByRegion(grid.cells, "north");
    const central = filterPassportCellsByRegion(grid.cells, "central");
    const south = filterPassportCellsByRegion(grid.cells, "south");
    const islands = filterPassportCellsByRegion(grid.cells, "islands");

    expect(north.length + central.length + south.length).toBe(VIETNAM_PROVINCES.length);
    expect(islands.some((c) => c.provinceCode === "48")).toBe(true);
    expect(islands.some((c) => c.provinceCode === "56")).toBe(true);
  });

  it("hiển thị đúng tiêu đề Ngọn đèn đêm khi chuỗi bằng 0 và khi >= 1", () => {
    expect(formatOilLampStreakTitle(0)).toBe("Khởi đầu đêm đầu tiên · Thắp ngọn đèn đầu");
    expect(formatOilLampStreakTitle(1)).toBe("Ngọn đèn đêm thứ 1");
    expect(formatOilLampStreakTitle(7)).toBe("Ngọn đèn đêm thứ 7");
  });
});

describe("M2 — Quét toàn bộ apps/mobile/{src,app} chống lỗi RN 0.88.1, Phase 1B và địa danh cũ", () => {
  it("không file nào chứa fontWeight, allowFontScaling={false}, StyleSheet.absoluteFillObject hay chuỗi cấm", () => {
    const files = [
      ...collectSourceFiles(join(MOBILE_ROOT, "src")),
      ...collectSourceFiles(join(MOBILE_ROOT, "app")),
    ];
    expect(files.length).toBeGreaterThan(30);

    const bannedCodePatterns = [
      "fontWeight",
      "allowFontScaling={false}",
      "StyleSheet.absoluteFillObject",
      ["@nghe-ke", "db"].join("/"),
    ];
    const bannedStrings = [
      "Xu Vàng",
      "VIP",
      "Ngọc Kể",
      "63 tỉnh",
      "quận/huyện",
      "Quận/Huyện",
      "quảng cáo",
      "Quảng cáo",
      "REWARDED_AD",
    ];

    for (const file of files) {
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      const content = readFileSync(file, "utf8");
      const codeWithoutComments = content
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");

      for (const pattern of bannedCodePatterns) {
        expect(codeWithoutComments, `${rel} vi phạm quy tắc RN: ${pattern}`).not.toContain(
          pattern,
        );
      }
      expect(codeWithoutComments.toLowerCase(), `${rel} còn màu xanh lá cũ #22c55e`).not.toContain(
        "#22c55e",
      );
      expect(codeWithoutComments.toLowerCase(), `${rel} còn màu xanh lá cũ #166534`).not.toContain(
        "#166534",
      );
      for (const term of bannedStrings) {
        expect(codeWithoutComments, `${rel} chứa chuỗi cấm: ${term}`).not.toContain(term);
      }
    }
  });
});
