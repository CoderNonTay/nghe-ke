import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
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
  DEMO_AUDIO_ALLOWLIST,
  ErrorBodySchema,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";

const API_ROOT = fileURLToPath(new URL("..", import.meta.url));
const ORIGINAL_ENV = { ...process.env };
const AFTER_CUT_SENTINEL = "@@AUDIO-TEST-SAU-DIEM-CAT@@";

function restoreEnv(): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
}

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      collectFiles(full, out);
    } else if (/\.(ts|tsx|js)$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

async function seedUser(db: SqlExecutor): Promise<{ id: string }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, role, status, referral_code, phone_verified_at
     ) VALUES ($1, $2, 'MEMBER', 'ACTIVE', $3, now())
     RETURNING id`,
    [`audio_u_${short}`, `Người nghe ${short}`, short.toUpperCase()],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng fixture.");
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 60)`, [id]);
  return { id };
}

async function seedPublishedStory(
  db: SqlExecutor,
  authorId: string,
  params: {
    title?: string;
    slug?: string;
    provinceCode?: string;
    placeLabel?: string;
    rawLat?: number;
    rawLng?: number;
  } = {},
): Promise<{ id: string; slug: string; rawLat: number; rawLng: number }> {
  const id = randomUUID();
  const short = id.replace(/-/g, "").slice(-8);
  const slug = params.slug ?? `o-quan-chuong-dem-${short}`;
  const rawLat = params.rawLat ?? 21.036521;
  const rawLng = params.rawLng ?? 105.854819;
  const intro = Array.from(
    { length: 4 },
    () =>
      "Canh ba sương sông Hồng trùm xuống vòm gạch cổ Ô Quan Chưởng, người gác đêm nghe tiếng guốc gỗ vang vọng từ đầu phố Hàng Chiếu.",
  ).join(" ");
  const tail = Array.from(
    { length: 8 },
    (_, idx) =>
      `Đoạn kể sâu hơn phía sau lớp niêm phong ký ức ${idx === 3 ? AFTER_CUT_SENTINEL : ""}`,
  ).join(" ");
  const body = `${intro}\n\n${tail}`;
  const preview = cutStoryPreview(body);
  const pin = computeDisplayLocation({
    rawLat,
    rawLng,
    locationType: "PUBLIC_LANDMARK",
    isWardUrban: true,
  });

  await db.query(
    `INSERT INTO stories (
       id, author_id, slug, title, category, origin_declaration, source_note,
       location_type, display_geog, unlock_radius_m, h3_res7, h3_res9,
       province_code, ward_code, ward_display_name, place_label, hook_preview_content,
       word_count, reading_time_sec, price_dom_lua, price_xu_vang, is_premium,
       status, published_at
     ) VALUES (
       $1::uuid, $2::uuid, $3, $4, 'CULTURE_HISTORY', 'REAL_HISTORICAL', 'Tư liệu phố cổ',
       'PUBLIC_LANDMARK', ST_SetSRID(ST_MakePoint($5::float8, $6::float8), 4326)::geography,
       $7::int, $8, $9, $10, '00070', 'Phường Hoàn Kiếm', $11, $12,
       $13::int, $14::int, 20, 10, false, 'PUBLISHED', '2026-12-20T12:00:00.000Z'
     )`,
    [
      id,
      authorId,
      slug,
      params.title ?? "Ô Quan Chưởng đêm giao canh",
      pin.displayLng,
      pin.displayLat,
      pin.unlockRadiusM,
      latLngToCell(pin.displayLat, pin.displayLng, 7),
      latLngToCell(pin.displayLat, pin.displayLng, 9),
      params.provinceCode ?? "01",
      params.placeLabel ?? "Ô Quan Chưởng",
      preview.previewText,
      preview.totalWordCount,
      preview.estimatedReadingSeconds,
    ],
  );

  await db.query(
    `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`,
    [id, body],
  );
  await db.query(
    `INSERT INTO story_locations_private (story_id, raw_submitted_geog, author_location_note)
     VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography, 'Nội bộ')`,
    [id, rawLng, rawLat],
  );

  return { id, slug, rawLat, rawLng };
}

describe("@nghe-ke/api — AudioModule Streaming, Catalog & Story Audio Meta (R3)", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);

    const mod = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue({ now: () => new Date("2026-12-28T03:00:00.000Z") })
      .compile();

    app = mod.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  }, 120_000);

  afterEach(async () => {
    restoreEnv();
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  it("GET /api/v1/audio/catalog trả đủ 5 giọng vùng miền, 8 tập Radio, 5 tập kinh dị & đường dẫn /audio/stream/:id", async () => {
    const res = await fetch(`${baseUrl}/audio/catalog`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");

    const json = (await res.json()) as {
      voices: Array<{ id: string }>;
      episodes: Array<{ id: string; streamPath: string }>;
      horrorEpisodes: Array<{ id: string; streamPath: string }>;
      voiceSamples: Array<{ id: string; streamPath: string }>;
      abComparisons: Array<{ id: string }>;
    };

    expect(json.voices).toHaveLength(5);
    expect(json.episodes).toHaveLength(8);
    expect(json.horrorEpisodes).toHaveLength(5);
    expect(json.voiceSamples.length).toBeGreaterThanOrEqual(11);
    expect(json.abComparisons).toHaveLength(3);
    for (const ep of json.episodes) {
      expect(ep.streamPath).toBe(`/audio/stream/${ep.id}`);
    }
  });

  it("GET /api/v1/audio/stream/:id hỗ trợ 200 OK, 206 Partial Content Range, 400 INVALID_AUDIO_ID, 416 out-of-range & 404 AUDIO_NOT_FOUND", async () => {
    const badIds = [
      "../secret",
      "unknown-track",
      "00",
      "09",
      "v6-s01-fake",
      "01.m4a",
      "wsp-h01/../02",
    ];
    for (const badId of badIds) {
      const res = await fetch(`${baseUrl}/audio/stream/${encodeURIComponent(badId)}`);
      expect(res.status, `ID ${badId} phải bị chặn 400`).toBe(400);
      const err = ErrorBodySchema.parse(await res.json());
      expect(err.error.code).toBe("INVALID_AUDIO_ID");
    }

    const tempAudioDir = await mkdtemp(join(tmpdir(), "ngheke-api-audio-"));
    tempDirs.push(tempAudioDir);
    const sampleBytes = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20, 0x11, 0x22, 0x33,
      0x44,
    ]);
    const trackFile = DEMO_AUDIO_ALLOWLIST["v6-s01-bac-nam"];
    if (!trackFile) throw new Error("Missing allowlist entry for v6-s01-bac-nam");
    await writeFile(join(tempAudioDir, trackFile), sampleBytes);

    process.env.AUDIO_STORAGE_DIR = tempAudioDir;

    // 1. Full stream 200 OK
    const fullRes = await fetch(`${baseUrl}/audio/stream/v6-s01-bac-nam`);
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers.get("content-type")).toBe("audio/mp4");
    expect(fullRes.headers.get("accept-ranges")).toBe("bytes");
    expect(fullRes.headers.get("content-length")).toBe(String(sampleBytes.byteLength));
    expect(new Uint8Array(await fullRes.arrayBuffer())).toEqual(sampleBytes);

    // 2. Range stream 206 Partial Content
    const partialRes = await fetch(`${baseUrl}/audio/stream/v6-s01-bac-nam`, {
      headers: { Range: "bytes=2-7" },
    });
    expect(partialRes.status).toBe(206);
    expect(partialRes.headers.get("content-range")).toBe(
      `bytes 2-7/${sampleBytes.byteLength}`,
    );
    expect(partialRes.headers.get("content-length")).toBe("6");
    expect(new Uint8Array(await partialRes.arrayBuffer())).toEqual(sampleBytes.subarray(2, 8));

    // 3. Out-of-range -> 416
    const oobRes = await fetch(`${baseUrl}/audio/stream/v6-s01-bac-nam`, {
      headers: { Range: "bytes=999-1200" },
    });
    expect(oobRes.status).toBe(416);
    expect(oobRes.headers.get("content-range")).toBe(`bytes */${sampleBytes.byteLength}`);

    // 4. Hợp lệ nhưng chưa có file trên đĩa -> 404 AUDIO_NOT_FOUND
    const missingRes = await fetch(`${baseUrl}/audio/stream/03`);
    expect(missingRes.status).toBe(404);
    const missingBody = ErrorBodySchema.parse(await missingRes.json());
    expect(missingBody.error.code).toBe("AUDIO_NOT_FOUND");

    // 5. Production fail-closed khi không bật ENABLE_DEMO_AUDIO và không đặt AUDIO_STORAGE_DIR
    delete process.env.AUDIO_STORAGE_DIR;
    delete process.env.ENABLE_DEMO_AUDIO;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    const prodBlocked = await fetch(`${baseUrl}/audio/stream/v6-s01-bac-nam`);
    expect(prodBlocked.status).toBe(404);
  });

  it("GET /api/v1/stories/:idOrSlug/audio-meta phân quyền companion_preview vs full và module audio tuyệt đối không chạm bảng hạn chế", async () => {
    const author = await seedUser(db);
    const unlockedReader = await seedUser(db);
    const lockedReader = await seedUser(db);
    const story = await seedPublishedStory(db, author.id);

    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
       VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20)`,
      [unlockedReader.id, story.id],
    );

    // 1. Khách -> companion_preview
    const guestRes = await fetch(`${baseUrl}/stories/${story.slug}/audio-meta`);
    expect(guestRes.status).toBe(200);
    expect(guestRes.headers.get("cache-control")).toBe("public, max-age=60");
    const guestMeta = (await guestRes.json()) as {
      storyId: string;
      accessMode: string;
      voices: Array<{ voiceId: string; streamPath: string }>;
    };
    expect(guestMeta.storyId).toBe(story.id);
    expect(guestMeta.accessMode).toBe("companion_preview");
    expect(guestMeta.voices).toHaveLength(5);
    expect(JSON.stringify(guestMeta)).not.toContain(AFTER_CUT_SENTINEL);
    expect(JSON.stringify(guestMeta)).not.toContain(String(story.rawLat));

    // 2. Thành viên chưa mở khóa -> companion_preview
    const lockedRes = await fetch(`${baseUrl}/stories/${story.id}/audio-meta`, {
      headers: { "x-test-user-id": lockedReader.id },
    });
    expect(lockedRes.status).toBe(200);
    expect(lockedRes.headers.get("cache-control")).toBe("private, no-store");
    const lockedMeta = (await lockedRes.json()) as { accessMode: string };
    expect(lockedMeta.accessMode).toBe("companion_preview");

    // 3. Thành viên đã mở khóa -> full
    const unlockedRes = await fetch(`${baseUrl}/stories/${story.id}/audio-meta`, {
      headers: { "x-test-user-id": unlockedReader.id },
    });
    expect(unlockedRes.status).toBe(200);
    const unlockedMeta = (await unlockedRes.json()) as { accessMode: string };
    expect(unlockedMeta.accessMode).toBe("full");

    // 4. Tác giả -> full
    const authorRes = await fetch(`${baseUrl}/stories/${story.slug}/audio-meta`, {
      headers: { "x-test-user-id": author.id },
    });
    expect(authorRes.status).toBe(200);
    const authorMeta = (await authorRes.json()) as { accessMode: string };
    expect(authorMeta.accessMode).toBe("full");

    // 5. Quét mã nguồn module audio bảo đảm không nhắc tới bảng/cột hạn chế
    const audioFiles = collectFiles(join(API_ROOT, "src/modules/audio"));
    expect(audioFiles.length).toBeGreaterThanOrEqual(3);
    const restrictedPattern = new RegExp(
      [
        "story_bodies",
        "story_locations_private",
        "story_audio_private",
        "phone_encrypted",
        "phone_hash",
        "compliance_account_archives",
        "compliance_security_logs",
      ].join("|"),
      "i",
    );
    for (const file of audioFiles) {
      const content = readFileSync(file, "utf8");
      expect(restrictedPattern.test(content), `${file} chạm định danh nhạy cảm`).toBe(false);
    }
  });
});
