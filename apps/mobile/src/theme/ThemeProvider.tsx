import {
  type AntiqueMapArtStyle,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  isAntiqueMapArtStyle,
} from "@nghe-ke/shared";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { storage } from "../lib/storage";
import { CARTOGRAPHY_PALETTE, CATEGORY_ACCENTS, SURFACE_LAYERS } from "./design-system";
import { resolveTheme, type Theme, type ThemeMode } from "./resolve-theme";

export type {
  SystemColorScheme,
  Theme,
  ThemeColors,
  ThemeMode,
  ThemeStatusBarStyle,
} from "./resolve-theme";
export { resolveTheme, resolveThemeMode } from "./resolve-theme";

export const THEME_OVERRIDE_STORAGE_KEY = "prefs.themeOverride";
export const MAP_ART_STYLE_STORAGE_KEY = "prefs.mapArtStyle";

/**
 * Chế độ mặc định khi mở app lần đầu là Giấy Dó ("day") theo docs/DESIGN_RULES.md.
 * Chỉ theo hệ thống khi người dùng chủ động chọn "system".
 */
function readPersistedThemeOverride(): ThemeMode | null {
  try {
    const raw = storage.getString(THEME_OVERRIDE_STORAGE_KEY);
    if (raw === "day" || raw === "night") return raw;
    if (raw === "system") return null;
  } catch {
    // Dự phòng an toàn khi chạy trong môi trường test không có MMKV native
  }
  return "day";
}

function readPersistedMapArtStyle(): AntiqueMapArtStyle {
  try {
    const raw = storage.getString(MAP_ART_STYLE_STORAGE_KEY);
    if (isAntiqueMapArtStyle(raw)) return raw;
  } catch {
    // Dự phòng an toàn
  }
  return DEFAULT_ANTIQUE_MAP_ART_STYLE;
}

const ThemeContext = createContext<Theme | null>(null);

export interface ThemeControl {
  readonly overrideMode: ThemeMode | null;
  readonly setOverrideMode: (mode: ThemeMode | null) => void;
  readonly toggleTheme: () => void;
  readonly mapArtStyle: AntiqueMapArtStyle;
  readonly setMapArtStyle: (style: AntiqueMapArtStyle) => void;
}

const ThemeControlContext = createContext<ThemeControl>({
  overrideMode: "day",
  setOverrideMode: () => undefined,
  toggleTheme: () => undefined,
  mapArtStyle: DEFAULT_ANTIQUE_MAP_ART_STYLE,
  setMapArtStyle: () => undefined,
});

export interface ThemeProviderProps {
  readonly children: ReactNode;
}

/**
 * Cung cấp bộ màu (Giấy Dó mặc định / Đêm Phố Cổ ấm), thang typography và phong cách Bản đồ 2D Cổ
 * (`woodblock` | `inkwash` | `hybrid`), lưu bền qua MMKV.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const colorScheme = useColorScheme();
  const [overrideMode, setOverrideModeState] = useState<ThemeMode | null>(() =>
    readPersistedThemeOverride(),
  );
  const [mapArtStyle, setMapArtStyleState] = useState<AntiqueMapArtStyle>(() =>
    readPersistedMapArtStyle(),
  );

  const setOverrideMode = useCallback((mode: ThemeMode | null) => {
    setOverrideModeState(mode);
    try {
      storage.setString(THEME_OVERRIDE_STORAGE_KEY, mode === null ? "system" : mode);
    } catch {
      // Bỏ qua lỗi lưu trong test sandbox
    }
  }, []);

  const setMapArtStyle = useCallback((style: AntiqueMapArtStyle) => {
    setMapArtStyleState(style);
    try {
      storage.setString(MAP_ART_STYLE_STORAGE_KEY, style);
    } catch {
      // Bỏ qua lỗi lưu trong test sandbox
    }
  }, []);

  const effectiveScheme =
    overrideMode === "night" ? "dark" : overrideMode === "day" ? "light" : colorScheme;

  const theme = useMemo(() => resolveTheme(effectiveScheme), [effectiveScheme]);

  const control = useMemo<ThemeControl>(
    () => ({
      overrideMode,
      setOverrideMode,
      toggleTheme: () => {
        const next: ThemeMode = (overrideMode ?? theme.mode) === "night" ? "day" : "night";
        setOverrideMode(next);
      },
      mapArtStyle,
      setMapArtStyle,
    }),
    [mapArtStyle, overrideMode, setMapArtStyle, setOverrideMode, theme.mode],
  );

  return (
    <ThemeControlContext.Provider value={control}>
      <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
    </ThemeControlContext.Provider>
  );
}

/** Lấy theme hiện hành từ ThemeProvider gần nhất. */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (theme === null) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return theme;
}

export function useThemeControl(): ThemeControl {
  return useContext(ThemeControlContext);
}

/** Lấy bộ lớp bề mặt, bảng màu bản đồ 2D và màu nhấn danh mục khớp với chế độ theme hiện tại. */
export function useThemeSurfaces() {
  const theme = useTheme();
  return {
    theme,
    surfaces: SURFACE_LAYERS[theme.mode],
    cartography: CARTOGRAPHY_PALETTE[theme.mode],
    categoryAccents: CATEGORY_ACCENTS[theme.mode],
  };
}
