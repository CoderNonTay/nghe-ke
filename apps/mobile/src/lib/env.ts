import Constants from "expo-constants";
import { type MobileEnv, parseEnv } from "./parse-env";

export { APP_ENVS, parseEnv } from "./parse-env";
export type { AppEnv, ExtraConfig, MobileEnv } from "./parse-env";

let cachedEnv: MobileEnv | null = null;

/**
 * Đọc cấu hình runtime của app mobile từ app.config.ts (Constants.expoConfig.extra).
 * Thiếu hoặc sai định dạng sẽ ném lỗi rõ ràng.
 */
export function getEnv(): MobileEnv {
  if (cachedEnv !== null) return cachedEnv;

  cachedEnv = parseEnv(Constants.expoConfig?.extra);
  return cachedEnv;
}
