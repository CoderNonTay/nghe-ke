/**
 * Kho lưu trữ bảo mật riêng cho refresh token (docs/15 S1-06).
 *
 * QUY TẮC BẢO MẬT:
 * - Refresh token ưu tiên lưu vào kho bảo mật của hệ điều hành (Keychain iOS / Keystore Android qua expo-secure-store).
 * - Khi chạy unit test trên Node hoặc bản dev chưa cài native module bảo mật, rơi về bộ nhớ RAM tạm thời.
 * - TUYỆT ĐỐI KHÔNG lưu refresh token dạng văn bản thuần vào MMKV hay kho lưu trữ thường.
 */

export const REFRESH_TOKEN_STORAGE_KEY = "ngheke.auth.refresh_token";

export interface SecureTokenStorage {
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string): Promise<void>;
  clearRefreshToken(): Promise<void>;
}

/** Hình dạng JS API của expo-secure-store khi được nạp ở runtime. */
export interface ExpoSecureStoreLike {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/** Hình dạng JSI native module ExpoSecureStore (Expo SDK) nếu có sẵn trên globalThis.expo.modules. */
interface ExpoNativeSecureStoreLike {
  getValueWithKeyAsync(key: string, options: Record<string, unknown>): Promise<string | null>;
  setValueWithKeyAsync(
    value: string,
    key: string,
    options: Record<string, unknown>,
  ): Promise<void>;
  deleteValueWithKeyAsync(key: string, options: Record<string, unknown>): Promise<void>;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isExpoSecureStoreLike(candidate: unknown): candidate is ExpoSecureStoreLike {
  if (!isObjectRecord(candidate)) return false;
  return (
    typeof candidate.getItemAsync === "function" &&
    typeof candidate.setItemAsync === "function" &&
    typeof candidate.deleteItemAsync === "function"
  );
}

function isExpoNativeSecureStoreLike(
  candidate: unknown,
): candidate is ExpoNativeSecureStoreLike {
  if (!isObjectRecord(candidate)) return false;
  return (
    typeof candidate.getValueWithKeyAsync === "function" &&
    typeof candidate.setValueWithKeyAsync === "function" &&
    typeof candidate.deleteValueWithKeyAsync === "function"
  );
}

/** Chuẩn hóa token đầu vào; chuỗi rỗng xem như không có token. */
function normalizeToken(token: string | null | undefined): string | null {
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Adapter chỉ giữ refresh token trong bộ nhớ RAM — dùng cho unit test và fallback an toàn khi chưa có native module. */
export function createMemorySecureTokenStorage(
  initialToken: string | null = null,
): SecureTokenStorage {
  let storedToken: string | null = normalizeToken(initialToken);

  return {
    async getRefreshToken(): Promise<string | null> {
      return storedToken;
    },
    async setRefreshToken(token: string): Promise<void> {
      storedToken = normalizeToken(token);
    },
    async clearRefreshToken(): Promise<void> {
      storedToken = null;
    },
  };
}

/** Bọc JS API của expo-secure-store thành SecureTokenStorage. */
export function createExpoSecureTokenStorage(
  store: ExpoSecureStoreLike,
  storageKey = REFRESH_TOKEN_STORAGE_KEY,
): SecureTokenStorage {
  return {
    async getRefreshToken(): Promise<string | null> {
      const raw = await store.getItemAsync(storageKey);
      return normalizeToken(raw);
    },
    async setRefreshToken(token: string): Promise<void> {
      const normalized = normalizeToken(token);
      if (normalized === null) {
        await store.deleteItemAsync(storageKey);
        return;
      }
      await store.setItemAsync(storageKey, normalized);
    },
    async clearRefreshToken(): Promise<void> {
      await store.deleteItemAsync(storageKey);
    },
  };
}

function createExpoNativeSecureTokenStorage(
  nativeStore: ExpoNativeSecureStoreLike,
  storageKey = REFRESH_TOKEN_STORAGE_KEY,
): SecureTokenStorage {
  return {
    async getRefreshToken(): Promise<string | null> {
      const raw = await nativeStore.getValueWithKeyAsync(storageKey, {});
      return normalizeToken(raw);
    },
    async setRefreshToken(token: string): Promise<void> {
      const normalized = normalizeToken(token);
      if (normalized === null) {
        await nativeStore.deleteValueWithKeyAsync(storageKey, {});
        return;
      }
      await nativeStore.setValueWithKeyAsync(normalized, storageKey, {});
    },
    async clearRefreshToken(): Promise<void> {
      await nativeStore.deleteValueWithKeyAsync(storageKey, {});
    },
  };
}

export type DynamicModuleLoader = (moduleName: string) => unknown;

function getRuntimeDynamicRequire(): DynamicModuleLoader | null {
  const globalRecord = globalThis as Record<string, unknown>;
  return typeof globalRecord.require === "function"
    ? (globalRecord.require as DynamicModuleLoader)
    : null;
}

function getExpoNativeSecureStore(): ExpoNativeSecureStoreLike | null {
  const globalRecord = globalThis as Record<string, unknown>;
  const expoObj = globalRecord.expo;
  if (!isObjectRecord(expoObj)) return null;
  const modulesObj = expoObj.modules;
  if (!isObjectRecord(modulesObj)) return null;
  const candidate = modulesObj.ExpoSecureStore;
  return isExpoNativeSecureStoreLike(candidate) ? candidate : null;
}

/**
 * Tự động chọn kho bảo mật tốt nhất có sẵn ở runtime:
 * 1. Native module ExpoSecureStore (Expo JSI trên iOS Keychain / Android Keystore)
 * 2. Module `expo-secure-store` nạp động qua loader/require có kiểm tra hình dạng
 * 3. Fallback bộ nhớ RAM an toàn (không bao giờ ghi plain text xuống MMKV).
 */
export function createDefaultSecureTokenStorage(
  moduleLoader?: DynamicModuleLoader,
): SecureTokenStorage {
  const secureStoreModuleName = ["expo", "secure", "store"].join("-");

  if (moduleLoader !== undefined) {
    try {
      const loaded = moduleLoader(secureStoreModuleName);
      if (isExpoSecureStoreLike(loaded)) {
        return createExpoSecureTokenStorage(loaded);
      }
    } catch {
      // Rơi xuống bước kiểm tra kế tiếp hoặc fallback bộ nhớ an toàn
    }
  }

  const nativeStore = getExpoNativeSecureStore();
  if (nativeStore !== null) {
    return createExpoNativeSecureTokenStorage(nativeStore);
  }

  const runtimeRequire = getRuntimeDynamicRequire();
  if (runtimeRequire !== null) {
    try {
      const loaded = runtimeRequire(secureStoreModuleName);
      if (isExpoSecureStoreLike(loaded)) {
        return createExpoSecureTokenStorage(loaded);
      }
    } catch {
      // Chưa cài expo-secure-store ở môi trường hiện tại
    }
  }

  return createMemorySecureTokenStorage();
}

export const secureStorage: SecureTokenStorage = createDefaultSecureTokenStorage();
