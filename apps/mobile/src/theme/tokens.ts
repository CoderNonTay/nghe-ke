/**
 * Bảng màu & token thiết kế Cartographic Editorial Monograph ("Giấy Dó" / "Đêm Phố Cổ", docs/07 mục 1).
 *
 * Quy tắc tương phản (test/tokens.test.ts kiểm tự động):
 * - Mọi màu dùng cho CHỮ THƯỜNG phải đạt ≥ 4,5:1 trên nền của chế độ đó.
 * - day.primaryAccent (#C86D1F) chỉ đạt ~3,3:1 trên Giấy Dó → CHỈ dùng cho biểu tượng, viền, chữ đậm ≥ 17 px.
 *   Chữ nhấn trên nền sáng dùng day.primaryAccessible (#9A4F12).
 */
export const THEME_TOKENS = {
  day: {
    background: "#F7F3E8", // Giấy Dó
    surface: "#FFFDF9",
    primaryAccent: "#C86D1F", // Vàng Hổ Phách — biểu tượng, chữ lớn
    primaryAccessible: "#9A4F12", // chữ nhấn, nút chính trên nền sáng
    secondaryField: "#2A5C55", // Chàm Cổ — đang ở trong vùng mở khóa
    textPrimary: "#1F2328",
    textMuted: "#5B5F66",
    border: "#E2DCCB",
    alertMystery: "#991B1B", // Đỏ Sơn Mài
  },
  night: {
    background: "#121417", // Đêm Phố Cổ
    surface: "#1C2026",
    primaryAccent: "#F59E0B", // Ánh Đèn Lồng Ấm
    primaryAccessible: "#F59E0B",
    secondaryField: "#8CBAB2", // Chàm Sương Sáng — đạt ≥ 4,5:1 trên Đêm Phố Cổ & Sơn Mài
    textPrimary: "#EAE6DF",
    textMuted: "#9CA3AF",
    border: "#2C313A",
    alertMystery: "#EF4444",
  },
  /** Tên họ phông đăng ký trong app/_layout.tsx (Lora, Be Vietnam Pro — giấy phép SIL OFL 1.1). */
  fonts: {
    serif: "Lora",
    serifBold: "Lora-Bold",
    sans: "BeVietnamPro",
    sansSemiBold: "BeVietnamPro-SemiBold",
  },
} as const;

/** Các cặp chữ/nền được phép dùng cho chữ thường — test bắt buộc ≥ 4,5:1. */
export const TEXT_ON_BACKGROUND_PAIRS = [
  ["day.textPrimary", "day.background"],
  ["day.textPrimary", "day.surface"],
  ["day.textMuted", "day.background"],
  ["day.textMuted", "day.surface"],
  ["day.primaryAccessible", "day.background"],
  ["day.primaryAccessible", "day.surface"],
  ["day.secondaryField", "day.background"],
  ["day.alertMystery", "day.background"],
  ["night.textPrimary", "night.background"],
  ["night.textPrimary", "night.surface"],
  ["night.textMuted", "night.background"],
  ["night.textMuted", "night.surface"],
  ["night.primaryAccessible", "night.background"],
  ["night.primaryAccessible", "night.surface"],
  ["night.secondaryField", "night.background"],
  ["night.alertMystery", "night.background"],
] as const;
