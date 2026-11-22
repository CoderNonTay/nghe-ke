import React, { createContext, type ReactNode, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import { resolveTheme, type Theme } from "./resolve-theme";

export { resolveTheme, resolveThemeMode } from "./resolve-theme";
export type {
  SystemColorScheme,
  Theme,
  ThemeColors,
  ThemeMode,
  ThemeStatusBarStyle,
} from "./resolve-theme";

const ThemeContext = createContext<Theme | null>(null);

export interface ThemeProviderProps {
  readonly children: ReactNode;
}

/**
 * Cung cấp bộ màu (Giấy Dó / Đêm Phố Cổ) và thang typography theo chế độ sáng/tối của hệ thống.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const colorScheme = useColorScheme();
  const theme = useMemo(() => resolveTheme(colorScheme), [colorScheme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/** Lấy theme hiện hành từ ThemeProvider gần nhất. */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (theme === null) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return theme;
}
