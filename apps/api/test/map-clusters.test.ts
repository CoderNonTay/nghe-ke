import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  ErrorBodySchema,
  type LocationType,
  MapClustersResponseSchema,
  MapQuerySortSchema,
  type StoryCategory,
  type StoryStatus,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  SQL_EXECUTOR,
} from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { MapController } from "../src/modules/geo/map.controller.js";
import { MapService } from "../src/modules/geo/map.service.js";
import { MapCache } from "../src/modules/geo/map-cache.js";
import { MapRefreshScheduler } from "../src/modules/geo/map-refresh.scheduler.js";

const FORBIDDEN_LEAK_KEYS = [
  "raw_submitted_geog",
  "raw_lat",
  "raw_lng",
  "full_body_content",
  "author_id",
  "phone_hash",
  "phone_encrypted",
  "editor_telemetry",
  "hook_preview_content",
  "source_note",
] as const;

interface SeedStoryOptions {
  authorId: string;
  title?: string;
  category?: StoryCategory;
  locationType?: LocationType;
  displayLat: number;
  displayLng: number;
  rawLat?: number;
  rawLng?: number;
  provinceCode: string;
  wardDisplayName?: string;
  placeLabel?: string;
  status?: StoryStatus;
  trendingScore?: number;
  publishedAt?: string | null;
  bodyContent?: string;
  h3Res7?: string;
}

async function seedUser(db: SqlExecutor, opts: { status?: "ACTIVE" | "SUSPENDED" | "DELETED" } = {}): Promise<string> {
  const short = randomUUID().replace(/-/g, "").slice(0, 12);
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (username, display_name, status, referral_code, phone_verified_at)
     VALUES ($1, $2, $3, $4, now())
     RETURNING id`,
    [`map_u_${short}`, `Người kể ${short}`, opts.status ?? "ACTIVE", short.toUpperCase()],
  );
  const row = res.rows[0];
  if (!row) throw new Error("Không tạo được người dùng test.");
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [row.id]);
  return row.id;
}

async function seedStory(db: SqlExecutor, opts: SeedStoryOptions): Promise<string> {
  const short = randomUUID().replace(/-/g, "").slice(0, 12);
  const status = opts.status ?? "PUBLISHED";
  const locationType = opts.locationType ?? "PUBLIC_LANDMARK";
  const unlockRadiusM =
    locationType === "FUZZY_ZONE"
      ? BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M
      : BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M;
  const h3Res7 = opts.h3Res7 ?? latLngToCell(opts.displayLat, opts.displayLng, 7);
  const h3Res9 = latLngToCell(opts.displayLat, opts.displayLng, 9);
  const publishedAt =
    opts.publishedAt !== undefined
      ? opts.publishedAt
      : status === "PUBLISHED"
        ? "2026-11-24T07:00:00Z"
        : null;

  const res = await db.query<{ id: string }>(
    `INSERT INTO stories (
       author_id, slug, title, category, origin_declaration, location_type,
       display_geog, unlock_radius_m, h3_res7, h3_res9, province_code,
       ward_display_name, place_label, hook_preview_content, word_count,
       reading_time_sec, price_dom_lua, status, trending_score, published_at
     ) VALUES (
       $1::uuid, $2, $3, $4, 'ORAL_FOLKLORE', $5,
       ST_SetSRID(ST_MakePoint($6::float8, $7::float8), 4326)::geography, $8::int, $9, $10, $11,
       $12, $13, 'Đoạn đọc thử miễn phí cho kiểm thử bản đồ.', 400,
       120, $14::int, $15::varchar, $16::float8, $17::timestamptz
     ) RETURNING id`,
    [
      opts.authorId,
      `map-story-${short}`,
      opts.title ?? `Truyện bản đồ ${short}`,
      opts.category ?? "CULTURE_HISTORY",
      locationType,
      opts.displayLng,
      opts.displayLat,
      unlockRadiusM,
      h3Res7,
      h3Res9,
      opts.provinceCode,
      opts.wardDisplayName ?? "Phường Hoàn Kiếm",
      opts.placeLabel ?? "Khu vực phố cổ",
      BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
      status,
      opts.trendingScore ?? 10,
      publishedAt,
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error("Không tạo được truyện test.");

  await db.query(`INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`, [
    row.id,
    opts.bodyContent ?? "TOAN_VAN_BI_MAT_KHONG_DUOC_LO_TREN_BAN_DO",
  ]);
  await db.query(
    `INSERT INTO story_locations_private (story_id, raw_submitted_geog)
     VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography)`,
    [row.id, opts.rawLng ?? opts.displayLng, opts.rawLat ?? opts.displayLat],
  );

  return row.id;
}

function expectNoLeak(payload: unknown, forbiddenStrings: string[]): void {
  const serialized = JSON.stringify(payload);
  for (const key of FORBIDDEN_LEAK_KEYS) {
    expect(serialized).not.toContain(`"${key}"`);
  }
  for (const secret of forbiddenStrings) {
    expect(serialized).not.toContain(secret);
  }
}

describe("@nghe-ke/api — S2-02 GET /map/clusters (3 tầng zoom, cache 30s, refresh MV, chống rò rỉ)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let cache: MapCache;
  let scheduler: MapRefreshScheduler;
  let nowMs = Date.parse("2026-11-24T08:00:00Z");

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const mod = await Test.createTestingModule({
      controllers: [MapController],
      providers: [
        MapService,
        MapCache,
        MapRefreshScheduler,
        { provide: SQL_EXECUTOR, useValue: db },
        { provide: CLOCK_TOKEN, useValue: { now: () => new Date(nowMs) } },
        { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
      ],
    }).compile();

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
    cache = mod.get(MapCache);
    scheduler = mod.get(MapRefreshScheduler);
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  beforeEach(() => {
    cache.clear();
  });

  async function clearMapTables(): Promise<void> {
    await db.query(`DELETE FROM story_unlocks`);
    await db.query(`DELETE FROM user_blocks`);
    await db.query(`DELETE FROM stories`);
    cache.clear();
  }

  async function requestClusters(
    query: Record<string, string | undefined>,
    headers: Record<string, string> = {},
  ): Promise<{
    status: number;
    cacheControl: string | null;
    json: Record<string, unknown>;
  }> {
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        sp.set(key, value);
      }
    }
    const res = await fetch(`${baseUrl}/map/clusters?${sp.toString()}`, { headers });
    const json = (await res.json()) as Record<string, unknown>;
    return {
      status: res.status,
      cacheControl: res.headers.get("cache-control"),
      json,
    };
  }

  it("chặn bbox và tham số sai bằng 422 VALIDATION_FAILED (thiếu, ngược min-max, ngoài biên, zoom/category/sort sai)", async () => {
    expect(MapQuerySortSchema.parse(undefined)).toBe("hot");

    const invalidCases: Array<Record<string, string | undefined>> = [
      { zoom: "6" },
      { bbox: "105,20,106", zoom: "6" },
      { bbox: "105,20,106,21,22", zoom: "6" },
      { bbox: "105,,106,21", zoom: "6" },
      { bbox: "abc,20,106,21", zoom: "6" },
      { bbox: "106,20,105,21", zoom: "6" },
      { bbox: "105,21,106,21", zoom: "6" },
      { bbox: "-181,20,106,21", zoom: "6" },
      { bbox: "105,-91,106,21", zoom: "6" },
      { bbox: "105,20,181,21", zoom: "6" },
      { bbox: "105,20,106,91", zoom: "6" },
      { bbox: "105,20,106,21" },
      { bbox: "105,20,106,21", zoom: "-1" },
      { bbox: "105,20,106,21", zoom: "23" },
      { bbox: "105,20,106,21", zoom: "NaN" },
      { bbox: "105,20,106,21", zoom: "12", category: "UNKNOWN_CAT" },
      { bbox: "105,20,106,21", zoom: "14", sort: "popular" },
    ];

    for (const q of invalidCases) {
      const res = await requestClusters(q);
      expect(res.status).toBe(422);
      const err = res.json.error as { code?: string };
      expect(err.code).toBe("VALIDATION_FAILED");
    }
  });

  it("tầng 1 (province): nạp đủ 34 tỉnh + MapRefreshScheduler → zoom=6 và zoom=8.9 trả đủ 34 cụm đúng tọa độ tâm cố định, hỗ trợ lọc category & cache 30s", async () => {
    await clearMapTables();
    const authorId = await seedUser(db);

    // Nạp 1 truyện cho mỗi trong 34 tỉnh, đặt lệch khỏi tâm tỉnh một chút để xác nhận trả đúng tâm cố định của bảng provinces.
    for (let i = 0; i < VIETNAM_PROVINCES.length; i += 1) {
      const prov = VIETNAM_PROVINCES[i];
      if (!prov) continue;
      const category: StoryCategory = i % 2 === 0 ? "CULTURE_HISTORY" : "STREET_LIFE";
      await seedStory(db, {
        authorId,
        category,
        provinceCode: prov.code,
        displayLat: prov.centerLat + 0.08,
        displayLng: prov.centerLng + 0.08,
        wardDisplayName: `Phường Trung Tâm ${prov.name}`,
      });
    }

    // Kiểm tra luồng dirty flag của MapRefreshScheduler.
    expect(scheduler.isDirty()).toBe(false);
    const skipped = await scheduler.refreshIfDirty();
    expect(skipped.refreshed).toBe(false);

    scheduler.markDirty();
    expect(scheduler.isDirty()).toBe(true);
    const refreshed = await scheduler.refreshIfDirty();
    expect(refreshed.refreshed).toBe(true);
    expect(scheduler.isDirty()).toBe(false);

    // Gọi refreshNow() trực tiếp cũng thành công (PGlite PostGIS hỗ trợ CONCURRENTLY khi có unique index).
    const directRefresh = await scheduler.refreshNow();
    expect(directRefresh.refreshed).toBe(true);
    expect(directRefresh.strategy).toBe("concurrent");

    // zoom=6 và zoom=8.9 (làm tròn xuống 8) đều vào mode 'province' và category="" coi như không lọc.
    const res = await requestClusters({ bbox: "102,8,110,23.5", zoom: "6", category: "" });
    expect(res.status).toBe(200);
    const parsed = MapClustersResponseSchema.parse(res.json);
    expect(parsed.mode).toBe("province");
    if (parsed.mode !== "province") throw new Error("Expected province mode");

    expect(parsed.clusters).toHaveLength(34);
    const provinceByCode = new Map(VIETNAM_PROVINCES.map((p) => [p.code, p]));
    for (const cluster of parsed.clusters) {
      const expected = provinceByCode.get(cluster.province_code);
      expect(expected).toBeDefined();
      if (!expected) continue;
      expect(cluster.name).toBe(expected.name);
      expect(cluster.story_count).toBe(1);
      expect(cluster.lat).toBeCloseTo(expected.centerLat, 4);
      expect(cluster.lng).toBeCloseTo(expected.centerLng, 4);
    }

    const resFloatZoom = await requestClusters({ bbox: "102,8,110,23.5", zoom: "8.9" });
    expect(resFloatZoom.status).toBe(200);
    expect(MapClustersResponseSchema.parse(resFloatZoom.json).mode).toBe("province");

    // Lọc category ở zoom=6 truy vấn trực tiếp trên stories nhưng vẫn dùng tâm đất liền cố định.
    const catRes = await requestClusters({ bbox: "102,8,110,23.5", zoom: "6", category: "CULTURE_HISTORY" });
    expect(catRes.status).toBe(200);
    const catParsed = MapClustersResponseSchema.parse(catRes.json);
    expect(catParsed.mode).toBe("province");
    if (catParsed.mode !== "province") throw new Error("Expected province mode");
    expect(catParsed.clusters).toHaveLength(17);

    // Kiểm tra cache 30s theo Clock cho khách ở chế độ province (nhánh lọc category).
    const hanoi = VIETNAM_PROVINCES[0];
    if (!hanoi) throw new Error("Missing Hanoi");
    await seedStory(db, {
      authorId,
      category: "CULTURE_HISTORY",
      provinceCode: hanoi.code,
      displayLat: hanoi.centerLat,
      displayLng: hanoi.centerLng,
    });

    // Sau 20 giây: vẫn trả bản đệm cũ (Hà Nội vẫn 1 truyện).
    nowMs += 20_000;
    const cachedRes = await requestClusters({ bbox: "102,8,110,23.5", zoom: "6", category: "CULTURE_HISTORY" });
    const cachedParsed = MapClustersResponseSchema.parse(cachedRes.json);
    if (cachedParsed.mode !== "province") throw new Error("Expected province mode");
    expect(cachedParsed.clusters.find((c) => c.province_code === "01")?.story_count).toBe(1);

    // Quá 30 giây (+15 giây nữa = 35 giây): hết hạn đệm, cập nhật thành 2 truyện.
    nowMs += 15_000;
    const freshRes = await requestClusters({ bbox: "102,8,110,23.5", zoom: "6", category: "CULTURE_HISTORY" });
    const freshParsed = MapClustersResponseSchema.parse(freshRes.json);
    if (freshParsed.mode !== "province") throw new Error("Expected province mode");
    expect(freshParsed.clusters.find((c) => c.province_code === "01")?.story_count).toBe(2);
  });

  it("tầng 2 (cell): gom theo h3_res7, mode() chọn nhãn phường phổ biến nhất, hạ mode từ zoom>=14 khi bbox > 0.5° và cache 30s làm tròn bbox 2 chữ số", async () => {
    await clearMapTables();
    const authorId = await seedUser(db);

    const cell1Lat = 21.0285;
    const cell1Lng = 105.8542;
    const cell1H3 = latLngToCell(cell1Lat, cell1Lng, 7);

    // 3 truyện cùng 1 ô H3: 2 truyện ở "Phường Hàng Trống", 1 truyện ở "Phường Tràng Tiền" → mode() phải chọn "Phường Hàng Trống".
    await seedStory(db, {
      authorId,
      category: "CULTURE_HISTORY",
      provinceCode: "01",
      displayLat: cell1Lat,
      displayLng: cell1Lng,
      h3Res7: cell1H3,
      wardDisplayName: "Phường Hàng Trống",
    });
    await seedStory(db, {
      authorId,
      category: "CULTURE_HISTORY",
      provinceCode: "01",
      displayLat: cell1Lat + 0.0005,
      displayLng: cell1Lng + 0.0005,
      h3Res7: cell1H3,
      wardDisplayName: "Phường Hàng Trống",
    });
    await seedStory(db, {
      authorId,
      category: "LEGEND_MYSTERY",
      provinceCode: "01",
      displayLat: cell1Lat - 0.0004,
      displayLng: cell1Lng - 0.0004,
      h3Res7: cell1H3,
      wardDisplayName: "Phường Tràng Tiền",
    });

    // Ô H3 thứ hai cách xa hơn ở khu vực Tây Hồ.
    const cell2Lat = 21.068;
    const cell2Lng = 105.823;
    const cell2H3 = latLngToCell(cell2Lat, cell2Lng, 7);
    expect(cell2H3).not.toBe(cell1H3);
    await seedStory(db, {
      authorId,
      category: "STREET_LIFE",
      provinceCode: "01",
      displayLat: cell2Lat,
      displayLng: cell2Lng,
      h3Res7: cell2H3,
      wardDisplayName: "Phường Quảng An",
    });

    // zoom=11 → mode 'cell'
    const cellRes = await requestClusters({ bbox: "105.751,20.981,105.921,21.121", zoom: "11" });
    expect(cellRes.status).toBe(200);
    const cellParsed = MapClustersResponseSchema.parse(cellRes.json);
    expect(cellParsed.mode).toBe("cell");
    if (cellParsed.mode !== "cell") throw new Error("Expected cell mode");
    expect(cellParsed.clusters).toHaveLength(2);

    const c1 = cellParsed.clusters.find((c) => c.h3 === cell1H3);
    const c2 = cellParsed.clusters.find((c) => c.h3 === cell2H3);
    expect(c1?.story_count).toBe(3);
    expect(c1?.label).toBe("Phường Hàng Trống");
    expect(c2?.story_count).toBe(1);
    expect(c2?.label).toBe("Phường Quảng An");

    // Lọc category ở mode 'cell'
    const cellCat = await requestClusters({
      bbox: "105.75,20.98,105.92,21.12",
      zoom: "13.9",
      category: "STREET_LIFE",
    });
    const cellCatParsed = MapClustersResponseSchema.parse(cellCat.json);
    expect(cellCatParsed.mode).toBe("cell");
    if (cellCatParsed.mode !== "cell") throw new Error("Expected cell mode");
    expect(cellCatParsed.clusters).toHaveLength(1);
    expect(cellCatParsed.clusters[0]?.h3).toBe(cell2H3);

    // zoom=15 nhưng bbox rộng > 0.5° → PHẢI hạ xuống mode 'cell'
    const downgraded = await requestClusters({ bbox: "105.5,20.8,106.2,21.4", zoom: "15" });
    expect(downgraded.status).toBe(200);
    const downgradedParsed = MapClustersResponseSchema.parse(downgraded.json);
    expect(downgradedParsed.mode).toBe("cell");

    // mode='cell' (hoặc hạ từ zoom>=14) nhưng maxLng - minLng >= 180° → PHẢI hạ xuống mode 'province' (tránh đảo bán cầu PostGIS)
    await scheduler.refreshNow();
    const wideZoom11 = await requestClusters({ bbox: "-100,-10,90,30", zoom: "11" });
    expect(wideZoom11.status).toBe(200);
    expect(MapClustersResponseSchema.parse(wideZoom11.json).mode).toBe("province");

    const wideZoom15 = await requestClusters({ bbox: "-120,-10,120,30", zoom: "15" });
    expect(wideZoom15.status).toBe(200);
    expect(MapClustersResponseSchema.parse(wideZoom15.json).mode).toBe("province");

    // Kiểm tra cache làm tròn bbox 2 chữ số thập phân (105.751.. và 105.754.. cùng ra 105.75..)
    await seedStory(db, {
      authorId,
      category: "STREET_LIFE",
      provinceCode: "01",
      displayLat: cell2Lat + 0.0002,
      displayLng: cell2Lng + 0.0002,
      h3Res7: cell2H3,
      wardDisplayName: "Phường Quảng An",
    });

    nowMs += 10_000;
    const hitRounded = await requestClusters({ bbox: "105.754,20.984,105.924,21.124", zoom: "11" });
    const hitParsed = MapClustersResponseSchema.parse(hitRounded.json);
    if (hitParsed.mode !== "cell") throw new Error("Expected cell mode");
    expect(hitParsed.clusters.find((c) => c.h3 === cell2H3)?.story_count).toBe(1);

    // User đã đăng nhập KHÔNG dùng cache của khách → thấy ngay 2 truyện ở ô cell2.
    const loggedViewer = await seedUser(db);
    const noCacheAuth = await requestClusters(
      { bbox: "105.754,20.984,105.924,21.124", zoom: "11" },
      { "x-test-user-id": loggedViewer },
    );
    const noCacheAuthParsed = MapClustersResponseSchema.parse(noCacheAuth.json);
    if (noCacheAuthParsed.mode !== "cell") throw new Error("Expected cell mode");
    expect(noCacheAuthParsed.clusters.find((c) => c.h3 === cell2H3)?.story_count).toBe(2);
  });

  it("tầng 3 (pins): unlock_state (LOCKED/UNLOCKED/OWN), sort hot vs new, ẩn truyện chưa xuất bản, ẩn tác giả bị chặn 2 chiều, optional auth an toàn và không cache pins", async () => {
    await clearMapTables();
    const authorA = await seedUser(db);
    const authorB = await seedUser(db);
    const authorBlockedByViewer = await seedUser(db);
    const authorWhoBlockedViewer = await seedUser(db);
    const viewer = await seedUser(db);

    const bbox = "105.84,21.02,105.87,21.04";

    const storyHotOlder = await seedStory(db, {
      authorId: authorA,
      title: "Truyện nổi bật nhất phố cổ",
      provinceCode: "01",
      displayLat: 21.0285,
      displayLng: 105.8542,
      trendingScore: 95,
      publishedAt: "2026-11-20T08:00:00Z",
    });
    const storyNewerLowerHot = await seedStory(db, {
      authorId: authorB,
      title: "Truyện mới đăng sáng nay",
      provinceCode: "01",
      displayLat: 21.0295,
      displayLng: 105.8552,
      trendingScore: 15,
      publishedAt: "2026-11-24T06:00:00Z",
    });
    const storyByViewer = await seedStory(db, {
      authorId: viewer,
      title: "Truyện của chính người xem",
      provinceCode: "01",
      displayLat: 21.0305,
      displayLng: 105.8562,
      trendingScore: 50,
      publishedAt: "2026-11-22T08:00:00Z",
    });

    // Hai truyện của người bị chặn theo hai chiều.
    const storyFromBlocked = await seedStory(db, {
      authorId: authorBlockedByViewer,
      title: "Truyện từ tác giả bị người xem chặn",
      provinceCode: "01",
      displayLat: 21.031,
      displayLng: 105.857,
      trendingScore: 120,
      publishedAt: "2026-11-24T07:00:00Z",
    });
    const storyFromBlocker = await seedStory(db, {
      authorId: authorWhoBlockedViewer,
      title: "Truyện từ tác giả đã chặn người xem",
      provinceCode: "01",
      displayLat: 21.0315,
      displayLng: 105.8575,
      trendingScore: 110,
      publishedAt: "2026-11-24T07:30:00Z",
    });

    // Các trạng thái không được xuất hiện trên bản đồ.
    for (const hiddenStatus of [
      "DRAFT",
      "PENDING_MODERATION",
      "NEEDS_REVISION",
      "REJECTED",
      "HIDDEN_PENDING_REVIEW",
      "REMOVED",
    ] as const) {
      await seedStory(db, {
        authorId: authorA,
        title: `Truyện ẩn ${hiddenStatus}`,
        provinceCode: "01",
        displayLat: 21.032,
        displayLng: 105.858,
        status: hiddenStatus,
      });
    }

    // Viewer mở khóa storyHotOlder, chặn authorBlockedByViewer, và bị authorWhoBlockedViewer chặn.
    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
       VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20)`,
      [viewer, storyHotOlder],
    );
    await db.query(`INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`, [
      viewer,
      authorBlockedByViewer,
    ]);
    await db.query(`INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`, [
      authorWhoBlockedViewer,
      viewer,
    ]);
    await scheduler.refreshNow();

    // 1. Khách vãng lai (không gửi header xác thực) → tất cả 5 truyện PUBLISHED đều LOCKED + Cache-Control public 30s.
    const guestRes = await requestClusters({ bbox, zoom: "14.7", sort: "hot" });
    expect(guestRes.status).toBe(200);
    expect(guestRes.cacheControl).toBe("public, max-age=30");
    const guestParsed = MapClustersResponseSchema.parse(guestRes.json);
    expect(guestParsed.mode).toBe("pins");
    if (guestParsed.mode !== "pins") throw new Error("Expected pins mode");
    expect(guestParsed.truncated).toBe(false);
    expect(guestParsed.pins).toHaveLength(5);
    expect(guestParsed.pins.every((p) => p.unlock_state === "LOCKED")).toBe(true);
    expect(guestParsed.pins.map((p) => p.id)).toEqual([
      storyFromBlocked,
      storyFromBlocker,
      storyHotOlder,
      storyByViewer,
      storyNewerLowerHot,
    ]);

    // 1b. Gửi Authorization hết hạn / không hợp lệ → 401 UNAUTHENTICATED (không nuốt thành khách).
    const invalidAuthRes = await requestClusters(
      { bbox, zoom: "14.7", sort: "hot" },
      { Authorization: "Bearer expired-or-invalid-token" },
    );
    expect(invalidAuthRes.status).toBe(401);
    expect(ErrorBodySchema.parse(invalidAuthRes.json).error.code).toBe("UNAUTHENTICATED");

    // 2. Viewer đã đăng nhập (sort=hot): ẩn 2 truyện bị chặn hai chiều, phân biệt đúng UNLOCKED / OWN / LOCKED + private, no-store.
    const viewerHotRes = await requestClusters({ bbox, zoom: "15", sort: "hot" }, { "x-test-user-id": viewer });
    expect(viewerHotRes.status).toBe(200);
    expect(viewerHotRes.cacheControl).toBe("private, no-store");
    const viewerHot = MapClustersResponseSchema.parse(viewerHotRes.json);
    if (viewerHot.mode !== "pins") throw new Error("Expected pins mode");
    expect(viewerHot.pins.map((p) => ({ id: p.id, state: p.unlock_state }))).toEqual([
      { id: storyHotOlder, state: "UNLOCKED" },
      { id: storyByViewer, state: "OWN" },
      { id: storyNewerLowerHot, state: "LOCKED" },
    ]);

    // 3. Viewer với sort=new: sắp theo published_at DESC.
    const viewerNewRes = await requestClusters({ bbox, zoom: "15", sort: "new" }, { "x-test-user-id": viewer });
    const viewerNew = MapClustersResponseSchema.parse(viewerNewRes.json);
    if (viewerNew.mode !== "pins") throw new Error("Expected pins mode");
    expect(viewerNew.pins.map((p) => p.id)).toEqual([storyNewerLowerHot, storyByViewer, storyHotOlder]);

    // 4. Chặn hai chiều cũng ẩn khỏi mode 'province' và 'cell' cho viewer (trong khi khách vẫn thấy đủ 5).
    const guestProv = MapClustersResponseSchema.parse(
      (await requestClusters({ bbox: "102,8,110,23.5", zoom: "6" })).json,
    );
    const viewerProv = MapClustersResponseSchema.parse(
      (await requestClusters({ bbox: "102,8,110,23.5", zoom: "6" }, { "x-test-user-id": viewer })).json,
    );
    if (guestProv.mode !== "province" || viewerProv.mode !== "province") throw new Error("Expected province mode");
    expect(guestProv.clusters.find((c) => c.province_code === "01")?.story_count).toBe(5);
    expect(viewerProv.clusters.find((c) => c.province_code === "01")?.story_count).toBe(3);

    const viewerCell = MapClustersResponseSchema.parse(
      (await requestClusters({ bbox: "105.8,21.0,105.9,21.06", zoom: "12" }, { "x-test-user-id": viewer })).json,
    );
    if (viewerCell.mode !== "cell") throw new Error("Expected cell mode");
    const totalCellCount = viewerCell.clusters.reduce((sum, c) => sum + c.story_count, 0);
    expect(totalCellCount).toBe(3);

    // 5. Tài khoản DELETED → 401 UNAUTHENTICATED; SUSPENDED → 403 FORBIDDEN (nhất quán resolveOptionalAuthenticatedActor).
    const deletedUser = await seedUser(db, { status: "DELETED" });
    const deletedRes = await requestClusters({ bbox, zoom: "15" }, { "x-test-user-id": deletedUser });
    expect(deletedRes.status).toBe(401);
    expect(ErrorBodySchema.parse(deletedRes.json).error.code).toBe("UNAUTHENTICATED");

    const suspendedUser = await seedUser(db, { status: "SUSPENDED" });
    const suspendedRes = await requestClusters({ bbox, zoom: "15" }, { "x-test-user-id": suspendedUser });
    expect(suspendedRes.status).toBe(403);
    expect(ErrorBodySchema.parse(suspendedRes.json).error.code).toBe("FORBIDDEN");

    // 6. Không cache mode 'pins' ngay cả với khách: thêm 1 truyện mới ở cùng thời điểm clock → hiện ngay lập tức.
    await seedStory(db, {
      authorId: authorA,
      title: "Truyện mới không bị kẹt cache pins",
      provinceCode: "01",
      displayLat: 21.0288,
      displayLng: 105.8548,
      trendingScore: 200,
    });
    const guestAfterInsert = MapClustersResponseSchema.parse(
      (await requestClusters({ bbox, zoom: "15" })).json,
    );
    if (guestAfterInsert.mode !== "pins") throw new Error("Expected pins mode");
    expect(guestAfterInsert.pins).toHaveLength(6);
  });

  it("cắt trần 300 ghim: 305 truyện trong 1 khung nhỏ → trả đúng 300 ghim và truncated = true", async () => {
    await clearMapTables();
    const authorId = await seedUser(db);

    const baseLat = 16.0544;
    const baseLng = 108.2022;
    const h3Res7 = latLngToCell(baseLat, baseLng, 7);
    const h3Res9 = latLngToCell(baseLat, baseLng, 9);

    // Chèn hàng loạt 305 truyện PUBLISHED trong khung nhỏ quanh Đà Nẵng.
    const values: string[] = [];
    const params: unknown[] = [authorId, h3Res7, h3Res9, BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA];
    for (let i = 0; i < 305; i += 1) {
      const slug = `bulk-pin-${i}-${randomUUID().slice(0, 8)}`;
      const lat = baseLat + (i % 20) * 0.0005;
      const lng = baseLng + Math.floor(i / 20) * 0.0005;
      const pIdx = params.length + 1;
      params.push(slug, `Truyện Đà Nẵng #${i}`, lng, lat, i);
      values.push(
        `($1::uuid, $${pIdx}, $${pIdx + 1}, 'STREET_LIFE', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK', ` +
          `ST_SetSRID(ST_MakePoint($${pIdx + 2}::float8, $${pIdx + 3}::float8), 4326)::geography, ` +
          `100, $2, $3, '48', 'Phường Hải Châu', 'Khu vực cầu Rồng', 'Đọc thử.', 350, 105, $4::int, ` +
          `'PUBLISHED', $${pIdx + 4}::float8, now())`,
      );
    }

    await db.query(
      `INSERT INTO stories (
         author_id, slug, title, category, origin_declaration, location_type,
         display_geog, unlock_radius_m, h3_res7, h3_res9, province_code,
         ward_display_name, place_label, hook_preview_content, word_count,
         reading_time_sec, price_dom_lua, status, trending_score, published_at
       ) VALUES ${values.join(",")}`,
      params,
    );

    const res = await requestClusters({
      bbox: "108.19,16.04,108.23,16.08",
      zoom: "15",
      sort: "hot",
    });
    expect(res.status).toBe(200);
    const parsed = MapClustersResponseSchema.parse(res.json);
    expect(parsed.mode).toBe("pins");
    if (parsed.mode !== "pins") throw new Error("Expected pins mode");
    expect(parsed.pins).toHaveLength(300);
    expect(parsed.truncated).toBe(true);
    // Đảm bảo trả đúng top 300 theo trending_score DESC (truyện #304 đứng đầu).
    expect(parsed.pins[0]?.title).toBe("Truyện Đà Nẵng #304");
  });

  it("chống rò rỉ (expectNoLeak): truyện vùng mờ có tọa độ gốc khác biệt rõ → cả 3 chế độ không bao giờ lộ tọa độ gốc hay cột nhạy cảm", async () => {
    await clearMapTables();
    const authorId = await seedUser(db);
    const readerId = await seedUser(db);

    const rawLat = 16.469123;
    const rawLng = 107.594876;
    const displayLat = 16.471234;
    const displayLng = 107.596111;
    const secretBody = "BI_MAT_TOAN_VAN_HUE_KHONG_DUOC_RO_RI";

    const storyId = await seedStory(db, {
      authorId,
      title: "Chuyện vùng mờ bên dòng Hương",
      locationType: "FUZZY_ZONE",
      provinceCode: "46",
      displayLat,
      displayLng,
      rawLat,
      rawLng,
      wardDisplayName: "Phường Phú Hội",
      placeLabel: "Khu vực bờ nam sông Hương",
      bodyContent: secretBody,
    });
    await scheduler.refreshNow();

    const forbiddenSecrets = [
      "16.469123",
      "107.594876",
      "16.4691",
      "107.5948",
      secretBody,
      authorId,
    ];

    const checks = [
      { bbox: "102,8,110,23.5", zoom: "6", expectedMode: "province" as const },
      { bbox: "107.5,16.4,107.7,16.55", zoom: "12", expectedMode: "cell" as const },
      { bbox: "107.58,16.45,107.62,16.49", zoom: "15", expectedMode: "pins" as const },
    ];

    for (const headers of [{}, { "x-test-user-id": readerId }, { "x-test-user-id": authorId }]) {
      for (const check of checks) {
        const res = await requestClusters({ bbox: check.bbox, zoom: check.zoom }, headers);
        expect(res.status).toBe(200);
        const parsed = MapClustersResponseSchema.parse(res.json);
        expect(parsed.mode).toBe(check.expectedMode);
        expectNoLeak(res.json, forbiddenSecrets);

        if (parsed.mode === "pins") {
          const pin = parsed.pins.find((p) => p.id === storyId);
          expect(pin).toBeDefined();
          if (!pin) continue;
          expect(pin.lat).toBeCloseTo(displayLat, 5);
          expect(pin.lng).toBeCloseTo(displayLng, 5);
          expect(Math.abs(pin.lat - rawLat)).toBeGreaterThan(0.001);
          expect(Math.abs(pin.lng - rawLng)).toBeGreaterThan(0.001);
        }
      }
    }
  });

  it("MapRefreshScheduler ưu tiên SELECT refresh_map_province_clusters(), dự phòng khi 42883/0A000/55000 và giữ cờ dirty khi gặp 42501/lỗi kết nối", async () => {
    const executedSql: string[] = [];
    const fallbackDb: SqlExecutor = {
      async query(sql: string) {
        executedSql.push(sql);
        if (sql.includes("refresh_map_province_clusters")) {
          const err = Object.assign(new Error("function refresh_map_province_clusters() does not exist"), {
            code: "42883",
          });
          throw err;
        }
        return { rows: [] };
      },
      async transaction(fn) {
        return fn(fallbackDb);
      },
    };
    const localScheduler = new MapRefreshScheduler(fallbackDb);
    localScheduler.markDirty();
    const res = await localScheduler.refreshIfDirty();
    expect(res).toEqual({ refreshed: true, strategy: "non_concurrent" });
    expect(localScheduler.isDirty()).toBe(false);
    expect(executedSql).toEqual([
      "SELECT refresh_map_province_clusters()",
      "REFRESH MATERIALIZED VIEW map_province_clusters",
    ]);

    // Lỗi quyền 42501 KHÔNG được dự phòng sang REFRESH thường, phải ném lỗi và giữ dirty = true.
    const permSql: string[] = [];
    const permDeniedDb: SqlExecutor = {
      async query(sql: string) {
        permSql.push(sql);
        throw Object.assign(new Error("permission denied for function refresh_map_province_clusters"), {
          code: "42501",
        });
      },
      async transaction(fn) {
        return fn(permDeniedDb);
      },
    };
    const permScheduler = new MapRefreshScheduler(permDeniedDb);
    permScheduler.markDirty();
    await expect(permScheduler.refreshIfDirty()).rejects.toThrow("permission denied");
    expect(permScheduler.isDirty()).toBe(true);
    expect(permSql).toEqual(["SELECT refresh_map_province_clusters()"]);

    const failingDb: SqlExecutor = {
      async query() {
        throw new Error("connection lost");
      },
      async transaction(fn) {
        return fn(failingDb);
      },
    };
    const failingScheduler = new MapRefreshScheduler(failingDb);
    failingScheduler.markDirty();
    await expect(failingScheduler.refreshIfDirty()).rejects.toThrow("connection lost");
    expect(failingScheduler.isDirty()).toBe(true);
  });
});
