import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUSINESS_RULES,
  cutStoryPreview,
  haversineDistanceM,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  Animated: {
    Value: class MockValue {
      setValue() {}
      interpolate() {
        return 1;
      }
    },
    View: "Animated.View",
    timing: () => ({ start: (cb?: () => void) => cb?.() }),
    sequence: () => ({ start: (cb?: () => void) => cb?.() }),
    loop: () => ({ start: () => undefined, stop: () => undefined }),
  },
  PanResponder: {
    create: () => ({ panHandlers: {} }),
  },
  Platform: { OS: "android" },
  Pressable: "Pressable",
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
  Text: "Text",
  View: "View",
}));

vi.mock("react-native-svg", () => ({
  default: "Svg",
  Svg: "Svg",
  G: "G",
  Path: "Path",
  Circle: "Circle",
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

import {
  canvasToLngLat,
  computeMapViewportTransform,
  lngLatToCanvas,
  lngLatToMercator,
  mercatorToLngLat,
  NEIGHBOR_PATHS,
  PROVINCE_CARTOGRAPHY,
  SOVEREIGNTY_ANCHORS,
} from "../src/features/map/cartography/vietnam-cartography";
import { clamp2DMapZoom, MAP_2D_MAX_ZOOM, MAP_2D_MIN_ZOOM } from "../src/features/map/VietnamGeoMap2D";
import { createApiClient } from "../src/lib/api-client";
import { authStore as sharedAuthStore, createAuthStore } from "../src/lib/auth-store";
import { createMemoryKeyValueStore, createStorage } from "../src/lib/key-value-storage";
import {
  clearRuntimeApiUrl,
  getEffectiveApiBaseUrl,
  getRuntimeApiUrl,
  setRuntimeApiUrl,
  validateRuntimeApiUrl,
} from "../src/lib/runtime-api-config";
import { createMemorySecureTokenStorage } from "../src/lib/secure-storage";
import {
  applySandboxWalletDelta,
  createSandboxState,
  getSharedSandboxState,
  handleSandboxRequest,
  resetSharedSandboxState,
} from "../src/lib/staging-sandbox";

const MOBILE_ROOT = fileURLToPath(new URL("..", import.meta.url));

function makeWords(count: number, word = "ký-ức"): string {
  return Array.from({ length: count }, () => word).join(" ");
}

describe("M6 §6.2 — Bản đồ địa lý 2D Việt Nam (vietnam-cartography & VietnamGeoMap2D)", () => {
  it("đủ đúng 34 tỉnh/thành, Hoàng Sa & Trường Sa, phép chiếu Mercator khứ hồi chính xác và sạch nhãn tranh chấp nước ngoài", () => {
    expect(PROVINCE_CARTOGRAPHY).toHaveLength(34);
    expect(VIETNAM_PROVINCES).toHaveLength(34);

    const expectedCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
    const cartographyCodes = new Set(PROVINCE_CARTOGRAPHY.map((p) => p.code));
    expect(cartographyCodes).toEqual(expectedCodes);

    for (const province of PROVINCE_CARTOGRAPHY) {
      expect(province.d.startsWith("M")).toBe(true);
      expect(province.d.length).toBeGreaterThan(10);
    }

    expect(NEIGHBOR_PATHS.length).toBeGreaterThan(0);

    const hoangSa = SOVEREIGNTY_ANCHORS.find((a) => a.id === "hoang-sa");
    const truongSa = SOVEREIGNTY_ANCHORS.find((a) => a.id === "truong-sa");
    expect(hoangSa).toMatchObject({
      nameVi: "Quần đảo Hoàng Sa (Việt Nam)",
      provinceCode: "48",
      lng: 111.6167,
      lat: 16.5333,
    });
    expect(truongSa).toMatchObject({
      nameVi: "Quần đảo Trường Sa (Việt Nam)",
      provinceCode: "56",
      lng: 114.25,
      lat: 9.65,
    });

    for (const [lng, lat] of [
      [105.8542, 21.0285],
      [108.3261, 15.8774],
      [106.7009, 10.7769],
      [111.6167, 16.5333],
      [114.25, 9.65],
    ] as const) {
      const m = lngLatToMercator(lng, lat);
      const backM = mercatorToLngLat(m.x, m.y);
      expect(Math.abs(backM.lng - lng)).toBeLessThan(1e-6);
      expect(Math.abs(backM.lat - lat)).toBeLessThan(1e-6);

      const c = lngLatToCanvas(lng, lat);
      const backC = canvasToLngLat(c.x, c.y);
      expect(Math.abs(backC.lng - lng)).toBeLessThan(1e-6);
      expect(Math.abs(backC.lat - lat)).toBeLessThan(1e-6);
    }

    const transform = computeMapViewportTransform({
      centerLng: 108.2,
      centerLat: 16.0,
      zoom: 5.2,
      width: 390,
      height: 844,
    });
    const centerScreen = transform.lngLatToScreen(108.2, 16.0);
    expect(Math.abs(centerScreen.x - 195)).toBeLessThan(0.01);
    expect(Math.abs(centerScreen.y - 422)).toBeLessThan(0.01);
    const roundtripGeo = transform.screenToLngLat(centerScreen.x, centerScreen.y);
    expect(Math.abs(roundtripGeo.lng - 108.2)).toBeLessThan(1e-5);
    expect(Math.abs(roundtripGeo.lat - 16.0)).toBeLessThan(1e-5);

    expect(clamp2DMapZoom(1)).toBe(MAP_2D_MIN_ZOOM);
    expect(clamp2DMapZoom(25)).toBe(MAP_2D_MAX_ZOOM);
    expect(clamp2DMapZoom(Number.NaN)).toBe(5.2);

    const rawCartographyJson = readFileSync(
      join(MOBILE_ROOT, "src/features/map/cartography/vietnam-cartography.json"),
      "utf8",
    );
    const geoMapSrc = readFileSync(
      join(MOBILE_ROOT, "src/features/map/VietnamGeoMap2D.tsx"),
      "utf8",
    );
    for (const bannedSeaLabel of [
      "South China Sea",
      "Nine-dash",
      "Sansha",
      "Xisha",
      "Nansha",
      "Paracel",
      "Spratly",
      "Scarborough",
    ]) {
      expect(rawCartographyJson.toLowerCase()).not.toContain(bannedSeaLabel.toLowerCase());
      expect(geoMapSrc.toLowerCase()).not.toContain(bannedSeaLabel.toLowerCase());
    }
  });
});

describe("M6 §6.2 — Sandbox cục bộ, định tuyến ApiClient, nghiệp vụ ví/mở khóa & cấu hình LAN", () => {
  it("khởi tạo 40 Đốm Lửa, trần 300, applySandboxWalletDelta chống trùng & mở khóa từ xa 20đ + đọc thử 20%", async () => {
    const state = createSandboxState();
    expect(state.walletBalance).toBe(BUSINESS_RULES.WELCOME_BONUS_DOM_LUA);
    expect(state.walletBalance).toBe(40);
    expect(state.walletCap).toBe(BUSINESS_RULES.DOM_LUA_BALANCE_CAP);
    expect(state.walletCap).toBe(300);

    const targetStory = state.stories[0];
    if (!targetStory) throw new Error("Expected seeded story");
    expect(targetStory.hookPreview).toBe(cutStoryPreview(targetStory.body).previewText);

    // Chưa mở khóa: GET /stories/:id/full phải chặn 403 STORY_LOCKED
    await expect(
      handleSandboxRequest({
        method: "GET",
        path: `/stories/${targetStory.id}/full`,
        state,
      }),
    ).rejects.toMatchObject({ code: "STORY_LOCKED", httpStatus: 403 });

    // Kiểm tra applySandboxWalletDelta: yêu cầu key, không âm, chống trùng, kẹp trần 300
    expect(() => applySandboxWalletDelta("TEST_CREDIT", 10, "   ", { state })).toThrow();
    expect(() => applySandboxWalletDelta("TEST_DEBIT", -999, "debit-too-much", { state })).toThrow();

    const firstCredit = applySandboxWalletDelta("QUEST_REWARD", 280, "cap-key-1", { state });
    expect(firstCredit.balance).toBe(300);
    expect(firstCredit.appliedDelta).toBe(260);
    expect(firstCredit.capped).toBe(true);
    expect(firstCredit.idempotent).toBe(false);

    const dupCredit = applySandboxWalletDelta("QUEST_REWARD", 280, "cap-key-1", { state });
    expect(dupCredit.idempotent).toBe(true);
    expect(dupCredit.balance).toBe(300);

    // Reset về ví 40đ cho kiểm tra mở từ xa 20đ
    const freshState = createSandboxState();
    const remoteRes = (await handleSandboxRequest({
      method: "POST",
      path: "/unlocks/remote",
      body: { story_id: targetStory.id },
      idempotencyKey: "remote-unlock-1",
      state: freshState,
    })) as { unlock_method: string; balance: number; already_unlocked: boolean };

    expect(remoteRes.unlock_method).toBe("DOM_LUA");
    expect(remoteRes.already_unlocked).toBe(false);
    expect(remoteRes.balance).toBe(40 - BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA);
    expect(remoteRes.balance).toBe(20);

    // Gọi lại cùng idempotencyKey không trừ thêm tiền
    const dupRemote = (await handleSandboxRequest({
      method: "POST",
      path: "/unlocks/remote",
      body: { story_id: targetStory.id },
      idempotencyKey: "remote-unlock-1",
      state: freshState,
    })) as { balance: number };
    expect(dupRemote.balance).toBe(20);

    // Sau khi mở khóa: GET /stories/:id/full trả toàn văn
    const fullRes = (await handleSandboxRequest({
      method: "GET",
      path: `/stories/${targetStory.id}/full`,
      state: freshState,
    })) as { id: string; body: string };
    expect(fullRes.id).toBe(targetStory.id);
    expect(fullRes.body).toBe(targetStory.body);
  });

  it("GPS unlock sandbox kiểm tra accuracy_m <= 100, isFixFresh <= 15s, bán kính + 30m và hạn mức 30/ngày", async () => {
    const state = createSandboxState();
    const story = state.stories[0];
    if (!story) throw new Error("Expected seeded story");
    const now = new Date("2026-12-26T06:00:00.000Z");
    const nowMs = now.getTime();

    // Sai số > 100m -> từ chối
    await expect(
      handleSandboxRequest({
        method: "POST",
        path: "/unlocks/gps",
        body: { story_id: story.id, lat: story.lat, lng: story.lng, accuracy_m: 101, timestampMs: nowMs },
        idempotencyKey: "gps-bad-acc",
        state,
        now: () => now,
      }),
    ).rejects.toMatchObject({ code: "GPS_ACCURACY_TOO_LOW", httpStatus: 422 });

    // Fix cũ > 15s -> từ chối
    await expect(
      handleSandboxRequest({
        method: "POST",
        path: "/unlocks/gps",
        body: {
          story_id: story.id,
          lat: story.lat,
          lng: story.lng,
          accuracy_m: 15,
          timestampMs: nowMs - 20_000,
        },
        idempotencyKey: "gps-stale",
        state,
        now: () => now,
      }),
    ).rejects.toMatchObject({ code: "LOCATION_NOT_TRUSTED", httpStatus: 409 });

    // Ngoài vùng (unlockRadiusM + 30m) -> OUT_OF_RANGE
    const farLat = story.lat + 0.005; // ~555m > 100 + 30m
    await expect(
      handleSandboxRequest({
        method: "POST",
        path: "/unlocks/gps",
        body: { story_id: story.id, lat: farLat, lng: story.lng, accuracy_m: 15, timestampMs: nowMs },
        idempotencyKey: "gps-far",
        state,
        now: () => now,
      }),
    ).rejects.toMatchObject({ code: "OUT_OF_RANGE", httpStatus: 409 });

    // Trong biên (ví dụ cách ~115m <= 100 + 30 = 130m) -> thành công 0đ & đóng dấu hộ chiếu
    const edgeLat = story.lat + 0.00103; // ~114.5m
    const dist = haversineDistanceM(edgeLat, story.lng, story.lat, story.lng);
    expect(dist).toBeGreaterThan(story.unlockRadiusM);
    expect(dist).toBeLessThanOrEqual(story.unlockRadiusM + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M);

    const okGps = (await handleSandboxRequest({
      method: "POST",
      path: "/unlocks/gps",
      body: { story_id: story.id, lat: edgeLat, lng: story.lng, accuracy_m: 15, timestampMs: nowMs },
      idempotencyKey: "gps-edge-ok",
      state,
      now: () => now,
    })) as { unlock_method: string; stamp_label: string | null };
    expect(okGps.unlock_method).toBe("GPS_DIRECT");
    expect(okGps.stamp_label).toContain(story.wardDisplayName);

    // Đủ 30 lượt mở thực địa trong ngày -> lượt thứ 31 bị chặn DAILY_LIMIT_REACHED
    const limitState = createSandboxState();
    const vnDay = "2026-12-26";
    for (let i = 0; i < BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT; i += 1) {
      limitState.unlocks.set(`fake-unlock-${i}`, {
        storyId: `fake-unlock-${i}`,
        method: "WALK_BY_POCKET",
        stampLabel: "Thực địa",
        unlockedAt: now.toISOString(),
        vnDate: vnDay,
      });
    }
    await expect(
      handleSandboxRequest({
        method: "POST",
        path: "/unlocks/gps",
        body: { story_id: story.id, lat: story.lat, lng: story.lng, accuracy_m: 12, timestampMs: nowMs },
        idempotencyKey: "gps-limit-31",
        state: limitState,
        now: () => now,
      }),
    ).rejects.toMatchObject({ code: "DAILY_LIMIT_REACHED", httpStatus: 429 });
  });

  it("ApiClient hỗ trợ guest offline fallback cho /stories/:id/preview & /feed, composer 250..2500 từ + 50m+ fuzzy offset, bình luận/biểu cảm và logout() về guest", async () => {
    const authStore = createAuthStore({
      secureStorage: createMemorySecureTokenStorage(),
      appStorage: createStorage(createMemoryKeyValueStore()),
    });
    const offlineFetch: typeof fetch = vi.fn(async () => {
      throw new TypeError("Network down");
    });

    const client = createApiClient({
      baseUrl: "http://192.168.1.25:4000/api/v1",
      authStore,
      secureStorage: createMemorySecureTokenStorage(),
      fetchImpl: offlineFetch,
      allowGuestOfflineFallback: true,
    });

    // Khách ngoại tuyến vẫn đọc được /feed và /stories/:slug/preview
    const feedRes = await client.request<{ items: Array<{ slug: string }> }>("/feed?tab=trending", {
      auth: false,
    });
    expect(feedRes.items.length).toBeGreaterThan(3);
    const firstFeedItem = feedRes.items[0];
    if (!firstFeedItem) throw new Error("Expected feed item");

    const previewRes = await client.request<{ slug: string; hook_preview: string }>(
      `/stories/${firstFeedItem.slug}/preview`,
      { auth: false },
    );
    expect(previewRes.slug).toBe(firstFeedItem.slug);
    expect(previewRes.hook_preview.length).toBeGreaterThan(40);

    // Chuyển sang sandbox session để kiểm tra soạn thảo, bình luận <= 1000 ký tự, biểu cảm & đăng xuất
    await authStore.setSandboxSession();
    expect(authStore.getSessionMode()).toBe("sandbox");

    const rawLat = 21.0285;
    const rawLng = 105.8542;
    await expect(
      client.request("/stories", {
        method: "POST",
        idempotencyKey: "story-too-short",
        body: {
          title: "Truyện quá ngắn để đăng",
          category: "STREET_LIFE",
          originDeclaration: "INSPIRED_FICTION",
          locationType: "FUZZY_ZONE",
          isWardUrban: true,
          lat: rawLat,
          lng: rawLng,
          provinceCode: "01",
          wardDisplayName: "Phường Hoàn Kiếm",
          placeLabel: "Khu vực Hồ Gươm",
          bodyContent: makeWords(50),
          composeSeconds: 30,
          pasteRatio: 0,
        },
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED", httpStatus: 422 });

    const createdStory = await client.request<{
      id: string;
      slug: string;
      lat: number;
      lng: number;
      applied_offset_m: number;
    }>("/stories", {
      method: "POST",
      idempotencyKey: "story-valid-1",
      body: {
        title: "Ánh đèn vàng trước cổng Ô Quan Chưởng mùa đông",
        category: "CULTURE_HISTORY",
        originDeclaration: "REAL_HISTORICAL",
        sourceNote: "Tư liệu lưu trữ Thăng Long – Hà Nội",
        locationType: "FUZZY_ZONE",
        isWardUrban: true,
        lat: rawLat,
        lng: rawLng,
        provinceCode: "01",
        wardDisplayName: "Phường Hoàn Kiếm",
        placeLabel: "Khu vực Ô Quan Chưởng",
        bodyContent: makeWords(260),
        composeSeconds: 120,
        pasteRatio: 0,
      },
    });
    expect(createdStory.applied_offset_m).toBeGreaterThanOrEqual(BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M);
    expect(haversineDistanceM(rawLat, rawLng, createdStory.lat, createdStory.lng)).toBeGreaterThanOrEqual(
      BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M - 1,
    );

    // Biểu cảm (PUT -> DELETE)
    const reacted = await client.request<{ reaction_type: string | null; reaction_count: number }>(
      `/stories/${createdStory.id}/reaction`,
      { method: "PUT", body: { reaction_type: "CAPTIVATING" } },
    );
    expect(reacted.reaction_type).toBe("CAPTIVATING");
    expect(reacted.reaction_count).toBe(1);

    const unreacted = await client.request<{ reaction_type: string | null; reaction_count: number }>(
      `/stories/${createdStory.id}/reaction`,
      { method: "DELETE" },
    );
    expect(unreacted.reaction_type).toBeNull();
    expect(unreacted.reaction_count).toBe(0);

    // Bình luận: chặn > 1000 ký tự, cho phép <= 1000 ký tự
    await expect(
      client.request(`/stories/${createdStory.id}/comments`, {
        method: "POST",
        idempotencyKey: "cmt-too-long",
        body: {
          body: "a".repeat(BUSINESS_RULES.COMMENT_MAX_CHARS + 1),
          is_spoiler_zone: false,
        },
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED", httpStatus: 422 });

    const createdCmt = await client.request<{ id: string; body: string }>(
      `/stories/${createdStory.id}/comments`,
      {
        method: "POST",
        idempotencyKey: "cmt-valid-1",
        body: {
          body: "Câu chuyện gợi lại ký ức Hà Nội rất chân thật.",
          is_spoiler_zone: false,
        },
      },
    );
    expect(createdCmt.body).toContain("Hà Nội");

    const listedCmts = await client.request<{ items: Array<{ id: string }> }>(
      `/stories/${createdStory.id}/comments?zone=public`,
    );
    expect(listedCmts.items.some((c) => c.id === createdCmt.id)).toBe(true);

    // logout() đưa sessionMode về "guest"
    await authStore.logout();
    expect(authStore.getSessionMode()).toBe("guest");
    expect(authStore.getState().status).toBe("guest");
    expect(authStore.getState().user).toBeNull();
  });

  it("runtime-api-config cho phép ghi đè http:// LAN ở non-prod, lưu trữ bền vững và từ chối URL sai định dạng", () => {
    const store = createStorage(createMemoryKeyValueStore());
    expect(getRuntimeApiUrl(store)).toBeNull();
    expect(getEffectiveApiBaseUrl(store)).toBe("https://api.staging.ngheke.vn/api/v1");

    expect(validateRuntimeApiUrl("ftp://192.168.1.25:4000/api/v1").ok).toBe(false);
    expect(validateRuntimeApiUrl("http://192.168.1.25:4000/api v1").ok).toBe(false);
    expect(validateRuntimeApiUrl("http://192.168.1.25:99999/api/v1").ok).toBe(false);
    expect(validateRuntimeApiUrl("http:///api/v1").ok).toBe(false);
    expect(validateRuntimeApiUrl("https:///api/v1").ok).toBe(false);

    const saved = setRuntimeApiUrl("http://192.168.1.25:4000/api/v1/", store);
    expect(saved).toBe("http://192.168.1.25:4000/api/v1");
    expect(getRuntimeApiUrl(store)).toBe("http://192.168.1.25:4000/api/v1");
    expect(getEffectiveApiBaseUrl(store)).toBe("http://192.168.1.25:4000/api/v1");

    clearRuntimeApiUrl(store);
    expect(getRuntimeApiUrl(store)).toBeNull();
    expect(getEffectiveApiBaseUrl(store)).toBe("https://api.staging.ngheke.vn/api/v1");
  });

  it("Gate 2 — logout() -> setSandboxSession() đặt lại sharedSandboxState về đủ 40 Đốm Lửa (không lệch 40 vs 20)", async () => {
    resetSharedSandboxState();
    await sharedAuthStore.setSandboxSession();
    expect(sharedAuthStore.getSessionMode()).toBe("sandbox");
    expect(sharedAuthStore.getState().user?.wallet.dom_lua_balance).toBe(40);
    expect(getSharedSandboxState().walletBalance).toBe(40);

    const story = getSharedSandboxState().stories[0];
    if (!story) throw new Error("Expected seeded story");

    const remoteRes = (await handleSandboxRequest({
      method: "POST",
      path: "/unlocks/remote",
      body: { story_id: story.id },
      idempotencyKey: "gate2-wallet-desync-check",
    })) as { balance: number };
    expect(remoteRes.balance).toBe(20);
    expect(getSharedSandboxState().walletBalance).toBe(20);

    await sharedAuthStore.logout();
    expect(sharedAuthStore.getSessionMode()).toBe("guest");
    expect(getSharedSandboxState().walletBalance).toBe(40);

    await sharedAuthStore.setSandboxSession();
    expect(sharedAuthStore.getSessionMode()).toBe("sandbox");
    expect(sharedAuthStore.getState().user?.wallet.dom_lua_balance).toBe(40);
    expect(getSharedSandboxState().walletBalance).toBe(40);

    await sharedAuthStore.logout();
  });

  it("Gate 2 — POST /me/referral/apply chấp nhận mã hợp lệ và từ chối mã tự giới thiệu hoặc sai định dạng", async () => {
    const state = createSandboxState();

    // Mã quá ngắn / sai ký tự / tự nhập mã của chính mình -> 422 VALIDATION_FAILED
    for (const invalidCode of ["AB", "BAD CODE!", "TOO_LONG_CODE_123", state.user.referral_code]) {
      await expect(
        handleSandboxRequest({
          method: "POST",
          path: "/me/referral/apply",
          body: { referral_code: invalidCode },
          state,
        }),
      ).rejects.toMatchObject({ code: "VALIDATION_FAILED", httpStatus: 422 });
    }
    expect(state.appliedReferralCode).toBeNull();

    const applied = await handleSandboxRequest({
      method: "POST",
      path: "/me/referral/apply",
      body: { referral_code: "  hanoi2026  " },
      state,
    });
    expect(applied).toEqual({ ok: true });
    expect(state.appliedReferralCode).toBe("HANOI2026");
  });

  it("Gate 2 — route /story/[id], (tabs)/index, pocket và profile nối đúng staging mock GPS, timestampMs và useFocusEffect", () => {
    const storyRouteSrc = readFileSync(join(MOBILE_ROOT, "app/story/[id].tsx"), "utf8");
    expect(storyRouteSrc).toContain("useStagingMockGps");
    expect(storyRouteSrc).toContain("getActiveStagingMockFix");
    expect(storyRouteSrc).toContain("timestampMs: fix.timestampMs");

    const mapTabSrc = readFileSync(join(MOBILE_ROOT, "app/(tabs)/index.tsx"), "utf8");
    expect(mapTabSrc).toContain("getActiveStagingMockFix");
    expect(mapTabSrc).toContain("timestampMs: activeFix.timestampMs");

    const pocketTabSrc = readFileSync(join(MOBILE_ROOT, "app/(tabs)/pocket.tsx"), "utf8");
    expect(pocketTabSrc).toContain("useFocusEffect");

    const profileTabSrc = readFileSync(join(MOBILE_ROOT, "app/(tabs)/profile.tsx"), "utf8");
    expect(profileTabSrc).toContain("useFocusEffect");
  });
});
