import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { Controller, Get, type INestApplication, UseGuards } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  AdminMetricsResponseSchema,
  ALLOWED_ANALYTICS_EVENTS,
  sanitizeAnalyticsProps,
} from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  REVIEWER_EMAIL,
  REVIEWER_USERNAME,
  REVIEWER_WELCOME_DOM_LUA,
  REVIEWER_WELCOME_IDEMPOTENCY_KEY,
  seedReviewerAccount,
} from "../../../tools/seed-reviewer-account.js";
import type { Clock } from "../src/common/clock.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  SQL_EXECUTOR,
} from "../src/common/db.tokens.js";
import {
  buildSentryInitOptions,
  initSentry,
  REDACTED_VALUE,
  type SentryInitOptions,
  scrubSentryEvent,
} from "../src/common/sentry/sentry.init.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { AdminModerationController } from "../src/modules/admin/admin-moderation.controller.js";
import {
  AdminTotpGuard,
  AdminTotpService,
  generateTotpCode,
  issueAdminSessionToken,
  verifyAdminSessionToken,
  verifyTotpCode,
} from "../src/modules/admin/admin-totp.guard.js";
import { AdminMetricsController } from "../src/modules/analytics/admin-metrics.controller.js";
import {
  ANALYTICS_EVENTS_RATE_LIMIT,
  AnalyticsController,
} from "../src/modules/analytics/analytics.controller.js";
import { AnalyticsService } from "../src/modules/analytics/analytics.service.js";
import { MapRefreshScheduler } from "../src/modules/geo/map-refresh.scheduler.js";
import {
  BACKUP_TIMESTAMP_READER_TOKEN,
  type BackupTimestampReader,
  DefaultOpsAlertChannel,
  DISK_USAGE_PROVIDER_TOKEN,
  type DiskUsageProvider,
  HTTP_ERROR_METRICS_PROVIDER_TOKEN,
  InMemoryHttpErrorMetricsTracker,
  OPS_ALERT_CHANNEL_TOKEN,
  type OpsAlertEvent,
  OpsAlertJob,
} from "../src/modules/health/ops-alert.job.js";
import { AdminReviewService } from "../src/modules/moderation/admin-review.service.js";
import { PUSH_GATEWAY_TOKEN, PushService } from "../src/modules/notifications/push.service.js";
import { PioneerService } from "../src/modules/quests/pioneer.service.js";
import { WalletService } from "../src/modules/wallet/wallet.service.js";

// Khóa thử chuẩn RFC 6238 Appendix B (ASCII "12345678901234567890" mã Base32)
const RFC6238_TEST_SECRET_BASE32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

@Controller("/admin-guard-probe")
class AdminTotpGuardProbeController {
  @Get("/ping")
  @UseGuards(AdminTotpGuard)
  ping() {
    return { ok: true };
  }
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    username?: string;
    displayName?: string;
    email?: string | null;
    role?: "MEMBER" | "MODERATOR" | "ADMIN";
    createdAt?: string;
  } = {},
): Promise<{ id: string; username: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = opts.username ?? `user_${short}`;
  const email = opts.email === undefined ? `${username}@example.vn` : opts.email;
  const createdAt = opts.createdAt ?? "2026-11-24T08:00:00.000Z";

  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, email, role, status,
       phone_verified_at, age_confirmed_at, referral_code, created_at
     )
     VALUES (
       $1, $2, $3, $4, 'ACTIVE',
       $5::timestamptz, $5::timestamptz, $6, $5::timestamptz
     )
     RETURNING id`,
    [
      username,
      opts.displayName ?? `Người kể ${short}`,
      email,
      opts.role ?? "MEMBER",
      createdAt,
      short.toUpperCase(),
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Failed to seed user");

  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [id]);
  return { id, username };
}

async function seedStory(
  db: SqlExecutor,
  opts: {
    authorId: string;
    provinceCode?: string;
    title?: string;
    status?: string;
    createdAt?: string;
  },
): Promise<string> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const createdAt = opts.createdAt ?? "2026-11-24T08:00:00.000Z";
  const status = opts.status ?? "PUBLISHED";

  const res = await db.query<{ id: string }>(
    `INSERT INTO stories (
       author_id, slug, title, category, origin_declaration, location_type,
       display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_display_name, place_label,
       hook_preview_content, word_count, reading_time_sec,
       status, published_at, created_at, updated_at
     )
     VALUES (
       $1::uuid, $2, $3, 'CULTURE_HISTORY', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK',
       ST_SetSRID(ST_MakePoint(105.8542, 21.0285), 4326)::geography, 100, '87654321fffffff', '89654321fffffff',
       $4, 'Phường Hoàn Kiếm', 'Bờ hồ Hoàn Kiếm',
       'Đoạn đọc thử cho bài kiểm thử đo lường.', 300, 90,
       $5::varchar,
       CASE WHEN $5::varchar = 'PUBLISHED' THEN $6::timestamptz ELSE NULL END,
       $6::timestamptz, $6::timestamptz
     )
     RETURNING id`,
    [
      opts.authorId,
      `story-${short}`,
      opts.title ?? `Truyện ${short}`,
      opts.provinceCode ?? "01",
      status,
      createdAt,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Failed to seed story");
  return id;
}

describe("@nghe-ke/api — S6-04 Analytics & Admin Metrics, S6-05 Sentry & OpsAlertJob, S4-06 Admin TOTP, S6-07 Reviewer Seed", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let adminTotpService: AdminTotpService;

  let currentNow = new Date("2026-11-24T12:00:00.000Z");
  const fakeClock: Clock = { now: () => currentNow };

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const mod = await Test.createTestingModule({
      controllers: [
        AnalyticsController,
        AdminMetricsController,
        AdminModerationController,
        AdminTotpGuardProbeController,
      ],
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: fakeClock },
        { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
        {
          provide: PUSH_GATEWAY_TOKEN,
          useValue: {
            async sendBatch() {
              throw new Error("Simulated Expo push failure");
            },
          },
        },
        WalletService,
        PioneerService,
        PushService,
        MapRefreshScheduler,
        AdminReviewService,
        AnalyticsService,
        AdminTotpService,
        AdminTotpGuard,
      ],
    }).compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    adminTotpService = mod.get(AdminTotpService);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  it("S6-07 seedReviewerAccount: chạy 2 lần liên tiếp trên PGlite vẫn idempotent, đúng 1 tài khoản app_reviewer và 200 Đốm Lửa", async () => {
    const t0 = new Date("2026-11-24T08:00:00.000Z");

    const first = await seedReviewerAccount(db, t0);
    const second = await seedReviewerAccount(db, new Date("2026-11-24T09:00:00.000Z"));

    expect(first.userId).toBe(second.userId);
    expect(first.username).toBe(REVIEWER_USERNAME);
    expect(first.email).toBe(REVIEWER_EMAIL);
    expect(first.domLuaBalance).toBe(REVIEWER_WELCOME_DOM_LUA);
    expect(second.domLuaBalance).toBe(REVIEWER_WELCOME_DOM_LUA);

    const userRows = await db.query<{
      id: string;
      username: string;
      email: string;
      phone_verified_at: Date | null;
      age_confirmed_at: Date | null;
      status: string;
    }>(
      `SELECT id, username, email, phone_verified_at, age_confirmed_at, status
         FROM users
        WHERE username = $1`,
      [REVIEWER_USERNAME],
    );
    expect(userRows.rows).toHaveLength(1);
    expect(userRows.rows[0]?.email).toBe(REVIEWER_EMAIL);
    expect(userRows.rows[0]?.phone_verified_at).not.toBeNull();
    expect(userRows.rows[0]?.age_confirmed_at).not.toBeNull();
    expect(userRows.rows[0]?.status).toBe("ACTIVE");

    const walletRows = await db.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [first.userId],
    );
    expect(walletRows.rows).toEqual([{ dom_lua_balance: 200 }]);

    const ledgerRows = await db.query<{
      tx_type: string;
      delta_amount: number;
      balance_after: number;
      idempotency_key: string;
    }>(
      `SELECT tx_type, delta_amount, balance_after, idempotency_key
         FROM wallet_ledger_entries
        WHERE user_id = $1::uuid`,
      [first.userId],
    );
    expect(ledgerRows.rows).toEqual([
      {
        tx_type: "ADMIN_ADJUST",
        delta_amount: 200,
        balance_after: 200,
        idempotency_key: REVIEWER_WELCOME_IDEMPOTENCY_KEY,
      },
    ]);

    // Nếu tài khoản thẩm định bị đổi role / khóa đăng / xóa mềm, chạy lại seedReviewerAccount phải khôi phục sạch
    await db.query(
      `UPDATE users
          SET role = 'ADMIN',
              status = 'SUSPENDED',
              posting_suspended_until = '2026-12-31T00:00:00.000Z',
              deleted_at = '2026-11-24T08:30:00.000Z'
        WHERE id = $1::uuid`,
      [first.userId],
    );
    await seedReviewerAccount(db, new Date("2026-11-24T10:00:00.000Z"));
    const restoredReviewer = (
      await db.query<{
        role: string;
        status: string;
        posting_suspended_until: Date | null;
        deleted_at: Date | null;
      }>(
        `SELECT role, status, posting_suspended_until, deleted_at FROM users WHERE id = $1::uuid`,
        [first.userId],
      )
    ).rows[0];
    expect(restoredReviewer).toEqual({
      role: "MEMBER",
      status: "ACTIVE",
      posting_suspended_until: null,
      deleted_at: null,
    });
  });

  it("S6-04 POST /analytics/events: đủ 20 sự kiện chuẩn docs/13, occurred_at trong [now-7d, now+5m], cắt sạch PII/tọa độ, bỏ qua êm sự kiện lạ, chặn > 50 sự kiện với 422", async () => {
    expect(ALLOWED_ANALYTICS_EVENTS).toEqual([
      "app_open",
      "sign_in_completed",
      "phone_verified",
      "location_prompt_shown",
      "location_permission_result",
      "map_pin_tapped",
      "preview_viewed",
      "unlock_gate_shown",
      "story_unlocked",
      "scan_nearby",
      "pocket_claimed",
      "story_read_completed",
      "reaction_added",
      "comment_posted",
      "follow_added",
      "share_card_created",
      "quest_claimed",
      "story_submitted",
      "story_moderated",
      "report_submitted",
    ]);

    const pureCleaned = sanitizeAnalyticsProps({
      lat: 21.02,
      LNG: 105.85,
      distance_bucket: "invalid_bucket",
      province_code: "01",
      nested: {
        Email: "nested@ngheke.vn",
        Phone_Number: "0912345678",
        distance_bucket: "under_1km",
        safe: "ok",
      },
    });
    expect(pureCleaned).toEqual({
      province_code: "01",
      nested: { distance_bucket: "under_1km", safe: "ok" },
    });

    currentNow = new Date("2026-11-24T11:30:00.000Z");
    await db.query(`DELETE FROM analytics_events`);

    const validOccurredAt = "2026-11-22T11:30:00.000Z"; // 2 ngày trước → được tôn trọng
    const tooOldOccurredAt = "2026-11-10T11:30:00.000Z"; // > 7 ngày → ép về now
    const tooFutureOccurredAt = "2026-11-24T11:40:00.000Z"; // > +5 phút → ép về now

    // 1. Gửi dạng khách với anon_id, kèm đầy đủ trường cấm ở cả cấp gốc lẫn object con và mảng con + 1 sự kiện lạ
    const guestRes = await fetch(`${baseUrl}/analytics/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anon_id: "guest-device-001",
        events: [
          {
            event_name: "preview_viewed",
            occurred_at: validOccurredAt,
            props: {
              province_code: "01",
              distance_bucket: "in_zone",
              lat: 21.02,
              lng: 105.85,
              phone: "0912345678",
              email: "a@b.vn",
              nested: {
                LAT: 10.77,
                longitude: 106.7,
                Phone_Number: "0988777666",
                address: "Số 12 Hàng Đào",
                token: "jwt-secret",
                authorization: "Bearer secret-token",
                raw_submitted_geog: "POINT(105.85 21.02)",
                full_body_content: "Toàn văn bí mật không được lộ",
                distance_bucket: "not_allowed",
                keep_nested: "yes",
              },
              items: [{ EMAIL: "deep@b.vn", tag: "v1" }],
            },
          },
          {
            event_name: "map_pin_tapped",
            occurred_at: tooOldOccurredAt,
            props: { province_code: "48" },
          },
          {
            event_name: "unlock_gate_shown",
            occurred_at: tooFutureOccurredAt,
            props: { province_code: "79" },
          },
          {
            event_name: "future_unknown_event_v99",
            props: { province_code: "79" },
          },
        ],
      }),
    });
    expect(guestRes.status).toBe(200);
    expect(await guestRes.json()).toEqual({ accepted: 3, ignored: 1 });

    const stored = await db.query<{
      user_id: string | null;
      anon_id: string | null;
      event_name: string;
      props: Record<string, unknown>;
      created_at: Date;
    }>(`SELECT user_id, anon_id, event_name, props, created_at FROM analytics_events ORDER BY id ASC`);
    expect(stored.rows).toHaveLength(3);
    expect({
      user_id: stored.rows[0]?.user_id,
      anon_id: stored.rows[0]?.anon_id,
      event_name: stored.rows[0]?.event_name,
      props: stored.rows[0]?.props,
      created_at: stored.rows[0]?.created_at.toISOString(),
    }).toEqual({
      user_id: null,
      anon_id: "guest-device-001",
      event_name: "preview_viewed",
      props: {
        province_code: "01",
        distance_bucket: "in_zone",
        nested: { keep_nested: "yes" },
        items: [{ tag: "v1" }],
      },
      created_at: validOccurredAt,
    });
    expect(stored.rows[1]?.created_at.toISOString()).toBe(currentNow.toISOString());
    expect(stored.rows[2]?.created_at.toISOString()).toBe(currentNow.toISOString());
    const serializedProps = JSON.stringify(stored.rows[0]?.props);
    for (const secret of [
      "21.02",
      "105.85",
      "0912345678",
      "a@b.vn",
      "10.77",
      "0988777666",
      "Hàng Đào",
      "jwt-secret",
      "secret-token",
      "raw_submitted_geog",
      "full_body_content",
      "deep@b.vn",
      "not_allowed",
    ]) {
      expect(serializedProps).not.toContain(secret);
    }

    // 2. Gửi toàn bộ 20 sự kiện chuẩn docs/13 khi đã đăng nhập → chấp nhận đủ 20
    const member = await seedUser(db);
    const authedRes = await fetch(`${baseUrl}/analytics/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-test-user-id": member.id,
      },
      body: JSON.stringify({
        events: ALLOWED_ANALYTICS_EVENTS.map((eventName) => ({
          event_name: eventName,
          props: { province_code: "48" },
        })),
      }),
    });
    expect(authedRes.status).toBe(200);
    expect(await authedRes.json()).toEqual({ accepted: 20, ignored: 0 });

    const authedRow = await db.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM analytics_events WHERE user_id = $1::uuid`,
      [member.id],
    );
    expect(authedRow.rows[0]?.cnt).toBe(20);

    // 3. Lô 51 sự kiện (> 50) → 422 VALIDATION_FAILED
    const tooManyRes = await fetch(`${baseUrl}/analytics/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anon_id: "guest-device-001",
        events: Array.from({ length: 51 }, () => ({
          event_name: "app_open",
          props: {},
        })),
      }),
    });
    expect(tooManyRes.status).toBe(422);
    const tooManyErr = (await tooManyRes.json()) as { error: { code: string } };
    expect(tooManyErr.error.code).toBe("VALIDATION_FAILED");
  });

  it("S6-04 GET /admin/metrics: MEMBER → 403, ADMIN → 200 đúng mọi chỉ số và loại trừ hoàn toàn app_reviewer", async () => {
    currentNow = new Date("2026-11-24T12:00:00.000Z");
    const hoursAgo = (h: number) => new Date(currentNow.getTime() - h * 3600 * 1000).toISOString();
    const minsAgo = (m: number) => new Date(currentNow.getTime() - m * 60 * 1000).toISOString();

    // Làm sạch các bảng số liệu trước khi dựng kịch bản đếm chính xác
    await db.query(`DELETE FROM analytics_events`);
    await db.query(`DELETE FROM reading_progress`);
    await db.query(`DELETE FROM story_unlocks`);
    await db.query(`DELETE FROM user_consents`);
    await db.query(`DELETE FROM moderation_jobs`);
    await db.query(`DELETE FROM reports`);

    const admin = await seedUser(db, { role: "ADMIN" });
    const moderator = await seedUser(db, { role: "MODERATOR" });
    const member = await seedUser(db, { role: "MEMBER" });
    const userA = await seedUser(db, { role: "MEMBER" });
    const userB = await seedUser(db, { role: "MEMBER" });
    const userC = await seedUser(db, { role: "MEMBER" });
    const reviewer = await seedReviewerAccount(db, currentNow);

    const story1 = await seedStory(db, { authorId: userA.id, provinceCode: "01" });
    const story2 = await seedStory(db, { authorId: userB.id, provinceCode: "48" });
    const story3 = await seedStory(db, { authorId: userC.id, provinceCode: "79" });
    const reviewerStory = await seedStory(db, {
      authorId: reviewer.userId,
      provinceCode: "01",
      status: "PENDING_MODERATION",
    });

    // 1. reading_progress: 2 lượt đọc xong trong 7d (userA, userB) + 1 lượt ngoài 7d (userC) + 1 lượt của app_reviewer (bị loại)
    await db.query(
      `INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds, completed_at, updated_at)
       VALUES
         ($1::uuid, $5::uuid, 100, 120, $8::timestamptz, $8::timestamptz),
         ($2::uuid, $6::uuid, 100, 150, $9::timestamptz, $9::timestamptz),
         ($3::uuid, $7::uuid, 100, 180, $10::timestamptz, $10::timestamptz),
         ($4::uuid, $5::uuid, 100, 100, $11::timestamptz, $11::timestamptz)`,
      [
        userA.id,
        userB.id,
        userC.id,
        reviewer.userId,
        story1,
        story2,
        story3,
        hoursAgo(48), // userA: 2 ngày trước
        hoursAgo(3), // userB: 3 giờ trước (trong 24h)
        hoursAgo(240), // userC: 10 ngày trước (ngoài 7d, trong 30d)
        hoursAgo(1), // app_reviewer: 1 giờ trước (phải bị loại trừ)
      ],
    );

    // 2. analytics_events: 1 khách trong 24h + 1 sự kiện của app_reviewer (bị loại)
    await db.query(
      `INSERT INTO analytics_events (user_id, anon_id, event_name, props, created_at)
       VALUES
         (NULL, 'anon-metrics-1', 'app_open', '{}'::jsonb, $1::timestamptz),
         ($2::uuid, NULL, 'app_open', '{}'::jsonb, $1::timestamptz)`,
      [hoursAgo(2), reviewer.userId],
    );

    // 3. story_unlocks: trong 7d có 4 lượt thật (2 thực địa + 2 Đốm Lửa => tỷ lệ 0.5), 1 lượt ngoài 7d, 1 lượt của app_reviewer (bị loại)
    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
       VALUES
         ($1::uuid, $5::uuid, 'GPS_DIRECT', 0, $8::timestamptz),
         ($2::uuid, $6::uuid, 'WALK_BY_POCKET', 0, $9::timestamptz),
         ($1::uuid, $6::uuid, 'DOM_LUA', 20, $10::timestamptz),
         ($2::uuid, $7::uuid, 'DOM_LUA', 20, $11::timestamptz),
         ($3::uuid, $7::uuid, 'GPS_DIRECT', 0, $12::timestamptz),
         ($4::uuid, $5::uuid, 'DOM_LUA', 20, $13::timestamptz)`,
      [
        userA.id,
        userB.id,
        userC.id,
        reviewer.userId,
        story1,
        story2,
        story3,
        hoursAgo(48),
        hoursAgo(3),
        hoursAgo(36),
        hoursAgo(120),
        hoursAgo(288), // 12 ngày trước
        hoursAgo(1), // app_reviewer
      ],
    );

    // 4. user_consents (LOCATION): userA bật rồi tắt (cuối cùng = false), userB bật (true), app_reviewer bật (bị loại) => 1/2 = 0.5
    await db.query(
      `INSERT INTO user_consents (user_id, consent_type, policy_version, granted, created_at)
       VALUES
         ($1::uuid, 'LOCATION', '1.0', true, $4::timestamptz),
         ($1::uuid, 'LOCATION', '1.0', false, $5::timestamptz),
         ($2::uuid, 'LOCATION', '1.0', true, $5::timestamptz),
         ($3::uuid, 'LOCATION', '1.0', true, $6::timestamptz)`,
      [userA.id, userB.id, reviewer.userId, hoursAgo(96), hoursAgo(24), hoursAgo(1)],
    );

    // 5. moderation_jobs: 2 bài thật đang mở (60 phút & 180 phút => trung vị 120), 1 bài DONE, 1 bài của app_reviewer (bị loại)
    await db.query(
      `INSERT INTO moderation_jobs (story_id, job_status, created_at)
       VALUES
         ($1::uuid, 'QUEUED', $5::timestamptz),
         ($2::uuid, 'SCORED', $6::timestamptz),
         ($3::uuid, 'DONE', $7::timestamptz),
         ($4::uuid, 'QUEUED', $8::timestamptz)`,
      [story1, story2, story3, reviewerStory, minsAgo(60), minsAgo(180), minsAgo(600), minsAgo(1000)],
    );

    // 6. reports: 1 khẩn STORY OPEN (userA), 1 ILLEGAL STORY OPEN (userB - không đếm vào urgent), 1 COMMENT ABOUT_ME OPEN (userB - không đếm), 1 khẩn đã xử lý (userC), 1 khẩn OPEN của app_reviewer (bị loại)
    await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason_code, status, created_at)
       VALUES
         ($1::uuid, 'STORY', $5::uuid, 'ABOUT_ME_OR_MY_PLACE', 'OPEN', $7::timestamptz),
         ($2::uuid, 'STORY', $5::uuid, 'ILLEGAL', 'OPEN', $7::timestamptz),
         ($2::uuid, 'COMMENT', $6::uuid, 'ABOUT_ME_OR_MY_PLACE', 'OPEN', $7::timestamptz),
         ($3::uuid, 'STORY', $6::uuid, 'ABOUT_ME_OR_MY_PLACE', 'RESOLVED_ACTIONED', $7::timestamptz),
         ($4::uuid, 'STORY', $5::uuid, 'ABOUT_ME_OR_MY_PLACE', 'OPEN', $7::timestamptz)`,
      [userA.id, userB.id, userC.id, reviewer.userId, story1, story2, minsAgo(15)],
    );

    // Chưa đăng nhập → 401
    const unauth = await fetch(`${baseUrl}/admin/metrics`);
    expect(unauth.status).toBe(401);

    // MEMBER → 403
    const forbidden = await fetch(`${baseUrl}/admin/metrics`, {
      headers: { "x-test-user-id": member.id },
    });
    expect(forbidden.status).toBe(403);

    // ADMIN → 200 kèm Cache-Control: private, no-store
    const prevTotpSecret = process.env.ADMIN_TOTP_SECRET;
    delete process.env.ADMIN_TOTP_SECRET;
    try {
      const okRes = await fetch(`${baseUrl}/admin/metrics`, {
        headers: { "x-test-user-id": admin.id },
      });
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get("cache-control")).toBe("private, no-store");
      const metrics = AdminMetricsResponseSchema.parse(await okRes.json());
      expect(metrics).toEqual({
        weekly_completed_reads: 2,
        dau: 2, // userB + anon-metrics-1 (loại app_reviewer)
        mau: 4, // userA + userB + userC + anon-metrics-1 (loại app_reviewer)
        total_unlocks_7d: 4,
        field_unlock_ratio_7d: 0.5,
        location_consent_rate: 0.5,
        pending_moderation_count: 2,
        median_moderation_wait_minutes: 120,
        open_urgent_reports_count: 1,
        generated_at: currentNow.toISOString(),
      });

      // TECH-P0-07: Phase 1A Solo Founder khóa cứng toàn bộ /admin/* về role === 'ADMIN' (MODERATOR bị chặn 403)
      const modRes = await fetch(`${baseUrl}/admin/metrics`, {
        headers: { "x-test-user-id": moderator.id },
      });
      expect(modRes.status).toBe(403);

      // Khi bật ADMIN_TOTP_SECRET, ADMIN thiếu TOTP → 403; có TOTP → 200; replay cùng mã trong 90s → 403; dùng mã step kế tiếp cấp session 8h → 200
      process.env.ADMIN_TOTP_SECRET = RFC6238_TEST_SECRET_BASE32;
      const missingTotp = await fetch(`${baseUrl}/admin/metrics`, {
        headers: { "x-test-user-id": admin.id },
      });
      expect(missingTotp.status).toBe(403);

      const validCode = generateTotpCode(RFC6238_TEST_SECRET_BASE32, currentNow);
      const withTotp = await fetch(`${baseUrl}/admin/metrics`, {
        headers: {
          "x-test-user-id": admin.id,
          "x-admin-totp": validCode,
        },
      });
      expect(withTotp.status).toBe(200);

      // Replay cùng mã 6 số ở cùng step trong vòng 90s → bị chặn 403!
      const replayTotp = await fetch(`${baseUrl}/admin/metrics`, {
        headers: {
          "x-test-user-id": admin.id,
          "x-admin-totp": validCode,
        },
      });
      expect(replayTotp.status).toBe(403);
      expect(() => adminTotpService.issueSessionForTotp(admin.id, validCode, currentNow)).toThrow();

      // Bước kế tiếp (+30s): mã mới hợp lệ để cấp phiên 8 giờ và tái sử dụng phiên nhiều lần
      const nextStepTime = new Date(currentNow.getTime() + 30 * 1000);
      const nextStepCode = generateTotpCode(RFC6238_TEST_SECRET_BASE32, nextStepTime);
      const session = adminTotpService.issueSessionForTotp(admin.id, nextStepCode, nextStepTime);
      const withSession = await fetch(`${baseUrl}/admin/metrics`, {
        headers: {
          "x-test-user-id": admin.id,
          "x-admin-session": session.token,
        },
      });
      expect(withSession.status).toBe(200);
      const withSessionAgain = await fetch(`${baseUrl}/admin/metrics`, {
        headers: {
          "x-test-user-id": admin.id,
          "x-admin-session": session.token,
        },
      });
      expect(withSessionAgain.status).toBe(200);
    } finally {
      if (prevTotpSecret === undefined) delete process.env.ADMIN_TOTP_SECRET;
      else process.env.ADMIN_TOTP_SECRET = prevTotpSecret;
    }
  });

  it("S6-05 scrubSentryEvent & initSentry: xóa sạch header xác thực, request.data/body, PII, tọa độ và giữ sendDefaultPii=false", () => {
    const rawEvent = {
      message:
        "Lỗi xử lý với Bearer eyJhbGciOiJIUzI1NiJ9.secret.sig cho contact.inline@ngheke.vn và số 0987 654 321",
      request: {
        url: "https://api.ngheke.vn/api/v1/stories?lat=21.0285&lng=105.8542&tab=trending",
        query_string: "phone=0912345678&id_token=google-id-token-123&limit=20",
        headers: {
          Authorization: "Bearer super-secret-jwt",
          Cookie: "session=secret-cookie",
          "X-Worker-Secret-Key": "worker-key-64-chars",
          "X-Admin-Totp": "123456",
          "X-Forwarded-For": "198.51.100.42",
          "X-Real-Ip": "198.51.100.43",
          "CF-Connecting-IP": "198.51.100.44",
          Forwarded: "for=198.51.100.45",
          "Content-Type": "application/json",
        },
        data: {
          phone: "+84912345678",
          lat: 21.0285,
          full_body_content: "Nội dung truyện riêng tư",
        },
        body: "{\"email\":\"secret@ngheke.vn\"}",
      },
      user: {
        id: "user-uuid-1",
        email: "founder@ngheke.vn",
        ip_address: "203.0.113.10",
      },
      extra: {
        platform: "ios",
        story_id: "story-123",
        phone: "0912345678",
        lat: 21.0285,
        lng: 105.8542,
        latitude: 16.0544,
        longitude: 108.2022,
        id_token: "id-token-raw",
        refresh_token: "refresh-token-raw",
        raw_submitted_geog: "POINT(105.85 21.02)",
        full_body_content: "Toàn văn không được gửi sang Sentry",
        nested: {
          userEmail: "nested@ngheke.vn",
          userLat: 10.77,
          keep_me: "safe-value",
        },
      },
    };

    const originalSnapshot = JSON.stringify(rawEvent);
    const scrubbed = scrubSentryEvent(rawEvent);

    // Không làm biến đổi object đầu vào
    expect(JSON.stringify(rawEvent)).toBe(originalSnapshot);

    expect(scrubbed.request?.headers?.Authorization).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.Cookie).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.["X-Worker-Secret-Key"]).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.["X-Admin-Totp"]).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.["X-Forwarded-For"]).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.["X-Real-Ip"]).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.["CF-Connecting-IP"]).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.Forwarded).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.headers?.["Content-Type"]).toBe("application/json");
    expect(scrubbed.request?.data).toBe(REDACTED_VALUE);
    expect(scrubbed.request?.body).toBe(REDACTED_VALUE);
    expect(scrubbed.user?.email).toBe(REDACTED_VALUE);
    expect(scrubbed.user?.ip_address).toBe(REDACTED_VALUE);
    expect(scrubbed.user?.id).toBe("user-uuid-1");

    // Giữ nguyên các trường an toàn không nhạy cảm (ví dụ 'platform' không bị khớp nhầm 'lat')
    expect(scrubbed.extra?.platform).toBe("ios");
    expect(scrubbed.extra?.story_id).toBe("story-123");
    expect((scrubbed.extra?.nested as Record<string, unknown>)?.keep_me).toBe("safe-value");

    const serialized = JSON.stringify(scrubbed);
    for (const secret of [
      "super-secret-jwt",
      "secret-cookie",
      "worker-key-64-chars",
      "123456",
      "0912345678",
      "21.0285",
      "105.8542",
      "16.0544",
      "108.2022",
      "google-id-token-123",
      "id-token-raw",
      "refresh-token-raw",
      "founder@ngheke.vn",
      "nested@ngheke.vn",
      "secret@ngheke.vn",
      "203.0.113.10",
      "Toàn văn không được gửi sang Sentry",
      "Nội dung truyện riêng tư",
      "eyJhbGciOiJIUzI1NiJ9.secret.sig",
      "contact.inline@ngheke.vn",
      "0987 654 321",
      "198.51.100.42",
      "198.51.100.43",
      "198.51.100.44",
      "198.51.100.45",
    ]) {
      expect(serialized, `Không được lọt giá trị nhạy cảm: ${secret}`).not.toContain(secret);
    }

    // Kiểm tra initSentry & buildSentryInitOptions
    const options = buildSentryInitOptions({
      SENTRY_DSN: "https://public@sentry.example/1",
      SENTRY_ENVIRONMENT: "staging",
      SENTRY_RELEASE: "1.0.0",
    });
    expect(options?.sendDefaultPii).toBe(false);
    expect(options?.environment).toBe("staging");

    let capturedInit: SentryInitOptions | null = null;
    const initialized = initSentry(
      {
        init(opts) {
          capturedInit = opts;
        },
      },
      { SENTRY_DSN: "https://public@sentry.example/1" },
    );
    expect(initialized).toBe(true);
    expect(capturedInit?.sendDefaultPii).toBe(false);
  });

  it("S6-05 OpsAlertJob: phát đúng 4 nhóm cảnh báo, chống dội tin 60 phút (10p không gửi, 61p gửi lại) và 0 PII", async () => {
    await db.query(`DELETE FROM moderation_jobs`);
    await db.query(`DELETE FROM reports`);

    let jobNow = new Date("2026-11-24T12:00:00.000Z");
    const jobClock: Clock = { now: () => jobNow };
    const sentAlerts: OpsAlertEvent[] = [];

    const httpTracker = new InMemoryHttpErrorMetricsTracker();
    let backupEpochSec: number | null = Math.floor(jobNow.getTime() / 1000) - 27 * 3600; // 27 giờ trước (> 26h)
    let backupCheckEnabled = true;
    let diskUsedPercent = 85; // > 80%

    const backupReader: BackupTimestampReader = {
      isEnabled: () => backupCheckEnabled,
      readLastSuccessEpochSeconds: async () => backupEpochSec,
    };
    const diskProvider: DiskUsageProvider = {
      getDiskUsage: async () => ({ usedPercent: diskUsedPercent }),
    };

    const mod = await Test.createTestingModule({
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: jobClock },
        {
          provide: OPS_ALERT_CHANNEL_TOKEN,
          useValue: {
            async send(alert: OpsAlertEvent) {
              sentAlerts.push(alert);
            },
          },
        },
        { provide: HTTP_ERROR_METRICS_PROVIDER_TOKEN, useValue: httpTracker },
        { provide: BACKUP_TIMESTAMP_READER_TOKEN, useValue: backupReader },
        { provide: DISK_USAGE_PROVIDER_TOKEN, useValue: diskProvider },
        OpsAlertJob,
      ],
    }).compile();

    const opsAlertJob = mod.get(OpsAlertJob);

    // Dựng dữ liệu có chứa PII rõ rệt trong DB để chắc chắn cảnh báo 0 PII
    const piiUser = await seedUser(db, {
      username: "pii_secret_author",
      displayName: "Nguyễn Văn Bí Mật",
      email: "pii_secret@ngheke.vn",
    });
    const piiStory = await seedStory(db, {
      authorId: piiUser.id,
      title: "Chuyện bí mật nhà số 42 phố cổ",
      status: "PENDING_MODERATION",
    });

    // Bài chờ duyệt 13 giờ (> 12h)
    await db.query(
      `INSERT INTO moderation_jobs (story_id, job_status, created_at)
       VALUES ($1::uuid, 'QUEUED', $2::timestamptz)`,
      [piiStory, new Date(jobNow.getTime() - 13 * 3600 * 1000).toISOString()],
    );
    // Báo cáo khẩn ABOUT_ME_OR_MY_PLACE mở 35 phút (> 30 phút) kèm ghi chú PII
    await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason_code, note, status, created_at)
       VALUES ($1::uuid, 'STORY', $2::uuid, 'ABOUT_ME_OR_MY_PLACE', 'SĐT riêng tư 0912345678 của ông A', 'OPEN', $3::timestamptz)`,
      [piiUser.id, piiStory, new Date(jobNow.getTime() - 35 * 60 * 1000).toISOString()],
    );

    // Tỷ lệ 5xx = 3/100 = 3% (> 2%)
    for (let i = 0; i < 97; i += 1) httpTracker.recordResponse(200, jobNow);
    for (let i = 0; i < 3; i += 1) httpTracker.recordResponse(500, jobNow);

    // Lần chạy 1 tại T=0 → gửi đủ 5 mã cảnh báo
    const run1 = await opsAlertJob.runCheck();
    expect(run1.sent.map((a) => a.code).sort()).toEqual([
      "BACKUP_STALE",
      "DISK_USAGE_HIGH",
      "HTTP_5XX_RATE_HIGH",
      "MODERATION_QUEUE_STALE",
      "URGENT_REPORT_STALE",
    ]);
    expect(run1.suppressed).toEqual([]);
    expect(sentAlerts).toHaveLength(5);

    // Kiểm tra tuyệt đối 0 PII trong toàn bộ nội dung cảnh báo
    const alertsSerialized = JSON.stringify(sentAlerts);
    for (const pii of [
      "pii_secret_author",
      "Nguyễn Văn Bí Mật",
      "pii_secret@ngheke.vn",
      "Chuyện bí mật nhà số 42 phố cổ",
      "0912345678",
      piiUser.id,
      piiStory,
    ]) {
      expect(alertsSerialized).not.toContain(pii);
    }

    // Lần chạy 2 sau 10 phút → vẫn vượt ngưỡng nhưng trong cooldown 60 phút → KHÔNG gửi trùng
    jobNow = new Date(jobNow.getTime() + 10 * 60 * 1000);
    for (let i = 0; i < 97; i += 1) httpTracker.recordResponse(200, jobNow);
    for (let i = 0; i < 3; i += 1) httpTracker.recordResponse(500, jobNow);

    const run2 = await opsAlertJob.runCheck();
    expect(run2.sent).toHaveLength(0);
    expect(run2.suppressed.sort()).toEqual([
      "BACKUP_STALE",
      "DISK_USAGE_HIGH",
      "HTTP_5XX_RATE_HIGH",
      "MODERATION_QUEUE_STALE",
      "URGENT_REPORT_STALE",
    ]);
    expect(sentAlerts).toHaveLength(5);

    // Lần chạy 3 tại T+61 phút (tổng cộng 61 phút sau lần gửi đầu) → gửi lại
    jobNow = new Date(jobNow.getTime() + 51 * 60 * 1000);
    for (let i = 0; i < 97; i += 1) httpTracker.recordResponse(200, jobNow);
    for (let i = 0; i < 3; i += 1) httpTracker.recordResponse(500, jobNow);

    const run3 = await opsAlertJob.runCheck();
    expect(run3.sent).toHaveLength(5);
    expect(run3.suppressed).toEqual([]);
    expect(sentAlerts).toHaveLength(10);

    // Kiểm tra trạng thái an toàn (dưới mọi ngưỡng) → 0 cảnh báo
    await db.query(`DELETE FROM moderation_jobs`);
    await db.query(`DELETE FROM reports`);
    jobNow = new Date(jobNow.getTime() + 65 * 60 * 1000);
    for (let i = 0; i < 98; i += 1) httpTracker.recordResponse(200, jobNow);
    for (let i = 0; i < 2; i += 1) httpTracker.recordResponse(500, jobNow); // đúng 2% (không vượt > 2%)
    backupEpochSec = Math.floor(jobNow.getTime() / 1000) - 5 * 3600; // 5h (< 26h)
    diskUsedPercent = 80; // đúng 80% (không vượt > 80%)

    const runHealthy = await opsAlertJob.runCheck();
    expect(runHealthy.triggered).toEqual([]);
    expect(runHealthy.sent).toEqual([]);

    // Kiểm tra thiếu tệp dấu thời gian sao lưu khi bật kiểm tra → phát BACKUP_STALE
    backupCheckEnabled = true;
    backupEpochSec = null;
    const runMissingBackup = await opsAlertJob.runCheck();
    expect(runMissingBackup.sent.map((a) => a.code)).toEqual(["BACKUP_STALE"]);

    // Báo cáo khẩn trên COMMENT KHÔNG kích hoạt URGENT_REPORT_STALE (chỉ tính target_type = 'STORY')
    backupCheckEnabled = false;
    await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason_code, status, created_at)
       VALUES ($1::uuid, 'COMMENT', $2::uuid, 'ABOUT_ME_OR_MY_PLACE', 'OPEN', $3::timestamptz)`,
      [piiUser.id, randomUUID(), new Date(jobNow.getTime() - 45 * 60 * 1000).toISOString()],
    );
    const runCommentReportOnly = await opsAlertJob.runCheck();
    expect(runCommentReportOnly.triggered).not.toContain("URGENT_REPORT_STALE");
    await db.query(`DELETE FROM reports`);

    // Kiểm tra khi kênh gửi lỗi (throw), runCheck() KHÔNG bật cooldown 60 phút → lần thử lại 5p sau vẫn gửi được
    let shouldFailChannel = true;
    const retriedAlerts: OpsAlertEvent[] = [];
    let retryNow = new Date("2026-11-24T16:00:00.000Z");
    const retryMod = await Test.createTestingModule({
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: { now: () => retryNow } },
        {
          provide: OPS_ALERT_CHANNEL_TOKEN,
          useValue: {
            async send(alert: OpsAlertEvent) {
              if (shouldFailChannel) {
                throw new Error("Telegram HTTP 502");
              }
              retriedAlerts.push(alert);
            },
          },
        },
        { provide: HTTP_ERROR_METRICS_PROVIDER_TOKEN, useValue: new InMemoryHttpErrorMetricsTracker() },
        {
          provide: BACKUP_TIMESTAMP_READER_TOKEN,
          useValue: { isEnabled: () => false, readLastSuccessEpochSeconds: async () => null },
        },
        {
          provide: DISK_USAGE_PROVIDER_TOKEN,
          useValue: { getDiskUsage: async () => ({ usedPercent: 90 }) },
        },
        OpsAlertJob,
      ],
    }).compile();
    const retryJob = retryMod.get(OpsAlertJob);

    // TECH-P1-04: Khi kênh gửi lỗi (throw), runCheck() bắt lỗi riêng từng cảnh báo (không ném làm rơi cảnh báo sau)
    // và KHÔNG bật cooldown 60 phút → lần thử lại 5p sau vẫn gửi được
    const failedRun = await retryJob.runCheck();
    expect(failedRun.triggered).toEqual(["DISK_USAGE_HIGH"]);
    expect(failedRun.sent).toHaveLength(0);
    expect(retriedAlerts).toHaveLength(0);

    // 5 phút sau kênh hồi phục → không bị cooldown chặn, gửi thành công ngay
    shouldFailChannel = false;
    retryNow = new Date(retryNow.getTime() + 5 * 60 * 1000);
    const recoveredRun = await retryJob.runCheck();
    expect(recoveredRun.sent.map((a) => a.code)).toEqual(["DISK_USAGE_HIGH"]);
    expect(recoveredRun.suppressed).toEqual([]);
    expect(retriedAlerts).toHaveLength(1);

    // DefaultOpsAlertChannel.send phải THROW khi Telegram API trả !res.ok
    const prevBot = process.env.OPS_ALERT_TELEGRAM_BOT_TOKEN;
    const prevChat = process.env.OPS_ALERT_TELEGRAM_CHAT_ID;
    const origFetch = globalThis.fetch;
    process.env.OPS_ALERT_TELEGRAM_BOT_TOKEN = "test-bot-token";
    process.env.OPS_ALERT_TELEGRAM_CHAT_ID = "123456";
    globalThis.fetch = (async () => new Response("bad gateway", { status: 502 })) as typeof fetch;
    try {
      const defaultChannel = new DefaultOpsAlertChannel();
      await expect(
        defaultChannel.send({
          code: "DISK_USAGE_HIGH",
          severity: "CRITICAL",
          metricValue: 90,
          threshold: 80,
          occurredAt: retryNow.toISOString(),
          message: "[OPS_ALERT] code=DISK_USAGE_HIGH used_pct=90 threshold_pct=80",
        }),
      ).rejects.toThrow(/HTTP 502/);
    } finally {
      globalThis.fetch = origFetch;
      if (prevBot === undefined) delete process.env.OPS_ALERT_TELEGRAM_BOT_TOKEN;
      else process.env.OPS_ALERT_TELEGRAM_BOT_TOKEN = prevBot;
      if (prevChat === undefined) delete process.env.OPS_ALERT_TELEGRAM_CHAT_ID;
      else process.env.OPS_ALERT_TELEGRAM_CHAT_ID = prevChat;
    }
  });

  it("S4-06 TOTP RFC 6238, phiên quản trị 8 giờ & AdminTotpGuard", async () => {
    // Kiểm chứng đúng test vector RFC 6238 Appendix B (SHA-1, T=59s => 94287082, 6 số cuối = 287082)
    expect(generateTotpCode(RFC6238_TEST_SECRET_BASE32, new Date(59 * 1000))).toBe("287082");

    const baseTime = new Date("2026-11-24T12:00:15.000Z"); // giữa bước 30s
    const codeAtT = generateTotpCode(RFC6238_TEST_SECRET_BASE32, baseTime);
    expect(codeAtT).toMatch(/^\d{6}$/);

    // Đúng thời điểm → hợp lệ
    expect(verifyTotpCode(RFC6238_TEST_SECRET_BASE32, codeAtT, baseTime)).toBe(true);

    // Sai mã / sai định dạng → false
    const wrongCode = codeAtT === "000000" ? "111111" : "000000";
    expect(verifyTotpCode(RFC6238_TEST_SECRET_BASE32, wrongCode, baseTime)).toBe(false);
    expect(verifyTotpCode(RFC6238_TEST_SECRET_BASE32, "12345", baseTime)).toBe(false);
    expect(verifyTotpCode(RFC6238_TEST_SECRET_BASE32, "abcdef", baseTime)).toBe(false);

    // Lệch ±1 bước (30s) vẫn hợp lệ
    expect(
      verifyTotpCode(
        RFC6238_TEST_SECRET_BASE32,
        codeAtT,
        new Date(baseTime.getTime() + 30 * 1000),
      ),
    ).toBe(true);
    expect(
      verifyTotpCode(
        RFC6238_TEST_SECRET_BASE32,
        codeAtT,
        new Date(baseTime.getTime() - 30 * 1000),
      ),
    ).toBe(true);

    // Lệch ±2 bước (60s) bị từ chối
    expect(
      verifyTotpCode(
        RFC6238_TEST_SECRET_BASE32,
        codeAtT,
        new Date(baseTime.getTime() + 60 * 1000),
      ),
    ).toBe(false);
    expect(
      verifyTotpCode(
        RFC6238_TEST_SECRET_BASE32,
        codeAtT,
        new Date(baseTime.getTime() - 60 * 1000),
      ),
    ).toBe(false);

    // Phiên quản trị 8 giờ
    const admin = await seedUser(db, { role: "ADMIN" });
    const otherAdmin = await seedUser(db, { role: "ADMIN" });
    const member = await seedUser(db, { role: "MEMBER" });

    const { token, expiresAt } = issueAdminSessionToken(
      RFC6238_TEST_SECRET_BASE32,
      admin.id,
      baseTime,
    );
    expect(expiresAt.getTime() - baseTime.getTime()).toBe(8 * 3600 * 1000);

    // Còn hạn ở +7h59m59s
    expect(
      verifyAdminSessionToken(
        RFC6238_TEST_SECRET_BASE32,
        token,
        admin.id,
        new Date(baseTime.getTime() + (8 * 3600 - 1) * 1000),
      ),
    ).toBe(true);
    // Sai userId bị từ chối
    expect(
      verifyAdminSessionToken(RFC6238_TEST_SECRET_BASE32, token, otherAdmin.id, baseTime),
    ).toBe(false);
    // Hết hạn ở +8h00m01s bị từ chối
    expect(
      verifyAdminSessionToken(
        RFC6238_TEST_SECRET_BASE32,
        token,
        admin.id,
        new Date(baseTime.getTime() + (8 * 3600 + 1) * 1000),
      ),
    ).toBe(false);
    // Sửa chữ ký bị từ chối
    expect(
      verifyAdminSessionToken(RFC6238_TEST_SECRET_BASE32, `${token}x`, admin.id, baseTime),
    ).toBe(false);

    // Kiểm tra AdminTotpGuard trên route NestJS thật
    const prevSecret = process.env.ADMIN_TOTP_SECRET;
    process.env.ADMIN_TOTP_SECRET = RFC6238_TEST_SECRET_BASE32;
    currentNow = baseTime;
    try {
      expect((await fetch(`${baseUrl}/admin-guard-probe/ping`)).status).toBe(401);
      expect(
        (
          await fetch(`${baseUrl}/admin-guard-probe/ping`, {
            headers: { "x-test-user-id": member.id, "x-admin-totp": codeAtT },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(`${baseUrl}/admin-guard-probe/ping`, {
            headers: { "x-test-user-id": admin.id },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(`${baseUrl}/admin-guard-probe/ping`, {
            headers: { "x-test-user-id": admin.id, "x-admin-totp": codeAtT },
          })
        ).status,
      ).toBe(200);
      expect(
        (
          await fetch(`${baseUrl}/admin-guard-probe/ping`, {
            headers: { "x-test-user-id": admin.id, "x-admin-session": token },
          })
        ).status,
      ).toBe(200);

      // Tua đồng hồ qua 8 giờ → phiên cũ bị 403
      currentNow = new Date(baseTime.getTime() + 8 * 3600 * 1000 + 5000);
      expect(
        (
          await fetch(`${baseUrl}/admin-guard-probe/ping`, {
            headers: { "x-test-user-id": admin.id, "x-admin-session": token },
          })
        ).status,
      ).toBe(403);

      // Production fail-closed: NODE_ENV=production mà thiếu ADMIN_TOTP_SECRET → trả false / 403!
      const prevNodeEnv = process.env.NODE_ENV;
      delete process.env.ADMIN_TOTP_SECRET;
      process.env.NODE_ENV = "production";
      try {
        expect(adminTotpService.verifyRequestHeaders(admin.id, {}, baseTime)).toBe(false);
        expect(adminTotpService.isEnabled()).toBe(true);
      } finally {
        if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = prevNodeEnv;
      }
    } finally {
      if (prevSecret === undefined) delete process.env.ADMIN_TOTP_SECRET;
      else process.env.ADMIN_TOTP_SECRET = prevSecret;
    }
  });

  it("Vòng sửa 1 — AdminReviewService (APPROVE trao thưởng Pioneer + đánh dấu mapRefresh + nuốt lỗi Push), AdminModerationController TOTP/no-store & rate-limit POST /analytics/events (60/phút/IP)", async () => {
    currentNow = new Date("2026-11-24T17:00:00.000Z");
    const author = await seedUser(db, { role: "MEMBER" });
    const admin = await seedUser(db, { role: "ADMIN" });

    // Tạo 1 truyện ở ô H3 trống hoàn toàn + story_bodies + story_locations_private + moderation_jobs + push_tokens
    const uniqueH3 = "87411c111ffffff";
    const storyRes = await db.query<{ id: string }>(
      `INSERT INTO stories (
         author_id, slug, title, category, origin_declaration, location_type,
         display_geog, unlock_radius_m, h3_res7, h3_res9,
         province_code, ward_display_name, place_label,
         hook_preview_content, word_count, reading_time_sec,
         status, created_at, updated_at
       )
       VALUES (
         $1::uuid, $2, 'Chuyện khai mở vùng đất mới', 'CULTURE_HISTORY', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK',
         ST_SetSRID(ST_MakePoint(105.8542, 21.0285), 4326)::geography, 100, $3, '89411c111ffffff',
         '01', 'Phường Hoàn Kiếm', 'Bờ hồ Hoàn Kiếm',
         'Đoạn đọc thử khai mở.', 300, 90,
         'PENDING_MODERATION', $4::timestamptz, $4::timestamptz
       )
       RETURNING id`,
      [author.id, `pioneer-review-${randomUUID().slice(0, 8)}`, uniqueH3, currentNow.toISOString()],
    );
    const storyId = storyRes.rows[0]?.id;
    if (!storyId) throw new Error("Failed to seed pending story");

    await db.query(
      `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, 'Toàn văn truyện khai mở.')`,
      [storyId],
    );
    await db.query(
      `INSERT INTO story_locations_private (story_id, raw_submitted_geog)
       VALUES ($1::uuid, ST_SetSRID(ST_MakePoint(105.8542, 21.0285), 4326)::geography)`,
      [storyId],
    );
    const jobRes = await db.query<{ id: string }>(
      `INSERT INTO moderation_jobs (story_id, job_status, created_at)
       VALUES ($1::uuid, 'QUEUED', $2::timestamptz)
       RETURNING id`,
      [storyId, currentNow.toISOString()],
    );
    const jobId = jobRes.rows[0]?.id;
    if (!jobId) throw new Error("Failed to seed moderation job");

    await db.query(
      `INSERT INTO push_tokens (user_id, token, platform) VALUES ($1::uuid, $2, 'IOS')`,
      [author.id, `ExponentPushToken[test-${randomUUID().slice(0, 8)}]`],
    );

    const prevSecret = process.env.ADMIN_TOTP_SECRET;
    process.env.ADMIN_TOTP_SECRET = RFC6238_TEST_SECRET_BASE32;
    try {
      // AdminModerationController thiếu TOTP → 403
      const noTotpQueue = await fetch(`${baseUrl}/admin/moderation/queue`, {
        headers: { "x-test-user-id": admin.id },
      });
      expect(noTotpQueue.status).toBe(403);
      expect(noTotpQueue.headers.get("cache-control")).toBe("private, no-store");

      // Duyệt APPROVE có TOTP hợp lệ → 201 (dù PushGateway throw lỗi!), thưởng +30 Đốm Lửa (40 -> 70)
      const totpCode = generateTotpCode(RFC6238_TEST_SECRET_BASE32, currentNow);
      const approveRes = await fetch(`${baseUrl}/admin/moderation/jobs/${jobId}/decision`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-user-id": admin.id,
          "x-admin-totp": totpCode,
        },
        body: JSON.stringify({ verdict: "APPROVE", note: "Đạt chuẩn nội dung." }),
      });
      expect(approveRes.status).toBe(201);
      expect(approveRes.headers.get("cache-control")).toBe("private, no-store");

      const walletRow = (
        await db.query<{ dom_lua_balance: number }>(
          `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
          [author.id],
        )
      ).rows[0];
      expect(walletRow?.dom_lua_balance).toBe(70);

      const pioneerRow = (
        await db.query<{ h3_res7: string }>(
          `SELECT h3_res7 FROM pioneer_rewards WHERE story_id = $1::uuid`,
          [storyId],
        )
      ).rows[0];
      expect(pioneerRow?.h3_res7).toBe(uniqueH3);
    } finally {
      if (prevSecret === undefined) delete process.env.ADMIN_TOTP_SECRET;
      else process.env.ADMIN_TOTP_SECRET = prevSecret;
    }

    // Rate-limit IP 60 batch/phút trên POST /analytics/events (tua đồng hồ 2 phút để có cửa sổ sạch)
    currentNow = new Date("2026-11-24T17:05:00.000Z");
    for (let i = 0; i < ANALYTICS_EVENTS_RATE_LIMIT.limit; i += 1) {
      const ok = await fetch(`${baseUrl}/analytics/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anon_id: "rl-guest",
          events: [{ event_name: "app_open", props: {} }],
        }),
      });
      expect(ok.status).toBe(200);
    }
    const overLimit = await fetch(`${baseUrl}/analytics/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anon_id: "rl-guest",
        events: [{ event_name: "app_open", props: {} }],
      }),
    });
    expect(overLimit.status).toBe(429);
    const overLimitBody = (await overLimit.json()) as { error: { code: string } };
    expect(overLimitBody.error.code).toBe("RATE_LIMITED");
  });
});
