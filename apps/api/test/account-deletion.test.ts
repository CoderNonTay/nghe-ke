import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  MeSchema as SharedMeSchema,
  PassportResponseSchema as SharedPassportResponseSchema,
} from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Clock } from "../src/common/clock.js";
import {
  decryptPhone,
  decryptPii,
  encryptPhone,
  encryptPii,
  hashPhone,
} from "../src/common/crypto/phone-crypto.js";
import { ACTOR_RESOLVER, CLOCK_TOKEN, DEFAULT_ACTOR_RESOLVER, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { AccountDeletionService } from "../src/modules/account/account-deletion.service.js";
import { ConsentService } from "../src/modules/account/consent.service.js";
import { MeController } from "../src/modules/account/me.controller.js";
import { MeService } from "../src/modules/account/me.service.js";
import { PassportController } from "../src/modules/account/passport.controller.js";
import { PurgeJob } from "../src/modules/compliance/purge.job.js";
import { MapRefreshScheduler } from "../src/modules/geo/map-refresh.scheduler.js";

function expectNoLeak(payload: unknown, secrets: string[]): void {
  const serialized = JSON.stringify(payload);
  for (const secret of secrets) {
    expect(serialized).not.toContain(secret);
  }
  expect(serialized).not.toContain("phone_hash");
  expect(serialized).not.toContain("phone_encrypted");
  expect(serialized).not.toContain("xu_vang");
  expect(serialized).not.toContain("ngoc_ke");
  expect(serialized).not.toContain('"email"');
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    username?: string;
    displayName?: string;
    email?: string | null;
    phoneE164?: string | null;
    domLuaBalance?: number;
    createdAt?: string;
    referredBy?: string | null;
  } = {},
): Promise<{ id: string; username: string; email: string | null; phoneHash: string | null }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = opts.username ?? `user_${short}`;
  const email = opts.email === undefined ? `${username}@example.vn` : opts.email;
  const phoneHash = opts.phoneE164 ? hashPhone(opts.phoneE164) : null;
  const phoneEncrypted = opts.phoneE164 ? encryptPhone(opts.phoneE164) : null;
  const createdAt = opts.createdAt ?? "2026-11-24T08:00:00.000Z";

  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, email, phone_hash, phone_encrypted,
       phone_verified_at, age_confirmed_at, referral_code, referred_by, created_at
     )
     VALUES (
       $1, $2, $3, $4::varchar, $5::bytea,
       CASE WHEN $4::varchar IS NOT NULL THEN $6::timestamptz ELSE NULL END,
       CASE WHEN $4::varchar IS NOT NULL THEN $6::timestamptz ELSE NULL END,
       $7, $8::uuid, $6::timestamptz
     )
     RETURNING id`,
    [
      username,
      opts.displayName ?? `Người kể ${short}`,
      email,
      phoneHash,
      phoneEncrypted,
      createdAt,
      short.toUpperCase(),
      opts.referredBy ?? null,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Failed to seed user");
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, $2::int)`, [
    id,
    opts.domLuaBalance ?? 40,
  ]);
  return { id, username, email, phoneHash };
}

async function seedStory(
  db: SqlExecutor,
  opts: {
    authorId: string;
    provinceCode: string;
    status?: string;
    title?: string;
    createdAt?: string;
    reactionCount?: number;
    commentCount?: number;
    editorTelemetry?: Record<string, unknown>;
  },
): Promise<string> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const createdAt = opts.createdAt ?? "2026-11-24T08:00:00.000Z";
  const res = await db.query<{ id: string }>(
    `INSERT INTO stories (
       author_id, slug, title, category, origin_declaration, location_type,
       display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_display_name, place_label,
       hook_preview_content, word_count, reading_time_sec,
       status, reaction_count, comment_count, published_at, created_at, updated_at
     )
     VALUES (
       $1::uuid, $2, $3, 'CULTURE_HISTORY', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK',
       ST_SetSRID(ST_MakePoint(108.2022, 16.0544), 4326)::geography, 100, '87654321fffffff', '89654321fffffff',
       $4, 'Phường Hải Châu', 'Bờ sông Hàn',
       'Đoạn đọc thử mẫu cho câu chuyện địa phương.', 300, 90,
       $5::varchar, $6::int, $7::int,
       CASE WHEN $5::varchar = 'PUBLISHED' THEN $8::timestamptz ELSE NULL END,
       $8::timestamptz, $8::timestamptz
     )
     RETURNING id`,
    [
      opts.authorId,
      `truyen-${short}`,
      opts.title ?? `Truyện ${short}`,
      opts.provinceCode,
      opts.status ?? "PUBLISHED",
      opts.reactionCount ?? 0,
      opts.commentCount ?? 0,
      createdAt,
    ],
  );
  const storyId = res.rows[0]?.id;
  if (!storyId) throw new Error("Failed to seed story");

  await db.query(
    `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`,
    [storyId, "Toàn văn câu chuyện cần được bảo vệ tuyệt đối."],
  );
  await db.query(
    `INSERT INTO story_locations_private (story_id, raw_submitted_geog, author_location_note, editor_telemetry)
     VALUES ($1::uuid, ST_SetSRID(ST_MakePoint(108.2025, 16.0547), 4326)::geography, 'Ghi chú gốc', $2::jsonb)`,
    [storyId, JSON.stringify(opts.editorTelemetry ?? { paste_ratio: 0.1, compose_seconds: 320 })],
  );
  return storyId;
}

describe("@nghe-ke/api — /me, Consents, Passport (S1-03, S3-06) & Xóa tài khoản 2 pha + PurgeJob (S6-03)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let accountDeletion: AccountDeletionService;
  let purgeJob: PurgeJob;

  let currentNow = new Date("2026-11-24T08:00:00.000Z");
  const fakeClock: Clock = { now: () => currentNow };

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const mod = await Test.createTestingModule({
      controllers: [MeController, PassportController],
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: fakeClock },
        { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
        MeService,
        ConsentService,
        AccountDeletionService,
        PurgeJob,
      ],
    }).compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    accountDeletion = mod.get(AccountDeletionService);
    purgeJob = mod.get(PurgeJob);
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  it("phone-crypto: mã hóa/giải mã AES-256-GCM đúng bố cục, IV ngẫu nhiên, HMAC ổn định và fail-closed ngoài môi trường test", () => {
    const phone = "+84912345678";
    const c1 = encryptPhone(phone);
    const c2 = encryptPhone(phone);

    expect(c1.length).toBe(12 + Buffer.byteLength(phone, "utf8") + 16);
    expect(c1.equals(c2)).toBe(false);
    expect(decryptPhone(c1)).toBe(phone);
    expect(decryptPhone(c2)).toBe(phone);

    const h1 = hashPhone(phone);
    const h2 = hashPhone(phone);
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(hashPhone("+84987654321")).not.toBe(h1);

    // Kiểm tra chống sửa đổi authTag (tamper detection)
    const tampered = Buffer.from(c1);
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 0xff;
    expect(() => decryptPii(tampered)).toThrow();

    // Kiểm tra UTF-8 PII
    const pii = encryptPii("Nguyễn Văn A — phố cổ Hội An");
    expect(decryptPii(pii)).toBe("Nguyễn Văn A — phố cổ Hội An");

    // Kiểm tra fail-closed khi chạy ngoài môi trường test và thiếu khóa/pepper
    const prevNodeEnv = process.env.NODE_ENV;
    const prevVitest = process.env.VITEST;
    const prevKey = process.env.PHONE_ENCRYPTION_KEY;
    const prevPepper = process.env.PHONE_HASH_PEPPER;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.VITEST;
      delete process.env.PHONE_ENCRYPTION_KEY;
      delete process.env.PHONE_HASH_PEPPER;

      expect(() => encryptPhone(phone)).toThrow(/PHONE_ENCRYPTION_KEY/);
      expect(() => hashPhone(phone)).toThrow(/PHONE_HASH_PEPPER/);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevVitest === undefined) delete process.env.VITEST;
      else process.env.VITEST = prevVitest;
      if (prevKey === undefined) delete process.env.PHONE_ENCRYPTION_KEY;
      else process.env.PHONE_ENCRYPTION_KEY = prevKey;
      if (prevPepper === undefined) delete process.env.PHONE_HASH_PEPPER;
      else process.env.PHONE_HASH_PEPPER = prevPepper;
    }
  });

  it("GET /me, PATCH /me, POST /me/consents: đúng schema chia sẻ, validate 422, append-only và không lộ PII", async () => {
    const phone = "+84912345678";
    const user = await seedUser(db, {
      displayName: "Lan Anh",
      email: "lan.anh@ngheke.vn",
      phoneE164: phone,
      domLuaBalance: 55,
    });

    // Không có token/actor → 401
    const unauth = await fetch(`${baseUrl}/me`);
    expect(unauth.status).toBe(401);

    // GET /me
    const getRes = await fetch(`${baseUrl}/me`, { headers: { "x-test-user-id": user.id } });
    expect(getRes.status).toBe(200);
    const meBody = await getRes.json();
    const parsedMe = SharedMeSchema.parse(meBody);
    expect(parsedMe.id).toBe(user.id);
    expect(parsedMe.phone_verified).toBe(true);
    expect(parsedMe.phone_last3).toBe("678");
    expect(parsedMe.age_confirmed).toBe(true);
    expect(parsedMe.wallet).toEqual({
      dom_lua_balance: 55,
      dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
    });
    expectNoLeak(meBody, [phone, "0912345678", "lan.anh@ngheke.vn", user.phoneHash ?? ""]);

    // PATCH /me sai biên độ dài tên → 422
    const tooShort = await fetch(`${baseUrl}/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-test-user-id": user.id },
      body: JSON.stringify({ display_name: "A" }),
    });
    expect(tooShort.status).toBe(422);
    expect(((await tooShort.json()) as { error: { code: string } }).error.code).toBe("VALIDATION_FAILED");

    const tooLong = await fetch(`${baseUrl}/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-test-user-id": user.id },
      body: JSON.stringify({ display_name: "A".repeat(61) }),
    });
    expect(tooLong.status).toBe(422);

    // PATCH /me hợp lệ + xóa bio về null
    const patchOk = await fetch(`${baseUrl}/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-test-user-id": user.id },
      body: JSON.stringify({ display_name: "Lan Anh Phố Cổ", bio: "Thích sưu tầm ký ức ngõ nhỏ." }),
    });
    expect(patchOk.status).toBe(200);
    const patched = SharedMeSchema.parse(await patchOk.json());
    expect(patched.display_name).toBe("Lan Anh Phố Cổ");
    expect(patched.bio).toBe("Thích sưu tầm ký ức ngõ nhỏ.");

    const clearBio = await fetch(`${baseUrl}/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-test-user-id": user.id },
      body: JSON.stringify({ bio: null }),
    });
    expect(clearBio.status).toBe(200);
    expect(SharedMeSchema.parse(await clearBio.json()).bio).toBeNull();

    // POST /me/consents — append-only
    const c1 = await fetch(`${baseUrl}/me/consents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": user.id },
      body: JSON.stringify({ consent_type: "PRIVACY", policy_version: "1.0", granted: true }),
    });
    expect(c1.status).toBe(200);
    expect(await c1.json()).toEqual({ ok: true });

    const c2 = await fetch(`${baseUrl}/me/consents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user-id": user.id },
      body: JSON.stringify({ consent_type: "PRIVACY", policy_version: "1.0", granted: false }),
    });
    expect(c2.status).toBe(200);

    const consentRows = await db.query<{ granted: boolean; policy_version: string }>(
      `SELECT granted, policy_version FROM user_consents WHERE user_id = $1::uuid ORDER BY created_at ASC`,
      [user.id],
    );
    expect(consentRows.rows).toHaveLength(2);
    expect(consentRows.rows.map((r) => r.granted)).toEqual([true, false]);
  });

  it("GET /me/passport (S3-06): DOM_LUA ở Huế không đóng dấu, GPS_DIRECT ở Đà Nẵng đóng dấu, luôn đủ 34 tỉnh/thành", async () => {
    const author = await seedUser(db);
    const traveler = await seedUser(db);
    const hueStory = await seedStory(db, { authorId: author.id, provinceCode: "46", title: "Chuyện sông Hương" });
    const danangStory = await seedStory(db, { authorId: author.id, provinceCode: "48", title: "Chuyện cầu Rồng" });

    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
       VALUES
         ($1::uuid, $2::uuid, 'DOM_LUA', 20, $4::timestamptz),
         ($1::uuid, $3::uuid, 'GPS_DIRECT', 0, $4::timestamptz)`,
      [traveler.id, hueStory, danangStory, currentNow.toISOString()],
    );

    const unauth = await fetch(`${baseUrl}/me/passport`);
    expect(unauth.status).toBe(401);

    const res = await fetch(`${baseUrl}/me/passport`, { headers: { "x-test-user-id": traveler.id } });
    expect(res.status).toBe(200);
    const passport = SharedPassportResponseSchema.parse(await res.json());

    expect(passport.total).toBe(34);
    expect(passport.visited).toBe(1);
    expect(passport.provinces).toHaveLength(34);

    const hue = passport.provinces.find((p) => p.province_code === "46");
    const danang = passport.provinces.find((p) => p.province_code === "48");
    expect(hue).toMatchObject({ province_code: "46", stamped: false, count: 0, first_stamped_at: null });
    expect(danang).toMatchObject({ province_code: "48", stamped: true, count: 1 });
    expect(danang?.first_stamped_at).toBe(currentNow.toISOString());

    // Không có endpoint công khai lấy hộ chiếu của người khác theo username
    const publicAttempt = await fetch(`${baseUrl}/users/${traveler.username}/passport`, {
      headers: { "x-test-user-id": author.id },
    });
    expect(publicAttempt.status).toBe(404);
  });

  it("DELETE /me (S1-03 + S6-03) chế độ remove & anonymize + giữ truyện đã có người mở khóa trả phí + idempotent + PurgeJob tua FakeClock", async () => {
    const t0 = new Date("2026-11-24T08:00:00.000Z");
    currentNow = t0;

    const userA = await seedUser(db, {
      username: "MinhTriet_99",
      displayName: "Minh Triết",
      email: "minhtriet@example.vn",
      phoneE164: "+84901234567",
      domLuaBalance: 75,
      createdAt: t0.toISOString(),
    });
    const userB = await seedUser(db, {
      username: "ban_doc_b",
      displayName: "Bạn Đọc B",
      phoneE164: "+84909998888",
      createdAt: t0.toISOString(),
    });
    const userC = await seedUser(db, {
      username: "nguoi_duoc_moi_c",
      referredBy: userA.id,
      createdAt: t0.toISOString(),
    });
    const userUnrewarded = await seedUser(db, { createdAt: t0.toISOString() });

    // Truyện của user B để kiểm tra giảm bộ đếm biểu cảm & bình luận
    const storyOfB = await seedStory(db, {
      authorId: userB.id,
      provinceCode: "01",
      title: "Truyện của B",
      reactionCount: 3,
      commentCount: 5,
      createdAt: t0.toISOString(),
    });

    // 3 truyện của user A:
    // 1) PUBLISHED chỉ có người khác mở GPS (không trả phí) → sẽ bị GỠ khi chọn 'remove'
    const storyARemovable = await seedStory(db, {
      authorId: userA.id,
      provinceCode: "48",
      status: "PUBLISHED",
      title: "Truyện A sẽ gỡ",
      createdAt: t0.toISOString(),
    });
    // 2) PUBLISHED có user B mở bằng DOM_LUA → TỰ ĐỘNG GIỮ ẨN DANH dù chọn 'remove'
    const storyAPaidKeep = await seedStory(db, {
      authorId: userA.id,
      provinceCode: "79",
      status: "PUBLISHED",
      title: "Truyện A có người mở bằng Đốm Lửa",
      createdAt: t0.toISOString(),
    });
    // 3) PENDING_MODERATION đang có việc kiểm duyệt mở → luôn GỠ & đóng job
    const storyAPending = await seedStory(db, {
      authorId: userA.id,
      provinceCode: "46",
      status: "PENDING_MODERATION",
      title: "Truyện A đang chờ duyệt",
      createdAt: t0.toISOString(),
    });

    // Dữ liệu phụ trợ của user A ở mọi bảng Pha 1 & kiểm duyệt
    const embeddingStr = `[${Array.from({ length: 1024 }, () => "0").join(",")}]`;
    await db.query(
      `INSERT INTO story_embeddings (story_id, embedding) VALUES ($1::uuid, $2::vector)`,
      [storyARemovable, embeddingStr],
    );
    const closedJobRes = await db.query<{ id: string }>(
      `INSERT INTO moderation_jobs (story_id, job_status, human_final_verdict)
       VALUES ($1::uuid, 'DONE', 'APPROVE') RETURNING id`,
      [storyARemovable],
    );
    const closedJobId = closedJobRes.rows[0]?.id;
    await db.query(
      `INSERT INTO moderation_training_samples (job_id, story_snapshot, human_verdict, ai_agreed)
       VALUES ($1::uuid, '{"title":"snap"}'::jsonb, 'APPROVE', true)`,
      [closedJobId],
    );
    const openJobRes = await db.query<{ id: string }>(
      `INSERT INTO moderation_jobs (story_id, job_status) VALUES ($1::uuid, 'QUEUED') RETURNING id`,
      [storyAPending],
    );
    const openJobId = openJobRes.rows[0]?.id;

    await db.query(
      `INSERT INTO auth_identities (user_id, provider, provider_subject) VALUES ($1::uuid, 'GOOGLE', 'sub-google-a')`,
      [userA.id],
    );
    await db.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
       VALUES ($1::uuid, $2::uuid, $3, $4::timestamptz)`,
      [userA.id, randomUUID(), "a".repeat(64), "2026-12-24T08:00:00.000Z"],
    );
    await db.query(
      `INSERT INTO push_tokens (user_id, token, platform) VALUES ($1::uuid, 'expo-token-a', 'IOS')`,
      [userA.id],
    );
    await db.query(
      `INSERT INTO user_last_checkins (user_id, last_geog, last_accuracy_m, last_checked_at)
       VALUES ($1::uuid, ST_SetSRID(ST_MakePoint(108.2, 16.05), 4326)::geography, 15, $2::timestamptz)`,
      [userA.id, t0.toISOString()],
    );
    await db.query(
      `INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds)
       VALUES ($1::uuid, $2::uuid, 80, 120)`,
      [userA.id, storyOfB],
    );
    await db.query(`INSERT INTO bookmarks (user_id, story_id) VALUES ($1::uuid, $2::uuid)`, [userA.id, storyOfB]);
    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
       VALUES
         ($1::uuid, $2::uuid, 'GPS_DIRECT', 0),
         ($3::uuid, $4::uuid, 'GPS_DIRECT', 0),
         ($3::uuid, $5::uuid, 'DOM_LUA', 20)`,
      [userA.id, storyOfB, userB.id, storyARemovable, storyAPaidKeep],
    );
    await db.query(
      `INSERT INTO user_quest_claims (user_id, quest_code, claim_date, seq)
       VALUES ($1::uuid, 'DAILY_CHECKIN', '2026-11-24', 1)`,
      [userA.id],
    );
    await db.query(
      `INSERT INTO user_streaks (user_id, current_streak, last_checkin_date)
       VALUES ($1::uuid, 3, '2026-11-24')`,
      [userA.id],
    );
    await db.query(`INSERT INTO social_follows (follower_id, followee_id) VALUES ($1::uuid, $2::uuid)`, [
      userA.id,
      userB.id,
    ]);
    await db.query(`INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`, [
      userA.id,
      userC.id,
    ]);
    await db.query(
      `INSERT INTO story_reactions (user_id, story_id, reaction_type) VALUES ($1::uuid, $2::uuid, 'CAPTIVATING')`,
      [userA.id, storyOfB],
    );
    // 2 bình luận VISIBLE + 1 bình luận HIDDEN_MOD → comment_count của B phải giảm đúng 2 (từ 5 xuống 3)
    await db.query(
      `INSERT INTO comments (story_id, user_id, body, status)
       VALUES
         ($1::uuid, $2::uuid, 'Bình luận 1', 'VISIBLE'),
         ($1::uuid, $2::uuid, 'Bình luận 2', 'VISIBLE'),
         ($1::uuid, $2::uuid, 'Bình luận đã ẩn', 'HIDDEN_MOD')`,
      [storyOfB, userA.id],
    );
    // 1 báo cáo khẩn bị bác bỏ (đếm vào dismissed_urgent_reports_count & xóa note) + 1 báo cáo OPEN (giữ note)
    await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason_code, note, status)
       VALUES
         ($1::uuid, 'STORY', $2::uuid, 'ABOUT_ME_OR_MY_PLACE', 'Ghi chú đã xử lý', 'RESOLVED_DISMISSED'),
         ($1::uuid, 'USER', $3::uuid, 'SPAM', 'Ghi chú đang mở', 'OPEN')`,
      [userA.id, storyOfB, userB.id],
    );
    // 1 referral đã thưởng (phải giữ) + 1 referral chưa thưởng (phải xóa)
    await db.query(
      `INSERT INTO referrals (invitee_id, inviter_id, rewarded_at)
       VALUES
         ($1::uuid, $2::uuid, $4::timestamptz),
         ($3::uuid, $2::uuid, NULL)`,
      [userC.id, userA.id, userUnrewarded.id, t0.toISOString()],
    );
    await db.query(
      `INSERT INTO analytics_events (user_id, event_name, props) VALUES ($1::uuid, 'story_open', '{"province_code":"48"}'::jsonb)`,
      [userA.id],
    );
    await db.query(
      `INSERT INTO user_consents (user_id, consent_type, policy_version, granted, created_at)
       VALUES ($1::uuid, 'TERMS', '1.0', true, $2::timestamptz)`,
      [userA.id, t0.toISOString()],
    );

    // Sai confirm_username → 422
    const wrongConfirm = await fetch(`${baseUrl}/me`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", "x-test-user-id": userA.id },
      body: JSON.stringify({ stories: "remove", confirm_username: "sai_ten_roi" }),
    });
    expect(wrongConfirm.status).toBe(422);

    // Gọi DELETE /me chế độ 'remove' với chữ thường (kiểm so khớp không phân biệt hoa thường)
    const delRes = await fetch(`${baseUrl}/me`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "x-test-user-id": userA.id,
        "user-agent": `NgheKe-iOS/${"x".repeat(350)}`,
      },
      body: JSON.stringify({ stories: "remove", confirm_username: "minhtriet_99" }),
    });
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ ok: true });

    // Kiểm tra sạch ở mọi bảng Pha 1
    const zeroTables = [
      ["refresh_tokens", "user_id"],
      ["auth_identities", "user_id"],
      ["push_tokens", "user_id"],
      ["user_last_checkins", "user_id"],
      ["reading_progress", "user_id"],
      ["bookmarks", "user_id"],
      ["story_unlocks", "user_id"],
      ["user_quest_claims", "user_id"],
      ["user_streaks", "user_id"],
      ["story_reactions", "user_id"],
    ] as const;
    for (const [table, col] of zeroTables) {
      const cnt = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table} WHERE ${col} = $1::uuid`, [
        userA.id,
      ]);
      expect(cnt.rows[0]?.n, `Bảng ${table} phải sạch`).toBe(0);
    }

    const followsCnt = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM social_follows WHERE follower_id = $1::uuid OR followee_id = $1::uuid`,
      [userA.id],
    );
    expect(followsCnt.rows[0]?.n).toBe(0);

    const blocksCnt = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM user_blocks WHERE blocker_id = $1::uuid OR blocked_id = $1::uuid`,
      [userA.id],
    );
    expect(blocksCnt.rows[0]?.n).toBe(0);

    // Bộ đếm của truyện user B giảm đúng 1 biểu cảm (3 → 2) và 2 bình luận VISIBLE (5 → 3)
    const storyBRow = (
      await db.query<{ reaction_count: number; comment_count: number }>(
        `SELECT reaction_count, comment_count FROM stories WHERE id = $1::uuid`,
        [storyOfB],
      )
    ).rows[0];
    expect(storyBRow).toEqual({ reaction_count: 2, comment_count: 3 });

    const commentsA = await db.query<{ status: string; body: string }>(
      `SELECT status, body FROM comments WHERE user_id = $1::uuid`,
      [userA.id],
    );
    expect(commentsA.rows).toHaveLength(3);
    expect(commentsA.rows.every((c) => c.status === "DELETED" && c.body === "")).toBe(true);

    // Reports: RESOLVED_DISMISSED mất note, OPEN giữ note
    const reportsA = await db.query<{ status: string; note: string | null }>(
      `SELECT status, note FROM reports WHERE reporter_id = $1::uuid ORDER BY status`,
      [userA.id],
    );
    expect(reportsA.rows).toEqual([
      { status: "OPEN", note: "Ghi chú đang mở" },
      { status: "RESOLVED_DISMISSED", note: null },
    ]);

    // Referrals: giữ dòng đã thưởng, xóa dòng chưa thưởng; referred_by của C về NULL
    const refRows = await db.query<{ invitee_id: string; rewarded_at: Date | null }>(
      `SELECT invitee_id, rewarded_at FROM referrals WHERE inviter_id = $1::uuid`,
      [userA.id],
    );
    expect(refRows.rows).toHaveLength(1);
    expect(refRows.rows[0]?.invitee_id).toBe(userC.id);

    const userCRow = (
      await db.query<{ referred_by: string | null }>(`SELECT referred_by FROM users WHERE id = $1::uuid`, [userC.id])
    ).rows[0];
    expect(userCRow?.referred_by).toBeNull();

    const analyticsRemaining = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM analytics_events WHERE user_id = $1::uuid`,
      [userA.id],
    );
    expect(analyticsRemaining.rows[0]?.n).toBe(0);

    // Kiểm tra 3 truyện của user A:
    // 1) storyARemovable → REMOVED, sạch body/embedding/training_samples, GIỮ story_locations_private
    const s1 = (
      await db.query<{ status: string; removed_reason: string; title: string; hook_preview_content: string }>(
        `SELECT status, removed_reason, title, hook_preview_content FROM stories WHERE id = $1::uuid`,
        [storyARemovable],
      )
    ).rows[0];
    expect(s1).toEqual({
      status: "REMOVED",
      removed_reason: "ACCOUNT_DELETED",
      title: "(Truyện đã gỡ)",
      hook_preview_content: "",
    });
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM story_bodies WHERE story_id = $1::uuid`, [storyARemovable]))
        .rows[0]?.n,
    ).toBe(0);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM story_embeddings WHERE story_id = $1::uuid`, [storyARemovable]))
        .rows[0]?.n,
    ).toBe(0);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM moderation_training_samples WHERE job_id = $1::uuid`, [closedJobId]))
        .rows[0]?.n,
    ).toBe(0);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM story_locations_private WHERE story_id = $1::uuid`, [storyARemovable]))
        .rows[0]?.n,
    ).toBe(1);

    // 2) storyAPaidKeep → GIỮ PUBLISHED & giữ toàn văn do user B đã mở khóa bằng DOM_LUA
    const s2 = (
      await db.query<{ status: string; title: string }>(`SELECT status, title FROM stories WHERE id = $1::uuid`, [
        storyAPaidKeep,
      ])
    ).rows[0];
    expect(s2?.status).toBe("PUBLISHED");
    expect(s2?.title).toBe("Truyện A có người mở bằng Đốm Lửa");
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM story_bodies WHERE story_id = $1::uuid`, [storyAPaidKeep]))
        .rows[0]?.n,
    ).toBe(1);

    // 3) storyAPending → REMOVED và job mở bị đóng thành DONE / ACCOUNT_DELETED
    const job3 = (
      await db.query<{ job_status: string; human_note: string | null }>(
        `SELECT job_status, human_note FROM moderation_jobs WHERE id = $1::uuid`,
        [openJobId],
      )
    ).rows[0];
    expect(job3).toEqual({ job_status: "DONE", human_note: "ACCOUNT_DELETED" });

    // Ví về 0 và sổ cái có đúng 1 bút toán ACCOUNT_DELETED
    const walletA = (
      await db.query<{ dom_lua_balance: number }>(`SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`, [
        userA.id,
      ])
    ).rows[0];
    expect(walletA?.dom_lua_balance).toBe(0);

    const ledgerA = await db.query<{ tx_type: string; delta_amount: number; balance_after: number }>(
      `SELECT tx_type, delta_amount, balance_after FROM wallet_ledger_entries WHERE user_id = $1::uuid`,
      [userA.id],
    );
    expect(ledgerA.rows).toEqual([{ tx_type: "ACCOUNT_DELETED", delta_amount: -75, balance_after: 0 }]);

    // Dòng users còn lại nhưng sạch toàn bộ PII
    const blankUser = (
      await db.query<{
        username: string;
        display_name: string;
        email: string | null;
        phone_hash: string | null;
        phone_encrypted: Buffer | null;
        status: string;
      }>(`SELECT username, display_name, email, phone_hash, phone_encrypted, status FROM users WHERE id = $1::uuid`, [
        userA.id,
      ])
    ).rows[0];
    expect(blankUser?.status).toBe("DELETED");
    expect(blankUser?.username).toMatch(/^deleted_[0-9a-f]{12}$/);
    expect(blankUser?.display_name).toBe("Người kể ẩn danh");
    expect(blankUser?.email).toBeNull();
    expect(blankUser?.phone_hash).toBeNull();
    expect(blankUser?.phone_encrypted).toBeNull();

    // Pha 2: đúng 1 dòng compliance_account_archives (24 tháng, cooldown 30 ngày) & log ACCOUNT_DELETED
    const archiveRows = await db.query<{
      username_encrypted: Uint8Array;
      email_encrypted: Uint8Array;
      provider_subjects_encrypted: Uint8Array;
      phone_hash: string;
      dismissed_urgent_reports_count: number;
      phone_cooldown_until: Date;
      purge_after: Date;
    }>(
      `SELECT username_encrypted, email_encrypted, provider_subjects_encrypted,
              phone_hash, dismissed_urgent_reports_count, phone_cooldown_until, purge_after
         FROM compliance_account_archives
        WHERE user_id = $1::uuid`,
      [userA.id],
    );
    expect(archiveRows.rows).toHaveLength(1);
    const archive = archiveRows.rows[0];
    expect(archive).toBeDefined();
    if (archive) {
      expect(decryptPii(archive.username_encrypted)).toBe("MinhTriet_99");
      expect(decryptPii(archive.email_encrypted)).toBe("minhtriet@example.vn");
      expect(JSON.parse(decryptPii(archive.provider_subjects_encrypted))).toEqual([
        { provider: "GOOGLE", provider_subject: "sub-google-a" },
      ]);
      expect(archive.phone_hash).toBe(userA.phoneHash);
      expect(archive.dismissed_urgent_reports_count).toBe(1);
      expect(new Date(archive.phone_cooldown_until).toISOString()).toBe("2026-12-24T08:00:00.000Z");
      expect(new Date(archive.purge_after).toISOString()).toBe("2028-11-24T08:00:00.000Z");
    }

    const secLogs = await db.query<{ action_type: string; user_agent: string | null }>(
      `SELECT action_type, user_agent FROM compliance_security_logs WHERE user_id = $1::uuid`,
      [userA.id],
    );
    expect(secLogs.rows).toHaveLength(1);
    expect(secLogs.rows[0]?.action_type).toBe("ACCOUNT_DELETED");
    expect(secLogs.rows[0]?.user_agent?.length).toBeLessThanOrEqual(300);

    // Gọi lần 2 trực tiếp qua service → { ok: true, alreadyDeleted: true }, KHÔNG tạo thêm archive/log
    const secondCall = await accountDeletion.deleteAccount({
      userId: userA.id,
      rawBody: { stories: "remove", confirm_username: "MinhTriet_99" },
    });
    expect(secondCall).toEqual({ ok: true, alreadyDeleted: true });
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM compliance_account_archives WHERE user_id = $1::uuid`, [userA.id]))
        .rows[0]?.n,
    ).toBe(1);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM compliance_security_logs WHERE user_id = $1::uuid`, [userA.id]))
        .rows[0]?.n,
    ).toBe(1);

    // Token/actor cũ gọi GET /me → 401
    const oldTokenRes = await fetch(`${baseUrl}/me`, { headers: { "x-test-user-id": userA.id } });
    expect(oldTokenRes.status).toBe(401);

    // Kiểm tra thêm chế độ 'anonymize' trên tài khoản không có SĐT
    const userD = await seedUser(db, {
      username: "tac_gia_d",
      email: "d@example.vn",
      phoneE164: null,
      domLuaBalance: 0,
      createdAt: t0.toISOString(),
    });
    const storyDPublished = await seedStory(db, {
      authorId: userD.id,
      provinceCode: "01",
      status: "PUBLISHED",
      title: "Truyện D giữ ẩn danh",
      createdAt: t0.toISOString(),
    });
    const storyDDraft = await seedStory(db, {
      authorId: userD.id,
      provinceCode: "01",
      status: "DRAFT",
      title: "Bản nháp D phải gỡ",
      createdAt: t0.toISOString(),
    });

    const delD = await fetch(`${baseUrl}/me`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", "x-test-user-id": userD.id },
      body: JSON.stringify({ stories: "anonymize", confirm_username: "tac_gia_d" }),
    });
    expect(delD.status).toBe(200);

    const sDPub = (await db.query<{ status: string }>(`SELECT status FROM stories WHERE id = $1::uuid`, [storyDPublished]))
      .rows[0];
    const sDDraft = (await db.query<{ status: string }>(`SELECT status FROM stories WHERE id = $1::uuid`, [storyDDraft]))
      .rows[0];
    expect(sDPub?.status).toBe("PUBLISHED");
    expect(sDDraft?.status).toBe("REMOVED");

    const archiveD = (
      await db.query<{ phone_hash: string | null; phone_cooldown_until: Date | null }>(
        `SELECT phone_hash, phone_cooldown_until FROM compliance_account_archives WHERE user_id = $1::uuid`,
        [userD.id],
      )
    ).rows[0];
    expect(archiveD).toEqual({ phone_hash: null, phone_cooldown_until: null });

    // === Kiểm chứng PurgeJob với FakeClock: +31 ngày, +181 ngày, +24 tháng 1 ngày ===
    // Tạo thêm dữ liệu hết hạn và chưa hết hạn để kiểm phân biệt chính xác
    await db.query(
      `INSERT INTO user_last_checkins (user_id, last_geog, last_accuracy_m, last_checked_at)
       VALUES
         ($1::uuid, ST_SetSRID(ST_MakePoint(105.85, 21.02), 4326)::geography, 10, $3::timestamptz),
         ($2::uuid, ST_SetSRID(ST_MakePoint(105.85, 21.02), 4326)::geography, 10, $4::timestamptz)`,
      [userB.id, userC.id, t0.toISOString(), "2026-12-20T08:00:00.000Z"],
    );
    await db.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at, revoked_at)
       VALUES
         ($1::uuid, $2::uuid, $3, '2026-11-24T08:00:00.000Z'::timestamptz, NULL),
         ($1::uuid, $4::uuid, $5, '2027-06-01T08:00:00.000Z'::timestamptz, '2026-11-24T08:00:00.000Z'::timestamptz),
         ($1::uuid, $6::uuid, $7, '2027-06-01T08:00:00.000Z'::timestamptz, NULL)`,
      [
        userB.id,
        randomUUID(),
        "b".repeat(64),
        randomUUID(),
        "c".repeat(64),
        randomUUID(),
        "d".repeat(64),
      ],
    );
    const newerStoryOfB = await seedStory(db, {
      authorId: userB.id,
      provinceCode: "01",
      createdAt: "2027-05-01T08:00:00.000Z",
      editorTelemetry: { paste_ratio: 0.2, compose_seconds: 500 },
    });
    await db.query(
      `INSERT INTO user_consents (user_id, consent_type, policy_version, granted, created_at)
       VALUES ($1::uuid, 'TERMS', '1.0', true, $2::timestamptz)`,
      [userB.id, t0.toISOString()],
    );
    await db.query(
      `INSERT INTO compliance_security_logs (user_id, action_type, created_at, purge_after)
       VALUES ($1::uuid, 'SIGN_IN', '2028-01-01T08:00:00.000Z'::timestamptz, '2030-01-01T08:00:00.000Z'::timestamptz)`,
      [userB.id],
    );

    // Mốc 1: +31 ngày (2026-12-25) → dọn check-in cũ (userB) & refresh token cũ, GIỮ check-in mới (userC), telemetry & dữ liệu 24 tháng
    currentNow = new Date("2026-12-25T08:00:00.000Z");
    const stats31 = await purgeJob.runPurge();
    expect(stats31.userLastCheckinsDeleted).toBe(1);
    expect(stats31.refreshTokensDeleted).toBe(2);
    expect(stats31.editorTelemetryCleared).toBe(0);
    expect(stats31.complianceArchivesDeleted).toBe(0);
    expect(stats31.removedStoryLocationsDeleted).toBe(0);
    expect(stats31.deletedUserConsentsDeleted).toBe(0);
    expect(stats31.errors).toEqual([]);

    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM user_last_checkins WHERE user_id = $1::uuid`, [userC.id]))
        .rows[0]?.n,
    ).toBe(1);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM refresh_tokens WHERE user_id = $1::uuid`, [userB.id]))
        .rows[0]?.n,
    ).toBe(1);

    // Mốc 2: +181 ngày (2027-05-24) → xóa rỗng editor_telemetry các truyện tạo tại t0, GIỮ newerStoryOfB (tạo 2027-05-01)
    currentNow = new Date("2027-05-24T08:00:00.000Z");
    const stats181 = await purgeJob.runPurge();
    expect(stats181.editorTelemetryCleared).toBeGreaterThanOrEqual(4);
    expect(stats181.complianceArchivesDeleted).toBe(0);

    const oldTelemetry = (
      await db.query<{ editor_telemetry: Record<string, unknown> }>(
        `SELECT editor_telemetry FROM story_locations_private WHERE story_id = $1::uuid`,
        [storyOfB],
      )
    ).rows[0];
    const newTelemetry = (
      await db.query<{ editor_telemetry: Record<string, unknown> }>(
        `SELECT editor_telemetry FROM story_locations_private WHERE story_id = $1::uuid`,
        [newerStoryOfB],
      )
    ).rows[0];
    expect(oldTelemetry?.editor_telemetry).toEqual({});
    expect(newTelemetry?.editor_telemetry).toEqual({ paste_ratio: 0.2, compose_seconds: 500 });

    // Mốc 3: +24 tháng 1 ngày (2028-11-25) → xóa cứng archives, logs hết hạn, tọa độ truyện REMOVED, consents user DELETED
    currentNow = new Date("2028-11-25T08:00:00.000Z");
    const stats24m = await purgeJob.runPurge();
    expect(stats24m.complianceArchivesDeleted).toBe(2); // userA & userD
    expect(stats24m.complianceSecurityLogsDeleted).toBe(2); // ACCOUNT_DELETED của userA & userD
    expect(stats24m.removedStoryLocationsDeleted).toBe(3); // storyARemovable, storyAPending, storyDDraft
    expect(stats24m.deletedUserConsentsDeleted).toBe(1); // consent của userA

    // Dữ liệu chưa hết hạn hoặc thuộc tài khoản/truyện còn hoạt động PHẢI còn nguyên!
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM compliance_account_archives WHERE user_id = $1::uuid`, [userA.id]))
        .rows[0]?.n,
    ).toBe(0);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM compliance_security_logs WHERE user_id = $1::uuid`, [userB.id]))
        .rows[0]?.n,
    ).toBe(1);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM story_locations_private WHERE story_id = $1::uuid`, [storyARemovable]))
        .rows[0]?.n,
    ).toBe(0);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM story_locations_private WHERE story_id = $1::uuid`, [storyAPaidKeep]))
        .rows[0]?.n,
    ).toBe(1);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM user_consents WHERE user_id = $1::uuid`, [userA.id]))
        .rows[0]?.n,
    ).toBe(0);
    expect(
      (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM user_consents WHERE user_id = $1::uuid`, [userB.id]))
        .rows[0]?.n,
    ).toBe(1);
    expect(stats24m.errors).toEqual([]);
  });

  it("DELETE /me HTTP cho SUSPENDED (was_account_suspended=true) & DELETED (idempotent 200), dọn pending_revision_json + job mở của truyện giữ ẩn danh, chuẩn hóa IP ::ffff:, gọi MapRefreshScheduler.markDirty và cô lập lỗi PurgeJob", async () => {
    const t0 = new Date("2026-11-24T10:00:00.000Z");
    currentNow = t0;

    // 1. User SUSPENDED tự xóa tài khoản qua HTTP DELETE /me → 200 & lưu was_account_suspended = true
    const suspendedUser = await seedUser(db, {
      username: "user_bi_khoa_01",
      email: "bikhoa@example.vn",
      phoneE164: "+84908887766",
      createdAt: t0.toISOString(),
    });
    await db.query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1::uuid`, [suspendedUser.id]);

    // GET /me của user SUSPENDED vẫn bị 403 FORBIDDEN
    const getSuspended = await fetch(`${baseUrl}/me`, {
      headers: { "x-test-user-id": suspendedUser.id },
    });
    expect(getSuspended.status).toBe(403);

    // DELETE /me của user SUSPENDED PHẢI thành công 200 { ok: true }!
    const delSuspended = await fetch(`${baseUrl}/me`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", "x-test-user-id": suspendedUser.id },
      body: JSON.stringify({ stories: "remove", confirm_username: "user_bi_khoa_01" }),
    });
    expect(delSuspended.status).toBe(200);
    expect(await delSuspended.json()).toEqual({ ok: true });

    const suspendedArchive = await db.query<{ was_account_suspended: boolean }>(
      `SELECT was_account_suspended FROM compliance_account_archives WHERE user_id = $1::uuid`,
      [suspendedUser.id],
    );
    expect(suspendedArchive.rows).toEqual([{ was_account_suspended: true }]);

    // 2. Gọi lại HTTP DELETE /me trên chính user đã DELETED → 200 { ok: true } idempotent, không tạo thêm archive/log!
    const delDeletedAgain = await fetch(`${baseUrl}/me`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", "x-test-user-id": suspendedUser.id },
      body: JSON.stringify({ stories: "remove", confirm_username: "user_bi_khoa_01" }),
    });
    expect(delDeletedAgain.status).toBe(200);
    expect(await delDeletedAgain.json()).toEqual({ ok: true });

    expect(
      (
        await db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM compliance_account_archives WHERE user_id = $1::uuid`,
          [suspendedUser.id],
        )
      ).rows[0]?.n,
    ).toBe(1);
    expect(
      (
        await db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM compliance_security_logs WHERE user_id = $1::uuid`,
          [suspendedUser.id],
        )
      ).rows[0]?.n,
    ).toBe(1);

    // 3. Truyện giữ ẩn danh có pending_revision_json & moderation_jobs đang mở + IP ::ffff: + MapRefreshScheduler.markDirty()
    const authorE = await seedUser(db, {
      username: "tac_gia_e",
      createdAt: t0.toISOString(),
    });
    const keptStoryId = await seedStory(db, {
      authorId: authorE.id,
      provinceCode: "48",
      status: "PUBLISHED",
      title: "Truyện E giữ ẩn danh có bản sửa chờ duyệt",
      createdAt: t0.toISOString(),
    });
    const removedDraftId = await seedStory(db, {
      authorId: authorE.id,
      provinceCode: "48",
      status: "DRAFT",
      title: "Bản nháp E bị gỡ",
      createdAt: t0.toISOString(),
    });
    await db.query(
      `UPDATE story_bodies
          SET pending_revision_json = '{"title":"Bản sửa đang chờ"}'::jsonb
        WHERE story_id = $1::uuid`,
      [keptStoryId],
    );
    const keptJobRes = await db.query<{ id: string }>(
      `INSERT INTO moderation_jobs (story_id, job_status)
       VALUES ($1::uuid, 'QUEUED') RETURNING id`,
      [keptStoryId],
    );
    const keptJobId = keptJobRes.rows[0]?.id;

    const mapRefresh = new MapRefreshScheduler(db);
    expect(mapRefresh.isDirty()).toBe(false);
    const deletionWithRefresh = new AccountDeletionService(db, fakeClock, mapRefresh);
    const delERes = await deletionWithRefresh.deleteAccount({
      userId: authorE.id,
      rawBody: { stories: "anonymize", confirm_username: "tac_gia_e" },
      ip: "::ffff:203.0.113.88",
      userAgent: "NgheKe-Test/1.0",
    });
    expect(delERes).toEqual({ ok: true });
    expect(mapRefresh.isDirty()).toBe(true);

    // Truyện keptStoryId vẫn PUBLISHED và còn toàn văn, nhưng pending_revision_json = NULL & job đóng DONE/ACCOUNT_DELETED
    const keptBody = (
      await db.query<{ full_body_content: string; pending_revision_json: unknown }>(
        `SELECT full_body_content, pending_revision_json FROM story_bodies WHERE story_id = $1::uuid`,
        [keptStoryId],
      )
    ).rows[0];
    expect(keptBody?.full_body_content).toContain("Toàn văn câu chuyện");
    expect(keptBody?.pending_revision_json).toBeNull();

    const keptJobAfter = (
      await db.query<{ job_status: string; human_note: string | null }>(
        `SELECT job_status, human_note FROM moderation_jobs WHERE id = $1::uuid`,
        [keptJobId],
      )
    ).rows[0];
    expect(keptJobAfter).toEqual({ job_status: "DONE", human_note: "ACCOUNT_DELETED" });

    // Bản nháp E đã bị gỡ
    const draftAfter = (
      await db.query<{ status: string }>(`SELECT status FROM stories WHERE id = $1::uuid`, [
        removedDraftId,
      ])
    ).rows[0];
    expect(draftAfter?.status).toBe("REMOVED");

    // IP ::ffff:203.0.113.88 được chuẩn hóa về 203.0.113.88
    const ipLog = (
      await db.query<{ ip_text: string | null }>(
        `SELECT host(ip_address) AS ip_text FROM compliance_security_logs WHERE user_id = $1::uuid`,
        [authorE.id],
      )
    ).rows[0];
    expect(ipLog?.ip_text).toBe("203.0.113.88");

    // 4. PurgeJob cô lập lỗi: 1 bước lỗi không chặn 6 bước còn lại và trả về trong stats.errors
    const userForPurge = await seedUser(db, { createdAt: t0.toISOString() });
    await db.query(
      `INSERT INTO user_last_checkins (user_id, last_geog, last_accuracy_m, last_checked_at)
       VALUES ($1::uuid, ST_SetSRID(ST_MakePoint(105.85, 21.02), 4326)::geography, 10, '2026-01-01T00:00:00.000Z'::timestamptz)`,
      [userForPurge.id],
    );
    await db.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
       VALUES ($1::uuid, $2::uuid, $3, '2026-01-01T00:00:00.000Z'::timestamptz)`,
      [userForPurge.id, randomUUID(), "e".repeat(64)],
    );

    const flakyDb: SqlExecutor = {
      query: async (sql, params) => {
        if (sql.includes("editor_telemetry")) {
          throw new Error("Simulated transient table lock");
        }
        return db.query(sql, params);
      },
      transaction: db.transaction.bind(db),
    };
    const flakyPurge = new PurgeJob(flakyDb, fakeClock);
    const partialStats = await flakyPurge.runPurge(new Date("2026-12-30T00:00:00.000Z"));
    expect(partialStats.errors).toHaveLength(1);
    expect(partialStats.errors[0]).toContain("editor_telemetry");
    expect(partialStats.errors[0]).toContain("Simulated transient table lock");
    expect(partialStats.userLastCheckinsDeleted).toBeGreaterThanOrEqual(1);
    expect(partialStats.refreshTokensDeleted).toBeGreaterThanOrEqual(1);
  });
});
