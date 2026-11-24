import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Inject, Injectable, type OnModuleInit, Optional } from "@nestjs/common";
import { AppError, BUSINESS_RULES } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN } from "../../common/db.tokens.js";

export type AccessTokenRole = "MEMBER" | "MODERATOR" | "ADMIN";

export interface AccessTokenPayload {
  sub: string;
  role: AccessTokenRole;
  iat: number;
  exp: number;
}

export interface GeneratedRefreshToken {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
}

export const JWT_ACCESS_SECRET_TOKEN = Symbol("JWT_ACCESS_SECRET_TOKEN");

const TEST_FALLBACK_JWT_SECRET = "nghe-ke-test-only-jwt-access-secret-do-not-use-in-prod-32b";
const MIN_JWT_ACCESS_SECRET_LENGTH = 32;
const MAX_FUTURE_IAT_SKEW_SECONDS = 60;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ROLES = new Set<string>(["MEMBER", "MODERATOR", "ADMIN"]);

function encodeJsonBase64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeJsonBase64Url(segment: string): Record<string, unknown> | null {
  if (!segment || !BASE64URL_REGEX.test(segment)) return null;
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function constantTimeStringEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Dịch vụ ký/xác minh Access Token JWT HS256 và sinh/băm Refresh Token (docs/15 S1-02).
 * Không phụ thuộc thư viện JWT ngoài — dùng trực tiếp `node:crypto`.
 */
@Injectable()
export class TokenService implements OnModuleInit {
  private readonly clock: Clock;

  constructor(
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(JWT_ACCESS_SECRET_TOKEN) private readonly explicitSecret?: string,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  onModuleInit(): void {
    this.resolveAccessSecret();
  }

  private resolveAccessSecret(): string {
    const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
    const configured = (this.explicitSecret ?? process.env.JWT_ACCESS_SECRET)?.trim();
    if (configured && configured.length > 0) {
      if (!isTestEnv && configured.length < MIN_JWT_ACCESS_SECRET_LENGTH) {
        throw new Error(
          `JWT_ACCESS_SECRET phải dài tối thiểu ${MIN_JWT_ACCESS_SECRET_LENGTH} ký tự để ký access token an toàn.`,
        );
      }
      return configured;
    }
    if (isTestEnv) {
      return TEST_FALLBACK_JWT_SECRET;
    }
    throw new Error("Thiếu biến môi trường JWT_ACCESS_SECRET để ký hoặc xác minh access token.");
  }

  signAccessToken(params: { userId: string; role: AccessTokenRole }): {
    token: string;
    expiresIn: number;
    payload: AccessTokenPayload;
  } {
    const secret = this.resolveAccessSecret();
    const nowSec = Math.floor(this.clock.now().getTime() / 1000);
    const expiresIn = BUSINESS_RULES.JWT_ACCESS_TTL_SECONDS;
    const payload: AccessTokenPayload = {
      sub: params.userId.toLowerCase(),
      role: params.role,
      iat: nowSec,
      exp: nowSec + expiresIn,
    };

    const headerSegment = encodeJsonBase64Url({ alg: "HS256", typ: "JWT" });
    const payloadSegment = encodeJsonBase64Url(payload);
    const signingInput = `${headerSegment}.${payloadSegment}`;
    const signature = createHmac("sha256", secret).update(signingInput, "utf8").digest("base64url");

    return {
      token: `${signingInput}.${signature}`,
      expiresIn,
      payload,
    };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    const secret = this.resolveAccessSecret();
    const parts = token.split(".");
    if (parts.length !== 3) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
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
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const header = decodeJsonBase64Url(headerSegment);
    if (header?.alg !== "HS256" || (header.typ !== undefined && header.typ !== "JWT")) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const signingInput = `${headerSegment}.${payloadSegment}`;
    const expectedSig = createHmac("sha256", secret).update(signingInput, "utf8").digest();
    const actualSig = Buffer.from(sigSegment, "base64url");
    if (actualSig.length !== expectedSig.length || !timingSafeEqual(actualSig, expectedSig)) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const payload = decodeJsonBase64Url(payloadSegment);
    if (!payload) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const sub = typeof payload.sub === "string" ? payload.sub.trim().toLowerCase() : "";
    const role = typeof payload.role === "string" ? payload.role : "";
    const iat = payload.iat;
    const exp = payload.exp;

    if (
      !UUID_REGEX.test(sub) ||
      !VALID_ROLES.has(role) ||
      typeof iat !== "number" ||
      !Number.isInteger(iat) ||
      typeof exp !== "number" ||
      !Number.isInteger(exp)
    ) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const nowSec = Math.floor(this.clock.now().getTime() / 1000);
    if (iat > nowSec + MAX_FUTURE_IAT_SKEW_SECONDS) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc chưa có hiệu lực.");
    }
    if (exp <= nowSec) {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập đã hết hạn. Vui lòng làm mới phiên.");
    }

    return {
      sub,
      role: role as AccessTokenRole,
      iat,
      exp,
    };
  }

  generateRefreshToken(): GeneratedRefreshToken {
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = this.hashRefreshToken(rawToken);
    const ttlMs = BUSINESS_RULES.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(this.clock.now().getTime() + ttlMs);
    return { rawToken, tokenHash, expiresAt };
  }

  hashRefreshToken(rawToken: string): string {
    return createHash("sha256").update(rawToken, "utf8").digest("hex");
  }
}
