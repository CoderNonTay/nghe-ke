import { createHash, randomInt, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { applyWalletDelta, type SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  AppleAuthBodySchema,
  type AuthResult,
  AuthResultSchema,
  type AuthUserSummary,
  BUSINESS_RULES,
  GoogleAuthBodySchema,
  LogoutBodySchema,
  POLICY_VERSIONS,
  RefreshBodySchema,
  type RefreshResult,
  RefreshResultSchema,
  ReviewerLoginBodySchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { decryptPhone } from "../../common/crypto/phone-crypto.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import {
  APPLE_VERIFIER_TOKEN,
  GOOGLE_VERIFIER_TOKEN,
  type OAuthTokenVerifier,
  type VerifiedOAuthIdentity,
} from "./oauth-verifiers.js";
import { type AccessTokenRole, constantTimeStringEquals, TokenService } from "./token.service.js";

export type OAuthProvider = "GOOGLE" | "APPLE";

export interface RequestClientMeta {
  ip: string | null;
  userAgent: string | null;
}

const REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REVIEWER_EMAIL = "reviewer@ngheke.vn";
const REVIEWER_USERNAME = "app_reviewer";
const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/i;
const MAX_TRACKED_IP_FAMILIES = 50_000;

export function sanitizeIpAddress(ip: string | null | undefined): string | null {
  const trimmed = ip?.trim();
  if (!trimmed) return null;
  const normalized =
    trimmed.toLowerCase().startsWith("::ffff:") && isIP(trimmed.slice(7)) === 4
      ? trimmed.slice(7)
      : trimmed;
  return isIP(normalized) !== 0 ? normalized : null;
}

export function sanitizeUserAgent(userAgent: string | null | undefined): string | null {
  const trimmed = userAgent?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 300);
}

function normalizeDisplayName(raw: string | null | undefined, email: string | null): string {
  const candidate = raw?.normalize("NFC").replace(/[\r\n\t]+/g, " ").trim() ?? "";
  if (candidate.length >= 2) {
    return candidate.slice(0, 60);
  }
  const emailPrefix = email ? email.split("@")[0]?.trim() ?? "" : "";
  if (emailPrefix.length >= 2) {
    return emailPrefix.normalize("NFC").slice(0, 60);
  }
  return "Người Kể";
}

function buildCandidateUsername(displayName: string): string {
  const ascii = displayName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20);
  const base = ascii.length >= 2 ? ascii : "nguoi_ke";
  const digits = String(randomInt(1000, 10000));
  return `${base}_${digits}`;
}

function generateReferralCode(): string {
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    out += REFERRAL_ALPHABET[randomInt(0, REFERRAL_ALPHABET.length)];
  }
  return out;
}

function extractPgError(err: unknown): { code?: string; constraint?: string } {
  if (!err || typeof err !== "object") return {};
  const rec = err as { code?: unknown; constraint?: unknown };
  return {
    code: typeof rec.code === "string" ? rec.code : undefined,
    constraint: typeof rec.constraint === "string" ? rec.constraint : undefined,
  };
}

interface UserSummaryRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  role: AccessTokenRole;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  is_creator: boolean;
  is_founding_creator: boolean;
  trust_level: number;
  phone_encrypted: Buffer | Uint8Array | null;
  phone_verified_at: string | Date | null;
  age_confirmed_at: string | Date | null;
  posting_suspended_until: string | Date | null;
  referral_code: string;
  created_at: string | Date;
  dom_lua_balance: number;
}

function extractPhoneLast3(phoneEncrypted: Buffer | Uint8Array | null): string | null {
  if (!phoneEncrypted) return null;
  try {
    const plain = decryptPhone(phoneEncrypted);
    return plain.length >= 3 ? plain.slice(-3) : null;
  } catch {
    return null;
  }
}

function toAuthUserSummary(row: UserSummaryRow): AuthUserSummary {
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    avatar_url: row.avatar_url,
    bio: row.bio,
    role: row.role,
    is_creator: row.is_creator,
    is_founding_creator: row.is_founding_creator,
    trust_level: Number(row.trust_level),
    phone_verified: row.phone_verified_at !== null,
    phone_last3: extractPhoneLast3(row.phone_encrypted),
    age_confirmed: row.age_confirmed_at !== null,
    posting_suspended_until: row.posting_suspended_until
      ? new Date(row.posting_suspended_until).toISOString()
      : null,
    referral_code: row.referral_code,
    created_at: new Date(row.created_at).toISOString(),
    wallet: {
      dom_lua_balance: Number(row.dom_lua_balance),
      dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
    },
  };
}

@Injectable()
export class AuthService {
  private readonly clock: Clock;
  private readonly lastIpByFamily = new Map<string, string>();

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(TokenService) private readonly tokenService: TokenService,
    @Inject(GOOGLE_VERIFIER_TOKEN) private readonly googleVerifier: OAuthTokenVerifier,
    @Inject(APPLE_VERIFIER_TOKEN) private readonly appleVerifier: OAuthTokenVerifier,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async loginWithGoogle(rawBody: unknown, client: RequestClientMeta): Promise<AuthResult> {
    const parsed = GoogleAuthBodySchema.parse(rawBody);
    const identity = await this.googleVerifier.verify(parsed.id_token);
    if (!identity.emailVerified || !identity.email) {
      throw new AppError("UNAUTHENTICATED", "Tài khoản Google chưa xác minh địa chỉ email.");
    }
    return this.completeOAuthLogin({
      provider: "GOOGLE",
      identity,
      preferredDisplayName: identity.displayName,
      deviceLabel: parsed.device_label ?? null,
      acceptedTermsVersion: parsed.accepted_terms_version,
      acceptedPrivacyVersion: parsed.accepted_privacy_version,
      client,
    });
  }

  async loginWithApple(rawBody: unknown, client: RequestClientMeta): Promise<AuthResult> {
    const parsed = AppleAuthBodySchema.parse(rawBody);
    const identity = await this.appleVerifier.verify(parsed.identity_token);
    return this.completeOAuthLogin({
      provider: "APPLE",
      identity,
      preferredDisplayName: parsed.full_name ?? identity.displayName,
      deviceLabel: parsed.device_label ?? null,
      acceptedTermsVersion: parsed.accepted_terms_version,
      acceptedPrivacyVersion: parsed.accepted_privacy_version,
      client,
    });
  }

  async refreshSession(rawBody: unknown, client: RequestClientMeta): Promise<RefreshResult> {
    const parsed = RefreshBodySchema.parse(rawBody);
    const tokenHash = this.tokenService.hashRefreshToken(parsed.refresh_token);
    const now = this.clock.now();
    const safeIp = sanitizeIpAddress(client.ip);
    const safeUserAgent = sanitizeUserAgent(client.userAgent);

    type RefreshTxOutcome =
      | { kind: "REUSE_DETECTED"; familyId: string }
      | {
          kind: "OK";
          userId: string;
          role: AccessTokenRole;
          familyId: string;
          newRefreshToken: string;
        };

    const outcome = await this.db.transaction<RefreshTxOutcome>(async (tx) => {
      const tokenRes = await tx.query<{
        id: string;
        user_id: string;
        family_id: string;
        device_label: string | null;
        expires_at: string | Date;
        revoked_at: string | Date | null;
      }>(
        `SELECT id, user_id, family_id, device_label, expires_at, revoked_at
           FROM refresh_tokens
          WHERE token_hash = $1
          FOR UPDATE`,
        [tokenHash],
      );
      const tokenRow = tokenRes.rows[0];
      if (!tokenRow) {
        throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
      }

      // Phát hiện dùng lại refresh token đã thu hồi → thu hồi TOÀN BỘ chuỗi (commit trước khi ném 401).
      if (tokenRow.revoked_at !== null) {
        await tx.query(
          `UPDATE refresh_tokens
              SET revoked_at = $2::timestamptz
            WHERE family_id = $1::uuid
              AND revoked_at IS NULL`,
          [tokenRow.family_id, now.toISOString()],
        );
        return { kind: "REUSE_DETECTED", familyId: tokenRow.family_id };
      }

      if (new Date(tokenRow.expires_at).getTime() <= now.getTime()) {
        throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      }

      const userRes = await tx.query<{
        id: string;
        role: AccessTokenRole;
        status: "ACTIVE" | "SUSPENDED" | "DELETED";
      }>(`SELECT id, role, status FROM users WHERE id = $1::uuid LIMIT 1`, [tokenRow.user_id]);
      const user = userRes.rows[0];
      if (!user || user.status === "DELETED") {
        throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
      }
      if (user.status === "SUSPENDED") {
        throw new AppError("FORBIDDEN", "Tài khoản của bạn hiện đang bị tạm khóa.");
      }

      await tx.query(
        `UPDATE refresh_tokens SET revoked_at = $2::timestamptz WHERE id = $1::uuid`,
        [tokenRow.id, now.toISOString()],
      );

      const nextRefresh = this.tokenService.generateRefreshToken();
      await tx.query(
        `INSERT INTO refresh_tokens (user_id, family_id, token_hash, device_label, expires_at, created_at)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::timestamptz, $6::timestamptz)`,
        [
          user.id,
          tokenRow.family_id,
          nextRefresh.tokenHash,
          tokenRow.device_label,
          nextRefresh.expiresAt.toISOString(),
          now.toISOString(),
        ],
      );

      // Vai trò ngheke_app không có quyền SELECT ip_address trên compliance_security_logs (0002_roles_and_grants.sql),
      // nên so sánh IP theo bộ nhớ in-memory gắn với từng family_id.
      const previousIp = this.lastIpByFamily.get(tokenRow.family_id) ?? null;
      if (previousIp && safeIp && previousIp !== safeIp) {
        await tx.query(
          `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent, created_at)
           VALUES ($1::uuid, 'TOKEN_REFRESH_IP_CHANGE', $2::inet, $3, $4::timestamptz)`,
          [user.id, safeIp, safeUserAgent, now.toISOString()],
        );
      }

      await tx.query(`UPDATE users SET last_active_at = $2::timestamptz WHERE id = $1::uuid`, [
        user.id,
        now.toISOString(),
      ]);

      return {
        kind: "OK",
        userId: user.id,
        role: user.role,
        familyId: tokenRow.family_id,
        newRefreshToken: nextRefresh.rawToken,
      };
    });

    if (outcome.kind === "REUSE_DETECTED") {
      this.lastIpByFamily.delete(outcome.familyId);
      throw new AppError(
        "UNAUTHENTICATED",
        "Phát hiện sử dụng lại mã phiên cũ. Toàn bộ phiên đăng nhập đã bị thu hồi để bảo vệ tài khoản.",
      );
    }

    this.recordFamilyIp(outcome.familyId, safeIp);

    const signedAccess = this.tokenService.signAccessToken({
      userId: outcome.userId,
      role: outcome.role,
    });

    return RefreshResultSchema.parse({
      access_token: signedAccess.token,
      refresh_token: outcome.newRefreshToken,
      expires_in: signedAccess.expiresIn,
    });
  }

  async logout(rawBody: unknown, client: RequestClientMeta): Promise<{ ok: true }> {
    const parsed = LogoutBodySchema.parse(rawBody);
    const tokenHash = this.tokenService.hashRefreshToken(parsed.refresh_token);
    const now = this.clock.now();
    const safeIp = sanitizeIpAddress(client.ip);
    const safeUserAgent = sanitizeUserAgent(client.userAgent);

    const revokedFamilyId = await this.db.transaction<string | null>(async (tx) => {
      const tokenRes = await tx.query<{
        id: string;
        user_id: string;
        family_id: string;
        revoked_at: string | Date | null;
      }>(
        `SELECT id, user_id, family_id, revoked_at
           FROM refresh_tokens
          WHERE token_hash = $1
          FOR UPDATE`,
        [tokenHash],
      );
      const tokenRow = tokenRes.rows[0];
      if (!tokenRow || tokenRow.revoked_at !== null) {
        return null;
      }

      await tx.query(
        `UPDATE refresh_tokens SET revoked_at = $2::timestamptz WHERE id = $1::uuid`,
        [tokenRow.id, now.toISOString()],
      );
      await tx.query(
        `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent, created_at)
         VALUES ($1::uuid, 'SIGN_OUT', $2::inet, $3, $4::timestamptz)`,
        [tokenRow.user_id, safeIp, safeUserAgent, now.toISOString()],
      );
      return tokenRow.family_id;
    });

    if (revokedFamilyId) {
      this.lastIpByFamily.delete(revokedFamilyId);
    }

    return { ok: true };
  }

  async loginAsReviewer(rawBody: unknown, client: RequestClientMeta): Promise<AuthResult> {
    const parsed = ReviewerLoginBodySchema.parse(rawBody);
    const expectedHash = process.env.APP_REVIEW_CODE_HASH?.trim().toLowerCase() ?? "";
    const providedHash = createHash("sha256").update(parsed.code, "utf8").digest("hex");

    const emailMatches = parsed.email.toLowerCase() === REVIEWER_EMAIL;
    const hashValid =
      SHA256_HEX_REGEX.test(expectedHash) && constantTimeStringEquals(providedHash, expectedHash);

    if (!emailMatches || !hashValid) {
      throw new AppError("UNAUTHENTICATED", "Email hoặc mã thẩm định không chính xác.");
    }

    const now = this.clock.now();
    const safeIp = sanitizeIpAddress(client.ip);
    const safeUserAgent = sanitizeUserAgent(client.userAgent);

    const session = await this.db.transaction(async (tx) => {
      const reviewerRes = await tx.query<{ id: string }>(
        `SELECT id FROM users WHERE username = $1 LIMIT 1`,
        [REVIEWER_USERNAME],
      );
      const reviewerId = reviewerRes.rows[0]?.id;
      if (!reviewerId) {
        throw new AppError("UNAUTHENTICATED", "Tài khoản thẩm định chưa được khởi tạo.");
      }
      return this.issueSessionForExistingUser(tx, {
        userId: reviewerId,
        deviceLabel: parsed.device_label ?? "App Store Review",
        safeIp,
        safeUserAgent,
        now,
      });
    });

    this.recordFamilyIp(session.familyId, safeIp);

    return AuthResultSchema.parse({
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
      expires_in: session.expiresIn,
      is_new_user: false,
      user: session.user,
    });
  }

  private async completeOAuthLogin(params: {
    provider: OAuthProvider;
    identity: VerifiedOAuthIdentity;
    preferredDisplayName: string | null;
    deviceLabel: string | null;
    acceptedTermsVersion?: string;
    acceptedPrivacyVersion?: string;
    client: RequestClientMeta;
  }): Promise<AuthResult> {
    const now = this.clock.now();
    const safeIp = sanitizeIpAddress(params.client.ip);
    const safeUserAgent = sanitizeUserAgent(params.client.userAgent);

    // Kiểm tra nhanh tài khoản đã tồn tại hay mới để từ chối sớm khi thiếu đồng ý (0 dòng DB được ghi).
    const existingLookup = await this.db.query<{ user_id: string }>(
      `SELECT user_id FROM auth_identities WHERE provider = $1 AND provider_subject = $2 LIMIT 1`,
      [params.provider, params.identity.providerSubject],
    );

    if (existingLookup.rows[0]) {
      const existingUserId = existingLookup.rows[0].user_id;
      const session = await this.db.transaction((tx) =>
        this.issueSessionForExistingUser(tx, {
          userId: existingUserId,
          deviceLabel: params.deviceLabel,
          safeIp,
          safeUserAgent,
          now,
        }),
      );
      this.recordFamilyIp(session.familyId, safeIp);
      return AuthResultSchema.parse({
        access_token: session.accessToken,
        refresh_token: session.refreshToken,
        expires_in: session.expiresIn,
        is_new_user: false,
        user: session.user,
      });
    }

    if (
      params.acceptedTermsVersion !== POLICY_VERSIONS.TERMS ||
      params.acceptedPrivacyVersion !== POLICY_VERSIONS.PRIVACY
    ) {
      throw new AppError(
        "VALIDATION_FAILED",
        "Người dùng mới cần đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư phiên bản hiện hành.",
        {
          required_terms_version: POLICY_VERSIONS.TERMS,
          required_privacy_version: POLICY_VERSIONS.PRIVACY,
        },
      );
    }

    try {
      const created = await this.db.transaction(async (tx) => {
        // Kiểm tra lại trong giao dịch phòng tranh chấp đồng thời.
        const recheck = await tx.query<{ user_id: string }>(
          `SELECT user_id FROM auth_identities WHERE provider = $1 AND provider_subject = $2 LIMIT 1`,
          [params.provider, params.identity.providerSubject],
        );
        if (recheck.rows[0]) {
          const existing = await this.issueSessionForExistingUser(tx, {
            userId: recheck.rows[0].user_id,
            deviceLabel: params.deviceLabel,
            safeIp,
            safeUserAgent,
            now,
          });
          return { ...existing, isNewUser: false };
        }

        const displayName = normalizeDisplayName(
          params.preferredDisplayName,
          params.identity.email,
        );
        const userId = await this.insertNewUserWithRetry(tx, {
          displayName,
          email: params.identity.email,
          now,
        });

        await tx.query(
          `INSERT INTO auth_identities (user_id, provider, provider_subject, created_at)
           VALUES ($1::uuid, $2, $3, $4::timestamptz)`,
          [userId, params.provider, params.identity.providerSubject, now.toISOString()],
        );

        await tx.query(
          `INSERT INTO wallets (user_id, dom_lua_balance, updated_at)
           VALUES ($1::uuid, 0, $2::timestamptz)`,
          [userId, now.toISOString()],
        );

        // Quy tắc 3 AGENTS.md: mọi biến động số dư đi qua `wallet_apply` (không UPDATE wallets trực tiếp).
        await applyWalletDelta(tx, {
          userId,
          currency: "DOM_LUA",
          delta: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
          txType: "WELCOME_BONUS",
          referenceType: "USER",
          referenceId: userId,
          idempotencyKey: `welcome:${userId}`,
        });

        await tx.query(
          `INSERT INTO user_consents (user_id, consent_type, policy_version, granted, created_at)
           VALUES ($1::uuid, 'TERMS', $2, true, $4::timestamptz),
                  ($1::uuid, 'PRIVACY', $3, true, $4::timestamptz)`,
          [userId, POLICY_VERSIONS.TERMS, POLICY_VERSIONS.PRIVACY, now.toISOString()],
        );

        await tx.query(
          `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent, created_at)
           VALUES ($1::uuid, 'SIGN_IN', $2::inet, $3, $4::timestamptz)`,
          [userId, safeIp, safeUserAgent, now.toISOString()],
        );

        const refresh = this.tokenService.generateRefreshToken();
        const familyId = randomUUID();
        await tx.query(
          `INSERT INTO refresh_tokens (user_id, family_id, token_hash, device_label, expires_at, created_at)
           VALUES ($1::uuid, $2::uuid, $3, $4, $5::timestamptz, $6::timestamptz)`,
          [
            userId,
            familyId,
            refresh.tokenHash,
            params.deviceLabel,
            refresh.expiresAt.toISOString(),
            now.toISOString(),
          ],
        );

        const userRow = await this.loadUserSummaryRow(tx, userId);
        if (!userRow) {
          throw new Error("Không tải được hồ sơ người dùng vừa tạo.");
        }
        const signedAccess = this.tokenService.signAccessToken({
          userId: userRow.id,
          role: userRow.role,
        });

        return {
          accessToken: signedAccess.token,
          refreshToken: refresh.rawToken,
          expiresIn: signedAccess.expiresIn,
          familyId,
          user: toAuthUserSummary(userRow),
          isNewUser: true,
        };
      });

      this.recordFamilyIp(created.familyId, safeIp);

      return AuthResultSchema.parse({
        access_token: created.accessToken,
        refresh_token: created.refreshToken,
        expires_in: created.expiresIn,
        is_new_user: created.isNewUser,
        user: created.user,
      });
    } catch (err) {
      const { code, constraint } = extractPgError(err);
      // Xử lý race condition 23505 trên (provider, provider_subject): rollback giao dịch thua rồi đọc lại user đã tạo.
      if (
        code === "23505" &&
        (!constraint || constraint.includes("auth_identities_provider_provider_subject"))
      ) {
        const winner = await this.db.query<{ user_id: string }>(
          `SELECT user_id FROM auth_identities WHERE provider = $1 AND provider_subject = $2 LIMIT 1`,
          [params.provider, params.identity.providerSubject],
        );
        if (winner.rows[0]) {
          const winnerId = winner.rows[0].user_id;
          const session = await this.db.transaction((tx) =>
            this.issueSessionForExistingUser(tx, {
              userId: winnerId,
              deviceLabel: params.deviceLabel,
              safeIp,
              safeUserAgent,
              now,
            }),
          );
          this.recordFamilyIp(session.familyId, safeIp);
          return AuthResultSchema.parse({
            access_token: session.accessToken,
            refresh_token: session.refreshToken,
            expires_in: session.expiresIn,
            is_new_user: false,
            user: session.user,
          });
        }
      }
      throw err;
    }
  }

  private async insertNewUserWithRetry(
    tx: SqlExecutor,
    params: { displayName: string; email: string | null; now: Date },
  ): Promise<string> {
    let emailToStore = params.email;
    if (emailToStore !== null) {
      const dupEmail = await tx.query(`SELECT 1 FROM users WHERE email = $1 LIMIT 1`, [emailToStore]);
      if (dupEmail.rows.length > 0) {
        // docs/15 S1-02: cùng email từ nhà cung cấp khác là tài khoản riêng, lưu email = NULL.
        emailToStore = null;
      }
    }

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const username = buildCandidateUsername(params.displayName);
      const referralCode = generateReferralCode();
      await tx.query(`SAVEPOINT sp_insert_user`);
      try {
        const res = await tx.query<{ id: string }>(
          `INSERT INTO users (username, display_name, email, referral_code, created_at, last_active_at)
           VALUES ($1, $2, $3, $4, $5::timestamptz, $5::timestamptz)
           RETURNING id`,
          [username, params.displayName, emailToStore, referralCode, params.now.toISOString()],
        );
        await tx.query(`RELEASE SAVEPOINT sp_insert_user`);
        const createdId = res.rows[0]?.id;
        if (!createdId) {
          throw new Error("Không tạo được bản ghi người dùng mới.");
        }
        return createdId;
      } catch (err) {
        await tx.query(`ROLLBACK TO SAVEPOINT sp_insert_user`);
        const { code, constraint } = extractPgError(err);
        if (code === "23505") {
          if (constraint === "users_email_key") {
            emailToStore = null;
            continue;
          }
          if (constraint === "users_username_key" || constraint === "users_referral_code_key") {
            continue;
          }
        }
        throw err;
      }
    }
    throw new Error("Không thể sinh tên người dùng duy nhất sau nhiều lần thử.");
  }

  private async issueSessionForExistingUser(
    tx: SqlExecutor,
    params: {
      userId: string;
      deviceLabel: string | null;
      safeIp: string | null;
      safeUserAgent: string | null;
      now: Date;
    },
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    familyId: string;
    user: AuthUserSummary;
  }> {
    const userRow = await this.loadUserSummaryRow(tx, params.userId);
    if (!userRow || userRow.status === "DELETED") {
      throw new AppError("UNAUTHENTICATED", "Tài khoản không còn tồn tại hoặc đã bị xóa.");
    }
    if (userRow.status === "SUSPENDED") {
      throw new AppError("FORBIDDEN", "Tài khoản của bạn hiện đang bị tạm khóa.");
    }

    await tx.query(`UPDATE users SET last_active_at = $2::timestamptz WHERE id = $1::uuid`, [
      userRow.id,
      params.now.toISOString(),
    ]);

    const refresh = this.tokenService.generateRefreshToken();
    const familyId = randomUUID();
    await tx.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, device_label, expires_at, created_at)
       VALUES ($1::uuid, $2::uuid, $3, $4, $5::timestamptz, $6::timestamptz)`,
      [
        userRow.id,
        familyId,
        refresh.tokenHash,
        params.deviceLabel,
        refresh.expiresAt.toISOString(),
        params.now.toISOString(),
      ],
    );

    await tx.query(
      `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent, created_at)
       VALUES ($1::uuid, 'SIGN_IN', $2::inet, $3, $4::timestamptz)`,
      [userRow.id, params.safeIp, params.safeUserAgent, params.now.toISOString()],
    );

    const signedAccess = this.tokenService.signAccessToken({
      userId: userRow.id,
      role: userRow.role,
    });

    return {
      accessToken: signedAccess.token,
      refreshToken: refresh.rawToken,
      expiresIn: signedAccess.expiresIn,
      familyId,
      user: toAuthUserSummary(userRow),
    };
  }

  private recordFamilyIp(familyId: string, ip: string | null): void {
    if (!ip) return;
    if (this.lastIpByFamily.has(familyId)) {
      this.lastIpByFamily.delete(familyId);
    } else if (this.lastIpByFamily.size >= MAX_TRACKED_IP_FAMILIES) {
      const oldestKey = this.lastIpByFamily.keys().next().value;
      if (oldestKey !== undefined) {
        this.lastIpByFamily.delete(oldestKey);
      }
    }
    this.lastIpByFamily.set(familyId, ip);
  }

  private async loadUserSummaryRow(tx: SqlExecutor, userId: string): Promise<UserSummaryRow | null> {
    const res = await tx.query<UserSummaryRow>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.bio, u.role, u.status,
              u.is_creator, u.is_founding_creator, u.trust_level,
              u.phone_encrypted, u.phone_verified_at, u.age_confirmed_at, u.posting_suspended_until,
              u.referral_code, u.created_at,
              COALESCE(w.dom_lua_balance, 0)::int AS dom_lua_balance
         FROM users u
         LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.id = $1::uuid
        LIMIT 1`,
      [userId],
    );
    return res.rows[0] ?? null;
  }
}
