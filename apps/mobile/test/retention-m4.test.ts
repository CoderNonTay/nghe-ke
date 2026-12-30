import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTIFACT_CATALOG,
  buildJourneyNotebook,
  buildLanternTrails,
  buildReaderMarginalia,
  computeArtifactUnlockStates,
  computeFogLightingState,
  computeTrailProgress,
  getProvinceGazetteer,
  PROVINCE_GAZETTEER_CATALOG,
  type RetentionStoryInput,
  type FeedStory as SharedFeedStory,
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
        appEnv: "preview",
        apiUrl: "https://api.staging.ngheke.vn/api/v1",
      },
    },
  },
}));

vi.mock("expo-router", () => ({
  useFocusEffect: vi.fn(),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => true,
  }),
}));

import {
  ArtifactCabinetView,
  resolveArtifactTierTone,
} from "../src/features/artifacts/ArtifactCabinetView";
import { ArtifactInspectorModal } from "../src/features/artifacts/ArtifactInspectorModal";
import {
  buildFeedOracleCandidates,
  FeedScreen,
} from "../src/features/feed/FeedScreen";
import type { FeedStory as MobileFeedStory } from "../src/features/feed/StoryFeedCard";
import {
  formatElevationBandLabel,
  ProvinceGazetteerSheet,
} from "../src/features/gazetteer/ProvinceGazetteerSheet";
import {
  JourneyNotebookModal,
  JourneyNotebookView,
  loadPostcardArchive,
  POSTCARD_ARCHIVE_STORAGE_KEY,
  recordPostcardArchiveItem,
} from "../src/features/notebook/JourneyNotebookView";
import { buildPocketShareableStory, PocketScreen } from "../src/features/pocket/PocketScreen";
import { isFieldUnlockMethod, StampSeal } from "../src/features/pocket/StampSeal";
import { formatProfilePassportSummary, ProfileScreen } from "../src/features/profile/ProfileScreen";
import {
  buildPassportGridData,
  filterPassportCellsByRegion,
  getProvinceRegion,
  PassportGrid,
  resolvePassportCellStatus,
} from "../src/features/quests/PassportGrid";
import { formatOilLampStreakTitle, QuestStation, StreakBar } from "../src/features/quests/QuestStation";
import { TrailProgressBar } from "../src/features/quests/TrailProgressBar";
import {
  buildPostcardArchiveItemFromStory,
  ShareCardModal,
} from "../src/features/share/ShareCardModal";
import {
  buildNextStoryBreadcrumbItems,
  formatClueCompassLabel,
  NextStoryBreadcrumbs,
} from "../src/features/story/NextStoryBreadcrumbs";
import { ReaderScreen } from "../src/features/story/ReaderScreen";
import {
  READER_THEMES,
  resolveDisplayedStoryBody,
  shouldFetchFullStory,
} from "../src/features/story/useReaderPrefs";
import { createMemoryKeyValueStore, createStorage } from "../src/lib/key-value-storage";
import { createSandboxState, handleSandboxRequest } from "../src/lib/staging-sandbox";
import { LT_AUDIO_ENABLED } from "../src/theme/design-system";

const MOBILE_ROOT = fileURLToPath(new URL("..", import.meta.url));

function readMobileFile(relPath: string): string {
  return readFileSync(join(MOBILE_ROOT, relPath), "utf8");
}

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

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

const M4_OWNED_FILES = [
  "src/features/feed/FeedScreen.tsx",
  "src/features/feed/StoryFeedCard.tsx",
  "src/features/story/NextStoryBreadcrumbs.tsx",
  "src/features/story/ReaderScreen.tsx",
  "src/features/story/ReaderSettingsSheet.tsx",
  "src/features/story/PreviewSheet.tsx",
  "src/features/story/UnlockGate.tsx",
  "src/features/story/FadeOverlay.tsx",
  "src/features/story/useReaderPrefs.ts",
  "src/features/pocket/PocketScreen.tsx",
  "src/features/pocket/StampSeal.tsx",
  "src/features/pocket/OfflineBanner.tsx",
  "src/features/quests/PassportGrid.tsx",
  "src/features/quests/QuestStation.tsx",
  "src/features/quests/TrailProgressBar.tsx",
  "src/features/gazetteer/ProvinceGazetteerSheet.tsx",
  "src/features/artifacts/ArtifactCabinetView.tsx",
  "src/features/artifacts/ArtifactInspectorModal.tsx",
  "src/features/notebook/JourneyNotebookView.tsx",
  "src/features/share/ShareCardModal.tsx",
  "src/features/profile/ProfileScreen.tsx",
  "src/features/profile/SealAvatar.tsx",
  "src/features/profile/EditProfileScreen.tsx",
  "app/(tabs)/index.tsx",
  "app/(tabs)/feed.tsx",
  "app/(tabs)/pocket.tsx",
  "app/(tabs)/profile.tsx",
  "app/story/[id].tsx",
] as const;

describe("M4 — Feed, Dấu Đêm Hôm Nay, Quẻ Đêm 3D & PerspectiveCard3D", () => {
  it("kiểu FeedStory của StoryFeedCard tương thích cả @nghe-ke/shared FeedStory lẫn RetentionStoryInput", () => {
    const sharedFeedStory: SharedFeedStory = {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "suong-dem-o-quan-chuong",
      title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 21.0365,
      lng: 105.8529,
      unlock_radius_m: 100,
      province_code: "01",
      province_name: "Hà Nội",
      ward_display_name: "Phường Hoàn Kiếm",
      place_label: "Cửa Ô Quan Chưởng",
      hook_preview_content: "Canh ba sương sông Hồng trùm xuống vòm gạch cổ…",
      word_count: 420,
      reading_time_sec: 130,
      cover_image_url: null,
      author: {
        id: "22222222-2222-4222-8222-222222222201",
        username: "thang_long",
        display_name: "Trần Gia Bảo",
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: true,
        is_deleted: false,
      },
      reaction_count: 42,
      comment_count: 2,
      trending_score: 98,
      published_at: "2026-11-18T19:30:00.000Z",
      viewer: {
        unlock_state: "LOCKED",
        my_reaction: null,
        bookmarked: false,
        following_author: false,
      },
    };

    const mobileStory: MobileFeedStory = sharedFeedStory;
    const candidates = buildFeedOracleCandidates([mobileStory]);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.lat).toBe(21.0365);
    expect(candidates[0]?.lng).toBe(105.8529);
    expect(candidates[0]?.province_code).toBe("01");
  });

  it("FeedScreen & StoryFeedCard tích hợp PerspectiveCard3D, Dấu Đêm Hôm Nay & NightOracleModal; app/(tabs)/feed.tsx gọi requireAuth + DAILY_CHECKIN", () => {
    expect(typeof FeedScreen).toBe("function");
    const feedCardSrc = stripComments(readMobileFile("src/features/feed/StoryFeedCard.tsx"));
    expect(feedCardSrc).toContain("PerspectiveCard3D");
    expect(feedCardSrc).not.toContain("<Image");

    const feedScreenSrc = stripComments(readMobileFile("src/features/feed/FeedScreen.tsx"));
    expect(feedScreenSrc).toContain("NightOracleModal");
    expect(feedScreenSrc).toContain("Dấu Đêm Hôm Nay");
    expect(feedScreenSrc).toContain("Quẻ Đêm 3D");

    const feedTabSrc = stripComments(readMobileFile("app/(tabs)/feed.tsx"));
    expect(feedTabSrc).toContain("requireAuth");
    expect(feedTabSrc).toContain("/quests/DAILY_CHECKIN/claim");
    expect(feedTabSrc).toContain("/feed?tab=trending&limit=50");
    expect(feedTabSrc).toContain("handleSandboxRequest");
  });
});

describe("M4 — Reader, NextStoryBreadcrumbs & khóa tuyệt đối 80% khi chưa mở khóa", () => {
  it("NextStoryBreadcrumbs tính đúng manh mối la bàn, ưu tiên chặng kế tiếp & gắn huy hiệu tỉnh chưa sáng đèn", async () => {
    expect(typeof NextStoryBreadcrumbs).toBe("function");
    const sandbox = createSandboxState();
    const res = (await handleSandboxRequest({
      method: "GET",
      path: "/feed?tab=trending&limit=50",
      state: sandbox,
    })) as { items: RetentionStoryInput[] };

    const trails = buildLanternTrails(res.items);
    const hanoiTrail = trails.find((t) => t.id === "thang-long-ho-guom");
    expect(hanoiTrail).toBeDefined();

    const anchor = hanoiTrail?.stops[0]?.story ?? res.items[0];
    if (!anchor) throw new Error("Expected anchor story");

    const clues = buildNextStoryBreadcrumbItems({
      anchorStory: anchor,
      candidates: res.items,
      activeTrail: hanoiTrail ?? null,
      illuminatedProvinces: [anchor.province_code],
      limit: 3,
    });

    expect(clues.length).toBeGreaterThan(0);
    expect(clues.length).toBeLessThanOrEqual(3);
    const firstClue = clues[0];
    expect(firstClue?.isNextTrailStop).toBe(true);
    if (!firstClue) throw new Error("Expected first clue");
    expect(formatClueCompassLabel(firstClue)).toMatch(
      /(?:m|km) · (?:Bắc|Đông Bắc|Đông|Đông Nam|Nam|Tây Nam|Tây|Tây Bắc)/,
    );

    const crossProvinceAnchor = res.items.find((s) => s.province_code === "01");
    if (!crossProvinceAnchor) throw new Error("Expected Hanoi anchor story");
    const remoteClues = buildNextStoryBreadcrumbItems({
      anchorStory: crossProvinceAnchor,
      candidates: res.items.filter((s) => s.province_code === "46"),
      illuminatedProvinces: ["01"],
      limit: 2,
    });
    expect(remoteClues[0]?.isUnilluminatedProvince).toBe(true);
  });

  it("ReaderScreen khóa hoàn toàn 80% toàn văn khi LOCKED, chỉ render NextStoryBreadcrumbs sau khi mở khóa, và LT_AUDIO_ENABLED === true", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);
    expect(shouldFetchFullStory("LOCKED")).toBe(false);
    expect(shouldFetchFullStory("UNLOCKED")).toBe(true);
    expect(shouldFetchFullStory("OWN")).toBe(true);

    const lockedView = resolveDisplayedStoryBody({
      hookPreview: "Hai mươi phần trăm mở đầu…",
      fullBody: "Hai mươi phần trăm mở đầu và tám mươi phần trăm bí mật.",
      unlockState: "LOCKED",
    });
    expect(lockedView.isFullBody).toBe(false);
    expect(lockedView.text).not.toContain("tám mươi phần trăm bí mật");

    expect(READER_THEMES.giay_do.secondaryField).toBe("#2A5C55");
    expect(READER_THEMES.sang.secondaryField).toBe("#2A5C55");
    expect(READER_THEMES.dem_khuya.secondaryField).toBe("#8CBAB2");

    const readerSrc = stripComments(readMobileFile("src/features/story/ReaderScreen.tsx"));
    expect(readerSrc).toContain("NextStoryBreadcrumbs");
    expect(readerSrc).toContain("isUnlocked && onSelectNextStory !== undefined");
    expect(readerSrc).toContain("FadeOverlay");
    expect(readerSrc).toContain("UnlockGate");

    const previewSheetSrc = stripComments(readMobileFile("src/features/story/PreviewSheet.tsx"));
    expect(previewSheetSrc).toContain("PerspectiveCard3D");
    expect(previewSheetSrc).toContain("FadeOverlay");
    expect(previewSheetSrc).toContain("UnlockGate");

    const unlockGateSrc = stripComments(readMobileFile("src/features/story/UnlockGate.tsx"));
    expect(unlockGateSrc).toContain("PerspectiveCard3D");
    expect(unlockGateSrc).toContain("WaxSealHoldButton");

    const storyRouteSrc = stripComments(readMobileFile("app/story/[id].tsx"));
    expect(storyRouteSrc).toContain("/feed?tab=trending&limit=50");
    expect(storyRouteSrc).toContain("handleSandboxRequest");
    expect(storyRouteSrc).toContain("/me/pocket/ids");
    expect(storyRouteSrc).toContain("computeFogLightingState");
    expect(storyRouteSrc).toContain("buildLanternTrails");
    expect(storyRouteSrc).toContain("onSelectNextStory");
  });
});

describe("M4 — Passport 34 tỉnh, Medallion3D, QuestStation 7 đêm & Profile", () => {
  it("PassportGrid phủ đủ 34 tỉnh (15 Bắc · 11 Trung · 8 Nam), dùng RegionalSealSvg, Medallion3D và phân biệt 3 trạng thái Fog-of-War", () => {
    expect(typeof PassportGrid).toBe("function");
    const grid = buildPassportGridData([
      {
        province_code: "01",
        name: "Hà Nội",
        stamped: true,
        count: 2,
        first_stamped_at: "2026-11-20T09:00:00.000Z",
      },
    ]);
    expect(grid.total).toBe(34);
    expect(filterPassportCellsByRegion(grid.cells, "north")).toHaveLength(15);
    expect(filterPassportCellsByRegion(grid.cells, "central")).toHaveLength(11);
    expect(filterPassportCellsByRegion(grid.cells, "south")).toHaveLength(8);
    expect(getProvinceRegion("48")).toBe("central");
    expect(getProvinceRegion("79")).toBe("south");

    const stories: RetentionStoryInput[] = [
      {
        id: "s-hn",
        slug: "s-hn",
        title: "Hà Nội",
        category: "CULTURE_HISTORY",
        province_code: "01",
        lat: 21.0285,
        lng: 105.8542,
      },
      {
        id: "s-hue",
        slug: "s-hue",
        title: "Huế",
        category: "LEGEND_MYSTERY",
        province_code: "46",
        lat: 16.469,
        lng: 107.5892,
      },
    ];
    const fog = computeFogLightingState(
      stories,
      new Set(["s-hue"]),
      [{ province_code: "01", stamped: true, count: 2 }],
    );
    const remoteSet = new Set(fog.remoteIlluminatedProvinces);

    expect(resolvePassportCellStatus("01", true, remoteSet)).toBe("field_stamped");
    expect(resolvePassportCellStatus("46", false, remoteSet)).toBe("remote_unlocked");
    expect(resolvePassportCellStatus("79", false, remoteSet)).toBe("unexplored");

    const passportSrc = stripComments(readMobileFile("src/features/quests/PassportGrid.tsx"));
    expect(passportSrc).toContain("RegionalSealSvg");
    expect(passportSrc).toContain("Medallion3D");
    expect(passportSrc).toContain("computeFogLightingState");
    expect(passportSrc).toContain("15 Bắc · 11 Trung · 8 Nam");
    expect(passportSrc).toContain("Mở bản đồ tỉnh");
    expect(passportSrc).toContain("Hoàng Sa");
    expect(passportSrc).toContain("Trường Sa");
  });

  it("QuestStation dùng Animated.loop cho ngọn đèn dầu 7 đêm và chuyển sang trạng thái tĩnh khi bật useReducedMotion", () => {
    expect(typeof QuestStation).toBe("function");
    expect(typeof StreakBar).toBe("function");
    expect(formatOilLampStreakTitle(0)).toBe("Khởi đầu đêm đầu tiên · Thắp ngọn đèn đầu");
    expect(formatOilLampStreakTitle(7)).toBe("Ngọn đèn đêm thứ 7");

    const questSrc = stripComments(readMobileFile("src/features/quests/QuestStation.tsx"));
    expect(questSrc).toContain("Animated.loop");
    expect(questSrc).toContain("useReducedMotion");
    expect(questSrc).toContain("loopAnim.stop?.()");
  });

  it("PocketScreen dùng PerspectiveCard3D & StampSeal (Chàm/Son Ta); ProfileScreen tóm tắt X/34 tỉnh sáng đèn · Y/34 thực địa", () => {
    expect(typeof StampSeal).toBe("function");
    expect(isFieldUnlockMethod("GPS_DIRECT")).toBe(true);
    expect(isFieldUnlockMethod("DOM_LUA")).toBe(false);

    expect(formatProfilePassportSummary(5, 2, VIETNAM_PROVINCES.length)).toBe(
      "5/34 tỉnh sáng đèn · 2/34 thực địa",
    );
    expect(formatProfilePassportSummary(1, 3, VIETNAM_PROVINCES.length)).toBe(
      "3/34 tỉnh sáng đèn · 3/34 thực địa",
    );

    const pocketSrc = stripComments(readMobileFile("src/features/pocket/PocketScreen.tsx"));
    expect(pocketSrc).toContain("PerspectiveCard3D");
    expect(pocketSrc).toContain("StampSeal");
    expect(pocketSrc).toContain("onShareStory");
    expect(pocketSrc).toContain("Thẻ chia sẻ");
    expect(pocketSrc).toContain("Bưu thiếp");

    expect(typeof PocketScreen).toBe("function");
    const sampleShareable = buildPocketShareableStory(
      {
        storyId: "33333333-3333-4333-8333-333333333301",
        ownerUserId: "user-1",
        slug: "suong-dem-o-quan-chuong",
        title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
        category: "CULTURE_HISTORY",
        originDeclaration: "REAL_HISTORICAL",
        placeLabel: "Cửa Ô Quan Chưởng",
        ward: "Phường Hoàn Kiếm",
        provinceCode: "01",
        authorName: "Trần Gia Bảo",
        wordCount: 420,
        body: "Canh ba sương sông Hồng trùm xuống vòm gạch cổ, người gác cửa ô vẫn nghe văng vẳng tiếng guốc gỗ gõ nhịp trên phiến đá xanh mòn vẹt.",
        sourceNote: "Tư liệu Thăng Long",
        unlockMethod: "GPS_DIRECT",
        stampLabel: "Thực địa tại Phường Hoàn Kiếm",
        unlockedAt: "2026-11-24T08:00:00.000Z",
        savedAt: "2026-11-24T08:00:05.000Z",
        scrollPct: 50,
      },
      [
        {
          id: "33333333-3333-4333-8333-333333333301",
          slug: "suong-dem-o-quan-chuong",
          title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
          category: "CULTURE_HISTORY",
          province_code: "01",
          province_name: "Hà Nội",
          lat: 21.0365,
          lng: 105.8529,
          hook_preview_content: "Canh ba sương sông Hồng trùm xuống vòm gạch cổ…",
        },
      ],
    );
    expect(sampleShareable).toEqual({
      id: "33333333-3333-4333-8333-333333333301",
      slug: "suong-dem-o-quan-chuong",
      title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
      place_label: "Cửa Ô Quan Chưởng",
      ward_display_name: "Phường Hoàn Kiếm",
      province_name: "Hà Nội",
      hook_preview: "Canh ba sương sông Hồng trùm xuống vòm gạch cổ…",
      author_name: "Trần Gia Bảo",
    });

    const pocketTabSrc = stripComments(readMobileFile("app/(tabs)/pocket.tsx"));
    expect(pocketTabSrc).toContain("ShareCardModal");
    expect(pocketTabSrc).toContain("onShareStory");
    expect(pocketTabSrc).toContain("buildPocketShareableStory");

    const shareCardSrc = stripComments(readMobileFile("src/features/share/ShareCardModal.tsx"));
    expect(shareCardSrc).toContain("/share-event");

    const stampSrc = stripComments(readMobileFile("src/features/pocket/StampSeal.tsx"));
    expect(stampSrc).toContain("secondaryField");
    expect(stampSrc).toContain("#9A2D22");

    const profileSrc = stripComments(readMobileFile("src/features/profile/ProfileScreen.tsx"));
    expect(profileSrc).toContain("SealAvatar");
    expect(profileSrc).toContain("formatProfilePassportSummary");
  });
});

describe("M4 — Kiểm tra an toàn RN 0.88.1, màu Chàm & chuỗi cấm trên toàn bộ file M4", () => {
  it("mọi file M4 đều sạch fontWeight, StyleSheet.absoluteFillObject, allowFontScaling={false}, #22C55E/#166534, Phase 1B & địa danh cũ", () => {
    const bannedCodePatterns = [
      "fontWeight",
      "allowFontScaling={false}",
      "StyleSheet.absoluteFillObject",
      "<Image",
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
    const standaloneWordRegexes = [
      /(?:^|[^\p{L}])quận(?=$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])huyện(?=$|[^\p{L}])/iu,
    ];

    for (const relPath of M4_OWNED_FILES) {
      const code = stripComments(readMobileFile(relPath));
      for (const pattern of bannedCodePatterns) {
        expect(code, `${relPath} vi phạm ${pattern}`).not.toContain(pattern);
      }
      expect(code.toLowerCase(), `${relPath} chứa #22c55e`).not.toContain("#22c55e");
      expect(code.toLowerCase(), `${relPath} chứa #166534`).not.toContain("#166534");
      expect(code, `${relPath} chứa .webp`).not.toMatch(/\.webp/i);
      for (const term of bannedStrings) {
        expect(code, `${relPath} chứa chuỗi cấm ${term}`).not.toContain(term);
      }
      for (const regex of standaloneWordRegexes) {
        expect(regex.test(code), `${relPath} chứa từ cấm ${regex.source}`).toBe(false);
      }
    }

    const allMobileFiles = [
      ...collectSourceFiles(join(MOBILE_ROOT, "src")),
      ...collectSourceFiles(join(MOBILE_ROOT, "app")),
    ];
    expect(allMobileFiles.length).toBeGreaterThan(30);
    for (const file of allMobileFiles) {
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      const code = stripComments(readFileSync(file, "utf8")).toLowerCase();
      expect(code, `${rel} không được còn màu xanh lá cũ #22c55e`).not.toContain("#22c55e");
      expect(code, `${rel} không được còn màu xanh lá cũ #166534`).not.toContain("#166534");
    }
  });
});

describe("TD-59 M3 — Dư Địa Chí 34 tỉnh, Tủ Hiện Vật 3D, Sổ Tay Hành Trình, Cung Đường Đa Chặng & Lề sách", () => {
  it("ProvinceGazetteerSheet phủ đủ 34 tỉnh/thành, Hoàng Sa (48) & Trường Sa (56) và tích hợp Medallion3D", () => {
    expect(typeof ProvinceGazetteerSheet).toBe("function");
    expect(PROVINCE_GAZETTEER_CATALOG).toHaveLength(34);
    expect(formatElevationBandLabel("highland")).toBe("Cao nguyên & Miền núi");
    expect(formatElevationBandLabel("coastal")).toBe("Duyên hải & Biển đảo");

    const daNang = getProvinceGazetteer("48");
    const khanhHoa = getProvinceGazetteer("56");
    expect(daNang?.archipelagoNote).toContain("Hoàng Sa");
    expect(khanhHoa?.archipelagoNote).toContain("Trường Sa");
    expect(daNang?.landmarks.length).toBeGreaterThanOrEqual(3);

    const sheetSrc = stripComments(readMobileFile("src/features/gazetteer/ProvinceGazetteerSheet.tsx"));
    expect(sheetSrc).toContain("Medallion3D");
    expect(sheetSrc).toContain("getProvinceGazetteer");
    expect(sheetSrc).toContain("onFocusLandmark");

    const passportSrc = stripComments(readMobileFile("src/features/quests/PassportGrid.tsx"));
    expect(passportSrc).toContain("Mở Dư Địa Chí");
    expect(passportSrc).toContain("onOpenProvinceGazetteer");
  });

  it("ArtifactCabinetView & ArtifactInspectorModal hiển thị đủ 12 hiện vật 3D, màu Chàm/Sơn Mài và handoff AR", () => {
    expect(typeof ArtifactCabinetView).toBe("function");
    expect(typeof ArtifactInspectorModal).toBe("function");
    expect(ARTIFACT_CATALOG).toHaveLength(12);

    const jadeTone = resolveArtifactTierTone("jade", "night");
    expect(jadeTone.accent).toBe("#8CBAB2");
    expect(resolveArtifactTierTone("jade", "day").accent).toBe("#2A5C55");

    const states = computeArtifactUnlockStates({
      unlockedStoryIds: [],
      passportEntries: [],
      trails: [],
      streakDays: 3,
    });
    expect(states).toHaveLength(12);
    const lanternState = states.find((s) => s.artifact.id === "den-long-hoi-an");
    expect(lanternState?.unlocked).toBe(true);

    const inspectorSrc = stripComments(readMobileFile("src/features/artifacts/ArtifactInspectorModal.tsx"));
    expect(inspectorSrc).toContain("ThreeWebViewHost");
    expect(inspectorSrc).toContain('sceneKind="artifact"');
    expect(inspectorSrc).not.toContain("Đặt vào không gian AR");
    expect(inspectorSrc).not.toContain("onOpenAr");

    const pocketSrc = stripComments(readMobileFile("src/features/pocket/PocketScreen.tsx"));
    expect(pocketSrc).toContain('"artifacts"');
    expect(pocketSrc).toContain("ArtifactCabinetView");
    expect(pocketSrc).toContain("ArtifactInspectorModal");
  });

  it("JourneyNotebookView & ShareCardModal lưu tập bưu thiếp MMKV và đồng bộ ProfileScreen + PocketScreen", () => {
    expect(typeof JourneyNotebookView).toBe("function");
    expect(typeof JourneyNotebookModal).toBe("function");
    expect(typeof ShareCardModal).toBe("function");
    expect(typeof ProfileScreen).toBe("function");

    const memStore = createStorage(createMemoryKeyValueStore());
    expect(loadPostcardArchive(memStore)).toEqual([]);

    const postcard = buildPostcardArchiveItemFromStory(
      {
        id: "story-hn-01",
        slug: "suong-dem-o-quan-chuong",
        title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
        place_label: "Ô Quan Chưởng",
        ward_display_name: "Phường Hoàn Kiếm",
        province_code: "01",
        province_name: "TP. Hà Nội",
        hook_preview: "Canh ba sương sông Hồng trùm xuống vòm gạch cổ…",
      },
      "2026-12-26T12:00:00.000Z",
    );
    const afterAdd = recordPostcardArchiveItem(postcard, memStore);
    expect(afterAdd).toHaveLength(1);
    expect(loadPostcardArchive(memStore)[0]?.provinceCode).toBe("01");
    expect(memStore.contains(POSTCARD_ARCHIVE_STORAGE_KEY)).toBe(true);

    const notebook = buildJourneyNotebook({
      stories: [],
      unlockedStoryIds: ["story-hn-01"],
      passportEntries: [{ province_code: "01", stamped: true, count: 1 }],
      trails: [],
      streakDays: 3,
      postcards: loadPostcardArchive(memStore),
    });
    expect(notebook.postcardArchive).toHaveLength(1);
    expect(notebook.regionalStamps.map((r) => r.region)).toEqual(["BAC", "TRUNG", "NAM", "BIEN_DAO"]);

    const shareSrc = stripComments(readMobileFile("src/features/share/ShareCardModal.tsx"));
    expect(shareSrc).toContain("onPostcardGenerated");
    expect(shareSrc).toContain("recordPostcardArchiveItem");

    const profileSrc = stripComments(readMobileFile("src/features/profile/ProfileScreen.tsx"));
    expect(profileSrc).toContain("JourneyNotebookModal");
    expect(profileSrc).toContain("Mở Sổ Tay Hành Trình");
  });

  it("TrailProgressBar hỗ trợ manh mối đa chặng, ấn hoàn thành & thưởng hiện vật; ReaderScreen hiển thị Lề sách Dư Địa Chí không lộ toàn văn khi LOCKED", async () => {
    expect(typeof TrailProgressBar).toBe("function");
    expect(typeof ReaderScreen).toBe("function");

    const sandbox = createSandboxState();
    const res = (await handleSandboxRequest({
      method: "GET",
      path: "/feed?tab=trending&limit=50",
      state: sandbox,
    })) as { items: RetentionStoryInput[] };
    const trails = buildLanternTrails(res.items);
    const firstTrail = trails[0];
    if (!firstTrail) throw new Error("Expected curated trail");
    const progress = computeTrailProgress(firstTrail);
    expect(progress.stages.length).toBe(firstTrail.stops.length);
    expect(progress.completionSealTitle.length).toBeGreaterThan(0);

    const lockedStory = res.items.find((s) => s.province_code === "01");
    if (!lockedStory) throw new Error("Expected locked story in Hanoi");
    const marginalia = buildReaderMarginalia({
      story: {
        ...lockedStory,
        unlock_state: "LOCKED",
        viewer: { unlock_state: "LOCKED" },
      },
      trails,
    });
    expect(marginalia.length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(marginalia)).not.toContain("tám mươi phần trăm bí mật");

    const trailBarSrc = stripComments(readMobileFile("src/features/quests/TrailProgressBar.tsx"));
    expect(trailBarSrc).toContain("computeTrailProgress");
    expect(trailBarSrc).toContain("completionSealTitle");
    expect(trailBarSrc).toContain("onInspectRewardArtifact");
    expect(trailBarSrc).toContain("hitSlop={8}");

    const readerSrc = stripComments(readMobileFile("src/features/story/ReaderScreen.tsx"));
    expect(readerSrc).toContain("buildReaderMarginalia");
    expect(readerSrc).toContain("Lề sách Dư Địa Chí");
    expect(readerSrc).toContain("ProvinceGazetteerSheet");

    const indexRouteSrc = stripComments(readMobileFile("app/(tabs)/index.tsx"));
    expect(indexRouteSrc).toContain("mapLayers={props.mapLayers}");
    expect(indexRouteSrc).toContain("bearingDeg={props.bearingDeg}");
    expect(indexRouteSrc).toContain("artStyle={props.artStyle}");
    expect(indexRouteSrc).toContain("ProvinceGazetteerSheet");
    expect(indexRouteSrc).not.toContain("ArExplorerModal");
    expect(indexRouteSrc).toContain("setIsTabFocused(true)");
    expect(indexRouteSrc).toContain("setIsTabFocused(false)");
    expect(indexRouteSrc).toContain("!isTabFocused");

    const pocketRouteSrc = stripComments(readMobileFile("app/(tabs)/pocket.tsx"));
    expect(pocketRouteSrc).toContain("JourneyNotebookModal");
    expect(pocketRouteSrc).toContain("onPostcardGenerated");
    expect(pocketRouteSrc).toContain("computeFogLightingState");
    expect(pocketRouteSrc).toContain("resolvePassportCellStatus");

    const profileRouteSrc = stripComments(readMobileFile("app/(tabs)/profile.tsx"));
    expect(profileRouteSrc).toContain("buildJourneyNotebook");
    expect(profileRouteSrc).toContain("JourneyNotebookModal");

    const storyRouteSrc = stripComments(readMobileFile("app/story/[id].tsx"));
    expect(storyRouteSrc).toContain("ProvinceGazetteerSheet");
    expect(storyRouteSrc).toContain("onOpenProvinceGazetteer");
  });
});
