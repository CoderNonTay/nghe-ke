import { createHmac, timingSafeEqual } from "node:crypto";
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE32_LOOKUP: ReadonlyMap<string, number> = new Map(
  Array.from(BASE32_ALPHABET).map((ch, idx) => [ch, idx]),
);

export const TOTP_STEP_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_WINDOW_STEPS = 1;
export const TOTP_REPLAY_WINDOW_MS = 90 * 1000;
export const TOTP_REPLAY_PRUNE_MS = 120 * 1000;
export const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60;

const SIX_DIGIT_CODE_REGEX = /^\d{6}$/;
const SESSION_DOMAIN_PREFIX = "ngheke-admin-totp-session:v1:";

/**
 * Giải mã chuỗi Base32 chuẩn RFC 4648 (thuần Node, không phụ thuộc thư viện ngoài).
 */
export function decodeBase32(base32Secret: string): Buffer {
  const cleaned = base32Secret.replace(/[\s-]+/g, "").replace(/=+$/g, "").toUpperCase();
  if (!cleaned) {
    throw new Error("Khóa bí mật TOTP Base32 không được rỗng.");
  }

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const ch of cleaned) {
    const idx = BASE32_LOOKUP.get(ch);
    if (idx === undefined) {
      throw new Error(`Ký tự Base32 không hợp lệ trong khóa TOTP: '${ch}'.`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  if (bytes.length === 0) {
    throw new Error("Khóa bí mật TOTP Base32 quá ngắn.");
  }
  return Buffer.from(bytes);
}

/**
 * Sinh mã TOTP 6 chữ số theo chuẩn RFC 6238 (HMAC-SHA1, bước 30 giây).
 */
export function generateTotpCode(
  base32Secret: string,
  date: Date = new Date(),
  stepOffset = 0,
): string {
  const key = decodeBase32(base32Secret);
  const step = Math.floor(date.getTime() / 1000 / TOTP_STEP_SECONDS) + stepOffset;
  if (step < 0) {
    throw new Error("Mốc thời gian TOTP không hợp lệ.");
  }

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(step), 0);

  const digest = createHmac("sha1", key).update(counterBuf).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 0x0f;
  const binary =
    (((digest[offset] ?? 0) & 0x7f) << 24) |
    (((digest[offset + 1] ?? 0) & 0xff) << 16) |
    (((digest[offset + 2] ?? 0) & 0xff) << 8) |
    ((digest[offset + 3] ?? 0) & 0xff);

  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, "0");
}

function constantTimeBufferEquals(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Tìm bước thời gian (`step = floor(epochSec / 30)`) khớp mã TOTP 6 chữ số trong cửa sổ ±1 bước,
 * luôn duyệt hết cửa sổ và so sánh hằng thời gian bằng `timingSafeEqual`.
 */
export function findMatchedTotpStep(
  base32Secret: string,
  code: string,
  date: Date = new Date(),
  windowSteps: number = TOTP_WINDOW_STEPS,
): number | null {
  const normalized = code.trim();
  if (!SIX_DIGIT_CODE_REGEX.test(normalized)) {
    return null;
  }

  const baseStep = Math.floor(date.getTime() / 1000 / TOTP_STEP_SECONDS);
  const providedBuf = Buffer.from(normalized, "utf8");
  let matchedStep: number | null = null;
  for (let offset = -windowSteps; offset <= windowSteps; offset += 1) {
    const candidateStep = baseStep + offset;
    if (candidateStep < 0) continue;
    const candidate = generateTotpCode(base32Secret, date, offset);
    if (constantTimeBufferEquals(providedBuf, Buffer.from(candidate, "utf8"))) {
      matchedStep = candidateStep;
    }
  }
  return matchedStep;
}

/**
 * Xác minh mã TOTP 6 chữ số với cửa sổ ±1 bước 30s để chống lệch đồng hồ nhỏ,
 * luôn so sánh hằng thời gian bằng `timingSafeEqual`.
 */
export function verifyTotpCode(
  base32Secret: string,
  code: string,
  date: Date = new Date(),
  windowSteps: number = TOTP_WINDOW_STEPS,
): boolean {
  return findMatchedTotpStep(base32Secret, code, date, windowSteps) !== null;
}

interface AdminSessionPayload {
  uid: string;
  iat: number;
  exp: number;
  scope: "admin_totp";
}

function signAdminSessionPayload(secret: string, payloadB64Url: string): string {
  return createHmac("sha256", secret)
    .update(`${SESSION_DOMAIN_PREFIX}${payloadB64Url}`, "utf8")
    .digest("base64url");
}

/**
 * Cấp mã phiên quản trị ngắn hạn 8 giờ ký HMAC-SHA256 gắn với `ADMIN_TOTP_SECRET`, `userId` và `exp`.
 */
export function issueAdminSessionToken(
  secret: string,
  userId: string,
  now: Date = new Date(),
): { token: string; expiresAt: Date } {
  const trimmedSecret = secret.trim();
  if (!trimmedSecret) {
    throw new Error("Thiếu ADMIN_TOTP_SECRET để ký phiên quản trị.");
  }
  const iat = Math.floor(now.getTime() / 1000);
  const exp = iat + ADMIN_SESSION_TTL_SECONDS;
  const payload: AdminSessionPayload = {
    uid: userId.toLowerCase(),
    iat,
    exp,
    scope: "admin_totp",
  };
  const payloadB64Url = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signAdminSessionPayload(trimmedSecret, payloadB64Url);
  return {
    token: `${payloadB64Url}.${signature}`,
    expiresAt: new Date(exp * 1000),
  };
}

/**
 * Xác minh phiên quản trị 8 giờ: kiểm chữ ký HMAC hằng thời gian, khớp `userId` và còn hạn.
 */
export function verifyAdminSessionToken(
  secret: string,
  token: string,
  expectedUserId: string,
  now: Date = new Date(),
): boolean {
  const trimmedSecret = secret.trim();
  const trimmedToken = token.trim();
  if (!trimmedSecret || !trimmedToken) return false;

  const parts = trimmedToken.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64Url, sigB64Url] = parts;
  if (!payloadB64Url || !sigB64Url) return false;

  const expectedSig = signAdminSessionPayload(trimmedSecret, payloadB64Url);
  if (
    !constantTimeBufferEquals(
      Buffer.from(sigB64Url, "utf8"),
      Buffer.from(expectedSig, "utf8"),
    )
  ) {
    return false;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64Url, "base64url").toString("utf8"),
    ) as Partial<AdminSessionPayload>;
    if (
      decoded.scope !== "admin_totp" ||
      typeof decoded.uid !== "string" ||
      typeof decoded.exp !== "number"
    ) {
      return false;
    }
    if (decoded.uid !== expectedUserId.toLowerCase()) {
      return false;
    }
    return now.getTime() < decoded.exp * 1000;
  } catch {
    return false;
  }
}

function readSingleHeader(
  headers: HttpRequestLike["headers"],
  headerName: string,
): string | null {
  const raw = headers[headerName.toLowerCase()];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value && value.length > 0 ? value : null;
}

/**
 * Chỉ mở fail-open khi thiếu `ADMIN_TOTP_SECRET` ở môi trường cục bộ `development`/`test`.
 * Staging, preview, production hoặc môi trường không khai báo `NODE_ENV` ngoài Vitest đều fail-closed (TECH-P0-07).
 */
function isLocalDevOrTestEnv(): boolean {
  const nodeEnv = process.env.NODE_ENV?.trim().toLowerCase();
  if (nodeEnv === "development" || nodeEnv === "test") {
    return true;
  }
  if (nodeEnv && nodeEnv.length > 0) {
    return false;
  }
  return process.env.VITEST === "true";
}

/**
 * Dịch vụ xác thực 2FA TOTP & phiên quản trị ngắn hạn 8 giờ cho khu vực `/admin/*` (docs/15 S4-06 & TECH-P0-07).
 */
@Injectable()
export class AdminTotpService {
  private readonly clock: Clock;
  private readonly usedTotpSteps = new Map<string, number>();

  constructor(@Optional() @Inject(CLOCK_TOKEN) clock?: Clock) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  private getConfiguredSecret(): string | null {
    const secret = process.env.ADMIN_TOTP_SECRET?.trim();
    return secret && secret.length > 0 ? secret : null;
  }

  private getSessionSigningKey(totpSecret: string): string {
    const dedicated = process.env.ADMIN_SESSION_SIGNING_KEY?.trim();
    return dedicated && dedicated.length > 0 ? dedicated : totpSecret;
  }

  private pruneUsedTotpSteps(nowMs: number): void {
    for (const [key, usedAtMs] of this.usedTotpSteps) {
      if (Math.abs(nowMs - usedAtMs) > TOTP_REPLAY_PRUNE_MS) {
        this.usedTotpSteps.delete(key);
      }
    }
  }

  private consumeTotpStep(userId: string, matchedStep: number, now: Date): boolean {
    const nowMs = now.getTime();
    this.pruneUsedTotpSteps(nowMs);
    const key = `${userId.toLowerCase()}:${matchedStep}`;
    const prevUsedAtMs = this.usedTotpSteps.get(key);
    if (prevUsedAtMs !== undefined && Math.abs(nowMs - prevUsedAtMs) < TOTP_REPLAY_WINDOW_MS) {
      return false;
    }
    this.usedTotpSteps.set(key, nowMs);
    return true;
  }

  isEnabled(): boolean {
    return this.getConfiguredSecret() !== null || !isLocalDevOrTestEnv();
  }

  issueSessionForTotp(
    userId: string,
    totpCode: string,
    overrideNow?: Date,
  ): { token: string; expiresAt: Date } {
    const secret = this.getConfiguredSecret();
    if (!secret) {
      throw new AppError("FORBIDDEN", "Chưa cấu hình khóa xác thực hai lớp quản trị.");
    }
    const now = overrideNow ?? this.clock.now();
    const matchedStep = findMatchedTotpStep(secret, totpCode, now);
    if (matchedStep === null || !this.consumeTotpStep(userId, matchedStep, now)) {
      throw new AppError("FORBIDDEN", "Mã xác thực hai lớp (TOTP) không hợp lệ hoặc đã được sử dụng.");
    }
    return issueAdminSessionToken(this.getSessionSigningKey(secret), userId, now);
  }

  verifyRequestHeaders(
    userId: string,
    headers: HttpRequestLike["headers"],
    overrideNow?: Date,
  ): boolean {
    const secret = this.getConfiguredSecret();
    if (!secret) {
      // Fail-closed ở mọi môi trường ngoài local development/test (staging, preview, production).
      return isLocalDevOrTestEnv();
    }

    const now = overrideNow ?? this.clock.now();
    const sessionHeader = readSingleHeader(headers, "x-admin-session");
    if (
      sessionHeader &&
      verifyAdminSessionToken(this.getSessionSigningKey(secret), sessionHeader, userId, now)
    ) {
      return true;
    }

    const totpHeader = readSingleHeader(headers, "x-admin-totp");
    if (totpHeader) {
      const matchedStep = findMatchedTotpStep(secret, totpHeader, now);
      if (matchedStep !== null && this.consumeTotpStep(userId, matchedStep, now)) {
        return true;
      }
    }

    return false;
  }

  assertRequestAuthorized(
    userId: string,
    req: HttpRequestLike,
    overrideNow?: Date,
  ): void {
    if (!this.verifyRequestHeaders(userId, req.headers, overrideNow)) {
      throw new AppError(
        "FORBIDDEN",
        "Thiếu hoặc sai mã xác thực hai lớp quản trị (x-admin-totp / x-admin-session).",
      );
    }
  }
}

/**
 * NestJS Guard bảo vệ các route `/admin/*` (Phase 1A Solo Founder — TECH-P0-07):
 * 1) Bắt buộc tài khoản đã đăng nhập và có `role === 'ADMIN'`.
 * 2) Nếu `ADMIN_TOTP_SECRET` được cấu hình hoặc đang chạy ngoài dev/test, bắt buộc header `x-admin-totp` hoặc `x-admin-session` hợp lệ.
 */
@Injectable()
export class AdminTotpGuard implements CanActivate {
  private readonly actorResolver: ActorResolver;
  private readonly totpService: AdminTotpService;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
    @Optional() @Inject(AdminTotpService) totpService?: AdminTotpService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
    this.totpService = totpService ?? new AdminTotpService(clock);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<HttpRequestLike>();
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    if (actor.role !== "ADMIN") {
      throw new AppError("FORBIDDEN", "Chỉ quản trị viên mới được truy cập khu vực này.");
    }
    this.totpService.assertRequestAuthorized(actor.id, req);
    return true;
  }
}
