/**
 * Khởi tạo Sentry và bộ lọc PII `beforeSend` cho API (docs/15 S6-05 & docs/16 mục 3.8).
 * - Luôn đặt `sendDefaultPii: false`.
 * - Xóa sạch header xác thực, request `data`/`body`, và mọi trường nhạy cảm (SĐT, email, tọa độ, token...)
 *   bằng chuỗi `"[REDACTED]"` trước khi sự kiện lỗi rời khỏi máy chủ.
 */

export const REDACTED_VALUE = "[REDACTED]";

const SENSITIVE_HEADER_KEYS: ReadonlySet<string> = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-worker-secret-key",
  "x-admin-totp",
  "x-admin-session",
  "x-api-key",
  "x-forwarded-for",
  "x-real-ip",
  "cf-connecting-ip",
  "forwarded",
]);

const SENSITIVE_SUBSTRINGS = [
  "phone",
  "email",
  "latitude",
  "longitude",
  "id_token",
  "idtoken",
  "refresh_token",
  "refreshtoken",
  "access_token",
  "accesstoken",
  "raw_submitted_geog",
  "full_body_content",
  "authorization",
  "cookie",
  "x-worker-secret-key",
  "x-admin-totp",
  "x-admin-session",
] as const;

const SENSITIVE_EXACT_TOKENS: ReadonlySet<string> = new Set(["lat", "lng"]);

const MAX_SCRUB_DEPTH = 12;

export interface SentryRequestLike {
  headers?: Record<string, unknown>;
  data?: unknown;
  body?: unknown;
  cookies?: unknown;
  query_string?: unknown;
  url?: string;
  [key: string]: unknown;
}

export interface SentryEventLike {
  request?: SentryRequestLike;
  user?: Record<string, unknown>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
  breadcrumbs?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface SentryInitOptions {
  dsn: string;
  environment: string;
  release?: string;
  sendDefaultPii: false;
  beforeSend: <T extends SentryEventLike>(event: T) => T;
}

export interface SentryClientLike {
  init(options: SentryInitOptions): void;
}

function splitKeyTokens(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

export function isSensitiveSentryKey(rawKey: string): boolean {
  const lower = rawKey.trim().toLowerCase();
  if (!lower) return false;
  if (SENSITIVE_HEADER_KEYS.has(lower)) return true;
  for (const needle of SENSITIVE_SUBSTRINGS) {
    if (lower.includes(needle)) return true;
  }
  for (const token of splitKeyTokens(rawKey)) {
    if (SENSITIVE_EXACT_TOKENS.has(token)) return true;
  }
  return false;
}

const EMAIL_IN_TEXT_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const VN_PHONE_IN_TEXT_REGEX = /(?<!\d)(?:\+?84|0)[35789](?:[\s.-]?\d){8}(?!\d)/g;

function scrubStringValue(value: string): string {
  return value
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, `Bearer ${REDACTED_VALUE}`)
    .replace(EMAIL_IN_TEXT_REGEX, REDACTED_VALUE)
    .replace(VN_PHONE_IN_TEXT_REGEX, REDACTED_VALUE);
}

function scrubQueryString(rawQuery: string): string {
  const hasLeadingQuestion = rawQuery.startsWith("?");
  const trimmed = hasLeadingQuestion ? rawQuery.slice(1) : rawQuery;
  if (!trimmed) return rawQuery;

  const params = new URLSearchParams(trimmed);
  const scrubbed = new URLSearchParams();
  for (const [k, v] of params.entries()) {
    scrubbed.append(k, isSensitiveSentryKey(k) ? REDACTED_VALUE : scrubStringValue(v));
  }
  const serialized = scrubbed.toString();
  return hasLeadingQuestion ? `?${serialized}` : serialized;
}

function scrubUrl(rawUrl: string): string {
  const queryIndex = rawUrl.indexOf("?");
  if (queryIndex < 0) return rawUrl;
  const base = rawUrl.slice(0, queryIndex);
  const queryPart = rawUrl.slice(queryIndex + 1);
  return `${base}?${scrubQueryString(queryPart)}`;
}

function scrubDeep(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return scrubStringValue(value);
  if (typeof value !== "object") return value;
  if (depth >= MAX_SCRUB_DEPTH) return REDACTED_VALUE;
  if (seen.has(value)) return REDACTED_VALUE;
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => scrubDeep(item, depth + 1, seen));
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveSentryKey(key)) {
      out[key] = REDACTED_VALUE;
      continue;
    }
    out[key] = scrubDeep(val, depth + 1, seen);
  }
  return out;
}

function scrubRequest(
  request: SentryRequestLike,
  seen: WeakSet<object>,
): SentryRequestLike {
  const out: SentryRequestLike = {};
  for (const [key, val] of Object.entries(request)) {
    const lower = key.toLowerCase();
    if (lower === "data" || lower === "body" || lower === "cookies") {
      out[key] = REDACTED_VALUE;
      continue;
    }
    if (lower === "headers" && val && typeof val === "object" && !Array.isArray(val)) {
      const cleanHeaders: Record<string, unknown> = {};
      for (const [headerKey, headerVal] of Object.entries(val as Record<string, unknown>)) {
        const lowerHeader = headerKey.toLowerCase();
        if (SENSITIVE_HEADER_KEYS.has(lowerHeader) || isSensitiveSentryKey(headerKey)) {
          cleanHeaders[headerKey] = REDACTED_VALUE;
        } else {
          cleanHeaders[headerKey] = scrubDeep(headerVal, 1, seen);
        }
      }
      out[key] = cleanHeaders;
      continue;
    }
    if (lower === "query_string") {
      if (typeof val === "string") {
        out[key] = scrubQueryString(val);
      } else {
        out[key] = scrubDeep(val, 1, seen);
      }
      continue;
    }
    if (lower === "url" && typeof val === "string") {
      out[key] = scrubUrl(val);
      continue;
    }
    if (isSensitiveSentryKey(key)) {
      out[key] = REDACTED_VALUE;
      continue;
    }
    out[key] = scrubDeep(val, 1, seen);
  }
  return out;
}

function scrubUser(
  user: Record<string, unknown>,
  seen: WeakSet<object>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(user)) {
    const lower = key.toLowerCase();
    if (lower === "ip_address" || lower === "username" || isSensitiveSentryKey(key)) {
      out[key] = REDACTED_VALUE;
      continue;
    }
    out[key] = scrubDeep(val, 1, seen);
  }
  return out;
}

/**
 * Hàm `beforeSend` thuần (không làm biến đổi object đầu vào):
 * lọc sâu mọi thông tin cá nhân, tọa độ, toàn văn và thông tin xác thực khỏi sự kiện Sentry.
 */
export function scrubSentryEvent<T extends SentryEventLike>(event: T): T {
  const seen = new WeakSet<object>();
  seen.add(event);

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(event)) {
    if (key === "request" && val && typeof val === "object" && !Array.isArray(val)) {
      out[key] = scrubRequest(val as SentryRequestLike, seen);
      continue;
    }
    if (key === "user" && val && typeof val === "object" && !Array.isArray(val)) {
      out[key] = scrubUser(val as Record<string, unknown>, seen);
      continue;
    }
    if (isSensitiveSentryKey(key)) {
      out[key] = REDACTED_VALUE;
      continue;
    }
    out[key] = scrubDeep(val, 1, seen);
  }

  return out as T;
}

export function buildSentryInitOptions(
  env: NodeJS.ProcessEnv = process.env,
): SentryInitOptions | null {
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) return null;

  return {
    dsn,
    environment: env.SENTRY_ENVIRONMENT?.trim() || env.NODE_ENV?.trim() || "development",
    release: env.SENTRY_RELEASE?.trim() || undefined,
    sendDefaultPii: false,
    beforeSend: (event) => scrubSentryEvent(event),
  };
}

export function initSentry(
  client?: SentryClientLike,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const options = buildSentryInitOptions(env);
  if (!options || !client) return false;
  client.init(options);
  return true;
}
