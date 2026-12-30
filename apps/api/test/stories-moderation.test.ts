import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import type { ModerationAiOutput, ModerationInputPayload } from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { CLOCK_TOKEN, FALLBACK_LLM_CLIENT, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import {
  type FallbackLlmClient,
  FallbackModerationJob,
  OpenAiCompatFallbackLlmClient,
} from "../src/modules/moderation/fallback-moderation.job.js";
import { ModerationDecisionService } from "../src/modules/moderation/moderation-decision.service.js";
import { StoryWriteService } from "../src/modules/stories/story-write.service.js";

const FILLER_SENTENCE =
  "Buổi sáng sớm bên bờ sông cổ, sương mỏng còn vương trên mái ngói âm dương, tiếng chèo ghe khua nhẹ mặt nước yên bình quanh bến chợ cũ của phường.";

function makeValidBody(extraSentence = ""): string {
  // ~280 từ, nằm gọn trong [250, 2500] từ.
  const parts = Array.from({ length: 10 }, () => FILLER_SENTENCE);
  if (extraSentence) parts.push(extraSentence);
  return parts.join(" ");
}

const GREEN_AI_SCORES: ModerationAiOutput = {
  detected_issues: [],
  privacy_defamation_risk: "LOW",
  safety_legal_score: 96,
  local_grounding_score: 88,
  ai_slop_fabrication_probability: 12,
  suggested_category: "CULTURE_HISTORY",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Câu chuyện giàu chi tiết địa phương và tuân thủ tốt quy tắc cộng đồng.",
  note_for_moderator: "",
};

function baseStoryPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: "Chuyện cũ bên bến sông Hội An",
    category: "CULTURE_HISTORY",
    originDeclaration: "ORAL_FOLKLORE",
    locationType: "FUZZY_ZONE",
    lat: 15.877512,
    lng: 108.326419,
    provinceCode: "48",
    wardDisplayName: "Phường Hội An",
    placeLabel: "Khu vực bến sông Hoài",
    isWardUrban: true,
    bodyContent: makeValidBody(),
    pasteRatio: 0.1,
    composeSeconds: 600,
    ...overrides,
  };
}

async function seedUser(
  db: SqlExecutor,
  opts: { verified?: boolean; role?: "MEMBER" | "ADMIN"; trustLevel?: number; phoneHash?: string } = {},
): Promise<string> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (username, display_name, role, trust_level, referral_code, phone_hash, phone_verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7::boolean THEN now() END)
     RETURNING id`,
    [
      `u_${short}`,
      `Người kể ${short}`,
      opts.role ?? "MEMBER",
      opts.trustLevel ?? 2,
      short.toUpperCase(),
      opts.phoneHash ?? null,
      opts.verified ?? true,
    ],
  );
  const id = res.rows[0]!.id;
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [id]);
  return id;
}

describe("@nghe-ke/api — Đăng truyện & kiểm duyệt Tầng 1 / Tầng 1b / Fallback (TD-21 & S4-03..S4-06)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let decisionService: ModerationDecisionService;
  let fallbackJob: FallbackModerationJob;
  let storyWriteService: StoryWriteService;
  let capturedFallbackPayloads: ModerationInputPayload[] = [];
  const fixedNow = new Date("2026-11-23T08:00:00Z");

  const mockFallbackClient: FallbackLlmClient = {
    async score(input) {
      capturedFallbackPayloads.push(input);
      return { aiModel: "fallback:mock-cloud", scores: GREEN_AI_SCORES };
    },
  };

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue({ now: () => fixedNow })
      .overrideProvider(FALLBACK_LLM_CLIENT)
      .useValue(mockFallbackClient)
      .compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    decisionService = mod.get(ModerationDecisionService);
    fallbackJob = mod.get(FallbackModerationJob);
    storyWriteService = mod.get(StoryWriteService);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  async function postStory(userId: string, body: unknown, idempotencyKey = randomUUID()) {
    const res = await fetch(`${baseUrl}/stories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-test-user-id": userId,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  }

  it("TD-21 ca 1 (luật Tầng 1 REJECT): trả 422 CONTENT_RULE_VIOLATION với action=REJECT và KHÔNG ghi DB", async () => {
    const authorId = await seedUser(db);
    const beforeCount = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM stories`)).rows[0]!.n;

    const r1 = await postStory(
      authorId,
      baseStoryPayload({
        bodyContent: makeValidBody("Người ta đồn nhà số 14 ngõ 5 có ma ám, chủ nhà trốn nợ biệt tích."),
      }),
    );
    expect(r1.status).toBe(422);
    expect(r1.json.error.code).toBe("CONTENT_RULE_VIOLATION");
    expect(r1.json.error.details.action).toBe("REJECT");
    expect(r1.json.error.details.issues.some((i: { code: string; action: string }) => i.code === "P2" && i.action === "REJECT")).toBe(true);

    const r2 = await postStory(
      authorId,
      baseStoryPayload({
        bodyContent: makeValidBody("Nhiều người nói Hoàng Sa là của Trung Quốc từ xưa."),
      }),
    );
    expect(r2.status).toBe(422);
    expect(r2.json.error.code).toBe("CONTENT_RULE_VIOLATION");
    expect(r2.json.error.details.action).toBe("REJECT");

    const afterCount = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM stories`)).rows[0]!.n;
    expect(afterCount).toBe(beforeCount);
  });

  it("TD-21 ca 2 (luật Tầng 1 REVISE): trả 422 CONTENT_RULE_VIOLATION với action=REVISE và KHÔNG ghi DB", async () => {
    const authorId = await seedUser(db);
    const beforeCount = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM stories`)).rows[0]!.n;

    const res = await postStory(
      authorId,
      baseStoryPayload({
        bodyContent: makeValidBody("Ai muốn ghé thăm thì gọi trước qua số 0912 345 678 nhé."),
      }),
    );
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("CONTENT_RULE_VIOLATION");
    expect(res.json.error.details.action).toBe("REVISE");
    expect(res.json.error.details.issues.some((i: { rule: string; action: string }) => i.rule === "PHONE_NUMBER" && i.action === "REVISE")).toBe(true);

    const afterCount = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM stories`)).rows[0]!.n;
    expect(afterCount).toBe(beforeCount);
  });

  it("TD-21 ca 3 (cờ nhạy cảm Tầng 1b + điểm AI toàn xanh): lưu cờ vào DB và KHÔNG tự APPROVE kể cả ở LOW_RISK_AUTO", async () => {
    const authorId = await seedUser(db, { trustLevel: 2 });
    const idempotencyKey = randomUUID();
    const res = await postStory(
      authorId,
      baseStoryPayload({
        title: "Lá thư gửi từ quần đảo Trường Sa của Việt Nam",
        locationType: "PUBLIC_LANDMARK",
        bodyContent: makeValidBody(
          "Ngư dân ở đảo Song Tử Tây thuộc quần đảo Trường Sa của Việt Nam thường kể lại chuyện gác đèn biển mùa gió chướng.",
        ),
      }),
      idempotencyKey,
    );
    expect(res.status).toBe(201);
    expect(res.json.status).toBe("PENDING_MODERATION");
    expect(res.json.job_id).toBeTruthy();

    // Chống bấm lặp: gọi lại cùng Idempotency-Key trả lại đúng bài cũ.
    const dup = await postStory(
      authorId,
      baseStoryPayload({
        title: "Lá thư gửi từ quần đảo Trường Sa của Việt Nam",
        locationType: "PUBLIC_LANDMARK",
        bodyContent: makeValidBody(
          "Ngư dân ở đảo Song Tử Tây thuộc quần đảo Trường Sa của Việt Nam thường kể lại chuyện gác đèn biển mùa gió chướng.",
        ),
      }),
      idempotencyKey,
    );
    expect(dup.status).toBe(201);
    expect(dup.json.id).toBe(res.json.id);

    // Kiểm tra cờ Tầng 1b đã được lưu trong moderation_jobs.tier_flags để Admin soi.
    const jobRow = (
      await db.query<{ tier_flags: { sensitive_topics: Array<{ topic: string; hintVi: string }> } }>(
        `SELECT tier_flags FROM moderation_jobs WHERE id = $1::uuid`,
        [res.json.job_id],
      )
    ).rows[0]!;
    expect(jobRow.tier_flags.sensitive_topics.some((f) => f.topic === "SOVEREIGNTY" && f.hintVi.includes("L5"))).toBe(true);

    // Chạy bảng quyết định ở LOW_RISK_AUTO với điểm AI hoàn toàn xanh (96/LOW/88/12) + tác giả trust 2 → PHẢI ra REVIEW!
    const outcome = await decisionService.applyModerationScores({
      jobId: res.json.job_id,
      aiModel: "ngheke-moderator",
      scores: GREEN_AI_SCORES,
      maxSimilarity: 0.12,
      mode: "LOW_RISK_AUTO",
    });
    expect(outcome.decision).toBe("REVIEW");
    expect(outcome.storyStatus).toBe("PENDING_MODERATION");

    // Kiểm tra có ghi nhật ký tuân thủ STORY_SUBMITTED.
    const logs = await db.query<{ action_type: string }>(
      `SELECT action_type FROM compliance_security_logs WHERE reference_id = $1::uuid`,
      [res.json.id],
    );
    expect(logs.rows.map((r) => r.action_type)).toEqual(["STORY_SUBMITTED"]);
  });

  it("TD-21 ca 4 (FallbackModerationJob): nhận bài quá 30 phút, không lộ PII/tọa độ, truyền sensitiveTopics và không tự APPROVE", async () => {
    capturedFallbackPayloads = [];
    const secretPhoneHash = "99887766554433221100aabbccddeeff99887766554433221100aabbccddeeff";
    const authorId = await seedUser(db, { trustLevel: 2, phoneHash: secretPhoneHash });

    const created = await postStory(
      authorId,
      baseStoryPayload({
        lat: 21.028775,
        lng: 105.852361,
        provinceCode: "01",
        wardDisplayName: "Phường Hoàn Kiếm",
        bodyContent: makeValidBody("Ông Trần Minh Khải sống gần bến cũ hay kể chuyện sông nước thuở nhỏ."),
      }),
    );
    expect(created.status).toBe(201);

    // Lùi created_at của job về 35 phút trước theo đồng hồ chuẩn (docs/15 S4-04).
    const past35m = new Date(fixedNow.getTime() - 35 * 60 * 1000).toISOString();
    await db.query(
      `UPDATE moderation_jobs SET created_at = $2::timestamptz WHERE id = $1::uuid`,
      [created.json.job_id, past35m],
    );

    const run = await fallbackJob.runOnce({ fallbackAfterMinutes: 30, mode: "LOW_RISK_AUTO" });
    const match = run.processed.find((p) => p.jobId === created.json.job_id);
    expect(match).toBeDefined();
    expect(match!.decision).toBe("REVIEW");
    expect(match!.tierFlags.sensitive_topics.some((f) => f.topic === "NAMED_PERSON")).toBe(true);

    // Kiểm tra payload gửi ra cloud TUYỆT ĐỐI không chứa authorId, phoneHash hay tọa độ gốc!
    expect(capturedFallbackPayloads.length).toBeGreaterThanOrEqual(1);
    const serialized = JSON.stringify(capturedFallbackPayloads.at(-1));
    expect(serialized).not.toContain(authorId);
    expect(serialized).not.toContain(secretPhoneHash);
    expect(serialized).not.toContain("21.028775");
    expect(serialized).not.toContain("105.852361");

    // max_similarity trên đường dự phòng phải để trống (null).
    const jobAfter = (
      await db.query<{ max_similarity: number | null; system_decision: string }>(
        `SELECT max_similarity, system_decision FROM moderation_jobs WHERE id = $1::uuid`,
        [created.json.job_id],
      )
    ).rows[0]!;
    expect(jobAfter.max_similarity).toBeNull();
    expect(jobAfter.system_decision).toBe("REVIEW");
  });

  it("rào chắn SĐT, giới hạn 3 bài/ngày, và luồng Web Admin (queue + detail có hintVi + duyệt tay ghi training_samples sạch)", async () => {
    const unverified = await seedUser(db, { verified: false });
    const denied = await postStory(unverified, baseStoryPayload());
    expect(denied.status).toBe(403);
    expect(denied.json.error.code).toBe("PHONE_VERIFICATION_REQUIRED");

    // Giới hạn 3 bài/ngày theo giờ VN
    const activeAuthor = await seedUser(db, { verified: true });
    const createdJobIds: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const ok = await postStory(
        activeAuthor,
        baseStoryPayload({ title: `Câu chuyện số ${i + 1} bên cầu ngói` }),
      );
      expect(ok.status).toBe(201);
      createdJobIds.push(ok.json.job_id);
    }
    const fourth = await postStory(activeAuthor, baseStoryPayload({ title: "Câu chuyện thứ tư trong ngày" }));
    expect(fourth.status).toBe(429);
    expect(fourth.json.error.code).toBe("DAILY_LIMIT_REACHED");

    // Tài khoản thường gọi /admin/moderation/queue → 403
    const forbiddenAdmin = await fetch(`${baseUrl}/admin/moderation/queue`, {
      headers: { "x-test-user-id": activeAuthor },
    });
    expect(forbiddenAdmin.status).toBe(403);

    // Admin xem hàng duyệt, xem chi tiết bài có cờ Tầng 1b, rồi duyệt tay
    const adminId = await seedUser(db, { role: "ADMIN" });
    const queueRes = await fetch(`${baseUrl}/admin/moderation/queue`, {
      headers: { "x-test-user-id": adminId },
    });
    expect(queueRes.status).toBe(200);
    const queueJson = (await queueRes.json()) as { items: Array<{ job_id: string; tier_flags: { sensitive_topics: unknown[] } }> };
    expect(queueJson.items.length).toBeGreaterThanOrEqual(1);

    // Chấm AI chế độ SHADOW cho job đầu tiên trước khi Admin duyệt tay
    await decisionService.applyModerationScores({
      jobId: createdJobIds[0]!,
      aiModel: "ngheke-moderator",
      scores: GREEN_AI_SCORES,
      maxSimilarity: 0.1,
      mode: "SHADOW",
    });

    // Trước khi Admin duyệt: GET /me/stories KHÔNG được lộ lý do AI khi truyện còn PENDING_MODERATION
    const myPendingRes = await fetch(`${baseUrl}/me/stories`, {
      headers: { "x-test-user-id": activeAuthor },
    });
    expect(myPendingRes.status).toBe(200);
    const myPending = (await myPendingRes.json()) as { items: Array<{ status: string; moderation_note: string | null }> };
    expect(myPending.items.every((it) => it.moderation_note === null)).toBe(true);

    const detailRes = await fetch(`${baseUrl}/admin/moderation/jobs/${createdJobIds[0]}`, {
      headers: { "x-test-user-id": adminId },
    });
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as Record<string, any>;
    expect(detail.raw_location.lat).toBeCloseTo(15.877512, 4);
    expect(detail.display_location.unlock_radius_m).toBeGreaterThanOrEqual(200);
    expect(detail.tier_flags).toHaveProperty("sensitive_topics");

    const decideRes = await fetch(`${baseUrl}/admin/moderation/jobs/${createdJobIds[0]}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": adminId },
      body: JSON.stringify({ verdict: "APPROVE", note: "Ghi chú nội bộ đã kiểm tra hợp lệ.", adjusted_radius_m: 350 }),
    });
    expect(decideRes.status).toBe(201);
    const decided = (await decideRes.json()) as { story_status: string; ai_agreed: boolean | null };
    expect(decided.story_status).toBe("PUBLISHED");
    expect(decided.ai_agreed).toBe(true);

    // Sau khi PUBLISHED: GET /me/stories KHÔNG được lộ ghi chú nội bộ của Admin
    const myPublishedRes = await fetch(`${baseUrl}/me/stories`, {
      headers: { "x-test-user-id": activeAuthor },
    });
    const myPublished = (await myPublishedRes.json()) as {
      items: Array<{ status: string; moderation_note: string | null }>;
    };
    const publishedItem = myPublished.items.find((it) => it.status === "PUBLISHED");
    expect(publishedItem?.moderation_note).toBeNull();

    // Chặn duyệt trùng (409) và chặn worker chậm ghi đè quyết định của Admin (409)
    const dupDecide = await fetch(`${baseUrl}/admin/moderation/jobs/${createdJobIds[0]}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": adminId },
      body: JSON.stringify({ verdict: "REJECT", reason_code: "Q1", note: "Thử ghi đè trùng" }),
    });
    expect(dupDecide.status).toBe(409);

    await expect(
      decisionService.applyModerationScores({
        jobId: createdJobIds[0]!,
        aiModel: "late-worker",
        scores: { ...GREEN_AI_SCORES, verdict: "REJECT" },
        maxSimilarity: 0.05,
        mode: "LOW_RISK_AUTO",
      }),
    ).rejects.toThrow();

    // Kiểm tra moderation_training_samples ĐÃ KHỬ author_id & tọa độ gốc + có đủ audit log VIEWED & DECISION
    const sample = (
      await db.query<{ story_snapshot: Record<string, unknown>; human_verdict: string; ai_agreed: boolean }>(
        `SELECT story_snapshot, human_verdict, ai_agreed FROM moderation_training_samples WHERE job_id = $1::uuid`,
        [createdJobIds[0]],
      )
    ).rows[0]!;
    expect(sample.human_verdict).toBe("APPROVE");
    expect(sample.ai_agreed).toBe(true);
    const snapStr = JSON.stringify(sample.story_snapshot);
    expect(snapStr).not.toContain(activeAuthor);
    expect(snapStr).not.toContain("15.877512");

    const audit = await db.query<{ action: string; detail: Record<string, unknown> }>(
      `SELECT action, detail FROM admin_audit_logs WHERE target_id = $1::uuid ORDER BY created_at ASC`,
      [createdJobIds[0]],
    );
    expect(audit.rows.map((r) => r.action)).toContain("MODERATION_JOB_VIEWED");
    const decisionAudit = audit.rows.find((r) => r.action === "MODERATION_DECISION");
    expect(decisionAudit?.detail.adjusted_radius_m).toBe(350);
  });

  it("chốt cứng bảo mật & biên lỗi (review vòng 1): placeLabel/sourceNote Tầng 1, isWardUrban phía server, maxSimilarity=null, tự duyệt, UUID, IP & fallback thiếu cấu hình", async () => {
    const authorId = await seedUser(db, { role: "ADMIN", trustLevel: 2 });
    const otherAdminId = await seedUser(db, { role: "ADMIN", trustLevel: 2 });

    // 1. SĐT trong placeLabel và sourceNote đều bị chặn 422 ở Tầng 1
    const badPlace = await postStory(
      authorId,
      baseStoryPayload({ placeLabel: "Gần quán phở gọi 0912 345 678" }),
    );
    expect(badPlace.status).toBe(422);
    expect(badPlace.json.error.code).toBe("CONTENT_RULE_VIOLATION");

    const badSource = await postStory(
      authorId,
      baseStoryPayload({
        originDeclaration: "REAL_HISTORICAL",
        sourceNote: "Liên hệ số 0987 654 321 để đối chiếu",
      }),
    );
    expect(badSource.status).toBe(422);
    expect(badSource.json.error.code).toBe("CONTENT_RULE_VIOLATION");

    // 2. Server tự suy isWardUrban từ wardDisplayName ("Xã ..." → 300 m dù client gửi isWardUrban: true)
    //    và IP sai định dạng không làm vỡ transaction
    const ruralRes = await storyWriteService.submitStory({
      authorId,
      idempotencyKey: randomUUID().toUpperCase(),
      rawBody: baseStoryPayload({
        locationType: "PUBLIC_LANDMARK",
        wardDisplayName: "Xã Cẩm Thanh",
        isWardUrban: true,
      }),
      ip: "127.0.0.1:54321",
      userAgent: "vitest-agent",
    });
    const ruralRow = (
      await db.query<{ unlock_radius_m: number }>(`SELECT unlock_radius_m FROM stories WHERE id = $1::uuid`, [
        ruralRes.id,
      ])
    ).rows[0]!;
    expect(ruralRow.unlock_radius_m).toBe(300);

    // 3. Tham số :id không phải UUID hoặc limit/offset ngoài biên int4 → 422 VALIDATION_FAILED (không 500)
    const badUuidRes = await fetch(`${baseUrl}/admin/moderation/jobs/not-a-uuid`, {
      headers: { "x-test-user-id": otherAdminId },
    });
    expect(badUuidRes.status).toBe(422);
    expect(((await badUuidRes.json()) as { error: { code: string } }).error.code).toBe("VALIDATION_FAILED");

    const overflowOffset = await fetch(`${baseUrl}/admin/moderation/queue?offset=2147483648`, {
      headers: { "x-test-user-id": otherAdminId },
    });
    expect(overflowOffset.status).toBe(422);

    const emptyLimit = await fetch(`${baseUrl}/admin/moderation/queue?limit=`, {
      headers: { "x-test-user-id": otherAdminId },
    });
    expect(emptyLimit.status).toBe(422);

    // 4. Chặn tự duyệt bài của chính mình (403) và chặn adjusted_radius_m trên PUBLIC_LANDMARK (422)
    const selfApprove = await fetch(`${baseUrl}/admin/moderation/jobs/${ruralRes.job_id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": authorId },
      body: JSON.stringify({ verdict: "APPROVE", note: "Tự duyệt bài mình" }),
    });
    expect(selfApprove.status).toBe(403);

    const badRadius = await fetch(`${baseUrl}/admin/moderation/jobs/${ruralRes.job_id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": otherAdminId },
      body: JSON.stringify({ verdict: "APPROVE", note: "Thử chỉnh bán kính địa danh công cộng", adjusted_radius_m: 250 }),
    });
    expect(badRadius.status).toBe(422);

    // 5. Fallback thiếu biến môi trường KHÔNG nhận khoán hay đốt `attempts`
    const savedBase = process.env.MODERATION_FALLBACK_BASE_URL;
    const savedModel = process.env.MODERATION_FALLBACK_MODEL;
    delete process.env.MODERATION_FALLBACK_BASE_URL;
    delete process.env.MODERATION_FALLBACK_MODEL;
    try {
      const unconfiguredFallback = new FallbackModerationJob(
        db,
        decisionService,
        new OpenAiCompatFallbackLlmClient(),
        { now: () => new Date(fixedNow.getTime() + 60 * 60 * 1000) },
      );
      const out = await unconfiguredFallback.runOnce({ fallbackAfterMinutes: 30 });
      expect(out.processed).toHaveLength(0);
      const att = (
        await db.query<{ attempts: number }>(`SELECT attempts FROM moderation_jobs WHERE id = $1::uuid`, [
          ruralRes.job_id,
        ])
      ).rows[0]!;
      expect(att.attempts).toBe(0);
    } finally {
      if (savedBase !== undefined) process.env.MODERATION_FALLBACK_BASE_URL = savedBase;
      if (savedModel !== undefined) process.env.MODERATION_FALLBACK_MODEL = savedModel;
    }

    // 6. maxSimilarity === null KHÔNG bao giờ tự APPROVE ngay cả khi isFallback = false ở LOW_RISK_AUTO
    const noEmbed = await decisionService.applyModerationScores({
      jobId: ruralRes.job_id!,
      aiModel: "local-no-embed",
      scores: GREEN_AI_SCORES,
      maxSimilarity: null,
      mode: "LOW_RISK_AUTO",
      isFallback: false,
    });
    expect(noEmbed.decision).toBe("REVIEW");
    expect(noEmbed.storyStatus).toBe("PENDING_MODERATION");

    // 7. Duyệt REVISE → GET /me/stories hiển thị đúng lời nhắn moderation_note cho tác giả
    const reviseRes = await fetch(`${baseUrl}/admin/moderation/jobs/${ruralRes.job_id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": otherAdminId },
      body: JSON.stringify({
        verdict: "REVISE",
        reason_code: "Q3",
        note: "Vui lòng bổ sung thêm chi tiết địa danh xã Cẩm Thanh.",
      }),
    });
    expect(reviseRes.status).toBe(201);
    const myRevised = (await (
      await fetch(`${baseUrl}/me/stories`, { headers: { "x-test-user-id": authorId } })
    ).json()) as { items: Array<{ id: string; moderation_note: string | null }> };
    expect(myRevised.items.find((i) => i.id === ruralRes.id)?.moderation_note).toContain("xã Cẩm Thanh");

    // 8. Duyệt tay một job QUEUED chưa có AI chấm → trả ai_agreed = null và KHÔNG chèn dòng lệch vào moderation_training_samples
    const unscored = await postStory(authorId, baseStoryPayload({ title: "Truyện duyệt tay khi AI chưa chấm" }));
    expect(unscored.status).toBe(201);
    const manualRes = await fetch(`${baseUrl}/admin/moderation/jobs/${unscored.json.job_id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": otherAdminId },
      body: JSON.stringify({ verdict: "APPROVE", note: "Duyệt khẩn khi worker chưa chạy." }),
    });
    expect(manualRes.status).toBe(201);
    const manualBody = (await manualRes.json()) as { ai_agreed: boolean | null };
    expect(manualBody.ai_agreed).toBeNull();
    const trainingRows = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM moderation_training_samples WHERE job_id = $1::uuid`,
      [unscored.json.job_id],
    );
    expect(trainingRows.rows[0]!.n).toBe(0);
  });
});
