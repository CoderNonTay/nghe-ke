import { getEnv } from "./env";
import {
  type AppStorage,
  createMemoryKeyValueStore,
  createStorage,
} from "./key-value-storage";

export const RUNTIME_API_URL_STORAGE_KEY = "ngheke.runtime_api_url.v1";

const WHITESPACE_PATTERN = /\s/;
const TRAILING_SLASHES_PATTERN = /\/+$/;

let activeRuntimeStorage: AppStorage = createStorage(createMemoryKeyValueStore());

/** Gắn kho lưu trữ MMKV khi chạy trên thiết bị (để module thuần chạy an toàn trên Node Vitest). */
export function bindRuntimeApiConfigStorage(store: AppStorage): void {
  activeRuntimeStorage = store;
}

function resolveDefaultStorage(): AppStorage {
  return activeRuntimeStorage;
}

export function isNonProdRuntime(): boolean {
  const isDevGlobal = typeof __DEV__ !== "undefined" && __DEV__ === true;
  try {
    return isDevGlobal || getEnv().appEnv !== "production";
  } catch {
    return isDevGlobal;
  }
}

export type RuntimeApiUrlValidation =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly errorMessage: string };

/**
 * Kiểm tra và chuẩn hóa địa chỉ máy chủ API thử nghiệm (LAN / staging):
 * - Chỉ chấp nhận `http://` hoặc `https://`.
 * - Từ chối khoảng trắng, giao thức lạ (`ftp://`), tên miền rỗng hoặc cổng không hợp lệ.
 */
export function validateRuntimeApiUrl(rawUrl: string): RuntimeApiUrlValidation {
  if (typeof rawUrl !== "string") {
    return { ok: false, errorMessage: "Địa chỉ máy chủ không hợp lệ." };
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return { ok: false, errorMessage: "Vui lòng nhập địa chỉ máy chủ API (ví dụ http://192.168.1.25:4000/api/v1)." };
  }
  if (WHITESPACE_PATTERN.test(trimmed)) {
    return { ok: false, errorMessage: "Địa chỉ máy chủ không được chứa khoảng trắng." };
  }
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) {
    return {
      ok: false,
      errorMessage:
        "Địa chỉ máy chủ chưa đúng định dạng URL (cần bắt đầu bằng http:// hoặc https:// kèm tên miền hoặc IP).",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      errorMessage: "Địa chỉ máy chủ chưa đúng định dạng URL (cần bắt đầu bằng http:// hoặc https://).",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      errorMessage: "Chỉ hỗ trợ giao thức http:// hoặc https:// cho máy chủ API.",
    };
  }

  const lower = trimmed.toLowerCase();
  if (!parsed.hostname || !lower.startsWith(`${parsed.protocol}//`)) {
    return {
      ok: false,
      errorMessage: "Địa chỉ máy chủ thiếu tên miền hoặc địa chỉ IP hợp lệ.",
    };
  }

  if (parsed.port !== "") {
    const portNum = Number(parsed.port);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      return { ok: false, errorMessage: "Cổng kết nối của máy chủ không hợp lệ (1–65535)." };
    }
  }

  const normalized = parsed.href.replace(TRAILING_SLASHES_PATTERN, "");
  return { ok: true, url: normalized };
}

export function getRuntimeApiUrl(store: AppStorage = resolveDefaultStorage()): string | null {
  if (!isNonProdRuntime()) {
    return null;
  }
  const stored = store.getString(RUNTIME_API_URL_STORAGE_KEY);
  if (stored === undefined || stored.trim().length === 0) {
    return null;
  }
  const check = validateRuntimeApiUrl(stored);
  return check.ok ? check.url : null;
}

export function setRuntimeApiUrl(
  rawUrl: string,
  store: AppStorage = resolveDefaultStorage(),
): string {
  if (!isNonProdRuntime()) {
    throw new Error("Không thể đổi địa chỉ máy chủ API ở bản phát hành chính thức.");
  }
  const check = validateRuntimeApiUrl(rawUrl);
  if (!check.ok) {
    throw new Error(check.errorMessage);
  }
  store.setString(RUNTIME_API_URL_STORAGE_KEY, check.url);
  return check.url;
}

export function clearRuntimeApiUrl(store: AppStorage = resolveDefaultStorage()): void {
  store.remove(RUNTIME_API_URL_STORAGE_KEY);
}

export function getEffectiveApiBaseUrl(store: AppStorage = resolveDefaultStorage()): string {
  const override = getRuntimeApiUrl(store);
  if (override !== null) {
    return override;
  }
  return getEnv().apiUrl;
}
