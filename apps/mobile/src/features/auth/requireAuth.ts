import { type AuthStore, authStore, type SignedInCallback } from "../../lib/auth-store";

/**
 * Cổng kiểm tra tài khoản trước các hành động yêu cầu đăng nhập (docs/07 mục 5.1, docs/15 S1-06).
 * - Nếu người dùng đã đăng nhập: chạy `action` ngay và trả `true`.
 * - Nếu đang là khách: mở tấm đăng nhập `SignInSheet` và ghi nhớ `action` để tự động thực thi
 *   đúng 1 lần ngay sau khi đăng nhập thành công, đồng thời trả `false`.
 */
export function requireAuth(action: SignedInCallback, store: AuthStore = authStore): boolean {
  const state = store.getState();
  if (state.status === "authenticated" && store.getAccessToken() !== null) {
    const result = action();
    if (result !== undefined && typeof (result as Promise<void>).catch === "function") {
      void (result as Promise<void>).catch(() => undefined);
    }
    return true;
  }

  store.openSignInPrompt(action);
  return false;
}
