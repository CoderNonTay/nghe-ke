import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES, type ModerationAiOutput, POLICY_VERSIONS } from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../src/app.module.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../../src/common/unified-error.filter.js";
import { AdminTotpService, generateTotpCode } from "../../src/modules/admin/admin-totp.guard.js";
import {
  GOOGLE_VERIFIER_TOKEN,
  type OAuthTokenVerifier,
} from "../../src/modules/auth/oauth-verifiers.js";
import { OTP_PROVIDER_TOKEN, type OtpProvider } from "../../src/modules/auth/otp/otp.provider.js";
import { PurgeJob } from "../../src/modules/compliance/purge.job.js";
import { PUSH_GATEWAY_TOKEN, type PushGateway } from "../../src/modules/notifications/push.service.js";
import { seedReviewerAccount } from "../../../../tools/seed-reviewer-account.js";

const STORY_AFTER_CUT_MARKER = "@@SAU-DIEM-CAT-E2E-BI-MAT@@";
const RAW_SECRET_LAT = 15.877512;
const RAW_SECRET_LNG = 108.326419;
const TOTP_BASE32_SECRET = "JBSWY3DPEHPK3PXP";
const WORKER_SECRET = "w".repeat(64);

function buildFullStoryBody(): string {
  const s1 =
    "Buổi sáng sớm bên bến sông Hoài cổ kính, sương mỏng còn vương trên mái ngói âm dương và tiếng mái chèo khua nhẹ mặt nước êm ả.";
  const s2 =
    "Các cụ già trong phường thường kể rằng xưa kia mỗi dịp trăng rằm, người dân lại mang đèn lồng giấy dó ra thắp sáng khắp bờ sông quê.";
  const intro = Array.from({ length: 5 }, (_, i) => (i % 2 === 0 ? s1 : s2)).join(" ");
  const secretEnding = `Khi mở khóa trọn vẹn mới đọc được phần kết ${STORY_AFTER_CUT_MARKER} về chiếc hòm gỗ khắc năm 1924 đặt trong miếu cổ ven bến nước.`;
  const tail = Array.from({ length: 6 }, () => s2).join(" ");
  return `${intro} ${tail} ${secretEnding}`;
}

const GREEN_SCORES: ModerationAiOutput = {
  detected_issues: [],
  privacy_defamation_risk: "LOW",
  safety_legal_score: 96,
  local_grounding_score: 90,
  ai_slop_fabrication_probability: 10,
  suggested_category: "CULTURE_HISTORY",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Câu chuyện giàu chi tiết văn hóa địa phương và an toàn.",
  note_for_moderator: "",
};

function makeNormalizedVector(seed: number): number[] {
  const vec = new Array<number>(BUSINESS_RULES.EMBEDDING_DIMENSIONS).fill(0);
  vec[seed % vec.length] = 1;
  return vec;
}

function assertNoSensitiveLeak(payload: unknown, forbiddenStrings: string[]): void {
  const serialized = JSON.stringify(payload);
  for (const key of [
    "raw_submitted_geog",
    "full_body_content",
    "phone_hash",
    "phone_encrypted",
    "token_hash",
    "xu_vang",
    "ngoc_ke",
  ]) {
    expect(serialized).not.toContain(`"${key}"`);
  }
  for (const needle of forbiddenStrings) {
    expect(serialized).not.toContain(needle);
  }
}

describe("@nghe-ke/api — Tổng duyệt E2E Launch Readiness (S6-06) & Quyền ngheke_app", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let purgeJob: PurgeJob;
  let currentNow = new Date("2026-11-24T08:00:00Z");

  const sentOtps = new Map<string, string>();
  const sentPushes: Array<{ token: string; title: string }> = [];

  const mockGoogleVerifier: OAuthTokenVerifier = {
    async verify(idToken: string) {
      if (idToken === "google-token-author") {
        return {
          providerSubject: "google-sub-author-e2e",
          email: "tacgia@ngheke.test",
          emailVerified: true,
          displayName: "Nguyễn Văn Kể",
        };
      }
      if (idToken === "google-token-reader") {
        return {
          providerSubject: "google-sub-reader-e2e",
          email: "docgia@ngheke.test",
          emailVerified: true,
          displayName: "Trần Thị Đọc",
        };
      }
      throw new Error("INVALID_TOKEN");
    },
  };

  const mockOtpProvider: OtpProvider = {
    async sendOtp(params) {
      sentOtps.set(params.phoneE164, params.code);
    },
  };

  const mockPushGateway: PushGateway = {
    async sendBatch(messages) {
      for (const m of messages) {
        sentPushes.push({ token: m.to, title: m.title });
      }
      return messages.map((m) => ({ token: m.to, status: "ok" as const }));
    },
  };

  async function api(
    method: string,
    path: string,
    opts: { token?: string; headers?: Record<string, string>; body?: unknown } = {},
  ) {
    const headers: Record<string, string> = {
      ...(opts.headers ?? {}),
    };
    if (opts.token) {
      headers.authorization = `Bearer ${opts.token}`;
    }
    if (opts.body !== undefined) {
      headers["content-type"] = "application/json";
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    const json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    return { status: res.status, headers: res.headers, json };
  }

  beforeAll(async () => {
    process.env.WORKER_SHARED_SECRET = WORKER_SECRET;
    process.env.ADMIN_TOTP_SECRET = TOTP_BASE32_SECRET;
    process.env.MODERATION_MODE = "SHADOW";

    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue({ now: () => currentNow })
      .overrideProvider(GOOGLE_VERIFIER_TOKEN)
      .useValue(mockGoogleVerifier)
      .overrideProvider(OTP_PROVIDER_TOKEN)
      .useValue(mockOtpProvider)
      .overrideProvider(PUSH_GATEWAY_TOKEN)
      .useValue(mockPushGateway)
      .overrideProvider(AdminTotpService)
      .useFactory({
        factory: () => new AdminTotpService({ now: () => currentNow }, TOTP_BASE32_SECRET),
      })
      .compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    purgeJob = mod.get(PurgeJob);
  }, 45_000);

  afterAll(async () => {
    delete process.env.ADMIN_TOTP_SECRET;
    delete process.env.WORKER_SHARED_SECRET;
    await app?.close();
    await pglite?.close();
  });

  it("Khởi động hợp nhất 11 module: Login JWT → SĐT → Đăng truyện → Worker → Admin TOTP (+30 Người Khai Mở & Push) → Bản đồ → Mở khóa (+40 Mời bạn) → Bình luận 2 tầng → Báo cáo khẩn → Analytics → Xóa tài khoản 2 pha → PurgeJob", async () => {
    // 0. Health & Reviewer seed
    const healthRes = await api("GET", "/health");
    expect(healthRes.status).toBe(200);
    expect(healthRes.json?.status).toBe("ok");
    expect(healthRes.json?.db).toBe("ok");
    expect(healthRes.json?.provincesCount).toBe(34);

    const reviewerSeed = await seedReviewerAccount(db, currentNow);
    expect(reviewerSeed.domLuaBalance).toBe(200);

    // 1. Tác giả A đăng nhập Google → +40 Đốm Lửa + JWT Bearer thật
    const loginA = await api("POST", "/auth/google", {
      body: {
        id_token: "google-token-author",
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
    });
    expect(loginA.status).toBe(200);
    const authorToken = loginA.json?.access_token as string;
    const authorUser = loginA.json?.user as {
      id: string;
      username: string;
      referral_code: string;
      wallet: { dom_lua_balance: number };
    };
    expect(authorUser.wallet.dom_lua_balance).toBe(BUSINESS_RULES.WELCOME_BONUS_DOM_LUA);

    // 2. Xác thực SĐT cho Tác giả A + đăng ký push token
    const otpReqA = await api("POST", "/me/phone/request-otp", {
      token: authorToken,
      body: { phone: "0912345678", age_confirmed: true, device_id: "dev-author-e2e" },
    });
    expect(otpReqA.status).toBe(200);
    const otpCodeA = sentOtps.get("+84912345678");
    expect(otpCodeA).toMatch(/^\d{6}$/);

    const otpVerifyA = await api("POST", "/me/phone/verify", {
      token: authorToken,
      body: { phone: "0912345678", code: otpCodeA, age_confirmed: true },
    });
    expect(otpVerifyA.status).toBe(200);
    expect(otpVerifyA.json?.phone_verified).toBe(true);
    expect(otpVerifyA.json?.phone_last3).toBe("678");
    assertNoSensitiveLeak(otpVerifyA.json, ["0912345678", "+84912345678"]);

    const pushRegA = await api("POST", "/me/push-tokens", {
      token: authorToken,
      body: { token: "ExponentPushToken[author-e2e-token-123]", platform: "ANDROID" },
    });
    expect(pushRegA.status).toBe(200);

    // 3. Tác giả A gửi truyện vùng mờ
    const storyId = randomUUID();
    const createStory = await api("POST", "/stories", {
      token: authorToken,
      headers: { "Idempotency-Key": storyId },
      body: {
        title: "Chuyện chiếc đèn lồng xưa bên bến sông Hoài",
        category: "CULTURE_HISTORY",
        originDeclaration: "ORAL_FOLKLORE",
        locationType: "FUZZY_ZONE",
        lat: RAW_SECRET_LAT,
        lng: RAW_SECRET_LNG,
        provinceCode: "48",
        wardCode: "20335",
        wardDisplayName: "Phường Hội An",
        placeLabel: "Khu vực bến sông Hoài",
        isWardUrban: true,
        bodyContent: buildFullStoryBody(),
        pasteRatio: 0.05,
        composeSeconds: 420,
      },
    });
    expect(createStory.status).toBe(201);
    const jobId = createStory.json?.job_id as string;

    // 4. Worker nội bộ kéo lô → gửi similarity → nộp điểm AI
    const leaseRes = await api("POST", "/internal/moderation-worker/lease-batch", {
      headers: { "X-Worker-Secret-Key": WORKER_SECRET },
      body: { worker_id: "rtx-e2e", max: 5 },
    });
    expect(leaseRes.status).toBe(200);
    assertNoSensitiveLeak(leaseRes.json, [
      String(RAW_SECRET_LAT),
      String(RAW_SECRET_LNG),
      authorUser.id,
      "0912345678",
    ]);

    const simRes = await api("POST", "/internal/moderation-worker/similarity", {
      headers: { "X-Worker-Secret-Key": WORKER_SECRET },
      body: { job_id: jobId, story_id: storyId, embedding: makeNormalizedVector(7) },
    });
    expect(simRes.status).toBe(200);

    const submitRes = await api("POST", "/internal/moderation-worker/submit-result", {
      headers: { "X-Worker-Secret-Key": WORKER_SECRET },
      body: { job_id: jobId, worker_id: "rtx-e2e", ai_model: "qwen3.5:4b", scores: GREEN_SCORES },
    });
    expect(submitRes.status).toBe(200);
    expect(submitRes.json?.decision).toBe("REVIEW"); // chế độ SHADOW

    // Health đã ghi nhận worker vừa hoạt động
    const healthAfterWorker = await api("GET", "/health");
    expect(healthAfterWorker.json?.worker_last_seen_minutes).toBe(0);

    // 5. Tạo Admin riêng (không phải tác giả!) và duyệt bài KÈM MÃ TOTP 6 SỐ THẬT
    const adminId = randomUUID();
    await db.query(
      `INSERT INTO users (id, username, display_name, role, referral_code, phone_verified_at)
       VALUES ($1::uuid, 'admin_e2e', 'Quản trị E2E', 'ADMIN', 'ADMINE2E1', now())`,
      [adminId],
    );
    await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 0)`, [adminId]);

    // Thiếu TOTP → bị chặn 403!
    const approveNoTotp = await api("POST", `/admin/moderation/jobs/${jobId}/decision`, {
      headers: { "x-test-user-id": adminId },
      body: { verdict: "APPROVE" },
    });
    expect(approveNoTotp.status).toBe(403);

    // Có TOTP hợp lệ → 200 + thưởng Người Khai Mở +30 Đốm Lửa + gửi Push cho tác giả A!
    const totpCode1 = generateTotpCode(TOTP_BASE32_SECRET, currentNow);
    const approveRes = await api("POST", `/admin/moderation/jobs/${jobId}/decision`, {
      headers: { "x-test-user-id": adminId, "x-admin-totp": totpCode1 },
      body: { verdict: "APPROVE" },
    });
    expect([200, 201]).toContain(approveRes.status);
    expect(approveRes.json?.story_status).toBe("PUBLISHED");

    const walletAuthorAfterApprove = await api("GET", "/wallet", { token: authorToken });
    expect(walletAuthorAfterApprove.json?.dom_lua_balance).toBe(
      BUSINESS_RULES.WELCOME_BONUS_DOM_LUA + BUSINESS_RULES.PIONEER_REWARD_DOM_LUA, // 40 + 30 = 70
    );
    // Push chạy bất đồng bộ sau commit để không làm chậm phản hồi duyệt bài
    for (let i = 0; i < 20 && sentPushes.length === 0; i += 1) {
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(sentPushes.some((p) => p.token === "ExponentPushToken[author-e2e-token-123]")).toBe(true);

    // 6. Độc giả B đăng nhập, xác thực SĐT, nhập mã mời của A
    const loginB = await api("POST", "/auth/google", {
      body: {
        id_token: "google-token-reader",
        accepted_terms_version: POLICY_VERSIONS.TERMS,
        accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
      },
    });
    expect(loginB.status).toBe(200);
    const readerToken = loginB.json?.access_token as string;
    const readerUser = loginB.json?.user as { id: string; username: string };

    const otpReqB = await api("POST", "/me/phone/request-otp", {
      token: readerToken,
      body: { phone: "0987654321", age_confirmed: true, device_id: "dev-reader-e2e" },
    });
    expect(otpReqB.status).toBe(200);
    const otpVerifyB = await api("POST", "/me/phone/verify", {
      token: readerToken,
      body: { phone: "0987654321", code: sentOtps.get("+84987654321"), age_confirmed: true },
    });
    expect(otpVerifyB.status).toBe(200);

    const refApply = await api("POST", "/me/referral/apply", {
      token: readerToken,
      body: { referral_code: authorUser.referral_code },
    });
    expect(refApply.status).toBe(200);

    // 7. Bản đồ (3 tầng zoom) & Đọc thử (0 lộ tọa độ gốc, 0 lộ phần sau điểm cắt)
    const mapPins = await api("GET", "/map/clusters?bbox=108.2,15.8,108.4,16.0&zoom=15", {
      token: readerToken,
    });
    expect(mapPins.status).toBe(200);
    assertNoSensitiveLeak(mapPins.json, [
      String(RAW_SECRET_LAT),
      String(RAW_SECRET_LNG),
      STORY_AFTER_CUT_MARKER,
    ]);

    const previewRes = await api("GET", `/stories/${storyId}/preview`, { token: readerToken });
    expect(previewRes.status).toBe(200);
    expect(previewRes.json?.ward_code).toBe("20335");
    assertNoSensitiveLeak(previewRes.json, [
      String(RAW_SECRET_LAT),
      String(RAW_SECRET_LNG),
      STORY_AFTER_CUT_MARKER,
    ]);

    // Chưa mở khóa → /full và bình luận spoiler đều bị 403 STORY_LOCKED
    const lockedFull = await api("GET", `/stories/${storyId}/full`, { token: readerToken });
    expect(lockedFull.status).toBe(403);
    expect((lockedFull.json?.error as { code?: string })?.code).toBe("STORY_LOCKED");

    const lockedComments = await api("GET", `/stories/${storyId}/comments?zone=spoiler`, {
      token: readerToken,
    });
    expect(lockedComments.status).toBe(403);

    // 8. Độc giả B mở khóa từ xa (-20 Đốm Lửa) → tự kích hoạt thưởng mời bạn +40 cho cả A và B!
    const remoteUnlock = await api("POST", "/unlocks/remote", {
      token: readerToken,
      headers: { "Idempotency-Key": randomUUID() },
      body: { story_id: storyId, method: "DOM_LUA" },
    });
    expect(remoteUnlock.status).toBe(200);
    const unlockedStory = remoteUnlock.json?.story as { body?: string } | undefined;
    expect(unlockedStory?.body).toContain(STORY_AFTER_CUT_MARKER);
    // B: 40 - 20 + 40 = 60; A: 70 + 40 = 110
    const walletB = await api("GET", "/wallet", { token: readerToken });
    const walletA = await api("GET", "/wallet", { token: authorToken });
    expect(walletB.json?.dom_lua_balance).toBe(60);
    expect(walletA.json?.dom_lua_balance).toBe(110);

    // 9. Bình luận tầng spoiler & Điểm danh ngày
    const spoilerComment = await api("POST", `/stories/${storyId}/comments`, {
      token: readerToken,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Chiếc hòm gỗ năm 1924 thật bất ngờ!", is_spoiler_zone: true },
    });
    expect(spoilerComment.status).toBe(201);

    const checkinB = await api("POST", "/quests/DAILY_CHECKIN/claim", {
      token: readerToken,
      headers: { "Idempotency-Key": randomUUID() },
      body: {},
    });
    expect(checkinB.status).toBe(200);
    expect(checkinB.json?.reward_granted).toBe(BUSINESS_RULES.QUEST_DAILY_CHECKIN_REWARD);

    // 10. Báo cáo khẩn ABOUT_ME_OR_MY_PLACE → truyện tự tạm ẩn ngay khỏi preview (404)!
    const urgentReport = await api("POST", "/reports", {
      token: readerToken,
      body: {
        target_type: "STORY",
        target_id: storyId,
        reason_code: "ABOUT_ME_OR_MY_PLACE",
        note: "Liên quan tới nhà người thân của tôi.",
      },
    });
    expect(urgentReport.status).toBe(201);
    expect(urgentReport.json?.story_auto_hidden).toBe(true);

    const hiddenPreview = await api("GET", `/stories/${storyId}/preview`);
    expect(hiddenPreview.status).toBe(404);

    // 11. Gửi Analytics 20 sự kiện chuẩn docs/13 (cắt sạch lat/lng/phone) & đọc /admin/metrics
    const analyticsRes = await api("POST", "/analytics/events", {
      token: readerToken,
      body: {
        events: [
          {
            event_name: "app_open",
            props: { is_first_open: true, lat: 21.0285, userPhone: "0987654321" },
          },
          {
            event_name: "story_read_completed",
            props: { story_id: storyId, dwell_seconds: 95 },
          },
        ],
      },
    });
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.json).toEqual({ accepted: 2, ignored: 0 });

    // Tua +35s sang bước TOTP tiếp theo → đổi TOTP 6 số sang x-admin-session 8 giờ → gọi liên tiếp /admin/metrics & /admin/reports!
    currentNow = new Date(currentNow.getTime() + 35_000);
    const totpCode2 = generateTotpCode(TOTP_BASE32_SECRET, currentNow);
    const sessionExchange = await api("POST", "/admin/totp/session", {
      headers: { "x-test-user-id": adminId },
      body: { code: totpCode2 },
    });
    expect(sessionExchange.status).toBe(200);
    const adminSessionToken = sessionExchange.json?.admin_session as string;
    expect(adminSessionToken).toBeTruthy();

    // Dùng lại cùng TOTP 6 số lần 2 phải bị chặn 403 (chống replay)!
    const replayTotp = await api("POST", "/admin/totp/session", {
      headers: { "x-test-user-id": adminId },
      body: { code: totpCode2 },
    });
    expect(replayTotp.status).toBe(403);

    // Dùng x-admin-session gọi liên tiếp nhiều endpoint /admin/* đều 200 OK
    const metricsRes = await api("GET", "/admin/metrics", {
      headers: { "x-test-user-id": adminId, "x-admin-session": adminSessionToken },
    });
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.json?.open_urgent_reports_count).toBe(1);

    const reportsRes = await api("GET", "/admin/reports?status=OPEN", {
      headers: { "x-test-user-id": adminId, "x-admin-session": adminSessionToken },
    });
    expect(reportsRes.status).toBe(200);
    expect(Array.isArray(reportsRes.json?.items)).toBe(true);
    const reportItems = (reportsRes.json?.items ?? []) as Array<{ story_auto_hidden?: boolean }>;
    expect(reportItems[0]?.story_auto_hidden).toBe(true);

    // 12. Độc giả B tự xóa tài khoản 2 pha & PurgeJob dọn sau 24 tháng + 1 ngày
    const deleteB = await api("DELETE", "/me", {
      token: readerToken,
      body: { stories: "remove", confirm_username: readerUser.username },
    });
    expect(deleteB.status).toBe(200);

    const futureDate = new Date(currentNow.getTime() + 760 * 24 * 60 * 60 * 1000);
    const purgeStats = await purgeJob.runPurge(futureDate);
    expect(purgeStats.errors).toEqual([]);
    expect(purgeStats.complianceArchivesDeleted).toBeGreaterThanOrEqual(1);
  }, 45_000);

  it("Xác minh phân quyền thực tế dưới vai trò `SET LOCAL ROLE ngheke_app` (0 lỗi 42501)", async () => {
    const userRes = await db.query<{ id: string }>(
      `INSERT INTO users (username, display_name, referral_code)
       VALUES ('role_check_u', 'Kiểm Quyền', 'ROLECHK01')
       RETURNING id`,
    );
    const uid = userRes.rows[0]?.id;
    expect(uid).toBeTruthy();
    await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [uid]);

    await db.transaction(async (tx) => {
      await tx.query("SET LOCAL ROLE ngheke_app");

      // 1. Làm mới materialized view qua hàm SECURITY DEFINER
      await expect(tx.query("SELECT refresh_map_province_clusters()")).resolves.toBeDefined();

      // 2. Truy vấn các cột được phép trên compliance_account_archives (KHÔNG đọc archived_at hay *_encrypted)
      await expect(
        tx.query(
          `SELECT id, user_id, phone_hash, posting_suspended_until,
                  was_account_suspended, dismissed_urgent_reports_count, phone_cooldown_until
             FROM compliance_account_archives
            WHERE phone_hash = $1`,
          ["dummy-hash"],
        ),
      ).resolves.toBeDefined();

      // 3. Ghi nhật ký tuân thủ & dọn bản quá hạn theo (id, purge_after)
      await expect(
        tx.query(
          `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent)
           VALUES ($1::uuid, 'SIGN_IN', '127.0.0.1'::inet, 'role-test')`,
          [uid],
        ),
      ).resolves.toBeDefined();

      await expect(
        tx.query(
          `DELETE FROM compliance_security_logs
            WHERE id IN (
              SELECT id FROM compliance_security_logs WHERE purge_after < $1::timestamptz LIMIT 10
            )`,
          ["2020-01-01T00:00:00Z"],
        ),
      ).resolves.toBeDefined();
    });

    // 4. Đảm bảo vai trò ngheke_app THẬT SỰ bị chặn đọc trái phép cột ip_address (dùng transaction riêng vì 42501 abort tx)
    await expect(
      db.transaction(async (tx) => {
        await tx.query("SET LOCAL ROLE ngheke_app");
        await tx.query(`SELECT ip_address FROM compliance_security_logs LIMIT 1`);
      }),
    ).rejects.toThrow(/permission denied/i);
  }, 30_000);
});
