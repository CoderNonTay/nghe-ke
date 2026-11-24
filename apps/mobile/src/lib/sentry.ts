/**
 * Bộ lọc dữ liệu nhạy cảm cho Sentry trên ứng dụng di động (docs/15 S6-05).
 * - Luôn khởi tạo với `sendDefaultPii: false`.
 * - Xóa sạch header xác thực, thân yêu cầu, `phone`, `email`, `lat`, `lng`, `token` trước khi rời thiết bị.
 */

export interface MobileSentryRequest {
  url?: string;
  method?: string;
  query_string?: string | Record<string, unknown>;
  headers?: Record<string, string>;
  cookies?: Record<string, string> | string;
  data?: unknown;
}

export interface MobileSentryUser {
  id?: string;
  username?: string;
  email?: string;
  phone?: string;
  ip_address?: string;
  [key: string]: unknown;
}

export interface MobileSentryBreadcrumb {
  category?: string;
  message?: string;
  level?: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface MobileSentryExceptionValue {
  type?: string;
  value?: string;
  [key: string]: unknown;
}

export interface MobileSentryEvent {
  message?: string;
  request?: MobileSentryRequest;
  user?: MobileSentryUser;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  breadcrumbs?: MobileSentryBreadcrumb[];
  exception?: {
    values?: MobileSentryExceptionValue[];
  };
  [key: string]: unknown;
}

export interface MobileSentryConfig {
  readonly dsn: string;
  readonly environment: string;
  readonly release?: string;
  readonly sendDefaultPii: false;
  readonly beforeSend: <T extends MobileSentryEvent>(event: T) => T;
}

export interface SentryClientLike {
  init(config: MobileSentryConfig): void;
  captureException?(error: unknown): void;
}

const REDACTED = "[REDACTED]";

const SENSITIVE_HEADER_KEYS = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-auth-token",
  "x-api-key",
  "x-worker-secret-key",
  "x-admin-totp",
  "x-admin-session",
  "x-forwarded-for",
  "x-real-ip",
  "cf-connecting-ip",
]);

const SENSITIVE_FIELD_KEYS = new Set([
  "authorization",
  "cookie",
  "cookies",
  "token",
  "access_token",
  "accesstoken",
  "refresh_token",
  "refreshtoken",
  "id_token",
  "idtoken",
  "identity_token",
  "identitytoken",
  "password",
  "passwd",
  "secret",
  "phone",
  "phone_number",
  "phonenumber",
  "mobile",
  "email",
  "email_address",
  "emailaddress",
  "ip",
  "ip_address",
  "ipaddress",
  "lat",
  "lng",
  "lon",
  "latitude",
  "longitude",
  "raw_lat",
  "raw_lng",
  "raw_submitted_geog",
  "rawsubmittedgeog",
  "full_body_content",
  "fullbodycontent",
  "body_content",
  "bodycontent",
  "story_body",
  "storybody",
  "coords",
  "coordinates",
  "x_admin_totp",
  "x_admin_session",
  "x_forwarded_for",
  "x_real_ip",
  "cf_connecting_ip",
]);

const SENSITIVE_KEY_TOKENS = new Set([
  "authorization",
  "cookie",
  "cookies",
  "token",
  "password",
  "passwd",
  "secret",
  "totp",
  "otp",
  "phone",
  "mobile",
  "email",
  "ip",
  "lat",
  "lng",
  "lon",
  "latitude",
  "longitude",
  "coord",
  "coords",
  "coordinate",
  "coordinates",
  "geog",
  "address",
]);

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const VN_PHONE_PATTERN =
  /(?<!\d)(?:\(?\+?84\)?|\(?0)[\s.-]?[35789](?:[\s.()-]{0,2}\d){8}(?!\d)/g;
const QUERY_SECRET_PATTERN =
  /([?&](?:token|access_token|refresh_token|id_token|phone|email|lat|lng|latitude|longitude)=)([^&#\s]*)/gi;
const INLINE_KEY_VALUE_PATTERN =
  /(\b(?:token|access_token|refresh_token|authorization|phone|email|lat|lng|latitude|longitude)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;

function isSensitiveKey(key: string): boolean {
  const trimmed = key.trim();
  if (trimmed.length === 0) return false;

  const lower = trimmed.toLowerCase();
  if (SENSITIVE_FIELD_KEYS.has(lower) || SENSITIVE_HEADER_KEYS.has(lower)) {
    return true;
  }

  const snake = trimmed
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
  const normalizedSnake = snake.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

  if (SENSITIVE_FIELD_KEYS.has(normalizedSnake)) {
    return true;
  }
  if (lower.endsWith("_token") || lower.endsWith("token")) {
    return true;
  }

  const tokens = normalizedSnake.split("_").filter(Boolean);
  return tokens.some((token) => SENSITIVE_KEY_TOKENS.has(token));
}

/** Xóa PII/token/tọa độ xuất hiện trực tiếp trong chuỗi thông báo lỗi hoặc URL. */
export function scrubSensitiveText(input: string): string {
  return input
    .replace(BEARER_PATTERN, `Bearer ${REDACTED}`)
    .replace(QUERY_SECRET_PATTERN, `$1${REDACTED}`)
    .replace(EMAIL_PATTERN, REDACTED)
    .replace(VN_PHONE_PATTERN, REDACTED)
    .replace(INLINE_KEY_VALUE_PATTERN, `$1${REDACTED}`);
}

function scrubUnknown(value: unknown, depth: number): unknown {
  if (depth > 6) return undefined;
  if (typeof value === "string") {
    return scrubSensitiveText(value);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubUnknown(item, depth + 1));
  }

  const clean: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(key)) continue;
    clean[key] = scrubUnknown(entry, depth + 1);
  }
  return clean;
}

function scrubRequest(request: MobileSentryRequest): MobileSentryRequest {
  const scrubbed: MobileSentryRequest = {};

  if (typeof request.url === "string") {
    scrubbed.url = scrubSensitiveText(request.url);
  }
  if (typeof request.method === "string") {
    scrubbed.method = request.method;
  }
  if (typeof request.query_string === "string") {
    scrubbed.query_string = scrubSensitiveText(request.query_string);
  } else if (
    request.query_string !== undefined &&
    typeof request.query_string === "object" &&
    request.query_string !== null
  ) {
    scrubbed.query_string = scrubUnknown(
      request.query_string,
      1,
    ) as Record<string, unknown>;
  }

  if (request.headers !== undefined) {
    const safeHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(request.headers)) {
      const normalized = key.trim().toLowerCase();
      if (SENSITIVE_HEADER_KEYS.has(normalized) || isSensitiveKey(normalized)) {
        continue;
      }
      safeHeaders[key] = scrubSensitiveText(value);
    }
    scrubbed.headers = safeHeaders;
  }

  // Luôn bỏ hẳn cookies và thân yêu cầu (request.data) theo docs/15 S6-05.
  return scrubbed;
}

function scrubUser(user: MobileSentryUser): MobileSentryUser {
  if (typeof user.id === "string" && user.id.trim().length > 0) {
    return { id: scrubSensitiveText(user.id) };
  }
  return {};
}

/**
 * Hàm `beforeSend` lọc sạch header xác thực, thân yêu cầu, tọa độ, SĐT, email và token
 * trước khi gửi sự kiện báo lỗi từ ứng dụng di động lên Sentry.
 */
export function scrubMobileSentryEvent<T extends MobileSentryEvent>(event: T): T {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(event)) {
    if (isSensitiveKey(key)) continue;

    if (key === "message" && typeof value === "string") {
      result.message = scrubSensitiveText(value);
      continue;
    }

    if (key === "request" && value !== null && typeof value === "object") {
      result.request = scrubRequest(value as MobileSentryRequest);
      continue;
    }

    if (key === "user" && value !== null && typeof value === "object") {
      result.user = scrubUser(value as MobileSentryUser);
      continue;
    }

    if (key === "tags" && value !== null && typeof value === "object") {
      const cleanTags: Record<string, string> = {};
      for (const [tagKey, tagVal] of Object.entries(
        value as Record<string, unknown>,
      )) {
        if (isSensitiveKey(tagKey)) continue;
        if (typeof tagVal === "string") {
          cleanTags[tagKey] = scrubSensitiveText(tagVal);
        }
      }
      result.tags = cleanTags;
      continue;
    }

    if (key === "breadcrumbs" && Array.isArray(value)) {
      result.breadcrumbs = value.map((crumb) => {
        if (crumb === null || typeof crumb !== "object") return crumb;
        const record = crumb as MobileSentryBreadcrumb;
        const nextCrumb: MobileSentryBreadcrumb = {};
        for (const [ck, cv] of Object.entries(record)) {
          if (isSensitiveKey(ck)) continue;
          nextCrumb[ck] = scrubUnknown(cv, 1);
        }
        return nextCrumb;
      });
      continue;
    }

    if (
      key === "exception" &&
      value !== null &&
      typeof value === "object" &&
      Array.isArray((value as { values?: unknown[] }).values)
    ) {
      const exc = value as { values: MobileSentryExceptionValue[] };
      result.exception = {
        ...exc,
        values: exc.values.map((item) => ({
          ...item,
          ...(typeof item.value === "string"
            ? { value: scrubSensitiveText(item.value) }
            : {}),
        })),
      };
      continue;
    }

    result[key] = scrubUnknown(value, 1);
  }

  return result as T;
}

/** Tạo cấu hình chuẩn cho Sentry mobile với `sendDefaultPii: false` và `beforeSend` bắt buộc. */
export function createMobileSentryConfig(options: {
  readonly dsn: string;
  readonly environment: string;
  readonly release?: string;
}): MobileSentryConfig {
  return {
    dsn: options.dsn.trim(),
    environment: options.environment,
    ...(options.release !== undefined ? { release: options.release } : {}),
    sendDefaultPii: false,
    beforeSend: scrubMobileSentryEvent,
  };
}

/** Khởi tạo Sentry an toàn nếu đã cấu hình DSN và có SDK runtime; bỏ qua êm nếu chưa bật. */
export function initMobileSentry(options: {
  readonly dsn?: string | null;
  readonly environment: string;
  readonly release?: string;
  readonly client?: SentryClientLike | null;
}): boolean {
  const dsn = options.dsn?.trim() ?? "";
  if (dsn.length === 0 || options.client === undefined || options.client === null) {
    return false;
  }

  options.client.init(
    createMobileSentryConfig({
      dsn,
      environment: options.environment,
      release: options.release,
    }),
  );
  return true;
}
