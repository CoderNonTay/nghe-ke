import type { ColorSchemeName } from "react-native";
import { THEME_TOKENS } from "./tokens";
import { TYPOGRAPHY, type Typography } from "./typography";

export type ThemeMode = "day" | "night";
export type ThemeColors = (typeof THEME_TOKENS)[ThemeMode];
export type ThemeStatusBarStyle = "dark" | "light";
export type SystemColorScheme = ColorSchemeName | "unspecified" | null | undefined;

export interface Theme {
  readonly mode: ThemeMode;
  readonly isDark: boolean;
  readonly statusBarStyle: ThemeStatusBarStyle;
  readonly colors: ThemeColors;
  readonly fonts: typeof THEME_TOKENS.fonts;
  readonly typography: Typography;
}

/**
 * Ánh xạ chế độ màu hệ thống (useColorScheme) sang bộ màu Nghe Kể (docs/07 mục 1.1):
 * - "dark" → "night" (Đêm Phố Cổ)
 * - "light" hoặc không xác định (null / undefined / "unspecified") → "day" (Giấy Dó)
 */
export function resolveThemeMode(colorScheme: SystemColorScheme): ThemeMode {
  return colorScheme === "dark" ? "night" : "day";
}

/** Dựng đối tượng theme hoàn chỉnh từ chế độ màu hệ thống, dùng đúng token trong tokens.ts. */
export function resolveTheme(colorScheme: SystemColorScheme): Theme {
  const mode = resolveThemeMode(colorScheme);
  const isDark = mode === "night";

  return {
    mode,
    isDark,
    statusBarStyle: isDark ? "light" : "dark",
    colors: THEME_TOKENS[mode],
    fonts: THEME_TOKENS.fonts,
    typography: TYPOGRAPHY,
  };
}
