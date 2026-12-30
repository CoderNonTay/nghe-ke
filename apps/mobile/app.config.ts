import type { ConfigContext, ExpoConfig } from "expo/config";
import {
  withAndroidManifest,
  withAppBuildGradle,
  withProjectBuildGradle,
} from "expo/config-plugins";

/**
 * Ba biến thể build (docs/15 S0-05): development (dev client), preview (trỏ staging), production.
 * Đặt APP_ENV trong eas.json; mỗi biến thể có Bundle ID riêng để cài song song trên một máy.
 * Bundle ID gốc "vn.ngheke.app" đã chốt — đổi sau này sẽ mất liên kết OAuth, thông báo đẩy, deep link.
 */
type AppEnv = "development" | "preview" | "production";

const APP_ENV: AppEnv = (["development", "preview", "production"] as const).includes(
  process.env.APP_ENV as AppEnv,
)
  ? (process.env.APP_ENV as AppEnv)
  : "development";

const VARIANTS: Record<AppEnv, { nameSuffix: string; idSuffix: string; apiUrl: string }> = {
  development: { nameSuffix: " (Dev)", idSuffix: ".dev", apiUrl: "http://localhost:4000/api/v1" },
  preview: { nameSuffix: " (Thử)", idSuffix: ".preview", apiUrl: "https://api.staging.ngheke.vn/api/v1" },
  production: { nameSuffix: "", idSuffix: "", apiUrl: "https://api.ngheke.vn/api/v1" },
};
const variant = VARIANTS[APP_ENV];

const LOCATION_WHEN_IN_USE_PERMISSION_VI =
  "Nghe Kể dùng vị trí hiện tại để hiển thị bạn trên bản đồ Việt Nam và mở khóa miễn phí truyện tại địa điểm.";

const CAMERA_AR_PERMISSION_VI =
  "Nghe Kể cần quyền máy ảnh để hiển thị hiện vật và điểm kể chuyện 3D trong không gian AR (chỉ xem trực tiếp, không ghi hay tải lên).";

// Giữ hằng số màu tại đây thay vì import từ src/ để expo config luôn chạy thuần trong Node;
// test/app-config.test.ts khóa hai màu này trùng khớp với THEME_TOKENS (tokens.ts).
const DAY_BACKGROUND = "#F6F1E7"; // Giấy Dó — trùng THEME_TOKENS.day.background
const NIGHT_BACKGROUND = "#14110F"; // Đêm Phố Cổ — trùng THEME_TOKENS.night.background

function withNonProdCleartextTraffic(config: ExpoConfig): ExpoConfig {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) {
      application.$ = {
        ...(application.$ ?? {}),
        "android:usesCleartextTraffic": "true",
      };
    }
    return mod;
  });
}

function withAndroidReleaseBuildWorkarounds(config: ExpoConfig): ExpoConfig {
  let updated = withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== "groovy") return mod;
    let contents = mod.modResults.contents;
    if (!contents.includes("ExtraTranslation")) {
      if (/\blint\s*\{/.test(contents)) {
        contents = contents.replace(/\blint\s*\{/, 'lint {\n        disable += "ExtraTranslation"');
      } else {
        contents = contents.replace(
          /\bandroid\s*\{/,
          'android {\n    lint {\n        disable += "ExtraTranslation"\n    }',
        );
      }
    }
    if (!contents.includes("../../../.tmp/c0")) {
      contents = contents.replace(
        /\bandroid\s*\{/,
        [
          "android {",
          "    externalNativeBuild {",
          "        cmake {",
          '            buildStagingDirectory = new File(rootProject.projectDir, "../../../.tmp/c0").canonicalFile',
          "        }",
          "    }",
        ].join("\n"),
      );
    }
    if (!contents.includes('arguments("-DCMAKE_OBJECT_PATH_MAX=240")')) {
      contents = contents.replace(
        /\bdefaultConfig\s*\{/,
        [
          "defaultConfig {",
          "        externalNativeBuild {",
          "            cmake {",
          '                arguments("-DCMAKE_OBJECT_PATH_MAX=240")',
          "            }",
          "        }",
        ].join("\n"),
      );
    }
    mod.modResults.contents = contents;
    return mod;
  });

  updated = withProjectBuildGradle(updated, (mod) => {
    if (mod.modResults.language !== "groovy") return mod;
    const contents = mod.modResults.contents;
    if (!contents.includes("../../../.tmp/c")) {
      const cmakeShortStagingBlock = [
        "// Rút ngắn đường dẫn CMake/Ninja trên Windows (< 260 ký tự cho worklets / nitro-modules)",
        "def cxxIdx = 0",
        "subprojects {",
        "    afterEvaluate { project ->",
        '        if (project.hasProperty("android") && project.android.externalNativeBuild?.cmake?.path != null) {',
        `            project.android.externalNativeBuild.cmake.buildStagingDirectory = new File(rootProject.projectDir, "../../../.tmp/c${"$"}{++cxxIdx}").canonicalFile`,
        '            project.android.defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")',
        "        }",
        "    }",
        "}",
        "",
      ].join("\n");

      const expoRootMarker = 'apply plugin: "expo-root-project"';
      const rnRootMarker = 'apply plugin: "com.facebook.react.rootproject"';
      if (contents.includes(expoRootMarker)) {
        mod.modResults.contents = contents.replace(
          expoRootMarker,
          `${cmakeShortStagingBlock}${expoRootMarker}`,
        );
      } else if (contents.includes(rnRootMarker)) {
        mod.modResults.contents = contents.replace(
          rnRootMarker,
          `${cmakeShortStagingBlock}${rnRootMarker}`,
        );
      } else {
        mod.modResults.contents = `${contents.trimEnd()}\n\n${cmakeShortStagingBlock}`;
      }
    }
    return mod;
  });

  return updated;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const baseConfig: ExpoConfig = {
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
        NSLocationWhenInUseUsageDescription: LOCATION_WHEN_IN_USE_PERMISSION_VI,
      },
    },
    android: {
      package: `vn.ngheke.app${variant.idSuffix}`,
      permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "CAMERA"],
      blockedPermissions: [
        "android.permission.ACCESS_BACKGROUND_LOCATION",
        "android.permission.RECORD_AUDIO",
      ],
    },
    plugins: [
      "expo-router",
      "expo-status-bar",
      "expo-font",
      [
        "expo-location",
        {
          locationWhenInUsePermission: LOCATION_WHEN_IN_USE_PERMISSION_VI,
          isAndroidForegroundServiceEnabled: false,
          isAndroidBackgroundLocationEnabled: false,
        },
      ],
      [
        "expo-camera",
        {
          cameraPermission: CAMERA_AR_PERMISSION_VI,
          recordAudioAndroid: false,
          microphonePermission: false,
        },
      ],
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
  };

  let configured = withAndroidReleaseBuildWorkarounds(baseConfig);
  if (APP_ENV !== "production") {
    configured = withNonProdCleartextTraffic(configured);
  }
  return configured;
};
