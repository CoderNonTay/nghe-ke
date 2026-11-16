/**
 * Bảng màu & token thiết kế "Hoài Cổ Đương Đại" (docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md Mục 1).
 */
export const THEME_TOKENS = {
  day: {
    background: "#F7F3E8", // Giấy Dó
    surface: "#FFFDF9",
    primaryAccent: "#C86D1F", // Vàng Hổ Phách (biểu tượng & chữ lớn)
    primaryAccessible: "#9A4F12", // Tương phản 5.4:1 trên Giấy Dó cho chữ thường & nút chính
    secondaryField: "#166534", // Xanh Ngọc Tre (mở khóa thực địa)
    textPrimary: "#1F2328",
    alertMystery: "#991B1B", // Đỏ Sơn Mài
  },
  night: {
    background: "#121417", // Đêm Phố Cổ
    surface: "#1C2026",
    primaryAccent: "#F59E0B", // Ánh Đèn Lồng Ấm
    primaryAccessible: "#F59E0B",
    secondaryField: "#22C55E",
    textPrimary: "#EAE6DF",
    alertMystery: "#EF4444",
  },
  fonts: {
    serif: "Lora",
    sans: "BeVietnamPro",
  },
} as const;
