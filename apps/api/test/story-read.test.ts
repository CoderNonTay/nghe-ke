import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  createEmbeddedTestDb,
  createPgliteExecutor,
  type SqlExecutor,
} from "@nghe-ke/db";
import {
  computeDisplayLocation,
  cutStoryPreview,
  ErrorBodySchema,
  PlaceStoriesPageSchema,
  StoryFullSchema,
  StoryPreviewSchema,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule, StoriesModule } from "../src/app.module.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { StoryReadController } from "../src/modules/stories/story-read.controller.js";
import { StoryReadService } from "../src/modules/stories/story-read.service.js";
import { StoryBodyReader } from "../src/modules/unlock/story-body.reader.js";

const AFTER_CUT_SENTINEL = "@@SAU-DIEM-CAT@@";

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "raw_submitted_geog",
  "full_body_content",
  "editor_telemetry",
  "author_location_note",
  "phone",
  "phone_hash",
  "phone_encrypted",
  "xu_vang_price",
  "price_xu_vang",
  "vip_included",
  "is_premium",
]);

function expectNoLeak(
  payload: unknown,
  fixtures: {
    forbiddenStrings?: string[];
    rawCoords?: Array<{ lat: number; lng: number }>;
  } = {},
): void {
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
        if (FORBIDDEN_RESPONSE_KEYS.has(key)) {
          throw new Error(`Phát hiện khóa nhạy cảm / Phase 1B bị rò rỉ tại ${path}.${key}`);
        }
        walk(value, `${path}.${key}`);
      }
    }
  };
  walk(payload, "$");

  const serialized = JSON.stringify(payload);
  for (const s of fixtures.forbiddenStrings ?? []) {
    expect(serialized).not.toContain(s);
  }
  for (const coord of fixtures.rawCoords ?? []) {
    expect(serialized).not.toContain(String(coord.lat));
    expect(serialized).not.toContain(String(coord.lng));
  }
}

function makeBodyWithSentinel(): string {
  const openingSentence =
    "Chiều muộn bên bến sông Hoài, đèn lồng gỗ trước hiên nhà cổ bắt đầu hắt ánh vàng dịu lên mặt nước phẳng lặng quanh khu phố ven sông.";
  const tailSentence =
    "Đêm xuống sâu hơn, người gác đình mới kể tiếp câu chuyện giấu kín suốt ba đời trong chiếc rương gỗ lim phía sau gian thờ cũ.";
  // 4 câu mở đầu (~112 từ) để chắc chắn điểm cắt 20% nằm trước mốc đánh dấu,
  // và 8 câu phía sau mang chuỗi @@SAU-DIEM-CAT@@ để tổng độ dài > 350 từ.
  const intro = Array.from({ length: 4 }, () => openingSentence).join(" ");
  const rest = Array.from(
    { length: 8 },
    (_, i) => (i === 4 ? `${tailSentence} ${AFTER_CUT_SENTINEL}` : tailSentence),
  ).join(" ");
  return `${intro}\n\n${rest}`;
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    role?: "MEMBER" | "MODERATOR" | "ADMIN";
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    username?: string;
    displayName?: string;
    avatarUrl?: string | null;
    phoneHash?: string | null;
  } = {},
): Promise<{ id: string; username: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = opts.username ?? `u_${short}`;
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, avatar_url, role, status,
       referral_code, phone_hash, phone_verified_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     RETURNING id`,
    [
      username,
      opts.displayName ?? `Người kể ${short}`,
      opts.avatarUrl === undefined ? `https://cdn.ngheke.vn/avatars/${short}.webp` : opts.avatarUrl,
      opts.role ?? "MEMBER",
      opts.status ?? "ACTIVE",
      short.toUpperCase(),
      opts.phoneHash ?? null,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) {
    throw new Error("Không tạo được người dùng fixture.");
  }
  await db.query(
    `INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`,
    [id],
  );
  return { id, username };
}

async function seedStory(
  db: SqlExecutor,
  params: {
    authorId: string;
    title?: string;
    slug?: string;
    status?:
      | "DRAFT"
      | "PENDING_MODERATION"
      | "NEEDS_REVISION"
      | "PUBLISHED"
      | "REJECTED"
      | "HIDDEN_PENDING_REVIEW"
      | "REMOVED";
    provinceCode?: string;
    wardCode?: string | null;
    wardDisplayName?: string;
    placeLabel?: string;
    rawLat?: number;
    rawLng?: number;
    locationType?: "PUBLIC_LANDMARK" | "FUZZY_ZONE";
    isPremium?: boolean;
    sourceNote?: string | null;
    publishedAt?: string | null;
    body?: string;
  },
): Promise<{
  id: string;
  slug: string;
  rawLat: number;
  rawLng: number;
  displayLat: number;
  displayLng: number;
}> {
  const id = randomUUID();
  const short = id.replace(/-/g, "").slice(-10);
  const slug = params.slug ?? `chuyen-ven-song-${short}`;
  const rawLat = params.rawLat ?? 15.877519;
  const rawLng = params.rawLng ?? 108.326417;
  const locationType = params.locationType ?? "FUZZY_ZONE";
  const body = params.body ?? makeBodyWithSentinel();
  const preview = cutStoryPreview(body);
  expect(preview.previewText).not.toContain(AFTER_CUT_SENTINEL);
  expect(body).toContain(AFTER_CUT_SENTINEL);

  const pin = computeDisplayLocation({
    rawLat,
    rawLng,
    locationType,
    isWardUrban: true,
  });
  const h3Res7 = latLngToCell(pin.displayLat, pin.displayLng, 7);
  const h3Res9 = latLngToCell(pin.displayLat, pin.displayLng, 9);
  const status = params.status ?? "PUBLISHED";
  const publishedAt =
    params.publishedAt !== undefined
      ? params.publishedAt
      : status === "PUBLISHED"
        ? "2026-11-23T08:00:00.000Z"
        : null;

  await db.query(
    `INSERT INTO stories (
       id, author_id, slug, title, category, origin_declaration, source_note,
       location_type, display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_code, ward_display_name, place_label, hook_preview_content,
       word_count, reading_time_sec, price_dom_lua, price_xu_vang, is_premium,
       status, published_at
     ) VALUES (
       $1::uuid, $2::uuid, $3, $4, 'CULTURE_HISTORY', 'REAL_HISTORICAL', $5,
       $6, ST_SetSRID(ST_MakePoint($7::float8, $8::float8), 4326)::geography, $9::int, $10, $11,
       $12, $13, $14, $15, $16,
       $17::int, $18::int, 20, 10, $19::boolean,
       $20, $21::timestamptz
     )`,
    [
      id,
      params.authorId,
      slug,
      params.title ?? `Chuyện cũ bến sông ${short}`,
      params.sourceNote === undefined
        ? "Biên niên sử phố cổ Hội An, tập 2"
        : params.sourceNote,
      locationType,
      pin.displayLng,
      pin.displayLat,
      pin.unlockRadiusM,
      h3Res7,
      h3Res9,
      params.provinceCode ?? "48",
      params.wardCode === undefined ? "20194" : params.wardCode,
      params.wardDisplayName ?? "Phường Hội An",
      params.placeLabel ?? "Khu vực bến sông Hoài",
      preview.previewText,
      preview.totalWordCount,
      preview.estimatedReadingSeconds,
      params.isPremium ?? false,
      status,
      publishedAt,
    ],
  );

  await db.query(
    `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`,
    [id, body],
  );

  await db.query(
    `INSERT INTO story_locations_private (story_id, raw_submitted_geog, author_location_note)
     VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography, 'Ghi chú tọa độ gốc nội bộ')`,
    [id, rawLng, rawLat],
  );

  return {
    id,
    slug,
    rawLat,
    rawLng,
    displayLat: pin.displayLat,
    displayLng: pin.displayLng,
  };
}

describe("@nghe-ke/api — S2-04 đọc thử / toàn văn qua StoryBodyReader & S6-01 cổng SEO địa danh", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  const fixedNow = new Date("2026-11-24T08:00:00.000Z");

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const storiesControllers: unknown[] =
      Reflect.getMetadata("controllers", StoriesModule) ?? [];
    const alreadyWired = storiesControllers.includes(StoryReadController);

    const mod = await Test.createTestingModule(
      alreadyWired
        ? { imports: [AppModule] }
        : {
            imports: [AppModule],
            controllers: [StoryReadController],
            providers: [StoryBodyReader, StoryReadService],
          },
    )
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue({ now: () => fixedNow })
      .compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  async function httpGet(
    path: string,
    userId?: string,
    extraHeaders: Record<string, string> = {},
  ) {
    const headers: Record<string, string> = { ...extraHeaders };
    if (userId) headers["x-test-user-id"] = userId;
    const res = await fetch(`${baseUrl}${path}`, { headers });
    const json: unknown = await res.json();
    return {
      status: res.status,
      cacheControl: res.headers.get("cache-control"),
      json,
    };
  }

  it("GET /stories/:idOrSlug/preview (UUID & slug): không rò rỉ sau điểm cắt/tọa độ gốc/Phase 1B, đúng viewer & Cache-Control", async () => {
    const secretPhoneHash =
      "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
    const author = await seedUser(db, { phoneHash: secretPhoneHash });
    const unlockedReader = await seedUser(db);
    const story = await seedStory(db, {
      authorId: author.id,
      rawLat: 15.877519,
      rawLng: 108.326417,
      locationType: "FUZZY_ZONE",
    });

    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, stamp_label)
       VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0, 'Đã thu thập thực địa tại Phường Hội An')`,
      [unlockedReader.id, story.id],
    );
    await db.query(
      `INSERT INTO story_reactions (user_id, story_id, reaction_type) VALUES ($1::uuid, $2::uuid, 'CAPTIVATING')`,
      [unlockedReader.id, story.id],
    );
    await db.query(
      `INSERT INTO bookmarks (user_id, story_id) VALUES ($1::uuid, $2::uuid)`,
      [unlockedReader.id, story.id],
    );

    // 1. Khách gọi bằng UUID và bằng slug cho kết quả giống hệt nhau + Cache-Control: public, max-age=60
    const byId = await httpGet(`/stories/${story.id}/preview`);
    const bySlug = await httpGet(`/stories/${story.slug}/preview`);

    expect(byId.status).toBe(200);
    expect(bySlug.status).toBe(200);
    expect(byId.cacheControl).toBe("public, max-age=60");
    expect(bySlug.cacheControl).toBe("public, max-age=60");
    expect(byId.json).toEqual(bySlug.json);

    const parsedGuest = StoryPreviewSchema.parse(byId.json);
    expect(parsedGuest.ward_code).toBe("20194");
    expect(parsedGuest.viewer).toEqual({
      unlock_state: "LOCKED",
      unlock_method: null,
      stamp_label: null,
      my_reaction: null,
      bookmarked: false,
    });

    // 1b. Gửi Bearer token hết hạn / không hợp lệ lên /preview → 401 UNAUTHENTICATED (không nuốt thành khách)
    const expiredTokenRes = await httpGet(`/stories/${story.id}/preview`, undefined, {
      Authorization: "Bearer expired-token",
    });
    expect(expiredTokenRes.status).toBe(401);
    expect(ErrorBodySchema.parse(expiredTokenRes.json).error.code).toBe(
      "UNAUTHENTICATED",
    );
    expect(parsedGuest.unlock_options).toEqual({ dom_lua_price: 20 });
    expect(parsedGuest.lat).toBeCloseTo(story.displayLat, 5);
    expect(parsedGuest.lng).toBeCloseTo(story.displayLng, 5);

    expectNoLeak(byId.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL, secretPhoneHash],
      rawCoords: [{ lat: story.rawLat, lng: story.rawLng }],
    });

    // 2. Người đã đăng nhập (đã mở khóa + biểu cảm + lưu) → Cache-Control: private, no-store
    const memberRes = await httpGet(
      `/stories/${story.slug}/preview`,
      unlockedReader.id,
    );
    expect(memberRes.status).toBe(200);
    expect(memberRes.cacheControl).toBe("private, no-store");
    const parsedMember = StoryPreviewSchema.parse(memberRes.json);
    expect(parsedMember.viewer).toEqual({
      unlock_state: "UNLOCKED",
      unlock_method: "GPS_DIRECT",
      stamp_label: "Đã thu thập thực địa tại Phường Hội An",
      my_reaction: "CAPTIVATING",
      bookmarked: true,
    });
    expectNoLeak(memberRes.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL, secretPhoneHash],
      rawCoords: [{ lat: story.rawLat, lng: story.rawLng }],
    });

    // 3. Tác giả → unlock_state = OWN + Cache-Control: private, no-store
    const authorRes = await httpGet(`/stories/${story.id}/preview`, author.id);
    expect(authorRes.status).toBe(200);
    expect(authorRes.cacheControl).toBe("private, no-store");
    expect(StoryPreviewSchema.parse(authorRes.json).viewer.unlock_state).toBe(
      "OWN",
    );

    // 4. Truyện is_premium = true → dom_lua_price = null và KHÔNG lộ khóa is_premium/xu_vang_price
    const premiumStory = await seedStory(db, {
      authorId: author.id,
      isPremium: true,
    });
    const premiumRes = await httpGet(`/stories/${premiumStory.id}/preview`);
    expect(premiumRes.status).toBe(200);
    expect(
      StoryPreviewSchema.parse(premiumRes.json).unlock_options,
    ).toEqual({ dom_lua_price: null });
    expectNoLeak(premiumRes.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL],
      rawCoords: [{ lat: premiumStory.rawLat, lng: premiumStory.rawLng }],
    });
  });

  it("GET /stories/:id/full: kiểm đủ cả 5 dòng bảng phân quyền + khách 401 + audit log Admin + không rò rỉ tọa độ gốc", async () => {
    const author = await seedUser(db);
    const unlockedMember = await seedUser(db);
    const lockedMember = await seedUser(db);
    const admin = await seedUser(db, { role: "ADMIN" });

    const publishedStory = await seedStory(db, {
      authorId: author.id,
      status: "PUBLISHED",
      rawLat: 21.028771,
      rawLng: 105.852369,
    });
    const pendingStory = await seedStory(db, {
      authorId: author.id,
      status: "PENDING_MODERATION",
      rawLat: 21.029111,
      rawLng: 105.851222,
    });
    const hiddenStory = await seedStory(db, {
      authorId: author.id,
      status: "HIDDEN_PENDING_REVIEW",
      rawLat: 21.027333,
      rawLng: 105.853444,
    });
    const removedStory = await seedStory(db, {
      authorId: author.id,
      status: "REMOVED",
    });

    // Mở khóa sẵn cho unlockedMember trên publishedStory, hiddenStory và removedStory
    for (const sId of [publishedStory.id, hiddenStory.id, removedStory.id]) {
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20)`,
        [unlockedMember.id, sId],
      );
    }

    // 1. Khách (không token) → 401 UNAUTHENTICATED
    const guestRes = await httpGet(`/stories/${publishedStory.id}/full`);
    expect(guestRes.status).toBe(401);
    expect(ErrorBodySchema.parse(guestRes.json).error.code).toBe(
      "UNAUTHENTICATED",
    );
    expect(guestRes.cacheControl).toBe("private, no-store");

    // 2. Thành viên chưa mở khóa, truyện PUBLISHED → 403 STORY_LOCKED
    const lockedRes = await httpGet(
      `/stories/${publishedStory.id}/full`,
      lockedMember.id,
    );
    expect(lockedRes.status).toBe(403);
    expect(ErrorBodySchema.parse(lockedRes.json).error.code).toBe(
      "STORY_LOCKED",
    );
    expect(JSON.stringify(lockedRes.json)).not.toContain(AFTER_CUT_SENTINEL);

    // 2b. Thành viên chưa mở khóa, truyện PENDING_MODERATION → 404 NOT_FOUND (không lộ sự tồn tại!)
    const lockedPendingRes = await httpGet(
      `/stories/${pendingStory.id}/full`,
      lockedMember.id,
    );
    expect(lockedPendingRes.status).toBe(404);
    expect(ErrorBodySchema.parse(lockedPendingRes.json).error.code).toBe(
      "NOT_FOUND",
    );

    // 3. Thành viên đã mở khóa, truyện PUBLISHED → 200 kèm @@SAU-DIEM-CAT@@, không rò tọa độ gốc
    const unlockedRes = await httpGet(
      `/stories/${publishedStory.id}/full`,
      unlockedMember.id,
    );
    expect(unlockedRes.status).toBe(200);
    expect(unlockedRes.cacheControl).toBe("private, no-store");
    const parsedFull = StoryFullSchema.parse(unlockedRes.json);
    expect(parsedFull.id).toBe(publishedStory.id);
    expect(parsedFull.body).toContain(AFTER_CUT_SENTINEL);
    expect(parsedFull.source_note).toBe("Biên niên sử phố cổ Hội An, tập 2");
    expectNoLeak(unlockedRes.json, {
      rawCoords: [{ lat: publishedStory.rawLat, lng: publishedStory.rawLng }],
    });

    // 4. Thành viên đã mở khóa, truyện HIDDEN_PENDING_REVIEW hoặc REMOVED → 404 NOT_FOUND
    const unlockedHidden = await httpGet(
      `/stories/${hiddenStory.id}/full`,
      unlockedMember.id,
    );
    expect(unlockedHidden.status).toBe(404);
    expect(ErrorBodySchema.parse(unlockedHidden.json).error.code).toBe(
      "NOT_FOUND",
    );

    const unlockedRemoved = await httpGet(
      `/stories/${removedStory.id}/full`,
      unlockedMember.id,
    );
    expect(unlockedRemoved.status).toBe(404);
    expect(ErrorBodySchema.parse(unlockedRemoved.json).error.code).toBe(
      "NOT_FOUND",
    );

    // 5. Tác giả đọc truyện mình khi PENDING_MODERATION → 200; khi REMOVED → 404
    const authorPending = await httpGet(
      `/stories/${pendingStory.id}/full`,
      author.id,
    );
    expect(authorPending.status).toBe(200);
    expect(StoryFullSchema.parse(authorPending.json).body).toContain(
      AFTER_CUT_SENTINEL,
    );

    const authorRemoved = await httpGet(
      `/stories/${removedStory.id}/full`,
      author.id,
    );
    expect(authorRemoved.status).toBe(404);
    expect(ErrorBodySchema.parse(authorRemoved.json).error.code).toBe(
      "NOT_FOUND",
    );

    // 6. TECH-P0-04: Admin KHÔNG còn nhánh bypass trên GET /stories/:id/full (phải dùng /admin/moderation/jobs/:id có 2FA TOTP)
    const adminHidden = await httpGet(
      `/stories/${hiddenStory.id}/full`,
      admin.id,
    );
    expect(adminHidden.status).toBe(404);
    expect(ErrorBodySchema.parse(adminHidden.json).error.code).toBe("NOT_FOUND");

    const adminUnlockedPublished = await httpGet(
      `/stories/${publishedStory.id}/full`,
      admin.id,
    );
    expect(adminUnlockedPublished.status).toBe(403);
    expect(ErrorBodySchema.parse(adminUnlockedPublished.json).error.code).toBe(
      "STORY_LOCKED",
    );

    const auditRows = await db.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt
         FROM admin_audit_logs
        WHERE target_id = $1::uuid`,
      [hiddenStory.id],
    );
    expect(auditRows.rows[0]?.cnt).toBe(0);

    // 6b. Admin tự đọc truyện CỦA CHÍNH MÌNH → 200 (theo quyền tác giả) và KHÔNG tạo dòng admin_audit_logs thừa!
    const adminOwnStory = await seedStory(db, {
      authorId: admin.id,
      status: "PUBLISHED",
    });
    const adminOwnRead = await httpGet(`/stories/${adminOwnStory.id}/full`, admin.id);
    expect(adminOwnRead.status).toBe(200);
    expect(StoryFullSchema.parse(adminOwnRead.json).body).toContain(AFTER_CUT_SENTINEL);

    const adminOwnAudit = await db.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM admin_audit_logs WHERE target_id = $1::uuid`,
      [adminOwnStory.id],
    );
    expect(adminOwnAudit.rows[0]?.cnt).toBe(0);

    // 7. Tham số :id không phải UUID → 422 VALIDATION_FAILED
    const badId = await httpGet("/stories/not-a-uuid/full", unlockedMember.id);
    expect(badId.status).toBe(422);
    expect(ErrorBodySchema.parse(badId.json).error.code).toBe(
      "VALIDATION_FAILED",
    );
  });

  it("truyện PENDING_MODERATION gọi /preview bởi người lạ → 404; chính tác giả → 200", async () => {
    const author = await seedUser(db);
    const stranger = await seedUser(db);
    const pending = await seedStory(db, {
      authorId: author.id,
      status: "PENDING_MODERATION",
    });

    const guestAttempt = await httpGet(`/stories/${pending.id}/preview`);
    expect(guestAttempt.status).toBe(404);
    expect(ErrorBodySchema.parse(guestAttempt.json).error.code).toBe(
      "NOT_FOUND",
    );

    const strangerAttempt = await httpGet(
      `/stories/${pending.slug}/preview`,
      stranger.id,
    );
    expect(strangerAttempt.status).toBe(404);
    expect(ErrorBodySchema.parse(strangerAttempt.json).error.code).toBe(
      "NOT_FOUND",
    );

    const authorAttempt = await httpGet(
      `/stories/${pending.id}/preview`,
      author.id,
    );
    expect(authorAttempt.status).toBe(200);
    expect(StoryPreviewSchema.parse(authorAttempt.json).viewer.unlock_state).toBe(
      "OWN",
    );
  });

  it("tác giả có status = DELETED → author.is_deleted = true, display_name = 'Người kể ẩn danh', avatar_url = null", async () => {
    const deletedAuthor = await seedUser(db, {
      status: "DELETED",
      username: "secret_deleted_handle",
      displayName: "Tên thật cũ",
      avatarUrl: "https://cdn.ngheke.vn/avatars/old.webp",
    });
    const story = await seedStory(db, {
      authorId: deletedAuthor.id,
      status: "PUBLISHED",
      provinceCode: "46",
      wardCode: "19744",
      wardDisplayName: "Phường Thuận Hóa",
    });

    const previewRes = await httpGet(`/stories/${story.id}/preview`);
    expect(previewRes.status).toBe(200);
    const parsed = StoryPreviewSchema.parse(previewRes.json);
    expect(parsed.author.is_deleted).toBe(true);
    expect(parsed.author.display_name).toBe("Người kể ẩn danh");
    expect(parsed.author.avatar_url).toBeNull();
    expect(JSON.stringify(previewRes.json)).not.toContain(
      "secret_deleted_handle",
    );
    expect(JSON.stringify(previewRes.json)).not.toContain("Tên thật cũ");

    const placeRes = await httpGet("/places/46/stories?ward_code=19744");
    expect(placeRes.status).toBe(200);
    const page = PlaceStoriesPageSchema.parse(placeRes.json);
    const found = page.items.find((item) => item.id === story.id);
    expect(found?.author.is_deleted).toBe(true);
    expect(found?.author.display_name).toBe("Người kể ẩn danh");
    expect(found?.author.avatar_url).toBeNull();
  });

  it("chặn 2 chiều (user_blocks): cả hai chiều đều nhận 404 trên /preview và /full (dù đã mở khóa); Admin cũng KHÔNG bypass được /full (TECH-P0-04)", async () => {
    const author = await seedUser(db);
    const blockedByAuthor = await seedUser(db);
    const viewerBlocksAuthor = await seedUser(db);
    const admin = await seedUser(db, { role: "ADMIN" });

    const story = await seedStory(db, {
      authorId: author.id,
      status: "PUBLISHED",
    });

    for (const readerId of [blockedByAuthor.id, viewerBlocksAuthor.id]) {
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20)`,
        [readerId, story.id],
      );
    }

    // Chiều 1: tác giả chặn người đọc
    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [author.id, blockedByAuthor.id],
    );
    // Chiều 2: người đọc chặn tác giả
    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [viewerBlocksAuthor.id, author.id],
    );
    // TECH-P0-04: Admin cũng không được bypass /stories/:id/full (phải xem qua /admin/moderation/jobs/:id có 2FA TOTP)
    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [author.id, admin.id],
    );

    expect(
      (await httpGet(`/stories/${story.id}/preview`, blockedByAuthor.id))
        .status,
    ).toBe(404);
    expect(
      (await httpGet(`/stories/${story.id}/full`, blockedByAuthor.id)).status,
    ).toBe(404);

    expect(
      (await httpGet(`/stories/${story.id}/preview`, viewerBlocksAuthor.id))
        .status,
    ).toBe(404);
    expect(
      (await httpGet(`/stories/${story.id}/full`, viewerBlocksAuthor.id))
        .status,
    ).toBe(404);

    const adminRead = await httpGet(`/stories/${story.id}/full`, admin.id);
    expect(adminRead.status).toBe(404);
  });

  it("GET /places/:provinceCode/stories (S6-01): lọc tỉnh/phường, phân trang con trỏ, không rò rỉ sau điểm cắt/tọa độ gốc, chặn tỉnh ngoài 34 tỉnh VN", async () => {
    const author = await seedUser(db);
    // Dùng tỉnh 68 (Lâm Đồng) tách biệt dữ liệu test với các ca trên
    const s1 = await seedStory(db, {
      authorId: author.id,
      provinceCode: "68",
      wardCode: "24769",
      wardDisplayName: "Phường Xuân Hương - Đà Lạt",
      rawLat: 11.941234,
      rawLng: 108.458765,
      publishedAt: "2026-11-20T08:00:00.000Z",
    });
    const s2 = await seedStory(db, {
      authorId: author.id,
      provinceCode: "68",
      wardCode: "24769",
      wardDisplayName: "Phường Xuân Hương - Đà Lạt",
      rawLat: 11.942345,
      rawLng: 108.459876,
      publishedAt: "2026-11-21T08:00:00.000Z",
    });
    const s3OtherWard = await seedStory(db, {
      authorId: author.id,
      provinceCode: "68",
      wardCode: "24772",
      wardDisplayName: "Phường Lâm Viên - Đà Lạt",
      rawLat: 11.943456,
      rawLng: 108.460987,
      publishedAt: "2026-11-22T08:00:00.000Z",
    });
    // Truyện chưa PUBLISHED không bao giờ xuất hiện trong danh sách SEO
    const sDraft = await seedStory(db, {
      authorId: author.id,
      provinceCode: "68",
      wardCode: "24769",
      status: "PENDING_MODERATION",
    });

    // Trang 1 (limit = 2) toàn tỉnh 68: phải xếp mới nhất trước (s3, s2) + có next_cursor
    const page1Res = await httpGet("/places/68/stories?limit=2");
    expect(page1Res.status).toBe(200);
    expect(page1Res.cacheControl).toBe("public, max-age=60");
    const page1 = PlaceStoriesPageSchema.parse(page1Res.json);
    expect(page1.province_code).toBe("68");
    expect(page1.province_name).toBe("Lâm Đồng");
    expect(page1.items.map((i) => i.id)).toEqual([s3OtherWard.id, s2.id]);
    expect(page1.next_cursor).toBeTruthy();

    expectNoLeak(page1Res.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL, sDraft.id],
      rawCoords: [
        { lat: s1.rawLat, lng: s1.rawLng },
        { lat: s2.rawLat, lng: s2.rawLng },
        { lat: s3OtherWard.rawLat, lng: s3OtherWard.rawLng },
      ],
    });

    // Trang 2 bằng cursor: trả nốt s1 và next_cursor = null
    if (!page1.next_cursor) {
      throw new Error("Kỳ vọng có next_cursor cho trang 1.");
    }
    const page2Res = await httpGet(
      `/places/68/stories?limit=2&cursor=${encodeURIComponent(page1.next_cursor)}`,
    );
    expect(page2Res.status).toBe(200);
    const page2 = PlaceStoriesPageSchema.parse(page2Res.json);
    expect(page2.items.map((i) => i.id)).toEqual([s1.id]);
    expect(page2.next_cursor).toBeNull();

    // Lọc theo ward_code
    const wardRes = await httpGet("/places/68/stories?ward_code=24769");
    expect(wardRes.status).toBe(200);
    const wardPage = PlaceStoriesPageSchema.parse(wardRes.json);
    expect(wardPage.ward_code).toBe("24769");
    expect(wardPage.items.map((i) => i.id)).toEqual([s2.id, s1.id]);

    // Mã tỉnh không thuộc 34 tỉnh VN → 422 VALIDATION_FAILED
    const badProvince = await httpGet("/places/99/stories");
    expect(badProvince.status).toBe(422);
    expect(ErrorBodySchema.parse(badProvince.json).error.code).toBe(
      "VALIDATION_FAILED",
    );

    // Cursor lỗi định dạng → 422 VALIDATION_FAILED
    const badCursor = await httpGet("/places/68/stories?cursor=invalid-cursor");
    expect(badCursor.status).toBe(422);
    expect(ErrorBodySchema.parse(badCursor.json).error.code).toBe(
      "VALIDATION_FAILED",
    );
  });
});
