import { createPublicKey, verify as cryptoVerify, type JsonWebKey, type KeyObject } from "node:crypto";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { AppError } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN } from "../../common/db.tokens.js";

export interface VerifiedOAuthIdentity {
  providerSubject: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
}

export interface OAuthTokenVerifier {
  verify(idToken: string): Promise<VerifiedOAuthIdentity>;
}

export const GOOGLE_VERIFIER_TOKEN = Symbol("GOOGLE_VERIFIER_TOKEN");
export const APPLE_VERIFIER_TOKEN = Symbol("APPLE_VERIFIER_TOKEN");

export interface JwkKey extends JsonWebKey {
  kid?: string;
  kty?: string;
  alg?: string;
  use?: string;
}

export type JwksFetcher = (jwksUri: string) => Promise<{
  keys: JwkKey[];
  maxAgeSeconds?: number;
}>;

export const GOOGLE_JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs";
export const APPLE_JWKS_URI = "https://appleid.apple.com/auth/keys";

const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
const APPLE_ISSUERS = new Set(["https://appleid.apple.com"]);
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const DEFAULT_JWKS_TTL_SECONDS = 3600;
const UNKNOWN_KID_REFRESH_COOLDOWN_MS = 3_000;

function parseCsvList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseMaxAgeFromCacheControl(header: string | null): number | undefined {
  if (!header) return undefined;
  const match = /max-age=(\d+)/i.exec(header);
  if (!match?.[1]) return undefined;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export const defaultJwksFetcher: JwksFetcher = async (jwksUri: string) => {
  const res = await fetch(jwksUri, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    throw new AppError("UNAUTHENTICATED", "Không thể tải bộ khóa xác thực từ nhà cung cấp đăng nhập.");
  }
  const body = (await res.json()) as { keys?: unknown };
  if (!Array.isArray(body.keys)) {
    throw new AppError("UNAUTHENTICATED", "Dữ liệu khóa xác thực từ nhà cung cấp không hợp lệ.");
  }
  return {
    keys: body.keys as JwkKey[],
    maxAgeSeconds: parseMaxAgeFromCacheControl(res.headers.get("cache-control")),
  };
};

interface CachedJwks {
  keysByKid: Map<string, KeyObject>;
  allKeys: KeyObject[];
  fetchedAtMs: number;
  expiresAtMs: number;
}

class JwksCache {
  private cache: CachedJwks | null = null;
  private inFlightRefresh: Promise<void> | null = null;

  constructor(
    private readonly jwksUri: string,
    private readonly fetcher: JwksFetcher,
    private readonly clock: Clock,
  ) {}

  async getCandidateKeys(kid?: string): Promise<KeyObject[]> {
    const nowMs = this.clock.now().getTime();
    if (!this.cache || nowMs >= this.cache.expiresAtMs) {
      await this.refreshSingleFlight();
    }

    if (kid && this.cache && !this.cache.keysByKid.has(kid)) {
      const currentNowMs = this.clock.now().getTime();
      if (currentNowMs - this.cache.fetchedAtMs >= UNKNOWN_KID_REFRESH_COOLDOWN_MS) {
        await this.refreshSingleFlight();
      }
    }

    if (!this.cache) return [];
    if (kid) {
      const matched = this.cache.keysByKid.get(kid);
      return matched ? [matched] : [];
    }
    return this.cache.allKeys;
  }

  private refreshSingleFlight(): Promise<void> {
    if (this.inFlightRefresh) {
      return this.inFlightRefresh;
    }
    const task = this.refresh().finally(() => {
      this.inFlightRefresh = null;
    });
    this.inFlightRefresh = task;
    return task;
  }

  private async refresh(): Promise<void> {
    const { keys, maxAgeSeconds } = await this.fetcher(this.jwksUri);
    const fetchedAtMs = this.clock.now().getTime();
    const keysByKid = new Map<string, KeyObject>();
    const allKeys: KeyObject[] = [];

    for (const jwk of keys) {
      if (!jwk || typeof jwk !== "object") continue;
      if (jwk.use && jwk.use !== "sig") continue;
      try {
        const keyObj = createPublicKey({ key: jwk, format: "jwk" });
        allKeys.push(keyObj);
        if (typeof jwk.kid === "string" && jwk.kid.length > 0) {
          keysByKid.set(jwk.kid, keyObj);
        }
      } catch {
        // Bỏ qua khóa sai định dạng trong JWKS, chỉ giữ các khóa công khai hợp lệ.
      }
    }

    const ttlSeconds = Math.max(60, maxAgeSeconds ?? DEFAULT_JWKS_TTL_SECONDS);
    this.cache = {
      keysByKid,
      allKeys,
      fetchedAtMs,
      expiresAtMs: fetchedAtMs + ttlSeconds * 1000,
    };
  }
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  if (!segment || !BASE64URL_REGEX.test(segment)) return null;
  try {
    const decoded = Buffer.from(segment, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function verifyJwtSignature(
  alg: string,
  signingInput: Buffer,
  signature: Buffer,
  publicKey: KeyObject,
): boolean {
  try {
    if (alg === "RS256") {
      return cryptoVerify("RSA-SHA256", signingInput, publicKey, signature);
    }
    if (alg === "ES256") {
      return cryptoVerify("sha256", signingInput, { key: publicKey, dsaEncoding: "ieee-p1363" }, signature);
    }
    return false;
  } catch {
    return false;
  }
}

function audienceMatches(audClaim: unknown, allowedAudiences: readonly string[]): boolean {
  if (allowedAudiences.length === 0) return false;
  if (typeof audClaim === "string") {
    return allowedAudiences.includes(audClaim);
  }
  if (Array.isArray(audClaim)) {
    return audClaim.some((item) => typeof item === "string" && allowedAudiences.includes(item));
  }
  return false;
}

async function verifyOidcJwt(params: {
  idToken: string;
  jwksCache: JwksCache;
  allowedIssuers: ReadonlySet<string>;
  allowedAudiences: readonly string[];
  clock: Clock;
  providerLabel: string;
}): Promise<Record<string, unknown>> {
  if (params.allowedAudiences.length === 0) {
    throw new AppError("UNAUTHENTICATED", `Cấu hình đăng nhập ${params.providerLabel} chưa đầy đủ.`);
  }

  const parts = params.idToken.trim().split(".");
  if (parts.length !== 3) {
    throw new AppError("UNAUTHENTICATED", `Mã xác thực ${params.providerLabel} không hợp lệ.`);
  }
  const [headerSegment, payloadSegment, sigSegment] = parts;
  if (
    !headerSegment ||
    !payloadSegment ||
    !sigSegment ||
    !BASE64URL_REGEX.test(headerSegment) ||
    !BASE64URL_REGEX.test(payloadSegment) ||
    !BASE64URL_REGEX.test(sigSegment)
  ) {
    throw new AppError("UNAUTHENTICATED", `Mã xác thực ${params.providerLabel} không hợp lệ.`);
  }

  const header = decodeBase64UrlJson(headerSegment);
  const alg = typeof header?.alg === "string" ? header.alg : "";
  if (alg !== "RS256" && alg !== "ES256") {
    throw new AppError("UNAUTHENTICATED", `Thuật toán ký của ${params.providerLabel} không được hỗ trợ.`);
  }

  const kid = typeof header?.kid === "string" && header.kid.length > 0 ? header.kid : undefined;
  const candidateKeys = await params.jwksCache.getCandidateKeys(kid);
  if (candidateKeys.length === 0) {
    throw new AppError("UNAUTHENTICATED", `Không tìm thấy khóa xác thực ${params.providerLabel} phù hợp.`);
  }

  const signingInput = Buffer.from(`${headerSegment}.${payloadSegment}`, "utf8");
  const sigBuf = Buffer.from(sigSegment, "base64url");
  const signatureValid = candidateKeys.some((key) => verifyJwtSignature(alg, signingInput, sigBuf, key));
  if (!signatureValid) {
    throw new AppError("UNAUTHENTICATED", `Chữ ký mã xác thực ${params.providerLabel} không hợp lệ.`);
  }

  const payload = decodeBase64UrlJson(payloadSegment);
  if (!payload) {
    throw new AppError("UNAUTHENTICATED", `Nội dung mã xác thực ${params.providerLabel} không hợp lệ.`);
  }

  const iss = typeof payload.iss === "string" ? payload.iss : "";
  if (!params.allowedIssuers.has(iss)) {
    throw new AppError("UNAUTHENTICATED", `Nguồn phát hành mã ${params.providerLabel} không hợp lệ.`);
  }

  if (!audienceMatches(payload.aud, params.allowedAudiences)) {
    throw new AppError("UNAUTHENTICATED", `Mã xác thực ${params.providerLabel} không dành cho ứng dụng này.`);
  }

  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!sub || sub.length > 255) {
    throw new AppError("UNAUTHENTICATED", `Mã định danh tài khoản ${params.providerLabel} không hợp lệ.`);
  }

  const exp = payload.exp;
  const nowSec = Math.floor(params.clock.now().getTime() / 1000);
  if (typeof exp !== "number" || !Number.isFinite(exp) || exp <= nowSec) {
    throw new AppError("UNAUTHENTICATED", `Mã xác thực ${params.providerLabel} đã hết hạn.`);
  }

  if (payload.nbf !== undefined) {
    if (typeof payload.nbf !== "number" || !Number.isFinite(payload.nbf) || payload.nbf > nowSec + 60) {
      throw new AppError("UNAUTHENTICATED", `Mã xác thực ${params.providerLabel} chưa có hiệu lực.`);
    }
  }

  return payload;
}

export interface OAuthVerifierOptions {
  jwksUri?: string;
  audiences?: string[];
  jwksFetcher?: JwksFetcher;
  clock?: Clock;
}

/**
 * Xác minh Google ID Token bằng JWKS công khai của Google (docs/15 S1-02).
 * Bắt buộc `email_verified === true`, kiểm tra `iss`, `aud`, `exp` và chữ ký RS256/ES256.
 */
@Injectable()
export class GoogleOAuthVerifier implements OAuthTokenVerifier {
  private readonly clock: Clock;
  private readonly jwksCache: JwksCache;
  private readonly explicitAudiences?: string[];

  constructor(
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() options?: OAuthVerifierOptions,
  ) {
    this.clock = options?.clock ?? clock ?? SYSTEM_CLOCK;
    this.explicitAudiences = options?.audiences;
    this.jwksCache = new JwksCache(
      options?.jwksUri ?? GOOGLE_JWKS_URI,
      options?.jwksFetcher ?? defaultJwksFetcher,
      this.clock,
    );
  }

  async verify(idToken: string): Promise<VerifiedOAuthIdentity> {
    const allowedAudiences =
      this.explicitAudiences ?? parseCsvList(process.env.GOOGLE_OAUTH_CLIENT_IDS);
    const payload = await verifyOidcJwt({
      idToken,
      jwksCache: this.jwksCache,
      allowedIssuers: GOOGLE_ISSUERS,
      allowedAudiences,
      clock: this.clock,
      providerLabel: "Google",
    });

    if (payload.email_verified !== true) {
      throw new AppError("UNAUTHENTICATED", "Tài khoản Google chưa xác minh địa chỉ email.");
    }

    const email =
      typeof payload.email === "string" && payload.email.trim().length > 0
        ? payload.email.trim().toLowerCase()
        : null;
    if (!email) {
      throw new AppError("UNAUTHENTICATED", "Không lấy được địa chỉ email hợp lệ từ Google.");
    }

    const displayName =
      typeof payload.name === "string" && payload.name.trim().length > 0
        ? payload.name.trim()
        : null;

    return {
      providerSubject: String(payload.sub).trim(),
      email,
      emailVerified: true,
      displayName,
    };
  }
}

/**
 * Xác minh Apple Identity Token bằng JWKS công khai của Apple (docs/15 S1-02).
 * Cho phép vắng mặt email hoặc dùng địa chỉ Private Relay của Apple.
 */
@Injectable()
export class AppleOAuthVerifier implements OAuthTokenVerifier {
  private readonly clock: Clock;
  private readonly jwksCache: JwksCache;
  private readonly explicitAudiences?: string[];

  constructor(
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() options?: OAuthVerifierOptions,
  ) {
    this.clock = options?.clock ?? clock ?? SYSTEM_CLOCK;
    this.explicitAudiences = options?.audiences;
    this.jwksCache = new JwksCache(
      options?.jwksUri ?? APPLE_JWKS_URI,
      options?.jwksFetcher ?? defaultJwksFetcher,
      this.clock,
    );
  }

  async verify(identityToken: string): Promise<VerifiedOAuthIdentity> {
    const allowedAudiences = this.explicitAudiences ?? parseCsvList(process.env.APPLE_BUNDLE_ID);
    const payload = await verifyOidcJwt({
      idToken: identityToken,
      jwksCache: this.jwksCache,
      allowedIssuers: APPLE_ISSUERS,
      allowedAudiences,
      clock: this.clock,
      providerLabel: "Apple",
    });

    const email =
      typeof payload.email === "string" && payload.email.trim().length > 0
        ? payload.email.trim().toLowerCase()
        : null;
    const emailVerified = payload.email_verified === true || payload.email_verified === "true";
    const displayName =
      typeof payload.name === "string" && payload.name.trim().length > 0
        ? payload.name.trim()
        : null;

    return {
      providerSubject: String(payload.sub).trim(),
      email,
      emailVerified,
      displayName,
    };
  }
}
