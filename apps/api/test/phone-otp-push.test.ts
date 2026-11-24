import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  normalizeVietnameseMobile,
  RegisterPushTokenBodySchema,
  RequestOtpBodySchema,
  VerifyOtpBodySchema,
} from "@nghe-ke/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../src/common/clock.js";
import { decryptPhone, hashPhone } from "../src/common/crypto/phone-crypto.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  SQL_EXECUTOR,
} from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { ConsoleOtpProvider } from "../src/modules/auth/otp/console-otp.provider.js";
import {
  maskPhoneForLog,
  OTP_PROVIDER_TOKEN,
  type OtpProvider,
  type SendOtpPayload,
} from "../src/modules/auth/otp/otp.provider.js";
import { PhoneVerificationController } from "../src/modules/auth/otp/phone-verification.controller.js";
import { PhoneVerificationService } from "../src/modules/auth/otp/phone-verification.service.js";
import { ZaloZnsOtpProvider } from "../src/modules/auth/otp/zalo-zns-otp.provider.js";
import {
  ExpoPushGateway,
  PUSH_GATEWAY_TOKEN,
  type PushGateway,
  type PushMessage,
  PushService,
  type PushTicketResult,
} from "../src/modules/notifications/push.service.js";
import { PushTokensController } from "../src/modules/notifications/push-tokens.controller.js";
import { ReferralsService } from "../src/modules/quests/referrals.service.js";
import { WalletService } from "../src/modules/wallet/wallet.service.js";

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "phone_hash",
  "phone_encrypted",
  "email",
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

async function seedUser(
  db: SqlExecutor,
  opts: {
    username?: string;
    displayName?: string;
    email?: string | null;
    domLuaBalance?: number;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
  } = {},
): Promise<{ id: string; username: string; email: string | null }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = opts.username ?? `user_${short}`;
  const email = opts.email === undefined ? `${username}@example.vn` : opts.email;
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (username, display_name, email, status, referral_code)
     VALUES ($1, $2, $3, $4::varchar, $5)
     RETURNING id`,
    [
      username,
      opts.displayName ?? `Người kể ${short}`,
      email,
      opts.status ?? "ACTIVE",
      short.toUpperCase(),
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng mẫu.");
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, $2::int)`, [
    id,
    opts.domLuaBalance ?? 40,
  ]);
  return { id, username, email };
}

class RecordingOtpProvider implements OtpProvider {
  readonly sent: SendOtpPayload[] = [];

  async sendOtp(payload: SendOtpPayload) {
    this.sent.push(payload);
    return { channel: "console" as const };
  }

  lastCodeFor(phoneE164: string): string {
    for (let i = this.sent.length - 1; i >= 0; i -= 1) {
      const item = this.sent[i];
      if (item && item.phoneE164 === phoneE164) {
        return item.code;
      }
    }
    throw new Error(`Chưa có OTP nào gửi tới ${maskPhoneForLog(phoneE164)}`);
  }

  clear(): void {
    this.sent.length = 0;
  }
}

class MockPushGateway implements PushGateway {
  readonly batches: PushMessage[][] = [];
  nextResponder: (messages: PushMessage[]) => PushTicketResult[] = (messages) =>
    messages.map((m, idx) => ({ token: m.to, status: "ok", ticketId: `ticket-${idx}` }));

  async sendBatch(messages: PushMessage[]): Promise<PushTicketResult[]> {
    this.batches.push(messages);
    return this.nextResponder(messages);
  }

  clear(): void {
    this.batches.length = 0;
  }
}

describe("@nghe-ke/shared — normalizeVietnameseMobile & schemas (S4-01, S4-07)", () => {
  it("chuẩn hóa đúng các biến thể SĐT di động Việt Nam hợp lệ về +84xxxxxxxxx", () => {
    expect(normalizeVietnameseMobile("0912345678")).toBe("+84912345678");
    expect(normalizeVietnameseMobile("0912 345 678")).toBe("+84912345678");
    expect(normalizeVietnameseMobile(" 0912-345.678 ")).toBe("+84912345678");
    expect(normalizeVietnameseMobile("+84912345678")).toBe("+84912345678");
    expect(normalizeVietnameseMobile("+84 912 345 678")).toBe("+84912345678");
    expect(normalizeVietnameseMobile("(+84) 912-345-678")).toBe("+84912345678");
    expect(normalizeVietnameseMobile("84912345678")).toBe("+84912345678");
    // Kiểm đủ 5 đầu số di động VN: 3, 5, 7, 8, 9
    expect(normalizeVietnameseMobile("0381234567")).toBe("+84381234567");
    expect(normalizeVietnameseMobile("0561234567")).toBe("+84561234567");
    expect(normalizeVietnameseMobile("0701234567")).toBe("+84701234567");
    expect(normalizeVietnameseMobile("0811234567")).toBe("+84811234567");
    expect(normalizeVietnameseMobile("0981234567")).toBe("+84981234567");
  });

  it("trả null cho số bàn, sai đầu số, sai độ dài, số nước ngoài và ký tự lạ", () => {
    expect(normalizeVietnameseMobile("0243822123")).toBeNull(); // số bàn Hà Nội đầu 2
    expect(normalizeVietnameseMobile("02838221234")).toBeNull(); // số bàn TP.HCM 11 số
    expect(normalizeVietnameseMobile("0123456789")).toBeNull(); // đầu số 1 cũ không hợp lệ
    expect(normalizeVietnameseMobile("091234567")).toBeNull(); // thiếu 1 số
    expect(normalizeVietnameseMobile("09123456789")).toBeNull(); // dư 1 số
    expect(normalizeVietnameseMobile("+840912345678")).toBeNull(); // dư số 0 sau +84
    expect(normalizeVietnameseMobile("+14155552671")).toBeNull(); // số Mỹ
    expect(normalizeVietnameseMobile("091234567a")).toBeNull(); // chứa chữ cái
    expect(normalizeVietnameseMobile("++84912345678")).toBeNull();
    expect(normalizeVietnameseMobile("")).toBeNull();
    expect(normalizeVietnameseMobile("   ")).toBeNull();
  });

  it("kiểm tra chặt RequestOtpBodySchema, VerifyOtpBodySchema và RegisterPushTokenBodySchema", () => {
    expect(
      RequestOtpBodySchema.safeParse({
        phone: "0912 345 678",
        age_confirmed: true,
        device_id: "device-ios-001",
      }).success,
    ).toBe(true);
    expect(
      RequestOtpBodySchema.safeParse({
        phone: "0912345678",
        age_confirmed: false,
        device_id: "device-ios-001",
      }).success,
    ).toBe(false);
    expect(
      RequestOtpBodySchema.safeParse({
        phone: "0912345678",
        age_confirmed: true,
        device_id: "abc",
      }).success,
    ).toBe(false);

    expect(
      VerifyOtpBodySchema.safeParse({
        phone: "+84912345678",
        code: "042819",
        age_confirmed: true,
      }).success,
    ).toBe(true);
    expect(
      VerifyOtpBodySchema.safeParse({
        phone: "+84912345678",
        code: "12345",
        age_confirmed: true,
      }).success,
    ).toBe(false);
    expect(
      VerifyOtpBodySchema.safeParse({
        phone: "+84912345678",
        code: "123456",
        age_confirmed: false,
      }).success,
    ).toBe(false);

    expect(
      RegisterPushTokenBodySchema.safeParse({
        token: "ExponentPushToken[abcdefghijklmnop]",
        platform: "IOS",
      }).success,
    ).toBe(true);
    expect(
      RegisterPushTokenBodySchema.safeParse({
        token: "short",
        platform: "ANDROID",
      }).success,
    ).toBe(false);
    expect(
      RegisterPushTokenBodySchema.safeParse({
        token: "ExponentPushToken[abcdefghijklmnop]",
        platform: "WEB",
      }).success,
    ).toBe(false);
  });
});

describe("@nghe-ke/api — OtpProvider & ExpoPushGateway unit tests", () => {
  it("ConsoleOtpProvider chỉ log 3 số cuối ***678, không bao giờ in SĐT đầy đủ", async () => {
    const logs: string[] = [];
    const provider = new ConsoleOtpProvider((line) => logs.push(line));
    const res = await provider.sendOtp({
      phoneE164: "+84912345678",
      code: "654321",
      ttlSeconds: BUSINESS_RULES.OTP_TTL_SECONDS,
    });
    expect(res).toEqual({ channel: "console" });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain("***678");
    expect(logs[0]).toContain("654321");
    expect(logs[0]).not.toContain("+84912345678");
    expect(logs[0]).not.toContain("912345678");
  });

  it("ZaloZnsOtpProvider gửi qua Zalo ZNS thành công và tự fallback sang SMS khi Zalo trả lỗi", async () => {
    const calls: Array<{ url: string; body: Record<string, unknown>; headers: Record<string, string> }> =
      [];

    // 1. Zalo ZNS thành công (error = 0)
    const okZaloFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      calls.push({
        url,
        body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
        headers: (init?.headers ?? {}) as Record<string, string>,
      });
      return new Response(JSON.stringify({ error: 0, data: { msg_id: "zns-msg-001" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const zaloProvider = new ZaloZnsOtpProvider({
      zaloApiUrl: "https://zns.test/template",
      zaloAccessToken: "zalo-token-secret",
      zaloTemplateId: "tpl-otp-01",
      smsFallbackApiUrl: "https://sms.test/send",
      smsFallbackApiKey: "sms-key-secret",
      fetchImpl: okZaloFetch,
    });
    const okRes = await zaloProvider.sendOtp({
      phoneE164: "+84912345678",
      code: "112233",
      ttlSeconds: BUSINESS_RULES.OTP_TTL_SECONDS,
    });
    expect(okRes).toEqual({ channel: "zalo_zns", providerMessageId: "zns-msg-001" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://zns.test/template");
    expect(calls[0]?.body.phone).toBe("84912345678");
    expect(calls[0]?.body.template_id).toBe("tpl-otp-01");

    // 2. Zalo báo thuê bao không dùng Zalo (error = -216) → tự động chuyển SMS fallback
    const fallbackUrls: string[] = [];
    const fallbackFetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input.toString();
      fallbackUrls.push(url);
      if (url.includes("zns.test")) {
        return new Response(JSON.stringify({ error: -216, message: "Zalo user not found" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ message_id: "sms-msg-999" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const fallbackProvider = new ZaloZnsOtpProvider({
      zaloApiUrl: "https://zns.test/template",
      zaloAccessToken: "zalo-token-secret",
      zaloTemplateId: "tpl-otp-01",
      smsFallbackApiUrl: "https://sms.test/send",
      smsFallbackApiKey: "sms-key-secret",
      fetchImpl: fallbackFetch,
    });
    const fbRes = await fallbackProvider.sendOtp({
      phoneE164: "+84987654321",
      code: "445566",
      ttlSeconds: BUSINESS_RULES.OTP_TTL_SECONDS,
    });
    expect(fbRes).toEqual({ channel: "sms_fallback", providerMessageId: "sms-msg-999" });
    expect(fallbackUrls).toEqual(["https://zns.test/template", "https://sms.test/send"]);
  });

  it("ExpoPushGateway ánh xạ đúng ticket ok / DeviceNotRegistered và không coi lỗi HTTP 5xx là DeviceNotRegistered", async () => {
    const gatewayOk = new ExpoPushGateway({
      apiUrl: "https://expo.test/push/send",
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            data: [
              { status: "ok", id: "expo-ticket-1" },
              {
                status: "error",
                message: "Token is not registered",
                details: { error: "DeviceNotRegistered" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        )) as typeof fetch,
    });

    const tickets = await gatewayOk.sendBatch([
      { to: "ExponentPushToken[live-token-1]", title: "T", body: "B" },
      { to: "ExponentPushToken[dead-token-2]", title: "T", body: "B" },
    ]);
    expect(tickets).toEqual([
      { token: "ExponentPushToken[live-token-1]", status: "ok", ticketId: "expo-ticket-1" },
      {
        token: "ExponentPushToken[dead-token-2]",
        status: "error",
        errorCode: "DeviceNotRegistered",
        message: "Token is not registered",
      },
    ]);

    const gateway503 = new ExpoPushGateway({
      apiUrl: "https://expo.test/push/send",
      fetchImpl: (async () => new Response("Service Unavailable", { status: 503 })) as typeof fetch,
    });
    const errTickets = await gateway503.sendBatch([
      { to: "ExponentPushToken[live-token-1]", title: "T", body: "B" },
    ]);
    expect(errTickets[0]?.status).toBe("error");
    expect(errTickets[0]?.errorCode).toBe("HTTP_503");
  });
});

describe("@nghe-ke/api — S4-01 Xác thực SĐT & S4-07 Thông báo đẩy (PGlite + NestJS)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let otpProvider: RecordingOtpProvider;
  let pushGateway: MockPushGateway;
  let pushService: PushService;
  let currentNow = new Date("2026-11-24T08:00:00.000Z");

  const fakeClock: Clock = {
    now: () => currentNow,
  };

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    otpProvider = new RecordingOtpProvider();
    pushGateway = new MockPushGateway();

    const mod = await Test.createTestingModule({
      controllers: [PhoneVerificationController, PushTokensController],
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: fakeClock },
        { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
        { provide: OTP_PROVIDER_TOKEN, useValue: otpProvider },
        { provide: PUSH_GATEWAY_TOKEN, useValue: pushGateway },
        PhoneVerificationService,
        PushService,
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
    pushService = mod.get(PushService);
  }, 120_000);

  beforeEach(() => {
    currentNow = new Date("2026-11-24T08:00:00.000Z");
    otpProvider.clear();
    pushGateway.clear();
  });

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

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

  it("User A xác thực SĐT thành công → Me có phone_verified=true, phone_last3, log PHONE_VERIFIED, không rò rỉ; User B dùng cùng SĐT viết dạng khác bị 409 PHONE_ALREADY_USED", async () => {
    const userA = await seedUser(db, {
      username: "minh_khue_a",
      displayName: "Minh Khuê",
      email: "minh.khue@ngheke.vn",
      domLuaBalance: 65,
    });
    const userB = await seedUser(db, {
      username: "quoc_bao_b",
      displayName: "Quốc Bảo",
    });

    // Không đăng nhập → 401
    const unauth = await postJson("/me/phone/request-otp", {
      phone: "0912345678",
      age_confirmed: true,
      device_id: "device-a-001",
    });
    expect(unauth.status).toBe(401);

    // Chưa xác nhận đủ 16 tuổi hoặc SĐT sai → 422 VALIDATION_FAILED
    const badAge = await postJson(
      "/me/phone/request-otp",
      { phone: "0912345678", age_confirmed: false, device_id: "device-a-001" },
      { "x-test-user-id": userA.id },
    );
    expect(badAge.status).toBe(422);
    expect((badAge.json.error as { code: string }).code).toBe("VALIDATION_FAILED");

    const badPhone = await postJson(
      "/me/phone/request-otp",
      { phone: "0243822123", age_confirmed: true, device_id: "device-a-001" },
      { "x-test-user-id": userA.id },
    );
    expect(badPhone.status).toBe(422);
    expect((badPhone.json.error as { code: string }).code).toBe("VALIDATION_FAILED");

    // 1. User A yêu cầu OTP bằng định dạng có khoảng trắng
    const reqRes = await postJson(
      "/me/phone/request-otp",
      { phone: "0912 345 678", age_confirmed: true, device_id: "device-a-001" },
      { "x-test-user-id": userA.id },
    );
    expect(reqRes.status).toBe(200);
    expect(reqRes.json).toEqual({
      resend_after_sec: BUSINESS_RULES.OTP_RESEND_AFTER_SECONDS,
      expires_in_sec: BUSINESS_RULES.OTP_TTL_SECONDS,
    });

    const code = otpProvider.lastCodeFor("+84912345678");
    expect(code).toMatch(/^\d{6}$/);

    // 2. User A xác thực thành công bằng dạng +84, kèm IP và User-Agent dài > 300 ký tự
    const verifyRes = await postJson(
      "/me/phone/verify",
      { phone: "+84912345678", code, age_confirmed: true },
      {
        "x-test-user-id": userA.id,
        "X-Forwarded-For": "203.0.113.45",
        "User-Agent": `NgheKe-iOS/${"a".repeat(350)}`,
      },
    );
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.json.phone_verified).toBe(true);
    expect(verifyRes.json.phone_last3).toBe("678");
    expect(verifyRes.json.age_confirmed).toBe(true);
    expect(verifyRes.json.wallet).toEqual({
      dom_lua_balance: 65,
      dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
    });

    const expectedPhoneHash = hashPhone("+84912345678");
    expectNoLeak(verifyRes.json, [
      "+84912345678",
      "0912345678",
      "912345678",
      expectedPhoneHash,
      "minh.khue@ngheke.vn",
    ]);

    // Xác minh DB: users đã lưu phone_hash + phone_encrypted giải mã đúng + 1 log PHONE_VERIFIED
    const userRow = (
      await db.query<{
        phone_hash: string | null;
        phone_encrypted: Uint8Array | null;
        phone_verified_at: Date | null;
        age_confirmed_at: Date | null;
      }>(
        `SELECT phone_hash, phone_encrypted, phone_verified_at, age_confirmed_at
           FROM users WHERE id = $1::uuid`,
        [userA.id],
      )
    ).rows[0];
    expect(userRow?.phone_hash).toBe(expectedPhoneHash);
    expect(userRow?.phone_encrypted).toBeTruthy();
    if (userRow?.phone_encrypted) {
      expect(decryptPhone(userRow.phone_encrypted)).toBe("+84912345678");
    }
    expect(userRow?.phone_verified_at).not.toBeNull();
    expect(userRow?.age_confirmed_at).not.toBeNull();

    const logs = await db.query<{
      action_type: string;
      ip_text: string | null;
      user_agent: string | null;
    }>(
      `SELECT action_type, host(ip_address) AS ip_text, user_agent
         FROM compliance_security_logs
        WHERE user_id = $1::uuid`,
      [userA.id],
    );
    expect(logs.rows).toHaveLength(1);
    expect(logs.rows[0]?.action_type).toBe("PHONE_VERIFIED");
    expect(logs.rows[0]?.ip_text).toBe("203.0.113.45");
    expect(logs.rows[0]?.user_agent?.length).toBe(300);

    // 3. User B dùng cùng SĐT ở các định dạng khác (0912... / 84912... / +84912...) → 409 PHONE_ALREADY_USED và KHÔNG lộ chủ cũ
    for (const variant of ["0912345678", "+84912345678", "84912345678"]) {
      const dupRes = await postJson(
        "/me/phone/request-otp",
        { phone: variant, age_confirmed: true, device_id: "device-b-001" },
        { "x-test-user-id": userB.id },
      );
      expect(dupRes.status).toBe(409);
      expect((dupRes.json.error as { code: string }).code).toBe("PHONE_ALREADY_USED");
      expectNoLeak(dupRes.json, [userA.id, userA.username, "Minh Khuê", "+84912345678"]);
    }
  });

  it("Chống race condition: User A xác thực trước giữa lúc User B đã nhận OTP → User B gọi verify bị 409 PHONE_ALREADY_USED", async () => {
    const userA = await seedUser(db);
    const userB = await seedUser(db);
    const sharedPhone = "+84931112233";

    const reqA = await postJson(
      "/me/phone/request-otp",
      { phone: sharedPhone, age_confirmed: true, device_id: "race-dev-a" },
      { "x-test-user-id": userA.id },
    );
    expect(reqA.status).toBe(200);
    const codeA = otpProvider.lastCodeFor(sharedPhone);

    // Qua 61s để B cũng xin được mã trên cùng SĐT trước khi A kịp verify
    currentNow = new Date(currentNow.getTime() + 61_000);
    const reqB = await postJson(
      "/me/phone/request-otp",
      { phone: "0931112233", age_confirmed: true, device_id: "race-dev-b" },
      { "x-test-user-id": userB.id },
    );
    expect(reqB.status).toBe(200);
    const codeB = otpProvider.lastCodeFor(sharedPhone);

    // A verify thành công trước
    const verA = await postJson(
      "/me/phone/verify",
      { phone: sharedPhone, code: codeA, age_confirmed: true },
      { "x-test-user-id": userA.id },
    );
    expect(verA.status).toBe(200);

    // B verify ngay sau đó với mã B đúng → bị chặn 409 PHONE_ALREADY_USED trong giao dịch!
    const verB = await postJson(
      "/me/phone/verify",
      { phone: "0931112233", code: codeB, age_confirmed: true },
      { "x-test-user-id": userB.id },
    );
    expect(verB.status).toBe(409);
    expect((verB.json.error as { code: string }).code).toBe("PHONE_ALREADY_USED");
  });

  it("Giới hạn 60s gửi lại (429 RATE_LIMITED), 3 lần/SĐT/ngày VN (429 DAILY_LIMIT_REACHED) & đặt lại qua 17:00:00Z, và 5 lần/thiết bị/ngày", async () => {
    const user = await seedUser(db);
    // 23:50:00 giờ Việt Nam (16:50:00Z)
    currentNow = new Date("2026-11-24T16:50:00.000Z");
    const phone = "0977000111";

    // Lần 1 thành công
    const r1 = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-phone-limit" },
      { "x-test-user-id": user.id },
    );
    expect(r1.status).toBe(200);

    // Gửi lại sau 30s (< 60s) → 429 RATE_LIMITED
    currentNow = new Date(currentNow.getTime() + 30_000);
    const tooSoon = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-phone-limit" },
      { "x-test-user-id": user.id },
    );
    expect(tooSoon.status).toBe(429);
    expect((tooSoon.json.error as { code: string }).code).toBe("RATE_LIMITED");

    // Qua 61s từ lần 1 → lần 2 thành công
    currentNow = new Date("2026-11-24T16:51:05.000Z");
    const r2 = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-phone-limit" },
      { "x-test-user-id": user.id },
    );
    expect(r2.status).toBe(200);

    // Qua 65s → lần 3 thành công
    currentNow = new Date("2026-11-24T16:52:10.000Z");
    const r3 = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-phone-limit" },
      { "x-test-user-id": user.id },
    );
    expect(r3.status).toBe(200);

    // Qua 65s → lần 4 trong cùng ngày VN (23:53:15+07:00) → 429 DAILY_LIMIT_REACHED
    currentNow = new Date("2026-11-24T16:53:15.000Z");
    const r4 = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-phone-limit" },
      { "x-test-user-id": user.id },
    );
    expect(r4.status).toBe(429);
    const err4 = r4.json.error as { code: string; details: { reset_at?: string; scope?: string } };
    expect(err4.code).toBe("DAILY_LIMIT_REACHED");
    expect(err4.details.scope).toBe("phone");
    expect(err4.details.reset_at).toBe("2026-11-24T17:00:00.000Z");

    // Tua FakeClock qua 17:00:00Z (00:00:01 hôm sau giờ VN) → gửi lại được ngay!
    currentNow = new Date("2026-11-24T17:00:01.000Z");
    const nextDayRes = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-phone-limit" },
      { "x-test-user-id": user.id },
    );
    expect(nextDayRes.status).toBe(200);

    // Kiểm tra giới hạn 5 lần/thiết bị/ngày với 6 số điện thoại khác nhau trên cùng device_id
    const sharedDevice = "dev-shared-limit-01";
    for (let i = 1; i <= BUSINESS_RULES.DAILY_OTP_PER_DEVICE_LIMIT; i += 1) {
      const ok = await postJson(
        "/me/phone/request-otp",
        { phone: `098800010${i}`, age_confirmed: true, device_id: sharedDevice },
        { "x-test-user-id": user.id },
      );
      expect(ok.status, `Lần ${i} trên cùng thiết bị phải thành công`).toBe(200);
    }

    const sixthOnDevice = await postJson(
      "/me/phone/request-otp",
      { phone: "0988000106", age_confirmed: true, device_id: sharedDevice },
      { "x-test-user-id": user.id },
    );
    expect(sixthOnDevice.status).toBe(429);
    const errDev = sixthOnDevice.json.error as { code: string; details: { scope?: string } };
    expect(errDev.code).toBe("DAILY_LIMIT_REACHED");
    expect(errDev.details.scope).toBe("device");
  });

  it("Đoán sai 5 lần hủy bỏ mã OTP — lần 6 nhập đúng mã vẫn 400 OTP_INVALID; hết hạn 300s cũng 400 OTP_INVALID", async () => {
    const user = await seedUser(db);
    const phone = "+84905551234";

    const req = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-brute-01" },
      { "x-test-user-id": user.id },
    );
    expect(req.status).toBe(200);
    const correctCode = otpProvider.lastCodeFor(phone);
    const wrongCode = correctCode === "000000" ? "999999" : "000000";

    // Đoán sai 5 lần liên tiếp → đều 400 OTP_INVALID
    for (let attempt = 1; attempt <= BUSINESS_RULES.OTP_MAX_ATTEMPTS; attempt += 1) {
      const res = await postJson(
        "/me/phone/verify",
        { phone, code: wrongCode, age_confirmed: true },
        { "x-test-user-id": user.id },
      );
      expect(res.status).toBe(400);
      expect((res.json.error as { code: string }).code).toBe("OTP_INVALID");
    }

    // Lần 6 nhập mã ĐÚNG → mã đã bị hủy nên vẫn 400 OTP_INVALID!
    const sixthCorrect = await postJson(
      "/me/phone/verify",
      { phone, code: correctCode, age_confirmed: true },
      { "x-test-user-id": user.id },
    );
    expect(sixthCorrect.status).toBe(400);
    expect((sixthCorrect.json.error as { code: string }).code).toBe("OTP_INVALID");

    // Gửi lại mã mới sau 61s rồi tua quá TTL 300s → hết hạn 400 OTP_INVALID
    currentNow = new Date(currentNow.getTime() + 61_000);
    const req2 = await postJson(
      "/me/phone/request-otp",
      { phone, age_confirmed: true, device_id: "dev-brute-01" },
      { "x-test-user-id": user.id },
    );
    expect(req2.status).toBe(200);
    const freshCode = otpProvider.lastCodeFor(phone);

    currentNow = new Date(currentNow.getTime() + (BUSINESS_RULES.OTP_TTL_SECONDS + 1) * 1000);
    const expiredRes = await postJson(
      "/me/phone/verify",
      { phone, code: freshCode, age_confirmed: true },
      { "x-test-user-id": user.id },
    );
    expect(expiredRes.status).toBe(400);
    expect((expiredRes.json.error as { code: string }).code).toBe("OTP_INVALID");
  });

  it("Chống xóa nick lách án phạt NĐ 147/2024 & cooldown 30 ngày từ compliance_account_archives", async () => {
    const t0 = new Date("2026-11-24T08:00:00.000Z");
    currentNow = t0;

    const deletedOwner1 = await seedUser(db, { status: "DELETED" });
    const deletedOwner2 = await seedUser(db, { status: "DELETED" });
    const deletedOwner3 = await seedUser(db, { status: "DELETED" });
    const freshUser = await seedUser(db);

    const suspendedPhone = "+84901110001";
    const postingBannedPhone = "+84901110002";
    const cooldownPhone = "+84901110003";

    const plus30DaysIso = new Date(
      t0.getTime() + BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();
    const plus15DaysIso = new Date(t0.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString();

    // 1. Archive có was_account_suspended = true → 403 POSTING_SUSPENDED
    await db.query(
      `INSERT INTO compliance_account_archives (
         user_id, phone_hash, was_account_suspended, phone_cooldown_until, archived_at
       ) VALUES ($1::uuid, $2, true, $3::timestamptz, $4::timestamptz)`,
      [deletedOwner1.id, hashPhone(suspendedPhone), plus30DaysIso, t0.toISOString()],
    );

    const suspendedRes = await postJson(
      "/me/phone/request-otp",
      { phone: suspendedPhone, age_confirmed: true, device_id: "dev-evade-01" },
      { "x-test-user-id": freshUser.id },
    );
    expect(suspendedRes.status).toBe(403);
    expect((suspendedRes.json.error as { code: string }).code).toBe("POSTING_SUSPENDED");

    // 2. Archive có was_account_suspended = false nhưng posting_suspended_until > now → 403 POSTING_SUSPENDED
    await db.query(
      `INSERT INTO compliance_account_archives (
         user_id, phone_hash, was_account_suspended, posting_suspended_until, phone_cooldown_until, archived_at
       ) VALUES ($1::uuid, $2, false, $3::timestamptz, $4::timestamptz, $5::timestamptz)`,
      [
        deletedOwner2.id,
        hashPhone(postingBannedPhone),
        plus15DaysIso,
        plus30DaysIso,
        t0.toISOString(),
      ],
    );

    const postingBanRes = await postJson(
      "/me/phone/request-otp",
      { phone: postingBannedPhone, age_confirmed: true, device_id: "dev-evade-02" },
      { "x-test-user-id": freshUser.id },
    );
    expect(postingBanRes.status).toBe(403);
    expect((postingBanRes.json.error as { code: string }).code).toBe("POSTING_SUSPENDED");

    // 3. Archive không có án phạt, chỉ còn phone_cooldown_until > now → 403 FORBIDDEN kèm thông báo 30 ngày & cooldown_until
    await db.query(
      `INSERT INTO compliance_account_archives (
         user_id, phone_hash, was_account_suspended, posting_suspended_until, phone_cooldown_until, archived_at
       ) VALUES ($1::uuid, $2, false, NULL, $3::timestamptz, $4::timestamptz)`,
      [deletedOwner3.id, hashPhone(cooldownPhone), plus30DaysIso, t0.toISOString()],
    );

    const cooldownRes = await postJson(
      "/me/phone/request-otp",
      { phone: cooldownPhone, age_confirmed: true, device_id: "dev-evade-03" },
      { "x-test-user-id": freshUser.id },
    );
    expect(cooldownRes.status).toBe(403);
    const cooldownErr = cooldownRes.json.error as {
      code: string;
      message: string;
      details: { cooldown_days?: number; cooldown_until?: string };
    };
    expect(cooldownErr.code).toBe("FORBIDDEN");
    expect(cooldownErr.message).toContain(String(BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS));
    expect(cooldownErr.details.cooldown_days).toBe(BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS);
    expect(cooldownErr.details.cooldown_until).toBe(plus30DaysIso);

    // 4. Tua đồng hồ qua 30 ngày + 1 giây → hết cooldown và không có án phạt → xác thực thành công!
    currentNow = new Date(
      t0.getTime() + BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000 + 1000,
    );

    const afterCooldownReq = await postJson(
      "/me/phone/request-otp",
      { phone: cooldownPhone, age_confirmed: true, device_id: "dev-evade-03" },
      { "x-test-user-id": freshUser.id },
    );
    expect(afterCooldownReq.status).toBe(200);
    const code = otpProvider.lastCodeFor(cooldownPhone);

    const afterCooldownVerify = await postJson(
      "/me/phone/verify",
      { phone: cooldownPhone, code, age_confirmed: true },
      { "x-test-user-id": freshUser.id },
    );
    expect(afterCooldownVerify.status).toBe(200);
    expect(afterCooldownVerify.json.phone_verified).toBe(true);
    expect(afterCooldownVerify.json.phone_last3).toBe("003");
  });

  it("S4-07 POST /me/push-tokens (UPSERT đổi chủ máy) & PushService.notifyModerationOutcome tự xóa token DeviceNotRegistered", async () => {
    const userA = await seedUser(db);
    const userB = await seedUser(db);

    const sharedDeviceToken = "ExponentPushToken[shared-device-token-001]";
    const deadDeviceToken = "ExponentPushToken[dead-device-token-002]";

    // Không đăng nhập → 401
    const unauth = await postJson("/me/push-tokens", {
      token: sharedDeviceToken,
      platform: "IOS",
    });
    expect(unauth.status).toBe(401);

    // Dữ liệu sai → 422
    const invalidPlatform = await postJson(
      "/me/push-tokens",
      { token: sharedDeviceToken, platform: "WINDOWS" },
      { "x-test-user-id": userA.id },
    );
    expect(invalidPlatform.status).toBe(422);

    // User A đăng ký token trên máy chung
    const regA = await postJson(
      "/me/push-tokens",
      { token: sharedDeviceToken, platform: "IOS" },
      { "x-test-user-id": userA.id },
    );
    expect(regA.status).toBe(200);
    expect(regA.json).toEqual({ ok: true });

    // User B đăng nhập trên CÙNG máy và đăng ký lại đúng token đó → UPSERT chuyển user_id sang User B!
    const regBTransfer = await postJson(
      "/me/push-tokens",
      { token: sharedDeviceToken, platform: "ANDROID" },
      { "x-test-user-id": userB.id },
    );
    expect(regBTransfer.status).toBe(200);
    expect(regBTransfer.json).toEqual({ ok: true });

    const transferCheck = await db.query<{ user_id: string; platform: string }>(
      `SELECT user_id, platform FROM push_tokens WHERE token = $1`,
      [sharedDeviceToken],
    );
    expect(transferCheck.rows).toEqual([{ user_id: userB.id, platform: "ANDROID" }]);

    // User B có thêm 1 token cũ đã gỡ app (deadDeviceToken)
    const regBDead = await postJson(
      "/me/push-tokens",
      { token: deadDeviceToken, platform: "IOS" },
      { "x-test-user-id": userB.id },
    );
    expect(regBDead.status).toBe(200);

    // Mock gateway trả ok cho sharedDeviceToken và DeviceNotRegistered cho deadDeviceToken
    pushGateway.nextResponder = (messages) =>
      messages.map((m) =>
        m.to === deadDeviceToken
          ? { token: m.to, status: "error", errorCode: "DeviceNotRegistered" }
          : { token: m.to, status: "ok", ticketId: "expo-ok-1" },
      );

    const storyId = randomUUID();
    const outcome = await pushService.notifyModerationOutcome({
      userId: userB.id,
      storyId,
      storyTitle: "Ký ức bến phà cũ bên sông Hồng",
      verdict: "APPROVE",
    });

    expect(outcome).toEqual({
      attempted: 2,
      delivered: 1,
      removedTokens: [deadDeviceToken],
    });
    expect(pushGateway.batches).toHaveLength(1);
    const sentMessages = pushGateway.batches[0] ?? [];
    expect(sentMessages).toHaveLength(2);
    expect(sentMessages[0]).toMatchObject({
      title: "Câu chuyện của bạn đã lên bản đồ!",
      body: "Ký ức bến phà cũ bên sông Hồng",
      sound: "default",
      data: {
        type: "MODERATION_OUTCOME",
        story_id: storyId,
        verdict: "APPROVE",
      },
    });
    // Không lộ SĐT, tên người khác hay tọa độ
    expectNoLeak(sentMessages, [userA.username, userB.username, "+84", "lat", "lng"]);

    // Token chết bị xóa sạch khỏi push_tokens, token sống giữ nguyên!
    const remainingTokens = await db.query<{ token: string }>(
      `SELECT token FROM push_tokens WHERE user_id = $1::uuid`,
      [userB.id],
    );
    expect(remainingTokens.rows).toEqual([{ token: sharedDeviceToken }]);

    // Kiểm tra thông điệp cho REVISE và REJECT trên token sống còn lại
    pushGateway.clear();
    pushGateway.nextResponder = (messages) =>
      messages.map((m) => ({ token: m.to, status: "ok", ticketId: "expo-ok-2" }));

    await pushService.notifyModerationOutcome({
      userId: userB.id,
      storyId,
      storyTitle: "Ngõ nhỏ chiều mưa Đà Lạt",
      verdict: "REVISE",
    });
    await pushService.notifyModerationOutcome({
      userId: userB.id,
      storyId,
      storyTitle: "Bài chưa phù hợp",
      verdict: "REJECT",
    });

    expect(pushGateway.batches[0]?.[0]?.title).toBe(
      "Câu chuyện cần chỉnh sửa nhẹ trước khi lên bản đồ",
    );
    expect(pushGateway.batches[1]?.[0]?.title).toBe("Câu chuyện chưa thể đăng lên bản đồ");
  });

  it("Hardening Vòng 1 OTP & Push: quyền ngheke_app, chống Enumeration Oracle, chống Race đốt OTP, chống TOCTOU verify, chặn đổi SĐT, kích hoạt thưởng Referral khi verify SĐT, validate ASCII & giới hạn 10 push tokens", async () => {
    const t0 = new Date("2026-11-25T08:00:00.000Z");
    currentNow = t0;

    // 1. Truy vấn compliance_account_archives KHÔNG tham chiếu cột archived_at (quyền ngheke_app)
    const guardedDb: SqlExecutor = {
      query: async (sql, params) => {
        if (/compliance_account_archives/i.test(sql) && /\barchived_at\b/i.test(sql)) {
          throw new Error("42501: permission denied for column archived_at");
        }
        return db.query(sql, params);
      },
      transaction: async (fn) =>
        db.transaction((tx) =>
          fn({
            query: async (sql, params) => {
              if (/compliance_account_archives/i.test(sql) && /\barchived_at\b/i.test(sql)) {
                throw new Error("42501: permission denied for column archived_at");
              }
              return tx.query(sql, params);
            },
            transaction: tx.transaction.bind(tx),
          }),
        ),
    };

    // 2. Chống Race đốt tiền OTP (2 request đồng thời) & rollback bộ đếm khi provider throw lỗi
    let slowSendCalls = 0;
    let shouldFailProvider = false;
    const controlledProvider: OtpProvider = {
      sendOtp: async (payload) => {
        if (shouldFailProvider) {
          throw new Error("Zalo ZNS & SMS tạm thời lỗi");
        }
        slowSendCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 40));
        await otpProvider.sendOtp(payload);
        return { channel: "console" };
      },
    };
    const walletService = new WalletService(db);
    const referralsService = new ReferralsService(db, walletService, fakeClock);
    const hardenedOtp = new PhoneVerificationService(
      guardedDb,
      controlledProvider,
      fakeClock,
      referralsService,
    );

    const raceUser = await seedUser(db);
    const racePhone = "+84904441122";

    // Provider lỗi → hoàn trả bộ đếm & resend cooldown để gọi lại ngay được
    shouldFailProvider = true;
    await expect(
      hardenedOtp.requestOtp(raceUser.id, {
        phone: racePhone,
        age_confirmed: true,
        device_id: "dev-race-01",
      }),
    ).rejects.toThrow(/tạm thời lỗi/);
    shouldFailProvider = false;

    // 2 request đồng thời cùng SĐT → đúng 1 request gửi OTP, request còn lại bị 429 RATE_LIMITED
    const [res1, res2] = await Promise.allSettled([
      hardenedOtp.requestOtp(raceUser.id, {
        phone: racePhone,
        age_confirmed: true,
        device_id: "dev-race-01",
      }),
      hardenedOtp.requestOtp(raceUser.id, {
        phone: racePhone,
        age_confirmed: true,
        device_id: "dev-race-01",
      }),
    ]);
    const fulfilledReqs = [res1, res2].filter((r) => r.status === "fulfilled");
    const rejectedReqs = [res1, res2].filter((r) => r.status === "rejected");
    expect(fulfilledReqs).toHaveLength(1);
    expect(rejectedReqs).toHaveLength(1);
    expect((rejectedReqs[0] as PromiseRejectedResult).reason).toMatchObject({
      code: "RATE_LIMITED",
    });
    expect(slowSendCalls).toBe(1);

    // 3. Chống TOCTOU khi verifyOtp: 2 request đồng thời cùng đúng mã OTP → chỉ 1 thành công & đúng 1 log PHONE_VERIFIED
    const raceCode = otpProvider.lastCodeFor(racePhone);
    const [ver1, ver2] = await Promise.allSettled([
      hardenedOtp.verifyOtp(raceUser.id, {
        phone: racePhone,
        code: raceCode,
        age_confirmed: true,
      }),
      hardenedOtp.verifyOtp(raceUser.id, {
        phone: racePhone,
        code: raceCode,
        age_confirmed: true,
      }),
    ]);
    expect([ver1, ver2].filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect([ver1, ver2].filter((r) => r.status === "rejected")).toHaveLength(1);
    const verifyLogs = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM compliance_security_logs
        WHERE user_id = $1::uuid AND action_type = 'PHONE_VERIFIED'`,
      [raceUser.id],
    );
    expect(verifyLogs.rows[0]?.n).toBe(1);

    // 4. Chống đổi SĐT né cooldown 30 ngày: user đã xác thực không thể request-otp cho số mới → 422 VALIDATION_FAILED
    await expect(
      hardenedOtp.requestOtp(raceUser.id, {
        phone: "+84904449999",
        age_confirmed: true,
        device_id: "dev-race-02",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    // 5. Chống Enumeration Oracle: thiết bị đã chạm ngưỡng 5 lần/ngày thử dò SĐT đã đăng ký → 429 DAILY_LIMIT_REACHED (không lộ 409)
    const oracleAttacker = await seedUser(db);
    const burnedDevice = "dev-oracle-burned";
    for (let i = 1; i <= BUSINESS_RULES.DAILY_OTP_PER_DEVICE_LIMIT; i += 1) {
      await hardenedOtp.requestOtp(oracleAttacker.id, {
        phone: `090555000${i}`,
        age_confirmed: true,
        device_id: burnedDevice,
      });
    }
    await expect(
      hardenedOtp.requestOtp(oracleAttacker.id, {
        phone: racePhone, // SĐT đã gắn với raceUser — nếu check DB trước sẽ lộ 409!
        age_confirmed: true,
        device_id: burnedDevice,
      }),
    ).rejects.toMatchObject({ code: "DAILY_LIMIT_REACHED" });

    // Probing quá 10 lần/phút cho các SĐT đã dùng (409) → lần thứ 11 bị chặn 429 RATE_LIMITED trước khi chạm DB
    const probeUser = await seedUser(db);
    for (let i = 0; i < 10; i += 1) {
      await expect(
        hardenedOtp.requestOtp(probeUser.id, {
          phone: racePhone,
          age_confirmed: true,
          device_id: `dev-probe-distinct-${i}`,
        }),
      ).rejects.toMatchObject({ code: "PHONE_ALREADY_USED" });
    }
    await expect(
      hardenedOtp.requestOtp(probeUser.id, {
        phone: racePhone,
        age_confirmed: true,
        device_id: "dev-probe-distinct-11",
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });

    // 6. Kích hoạt thưởng Referral (+40 Đốm Lửa) khi user mở khóa truyện TRƯỚC rồi mới xác thực SĐT
    const inviter = await seedUser(db, { domLuaBalance: 40 });
    const invitee = await seedUser(db, { domLuaBalance: 40 });
    const inviterCodeRes = await db.query<{ referral_code: string }>(
      `SELECT referral_code FROM users WHERE id = $1::uuid`,
      [inviter.id],
    );
    const inviterCode = inviterCodeRes.rows[0]?.referral_code ?? "";
    await referralsService.applyReferralCode(invitee.id, { referral_code: inviterCode });

    // Tạo 1 truyện và ghi nhận invitee đã mở khóa TRƯỚC khi xác thực SĐT
    const storyRes = await db.query<{ id: string }>(
      `INSERT INTO stories (
         author_id, slug, title, category, origin_declaration, location_type,
         display_geog, unlock_radius_m, h3_res7, h3_res9,
         province_code, ward_display_name, place_label,
         hook_preview_content, word_count, reading_time_sec, status, published_at
       )
       VALUES (
         $1::uuid, $2, 'Truyện kích hoạt thưởng mời bạn', 'CULTURE_HISTORY', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK',
         ST_SetSRID(ST_MakePoint(108.2022, 16.0544), 4326)::geography, 100, '87654321fffffff', '89654321fffffff',
         '48', 'Phường Hải Châu', 'Cầu Rồng',
         'Đoạn đọc thử mẫu.', 250, 75, 'PUBLISHED', now()
       )
       RETURNING id`,
      [inviter.id, `ref-story-${randomUUID().slice(0, 8)}`],
    );
    const refStoryId = storyRes.rows[0]?.id ?? "";
    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
       VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0)`,
      [invitee.id, refStoryId],
    );

    const inviteePhone = "+84906667788";
    await hardenedOtp.requestOtp(invitee.id, {
      phone: inviteePhone,
      age_confirmed: true,
      device_id: "dev-ref-invitee",
    });
    const inviteeCode = otpProvider.lastCodeFor(inviteePhone);
    const inviteeMe = await hardenedOtp.verifyOtp(invitee.id, {
      phone: inviteePhone,
      code: inviteeCode,
      age_confirmed: true,
    });
    expect(inviteeMe.wallet.dom_lua_balance).toBe(40 + BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA);

    const inviterWallet = await db.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [inviter.id],
    );
    expect(inviterWallet.rows[0]?.dom_lua_balance).toBe(40 + BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA);

    // 7. PushService hardening: chặn token chứa khoảng trắng / ký tự không phải ASCII & giữ tối đa 10 token mới nhất
    const pushUser = await seedUser(db);
    for (const badToken of [
      "ExponentPushToken[has space]",
      "ExponentPushToken[has\nnewline]",
      "ExponentPushToken[tiếng-việt]",
    ]) {
      const badRes = await postJson(
        "/me/push-tokens",
        { token: badToken, platform: "IOS" },
        { "x-test-user-id": pushUser.id },
      );
      expect(badRes.status).toBe(422);
      expect((badRes.json.error as { code: string }).code).toBe("VALIDATION_FAILED");
    }

    for (let i = 1; i <= 12; i += 1) {
      currentNow = new Date(t0.getTime() + i * 1_000);
      const reg = await postJson(
        "/me/push-tokens",
        { token: `ExponentPushToken[device-cap-${String(i).padStart(2, "0")}]`, platform: "IOS" },
        { "x-test-user-id": pushUser.id },
      );
      expect(reg.status).toBe(200);
    }

    const storedTokens = await db.query<{ token: string }>(
      `SELECT token FROM push_tokens WHERE user_id = $1::uuid ORDER BY created_at ASC`,
      [pushUser.id],
    );
    expect(storedTokens.rows).toHaveLength(10);
    expect(storedTokens.rows.map((r) => r.token)).toEqual([
      "ExponentPushToken[device-cap-03]",
      "ExponentPushToken[device-cap-04]",
      "ExponentPushToken[device-cap-05]",
      "ExponentPushToken[device-cap-06]",
      "ExponentPushToken[device-cap-07]",
      "ExponentPushToken[device-cap-08]",
      "ExponentPushToken[device-cap-09]",
      "ExponentPushToken[device-cap-10]",
      "ExponentPushToken[device-cap-11]",
      "ExponentPushToken[device-cap-12]",
    ]);
  });
});
