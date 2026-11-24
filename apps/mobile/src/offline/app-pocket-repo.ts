import { authStore } from "../lib/auth-store";
import { storage } from "../lib/storage";
import { createPocketRepository, type PocketRepository } from "./pocket-repo";

/**
 * Kho Túi Ký Ức dùng chung cấp ứng dụng, gắn với MMKV và tự dọn sạch khi `authStore.logout()` chạy.
 * Dùng chung giữa màn hình Túi Ký Ức (`app/(tabs)/pocket.tsx`) và Trình đọc (`app/story/[id].tsx`).
 */
export const appPocketRepo: PocketRepository = createPocketRepository(storage, { authStore });
