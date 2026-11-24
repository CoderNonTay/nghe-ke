import { ERROR_HTTP_STATUS, type ErrorCode } from "@nghe-ke/shared";
import { describe, expect, it, vi } from "vitest";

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

import { requireAuth } from "../src/features/auth/requireAuth";
import {
  ERROR_MESSAGES,
  getErrorMessage,
  isKnownErrorCode,
  NETWORK_ERROR_MESSAGE,
  UNKNOWN_ERROR_MESSAGE,
} from "../src/i18n/error-messages";
import {
  ApiClientError,
  appApiClient,
  createApiClient,
  getSharedApiClient,
  type UpdateMePayload,
} from "../src/lib/api-client";
import { createAuthStore, type MeProfile } from "../src/lib/auth-store";
import {
  createDefaultSecureTokenStorage,
  createMemorySecureTokenStorage,
  type ExpoSecureStoreLike,
} from "../src/lib/secure-storage";

const BASE_URL = "https://api.staging.ngheke.vn/api/v1";

function createSampleUser(overrides: Partial<MeProfile> = {}): MeProfile {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    username: "minhanh_1234",
    display_name: "Minh Anh",
    avatar_url: null,
    bio: "Thích nghe chuyện phố cổ",
    role: "MEMBER",
    is_creator: false,
    is_founding_creator: false,
    trust_level: 1,
    phone_verified: false,
    phone_last3: null,
    age_confirmed: true,
    posting_suspended_until: null,
    referral_code: "NGHEKE42",
    created_at: "2026-11-20T08:00:00.000Z",
    wallet: {
      dom_lua_balance: 40,
      dom_lua_cap: 300,
    },
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function readHeader(init: RequestInit | undefined, name: string): string | null {
  const headers = init?.headers;
  if (!headers) return null;
  if (headers instanceof Headers) return headers.get(name);
  if (Array.isArray(headers)) {
    const found = headers.find(([key]) => key.toLowerCase() === name.toLowerCase());
    return found ? found[1] : null;
  }
  const record = headers as Record<string, string>;
  const matchedKey = Object.keys(record).find((key) => key.toLowerCase() === name.toLowerCase());
  return matchedKey !== undefined ? (record[matchedKey] ?? null) : null;
}

describe("@nghe-ke/mobile — ApiClient làm mới token một luồng (S1-06)", () => {
  it("5 yêu cầu song song cùng nhận 401 chỉ gọi POST /auth/refresh ĐÚNG 1 LẦN và phát lại thành công cả 5", async () => {
    const secureStorage = createMemorySecureTokenStorage("refresh-v1");
    const authStore = createAuthStore({ secureStorage });
    await authStore.setSession({
      accessToken: "access-expired",
      refreshToken: "refresh-v1",
      user: createSampleUser(),
    });

    let refreshCalls = 0;
    const seenAuthHeaders = new Map<string, string[]>();

    const fetchImpl: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const pathname = new URL(url).pathname;

      if (pathname.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        const rawBody = typeof init?.body === "string" ? JSON.parse(init.body) : {};
        expect(rawBody).toEqual({ refresh_token: "refresh-v1" });
        // Trễ nhẹ để đảm bảo cả 5 yêu cầu đều gặp 401 trong lúc refresh đang chạy
        await new Promise((resolve) => setTimeout(resolve, 25));
        return jsonResponse(200, {
          access_token: "access-fresh",
          refresh_token: "refresh-v2",
          expires_in: 900,
        });
      }

      const authHeader = readHeader(init, "Authorization") ?? "";
      const list = seenAuthHeaders.get(pathname) ?? [];
      list.push(authHeader);
      seenAuthHeaders.set(pathname, list);

      if (authHeader === "Bearer access-expired") {
        return jsonResponse(401, {
          error: {
            code: "UNAUTHENTICATED",
            message: "Token hết hạn",
            details: {},
          },
        });
      }

      if (authHeader === "Bearer access-fresh") {
        return jsonResponse(200, { path: pathname, ok: true });
      }

      return jsonResponse(401, {
        error: { code: "UNAUTHENTICATED", message: "Không hợp lệ", details: {} },
      });
    });

    const onAuthExpired = vi.fn();
    const client = createApiClient({
      baseUrl: BASE_URL,
      authStore,
      secureStorage,
      fetchImpl,
      onAuthExpired,
    });

    const paths = ["/items/1", "/items/2", "/items/3", "/items/4", "/items/5"];
    const results = await Promise.all(
      paths.map((path) => client.request<{ path: string; ok: boolean }>(path)),
    );

    expect(refreshCalls).toBe(1);
    expect(onAuthExpired).not.toHaveBeenCalled();
    expect(authStore.getAccessToken()).toBe("access-fresh");
    expect(await secureStorage.getRefreshToken()).toBe("refresh-v2");

    results.forEach((result, idx) => {
      const expectedPath = `/api/v1${paths[idx]}`;
      expect(result).toEqual({ path: expectedPath, ok: true });
      expect(seenAuthHeaders.get(expectedPath)).toEqual([
        "Bearer access-expired",
        "Bearer access-fresh",
      ]);
    });
  });

  it("chống vòng lặp vô hạn: yêu cầu vẫn bị 401 sau khi đã refresh sẽ không refresh lần thứ 2", async () => {
    const secureStorage = createMemorySecureTokenStorage("refresh-v1");
    const authStore = createAuthStore({ secureStorage });
    await authStore.setSession({
      accessToken: "access-expired",
      refreshToken: "refresh-v1",
      user: createSampleUser(),
    });

    let refreshCalls = 0;
    let protectedCalls = 0;

    const fetchImpl: typeof fetch = vi.fn(async (input) => {
      const pathname = new URL(typeof input === "string" ? input : input.toString()).pathname;
      if (pathname.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return jsonResponse(200, {
          access_token: "access-fresh",
          refresh_token: "refresh-v2",
          expires_in: 900,
        });
      }
      protectedCalls += 1;
      return jsonResponse(401, {
        error: { code: "UNAUTHENTICATED", message: "Vẫn từ chối", details: {} },
      });
    });

    const client = createApiClient({
      baseUrl: BASE_URL,
      authStore,
      secureStorage,
      fetchImpl,
    });

    await expect(client.request("/protected")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      httpStatus: 401,
      userMessage: ERROR_MESSAGES.UNAUTHENTICATED,
    });

    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(2);
  });

  it("POST /auth/refresh trả 401 → xóa sạch phiên (accessToken & refreshToken) và gọi onAuthExpired", async () => {
    const secureStorage = createMemorySecureTokenStorage("refresh-revoked");
    const authStore = createAuthStore({ secureStorage });
    await authStore.setSession({
      accessToken: "access-expired",
      refreshToken: "refresh-revoked",
      user: createSampleUser(),
    });

    const fetchImpl: typeof fetch = vi.fn(async (input) => {
      const pathname = new URL(typeof input === "string" ? input : input.toString()).pathname;
      if (pathname.endsWith("/auth/refresh")) {
        return jsonResponse(401, {
          error: { code: "UNAUTHENTICATED", message: "Refresh token revoked", details: {} },
        });
      }
      return jsonResponse(401, {
        error: { code: "UNAUTHENTICATED", message: "Access token expired", details: {} },
      });
    });

    const onAuthExpired = vi.fn();
    const client = createApiClient({
      baseUrl: BASE_URL,
      authStore,
      secureStorage,
      fetchImpl,
      onAuthExpired,
    });

    await expect(client.getMe()).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      httpStatus: 401,
      userMessage: ERROR_MESSAGES.UNAUTHENTICATED,
    });

    expect(authStore.getAccessToken()).toBeNull();
    expect(await secureStorage.getRefreshToken()).toBeNull();
    expect(authStore.getState().status).toBe("guest");
    expect(authStore.getState().user).toBeNull();
    expect(onAuthExpired).toHaveBeenCalledTimes(1);
  });

  it("POST /auth/refresh gặp lỗi mạng (TypeError) → KHÔNG xóa phiên và giữ nguyên refreshToken", async () => {
    const secureStorage = createMemorySecureTokenStorage("refresh-still-valid");
    const authStore = createAuthStore({ secureStorage });
    const sampleUser = createSampleUser();
    await authStore.setSession({
      accessToken: "access-expired",
      refreshToken: "refresh-still-valid",
      user: sampleUser,
    });

    const fetchImpl: typeof fetch = vi.fn(async (input) => {
      const pathname = new URL(typeof input === "string" ? input : input.toString()).pathname;
      if (pathname.endsWith("/auth/refresh")) {
        throw new TypeError("Network request failed");
      }
      return jsonResponse(401, {
        error: { code: "UNAUTHENTICATED", message: "Access expired", details: {} },
      });
    });

    const onAuthExpired = vi.fn();
    const client = createApiClient({
      baseUrl: BASE_URL,
      authStore,
      secureStorage,
      fetchImpl,
      onAuthExpired,
    });

    let caughtError: unknown = null;
    try {
      await client.getMe();
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(ApiClientError);
    expect((caughtError as ApiClientError).isNetworkError).toBe(true);
    expect((caughtError as ApiClientError).userMessage).toBe(NETWORK_ERROR_MESSAGE);

    // Phiên và refresh token trong kho bảo mật PHẢI được giữ nguyên
    expect(await secureStorage.getRefreshToken()).toBe("refresh-still-valid");
    expect(authStore.getState().status).toBe("authenticated");
    expect(authStore.getState().user).toEqual(sampleUser);
    expect(onAuthExpired).not.toHaveBeenCalled();
  });

  it("gửi đúng header Idempotency-Key và phân tích phản hồi GET /config + lỗi chuẩn hóa", async () => {
    const secureStorage = createMemorySecureTokenStorage();
    const authStore = createAuthStore({ secureStorage });
    await authStore.setSession({
      accessToken: "valid-token",
      user: createSampleUser(),
    });

    let capturedIdempotencyKey: string | null = null;
    const fetchImpl: typeof fetch = vi.fn(async (input, init) => {
      const pathname = new URL(typeof input === "string" ? input : input.toString()).pathname;
      if (pathname.endsWith("/config")) {
        expect(readHeader(init, "Authorization")).toBeNull();
        return jsonResponse(200, { review_login: true });
      }
      if (pathname.endsWith("/unlocks/remote")) {
        capturedIdempotencyKey = readHeader(init, "Idempotency-Key");
        return jsonResponse(402, {
          error: {
            code: "INSUFFICIENT_BALANCE",
            message: "raw server message",
            details: { required: 20, available: 5 },
          },
        });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "not found", details: {} } });
    });

    const client = createApiClient({
      baseUrl: BASE_URL,
      authStore,
      secureStorage,
      fetchImpl,
    });

    const config = await client.getConfig();
    expect(config).toEqual({ review_login: true });

    await expect(
      client.request("/unlocks/remote", {
        method: "POST",
        body: { story_id: "abc" },
        idempotencyKey: "unlock:user-1:story-abc",
      }),
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
      httpStatus: 402,
      userMessage: ERROR_MESSAGES.INSUFFICIENT_BALANCE,
      details: { required: 20, available: 5 },
    });

    expect(capturedIdempotencyKey).toBe("unlock:user-1:story-abc");
  });

  it("chống race logout() qua sessionEpoch: logout giữa lúc /auth/refresh đang bay KHÔNG ghi đè refresh_token hay accessToken", async () => {
    const secureStorage = createMemorySecureTokenStorage("refresh-v1");
    const authStore = createAuthStore({ secureStorage });
    await authStore.setSession({
      accessToken: "access-expired",
      refreshToken: "refresh-v1",
      user: createSampleUser(),
    });

    const epochBeforeLogout = authStore.getSessionEpoch();
    let resolveRefreshFetch!: (res: Response) => void;
    const refreshInFlightPromise = new Promise<Response>((resolve) => {
      resolveRefreshFetch = resolve;
    });

    const fetchImpl: typeof fetch = vi.fn(async (input) => {
      const pathname = new URL(typeof input === "string" ? input : input.toString()).pathname;
      if (pathname.endsWith("/auth/refresh")) {
        return refreshInFlightPromise;
      }
      return jsonResponse(401, {
        error: { code: "UNAUTHENTICATED", message: "Access expired", details: {} },
      });
    });

    const onAuthExpired = vi.fn();
    const client = createApiClient({
      baseUrl: BASE_URL,
      authStore,
      secureStorage,
      fetchImpl,
      onAuthExpired,
    });

    // Bắt đầu một request bảo vệ → gặp 401 → kích hoạt performRefresh() đang chờ mạng
    const pendingReq = client.getMe();
    await new Promise((resolve) => setTimeout(resolve, 10));

    // Người dùng chủ động bấm Đăng xuất giữa lúc /auth/refresh đang bay
    await authStore.logout();
    expect(authStore.getSessionEpoch()).toBeGreaterThan(epochBeforeLogout);
    expect(authStore.getAccessToken()).toBeNull();
    expect(await secureStorage.getRefreshToken()).toBeNull();

    // Máy chủ trả phản hồi 200 kèm cặp token mới cho request refresh cũ
    resolveRefreshFetch(
      jsonResponse(200, {
        access_token: "access-zombie",
        refresh_token: "refresh-zombie",
        expires_in: 900,
      }),
    );

    await expect(pendingReq).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      httpStatus: 401,
    });

    // Tuyệt đối không hồi sinh phiên đã đăng xuất
    expect(authStore.getAccessToken()).toBeNull();
    expect(await secureStorage.getRefreshToken()).toBeNull();
    expect(authStore.getState().status).toBe("guest");
    expect(authStore.getState().user).toBeNull();
    expect(onAuthExpired).not.toHaveBeenCalled();
  });

  it("hydrateSession(): khi /me lỗi 403 hoặc 500 phải đưa về guest và xóa sạch accessToken trong RAM (giữ refreshToken)", async () => {
    for (const meStatus of [403, 500]) {
      const secureStorage = createMemorySecureTokenStorage("refresh-valid");
      const authStore = createAuthStore({ secureStorage });

      const fetchImpl: typeof fetch = vi.fn(async (input) => {
        const pathname = new URL(typeof input === "string" ? input : input.toString()).pathname;
        if (pathname.endsWith("/auth/refresh")) {
          return jsonResponse(200, {
            access_token: "access-temp-in-ram",
            refresh_token: "refresh-rotated",
            expires_in: 900,
          });
        }
        if (pathname.endsWith("/me")) {
          return jsonResponse(meStatus, {
            error: {
              code: meStatus === 403 ? "FORBIDDEN" : "UNKNOWN_ERROR",
              message: "Cannot load profile",
              details: {},
            },
          });
        }
        return jsonResponse(404, {});
      });

      const client = createApiClient({
        baseUrl: BASE_URL,
        authStore,
        secureStorage,
        fetchImpl,
      });

      const hydrated = await client.hydrateSession();
      expect(hydrated).toBeNull();
      expect(authStore.getState().status).toBe("guest");
      expect(authStore.getState().user).toBeNull();
      // accessToken tạm trong RAM PHẢI bị dọn sạch, không bị treo khi về trạng thái khách
      expect(authStore.getAccessToken()).toBeNull();
      // refreshToken trong kho bảo mật vẫn giữ lại vì lỗi không phải 401 ở /auth/refresh
      expect(await secureStorage.getRefreshToken()).toBe("refresh-rotated");
    }
  });

  it("getSharedApiClient() trả về cùng 1 singleton, và UpdateMePayload chấp nhận bio: null", async () => {
    const first = getSharedApiClient();
    const second = getSharedApiClient();
    expect(first).toBe(second);
    expect(typeof appApiClient.request).toBe("function");

    const payload: UpdateMePayload = { display_name: "Minh Anh", bio: null };
    expect(payload.bio).toBeNull();
  });
});

describe("@nghe-ke/mobile — AuthStore, logout cleanup, requireAuth & SecureStorage (S1-06)", () => {
  it("logout() xóa sạch accessToken, refreshToken và chạy đủ mọi cleanup hooks kể cả khi 1 hook lỗi", async () => {
    const secureStorage = createMemorySecureTokenStorage("refresh-active");
    const authStore = createAuthStore({ secureStorage });
    await authStore.setSession({
      accessToken: "access-in-ram",
      refreshToken: "refresh-active",
      user: createSampleUser(),
    });

    const cleanupPocket = vi.fn(async () => {
      await Promise.resolve();
    });
    const cleanupQueryCache = vi.fn(() => {
      throw new Error("cache cleanup hiccup");
    });
    const cleanupAfterError = vi.fn();
    const unsubscribedCleanup = vi.fn();

    authStore.registerLogoutCleanup(cleanupPocket);
    authStore.registerLogoutCleanup(cleanupQueryCache);
    authStore.registerLogoutCleanup(cleanupAfterError);
    const unregister = authStore.registerLogoutCleanup(unsubscribedCleanup);
    unregister();

    const remoteLogout = vi.fn(async (rt: string) => {
      expect(rt).toBe("refresh-active");
    });

    await authStore.logout({ callRemoteLogout: remoteLogout });

    expect(remoteLogout).toHaveBeenCalledTimes(1);
    expect(cleanupPocket).toHaveBeenCalledTimes(1);
    expect(cleanupQueryCache).toHaveBeenCalledTimes(1);
    expect(cleanupAfterError).toHaveBeenCalledTimes(1);
    expect(unsubscribedCleanup).not.toHaveBeenCalled();

    expect(authStore.getAccessToken()).toBeNull();
    expect(await secureStorage.getRefreshToken()).toBeNull();
    expect(authStore.getState().status).toBe("guest");
    expect(authStore.getState().user).toBeNull();
    expect(authStore.getState().signInPromptVisible).toBe(false);
  });

  it("requireAuth(action): khách → mở SignInSheet và chạy action đúng 1 lần sau khi đăng nhập; đã đăng nhập → chạy ngay", async () => {
    const secureStorage = createMemorySecureTokenStorage();
    const authStore = createAuthStore({ secureStorage });

    const pendingAction = vi.fn();
    const ranImmediately = requireAuth(pendingAction, authStore);

    expect(ranImmediately).toBe(false);
    expect(pendingAction).not.toHaveBeenCalled();
    expect(authStore.getState().signInPromptVisible).toBe(true);

    // Sau khi người dùng đăng nhập xong → tự chạy action đúng 1 lần và đóng tấm đăng nhập
    await authStore.setSession({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      user: createSampleUser(),
    });

    expect(pendingAction).toHaveBeenCalledTimes(1);
    expect(authStore.getState().signInPromptVisible).toBe(false);

    // Gọi lại setSession (ví dụ làm mới hồ sơ) không được chạy lại pendingAction lần thứ 2
    await authStore.setSession({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      user: createSampleUser({ display_name: "Minh Anh 2" }),
    });
    expect(pendingAction).toHaveBeenCalledTimes(1);

    // Khi đã đăng nhập, requireAuth chạy hành động ngay lập tức
    const immediateAction = vi.fn();
    const ranNow = requireAuth(immediateAction, authStore);
    expect(ranNow).toBe(true);
    expect(immediateAction).toHaveBeenCalledTimes(1);
    expect(authStore.getState().signInPromptVisible).toBe(false);
  });

  it("requireAuth(action): đóng tấm đăng nhập (hủy) sẽ bỏ hành động chờ để không chạy nhầm về sau", async () => {
    const secureStorage = createMemorySecureTokenStorage();
    const authStore = createAuthStore({ secureStorage });

    const cancelledAction = vi.fn();
    requireAuth(cancelledAction, authStore);
    expect(authStore.getState().signInPromptVisible).toBe(true);

    authStore.closeSignInPrompt();
    expect(authStore.getState().signInPromptVisible).toBe(false);

    await authStore.setSession({
      accessToken: "access-later",
      refreshToken: "refresh-later",
      user: createSampleUser(),
    });

    expect(cancelledAction).not.toHaveBeenCalled();
  });

  it("createDefaultSecureTokenStorage ưu tiên module bảo mật OS nếu có ở runtime", async () => {
    const backing = new Map<string, string>();
    const fakeExpoSecureStore: ExpoSecureStoreLike = {
      async getItemAsync(key) {
        return backing.get(key) ?? null;
      },
      async setItemAsync(key, value) {
        backing.set(key, value);
      },
      async deleteItemAsync(key) {
        backing.delete(key);
      },
    };

    const storage = createDefaultSecureTokenStorage((moduleName) => {
      expect(moduleName).toBe("expo-secure-store");
      return fakeExpoSecureStore;
    });

    await storage.setRefreshToken("secret-rt-123");
    expect(await storage.getRefreshToken()).toBe("secret-rt-123");
    await storage.clearRefreshToken();
    expect(await storage.getRefreshToken()).toBeNull();
  });
});

describe("@nghe-ke/mobile — Bảng dịch 19 mã lỗi tiếng Việt (S1-06)", () => {
  it("ánh xạ đủ đúng 19 mã lỗi chuẩn trong ERROR_HTTP_STATUS sang lời nhắn tiếng Việt khác rỗng", () => {
    const allCodes = Object.keys(ERROR_HTTP_STATUS) as ErrorCode[];
    expect(allCodes).toHaveLength(19);
    expect(Object.keys(ERROR_MESSAGES)).toHaveLength(19);

    for (const code of allCodes) {
      expect(isKnownErrorCode(code)).toBe(true);
      const message = getErrorMessage(code);
      expect(message.trim().length).toBeGreaterThan(10);
      expect(message).not.toContain(code);
    }

    // Kiểm tra tinh thần docs/07 mục 5.7
    expect(ERROR_MESSAGES.LOCATION_NOT_TRUSTED).toContain("Đốm Lửa");
    expect(ERROR_MESSAGES.LOCATION_NOT_TRUSTED.toLowerCase()).not.toContain("gian lận");
    expect(ERROR_MESSAGES.LOCATION_NOT_TRUSTED.toLowerCase()).not.toContain("giả mạo");
    expect(ERROR_MESSAGES.INSUFFICIENT_BALANCE).toContain("Đốm Lửa");
    expect(ERROR_MESSAGES.INSUFFICIENT_BALANCE).toContain("Trạm Đốm Lửa");
  });

  it("không chứa từ cấm Phase 1A (Quy tắc 6) hay địa giới cũ (Quy tắc 7) và không lộ mã lỗi lạ", () => {
    const allMessages = [
      ...Object.values(ERROR_MESSAGES),
      NETWORK_ERROR_MESSAGE,
      UNKNOWN_ERROR_MESSAGE,
    ].join(" | ");

    const bannedTerms = [
      "Xu Vàng",
      "VIP",
      "Ngọc Kể",
      "nạp tiền",
      "quảng cáo",
      "63 tỉnh",
      "quận/huyện",
      "Quận/Huyện",
    ];

    for (const banned of bannedTerms) {
      expect(allMessages).not.toContain(banned);
    }

    expect(isKnownErrorCode("INTERNAL_SQL_ERROR")).toBe(false);
    const unknownMessage = getErrorMessage("INTERNAL_SQL_ERROR");
    expect(unknownMessage).toBe(UNKNOWN_ERROR_MESSAGE);
    expect(unknownMessage).not.toContain("INTERNAL_SQL_ERROR");
  });
});
