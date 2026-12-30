/**
 * Phân tích và kiểm tra cấu hình ứng dụng mobile từ app.config.ts (docs/15 S0-05).
 * Tách thành mô-đun thuần (không phụ thuộc expo-constants) để test trực tiếp bằng Vitest.
 */
export const APP_ENVS = ["development", "preview", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

export interface ExtraConfig {
  readonly appEnv?: unknown;
  readonly apiUrl?: unknown;
}

export interface MobileEnv {
  readonly appEnv: AppEnv;
  readonly apiUrl: string;
}

const WHITESPACE_PATTERN = /\s/;
const TRAILING_SLASHES_PATTERN = /\/+$/;

function isAppEnv(value: string): value is AppEnv {
  return (APP_ENVS as readonly string[]).includes(value);
}

function parseHttpUrl(value: string): URL | null {
  if (WHITESPACE_PATTERN.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname || !value.toLowerCase().startsWith(`${url.protocol}//`)) return null;
    return url;
  } catch {
    return null;
  }
}

function isPrivateLanOrLocalHostname(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!ipv4) return false;
  const a = Number(ipv4[1]);
  const b = Number(ipv4[2]);
  const c = Number(ipv4[3]);
  const d = Number(ipv4[4]);
  if (a > 255 || b > 255 || c > 255 || d > 255) return false;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * Đọc và xác thực cấu hình bắt buộc (appEnv, apiUrl) từ `extra` của app.config.ts.
 * - `production`: LUÔN bắt buộc `https://`.
 * - `preview`: bắt buộc `https://` với tên miền công cộng; cho phép `http://` với dải mạng LAN/localhost
 *   khi đóng gói bản thử nghiệm chạy cùng máy chủ demo cục bộ (`usesCleartextTraffic=true`).
 * Thiếu hoặc sai định dạng thì ném Error rõ ràng.
 */
export function parseEnv(extra?: ExtraConfig | null): MobileEnv {
  const errors: string[] = [];

  const rawAppEnv = extra?.appEnv;
  let appEnv: AppEnv | null = null;
  if (rawAppEnv === undefined || rawAppEnv === null) {
    errors.push("missing APP_ENV (extra.appEnv)");
  } else if (typeof rawAppEnv !== "string") {
    errors.push(`invalid APP_ENV (expected string, got ${typeof rawAppEnv})`);
  } else {
    const trimmedAppEnv = rawAppEnv.trim();
    if (trimmedAppEnv === "") {
      errors.push("missing APP_ENV (extra.appEnv)");
    } else if (!isAppEnv(trimmedAppEnv)) {
      errors.push(`invalid APP_ENV "${trimmedAppEnv}" (expected one of: ${APP_ENVS.join(", ")})`);
    } else {
      appEnv = trimmedAppEnv;
    }
  }

  const rawApiUrl = extra?.apiUrl;
  let apiUrl: string | null = null;
  if (rawApiUrl === undefined || rawApiUrl === null) {
    errors.push("missing API_URL (extra.apiUrl)");
  } else if (typeof rawApiUrl !== "string") {
    errors.push(`invalid API_URL (expected string, got ${typeof rawApiUrl})`);
  } else {
    const trimmedUrl = rawApiUrl.trim();
    if (trimmedUrl === "") {
      errors.push("missing API_URL (extra.apiUrl)");
    } else {
      const parsedUrl = parseHttpUrl(trimmedUrl);
      if (parsedUrl === null) {
        errors.push(`invalid API_URL "${trimmedUrl}" (must be a valid http(s) URL)`);
      } else if (
        appEnv === "production" &&
        parsedUrl.protocol !== "https:"
      ) {
        errors.push(`API_URL "${trimmedUrl}" must use https:// in ${appEnv} environment`);
      } else if (
        appEnv === "preview" &&
        parsedUrl.protocol !== "https:" &&
        !isPrivateLanOrLocalHostname(parsedUrl.hostname)
      ) {
        errors.push(`API_URL "${trimmedUrl}" must use https:// in ${appEnv} environment`);
      } else {
        apiUrl = parsedUrl.href.replace(TRAILING_SLASHES_PATTERN, "");
      }
    }
  }

  if (errors.length > 0 || appEnv === null || apiUrl === null) {
    throw new Error(`Invalid mobile env configuration: ${errors.join("; ")}`);
  }

  return Object.freeze({ appEnv, apiUrl });
}
