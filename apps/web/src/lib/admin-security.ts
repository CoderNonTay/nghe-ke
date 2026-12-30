import { BUSINESS_RULES } from "@nghe-ke/shared";
import { ADMIN_REFRESH_COOKIE, ADMIN_SESSION_COOKIE, ADMIN_TOKEN_COOKIE } from "./public-api";

export const ADMIN_COOKIE_PATHS = ["/admin", "/api/admin"] as const;
export const ADMIN_SESSION_MAX_AGE_SEC = 8 * 60 * 60;
export const ADMIN_ACCESS_TOKEN_MAX_AGE_SEC = BUSINESS_RULES.JWT_ACCESS_TTL_SECONDS;
export const LEGACY_ADMIN_TOTP_COOKIE_NAME = "ngheke_admin_totp";
export const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9._~+/=-]{1,4096}$/;

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ALLOWED_SEC_FETCH_SITES = new Set(["same-origin", "none"]);
const REFRESH_FETCH_TIMEOUT_MS = 5000;
const RECENT_REFRESH_GRACE_MS = 15_000;
const MAX_RECENT_REFRESH_ENTRIES = 64;

export interface RefreshedAdminTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSec: number;
}

const inFlightRefreshes = new Map<string, Promise<RefreshedAdminTokens | null>>();
const recentRefreshes = new Map<string, { value: RefreshedAdminTokens; expiresAtMs: number }>();

export function buildAdminCookieHeader(
  name: string,
  value: string,
  maxAgeSec: number,
  secure: boolean,
  path: string,
): string {
  const parts = [
    `${name}=${value}`,
    "HttpOnly",
    "SameSite=Lax",
    `Path=${path}`,
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildAdminCookies(
  name: string,
  value: string,
  maxAgeSec: number,
  secure: boolean,
): string[] {
  return ADMIN_COOKIE_PATHS.map((path) =>
    buildAdminCookieHeader(name, value, maxAgeSec, secure, path),
  );
}

export function buildClearedLegacyTotpCookies(secure: boolean): string[] {
  return buildAdminCookies(LEGACY_ADMIN_TOTP_COOKIE_NAME, "", 0, secure);
}

export function buildClearedAdminAuthCookies(secure: boolean): string[] {
  return [
    ...buildAdminCookies(ADMIN_TOKEN_COOKIE, "", 0, secure),
    ...buildAdminCookies(ADMIN_REFRESH_COOKIE, "", 0, secure),
    ...buildAdminCookies(ADMIN_SESSION_COOKIE, "", 0, secure),
    ...buildClearedLegacyTotpCookies(secure),
  ];
}

export function buildRotatedAdminTokenCookies(
  tokens: RefreshedAdminTokens,
  secure: boolean,
  refreshMaxAgeSec: number = ADMIN_SESSION_MAX_AGE_SEC,
): string[] {
  const accessMaxAge = Math.max(
    60,
    Math.min(ADMIN_ACCESS_TOKEN_MAX_AGE_SEC, Math.floor(tokens.expiresInSec)),
  );
  return [
    ...buildAdminCookies(ADMIN_TOKEN_COOKIE, tokens.accessToken, accessMaxAge, secure),
    ...buildAdminCookies(ADMIN_REFRESH_COOKIE, tokens.refreshToken, refreshMaxAgeSec, secure),
    ...buildClearedLegacyTotpCookies(secure),
  ];
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return undefined;
}

export function replaceCookiesInHeader(
  cookieHeader: string | null,
  updates: Record<string, string>,
): string {
  const jar = new Map<string, string>();
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key) {
        jar.set(key, val);
      }
    }
  }
  for (const [key, value] of Object.entries(updates)) {
    if (value) {
      jar.set(key, value);
    } else {
      jar.delete(key);
    }
  }
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

function resolveExpectedHostAndProto(request: Request): { host: string; proto: string } {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? "";
  const rawHost = forwardedHost || (request.headers.get("host")?.trim() ?? "");
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "";

  let fallbackHost = "";
  let fallbackProto = "https:";
  try {
    const parsedUrl = new URL(request.url);
    fallbackHost = parsedUrl.host;
    fallbackProto = parsedUrl.protocol;
  } catch {
    // Giữ giá trị mặc định nếu URL không chuẩn.
  }

  const host = (rawHost || fallbackHost).toLowerCase();
  const proto = forwardedProto
    ? `${forwardedProto.replace(/:+$/, "").toLowerCase()}:`
    : fallbackProto.toLowerCase();
  return { host, proto };
}

/**
 * Kiểm tra phòng chống CSRF cho mọi thao tác thay đổi trạng thái (POST/PUT/PATCH/DELETE)
 * trên phân hệ quản trị trong khi vẫn giữ `SameSite=Lax` cho liên kết Telegram → `/admin/*` (TECH-P0-15).
 * Yêu cầu bắt buộc khớp `Origin`/`Host` và `Sec-Fetch-Site` thuộc `same-origin` hoặc `none` (fail-closed).
 */
export function verifyAdminCsrfRequest(
  request: Request,
): { ok: true } | { ok: false; reason: string } {
  const method = request.method.toUpperCase();
  if (!STATE_CHANGING_METHODS.has(method)) {
    return { ok: true };
  }

  const { host: expectedHost, proto: expectedProto } = resolveExpectedHostAndProto(request);
  if (!expectedHost) {
    return { ok: false, reason: "Không xác định được Host hợp lệ cho yêu cầu quản trị." };
  }

  const rawSecFetchSite = request.headers.get("sec-fetch-site");
  const secFetchSite = rawSecFetchSite?.trim().toLowerCase() ?? "";
  if (rawSecFetchSite !== null && !ALLOWED_SEC_FETCH_SITES.has(secFetchSite)) {
    return {
      ok: false,
      reason: "Yêu cầu bị từ chối do header Sec-Fetch-Site không thuộc same-origin.",
    };
  }

  const rawOrigin = request.headers.get("origin");
  const origin = rawOrigin?.trim() ?? "";
  let hasVerifiedOrigin = false;
  if (rawOrigin !== null) {
    if (!origin || origin.toLowerCase() === "null") {
      return { ok: false, reason: "Header Origin không hợp lệ cho thao tác quản trị." };
    }
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
        return { ok: false, reason: "Giao thức Origin không được phép." };
      }
      if (parsedOrigin.host.toLowerCase() !== expectedHost) {
        return { ok: false, reason: "Header Origin không khớp với Host máy chủ." };
      }
      if (expectedProto === "https:" && parsedOrigin.protocol !== "https:") {
        return { ok: false, reason: "Yêu cầu HTTPS không chấp nhận Origin HTTP." };
      }
      hasVerifiedOrigin = true;
    } catch {
      return { ok: false, reason: "Header Origin sai định dạng URL." };
    }
  }

  const rawReferer = request.headers.get("referer");
  if (rawReferer !== null && rawReferer.trim().length > 0) {
    try {
      const parsedReferer = new URL(rawReferer.trim());
      if (parsedReferer.host.toLowerCase() !== expectedHost) {
        return { ok: false, reason: "Header Referer không khớp với Host máy chủ." };
      }
    } catch {
      return { ok: false, reason: "Header Referer sai định dạng URL." };
    }
  }

  const hasVerifiedFetchSite = rawSecFetchSite !== null && ALLOWED_SEC_FETCH_SITES.has(secFetchSite);
  if (!hasVerifiedOrigin && !hasVerifiedFetchSite) {
    return {
      ok: false,
      reason: "Thiếu header Origin khớp Host hoặc Sec-Fetch-Site same-origin.",
    };
  }

  return { ok: true };
}

function decodeBase64UrlToUtf8(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLen);
    return atob(padded);
  } catch {
    return null;
  }
}

/**
 * Kiểm tra xem JWT access token đã hết hạn hoặc sắp hết hạn trong `leewaySec` giây hay chưa.
 * An toàn cho cả Edge Runtime (middleware) và Node Runtime; bỏ qua chuỗi opaque không phải JWT 3 phần.
 */
export function isJwtExpiringSoon(
  token: string,
  leewaySec = 60,
  nowMs: number = Date.now(),
): boolean {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) {
    return false;
  }
  const decoded = decodeBase64UrlToUtf8(parts[1]);
  if (!decoded) return false;
  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return false;
    }
    return payload.exp * 1000 <= nowMs + leewaySec * 1000;
  } catch {
    return false;
  }
}

export async function hashRefreshTokenSha256(refreshToken: string): Promise<string> {
  const encoded = new TextEncoder().encode(refreshToken);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  }
  return hex;
}

function sweepRecentRefreshes(nowMs: number): void {
  for (const [key, entry] of recentRefreshes.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      recentRefreshes.delete(key);
    }
  }
  while (recentRefreshes.size > MAX_RECENT_REFRESH_ENTRIES) {
    const oldestKey = recentRefreshes.keys().next().value;
    if (oldestKey === undefined) break;
    recentRefreshes.delete(oldestKey);
  }
}

/**
 * Xoay vòng refresh token quản trị với single-flight Promise mutex theo SHA-256 hash của refresh token (TECH-P0-15).
 * Đảm bảo 2+ request 401 hoặc navigation song song chỉ gửi đúng 1 yêu cầu `POST /auth/refresh`,
 * ngăn API thu hồi nhầm toàn bộ họ refresh token (REUSE_DETECTED).
 */
export async function rotateAdminRefreshTokenSingleFlight(
  apiBaseUrl: string,
  refreshToken: string,
  options: { fetchImpl?: typeof fetch; nowMs?: () => number } = {},
): Promise<RefreshedAdminTokens | null> {
  const cleanedRefresh = refreshToken.trim();
  if (!cleanedRefresh || !SAFE_TOKEN_PATTERN.test(cleanedRefresh)) {
    return null;
  }

  const nowFn = options.nowMs ?? Date.now;
  const tokenHash = await hashRefreshTokenSha256(cleanedRefresh);

  const now = nowFn();
  sweepRecentRefreshes(now);
  const recent = recentRefreshes.get(tokenHash);
  if (recent && recent.expiresAtMs > now) {
    return recent.value;
  }

  const existingPromise = inFlightRefreshes.get(tokenHash);
  if (existingPromise) {
    return existingPromise;
  }

  const doFetch = options.fetchImpl ?? globalThis.fetch;
  const endpoint = `${apiBaseUrl.replace(/\/+$/, "")}/auth/refresh`;

  const flight = (async (): Promise<RefreshedAdminTokens | null> => {
    try {
      const response = await doFetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh_token: cleanedRefresh }),
        cache: "no-store",
        signal: AbortSignal.timeout(REFRESH_FETCH_TIMEOUT_MS),
      });
      if (!response.ok) {
        return null;
      }

      const payload = (await response.json().catch(() => null)) as {
        access_token?: unknown;
        refresh_token?: unknown;
        expires_in?: unknown;
      } | null;

      const accessToken =
        typeof payload?.access_token === "string" ? payload.access_token.trim() : "";
      const nextRefreshToken =
        typeof payload?.refresh_token === "string" ? payload.refresh_token.trim() : "";
      const expiresInSec =
        typeof payload?.expires_in === "number" &&
        Number.isFinite(payload.expires_in) &&
        payload.expires_in > 0
          ? Math.floor(payload.expires_in)
          : ADMIN_ACCESS_TOKEN_MAX_AGE_SEC;

      if (
        !accessToken ||
        !SAFE_TOKEN_PATTERN.test(accessToken) ||
        !nextRefreshToken ||
        !SAFE_TOKEN_PATTERN.test(nextRefreshToken)
      ) {
        return null;
      }

      const result: RefreshedAdminTokens = {
        accessToken,
        refreshToken: nextRefreshToken,
        expiresInSec,
      };
      const doneAt = nowFn();
      recentRefreshes.set(tokenHash, {
        value: result,
        expiresAtMs: doneAt + RECENT_REFRESH_GRACE_MS,
      });
      sweepRecentRefreshes(doneAt);
      return result;
    } catch {
      return null;
    } finally {
      inFlightRefreshes.delete(tokenHash);
    }
  })();

  inFlightRefreshes.set(tokenHash, flight);
  return flight;
}

export function resetAdminRefreshMutexForTests(): void {
  inFlightRefreshes.clear();
  recentRefreshes.clear();
}
