import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  AdminRestoreUserResponseSchema,
  AdminSuspendUserResponseSchema,
  BlockedUsersPageSchema,
  BUSINESS_RULES,
  CommentItemSchema,
  CommentPageSchema,
  CreateReportResponseSchema,
  ErrorBodySchema,
  ResolveReportResponseSchema,
} from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Clock } from "../src/common/clock.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  SQL_EXECUTOR,
} from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { AdminTotpService, generateTotpCode } from "../src/modules/admin/admin-totp.guard.js";
import { MapRefreshScheduler } from "../src/modules/geo/map-refresh.scheduler.js";
import { AdminReportsController } from "../src/modules/reports/admin-reports.controller.js";
import { AdminUsersController } from "../src/modules/reports/admin-users.controller.js";
import { BlocksController } from "../src/modules/reports/blocks.controller.js";
import { ReportsController } from "../src/modules/reports/reports.controller.js";
import {
  AdminReportsListResponseSchema,
  ReportsService,
} from "../src/modules/reports/reports.service.js";
import { CommentsController } from "../src/modules/social/comments.controller.js";
import { CommentsService } from "../src/modules/social/comments.service.js";

async function seedUser(
  db: SqlExecutor,
  opts: {
    role?: "MEMBER" | "MODERATOR" | "ADMIN";
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    verified?: boolean;
    phoneHash?: string | null;
    postingSuspendedUntil?: string | null;
    username?: string;
    displayName?: string;
  } = {},
): Promise<{ id: string; username: string; phoneHash: string | null }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = opts.username ?? `u_${short}`;
  const verified = opts.verified ?? true;
  const phoneHash = opts.phoneHash === undefined ? (verified ? short.padEnd(64, "a") : null) : opts.phoneHash;

  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, avatar_url, role, status, referral_code,
       phone_hash, phone_verified_at, age_confirmed_at, posting_suspended_until
     ) VALUES (
       $1, $2, $3, $4, $5, $6,
       $7::varchar,
       CASE WHEN $8::boolean THEN now() ELSE NULL END,
       CASE WHEN $8::boolean THEN now() ELSE NULL END,
       $9::timestamptz
     )
     RETURNING id`,
    [
      username,
      opts.displayName ?? `Người kể ${short}`,
      `https://cdn.ngheke.vn/avatars/${short}.webp`,
      opts.role ?? "MEMBER",
      opts.status ?? "ACTIVE",
      short.toUpperCase(),
      phoneHash,
      verified,
      opts.postingSuspendedUntil ?? null,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng fixture.");

  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [id]);
  return { id, username, phoneHash };
}

async function seedStory(
  db: SqlExecutor,
  opts: {
    authorId: string;
    status?:
      | "DRAFT"
      | "PENDING_MODERATION"
      | "NEEDS_REVISION"
      | "PUBLISHED"
      | "REJECTED"
      | "HIDDEN_PENDING_REVIEW"
      | "REMOVED";
    provinceCode?: string;
    title?: string;
    commentCount?: number;
  },
): Promise<{ id: string; slug: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const slug = `truyen-${short}`;
  const status = opts.status ?? "PUBLISHED";

  const res = await db.query<{ id: string }>(
    `INSERT INTO stories (
       author_id, slug, title, category, origin_declaration, location_type,
       display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_display_name, place_label,
       hook_preview_content, word_count, reading_time_sec,
       status, comment_count, published_at
     ) VALUES (
       $1::uuid, $2, $3, 'CULTURE_HISTORY', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK',
       ST_SetSRID(ST_MakePoint(108.2022, 16.0544), 4326)::geography, 100, '87654321fffffff', '89654321fffffff',
       $4, 'Phường Hải Châu', 'Bến sông Hàn',
       'Đoạn đọc thử mẫu cho câu chuyện địa phương.', 320, 96,
       $5::varchar, $6::int,
       CASE WHEN $5::varchar = 'PUBLISHED' THEN now() ELSE NULL END
     )
     RETURNING id`,
    [
      opts.authorId,
      slug,
      opts.title ?? `Truyện ${short}`,
      opts.provinceCode ?? "48",
      status,
      opts.commentCount ?? 0,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được truyện fixture.");
  return { id, slug };
}

async function unlockStory(db: SqlExecutor, userId: string, storyId: string): Promise<void> {
  await db.query(
    `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
     VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20)
     ON CONFLICT (user_id, story_id) DO NOTHING`,
    [userId, storyId],
  );
}

describe("@nghe-ke/api — S5-03 Bình luận hai tầng & S5-04 Báo cáo, Chặn hai chiều, Quản trị", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let mapRefresh: MapRefreshScheduler;

  let currentNow = new Date("2026-11-24T08:00:00.000Z");
  const fakeClock: Clock = { now: () => currentNow };

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const mod = await Test.createTestingModule({
      controllers: [
        CommentsController,
        ReportsController,
        BlocksController,
        AdminReportsController,
        AdminUsersController,
      ],
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: fakeClock },
        { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
        AdminTotpService,
        MapRefreshScheduler,
        CommentsService,
        ReportsService,
      ],
    }).compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    mapRefresh = mod.get(MapRefreshScheduler);
  }, 90_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  async function apiRequest(
    method: string,
    path: string,
    opts: { userId?: string; body?: unknown; headers?: Record<string, string> } = {},
  ) {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.userId) headers["x-test-user-id"] = opts.userId;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json: unknown = await res.json();
    return { status: res.status, headers: res.headers, json };
  }

  it("S5-03 GET /stories/:id/comments: rào chắn tầng spoiler (khách 401, chưa mở khóa 403 STORY_LOCKED, đã mở khóa & tác giả 200), tầng public không lộ spoiler và phân trang cursor", async () => {
    currentNow = new Date("2026-11-24T08:00:00.000Z");
    const author = await seedUser(db);
    const lockedUser = await seedUser(db);
    const unlockedUser = await seedUser(db);
    const story = await seedStory(db, { authorId: author.id });
    await unlockStory(db, unlockedUser.id, story.id);

    const spoilerSecret = "BÍ-MẬT-ĐOẠN-KẾT-KHÔNG-ĐƯỢC-LỘ";

    // Tạo 3 bình luận công khai và 1 bình luận tầng spoiler
    for (let i = 1; i <= 3; i += 1) {
      currentNow = new Date(`2026-11-24T08:0${i}:00.000Z`);
      const pubRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
        userId: lockedUser.id,
        headers: { "Idempotency-Key": randomUUID() },
        body: { body: `Cảm nhận công khai số ${i} rất ấm áp.`, is_spoiler_zone: false },
      });
      expect(pubRes.status).toBe(201);
    }

    currentNow = new Date("2026-11-24T08:05:00.000Z");
    const spRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: unlockedUser.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: `Bàn luận sâu sau khi đọc: ${spoilerSecret}`, is_spoiler_zone: true },
    });
    expect(spRes.status).toBe(201);

    // 1. Khách gọi zone=spoiler → 401 UNAUTHENTICATED
    const guestSpoiler = await apiRequest("GET", `/stories/${story.id}/comments?zone=spoiler`);
    expect(guestSpoiler.status).toBe(401);
    expect(ErrorBodySchema.parse(guestSpoiler.json).error.code).toBe("UNAUTHENTICATED");
    expect(JSON.stringify(guestSpoiler.json)).not.toContain(spoilerSecret);

    // 2. Người chưa mở khóa gọi zone=spoiler → 403 STORY_LOCKED
    const lockedSpoiler = await apiRequest("GET", `/stories/${story.id}/comments?zone=spoiler`, {
      userId: lockedUser.id,
    });
    expect(lockedSpoiler.status).toBe(403);
    expect(ErrorBodySchema.parse(lockedSpoiler.json).error.code).toBe("STORY_LOCKED");
    expect(JSON.stringify(lockedSpoiler.json)).not.toContain(spoilerSecret);

    // 3. Người đã mở khóa gọi zone=spoiler → 200, chỉ thấy bình luận spoiler
    const unlockedSpoiler = await apiRequest("GET", `/stories/${story.id}/comments?zone=spoiler`, {
      userId: unlockedUser.id,
    });
    expect(unlockedSpoiler.status).toBe(200);
    const parsedUnlockedSpoiler = CommentPageSchema.parse(unlockedSpoiler.json);
    expect(parsedUnlockedSpoiler.items).toHaveLength(1);
    expect(parsedUnlockedSpoiler.items[0]?.body).toContain(spoilerSecret);
    expect(parsedUnlockedSpoiler.items[0]?.is_spoiler_zone).toBe(true);

    // 4. Tác giả (không có dòng story_unlocks) vẫn xem được zone=spoiler → 200
    const authorSpoiler = await apiRequest("GET", `/stories/${story.id}/comments?zone=spoiler`, {
      userId: author.id,
    });
    expect(authorSpoiler.status).toBe(200);
    expect(CommentPageSchema.parse(authorSpoiler.json).items).toHaveLength(1);

    // 5. Khách xem zone=public → 200, KHÔNG lộ bình luận spoiler, phân trang cursor với limit=2
    const page1Res = await apiRequest("GET", `/stories/${story.id}/comments?zone=public&limit=2`);
    expect(page1Res.status).toBe(200);
    expect(JSON.stringify(page1Res.json)).not.toContain(spoilerSecret);
    const page1 = CommentPageSchema.parse(page1Res.json);
    expect(page1.items).toHaveLength(2);
    expect(page1.items.every((c) => c.is_spoiler_zone === false)).toBe(true);
    expect(page1.next_cursor).toBeTruthy();

    const page2Res = await apiRequest(
      "GET",
      `/stories/${story.id}/comments?zone=public&limit=2&cursor=${encodeURIComponent(page1.next_cursor ?? "")}`,
    );
    expect(page2Res.status).toBe(200);
    const page2 = CommentPageSchema.parse(page2Res.json);
    expect(page2.items).toHaveLength(1);
    expect(page2.next_cursor).toBeNull();

    // 6. Gửi Authorization hết hạn/sai trên zone=public → 401 UNAUTHENTICATED (không nuốt thành khách)
    const expiredAuthComments = await apiRequest("GET", `/stories/${story.id}/comments?zone=public`, {
      headers: { authorization: "Bearer expired-token" },
    });
    expect(expiredAuthComments.status).toBe(401);
    expect(ErrorBodySchema.parse(expiredAuthComments.json).error.code).toBe("UNAUTHENTICATED");
  });

  it("S5-03 POST/HIDE/DELETE comments: SĐT, khóa đăng, luật cứng, cây 2 cấp ép tầng, idempotency, 10/giờ, tác giả ẩn & người viết xóa", async () => {
    currentNow = new Date("2026-11-24T09:00:00.000Z");
    const author = await seedUser(db);
    const unverified = await seedUser(db, { verified: false });
    const suspendedPoster = await seedUser(db, {
      verified: true,
      postingSuspendedUntil: "2026-11-26T09:00:00.000Z",
    });
    const commenter = await seedUser(db, { verified: true });
    const otherUser = await seedUser(db, { verified: true });

    const story = await seedStory(db, { authorId: author.id });
    const otherStory = await seedStory(db, { authorId: author.id });
    await unlockStory(db, commenter.id, story.id);

    // 1. Thiếu Idempotency-Key → 400 IDEMPOTENCY_KEY_REQUIRED
    const missingKey = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      body: { body: "Bình luận hợp lệ", is_spoiler_zone: false },
    });
    expect(missingKey.status).toBe(400);
    expect(ErrorBodySchema.parse(missingKey.json).error.code).toBe("IDEMPOTENCY_KEY_REQUIRED");

    // 2. Chưa xác thực SĐT → 403 PHONE_VERIFICATION_REQUIRED
    const noPhone = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: unverified.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Bình luận khi chưa xác thực SĐT", is_spoiler_zone: false },
    });
    expect(noPhone.status).toBe(403);
    expect(ErrorBodySchema.parse(noPhone.json).error.code).toBe("PHONE_VERIFICATION_REQUIRED");

    // 3. Đang bị khóa quyền đăng → 403 POSTING_SUSPENDED
    const suspendedRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: suspendedPoster.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Thử gửi khi đang bị khóa đăng", is_spoiler_zone: false },
    });
    expect(suspendedRes.status).toBe(403);
    expect(ErrorBodySchema.parse(suspendedRes.json).error.code).toBe("POSTING_SUSPENDED");

    // 4. Người chưa mở khóa gửi tầng spoiler → 403 STORY_LOCKED
    const lockedPost = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: otherUser.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Thử gửi vào tầng spoiler", is_spoiler_zone: true },
    });
    expect(lockedPost.status).toBe(403);
    expect(ErrorBodySchema.parse(lockedPost.json).error.code).toBe("STORY_LOCKED");

    // 5. Vi phạm checkCommentHardRules (SĐT / link ngoài / chửi thề) → 422 CONTENT_RULE_VIOLATION, 0 dòng ghi DB
    const beforeBadCount = (
      await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM comments WHERE story_id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.n;

    for (const badBody of [
      "Ai biết chỗ này gọi cho mình số 0912 345 678 nhé",
      "Xem thêm tại https://spam.example.com/quang-cao",
      "Chuyện này chán vãi, đcm thật sự",
    ]) {
      const badRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
        userId: commenter.id,
        headers: { "Idempotency-Key": randomUUID() },
        body: { body: badBody, is_spoiler_zone: false },
      });
      expect(badRes.status).toBe(422);
      const err = ErrorBodySchema.parse(badRes.json);
      expect(err.error.code).toBe("CONTENT_RULE_VIOLATION");
      expect(Array.isArray(err.error.details.issues)).toBe(true);
      expect((err.error.details.issues as unknown[]).length).toBeGreaterThan(0);
    }

    const afterBadCount = (
      await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM comments WHERE story_id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.n;
    expect(afterBadCount).toBe(beforeBadCount);

    // 6. Cây tối đa 2 cấp + ép cùng tầng spoiler + parent thuộc truyện khác → 422
    const rootSpoilerKey = randomUUID();
    const rootSpoilerRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: {
        "Idempotency-Key": rootSpoilerKey,
        "user-agent": `NgheKe-App/${"z".repeat(340)}`,
      },
      body: { body: "Bình luận gốc tầng bàn luận sâu.", is_spoiler_zone: true },
    });
    expect(rootSpoilerRes.status).toBe(201);
    const rootSpoiler = CommentItemSchema.parse(rootSpoilerRes.json);
    expect(rootSpoiler.parent_id).toBeNull();
    expect(rootSpoiler.is_spoiler_zone).toBe(true);

    // Gọi lặp cùng Idempotency-Key với cùng nội dung → trả đúng bản ghi cũ, không tăng comment_count
    const replayRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": rootSpoilerKey },
      body: { body: "Bình luận gốc tầng bàn luận sâu.", is_spoiler_zone: true },
    });
    expect(replayRes.status).toBe(201);
    expect(CommentItemSchema.parse(replayRes.json).id).toBe(rootSpoiler.id);

    // Gọi lặp cùng Idempotency-Key nhưng KHÁC body hoặc is_spoiler_zone → 422 VALIDATION_FAILED
    const replayBodyMismatch = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": rootSpoilerKey },
      body: { body: "Nội dung khác hoàn toàn.", is_spoiler_zone: true },
    });
    expect(replayBodyMismatch.status).toBe(422);
    expect(ErrorBodySchema.parse(replayBodyMismatch.json).error.code).toBe("VALIDATION_FAILED");

    const replayZoneMismatch = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": rootSpoilerKey },
      body: { body: "Bình luận gốc tầng bàn luận sâu.", is_spoiler_zone: false },
    });
    expect(replayZoneMismatch.status).toBe(422);
    expect(ErrorBodySchema.parse(replayZoneMismatch.json).error.code).toBe("VALIDATION_FAILED");

    // Kiểm tra compliance_security_logs COMMENT_POSTED + user_agent <= 300
    const secLogs = await db.query<{ action_type: string; user_agent: string | null }>(
      `SELECT action_type, user_agent FROM compliance_security_logs WHERE reference_id = $1::uuid`,
      [rootSpoiler.id],
    );
    expect(secLogs.rows).toHaveLength(1);
    expect(secLogs.rows[0]?.action_type).toBe("COMMENT_POSTED");
    expect(secLogs.rows[0]?.user_agent?.length).toBeLessThanOrEqual(300);

    // parent_id trỏ sang truyện khác: người đã mở khóa truyện chứa parent → 422; người CHƯA mở khóa → 404 (chống oracle)
    const crossStoryReply = await apiRequest("POST", `/stories/${otherStory.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Trả lời nhầm truyện", is_spoiler_zone: false, parent_id: rootSpoiler.id },
    });
    expect(crossStoryReply.status).toBe(422);
    expect(ErrorBodySchema.parse(crossStoryReply.json).error.code).toBe("VALIDATION_FAILED");

    const lockedCrossStoryProbe = await apiRequest("POST", `/stories/${otherStory.id}/comments`, {
      userId: otherUser.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Dò UUID spoiler truyện khác", is_spoiler_zone: false, parent_id: rootSpoiler.id },
    });
    expect(lockedCrossStoryProbe.status).toBe(404);
    expect(ErrorBodySchema.parse(lockedCrossStoryProbe.json).error.code).toBe("NOT_FOUND");

    // Người chưa mở khóa trả lời bình luận tầng spoiler (dù gửi is_spoiler_zone: false) → 403 STORY_LOCKED
    const lockedReplySpoiler = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: otherUser.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Thử reply vào spoiler", is_spoiler_zone: false, parent_id: rootSpoiler.id },
    });
    expect(lockedReplySpoiler.status).toBe(403);
    expect(ErrorBodySchema.parse(lockedReplySpoiler.json).error.code).toBe("STORY_LOCKED");

    // Người chưa mở khóa báo cáo bình luận tầng spoiler → 404 NOT_FOUND (chống dò UUID spoiler!)
    const lockedSpoilerReport = await apiRequest("POST", "/reports", {
      userId: otherUser.id,
      body: { target_type: "COMMENT", target_id: rootSpoiler.id, reason_code: "SPAM" },
    });
    expect(lockedSpoilerReport.status).toBe(404);
    expect(ErrorBodySchema.parse(lockedSpoilerReport.json).error.code).toBe("NOT_FOUND");

    // Reply cấp 1 vào rootSpoiler với is_spoiler_zone: false → bị ép is_spoiler_zone: true
    const reply1Res = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Trả lời cấp 1.", is_spoiler_zone: false, parent_id: rootSpoiler.id },
    });
    expect(reply1Res.status).toBe(201);
    const reply1 = CommentItemSchema.parse(reply1Res.json);
    expect(reply1.parent_id).toBe(rootSpoiler.id);
    expect(reply1.is_spoiler_zone).toBe(true);

    // Reply vào reply1 (cấp 2 → bị phẳng về rootSpoiler.id và giữ is_spoiler_zone: true)
    const reply2Res = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Trả lời lồng cấp 2 bị phẳng về cấp 1.", is_spoiler_zone: false, parent_id: reply1.id },
    });
    expect(reply2Res.status).toBe(201);
    const reply2 = CommentItemSchema.parse(reply2Res.json);
    expect(reply2.parent_id).toBe(rootSpoiler.id);
    expect(reply2.is_spoiler_zone).toBe(true);

    // 7. Giới hạn 10 bình luận/60 phút: đã có 3 bình luận (rootSpoiler, reply1, reply2), thêm 7 bình luận → bình luận thứ 11 bị 429 RATE_LIMITED
    for (let i = 4; i <= BUSINESS_RULES.HOURLY_COMMENT_LIMIT; i += 1) {
      const ok = await apiRequest("POST", `/stories/${story.id}/comments`, {
        userId: commenter.id,
        headers: { "Idempotency-Key": randomUUID() },
        body: { body: `Bình luận số ${i} trong cùng giờ.`, is_spoiler_zone: false },
      });
      expect(ok.status).toBe(201);
    }

    const eleventh = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Bình luận thứ 11 phải bị chặn.", is_spoiler_zone: false },
    });
    expect(eleventh.status).toBe(429);
    expect(ErrorBodySchema.parse(eleventh.json).error.code).toBe("RATE_LIMITED");

    // Xác minh stories.comment_count = 10
    const countBeforeHide = (
      await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.comment_count;
    expect(countBeforeHide).toBe(10);

    // 8. POST /comments/:id/hide — người không phải tác giả truyện → 403; chính tác giả → 200, HIDDEN_MOD, giảm count, ghi admin_audit_logs
    const hideForbidden = await apiRequest("POST", `/comments/${reply1.id}/hide`, {
      userId: commenter.id,
    });
    expect(hideForbidden.status).toBe(403);
    expect(ErrorBodySchema.parse(hideForbidden.json).error.code).toBe("FORBIDDEN");

    const hideOk = await apiRequest("POST", `/comments/${reply1.id}/hide`, {
      userId: author.id,
    });
    expect(hideOk.status).toBe(200);
    expect(hideOk.json).toEqual({ ok: true });

    const hiddenRow = (
      await db.query<{ status: string }>(`SELECT status FROM comments WHERE id = $1::uuid`, [reply1.id])
    ).rows[0];
    expect(hiddenRow?.status).toBe("HIDDEN_MOD");

    const countAfterHide = (
      await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.comment_count;
    expect(countAfterHide).toBe(9);

    const hideAudit = await db.query<{ actor_id: string; action: string; target_type: string }>(
      `SELECT actor_id, action, target_type FROM admin_audit_logs WHERE target_id = $1::uuid`,
      [reply1.id],
    );
    expect(hideAudit.rows).toEqual([
      { actor_id: author.id, action: "COMMENT_HIDDEN_BY_AUTHOR", target_type: "COMMENT" },
    ]);

    // 9. DELETE /comments/:id — người khác (kể cả tác giả truyện) → 403; chính người viết → 200, DELETED, body='', giảm count
    const delForbidden = await apiRequest("DELETE", `/comments/${reply2.id}`, {
      userId: author.id,
    });
    expect(delForbidden.status).toBe(403);

    const delOk = await apiRequest("DELETE", `/comments/${reply2.id}`, {
      userId: commenter.id,
    });
    expect(delOk.status).toBe(200);
    expect(delOk.json).toEqual({ ok: true });

    const deletedRow = (
      await db.query<{ status: string; body: string }>(`SELECT status, body FROM comments WHERE id = $1::uuid`, [
        reply2.id,
      ])
    ).rows[0];
    expect(deletedRow).toEqual({ status: "DELETED", body: "" });

    const countAfterDelete = (
      await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.comment_count;
    expect(countAfterDelete).toBe(8);

    // Xóa bình luận vốn đã HIDDEN_MOD không làm giảm comment_count thêm lần nữa
    const delHidden = await apiRequest("DELETE", `/comments/${reply1.id}`, {
      userId: commenter.id,
    });
    expect(delHidden.status).toBe(200);
    const countAfterDelHidden = (
      await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.comment_count;
    expect(countAfterDelHidden).toBe(8);
  });

  it("S5-04 POST /reports (ABOUT_ME_OR_MY_PLACE): tự ẩn ngay tức thì, giới hạn 3/ngày VN, và tước quyền tự ẩn sau 2 lần bị bác (gồm cả kế thừa từ compliance_account_archives)", async () => {
    currentNow = new Date("2026-11-24T10:00:00.000Z");
    const author = await seedUser(db);
    const unverified = await seedUser(db, { verified: false });
    const reporter = await seedUser(db, { verified: true });

    const [story0, story1, story2, story3] = await Promise.all([
      seedStory(db, { authorId: author.id, title: "Truyện báo khẩn 1" }),
      seedStory(db, { authorId: author.id, title: "Truyện báo khẩn 2" }),
      seedStory(db, { authorId: author.id, title: "Truyện báo khẩn 3" }),
      seedStory(db, { authorId: author.id, title: "Truyện báo khẩn 4" }),
    ]);

    // Chưa xác thực SĐT → 403 PHONE_VERIFICATION_REQUIRED
    const unverifiedReport = await apiRequest("POST", "/reports", {
      userId: unverified.id,
      body: {
        target_type: "STORY",
        target_id: story0.id,
        reason_code: "ABOUT_ME_OR_MY_PLACE",
      },
    });
    expect(unverifiedReport.status).toBe(403);
    expect(ErrorBodySchema.parse(unverifiedReport.json).error.code).toBe(
      "PHONE_VERIFICATION_REQUIRED",
    );

    // Lần 1 → truyện lập tức chuyển HIDDEN_PENDING_REVIEW (story_auto_hidden: true) + đánh dấu mapRefresh dirty
    const r1 = await apiRequest("POST", "/reports", {
      userId: reporter.id,
      body: {
        target_type: "STORY",
        target_id: story0.id,
        reason_code: "ABOUT_ME_OR_MY_PLACE",
        note: "Truyện nhắc tới căn nhà của gia đình tôi.",
      },
    });
    expect(r1.status).toBe(201);
    const parsedR1 = CreateReportResponseSchema.parse(r1.json);
    expect(parsedR1.story_auto_hidden).toBe(true);
    expect(parsedR1.idempotent).toBe(false);
    expect(mapRefresh.isDirty()).toBe(true);

    const s0Row = (
      await db.query<{ status: string }>(`SELECT status FROM stories WHERE id = $1::uuid`, [
        story0.id,
      ])
    ).rows[0];
    expect(s0Row?.status).toBe("HIDDEN_PENDING_REVIEW");

    // Gọi lại cùng đối tượng → idempotent, không tốn thêm lượt
    const r1Dup = await apiRequest("POST", "/reports", {
      userId: reporter.id,
      body: {
        target_type: "STORY",
        target_id: story0.id,
        reason_code: "ABOUT_ME_OR_MY_PLACE",
      },
    });
    expect(r1Dup.status).toBe(201);
    const parsedR1Dup = CreateReportResponseSchema.parse(r1Dup.json);
    expect(parsedR1Dup.id).toBe(parsedR1.id);
    expect(parsedR1Dup.idempotent).toBe(true);

    // Lần 2 và lần 3 trong cùng ngày VN đều thành công & tự ẩn
    for (const targetStory of [story1, story2]) {
      const res = await apiRequest("POST", "/reports", {
        userId: reporter.id,
        body: {
          target_type: "STORY",
          target_id: targetStory.id,
          reason_code: "ABOUT_ME_OR_MY_PLACE",
        },
      });
      expect(res.status).toBe(201);
      expect(CreateReportResponseSchema.parse(res.json).story_auto_hidden).toBe(true);
    }

    // Lần 4 trong cùng ngày VN → 429 DAILY_LIMIT_REACHED
    const r4 = await apiRequest("POST", "/reports", {
      userId: reporter.id,
      body: {
        target_type: "STORY",
        target_id: story3.id,
        reason_code: "ABOUT_ME_OR_MY_PLACE",
      },
    });
    expect(r4.status).toBe(429);
    expect(ErrorBodySchema.parse(r4.json).error.code).toBe("DAILY_LIMIT_REACHED");

    // Kế thừa 2 lần bị bác từ compliance_account_archives theo phone_hash:
    // Tài khoản cũ (đã xóa) cùng phone_hash có 1 lần bị bác trong archive + tài khoản mới có 1 báo cáo bị bác → tổng = 2!
    const sharedPhoneHash = "f".repeat(64);
    const deletedOldUser = await seedUser(db, {
      status: "DELETED",
      verified: false,
      phoneHash: null,
    });
    await db.query(
      `INSERT INTO compliance_account_archives (user_id, phone_hash, dismissed_urgent_reports_count)
       VALUES ($1::uuid, $2::varchar, 1)`,
      [deletedOldUser.id, sharedPhoneHash],
    );

    const returningReporter = await seedUser(db, {
      verified: true,
      phoneHash: sharedPhoneHash,
    });
    const prevDismissedStory = await seedStory(db, { authorId: author.id });
    const freshStory = await seedStory(db, { authorId: author.id });

    // Tài khoản mới đã có 1 lần bị bác RESOLVED_DISMISSED
    await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason_code, status, created_at)
       VALUES ($1::uuid, 'STORY', $2::uuid, 'ABOUT_ME_OR_MY_PLACE', 'RESOLVED_DISMISSED', '2026-11-20T08:00:00.000Z')`,
      [returningReporter.id, prevDismissedStory.id],
    );

    // Gửi báo cáo khẩn mới: tổng bị bác = 1 (hiện tại) + 1 (archive) = 2 → vẫn tạo OPEN nhưng KHÔNG tự ẩn truyện!
    const revokedRes = await apiRequest("POST", "/reports", {
      userId: returningReporter.id,
      body: {
        target_type: "STORY",
        target_id: freshStory.id,
        reason_code: "ABOUT_ME_OR_MY_PLACE",
        note: "Báo cáo từ tài khoản đã hết quyền tự ẩn tức thì.",
      },
    });
    expect(revokedRes.status).toBe(201);
    const parsedRevoked = CreateReportResponseSchema.parse(revokedRes.json);
    expect(parsedRevoked.status).toBe("OPEN");
    expect(parsedRevoked.story_auto_hidden).toBe(false);

    const freshStoryRow = (
      await db.query<{ status: string }>(`SELECT status FROM stories WHERE id = $1::uuid`, [
        freshStory.id,
      ])
    ).rows[0];
    expect(freshStoryRow?.status).toBe("PUBLISHED");
  });

  it("S5-04 tự ẩn bình luận đủ 3 báo cáo xác thực (1 người lặp tính 1, chưa xác thực bị chặn 403, đủ 3 chuyển HIDDEN_AUTO và giảm comment_count)", async () => {
    currentNow = new Date("2026-11-24T11:00:00.000Z");
    const author = await seedUser(db);
    const commenter = await seedUser(db);
    const reporter1 = await seedUser(db, { verified: true });
    const reporter2 = await seedUser(db, { verified: true });
    const reporter3 = await seedUser(db, { verified: true });
    const unverifiedReporter = await seedUser(db, { verified: false });

    const story = await seedStory(db, { authorId: author.id });

    const commentRes = await apiRequest("POST", `/stories/${story.id}/comments`, {
      userId: commenter.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Một bình luận bị cộng đồng báo cáo nhiều lần.", is_spoiler_zone: false },
    });
    expect(commentRes.status).toBe(201);
    const comment = CommentItemSchema.parse(commentRes.json);

    // Người 1 báo cáo 3 lần liên tiếp → chỉ tính 1
    for (let i = 0; i < 3; i += 1) {
      const r = await apiRequest("POST", "/reports", {
        userId: reporter1.id,
        body: { target_type: "COMMENT", target_id: comment.id, reason_code: "SPAM" },
      });
      expect(r.status).toBe(201);
      const parsed = CreateReportResponseSchema.parse(r.json);
      expect(parsed.comment_auto_hidden).toBe(false);
      expect(parsed.idempotent).toBe(i > 0);
    }

    // Tài khoản chưa xác thực SĐT bị chặn 403
    const unverifiedAttempt = await apiRequest("POST", "/reports", {
      userId: unverifiedReporter.id,
      body: { target_type: "COMMENT", target_id: comment.id, reason_code: "SPAM" },
    });
    expect(unverifiedAttempt.status).toBe(403);
    expect(ErrorBodySchema.parse(unverifiedAttempt.json).error.code).toBe(
      "PHONE_VERIFICATION_REQUIRED",
    );

    // Người 2 báo cáo → report_count = 2, vẫn VISIBLE
    const rep2 = await apiRequest("POST", "/reports", {
      userId: reporter2.id,
      body: { target_type: "COMMENT", target_id: comment.id, reason_code: "SPAM" },
    });
    expect(rep2.status).toBe(201);
    expect(CreateReportResponseSchema.parse(rep2.json).comment_auto_hidden).toBe(false);

    const midRow = (
      await db.query<{ status: string; report_count: number }>(
        `SELECT status, report_count FROM comments WHERE id = $1::uuid`,
        [comment.id],
      )
    ).rows[0];
    expect(midRow).toEqual({ status: "VISIBLE", report_count: 2 });

    // Người 3 báo cáo → đủ 3 xác thực → HIDDEN_AUTO và stories.comment_count giảm từ 1 về 0
    const rep3 = await apiRequest("POST", "/reports", {
      userId: reporter3.id,
      body: { target_type: "COMMENT", target_id: comment.id, reason_code: "SPAM" },
    });
    expect(rep3.status).toBe(201);
    expect(CreateReportResponseSchema.parse(rep3.json).comment_auto_hidden).toBe(true);

    const finalComment = (
      await db.query<{ status: string; report_count: number }>(
        `SELECT status, report_count FROM comments WHERE id = $1::uuid`,
        [comment.id],
      )
    ).rows[0];
    expect(finalComment).toEqual({ status: "HIDDEN_AUTO", report_count: 3 });

    const storyCount = (
      await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [
        story.id,
      ])
    ).rows[0]?.comment_count;
    expect(storyCount).toBe(0);

    // Không còn hiển thị ở GET /stories/:id/comments
    const listAfterAutoHide = await apiRequest("GET", `/stories/${story.id}/comments?zone=public`);
    expect(CommentPageSchema.parse(listAfterAutoHide.json).items).toHaveLength(0);
  });

  it("S5-04 PUT/DELETE /blocks/:userId & GET /me/blocks: xóa social_follows 2 chiều và ẩn bình luận hai chiều", async () => {
    currentNow = new Date("2026-11-24T12:00:00.000Z");
    const author = await seedUser(db);
    const userA = await seedUser(db);
    const userB = await seedUser(db);
    const storyByAuthor = await seedStory(db, { authorId: author.id });

    // Thiết lập theo dõi hai chiều A <-> B
    await db.query(
      `INSERT INTO social_follows (follower_id, followee_id) VALUES ($1::uuid, $2::uuid), ($2::uuid, $1::uuid)`,
      [userA.id, userB.id],
    );

    // Cả A và B cùng bình luận công khai dưới truyện của author
    const commentByA = await apiRequest("POST", `/stories/${storyByAuthor.id}/comments`, {
      userId: userA.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Bình luận của người dùng A.", is_spoiler_zone: false },
    });
    expect(commentByA.status).toBe(201);

    const commentByB = await apiRequest("POST", `/stories/${storyByAuthor.id}/comments`, {
      userId: userB.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Bình luận của người dùng B.", is_spoiler_zone: false },
    });
    expect(commentByB.status).toBe(201);

    // Không được tự chặn chính mình → 422
    const selfBlock = await apiRequest("PUT", `/blocks/${userA.id}`, { userId: userA.id });
    expect(selfBlock.status).toBe(422);
    expect(ErrorBodySchema.parse(selfBlock.json).error.code).toBe("VALIDATION_FAILED");

    // A chặn B → 200, xóa cả 2 chiều social_follows
    const blockRes = await apiRequest("PUT", `/blocks/${userB.id}`, { userId: userA.id });
    expect(blockRes.status).toBe(200);
    expect(blockRes.json).toEqual({ ok: true, blocked_user_id: userB.id });

    const remainingFollows = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n
         FROM social_follows
        WHERE (follower_id = $1::uuid AND followee_id = $2::uuid)
           OR (follower_id = $2::uuid AND followee_id = $1::uuid)`,
      [userA.id, userB.id],
    );
    expect(remainingFollows.rows[0]?.n).toBe(0);

    // GET /me/blocks của A trả về B kèm Cache-Control: private, no-store
    const myBlocks = await apiRequest("GET", "/me/blocks", { userId: userA.id });
    expect(myBlocks.status).toBe(200);
    expect(myBlocks.headers.get("cache-control")).toBe("private, no-store");
    const parsedBlocks = BlockedUsersPageSchema.parse(myBlocks.json);
    expect(parsedBlocks.items.map((i) => i.user_id)).toEqual([userB.id]);

    // Bình luận của B biến mất với A, và bình luận của A biến mất với B (chặn hai chiều)
    const commentsForA = CommentPageSchema.parse(
      (await apiRequest("GET", `/stories/${storyByAuthor.id}/comments?zone=public`, { userId: userA.id }))
        .json,
    );
    expect(commentsForA.items.map((c) => c.user_id)).toEqual([userA.id]);

    const commentsForB = CommentPageSchema.parse(
      (await apiRequest("GET", `/stories/${storyByAuthor.id}/comments?zone=public`, { userId: userB.id }))
        .json,
    );
    expect(commentsForB.items.map((c) => c.user_id)).toEqual([userB.id]);

    // Gỡ chặn DELETE /blocks/:userId → bình luận hiện lại
    const unblockRes = await apiRequest("DELETE", `/blocks/${userB.id}`, { userId: userA.id });
    expect(unblockRes.status).toBe(200);
    expect(unblockRes.json).toEqual({ ok: true });

    const blocksAfterUnblock = BlockedUsersPageSchema.parse(
      (await apiRequest("GET", "/me/blocks", { userId: userA.id })).json,
    );
    expect(blocksAfterUnblock.items).toHaveLength(0);

    const commentsAfterUnblock = CommentPageSchema.parse(
      (await apiRequest("GET", `/stories/${storyByAuthor.id}/comments?zone=public`, { userId: userA.id }))
        .json,
    );
    expect(commentsAfterUnblock.items).toHaveLength(2);
  });

  it("Admin /admin/reports & /admin/users: chặn MEMBER 403, ưu tiên báo cáo + SLA 24h, resolve khôi phục/gỡ truyện, suspend thu hồi refresh_tokens & restore ghi admin_audit_logs", async () => {
    currentNow = new Date("2026-11-24T13:00:00.000Z");
    const admin = await seedUser(db, { role: "ADMIN" });
    const member = await seedUser(db, { role: "MEMBER" });
    const author = await seedUser(db, { role: "MEMBER" });
    const reporter = await seedUser(db, { role: "MEMBER" });

    const storySpam = await seedStory(db, { authorId: author.id, title: "Truyện SPAM" });
    const storyIllegal = await seedStory(db, { authorId: author.id, title: "Truyện ILLEGAL" });
    const storyUrgent = await seedStory(db, { authorId: author.id, title: "Truyện KHẨN" });

    // MEMBER gọi mọi endpoint Admin → 403 FORBIDDEN
    expect((await apiRequest("GET", "/admin/reports", { userId: member.id })).status).toBe(403);
    expect(
      (
        await apiRequest("POST", `/admin/users/${author.id}/suspend`, {
          userId: member.id,
          body: { scope: "ACCOUNT", reason: "Thử gọi trái quyền" },
        })
      ).status,
    ).toBe(403);

    // Tạo 3 báo cáo theo thứ tự thời gian: SPAM (13:00) → ILLEGAL (13:01) → ABOUT_ME_OR_MY_PLACE (13:02)
    currentNow = new Date("2026-11-24T13:00:00.000Z");
    const rSpam = CreateReportResponseSchema.parse(
      (
        await apiRequest("POST", "/reports", {
          userId: reporter.id,
          body: { target_type: "STORY", target_id: storySpam.id, reason_code: "SPAM" },
        })
      ).json,
    );

    currentNow = new Date("2026-11-24T13:01:00.000Z");
    const rIllegal = CreateReportResponseSchema.parse(
      (
        await apiRequest("POST", "/reports", {
          userId: reporter.id,
          body: { target_type: "STORY", target_id: storyIllegal.id, reason_code: "ILLEGAL" },
        })
      ).json,
    );

    currentNow = new Date("2026-11-24T13:02:00.000Z");
    const rUrgent = CreateReportResponseSchema.parse(
      (
        await apiRequest("POST", "/reports", {
          userId: reporter.id,
          body: { target_type: "STORY", target_id: storyUrgent.id, reason_code: "ABOUT_ME_OR_MY_PLACE" },
        })
      ).json,
    );
    expect(rUrgent.story_auto_hidden).toBe(true);

    // GET /admin/reports?status=OPEN phải xếp ưu tiên: STORY ABOUT_ME_OR_MY_PLACE (1) → ILLEGAL (2) → SPAM (3) + SLA +24h
    const listRes = await apiRequest("GET", "/admin/reports?status=OPEN", { userId: admin.id });
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("cache-control")).toBe("private, no-store");
    const list = AdminReportsListResponseSchema.parse(listRes.json);
    const relevantIds = list.items
      .filter((i) => [rUrgent.id, rIllegal.id, rSpam.id].includes(i.id))
      .map((i) => i.id);
    expect(relevantIds).toEqual([rUrgent.id, rIllegal.id, rSpam.id]);

    const urgentItem = list.items.find((i) => i.id === rUrgent.id);
    expect(urgentItem?.priority).toBe(1);
    expect(urgentItem?.target_title).toBe("Truyện KHẨN");
    expect(urgentItem?.target_slug).toBe(storyUrgent.slug);
    expect(urgentItem?.story_status).toBe("HIDDEN_PENDING_REVIEW");
    expect(urgentItem?.story_auto_hidden).toBe(true);
    expect(urgentItem?.sla_deadline_at).toBe("2026-11-25T13:02:00.000Z");

    const spamItem = list.items.find((i) => i.id === rSpam.id);
    expect(spamItem?.story_auto_hidden).toBe(false);
    expect(spamItem?.target_title).toBe("Truyện SPAM");

    // POST /admin/reports/:id/resolve — bác báo cáo khẩn và khôi phục truyện về PUBLISHED
    currentNow = new Date("2026-11-24T14:00:00.000Z");
    const resolveDismissRes = await apiRequest("POST", `/admin/reports/${rUrgent.id}/resolve`, {
      userId: admin.id,
      body: {
        status: "RESOLVED_DISMISSED",
        story_action: "KEEP_PUBLISHED",
        note: "Đã xác minh truyện là chuyện dân gian không nêu địa chỉ nhà riêng.",
      },
    });
    expect(resolveDismissRes.status).toBe(200);
    const resolvedDismiss = ResolveReportResponseSchema.parse(resolveDismissRes.json);
    expect(resolvedDismiss.status).toBe("RESOLVED_DISMISSED");
    expect(resolvedDismiss.story_status).toBe("PUBLISHED");

    const restoredStoryRow = (
      await db.query<{ status: string }>(`SELECT status FROM stories WHERE id = $1::uuid`, [
        storyUrgent.id,
      ])
    ).rows[0];
    expect(restoredStoryRow?.status).toBe("PUBLISHED");

    // Gọi resolve lại báo cáo đã đóng → 409
    const doubleResolve = await apiRequest("POST", `/admin/reports/${rUrgent.id}/resolve`, {
      userId: admin.id,
      body: { status: "RESOLVED_ACTIONED" },
    });
    expect(doubleResolve.status).toBe(409);

    // Xác minh admin_audit_logs cho REPORT_RESOLVED
    const reportAudit = await db.query<{ actor_id: string; action: string }>(
      `SELECT actor_id, action FROM admin_audit_logs WHERE target_id = $1::uuid`,
      [rUrgent.id],
    );
    expect(reportAudit.rows).toEqual([{ actor_id: admin.id, action: "REPORT_RESOLVED" }]);

    // Chấp nhận báo cáo ILLEGAL và REMOVE truyện
    const resolveRemoveRes = await apiRequest("POST", `/admin/reports/${rIllegal.id}/resolve`, {
      userId: admin.id,
      body: {
        status: "RESOLVED_ACTIONED",
        story_action: "REMOVE",
        note: "Vi phạm pháp luật.",
      },
    });
    expect(resolveRemoveRes.status).toBe(200);
    expect(ResolveReportResponseSchema.parse(resolveRemoveRes.json).story_status).toBe("REMOVED");

    // Tạo 2 refresh token đang hoạt động cho member trước khi suspend
    await db.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
       VALUES
         ($1::uuid, $2::uuid, $3, '2026-12-24T00:00:00.000Z'),
         ($1::uuid, $4::uuid, $5, '2026-12-24T00:00:00.000Z')`,
      [member.id, randomUUID(), "1".repeat(64), randomUUID(), "2".repeat(64)],
    );

    // 1. Khóa quyền đăng 7 ngày (scope: POSTING)
    const suspendPostingRes = await apiRequest("POST", `/admin/users/${member.id}/suspend`, {
      userId: admin.id,
      body: { scope: "POSTING", days: 7, reason: "Spam bình luận nhiều lần." },
    });
    expect(suspendPostingRes.status).toBe(200);
    const suspendedPosting = AdminSuspendUserResponseSchema.parse(suspendPostingRes.json);
    expect(suspendedPosting.status).toBe("ACTIVE");
    expect(suspendedPosting.posting_suspended_until).toBe("2026-12-01T14:00:00.000Z");
    expect(suspendedPosting.revoked_refresh_tokens).toBe(0);

    // Member bị chặn 403 POSTING_SUSPENDED khi bình luận
    const blockedComment = await apiRequest("POST", `/stories/${storyUrgent.id}/comments`, {
      userId: member.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Thử gửi bình luận khi bị khóa đăng.", is_spoiler_zone: false },
    });
    expect(blockedComment.status).toBe(403);
    expect(ErrorBodySchema.parse(blockedComment.json).error.code).toBe("POSTING_SUSPENDED");

    // 2. Khóa toàn bộ tài khoản (scope: ACCOUNT) → thu hồi hết refresh_tokens
    const suspendAccountRes = await apiRequest("POST", `/admin/users/${member.id}/suspend`, {
      userId: admin.id,
      body: { scope: "ACCOUNT", reason: "Tái phạm nghiêm trọng." },
    });
    expect(suspendAccountRes.status).toBe(200);
    const suspendedAccount = AdminSuspendUserResponseSchema.parse(suspendAccountRes.json);
    expect(suspendedAccount.status).toBe("SUSPENDED");
    expect(suspendedAccount.revoked_refresh_tokens).toBe(2);

    const activeTokensLeft = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM refresh_tokens WHERE user_id = $1::uuid AND revoked_at IS NULL`,
      [member.id],
    );
    expect(activeTokensLeft.rows[0]?.n).toBe(0);

    // Tài khoản bị khóa gọi endpoint cần đăng nhập → 403 FORBIDDEN
    const suspendedAuthAttempt = await apiRequest("GET", "/me/blocks", { userId: member.id });
    expect(suspendedAuthAttempt.status).toBe(403);

    // 3. Khôi phục tài khoản (/admin/users/:id/restore) → ACTIVE + xóa posting_suspended_until
    const restoreRes = await apiRequest("POST", `/admin/users/${member.id}/restore`, {
      userId: admin.id,
      body: { reason: "Đã xem xét khiếu nại và đồng ý khôi phục." },
    });
    expect(restoreRes.status).toBe(200);
    expect(AdminRestoreUserResponseSchema.parse(restoreRes.json)).toEqual({
      user_id: member.id,
      status: "ACTIVE",
      posting_suspended_until: null,
    });

    // Member có thể bình luận trở lại bình thường
    const commentAfterRestore = await apiRequest("POST", `/stories/${storyUrgent.id}/comments`, {
      userId: member.id,
      headers: { "Idempotency-Key": randomUUID() },
      body: { body: "Cảm ơn câu chuyện rất ý nghĩa.", is_spoiler_zone: false },
    });
    expect(commentAfterRestore.status).toBe(201);

    // Xác minh đủ 3 dòng admin_audit_logs cho suspend posting, suspend account, restore
    const userAudits = await db.query<{ action: string }>(
      `SELECT action FROM admin_audit_logs WHERE target_id = $1::uuid ORDER BY created_at ASC`,
      [member.id],
    );
    expect(userAudits.rows.map((r) => r.action)).toEqual([
      "USER_POSTING_SUSPENDED",
      "USER_ACCOUNT_SUSPENDED",
      "USER_RESTORED",
    ]);
  });

  it("Vòng sửa 1 — resolveReport cho COMMENT (HIDDEN_MOD / khôi phục HIDDEN_AUTO + tính lại comment_count), KEEP_PUBLISHED giữ ẩn khi còn báo cáo khẩn OPEN khác, và TOTP trên AdminReports/AdminUsers", async () => {
    currentNow = new Date("2026-11-24T15:00:00.000Z");
    const admin = await seedUser(db, { role: "ADMIN" });
    const author = await seedUser(db);
    const commenter = await seedUser(db);
    const rep1 = await seedUser(db);
    const rep2 = await seedUser(db);
    const rep3 = await seedUser(db);

    const story = await seedStory(db, { authorId: author.id, title: "Truyện kiểm tra resolve comment" });

    // Tạo 2 bình luận công khai trên cùng 1 truyện
    const c1 = CommentItemSchema.parse(
      (
        await apiRequest("POST", `/stories/${story.id}/comments`, {
          userId: commenter.id,
          headers: { "Idempotency-Key": randomUUID() },
          body: { body: "Bình luận 1 cần ẩn bởi kiểm duyệt viên.", is_spoiler_zone: false },
        })
      ).json,
    );
    const c2 = CommentItemSchema.parse(
      (
        await apiRequest("POST", `/stories/${story.id}/comments`, {
          userId: commenter.id,
          headers: { "Idempotency-Key": randomUUID() },
          body: { body: "Bình luận 2 bị tự ẩn nhưng thực ra vô hại.", is_spoiler_zone: false },
        })
      ).json,
    );

    // 1. Báo cáo c1 với ABOUT_ME_OR_MY_PLACE → target_type=COMMENT không được xếp priority 1!
    const rc1 = CreateReportResponseSchema.parse(
      (
        await apiRequest("POST", "/reports", {
          userId: rep1.id,
          body: { target_type: "COMMENT", target_id: c1.id, reason_code: "ABOUT_ME_OR_MY_PLACE" },
        })
      ).json,
    );
    const listBefore = AdminReportsListResponseSchema.parse(
      (await apiRequest("GET", "/admin/reports?status=OPEN", { userId: admin.id })).json,
    );
    const rc1Item = listBefore.items.find((x) => x.id === rc1.id);
    expect(rc1Item?.priority).toBe(3);
    expect(rc1Item?.story_auto_hidden).toBe(false);
    expect(rc1Item?.target_title).toBeNull();

    // 2. Resolve báo cáo c1 với RESOLVED_ACTIONED → c1 chuyển HIDDEN_MOD và stories.comment_count = 1
    const resActioned = await apiRequest("POST", `/admin/reports/${rc1.id}/resolve`, {
      userId: admin.id,
      body: { status: "RESOLVED_ACTIONED", note: "Vi phạm quy tắc bình luận." },
    });
    expect(resActioned.status).toBe(200);
    expect(resActioned.headers.get("cache-control")).toBe("private, no-store");
    expect(
      (await db.query<{ status: string }>(`SELECT status FROM comments WHERE id = $1::uuid`, [c1.id])).rows[0]
        ?.status,
    ).toBe("HIDDEN_MOD");
    expect(
      (await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [story.id]))
        .rows[0]?.comment_count,
    ).toBe(1);

    // 3. 3 người báo cáo c2 → HIDDEN_AUTO, stories.comment_count = 0; Admin bác báo cáo → khôi phục VISIBLE & comment_count = 1
    let lastC2ReportId = "";
    for (const u of [rep1, rep2, rep3]) {
      const r = CreateReportResponseSchema.parse(
        (
          await apiRequest("POST", "/reports", {
            userId: u.id,
            body: { target_type: "COMMENT", target_id: c2.id, reason_code: "SPAM" },
          })
        ).json,
      );
      lastC2ReportId = r.id;
    }
    expect(
      (await db.query<{ status: string }>(`SELECT status FROM comments WHERE id = $1::uuid`, [c2.id])).rows[0]
        ?.status,
    ).toBe("HIDDEN_AUTO");
    expect(
      (await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [story.id]))
        .rows[0]?.comment_count,
    ).toBe(0);

    const resDismissed = await apiRequest("POST", `/admin/reports/${lastC2ReportId}/resolve`, {
      userId: admin.id,
      body: { status: "RESOLVED_DISMISSED", note: "Bình luận hợp lệ, khôi phục hiển thị." },
    });
    expect(resDismissed.status).toBe(200);
    expect(
      (await db.query<{ status: string }>(`SELECT status FROM comments WHERE id = $1::uuid`, [c2.id])).rows[0]
        ?.status,
    ).toBe("VISIBLE");
    expect(
      (await db.query<{ comment_count: number }>(`SELECT comment_count FROM stories WHERE id = $1::uuid`, [story.id]))
        .rows[0]?.comment_count,
    ).toBe(1);

    // 4. Hai báo cáo khẩn ABOUT_ME_OR_MY_PLACE cùng mở trên 1 truyện: đóng báo cáo đầu với KEEP_PUBLISHED
    //    KHÔNG được mở lại PUBLISHED khi báo cáo khẩn thứ 2 vẫn OPEN!
    const dualStory = await seedStory(db, { authorId: author.id, title: "Truyện bị 2 báo cáo khẩn" });
    const urg1 = CreateReportResponseSchema.parse(
      (
        await apiRequest("POST", "/reports", {
          userId: rep1.id,
          body: { target_type: "STORY", target_id: dualStory.id, reason_code: "ABOUT_ME_OR_MY_PLACE" },
        })
      ).json,
    );
    const urg2 = CreateReportResponseSchema.parse(
      (
        await apiRequest("POST", "/reports", {
          userId: rep2.id,
          body: { target_type: "STORY", target_id: dualStory.id, reason_code: "ABOUT_ME_OR_MY_PLACE" },
        })
      ).json,
    );
    expect(urg1.story_auto_hidden).toBe(true);

    const close1 = ResolveReportResponseSchema.parse(
      (
        await apiRequest("POST", `/admin/reports/${urg1.id}/resolve`, {
          userId: admin.id,
          body: { status: "RESOLVED_DISMISSED", story_action: "KEEP_PUBLISHED" },
        })
      ).json,
    );
    expect(close1.story_status).toBe("HIDDEN_PENDING_REVIEW");

    const close2 = ResolveReportResponseSchema.parse(
      (
        await apiRequest("POST", `/admin/reports/${urg2.id}/resolve`, {
          userId: admin.id,
          body: { status: "RESOLVED_DISMISSED", story_action: "KEEP_PUBLISHED" },
        })
      ).json,
    );
    expect(close2.story_status).toBe("PUBLISHED");

    // 5. Khi bật ADMIN_TOTP_SECRET, AdminReportsController và AdminUsersController đều bắt buộc TOTP + chống replay
    const prevSecret = process.env.ADMIN_TOTP_SECRET;
    process.env.ADMIN_TOTP_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    try {
      expect((await apiRequest("GET", "/admin/reports", { userId: admin.id })).status).toBe(403);
      expect(
        (
          await apiRequest("POST", `/admin/users/${commenter.id}/suspend`, {
            userId: admin.id,
            body: { scope: "POSTING", days: 1, reason: "Thử thiếu TOTP" },
          })
        ).status,
      ).toBe(403);

      const code1 = generateTotpCode(process.env.ADMIN_TOTP_SECRET, currentNow);
      const okReports = await apiRequest("GET", "/admin/reports", {
        userId: admin.id,
        headers: { "x-admin-totp": code1 },
      });
      expect(okReports.status).toBe(200);

      // Replay cùng mã TOTP ở bước hiện tại trên /admin/users → 403
      const replayOnUsers = await apiRequest("POST", `/admin/users/${commenter.id}/suspend`, {
        userId: admin.id,
        headers: { "x-admin-totp": code1 },
        body: { scope: "POSTING", days: 1, reason: "Thử replay TOTP" },
      });
      expect(replayOnUsers.status).toBe(403);
    } finally {
      if (prevSecret === undefined) delete process.env.ADMIN_TOTP_SECRET;
      else process.env.ADMIN_TOTP_SECRET = prevSecret;
    }
  });
});
