import Constants from "expo-constants";
import { type MobileEnv, parseEnv } from "./parse-env";

export { APP_ENVS, parseEnv } from "./parse-env";
export type { AppEnv, EnvInput, ExtraConfig, MobileEnv, PublicEnvVars } from "./parse-env";

let cachedEnv: MobileEnv | null = null;

/**
 * Đọc cấu hình runtime của app mobile từ app.config.ts (Constants.expoConfig.extra)
 * và biến EXPO_PUBLIC_* (nếu được truyền lúc chạy/build). Thiếu giá trị bắt buộc sẽ ném lỗi rõ ràng.
 */
export function getEnv(): MobileEnv {
  if (cachedEnv !== null) return cachedEnv;

  // Truy cập trực tiếp process.env.EXPO_PUBLIC_* để Metro có thể thay thế tĩnh khi đóng gói
  const publicAppEnv =
    typeof process !== "undefined" ? process.env.EXPO_PUBLIC_APP_ENV : undefined;
  const publicApiUrl =
    typeof process !== "undefined" ? process.env.EXPO_PUBLIC_API_URL : undefined;

  cachedEnv = parseEnv({
    extra: Constants.expoConfig?.extra,
    publicEnv: {
      EXPO_PUBLIC_APP_ENV: publicAppEnv,
      EXPO_PUBLIC_API_URL: publicApiUrl,
    },
  });

  return cachedEnv;
}
