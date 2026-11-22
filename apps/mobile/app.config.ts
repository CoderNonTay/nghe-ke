import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Ba biến thể build (docs/15 S0-05): development (dev client), preview (trỏ staging), production.
 * Đặt APP_ENV trong eas.json; mỗi biến thể có Bundle ID riêng để cài song song trên một máy.
 * Bundle ID gốc "vn.ngheke.app" đã chốt — đổi sau này sẽ mất liên kết OAuth, thông báo đẩy, deep link.
 */
type AppEnv = "development" | "preview" | "production";

const APP_ENV: AppEnv = (["development", "preview", "production"] as const).includes(process.env.APP_ENV as AppEnv)
  ? (process.env.APP_ENV as AppEnv)
  : "development";

const VARIANTS: Record<AppEnv, { nameSuffix: string; idSuffix: string; apiUrl: string }> = {
  development: { nameSuffix: " (Dev)", idSuffix: ".dev", apiUrl: "http://localhost:4000/api/v1" },
  preview: { nameSuffix: " (Thử)", idSuffix: ".preview", apiUrl: "https://api.staging.ngheke.vn/api/v1" },
  production: { nameSuffix: "", idSuffix: "", apiUrl: "https://api.ngheke.vn/api/v1" },
};
const variant = VARIANTS[APP_ENV];

// Giữ hằng số màu tại đây thay vì import từ src/ để expo config luôn chạy thuần trong Node;
// test/app-config.test.ts khóa hai màu này trùng khớp với THEME_TOKENS (tokens.ts).
const DAY_BACKGROUND = "#F7F3E8"; // Giấy Dó — trùng THEME_TOKENS.day.background
const NIGHT_BACKGROUND = "#121417"; // Đêm Phố Cổ — trùng THEME_TOKENS.night.background

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Nghe Kể${variant.nameSuffix}`,
  slug: "nghe-ke",
  version: "0.1.0",
  scheme: "ngheke",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  // Nền gốc khớp chế độ mặc định "day" (Giấy Dó) của resolveThemeMode; màn hình chờ tự theo sáng/tối bên dưới
  backgroundColor: DAY_BACKGROUND,
  locales: {
    vi: "./locales/vi.json",
    en: "./locales/en.json",
  },
  ios: {
    bundleIdentifier: `vn.ngheke.app${variant.idSuffix}`,
    supportsTablet: false,
    usesAppleSignIn: true,
    // ITSAppUsesNonExemptEncryption = false: chỉ dùng HTTPS/TLS của hệ điều hành (docs/16 mục 5.2)
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      // Chỉ "Khi đang dùng ứng dụng"; KHÔNG có quyền vị trí nền (docs/09, docs/15 S3-01)
      NSLocationWhenInUseUsageDescription:
        "Nghe Kể dùng vị trí khi bạn bấm Quét quanh đây để mở khóa miễn phí các câu chuyện quanh bạn. Vị trí của bạn không hiển thị với ai và không được lưu thành lịch sử di chuyển.",
    },
  },
  android: {
    package: `vn.ngheke.app${variant.idSuffix}`,
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
    blockedPermissions: ["android.permission.ACCESS_BACKGROUND_LOCATION"],
  },
  plugins: [
    "expo-router",
    "expo-status-bar",
    "expo-font",
    [
      "expo-splash-screen",
      {
        backgroundColor: DAY_BACKGROUND,
        dark: {
          backgroundColor: NIGHT_BACKGROUND,
        },
      },
    ],
  ],
  extra: {
    appEnv: APP_ENV,
    apiUrl: process.env.API_URL ?? variant.apiUrl,
  },
});
