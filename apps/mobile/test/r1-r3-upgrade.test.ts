import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { VIETNAM_FAMOUS_PLACES_CATALOG, VIETNAM_PROVINCES } from "@nghe-ke/shared";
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
  Modal: "Modal",
  Platform: { OS: "android" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
  useColorScheme: () => "dark",
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}));

vi.mock("react-native-svg", () => ({
  default: "Svg",
  Svg: "Svg",
  Path: "Path",
  Rect: "Rect",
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
        apiUrl: "http://192.168.1.192:4000/api/v1",
      },
    },
  },
}));

import {
  AudioPlayerProvider,
  buildMobileAudioStreamUrl,
  MobileAudioMiniDock,
  NightRadioSheet,
  resolveMobileAudioBaseUrl,
  resolveMobileAudioOrigin,
  StoryAudioPlayerCard,
  useServerAudioPlayer,
} from "../src/features/audio";
import { searchPlaces, stripVietnameseDiacritics } from "../src/features/map/place-search";
import { LT_AUDIO_ENABLED } from "../src/theme/design-system";

const TEST_DIR = fileURLToPath(new URL(".", import.meta.url));
const MOBILE_ROOT = join(TEST_DIR, "..");

function readMobileFile(relPath: string): string {
  return readFileSync(join(MOBILE_ROOT, relPath), "utf8");
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

describe("R1–R3 Upgrade Acceptance — @nghe-ke/mobile", () => {
  it("R2 Place Search: lập chỉ mục >1.000 địa danh phủ đủ 34/34 tỉnh/thành & giữ riêng địa danh trùng tên khác tỉnh", () => {
    expect(VIETNAM_FAMOUS_PLACES_CATALOG.length).toBeGreaterThan(1000);

    // Mọi tỉnh trong 34 tỉnh/thành đều tìm được địa danh thuộc tỉnh đó qua searchPlaces
    const coveredFromSearch = new Set<string>();
    for (const province of VIETNAM_PROVINCES) {
      const results = searchPlaces(province.name, { limit: 40 });
      const hasProvince = results.some(
        (r) => r.kind === "province" && r.provinceCode === province.code,
      );
      expect(hasProvince, `Thiếu kết quả tỉnh ${province.code} (${province.name})`).toBe(true);

      const landmarksInProvince = VIETNAM_FAMOUS_PLACES_CATALOG.filter(
        (p) => p.provinceCode === province.code,
      );
      expect(landmarksInProvince.length).toBeGreaterThanOrEqual(20);
      const sample = landmarksInProvince[0];
      if (sample) {
        const hit = searchPlaces(stripVietnameseDiacritics(sample.nameVi), { limit: 25 });
        if (hit.some((r) => r.kind === "landmark" && r.provinceCode === province.code)) {
          coveredFromSearch.add(province.code);
        }
      }
    }
    expect(coveredFromSearch.size).toBe(34);

    // Kiểm tra giữ riêng địa danh trùng tên ở nhiều tỉnh khác nhau (không gộp mất do dedup)
    const placeNameCounts = new Map<string, Set<string>>();
    for (const p of VIETNAM_FAMOUS_PLACES_CATALOG) {
      const norm = stripVietnameseDiacritics(p.nameVi);
      const set = placeNameCounts.get(norm) ?? new Set<string>();
      set.add(p.provinceCode);
      placeNameCounts.set(norm, set);
    }
    const multiProvinceEntry = [...placeNameCounts.entries()].find(([, codes]) => codes.size >= 2);
    if (multiProvinceEntry) {
      const [sharedNormName, expectedCodes] = multiProvinceEntry;
      const multiResults = searchPlaces(sharedNormName, { limit: 30 }).filter(
        (r) => r.kind === "landmark" && stripVietnameseDiacritics(r.name) === sharedNormName,
      );
      const foundCodes = new Set(multiResults.map((r) => r.provinceCode));
      expect(foundCodes.size).toBeGreaterThanOrEqual(Math.min(2, expectedCodes.size));
    }

    // Hoàng Sa & Trường Sa tìm được ngay tức thì
    expect(
      searchPlaces("hoang sa", { limit: 10 }).some((r) => r.code === "hai-dang-hs"),
    ).toBe(true);
    expect(
      searchPlaces("truong sa", { limit: 10 }).some((r) => r.code === "hai-dang-ts"),
    ).toBe(true);
  });

  it("R3 Server-Streamed Audio: LT_AUDIO_ENABLED=true, gắn ở Root/Tabs/Reader/Preview, phát từ API URL và 0 file audio đóng gói trong APK", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);
    expect(typeof AudioPlayerProvider).toBe("function");
    expect(typeof MobileAudioMiniDock).toBe("function");
    expect(typeof NightRadioSheet).toBe("function");
    expect(typeof StoryAudioPlayerCard).toBe("function");
    expect(typeof useServerAudioPlayer).toBe("function");

    expect(resolveMobileAudioBaseUrl()).toBe("http://192.168.1.192:4000/api/v1");
    expect(resolveMobileAudioOrigin()).toBe("http://192.168.1.192:4000/");
    expect(buildMobileAudioStreamUrl("v6-s01-bac-nam")).toBe(
      "http://192.168.1.192:4000/api/v1/audio/stream/v6-s01-bac-nam",
    );

    const providerSrc = stripComments(readMobileFile("src/features/audio/AudioPlayerProvider.tsx"));
    expect(providerSrc).toContain("NightRadioSheet");
    expect(providerSrc).toContain("openRadioSheet");
    expect(providerSrc).toContain("baseUrl={apiOrigin}");

    const miniDockSrc = stripComments(readMobileFile("src/features/audio/MobileAudioMiniDock.tsx"));
    expect(miniDockSrc).toContain("player.errorMessage");
    expect(miniDockSrc).toContain("openRadioSheet");

    const mapSrc = stripComments(readMobileFile("src/features/map/MapScreen.tsx"));
    expect(mapSrc).toContain("radioBtnRef");
    expect(mapSrc).toContain("openRadioSheet");

    const feedSrc = stripComments(readMobileFile("src/features/feed/FeedScreen.tsx"));
    expect(feedSrc).toContain("openRadioSheet");

    const feedCardSrc = stripComments(readMobileFile("src/features/feed/StoryFeedCard.tsx"));
    expect(feedCardSrc).toContain("handleToggleStoryAudio");

    const tourSrc = stripComments(readMobileFile("src/features/map/WelcomeGuideModal.tsx"));
    expect(tourSrc).toContain('"radioButton"');

    const rootLayoutSrc = stripComments(readMobileFile("app/_layout.tsx"));
    expect(rootLayoutSrc).toContain("AudioPlayerProvider");

    const tabsLayoutSrc = stripComments(readMobileFile("app/(tabs)/_layout.tsx"));
    expect(tabsLayoutSrc).toContain("MobileAudioMiniDock");

    const readerSrc = stripComments(readMobileFile("src/features/story/ReaderScreen.tsx"));
    expect(readerSrc).toContain("StoryAudioPlayerCard");

    const previewSrc = stripComments(readMobileFile("src/features/story/PreviewSheet.tsx"));
    expect(previewSrc).toContain("StoryAudioPlayerCard");

    const hostSrc = readMobileFile("src/features/audio/AudioWebViewHost.tsx");
    expect(hostSrc).toContain("<audio");
    expect(hostSrc).toContain("LOAD_AND_PLAY");
    expect(hostSrc).not.toContain("crossorigin");
    expect(hostSrc).toContain('mixedContentMode="always"');

    // Không cài expo-av / expo-audio hoặc thư viện native C++ nặng
    const pkg = JSON.parse(readMobileFile("package.json")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
    expect("expo-av" in allDeps).toBe(false);
    expect("expo-audio" in allDeps).toBe(false);

    // Tuyệt đối không có file audio nào trong apps/mobile/assets/
    const assetFiles = collectFiles(join(MOBILE_ROOT, "assets"));
    for (const file of assetFiles) {
      expect(file, `Không được đóng gói file audio trong assets: ${file}`).not.toMatch(
        /\.(m4a|mp3|wav|ogg|aac|flac)$/i,
      );
    }

    // Không có require() trỏ tới file audio cục bộ trong src/ và app/
    const codeFiles = [
      ...collectFiles(join(MOBILE_ROOT, "src")),
      ...collectFiles(join(MOBILE_ROOT, "app")),
    ].filter((f) => /\.(ts|tsx)$/.test(f));
    for (const file of codeFiles) {
      const code = stripComments(readFileSync(file, "utf8"));
      expect(code, `${file} không được require audio cục bộ`).not.toMatch(
        /require\([^)]*\.(?:m4a|mp3|wav|ogg|aac|flac)/i,
      );
    }
  });

  it("R4 Hard Invariants: 0 fontWeight, 0 absoluteFillObject, 0 allowFontScaling={false}, 0 #22C55E/#166534, 0 .webp, 0 63 tỉnh/quận/huyện/Phase 1B, giữ Hoàng Sa/Trường Sa không đè ribbon", () => {
    const codeFiles = [
      ...collectFiles(join(MOBILE_ROOT, "src")),
      ...collectFiles(join(MOBILE_ROOT, "app")),
    ].filter((f) => /\.(ts|tsx)$/.test(f));
    expect(codeFiles.length).toBeGreaterThan(45);

    const bannedGeoAndPhase1B =
      /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)|63\s*tỉnh|xu\s*vàng|\bvip\b|ngọc\s*kể|rewarded_ad/iu;

    for (const file of codeFiles) {
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      const code = stripComments(readFileSync(file, "utf8"));

      expect(code, `${rel} vi phạm fontWeight`).not.toContain("fontWeight");
      expect(code, `${rel} vi phạm StyleSheet.absoluteFillObject`).not.toContain(
        "StyleSheet.absoluteFillObject",
      );
      expect(code, `${rel} vi phạm allowFontScaling={false}`).not.toContain(
        "allowFontScaling={false}",
      );
      expect(code.toLowerCase(), `${rel} chứa #22c55e`).not.toContain("#22c55e");
      expect(code.toLowerCase(), `${rel} chứa #166534`).not.toContain("#166534");
      expect(code, `${rel} chứa .webp hoặc <Image`).not.toMatch(/\.webp\b|<Image\b/i);
      if (rel !== "src/features/map/place-search.ts") {
        expect(bannedGeoAndPhase1B.test(code), `${rel} chứa từ cấm địa giới/Phase 1B`).toBe(false);
      }
    }

    const vectorMapSrc = stripComments(readMobileFile("src/features/map/VietnamAntiqueVectorMap.tsx"));
    expect(vectorMapSrc).toContain("SOVEREIGNTY_LABELS");
    expect(vectorMapSrc).not.toContain("sovereigntyRibbonWrap");
    expect(vectorMapSrc).toContain("vignetteTemplates");
    expect(vectorMapSrc).toContain("updateVignetteVisibility");
    expect(vectorMapSrc).toContain("MAX_MARKERS = 60");
    expect(vectorMapSrc).toContain("useReducedMotion");
    expect(vectorMapSrc).toContain("prefers-reduced-motion");
    expect(vectorMapSrc).toMatch(/duration\s*:\s*noMotion\s*\?\s*0\s*:/);

    const geoMapSrc = stripComments(readMobileFile("src/features/map/VietnamGeoMap2D.tsx"));
    expect(geoMapSrc).toContain("selectViewportVignettes");

    // Hồi quy Gate 2 UX: ComposeWizard scrollContent paddingBottom >= 96, và vùng chạm >= 44pt
    const composeSrc = stripComments(readMobileFile("src/features/composer/ComposeWizard.tsx"));
    const scrollContentMatch = /scrollContent:\s*\{[\s\S]*?paddingBottom:\s*(\d+)/.exec(composeSrc);
    expect(scrollContentMatch).not.toBeNull();
    expect(Number(scrollContentMatch?.[1] ?? 0)).toBeGreaterThanOrEqual(96);

    const sheetSrc = stripComments(readMobileFile("src/components/SpringBottomSheet.tsx"));
    const pillHitMatch = /pillHitTarget:\s*\{[\s\S]*?minHeight:\s*(\d+)/.exec(sheetSrc);
    expect(pillHitMatch).not.toBeNull();
    expect(Number(pillHitMatch?.[1] ?? 0)).toBeGreaterThanOrEqual(44);

    const guideSrc = stripComments(readMobileFile("src/features/map/WelcomeGuideModal.tsx"));
    const skipBtnBlock = /skipBtn:\s*\{([^}]*)\}/.exec(guideSrc)?.[1] ?? "";
    expect(Number(/minHeight:\s*(\d+)/.exec(skipBtnBlock)?.[1] ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Number(/minWidth:\s*(\d+)/.exec(skipBtnBlock)?.[1] ?? 0)).toBeGreaterThanOrEqual(44);

    const mapScreenSrc = stripComments(readMobileFile("src/features/map/MapScreen.tsx"));
    const zoomBtnBlock = /zoomHalfBtn:\s*\{([^}]*)\}/.exec(mapScreenSrc)?.[1] ?? "";
    expect(Number(/minHeight:\s*(\d+)/.exec(zoomBtnBlock)?.[1] ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Number(/minWidth:\s*(\d+)/.exec(zoomBtnBlock)?.[1] ?? 0)).toBeGreaterThanOrEqual(44);
  });
});
