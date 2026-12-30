/**
 * Bảng màu & token thiết kế Nghe Kể (nguồn chân lý: docs/DESIGN_RULES.md).
 *
 * - Giấy Dó (Sáng) là chế độ mặc định khi mở app lần đầu.
 * - Đêm Phố Cổ (Tối) là tông nâu mực/gỗ mun ấm (#14110F / #1D1815 / #C98A3A).
 * - Tuyệt đối cấm nền slate/navy và vàng cam neon.
 */
export const THEME_TOKENS = {
  day: {
    background: "#F6F1E7", // Giấy Dó
    surface: "#FDFBF7", // Bề mặt nâng sáng nhẹ
    surfaceSubtle: "#EFE8DA", // Bề mặt phụ (dải audio, chip nhẹ)
    primaryAccent: "#9E3B28", // Son ta / Đất nung — màu nhấn duy nhất
    primaryAccessible: "#9E3B28", // Tương phản 6,00:1 trên Giấy Dó
    secondaryField: "#2A5C55", // Chàm Cổ — tín hiệu thực địa GPS
    textPrimary: "#1E1915", // Mực nho
    textMuted: "#6B6056", // Chữ phụ
    border: "rgba(30, 25, 21, 0.08)", // Đường kẻ ngăn cách mảnh
    alertMystery: "#9E3B28", // Son ta
  },
  night: {
    background: "#14110F", // Đêm Phố Cổ (nâu mực ấm)
    surface: "#1D1815", // Gỗ mun ấm
    surfaceSubtle: "#26201C", // Bề mặt phụ
    primaryAccent: "#C98A3A", // Vàng đồng ấm / đèn lồng trầm
    primaryAccessible: "#C98A3A", // Tương phản 6,02:1 trên #1D1815
    secondaryField: "#8CBAB2", // Chàm Sương Sáng — tín hiệu thực địa GPS
    textPrimary: "#EFE7DA", // Giấy ngà ấm
    textMuted: "#A39688", // Chữ phụ ấm
    border: "rgba(239, 231, 218, 0.10)", // Đường kẻ mảnh
    alertMystery: "#E07A68", // Đất nung sáng ấm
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
