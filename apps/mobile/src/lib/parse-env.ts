/**
 * Phân tích và kiểm tra cấu hình ứng dụng mobile (docs/15 S0-05).
 * Tách thành mô-đun thuần (không phụ thuộc expo-constants) để test trực tiếp bằng Vitest.
 */
export const APP_ENVS = ["development", "preview", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

export interface ExtraConfig {
  readonly appEnv?: unknown;
  readonly apiUrl?: unknown;
}

export interface PublicEnvVars {
  readonly EXPO_PUBLIC_APP_ENV?: unknown;
  readonly EXPO_PUBLIC_API_URL?: unknown;
}

export interface EnvInput {
  readonly extra?: ExtraConfig | null;
  readonly publicEnv?: PublicEnvVars | null;
}

export interface MobileEnv {
  readonly appEnv: AppEnv;
  readonly apiUrl: string;
  readonly isDevelopment: boolean;
  readonly isPreview: boolean;
  readonly isProduction: boolean;
}

const HTTP_URL_PATTERN = /^https?:\/\/(?:\[[^\s\]]+\]|[^\s/?#:@]+)(?::\d{1,5})?(?:\/[^\s]*)?$/i;

function isAppEnv(value: string): value is AppEnv {
  return (APP_ENVS as readonly string[]).includes(value);
}

function pickFirstProvided(...values: readonly unknown[]): unknown {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    return value;
  }
  return undefined;
}

/**
 * Đọc và xác thực cấu hình bắt buộc (appEnv, apiUrl).
 * Ưu tiên biến EXPO_PUBLIC_* nếu có giá trị không rỗng; nếu không lấy từ extra trong app.config.ts.
 * Thiếu hoặc sai định dạng thì ném Error rõ ràng.
 */
export function parseEnv(input: EnvInput): MobileEnv {
  const errors: string[] = [];

  const rawAppEnv = pickFirstProvided(input.publicEnv?.EXPO_PUBLIC_APP_ENV, input.extra?.appEnv);
  let appEnv: AppEnv | null = null;
  if (rawAppEnv === undefined) {
    errors.push("missing APP_ENV (extra.appEnv or EXPO_PUBLIC_APP_ENV)");
  } else if (typeof rawAppEnv !== "string") {
    errors.push(`invalid APP_ENV (expected string, got ${typeof rawAppEnv})`);
  } else {
    const trimmedAppEnv = rawAppEnv.trim();
    if (!isAppEnv(trimmedAppEnv)) {
      errors.push(`invalid APP_ENV "${trimmedAppEnv}" (expected one of: ${APP_ENVS.join(", ")})`);
    } else {
      appEnv = trimmedAppEnv;
    }
  }

  const rawApiUrl = pickFirstProvided(input.publicEnv?.EXPO_PUBLIC_API_URL, input.extra?.apiUrl);
  let apiUrl: string | null = null;
  if (rawApiUrl === undefined) {
    errors.push("missing API_URL (extra.apiUrl or EXPO_PUBLIC_API_URL)");
  } else if (typeof rawApiUrl !== "string") {
    errors.push(`invalid API_URL (expected string, got ${typeof rawApiUrl})`);
  } else {
    const trimmedUrl = rawApiUrl.trim();
    if (!HTTP_URL_PATTERN.test(trimmedUrl)) {
      errors.push(`invalid API_URL "${trimmedUrl}" (must be a valid http(s) URL)`);
    } else if (appEnv !== null && appEnv !== "development" && !/^https:\/\//i.test(trimmedUrl)) {
      errors.push(`API_URL "${trimmedUrl}" must use https:// in ${appEnv} environment`);
    } else {
      apiUrl = trimmedUrl.replace(/\/+$/, "");
    }
  }

  if (errors.length > 0 || appEnv === null || apiUrl === null) {
    throw new Error(`Invalid mobile env configuration: ${errors.join("; ")}`);
  }

  return Object.freeze({
    appEnv,
    apiUrl,
    isDevelopment: appEnv === "development",
    isPreview: appEnv === "preview",
    isProduction: appEnv === "production",
  });
}
