import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  AppState: {
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
  },
  FlatList: "FlatList",
  Image: "Image",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Linking: {
    openURL: vi.fn(async () => undefined),
    openSettings: vi.fn(async () => undefined),
  },
  Modal: "Modal",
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
  },
  Switch: "Switch",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
  useColorScheme: () => "light",
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
}));

vi.mock("react-native-svg", () => ({
  default: "Svg",
  Svg: "Svg",
  Circle: "Circle",
  Line: "Line",
  Path: "Path",
  Polygon: "Polygon",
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

vi.mock("@expo-google-fonts/be-vietnam-pro", () => ({
  BeVietnamPro_400Regular: "BeVietnamPro_400Regular",
  BeVietnamPro_600SemiBold: "BeVietnamPro_600SemiBold",
}));

vi.mock("@expo-google-fonts/lora", () => ({
  Lora_400Regular: "Lora_400Regular",
  Lora_700Bold: "Lora_700Bold",
}));

vi.mock("expo-font", () => ({
  useFonts: () => [true, null],
}));

vi.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: vi.fn(async () => undefined),
  hideAsync: vi.fn(async () => undefined),
}));

vi.mock("expo-status-bar", () => ({
  StatusBar: "StatusBar",
}));

vi.mock("expo-router", () => ({
  Stack: "Stack",
  useLocalSearchParams: () => ({}),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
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

import { ALLOWED_ANALYTICS_EVENTS, POLICY_VERSIONS } from "@nghe-ke/shared";
import { ANON_ID_STORAGE_KEY, resolvePersistentAnonId } from "../app/_layout";
import {
  buildPreviewBySlugPath,
  normalizeStorySlugParam,
} from "../app/truyen/[slug]";
import {
  makeCommentIdempotencyKey,
  resolveCommentIdempotencyKey,
  validateCommentDraft,
} from "../src/features/comments/CommentComposer";
import {
  buildCommentsPath,
  canAccessCommentZone,
  groupTwoLevelComments,
  shouldFetchCommentZone,
} from "../src/features/comments/TwoTierComments";
import {
  buildFeedRequestPath,
  dedupeFeedStories,
  filterProvincesOffline,
  findNearestProvince,
} from "../src/features/feed/FeedScreen";
import { getFeedStoryPreviewText } from "../src/features/feed/StoryFeedCard";
import {
  getReasonsForTarget,
  isUrgentReportReason,
  REPORT_REASONS,
  shouldAutoHideReportedStory,
} from "../src/features/safety/ReportSheet";
import { canConfirmAccountDeletion } from "../src/features/settings/DeleteAccountScreen";
import {
  buildPrivacyConsentPayload,
  buildUnblockUserPath,
  removeUnblockedUser,
} from "../src/features/settings/PrivacySettingsScreen";
import {
  REFERRAL_CODE_MAX_LENGTH,
  validateReferralCodeInput,
} from "../src/features/share/ReferralInviteCard";
import {
  buildStoryShareMessage,
  buildStoryShareUrl,
} from "../src/features/share/ShareCardModal";
import { computeOptimisticBookmark } from "../src/features/social/BookmarkButton";
import { computeOptimisticFollow } from "../src/features/social/FollowButton";
import { computeOptimisticReaction } from "../src/features/social/ReactionBar";
import {
  ANALYTICS_EVENT_NAMES,
  ANALYTICS_MAX_BATCH_SIZE,
  ANALYTICS_MAX_QUEUE_SIZE,
  createAnalyticsQueue,
  createApiAnalyticsTransport,
  sanitizeAnalyticsProps,
} from "../src/lib/analytics-queue";
import { createAuthStore } from "../src/lib/auth-store";
import {
  createMemoryKeyValueStore,
  createStorage,
} from "../src/lib/key-value-storage";
import { createMemorySecureTokenStorage } from "../src/lib/secure-storage";
import {
  createMobileSentryConfig,
  scrubMobileSentryEvent,
} from "../src/lib/sentry";
import { UUID_V4_PATTERN } from "../src/lib/uuid";

const MOBILE_ROOT = fileURLToPath(new URL("..", import.meta.url));

const NEW_SCREEN_AND_LIB_FILES = [
  "app/_layout.tsx",
  "app/(tabs)/profile.tsx",
  "src/features/profile/ProfileScreen.tsx",
  "src/features/auth/ConsentCheckbox.tsx",
  "src/features/feed/StoryFeedCard.tsx",
  "src/features/feed/FeedScreen.tsx",
  "app/(tabs)/feed.tsx",
  "app/(tabs)/pocket.tsx",
  "app/(tabs)/compose.tsx",
  "app/story/[id].tsx",
  "src/features/story/ReaderScreen.tsx",
  "src/features/social/ReactionBar.tsx",
  "src/features/social/FollowButton.tsx",
  "src/features/social/BookmarkButton.tsx",
  "src/features/comments/CommentComposer.tsx",
  "src/features/comments/TwoTierComments.tsx",
  "src/features/safety/ReportSheet.tsx",
  "src/features/safety/BlockConfirmDialog.tsx",
  "src/features/share/ShareCardModal.tsx",
  "src/features/share/ReferralInviteCard.tsx",
  "src/features/settings/PrivacySettingsScreen.tsx",
  "src/features/settings/DeleteAccountScreen.tsx",
  "src/lib/analytics-queue.ts",
  "src/lib/sentry.ts",
  "app/truyen/[slug].tsx",
] as const;

describe("@nghe-ke/mobile — Bảng tin 3 luồng & suy tỉnh offline (S5-01)", () => {
  it("findNearestProvince suy đúng mã tỉnh từ tọa độ Hà Nội ('01'), Đà Nẵng ('48'), TP.HCM ('79')", () => {
    // Khu vực Hồ Hoàn Kiếm, Hà Nội
    expect(findNearestProvince(21.0285, 105.8542).code).toBe("01");
    // Khu vực Cầu Rồng, Đà Nẵng
    expect(findNearestProvince(16.061, 108.227).code).toBe("48");
    // Khu vực Bến Thành, TP. Hồ Chí Minh
    expect(findNearestProvince(10.7725, 106.698).code).toBe("79");
  });

  it("findNearestProvince hỗ trợ danh sách tâm phường/xã cục bộ để suy chính xác mã tỉnh", () => {
    const sampleWards = [
      { code: "20194", provinceCode: "48", lat: 15.8801, lng: 108.338 }, // Hội An → TP. Đà Nẵng (sau sáp nhập 34 tỉnh)
      { code: "00001", provinceCode: "01", lat: 21.0285, lng: 105.8542 },
    ];
    expect(findNearestProvince(15.881, 108.337, sampleWards).code).toBe("48");
  });

  it("dedupeFeedStories loại sạch truyện trùng id khi nối trang cursor và giữ nguyên thứ tự", () => {
    const page1 = [
      { id: "s1", title: "Truyện 1" },
      { id: "s2", title: "Truyện 2" },
      { id: "s3", title: "Truyện 3" },
    ];
    const page2 = [
      { id: "s2", title: "Truyện 2 (lặp do trending_score đổi)" },
      { id: "s4", title: "Truyện 4" },
      { id: "s4", title: "Truyện 4 (lặp nội trang)" },
      { id: "s5", title: "Truyện 5" },
    ];

    const merged = dedupeFeedStories(page1, page2);
    expect(merged.map((s) => s.id)).toEqual(["s1", "s2", "s3", "s4", "s5"]);
    expect(merged[1]?.title).toBe("Truyện 2");
  });

  it("buildFeedRequestPath gửi province_code cho tab nearby và không bao giờ gắn lat/lng", () => {
    const nearbyPath = buildFeedRequestPath({
      tab: "nearby",
      provinceCode: "48",
      cursor: "cur_123",
    });
    expect(nearbyPath).toContain("tab=nearby");
    expect(nearbyPath).toContain("province_code=48");
    expect(nearbyPath).toContain("cursor=cur_123");
    expect(nearbyPath).not.toContain("lat");
    expect(nearbyPath).not.toContain("lng");

    const trendingPath = buildFeedRequestPath({ tab: "trending" });
    expect(trendingPath).toContain("tab=trending");
    expect(trendingPath).not.toContain("province_code");

    // Bộ lọc 34 tỉnh offline tìm được cả tên tỉnh cũ trước sáp nhập
    const daNangMatches = filterProvincesOffline("quang nam");
    expect(daNangMatches.some((p) => p.code === "48")).toBe(true);
  });
});

describe("@nghe-ke/mobile — AnalyticsQueue lọc PII & chia lô (S6-04)", () => {
  it("cắt sạch lat, lng, latitude, longitude, phone, email ngay khi track trước khi flush", async () => {
    const sentBatches: unknown[][] = [];
    const queue = createAnalyticsQueue({
      transport: async (events) => {
        sentBatches.push([...events]);
      },
    });

    const recorded = queue.track("scan_nearby", {
      found_count: 3,
      province_code: "01",
      distance_bucket: "in_zone",
      lat: 21.0285,
      lng: 105.8542,
      latitude: 21.0285,
      longitude: 105.8542,
      phone: "0912345678",
      email: "user@example.com",
      nested: {
        lat: 10.77,
        lng: 106.7,
        phone_number: "+84912345678",
        safe_flag: true,
      },
    });

    // Bị cắt sạch ngay trong hàng đợi, không đợi tới lúc flush
    expect(recorded.props).toEqual({
      found_count: 3,
      province_code: "01",
      distance_bucket: "in_zone",
      nested: { safe_flag: true },
    });
    expect(JSON.stringify(queue.getPendingEvents())).not.toMatch(
      /"(?:lat|lng|latitude|longitude|phone|email)"/i,
    );

    const result = await queue.flush();
    expect(result).toEqual({
      sent: 1,
      remaining: 0,
      batches: 1,
      failed: false,
    });
    expect(sentBatches).toHaveLength(1);
    expect(JSON.stringify(sentBatches)).not.toContain("0912345678");
    expect(JSON.stringify(sentBatches)).not.toContain("user@example.com");
    expect(JSON.stringify(sentBatches)).not.toContain("21.0285");

    // Kiểm tra trực tiếp hàm sanitizeAnalyticsProps
    expect(
      sanitizeAnalyticsProps({
        LAT: 16.05,
        Lng: 108.2,
        Email: "a@b.vn",
        Phone: "0988777666",
        province_code: "48",
      }),
    ).toEqual({ province_code: "48" });
  });

  it("chia lô tối đa 50 sự kiện mỗi lần gửi và giữ trần tối đa 200 sự kiện", async () => {
    const batchSizes: number[] = [];
    const queue = createAnalyticsQueue({
      transport: async (events) => {
        batchSizes.push(events.length);
      },
    });

    // Nhét 230 sự kiện → trần hàng đợi chỉ giữ 200 sự kiện mới nhất
    for (let i = 1; i <= 230; i += 1) {
      queue.track("app_open", { seq: i });
    }
    expect(queue.size()).toBe(ANALYTICS_MAX_QUEUE_SIZE);
    expect(queue.getPendingEvents()[0]?.props.seq).toBe(31);

    const res = await queue.flush();
    expect(res).toEqual({
      sent: 200,
      remaining: 0,
      batches: 4,
      failed: false,
    });
    expect(batchSizes).toEqual([
      ANALYTICS_MAX_BATCH_SIZE,
      ANALYTICS_MAX_BATCH_SIZE,
      ANALYTICS_MAX_BATCH_SIZE,
      ANALYTICS_MAX_BATCH_SIZE,
    ]);
  });

  it("khi lỗi mạng xảy ra ở lô thứ 2 thì giữ nguyên các sự kiện chưa gửi và gửi bù thành công ở lần sau", async () => {
    let callCount = 0;
    const deliveredSeqs: number[] = [];

    const queue = createAnalyticsQueue({
      transport: async (events) => {
        callCount += 1;
        if (callCount === 2) {
          throw new TypeError("Network request failed");
        }
        for (const ev of events) {
          deliveredSeqs.push(Number(ev.props.seq));
        }
      },
    });

    for (let i = 1; i <= 75; i += 1) {
      queue.track("preview_viewed", { seq: i, source: "feed" });
    }

    const firstTry = await queue.flush();
    expect(firstTry).toEqual({
      sent: 50,
      remaining: 25,
      batches: 1,
      failed: true,
    });
    expect(queue.size()).toBe(25);

    const retry = await queue.flush();
    expect(retry).toEqual({
      sent: 25,
      remaining: 0,
      batches: 1,
      failed: false,
    });
    expect(queue.size()).toBe(0);
    expect(deliveredSeqs).toHaveLength(75);
    expect(deliveredSeqs[0]).toBe(1);
    expect(deliveredSeqs[74]).toBe(75);
  });

  it("gửi đúng trường anon_id (không dùng anonymous_id), khớp đủ 20 sự kiện docs/13 mục 6, chặn userLat/raw_lat và dọn sạch khi logout()", async () => {
    expect(ANALYTICS_EVENT_NAMES).toEqual(ALLOWED_ANALYTICS_EVENTS);
    expect(ANALYTICS_EVENT_NAMES).toHaveLength(20);

    const auth = createAuthStore({ secureStorage: createMemorySecureTokenStorage() });
    const capturedBodies: unknown[] = [];
    const transport = createApiAnalyticsTransport({
      request: vi.fn(async (_path, options) => {
        capturedBodies.push(options?.body);
        return { accepted: 1, ignored: 0 };
      }) as never,
    });

    const queue = createAnalyticsQueue({
      transport,
      anonId: "anon-device-42",
      authStore: auth,
      registerOnAuthLogout: true,
    });

    const tracked = queue.track("story_unlocked", {
      story_id: "story-1",
      province_code: "48",
      distance_bucket: "in_zone",
      userLat: 15.88,
      userLng: 108.33,
      raw_lat: 15.8801,
      rawSubmittedGeog: "POINT(108.33 15.88)",
      full_body_content: "Toàn văn nhạy cảm",
    });

    expect(tracked.anon_id).toBe("anon-device-42");
    expect("anonymous_id" in tracked).toBe(false);
    expect(tracked.props).toEqual({
      story_id: "story-1",
      province_code: "48",
      distance_bucket: "in_zone",
    });

    await queue.flush();
    expect(capturedBodies).toHaveLength(1);
    const body = capturedBodies[0] as { anon_id?: string; events: Array<Record<string, unknown>> };
    expect(body.anon_id).toBe("anon-device-42");
    expect(body.events[0]?.anon_id).toBe("anon-device-42");
    expect(JSON.stringify(body)).not.toContain("anonymous_id");
    expect(JSON.stringify(body)).not.toContain("userLat");
    expect(JSON.stringify(body)).not.toContain("raw_lat");
    expect(JSON.stringify(body)).not.toContain("rawSubmittedGeog");

    // Sự kiện còn chờ + anon_id phải bị dọn sạch khi đăng xuất
    queue.track("app_open", { screen: "map" });
    expect(queue.size()).toBe(1);
    expect(queue.getAnonId()).toBe("anon-device-42");

    await auth.logout();
    expect(queue.size()).toBe(0);
    expect(queue.getAnonId()).toBeUndefined();
    queue.dispose();
  });

  it("resolvePersistentAnonId sinh và lưu bền vững nk_anon_id trong storage, và _layout.tsx gọi setAnonId TRƯỚC track('app_open')", () => {
    const store = createStorage(createMemoryKeyValueStore());
    expect(ANON_ID_STORAGE_KEY).toBe("nk_anon_id");
    expect(store.getString(ANON_ID_STORAGE_KEY)).toBeUndefined();

    const firstAnonId = resolvePersistentAnonId(store);
    expect(firstAnonId).toMatch(UUID_V4_PATTERN);
    expect(store.getString(ANON_ID_STORAGE_KEY)).toBe(firstAnonId);

    // Lần gọi sau đọc lại đúng nk_anon_id bền vững, không sinh mới
    const secondAnonId = resolvePersistentAnonId(store);
    expect(secondAnonId).toBe(firstAnonId);

    // Gắn anon_id trước khi track('app_open') -> sự kiện khách luôn mang anon_id hợp lệ
    const queue = createAnalyticsQueue();
    queue.setAnonId(secondAnonId);
    const appOpenEvent = queue.track("app_open", {});
    expect(appOpenEvent.anon_id).toBe(firstAnonId);

    // Kiểm tra thứ tự gọi trong apps/mobile/app/_layout.tsx
    const layoutSource = readFileSync(resolve(MOBILE_ROOT, "app/_layout.tsx"), "utf8");
    const setAnonIdx = layoutSource.indexOf("analyticsQueue.setAnonId(");
    const trackAppOpenIdx = layoutSource.indexOf('analyticsQueue.track("app_open"');
    expect(setAnonIdx).toBeGreaterThan(-1);
    expect(trackAppOpenIdx).toBeGreaterThan(setAnonIdx);
  });
});

describe("@nghe-ke/mobile — Sentry PII Scrubber (S6-05)", () => {
  it("scrubMobileSentryEvent xóa sạch header xác thực, thân yêu cầu, phone, email, lat, lng và token", () => {
    const rawEvent = {
      message:
        "Request failed for user@ngheke.vn phone 0912 345 678 with Bearer secret.jwt.token",
      request: {
        url: "https://api.ngheke.vn/api/v1/unlocks/gps?token=abc123&lat=21.0285&lng=105.8542",
        method: "POST",
        headers: {
          Authorization: "Bearer super-secret-access-token",
          Cookie: "session=xyz",
          "X-Worker-Secret-Key": "64-char-secret",
          "Content-Type": "application/json",
        },
        cookies: { sid: "secret-cookie" },
        data: { lat: 21.0285, lng: 105.8542, phone: "0912345678" },
      },
      user: {
        id: "user-uuid-123",
        email: "hidden@example.com",
        phone: "+84912345678",
        ip_address: "203.113.10.2",
      },
      extra: {
        lat: 21.02,
        lng: 105.85,
        refresh_token: "rt-secret",
        screen: "FeedScreen",
      },
      breadcrumbs: [
        {
          category: "http",
          message: "Called with token=my-secret-token and phone=0987654321",
          data: {
            latitude: 10.77,
            longitude: 106.7,
            status_code: 500,
          },
        },
      ],
      exception: {
        values: [
          {
            type: "ApiError",
            value: "Auth failed Bearer eyJhbGciOiJIUzI1NiJ9 for test@domain.vn",
          },
        ],
      },
    };

    const scrubbed = scrubMobileSentryEvent(rawEvent);
    const serialized = JSON.stringify(scrubbed);

    expect(scrubbed.request?.headers?.Authorization).toBeUndefined();
    expect(scrubbed.request?.headers?.Cookie).toBeUndefined();
    expect(scrubbed.request?.headers?.["X-Worker-Secret-Key"]).toBeUndefined();
    expect(scrubbed.request?.headers?.["Content-Type"]).toBe("application/json");
    expect(scrubbed.request?.data).toBeUndefined();
    expect(scrubbed.request?.cookies).toBeUndefined();

    expect(scrubbed.user?.id).toBe("user-uuid-123");
    expect(scrubbed.user?.email).toBeUndefined();
    expect(scrubbed.user?.phone).toBeUndefined();
    expect(scrubbed.user?.ip_address).toBeUndefined();

    expect(scrubbed.extra).toEqual({ screen: "FeedScreen" });
    expect(scrubbed.breadcrumbs?.[0]?.data).toEqual({ status_code: 500 });

    for (const secret of [
      "super-secret-access-token",
      "secret.jwt.token",
      "eyJhbGciOiJIUzI1NiJ9",
      "rt-secret",
      "my-secret-token",
      "user@ngheke.vn",
      "hidden@example.com",
      "test@domain.vn",
      "0912 345 678",
      "0912345678",
      "0987654321",
      "21.0285",
      "105.8542",
      "203.113.10.2",
      "64-char-secret",
    ]) {
      expect(serialized).not.toContain(secret);
    }

    const config = createMobileSentryConfig({
      dsn: "https://key@sentry.example.com/1",
      environment: "production",
    });
    expect(config.sendDefaultPii).toBe(false);
    expect(config.beforeSend).toBe(scrubMobileSentryEvent);
  });

  it("scrubMobileSentryEvent chặn khóa camelCase/snake_case (userLat, userPhone, rawSubmittedGeog, fullBodyContent), header quản trị/IP và bỏ username trong user", () => {
    const scrubbed = scrubMobileSentryEvent({
      request: {
        url: "https://api.ngheke.vn/api/v1/admin/reports",
        method: "POST",
        headers: {
          "X-Admin-Totp": "654321",
          "X-Admin-Session": "adm-sess-secret",
          "X-Forwarded-For": "203.113.10.5",
          "X-Real-IP": "203.113.10.6",
          "CF-Connecting-IP": "203.113.10.7",
          Accept: "application/json",
        },
      },
      user: {
        id: "user-uuid-999",
        username: "minhanh_secret_handle",
        email: "hidden@ngheke.vn",
      },
      extra: {
        userLat: 21.0285,
        userLng: 105.8542,
        userPhone: "0912345678",
        userEmail: "a@b.vn",
        rawSubmittedGeog: "POINT(105.8542 21.0285)",
        fullBodyContent: "Toàn văn chưa mở khóa không được lộ",
        platform: "android",
      },
    });

    expect(scrubbed.request?.headers).toEqual({ Accept: "application/json" });
    expect(scrubbed.user).toEqual({ id: "user-uuid-999" });
    expect(scrubbed.user?.username).toBeUndefined();
    expect(scrubbed.extra).toEqual({ platform: "android" });

    const serialized = JSON.stringify(scrubbed);
    for (const secret of [
      "654321",
      "adm-sess-secret",
      "203.113.10.5",
      "203.113.10.6",
      "203.113.10.7",
      "minhanh_secret_handle",
      "21.0285",
      "105.8542",
      "0912345678",
      "Toàn văn chưa mở khóa",
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });
});

describe("@nghe-ke/mobile — Bình luận 2 tầng chống lộ kết & luật cứng (S5-03)", () => {
  it("khi isUnlocked === false: chặn tải API & chặn gửi bình luận tầng spoiler, vẫn cho tầng public", () => {
    expect(canAccessCommentZone("public", false)).toBe(true);
    expect(shouldFetchCommentZone("public", false)).toBe(true);

    expect(canAccessCommentZone("spoiler", false)).toBe(false);
    expect(shouldFetchCommentZone("spoiler", false)).toBe(false);

    expect(canAccessCommentZone("spoiler", true)).toBe(true);
    expect(shouldFetchCommentZone("spoiler", true)).toBe(true);

    const blockedDraft = validateCommentDraft({
      body: "Đoạn kết bất ngờ quá!",
      zone: "spoiler",
      isUnlocked: false,
    });
    expect(blockedDraft.canSubmit).toBe(false);
    expect(blockedDraft.lockedReason).toBeTruthy();

    expect(buildCommentsPath("story-1", "public", "c1")).toBe(
      "/stories/story-1/comments?zone=public&cursor=c1",
    );
  });

  it("validateCommentDraft chạy checkCommentHardRules chặn ngay SĐT, liên kết ngoài và từ thô tục", () => {
    const withPhone = validateCommentDraft({
      body: "Ai muốn biết thêm gọi số 0912 345 678 nhé",
      zone: "public",
      isUnlocked: false,
    });
    expect(withPhone.canSubmit).toBe(false);
    expect(withPhone.issues.some((i) => i.rule === "PHONE_NUMBER")).toBe(true);

    const withLink = validateCommentDraft({
      body: "Xem bản đầy đủ tại https://spam.example.com/truyen",
      zone: "public",
      isUnlocked: false,
    });
    expect(withLink.canSubmit).toBe(false);
    expect(withLink.issues.some((i) => i.rule === "EXTERNAL_URL")).toBe(true);

    const withProfanity = validateCommentDraft({
      body: "Truyện như cái đồ ngu vcl",
      zone: "public",
      isUnlocked: false,
    });
    expect(withProfanity.canSubmit).toBe(false);
    expect(withProfanity.issues.some((i) => i.rule === "COMMENT_ABUSE")).toBe(
      true,
    );

    const cleanPublic = validateCommentDraft({
      body: "Giọng kể rất ấm áp, đọc mà nhớ mùi hoa sữa phố cũ quá!",
      zone: "public",
      isUnlocked: false,
    });
    expect(cleanPublic.canSubmit).toBe(true);
    expect(cleanPublic.issues).toHaveLength(0);

    const cleanSpoiler = validateCommentDraft({
      body: "Chi tiết lá thư ở cuối truyện thật sự khiến mình lặng người.",
      zone: "spoiler",
      isUnlocked: true,
    });
    expect(cleanSpoiler.canSubmit).toBe(true);
  });

  it("groupTwoLevelComments gom đúng cây 2 cấp bình luận cha và trả lời", () => {
    const threads = groupTwoLevelComments([
      {
        id: "c1",
        story_id: "s1",
        parent_id: null,
        body: "Hay quá",
        is_spoiler_zone: false,
        created_at: "2026-11-24T01:00:00.000Z",
        author: { id: "u1", username: "a", display_name: "An" },
      },
      {
        id: "c2",
        story_id: "s1",
        parent_id: "c1",
        body: "Mình cũng thấy vậy",
        is_spoiler_zone: false,
        created_at: "2026-11-24T01:05:00.000Z",
        author: { id: "u2", username: "b", display_name: "Bình" },
      },
    ]);

    expect(threads).toHaveLength(1);
    expect(threads[0]?.root.id).toBe("c1");
    expect(threads[0]?.replies.map((r) => r.id)).toEqual(["c2"]);
  });

  it("CommentComposer sinh UUID v4 chuẩn cho Idempotency-Key, giữ nguyên khi retry và đổi khi nội dung đổi hoặc gửi xong", () => {
    const firstKey = makeCommentIdempotencyKey();
    expect(firstKey).toMatch(UUID_V4_PATTERN);

    const attempt1 = resolveCommentIdempotencyKey(null, {
      storyId: "story-1",
      zone: "public",
      parentId: null,
      trimmedBody: "Truyện rất xúc động!",
    });
    expect(attempt1.key).toMatch(UUID_V4_PATTERN);

    // Retry cùng bình luận phải giữ NGUYÊN UUID v4 cũ
    const retrySame = resolveCommentIdempotencyKey(attempt1, {
      storyId: "story-1",
      zone: "public",
      parentId: null,
      trimmedBody: "Truyện rất xúc động!",
    });
    expect(retrySame.key).toBe(attempt1.key);

    // Đổi nội dung hoặc reset sau khi gửi xong sẽ sinh UUID v4 mới
    const edited = resolveCommentIdempotencyKey(attempt1, {
      storyId: "story-1",
      zone: "public",
      parentId: null,
      trimmedBody: "Truyện rất xúc động và sâu lắng!",
    });
    expect(edited.key).toMatch(UUID_V4_PATTERN);
    expect(edited.key).not.toBe(attempt1.key);

    const afterSuccess = resolveCommentIdempotencyKey(null, {
      storyId: "story-1",
      zone: "public",
      parentId: null,
      trimmedBody: "Truyện rất xúc động!",
    });
    expect(afterSuccess.key).toMatch(UUID_V4_PATTERN);
    expect(afterSuccess.key).not.toBe(attempt1.key);
  });
});

describe("@nghe-ke/mobile — Tương tác lạc quan, Báo cáo, Chia sẻ & Xóa tài khoản (S5-02, S5-04, S5-06, S6-02, S6-03)", () => {
  it("biểu cảm, theo dõi và lưu truyện tính đúng trạng thái lạc quan", () => {
    expect(computeOptimisticReaction(null, 5, "CAPTIVATING")).toEqual({
      nextReaction: "CAPTIVATING",
      nextCount: 6,
      method: "PUT",
    });
    // Đổi biểu cảm giữ nguyên tổng số đếm
    expect(computeOptimisticReaction("CAPTIVATING", 6, "CHILLING")).toEqual({
      nextReaction: "CHILLING",
      nextCount: 6,
      method: "PUT",
    });
    // Bấm lại chính biểu cảm đang chọn để gỡ
    expect(computeOptimisticReaction("CHILLING", 6, "CHILLING")).toEqual({
      nextReaction: null,
      nextCount: 5,
      method: "DELETE",
    });

    expect(computeOptimisticFollow(false)).toEqual({
      nextFollowing: true,
      method: "PUT",
    });
    expect(computeOptimisticFollow(true)).toEqual({
      nextFollowing: false,
      method: "DELETE",
    });
    expect(computeOptimisticBookmark(false)).toEqual({
      nextBookmarked: true,
      method: "PUT",
    });
  });

  it("ReportSheet đặt lý do khẩn ABOUT_ME_OR_MY_PLACE ở ngay đầu danh sách và chỉ tự tạm ẩn khi API trả story_auto_hidden === true", () => {
    expect(REPORT_REASONS[0]?.code).toBe("ABOUT_ME_OR_MY_PLACE");
    expect(isUrgentReportReason("ABOUT_ME_OR_MY_PLACE")).toBe(true);
    expect(isUrgentReportReason("SPAM")).toBe(false);
    expect(getReasonsForTarget("STORY")[0]?.code).toBe("ABOUT_ME_OR_MY_PLACE");

    expect(shouldAutoHideReportedStory({ story_auto_hidden: true })).toBe(true);
    expect(shouldAutoHideReportedStory({ story_auto_hidden: false })).toBe(false);
    expect(shouldAutoHideReportedStory(undefined)).toBe(false);

    expect(
      getFeedStoryPreviewText({
        hook_preview_content: "Đoạn đọc thử từ API GET /feed",
        hook_preview: "Dự phòng",
      }),
    ).toBe("Đoạn đọc thử từ API GET /feed");
    expect(getFeedStoryPreviewText({ hook_preview: "Dự phòng" })).toBe("Dự phòng");
  });

  it("PrivacySettingsScreen ánh xạ đúng user_id cho GET /me/blocks → DELETE /blocks/:userId và gửi POLICY_VERSIONS[consentType]", () => {
    const blocked = [
      {
        user_id: "22222222-2222-4222-8222-222222222222",
        username: "nguoi_bi_chan",
        display_name: "Người Bị Chặn",
        avatar_url: null,
        blocked_at: "2026-11-24T08:00:00.000Z",
      },
      {
        user_id: "33333333-3333-4333-8333-333333333333",
        username: "nguoi_khac",
        display_name: "Người Khác",
        avatar_url: null,
        blocked_at: "2026-11-24T08:10:00.000Z",
      },
    ] as const;

    const deletePath = buildUnblockUserPath(blocked[0]);
    expect(deletePath).toBe("/blocks/22222222-2222-4222-8222-222222222222");
    expect(deletePath).not.toContain("undefined");

    const remaining = removeUnblockedUser(blocked, blocked[0].user_id);
    expect(remaining.map((u) => u.user_id)).toEqual([blocked[1].user_id]);

    expect(buildPrivacyConsentPayload("LOCATION", true)).toEqual({
      consent_type: "LOCATION",
      policy_version: POLICY_VERSIONS.LOCATION,
      granted: true,
    });
    expect(buildPrivacyConsentPayload("PUSH", false)).toEqual({
      consent_type: "PUSH",
      policy_version: POLICY_VERSIONS.PUSH,
      granted: false,
    });
  });

  it("ShareCardModal, ReferralInviteCard và deep link /truyen/[slug] tạo đúng đường dẫn và kiểm mã mời", () => {
    expect(buildStoryShareUrl("chuyen-pho-co-abc123")).toBe(
      "https://ngheke.vn/truyen/chuyen-pho-co-abc123",
    );
    const msg = buildStoryShareMessage({
      id: "id-1",
      slug: "chuyen-pho-co-abc123",
      title: "Đêm trà phố cổ",
      place_label: "Phố Hàng Đào",
      ward_display_name: "Phường Hoàn Kiếm",
      province_name: "Hà Nội",
      hook_preview: "Đêm ấy sương xuống sớm hơn mọi khi...",
    });
    expect(msg).toContain("https://ngheke.vn/truyen/chuyen-pho-co-abc123");

    expect(REFERRAL_CODE_MAX_LENGTH).toBe(12);
    expect(validateReferralCodeInput("ABCDEFGHIJKLM", "NGHEKE42").isValid).toBe(
      false,
    );
    expect(validateReferralCodeInput("ABCDEFGHIJKL", "NGHEKE42").isValid).toBe(
      true,
    );
    expect(validateReferralCodeInput("ngheke42", "NGHEKE42").isValid).toBe(
      false,
    );
    expect(validateReferralCodeInput("banbe99", "NGHEKE42")).toEqual({
      normalizedCode: "BANBE99",
      isValid: true,
      error: null,
    });

    expect(normalizeStorySlugParam("chuyen-cu-123")).toBe("chuyen-cu-123");
    expect(normalizeStorySlugParam(["chuyen-cu-123"])).toBe("chuyen-cu-123");
    expect(normalizeStorySlugParam("   ")).toBeNull();
    expect(buildPreviewBySlugPath("chuyen-cu-123")).toBe(
      "/stories/chuyen-cu-123/preview",
    );
  });

  it("DeleteAccountScreen chỉ bật nút Xóa khi đã chọn remove/anonymize và nhập khớp confirm_username (không phân biệt hoa thường)", () => {
    expect(
      canConfirmAccountDeletion({
        username: "minhanh_01",
        confirmInput: "minhanh_01",
        storiesMode: null,
      }),
    ).toBe(false);

    expect(
      canConfirmAccountDeletion({
        username: "minhanh_01",
        confirmInput: "minhanh_02",
        storiesMode: "remove",
      }),
    ).toBe(false);

    expect(
      canConfirmAccountDeletion({
        username: "minhanh_01",
        confirmInput: "  MINHANH_01 ",
        storiesMode: "remove",
      }),
    ).toBe(true);

    expect(
      canConfirmAccountDeletion({
        username: "minhanh_01",
        confirmInput: "MinhAnh_01",
        storiesMode: "anonymize",
      }),
    ).toBe(true);

    expect(
      canConfirmAccountDeletion({
        username: "minhanh_01",
        confirmInput: "minhanh_01",
        storiesMode: "anonymize",
        isSubmitting: true,
      }),
    ).toBe(false);
  });

  it("ProfileScreen và tab Hồ sơ có lối vào Quyền riêng tư & Xóa tài khoản nối sang PrivacySettingsScreen → DeleteAccountScreen (Apple 5.1.1)", () => {
    const profileScreenSrc = readFileSync(
      resolve(MOBILE_ROOT, "src/features/profile/ProfileScreen.tsx"),
      "utf8",
    );
    const profileTabSrc = readFileSync(
      resolve(MOBILE_ROOT, "app/(tabs)/profile.tsx"),
      "utf8",
    );

    expect(profileScreenSrc).toContain("Quyền riêng tư &amp; Xóa tài khoản");
    expect(profileScreenSrc).toContain("onOpenPrivacySettings");
    expect(profileTabSrc).toContain("PrivacySettingsScreen");
    expect(profileTabSrc).toContain("DeleteAccountScreen");
    expect(profileTabSrc).toContain("onOpenPrivacySettings");
    expect(profileTabSrc).toContain("onOpenDeleteAccount");
  });
});

describe("@nghe-ke/mobile — Ràng buộc Phase 1A, 34 tỉnh/thành & React Native 0.88.1 trên toàn bộ màn hình mới", () => {
  it("không chứa chuỗi cấm Phase 1A (Xu Vàng, VIP, Ngọc Kể), địa giới cũ (63 tỉnh, quận/huyện) hay lỗi tương thích RN 0.88.1", () => {
    const bannedCopy = [
      "Xu Vàng",
      "VIP",
      "Ngọc Kể",
      "63 tỉnh",
      "quận/huyện",
      "Quận/Huyện",
      "quảng cáo",
      "Quảng cáo",
    ];
    const forbiddenDbPkg = ["@nghe-ke", "db"].join("/");
    const bannedCodePatterns = [
      forbiddenDbPkg,
      "StyleSheet.absoluteFillObject",
      "allowFontScaling={false}",
      "fontWeight",
    ];

    for (const relPath of NEW_SCREEN_AND_LIB_FILES) {
      const fullPath = resolve(MOBILE_ROOT, relPath);
      const source = readFileSync(fullPath, "utf8");

      for (const banned of bannedCopy) {
        expect(source, `${relPath} chứa chuỗi cấm "${banned}"`).not.toContain(
          banned,
        );
      }

      for (const pattern of bannedCodePatterns) {
        expect(
          source,
          `${relPath} chứa mẫu không tương thích "${pattern}"`,
        ).not.toContain(pattern);
      }
    }
  });
});
