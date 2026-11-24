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
  AppError,
  BUSINESS_RULES,
  ErrorBodySchema,
  PocketClaimResponseSchema,
  PocketIdsResponseSchema,
  PocketPageSchema,
  RemoteUnlockResponseSchema,
  ScanNearbyResponseSchema,
  type StoryStatus,
  UnlockResultSchema,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule, UnlockModule } from "../src/app.module.js";
import type { Clock } from "../src/common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { ReferralsService } from "../src/modules/quests/referrals.service.js";
import { StoryWriteService } from "../src/modules/stories/story-write.service.js";
import { GpsUnlockService } from "../src/modules/unlock/gps-unlock.service.js";
import {
  evaluateVelocity,
  LocationTrustService,
  lockUserWallet,
} from "../src/modules/unlock/location-trust.service.js";
import { PocketController } from "../src/modules/unlock/pocket.controller.js";
import { PocketService } from "../src/modules/unlock/pocket.service.js";
import { RemoteUnlockService } from "../src/modules/unlock/remote-unlock.service.js";
import { ScanService } from "../src/modules/unlock/scan.service.js";
import { StoryBodyReader } from "../src/modules/unlock/story-body.reader.js";
import { UnlockController } from "../src/modules/unlock/unlock.controller.js";
import { WalletService } from "../src/modules/wallet/wallet.service.js";

const AFTER_CUT_SENTINEL = "@@TOAN-VAN-SAU-MO-KHOA@@";

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "raw_submitted_geog",
  "full_body_content",
  "editor_telemetry",
  "author_location_note",
  "phone",
  "phone_hash",
  "phone_encrypted",
  "h3_res7",
  "h3_res9",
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
      for (const [key, value] of Object.entries(
        node as Record<string, unknown>,
      )) {
        if (FORBIDDEN_RESPONSE_KEYS.has(key)) {
          throw new Error(
            `Phát hiện khóa nhạy cảm / Phase 1B bị rò rỉ tại ${path}.${key}`,
          );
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

function makeFullStoryBody(tag: string): string {
  const opening =
    "Sáng sớm bên mặt hồ mờ sương, tiếng rao hàng rong vang nhẹ qua những tán cây cổ thụ phủ bóng dọc con đường lát đá quen thuộc từ nhiều thế hệ trước.";
  const middle =
    "Người bán trà đầu phố vẫn nhớ như in buổi chiều mưa rào năm ấy khi chiếc chuông đồng nhỏ dưới mái hiên cũ ngân lên giữa khu chợ ven sông yên ả.";
  const tail = `Khi màn đêm buông xuống khu phố cổ, lời kể của cụ già giữ đình mới hé lộ trọn vẹn kỷ niệm năm xưa mang dấu ấn ${tag} ${AFTER_CUT_SENTINEL}.`;
  return [
    Array.from({ length: 4 }, () => opening).join(" "),
    Array.from({ length: 6 }, () => middle).join(" "),
    Array.from({ length: 3 }, () => tail).join(" "),
  ].join("\n\n");
}

/** Dịch vĩ độ về phía Bắc một khoảng `meters` (tại vĩ độ Việt Nam, 1 độ vĩ tuyến ≈ 110.720 m). */
function offsetNorthLat(baseLat: number, meters: number): number {
  return Number((baseLat + meters / 110_720).toFixed(7));
}

class MutableFakeClock implements Clock {
  constructor(public current: Date) {}
  now(): Date {
    return new Date(this.current.getTime());
  }
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    balance?: number;
    role?: "MEMBER" | "MODERATOR" | "ADMIN";
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    displayName?: string;
    phoneHash?: string | null;
  } = {},
): Promise<{ id: string; username: string; displayName: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 12);
  const username = `unlock_u_${short}`;
  const displayName = opts.displayName ?? `Người kể ${short}`;
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, role, status, referral_code,
       phone_hash, phone_verified_at, age_confirmed_at
     ) VALUES ($1, $2, $3, $4, $5, $6, now(), now())
     RETURNING id`,
    [
      username,
      displayName,
      opts.role ?? "MEMBER",
      opts.status ?? "ACTIVE",
      short.toUpperCase(),
      opts.phoneHash ?? null,
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng fixture.");
  await db.query(
    `INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, $2::int)`,
    [id, opts.balance ?? BUSINESS_RULES.WELCOME_BONUS_DOM_LUA],
  );
  return { id, username, displayName };
}

describe("@nghe-ke/api — S3-02 (GPS/Scan/Pocket-Claim/Anti-Spoof), S3-03 (Remote Unlock), S3-05 (Pocket API)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let fakeClock: MutableFakeClock;
  let storySeeder: StoryWriteService;
  let seedClock: MutableFakeClock;
  let seedCounter = 0;

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    fakeClock = new MutableFakeClock(new Date("2026-11-24T08:00:00.000Z"));
    seedClock = new MutableFakeClock(new Date("2026-01-01T00:00:00.000Z"));
    storySeeder = new StoryWriteService(db, seedClock);

    const unlockControllers: unknown[] =
      Reflect.getMetadata("controllers", UnlockModule) ?? [];
    const alreadyWired =
      unlockControllers.includes(UnlockController) &&
      unlockControllers.includes(PocketController);

    const mod = await Test.createTestingModule(
      alreadyWired
        ? { imports: [AppModule] }
        : {
            imports: [AppModule],
            controllers: [UnlockController, PocketController],
            providers: [
              WalletService,
              ReferralsService,
              StoryBodyReader,
              LocationTrustService,
              ScanService,
              GpsUnlockService,
              RemoteUnlockService,
              PocketService,
            ],
          },
    )
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue(fakeClock)
      .compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  }, 90_000);

  beforeEach(() => {
    fakeClock.current = new Date("2026-11-24T08:00:00.000Z");
  });

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  /**
   * Tạo fixture truyện đi qua `StoryWriteService` chính thức (không ghi thẳng bảng nhạy cảm)
   * rồi cập nhật tọa độ hiển thị, bán kính, trạng thái để kiểm tra chính xác các ca biên PostGIS.
   */
  async function seedStory(opts: {
    authorId: string;
    title?: string;
    displayLat: number;
    displayLng: number;
    rawLat?: number;
    rawLng?: number;
    unlockRadiusM?: number;
    provinceCode?: string;
    wardDisplayName?: string;
    placeLabel?: string;
    status?: StoryStatus;
    isPremium?: boolean;
    priceDomLua?: number;
  }): Promise<{
    id: string;
    displayLat: number;
    displayLng: number;
    rawLat: number;
    rawLng: number;
    unlockRadiusM: number;
  }> {
    seedCounter += 1;
    // Mỗi 2 truyện tiến đồng hồ seeder 1 ngày để không chạm hạn mức đăng 3 bài/ngày của StoryWriteService.
    seedClock.current = new Date(
      Date.UTC(2026, 0, 1 + Math.floor(seedCounter / 2), 1, seedCounter % 60),
    );

    const rawLat = opts.rawLat ?? Number((opts.displayLat + 0.000731).toFixed(6));
    const rawLng = opts.rawLng ?? Number((opts.displayLng + 0.000619).toFixed(6));
    const storyId = randomUUID();
    const short = storyId.replace(/-/g, "").slice(-8);

    await storySeeder.submitStory({
      authorId: opts.authorId,
      idempotencyKey: storyId,
      rawBody: {
        title: opts.title ?? `Chuyện ven hồ cũ ${short}`,
        category: "CULTURE_HISTORY",
        originDeclaration: "ORAL_FOLKLORE",
        locationType: "FUZZY_ZONE",
        lat: rawLat,
        lng: rawLng,
        provinceCode: opts.provinceCode ?? "01",
        wardDisplayName: opts.wardDisplayName ?? "Phường Hoàn Kiếm",
        placeLabel: opts.placeLabel ?? "Khu vực hồ Hoàn Kiếm",
        bodyContent: makeFullStoryBody(short),
      },
      ip: "127.0.0.1",
      userAgent: "vitest-unlock",
    });

    const unlockRadiusM = opts.unlockRadiusM ?? 100;
    const h3Res7 = latLngToCell(opts.displayLat, opts.displayLng, 7);
    const h3Res9 = latLngToCell(opts.displayLat, opts.displayLng, 9);
    const status = opts.status ?? "PUBLISHED";
    const publishedAt =
      status === "PUBLISHED" ? "2026-11-23T08:00:00.000Z" : null;

    await db.query(
      `UPDATE stories
          SET display_geog = ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography,
              unlock_radius_m = $4::int,
              h3_res7 = $5::varchar,
              h3_res9 = $6::varchar,
              status = $7::varchar,
              is_premium = $8::boolean,
              price_dom_lua = $9::int,
              published_at = $10::timestamptz
        WHERE id = $1::uuid`,
      [
        storyId,
        opts.displayLng,
        opts.displayLat,
        unlockRadiusM,
        h3Res7,
        h3Res9,
        status,
        opts.isPremium ?? false,
        opts.priceDomLua ?? BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
        publishedAt,
      ],
    );

    return {
      id: storyId,
      displayLat: opts.displayLat,
      displayLng: opts.displayLng,
      rawLat,
      rawLng,
      unlockRadiusM,
    };
  }

  async function httpPost(
    path: string,
    body: unknown,
    opts: { userId?: string; idempotencyKey?: string | null } = {},
  ) {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (opts.userId) headers["x-test-user-id"] = opts.userId;
    if (opts.idempotencyKey !== null && opts.idempotencyKey !== undefined) {
      headers["idempotency-key"] = opts.idempotencyKey;
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    const json: unknown = await res.json();
    return {
      status: res.status,
      cacheControl: res.headers.get("cache-control"),
      json,
    };
  }

  async function httpGet(path: string, userId?: string) {
    const headers: Record<string, string> = {};
    if (userId) headers["x-test-user-id"] = userId;
    const res = await fetch(`${baseUrl}${path}`, { headers });
    const json: unknown = await res.json();
    return {
      status: res.status,
      cacheControl: res.headers.get("cache-control"),
      json,
    };
  }

  it("evaluateVelocity (8 ca đơn vị theo docs/15 S3-02)", () => {
    expect(evaluateVelocity(4, 1 / 60).ok).toBe(true);
    expect(evaluateVelocity(6, 3 / 60).ok).toBe(true);
    expect(evaluateVelocity(20, 5 / 60).ok).toBe(false);
    expect(evaluateVelocity(1138, 5 / 60).ok).toBe(false);
    expect(evaluateVelocity(1138, 119 / 60).ok).toBe(false);
    expect(evaluateVelocity(1138, 2).ok).toBe(true);
    expect(evaluateVelocity(1900, 2).ok).toBe(false);
    expect(evaluateVelocity(10, 0).ok).toBe(false);
    expect(evaluateVelocity(10, -0.5).ok).toBe(false);
  });

  it("POST /unlocks/gps: mở được ở radius+25m với toàn văn & dấu mộc VN; 409 OUT_OF_RANGE ở radius+35m; 422/409 tín hiệu GPS; tác giả OWN; thiếu Idempotency-Key → 400", async () => {
    const secretPhoneHash =
      "f0e1d2c3b4a5968778695a4b3c2d1e0ff0e1d2c3b4a5968778695a4b3c2d1e0f";
    const author = await seedUser(db, { phoneHash: secretPhoneHash });
    const reader = await seedUser(db);
    const centerLat = 21.0285;
    const centerLng = 105.8542;

    const story = await seedStory({
      authorId: author.id,
      displayLat: centerLat,
      displayLng: centerLng,
      rawLat: 21.029173,
      rawLng: 105.854891,
      unlockRadiusM: 100,
      wardDisplayName: "Phường Hoàn Kiếm",
    });

    // 1. Thiếu Idempotency-Key → 400 IDEMPOTENCY_KEY_REQUIRED
    const noKey = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 125),
        lng: centerLng,
        accuracy_m: 15,
        is_mock: false,
        story_id: story.id,
      },
      { userId: reader.id },
    );
    expect(noKey.status).toBe(400);
    expect(ErrorBodySchema.parse(noKey.json).error.code).toBe(
      "IDEMPOTENCY_KEY_REQUIRED",
    );

    // 2. accuracy_m = 105 → 422 GPS_ACCURACY_TOO_LOW
    const lowAcc = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 10),
        lng: centerLng,
        accuracy_m: 105,
        is_mock: false,
        story_id: story.id,
      },
      { userId: reader.id, idempotencyKey: randomUUID() },
    );
    expect(lowAcc.status).toBe(422);
    expect(ErrorBodySchema.parse(lowAcc.json).error.code).toBe(
      "GPS_ACCURACY_TOO_LOW",
    );

    // 3. is_mock = true → 409 LOCATION_NOT_TRUSTED
    const mockRes = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 10),
        lng: centerLng,
        accuracy_m: 10,
        is_mock: true,
        story_id: story.id,
      },
      { userId: reader.id, idempotencyKey: randomUUID() },
    );
    expect(mockRes.status).toBe(409);
    const mockErr = ErrorBodySchema.parse(mockRes.json).error;
    expect(mockErr.code).toBe("LOCATION_NOT_TRUSTED");
    expect(mockErr.message).toContain("Đốm Lửa");

    // 4. Đứng cách radius + 35m (135m > 130m) → 409 OUT_OF_RANGE với required_m = 130
    const outRange = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 135),
        lng: centerLng,
        accuracy_m: 15,
        is_mock: false,
        story_id: story.id,
      },
      { userId: reader.id, idempotencyKey: randomUUID() },
    );
    expect(outRange.status).toBe(409);
    const outErr = ErrorBodySchema.parse(outRange.json).error;
    expect(outErr.code).toBe("OUT_OF_RANGE");
    expect(outErr.details.required_m).toBe(130);
    expect(Number(outErr.details.distance_m)).toBeGreaterThan(130);
    expectNoLeak(outRange.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL, secretPhoneHash],
      rawCoords: [{ lat: story.rawLat, lng: story.rawLng }],
    });

    // 5. Đứng cách radius + 25m (125m <= 130m) → 200 mở thành công + toàn văn + dấu mộc ngày VN
    fakeClock.current = new Date("2026-11-24T17:15:00.000Z"); // 00:15 ngày 25/11/2026 giờ VN
    const okRes = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 125),
        lng: centerLng,
        accuracy_m: 20,
        is_mock: false,
        story_id: story.id,
      },
      { userId: reader.id, idempotencyKey: randomUUID() },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.cacheControl).toBe("private, no-store");
    const parsedOk = UnlockResultSchema.parse(okRes.json);
    expect(parsedOk.already_unlocked).toBe(false);
    expect(parsedOk.unlock_method).toBe("GPS_DIRECT");
    expect(parsedOk.stamp_label).toBe(
      "Đã thu thập thực địa tại Phường Hoàn Kiếm – 25/11/2026",
    );
    expect(parsedOk.story.id).toBe(story.id);
    expect(parsedOk.story.body).toContain(AFTER_CUT_SENTINEL);
    expectNoLeak(okRes.json, {
      forbiddenStrings: [secretPhoneHash],
      rawCoords: [{ lat: story.rawLat, lng: story.rawLng }],
    });

    // 6. Gọi lại → already_unlocked: true và không tăng unlock_count lần 2
    const replayRes = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 125),
        lng: centerLng,
        accuracy_m: 20,
        is_mock: false,
        story_id: story.id,
      },
      { userId: reader.id, idempotencyKey: randomUUID() },
    );
    expect(replayRes.status).toBe(200);
    const parsedReplay = UnlockResultSchema.parse(replayRes.json);
    expect(parsedReplay.already_unlocked).toBe(true);
    expect(parsedReplay.unlock_method).toBe("GPS_DIRECT");

    const countRow = await db.query<{ unlock_count: number }>(
      `SELECT unlock_count FROM stories WHERE id = $1::uuid`,
      [story.id],
    );
    expect(countRow.rows[0]?.unlock_count).toBe(1);

    // 7. Chính tác giả mở truyện mình → already_unlocked: true, unlock_method: 'OWN', không tạo dòng story_unlocks
    const ownRes = await httpPost(
      "/unlocks/gps",
      {
        lat: centerLat,
        lng: centerLng,
        accuracy_m: 10,
        is_mock: false,
        story_id: story.id,
      },
      { userId: author.id, idempotencyKey: randomUUID() },
    );
    expect(ownRes.status).toBe(200);
    const parsedOwn = UnlockResultSchema.parse(ownRes.json);
    expect(parsedOwn.already_unlocked).toBe(true);
    expect(parsedOwn.unlock_method).toBe("OWN");
    expect(parsedOwn.story.body).toContain(AFTER_CUT_SENTINEL);

    const authorUnlockRows = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM story_unlocks WHERE user_id = $1::uuid AND story_id = $2::uuid`,
      [author.id, story.id],
    );
    expect(authorUnlockRows.rows[0]?.n).toBe(0);
  });

  it("Chống giả mạo vận tốc: Hà Nội → 5 phút sau TP.HCM → 409, last_geog giữ nguyên, spoof_flag_count === 1; sau 2 giờ đạt; sau 5 lần quét vẫn chỉ có 1 dòng user_last_checkins", async () => {
    const traveler = await seedUser(db);
    const hanoi = { lat: 21.0285, lng: 105.8542 };
    const hcm = { lat: 10.7769, lng: 106.7009 };

    // Lần 1: quét ở Hà Nội lúc 08:00Z
    fakeClock.current = new Date("2026-11-24T08:00:00.000Z");
    const first = await httpPost(
      "/unlocks/scan-nearby",
      { ...hanoi, accuracy_m: 12, is_mock: false },
      { userId: traveler.id },
    );
    expect(first.status).toBe(200);

    // Lần 2: 5 phút sau (08:05Z) nhảy vào TP.HCM → 409 LOCATION_NOT_TRUSTED
    fakeClock.current = new Date("2026-11-24T08:05:00.000Z");
    const jump = await httpPost(
      "/unlocks/scan-nearby",
      { ...hcm, accuracy_m: 12, is_mock: false },
      { userId: traveler.id },
    );
    expect(jump.status).toBe(409);
    expect(ErrorBodySchema.parse(jump.json).error.code).toBe(
      "LOCATION_NOT_TRUSTED",
    );

    // Kiểm tra DB: last_geog KHÔNG bị ghi đè (vẫn ở Hà Nội) VÀ spoof_flag_count === 1 (đã commit!)
    const afterJump = await db.query<{
      lat: number;
      lng: number;
      spoof_flag_count: number;
      last_checked_at: Date;
    }>(
      `SELECT ST_Y(last_geog::geometry) AS lat,
              ST_X(last_geog::geometry) AS lng,
              spoof_flag_count,
              last_checked_at
         FROM user_last_checkins
        WHERE user_id = $1::uuid`,
      [traveler.id],
    );
    expect(afterJump.rows).toHaveLength(1);
    expect(Number(afterJump.rows[0]?.lat)).toBeCloseTo(hanoi.lat, 4);
    expect(Number(afterJump.rows[0]?.lng)).toBeCloseTo(hanoi.lng, 4);
    expect(afterJump.rows[0]?.spoof_flag_count).toBe(1);
    expect(new Date(afterJump.rows[0]?.last_checked_at ?? 0).toISOString()).toBe(
      "2026-11-24T08:00:00.000Z",
    );

    // Lần 3: đúng 2 giờ sau (10:00Z) ở TP.HCM → đạt (~1.138 km / 2h ≈ 569 km/h <= 900 km/h)
    fakeClock.current = new Date("2026-11-24T10:00:00.000Z");
    const flight = await httpPost(
      "/unlocks/scan-nearby",
      { ...hcm, accuracy_m: 15, is_mock: false },
      { userId: traveler.id },
    );
    expect(flight.status).toBe(200);

    // Quét thêm 3 lần hợp lệ loanh quanh TP.HCM (tổng cộng 5 lần quét hợp lệ)
    for (let i = 1; i <= 3; i += 1) {
      fakeClock.current = new Date(`2026-11-24T10:0${i}:00.000Z`);
      const res = await httpPost(
        "/unlocks/scan-nearby",
        {
          lat: offsetNorthLat(hcm.lat, i * 50),
          lng: hcm.lng,
          accuracy_m: 10,
          is_mock: false,
        },
        { userId: traveler.id },
      );
      expect(res.status).toBe(200);
    }

    const rowCount = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM user_last_checkins WHERE user_id = $1::uuid`,
      [traveler.id],
    );
    expect(rowCount.rows[0]?.n).toBe(1);
  });

  it("POST /unlocks/scan-nearby: ẩn truyện của chính mình, truyện đã mở và người chặn; vùng trống trả pioneer_cell_open = true và không lộ mã H3", async () => {
    const user = await seedUser(db);
    const otherAuthor = await seedUser(db);
    const blockedAuthor = await seedUser(db);

    const scanLat = 16.0544;
    const scanLng = 108.2022;

    const ownStory = await seedStory({
      authorId: user.id,
      displayLat: scanLat,
      displayLng: scanLng,
      provinceCode: "48",
      wardDisplayName: "Phường Hải Châu",
    });
    const visibleStory = await seedStory({
      authorId: otherAuthor.id,
      displayLat: offsetNorthLat(scanLat, 40),
      displayLng: scanLng,
      rawLat: 16.055191,
      rawLng: 108.202987,
      provinceCode: "48",
      wardDisplayName: "Phường Hải Châu",
    });
    const blockedStory = await seedStory({
      authorId: blockedAuthor.id,
      displayLat: offsetNorthLat(scanLat, 20),
      displayLng: scanLng,
      provinceCode: "48",
      wardDisplayName: "Phường Hải Châu",
    });

    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [user.id, blockedAuthor.id],
    );

    const scanRes = await httpPost(
      "/unlocks/scan-nearby",
      { lat: scanLat, lng: scanLng, accuracy_m: 15, is_mock: false },
      { userId: user.id },
    );
    expect(scanRes.status).toBe(200);
    const parsedScan = ScanNearbyResponseSchema.parse(scanRes.json);
    expect(parsedScan.stories.map((s) => s.id)).toEqual([visibleStory.id]);
    expect(parsedScan.stories.some((s) => s.id === ownStory.id)).toBe(false);
    expect(parsedScan.stories.some((s) => s.id === blockedStory.id)).toBe(false);
    expect(parsedScan.pioneer_cell_open).toBe(false);
    expect(parsedScan.remaining_today).toBe(BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT);
    expectNoLeak(scanRes.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL],
      rawCoords: [{ lat: visibleStory.rawLat, lng: visibleStory.rawLng }],
    });

    // Quét tại một tọa độ vùng trống hoàn toàn (Cà Mau) → pioneer_cell_open === true, không lộ mã H3
    const explorer = await seedUser(db);
    const emptyLat = 9.1768;
    const emptyLng = 105.1524;
    const emptyCellH3 = latLngToCell(emptyLat, emptyLng, 7);
    const emptyRes = await httpPost(
      "/unlocks/scan-nearby",
      { lat: emptyLat, lng: emptyLng, accuracy_m: 10, is_mock: false },
      { userId: explorer.id },
    );
    expect(emptyRes.status).toBe(200);
    const parsedEmpty = ScanNearbyResponseSchema.parse(emptyRes.json);
    expect(parsedEmpty.stories).toEqual([]);
    expect(parsedEmpty.pioneer_cell_open).toBe(true);
    expectNoLeak(emptyRes.json, {
      forbiddenStrings: [emptyCellH3, AFTER_CUT_SENTINEL],
    });
  });

  it("POST /unlocks/pocket-claim: hạn mức còn 2 chỉ lấy 2 truyện gần nhất, truyện thứ 3 bị DAILY_LIMIT; gọi lại ALREADY_UNLOCKED không tăng unlock_count; qua 17:00:00Z đầy lại 30", async () => {
    const walker = await seedUser(db);
    const author = await seedUser(db);
    const baseLat = 11.9404;
    const baseLng = 108.4583;

    // 16:50:00Z ngày 24/11 = 23:50:00+07:00 ngày 24/11 (trước mốc chuyển ngày VN 17:00:00Z)
    fakeClock.current = new Date("2026-11-24T16:50:00.000Z");

    // Gieo 28 truyện đã mở khóa thực địa trong ngày hôm nay để còn đúng 2 suất (30 - 28 = 2)
    for (let i = 0; i < 28; i += 1) {
      const dummy = await seedStory({
        authorId: author.id,
        displayLat: offsetNorthLat(baseLat, 1000 + i * 20),
        displayLng: baseLng,
        provinceCode: "68",
        wardDisplayName: "Phường Xuân Hương",
      });
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
         VALUES ($1::uuid, $2::uuid, 'WALK_BY_POCKET', 0, $3::timestamptz)`,
        [walker.id, dummy.id, "2026-11-24T10:00:00.000Z"],
      );
    }

    // 3 truyện trong tầm tại khoảng cách 20m, 50m, 80m + 1 truyện ngoài tầm (500m) + 1 truyện chưa duyệt
    const near1 = await seedStory({
      authorId: author.id,
      displayLat: offsetNorthLat(baseLat, 20),
      displayLng: baseLng,
      rawLat: 11.941231,
      rawLng: 108.459112,
      provinceCode: "68",
      wardDisplayName: "Phường Xuân Hương",
    });
    const near2 = await seedStory({
      authorId: author.id,
      displayLat: offsetNorthLat(baseLat, 50),
      displayLng: baseLng,
      provinceCode: "68",
      wardDisplayName: "Phường Xuân Hương",
    });
    const near3 = await seedStory({
      authorId: author.id,
      displayLat: offsetNorthLat(baseLat, 80),
      displayLng: baseLng,
      provinceCode: "68",
      wardDisplayName: "Phường Xuân Hương",
    });
    const farStory = await seedStory({
      authorId: author.id,
      displayLat: offsetNorthLat(baseLat, 500),
      displayLng: baseLng,
      provinceCode: "68",
      wardDisplayName: "Phường Xuân Hương",
    });
    const pendingStory = await seedStory({
      authorId: author.id,
      displayLat: offsetNorthLat(baseLat, 10),
      displayLng: baseLng,
      provinceCode: "68",
      wardDisplayName: "Phường Xuân Hương",
      status: "PENDING_MODERATION",
    });

    // Gửi lộn xộn thứ tự + gửi lặp near1 để kiểm tra loại trùng và ưu tiên gần nhất
    const claim1Key = randomUUID();
    const claim1 = await httpPost(
      "/unlocks/pocket-claim",
      {
        lat: baseLat,
        lng: baseLng,
        accuracy_m: 15,
        is_mock: false,
        story_ids: [near3.id, farStory.id, near1.id, near1.id, pendingStory.id, near2.id],
      },
      { userId: walker.id, idempotencyKey: claim1Key },
    );
    expect(claim1.status).toBe(200);
    const parsed1 = PocketClaimResponseSchema.parse(claim1.json);
    expect(parsed1.claimed).toEqual([near1.id, near2.id]);
    expect(parsed1.remaining_today).toBe(0);
    expect(parsed1.skipped).toEqual(
      expect.arrayContaining([
        { story_id: near3.id, reason: "DAILY_LIMIT" },
        { story_id: farStory.id, reason: "OUT_OF_RANGE" },
        { story_id: pendingStory.id, reason: "NOT_AVAILABLE" },
      ]),
    );
    expect(parsed1.skipped).toHaveLength(3);
    expectNoLeak(claim1.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL],
      rawCoords: [{ lat: near1.rawLat, lng: near1.rawLng }],
    });

    // Retry cùng Idempotency-Key ngay cả khi người dùng đã đi xa 500m → trả lại ĐÚNG kết quả lần đầu (không bị OUT_OF_RANGE / ALREADY_UNLOCKED)!
    const claim1RetryMoved = await httpPost(
      "/unlocks/pocket-claim",
      {
        lat: offsetNorthLat(baseLat, 500),
        lng: baseLng,
        accuracy_m: 15,
        is_mock: false,
        story_ids: [near3.id, farStory.id, near1.id, near1.id, pendingStory.id, near2.id],
      },
      { userId: walker.id, idempotencyKey: claim1Key },
    );
    expect(claim1RetryMoved.status).toBe(200);
    expect(claim1RetryMoved.json).toEqual(claim1.json);

    // Kiểm tra dấu mộc thực địa VN (24/11/2026) và unlock_count tăng đúng 1 lần
    const stampCheck = await db.query<{ story_id: string; stamp_label: string }>(
      `SELECT story_id, stamp_label FROM story_unlocks WHERE user_id = $1::uuid AND story_id = ANY($2::uuid[])`,
      [walker.id, [near1.id, near2.id]],
    );
    expect(stampCheck.rows).toHaveLength(2);
    for (const row of stampCheck.rows) {
      expect(row.stamp_label).toBe(
        "Đã thu thập thực địa tại Phường Xuân Hương – 24/11/2026",
      );
    }

    // Gọi lại với near1, near2, near3 → near1/near2 = ALREADY_UNLOCKED, near3 = DAILY_LIMIT, unlock_count không tăng thêm
    const claim2 = await httpPost(
      "/unlocks/pocket-claim",
      {
        lat: baseLat,
        lng: baseLng,
        accuracy_m: 15,
        is_mock: false,
        story_ids: [near1.id, near2.id, near3.id],
      },
      { userId: walker.id, idempotencyKey: randomUUID() },
    );
    expect(claim2.status).toBe(200);
    const parsed2 = PocketClaimResponseSchema.parse(claim2.json);
    expect(parsed2.claimed).toEqual([]);
    expect(parsed2.remaining_today).toBe(0);
    expect(parsed2.skipped).toEqual(
      expect.arrayContaining([
        { story_id: near1.id, reason: "ALREADY_UNLOCKED" },
        { story_id: near2.id, reason: "ALREADY_UNLOCKED" },
        { story_id: near3.id, reason: "DAILY_LIMIT" },
      ]),
    );

    const unlockCounts = await db.query<{ id: string; unlock_count: number }>(
      `SELECT id, unlock_count FROM stories WHERE id = ANY($1::uuid[])`,
      [[near1.id, near2.id, near3.id]],
    );
    const countMap = new Map(unlockCounts.rows.map((r) => [r.id, r.unlock_count]));
    expect(countMap.get(near1.id)).toBe(1);
    expect(countMap.get(near2.id)).toBe(1);
    expect(countMap.get(near3.id)).toBe(0);

    // Khi đã hết hạn mức 30/ngày, gọi POST /unlocks/gps trên near3 → 429 DAILY_LIMIT_REACHED
    const gpsLimitRes = await httpPost(
      "/unlocks/gps",
      {
        lat: baseLat,
        lng: baseLng,
        accuracy_m: 15,
        is_mock: false,
        story_id: near3.id,
      },
      { userId: walker.id, idempotencyKey: randomUUID() },
    );
    expect(gpsLimitRes.status).toBe(429);
    expect(ErrorBodySchema.parse(gpsLimitRes.json).error.code).toBe(
      "DAILY_LIMIT_REACHED",
    );

    // Đổi FakeClock qua mốc 17:00:00Z (00:00:01+07:00 ngày 25/11/2026) → hạn mức đầy lại 30!
    fakeClock.current = new Date("2026-11-24T17:00:01.000Z");
    const scanNewDay = await httpPost(
      "/unlocks/scan-nearby",
      { lat: baseLat, lng: baseLng, accuracy_m: 10, is_mock: false },
      { userId: walker.id },
    );
    expect(scanNewDay.status).toBe(200);
    expect(ScanNearbyResponseSchema.parse(scanNewDay.json).remaining_today).toBe(
      BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT,
    );

    // Bỏ túi được truyện thứ 31 (near3) sang ngày mới, remaining_today còn 29
    const claimNewDay = await httpPost(
      "/unlocks/pocket-claim",
      {
        lat: baseLat,
        lng: baseLng,
        accuracy_m: 10,
        is_mock: false,
        story_ids: [near3.id],
      },
      { userId: walker.id, idempotencyKey: randomUUID() },
    );
    expect(claimNewDay.status).toBe(200);
    const parsedNewDay = PocketClaimResponseSchema.parse(claimNewDay.json);
    expect(parsedNewDay.claimed).toEqual([near3.id]);
    expect(parsedNewDay.remaining_today).toBe(29);
  });

  it("POST /unlocks/remote: trừ đúng 20 Đốm Lửa 1 lần, bấm lặp không trừ thêm, thiếu điểm 402 rollback sạch story_unlocks, tác giả miễn phí, is_premium 422, thiếu Idempotency-Key 400", async () => {
    const author = await seedUser(db, { balance: 40 });
    const buyer = await seedUser(db, { balance: 20 });
    const poorUser = await seedUser(db, { balance: 15 });

    const story = await seedStory({
      authorId: author.id,
      displayLat: 21.031,
      displayLng: 105.852,
      rawLat: 21.031823,
      rawLng: 105.852941,
      priceDomLua: 20,
    });
    const premiumStory = await seedStory({
      authorId: author.id,
      displayLat: 21.032,
      displayLng: 105.853,
      isPremium: true,
    });

    // 1. Thiếu Idempotency-Key → 400 IDEMPOTENCY_KEY_REQUIRED
    const noKey = await httpPost(
      "/unlocks/remote",
      { story_id: story.id, method: "DOM_LUA" },
      { userId: buyer.id },
    );
    expect(noKey.status).toBe(400);
    expect(ErrorBodySchema.parse(noKey.json).error.code).toBe(
      "IDEMPOTENCY_KEY_REQUIRED",
    );

    // 2. Method Phase 1B bị chặn ở Phase 1A → 422 VALIDATION_FAILED
    const badMethod = await httpPost(
      "/unlocks/remote",
      { story_id: story.id, method: "XU_VANG" },
      { userId: buyer.id, idempotencyKey: randomUUID() },
    );
    expect(badMethod.status).toBe(422);
    expect(ErrorBodySchema.parse(badMethod.json).error.code).toBe(
      "VALIDATION_FAILED",
    );

    // 3. Số dư 20 → mở thành công (200), số dư 0, 1 bút toán -20, unlock_count = 1
    const first = await httpPost(
      "/unlocks/remote",
      { story_id: story.id, method: "DOM_LUA" },
      { userId: buyer.id, idempotencyKey: randomUUID() },
    );
    expect(first.status).toBe(200);
    const parsedFirst = RemoteUnlockResponseSchema.parse(first.json);
    expect(parsedFirst.already_unlocked).toBe(false);
    expect(parsedFirst.unlock_method).toBe("DOM_LUA");
    expect(parsedFirst.stamp_label).toBeNull();
    expect(parsedFirst.balance).toBe(0);
    expect(parsedFirst.story.id).toBe(story.id);
    expect(parsedFirst.story.body).toContain(AFTER_CUT_SENTINEL);
    expectNoLeak(first.json, {
      rawCoords: [{ lat: story.rawLat, lng: story.rawLng }],
    });

    const ledger1 = await db.query<{
      delta_amount: number;
      balance_after: number;
      tx_type: string;
      idempotency_key: string;
    }>(
      `SELECT delta_amount, balance_after, tx_type, idempotency_key
         FROM wallet_ledger_entries
        WHERE user_id = $1::uuid`,
      [buyer.id],
    );
    expect(ledger1.rows).toHaveLength(1);
    expect(ledger1.rows[0]).toEqual({
      delta_amount: -20,
      balance_after: 0,
      tx_type: "UNLOCK_SPEND",
      idempotency_key: `unlock:${buyer.id}:${story.id}`,
    });

    const storyCount1 = await db.query<{ unlock_count: number }>(
      `SELECT unlock_count FROM stories WHERE id = $1::uuid`,
      [story.id],
    );
    expect(storyCount1.rows[0]?.unlock_count).toBe(1);

    // 4. Gọi lại → already_unlocked: true, không trừ thêm, vẫn 1 bút toán và unlock_count = 1
    const second = await httpPost(
      "/unlocks/remote",
      { story_id: story.id, method: "DOM_LUA" },
      { userId: buyer.id, idempotencyKey: randomUUID() },
    );
    expect(second.status).toBe(200);
    const parsedSecond = RemoteUnlockResponseSchema.parse(second.json);
    expect(parsedSecond.already_unlocked).toBe(true);
    expect(parsedSecond.balance).toBe(0);
    expect(parsedSecond.story.body).toContain(AFTER_CUT_SENTINEL);

    const ledger2 = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM wallet_ledger_entries WHERE user_id = $1::uuid`,
      [buyer.id],
    );
    expect(ledger2.rows[0]?.n).toBe(1);

    // 5. Số dư 15 → 402 INSUFFICIENT_BALANCE và 0 dòng trong story_unlocks (rollback sạch!)
    const insufficient = await httpPost(
      "/unlocks/remote",
      { story_id: story.id, method: "DOM_LUA" },
      { userId: poorUser.id, idempotencyKey: randomUUID() },
    );
    expect(insufficient.status).toBe(402);
    expect(ErrorBodySchema.parse(insufficient.json).error.code).toBe(
      "INSUFFICIENT_BALANCE",
    );
    expectNoLeak(insufficient.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL],
      rawCoords: [{ lat: story.rawLat, lng: story.rawLng }],
    });

    const poorUnlocks = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM story_unlocks WHERE user_id = $1::uuid AND story_id = $2::uuid`,
      [poorUser.id, story.id],
    );
    expect(poorUnlocks.rows[0]?.n).toBe(0);

    const poorWallet = await db.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [poorUser.id],
    );
    expect(poorWallet.rows[0]?.dom_lua_balance).toBe(15);

    // 6. Tác giả mở truyện mình → không trừ điểm, không tạo dòng story_unlocks
    const ownRemote = await httpPost(
      "/unlocks/remote",
      { story_id: story.id, method: "DOM_LUA" },
      { userId: author.id, idempotencyKey: randomUUID() },
    );
    expect(ownRemote.status).toBe(200);
    const parsedOwn = RemoteUnlockResponseSchema.parse(ownRemote.json);
    expect(parsedOwn.already_unlocked).toBe(true);
    expect(parsedOwn.unlock_method).toBe("OWN");
    expect(parsedOwn.balance).toBe(40);
    expect(parsedOwn.story.body).toContain(AFTER_CUT_SENTINEL);

    const authorLedger = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM wallet_ledger_entries WHERE user_id = $1::uuid`,
      [author.id],
    );
    expect(authorLedger.rows[0]?.n).toBe(0);

    // 7. Truyện is_premium = true → 422 VALIDATION_FAILED
    const premRes = await httpPost(
      "/unlocks/remote",
      { story_id: premiumStory.id, method: "DOM_LUA" },
      { userId: author.id, idempotencyKey: randomUUID() },
    );
    expect(premRes.status).toBe(422);
    expect(ErrorBodySchema.parse(premRes.json).error.code).toBe(
      "VALIDATION_FAILED",
    );
  });

  it("GET /me/pocket & GET /me/pocket/ids: phân trang cursor (unlocked_at, id) không trùng không sót; loại bỏ ngay REMOVED / HIDDEN_PENDING_REVIEW / PENDING_MODERATION", async () => {
    const reader = await seedUser(db, { balance: 200 });
    const author = await seedUser(db, { displayName: "Tác Giả Hà Nội" });

    // Tạo 5 truyện PUBLISHED và mở khóa (trong đó 2 truyện có CÙNG unlocked_at để kiểm chứng tie-break theo id!)
    const stories = [];
    for (let i = 0; i < 5; i += 1) {
      stories.push(
        await seedStory({
          authorId: author.id,
          title: `Truyện Túi Ký Ức số ${i + 1}`,
          displayLat: offsetNorthLat(21.0285, i * 25),
          displayLng: 105.8542,
          rawLat: Number((21.029311 + i * 0.0001).toFixed(6)),
          rawLng: Number((105.854921 + i * 0.0001).toFixed(6)),
          wardDisplayName: "Phường Hoàn Kiếm",
        }),
      );
    }

    const timestamps = [
      "2026-11-24T01:00:00.000Z",
      "2026-11-24T02:00:00.000Z",
      "2026-11-24T03:00:00.000Z",
      "2026-11-24T03:00:00.000Z", // Cố tình trùng unlocked_at với stories[2]!
      "2026-11-24T04:00:00.000Z",
    ];
    for (let i = 0; i < stories.length; i += 1) {
      const st = stories[i];
      const ts = timestamps[i];
      if (!st || !ts) continue;
      await db.query(
        `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, stamp_label, unlocked_at)
         VALUES ($1::uuid, $2::uuid, $3::varchar, $4::int, $5::varchar, $6::timestamptz)`,
        [
          reader.id,
          st.id,
          i % 2 === 0 ? "WALK_BY_POCKET" : "DOM_LUA",
          i % 2 === 0 ? 0 : 20,
          i % 2 === 0
            ? "Đã thu thập thực địa tại Phường Hoàn Kiếm – 24/11/2026"
            : null,
          ts,
        ],
      );
    }

    // Khách chưa đăng nhập → 401
    expect((await httpGet("/me/pocket")).status).toBe(401);
    expect((await httpGet("/me/pocket/ids")).status).toBe(401);

    // Phân trang GET /me/pocket với limit=2 qua toàn bộ 5 truyện → không trùng, không sót
    const collectedIds: string[] = [];
    let cursor: string | null = null;
    let pageCount = 0;

    do {
      const qs: string = cursor
        ? `?limit=2&cursor=${encodeURIComponent(cursor)}`
        : "?limit=2";
      const res = await httpGet(`/me/pocket${qs}`, reader.id);
      expect(res.status).toBe(200);
      expect(res.cacheControl).toBe("private, no-store");
      const page = PocketPageSchema.parse(res.json);
      for (const item of page.items) {
        collectedIds.push(item.story.id);
        expect(item.story.author_display_name).toBe("Tác Giả Hà Nội");
      }
      expectNoLeak(res.json, {
        forbiddenStrings: [AFTER_CUT_SENTINEL],
        rawCoords: stories.map((s) => ({ lat: s.rawLat, lng: s.rawLng })),
      });
      cursor = page.next_cursor;
      pageCount += 1;
    } while (cursor !== null && pageCount < 10);

    expect(pageCount).toBe(3); // 2 + 2 + 1
    expect(collectedIds).toHaveLength(5);
    expect(new Set(collectedIds).size).toBe(5);
    expect(collectedIds[0]).toBe(stories[4]?.id);
    expect(collectedIds[4]).toBe(stories[0]?.id);

    // Chuyển 3 truyện sang REMOVED, HIDDEN_PENDING_REVIEW, PENDING_MODERATION
    await db.query(`UPDATE stories SET status = 'REMOVED' WHERE id = $1::uuid`, [
      stories[0]?.id,
    ]);
    await db.query(
      `UPDATE stories SET status = 'HIDDEN_PENDING_REVIEW' WHERE id = $1::uuid`,
      [stories[1]?.id],
    );
    await db.query(
      `UPDATE stories SET status = 'PENDING_MODERATION' WHERE id = $1::uuid`,
      [stories[2]?.id],
    );

    const idsRes = await httpGet("/me/pocket/ids", reader.id);
    expect(idsRes.status).toBe(200);
    expect(idsRes.cacheControl).toBe("private, no-store");
    const parsedIds = PocketIdsResponseSchema.parse(idsRes.json);
    expect(parsedIds.ids).toHaveLength(2);
    expect(parsedIds.ids).toEqual([stories[4]?.id, stories[3]?.id]);
    expect(parsedIds.ids).not.toContain(stories[0]?.id);
    expect(parsedIds.ids).not.toContain(stories[1]?.id);
    expect(parsedIds.ids).not.toContain(stories[2]?.id);
    expectNoLeak(idsRes.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL],
    });

    // Cursor lỗi định dạng → 422 VALIDATION_FAILED
    const badCursor = await httpGet("/me/pocket?cursor=not-valid", reader.id);
    expect(badCursor.status).toBe(422);
    expect(ErrorBodySchema.parse(badCursor.json).error.code).toBe(
      "VALIDATION_FAILED",
    );
  });

  it("Idempotency replay trên /unlocks/{gps,remote}, kích hoạt thưởng mời bạn khi mở truyện đầu tiên & chặn lockUserWallet với tài khoản DELETED", async () => {
    const author = await seedUser(db, { balance: 40 });
    const inviter = await seedUser(db, { balance: 0 });
    const invitee = await seedUser(db, { balance: 20 });

    await db.query(
      `INSERT INTO referrals (invitee_id, inviter_id, rewarded_at, created_at)
       VALUES ($1::uuid, $2::uuid, NULL, now())`,
      [invitee.id, inviter.id],
    );
    await db.query(`UPDATE users SET referred_by = $2::uuid WHERE id = $1::uuid`, [
      invitee.id,
      inviter.id,
    ]);

    const centerLat = 21.0285;
    const centerLng = 105.8542;
    const story1 = await seedStory({
      authorId: author.id,
      displayLat: centerLat,
      displayLng: centerLng,
      priceDomLua: 20,
    });
    const story2 = await seedStory({
      authorId: author.id,
      displayLat: offsetNorthLat(centerLat, 10),
      displayLng: centerLng,
      priceDomLua: 0,
    });

    // 1. Mở khóa từ xa bài đầu tiên: trừ 20 + tự kích hoạt thưởng mời bạn (+40 cho cả invitee và inviter) → số dư invitee = 40!
    const remoteKey = randomUUID();
    const firstRemote = await httpPost(
      "/unlocks/remote",
      { story_id: story1.id, method: "DOM_LUA" },
      { userId: invitee.id, idempotencyKey: remoteKey },
    );
    expect(firstRemote.status).toBe(200);
    const parsedRemote = RemoteUnlockResponseSchema.parse(firstRemote.json);
    expect(parsedRemote.already_unlocked).toBe(false);
    expect(parsedRemote.balance).toBe(BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA);

    const inviterBal = await db.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [inviter.id],
    );
    expect(inviterBal.rows[0]?.dom_lua_balance).toBe(BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA);

    // Retry cùng Idempotency-Key trên /unlocks/remote → trả lại y hệt phản hồi lần đầu (already_unlocked: false).
    const replayRemote = await httpPost(
      "/unlocks/remote",
      { story_id: story1.id, method: "DOM_LUA" },
      { userId: invitee.id, idempotencyKey: remoteKey },
    );
    expect(replayRemote.status).toBe(200);
    expect(replayRemote.json).toEqual(firstRemote.json);

    // 2. Mở khóa GPS + retry cùng Idempotency-Key khi đã di chuyển ra ngoài vùng → vẫn trả 200 như lần đầu!
    const gpsKey = randomUUID();
    const firstGps = await httpPost(
      "/unlocks/gps",
      {
        lat: centerLat,
        lng: centerLng,
        accuracy_m: 15,
        is_mock: false,
        story_id: story2.id,
      },
      { userId: invitee.id, idempotencyKey: gpsKey },
    );
    expect(firstGps.status).toBe(200);
    expect(UnlockResultSchema.parse(firstGps.json).already_unlocked).toBe(false);

    const replayGpsMoved = await httpPost(
      "/unlocks/gps",
      {
        lat: offsetNorthLat(centerLat, 900),
        lng: centerLng,
        accuracy_m: 15,
        is_mock: false,
        story_id: story2.id,
      },
      { userId: invitee.id, idempotencyKey: gpsKey },
    );
    expect(replayGpsMoved.status).toBe(200);
    expect(replayGpsMoved.json).toEqual(firstGps.json);

    // 3. lockUserWallet chặn tài khoản DELETED bằng 401 UNAUTHENTICATED (chống ghi dữ liệu ma khi race với DELETE /me).
    const deletedUser = await seedUser(db, { status: "DELETED" });
    await expect(
      db.transaction((tx) => lockUserWallet(tx, deletedUser.id)),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.code === "UNAUTHENTICATED" && err.httpStatus === 401,
    );
  });
});
