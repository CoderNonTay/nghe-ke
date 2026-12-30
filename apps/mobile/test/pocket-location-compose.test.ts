import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BUSINESS_RULES, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { describe, expect, it, vi } from "vitest";

const mockExpoLocation = {
  Accuracy: { Balanced: 3, High: 5 },
  getForegroundPermissionsAsync: vi.fn(async () => ({
    status: "undetermined",
    canAskAgain: true,
  })),
  requestForegroundPermissionsAsync: vi.fn(async () => ({
    status: "granted",
    canAskAgain: true,
  })),
  getLastKnownPositionAsync: vi.fn(async () => null as null | Record<string, unknown>),
  getCurrentPositionAsync: vi.fn(async () => ({
    coords: { latitude: 21.0285, longitude: 105.8542, accuracy: 18 },
    mocked: false,
    timestamp: 1_700_000_000_000,
  })),
};

vi.mock("expo-location", () => mockExpoLocation);

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: vi.fn(async () => false),
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
  },
  ActivityIndicator: () => null,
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
    View: () => null,
    timing: () => ({ start: (cb?: () => void) => cb?.() }),
    spring: () => ({ start: (cb?: () => void) => cb?.() }),
    parallel: () => ({ start: (cb?: () => void) => cb?.() }),
    sequence: () => ({ start: (cb?: () => void) => cb?.() }),
    loop: () => ({ start: () => undefined, stop: () => undefined }),
  },
  AppState: {
    addEventListener: () => ({ remove: () => undefined }),
  },
  KeyboardAvoidingView: () => null,
  Linking: { openSettings: vi.fn(async () => undefined) },
  Modal: () => null,
  PanResponder: {
    create: () => ({ panHandlers: {} }),
  },
  Platform: { OS: "android" },
  Pressable: () => null,
  ScrollView: () => null,
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
  Text: () => null,
  TextInput: () => null,
  Vibration: { vibrate: vi.fn() },
  View: () => null,
}));

vi.mock("react-native-svg", () => ({
  default: () => null,
  Svg: () => null,
  G: () => null,
  Path: () => null,
  Circle: () => null,
  Defs: () => null,
  Ellipse: () => null,
  Line: () => null,
  Pattern: () => null,
  Polygon: () => null,
  RadialGradient: () => null,
  Rect: () => null,
  Stop: () => null,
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

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: () => null,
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

import {
  CATEGORY_OPTIONS,
  evaluateComposeSubmission,
  formatVietnamTimeHHMM,
  ORIGIN_OPTIONS,
} from "../src/features/composer/ComposeWizard";
import {
  createComposeDraftStore,
  createEmptyComposeDraft,
} from "../src/features/composer/draft-store";
import {
  EditorTelemetryTracker,
  PASTE_BURST_CHAR_THRESHOLD,
} from "../src/features/composer/useEditorTelemetry";
import {
  createLocationPermissionController,
  createRuntimeLocationAdapter,
  type GpsFix,
  getMapLocationSessionDismissed,
  isFixFresh,
  LOCATION_MAX_FIX_AGE_MS,
  type LocationProviderAdapter,
  resetMapLocationSessionDismissed,
} from "../src/features/location/useLocationPermission";
import { isFieldUnlockMethod } from "../src/features/pocket/StampSeal";
import {
  buildPassportGridData,
  PASSPORT_PRIVACY_NOTE,
  PASSPORT_TOTAL_PROVINCES,
} from "../src/features/quests/PassportGrid";
import {
  applyClaimQuestResponse,
  buildDefaultPhase1AQuestStates,
  filterPhase1AQuests,
  isDomLuaNearCap,
  mapDailyQuestsResponse,
  PHASE_1A_QUESTS,
} from "../src/features/quests/QuestStation";
import { createAuthStore, type MeProfile } from "../src/lib/auth-store";
import { createMemoryKeyValueStore, createStorage } from "../src/lib/key-value-storage";
import { createMemorySecureTokenStorage } from "../src/lib/secure-storage";
import {
  createPocketRepository,
  type PocketStoryRecord,
} from "../src/offline/pocket-repo";
import {
  downloadSinglePocketStory,
  POCKET_AUTO_DOWNLOAD_LIMIT,
  POCKET_DOWNLOAD_CONCURRENCY,
  type PocketApiItem,
  type PocketSyncApi,
  syncPocket,
} from "../src/offline/pocket-sync";

function makeSampleUser(id = "11111111-1111-4111-8111-111111111111"): MeProfile {
  return {
    id,
    username: "minhanh_1234",
    display_name: "Minh Anh",
    avatar_url: null,
    bio: null,
    role: "MEMBER",
    is_creator: false,
    is_founding_creator: false,
    trust_level: 1,
    phone_verified: true,
    phone_last3: "678",
    age_confirmed: true,
    posting_suspended_until: null,
    referral_code: "NGHEKE99",
    created_at: "2026-11-20T08:00:00.000Z",
    wallet: {
      dom_lua_balance: 80,
      dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
    },
  };
}

function makePocketRecord(overrides: Partial<PocketStoryRecord> = {}): PocketStoryRecord {
  return {
    storyId: "story-1",
    ownerUserId: "user-a",
    slug: "chuyen-pho-co-1",
    title: "Chuyện mái ngói rêu phong bên sông Hoài",
    category: "CULTURE_HISTORY",
    originDeclaration: "ORAL_FOLKLORE",
    placeLabel: "Khu vực Chùa Cầu",
    ward: "Phường Hội An",
    provinceCode: "48",
    authorName: "Minh Anh",
    wordCount: 420,
    body: "Nội dung toàn văn câu chuyện để đọc ngoại tuyến.",
    sourceNote: null,
    unlockMethod: "WALK_BY_POCKET",
    stampLabel: "Đã thu thập thực địa tại Phường Hội An – 24/11/2026",
    unlockedAt: "2026-11-24T08:00:00.000Z",
    savedAt: "2026-11-24T08:00:05.000Z",
    scrollPct: 25,
    ...overrides,
  };
}

function makePocketApiItem(index: number, unlockedAtIso: string): PocketApiItem {
  return {
    story: {
      id: `story-${String(index).padStart(3, "0")}`,
      slug: `chuyen-${index}`,
      title: `Câu chuyện vùng đất số ${index}`,
      category: "CULTURE_HISTORY",
      origin_declaration: "ORAL_FOLKLORE",
      place_label: `Địa danh ${index}`,
      ward_display_name: "Phường Hội An",
      province_code: "48",
      author_display_name: "Người Kể Xưa",
      word_count: 350,
    },
    unlock_method: index % 2 === 0 ? "WALK_BY_POCKET" : "DOM_LUA",
    stamp_label:
      index % 2 === 0 ? "Đã thu thập thực địa tại Phường Hội An – 24/11/2026" : null,
    unlocked_at: unlockedAtIso,
  };
}

function makeWords(count: number, word = "chuyện"): string {
  return Array.from({ length: count }, () => word).join(" ");
}

describe("S3-01 — Luồng xin quyền vị trí 2 bước (useLocationPermission)", () => {
  it("không bao giờ gọi hộp thoại hệ điều hành trước khi người dùng chủ động bấm Quét quanh đây", async () => {
    const adapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({
        status: "undetermined" as const,
        canAskAgain: true,
      })),
      requestWhenInUsePermission: vi.fn(async () => ({
        status: "granted" as const,
        canAskAgain: true,
      })),
      getCurrentPosition: vi.fn(async () => ({
        lat: 15.8774,
        lng: 108.3261,
        accuracy_m: 18,
        is_mock: false,
        timestampMs: 1_700_000_000_000,
      })),
    };

    const controller = createLocationPermissionController({
      adapter,
      now: () => 1_700_000_000_000,
    });

    expect(controller.getState().phase).toBe("idle");
    expect(controller.getState().rationaleVisible).toBe(false);
    expect(adapter.getPermissionStatus).not.toHaveBeenCalled();
    expect(adapter.requestWhenInUsePermission).not.toHaveBeenCalled();
    expect(adapter.getCurrentPosition).not.toHaveBeenCalled();

    // Bước 1: người dùng bấm Quét quanh đây → chỉ hiện LocationRationaleSheet, chưa gọi OS
    const step1 = await controller.startScanIntent();
    expect(step1.phase).toBe("rationale");
    expect(step1.rationaleVisible).toBe(true);
    expect(adapter.requestWhenInUsePermission).not.toHaveBeenCalled();
  });

  it("nhánh 1 (granted): cấp quyền + chốt tọa độ chính xác và ghi nhận consent LOCATION khi đã đăng nhập", async () => {
    const nowMs = 1_700_000_000_000;
    const onConsentGranted = vi.fn(async () => undefined);
    const adapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({
        status: "undetermined" as const,
        canAskAgain: true,
      })),
      requestWhenInUsePermission: vi.fn(async () => ({
        status: "granted" as const,
        canAskAgain: true,
      })),
      getCurrentPosition: vi.fn(async () => ({
        lat: 21.0285,
        lng: 105.8542,
        accuracy_m: 24,
        is_mock: false,
        timestampMs: nowMs - 2_000,
      })),
    };

    const controller = createLocationPermissionController({
      adapter,
      isAuthenticated: () => true,
      onConsentGranted,
      now: () => nowMs,
    });

    await controller.startScanIntent();
    const finalState = await controller.confirmRationale();

    expect(finalState.phase).toBe("granted");
    expect(finalState.fix?.accuracy_m).toBe(24);
    expect(finalState.rationaleVisible).toBe(false);
    expect(finalState.blockedVisible).toBe(false);
    expect(onConsentGranted).toHaveBeenCalledTimes(1);
    expect(onConsentGranted).toHaveBeenCalledWith("LOCATION");
  });

  it("nhánh 2 (denied): từ chối tạm thời không mở bảng blocked và không gọi consent", async () => {
    const onConsentGranted = vi.fn();
    const adapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({
        status: "undetermined" as const,
        canAskAgain: true,
      })),
      requestWhenInUsePermission: vi.fn(async () => ({
        status: "denied" as const,
        canAskAgain: true,
      })),
      getCurrentPosition: vi.fn(),
    };

    const controller = createLocationPermissionController({
      adapter,
      isAuthenticated: () => true,
      onConsentGranted,
    });

    await controller.startScanIntent();
    const deniedState = await controller.confirmRationale();

    expect(deniedState.phase).toBe("denied");
    expect(deniedState.blockedVisible).toBe(false);
    expect(deniedState.fix).toBeNull();
    expect(deniedState.message).toContain("Đốm Lửa");
    expect(onConsentGranted).not.toHaveBeenCalled();
  });

  it("nhánh 3 (blocked): từ chối vĩnh viễn hiện LocationBlockedSheet kèm nhắc dùng Đốm Lửa", async () => {
    const adapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({
        status: "undetermined" as const,
        canAskAgain: true,
      })),
      requestWhenInUsePermission: vi.fn(async () => ({
        status: "denied" as const,
        canAskAgain: false,
      })),
      getCurrentPosition: vi.fn(),
    };

    const controller = createLocationPermissionController({ adapter });
    await controller.startScanIntent();
    const blockedState = await controller.confirmRationale();

    expect(blockedState.phase).toBe("blocked");
    expect(blockedState.blockedVisible).toBe(true);
    expect(blockedState.fix).toBeNull();
    expect(blockedState.message).toContain("Cài đặt");
    expect(blockedState.message).toContain("Đốm Lửa");
  });

  it("nhánh 4 (approximate): sai số > 100 m sau cửa sổ tinh chỉnh 4s trả approximate; nếu chốt kịp trong 4s thì chuyển granted", async () => {
    let clock = 1_700_000_000_000;
    const sleep = async (ms: number) => {
      clock += ms;
    };

    // Ca A: luôn nhận sai số ~350 m suốt 4 giây → approximate
    const coarseAdapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({ status: "granted" as const, canAskAgain: true })),
      requestWhenInUsePermission: vi.fn(),
      getCurrentPosition: vi.fn(async () => ({
        lat: 10.7769,
        lng: 106.7009,
        accuracy_m: 350,
        is_mock: false,
        timestampMs: clock,
      })),
    };

    const coarseController = createLocationPermissionController({
      adapter: coarseAdapter,
      now: () => clock,
      sleep,
    });

    const approxState = await coarseController.startScanIntent();
    expect(approxState.phase).toBe("approximate");
    expect(approxState.blockedVisible).toBe(true);
    expect(approxState.fix).toBeNull();
    expect(approxState.message).toContain("Vị trí chính xác");
    expect(coarseAdapter.getCurrentPosition).toHaveBeenCalledTimes(9); // lần đầu + 8 lần trong 4000ms/500ms

    // Ca B: lần 1 sai số 180 m, lần 3 trong cửa sổ 4s chốt còn 28 m → granted
    let sampleIndex = 0;
    const improvingAdapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({ status: "granted" as const, canAskAgain: true })),
      requestWhenInUsePermission: vi.fn(),
      getCurrentPosition: vi.fn(async () => {
        sampleIndex += 1;
        return {
          lat: 10.7769,
          lng: 106.7009,
          accuracy_m: sampleIndex < 3 ? 180 : 28,
          is_mock: false,
          timestampMs: clock,
        };
      }),
    };

    const improvingController = createLocationPermissionController({
      adapter: improvingAdapter,
      now: () => clock,
      sleep,
    });
    const refinedState = await improvingController.startScanIntent();
    expect(refinedState.phase).toBe("granted");
    expect(refinedState.fix?.accuracy_m).toBe(28);
  });

  it("nhánh 5 (timeout) & chống vị trí cũ quá 15 giây: từ chối fix cũ hơn 15s và xử lý hết giờ tổng 10s", async () => {
    const nowMs = 1_700_000_050_000;

    // Kiểm tra hàm thuần isFixFresh
    expect(isFixFresh({ timestampMs: nowMs - LOCATION_MAX_FIX_AGE_MS }, nowMs)).toBe(true);
    expect(isFixFresh({ timestampMs: nowMs - LOCATION_MAX_FIX_AGE_MS - 1 }, nowMs)).toBe(false);

    // Fix cũ 25 giây luôn bị từ chối, không bao giờ trả phase granted
    let clock = nowMs;
    const staleAdapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({ status: "granted" as const, canAskAgain: true })),
      requestWhenInUsePermission: vi.fn(),
      getCurrentPosition: vi.fn(
        async (): Promise<GpsFix> => ({
          lat: 16.0544,
          lng: 108.2022,
          accuracy_m: 12,
          is_mock: false,
          timestampMs: nowMs - 25_000,
        }),
      ),
    };

    const staleController = createLocationPermissionController({
      adapter: staleAdapter,
      now: () => clock,
      sleep: async (ms) => {
        clock += ms;
      },
    });
    const staleResult = await staleController.startScanIntent();
    expect(staleResult.phase).toBe("timeout");
    expect(staleResult.fix).toBeNull();

    // Timeout thực khi getCurrentPosition không phản hồi trong tổng timeout
    const hangingAdapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({ status: "granted" as const, canAskAgain: true })),
      requestWhenInUsePermission: vi.fn(),
      getCurrentPosition: vi.fn(
        () => new Promise<GpsFix>(() => undefined),
      ),
    };

    const timeoutController = createLocationPermissionController({
      adapter: hangingAdapter,
      totalTimeoutMs: 30,
    });
    const timedOut = await timeoutController.startScanIntent();
    expect(timedOut.phase).toBe("timeout");
    expect(timedOut.fix).toBeNull();
  });

  it("initializeOnMapMount({ autoRequest: true }) tự xin quyền 1 lần mỗi phiên khi undetermined và ghi nhớ sessionDismissed ở module-scope", async () => {
    resetMapLocationSessionDismissed();
    expect(getMapLocationSessionDismissed()).toBe(false);

    const requestWhenInUsePermission = vi.fn(async () => ({
      status: "denied" as const,
      canAskAgain: true,
    }));
    const adapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({
        status: "undetermined" as const,
        canAskAgain: true,
      })),
      requestWhenInUsePermission,
      getCurrentPosition: vi.fn(),
    };

    const firstMountController = createLocationPermissionController({ adapter });
    const firstResult = await firstMountController.initializeOnMapMount({ autoRequest: true });
    expect(firstResult.phase).toBe("denied");
    expect(requestWhenInUsePermission).toHaveBeenCalledTimes(1);
    expect(getMapLocationSessionDismissed()).toBe(true);

    // Giả lập rời MapScreen rồi quay lại trong cùng phiên (instance controller mới):
    // KHÔNG được hỏi OS lặp lại khi sessionDismissed = true
    const secondMountController = createLocationPermissionController({ adapter });
    await secondMountController.initializeOnMapMount({ autoRequest: true });
    expect(requestWhenInUsePermission).toHaveBeenCalledTimes(1);

    resetMapLocationSessionDismissed();
    expect(getMapLocationSessionDismissed()).toBe(false);
  });

  it("initializeOnMapMount khi granted tải sẵn lastKnown + balanced, ghi đè duy nhất 1 fix (Quy tắc 5) và cập nhật khi quay lại từ Cài đặt", async () => {
    resetMapLocationSessionDismissed();
    const nowMs = 1_700_000_100_000;
    let currentPermStatus: "denied" | "granted" = "granted";

    const lastKnownFix: GpsFix = {
      lat: 21.0285,
      lng: 105.8542,
      accuracy_m: 45,
      is_mock: false,
      timestampMs: nowMs - 20_000,
    };
    const balancedFix: GpsFix = {
      lat: 21.0365,
      lng: 105.8529,
      accuracy_m: 16,
      is_mock: false,
      timestampMs: nowMs - 1_000,
    };

    const observedFixes: Array<GpsFix | null> = [];
    const adapter: LocationProviderAdapter = {
      getPermissionStatus: vi.fn(async () => ({
        status: currentPermStatus,
        canAskAgain: true,
      })),
      requestWhenInUsePermission: vi.fn(),
      getLastKnownPosition: vi.fn(async () => lastKnownFix),
      getBalancedPosition: vi.fn(async () => balancedFix),
      getCurrentPosition: vi.fn(async () => balancedFix),
    };

    const controller = createLocationPermissionController({
      adapter,
      now: () => nowMs,
    });
    const unsubscribe = controller.subscribe(() => {
      observedFixes.push(controller.getState().fix);
    });

    const mounted = await controller.initializeOnMapMount({ autoRequest: true });
    expect(mounted.phase).toBe("granted");
    expect(mounted.fix).toEqual(balancedFix);
    expect(adapter.getLastKnownPosition).toHaveBeenCalledTimes(1);
    expect(adapter.getBalancedPosition).toHaveBeenCalledTimes(1);
    // Phải thấy lastKnown trước rồi ghi đè thành balancedFix (chỉ giữ 1 fix duy nhất)
    expect(observedFixes.some((f) => f?.lat === lastKnownFix.lat)).toBe(true);
    expect(Object.keys(controller.getState()).sort()).toEqual([
      "blockedVisible",
      "fix",
      "message",
      "phase",
      "rationaleVisible",
    ]);

    // Mô phỏng người dùng tắt quyền rồi bật lại trong Cài đặt và quay lại app (AppState "active")
    currentPermStatus = "denied";
    const afterRevoke = await controller.refreshPermissionStatus();
    expect(afterRevoke.phase).toBe("denied");
    expect(afterRevoke.fix).toBeNull();

    currentPermStatus = "granted";
    const afterSettingsReturn = await controller.refreshPermissionStatus();
    expect(afterSettingsReturn.phase).toBe("granted");
    expect(afterSettingsReturn.fix).toEqual(balancedFix);
    unsubscribe();

    // Kiểm tra useLocationPermission.ts gắn AppState "active" và MapScreen.tsx gọi initializeOnMapMount({ autoRequest: true })
    const mobileRoot = fileURLToPath(new URL("..", import.meta.url));
    const hookSrc = readFileSync(
      join(mobileRoot, "src/features/location/useLocationPermission.ts"),
      "utf8",
    );
    expect(hookSrc).toContain('AppState.addEventListener("change"');
    expect(hookSrc).toContain('nextState === "active"');
    expect(hookSrc).toContain("controller.refreshPermissionStatus()");

    const mapSrc = readFileSync(join(mobileRoot, "src/features/map/MapScreen.tsx"), "utf8");
    expect(mapSrc).toContain("initializeOnMapMount");
    expect(mapSrc).toContain("autoRequest: true");
  });

  it("createRuntimeLocationAdapter đọc qua expo-location (getLastKnownPositionAsync + Accuracy.Balanced/High) an toàn trên Node", async () => {
    mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValueOnce({
      status: "granted",
      canAskAgain: true,
    });
    mockExpoLocation.getLastKnownPositionAsync.mockResolvedValueOnce({
      coords: { latitude: 16.469, longitude: 107.5892, accuracy: 35 },
      mocked: false,
      timestamp: 1_700_000_000_000,
    });
    mockExpoLocation.getCurrentPositionAsync.mockResolvedValueOnce({
      coords: { latitude: 16.4691, longitude: 107.5893, accuracy: 12 },
      mocked: false,
      timestamp: 1_700_000_005_000,
    });

    const runtimeAdapter = createRuntimeLocationAdapter();
    expect(await runtimeAdapter.getPermissionStatus()).toEqual({
      status: "granted",
      canAskAgain: true,
    });

    const lastKnown = await runtimeAdapter.getLastKnownPosition?.();
    expect(lastKnown?.lat).toBe(16.469);

    const balanced = await runtimeAdapter.getBalancedPosition?.();
    expect(balanced?.accuracy_m).toBe(12);
    expect(mockExpoLocation.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
  });
});

describe("S3-05 — Túi Ký Ức ngoại tuyến & đồng bộ xóa truyện bị gỡ (pocket-repo & pocket-sync)", () => {
  it("thêm truyện mới, xóa ngay truyện vắng mặt trong /me/pocket/ids (nghĩa vụ pháp lý 24h) và phân vùng theo ownerUserId", async () => {
    const appStorage = createStorage(createMemoryKeyValueStore());
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const repo = createPocketRepository(appStorage, { authStore: auth });

    // Máy có sẵn 2 truyện của user-a (story-keep, story-removed) và 1 truyện của user-b
    repo.saveStories([
      makePocketRecord({ storyId: "story-keep", ownerUserId: "user-a" }),
      makePocketRecord({ storyId: "story-removed", ownerUserId: "user-a" }),
      makePocketRecord({ storyId: "story-other-user", ownerUserId: "user-b" }),
    ]);

    const newItem = makePocketApiItem(99, "2026-11-24T09:00:00.000Z");
    const api: PocketSyncApi = {
      getPocketIds: vi.fn(async () => ({ ids: ["story-keep", newItem.story.id] })),
      getPocketPage: vi.fn(async () => ({ items: [newItem], next_cursor: null })),
      getStoryFull: vi.fn(async (storyId) => ({
        id: storyId,
        body: `Toàn văn đầy đủ của ${storyId}`,
        source_note: "Tư liệu địa chí",
      })),
    };

    const result = await syncPocket({ api, repo, ownerUserId: "user-a" });
    expect(result.ok).toBe(true);
    expect(result.removedCount).toBe(1);
    expect(result.addedMetadataCount).toBe(1);
    expect(result.downloadedBodyCount).toBe(1);

    const userAStories = repo.listStories("user-a");
    expect(userAStories.map((s) => s.storyId)).toEqual([newItem.story.id, "story-keep"]);
    expect(userAStories[0]?.body).toBe(`Toàn văn đầy đủ của ${newItem.story.id}`);
    expect(userAStories[0]?.sourceNote).toBe("Tư liệu địa chí");
    // Truyện của user-b không lẫn vào danh sách user-a
    expect(repo.listStories("user-b").map((s) => s.storyId)).toEqual(["story-other-user"]);

    repo.dispose();
  });

  it("lỗi mạng ở bước 1 (/me/pocket/ids) KHÔNG xóa bất kỳ truyện nào đang có trên máy", async () => {
    const appStorage = createStorage(createMemoryKeyValueStore());
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const repo = createPocketRepository(appStorage, { authStore: auth });

    repo.saveStories([
      makePocketRecord({ storyId: "story-1", ownerUserId: "user-a" }),
      makePocketRecord({ storyId: "story-2", ownerUserId: "user-a" }),
    ]);

    const api: PocketSyncApi = {
      getPocketIds: vi.fn(async () => {
        throw new Error("Network disconnected");
      }),
      getPocketPage: vi.fn(),
      getStoryFull: vi.fn(),
    };

    const result = await syncPocket({ api, repo, ownerUserId: "user-a" });
    expect(result.ok).toBe(false);
    expect(result.networkFailedAtIds).toBe(true);
    expect(result.removedCount).toBe(0);
    expect(repo.listStories("user-a")).toHaveLength(2);
    expect(api.getPocketPage).not.toHaveBeenCalled();
    expect(api.getStoryFull).not.toHaveBeenCalled();

    repo.dispose();
  });

  it("logout() lập tức xóa sạch PocketRepository qua hook registerLogoutCleanup", async () => {
    const appStorage = createStorage(createMemoryKeyValueStore());
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const repo = createPocketRepository(appStorage, { authStore: auth });

    await auth.setSession({
      accessToken: "access-token-abc",
      refreshToken: "refresh-token-abc",
      user: makeSampleUser("user-a"),
    });

    repo.saveStories([
      makePocketRecord({ storyId: "story-1", ownerUserId: "user-a" }),
      makePocketRecord({ storyId: "story-2", ownerUserId: "user-b" }),
    ]);
    expect(repo.listStories("user-a")).toHaveLength(1);
    expect(repo.listStories("user-b")).toHaveLength(1);

    await auth.logout();

    expect(repo.listStories("user-a")).toHaveLength(0);
    expect(repo.listStories("user-b")).toHaveLength(0);

    repo.dispose();
  });

  it("65 truyện mới: chỉ tự tải toàn văn đúng 50 truyện mở khóa gần nhất với tối đa 3 request song song", async () => {
    const appStorage = createStorage(createMemoryKeyValueStore());
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const repo = createPocketRepository(appStorage, { authStore: auth });

    // Tạo 65 truyện (index 1..65, trong đó 65 là mới nhất, 1 là cũ nhất)
    const baseMs = Date.parse("2026-11-01T00:00:00.000Z");
    const allItems = Array.from({ length: 65 }, (_, i) => {
      const idx = i + 1;
      return makePocketApiItem(idx, new Date(baseMs + idx * 60_000).toISOString());
    });
    const allIds = allItems.map((item) => item.story.id);

    let inFlight = 0;
    let peakInFlight = 0;
    const downloadedIds: string[] = [];

    const api: PocketSyncApi = {
      getPocketIds: vi.fn(async () => ({ ids: allIds })),
      getPocketPage: vi.fn(async (cursor?: string | null) => {
        if (!cursor) {
          return { items: allItems.slice(0, 40), next_cursor: "page-2" };
        }
        return { items: allItems.slice(40), next_cursor: null };
      }),
      getStoryFull: vi.fn(async (storyId: string) => {
        inFlight += 1;
        peakInFlight = Math.max(peakInFlight, inFlight);
        downloadedIds.push(storyId);
        await new Promise((resolve) => setTimeout(resolve, 2));
        inFlight -= 1;
        return { id: storyId, body: `Toàn văn ${storyId}`, source_note: null };
      }),
    };

    const result = await syncPocket({ api, repo, ownerUserId: "user-a" });
    expect(result.ok).toBe(true);
    expect(result.addedMetadataCount).toBe(65);
    expect(result.downloadedBodyCount).toBe(POCKET_AUTO_DOWNLOAD_LIMIT);
    expect(downloadedIds).toHaveLength(50);
    expect(peakInFlight).toBeLessThanOrEqual(POCKET_DOWNLOAD_CONCURRENCY);
    expect(peakInFlight).toBeGreaterThanOrEqual(2);

    // 50 truyện mới nhất (016..065) có toàn văn; 15 truyện cũ hơn (001..015) chỉ có metadata
    const stored = repo.listStories("user-a");
    expect(stored).toHaveLength(65);
    expect(stored.slice(0, 50).every((s) => s.body !== null)).toBe(true);
    expect(stored.slice(50).every((s) => s.body === null)).toBe(true);

    // Tải tay 1 truyện cũ ngoài top 50 vẫn hoạt động chuẩn
    const manual = await downloadSinglePocketStory({
      api,
      repo,
      ownerUserId: "user-a",
      storyId: "story-001",
    });
    expect(manual?.body).toBe("Toàn văn story-001");

    repo.dispose();
  });

  it("isDataSaver = true vẫn xóa truyện bị gỡ & lấy metadata nhưng KHÔNG tự tải toàn văn", async () => {
    const appStorage = createStorage(createMemoryKeyValueStore());
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const repo = createPocketRepository(appStorage, { authStore: auth });

    repo.saveStory(makePocketRecord({ storyId: "story-takedown", ownerUserId: "user-a" }));
    const freshItem = makePocketApiItem(1, "2026-11-24T09:00:00.000Z");

    const api: PocketSyncApi = {
      getPocketIds: vi.fn(async () => ({ ids: [freshItem.story.id] })),
      getPocketPage: vi.fn(async () => ({ items: [freshItem], next_cursor: null })),
      getStoryFull: vi.fn(),
    };

    const result = await syncPocket({
      api,
      repo,
      ownerUserId: "user-a",
      isDataSaver: true,
    });

    expect(result.ok).toBe(true);
    expect(result.removedCount).toBe(1);
    expect(result.addedMetadataCount).toBe(1);
    expect(result.downloadedBodyCount).toBe(0);
    expect(result.skippedDataSaver).toBe(true);
    expect(api.getStoryFull).not.toHaveBeenCalled();

    const stored = repo.listStories("user-a");
    expect(stored).toHaveLength(1);
    expect(stored[0]?.body).toBeNull();

    repo.dispose();
  });

  it("syncPocket dừng phân trang sớm ngay khi missingIds.size === 0 (không gọi thừa các trang sau)", async () => {
    const appStorage = createStorage(createMemoryKeyValueStore());
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const repo = createPocketRepository(appStorage, { authStore: auth });

    // Đã có sẵn 2 truyện cũ trên máy, chỉ thiếu duy nhất story-003 nằm ngay ở trang 1
    repo.saveStories([
      makePocketRecord({ storyId: "story-001", ownerUserId: "user-a" }),
      makePocketRecord({ storyId: "story-002", ownerUserId: "user-a" }),
    ]);

    const item3 = makePocketApiItem(3, "2026-11-24T10:00:00.000Z");
    const getPocketPage = vi.fn(async () => ({
      items: [item3],
      next_cursor: "page-2-should-not-be-called",
    }));

    const api: PocketSyncApi = {
      getPocketIds: vi.fn(async () => ({ ids: ["story-001", "story-002", "story-003"] })),
      getPocketPage,
      getStoryFull: vi.fn(async (storyId) => ({
        id: storyId,
        body: `Toàn văn ${storyId}`,
        source_note: null,
      })),
    };

    const result = await syncPocket({ api, repo, ownerUserId: "user-a" });
    expect(result.ok).toBe(true);
    expect(result.addedMetadataCount).toBe(1);
    expect(getPocketPage).toHaveBeenCalledTimes(1);

    repo.dispose();
  });
});

describe("S4-02 — Bộ đo chỉ số soạn thảo & tự lưu nháp MMKV (useEditorTelemetry & draft-store)", () => {
  it("gõ từng chữ cho pasteRatio = 0; dán khối 1.200 ký tự cho pasteRatio > 0.9 và không lưu bất kỳ chữ nào", () => {
    let clock = 1_700_000_000_000;
    const typingTracker = new EditorTelemetryTracker({ now: () => clock });
    typingTracker.startSession();

    const secretSentence = "Câu chuyện bí mật bên hiên trà phố cổ Hội An mùa thu";
    let typed = "";
    for (let i = 0; i < 300; i += 1) {
      typed += secretSentence[i % secretSentence.length];
      typingTracker.recordBodyChange(typed);
    }
    clock += 45_000;
    typingTracker.pauseSession();
    clock += 120_000; // Thời gian app ở nền không được tính vào composeSeconds

    const typingSnap = typingTracker.getSnapshot();
    expect(typingSnap.pasteRatio).toBe(0);
    expect(typingSnap.composeSeconds).toBe(45);

    // Dán 1.200 ký tự một lần sau khi gõ 20 ký tự mở đầu
    const pasteTracker = new EditorTelemetryTracker({ now: () => clock });
    pasteTracker.startSession();
    let body = "";
    for (let i = 0; i < 20; i += 1) {
      body += "a";
      pasteTracker.recordBodyChange(body);
    }
    const pastedBlock = "Bí mật phố cổ ".repeat(90); // > 1.200 ký tự
    expect(pastedBlock.length).toBeGreaterThan(1_200);
    expect(pastedBlock.length).toBeGreaterThan(PASTE_BURST_CHAR_THRESHOLD);
    body += pastedBlock;
    pasteTracker.recordBodyChange(body);
    clock += 12_500;

    const pasteSnap = pasteTracker.getSnapshot();
    expect(pasteSnap.pasteRatio).toBeGreaterThan(0.9);
    expect(pasteSnap.pasteRatio).toBeLessThanOrEqual(1);
    expect(pasteSnap.composeSeconds).toBe(12);

    // Cam kết riêng tư: snapshot và trạng thái bên trong không hề lưu văn bản hay phím gõ
    expect(Object.keys(pasteSnap).sort()).toEqual(["composeSeconds", "pasteRatio"]);
    const serializedInternal = JSON.stringify(pasteTracker);
    expect(serializedInternal).not.toContain("Bí mật phố cổ");
    expect(serializedInternal).not.toContain("Hội An");
  });

  it("draft-store lưu và khôi phục nguyên vẹn bản nháp 3 bước, xóa khi gửi xong hoặc khi đăng xuất", async () => {
    const kv = createMemoryKeyValueStore();
    const appStorage = createStorage(kv);
    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const store1 = createComposeDraftStore(appStorage, {
      authStore: auth,
      now: () => new Date("2026-11-24T10:15:00.000Z"),
    });

    const draftInput = {
      ...createEmptyComposeDraft(),
      step: 3 as const,
      provinceCode: "48",
      wardDisplayName: "Phường Hội An",
      placeLabel: "Khu vực Chùa Cầu",
      locationType: "FUZZY_ZONE" as const,
      originDeclaration: "REAL_HISTORICAL" as const,
      sourceNote: "Tư liệu bảo tàng địa phương năm 1998",
      title: "Đêm đèn lồng bên bờ sông Hoài",
      bodyContent: makeWords(280, "ký-ức"),
    };

    store1.saveDraft(draftInput, "user-a");

    // Giả lập tắt hẳn và mở lại app với một instance mới đọc từ cùng kho MMKV
    const store2 = createComposeDraftStore(appStorage, { authStore: auth });
    const restored = store2.loadDraft("user-a");
    expect(restored).not.toBeNull();
    expect(restored?.step).toBe(3);
    expect(restored?.provinceCode).toBe("48");
    expect(restored?.title).toBe("Đêm đèn lồng bên bờ sông Hoài");
    expect(restored?.sourceNote).toBe("Tư liệu bảo tàng địa phương năm 1998");
    expect(restored?.updatedAt).toBe("2026-11-24T10:15:00.000Z");

    // Xóa khi gửi thành công
    store2.clearDraft("user-a");
    expect(store2.loadDraft("user-a")).toBeNull();

    // Xóa sạch khi người dùng đăng xuất
    store2.saveDraft(draftInput, "user-a");
    expect(store2.hasDraft("user-a")).toBe(true);
    await auth.logout();
    expect(store2.hasDraft("user-a")).toBe(false);

    store1.dispose();
    store2.dispose();
  });

  it("trình soạn thảo chạy luật cứng Tầng 1 tại chỗ và ràng buộc đủ source_note, độ dài tiêu đề và số từ", () => {
    const validDraft = {
      ...createEmptyComposeDraft(),
      step: 3 as const,
      provinceCode: "01",
      wardDisplayName: "Phường Hoàn Kiếm",
      placeLabel: "Khu vực bờ hồ Hoàn Kiếm",
      originDeclaration: "REAL_HISTORICAL" as const,
      sourceNote: "Tư liệu lưu trữ Thăng Long – Hà Nội",
      title: "Tiếng chuông sớm bên hồ Gươm mùa đông",
      bodyContent: makeWords(300, "phố"),
    };

    const okReport = evaluateComposeSubmission(validDraft);
    expect(okReport.canSubmit).toBe(true);
    expect(okReport.tier1Issues).toHaveLength(0);

    // Thiếu nguồn tham khảo với REAL_HISTORICAL → chặn
    const missingSource = evaluateComposeSubmission({ ...validDraft, sourceNote: "" });
    expect(missingSource.step2Valid).toBe(false);
    expect(missingSource.canSubmit).toBe(false);

    // Tiêu đề vượt 120 ký tự → chặn
    const longTitle = evaluateComposeSubmission({
      ...validDraft,
      title: "A".repeat(BUSINESS_RULES.STORY_TITLE_MAX_CHARS + 5),
    });
    expect(longTitle.titleError).not.toBeNull();
    expect(longTitle.canSubmit).toBe(false);

    // Chèn số điện thoại vào thân bài → luật cứng Tầng 1 báo ngay và khóa nút gửi
    const phoneViolation = evaluateComposeSubmission({
      ...validDraft,
      bodyContent: `${makeWords(280, "phố")} liên hệ số 0912 345 678 nhé.`,
    });
    expect(phoneViolation.tier1Issues.length).toBeGreaterThan(0);
    expect(phoneViolation.tier1Issues.some((issue) => issue.rule === "PHONE_NUMBER")).toBe(true);
    expect(phoneViolation.canSubmit).toBe(false);

    // Giờ lưu nháp hiển thị theo múi giờ Việt Nam (Asia/Ho_Chi_Minh = UTC+7), không hiển thị UTC
    expect(formatVietnamTimeHHMM("2026-11-24T10:15:00.000Z")).toBe("17:15");
    expect(formatVietnamTimeHHMM("2026-11-24T22:05:00.000Z")).toBe("05:05");
  });
});

describe("S3-04, S3-05 & S3-06 — Hộ chiếu 34 tỉnh, Trạm Đốm Lửa Phase 1A và dấu mộc thực địa", () => {
  it("PassportGrid phủ đủ đúng 34 tỉnh/thành (không 63 tỉnh, không quận/huyện) và chỉ sáng tỉnh mở thực địa", () => {
    expect(PASSPORT_TOTAL_PROVINCES).toBe(34);
    expect(VIETNAM_PROVINCES).toHaveLength(34);

    const grid = buildPassportGridData([
      {
        province_code: "48",
        name: "Đà Nẵng",
        stamped: true,
        count: 3,
        first_stamped_at: "2026-11-20T09:00:00.000Z",
      },
      {
        province_code: "46",
        name: "Huế",
        stamped: false,
        count: 0,
        first_stamped_at: null,
      },
    ]);

    expect(grid.total).toBe(34);
    expect(grid.cells).toHaveLength(34);
    expect(grid.visited).toBe(1);

    const daNang = grid.cells.find((cell) => cell.provinceCode === "48");
    const hue = grid.cells.find((cell) => cell.provinceCode === "46");
    expect(daNang?.stamped).toBe(true);
    expect(daNang?.count).toBe(3);
    expect(hue?.stamped).toBe(false);

    // Kiểm tra không chứa cụm từ bị cấm ở Phase 1A và Quy tắc 7
    const combinedCopy = JSON.stringify({
      grid,
      privacy: PASSPORT_PRIVACY_NOTE,
      quests: PHASE_1A_QUESTS,
      origins: ORIGIN_OPTIONS,
      categories: CATEGORY_OPTIONS,
    });
    for (const banned of [
      "63 tỉnh",
      "quận/huyện",
      "Quận/Huyện",
      "Xu Vàng",
      "VIP",
      "Ngọc Kể",
      "REWARDED_AD",
      "quảng cáo",
    ]) {
      expect(combinedCopy).not.toContain(banned);
    }
  });

  it("QuestStation loại bỏ nhiệm vụ ngoài Phase 1A và cảnh báo nhẹ khi Đốm Lửa gần trần 300", () => {
    const defaults = buildDefaultPhase1AQuestStates();
    expect(defaults.map((q) => q.code)).toEqual([
      "DAILY_CHECKIN",
      "READ_COMPLETE",
      "WALK_BY_SCAN",
      "SHARE_CARD",
    ]);

    const filtered = filterPhase1AQuests([
      ...defaults,
      {
        code: "REWARDED_AD",
        title: "Không hiển thị ở Phase 1A",
        description: "",
        rewardDomLua: 10,
        eligible: true,
        claimedToday: false,
      },
      {
        code: "STREAK_7_BONUS",
        title: "Tự động trên thanh 7 ngày",
        description: "",
        rewardDomLua: 25,
        eligible: false,
        claimedToday: false,
      },
    ]);
    expect(filtered).toHaveLength(4);
    expect(filtered.some((q) => q.code === "REWARDED_AD")).toBe(false);

    expect(isDomLuaNearCap(200, 300)).toBe(false);
    expect(isDomLuaNearCap(270, 300)).toBe(true);
    expect(isDomLuaNearCap(300, 300)).toBe(true);
  });

  it("StampSeal chỉ đóng dấu thực địa cho GPS_DIRECT và WALK_BY_POCKET", () => {
    expect(isFieldUnlockMethod("GPS_DIRECT")).toBe(true);
    expect(isFieldUnlockMethod("WALK_BY_POCKET")).toBe(true);
    expect(isFieldUnlockMethod("DOM_LUA")).toBe(false);
    expect(isFieldUnlockMethod(null)).toBe(false);
  });

  it("đồng bộ chính xác hợp đồng DailyQuestsResponse & ClaimQuestResponse (chuỗi 7 ngày và thưởng +25 Đốm Lửa)", () => {
    const mapped = mapDailyQuestsResponse({
      date: "2026-11-24",
      quests: [
        {
          code: "DAILY_CHECKIN",
          title: "Điểm danh bên hiên trà",
          reward_dom_lua: 10,
          daily_limit: 1,
          claimed_today: 0,
          eligible: true,
          completed: false,
        },
        {
          code: "READ_COMPLETE",
          title: "Đọc trọn vẹn 1 câu chuyện",
          reward_dom_lua: 10,
          daily_limit: 2,
          claimed_today: 1,
          eligible: true,
          completed: false,
        },
        {
          code: "SHARE_CARD",
          title: "Chia sẻ thẻ câu chuyện",
          reward_dom_lua: 5,
          daily_limit: 1,
          claimed_today: 1,
          eligible: false,
          completed: true,
        },
        {
          code: "REWARDED_AD",
          title: "Không hiển thị Phase 1A",
          reward_dom_lua: 10,
          daily_limit: 1,
          claimed_today: 0,
          eligible: true,
          completed: false,
        },
      ],
      streak: {
        current_streak: 6,
        target_streak: 7,
        last_checkin_date: "2026-11-23",
      },
      wallet: {
        dom_lua_balance: 120,
        dom_lua_cap: 300,
      },
    });

    expect(mapped.quests.map((q) => q.code)).toEqual([
      "DAILY_CHECKIN",
      "READ_COMPLETE",
      "SHARE_CARD",
    ]);
    expect(mapped.quests.find((q) => q.code === "READ_COMPLETE")?.claimedToday).toBe(false);
    expect(mapped.quests.find((q) => q.code === "SHARE_CARD")?.claimedToday).toBe(true);
    expect(mapped.currentStreak).toBe(6);
    expect(mapped.targetStreak).toBe(7);

    const claimedDay7 = applyClaimQuestResponse({
      questCode: "DAILY_CHECKIN",
      response: {
        reward_granted: 10,
        capped: false,
        balance: 155,
        streak: {
          current_streak: 7,
          target_streak: 7,
          last_checkin_date: "2026-11-24",
        },
        bonus: {
          code: "STREAK_7_BONUS",
          reward_granted: 25,
          capped: false,
        },
      },
      quests: mapped.quests,
      currentStreak: mapped.currentStreak,
      targetStreak: mapped.targetStreak,
      domLuaCap: mapped.domLuaCap,
    });

    expect(claimedDay7.currentStreak).toBe(7);
    expect(claimedDay7.targetStreak).toBe(7);
    expect(claimedDay7.domLuaBalance).toBe(155);
    expect(claimedDay7.quests.find((q) => q.code === "DAILY_CHECKIN")?.claimedToday).toBe(true);
    expect(claimedDay7.statusMessage).toContain("+10 Đốm Lửa");
    expect(claimedDay7.statusMessage).toContain("+25 Đốm Lửa");
  });
});
