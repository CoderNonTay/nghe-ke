/**
 * Lớp logic thuần cho kho lưu cặp khóa-giá trị cục bộ (docs/10 KT-13).
 * Tách khỏi react-native-mmkv để kiểm thử trực tiếp trên Node bằng Vitest mà không cần module native.
 *
 * GIỚI HẠN BẮT BUỘC:
 * - CHỈ dùng cho cài đặt giao diện (nền/cỡ chữ trình đọc...) và nháp soạn thảo (KT-13).
 * - KHÔNG lưu token đăng nhập hay dữ liệu bí mật (dùng secure-storage riêng ở S1-06).
 * - KHÔNG lưu tọa độ hay lịch sử vị trí người dùng (AGENTS.md Quy tắc 5).
 * - Nội dung truyện đọc ngoại tuyến (Túi Ký Ức) dùng expo-sqlite, không lưu ở đây (KT-13).
 */

/** Giao diện tối thiểu khớp với các phương thức cơ bản của MMKV v4. */
export interface KeyValueStore {
  set(key: string, value: string | number | boolean): void;
  getString(key: string): string | undefined;
  getNumber(key: string): number | undefined;
  getBoolean(key: string): boolean | undefined;
  contains(key: string): boolean;
  remove(key: string): boolean;
}

/** Giao diện mỏng mà phần còn lại của app sử dụng thay vì import react-native-mmkv trực tiếp. */
export interface AppStorage {
  getString(key: string): string | undefined;
  setString(key: string, value: string): void;
  getNumber(key: string): number | undefined;
  setNumber(key: string, value: number): void;
  getBoolean(key: string): boolean | undefined;
  setBoolean(key: string, value: boolean): void;
  getJson<T>(key: string, fallback: T): T;
  getJson<T, F = T>(key: string, fallback: F, isValid: (value: unknown) => value is T): T | F;
  setJson<T>(key: string, value: T): void;
  contains(key: string): boolean;
  remove(key: string): boolean;
}

/**
 * Đọc giá trị JSON có kiểu từ kho lưu trữ.
 * Nếu khóa chưa tồn tại, chuỗi JSON hỏng hoặc không đạt hàm kiểm tra kiểu, trả về `fallback` (không ném lỗi).
 */
export function readJson<T>(store: Pick<KeyValueStore, "getString">, key: string, fallback: T): T;
export function readJson<T, F = T>(
  store: Pick<KeyValueStore, "getString">,
  key: string,
  fallback: F,
  isValid: (value: unknown) => value is T,
): T | F;
export function readJson<T, F = T>(
  store: Pick<KeyValueStore, "getString">,
  key: string,
  fallback: F,
  isValid?: (value: unknown) => value is T,
): T | F {
  const raw = store.getString(key);
  if (raw === undefined) return fallback;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValid !== undefined) {
      return isValid(parsed) ? parsed : fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

/** Ghi giá trị có kiểu dưới dạng chuỗi JSON; từ chối giá trị không tuần tự hóa được (ví dụ undefined). */
export function writeJson<T>(store: Pick<KeyValueStore, "set">, key: string, value: T): void {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new TypeError(`Cannot serialize value for storage key "${key}" to JSON`);
  }
  store.set(key, serialized);
}

/** Tạo lớp bọc mỏng trên một KeyValueStore (MMKV thật ở runtime hoặc bản in-memory trong test). */
export function createStorage(store: KeyValueStore): AppStorage {
  function getJson<T>(key: string, fallback: T): T;
  function getJson<T, F = T>(key: string, fallback: F, isValid: (value: unknown) => value is T): T | F;
  function getJson<T, F = T>(
    key: string,
    fallback: F,
    isValid?: (value: unknown) => value is T,
  ): T | F {
    return isValid === undefined ? readJson(store, key, fallback) : readJson(store, key, fallback, isValid);
  }

  return {
    getString(key) {
      return store.getString(key);
    },
    setString(key, value) {
      store.set(key, value);
    },
    getNumber(key) {
      return store.getNumber(key);
    },
    setNumber(key, value) {
      store.set(key, value);
    },
    getBoolean(key) {
      return store.getBoolean(key);
    },
    setBoolean(key, value) {
      store.set(key, value);
    },
    getJson,
    setJson(key, value) {
      writeJson(store, key, value);
    },
    contains(key) {
      return store.contains(key);
    },
    remove(key) {
      return store.remove(key);
    },
  };
}

/** Bản lưu trong bộ nhớ cho unit test trên Node (không phụ thuộc module native). */
export function createMemoryKeyValueStore(): KeyValueStore {
  const entries = new Map<string, string | number | boolean>();

  return {
    set(key, value) {
      entries.set(key, value);
    },
    getString(key) {
      const value = entries.get(key);
      return typeof value === "string" ? value : undefined;
    },
    getNumber(key) {
      const value = entries.get(key);
      return typeof value === "number" ? value : undefined;
    },
    getBoolean(key) {
      const value = entries.get(key);
      return typeof value === "boolean" ? value : undefined;
    },
    contains(key) {
      return entries.has(key);
    },
    remove(key) {
      return entries.delete(key);
    },
  };
}
