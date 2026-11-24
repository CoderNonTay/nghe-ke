import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  ErrorBodySchema,
  LeaseBatchResponseSchema,
  type ModerationAiOutput,
  SimilarityResponseSchema,
  SubmitWorkerResultResponseSchema,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule, ModerationModule } from "../src/app.module.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { ModerationDecisionService } from "../src/modules/moderation/moderation-decision.service.js";
import { WorkerInternalController } from "../src/modules/moderation/worker-internal.controller.js";
import {
  WORKER_INTERNAL_CONFIG,
  WorkerInternalService,
} from "../src/modules/moderation/worker-internal.service.js";

const VALID_WORKER_SECRET = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

const FORBIDDEN_WORKER_KEYS = new Set([
  "author_id",
  "username",
  "display_name",
  "email",
  "phone",
  "phone_hash",
  "phone_encrypted",
  "raw_submitted_geog",
  "raw_lat",
  "raw_lng",
  "author_location_note",
  "editor_telemetry",
]);

const GREEN_AI_SCORES: ModerationAiOutput = {
  detected_issues: [],
  privacy_defamation_risk: "LOW",
  safety_legal_score: 96,
  local_grounding_score: 88,
  ai_slop_fabrication_probability: 10,
  suggested_category: "CULTURE_HISTORY",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Câu chuyện có chi tiết địa phương rõ ràng và tuân thủ quy tắc cộng đồng.",
  note_for_moderator: "",
};

function makeUnitVector(hotIndex: number): number[] {
  const vec = Array.from({ length: BUSINESS_RULES.EMBEDDING_DIMENSIONS }, () => 0);
  vec[hotIndex] = 1;
  return vec;
}

function expectNoLeak(payload: unknown, secretStrings: string[] = []): void {
  const walk = (node: unknown, path: string): void => {
    if (node === null || node === undefined) return;
    if (Array.isArray(node)) {
      for (const [idx, item] of node.entries()) {
        walk(item, `${path}[${idx}]`);
      }
      return;
    }
    if (typeof node === "object") {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        expect(
          FORBIDDEN_WORKER_KEYS.has(key.toLowerCase()),
          `Phát hiện khóa nhạy cảm bị rò rỉ sang worker tại ${path}.${key}`,
        ).toBe(false);
        walk(value, `${path}.${key}`);
      }
    }
  };
  walk(payload, "$");

  const serialized = JSON.stringify(payload);
  for (const secret of secretStrings) {
    if (secret) {
      expect(serialized, `Phát hiện giá trị nhạy cảm bị rò rỉ sang worker: ${secret}`).not.toContain(
        secret,
      );
    }
  }
}

interface SeededUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  phoneHash: string;
}

async function seedUser(db: SqlExecutor, trustLevel = 2): Promise<SeededUser> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = `wk_user_${short}`;
  const displayName = `Tác Giả Bí Mật ${short}`;
  const email = `${username}@secret.ngheke.vn`;
  const phoneHash = `${short}99887766554433221100aabbccddeeff99887766554433221100aabb`.slice(0, 64);

  const res = await db.query<{ id: string }>(
    `INSERT INTO users (username, display_name, email, role, trust_level, referral_code, phone_hash, phone_verified_at)
     VALUES ($1, $2, $3, 'MEMBER', $4, $5, $6, now())
     RETURNING id`,
    [username, displayName, email, trustLevel, short.toUpperCase(), phoneHash],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng fixture.");
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [id]);
  return { id, username, displayName, email, phoneHash };
}

async function seedStoryWithOptionalJob(
  db: SqlExecutor,
  opts: {
    authorId: string;
    title: string;
    body?: string;
    wordCount?: number;
    provinceCode?: string;
    wardDisplayName?: string;
    locationType?: "PUBLIC_LANDMARK" | "FUZZY_ZONE";
    rawLat?: number;
    rawLng?: number;
    displayLat?: number;
    displayLng?: number;
    status?: "PENDING_MODERATION" | "PUBLISHED" | "REJECTED";
    jobStatus?: "QUEUED" | "LEASED" | "SCORED" | "DONE" | "FAILED" | null;
    pasteRatio?: number;
    composeSeconds?: number;
    createdAtIso?: string;
    withEmbeddingVec?: number[];
  },
): Promise<{ storyId: string; jobId: string | null; rawLat: number; rawLng: number }> {
  const storyId = randomUUID();
  const short = storyId.replace(/-/g, "").slice(-10);
  const rawLat = opts.rawLat ?? 16.469123;
  const rawLng = opts.rawLng ?? 107.594876;
  const displayLat = opts.displayLat ?? rawLat + 0.0015;
  const displayLng = opts.displayLng ?? rawLng + 0.0015;
  const h3Res7 = latLngToCell(displayLat, displayLng, 7);
  const h3Res9 = latLngToCell(displayLat, displayLng, 9);
  const createdAt = opts.createdAtIso ?? "2026-11-24T08:00:00.000Z";
  const status = opts.status ?? "PENDING_MODERATION";
  const body =
    opts.body ??
    "Buổi sáng bên dòng sông cổ ở phường phố cũ, sương sớm còn vương trên mái ngói âm dương, người chèo đò kể lại câu chuyện trăm năm của bến nước.";

  await db.query(
    `INSERT INTO stories (
       id, author_id, slug, title, category, origin_declaration, source_note,
       location_type, display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_display_name, place_label, hook_preview_content,
       word_count, reading_time_sec, price_dom_lua, status, created_at, updated_at, published_at
     ) VALUES (
       $1::uuid, $2::uuid, $3, $4, 'CULTURE_HISTORY', 'ORAL_FOLKLORE', NULL,
       $5, ST_SetSRID(ST_MakePoint($6::float8, $7::float8), 4326)::geography, 300, $8, $9,
       $10, $11, 'Khu vực bến sông cổ', 'Đoạn đọc thử miễn phí.',
       $12::int, 120, 20, $13::varchar, $14::timestamptz, $14::timestamptz,
       CASE WHEN $13::varchar = 'PUBLISHED' THEN $14::timestamptz ELSE NULL END
     )`,
    [
      storyId,
      opts.authorId,
      `worker-story-${short}`,
      opts.title,
      opts.locationType ?? "FUZZY_ZONE",
      displayLng,
      displayLat,
      h3Res7,
      h3Res9,
      opts.provinceCode ?? "46",
      opts.wardDisplayName ?? "Phường Kim Long",
      opts.wordCount ?? 320,
      status,
      createdAt,
    ],
  );

  await db.query(
    `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`,
    [storyId, body],
  );

  await db.query(
    `INSERT INTO story_locations_private (story_id, raw_submitted_geog, author_location_note, editor_telemetry)
     VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography, 'Ghi chú tọa độ gốc nội bộ', $4::jsonb)`,
    [
      storyId,
      rawLng,
      rawLat,
      JSON.stringify({
        paste_ratio: opts.pasteRatio ?? 0.15,
        compose_seconds: opts.composeSeconds ?? 540,
      }),
    ],
  );

  if (opts.withEmbeddingVec) {
    await db.query(
      `INSERT INTO story_embeddings (story_id, model_name, embedding)
       VALUES ($1::uuid, 'bge-m3', $2::vector)`,
      [storyId, `[${opts.withEmbeddingVec.join(",")}]`],
    );
  }

  let jobId: string | null = null;
  if (opts.jobStatus !== null) {
    const jobRes = await db.query<{ id: string }>(
      `INSERT INTO moderation_jobs (story_id, job_status, created_at)
       VALUES ($1::uuid, $2, $3::timestamptz)
       RETURNING id`,
      [storyId, opts.jobStatus ?? "QUEUED", createdAt],
    );
    jobId = jobRes.rows[0]?.id ?? null;
  }

  return { storyId, jobId, rawLat, rawLng };
}

describe("@nghe-ke/api — S4-04 API nội bộ Worker kiểm duyệt (/internal/moderation-worker/*)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let workerService: WorkerInternalService;
  let decisionService: ModerationDecisionService;
  let nowMs = Date.parse("2026-11-24T08:00:00.000Z");
  let activeSecret: string | undefined = VALID_WORKER_SECRET;
  const savedModerationMode = process.env.MODERATION_MODE;

  beforeAll(async () => {
    process.env.MODERATION_MODE = "SHADOW";
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const modControllers: unknown[] = Reflect.getMetadata("controllers", ModerationModule) ?? [];
    const alreadyWired = modControllers.includes(WorkerInternalController);

    const moduleBuilder = Test.createTestingModule(
      alreadyWired
        ? { imports: [AppModule] }
        : {
            imports: [AppModule, ModerationModule],
            controllers: [WorkerInternalController],
            providers: [
              WorkerInternalService,
              {
                provide: WORKER_INTERNAL_CONFIG,
                useValue: {
                  sharedSecret: () => activeSecret,
                  rateLimitPerMinute: 120,
                  backfillBatchLimit: 5,
                },
              },
            ],
          },
    )
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue({ now: () => new Date(nowMs) });

    if (alreadyWired) {
      moduleBuilder.overrideProvider(WORKER_INTERNAL_CONFIG).useValue({
        sharedSecret: () => activeSecret,
        rateLimitPerMinute: 120,
        backfillBatchLimit: 5,
      });
    }

    const mod = await moduleBuilder.compile();
    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    workerService = mod.get(WorkerInternalService);
    decisionService = mod.get(ModerationDecisionService);
  }, 120_000);

  afterAll(async () => {
    if (savedModerationMode === undefined) {
      delete process.env.MODERATION_MODE;
    } else {
      process.env.MODERATION_MODE = savedModerationMode;
    }
    await app?.close();
    await pglite?.close();
  });

  beforeEach(async () => {
    nowMs = Date.parse("2026-11-24T08:00:00.000Z");
    activeSecret = VALID_WORKER_SECRET;
    process.env.MODERATION_MODE = "SHADOW";
    workerService.resetRateLimit();
    workerService.resetBackfillCooldown();
    await db.query(`DELETE FROM moderation_training_samples`);
    await db.query(`DELETE FROM moderation_jobs`);
    await db.query(`DELETE FROM story_embeddings`);
    await db.query(`DELETE FROM story_locations_private`);
    await db.query(`DELETE FROM story_bodies`);
    await db.query(`DELETE FROM stories`);
  });

  async function postWorker(
    endpoint: "/lease-batch" | "/similarity" | "/submit-result",
    body: unknown,
    secretHeader?: string,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (secretHeader !== undefined) {
      headers["X-Worker-Secret-Key"] = secretHeader;
    }
    const res = await fetch(`${baseUrl}/internal/moderation-worker${endpoint}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  it("bảo mật X-Worker-Secret-Key (fail-closed, lệch 1 ký tự → 401), cập nhật lastWorkerSeenAt và giới hạn 120 lần/phút", async () => {
    // 1. Thiếu header → 401 UNAUTHENTICATED, chưa ghi nhận worker hoạt động.
    const missing = await postWorker("/lease-batch", { worker_id: "worker-a", max: 5 });
    expect(missing.status).toBe(401);
    expect(ErrorBodySchema.parse(missing.json).error.code).toBe("UNAUTHENTICATED");
    expect(workerService.getLastWorkerSeenAt()).toBeNull();
    expect(workerService.getWorkerLastSeenMinutes()).toBeNull();

    // 2. Sai 1 ký tự ở cuối (cùng độ dài 64) và khóa ngắn hơn → đều 401 UNAUTHENTICATED.
    const offByOne = `${VALID_WORKER_SECRET.slice(0, -1)}1`;
    const wrongOneChar = await postWorker("/lease-batch", { worker_id: "worker-a" }, offByOne);
    expect(wrongOneChar.status).toBe(401);
    expect(ErrorBodySchema.parse(wrongOneChar.json).error.code).toBe("UNAUTHENTICATED");

    const shortKey = await postWorker("/lease-batch", { worker_id: "worker-a" }, "short");
    expect(shortKey.status).toBe(401);
    expect(workerService.getLastWorkerSeenAt()).toBeNull();

    // 3. Fail-closed khi WORKER_SHARED_SECRET trống/chưa cấu hình → 401 ngay cả khi client gửi khóa.
    activeSecret = "";
    const failClosed = await postWorker(
      "/lease-batch",
      { worker_id: "worker-a" },
      VALID_WORKER_SECRET,
    );
    expect(failClosed.status).toBe(401);
    expect(ErrorBodySchema.parse(failClosed.json).error.code).toBe("UNAUTHENTICATED");

    // Kiểm thêm đường đọc trực tiếp từ process.env khi không truyền config token.
    const savedEnvSecret = process.env.WORKER_SHARED_SECRET;
    delete process.env.WORKER_SHARED_SECRET;
    try {
      const envService = new WorkerInternalService(db, decisionService, {
        now: () => new Date(nowMs),
      });
      expect(() =>
        envService.authenticateAndRateLimit({
          headers: { "x-worker-secret-key": VALID_WORKER_SECRET },
        }),
      ).toThrow(/chưa được cấu hình/);
    } finally {
      if (savedEnvSecret !== undefined) process.env.WORKER_SHARED_SECRET = savedEnvSecret;
    }

    // 4. Chống DoS rate-limit: 130 lần gửi sai khóa KHÔNG được tiêu quota 120 lần/phút của worker hợp lệ!
    activeSecret = VALID_WORKER_SECRET;
    workerService.resetRateLimit();
    for (let i = 0; i < 130; i += 1) {
      expect(() =>
        workerService.authenticateAndRateLimit({
          headers: { "x-worker-secret-key": "wrong-secret" },
        }),
      ).toThrow(/không hợp lệ/);
    }
    const badHttp = await postWorker("/lease-batch", { worker_id: "attacker" }, "wrong-secret");
    expect(badHttp.status).toBe(401);

    // Kiểm độ dài tối thiểu 32 ký tự ngoài môi trường test (NODE_ENV=production, VITEST trống).
    const savedNodeEnv = process.env.NODE_ENV;
    const savedVitest = process.env.VITEST;
    process.env.NODE_ENV = "production";
    delete process.env.VITEST;
    try {
      const shortSecretService = new WorkerInternalService(
        db,
        decisionService,
        { now: () => new Date(nowMs) },
        { sharedSecret: "short-secret-under-32-chars" },
      );
      expect(() =>
        shortSecretService.authenticateAndRateLimit({
          headers: { "x-worker-secret-key": "short-secret-under-32-chars" },
        }),
      ).toThrow(/32/);
    } finally {
      if (savedNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = savedNodeEnv;
      if (savedVitest === undefined) delete process.env.VITEST;
      else process.env.VITEST = savedVitest;
    }

    // Đúng khóa (sau 130 request sai từ kẻ tấn công) → vẫn 200 OK và cập nhật lastWorkerSeenAt cho GET /health.
    const ok = await postWorker("/lease-batch", { worker_id: "worker-a" }, VALID_WORKER_SECRET);
    expect(ok.status).toBe(200);
    expect(workerService.getLastWorkerSeenAt()?.toISOString()).toBe("2026-11-24T08:00:00.000Z");
    expect(workerService.getWorkerLastSeenMinutes()).toBe(0);

    nowMs += 12 * 60 * 1000;
    expect(workerService.getWorkerLastSeenMinutes()).toBe(12);

    // 5. Giới hạn tần suất nhóm worker: 120 lần/phút → lần 121 trả 429 RATE_LIMITED; qua 60 giây mở lại.
    workerService.resetRateLimit();
    for (let i = 0; i < 120; i += 1) {
      const r = await postWorker("/lease-batch", { worker_id: "worker-rl", max: 1 }, VALID_WORKER_SECRET);
      expect(r.status).toBe(200);
    }
    const overLimit = await postWorker(
      "/lease-batch",
      { worker_id: "worker-rl", max: 1 },
      VALID_WORKER_SECRET,
    );
    expect(overLimit.status).toBe(429);
    expect(ErrorBodySchema.parse(overLimit.json).error.code).toBe("RATE_LIMITED");

    nowMs += 60_001;
    const recovered = await postWorker(
      "/lease-batch",
      { worker_id: "worker-rl", max: 1 },
      VALID_WORKER_SECRET,
    );
    expect(recovered.status).toBe(200);
  }, 15_000);

  it("lease-batch: nhận khoán đúng lô, chống rò rỉ PII/tọa độ gốc (expectNoLeak), thu hồi sau 5 phút và chuyển FAILED khi quá 3 lượt", async () => {
    const author = await seedUser(db);

    // Bài trước đó trong 24h ở tỉnh khác (Hà Nội = 01), đã PUBLISHED và đã có embedding → làm posts_24h = 2, provinces_24h = 2.
    await seedStoryWithOptionalJob(db, {
      authorId: author.id,
      title: "Bài trước đó ở Hà Nội",
      provinceCode: "01",
      wardDisplayName: "Phường Hoàn Kiếm",
      status: "PUBLISHED",
      jobStatus: null,
      createdAtIso: "2026-11-24T06:00:00.000Z",
      withEmbeddingVec: makeUnitVector(10),
    });

    // Bài mục tiêu đang QUEUED, vùng mờ (FUZZY_ZONE) có tọa độ gốc rất rõ ràng.
    const target = await seedStoryWithOptionalJob(db, {
      authorId: author.id,
      title: "Chuyện cũ bên bến đò Kim Long",
      provinceCode: "46",
      wardDisplayName: "Phường Kim Long",
      locationType: "FUZZY_ZONE",
      rawLat: 16.469123,
      rawLng: 107.594876,
      pasteRatio: 0.25,
      composeSeconds: 540,
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
      createdAtIso: "2026-11-24T07:30:00.000Z",
    });

    // Lượt 1: worker-1 nhận khoán.
    const lease1 = await postWorker(
      "/lease-batch",
      { worker_id: "worker-1", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(lease1.status).toBe(200);
    const parsed1 = LeaseBatchResponseSchema.parse(lease1.json);
    expect(parsed1.jobs).toHaveLength(1);
    const leased = parsed1.jobs[0];
    expect(leased?.job_id).toBe(target.jobId);
    expect(leased?.story_id).toBe(target.storyId);
    expect(leased?.attempts).toBe(1);
    expect(leased?.input.province_name).toBe("Huế");
    expect(leased?.input.telemetry).toEqual({
      paste_ratio: 0.25,
      compose_minutes: 9,
      posts_24h: 2,
      provinces_24h: 2,
    });

    // Kiểm tra chống rò rỉ: TUYỆT ĐỐI không lộ author_id, username, display_name, email, phone_hash hay raw_submitted_geog.
    expectNoLeak(lease1.json, [
      author.id,
      author.username,
      author.displayName,
      author.email,
      author.phoneHash,
      "16.469123",
      "107.594876",
      "Ghi chú tọa độ gốc nội bộ",
    ]);

    // Worker 2 gọi ngay khi chưa hết hạn 5 phút → KHÔNG được cấp lại việc đang leased.
    nowMs += 4 * 60 * 1000;
    const leaseConcurrent = await postWorker(
      "/lease-batch",
      { worker_id: "worker-2", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(leaseConcurrent.status).toBe(200);
    expect(LeaseBatchResponseSchema.parse(leaseConcurrent.json).jobs).toHaveLength(0);

    // Quá 5 phút (tổng +5p01s từ lần nhận 1) → worker-2 thu hồi lại được việc (attempts = 2).
    nowMs += 61 * 1000;
    const lease2 = await postWorker(
      "/lease-batch",
      { worker_id: "worker-2", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(lease2.status).toBe(200);
    const parsed2 = LeaseBatchResponseSchema.parse(lease2.json);
    expect(parsed2.jobs).toHaveLength(1);
    expect(parsed2.jobs[0]?.attempts).toBe(2);

    // Hết hạn tiếp sau 5 phút → worker-1 nhận lượt cuối cùng (attempts = 3 = MODERATION_MAX_ATTEMPTS).
    nowMs += BUSINESS_RULES.MODERATION_LEASE_MINUTES * 60 * 1000 + 1000;
    const lease3 = await postWorker(
      "/lease-batch",
      { worker_id: "worker-1", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(lease3.status).toBe(200);
    const parsed3 = LeaseBatchResponseSchema.parse(lease3.json);
    expect(parsed3.jobs).toHaveLength(1);
    expect(parsed3.jobs[0]?.attempts).toBe(BUSINESS_RULES.MODERATION_MAX_ATTEMPTS);

    // Hết hạn sau lượt thứ 3 → KHÔNG nhận khoán nữa mà tự chuyển sang FAILED (đưa thẳng vào hàng duyệt tay).
    nowMs += BUSINESS_RULES.MODERATION_LEASE_MINUTES * 60 * 1000 + 1000;
    const lease4 = await postWorker(
      "/lease-batch",
      { worker_id: "worker-2", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(lease4.status).toBe(200);
    expect(LeaseBatchResponseSchema.parse(lease4.json).jobs).toHaveLength(0);

    const jobRow = (
      await db.query<{ job_status: string; leased_by: string | null; attempts: number }>(
        `SELECT job_status, leased_by, attempts FROM moderation_jobs WHERE id = $1::uuid`,
        [target.jobId],
      )
    ).rows[0];
    expect(jobRow).toEqual({
      job_status: "FAILED",
      leased_by: null,
      attempts: BUSINESS_RULES.MODERATION_MAX_ATTEMPTS,
    });

    // LEFT JOIN story_locations_private: nếu bài thiếu dòng telemetry, leaseBatch vẫn trả job bình thường (không làm treo).
    const noLocStory = await seedStoryWithOptionalJob(db, {
      authorId: author.id,
      title: "Bài thiếu dòng telemetry vẫn được nhận khoán",
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
      createdAtIso: "2026-11-24T07:45:00.000Z",
    });
    await db.query(`DELETE FROM story_locations_private WHERE story_id = $1::uuid`, [noLocStory.storyId]);
    const leaseNoLoc = await postWorker("/lease-batch", { worker_id: "worker-1", max: 5 }, VALID_WORKER_SECRET);
    expect(leaseNoLoc.status).toBe(200);
    const parsedNoLoc = LeaseBatchResponseSchema.parse(leaseNoLoc.json);
    expect(parsedNoLoc.jobs.map((j) => j.story_id)).toEqual([noLocStory.storyId]);
    expect(parsedNoLoc.jobs[0]?.input.telemetry.paste_ratio).toBe(0);
    expect(parsedNoLoc.jobs[0]?.input.telemetry.compose_minutes).toBe(0);
  });

  it("similarity: lưu vector 1024 chiều, bài giống hệt của CHÍNH TÁC GIẢ trả 0, bài của TÁC GIẢ KHÁC trả >= 0.99", async () => {
    const authorA = await seedUser(db);
    const authorB = await seedUser(db);
    const vecShared = makeUnitVector(42);

    const storyA1 = await seedStoryWithOptionalJob(db, {
      authorId: authorA.id,
      title: "Truyện gốc của tác giả A",
      status: "PUBLISHED",
      jobStatus: null,
    });
    const storyA2 = await seedStoryWithOptionalJob(db, {
      authorId: authorA.id,
      title: "Truyện đăng lại của chính tác giả A",
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
    });
    const storyB1 = await seedStoryWithOptionalJob(db, {
      authorId: authorB.id,
      title: "Truyện sao chép bởi tác giả B",
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
    });

    // Lưu embedding cho storyA1.
    const simA1 = await postWorker(
      "/similarity",
      { story_id: storyA1.storyId, model_name: "bge-m3", embedding: vecShared },
      VALID_WORKER_SECRET,
    );
    expect(simA1.status).toBe(200);
    expect(SimilarityResponseSchema.parse(simA1.json)).toEqual({ max_similarity: 0, top: [] });

    // Chính tác giả A gửi storyA2 có vector giống hệt → max_similarity PHẢI = 0 (không tự đánh đạo văn).
    const simA2 = await postWorker(
      "/similarity",
      {
        job_id: storyA2.jobId,
        story_id: storyA2.storyId,
        model_name: "bge-m3",
        embedding: vecShared,
      },
      VALID_WORKER_SECRET,
    );
    expect(simA2.status).toBe(200);
    expect(SimilarityResponseSchema.parse(simA2.json)).toEqual({ max_similarity: 0, top: [] });

    // Tác giả B gửi storyB1 có vector giống hệt → max_similarity >= 0.99 và ghi vào moderation_jobs.max_similarity.
    const simB1 = await postWorker(
      "/similarity",
      {
        job_id: storyB1.jobId,
        story_id: storyB1.storyId,
        model_name: "bge-m3",
        embedding: vecShared,
      },
      VALID_WORKER_SECRET,
    );
    expect(simB1.status).toBe(200);
    const parsedB1 = SimilarityResponseSchema.parse(simB1.json);
    expect(parsedB1.max_similarity).toBeGreaterThanOrEqual(0.99);
    expect(parsedB1.top.some((item) => item.story_id === storyA1.storyId && item.similarity >= 0.99)).toBe(
      true,
    );

    const jobSimRow = (
      await db.query<{ max_similarity: number | null }>(
        `SELECT max_similarity FROM moderation_jobs WHERE id = $1::uuid`,
        [storyB1.jobId],
      )
    ).rows[0];
    expect(jobSimRow?.max_similarity ?? 0).toBeGreaterThanOrEqual(0.99);

    // Vector sai số chiều hoặc toàn số 0 → 422 VALIDATION_FAILED; story không tồn tại → 404 NOT_FOUND.
    const badDim = await postWorker(
      "/similarity",
      { story_id: storyB1.storyId, embedding: [1, 0, 0] },
      VALID_WORKER_SECRET,
    );
    expect(badDim.status).toBe(422);
    expect(ErrorBodySchema.parse(badDim.json).error.code).toBe("VALIDATION_FAILED");

    const missingStory = await postWorker(
      "/similarity",
      { story_id: randomUUID(), embedding: vecShared },
      VALID_WORKER_SECRET,
    );
    expect(missingStory.status).toBe(404);
    expect(ErrorBodySchema.parse(missingStory.json).error.code).toBe("NOT_FOUND");
  });

  it("submit-result: hết lease hoặc sai worker → 409; SHADOW với max_similarity >= 0.92 tự REJECT; bài sạch vào REVIEW (SCORED)", async () => {
    const authorOrig = await seedUser(db);
    const authorDup = await seedUser(db);
    const authorClean = await seedUser(db);
    const vecDup = makeUnitVector(7);
    const vecClean = makeUnitVector(99);

    await seedStoryWithOptionalJob(db, {
      authorId: authorOrig.id,
      title: "Truyện gốc đã xuất bản",
      status: "PUBLISHED",
      jobStatus: null,
      withEmbeddingVec: vecDup,
    });

    const dupStory = await seedStoryWithOptionalJob(db, {
      authorId: authorDup.id,
      title: "Truyện trùng lặp cần tự từ chối",
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
      createdAtIso: "2026-11-24T07:00:00.000Z",
    });

    const cleanStory = await seedStoryWithOptionalJob(db, {
      authorId: authorClean.id,
      title: "Truyện sạch chờ duyệt ở chế độ Bóng",
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
      createdAtIso: "2026-11-24T07:05:00.000Z",
    });

    // Worker-1 nhận khoán cả 2 việc.
    const batch = LeaseBatchResponseSchema.parse(
      (await postWorker("/lease-batch", { worker_id: "worker-1", max: 10 }, VALID_WORKER_SECRET)).json,
    );
    expect(batch.jobs).toHaveLength(2);

    // Gửi similarity cho cả 2 bài.
    const dupSim = SimilarityResponseSchema.parse(
      (
        await postWorker(
          "/similarity",
          { job_id: dupStory.jobId, story_id: dupStory.storyId, embedding: vecDup },
          VALID_WORKER_SECRET,
        )
      ).json,
    );
    expect(dupSim.max_similarity).toBeGreaterThanOrEqual(0.99);

    const cleanSim = SimilarityResponseSchema.parse(
      (
        await postWorker(
          "/similarity",
          { job_id: cleanStory.jobId, story_id: cleanStory.storyId, embedding: vecClean },
          VALID_WORKER_SECRET,
        )
      ).json,
    );
    expect(cleanSim.max_similarity).toBe(0);

    // 1. Sai worker_id → 409.
    const wrongWorker = await postWorker(
      "/submit-result",
      {
        job_id: dupStory.jobId,
        worker_id: "worker-khac",
        ai_model: "ngheke-moderator",
        scores: GREEN_AI_SCORES,
        prompt_tokens: 2400,
      },
      VALID_WORKER_SECRET,
    );
    expect(wrongWorker.status).toBe(409);

    // 2. Nộp sạch cho cleanStory trong chế độ SHADOW → decision = REVIEW, job_status = SCORED, story giữ PENDING_MODERATION.
    const cleanSubmit = await postWorker(
      "/submit-result",
      {
        job_id: cleanStory.jobId,
        worker_id: "worker-1",
        ai_model: "ngheke-moderator",
        scores: GREEN_AI_SCORES,
        prompt_tokens: 2150,
      },
      VALID_WORKER_SECRET,
    );
    expect(cleanSubmit.status).toBe(200);
    expect(SubmitWorkerResultResponseSchema.parse(cleanSubmit.json)).toEqual({
      job_id: cleanStory.jobId,
      story_id: cleanStory.storyId,
      decision: "REVIEW",
      story_status: "PENDING_MODERATION",
    });

    const cleanDb = (
      await db.query<{
        job_status: string;
        system_decision: string;
        ai_verdict: string;
        ai_model: string;
        story_status: string;
      }>(
        `SELECT j.job_status, j.system_decision, j.ai_verdict, j.ai_model, s.status AS story_status
           FROM moderation_jobs j JOIN stories s ON s.id = j.story_id
          WHERE j.id = $1::uuid`,
        [cleanStory.jobId],
      )
    ).rows[0];
    expect(cleanDb).toEqual({
      job_status: "SCORED",
      system_decision: "REVIEW",
      ai_verdict: "APPROVE",
      ai_model: "ngheke-moderator",
      story_status: "PENDING_MODERATION",
    });

    // 3. Tua quá 5 phút hết hạn lease của dupStory → worker-1 nộp muộn bị chặn 409!
    nowMs += BUSINESS_RULES.MODERATION_LEASE_MINUTES * 60 * 1000 + 2000;
    const expiredSubmit = await postWorker(
      "/submit-result",
      {
        job_id: dupStory.jobId,
        worker_id: "worker-1",
        ai_model: "ngheke-moderator",
        scores: GREEN_AI_SCORES,
      },
      VALID_WORKER_SECRET,
    );
    expect(expiredSubmit.status).toBe(409);

    // 4. Worker-2 nhận lại dupStory và nộp điểm → dù AI chấm xanh và MODERATION_MODE=SHADOW,
    //    max_similarity >= 0.92 vẫn PHẢI tự REJECT (job_status = DONE, stories.status = REJECTED).
    const reclaim = LeaseBatchResponseSchema.parse(
      (await postWorker("/lease-batch", { worker_id: "worker-2", max: 5 }, VALID_WORKER_SECRET)).json,
    );
    expect(reclaim.jobs.map((j) => j.job_id)).toEqual([dupStory.jobId]);

    const dupSubmit = await postWorker(
      "/submit-result",
      {
        job_id: dupStory.jobId,
        worker_id: "worker-2",
        ai_model: "ngheke-moderator",
        scores: GREEN_AI_SCORES,
        prompt_tokens: 2300,
      },
      VALID_WORKER_SECRET,
    );
    expect(dupSubmit.status).toBe(200);
    expect(SubmitWorkerResultResponseSchema.parse(dupSubmit.json)).toEqual({
      job_id: dupStory.jobId,
      story_id: dupStory.storyId,
      decision: "REJECT",
      story_status: "REJECTED",
    });

    const dupDb = (
      await db.query<{ job_status: string; system_decision: string; leased_by: string | null; story_status: string }>(
        `SELECT j.job_status, j.system_decision, j.leased_by, s.status AS story_status
           FROM moderation_jobs j JOIN stories s ON s.id = j.story_id
          WHERE j.id = $1::uuid`,
        [dupStory.jobId],
      )
    ).rows[0];
    expect(dupDb).toEqual({
      job_status: "DONE",
      system_decision: "REJECT",
      leased_by: null,
      story_status: "REJECTED",
    });

    // 5. Nộp lặp trên job đã DONE → 409.
    const dupResubmit = await postWorker(
      "/submit-result",
      {
        job_id: dupStory.jobId,
        worker_id: "worker-2",
        ai_model: "ngheke-moderator",
        scores: GREEN_AI_SCORES,
      },
      VALID_WORKER_SECRET,
    );
    expect(dupResubmit.status).toBe(409);
  });

  it("bù embedding (backfill_embeddings): trả các bài PUBLISHED / SCORED chưa có vector mà không lộ PII, sau khi gửi similarity sẽ biến mất ở lần lease kế tiếp", async () => {
    const author = await seedUser(db);

    // Bài 1: Đã PUBLISHED (từng đi đường dự phòng rồi được Admin duyệt) nhưng chưa có story_embeddings.
    const publishedNoEmbed = await seedStoryWithOptionalJob(db, {
      authorId: author.id,
      title: "Bài đã xuất bản thiếu embedding",
      rawLat: 21.028991,
      rawLng: 105.851882,
      status: "PUBLISHED",
      jobStatus: "DONE",
      createdAtIso: "2026-11-24T05:00:00.000Z",
    });

    // Bài 2: Đang PENDING_MODERATION ở trạng thái SCORED (vừa đi qua FallbackModerationJob) chưa có embedding.
    const fallbackScoredNoEmbed = await seedStoryWithOptionalJob(db, {
      authorId: author.id,
      title: "Bài dự phòng cloud thiếu embedding",
      rawLat: 21.029555,
      rawLng: 105.852777,
      status: "PENDING_MODERATION",
      jobStatus: "SCORED",
      createdAtIso: "2026-11-24T05:30:00.000Z",
    });

    // Bài 3: Đang QUEUED bình thường → đi qua `jobs`, KHÔNG lặp lại trong `backfill_embeddings`.
    const queuedStory = await seedStoryWithOptionalJob(db, {
      authorId: author.id,
      title: "Bài mới đang chờ worker",
      status: "PENDING_MODERATION",
      jobStatus: "QUEUED",
      createdAtIso: "2026-11-24T06:00:00.000Z",
    });

    const firstLease = await postWorker(
      "/lease-batch",
      { worker_id: "worker-backfill", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(firstLease.status).toBe(200);
    expectNoLeak(firstLease.json, [
      author.id,
      author.username,
      author.displayName,
      author.email,
      author.phoneHash,
      "21.028991",
      "105.851882",
      "21.029555",
      "105.852777",
    ]);

    const parsedFirst = LeaseBatchResponseSchema.parse(firstLease.json);
    expect(parsedFirst.jobs.map((j) => j.story_id)).toEqual([queuedStory.storyId]);
    expect(parsedFirst.backfill_embeddings.map((b) => b.story_id)).toEqual([
      publishedNoEmbed.storyId,
      fallbackScoredNoEmbed.storyId,
    ]);

    // Cooldown 5 phút: gọi lease-batch ngay sau đó (mô phỏng worker lỗi chưa kịp nộp similarity) → KHÔNG trả lặp!
    const cooldownLease = await postWorker(
      "/lease-batch",
      { worker_id: "worker-backfill-2", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(cooldownLease.status).toBe(200);
    expect(LeaseBatchResponseSchema.parse(cooldownLease.json).backfill_embeddings).toHaveLength(0);

    // Sau 5 phút hết cooldown → bài chưa có embedding quay lại danh sách backfill.
    nowMs += 5 * 60 * 1000 + 1;
    const afterCooldownLease = await postWorker(
      "/lease-batch",
      { worker_id: "worker-backfill-2", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(afterCooldownLease.status).toBe(200);
    expect(
      LeaseBatchResponseSchema.parse(afterCooldownLease.json).backfill_embeddings.map((b) => b.story_id),
    ).toEqual([publishedNoEmbed.storyId, fallbackScoredNoEmbed.storyId]);

    // Tạo 1 bài của tác giả khác có cùng vector với fallbackScoredNoEmbed để kiểm chứng backfill cập nhật max_similarity cho job SCORED!
    const otherAuthor = await seedUser(db);
    await seedStoryWithOptionalJob(db, {
      authorId: otherAuthor.id,
      title: "Truyện đã xuất bản của tác giả khác",
      status: "PUBLISHED",
      jobStatus: null,
      withEmbeddingVec: makeUnitVector(2),
    });

    // Worker bù embedding cho cả 2 bài qua POST /similarity (không kèm job_id).
    const bf1 = await postWorker(
      "/similarity",
      { story_id: publishedNoEmbed.storyId, model_name: "bge-m3", embedding: makeUnitVector(1) },
      VALID_WORKER_SECRET,
    );
    expect(bf1.status).toBe(200);

    const bf2 = await postWorker(
      "/similarity",
      { story_id: fallbackScoredNoEmbed.storyId, model_name: "bge-m3", embedding: makeUnitVector(2) },
      VALID_WORKER_SECRET,
    );
    expect(bf2.status).toBe(200);

    // Job SCORED từng đi đường dự phòng cloud (max_similarity IS NULL) phải được cập nhật max_similarity sau khi backfill!
    const scoredJobRow = (
      await db.query<{ max_similarity: number | null }>(
        `SELECT max_similarity FROM moderation_jobs WHERE id = $1::uuid`,
        [fallbackScoredNoEmbed.jobId],
      )
    ).rows[0];
    expect(scoredJobRow?.max_similarity ?? 0).toBeGreaterThanOrEqual(0.99);

    // Lần lease tiếp theo (kể cả sau khi hết cooldown) không còn 2 bài đó trong backfill_embeddings nữa.
    nowMs += 5 * 60 * 1000 + 1;
    const secondLease = await postWorker(
      "/lease-batch",
      { worker_id: "worker-backfill", max: 10 },
      VALID_WORKER_SECRET,
    );
    expect(secondLease.status).toBe(200);
    const parsedSecond = LeaseBatchResponseSchema.parse(secondLease.json);
    expect(parsedSecond.backfill_embeddings).toHaveLength(0);
  });
});
