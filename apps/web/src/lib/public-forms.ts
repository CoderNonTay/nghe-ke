/**
 * Cấu hình hai biểu mẫu của trang đích (docs/15 S0-06). Chưa có API nên dữ liệu đi vào
 * một dịch vụ biểu mẫu bên ngoài; trang chỉ dẫn link, không tự giữ dữ liệu người dùng.
 * Biến chưa đặt hoặc sai dạng → null, trang hiện "sắp mở" thay vì giả vờ đã nhận.
 */
export interface PublicForms {
  waitlistUrl: string | null;
  storyUrl: string | null;
  contactEmail: string | null;
}

function httpsUrl(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function email(value: string | undefined): string | null {
  const v = value?.trim();
  return v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null;
}

export function readPublicForms(env: Record<string, string | undefined> = process.env): PublicForms {
  return {
    waitlistUrl: httpsUrl(env.NEXT_PUBLIC_WAITLIST_FORM_URL),
    storyUrl: httpsUrl(env.NEXT_PUBLIC_STORY_FORM_URL),
    contactEmail: email(env.NEXT_PUBLIC_CONTACT_EMAIL),
  };
}
