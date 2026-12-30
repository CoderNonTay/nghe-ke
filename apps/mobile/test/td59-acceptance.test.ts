import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTIFACT_CATALOG,
  buildJourneyNotebook,
  buildLanternTrails,
  buildReaderMarginalia,
  computeArtifactUnlockStates,
  computeTrailProgress,
  DEFAULT_MAP_LAYER_VISIBILITY,
  getProvinceGazetteer,
  PROVINCE_GAZETTEER_CATALOG,
  pickOracleCards,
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
  Alert: { alert: vi.fn() },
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
  AppState: {
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
  },
  FlatList: "FlatList",
  Linking: { openURL: vi.fn(async () => undefined) },
  Modal: "Modal",
  PanResponder: {
    create: () => ({ panHandlers: {} }),
  },
  Platform: { OS: "android" },
  Pressable: "Pressable",
  RefreshControl: "RefreshControl",
  ScrollView: "ScrollView",
  Share: {
    share: vi.fn(async () => ({ action: "sharedAction" })),
    dismissedAction: "dismissedAction",
  },
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
  Text: "Text",
  TextInput: "TextInput",
  Vibration: { vibrate: vi.fn() },
  View: "View",
  useColorScheme: () => "dark",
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
  Medallion3D,
  resolveMedallionTone,
  snapMedallionAngle,
  wrapMedallionAngleDeg,
} from "../src/components/Medallion3D";
import {
  createWaxSealHoldController,
  WaxSealHoldButton,
} from "../src/components/WaxSealHoldButton";
import { ArExplorerModal } from "../src/features/ar/ArExplorerModal";
import {
  AR_CAMERA_SUPPORTED,
  computeSpatialArBeacons,
  resolveArRenderTier,
} from "../src/features/ar/ar-capabilities";
import { ArtifactCabinetView } from "../src/features/artifacts/ArtifactCabinetView";
import { ArtifactInspectorModal } from "../src/features/artifacts/ArtifactInspectorModal";
import { ProvinceGazetteerSheet } from "../src/features/gazetteer/ProvinceGazetteerSheet";
import {
  PROVINCE_CARTOGRAPHY,
  SOVEREIGNTY_ANCHORS,
} from "../src/features/map/cartography/vietnam-cartography";
import { MapScreen } from "../src/features/map/MapScreen";
import {
  MAP_TRUE_3D_PITCH_DEG,
  resolveEffectivePitchDeg,
  resolveEffectiveTrue3DPitchDeg,
  VietnamGeoMap2D,
} from "../src/features/map/VietnamGeoMap2D";
import { VietnamMap3DCanvas } from "../src/features/map/VietnamMap3DCanvas";
import {
  JourneyNotebookView,
  loadPostcardArchive,
  POSTCARD_ARCHIVE_STORAGE_KEY,
  recordPostcardArchiveItem,
} from "../src/features/notebook/JourneyNotebookView";
import {
  extractOracleHookPreview,
  NightOracleModal,
} from "../src/features/quests/NightOracleModal";
import { TrailProgressBar } from "../src/features/quests/TrailProgressBar";
import { buildPostcardArchiveItemFromStory } from "../src/features/share/ShareCardModal";
import { ReaderScreen } from "../src/features/story/ReaderScreen";
import { resolveDisplayedStoryBody } from "../src/features/story/useReaderPrefs";
import { createMemoryKeyValueStore, createStorage } from "../src/lib/key-value-storage";
import { createSandboxState, handleSandboxRequest } from "../src/lib/staging-sandbox";
import { LT_AUDIO_ENABLED } from "../src/theme/design-system";
import { HOLD_TO_UNLOCK_DURATION_MS, MAP_3D_PITCH_DEG } from "../src/theme/motion";
import { ThreeWebViewHost } from "../src/three/ThreeWebViewHost";

const TEST_DIR = fileURLToPath(new URL(".", import.meta.url));
const MOBILE_ROOT = join(TEST_DIR, "..");

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

function readMobileFile(relPath: string): string {
  return readFileSync(join(MOBILE_ROOT, relPath), "utf8");
}

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectSourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("TD-59 Black-Box Acceptance — @nghe-ke/mobile (M2 + M3)", () => {
  it("Bản đồ True 3D: giữ MAP_TRUE_3D_PITCH_DEG=42 & MAP_3D_PITCH_DEG=28, chuyển 2D/3D, tự phẳng khi reducedMotion, lớp 3D, 34 tỉnh & Hoàng Sa/Trường Sa", () => {
    expect(typeof MapScreen).toBe("function");
    expect(typeof VietnamGeoMap2D).toBe("function");
    expect(typeof VietnamMap3DCanvas).toBe("function");

    expect(MAP_TRUE_3D_PITCH_DEG).toBe(42);
    expect(MAP_3D_PITCH_DEG).toBe(28);
    expect(resolveEffectiveTrue3DPitchDeg("3d", false)).toBe(42);
    expect(resolveEffectiveTrue3DPitchDeg("flat", false)).toBe(0);
    expect(resolveEffectiveTrue3DPitchDeg("3d", true)).toBe(0);

    expect(resolveEffectivePitchDeg("3d", false)).toBe(28);
    expect(resolveEffectivePitchDeg("flat", false)).toBe(0);
    expect(resolveEffectivePitchDeg("3d", true)).toBe(0);

    expect(DEFAULT_MAP_LAYER_VISIBILITY).toEqual({
      terrain3d: true,
      fogOfWar: true,
      lanternTrails: true,
      landmarks3d: true,
      sovereigntyLabels: true,
    });

    expect(PROVINCE_CARTOGRAPHY).toHaveLength(34);
    const cartoCodes = new Set(PROVINCE_CARTOGRAPHY.map((p) => p.code));
    expect(cartoCodes).toEqual(new Set(VIETNAM_PROVINCES.map((p) => p.code)));

    const sovereigntyLabels = SOVEREIGNTY_ANCHORS.map((a) => a.nameVi);
    expect(sovereigntyLabels).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    expect(sovereigntyLabels).toContain("Quần đảo Trường Sa (Việt Nam)");

    const geoMapSrc = stripComments(readMobileFile("src/features/map/VietnamGeoMap2D.tsx"));
    expect(geoMapSrc).toContain("SOVEREIGNTY_ANCHORS");
    expect(geoMapSrc).toContain("ANTIQUE_LANDMARK_VIGNETTES");
    expect(geoMapSrc).toContain("ANTIQUE_URBAN_CORES");
    expect(geoMapSrc).not.toMatch(/63\s*tỉnh|quận\/huyện/i);

    const mapScreenSrc = stripComments(readMobileFile("src/features/map/MapScreen.tsx"));
    expect(mapScreenSrc).toContain("mapLayers");
    expect(mapScreenSrc).toContain("onChangeMapLayers");
    expect(mapScreenSrc).toContain("bearingDeg");
    expect(mapScreenSrc).toContain("Xem Dư Địa Chí");
  });

  it("Hệ vật thể 3D tương tác: fallback Node/reducedMotion, bộ điều khiển giữ ấn 950ms, Quẻ Đêm chỉ 20% hook & Medallion 2 mặt", async () => {
    expect(typeof ThreeWebViewHost).toBe("function");
    expect(typeof Medallion3D).toBe("function");
    expect(typeof WaxSealHoldButton).toBe("function");
    expect(typeof NightOracleModal).toBe("function");
    expect(typeof ArtifactInspectorModal).toBe("function");

    // ThreeWebViewHost giữ fallback an toàn khi WebView không sẵn sàng
    const hostSrc = stripComments(readMobileFile("src/three/ThreeWebViewHost.tsx"));
    expect(hostSrc).toContain("onFallbackNeeded");
    expect(hostSrc).toContain("triggerFallback");
    expect(hostSrc).toContain("SET_PAUSED");

    // WaxSealHoldButton: 950ms hold + hủy sớm + 1-chạm khi reduceMotion
    expect(HOLD_TO_UNLOCK_DURATION_MS).toBe(950);
    vi.useFakeTimers();
    try {
      const phases: string[] = [];
      let committedCount = 0;
      const ctrl = createWaxSealHoldController({
        onPhaseChange: (p) => phases.push(p),
        onProgressChange: () => {},
        onCommit: () => {
          committedCount += 1;
        },
      });

      ctrl.startHold({ reduceMotion: false, disabled: false, isBusy: false });
      vi.advanceTimersByTime(400);
      ctrl.cancelHold({ reduceMotion: false });
      expect(committedCount).toBe(0);

      ctrl.startHold({ reduceMotion: false, disabled: false, isBusy: false });
      await vi.advanceTimersByTimeAsync(960);
      expect(committedCount).toBe(1);
      expect(phases).toContain("committed");

      // Chờ resetDelayMs (650ms) trước khi kích hoạt 1-chạm reduceMotion
      await vi.advanceTimersByTimeAsync(700);
      ctrl.tapQuickConfirm({ disabled: false, isBusy: false });
      expect(committedCount).toBe(2);
      ctrl.dispose();
    } finally {
      vi.useRealTimers();
    }

    // Medallion 3D dual-sided flip & material tiers
    expect(resolveMedallionTone("field_stamped", "night").statusLabel).toContain("Triện Son Ta");
    expect(resolveMedallionTone("remote_unlocked", "night").statusLabel).toContain("Ánh Vàng Quỳ");
    expect(resolveMedallionTone("unexplored", "day").statusLabel).toContain("Sương mờ");
    expect(Math.abs(wrapMedallionAngleDeg(540))).toBe(180);
    expect(snapMedallionAngle(120, 0)).toEqual({ targetDeg: 180, face: "back" });

    const medalSrc = stripComments(readMobileFile("src/components/Medallion3D.tsx"));
    expect(medalSrc).toContain("Lật mặt sau");
    expect(medalSrc).toContain("Lật mặt trước");

    // NightOracleModal: 3 quẻ khác tỉnh & chỉ 20% hook_preview
    const cards = pickOracleCards(
      [
        {
          id: "o1",
          slug: "o1",
          title: "Quẻ 1",
          category: "CULTURE_HISTORY",
          province_code: "01",
          lat: 21.03,
          lng: 105.85,
          hook_preview: "Đoạn mở đầu 20% an toàn.",
        },
        {
          id: "o2",
          slug: "o2",
          title: "Quẻ 2",
          category: "STREET_LIFE",
          province_code: "46",
          lat: 16.46,
          lng: 107.59,
          hook_preview: "Gió sông Hương lùa qua mái ngói.",
        },
        {
          id: "o3",
          slug: "o3",
          title: "Quẻ 3",
          category: "LEGEND_MYSTERY",
          province_code: "79",
          lat: 10.77,
          lng: 106.7,
          hook_preview: "Ánh đèn bến sông lúc nửa đêm.",
        },
      ],
      99,
    );
    expect(cards).toHaveLength(3);
    expect(new Set(cards.map((c) => c.story.province_code)).size).toBe(3);
    expect(
      extractOracleHookPreview({
        ...cards[0].story,
        body: "BI_MAT_80_PHAN_TRAM",
      } as unknown as RetentionStoryInput),
    ).not.toContain("BI_MAT_80_PHAN_TRAM");
  });

  it("Mobile AR: probe năng lực, Touch-Look fallback, Studio 3D fallback, 0 lịch sử GPS, 0 chụp/ghi hình & 0 RECORD_AUDIO", () => {
    expect(typeof ArExplorerModal).toBe("function");
    expect(AR_CAMERA_SUPPORTED).toBe(true);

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
      stories: [
        {
          id: "ar-1",
          slug: "ar-1",
          title: "Điểm AR Hồ Gươm",
          category: "CULTURE_HISTORY",
          province_code: "01",
          lat: 21.03,
          lng: 105.85,
        },
      ],
      userFix: {
        lat: 21.0285,
        lng: 105.8542,
        accuracy_m: 10,
        is_mock: false,
        timestampMs: Date.now(),
      },
    });
    expect(beacons).toHaveLength(1);
    expect("body" in (beacons[0] as unknown as Record<string, unknown>)).toBe(false);

    const arSrc = stripComments(readMobileFile("src/features/ar/ArExplorerModal.tsx"));
    expect(arSrc).toContain("if (!visible) return null;");
    expect(arSrc).not.toContain("takePictureAsync");
    expect(arSrc).not.toContain("recordAsync");

    const appConfigSrc = readMobileFile("app.config.ts");
    expect(appConfigSrc).toContain('"CAMERA"');
    expect(appConfigSrc).toContain("recordAudioAndroid: false");
    expect(appConfigSrc).toContain("microphonePermission: false");
    expect(appConfigSrc).toContain('"android.permission.RECORD_AUDIO"');
    expect(appConfigSrc).toContain('"android.permission.ACCESS_BACKGROUND_LOCATION"');
  });

  it("Màn hình đa tầng: Dư Địa Chí 34 tỉnh, 12 Hiện vật, MMKV postcardArchive, manh mối đa chặng & Reader không lộ toàn văn khi LOCKED", async () => {
    expect(typeof ProvinceGazetteerSheet).toBe("function");
    expect(typeof ArtifactCabinetView).toBe("function");
    expect(typeof JourneyNotebookView).toBe("function");
    expect(typeof TrailProgressBar).toBe("function");
    expect(typeof ReaderScreen).toBe("function");

    expect(PROVINCE_GAZETTEER_CATALOG).toHaveLength(34);
    expect(getProvinceGazetteer("48")?.archipelagoNote).toContain("Hoàng Sa");
    expect(getProvinceGazetteer("56")?.archipelagoNote).toContain("Trường Sa");

    expect(ARTIFACT_CATALOG).toHaveLength(12);
    const artifactStates = computeArtifactUnlockStates({
      unlockedStoryIds: ["hn-1"],
      passportEntries: [{ province_code: "01", stamped: true, count: 1 }],
      trails: [],
      streakDays: 3,
    });
    expect(artifactStates).toHaveLength(12);

    // MMKV postcardArchive round-trip
    const store = createStorage(createMemoryKeyValueStore());
    expect(loadPostcardArchive(store)).toEqual([]);
    const item = buildPostcardArchiveItemFromStory(
      {
        id: "pc-m-1",
        slug: "o-quan-chuong",
        title: "Ô Quan Chưởng",
        place_label: "Phố Hàng Chiếu",
        ward_display_name: "Phường Hoàn Kiếm",
        province_code: "01",
        province_name: "TP. Hà Nội",
        hook_preview: "Vòm gạch rêu phong giữ lại nhịp bước xưa.",
      },
      "2026-12-26T14:00:00.000Z",
    );
    recordPostcardArchiveItem(item, store);
    const loaded = loadPostcardArchive(store);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.provinceCode).toBe("01");
    expect(store.contains(POSTCARD_ARCHIVE_STORAGE_KEY)).toBe(true);

    const notebook = buildJourneyNotebook({
      stories: [],
      unlockedStoryIds: ["pc-m-1"],
      passportEntries: [{ province_code: "01", stamped: true, count: 1 }],
      trails: [],
      streakDays: 3,
      postcards: loaded,
    });
    expect(notebook.postcardArchive).toEqual(loaded);
    expect(notebook.regionalStamps).toHaveLength(4);

    // Sandbox trails + Reader non-spoiler invariant
    const sandbox = createSandboxState();
    const feedRes = (await handleSandboxRequest({
      method: "GET",
      path: "/feed?tab=trending&limit=50",
      state: sandbox,
    })) as { items: RetentionStoryInput[] };
    const trails = buildLanternTrails(feedRes.items);
    expect(trails.length).toBeGreaterThanOrEqual(5);
    const progress = computeTrailProgress(trails[0]);
    expect(progress.stages.length).toBe(trails[0].stops.length);

    const secretBody = "TOAN_VAN_BI_MAT_80_PHAN_TRAM_KHONG_DUOC_LO_MOBILE";
    const displayedLocked = resolveDisplayedStoryBody({
      hookPreview: "Đoạn đọc thử 20% công khai.",
      fullBody: secretBody,
      unlockState: "LOCKED",
    });
    expect(displayedLocked.isFullBody).toBe(false);
    expect(displayedLocked.text).toContain("Đoạn đọc thử 20% công khai.");
    expect(displayedLocked.text).not.toContain(secretBody);

    const displayedUnlocked = resolveDisplayedStoryBody({
      hookPreview: "Đoạn đọc thử 20% công khai.",
      fullBody: secretBody,
      unlockState: "UNLOCKED",
    });
    expect(displayedUnlocked.isFullBody).toBe(true);
    expect(displayedUnlocked.text).toBe(secretBody);

    const marginalia = buildReaderMarginalia({
      story: {
        ...(feedRes.items[0] as RetentionStoryInput),
        unlock_state: "LOCKED",
        viewer: { unlock_state: "LOCKED" },
        body: secretBody,
      } as unknown as RetentionStoryInput,
      trails,
    });
    expect(JSON.stringify(marginalia)).not.toContain(secretBody);
  });

  it("Quét toàn bộ apps/mobile/src/** và apps/mobile/app/**: 0 fontWeight, 0 absoluteFillObject, 0 allowFontScaling={false}, 0 #22C55E/#166534, 0 .webp trên card/reader, LT_AUDIO_ENABLED=true & 0 audio đóng gói trong APK", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);

    const allFiles = [
      ...collectSourceFiles(join(MOBILE_ROOT, "src")),
      ...collectSourceFiles(join(MOBILE_ROOT, "app")),
    ];
    expect(allFiles.length).toBeGreaterThan(40);

    for (const file of allFiles) {
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      const raw = readFileSync(file, "utf8");
      const code = stripComments(raw);

      expect(code, `${rel} dùng fontWeight`).not.toContain("fontWeight");
      expect(code, `${rel} dùng StyleSheet.absoluteFillObject`).not.toContain(
        "StyleSheet.absoluteFillObject",
      );
      expect(code, `${rel} dùng allowFontScaling={false}`).not.toContain("allowFontScaling={false}");
      expect(code, `${rel} không được dùng RadioAudioPlayer của web`).not.toContain("RadioAudioPlayer");
      expect(code.toLowerCase(), `${rel} chứa #22c55e`).not.toContain("#22c55e");
      expect(code.toLowerCase(), `${rel} chứa #166534`).not.toContain("#166534");
      expect(code, `${rel} chứa ảnh .webp hoặc <Image`).not.toMatch(/\.webp\b|<Image\b/i);
      expect(code, `${rel} không được require file audio cục bộ`).not.toMatch(
        /require\([^)]*\.(?:m4a|mp3|wav|ogg|aac|flac)/i,
      );
    }
  });
});
