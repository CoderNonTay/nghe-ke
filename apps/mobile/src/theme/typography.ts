import type { TextStyle } from "react-native";
import { THEME_TOKENS } from "./tokens";

/**
 * Thang cỡ chữ và kiểu chữ dùng thống nhất toàn app (docs/07 mục 1.2 & 3.3, docs/15 S0-05).
 * - Lora (serif): đọc truyện và tiêu đề.
 * - Be Vietnam Pro (sans): giao diện, nút bấm, nhãn và chú thích.
 * - Không đặt fontWeight kèm tên phông đã tách đậm/thường để tránh lỗi khớp phông trên Android.
 * - Luôn tôn trọng cỡ chữ hệ thống (PRD mục 5.8): KHÔNG tắt allowFontScaling ở component Text.
 */
export const FONT_SIZES = {
  xs: 12,
  sm: 13,
  base: 15,
  md: 16,
  lg: 17,
  reading: 18,
  xl: 20,
  xxl: 24,
} as const;

export type FontSizeKey = keyof typeof FONT_SIZES;

export interface TypographyStyle {
  readonly fontFamily: (typeof THEME_TOKENS.fonts)[keyof typeof THEME_TOKENS.fonts];
  readonly fontSize: number;
  readonly lineHeight: number;
}

export const TYPOGRAPHY = {
  /** Tiêu đề truyện cỡ lớn — docs/07 mục 3.3 (24px Lora Bold). */
  storyTitle: {
    fontFamily: THEME_TOKENS.fonts.serifBold,
    fontSize: FONT_SIZES.xxl,
    lineHeight: 34,
  },
  /** Tiêu đề màn hình hoặc khu vực nội dung. */
  heading: {
    fontFamily: THEME_TOKENS.fonts.serifBold,
    fontSize: FONT_SIZES.xl,
    lineHeight: 28,
  },
  /** Tiêu đề thẻ truyện, mục con (≥ 17pt đậm, dùng được với màu nhấn chữ lớn). */
  subheading: {
    fontFamily: THEME_TOKENS.fonts.serifBold,
    fontSize: FONT_SIZES.lg,
    lineHeight: 24,
  },
  /** Thân văn bản đọc truyện dài, giãn dòng thoáng cho dấu tiếng Việt. */
  storyBody: {
    fontFamily: THEME_TOKENS.fonts.serif,
    fontSize: FONT_SIZES.reading,
    lineHeight: 30,
  },
  /** Nội dung giao diện, bình luận, mô tả. */
  body: {
    fontFamily: THEME_TOKENS.fonts.sans,
    fontSize: FONT_SIZES.base,
    lineHeight: 22,
  },
  /** Nội dung giao diện cần nhấn mạnh (tên tác giả, mục nổi bật). */
  bodySemiBold: {
    fontFamily: THEME_TOKENS.fonts.sansSemiBold,
    fontSize: FONT_SIZES.base,
    lineHeight: 22,
  },
  /** Chữ trên nút bấm chính/phụ. */
  button: {
    fontFamily: THEME_TOKENS.fonts.sansSemiBold,
    fontSize: FONT_SIZES.md,
    lineHeight: 22,
  },
  /** Nhãn tab, chip lọc, địa danh ngắn. */
  label: {
    fontFamily: THEME_TOKENS.fonts.sansSemiBold,
    fontSize: FONT_SIZES.sm,
    lineHeight: 18,
  },
  /** Chú thích phụ, mốc thời gian, thông tin nguồn. */
  caption: {
    fontFamily: THEME_TOKENS.fonts.sans,
    fontSize: FONT_SIZES.xs,
    lineHeight: 18,
  },
} as const satisfies Record<string, TypographyStyle & TextStyle>;

export type TypographyVariant = keyof typeof TYPOGRAPHY;
export type Typography = typeof TYPOGRAPHY;
