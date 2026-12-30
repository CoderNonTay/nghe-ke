import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  ApplyReferralResponseSchema,
  BUSINESS_RULES,
  ClaimQuestResponseSchema,
  DailyQuestsResponseSchema,
  ErrorBodySchema,
  ReadingProgressResponseSchema,
  ShareEventResponseSchema,
  WalletBalanceSchema,
  WalletLedgerPageSchema,
} from "@nghe-ke/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../src/common/clock.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  SQL_EXECUTOR,
} from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { PioneerService } from "../src/modules/quests/pioneer.service.js";
import { QuestsController } from "../src/modules/quests/quests.controller.js";
import { QuestsService } from "../src/modules/quests/quests.service.js";
import { ReferralsService } from "../src/modules/quests/referrals.service.js";
import { ShareRewardController } from "../src/modules/quests/share-reward.controller.js";
import { ReadingProgressController } from "../src/modules/stories/reading-progress.controller.js";
import { ReadingProgressService } from "../src/modules/stories/reading-progress.service.js";
import { WalletController } from "../src/modules/wallet/wallet.controller.js";
import { WalletService } from "../src/modules/wallet/wallet.service.js";

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "xu_vang_balance",
  "ngoc_ke_balance",
  "ngoc_ke_pending",
  "xu_vang",
  "ngoc_ke",
  "vip_pass",
  "phone_hash",
  "phone_encrypted",
  "raw_submitted_geog",
  "full_body_content",
]);

function expectNoLeak(payload: unknown, forbiddenStrings: string[] = []): void {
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
  for (const forbidden of forbiddenStrings) {
    if (forbidden) {
      expect(serialized, `Rò rỉ giá trị cấm: ${forbidden}`).not.toContain(forbidden);
    }
  }
}

class FakeClock implements Clock {
  private current: Date;

  constructor(initialIso: string) {
    this.current = new Date(initialIso);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(iso: string): void {
    this.current = new Date(iso);
  }

  advanceSeconds(seconds: number): void {
    this.current = new Date(this.current.getTime() + seconds * 1000);
  }

  advanceMs(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    domLuaBalance?: number;
    phoneVerifiedAt?: string | null;
    createdAt?: string;
    isSystemAccount?: boolean;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    referralCode?: string;
  } = {},
): Promise<{ id: string; username: string; referralCode: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = `u_${short}`;
  const referralCode = (opts.referralCode ?? short).toUpperCase();
  const createdAt = opts.createdAt ?? "2026-11-24T08:00:00.000Z";
  const phoneVerifiedAt = opts.phoneVerifiedAt === undefined ? createdAt : opts.phoneVerifiedAt;

  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, status, is_system_account,
       phone_verified_at, referral_code, created_at
     ) VALUES (
       $1, $2, $3::varchar, $4::boolean,
       $5::timestamptz, $6, $7::timestamptz
     )
     RETURNING id`,
    [
      username,
      `Người kể ${short}`,
      opts.status ?? "ACTIVE",
      opts.isSystemAccount ?? false,
      phoneVerifiedAt,
      referralCode,
      createdAt,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng fixture.");

  await db.query(
    `INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, $2::int)`,
    [id, opts.domLuaBalance ?? 40],
  );
  return { id, username, referralCode };
}

async function seedStory(
  db: SqlExecutor,
  opts: {
    authorId: string;
    status?: "DRAFT" | "PENDING_MODERATION" | "PUBLISHED" | "REMOVED";
    h3Res7?: string;
    readingTimeSec?: number;
    publishedAt?: string | null;
  },
): Promise<{ id: string; h3Res7: string }> {
  const id = randomUUID();
  const short = id.replace(/-/g, "").slice(-10);
  const h3Res7 = opts.h3Res7 ?? `876543${short.slice(0, 9)}`;
  const status = opts.status ?? "PUBLISHED";
  const publishedAt =
    opts.publishedAt !== undefined
      ? opts.publishedAt
      : status === "PUBLISHED"
        ? "2026-11-24T01:00:00.000Z"
        : null;

  await db.query(
    `INSERT INTO stories (
       id, author_id, slug, title, category, origin_declaration,
       location_type, display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_display_name, place_label, hook_preview_content,
       word_count, reading_time_sec, status, published_at
     ) VALUES (
       $1::uuid, $2::uuid, $3, $4, 'CULTURE_HISTORY', 'ORAL_FOLKLORE',
       'PUBLIC_LANDMARK', ST_SetSRID(ST_MakePoint(108.2022, 16.0544), 4326)::geography, 100, $5, $6,
       '48', 'Phường Hải Châu', 'Bờ sông Hàn', 'Đoạn đọc thử mẫu cho câu chuyện địa phương.',
       300, $7::int, $8::varchar, $9::timestamptz
     )`,
    [
      id,
      opts.authorId,
      `chuyen-${short}`,
      `Chuyện ven sông ${short}`,
      h3Res7,
      `89${h3Res7.slice(2)}`,
      opts.readingTimeSec ?? 90,
      status,
      publishedAt,
    ],
  );

  return { id, h3Res7 };
}

describe("@nghe-ke/api — S3-03 Wallet, S3-04 Quests/Streak/Progress & S5-06 Referral/Pioneer/Share", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let clock: FakeClock;
  let app: INestApplication;
  let baseUrl: string;
  let walletService: WalletService;
  let questsService: QuestsService;
  let referralsService: ReferralsService;
  let pioneerService: PioneerService;

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    clock = new FakeClock("2026-11-24T08:00:00.000Z");

    const mod = await Test.createTestingModule({
      controllers: [
        WalletController,
        QuestsController,
        ShareRewardController,
        ReadingProgressController,
      ],
      providers: [
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: clock },
        { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
        WalletService,
        QuestsService,
        ReferralsService,
        PioneerService,
        ReadingProgressService,
      ],
    }).compile();

    walletService = mod.get(WalletService);
    questsService = mod.get(QuestsService);
    referralsService = mod.get(ReferralsService);
    pioneerService = mod.get(PioneerService);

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

  beforeEach(() => {
    clock.set("2026-11-24T08:00:00.000Z");
  });

  async function httpGet(path: string, userId?: string) {
    const headers: Record<string, string> = {};
    if (userId) headers["x-test-user-id"] = userId;
    const res = await fetch(`${baseUrl}${path}`, { headers });
    const json: unknown = await res.json();
    return { status: res.status, cacheControl: res.headers.get("cache-control"), json };
  }

  async function httpPost(
    path: string,
    options: { userId?: string; body?: unknown; idempotencyKey?: string } = {},
  ) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (options.userId) headers["x-test-user-id"] = options.userId;
    if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const json: unknown = await res.json();
    return { status: res.status, cacheControl: res.headers.get("cache-control"), json };
  }

  describe("S3-03 · WalletService, GET /wallet & GET /wallet/ledger", () => {
    it("GET /wallet & /wallet/ledger: yêu cầu đăng nhập, trả đúng Phase 1A, cô lập user A/B, phân trang cursor & ánh xạ INSUFFICIENT_BALANCE", async () => {
      expect((await httpGet("/wallet")).status).toBe(401);
      expect((await httpGet("/wallet/ledger")).status).toBe(401);

      const userA = await seedUser(db, { domLuaBalance: 0 });
      const userB = await seedUser(db, { domLuaBalance: 0 });

      // Cộng 400 vào ví rỗng qua WalletService.apply → bị chặn đúng ở BUSINESS_RULES.DOM_LUA_BALANCE_CAP (300)
      const cappedBalance = await db.transaction((tx) =>
        walletService.apply(tx, {
          userId: userA.id,
          currency: "DOM_LUA",
          delta: 400,
          txType: "ADMIN_ADJUST",
          refType: "TEST",
          refId: "cap-check",
          idempotencyKey: `test-cap:${userA.id}`,
        }),
      );
      expect(cappedBalance).toBe(BUSINESS_RULES.DOM_LUA_BALANCE_CAP);

      // Tạo thêm 4 bút toán cho A (gồm nhiều lệnh trong cùng giao dịch để kiểm tra khóa phụ id) và 2 bút toán cho B
      await db.transaction(async (tx) => {
        await walletService.apply(tx, {
          userId: userA.id,
          currency: "DOM_LUA",
          delta: -20,
          txType: "UNLOCK_SPEND",
          refType: "STORY",
          refId: randomUUID(),
          idempotencyKey: `test-a-1:${userA.id}`,
        });
        await walletService.apply(tx, {
          userId: userA.id,
          currency: "DOM_LUA",
          delta: -20,
          txType: "UNLOCK_SPEND",
          refType: "STORY",
          refId: randomUUID(),
          idempotencyKey: `test-a-2:${userA.id}`,
        });
        await walletService.apply(tx, {
          userId: userA.id,
          currency: "DOM_LUA",
          delta: 5,
          txType: "QUEST_REWARD",
          refType: "QUEST",
          refId: "DAILY_CHECKIN",
          idempotencyKey: `test-a-3:${userA.id}`,
        });
        await walletService.apply(tx, {
          userId: userB.id,
          currency: "DOM_LUA",
          delta: 40,
          txType: "WELCOME_BONUS",
          refType: "USER",
          refId: userB.id,
          idempotencyKey: `test-b-1:${userB.id}`,
        });
      });

      // Lỗi số dư âm phải ánh xạ WalletDbError("INSUFFICIENT_BALANCE") → AppError 402
      await expect(
        db.transaction((tx) =>
          walletService.apply(tx, {
            userId: userB.id,
            currency: "DOM_LUA",
            delta: -999,
            txType: "UNLOCK_SPEND",
            refType: "STORY",
            refId: randomUUID(),
            idempotencyKey: `test-b-overspend:${userB.id}`,
          }),
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof AppError &&
          err.code === "INSUFFICIENT_BALANCE" &&
          err.httpStatus === 402,
      );

      // GET /wallet của A: số dư 300 - 20 - 20 + 5 = 265, không lộ trường Phase 1B
      const walletRes = await httpGet("/wallet", userA.id);
      expect(walletRes.status).toBe(200);
      expect(walletRes.cacheControl).toBe("private, no-store");
      const walletParsed = WalletBalanceSchema.parse(walletRes.json);
      expect(walletParsed).toEqual({
        dom_lua_balance: 265,
        dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
      });
      expectNoLeak(walletRes.json);

      // Phân trang cursor trên GET /wallet/ledger của A (4 bút toán, limit=2 → 2 trang đủ 4 dòng, không lẫn của B)
      const p1Res = await httpGet("/wallet/ledger?limit=2", userA.id);
      expect(p1Res.status).toBe(200);
      const p1 = WalletLedgerPageSchema.parse(p1Res.json);
      expect(p1.items).toHaveLength(2);
      expect(p1.next_cursor).toBeTruthy();
      expectNoLeak(p1Res.json, [userB.id]);

      const p2Res = await httpGet(
        `/wallet/ledger?limit=2&cursor=${encodeURIComponent(p1.next_cursor ?? "")}`,
        userA.id,
      );
      expect(p2Res.status).toBe(200);
      const p2 = WalletLedgerPageSchema.parse(p2Res.json);
      expect(p2.items).toHaveLength(2);
      expect(p2.next_cursor).toBeNull();
      expectNoLeak(p2Res.json, [userB.id]);

      const allIds = [...p1.items, ...p2.items].map((i) => i.id);
      expect(new Set(allIds).size).toBe(4);

      // User B chỉ thấy đúng 1 bút toán của chính mình
      const bLedgerRes = await httpGet("/wallet/ledger", userB.id);
      expect(bLedgerRes.status).toBe(200);
      const bLedger = WalletLedgerPageSchema.parse(bLedgerRes.json);
      expect(bLedger.items).toHaveLength(1);
      expect(bLedger.items[0]?.tx_type).toBe("WELCOME_BONUS");
      expect(bLedger.items[0]?.delta_amount).toBe(40);
      expect(bLedger.next_cursor).toBeNull();

      // Cursor sai định dạng → 422
      const badCursor = await httpGet("/wallet/ledger?cursor=not-valid-base64", userA.id);
      expect(badCursor.status).toBe(422);
      expect(ErrorBodySchema.parse(badCursor.json).error.code).toBe("VALIDATION_FAILED");
    });
  });

  describe("S3-04 · Nhiệm vụ ngày, mốc 0h Việt Nam, chuỗi 7 ngày & trần ví", () => {
    it("GET /quests/daily chỉ hiện nhiệm vụ đang bật; DAILY_CHECKIN 1 lần/ngày; qua 17:00:00Z nhận tiếp", async () => {
      const user = await seedUser(db, { domLuaBalance: 40 });
      clock.set("2026-11-24T16:59:59.000Z"); // 23:59:59+07:00 ngày 2026-11-24

      const dailyRes = await httpGet("/quests/daily", user.id);
      expect(dailyRes.status).toBe(200);
      const daily = DailyQuestsResponseSchema.parse(dailyRes.json);
      expect(daily.date).toBe("2026-11-24");
      expect(daily.quests.some((q) => q.code === "REWARDED_AD")).toBe(false);
      const checkinRow = daily.quests.find((q) => q.code === "DAILY_CHECKIN");
      expect(checkinRow).toMatchObject({
        claimed_today: 0,
        eligible: true,
        completed: false,
      });
      expectNoLeak(dailyRes.json);

      // Thiếu Idempotency-Key → 400 IDEMPOTENCY_KEY_REQUIRED
      const noKeyRes = await httpPost("/quests/DAILY_CHECKIN/claim", { userId: user.id });
      expect(noKeyRes.status).toBe(400);
      expect(ErrorBodySchema.parse(noKeyRes.json).error.code).toBe("IDEMPOTENCY_KEY_REQUIRED");

      // Lần 1 ở 16:59:59Z → 200 OK
      const checkinKey = randomUUID();
      const claim1 = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: checkinKey,
      });
      expect(claim1.status).toBe(200);
      const c1 = ClaimQuestResponseSchema.parse(claim1.json);
      expect(c1.reward_granted).toBe(BUSINESS_RULES.QUEST_DAILY_CHECKIN_REWARD);
      expect(c1.capped).toBe(false);
      expect(c1.balance).toBe(45);
      expect(c1.streak).toEqual({
        current_streak: 1,
        target_streak: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
        last_checkin_date: "2026-11-24",
      });

      // Retry với CÙNG Idempotency-Key → trả lại đúng kết quả lần đầu (200 OK, KHÔNG báo 409 QUEST_ALREADY_CLAIMED, không cộng trùng)!
      const replaySameKey = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: checkinKey,
      });
      expect(replaySameKey.status).toBe(200);
      expect(replaySameKey.json).toEqual(claim1.json);
      expect((await walletService.getBalance(user.id)).dom_lua_balance).toBe(45);

      // Lần 2 cùng ngày VN với Idempotency-Key KHÁC → 409 QUEST_ALREADY_CLAIMED
      const claim2 = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(claim2.status).toBe(409);
      expect(ErrorBodySchema.parse(claim2.json).error.code).toBe("QUEST_ALREADY_CLAIMED");

      // User đã DELETED bị chặn 401 UNAUTHENTICATED ngay cả khi gọi trực tiếp service (chống ghi dữ liệu ma khi race với DELETE /me).
      const deletedUser = await seedUser(db, { domLuaBalance: 40, status: "DELETED" });
      await expect(
        questsService.claimQuest(deletedUser.id, "DAILY_CHECKIN", randomUUID()),
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof AppError && err.code === "UNAUTHENTICATED" && err.httpStatus === 401,
      );

      // Tua 1 giây sang 17:00:00Z = 00:00:00+07:00 ngày 2026-11-25 → nhận tiếp thành công, chuỗi lên 2
      clock.set("2026-11-24T17:00:00.000Z");
      const claimNextDay = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(claimNextDay.status).toBe(200);
      const cNext = ClaimQuestResponseSchema.parse(claimNextDay.json);
      expect(cNext.balance).toBe(50);
      expect(cNext.streak).toEqual({
        current_streak: 2,
        target_streak: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
        last_checkin_date: "2026-11-25",
      });
    });

    it("Chuỗi 7 ngày liên tiếp: ngày 7 nhận +25 STREAK_7_BONUS và reset về 0, ngày 8 lên 1, nghỉ 3 ngày reset về 1", async () => {
      const user = await seedUser(db, { domLuaBalance: 40 });

      for (let day = 1; day <= 6; day++) {
        clock.set(`2026-11-${String(day).padStart(2, "0")}T03:00:00.000Z`);
        const res = await httpPost("/quests/DAILY_CHECKIN/claim", {
          userId: user.id,
          idempotencyKey: randomUUID(),
        });
        expect(res.status).toBe(200);
        const parsed = ClaimQuestResponseSchema.parse(res.json);
        expect(parsed.streak?.current_streak).toBe(day);
        expect(parsed.bonus).toBeUndefined();
      }
      // Sau 6 ngày: 40 + 6*5 = 70
      expect(WalletBalanceSchema.parse((await httpGet("/wallet", user.id)).json).dom_lua_balance).toBe(
        70,
      );

      // Ngày 7: nhận +5 điểm danh + +25 STREAK_7_BONUS = 100, chuỗi reset về 0
      clock.set("2026-11-07T03:00:00.000Z");
      const day7Res = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(day7Res.status).toBe(200);
      const day7 = ClaimQuestResponseSchema.parse(day7Res.json);
      expect(day7.reward_granted).toBe(5);
      expect(day7.bonus).toEqual({
        code: "STREAK_7_BONUS",
        reward_granted: BUSINESS_RULES.QUEST_STREAK_7_REWARD,
        capped: false,
      });
      expect(day7.balance).toBe(100);
      expect(day7.streak).toEqual({
        current_streak: 0,
        target_streak: 7,
        last_checkin_date: "2026-11-07",
      });

      // Kiểm DB và GET /quests/daily đều xác nhận chuỗi đã reset về 0
      const dailyAfter7 = DailyQuestsResponseSchema.parse(
        (await httpGet("/quests/daily", user.id)).json,
      );
      expect(dailyAfter7.streak.current_streak).toBe(0);

      // Ngày 8 liên tiếp → chuỗi lên 1
      clock.set("2026-11-08T03:00:00.000Z");
      const day8Res = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(day8Res.status).toBe(200);
      const day8 = ClaimQuestResponseSchema.parse(day8Res.json);
      expect(day8.streak?.current_streak).toBe(1);
      expect(day8.bonus).toBeUndefined();

      // Ngày 9 liên tiếp → chuỗi lên 2
      clock.set("2026-11-09T03:00:00.000Z");
      const day9Res = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(ClaimQuestResponseSchema.parse(day9Res.json).streak?.current_streak).toBe(2);

      // Nghỉ 3 ngày (bỏ 10, 11, 12 → điểm danh ngày 13) → reset về 1
      clock.set("2026-11-13T03:00:00.000Z");
      const afterGapRes = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(afterGapRes.status).toBe(200);
      expect(ClaimQuestResponseSchema.parse(afterGapRes.json).streak?.current_streak).toBe(1);
    });

    it("Trần ví 298 + 5 → balance=300, reward_granted=2, capped=true; chặn điều kiện & STREAK_7_BONUS/REWARDED_AD", async () => {
      const user = await seedUser(db, { domLuaBalance: 298 });
      const author = await seedUser(db);
      const story = await seedStory(db, { authorId: author.id });

      // Nhận DAILY_CHECKIN khi ví đang 298 → trần 300, cộng thực tế 2, capped=true
      const cappedRes = await httpPost("/quests/DAILY_CHECKIN/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(cappedRes.status).toBe(200);
      const capped = ClaimQuestResponseSchema.parse(cappedRes.json);
      expect(capped.balance).toBe(BUSINESS_RULES.DOM_LUA_BALANCE_CAP);
      expect(capped.reward_granted).toBe(2);
      expect(capped.capped).toBe(true);

      const ledgerRes = await httpGet("/wallet/ledger", user.id);
      const ledger = WalletLedgerPageSchema.parse(ledgerRes.json);
      expect(ledger.items[0]?.delta_amount).toBe(2);
      expect(ledger.items[0]?.balance_after).toBe(300);

      // Chưa đọc xong → READ_COMPLETE trả 409 QUEST_NOT_ELIGIBLE
      const readNotEligible = await httpPost("/quests/READ_COMPLETE/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(readNotEligible.status).toBe(409);
      expect(ErrorBodySchema.parse(readNotEligible.json).error.code).toBe("QUEST_NOT_ELIGIBLE");

      // Gọi trực tiếp STREAK_7_BONUS và REWARDED_AD → 409 QUEST_NOT_ELIGIBLE
      const directStreak = await httpPost("/quests/STREAK_7_BONUS/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(directStreak.status).toBe(409);
      expect(ErrorBodySchema.parse(directStreak.json).error.code).toBe("QUEST_NOT_ELIGIBLE");

      const directAd = await httpPost("/quests/REWARDED_AD/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(directAd.status).toBe(409);
      expect(ErrorBodySchema.parse(directAd.json).error.code).toBe("QUEST_NOT_ELIGIBLE");

      // WALK_BY_SCAN: mở bằng DOM_LUA KHÔNG đạt điều kiện; mở bằng WALK_BY_POCKET trong ngày mới đạt
      const walker = await seedUser(db, { domLuaBalance: 40 });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20, $3::timestamptz)`,
        [walker.id, story.id, clock.now().toISOString()],
      );
      const walkDenied = await httpPost("/quests/WALK_BY_SCAN/claim", {
        userId: walker.id,
        idempotencyKey: randomUUID(),
      });
      expect(walkDenied.status).toBe(409);
      expect(ErrorBodySchema.parse(walkDenied.json).error.code).toBe("QUEST_NOT_ELIGIBLE");

      const story2 = await seedStory(db, { authorId: author.id });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
         VALUES ($1::uuid, $2::uuid, 'WALK_BY_POCKET', 0, $3::timestamptz)`,
        [walker.id, story2.id, clock.now().toISOString()],
      );
      const walkOk = await httpPost("/quests/WALK_BY_SCAN/claim", {
        userId: walker.id,
        idempotencyKey: randomUUID(),
      });
      expect(walkOk.status).toBe(200);
      expect(ClaimQuestResponseSchema.parse(walkOk.json)).toMatchObject({
        reward_granted: BUSINESS_RULES.QUEST_WALK_BY_SCAN_REWARD,
        capped: false,
        balance: 50,
      });
    });
  });

  describe("S3-04 · Tiến độ đọc chống khai khống (POST /stories/:id/progress)", () => {
    it("chặn chưa mở khóa (403), chặn khai khống 9999s còn 30s, chặn tốc độ thời gian thật, chỉ tăng bộ đếm 1 lần, tác giả tự đọc không tăng", async () => {
      const author = await seedUser(db, { domLuaBalance: 40 });
      const reader = await seedUser(db, { domLuaBalance: 40 });
      const story = await seedStory(db, { authorId: author.id, readingTimeSec: 90 });
      const draftStory = await seedStory(db, {
        authorId: author.id,
        status: "PENDING_MODERATION",
      });

      // Truyện chưa PUBLISHED → 404 NOT_FOUND
      const notPub = await httpPost(`/stories/${draftStory.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 50, dwell_seconds: 10 },
      });
      expect(notPub.status).toBe(404);
      expect(ErrorBodySchema.parse(notPub.json).error.code).toBe("NOT_FOUND");

      // Chưa mở khóa → 403 STORY_LOCKED
      const locked = await httpPost(`/stories/${story.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 50, dwell_seconds: 10 },
      });
      expect(locked.status).toBe(403);
      expect(ErrorBodySchema.parse(locked.json).error.code).toBe("STORY_LOCKED");

      // Tác giả tự đọc → completed=false, không tạo dòng reading_progress, không tăng complete_read_count
      const selfRead = await httpPost(`/stories/${story.id}/progress`, {
        userId: author.id,
        body: { max_scroll_pct: 100, dwell_seconds: 120 },
      });
      expect(selfRead.status).toBe(200);
      expect(ReadingProgressResponseSchema.parse(selfRead.json)).toEqual({ completed: false });
      const authorRows = await db.query(
        `SELECT 1 FROM reading_progress WHERE user_id = $1::uuid AND story_id = $2::uuid`,
        [author.id, story.id],
      );
      expect(authorRows.rows).toHaveLength(0);

      // Mở khóa cho reader
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20, $3::timestamptz)`,
        [reader.id, story.id, clock.now().toISOString()],
      );

      // Lần 1: gửi khống 9999s → bị chặn còn 30s, chưa hoàn tất
      const p1 = await httpPost(`/stories/${story.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 50, dwell_seconds: 9999 },
      });
      expect(p1.status).toBe(200);
      expect(ReadingProgressResponseSchema.parse(p1.json)).toEqual({ completed: false });
      const row1 = await db.query<{ dwell_seconds: number; completed_at: string | null }>(
        `SELECT dwell_seconds, completed_at FROM reading_progress WHERE user_id = $1::uuid AND story_id = $2::uuid`,
        [reader.id, story.id],
      );
      expect(row1.rows[0]?.dwell_seconds).toBe(30);
      expect(row1.rows[0]?.completed_at).toBeNull();

      // Lần 2: sau đúng 1 giây lại gửi khống 9999s + scroll 96% → bị chặn còn 30 + 1 + 5 = 36s (< 60s)
      clock.advanceSeconds(1);
      const p2 = await httpPost(`/stories/${story.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 96, dwell_seconds: 9999 },
      });
      expect(p2.status).toBe(200);
      expect(ReadingProgressResponseSchema.parse(p2.json)).toEqual({ completed: false });
      const row2 = await db.query<{ dwell_seconds: number; completed_at: string | null }>(
        `SELECT dwell_seconds, completed_at FROM reading_progress WHERE user_id = $1::uuid AND story_id = $2::uuid`,
        [reader.id, story.id],
      );
      expect(row2.rows[0]?.dwell_seconds).toBe(36);
      expect(row2.rows[0]?.completed_at).toBeNull();

      // Lần 3: tua đồng hồ thêm 60 giây + scroll 96% → hoàn tất, complete_read_count = 1
      clock.advanceSeconds(60);
      const p3 = await httpPost(`/stories/${story.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 96, dwell_seconds: 96 },
      });
      expect(p3.status).toBe(200);
      expect(ReadingProgressResponseSchema.parse(p3.json)).toEqual({ completed: true });

      const count1 = await db.query<{ complete_read_count: number }>(
        `SELECT complete_read_count FROM stories WHERE id = $1::uuid`,
        [story.id],
      );
      expect(count1.rows[0]?.complete_read_count).toBe(1);

      // Lần 4: gọi lại không tăng complete_read_count thành 2
      clock.advanceSeconds(30);
      const p4 = await httpPost(`/stories/${story.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 100, dwell_seconds: 150 },
      });
      expect(p4.status).toBe(200);
      expect(ReadingProgressResponseSchema.parse(p4.json)).toEqual({ completed: true });

      const count2 = await db.query<{ complete_read_count: number }>(
        `SELECT complete_read_count FROM stories WHERE id = $1::uuid`,
        [story.id],
      );
      expect(count2.rows[0]?.complete_read_count).toBe(1);

      // Giờ reader đã đủ điều kiện nhận nhiệm vụ READ_COMPLETE hôm nay (daily_limit = 2).
      // Kiểm chứng retry cùng Idempotency-Key không sinh thêm seq=2 hay cộng thưởng 2 lần!
      const readClaimKey1 = randomUUID();
      const readClaim = await httpPost("/quests/READ_COMPLETE/claim", {
        userId: reader.id,
        idempotencyKey: readClaimKey1,
      });
      expect(readClaim.status).toBe(200);
      expect(ClaimQuestResponseSchema.parse(readClaim.json)).toMatchObject({
        reward_granted: BUSINESS_RULES.QUEST_READ_COMPLETE_REWARD,
        balance: 45,
      });

      const readClaimReplay = await httpPost("/quests/READ_COMPLETE/claim", {
        userId: reader.id,
        idempotencyKey: readClaimKey1,
      });
      expect(readClaimReplay.status).toBe(200);
      expect(readClaimReplay.json).toEqual(readClaim.json);
      expect((await walletService.getBalance(reader.id)).dom_lua_balance).toBe(45);
      const claimRowsAfterReplay = await db.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt FROM user_quest_claims WHERE user_id = $1::uuid AND quest_code = 'READ_COMPLETE'`,
        [reader.id],
      );
      expect(claimRowsAfterReplay.rows[0]?.cnt).toBe(1);

      // Bắn 6 request liên tiếp trong 50ms (mỗi request cách nhau 10ms) khai khống 9999s → dwell_seconds KHÔNG vượt 30s và completed === false!
      const burstReader = await seedUser(db, { domLuaBalance: 40 });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20, $3::timestamptz)`,
        [burstReader.id, story.id, clock.now().toISOString()],
      );
      for (let i = 0; i < 6; i += 1) {
        if (i > 0) clock.advanceMs(10);
        const burstRes = await httpPost(`/stories/${story.id}/progress`, {
          userId: burstReader.id,
          body: { max_scroll_pct: 100, dwell_seconds: 9999 },
        });
        expect(burstRes.status).toBe(200);
        expect(ReadingProgressResponseSchema.parse(burstRes.json)).toEqual({ completed: false });
      }
      const burstRow = await db.query<{ dwell_seconds: number; completed_at: string | null }>(
        `SELECT dwell_seconds, completed_at FROM reading_progress WHERE user_id = $1::uuid AND story_id = $2::uuid`,
        [burstReader.id, story.id],
      );
      expect(burstRow.rows[0]?.dwell_seconds).toBeLessThanOrEqual(30);
      expect(burstRow.rows[0]?.completed_at).toBeNull();

      // Truyện dài (reading_time_sec = 300 → ngưỡng ceil(0.4 * 300) = 120s): 65s chưa đủ, 120s mới hoàn tất
      const longStory = await seedStory(db, { authorId: author.id, readingTimeSec: 300 });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20, $3::timestamptz)`,
        [reader.id, longStory.id, clock.now().toISOString()],
      );
      await httpPost(`/stories/${longStory.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 98, dwell_seconds: 30 },
      });
      clock.advanceSeconds(35);
      const stillReading = await httpPost(`/stories/${longStory.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 98, dwell_seconds: 65 },
      });
      expect(ReadingProgressResponseSchema.parse(stillReading.json)).toEqual({ completed: false });

      clock.advanceSeconds(60);
      const longDone = await httpPost(`/stories/${longStory.id}/progress`, {
        userId: reader.id,
        body: { max_scroll_pct: 98, dwell_seconds: 125 },
      });
      expect(ReadingProgressResponseSchema.parse(longDone.json)).toEqual({ completed: true });
    });
  });

  describe("S5-06 · Chia sẻ thẻ truyện (POST /stories/:id/share-event) & SHARE_CARD", () => {
    it("ghi nhận sự kiện share_card_created (đúng ALLOWED_ANALYTICS_EVENTS) không tọa độ và mở khóa nhận nhiệm vụ SHARE_CARD", async () => {
      const author = await seedUser(db);
      const user = await seedUser(db, { domLuaBalance: 40 });
      const story = await seedStory(db, { authorId: author.id });
      const unpublished = await seedStory(db, { authorId: author.id, status: "DRAFT" });

      expect((await httpPost(`/stories/${story.id}/share-event`)).status).toBe(401);
      expect(
        (await httpPost(`/stories/${unpublished.id}/share-event`, { userId: user.id })).status,
      ).toBe(404);

      // Trước khi chia sẻ → SHARE_CARD trả 409 QUEST_NOT_ELIGIBLE
      const beforeShare = await httpPost("/quests/SHARE_CARD/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(beforeShare.status).toBe(409);
      expect(ErrorBodySchema.parse(beforeShare.json).error.code).toBe("QUEST_NOT_ELIGIBLE");

      // Gọi share-event → 200 { ok: true }
      const shareRes = await httpPost(`/stories/${story.id}/share-event`, { userId: user.id });
      expect(shareRes.status).toBe(200);
      expect(ShareEventResponseSchema.parse(shareRes.json)).toEqual({ ok: true });

      const evRows = await db.query<{ event_name: string; props: Record<string, unknown> }>(
        `SELECT event_name, props
           FROM analytics_events
          WHERE user_id = $1::uuid
            AND event_name = 'share_card_created'`,
        [user.id],
      );
      expect(evRows.rows).toHaveLength(1);
      expect(evRows.rows[0]?.props).toEqual({
        story_id: story.id,
        province_code: "48",
        stage: "sheet_opened",
      });

      // Kiểm GET /quests/daily báo SHARE_CARD đã eligible rồi claim thành công (+5)
      const daily = DailyQuestsResponseSchema.parse(
        (await httpGet("/quests/daily", user.id)).json,
      );
      expect(daily.quests.find((q) => q.code === "SHARE_CARD")?.eligible).toBe(true);

      const claimShare = await httpPost("/quests/SHARE_CARD/claim", {
        userId: user.id,
        idempotencyKey: randomUUID(),
      });
      expect(claimShare.status).toBe(200);
      expect(ClaimQuestResponseSchema.parse(claimShare.json)).toMatchObject({
        reward_granted: BUSINESS_RULES.QUEST_SHARE_CARD_REWARD,
        balance: 45,
      });
    });
  });

  describe("S5-06 · Thưởng mời bạn (ReferralsService & POST /me/referral/apply)", () => {
    it("chỉ thưởng sau khi xác thực SĐT + mở truyện đầu tiên; trần 10 lượt/tháng VN; chặn quá 7 ngày / tự nhập / vòng tròn", async () => {
      clock.set("2026-11-10T08:00:00.000Z");
      const author = await seedUser(db);
      const story = await seedStory(db, { authorId: author.id });

      const inviter = await seedUser(db, {
        domLuaBalance: 0,
        createdAt: "2026-11-01T00:00:00.000Z",
      });
      const invitee = await seedUser(db, {
        domLuaBalance: 40,
        phoneVerifiedAt: null,
        createdAt: "2026-11-08T00:00:00.000Z",
      });

      // Áp mã thành công (không phân biệt chữ hoa/thường)
      const applyRes = await httpPost("/me/referral/apply", {
        userId: invitee.id,
        body: { referral_code: inviter.referralCode.toLowerCase() },
      });
      expect(applyRes.status).toBe(200);
      expect(ApplyReferralResponseSchema.parse(applyRes.json)).toEqual({ ok: true });

      // Nhập lại lần 2 → 422
      const applyAgain = await httpPost("/me/referral/apply", {
        userId: invitee.id,
        body: { referral_code: inviter.referralCode },
      });
      expect(applyAgain.status).toBe(422);

      // Mở khóa truyện khi chưa xác thực SĐT → tryGrantReferralReward chưa thưởng ai
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
         VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20)`,
        [invitee.id, story.id],
      );
      const beforeVerify = await db.transaction((tx) =>
        referralsService.tryGrantReferralReward(tx, invitee.id),
      );
      expect(beforeVerify).toEqual({
        rewarded: false,
        inviteeRewarded: false,
        inviterRewarded: false,
      });

      // Xác thực SĐT xong gọi lại → cả hai nhận +40 Đốm Lửa
      await db.query(
        `UPDATE users SET phone_verified_at = $2::timestamptz WHERE id = $1::uuid`,
        [invitee.id, clock.now().toISOString()],
      );
      const afterVerify = await db.transaction((tx) =>
        referralsService.tryGrantReferralReward(tx, invitee.id),
      );
      expect(afterVerify).toEqual({
        rewarded: true,
        inviteeRewarded: true,
        inviterRewarded: true,
      });

      expect((await walletService.getBalance(invitee.id)).dom_lua_balance).toBe(
        40 + BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA,
      );
      expect((await walletService.getBalance(inviter.id)).dom_lua_balance).toBe(
        BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA,
      );

      // Gọi lại lần 2 không thưởng thêm
      const duplicateTry = await db.transaction((tx) =>
        referralsService.tryGrantReferralReward(tx, invitee.id),
      );
      expect(duplicateTry.rewarded).toBe(false);

      // Thử trần 10 lượt/tháng VN: tạo thêm 9 người được mời (tổng 10 người trong tháng 11)
      const capInviter = await seedUser(db, {
        domLuaBalance: 0,
        createdAt: "2026-11-01T00:00:00.000Z",
      });
      for (let i = 1; i <= BUSINESS_RULES.REFERRAL_MONTHLY_INVITE_LIMIT; i++) {
        // Giữ số dư người mời dưới trần 300 để kiểm đếm chính xác trần lượt mời tháng (không phải trần ví)
        if (i === 6) {
          await db.transaction((tx) =>
            walletService.apply(tx, {
              userId: capInviter.id,
              currency: "DOM_LUA",
              delta: -200,
              txType: "UNLOCK_SPEND",
              refType: "STORY",
              refId: randomUUID(),
              idempotencyKey: `spend-cap-test:${capInviter.id}:${i}`,
            }),
          );
        }
        const friend = await seedUser(db, {
          domLuaBalance: 40,
          createdAt: "2026-11-09T00:00:00.000Z",
          phoneVerifiedAt: "2026-11-09T01:00:00.000Z",
        });
        expect(
          (
            await httpPost("/me/referral/apply", {
              userId: friend.id,
              body: { referral_code: capInviter.referralCode },
            })
          ).status,
        ).toBe(200);
        await db.query(
          `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
           VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0)`,
          [friend.id, story.id],
        );
        const res = await db.transaction((tx) =>
          referralsService.tryGrantReferralReward(tx, friend.id),
        );
        expect(res).toEqual({ rewarded: true, inviteeRewarded: true, inviterRewarded: true });
      }

      const inviterBalAfter10 = (await walletService.getBalance(capInviter.id)).dom_lua_balance;
      expect(inviterBalAfter10).toBe(200); // 10*40 - 200 = 200 (< 300 cap)

      // Người thứ 11 trong cùng tháng 11 VN → chỉ invitee nhận +40, inviter KHÔNG nhận thêm
      const friend11 = await seedUser(db, {
        domLuaBalance: 40,
        createdAt: "2026-11-10T00:00:00.000Z",
        phoneVerifiedAt: "2026-11-10T01:00:00.000Z",
      });
      await httpPost("/me/referral/apply", {
        userId: friend11.id,
        body: { referral_code: capInviter.referralCode },
      });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
         VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0)`,
        [friend11.id, story.id],
      );
      const res11 = await db.transaction((tx) =>
        referralsService.tryGrantReferralReward(tx, friend11.id),
      );
      expect(res11).toEqual({ rewarded: true, inviteeRewarded: true, inviterRewarded: false });
      expect((await walletService.getBalance(friend11.id)).dom_lua_balance).toBe(80);
      expect((await walletService.getBalance(capInviter.id)).dom_lua_balance).toBe(
        inviterBalAfter10,
      );

      // Sang đầu tháng 12 giờ VN (2026-11-30T17:00:00Z) → người mời nhận thưởng lại bình thường
      clock.set("2026-11-30T17:00:00.000Z");
      const friend12 = await seedUser(db, {
        domLuaBalance: 40,
        createdAt: "2026-11-30T12:00:00.000Z",
        phoneVerifiedAt: "2026-11-30T12:05:00.000Z",
      });
      await httpPost("/me/referral/apply", {
        userId: friend12.id,
        body: { referral_code: capInviter.referralCode },
      });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
         VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0)`,
        [friend12.id, story.id],
      );
      const res12 = await db.transaction((tx) =>
        referralsService.tryGrantReferralReward(tx, friend12.id),
      );
      expect(res12).toEqual({ rewarded: true, inviteeRewarded: true, inviterRewarded: true });
      expect((await walletService.getBalance(capInviter.id)).dom_lua_balance).toBe(
        inviterBalAfter10 + BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA,
      );

      // Các ca từ chối 422: quá 7 ngày / tự nhập mã / vòng tròn A↔B
      clock.set("2026-11-20T08:00:00.000Z");
      const oldUser = await seedUser(db, { createdAt: "2026-11-10T00:00:00.000Z" });
      const expiredRes = await httpPost("/me/referral/apply", {
        userId: oldUser.id,
        body: { referral_code: inviter.referralCode },
      });
      expect(expiredRes.status).toBe(422);
      expect(ErrorBodySchema.parse(expiredRes.json).error.code).toBe("VALIDATION_FAILED");

      const selfUser = await seedUser(db, { createdAt: "2026-11-19T00:00:00.000Z" });
      const selfRes = await httpPost("/me/referral/apply", {
        userId: selfUser.id,
        body: { referral_code: selfUser.referralCode },
      });
      expect(selfRes.status).toBe(422);
      expect(ErrorBodySchema.parse(selfRes.json).error.code).toBe("VALIDATION_FAILED");

      const userA = await seedUser(db, { createdAt: "2026-11-19T00:00:00.000Z" });
      const userB = await seedUser(db, { createdAt: "2026-11-19T00:00:00.000Z" });
      expect(
        (
          await httpPost("/me/referral/apply", {
            userId: userB.id,
            body: { referral_code: userA.referralCode },
          })
        ).status,
      ).toBe(200);
      // A cố nhập ngược mã của B → vòng tròn 2 người bị chặn 422
      const circularRes = await httpPost("/me/referral/apply", {
        userId: userA.id,
        body: { referral_code: userB.referralCode },
      });
      expect(circularRes.status).toBe(422);
      expect(ErrorBodySchema.parse(circularRes.json).error.code).toBe("VALIDATION_FAILED");

      // Vòng tròn 3 người A → B → C → A cũng phải bị chặn 422 VALIDATION_FAILED
      const userC = await seedUser(db, { createdAt: "2026-11-19T00:00:00.000Z" });
      expect(
        (
          await httpPost("/me/referral/apply", {
            userId: userC.id,
            body: { referral_code: userB.referralCode },
          })
        ).status,
      ).toBe(200);
      const tripleCycleRes = await httpPost("/me/referral/apply", {
        userId: userA.id,
        body: { referral_code: userC.referralCode },
      });
      expect(tripleCycleRes.status).toBe(422);
      expect(ErrorBodySchema.parse(tripleCycleRes.json).error.code).toBe("VALIDATION_FAILED");
    });
  });

  describe("S5-06 · Thưởng Người Khai Mở (PioneerService)", () => {
    it("ô trống + tác giả thường → +30; duyệt lại → không thưởng; ô có truyện mồi → không thưởng; tài khoản hệ thống → không thưởng", async () => {
      const normalAuthor = await seedUser(db, { domLuaBalance: 40, isSystemAccount: false });
      const secondAuthor = await seedUser(db, { domLuaBalance: 40, isSystemAccount: false });
      const systemAuthor = await seedUser(db, { domLuaBalance: 40, isSystemAccount: true });

      // 1. Ô trống + tác giả thường → được +30 Đốm Lửa
      const emptyCell = "87654321aaaaaaa";
      const firstStory = await seedStory(db, {
        authorId: normalAuthor.id,
        status: "PUBLISHED",
        h3Res7: emptyCell,
      });
      const r1 = await db.transaction((tx) =>
        pioneerService.tryGrantPioneerReward(tx, firstStory.id),
      );
      expect(r1).toEqual({
        granted: true,
        h3Res7: emptyCell,
        userId: normalAuthor.id,
        balanceAfter: 40 + BUSINESS_RULES.PIONEER_REWARD_DOM_LUA,
      });

      // 2. Duyệt lại cùng truyện → KHÔNG thưởng lần 2
      const r1Again = await db.transaction((tx) =>
        pioneerService.tryGrantPioneerReward(tx, firstStory.id),
      );
      expect(r1Again).toEqual({ granted: false });
      expect((await walletService.getBalance(normalAuthor.id)).dom_lua_balance).toBe(
        40 + BUSINESS_RULES.PIONEER_REWARD_DOM_LUA,
      );

      // 3. Ô đã có truyện mồi (PUBLISHED, không qua bước duyệt nên chưa có dòng pioneer_rewards) → KHÔNG thưởng
      const seededCell = "87654321bbbbbbb";
      await seedStory(db, {
        authorId: systemAuthor.id,
        status: "PUBLISHED",
        h3Res7: seededCell,
      });
      const userStoryInSeededCell = await seedStory(db, {
        authorId: secondAuthor.id,
        status: "PUBLISHED",
        h3Res7: seededCell,
      });
      const rSeeded = await db.transaction((tx) =>
        pioneerService.tryGrantPioneerReward(tx, userStoryInSeededCell.id),
      );
      expect(rSeeded).toEqual({ granted: false });
      expect((await walletService.getBalance(secondAuthor.id)).dom_lua_balance).toBe(40);

      // 4. Tài khoản hệ thống (is_system_account = true) ở ô trống → KHÔNG thưởng
      const systemCell = "87654321ccccccc";
      const systemStory = await seedStory(db, {
        authorId: systemAuthor.id,
        status: "PUBLISHED",
        h3Res7: systemCell,
      });
      const rSystem = await db.transaction((tx) =>
        pioneerService.tryGrantPioneerReward(tx, systemStory.id),
      );
      expect(rSystem).toEqual({ granted: false });
      expect((await walletService.getBalance(systemAuthor.id)).dom_lua_balance).toBe(40);

      // 5. Bài đang PENDING_MODERATION ở ô trống → KHÔNG thưởng và không chiếm suất pioneer_rewards!
      const pendingCell = "87654321ddddddd";
      const pendingStory = await seedStory(db, {
        authorId: secondAuthor.id,
        status: "PENDING_MODERATION",
        h3Res7: pendingCell,
      });
      const rPending = await db.transaction((tx) =>
        pioneerService.tryGrantPioneerReward(tx, pendingStory.id),
      );
      expect(rPending).toEqual({ granted: false });
      expect((await walletService.getBalance(secondAuthor.id)).dom_lua_balance).toBe(40);
      const pendingPioneerRows = await db.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt FROM pioneer_rewards WHERE h3_res7 = $1`,
        [pendingCell],
      );
      expect(pendingPioneerRows.rows[0]?.cnt).toBe(0);
    });
  });
});
