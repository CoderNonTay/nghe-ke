import "reflect-metadata";
import { createHash, createHmac, createSign, generateKeyPairSync, type KeyObject } from "node:crypto";
import { Controller, Get, type INestApplication, Inject, Req } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  applyWalletDelta,
  createEmbeddedTestDb,
  createPgliteExecutor,
  type SqlExecutor,
} from "@nghe-ke/db";
import { AppError, BUSINESS_RULES, POLICY_VERSIONS } from "@nghe-ke/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../src/common/clock.js";
import { encryptPhone } from "../src/common/crypto/phone-crypto.js";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  CLOCK_TOKEN,
  type HttpRequestLike,
  requireAuthenticatedActor,
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { AuthController } from "../src/modules/auth/auth.controller.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { JwtActorResolver } from "../src/modules/auth/jwt-actor.resolver.js";
import {
  APPLE_VERIFIER_TOKEN,
  AppleOAuthVerifier,
  GOOGLE_VERIFIER_TOKEN,
  GoogleOAuthVerifier,
  type JwkKey,
} from "../src/modules/auth/oauth-verifiers.js";
import { InMemoryRateLimiter, RATE_LIMITER_TOKEN } from "../src/modules/auth/rate-limiter.js";
import { ReviewLoginController } from "../src/modules/auth/review-login.controller.js";
import { TokenService } from "../src/modules/auth/token.service.js";

const TEST_GOOGLE_AUD = "google-client-id-ngheke-test";
const TEST_APPLE_AUD = "vn.ngheke.app.test";
const TEST_KID = "test-rsa-key-1";

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "phone_hash",
  "phone_encrypted",
  "token_hash",
  "raw_submitted_geog",
  "full_body_content",
  "editor_telemetry",
  "author_location_note",
  "xu_vang_balance",
  "ngoc_ke_balance",
  "ngoc_ke_pending",
  "xu_vang",
  "vip_pass",
]);

function expectNoLeak(payload: unknown, secretValues: string[] = []): void {
  const stack: unknown[] = [payload];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
      continue;
    }
    for (const [key, value] of Object.entries(current as Record<string, unknown>)) {
      expect(FORBIDDEN_RESPONSE_KEYS.has(key.toLowerCase()), `Rò rỉ khóa nhạy cảm: ${key}`).toBe(
        false,
      );
      stack.push(value);
    }
  }
  const serialized = JSON.stringify(payload);
  for (const secret of secretValues) {
    if (secret) {
      expect(serialized, `Rò rỉ giá trị nhạy cảm: ${secret}`).not.toContain(secret);
    }
  }
}

function signTestRs256Jwt(
  privateKey: KeyObject,
  payload: Record<string, unknown>,
  headerOverrides: Record<string, unknown> = {},
): string {
  const header = { alg: "RS256", typ: "JWT", kid: TEST_KID, ...headerOverrides };
  const h = Buffer.from(JSON.stringify(header), "utf8").toString("base64url");
  const p = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKey).toString("base64url");
  return `${h}.${p}.${sig}`;
}

@Controller("test-protected")
class ProtectedProbeController {
  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(ACTOR_RESOLVER) private readonly actorResolver: ActorResolver,
  ) {}

  @Get("whoami")
  async whoami(@Req() req: HttpRequestLike) {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return { id: actor.id, role: actor.role, status: actor.status };
  }

  @Get("optional-whoami")
  async optionalWhoami(@Req() req: HttpRequestLike) {
    const actor = await resolveOptionalAuthenticatedActor(this.db, this.actorResolver, req);
    return { actor: actor ? { id: actor.id, role: actor.role, status: actor.status } : null };
  }
}

describe("@nghe-ke/api — S1-02 Auth (Google/Apple OAuth, JWT HS256, Refresh Rotation, Compliance) & S6-07 Reviewer Login", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let rateLimiter: InMemoryRateLimiter;
  let tokenService: TokenService;
  let jwtActorResolver: JwtActorResolver;
  let rsaPrivateKey: KeyObject;
  let rsaPublicJwk: JwkKey;
  let currentNow = new Date("2026-11-24T08:00:00Z");

  const fakeClock: Clock = {
    now: () => currentNow,
  };

  beforeAll(async () => {
    const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
    rsaPrivateKey = pair.privateKey;
    const exported = pair.publicKey.export({ format: "jwk" }) as JwkKey;
    rsaPublicJwk = { ...exported, kid: TEST_KID, use: "sig", alg: "RS256" };

    const localJwksFetcher = async () => ({
      keys: [rsaPublicJwk],
      maxAgeSeconds: 3600,
    });

    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    rateLimiter = new InMemoryRateLimiter(fakeClock);

    const googleVerifier = new GoogleOAuthVerifier(fakeClock, {
      audiences: [TEST_GOOGLE_AUD],
      jwksFetcher: localJwksFetcher,
      clock: fakeClock,
    });
    const appleVerifier = new AppleOAuthVerifier(fakeClock, {
      audiences: [TEST_APPLE_AUD],
      jwksFetcher: localJwksFetcher,
      clock: fakeClock,
    });

    const mod = await Test.createTestingModule({
      controllers: [AuthController, ReviewLoginController, ProtectedProbeController],
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: fakeClock },
        { provide: RATE_LIMITER_TOKEN, useValue: rateLimiter },
        { provide: GOOGLE_VERIFIER_TOKEN, useValue: googleVerifier },
        { provide: APPLE_VERIFIER_TOKEN, useValue: appleVerifier },
        TokenService,
        JwtActorResolver,
        { provide: ACTOR_RESOLVER, useExisting: JwtActorResolver },
        AuthService,
      ],
    }).compile();

    app = mod.createNestApplication();
    const expressInstance = app.getHttpAdapter().getInstance() as {
      set?: (key: string, val: unknown) => void;
    };
    expressInstance.set?.("trust proxy", 1);
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    tokenService = mod.get(TokenService);
    jwtActorResolver = mod.get(JwtActorResolver);
  }, 120_000);

  beforeEach(() => {
    currentNow = new Date("2026-11-24T08:00:00Z");
    rateLimiter.reset();
    delete process.env.APP_REVIEW_LOGIN_ENABLED;
    delete process.env.APP_REVIEW_CODE_HASH;
  });

  afterAll(async () => {
    delete process.env.APP_REVIEW_LOGIN_ENABLED;
    delete process.env.APP_REVIEW_CODE_HASH;
    await app?.close();
    await pglite?.close();
  });

  function nowEpochSec(): number {
    return Math.floor(currentNow.getTime() / 1000);
  }

  function makeGoogleToken(overrides: Record<string, unknown> = {}): string {
    return signTestRs256Jwt(rsaPrivateKey, {
      iss: "https://accounts.google.com",
      aud: TEST_GOOGLE_AUD,
      sub: "google-sub-default",
      email: "minh.anh@example.com",
      email_verified: true,
      name: "Nguyễn Minh Anh",
      iat: nowEpochSec() - 10,
      exp: nowEpochSec() + 600,
      ...overrides,
    });
  }

  function makeAppleToken(overrides: Record<string, unknown> = {}): string {
    return signTestRs256Jwt(rsaPrivateKey, {
      iss: "https://appleid.apple.com",
      aud: TEST_APPLE_AUD,
      sub: "apple-sub-default",
      email: "apple.user@privaterelay.appleid.com",
      email_verified: "true",
      iat: nowEpochSec() - 10,
      exp: nowEpochSec() + 600,
      ...overrides,
    });
  }

  async function postJson(
    path: string,
    body: unknown,
    headers: Record<string, string> = {},
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "NgheKe-Vitest/1.0",
        ...headers,
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, unknown> };
  }

  it("Google login lần 1 tạo đủ users, wallets (+40 Đốm Lửa qua wallet_apply), 2 consents, 1 identity, 1 SIGN_IN log; lần 2 không nhân đôi & không cộng thêm", async () => {
    const idToken = makeGoogleToken({
      sub: "google-sub-001",
      email: "lan.phuong@example.com",
      name: "Trần Lan Phương",
    });

    const first = await postJson(
      "/auth/google",
      {
        id_token: idToken,
        device_label: "Pixel 8 Pro",
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.11" },
    );

    expect(first.status).toBe(200);
    expect(first.json.is_new_user).toBe(true);
    expect(first.json.expires_in).toBe(BUSINESS_RULES.JWT_ACCESS_TTL_SECONDS);
    expectNoLeak(first.json, ["lan.phuong@example.com"]);

    const user = first.json.user as {
      id: string;
      username: string;
      display_name: string;
      referral_code: string;
      wallet: { dom_lua_balance: number; dom_lua_cap: number };
    };
    expect(user.display_name).toBe("Trần Lan Phương");
    expect(user.username).toMatch(/^tran_lan_phuong_\d{4}$/);
    expect(user.referral_code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(user.wallet.dom_lua_balance).toBe(BUSINESS_RULES.WELCOME_BONUS_DOM_LUA);
    expect(user.wallet.dom_lua_cap).toBe(BUSINESS_RULES.DOM_LUA_BALANCE_CAP);

    // Xác minh DB: 1 wallet (40), 1 bút toán WELCOME_BONUS, 2 consents, 1 identity, 1 SIGN_IN log có IP.
    const walletRows = await db.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [user.id],
    );
    expect(walletRows.rows).toHaveLength(1);
    expect(walletRows.rows[0]?.dom_lua_balance).toBe(40);

    const ledgerRows = await db.query<{
      tx_type: string;
      delta_amount: number;
      balance_after: number;
      idempotency_key: string;
    }>(
      `SELECT tx_type, delta_amount, balance_after, idempotency_key
         FROM wallet_ledger_entries WHERE user_id = $1::uuid`,
      [user.id],
    );
    expect(ledgerRows.rows).toHaveLength(1);
    expect(ledgerRows.rows[0]).toEqual({
      tx_type: "WELCOME_BONUS",
      delta_amount: 40,
      balance_after: 40,
      idempotency_key: `welcome:${user.id}`,
    });

    const consentRows = await db.query<{
      consent_type: string;
      policy_version: string;
      granted: boolean;
    }>(
      `SELECT consent_type, policy_version, granted
         FROM user_consents WHERE user_id = $1::uuid ORDER BY consent_type ASC`,
      [user.id],
    );
    expect(consentRows.rows).toEqual([
      { consent_type: "PRIVACY", policy_version: POLICY_VERSIONS.PRIVACY, granted: true },
      { consent_type: "TERMS", policy_version: POLICY_VERSIONS.TERMS, granted: true },
    ]);

    const identityRows = await db.query<{ provider: string; provider_subject: string }>(
      `SELECT provider, provider_subject FROM auth_identities WHERE user_id = $1::uuid`,
      [user.id],
    );
    expect(identityRows.rows).toEqual([{ provider: "GOOGLE", provider_subject: "google-sub-001" }]);

    const logRows = await db.query<{ action_type: string; ip_text: string | null }>(
      `SELECT action_type, host(ip_address) AS ip_text
         FROM compliance_security_logs WHERE user_id = $1::uuid ORDER BY id ASC`,
      [user.id],
    );
    expect(logRows.rows).toEqual([{ action_type: "SIGN_IN", ip_text: "203.0.113.11" }]);

    // Đăng nhập lần 2 (không cần gửi lại phiên bản đồng ý): không tạo user mới, không cộng thêm Đốm Lửa.
    const second = await postJson(
      "/auth/google",
      { id_token: idToken },
      { "X-Forwarded-For": "203.0.113.11" },
    );
    expect(second.status).toBe(200);
    expect(second.json.is_new_user).toBe(false);
    expect((second.json.user as { id: string }).id).toBe(user.id);
    expect(
      (second.json.user as { wallet: { dom_lua_balance: number } }).wallet.dom_lua_balance,
    ).toBe(40);
    expectNoLeak(second.json);

    const ledgerAfter = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM wallet_ledger_entries WHERE user_id = $1::uuid`,
      [user.id],
    );
    expect(ledgerAfter.rows[0]?.n).toBe(1);

    const logsAfter = await db.query<{ action_type: string }>(
      `SELECT action_type FROM compliance_security_logs WHERE user_id = $1::uuid`,
      [user.id],
    );
    expect(logsAfter.rows).toHaveLength(2);
  });

  it("Người mới thiếu hoặc sai phiên bản đồng ý → 422 VALIDATION_FAILED và không ghi dòng nào vào DB", async () => {
    const beforeUsers = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM users`)).rows[0]?.n ?? 0;
    const beforeIdentities = (
      await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM auth_identities`)
    ).rows[0]?.n ?? 0;

    const missingConsent = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "google-sub-noconsent", email: "noconsent@example.com" }),
      },
      { "X-Forwarded-For": "203.0.113.20" },
    );
    expect(missingConsent.status).toBe(422);
    expect((missingConsent.json.error as { code: string }).code).toBe("VALIDATION_FAILED");

    const wrongVersion = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "google-sub-wrongver", email: "wrongver@example.com" }),
        accepted_terms_version: "0.9",
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.20" },
    );
    expect(wrongVersion.status).toBe(422);
    expect((wrongVersion.json.error as { code: string }).code).toBe("VALIDATION_FAILED");

    const afterUsers = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM users`)).rows[0]?.n ?? 0;
    const afterIdentities = (
      await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM auth_identities`)
    ).rows[0]?.n ?? 0;
    expect(afterUsers).toBe(beforeUsers);
    expect(afterIdentities).toBe(beforeIdentities);
  });

  it("Apple login cùng email với Google tạo tài khoản thứ 2 với email = NULL (không gộp) và chấp nhận Apple thiếu email", async () => {
    const sharedEmail = "shared.person@example.com";

    const googleRes = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "google-sub-shared", email: sharedEmail, name: "Đỗ Gia Bảo" }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.30" },
    );
    expect(googleRes.status).toBe(200);
    const googleUserId = (googleRes.json.user as { id: string }).id;

    const appleSameEmail = await postJson(
      "/auth/apple",
      {
        identity_token: makeAppleToken({ sub: "apple-sub-shared", email: sharedEmail }),
        full_name: "Đỗ Gia Bảo Apple",
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.31" },
    );
    expect(appleSameEmail.status).toBe(200);
    expect(appleSameEmail.json.is_new_user).toBe(true);
    expectNoLeak(appleSameEmail.json, [sharedEmail]);

    const appleUserId = (appleSameEmail.json.user as { id: string }).id;
    expect(appleUserId).not.toBe(googleUserId);

    const emailCheck = await db.query<{ id: string; email: string | null }>(
      `SELECT id, email::text AS email FROM users WHERE id IN ($1::uuid, $2::uuid)`,
      [googleUserId, appleUserId],
    );
    const googleRow = emailCheck.rows.find((r) => r.id === googleUserId);
    const appleRow = emailCheck.rows.find((r) => r.id === appleUserId);
    expect(googleRow?.email).toBe(sharedEmail);
    expect(appleRow?.email).toBeNull();

    // Apple không gửi email (chỉ có sub) vẫn tạo được tài khoản mới.
    const appleNoEmail = await postJson(
      "/auth/apple",
      {
        identity_token: makeAppleToken({ sub: "apple-sub-no-email", email: undefined }),
        full_name: "Người Kể Ẩn Email",
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.32" },
    );
    expect(appleNoEmail.status).toBe(200);
    expect(appleNoEmail.json.is_new_user).toBe(true);
    expect((appleNoEmail.json.user as { wallet: { dom_lua_balance: number } }).wallet.dom_lua_balance).toBe(40);
  });

  it("Từ chối 401 khi token OAuth sai aud, hết hạn, chữ ký giả, hoặc Google email_verified = false (dùng khóa RSA thật)", async () => {
    const wrongAud = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "bad-aud", aud: "another-app-client-id" }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.40" },
    );
    expect(wrongAud.status).toBe(401);
    expect((wrongAud.json.error as { code: string }).code).toBe("UNAUTHENTICATED");

    const expiredApple = await postJson(
      "/auth/apple",
      {
        identity_token: makeAppleToken({ sub: "expired-apple", exp: nowEpochSec() - 5 }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.41" },
    );
    expect(expiredApple.status).toBe(401);
    expect((expiredApple.json.error as { code: string }).code).toBe("UNAUTHENTICATED");

    const unverifiedGoogle = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "unverified-email", email_verified: false }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.42" },
    );
    expect(unverifiedGoogle.status).toBe(401);

    const otherKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    const tamperedSig = await postJson(
      "/auth/google",
      {
        id_token: signTestRs256Jwt(otherKey, {
          iss: "https://accounts.google.com",
          aud: TEST_GOOGLE_AUD,
          sub: "forged-sub",
          email: "forged@example.com",
          email_verified: true,
          iat: nowEpochSec() - 10,
          exp: nowEpochSec() + 600,
        }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.43" },
    );
    expect(tamperedSig.status).toBe(401);
  });

  it("Refresh token rotation: đổi token OK, đổi IP ghi TOKEN_REFRESH_IP_CHANGE, dùng lại token cũ thu hồi cả chuỗi, logout ghi SIGN_OUT", async () => {
    const login = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "google-sub-rotate", email: "rotate@example.com" }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.50" },
    );
    expect(login.status).toBe(200);
    const userId = (login.json.user as { id: string }).id;
    const refresh1 = login.json.refresh_token as string;

    // Đổi IP từ 203.0.113.50 → 198.51.100.77 → phải ghi TOKEN_REFRESH_IP_CHANGE.
    const rotated = await postJson(
      "/auth/refresh",
      { refresh_token: refresh1 },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    expect(rotated.status).toBe(200);
    expectNoLeak(rotated.json);
    const refresh2 = rotated.json.refresh_token as string;
    expect(refresh2).not.toBe(refresh1);

    const ipChangeLogs = await db.query<{ action_type: string; ip_text: string | null }>(
      `SELECT action_type, host(ip_address) AS ip_text
         FROM compliance_security_logs
        WHERE user_id = $1::uuid
        ORDER BY id ASC`,
      [userId],
    );
    expect(ipChangeLogs.rows).toEqual([
      { action_type: "SIGN_IN", ip_text: "203.0.113.50" },
      { action_type: "TOKEN_REFRESH_IP_CHANGE", ip_text: "198.51.100.77" },
    ]);

    // Làm mới lần nữa ở cùng IP 198.51.100.77 → không ghi thêm TOKEN_REFRESH_IP_CHANGE thừa.
    const rotatedSameIp = await postJson(
      "/auth/refresh",
      { refresh_token: refresh2 },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    expect(rotatedSameIp.status).toBe(200);
    const refresh3 = rotatedSameIp.json.refresh_token as string;

    const ipLogsSame = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM compliance_security_logs
        WHERE user_id = $1::uuid AND action_type = 'TOKEN_REFRESH_IP_CHANGE'`,
      [userId],
    );
    expect(ipLogsSame.rows[0]?.n).toBe(1);

    // Kẻ tấn công dùng lại refresh1 đã bị thu hồi → 401 VÀ thu hồi TOÀN BỘ chuỗi (refresh3 cũng chết!).
    const reuseAttempt = await postJson(
      "/auth/refresh",
      { refresh_token: refresh1 },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    expect(reuseAttempt.status).toBe(401);
    expect((reuseAttempt.json.error as { code: string }).code).toBe("UNAUTHENTICATED");

    const victimAfterReuse = await postJson(
      "/auth/refresh",
      { refresh_token: refresh3 },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    expect(victimAfterReuse.status).toBe(401);
    expect((victimAfterReuse.json.error as { code: string }).code).toBe("UNAUTHENTICATED");

    // Đăng nhập lại rồi đăng xuất → ghi SIGN_OUT và refresh token bị thu hồi.
    const relogin = await postJson(
      "/auth/google",
      { id_token: makeGoogleToken({ sub: "google-sub-rotate", email: "rotate@example.com" }) },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    const freshRefresh = relogin.json.refresh_token as string;

    const logoutRes = await postJson(
      "/auth/logout",
      { refresh_token: freshRefresh },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.json).toEqual({ ok: true });

    const signOutLogs = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM compliance_security_logs
        WHERE user_id = $1::uuid AND action_type = 'SIGN_OUT'`,
      [userId],
    );
    expect(signOutLogs.rows[0]?.n).toBe(1);

    const afterLogout = await postJson(
      "/auth/refresh",
      { refresh_token: freshRefresh },
      { "X-Forwarded-For": "198.51.100.77" },
    );
    expect(afterLogout.status).toBe(401);

    // Tua đồng hồ quá 15 phút (hết hạn access token) và quá 30 ngày (hết hạn refresh token).
    const relogin2 = await postJson(
      "/auth/google",
      { id_token: makeGoogleToken({ sub: "google-sub-rotate", email: "rotate@example.com" }) },
      { "X-Forwarded-For": "198.51.100.78" },
    );
    expect(relogin2.status).toBe(200);
    const shortAccess = relogin2.json.access_token as string;
    const thirtyDayRefresh = relogin2.json.refresh_token as string;

    currentNow = new Date(
      currentNow.getTime() + (BUSINESS_RULES.JWT_ACCESS_TTL_SECONDS + 1) * 1000,
    );
    const expiredAccessRes = await fetch(`${baseUrl}/test-protected/whoami`, {
      headers: { Authorization: `Bearer ${shortAccess}` },
    });
    expect(expiredAccessRes.status).toBe(401);

    currentNow = new Date(
      currentNow.getTime() + (BUSINESS_RULES.JWT_REFRESH_TTL_DAYS + 1) * 24 * 60 * 60 * 1000,
    );
    const expiredRefreshRes = await postJson(
      "/auth/refresh",
      { refresh_token: thirtyDayRefresh },
      { "X-Forwarded-For": "198.51.100.78" },
    );
    expect(expiredRefreshRes.status).toBe(401);
  });

  it("JwtActorResolver xác thực Bearer JWT, chặn ngay SUSPENDED (403), và fail-closed ngoài môi trường test", async () => {
    const login = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "google-sub-suspended", email: "suspended@example.com" }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.60" },
    );
    expect(login.status).toBe(200);
    const userId = (login.json.user as { id: string }).id;
    const accessToken = login.json.access_token as string;
    const refreshToken = login.json.refresh_token as string;

    // Khi ACTIVE → qua được route bảo vệ bằng Bearer JWT.
    const okRes = await fetch(`${baseUrl}/test-protected/whoami`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ id: userId, role: "MEMBER", status: "ACTIVE" });

    // Đánh dấu SUSPENDED → token cũ vẫn còn hạn nhưng bị chặn NGAY 403 FORBIDDEN!
    await db.query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1::uuid`, [userId]);

    const blockedRes = await fetch(`${baseUrl}/test-protected/whoami`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(blockedRes.status).toBe(403);
    expect(((await blockedRes.json()) as { error: { code: string } }).error.code).toBe("FORBIDDEN");

    const blockedRefresh = await postJson(
      "/auth/refresh",
      { refresh_token: refreshToken },
      { "X-Forwarded-For": "203.0.113.60" },
    );
    expect(blockedRefresh.status).toBe(403);
    expect((blockedRefresh.json.error as { code: string }).code).toBe("FORBIDDEN");

    // Kiểm tra fail-closed ngoài môi trường test: không chấp nhận x-test-user-id và yêu cầu JWT_ACCESS_SECRET.
    const savedNodeEnv = process.env.NODE_ENV;
    const savedVitest = process.env.VITEST;
    const savedSecret = process.env.JWT_ACCESS_SECRET;
    process.env.NODE_ENV = "production";
    delete process.env.VITEST;
    delete process.env.JWT_ACCESS_SECRET;
    try {
      const noHeaderInProd = await jwtActorResolver.resolveUserId({
        headers: { "x-test-user-id": userId },
      });
      expect(noHeaderInProd).toBeNull();
      expect(() => tokenService.signAccessToken({ userId, role: "MEMBER" })).toThrow(
        /JWT_ACCESS_SECRET/,
      );
    } finally {
      if (savedNodeEnv !== undefined) process.env.NODE_ENV = savedNodeEnv;
      else delete process.env.NODE_ENV;
      if (savedVitest !== undefined) process.env.VITEST = savedVitest;
      else delete process.env.VITEST;
      if (savedSecret !== undefined) process.env.JWT_ACCESS_SECRET = savedSecret;
      else delete process.env.JWT_ACCESS_SECRET;
    }
  });

  it("Rate limit nhóm auth (10 lần/phút/IP): lần thứ 11 trả 429 RATE_LIMITED", async () => {
    const ip = "203.0.113.99";
    for (let i = 0; i < 10; i += 1) {
      const res = await postJson(
        "/auth/refresh",
        { refresh_token: `invalid-token-${i}` },
        { "X-Forwarded-For": ip },
      );
      expect(res.status).toBe(401);
    }

    const eleventh = await postJson(
      "/auth/refresh",
      { refresh_token: "invalid-token-11" },
      { "X-Forwarded-For": ip },
    );
    expect(eleventh.status).toBe(429);
    expect((eleventh.json.error as { code: string }).code).toBe("RATE_LIMITED");
  });

  it("S6-07 GET /config & POST /auth/reviewer-login: tắt → 404, bật + mã sai → 401, quá 5 lần/giờ → 429, bật + mã đúng → 200 (200 Đốm Lửa)", async () => {
    // Seed tài khoản thẩm định app_reviewer với 200 Đốm Lửa qua wallet_apply.
    const reviewerPhoneHash = "aa11bb22cc33dd44ee55ff6677889900aa11bb22cc33dd44ee55ff6677889900";
    const inserted = await db.query<{ id: string }>(
      `INSERT INTO users (username, display_name, email, referral_code, phone_hash, phone_verified_at, age_confirmed_at)
       VALUES ('app_reviewer', 'App Review Tester', 'reviewer@ngheke.vn', 'REVW2026', $1, now(), now())
       RETURNING id`,
      [reviewerPhoneHash],
    );
    const reviewerId = inserted.rows[0]?.id ?? "";
    await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 0)`, [
      reviewerId,
    ]);
    await applyWalletDelta(db, {
      userId: reviewerId,
      currency: "DOM_LUA",
      delta: 200,
      txType: "SYSTEM_GRANT",
      referenceType: "REVIEWER_SEED",
      referenceId: reviewerId,
      idempotencyKey: `reviewer-seed:${reviewerId}`,
    });

    // 1. Khi tắt: GET /config trả { review_login: false } (không có trường Phase 1B), POST trả 404.
    process.env.APP_REVIEW_LOGIN_ENABLED = "false";
    const cfgOffRes = await fetch(`${baseUrl}/config`);
    expect(cfgOffRes.status).toBe(200);
    const cfgOff = (await cfgOffRes.json()) as Record<string, unknown>;
    expect(cfgOff).toEqual({ review_login: false });
    expectNoLeak(cfgOff);

    const loginOff = await postJson(
      "/auth/reviewer-login",
      { email: "reviewer@ngheke.vn", code: "SECRET-REVIEW-CODE-2026" },
      { "X-Forwarded-For": "198.51.100.10" },
    );
    expect(loginOff.status).toBe(404);
    expect((loginOff.json.error as { code: string }).code).toBe("NOT_FOUND");

    // 2. Khi bật: GET /config trả { review_login: true }.
    const reviewCode = "NGHEKE-APPLE-REVIEW-2026";
    process.env.APP_REVIEW_LOGIN_ENABLED = "true";
    process.env.APP_REVIEW_CODE_HASH = createHash("sha256").update(reviewCode, "utf8").digest("hex");

    const cfgOnRes = await fetch(`${baseUrl}/config`);
    expect(cfgOnRes.status).toBe(200);
    expect(await cfgOnRes.json()).toEqual({ review_login: true });

    // 3. Mã sai → 401; vượt 5 lần/giờ/IP → 429 RATE_LIMITED.
    for (let i = 0; i < 5; i += 1) {
      const wrong = await postJson(
        "/auth/reviewer-login",
        { email: "reviewer@ngheke.vn", code: `WRONG-${i}` },
        { "X-Forwarded-For": "198.51.100.11" },
      );
      expect(wrong.status).toBe(401);
      expect((wrong.json.error as { code: string }).code).toBe("UNAUTHENTICATED");
    }
    const sixth = await postJson(
      "/auth/reviewer-login",
      { email: "reviewer@ngheke.vn", code: reviewCode },
      { "X-Forwarded-For": "198.51.100.11" },
    );
    expect(sixth.status).toBe(429);
    expect((sixth.json.error as { code: string }).code).toBe("RATE_LIMITED");

    // 4. Từ IP hợp lệ + đúng email & mã → 200 trả đúng tài khoản app_reviewer với 200 Đốm Lửa, không rò rỉ.
    const okLogin = await postJson(
      "/auth/reviewer-login",
      { email: "reviewer@ngheke.vn", code: reviewCode },
      { "X-Forwarded-For": "198.51.100.12" },
    );
    expect(okLogin.status).toBe(200);
    expect(okLogin.json.is_new_user).toBe(false);
    expectNoLeak(okLogin.json, [reviewerPhoneHash, reviewCode]);
    const reviewerUser = okLogin.json.user as {
      id: string;
      username: string;
      phone_verified: boolean;
      age_confirmed: boolean;
      wallet: { dom_lua_balance: number };
    };
    expect(reviewerUser.id).toBe(reviewerId);
    expect(reviewerUser.username).toBe("app_reviewer");
    expect(reviewerUser.phone_verified).toBe(true);
    expect(reviewerUser.age_confirmed).toBe(true);
    expect(reviewerUser.wallet.dom_lua_balance).toBe(200);
  });

  it("Hardening Vòng 1: phone_last3 khớp /me, refresh không SELECT compliance_security_logs, TokenService fail-fast & chặn iat tương lai, JwksCache single-flight & 3s cooldown, JwtActorResolver không nuốt JWT lỗi", async () => {
    // 1. User có phone_encrypted → đăng nhập trả phone_last3 khớp 3 số cuối (và fail-safe null nếu dữ liệu mã hóa hỏng)
    const loginPhone = await postJson(
      "/auth/google",
      {
        id_token: makeGoogleToken({ sub: "google-sub-phone-last3", email: "phonelast3@example.com" }),
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
      { "X-Forwarded-For": "203.0.113.80" },
    );
    expect(loginPhone.status).toBe(200);
    const phoneUserId = (loginPhone.json.user as { id: string }).id;
    const validAccessToken = loginPhone.json.access_token as string;

    await db.query(
      `UPDATE users
          SET phone_encrypted = $2, phone_verified_at = now()
        WHERE id = $1::uuid`,
      [phoneUserId, encryptPhone("+84912345678")],
    );
    const reloginWithPhone = await postJson(
      "/auth/google",
      { id_token: makeGoogleToken({ sub: "google-sub-phone-last3", email: "phonelast3@example.com" }) },
      { "X-Forwarded-For": "203.0.113.80" },
    );
    expect(reloginWithPhone.status).toBe(200);
    expect((reloginWithPhone.json.user as { phone_last3: string | null }).phone_last3).toBe("678");
    expectNoLeak(reloginWithPhone.json, ["+84912345678", "0912345678"]);

    // Fail-safe khi phone_encrypted bị hỏng byte → không làm vỡ đăng nhập, trả null
    await db.query(`UPDATE users SET phone_encrypted = $2 WHERE id = $1::uuid`, [
      phoneUserId,
      Buffer.from("corrupted-bytes"),
    ]);
    const reloginCorrupt = await postJson(
      "/auth/google",
      { id_token: makeGoogleToken({ sub: "google-sub-phone-last3", email: "phonelast3@example.com" }) },
      { "X-Forwarded-For": "203.0.113.80" },
    );
    expect(reloginCorrupt.status).toBe(200);
    expect((reloginCorrupt.json.user as { phone_last3: string | null }).phone_last3).toBeNull();

    // 2. Refresh TUYỆT ĐỐI không chạy SELECT trên compliance_security_logs (quyền ngheke_app)
    const guardedSql: SqlExecutor = {
      query: async (sql, params) => {
        if (/SELECT[\s\S]*FROM\s+compliance_security_logs/i.test(sql)) {
          throw new Error("42501: permission denied for table compliance_security_logs");
        }
        return db.query(sql, params);
      },
      transaction: async (fn) =>
        db.transaction((tx) =>
          fn({
            query: async (sql, params) => {
              if (/SELECT[\s\S]*FROM\s+compliance_security_logs/i.test(sql)) {
                throw new Error("42501: permission denied for table compliance_security_logs");
              }
              return tx.query(sql, params);
            },
            transaction: tx.transaction.bind(tx),
          }),
        ),
    };
    const isolatedAuth = new AuthService(
      guardedSql,
      tokenService,
      new GoogleOAuthVerifier(fakeClock, {
        audiences: [TEST_GOOGLE_AUD],
        jwksFetcher: async () => ({ keys: [rsaPublicJwk], maxAgeSeconds: 3600 }),
        clock: fakeClock,
      }),
      new AppleOAuthVerifier(fakeClock, {
        audiences: [TEST_APPLE_AUD],
        jwksFetcher: async () => ({ keys: [rsaPublicJwk], maxAgeSeconds: 3600 }),
        clock: fakeClock,
      }),
      fakeClock,
    );
    const loginGuarded = await isolatedAuth.loginWithGoogle(
      { id_token: makeGoogleToken({ sub: "google-sub-phone-last3", email: "phonelast3@example.com" }) },
      { ip: "::ffff:203.0.113.81", userAgent: "GuardTest/1.0" },
    );
    const refreshGuarded = await isolatedAuth.refreshSession(
      { refresh_token: loginGuarded.refresh_token },
      { ip: "198.51.100.82", userAgent: "GuardTest/1.0" },
    );
    expect(refreshGuarded.access_token).toBeTruthy();

    // 3. TokenService: onModuleInit fail-fast khi secret < 32 ký tự ngoài test & verifyAccessToken chặn iat tương lai > 60s
    const savedNodeEnv = process.env.NODE_ENV;
    const savedVitest = process.env.VITEST;
    const savedSecret = process.env.JWT_ACCESS_SECRET;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.VITEST;
      process.env.JWT_ACCESS_SECRET = "too-short-secret-under-32";
      expect(() => new TokenService(fakeClock).onModuleInit()).toThrow(/32 ký tự/);

      process.env.JWT_ACCESS_SECRET = "a-valid-production-secret-with-at-least-32-chars";
      expect(() => new TokenService(fakeClock).onModuleInit()).not.toThrow();
    } finally {
      if (savedNodeEnv !== undefined) process.env.NODE_ENV = savedNodeEnv;
      else delete process.env.NODE_ENV;
      if (savedVitest !== undefined) process.env.VITEST = savedVitest;
      else delete process.env.VITEST;
      if (savedSecret !== undefined) process.env.JWT_ACCESS_SECRET = savedSecret;
      else delete process.env.JWT_ACCESS_SECRET;
    }

    const testSecret = "custom-test-secret-for-future-iat-check-32b";
    const localTokenService = new TokenService(fakeClock, testSecret);
    const h = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const p = Buffer.from(
      JSON.stringify({
        sub: phoneUserId,
        role: "MEMBER",
        iat: nowEpochSec() + 120,
        exp: nowEpochSec() + 900,
      }),
    ).toString("base64url");
    const sig = createHmac("sha256", testSecret).update(`${h}.${p}`).digest("base64url");
    expect(() => localTokenService.verifyAccessToken(`${h}.${p}.${sig}`)).toThrow(AppError);

    // 4. JwksCache single-flight (chống thundering herd) & cooldown 3_000ms khi gặp kid mới
    const pair2 = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwk2: JwkKey = {
      ...(pair2.publicKey.export({ format: "jwk" }) as JwkKey),
      kid: "rotated-kid-2",
      use: "sig",
      alg: "RS256",
    };
    let fetchCalls = 0;
    let serveRotatedKey = false;
    const singleFlightVerifier = new GoogleOAuthVerifier(fakeClock, {
      audiences: [TEST_GOOGLE_AUD],
      clock: fakeClock,
      jwksFetcher: async () => {
        fetchCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        return {
          keys: serveRotatedKey ? [rsaPublicJwk, jwk2] : [rsaPublicJwk],
          maxAgeSeconds: 3600,
        };
      },
    });
    const validGoogleJwt = makeGoogleToken({ sub: "sf-sub", email: "sf@example.com" });
    await Promise.all([
      singleFlightVerifier.verify(validGoogleJwt),
      singleFlightVerifier.verify(validGoogleJwt),
      singleFlightVerifier.verify(validGoogleJwt),
    ]);
    expect(fetchCalls).toBe(1);

    // Chưa đủ 3s sau lần tải trước → gặp kid lạ không spam fetch
    serveRotatedKey = true;
    const rotatedJwt = signTestRs256Jwt(
      pair2.privateKey,
      {
        iss: "https://accounts.google.com",
        aud: TEST_GOOGLE_AUD,
        sub: "sf-sub-2",
        email: "sf2@example.com",
        email_verified: true,
        iat: nowEpochSec() - 5,
        exp: nowEpochSec() + 600,
      },
      { kid: "rotated-kid-2" },
    );
    currentNow = new Date(currentNow.getTime() + 1_500);
    await expect(singleFlightVerifier.verify(rotatedJwt)).rejects.toThrow(AppError);
    expect(fetchCalls).toBe(1);

    // Sau 3s → tải lại JWKS một lần (single-flight) và xác minh thành công kid mới!
    currentNow = new Date(currentNow.getTime() + 2_000);
    const verifiedRotated = await Promise.all([
      singleFlightVerifier.verify(rotatedJwt),
      singleFlightVerifier.verify(rotatedJwt),
    ]);
    expect(fetchCalls).toBe(2);
    expect(verifiedRotated[0]?.providerSubject).toBe("sf-sub-2");

    // 5. JwtActorResolver KHÔNG nuốt JWT lỗi/hết hạn thành null; kết hợp resolveOptionalAuthenticatedActor trả 401
    await expect(
      jwtActorResolver.resolveUserId({ headers: { authorization: "Basic invalid-scheme" } }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(
      jwtActorResolver.resolveUserId({ headers: { authorization: "Bearer not-a-jwt" } }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });

    // Endpoint công khai dùng resolveOptionalAuthenticatedActor:
    // - Không gửi Authorization → 200 khách (actor = null)
    const guestRes = await fetch(`${baseUrl}/test-protected/optional-whoami`);
    expect(guestRes.status).toBe(200);
    expect(await guestRes.json()).toEqual({ actor: null });

    // - JWT hợp lệ → 200 với actor
    const validOptRes = await fetch(`${baseUrl}/test-protected/optional-whoami`, {
      headers: { Authorization: `Bearer ${validAccessToken}` },
    });
    expect(validOptRes.status).toBe(200);
    expect((await validOptRes.json()) as { actor: { id: string } | null }).toMatchObject({
      actor: { id: phoneUserId },
    });

    // - JWT hết hạn hoặc sai định dạng → BẮT BUỘC trả 401 UNAUTHENTICATED (không nuốt thành khách!)
    currentNow = new Date(
      currentNow.getTime() + (BUSINESS_RULES.JWT_ACCESS_TTL_SECONDS + 10) * 1000,
    );
    const expiredOptRes = await fetch(`${baseUrl}/test-protected/optional-whoami`, {
      headers: { Authorization: `Bearer ${validAccessToken}` },
    });
    expect(expiredOptRes.status).toBe(401);
    expect(((await expiredOptRes.json()) as { error: { code: string } }).error.code).toBe(
      "UNAUTHENTICATED",
    );

    const badFormatOptRes = await fetch(`${baseUrl}/test-protected/optional-whoami`, {
      headers: { Authorization: "Token wrong-format" },
    });
    expect(badFormatOptRes.status).toBe(401);
    expect(((await badFormatOptRes.json()) as { error: { code: string } }).error.code).toBe(
      "UNAUTHENTICATED",
    );
  });
});
