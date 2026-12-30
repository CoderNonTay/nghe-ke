import { createMMKV, type MMKV } from "react-native-mmkv";
import {
  type AppStorage,
  createMemoryKeyValueStore,
  createStorage,
  type KeyValueStore,
} from "./key-value-storage";

/**
 * Kho lưu cặp khóa-giá trị trên MMKV v4 cho cài đặt giao diện và bản nháp (docs/10 KT-13).
 * Phần còn lại của app chỉ import từ đây, không import trực tiếp `react-native-mmkv`.
 *
 * GIỚI HẠN BẮT BUỘC:
 * - CHỈ dùng cho cài đặt ứng dụng (nền/cỡ chữ trình đọc...) và nháp soạn thảo (KT-13).
 * - KHÔNG lưu token đăng nhập hay dữ liệu bí mật (dùng secure-storage riêng ở S1-06).
 * - KHÔNG lưu tọa độ hay lịch sử vị trí người dùng (AGENTS.md Quy tắc 5).
 * - Nội dung truyện đọc ngoại tuyến (Túi Ký Ức) dùng expo-sqlite, không lưu ở đây (KT-13).
 */
export {
  createMemoryKeyValueStore,
  createStorage,
  readJson,
  writeJson,
} from "./key-value-storage";
export type { AppStorage, KeyValueStore } from "./key-value-storage";

const STORAGE_ID = "nghe-ke.app";

let mmkvInstance: MMKV | null = null;
let fallbackStore: KeyValueStore | null = null;

function getBackingStore(): KeyValueStore {
  if (fallbackStore !== null) return fallbackStore;
  try {
    if (mmkvInstance === null) {
      mmkvInstance = createMMKV({ id: STORAGE_ID });
    }
    return mmkvInstance;
  } catch {
    fallbackStore = createMemoryKeyValueStore();
    return fallbackStore;
  }
}

const mmkvStore: KeyValueStore = {
  set(key, value) {
    getBackingStore().set(key, value);
  },
  getString(key) {
    return getBackingStore().getString(key);
  },
  getNumber(key) {
    return getBackingStore().getNumber(key);
  },
  getBoolean(key) {
    return getBackingStore().getBoolean(key);
  },
  contains(key) {
    return getBackingStore().contains(key);
  },
  remove(key) {
    return getBackingStore().remove(key);
  },
};

export const storage: AppStorage = createStorage(mmkvStore);
