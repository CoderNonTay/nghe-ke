import { ErrorBodySchema, type ErrorCode } from "@nghe-ke/shared";
import {
  getErrorMessage,
  isKnownErrorCode,
  NETWORK_ERROR_MESSAGE,
  UNKNOWN_ERROR_MESSAGE,
} from "../i18n/error-messages";
import {
  type AuthStore,
  authStore as defaultAuthStore,
  type MeProfile,
  parseMeProfile,
} from "./auth-store";
import { getEffectiveApiBaseUrl, isNonProdRuntime } from "./runtime-api-config";
import {
  secureStorage as defaultSecureStorage,
  type SecureTokenStorage,
} from "./secure-storage";
import { handleSandboxRequest, SandboxApiError } from "./staging-sandbox";

export type ApiErrorCode = ErrorCode | "NETWORK_ERROR" | "UNKNOWN_ERROR";

/** Lỗi chuẩn hóa trả ra cho UI — luôn kèm `userMessage` tiếng Việt thân thiện, không lộ mã kỹ thuật thô. */
export class ApiClientError extends Error {
  public readonly code: ApiErrorCode;
  public readonly httpStatus: number;
  public readonly userMessage: string;
  public readonly details: Record<string, unknown>;
  public readonly isNetworkError: boolean;

  constructor(params: {
    readonly code: ApiErrorCode;
    readonly httpStatus: number;
    readonly userMessage: string;
    readonly details?: Record<string, unknown>;
    readonly isNetworkError?: boolean;
    readonly cause?: unknown;
  }) {
    super(params.userMessage);
    this.name = "ApiClientError";
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.userMessage = params.userMessage;
    this.details = params.details ?? {};
    this.isNetworkError = params.isNetworkError ?? false;
    if (params.cause !== undefined) {
      this.cause = params.cause;
    }
  }
}

export interface RefreshTokensResponse {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly expires_in: number;
}

export interface AuthResultResponse {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly expires_in: number;
  readonly is_new_user: boolean;
  readonly user: MeProfile;
}

export interface AppPublicConfig {
  readonly review_login: boolean;
}

export interface GoogleSignInPayload {
  readonly id_token: string;
  readonly device_label?: string;
  readonly accepted_terms_version?: string;
  readonly accepted_privacy_version?: string;
}

export interface AppleSignInPayload {
  readonly identity_token: string;
  readonly full_name?: string;
  readonly device_label?: string;
  readonly accepted_terms_version?: string;
  readonly accepted_privacy_version?: string;
}

export interface ReviewerSignInPayload {
  readonly email: string;
  readonly code: string;
}

export interface UpdateMePayload {
  readonly display_name?: string;
  readonly bio?: string | null;
}

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface ApiRequestOptions<T = unknown> {
  readonly method?: HttpMethod;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly idempotencyKey?: string;
  /** Mặc định `true`: tự gắn Bearer token và làm mới một luồng khi gặp 401. */
  readonly auth?: boolean;
  /** Hàm kiểm tra/chuyển kiểu dữ liệu phản hồi trước khi trả về cho nơi gọi. */
  readonly parse?: (data: unknown) => T;
  readonly signal?: AbortSignal;
}

export interface CreateApiClientOptions {
  readonly baseUrl: string | (() => string);
  readonly authStore: AuthStore;
  readonly secureStorage: SecureTokenStorage;
  readonly fetchImpl?: typeof fetch;
  /** Gọi khi `/auth/refresh` trả 401 và phiên đã bị xóa (thường mở `SignInSheet`). */
  readonly onAuthExpired?: () => void;
  /** Khi bật ở non-prod, request đọc công khai ở chế độ khách bị lỗi mạng sẽ tự dùng dữ liệu sandbox cục bộ. */
  readonly allowGuestOfflineFallback?: boolean;
}

export interface ApiClient {
  request<T = unknown>(path: string, options?: ApiRequestOptions<T>): Promise<T>;
  getConfig(): Promise<AppPublicConfig>;
  signInWithGoogle(payload: GoogleSignInPayload): Promise<AuthResultResponse>;
  signInWithApple(payload: AppleSignInPayload): Promise<AuthResultResponse>;
  signInReviewer(
    payload: ReviewerSignInPayload,
    options?: { readonly signal?: AbortSignal },
  ): Promise<AuthResultResponse>;
  logoutRemote(refreshToken: string): Promise<{ readonly ok: true }>;
  getMe(): Promise<MeProfile>;
  updateMe(payload: UpdateMePayload): Promise<MeProfile>;
  /** Khôi phục phiên khi mở lại app nếu còn refresh token trong kho bảo mật. */
  hydrateSession(): Promise<MeProfile | null>;
}

const TRAILING_SLASHES = /\/+$/;

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function joinUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.replace(TRAILING_SLASHES, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

function isPublicOfflineFallbackRoute(method: HttpMethod, path: string): boolean {
  if (method !== "GET") return false;
  const [rawPathname, rawQuery = ""] = path.split("?");
  const pathname = (rawPathname ?? "/").startsWith("/") ? (rawPathname ?? "/") : `/${rawPathname}`;
  if (pathname === "/config" || pathname === "/map/clusters" || pathname === "/feed") {
    return true;
  }
  if (/^\/stories\/[^/]+\/preview$/.test(pathname)) {
    return true;
  }
  if (/^\/stories\/[^/]+\/comments$/.test(pathname)) {
    const query = new URLSearchParams(rawQuery);
    return query.get("zone") !== "spoiler";
  }
  return false;
}

function parseRefreshResponse(data: unknown): RefreshTokensResponse {
  if (!isObjectRecord(data)) {
    throw new TypeError("Invalid /auth/refresh response: expected object");
  }
  if (
    typeof data.access_token !== "string" ||
    data.access_token.trim().length === 0 ||
    typeof data.refresh_token !== "string" ||
    data.refresh_token.trim().length === 0 ||
    typeof data.expires_in !== "number" ||
    !Number.isInteger(data.expires_in) ||
    data.expires_in <= 0
  ) {
    throw new TypeError("Invalid /auth/refresh response shape");
  }

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: data.expires_in,
  };
}

function parseAuthResultResponse(data: unknown): AuthResultResponse {
  if (!isObjectRecord(data)) {
    throw new TypeError("Invalid AuthResult response: expected object");
  }
  const tokens = parseRefreshResponse(data);
  if (typeof data.is_new_user !== "boolean") {
    throw new TypeError("Invalid AuthResult response: missing is_new_user");
  }

  return {
    ...tokens,
    is_new_user: data.is_new_user,
    user: parseMeProfile(data.user),
  };
}

function parsePublicConfig(data: unknown): AppPublicConfig {
  if (!isObjectRecord(data) || typeof data.review_login !== "boolean") {
    throw new TypeError("Invalid /config response shape");
  }
  return { review_login: data.review_login };
}

function parseOkResponse(data: unknown): { readonly ok: true } {
  if (!isObjectRecord(data) || data.ok !== true) {
    throw new TypeError("Invalid { ok: true } response shape");
  }
  return { ok: true };
}

async function readResponseJsonSafe(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (text.trim().length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function mapStatusFallbackCode(status: number): ApiErrorCode {
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 422) return "VALIDATION_FAILED";
  if (status === 429) return "RATE_LIMITED";
  return "UNKNOWN_ERROR";
}

function normalizeHttpError(status: number, body: unknown): ApiClientError {
  const parsed = ErrorBodySchema.safeParse(body);
  if (parsed.success) {
    const rawCode = parsed.data.error.code;
    const code: ApiErrorCode = isKnownErrorCode(rawCode) ? rawCode : "UNKNOWN_ERROR";
    return new ApiClientError({
      code,
      httpStatus: status,
      userMessage: code === "UNKNOWN_ERROR" ? UNKNOWN_ERROR_MESSAGE : getErrorMessage(code),
      details: parsed.data.error.details,
    });
  }

  const fallbackCode = mapStatusFallbackCode(status);
  return new ApiClientError({
    code: fallbackCode,
    httpStatus: status,
    userMessage:
      fallbackCode === "UNKNOWN_ERROR" ? UNKNOWN_ERROR_MESSAGE : getErrorMessage(fallbackCode),
  });
}

function toNetworkError(cause: unknown): ApiClientError {
  if (cause instanceof ApiClientError) return cause;
  return new ApiClientError({
    code: "NETWORK_ERROR",
    httpStatus: 0,
    userMessage: NETWORK_ERROR_MESSAGE,
    isNetworkError: true,
    cause,
  });
}

function normalizeSandboxError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) return error;
  if (error instanceof SandboxApiError) {
    return new ApiClientError({
      code: error.code,
      httpStatus: error.httpStatus,
      userMessage: error.userMessage,
      details: error.details,
      cause: error,
    });
  }
  return new ApiClientError({
    code: "UNKNOWN_ERROR",
    httpStatus: 500,
    userMessage: UNKNOWN_ERROR_MESSAGE,
    cause: error,
  });
}

/**
 * Tạo HTTP client chuẩn của app mobile (docs/15 S1-06):
 * - Tự gắn `Authorization: Bearer <accessToken>` và `Idempotency-Key`.
 * - Single-flight token refresh: nhiều request song song cùng gặp 401 chỉ gọi `POST /auth/refresh` đúng 1 lần.
 * - Chỉ xóa phiên và gọi `onAuthExpired` khi `/auth/refresh` trả `401` (hoặc không còn refresh token).
 * - Lỗi mạng lúc làm mới KHÔNG xóa phiên.
 * - Mỗi request chỉ phát lại tối đa 1 lần sau khi làm mới để chống vòng lặp vô hạn.
 * - Khi `authStore.getSessionMode() === "sandbox"` (hoặc offline fallback ở non-prod guest),
 *   điều hướng sạch qua `staging-sandbox` mà vẫn chạy đầy đủ hàm `parse` & mã lỗi chuẩn.
 */
export function createApiClient(options: CreateApiClientOptions): ApiClient {
  const {
    baseUrl,
    authStore,
    secureStorage,
    onAuthExpired,
    allowGuestOfflineFallback = false,
  } = options;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl must be a function");
  }

  function resolveBaseUrl(): string {
    return typeof baseUrl === "function" ? baseUrl() : baseUrl;
  }

  let inFlightRefresh: Promise<string> | null = null;
  let notifyOnCurrentRefreshExpire = false;

  function createUnauthenticatedError(): ApiClientError {
    return new ApiClientError({
      code: "UNAUTHENTICATED",
      httpStatus: 401,
      userMessage: getErrorMessage("UNAUTHENTICATED"),
    });
  }

  async function expireSessionAndThrow(
    error: ApiClientError,
    epochAtStart: number,
  ): Promise<never> {
    if (authStore.getSessionEpoch() !== epochAtStart) {
      // Người dùng đã đăng xuất hoặc đổi phiên trong lúc chờ mạng — không ghi đè hay mở lại popup
      throw error;
    }
    const shouldNotify = notifyOnCurrentRefreshExpire;
    await authStore.clearSession();
    if (shouldNotify) {
      onAuthExpired?.();
    }
    throw error;
  }

  async function executeViaSandbox<T>(
    path: string,
    reqOptions: ApiRequestOptions<T>,
  ): Promise<T> {
    const method = reqOptions.method ?? "GET";
    let result: unknown;
    try {
      result = await handleSandboxRequest({
        method,
        path,
        body: reqOptions.body,
        idempotencyKey: reqOptions.idempotencyKey,
        onUserChanged: (updatedUser) => {
          if (authStore.getSessionMode() === "sandbox") {
            authStore.setUser(updatedUser);
          }
        },
      });
    } catch (error) {
      throw normalizeSandboxError(error);
    }

    if (reqOptions.parse !== undefined) {
      try {
        return reqOptions.parse(result);
      } catch (error) {
        throw new ApiClientError({
          code: "UNKNOWN_ERROR",
          httpStatus: 200,
          userMessage: UNKNOWN_ERROR_MESSAGE,
          cause: error,
        });
      }
    }

    return result as T;
  }

  async function performRefresh(): Promise<string> {
    const epochAtStart = authStore.getSessionEpoch();
    const currentRefreshToken = await secureStorage.getRefreshToken();
    if (authStore.getSessionEpoch() !== epochAtStart) {
      throw createUnauthenticatedError();
    }
    if (currentRefreshToken === null) {
      return expireSessionAndThrow(createUnauthenticatedError(), epochAtStart);
    }

    let response: Response;
    try {
      response = await fetchImpl(joinUrl(resolveBaseUrl(), "/auth/refresh"), {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh_token: currentRefreshToken }),
      });
    } catch (error) {
      // Lỗi mạng (TypeError / mất kết nối): TUYỆT ĐỐI KHÔNG xóa phiên hay refresh token!
      throw toNetworkError(error);
    }

    // Nếu người dùng đã logout() / clearSession() trong lúc request /auth/refresh đang bay → hủy sạch!
    if (authStore.getSessionEpoch() !== epochAtStart) {
      throw createUnauthenticatedError();
    }

    const json = await readResponseJsonSafe(response);

    if (response.status === 401) {
      return expireSessionAndThrow(normalizeHttpError(401, json), epochAtStart);
    }

    if (!response.ok) {
      // Lỗi máy chủ tạm thời (5xx...): giữ nguyên phiên để người dùng thử lại sau
      throw normalizeHttpError(response.status, json);
    }

    let parsedTokens: RefreshTokensResponse;
    try {
      parsedTokens = parseRefreshResponse(json);
    } catch (error) {
      throw new ApiClientError({
        code: "UNKNOWN_ERROR",
        httpStatus: response.status,
        userMessage: UNKNOWN_ERROR_MESSAGE,
        cause: error,
      });
    }

    if (authStore.getSessionEpoch() !== epochAtStart) {
      throw createUnauthenticatedError();
    }

    await secureStorage.setRefreshToken(parsedTokens.refresh_token);

    if (authStore.getSessionEpoch() !== epochAtStart) {
      // Đề phòng logout xảy ra đúng trong lúc đang ghi refresh token xuống Keychain/Keystore
      if (authStore.getState().status === "guest") {
        await secureStorage.clearRefreshToken();
        authStore.setAccessToken(null);
      }
      throw createUnauthenticatedError();
    }

    authStore.setAccessToken(parsedTokens.access_token);
    return parsedTokens.access_token;
  }

  /** Làm mới token theo kiểu một luồng duy nhất tại một thời điểm (single-flight). */
  function refreshSingleFlight(notifyOnExpire = true): Promise<string> {
    if (notifyOnExpire) {
      notifyOnCurrentRefreshExpire = true;
    }
    if (inFlightRefresh === null) {
      notifyOnCurrentRefreshExpire = notifyOnExpire;
      inFlightRefresh = performRefresh().finally(() => {
        inFlightRefresh = null;
        notifyOnCurrentRefreshExpire = false;
      });
    }
    return inFlightRefresh;
  }

  async function sendOnce<T>(
    path: string,
    reqOptions: ApiRequestOptions<T>,
    hasRetried: boolean,
  ): Promise<T> {
    const method = reqOptions.method ?? "GET";

    if (authStore.getSessionMode() === "sandbox") {
      return executeViaSandbox(path, reqOptions);
    }

    const useAuth = reqOptions.auth ?? true;
    const isRefreshEndpoint = path === "/auth/refresh" || path.endsWith("/auth/refresh");

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(reqOptions.headers ?? {}),
    };

    if (reqOptions.body !== undefined) {
      headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
    }

    if (reqOptions.idempotencyKey !== undefined && reqOptions.idempotencyKey.trim().length > 0) {
      headers["Idempotency-Key"] = reqOptions.idempotencyKey.trim();
    }

    const epochBeforeRequest = authStore.getSessionEpoch();
    const tokenUsed = useAuth ? authStore.getAccessToken() : null;
    if (useAuth && tokenUsed !== null) {
      headers.Authorization = `Bearer ${tokenUsed}`;
    }

    let response: Response;
    try {
      response = await fetchImpl(joinUrl(resolveBaseUrl(), path), {
        method,
        headers,
        body: reqOptions.body !== undefined ? JSON.stringify(reqOptions.body) : undefined,
        signal: reqOptions.signal,
      });
    } catch (error) {
      if (
        allowGuestOfflineFallback &&
        authStore.getSessionMode() === "guest" &&
        !reqOptions.signal?.aborted &&
        isPublicOfflineFallbackRoute(method, path)
      ) {
        return executeViaSandbox(path, reqOptions);
      }
      throw toNetworkError(error);
    }

    if (response.status === 401 && useAuth && !isRefreshEndpoint && !hasRetried) {
      if (authStore.getSessionEpoch() !== epochBeforeRequest) {
        const jsonOnEpochMismatch = await readResponseJsonSafe(response);
        throw normalizeHttpError(401, jsonOnEpochMismatch);
      }
      // Nếu một request song song vừa làm mới thành công trước khi response 401 này về tới,
      // dùng luôn access token mới để tránh gọi /auth/refresh lần thứ hai.
      const latestToken = authStore.getAccessToken();
      if (latestToken === null || latestToken === tokenUsed) {
        await refreshSingleFlight();
      }
      if (authStore.getSessionEpoch() !== epochBeforeRequest) {
        throw createUnauthenticatedError();
      }
      return sendOnce(path, reqOptions, true);
    }

    const json = await readResponseJsonSafe(response);

    if (!response.ok) {
      throw normalizeHttpError(response.status, json);
    }

    if (reqOptions.parse !== undefined) {
      try {
        return reqOptions.parse(json);
      } catch (error) {
        throw new ApiClientError({
          code: "UNKNOWN_ERROR",
          httpStatus: response.status,
          userMessage: UNKNOWN_ERROR_MESSAGE,
          cause: error,
        });
      }
    }

    return json as T;
  }

  return {
    request<T = unknown>(path: string, reqOptions: ApiRequestOptions<T> = {}): Promise<T> {
      return sendOnce(path, reqOptions, false);
    },

    getConfig(): Promise<AppPublicConfig> {
      return sendOnce("/config", { method: "GET", auth: false, parse: parsePublicConfig }, false);
    },

    signInWithGoogle(payload: GoogleSignInPayload): Promise<AuthResultResponse> {
      return sendOnce(
        "/auth/google",
        { method: "POST", auth: false, body: payload, parse: parseAuthResultResponse },
        false,
      );
    },

    signInWithApple(payload: AppleSignInPayload): Promise<AuthResultResponse> {
      return sendOnce(
        "/auth/apple",
        { method: "POST", auth: false, body: payload, parse: parseAuthResultResponse },
        false,
      );
    },

    signInReviewer(
      payload: ReviewerSignInPayload,
      reqOpts?: { readonly signal?: AbortSignal },
    ): Promise<AuthResultResponse> {
      return sendOnce(
        "/auth/reviewer-login",
        {
          method: "POST",
          auth: false,
          body: payload,
          signal: reqOpts?.signal,
          parse: parseAuthResultResponse,
        },
        false,
      );
    },

    logoutRemote(refreshToken: string): Promise<{ readonly ok: true }> {
      return sendOnce(
        "/auth/logout",
        {
          method: "POST",
          auth: false,
          body: { refresh_token: refreshToken },
          parse: parseOkResponse,
        },
        false,
      );
    },

    getMe(): Promise<MeProfile> {
      return sendOnce("/me", { method: "GET", auth: true, parse: parseMeProfile }, false);
    },

    updateMe(payload: UpdateMePayload): Promise<MeProfile> {
      return sendOnce(
        "/me",
        { method: "PATCH", auth: true, body: payload, parse: parseMeProfile },
        false,
      );
    },

    async hydrateSession(): Promise<MeProfile | null> {
      if (authStore.getSessionMode() === "sandbox") {
        return authStore.getState().user;
      }

      const existingRefresh = await secureStorage.getRefreshToken();
      if (existingRefresh === null) {
        if (isNonProdRuntime()) {
          const restoredSandbox = await authStore.restoreSandboxSession();
          if (restoredSandbox !== null) {
            return restoredSandbox;
          }
        }
        authStore.setGuest();
        return null;
      }

      const epochAtStart = authStore.getSessionEpoch();
      authStore.setHydrating();
      try {
        const freshAccessToken = await refreshSingleFlight(false);
        if (authStore.getSessionEpoch() !== epochAtStart) {
          if (authStore.getState().status !== "authenticated") {
            authStore.setAccessToken(null);
          }
          return null;
        }
        const me = await sendOnce("/me", { method: "GET", auth: true, parse: parseMeProfile }, false);
        if (authStore.getSessionEpoch() !== epochAtStart) {
          if (authStore.getState().status !== "authenticated") {
            authStore.setAccessToken(null);
          }
          return null;
        }
        await authStore.setSession({
          accessToken: freshAccessToken,
          user: me,
          sessionMode: "api",
        });
        return me;
      } catch {
        // Khi /me lỗi (403/5xx) hoặc mất mạng: KHÔNG xóa refresh token trong kho bảo mật,
        // nhưng PHẢI đưa về trạng thái khách và xóa sạch accessToken trong RAM (`setGuest()` tự xóa).
        if (authStore.getState().status !== "authenticated") {
          authStore.setGuest();
        }
        return null;
      }
    },
  };
}

let sharedApiClientInstance: ApiClient | null = null;

/**
 * Singleton `ApiClient` dùng chung toàn ứng dụng di động (docs/15 S1-06):
 * Đọc động `getEffectiveApiBaseUrl()` cho mỗi request để đổi địa chỉ LAN ở UI có hiệu lực ngay,
 * đồng thời giữ chung một hàng đợi `inFlightRefresh` single-flight duy nhất.
 */
export function getSharedApiClient(): ApiClient {
  if (sharedApiClientInstance === null) {
    sharedApiClientInstance = createApiClient({
      baseUrl: () => getEffectiveApiBaseUrl(),
      authStore: defaultAuthStore,
      secureStorage: defaultSecureStorage,
      allowGuestOfflineFallback: isNonProdRuntime(),
      onAuthExpired: () => {
        defaultAuthStore.openSignInPrompt();
      },
    });
  }
  return sharedApiClientInstance;
}

/**
 * Alias singleton lười khởi tạo cho toàn app — chuyển tiếp toàn bộ phương thức tới `getSharedApiClient()`.
 */
export const appApiClient: ApiClient = {
  request(path, options) {
    return getSharedApiClient().request(path, options);
  },
  getConfig() {
    return getSharedApiClient().getConfig();
  },
  signInWithGoogle(payload) {
    return getSharedApiClient().signInWithGoogle(payload);
  },
  signInWithApple(payload) {
    return getSharedApiClient().signInWithApple(payload);
  },
  signInReviewer(payload, options) {
    return getSharedApiClient().signInReviewer(payload, options);
  },
  logoutRemote(refreshToken) {
    return getSharedApiClient().logoutRemote(refreshToken);
  },
  getMe() {
    return getSharedApiClient().getMe();
  },
  updateMe(payload) {
    return getSharedApiClient().updateMe(payload);
  },
  hydrateSession() {
    return getSharedApiClient().hydrateSession();
  },
};
