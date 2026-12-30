import { describe, expect, it } from "vitest";
import { TEXT_ON_BACKGROUND_PAIRS, THEME_TOKENS } from "../src/theme/tokens";
import { VI_STRINGS } from "../src/i18n/vi";

/** Độ sáng tương đối & tỷ lệ tương phản theo WCAG 2.x. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function color(path: string): string {
  const [mode, key] = path.split(".") as ["day" | "night", string];
  return (THEME_TOKENS[mode] as Record<string, string>)[key]!;
}

describe("@nghe-ke/mobile — Token thiết kế (S0-05)", () => {
  it.each(TEXT_ON_BACKGROUND_PAIRS)("chữ %s trên %s đạt tương phản ≥ 4,5:1 (WCAG AA)", (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("màu nhấn Giấy Dó (#9E3B28) và Đêm Phố Cổ ấm (#14110F / #1D1815 / #C98A3A) đạt chuẩn DESIGN_RULES.md", () => {
    expect(THEME_TOKENS.day.background).toBe("#F6F1E7");
    expect(THEME_TOKENS.day.surface).toBe("#FDFBF7");
    expect(THEME_TOKENS.day.primaryAccessible).toBe("#9E3B28");
    expect(THEME_TOKENS.night.background).toBe("#14110F");
    expect(THEME_TOKENS.night.surface).toBe("#1D1815");
    expect(THEME_TOKENS.night.primaryAccessible).toBe("#C98A3A");
    const serialized = JSON.stringify(THEME_TOKENS).toUpperCase();
    for (const banned of ["#0F141B", "#111827", "#121417", "#F59E0B"]) {
      expect(serialized).not.toContain(banned);
    }
  });

  it("5 tab đúng docs/07 mục 2 (Tab 2 đổi sang Bảng Tin cho dễ hiểu — TD-63) và không có chữ cấm ở Phase 1A", () => {
    expect(Object.values(VI_STRINGS.tabs)).toEqual(["Bản Đồ", "Bảng Tin", "Kể Chuyện", "Túi Ký Ức", "Hồ Sơ"]);
    const all = JSON.stringify(VI_STRINGS);
    for (const banned of ["63 tỉnh", "quận/huyện", "Quận/Huyện", "Xu Vàng", "VIP", "Ngọc Kể"]) {
      expect(all).not.toContain(banned);
    }
  });
});
