import { BUSINESS_RULES, POLICY_VERSIONS } from "@nghe-ke/shared";
import { useSyncExternalStore } from "react";
import { type AppStorage, createMemoryKeyValueStore, createStorage } from "./key-value-storage";
import { secureStorage as defaultSecureStorage, type SecureTokenStorage } from "./secure-storage";

/** Phiên bản văn bản pháp lý & quyền riêng tư đồng bộ từ `@nghe-ke/shared` (TERMS, PRIVACY, LOCATION, PUSH). */
export { POLICY_VERSIONS };

export type UserRole = "MEMBER" | "MODERATOR" | "ADMIN";
export type SessionMode = "guest" | "api" | "sandbox";

export const SANDBOX_SESSION_STORAGE_KEY = "ngheke.staging_sandbox_session.v1";
export const SANDBOX_ACCESS_TOKEN = "sandbox-local-session-token";

/** Số dư hiển thị ở Phase 1A — chỉ gồm Đốm Lửa (AGENTS.md Quy tắc 6). */
export interface MeWallet {
  readonly dom_lua_balance: number;
  readonly dom_lua_cap: number;
}

/** Hồ sơ người dùng hiện tại khớp hợp đồng `GET /me` và `PATCH /me` (docs/15 S1-03). */
export interface MeProfile {
  readonly id: string;
  readonly username: string;
  readonly display_name: string;
  readonly avatar_url: string | null;
  readonly bio: string | null;
  readonly role: UserRole;
  readonly is_creator: boolean;
  readonly is_founding_creator: boolean;
  readonly trust_level: number;
  readonly phone_verified: boolean;
  readonly phone_last3: string | null;
  readonly age_confirmed: boolean;
  readonly posting_suspended_until: string | null;
  readonly referral_code: string;
  readonly created_at: string;
  readonly wallet: MeWallet;
}

export const DEFAULT_SANDBOX_USER: MeProfile = Object.freeze({
  id: "11111111-1111-4111-8111-111111111111",
  username: "minhanh_1234",
  display_name: "Minh Anh (Thử nghiệm)",
  avatar_url: null,
  bio: "Tài khoản thử nghiệm cục bộ trên Nghe Kể — đủ 34 tỉnh/thành và Ví Đốm Lửa.",
  role: "MEMBER",
  is_creator: true,
  is_founding_creator: true,
  trust_level: 2,
  phone_verified: true,
  phone_last3: "678",
  age_confirmed: true,
  posting_suspended_until: null,
  referral_code: "NGHEKE2026",
  created_at: "2026-11-20T08:00:00.000Z",
  wallet: Object.freeze({
    dom_lua_balance: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
    dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  }),
});

export type AuthStatus = "guest" | "authenticated" | "hydrating";

export type SignedInCallback = () => void | Promise<void>;
export type LogoutCleanupFn = () => void | Promise<void>;

/** Trạng thái công khai cho giao diện (không phơi bày accessToken ra snapshot UI). */
export interface AuthSnapshot {
  readonly status: AuthStatus;
  readonly sessionMode: SessionMode;
  readonly user: MeProfile | null;
  readonly signInPromptVisible: boolean;
  readonly reviewLoginEnabled: boolean;
}

export interface SetSessionInput {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly user: MeProfile;
  readonly sessionMode?: Exclude<SessionMode, "guest">;
}

export interface LogoutOptions {
  /** Gọi `POST /auth/logout` lên máy chủ trước khi dọn cục bộ; lỗi mạng không chặn việc đăng xuất trên máy. */
  readonly callRemoteLogout?: (refreshToken: string) => Promise<void>;
}

export interface SandboxHandlers {
  readonly getUser: () => MeProfile;
  readonly reset: () => void;
  readonly syncUser?: (user: MeProfile) => void;
}

export interface AuthStore {
  getState(): AuthSnapshot;
  getSessionMode(): SessionMode;
  subscribe(listener: () => void): () => void;
  /** Access token chỉ giữ trong RAM, tuyệt đối không ghi xuống đĩa. */
  getAccessToken(): string | null;
  setAccessToken(token: string | null): void;
  /** Bộ đếm thế hệ phiên tăng mỗi khi đăng xuất / xóa phiên / về khách để chặn race condition lúc refresh. */
  getSessionEpoch(): number;
  setHydrating(): void;
  setGuest(): void;
  setSession(input: SetSessionInput): Promise<void>;
  /** Kích hoạt nhanh chế độ cục bộ (staging sandbox) để kiểm thử toàn bộ luồng khi không nối được API LAN. */
  setSandboxSession(user?: MeProfile): Promise<void>;
  /** Khôi phục phiên sandbox nếu đã lưu trước đó trong phiên thử nghiệm. */
  restoreSandboxSession(): Promise<MeProfile | null>;
  /** Gắn kho lưu trữ MMKV khi chạy trong ứng dụng React Native (tránh nạp module native ở Node Vitest). */
  bindPersistenceStorage(store: AppStorage): void;
  /** Đăng ký hàm đồng bộ & đặt lại trạng thái sandbox khi đăng nhập lại hoặc đăng xuất. */
  registerSandboxHandlers(handlers: SandboxHandlers): void;
  setUser(user: MeProfile): void;
  setReviewLoginEnabled(enabled: boolean): void;
  openSignInPrompt(onSignedIn?: SignedInCallback): void;
  closeSignInPrompt(): void;
  /** Xóa phiên hiện tại (RAM + refresh token trong kho bảo mật) — dùng khi refresh trả 401. */
  clearSession(): Promise<void>;
  /** Đăng xuất đầy đủ: gọi logout từ xa (nếu có), xóa phiên và chạy toàn bộ cleanup hooks đã đăng ký. */
  logout(options?: LogoutOptions): Promise<void>;
  /** Đăng ký hàm dọn cache người dùng khi đăng xuất (ví dụ Túi Ký Ức ngoại tuyến ở Sprint 3). */
  registerLogoutCleanup(cleanup: LogoutCleanupFn): () => void;
}

export interface CreateAuthStoreOptions {
  readonly secureStorage?: SecureTokenStorage;
  readonly appStorage?: AppStorage;
}

interface PersistedSandboxSession {
  readonly active: true;
  readonly user: MeProfile;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUserRole(value: unknown): value is UserRole {
  return value === "MEMBER" || value === "MODERATOR" || value === "ADMIN";
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

/** Kiểm tra và trích xuất đúng cấu trúc `MeProfile` trả từ API (chống lệch dữ liệu runtime). */
export function parseMeProfile(data: unknown): MeProfile {
  if (!isObjectRecord(data)) {
    throw new TypeError("Invalid MeProfile payload: expected object");
  }

  const walletRaw = data.wallet;
  if (!isObjectRecord(walletRaw)) {
    throw new TypeError("Invalid MeProfile payload: missing wallet");
  }

  if (
    typeof data.id !== "string" ||
    typeof data.username !== "string" ||
    typeof data.display_name !== "string" ||
    !isNullableString(data.avatar_url) ||
    !isNullableString(data.bio) ||
    !isUserRole(data.role) ||
    typeof data.is_creator !== "boolean" ||
    typeof data.is_founding_creator !== "boolean" ||
    typeof data.trust_level !== "number" ||
    !Number.isInteger(data.trust_level) ||
    typeof data.phone_verified !== "boolean" ||
    !(data.phone_last3 === null || (typeof data.phone_last3 === "string" && data.phone_last3.length === 3)) ||
    typeof data.age_confirmed !== "boolean" ||
    !isNullableString(data.posting_suspended_until) ||
    typeof data.referral_code !== "string" ||
    typeof data.created_at !== "string" ||
    typeof walletRaw.dom_lua_balance !== "number" ||
    !Number.isInteger(walletRaw.dom_lua_balance) ||
    typeof walletRaw.dom_lua_cap !== "number" ||
    !Number.isInteger(walletRaw.dom_lua_cap)
  ) {
    throw new TypeError("Invalid MeProfile payload shape");
  }

  return {
    id: data.id,
    username: data.username,
    display_name: data.display_name,
    avatar_url: data.avatar_url,
    bio: data.bio,
    role: data.role,
    is_creator: data.is_creator,
    is_founding_creator: data.is_founding_creator,
    trust_level: data.trust_level,
    phone_verified: data.phone_verified,
    phone_last3: data.phone_last3,
    age_confirmed: data.age_confirmed,
    posting_suspended_until: data.posting_suspended_until,
    referral_code: data.referral_code,
    created_at: data.created_at,
    wallet: {
      dom_lua_balance: walletRaw.dom_lua_balance,
      dom_lua_cap: walletRaw.dom_lua_cap,
    },
  };
}

function isPersistedSandboxSession(value: unknown): value is PersistedSandboxSession {
  if (!isObjectRecord(value) || value.active !== true) return false;
  try {
    parseMeProfile(value.user);
    return true;
  } catch {
    return false;
  }
}

/** Tạo AuthStore tách biệt (thuận tiện cho unit test và khởi tạo singleton mặc định). */
export function createAuthStore(options: CreateAuthStoreOptions = {}): AuthStore {
  const tokenStorage = options.secureStorage ?? defaultSecureStorage;
  let sessionPersistence: AppStorage | undefined = options.appStorage;
  let sandboxHandlers: SandboxHandlers | null = null;

  // Access token CHỈ nằm trong biến closure của RAM — không bao giờ lưu ra MMKV hay đĩa.
  let accessToken: string | null = null;
  let sessionEpoch = 0;
  let pendingOnSignedIn: SignedInCallback | null = null;
  const listeners = new Set<() => void>();
  const logoutCleanups = new Set<LogoutCleanupFn>();

  let snapshot: AuthSnapshot = Object.freeze({
    status: "guest",
    sessionMode: "guest",
    user: null,
    signInPromptVisible: false,
    reviewLoginEnabled: false,
  });

  function emit(next: Partial<AuthSnapshot>): void {
    const updated: AuthSnapshot = Object.freeze({
      status: next.status ?? snapshot.status,
      sessionMode: next.sessionMode ?? snapshot.sessionMode,
      user: next.user !== undefined ? next.user : snapshot.user,
      signInPromptVisible: next.signInPromptVisible ?? snapshot.signInPromptVisible,
      reviewLoginEnabled: next.reviewLoginEnabled ?? snapshot.reviewLoginEnabled,
    });

    if (
      updated.status === snapshot.status &&
      updated.sessionMode === snapshot.sessionMode &&
      updated.user === snapshot.user &&
      updated.signInPromptVisible === snapshot.signInPromptVisible &&
      updated.reviewLoginEnabled === snapshot.reviewLoginEnabled
    ) {
      return;
    }

    snapshot = updated;
    for (const listener of listeners) {
      listener();
    }
  }

  function clearPersistedSandbox(): void {
    try {
      sessionPersistence?.remove(SANDBOX_SESSION_STORAGE_KEY);
    } catch {
      // Bỏ qua nếu không truy cập được bộ nhớ cục bộ
    }
  }

  function savePersistedSandbox(user: MeProfile): void {
    try {
      sessionPersistence?.setJson(SANDBOX_SESSION_STORAGE_KEY, {
        active: true,
        user,
      } satisfies PersistedSandboxSession);
    } catch {
      // Bỏ qua nếu không truy cập được bộ nhớ cục bộ
    }
  }

  async function runLogoutCleanups(): Promise<void> {
    const hooks = Array.from(logoutCleanups);
    await Promise.allSettled(
      hooks.map(async (fn) => {
        await fn();
      }),
    );
  }

  const store: AuthStore = {
    getState(): AuthSnapshot {
      return snapshot;
    },

    getSessionMode(): SessionMode {
      return snapshot.sessionMode;
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getAccessToken(): string | null {
      return accessToken;
    },

    setAccessToken(token: string | null): void {
      const normalized = typeof token === "string" && token.trim().length > 0 ? token.trim() : null;
      accessToken = normalized;
    },

    getSessionEpoch(): number {
      return sessionEpoch;
    },

    setHydrating(): void {
      emit({ status: "hydrating" });
    },

    setGuest(): void {
      sessionEpoch += 1;
      accessToken = null;
      clearPersistedSandbox();
      emit({ status: "guest", sessionMode: "guest", user: null });
    },

    async setSession({
      accessToken: nextAccess,
      refreshToken,
      user,
      sessionMode = "api",
    }: SetSessionInput): Promise<void> {
      const normalizedAccess = nextAccess.trim();
      if (normalizedAccess.length === 0) {
        throw new TypeError("Access token must be a non-empty string");
      }

      if (sessionMode === "api") {
        clearPersistedSandbox();
        if (refreshToken !== undefined) {
          await tokenStorage.setRefreshToken(refreshToken);
        }
      } else {
        savePersistedSandbox(user);
      }

      accessToken = normalizedAccess;
      const callback = pendingOnSignedIn;
      pendingOnSignedIn = null;

      emit({
        status: "authenticated",
        sessionMode,
        user,
        signInPromptVisible: false,
      });

      if (callback !== null) {
        try {
          await callback();
        } catch {
          // Lỗi từ hành động nối tiếp sau đăng nhập không được làm hỏng phiên vừa thiết lập
        }
      }
    },

    async setSandboxSession(user?: MeProfile): Promise<void> {
      const resolvedUser = user ?? sandboxHandlers?.getUser() ?? DEFAULT_SANDBOX_USER;
      if (user !== undefined) {
        sandboxHandlers?.syncUser?.(user);
      }
      await store.setSession({
        accessToken: SANDBOX_ACCESS_TOKEN,
        user: resolvedUser,
        sessionMode: "sandbox",
      });
    },

    async restoreSandboxSession(): Promise<MeProfile | null> {
      if (sessionPersistence === undefined) return null;
      const saved = sessionPersistence.getJson<PersistedSandboxSession | null>(
        SANDBOX_SESSION_STORAGE_KEY,
        null,
        isPersistedSandboxSession,
      );
      if (saved === null) return null;

      sandboxHandlers?.syncUser?.(saved.user);
      await store.setSession({
        accessToken: SANDBOX_ACCESS_TOKEN,
        user: saved.user,
        sessionMode: "sandbox",
      });
      return saved.user;
    },

    bindPersistenceStorage(nextStorage: AppStorage): void {
      sessionPersistence = nextStorage;
    },

    registerSandboxHandlers(handlers: SandboxHandlers): void {
      sandboxHandlers = handlers;
    },

    setUser(user: MeProfile): void {
      if (snapshot.sessionMode === "sandbox") {
        savePersistedSandbox(user);
      }
      emit({
        user,
        status: accessToken !== null ? "authenticated" : snapshot.status,
      });
    },

    setReviewLoginEnabled(enabled: boolean): void {
      emit({ reviewLoginEnabled: enabled });
    },

    openSignInPrompt(onSignedIn?: SignedInCallback): void {
      pendingOnSignedIn = onSignedIn ?? null;
      emit({ signInPromptVisible: true });
    },

    closeSignInPrompt(): void {
      pendingOnSignedIn = null;
      emit({ signInPromptVisible: false });
    },

    async clearSession(): Promise<void> {
      sessionEpoch += 1;
      accessToken = null;
      clearPersistedSandbox();
      await tokenStorage.clearRefreshToken();
      emit({
        status: "guest",
        sessionMode: "guest",
        user: null,
      });
    },

    async logout(logoutOptions?: LogoutOptions): Promise<void> {
      sessionEpoch += 1;
      const previousMode = snapshot.sessionMode;
      pendingOnSignedIn = null;
      accessToken = null;
      clearPersistedSandbox();

      if (previousMode === "api" && logoutOptions?.callRemoteLogout !== undefined) {
        try {
          const currentRefresh = await tokenStorage.getRefreshToken();
          if (currentRefresh !== null) {
            await logoutOptions.callRemoteLogout(currentRefresh);
          }
        } catch {
          // Lỗi mạng khi thu hồi token từ xa không được chặn đăng xuất cục bộ
        }
      }

      if (previousMode === "sandbox") {
        sandboxHandlers?.reset();
      }

      accessToken = null;
      await tokenStorage.clearRefreshToken();
      await runLogoutCleanups();

      emit({
        status: "guest",
        sessionMode: "guest",
        user: null,
        signInPromptVisible: false,
      });
    },

    registerLogoutCleanup(cleanup: LogoutCleanupFn): () => void {
      logoutCleanups.add(cleanup);
      return () => {
        logoutCleanups.delete(cleanup);
      };
    },
  };

  return store;
}

export const authStore: AuthStore = createAuthStore({
  appStorage: createStorage(createMemoryKeyValueStore()),
});

/** Hook React đọc trạng thái đăng nhập đồng bộ theo chuẩn React 19 `useSyncExternalStore`. */
export function useAuthState(store: AuthStore = authStore): AuthSnapshot {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
