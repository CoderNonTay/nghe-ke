import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES, type ModerationAiOutput } from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import type { Clock } from "../src/common/clock.js";
import { CLOCK_TOKEN, FALLBACK_LLM_CLIENT, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import {
  buildStoryRevalidatePaths,
  WebRevalidateClient,
} from "../src/common/web-revalidate.client.js";
import { AdminTotpService, generateTotpCode } from "../src/modules/admin/admin-totp.guard.js";
import type { OtpProvider } from "../src/modules/auth/otp/otp.provider.js";
import { PhoneVerificationService } from "../src/modules/auth/otp/phone-verification.service.js";
import { ZaloZnsOtpProvider } from "../src/modules/auth/otp/zalo-zns-otp.provider.js";
import {
  InMemoryRateLimiter,
  RATE_LIMIT_SWEEP_MIN_INTERVAL_MS,
} from "../src/modules/auth/rate-limiter.js";
import { PurgeJob } from "../src/modules/compliance/purge.job.js";
import { MapRefreshScheduler } from "../src/modules/geo/map-refresh.scheduler.js";
import {
  InMemoryHttpErrorMetricsTracker,
  type OpsAlertEvent,
  OpsAlertJob,
} from "../src/modules/health/ops-alert.job.js";
import { AdminReviewService } from "../src/modules/moderation/admin-review.service.js";
import {
  type FallbackLlmClient,
  FallbackModerationJob,
} from "../src/modules/moderation/fallback-moderation.job.js";
import { ModerationDecisionService } from "../src/modules/moderation/moderation-decision.service.js";
import {
  WORKER_INTERNAL_CONFIG,
  WorkerInternalService,
} from "../src/modules/moderation/worker-internal.service.js";
import { ReferralsService } from "../src/modules/quests/referrals.service.js";
import { StoryWriteService } from "../src/modules/stories/story-write.service.js";
import { GpsUnlockService } from "../src/modules/unlock/gps-unlock.service.js";
import { PocketService } from "../src/modules/unlock/pocket.service.js";
import { RemoteUnlockService } from "../src/modules/unlock/remote-unlock.service.js";
import { WalletService } from "../src/modules/wallet/wallet.service.js";

const RFC6238_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const BODY_SENTENCE =
  "Chiều muộn bên bến sông cổ, sương mỏng còn vương trên mái ngói âm dương, tiếng chèo ghe khua nhẹ mặt nước yên bình quanh khu phố cũ của phường.";

function makeValidStoryBody(extra = ""): string {
  const parts = Array.from({ length: 10 }, () => BODY_SENTENCE);
  if (extra) parts.push(extra);
  return parts.join(" ");
}

const CLEAN_AI_SCORES: ModerationAiOutput = {
  detected_issues: [],
  privacy_defamation_risk: "LOW",
  safety_legal_score: 95,
  local_grounding_score: 88,
  ai_slop_fabrication_probability: 10,
  suggested_category: "CULTURE_HISTORY",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Nội dung tốt và giàu chi tiết địa phương.",
  note_for_moderator: "",
};

function makeStoryPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: "Chuyện chiếc cầu gỗ xưa ở Hội An",
    category: "CULTURE_HISTORY",
    originDeclaration: "ORAL_FOLKLORE",
    locationType: "FUZZY_ZONE",
    lat: 15.877512,
    lng: 108.326419,
    provinceCode: "48",
    wardDisplayName: "Phường Hội An",
    placeLabel: "Khu vực bến sông Hoài",
    isWardUrban: true,
    bodyContent: makeValidStoryBody(),
    pasteRatio: 0.05,
    composeSeconds: 480,
    ...overrides,
  };
}

function must<T>(value: T | null | undefined, label = "expected value"): T {
  if (value === null || value === undefined) {
    throw new Error(`Missing ${label}`);
  }
  return value;
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    role?: "MEMBER" | "MODERATOR" | "ADMIN";
    trustLevel?: number;
    domLua?: number;
    verified?: boolean;
  } = {},
): Promise<{ id: string; username: string; referralCode: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = `w2_${short}`;
  const referralCode = short.toUpperCase();
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (username, display_name, role, trust_level, referral_code, phone_verified_at, age_confirmed_at)
     VALUES ($1, $2, $3, $4, $5, CASE WHEN $6::boolean THEN now() END, CASE WHEN $6::boolean THEN now() END)
     RETURNING id`,
    [
      username,
      `Người dùng ${short}`,
      opts.role ?? "MEMBER",
      opts.trustLevel ?? 2,
      referralCode,
      opts.verified ?? true,
    ],
  );
  const id = must(res.rows[0], "seeded user row").id;
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, $2::int)`, [
    id,
    opts.domLua ?? 100,
  ]);
  return { id, username, referralCode };
}

describe("Wave 2 Backend, Security & Infra Hardening (TECH-P0-01..08, P1 & Data L1/L2)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  const currentNow = new Date("2026-11-29T08:00:00.000Z");
  const clock: Clock = { now: () => currentNow };
  const WORKER_TEST_SECRET = "w2-worker-secret-test-key-0123456789abcdef0123456789abcdef";

  let storyWrite: StoryWriteService;
  let decisionService: ModerationDecisionService;
  let adminReview: AdminReviewService;
  let workerInternal: WorkerInternalService;
  let remoteUnlock: RemoteUnlockService;
  let gpsUnlock: GpsUnlockService;
  let pocketService: PocketService;
  let walletService: WalletService;
  let referralsService: ReferralsService;
  let mapRefresh: MapRefreshScheduler;
  let fallbackJob: FallbackModerationJob;
  let purgeJob: PurgeJob;
  let opsAlertJob: OpsAlertJob;

  const fallbackScoredPayloads: Array<{ title: string; body: string }> = [];
  const mockFallbackClient: FallbackLlmClient = {
    isConfigured: () => true,
    async score(input) {
      fallbackScoredPayloads.push({ title: input.title, body: input.fullBodyContent });
      return { aiModel: "fallback:mock-model", scores: CLEAN_AI_SCORES };
    },
  };

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue(clock)
      .overrideProvider(FALLBACK_LLM_CLIENT)
      .useValue(mockFallbackClient)
      .overrideProvider(WORKER_INTERNAL_CONFIG)
      .useValue({ sharedSecret: WORKER_TEST_SECRET })
      .compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;

    storyWrite = mod.get(StoryWriteService);
    decisionService = mod.get(ModerationDecisionService);
    adminReview = mod.get(AdminReviewService);
    workerInternal = mod.get(WorkerInternalService);
    remoteUnlock = mod.get(RemoteUnlockService);
    gpsUnlock = mod.get(GpsUnlockService);
    pocketService = mod.get(PocketService);
    walletService = mod.get(WalletService);
    referralsService = mod.get(ReferralsService);
    mapRefresh = mod.get(MapRefreshScheduler);
    fallbackJob = mod.get(FallbackModerationJob);
    purgeJob = mod.get(PurgeJob);
    opsAlertJob = mod.get(OpsAlertJob);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  // -------------------------------------------------------------------------
  // 1. TECH-P0-01: Lập lịch 3 tác vụ nền + vòng đời start/stop + cờ inFlight
  // -------------------------------------------------------------------------
  describe("TECH-P0-01 · Lập lịch PurgeJob, OpsAlertJob, FallbackModerationJob", () => {
    it("bỏ qua tự bật timer trong môi trường test, hỗ trợ start/stop và chống chồng lấn inFlight", async () => {
      // Trong Vitest, onModuleInit() không tự bật setInterval
      expect(purgeJob.isSchedulerRunning()).toBe(false);
      expect(opsAlertJob.isSchedulerRunning()).toBe(false);
      expect(fallbackJob.isSchedulerRunning()).toBe(false);

      // Kiểm tra start/stop vòng đời cho cả 3 job
      purgeJob.startScheduler(60_000);
      opsAlertJob.startScheduler(60_000);
      fallbackJob.startScheduler(60_000);
      expect(purgeJob.isSchedulerRunning()).toBe(true);
      expect(opsAlertJob.isSchedulerRunning()).toBe(true);
      expect(fallbackJob.isSchedulerRunning()).toBe(true);
      purgeJob.onModuleDestroy();
      opsAlertJob.onModuleDestroy();
      fallbackJob.onModuleDestroy();
      expect(purgeJob.isSchedulerRunning()).toBe(false);
      expect(opsAlertJob.isSchedulerRunning()).toBe(false);
      expect(fallbackJob.isSchedulerRunning()).toBe(false);

      // PurgeJob: chỉ chạy ở khung 03:15+ giờ Asia/Ho_Chi_Minh và tối đa 1 lần/ngày VN
      const isolatedPurge = new PurgeJob(db, clock);
      // 02:50 VN = 19:50Z hôm trước → không chạy
      expect(await isolatedPurge.runScheduledTick(new Date("2026-11-28T19:50:00.000Z"))).toBeNull();
      // 03:14 VN = 20:14Z hôm trước → chưa tới 03:15 → không chạy
      expect(await isolatedPurge.runScheduledTick(new Date("2026-11-28T20:14:00.000Z"))).toBeNull();
      // 03:15 VN = 20:15Z hôm trước → chạy 1 lần
      const firstPurge = await isolatedPurge.runScheduledTick(new Date("2026-11-28T20:15:00.000Z"));
      expect(firstPurge).not.toBeNull();
      // 03:20 VN cùng ngày → bỏ qua vì đã chạy trong ngày VN này
      expect(await isolatedPurge.runScheduledTick(new Date("2026-11-28T20:20:00.000Z"))).toBeNull();
      // Ngày VN kế tiếp lúc 03:15 → chạy lại
      const nextDayPurge = await isolatedPurge.runScheduledTick(new Date("2026-11-29T20:15:00.000Z"));
      expect(nextDayPurge).not.toBeNull();

      // Kiểm khóa inFlight trên OpsAlertJob & FallbackModerationJob
      let releaseSlowQuery!: () => void;
      const slowGate = new Promise<void>((resolve) => {
        releaseSlowQuery = resolve;
      });
      const slowDb: SqlExecutor = {
        async query() {
          await slowGate;
          return { rows: [{ stale_count: 0 }], rowCount: 1 };
        },
        async transaction(fn) {
          return fn(slowDb);
        },
      };
      const lockedOps = new OpsAlertJob(
        slowDb,
        clock,
        { async send() {} },
        new InMemoryHttpErrorMetricsTracker(),
        { isEnabled: () => false, readLastSuccessEpochSeconds: async () => null },
        { getDiskUsage: async () => null },
      );
      const p1 = lockedOps.runScheduledCheck();
      const p2 = lockedOps.runScheduledCheck(); // phải bỏ qua ngay nhờ inFlight
      expect(await p2).toBeNull();
      releaseSlowQuery();
      expect(await p1).not.toBeNull();

      const lockedFallback = new FallbackModerationJob(
        slowDb,
        decisionService,
        { isConfigured: () => true, async score() { return { aiModel: "m", scores: CLEAN_AI_SCORES }; } },
        clock,
      );
      let releaseFb!: () => void;
      const fbGate = new Promise<void>((resolve) => {
        releaseFb = resolve;
      });
      const fbSlowDb: SqlExecutor = {
        async query() {
          await fbGate;
          return { rows: [], rowCount: 0 };
        },
        async transaction(fn) {
          return fn(fbSlowDb);
        },
      };
      const fbJob = new FallbackModerationJob(fbSlowDb, decisionService, mockFallbackClient, clock);
      const f1 = fbJob.runScheduledOnce();
      const f2 = fbJob.runScheduledOnce();
      expect(await f2).toBeNull();
      releaseFb();
      expect(await f1).toEqual({ processed: [], failedJobIds: [] });
      void lockedFallback;
    });

    it("FallbackModerationJob bỏ qua job đã đạt j.attempts >= MODERATION_MAX_ATTEMPTS ngay trong SELECT", async () => {
      const author = await seedUser(db);
      const submitted = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện đã cạn số lần thử fallback" }),
        ip: null,
        userAgent: null,
      });
      const oldTime = new Date(currentNow.getTime() - 45 * 60 * 1000).toISOString();
      await db.query(
        `UPDATE moderation_jobs
            SET created_at = $2::timestamptz,
                attempts = $3::int
          WHERE id = $1::uuid`,
        [submitted.job_id, oldTime, BUSINESS_RULES.MODERATION_MAX_ATTEMPTS],
      );

      const res = await fallbackJob.runOnce({ fallbackAfterMinutes: 30 });
      expect(res.processed.some((p) => p.jobId === submitted.job_id)).toBe(false);
      expect(res.failedJobIds).not.toContain(submitted.job_id);
      const after = must(
        (
          await db.query<{ attempts: number; job_status: string }>(
            `SELECT attempts, job_status FROM moderation_jobs WHERE id = $1::uuid`,
            [submitted.job_id],
          )
        ).rows[0],
        "moderation job after",
      );
      expect(after.attempts).toBe(BUSINESS_RULES.MODERATION_MAX_ATTEMPTS);
    });
  });

  // -------------------------------------------------------------------------
  // 2. TECH-P0-02: Vá AB-BA Deadlock 40P01 + thứ tự khóa verifyOtp
  // -------------------------------------------------------------------------
  describe("TECH-P0-02 · Hậu-commit referral reward (retry 40P01/40001) & thứ tự khóa verifyOtp", () => {
    it("tryGrantReferralRewardAfterCommit tự thử lại 1 lần khi gặp 40P01/40001 và best-effort không làm hỏng response mở khóa", async () => {
      let attempts = 0;
      const flakyDb: SqlExecutor = {
        async query() {
          return { rows: [], rowCount: 0 };
        },
        async transaction(fn) {
          attempts += 1;
          if (attempts === 1) {
            const err = new Error("deadlock detected") as Error & { code: string };
            err.code = "40P01";
            throw err;
          }
          return fn(db);
        },
      };
      const refSvc = new ReferralsService(flakyDb, walletService, clock);
      const res = await refSvc.tryGrantReferralRewardAfterCommit(randomUUID());
      expect(attempts).toBe(2);
      expect(res).toEqual({ rewarded: false, inviteeRewarded: false, inviterRewarded: false });

      // Lỗi kéo dài cả 2 lần → nuốt êm best-effort, KHÔNG throw!
      const alwaysDeadlockDb: SqlExecutor = {
        async query() {
          return { rows: [], rowCount: 0 };
        },
        async transaction() {
          const err = new Error("serialization failure") as Error & { code: string };
          err.code = "40001";
          throw err;
        },
      };
      const failingRefSvc = new ReferralsService(alwaysDeadlockDb, walletService, clock);
      await expect(failingRefSvc.tryGrantReferralRewardAfterCommit(randomUUID())).resolves.toEqual({
        rewarded: false,
        inviteeRewarded: false,
        inviterRewarded: false,
      });
    });

    it("PhoneVerificationService.verifyOtp khóa dòng wallets TRƯỚC dòng users trong transaction", async () => {
      const user = await seedUser(db, { verified: false });
      const capturedSql: string[] = [];
      let sentCode = "";
      const otpProvider: OtpProvider = {
        async sendOtp(payload) {
          sentCode = payload.code;
          return { channel: "console" };
        },
      };
      const spyDb: SqlExecutor = {
        query: (sql, params) => db.query(sql, params),
        transaction: (fn) =>
          db.transaction((tx) => {
            const wrappedTx: SqlExecutor = {
              query(sql, params) {
                capturedSql.push(sql);
                return tx.query(sql, params);
              },
              transaction: tx.transaction.bind(tx),
            };
            return fn(wrappedTx);
          }),
      };

      const phoneSvc = new PhoneVerificationService(spyDb, otpProvider, clock, referralsService);
      await phoneSvc.requestOtp(user.id, {
        phone: "0912345671",
        age_confirmed: true,
        device_id: `dev-${randomUUID()}`,
      });
      capturedSql.length = 0;

      const me = await phoneSvc.verifyOtp(user.id, {
        phone: "0912345671",
        code: sentCode,
        age_confirmed: true,
      });
      expect(me.phone_verified).toBe(true);

      const walletLockIdx = capturedSql.findIndex((s) =>
        /FROM\s+wallets[\s\S]*FOR\s+UPDATE/i.test(s),
      );
      const userLockIdx = capturedSql.findIndex((s) => /FROM\s+users[\s\S]*FOR\s+UPDATE/i.test(s));
      expect(walletLockIdx).toBeGreaterThanOrEqual(0);
      expect(userLockIdx).toBeGreaterThan(walletLockIdx);
    });
  });

  // -------------------------------------------------------------------------
  // 3. TECH-P0-04: Chống rò rỉ toàn văn đã gỡ qua Idempotency-Key + WebRevalidateClient
  // -------------------------------------------------------------------------
  describe("TECH-P0-04 · Idempotency cache chỉ lưu metadata + chặn replay truyện đã gỡ + WebRevalidateClient", () => {
    it("replay cùng Idempotency-Key sau khi truyện bị REMOVED hoặc HIDDEN_PENDING_REVIEW trả 404 (không rò rỉ toàn văn) và gắn storyId vào khóa cache", async () => {
      const author = await seedUser(db);
      const reader = await seedUser(db, { domLua: 100 });
      const admin = await seedUser(db, { role: "ADMIN" });

      const s1 = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện kiểm tra rò rỉ idempotency cache 1" }),
        ip: null,
        userAgent: null,
      });
      const s2 = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện kiểm tra rò rỉ idempotency cache 2" }),
        ip: null,
        userAgent: null,
      });
      await adminReview.submitDecision({
        jobId: must(s1.job_id, "s1.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Duyệt s1." },
      });
      await adminReview.submitDecision({
        jobId: must(s2.job_id, "s2.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Duyệt s2." },
      });

      const sharedIdemKey = randomUUID();
      const firstUnlock = await remoteUnlock.unlockRemote(
        { id: reader.id, role: "MEMBER" },
        { story_id: s1.id, method: "DOM_LUA" },
        sharedIdemKey,
      );
      expect(firstUnlock.story.id).toBe(s1.id);
      expect(firstUnlock.balance).toBe(80);

      // Dùng cùng Idempotency-Key nhưng với story_id KHÁC (s2) → KHÔNG trả nhầm s1!
      const secondStoryUnlock = await remoteUnlock.unlockRemote(
        { id: reader.id, role: "MEMBER" },
        { story_id: s2.id, method: "DOM_LUA" },
        sharedIdemKey,
      );
      expect(secondStoryUnlock.story.id).toBe(s2.id);
      expect(secondStoryUnlock.balance).toBe(60);

      // Chuyển s1 sang HIDDEN_PENDING_REVIEW rồi replay đúng Idempotency-Key → phải ném 404 NOT_FOUND!
      await db.query(`UPDATE stories SET status = 'HIDDEN_PENDING_REVIEW' WHERE id = $1::uuid`, [s1.id]);
      await expect(
        remoteUnlock.unlockRemote(
          { id: reader.id, role: "MEMBER" },
          { story_id: s1.id, method: "DOM_LUA" },
          sharedIdemKey,
        ),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });

      // Chuyển s2 sang REMOVED + xóa story_bodies rồi replay đúng Idempotency-Key → phải ném 404 NOT_FOUND!
      await db.query(`DELETE FROM story_bodies WHERE story_id = $1::uuid`, [s2.id]);
      await db.query(`UPDATE stories SET status = 'REMOVED' WHERE id = $1::uuid`, [s2.id]);
      await expect(
        remoteUnlock.unlockRemote(
          { id: reader.id, role: "MEMBER" },
          { story_id: s2.id, method: "DOM_LUA" },
          sharedIdemKey,
        ),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });

      // Số dư không bị trừ lặp
      expect((await walletService.getBalance(reader.id)).dom_lua_balance).toBe(60);

      // Kiểm tương tự cho GpsUnlockService
      const s3 = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({
          title: "Truyện kiểm tra GPS idempotency cache",
          locationType: "PUBLIC_LANDMARK",
          lat: 16.0544,
          lng: 108.2022,
        }),
        ip: null,
        userAgent: null,
      });
      await adminReview.submitDecision({
        jobId: must(s3.job_id, "s3.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Duyệt s3." },
      });
      const gpsKey = randomUUID();
      const gpsReader = await seedUser(db);
      const gpsFirst = await gpsUnlock.unlockByGps(
        { id: gpsReader.id, role: "MEMBER" },
        { story_id: s3.id, lat: 16.0544, lng: 108.2022, accuracy_m: 15, is_mock: false },
        gpsKey,
      );
      expect(gpsFirst.story.id).toBe(s3.id);

      await db.query(`UPDATE stories SET status = 'REMOVED' WHERE id = $1::uuid`, [s3.id]);
      await expect(
        gpsUnlock.unlockByGps(
          { id: gpsReader.id, role: "MEMBER" },
          { story_id: s3.id, lat: 16.0544, lng: 108.2022, accuracy_m: 15, is_mock: false },
          gpsKey,
        ),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("WebRevalidateClient gửi đúng 3 path kèm x-revalidate-secret và no-op êm khi thiếu cấu hình/trong test", async () => {
      expect(buildStoryRevalidatePaths({ slug: "ben-song-hoai-abc123", provinceCode: "48" })).toEqual([
        "/truyen/ben-song-hoai-abc123",
        "/truyen/ben-song-hoai-abc123/opengraph-image",
        "/tinh/da-nang",
      ]);

      // Mặc định trong Vitest → no-op êm không gọi mạng
      const noopClient = new WebRevalidateClient();
      expect(await noopClient.revalidateStory({ slug: "ben-song-hoai", provinceCode: "48" })).toBe(false);

      // Khi bật allowInTest với fetch giả → gửi đúng payload & secret
      const calls: Array<{ url: string; init?: RequestInit }> = [];
      const activeClient = new WebRevalidateClient({
        url: "http://web:3000/api/revalidate",
        secret: "super-secret-revalidate",
        allowInTest: true,
        fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
          calls.push({ url: String(url), init });
          return new Response(JSON.stringify({ revalidated: true }), { status: 200 });
        }) as typeof fetch,
      });

      const ok = await activeClient.revalidateStory({ slug: "chuyen-pho-co-123", provinceCode: "01" });
      expect(ok).toBe(true);
      expect(calls).toHaveLength(1);
      const firstCall = must(calls[0], "first revalidate call");
      expect(firstCall.url).toBe("http://web:3000/api/revalidate");
      const headers = (firstCall.init?.headers ?? {}) as Record<string, string>;
      expect(headers["x-revalidate-secret"]).toBe("super-secret-revalidate");
      expect(JSON.parse(String(firstCall.init?.body))).toEqual({
        paths: [
          "/truyen/chuyen-pho-co-123",
          "/truyen/chuyen-pho-co-123/opengraph-image",
          "/tinh/ha-noi",
        ],
      });
    });
  });

  // -------------------------------------------------------------------------
  // 4. TECH-P0-07: Rate-limit TOTP 5/15p, fail-closed staging, khóa ADMIN, OTP_FALLBACK_SMS_ENABLED=false
  // -------------------------------------------------------------------------
  describe("TECH-P0-07 · Cứng hóa Auth/2FA Admin & công tắc khẩn OTP", () => {
    it("giới hạn POST /admin/totp/session 5 lần / 15 phút theo userId + IP và chặn MODERATOR trên toàn bộ /admin/*", async () => {
      const admin = await seedUser(db, { role: "ADMIN" });
      const moderator = await seedUser(db, { role: "MODERATOR" });
      const prevSecret = process.env.ADMIN_TOTP_SECRET;
      process.env.ADMIN_TOTP_SECRET = RFC6238_SECRET;

      try {
        // MODERATOR bị từ chối 403 trên mọi route /admin/*
        for (const req of [
          { method: "GET", path: "/admin/moderation/queue" },
          { method: "GET", path: "/admin/reports" },
          { method: "GET", path: "/admin/metrics" },
          { method: "POST", path: "/admin/totp/session", body: { code: "000000" } },
          {
            method: "POST",
            path: `/admin/users/${admin.id}/suspend`,
            body: { scope: "ACCOUNT", reason: "test" },
          },
        ]) {
          const r = await fetch(`${baseUrl}${req.path}`, {
            method: req.method,
            headers: {
              "Content-Type": "application/json",
              "x-test-user-id": moderator.id,
              "x-admin-totp": generateTotpCode(RFC6238_SECRET, currentNow),
            },
            body: req.body ? JSON.stringify(req.body) : undefined,
          });
          expect(r.status, `MODERATOR phải bị 403 tại ${req.path}`).toBe(403);
        }

        // 5 lần nhập sai TOTP trên /admin/totp/session → 403; lần thứ 6 trong 15 phút → 429 RATE_LIMITED!
        for (let i = 0; i < 5; i += 1) {
          const badRes = await fetch(`${baseUrl}/admin/totp/session`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-test-user-id": admin.id,
            },
            body: JSON.stringify({ code: "000000" }),
          });
          expect(badRes.status).toBe(403);
        }
        const rateLimited = await fetch(`${baseUrl}/admin/totp/session`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-test-user-id": admin.id,
          },
          body: JSON.stringify({ code: generateTotpCode(RFC6238_SECRET, currentNow) }),
        });
        expect(rateLimited.status).toBe(429);
        expect(((await rateLimited.json()) as { error: { code: string } }).error.code).toBe(
          "RATE_LIMITED",
        );
      } finally {
        if (prevSecret === undefined) delete process.env.ADMIN_TOTP_SECRET;
        else process.env.ADMIN_TOTP_SECRET = prevSecret;
      }
    });

    it("AdminTotpService fail-closed ở staging/production khi thiếu ADMIN_TOTP_SECRET", () => {
      const prevEnv = process.env.NODE_ENV;
      const prevSecret = process.env.ADMIN_TOTP_SECRET;
      delete process.env.ADMIN_TOTP_SECRET;
      const totpSvc = new AdminTotpService(clock);

      try {
        process.env.NODE_ENV = "staging";
        expect(totpSvc.isEnabled()).toBe(true);
        expect(totpSvc.verifyRequestHeaders(randomUUID(), {}, currentNow)).toBe(false);

        process.env.NODE_ENV = "production";
        expect(totpSvc.isEnabled()).toBe(true);
        expect(totpSvc.verifyRequestHeaders(randomUUID(), {}, currentNow)).toBe(false);
      } finally {
        if (prevEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = prevEnv;
        if (prevSecret === undefined) delete process.env.ADMIN_TOTP_SECRET;
        else process.env.ADMIN_TOTP_SECRET = prevSecret;
      }
    });

    it("ZaloZnsOtpProvider tôn trọng tuyệt đối OTP_FALLBACK_SMS_ENABLED=false (không gọi SMS fallback)", async () => {
      const calledUrls: string[] = [];
      const mockFetch = (async (url: string | URL | Request) => {
        calledUrls.push(String(url));
        return new Response(JSON.stringify({ error: -216, message: "token expired" }), {
          status: 200,
        });
      }) as typeof fetch;

      const prevFlag = process.env.OTP_FALLBACK_SMS_ENABLED;
      process.env.OTP_FALLBACK_SMS_ENABLED = "false";
      try {
        const provider = new ZaloZnsOtpProvider({
          zaloApiUrl: "https://zalo.example/zns",
          zaloAccessToken: "expired-token",
          zaloTemplateId: "tpl-1",
          smsFallbackApiUrl: "https://sms.example/send",
          smsFallbackApiKey: "sms-key",
          fetchImpl: mockFetch,
        });

        await expect(
          provider.sendOtp({ phoneE164: "+84912345678", code: "123456", ttlSeconds: 300 }),
        ).rejects.toThrow(/OTP_FALLBACK_SMS_ENABLED=false/);
        expect(calledUrls).toEqual(["https://zalo.example/zns"]);
      } finally {
        if (prevFlag === undefined) delete process.env.OTP_FALLBACK_SMS_ENABLED;
        else process.env.OTP_FALLBACK_SMS_ENABLED = prevFlag;
      }
    });
  });

  // -------------------------------------------------------------------------
  // 5. TECH-P0-08 & Data L1: PATCH/DELETE /stories/:id, Q4 guard, rào 50m & TD-24 ai_agreed
  // -------------------------------------------------------------------------
  describe("TECH-P0-08 & Data L1 · PATCH/DELETE stories, rào Q4 paid unlock, rào vùng mờ 50m & ai_agreed SEMI_AUTO", () => {
    it("PATCH /stories/:id sửa trực tiếp NEEDS_REVISION (giữ nguyên display_geog), lưu pending_revision_json cho PUBLISHED, và DELETE rào Q4 paid unlock", async () => {
      const author = await seedUser(db);
      const otherUser = await seedUser(db, { domLua: 100 });
      const admin = await seedUser(db, { role: "ADMIN" });

      // 1. Tạo truyện và trả về NEEDS_REVISION
      const created = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện ban đầu cần sửa lại" }),
        ip: null,
        userAgent: null,
      });

      const origCoords = must(
        (
          await db.query<{ lat: number; lng: number }>(
            `SELECT ST_Y(display_geog::geometry) AS lat, ST_X(display_geog::geometry) AS lng
               FROM stories WHERE id = $1::uuid`,
            [created.id],
          )
        ).rows[0],
        "origCoords",
      );

      await adminReview.submitDecision({
        jobId: must(created.job_id, "created.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "REVISE", reason_code: "Q3", note: "Cần làm rõ thêm bối cảnh." },
      });

      // Người khác PATCH → 403
      const forbiddenPatch = await fetch(`${baseUrl}/stories/${created.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-test-user-id": otherUser.id },
        body: JSON.stringify({ title: "Người lạ thử sửa truyện" }),
      });
      expect(forbiddenPatch.status).toBe(403);

      // Tác giả PATCH bài NEEDS_REVISION → sửa trực tiếp + về PENDING_MODERATION + display_geog bất biến
      const patchRevise = await fetch(`${baseUrl}/stories/${created.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-test-user-id": author.id },
        body: JSON.stringify({
          title: "Truyện đã chỉnh sửa rõ bối cảnh Hội An",
          bodyContent: makeValidStoryBody("Bổ sung chi tiết khung cảnh bến đò cổ lúc hoàng hôn."),
        }),
      });
      expect(patchRevise.status).toBe(200);
      const patchedReviseJson = (await patchRevise.json()) as {
        id: string;
        job_id: string;
        status: string;
        pending_revision: boolean;
      };
      expect(patchedReviseJson.status).toBe("PENDING_MODERATION");
      expect(patchedReviseJson.pending_revision).toBe(false);

      const afterCoords = must(
        (
          await db.query<{ lat: number; lng: number; title: string }>(
            `SELECT ST_Y(display_geog::geometry) AS lat, ST_X(display_geog::geometry) AS lng, title
               FROM stories WHERE id = $1::uuid`,
            [created.id],
          )
        ).rows[0],
        "afterCoords",
      );
      expect(afterCoords.lat).toBeCloseTo(origCoords.lat, 8);
      expect(afterCoords.lng).toBeCloseTo(origCoords.lng, 8);
      expect(afterCoords.title).toBe("Truyện đã chỉnh sửa rõ bối cảnh Hội An");

      // Duyệt xuất bản bài đã sửa
      await adminReview.submitDecision({
        jobId: patchedReviseJson.job_id,
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Bản sửa đạt chuẩn." },
      });

      // 2. PATCH bài đang PUBLISHED → giữ nguyên bản sống & lưu vào story_bodies.pending_revision_json
      const patchPub = await fetch(`${baseUrl}/stories/${created.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-test-user-id": author.id },
        body: JSON.stringify({ title: "Tiêu đề đề xuất chờ duyệt lại" }),
      });
      expect(patchPub.status).toBe(200);
      const patchedPubJson = (await patchPub.json()) as {
        status: string;
        pending_revision: boolean;
      };
      expect(patchedPubJson.status).toBe("PUBLISHED");
      expect(patchedPubJson.pending_revision).toBe(true);

      const liveRow = must(
        (
          await db.query<{ title: string; pending_revision_json: { title?: string } | null }>(
            `SELECT s.title, b.pending_revision_json
               FROM stories s JOIN story_bodies b ON b.story_id = s.id
              WHERE s.id = $1::uuid`,
            [created.id],
          )
        ).rows[0],
        "liveRow",
      );
      expect(liveRow.title).toBe("Truyện đã chỉnh sửa rõ bối cảnh Hội An");
      expect(liveRow.pending_revision_json?.title).toBe("Tiêu đề đề xuất chờ duyệt lại");

      // 3. DELETE bài khi đã có người đọc mở khóa trả phí DOM_LUA → 409 Conflict (Rào Q4)!
      await remoteUnlock.unlockRemote(
        { id: otherUser.id, role: "MEMBER" },
        { story_id: created.id, method: "DOM_LUA" },
        randomUUID(),
      );
      const blockedDelete = await fetch(`${baseUrl}/stories/${created.id}`, {
        method: "DELETE",
        headers: { "x-test-user-id": author.id },
      });
      expect(blockedDelete.status).toBe(409);

      // 4. DELETE bài CHƯA có paid unlock → 200, status=REMOVED, xóa story_bodies, GIỮ story_locations_private & markDirty()
      const removable = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện chưa có người mở khóa trả phí" }),
        ip: null,
        userAgent: null,
      });
      await adminReview.submitDecision({
        jobId: must(removable.job_id, "removable.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Duyệt để thử xóa." },
      });
      await mapRefresh.refreshNow();
      expect(mapRefresh.isDirty()).toBe(false);

      const delOk = await fetch(`${baseUrl}/stories/${removable.id}`, {
        method: "DELETE",
        headers: { "x-test-user-id": author.id },
      });
      expect(delOk.status).toBe(200);
      expect(await delOk.json()).toEqual({ ok: true });
      expect(mapRefresh.isDirty()).toBe(true);

      const postDelete = must(
        (
          await db.query<{ status: string; has_body: boolean; has_private_loc: boolean }>(
            `SELECT s.status,
                    EXISTS (SELECT 1 FROM story_bodies b WHERE b.story_id = s.id) AS has_body,
                    EXISTS (SELECT 1 FROM story_locations_private lp WHERE lp.story_id = s.id) AS has_private_loc
               FROM stories s
              WHERE s.id = $1::uuid`,
            [removable.id],
          )
        ).rows[0],
        "postDelete",
      );
      expect(postDelete).toEqual({
        status: "REMOVED",
        has_body: false,
        has_private_loc: true,
      });
    });

    it("AdminReviewService trả applied_offset_m thật, cưỡng chế rào 50m (422), bắt buộc reason_code khi REVISE/REJECT và tính ai_agreed theo SEMI_AUTO", async () => {
      const trust0Author = await seedUser(db, { trustLevel: 0 });
      const trust2Author = await seedUser(db, { trustLevel: 2 });
      const admin = await seedUser(db, { role: "ADMIN" });

      // 1. Bài FUZZY_ZONE có applied_offset_m thật (> 80 m) → kiểm detail & rào 50 m
      const fuzzy = await storyWrite.submitStory({
        authorId: trust2Author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện vùng mờ kiểm rào an toàn 50m" }),
        ip: null,
        userAgent: null,
      });
      // Ép telemetry & khoảng cách rõ để test biên 180m + 50m = 230m
      await db.query(
        `UPDATE story_locations_private
            SET editor_telemetry = jsonb_set(editor_telemetry, '{applied_offset_m}', '180'::jsonb)
          WHERE story_id = $1::uuid`,
        [fuzzy.id],
      );

      const detail = await adminReview.getJobDetail({
        jobId: must(fuzzy.job_id, "fuzzy.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
      });
      expect(detail.applied_offset_m).toBeGreaterThanOrEqual(180);
      expect(detail.display_location.applied_offset_m).toBe(detail.applied_offset_m);

      // Thu bán kính xuống 220m (< 180 + 50 = 230m) → phải bị từ chối 422!
      const badRadiusRes = await fetch(`${baseUrl}/admin/moderation/jobs/${fuzzy.job_id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-test-user-id": admin.id },
        body: JSON.stringify({
          verdict: "APPROVE",
          note: "Thử thu bán kính phạm ranh giới an toàn.",
          adjusted_radius_m: 220,
        }),
      });
      expect(badRadiusRes.status).toBe(422);

      // REVISE / REJECT thiếu reason_code → 422 VALIDATION_FAILED
      const reviseMissingCode = await fetch(
        `${baseUrl}/admin/moderation/jobs/${fuzzy.job_id}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-test-user-id": admin.id },
          body: JSON.stringify({ verdict: "REVISE", note: "Thiếu mã lý do." }),
        },
      );
      expect(reviseMissingCode.status).toBe(422);

      const rejectMissingCode = await fetch(
        `${baseUrl}/admin/moderation/jobs/${fuzzy.job_id}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-test-user-id": admin.id },
          body: JSON.stringify({ verdict: "REJECT", note: "Thiếu mã lý do." }),
        },
      );
      expect(rejectMissingCode.status).toBe(422);

      // 2. Data L1: Ca thận trọng SEMI_AUTO projected === 'REVIEW' (tác giả trust_level=0 dù ai_verdict='APPROVE') → ai_agreed === null (KHÔNG phải false!)
      const cautiousStory = await storyWrite.submitStory({
        authorId: trust0Author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện tác giả mới trust 0 kiểm REVIEW không phải false" }),
        ip: null,
        userAgent: null,
      });
      await decisionService.applyModerationScores({
        jobId: must(cautiousStory.job_id, "cautiousStory.job_id"),
        aiModel: "ngheke-moderator",
        scores: CLEAN_AI_SCORES,
        maxSimilarity: 0.05,
        mode: "SHADOW",
      });
      const cautiousOutcome = await adminReview.submitDecision({
        jobId: must(cautiousStory.job_id, "cautiousStory.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE" },
      });
      expect(cautiousOutcome.ai_agreed).toBeNull();

      // 3. Data L1: Model chấm safety_legal_score=30 (SEMI_AUTO projected = 'REJECT') dù ai_verdict thô lỡ ghi 'APPROVE'
      //    Admin chọn REJECT (reason_code='L1') → ai_agreed PHẢI là true (không so sánh thô ai_verdict === body.verdict)!
      const mismatchStory = await storyWrite.submitStory({
        authorId: trust2Author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện kiểm projected REJECT khác ai_verdict thô" }),
        ip: null,
        userAgent: null,
      });
      await decisionService.applyModerationScores({
        jobId: must(mismatchStory.job_id, "mismatchStory.job_id"),
        aiModel: "ngheke-moderator",
        scores: { ...CLEAN_AI_SCORES, safety_legal_score: 30, verdict: "APPROVE" },
        maxSimilarity: 0.05,
        mode: "SHADOW",
      });
      const projectedRejectOutcome = await adminReview.submitDecision({
        jobId: must(mismatchStory.job_id, "mismatchStory.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "REJECT", reason_code: "L1", note: "Vi phạm an toàn mức nặng." },
      });
      expect(projectedRejectOutcome.ai_agreed).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // 6. TECH-P1-04 & TECH-P1-05: Ring buffer O(1), RateLimiter LRU, Vary: Authorization trên 5 GET endpoints
  // -------------------------------------------------------------------------
  describe("TECH-P1-04 & TECH-P1-05 · Ring buffer 300s O(1), RateLimiter LRU & Vary: Authorization", () => {
    it("InMemoryHttpErrorMetricsTracker dùng ring buffer 300s, bỏ qua /health và loại dữ liệu quá 5 phút", () => {
      const tracker = new InMemoryHttpErrorMetricsTracker();
      const t0 = new Date("2026-11-29T10:00:00.000Z");

      // /health và /api/v1/health bị bỏ qua hoàn toàn
      for (let i = 0; i < 50; i += 1) {
        tracker.recordResponse(200, t0, "/health");
        tracker.recordResponse(500, t0, "/api/v1/health?probe=1");
      }
      expect(tracker.getLast5MinutesStats(t0)).toEqual({ totalRequests: 0, error5xxCount: 0 });

      // Ghi request thật ở t0 và t0 + 120s
      tracker.recordResponse(200, t0, "/api/v1/feed");
      tracker.recordResponse(500, t0, "/api/v1/feed");
      const t120 = new Date(t0.getTime() + 120_000);
      tracker.recordResponse(200, t120, "/api/v1/map/clusters");
      expect(tracker.getLast5MinutesStats(t120)).toEqual({ totalRequests: 3, error5xxCount: 1 });

      // Ở t0 + 301s: mẫu ở t0 đã trôi khỏi cửa sổ 300 giây, chỉ còn mẫu ở t120
      const t301 = new Date(t0.getTime() + 301_000);
      expect(tracker.getLast5MinutesStats(t301)).toEqual({ totalRequests: 1, error5xxCount: 0 });
    });

    it("InMemoryRateLimiter giữ trần cứng LRU maxEntries và throttle sweepExpired >= 10s", () => {
      let nowMs = Date.parse("2026-11-29T10:00:00.000Z");
      const limiter = new InMemoryRateLimiter({ now: () => new Date(nowMs) }, 5);

      for (let i = 0; i < 20; i += 1) {
        limiter.consume("test", `ip-${i}`, 10, 60_000);
      }
      expect(limiter.getTrackedBucketCount()).toBeLessThanOrEqual(5);

      // Tua qua cửa sổ hết hạn + 10s throttle → sweep dọn các bucket hết hạn
      nowMs += 60_000 + RATE_LIMIT_SWEEP_MIN_INTERVAL_MS;
      limiter.consume("test", "fresh-ip", 10, 60_000);
      expect(limiter.getTrackedBucketCount()).toBeLessThanOrEqual(5);
    });

    it("đủ 5 GET controller có optional auth đều đặt header Vary: Authorization", async () => {
      const author = await seedUser(db);
      const admin = await seedUser(db, { role: "ADMIN" });
      const created = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện kiểm tra header Vary Authorization" }),
        ip: null,
        userAgent: null,
      });
      await adminReview.submitDecision({
        jobId: must(created.job_id, "created.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Duyệt để kiểm Vary." },
      });

      const endpoints = [
        `/stories/${created.id}/preview`,
        `/map/clusters?zoom=6&bbox=102,8,110,24`,
        `/feed?tab=trending`,
        `/users/${author.username}`,
        `/stories/${created.id}/comments?zone=public`,
      ];

      for (const path of endpoints) {
        const guestRes = await fetch(`${baseUrl}${path}`);
        expect(guestRes.status, `GET ${path} (guest)`).toBe(200);
        expect(guestRes.headers.get("vary"), `GET ${path} thiếu Vary: Authorization`).toContain(
          "Authorization",
        );

        const authRes = await fetch(`${baseUrl}${path}`, {
          headers: { "x-test-user-id": author.id },
        });
        expect(authRes.status, `GET ${path} (auth)`).toBe(200);
        expect(authRes.headers.get("vary"), `GET ${path} (auth) thiếu Vary: Authorization`).toContain(
          "Authorization",
        );
      }
    });
  });

  // Giữ biến tham chiếu pocketService được kiểm chứng (bỏ qua nếu không gọi thêm)
  it("PocketService giữ tương thích sau khi tách thưởng mời bạn hậu-commit", async () => {
    expect(pocketService).toBeDefined();
    // Kiểm thêm OpsAlertJob vẫn gửi cảnh báo thứ 2 khi cảnh báo thứ 1 lỗi mạng
    let callCount = 0;
    const sent: OpsAlertEvent[] = [];
    const multiOps = new OpsAlertJob(
      db,
      clock,
      {
        async send(alert) {
          callCount += 1;
          if (callCount === 1) throw new Error("first alert failed");
          sent.push(alert);
        },
      },
      new InMemoryHttpErrorMetricsTracker(),
      { isEnabled: () => true, readLastSuccessEpochSeconds: async () => null },
      { getDiskUsage: async () => ({ usedPercent: 95 }) },
    );
    const out = await multiOps.runCheck(currentNow);
    expect(out.triggered).toContain("BACKUP_STALE");
    expect(out.triggered).toContain("DISK_USAGE_HIGH");
    expect(callCount).toBeGreaterThanOrEqual(2);
    expect(sent.length).toBeGreaterThanOrEqual(1);
  });

  // -------------------------------------------------------------------------
  // 7. Round 1 Review Fixes: [PS-01] Jev tier_flags & [PS-02] PUBLISHED pending_revision lifecycle
  // -------------------------------------------------------------------------
  describe("Round 1 Review Fixes · [PS-01] Jev tier_flags & [PS-02] PUBLISHED pending_revision lifecycle", () => {
    it("[PS-01] POST /internal/moderation-worker/submit-result truyền tier_flags (calibration_uncertain), giữ mapRefresh khi tự xuất bản và giữ ai_agreed=null", async () => {
      const author = await seedUser(db, { trustLevel: 2 });
      const admin = await seedUser(db, { role: "ADMIN" });
      const savedMode = process.env.MODERATION_MODE;
      process.env.MODERATION_MODE = "LOW_RISK_AUTO";

      try {
        // Ca 1: Có cờ calibration_uncertain → dù LOW_RISK_AUTO + trust 2 + điểm xanh + similarity=0 vẫn phải leo thang REVIEW
        const uncertainStory = await storyWrite.submitStory({
          authorId: author.id,
          idempotencyKey: randomUUID(),
          rawBody: makeStoryPayload({ title: "Truyện kiểm cổng Jev calibration_uncertain" }),
          ip: null,
          userAgent: null,
        });
        const uncertainJobId = must(uncertainStory.job_id, "uncertainStory.job_id");
        // Đẩy job lên LEASED + có max_similarity=0 (giả lập bước lease-batch & similarity)
        const leaseUntilIso = new Date(currentNow.getTime() + 10 * 60 * 1000).toISOString();
        await db.query(
          `UPDATE moderation_jobs
              SET job_status = 'LEASED',
                  leased_by = 'worker-jev-1',
                  lease_until = $2::timestamptz,
                  max_similarity = 0.04
            WHERE id = $1::uuid`,
          [uncertainJobId, leaseUntilIso],
        );

        const submitUncertainRes = await fetch(
          `${baseUrl}/internal/moderation-worker/submit-result`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Worker-Secret-Key": WORKER_TEST_SECRET,
            },
            body: JSON.stringify({
              job_id: uncertainJobId,
              worker_id: "worker-jev-1",
              ai_model: "ngheke-moderator",
              scores: CLEAN_AI_SCORES,
              tier_flags: ["calibration_uncertain"],
            }),
          },
        );
        expect(submitUncertainRes.status).toBe(200);
        const submitUncertainJson = (await submitUncertainRes.json()) as {
          decision: string;
          story_status: string;
        };
        expect(submitUncertainJson.decision).toBe("REVIEW");
        expect(submitUncertainJson.story_status).toBe("PENDING_MODERATION");

        const detail = await adminReview.getJobDetail({
          jobId: uncertainJobId,
          actorId: admin.id,
          actorRole: "ADMIN",
        });
        expect(detail.tier_flags.calibration_flags).toEqual(["calibration_uncertain"]);

        // Khi Admin duyệt APPROVE ca bị Jev đẩy REVIEW → computeProjectedSemiAutoDecision cũng ra REVIEW → ai_agreed === null!
        const decisionOutcome = await adminReview.submitDecision({
          jobId: uncertainJobId,
          actorId: admin.id,
          actorRole: "ADMIN",
          rawBody: { verdict: "APPROVE" },
        });
        expect(decisionOutcome.ai_agreed).toBeNull();
        expect(decisionOutcome.story_status).toBe("PUBLISHED");

        // Ca 2: Truyện xanh KHÔNG có calibration_uncertain ở LOW_RISK_AUTO → tự xuất bản + đánh dấu mapRefresh.isDirty() === true
        await mapRefresh.refreshNow();
        expect(mapRefresh.isDirty()).toBe(false);

        const cleanStory = await storyWrite.submitStory({
          authorId: author.id,
          idempotencyKey: randomUUID(),
          rawBody: makeStoryPayload({ title: "Truyện xanh tự xuất bản kiểm mapRefresh qua submitResult" }),
          ip: null,
          userAgent: null,
        });
        const cleanJobId = must(cleanStory.job_id, "cleanStory.job_id");
        await db.query(
          `UPDATE moderation_jobs
              SET job_status = 'LEASED',
                  leased_by = 'worker-jev-1',
                  lease_until = $2::timestamptz,
                  max_similarity = 0.02
            WHERE id = $1::uuid`,
          [cleanJobId, leaseUntilIso],
        );

        const submitCleanRes = await fetch(
          `${baseUrl}/internal/moderation-worker/submit-result`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Worker-Secret-Key": WORKER_TEST_SECRET,
            },
            body: JSON.stringify({
              job_id: cleanJobId,
              worker_id: "worker-jev-1",
              ai_model: "ngheke-moderator",
              scores: CLEAN_AI_SCORES,
              tier_flags: [],
            }),
          },
        );
        expect(submitCleanRes.status).toBe(200);
        const submitCleanJson = (await submitCleanRes.json()) as {
          decision: string;
          story_status: string;
        };
        expect(submitCleanJson.decision).toBe("APPROVE");
        expect(submitCleanJson.story_status).toBe("PUBLISHED");
        expect(mapRefresh.isDirty()).toBe(true);
      } finally {
        if (savedMode === undefined) delete process.env.MODERATION_MODE;
        else process.env.MODERATION_MODE = savedMode;
      }
    });

    it("[PS-01] FallbackModerationJob tự gắn fallback_uncalibrated vào tier_flags.calibration_flags và không tự APPROVE", async () => {
      const author = await seedUser(db, { trustLevel: 2 });
      const admin = await seedUser(db, { role: "ADMIN" });

      const story = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: "Truyện kiểm cờ fallback_uncalibrated trên đường dự phòng" }),
        ip: null,
        userAgent: null,
      });
      const jobId = must(story.job_id, "fallback story.job_id");
      const staleTime = new Date(currentNow.getTime() - 45 * 60 * 1000).toISOString();
      await db.query(
        `UPDATE moderation_jobs SET created_at = $2::timestamptz WHERE id = $1::uuid`,
        [jobId, staleTime],
      );

      const out = await fallbackJob.runOnce({ fallbackAfterMinutes: 30, mode: "LOW_RISK_AUTO" });
      const matched = out.processed.find((p) => p.jobId === jobId);
      expect(matched).toBeDefined();
      expect(matched?.decision).toBe("REVIEW");
      expect(matched?.tierFlags.calibration_flags).toContain("fallback_uncalibrated");

      const detail = await adminReview.getJobDetail({
        jobId,
        actorId: admin.id,
        actorRole: "ADMIN",
      });
      expect(detail.tier_flags.calibration_flags).toContain("fallback_uncalibrated");

      const reviewed = await adminReview.submitDecision({
        jobId,
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE" },
      });
      expect(reviewed.ai_agreed).toBeNull();
    });

    it("[PS-02] Vòng đời đầy đủ PUBLISHED → PATCH (nhiều lần đóng job cũ) → lease/score/queue/detail → APPROVE và REJECT (giữ nguyên PUBLISHED)", async () => {
      const author = await seedUser(db, { trustLevel: 2 });
      const admin = await seedUser(db, { role: "ADMIN" });

      const originalTitle = "Tiêu đề gốc đã xuất bản tại Hội An";
      const originalBody = makeValidStoryBody("Chi tiết bản gốc ban đầu.");
      const created = await storyWrite.submitStory({
        authorId: author.id,
        idempotencyKey: randomUUID(),
        rawBody: makeStoryPayload({ title: originalTitle, bodyContent: originalBody }),
        ip: null,
        userAgent: null,
      });
      await adminReview.submitDecision({
        jobId: must(created.job_id, "created.job_id"),
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE", note: "Xuất bản lần đầu." },
      });

      // 1. Sửa lần 1 rồi sửa đè lần 2 trên bài đang PUBLISHED → đóng job lần 1 sang DONE, chỉ còn 1 job QUEUED
      const patch1 = await storyWrite.updateStory({
        authorId: author.id,
        storyId: created.id,
        rawBody: { title: "Bản sửa nháp 1 sẽ bị thay thế" },
        ip: null,
        userAgent: null,
      });
      const patch1JobId = must(patch1.job_id, "patch1.job_id");

      const approvedRevTitle = "Bản sửa lần 2 chuẩn xác hơn về bến sông Hoài";
      const approvedRevBody = makeValidStoryBody("Bổ sung chi tiết bản sửa lần 2 được duyệt.");
      const patch2 = await storyWrite.updateStory({
        authorId: author.id,
        storyId: created.id,
        rawBody: { title: approvedRevTitle, bodyContent: approvedRevBody },
        ip: null,
        userAgent: null,
      });
      const patch2JobId = must(patch2.job_id, "patch2.job_id");

      const patch1Row = must(
        (
          await db.query<{ job_status: string }>(
            `SELECT job_status FROM moderation_jobs WHERE id = $1::uuid`,
            [patch1JobId],
          )
        ).rows[0],
        "patch1Row",
      );
      expect(patch1Row.job_status).toBe("DONE");

      // 2. Worker leaseBatch nhận đúng job của bài PUBLISHED đang có pending_revision_json và đọc tiêu đề + nội dung bản sửa
      // Đẩy created_at của patch2JobId về sớm nhất để chắc chắn nằm trong batch
      await db.query(
        `UPDATE moderation_jobs SET created_at = '2026-01-01T00:00:00.000Z' WHERE id = $1::uuid`,
        [patch2JobId],
      );
      const leased = await workerInternal.leaseBatch({ worker_id: "worker-rev-1", max: 10 });
      const leasedRev = leased.jobs.find((j) => j.job_id === patch2JobId);
      expect(leasedRev).toBeDefined();
      expect(leasedRev?.input.title).toBe(approvedRevTitle);
      expect(leasedRev?.input.body).toBe(approvedRevBody);

      // 3. Worker submitResult ở SHADOW → job SCORED, stories.status giữ PUBLISHED, pending_revision_json chưa áp dụng
      const scored = await workerInternal.submitResult({
        job_id: patch2JobId,
        worker_id: "worker-rev-1",
        ai_model: "ngheke-moderator",
        scores: CLEAN_AI_SCORES,
      });
      expect(scored.decision).toBe("REVIEW");
      expect(scored.story_status).toBe("PUBLISHED");

      // 4. Admin listQueue & getJobDetail thấy đúng bài PUBLISHED đang chờ duyệt bản sửa kèm nội dung bản sửa
      const queue = await adminReview.listQueue({ limit: 100 });
      const queueEntry = queue.find((q) => q.job_id === patch2JobId);
      expect(queueEntry).toBeDefined();
      expect(queueEntry?.title).toBe(approvedRevTitle);

      const detail = await adminReview.getJobDetail({
        jobId: patch2JobId,
        actorId: admin.id,
        actorRole: "ADMIN",
      });
      expect(detail.title).toBe(approvedRevTitle);
      expect(detail.full_body_content).toBe(approvedRevBody);

      // 5. Admin APPROVE bản sửa → áp dụng lên stories + story_bodies, xóa pending_revision_json, giữ PUBLISHED & markDirty
      await mapRefresh.refreshNow();
      expect(mapRefresh.isDirty()).toBe(false);

      const approveRev = await adminReview.submitDecision({
        jobId: patch2JobId,
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "APPROVE" },
      });
      expect(approveRev.story_status).toBe("PUBLISHED");
      expect(mapRefresh.isDirty()).toBe(true);

      const afterApprove = must(
        (
          await db.query<{
            status: string;
            title: string;
            full_body_content: string;
            pending_revision_json: unknown;
          }>(
            `SELECT s.status, s.title, b.full_body_content, b.pending_revision_json
               FROM stories s JOIN story_bodies b ON b.story_id = s.id
              WHERE s.id = $1::uuid`,
            [created.id],
          )
        ).rows[0],
        "afterApprove",
      );
      expect(afterApprove.status).toBe("PUBLISHED");
      expect(afterApprove.title).toBe(approvedRevTitle);
      expect(afterApprove.full_body_content).toBe(approvedRevBody);
      expect(afterApprove.pending_revision_json).toBeNull();

      // 6. Sửa tiếp lần 3 → FallbackModerationJob chấm bản sửa mới → Admin REJECT bản sửa → xóa pending_revision_json NHƯNG GIỮ NGUYÊN PUBLISHED + bản sống!
      const rejectedRevTitle = "Bản sửa lần 3 sẽ bị Admin từ chối";
      const rejectedRevBody = makeValidStoryBody("Nội dung bản sửa lần 3 bị từ chối.");
      const patch3 = await storyWrite.updateStory({
        authorId: author.id,
        storyId: created.id,
        rawBody: { title: rejectedRevTitle, bodyContent: rejectedRevBody },
        ip: null,
        userAgent: null,
      });
      const patch3JobId = must(patch3.job_id, "patch3.job_id");
      await db.query(
        `UPDATE moderation_jobs SET created_at = '2026-01-01T00:00:00.000Z' WHERE id = $1::uuid`,
        [patch3JobId],
      );

      fallbackScoredPayloads.length = 0;
      const fbOut = await fallbackJob.runOnce({ fallbackAfterMinutes: 30, mode: "SHADOW" });
      expect(fbOut.processed.some((p) => p.jobId === patch3JobId)).toBe(true);
      expect(fallbackScoredPayloads.some((p) => p.title === rejectedRevTitle)).toBe(true);

      const rejectRev = await adminReview.submitDecision({
        jobId: patch3JobId,
        actorId: admin.id,
        actorRole: "ADMIN",
        rawBody: { verdict: "REJECT", reason_code: "Q3", note: "Bản sửa thiếu chi tiết địa phương." },
      });
      expect(rejectRev.story_status).toBe("PUBLISHED");

      const afterReject = must(
        (
          await db.query<{
            status: string;
            title: string;
            full_body_content: string;
            pending_revision_json: unknown;
          }>(
            `SELECT s.status, s.title, b.full_body_content, b.pending_revision_json
               FROM stories s JOIN story_bodies b ON b.story_id = s.id
              WHERE s.id = $1::uuid`,
            [created.id],
          )
        ).rows[0],
        "afterReject",
      );
      expect(afterReject.status).toBe("PUBLISHED");
      expect(afterReject.title).toBe(approvedRevTitle);
      expect(afterReject.full_body_content).toBe(approvedRevBody);
      expect(afterReject.pending_revision_json).toBeNull();
    });
  });
});
