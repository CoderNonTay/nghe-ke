import { describe, expect, it } from "vitest";
import { resolveTheme, resolveThemeMode } from "../src/theme/resolve-theme";
import { THEME_TOKENS } from "../src/theme/tokens";
import { FONT_SIZES, TYPOGRAPHY, type TypographyVariant } from "../src/theme/typography";

const REGISTERED_FONTS = new Set<string>(Object.values(THEME_TOKENS.fonts));
const SERIF_VARIANTS: readonly TypographyVariant[] = ["storyTitle", "heading", "subheading", "storyBody"];
const SANS_VARIANTS: readonly TypographyVariant[] = ["body", "bodySemiBold", "button", "label", "caption"];

describe("@nghe-ke/mobile — Thang typography (TD-13)", () => {
  it("mọi kiểu chữ chỉ dùng tên phông đã đăng ký trong THEME_TOKENS.fonts", () => {
    for (const [name, style] of Object.entries(TYPOGRAPHY)) {
      expect(REGISTERED_FONTS.has(style.fontFamily), name).toBe(true);
    }
  });

  it("Lora dùng cho đọc truyện & tiêu đề; Be Vietnam Pro dùng cho giao diện", () => {
    const serifFonts = new Set<string>([THEME_TOKENS.fonts.serif, THEME_TOKENS.fonts.serifBold]);
    const sansFonts = new Set<string>([THEME_TOKENS.fonts.sans, THEME_TOKENS.fonts.sansSemiBold]);

    for (const variant of SERIF_VARIANTS) {
      expect(serifFonts.has(TYPOGRAPHY[variant].fontFamily), variant).toBe(true);
    }
    for (const variant of SANS_VARIANTS) {
      expect(sansFonts.has(TYPOGRAPHY[variant].fontFamily), variant).toBe(true);
    }
    expect(SERIF_VARIANTS.length + SANS_VARIANTS.length).toBe(Object.keys(TYPOGRAPHY).length);
  });

  it("tiêu đề truyện đúng 24pt Lora Bold theo docs/07 mục 3.3", () => {
    expect(TYPOGRAPHY.storyTitle.fontFamily).toBe(THEME_TOKENS.fonts.serifBold);
    expect(TYPOGRAPHY.storyTitle.fontSize).toBe(24);
  });

  it("thang cỡ chữ tăng dần và giãn dòng thoáng cho dấu tiếng Việt", () => {
    const sizes = Object.values(FONT_SIZES);
    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    }

    for (const [name, style] of Object.entries(TYPOGRAPHY)) {
      expect(style.fontSize, name).toBeGreaterThan(0);
      expect(style.lineHeight / style.fontSize, name).toBeGreaterThanOrEqual(1.3);
    }
    expect(TYPOGRAPHY.storyBody.lineHeight / TYPOGRAPHY.storyBody.fontSize).toBeGreaterThanOrEqual(1.5);
  });

  it("không ép fontWeight kèm tên phông riêng và không tắt allowFontScaling", () => {
    for (const [name, style] of Object.entries(TYPOGRAPHY)) {
      expect("fontWeight" in style, name).toBe(false);
      expect("allowFontScaling" in style, name).toBe(false);
    }
  });
});

describe("@nghe-ke/mobile — Chọn bộ màu theo hệ thống (TD-13)", () => {
  it("chế độ sáng của hệ thống chọn Giấy Dó và StatusBar tối", () => {
    const theme = resolveTheme("light");
    expect(theme.mode).toBe("day");
    expect(theme.isDark).toBe(false);
    expect(theme.statusBarStyle).toBe("dark");
    expect(theme.colors).toBe(THEME_TOKENS.day);
    expect(theme.fonts).toBe(THEME_TOKENS.fonts);
    expect(theme.typography).toBe(TYPOGRAPHY);
  });

  it("chế độ tối của hệ thống chọn Đêm Phố Cổ và StatusBar sáng", () => {
    const theme = resolveTheme("dark");
    expect(theme.mode).toBe("night");
    expect(theme.isDark).toBe(true);
    expect(theme.statusBarStyle).toBe("light");
    expect(theme.colors).toBe(THEME_TOKENS.night);
    expect(theme.fonts).toBe(THEME_TOKENS.fonts);
    expect(theme.typography).toBe(TYPOGRAPHY);
  });

  it("khi hệ thống không báo chế độ màu (null / undefined / unspecified) thì rơi về Giấy Dó", () => {
    for (const scheme of [null, undefined, "unspecified"] as const) {
      expect(resolveThemeMode(scheme)).toBe("day");
      const theme = resolveTheme(scheme);
      expect(theme.colors).toBe(THEME_TOKENS.day);
      expect(theme.statusBarStyle).toBe("dark");
    }
  });
});
