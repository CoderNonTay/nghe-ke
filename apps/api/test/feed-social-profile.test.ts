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
  BUSINESS_RULES,
  computeDisplayLocation,
  cutStoryPreview,
  ErrorBodySchema,
  BookmarksPageSchema as SharedBookmarksPageSchema,
  CreatorStatsSchema as SharedCreatorStatsSchema,
  FeedPageSchema as SharedFeedPageSchema,
  FollowResultSchema as SharedFollowResultSchema,
  MediaUploadResponseSchema as SharedMediaUploadResponseSchema,
  PublicProfileSchema as SharedPublicProfileSchema,
  ReactionResultSchema as SharedReactionResultSchema,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../src/common/db.tokens.js";
import { UnifiedErrorFilter } from "../src/common/unified-error.filter.js";
import { CreatorStatsController } from "../src/modules/account/creator-stats.controller.js";
import {
  computeCrc32,
  InMemoryMediaObjectStore,
  MAX_IMAGE_DIMENSION,
  MAX_MEDIA_UPLOAD_BYTES,
  MEDIA_STORE_TOKEN,
  SafeBinaryMetadataStripper,
} from "../src/modules/account/media-stripper.js";
import {
  MEDIA_UPLOAD_RATE_LIMIT,
  MediaUploadController,
} from "../src/modules/account/media-upload.controller.js";
import { PublicProfileController } from "../src/modules/account/public-profile.controller.js";
import { FeedController } from "../src/modules/feed/feed.controller.js";
import { FeedService } from "../src/modules/feed/feed.service.js";
import { TrendingJob } from "../src/modules/feed/trending.job.js";
import { BookmarksController } from "../src/modules/social/bookmarks.controller.js";
import { FollowsController } from "../src/modules/social/follows.controller.js";
import { ReactionsController } from "../src/modules/social/reactions.controller.js";
import { SocialService } from "../src/modules/social/social.service.js";

const AFTER_CUT_SENTINEL = "@@NOI-DUNG-SAU-DIEM-CAT@@";

const FORBIDDEN_RESPONSE_KEYS = new Set([
  "raw_submitted_geog",
  "raw_lat",
  "raw_lng",
  "full_body_content",
  "editor_telemetry",
  "author_location_note",
  "email",
  "phone",
  "phone_last3",
  "phone_hash",
  "phone_encrypted",
  "wallet",
  "dom_lua_balance",
  "xu_vang",
  "xu_vang_balance",
  "xu_vang_price",
  "price_xu_vang",
  "ngoc_ke",
  "ngoc_ke_balance",
  "ngoc_ke_pending",
  "vip_included",
  "is_premium",
  "passport",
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
  for (const forbidden of fixtures.forbiddenStrings ?? []) {
    expect(serialized).not.toContain(forbidden);
  }
  for (const coord of fixtures.rawCoords ?? []) {
    expect(serialized).not.toContain(String(coord.lat));
    expect(serialized).not.toContain(String(coord.lng));
  }
}

function makeBodyWithSentinel(): string {
  const openingSentence =
    "Sớm mai trên dốc đá sương mù, mùi cà phê rang quyện vào gió lạnh làm dịu lại cả một góc phố yên bình nằm bên hồ nước lặng.";
  const tailSentence =
    "Mãi tới tận mùa mưa năm sau, người giữ chìa khóa thư viện cũ mới mở ngăn tủ cuối cùng và kể lại bí mật cất giấu nhiều thập kỷ.";
  const intro = Array.from({ length: 4 }, () => openingSentence).join(" ");
  const rest = Array.from({ length: 8 }, (_, idx) =>
    idx === 3 ? `${tailSentence} ${AFTER_CUT_SENTINEL}` : tailSentence,
  ).join(" ");
  return `${intro}\n\n${rest}`;
}

async function seedUser(
  db: SqlExecutor,
  opts: {
    username?: string;
    displayName?: string;
    email?: string | null;
    bio?: string | null;
    avatarUrl?: string | null;
    status?: "ACTIVE" | "SUSPENDED" | "DELETED";
    isFoundingCreator?: boolean;
    phoneHash?: string | null;
  } = {},
): Promise<{ id: string; username: string; email: string | null }> {
  const short = randomUUID().replace(/-/g, "").slice(0, 10);
  const username = opts.username ?? `u_${short}`;
  const email = opts.email === undefined ? `${username}@secret.ngheke.vn` : opts.email;
  const res = await db.query<{ id: string }>(
    `INSERT INTO users (
       username, display_name, email, avatar_url, bio, status,
       is_founding_creator, phone_hash, phone_verified_at, referral_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now(), $9)
     RETURNING id`,
    [
      username,
      opts.displayName ?? `Người kể ${short}`,
      email,
      opts.avatarUrl === undefined ? `https://cdn.ngheke.vn/avatars/${short}.webp` : opts.avatarUrl,
      opts.bio === undefined ? "Yêu chuyện phố cũ" : opts.bio,
      opts.status ?? "ACTIVE",
      opts.isFoundingCreator ?? false,
      opts.phoneHash ?? null,
      short.toUpperCase(),
    ],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("Không tạo được người dùng fixture.");
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 120)`, [id]);
  return { id, username, email };
}

async function seedStory(
  db: SqlExecutor,
  params: {
    authorId: string;
    title?: string;
    provinceCode?: string;
    status?: "DRAFT" | "PENDING_MODERATION" | "PUBLISHED" | "HIDDEN_PENDING_REVIEW" | "REMOVED";
    rawLat?: number;
    rawLng?: number;
    trendingScore?: number;
    unlockCount?: number;
    completeReadCount?: number;
    publishedAt?: string | null;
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
  const slug = `truyen-xa-hoi-${short}`;
  const rawLat = params.rawLat ?? 16.067891;
  const rawLng = params.rawLng ?? 108.221357;
  const fullBody = makeBodyWithSentinel();
  const preview = cutStoryPreview(fullBody);
  expect(preview.previewText).not.toContain(AFTER_CUT_SENTINEL);

  const pin = computeDisplayLocation({
    rawLat,
    rawLng,
    locationType: "FUZZY_ZONE",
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
       province_code, ward_display_name, place_label, hook_preview_content,
       word_count, reading_time_sec, price_dom_lua, price_xu_vang, is_premium,
       status, unlock_count, complete_read_count, trending_score, published_at
     ) VALUES (
       $1::uuid, $2::uuid, $3, $4, 'CULTURE_HISTORY', 'ORAL_FOLKLORE', NULL,
       'FUZZY_ZONE', ST_SetSRID(ST_MakePoint($5::float8, $6::float8), 4326)::geography, $7::int, $8, $9,
       $10, 'Phường Hải Châu', 'Khu vực bờ sông Hàn', $11,
       $12::int, $13::int, 20, 10, false,
       $14, $15::int, $16::int, $17::float8, $18::timestamptz
     )`,
    [
      id,
      params.authorId,
      slug,
      params.title ?? `Ký ức phố cổ ${short}`,
      pin.displayLng,
      pin.displayLat,
      pin.unlockRadiusM,
      h3Res7,
      h3Res9,
      params.provinceCode ?? "48",
      preview.previewText,
      preview.totalWordCount,
      preview.estimatedReadingSeconds,
      status,
      params.unlockCount ?? 0,
      params.completeReadCount ?? 0,
      params.trendingScore ?? 0,
      publishedAt,
    ],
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

function buildJpegSegment(marker: number, payload: Buffer): Buffer {
  const seg = Buffer.alloc(4 + payload.length);
  seg[0] = 0xff;
  seg[1] = marker;
  seg.writeUInt16BE(payload.length + 2, 2);
  payload.copy(seg, 4);
  return seg;
}

/** Tạo tệp JPEG hợp lệ có chèn khối APP1 EXIF GPS, APP13 IPTC, COM và byte đuôi sau EOI. */
function createJpegWithExifGps(exifText: string): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  const app1Exif = buildJpegSegment(0xe1, Buffer.from(exifText, "utf8"));
  const app13Iptc = buildJpegSegment(0xed, Buffer.from("Photoshop 3.0\0IPTC_SECRET", "utf8"));
  const com = buildJpegSegment(0xfe, Buffer.from("Binh luan rieng tu GPS", "utf8"));
  const dqt = buildJpegSegment(0xdb, Buffer.alloc(65, 16));
  // SOF0 8-bit, 1x1, 1 component
  const sof0 = buildJpegSegment(
    0xc0,
    Buffer.from([0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00]),
  );
  const dht = buildJpegSegment(0xc4, Buffer.from([0x00, ...Array(16).fill(0)]));
  const sosHeader = buildJpegSegment(0xda, Buffer.from([0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]));
  // Dữ liệu nén entropy gồm cả byte-stuffing 0xFF 0x00 để kiểm parser không cắt nhầm
  const scanData = Buffer.from([0x12, 0xff, 0x00, 0x34, 0x56, 0x78]);
  const eoi = Buffer.from([0xff, 0xd9]);
  const trailingJunk = Buffer.from("TRAILING_GPS_AFTER_EOI", "utf8");
  return Buffer.concat([soi, app1Exif, app13Iptc, com, dqt, sof0, dht, sosHeader, scanData, eoi, trailingJunk]);
}

function buildPngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(computeCrc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/** Tạo tệp PNG hợp lệ kèm các chunk siêu dữ liệu `eXIf`, `tEXt`, `iTXt` chứa GPS. */
function createPngWithMetadata(gpsText: string): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // IHDR: 1x1, 8-bit RGB
  const ihdrData = Buffer.from([
    0x00, 0x00, 0x00, 0x01,
    0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00,
  ]);
  const ihdr = buildPngChunk("IHDR", ihdrData);
  const exif = buildPngChunk("eXIf", Buffer.from(`MM\0*\0\0\0\x08${gpsText}`, "utf8"));
  const textChunk = buildPngChunk("tEXt", Buffer.from(`GPSLocation\0${gpsText}`, "utf8"));
  const itxtChunk = buildPngChunk("iTXt", Buffer.from(`Comment\0\0\0\0\0${gpsText}`, "utf8"));
  const idat = buildPngChunk(
    "IDAT",
    Buffer.from([0x78, 0x9c, 0x63, 0x60, 0x60, 0x60, 0x00, 0x00, 0x00, 0x04, 0x00, 0x01]),
  );
  const iend = buildPngChunk("IEND", Buffer.alloc(0));
  return Buffer.concat([signature, ihdr, exif, textChunk, itxtChunk, idat, iend]);
}

function buildRiffChunk(fourCC: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.write(fourCC, 0, 4, "ascii");
  header.writeUInt32LE(payload.length, 4);
  const pad = payload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  return Buffer.concat([header, payload, pad]);
}

/** Tạo tệp WebP mở rộng (VP8X + ICCP + VP8 + EXIF + XMP) với đủ cờ ICCP/Alpha/EXIF/XMP/ANIM đang bật. */
function createWebpWithExifXmp(gpsText: string): Buffer {
  // VP8X flags: ICC(0x20) | Alpha(0x10) | EXIF(0x08) | XMP(0x04) | ANIM(0x02) = 0x3e
  const vp8xPayload = Buffer.from([0x3e, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const iccpPayload = Buffer.from("FAKE_ICC_PROFILE_DATA", "utf8");
  const vp8Payload = Buffer.from([0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 0x01, 0x00, 0x01, 0x00]);
  const exifPayload = Buffer.from(`Exif\0\0${gpsText}`, "utf8");
  const xmpPayload = Buffer.from(`<x:xmpmeta>${gpsText}</x:xmpmeta>`, "utf8");

  const chunks = Buffer.concat([
    buildRiffChunk("VP8X", vp8xPayload),
    buildRiffChunk("ICCP", iccpPayload),
    buildRiffChunk("VP8 ", vp8Payload),
    buildRiffChunk("EXIF", exifPayload),
    buildRiffChunk("XMP ", xmpPayload),
  ]);
  const riffHeader = Buffer.alloc(12);
  riffHeader.write("RIFF", 0, 4, "ascii");
  riffHeader.writeUInt32LE(4 + chunks.length, 4);
  riffHeader.write("WEBP", 8, 4, "ascii");
  return Buffer.concat([riffHeader, chunks]);
}

function extractJpegMarkers(buf: Buffer): number[] {
  const markers: number[] = [];
  let pos = 2;
  while (pos < buf.length) {
    if (buf[pos] !== 0xff) break;
    while (pos < buf.length && buf[pos] === 0xff) pos += 1;
    if (pos >= buf.length) break;
    const marker = buf.readUInt8(pos);
    pos += 1;
    markers.push(marker);
    if (marker === 0xd9) break;
    if (marker === 0xda) {
      const segLen = buf.readUInt16BE(pos);
      pos += segLen;
      while (pos < buf.length) {
        if (buf[pos] === 0xff) {
          const next = buf[pos + 1];
          if (next === 0x00 || (next !== undefined && next >= 0xd0 && next <= 0xd7)) {
            pos += 2;
            continue;
          }
          break;
        }
        pos += 1;
      }
      continue;
    }
    const segLen = buf.readUInt16BE(pos);
    pos += segLen;
  }
  return markers;
}

function extractPngChunkTypes(buf: Buffer): string[] {
  const types: string[] = [];
  let pos = 8;
  while (pos + 12 <= buf.length) {
    const length = buf.readUInt32BE(pos);
    const type = buf.subarray(pos + 4, pos + 8).toString("ascii");
    types.push(type);
    pos += 12 + length;
    if (type === "IEND") break;
  }
  return types;
}

describe("@nghe-ke/api — S5-01 Feed & TrendingJob, S5-02 Social, S5-05 Profile / Stats / Media EXIF Stripper", () => {
  let pglite: Awaited<ReturnType<typeof createEmbeddedTestDb>>;
  let db: SqlExecutor;
  let app: INestApplication;
  let baseUrl: string;
  let trendingJob: TrendingJob;
  let mediaStore: InMemoryMediaObjectStore;
  const fixedNow = new Date("2026-11-24T08:00:00.000Z");

  beforeAll(async () => {
    pglite = await createEmbeddedTestDb();
    db = createPgliteExecutor(pglite);
    mediaStore = new InMemoryMediaObjectStore("https://cdn.ngheke.vn");

    const mod = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [
        FeedController,
        FollowsController,
        ReactionsController,
        BookmarksController,
        PublicProfileController,
        CreatorStatsController,
        MediaUploadController,
      ],
      providers: [
        FeedService,
        TrendingJob,
        SocialService,
        { provide: MEDIA_STORE_TOKEN, useValue: mediaStore },
      ],
    })
      .overrideProvider(SQL_EXECUTOR)
      .useValue(db)
      .overrideProvider(CLOCK_TOKEN)
      .useValue({ now: () => fixedNow })
      .compile();

    trendingJob = mod.get(TrendingJob);

    app = mod.createNestApplication();
    app.useGlobalFilters(new UnifiedErrorFilter());
    await app.init();
    await app.listen(0, "127.0.0.1");
    const addr = app.getHttpServer().address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  }, 90_000);

  afterAll(async () => {
    await app?.close();
    await pglite?.close();
  });

  async function apiRequest(
    method: "GET" | "PUT" | "DELETE" | "POST",
    path: string,
    opts: { userId?: string; body?: unknown } = {},
  ) {
    const headers: Record<string, string> = {};
    if (opts.userId) headers["x-test-user-id"] = opts.userId;
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${path}`, { method, headers, body: payload });
    const json: unknown = await res.json();
    return {
      status: res.status,
      cacheControl: res.headers.get("cache-control"),
      json,
    };
  }

  it("S5-01 TrendingJob: 1 người gửi 5 bình luận chỉ cộng +2, tương tác >7 ngày không tính, chạy lại không đổi trả updatedCount = 0", async () => {
    const author = await seedUser(db);
    const spammer = await seedUser(db);
    const reader2 = await seedUser(db);
    const recentStory = await seedStory(db, { authorId: author.id, provinceCode: "01" });
    const oldStory = await seedStory(db, { authorId: author.id, provinceCode: "01" });

    // 1 người gửi 5 bình luận VISIBLE trong vòng 7 ngày → chỉ tính count(DISTINCT user_id) = 1 → +2
    for (let i = 0; i < 5; i += 1) {
      await db.query(
        `INSERT INTO comments (story_id, user_id, body, is_spoiler_zone, status, created_at)
         VALUES ($1::uuid, $2::uuid, $3, false, 'VISIBLE', $4::timestamptz)`,
        [recentStory.id, spammer.id, `Bình luận số ${i + 1}`, "2026-11-23T10:00:00.000Z"],
      );
    }
    // Bình luận HIDDEN_AUTO từ người khác KHÔNG được tính
    await db.query(
      `INSERT INTO comments (story_id, user_id, body, is_spoiler_zone, status, created_at)
       VALUES ($1::uuid, $2::uuid, 'Đã bị ẩn', false, 'HIDDEN_AUTO', $3::timestamptz)`,
      [recentStory.id, reader2.id, "2026-11-23T11:00:00.000Z"],
    );
    // +3 (1 người đọc trọn vẹn) +2 (1 mở khóa) +1 (1 biểu cảm) +2 (1 người bình luận) = 8
    await db.query(
      `INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds, completed_at)
       VALUES ($1::uuid, $2::uuid, 100, 120, $3::timestamptz)`,
      [reader2.id, recentStory.id, "2026-11-22T09:00:00.000Z"],
    );
    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
       VALUES ($1::uuid, $2::uuid, 'DOM_LUA', 20, $3::timestamptz)`,
      [reader2.id, recentStory.id, "2026-11-22T08:00:00.000Z"],
    );
    await db.query(
      `INSERT INTO story_reactions (user_id, story_id, reaction_type, created_at)
       VALUES ($1::uuid, $2::uuid, 'CAPTIVATING', $3::timestamptz)`,
      [reader2.id, recentStory.id, "2026-11-22T09:30:00.000Z"],
    );

    // Tương tác cũ hơn 7 ngày (8 ngày trước fixedNow) + đọc dở (completed_at NULL) → không tính
    await db.query(
      `INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds, completed_at)
       VALUES ($1::uuid, $2::uuid, 100, 90, $3::timestamptz),
              ($4::uuid, $2::uuid, 60, 40, NULL)`,
      [reader2.id, oldStory.id, "2026-11-16T07:59:59.000Z", spammer.id],
    );
    await db.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, unlocked_at)
       VALUES ($1::uuid, $2::uuid, 'GPS_DIRECT', 0, $3::timestamptz)`,
      [reader2.id, oldStory.id, "2026-11-15T12:00:00.000Z"],
    );
    await db.query(
      `INSERT INTO comments (story_id, user_id, body, is_spoiler_zone, status, created_at)
       VALUES ($1::uuid, $2::uuid, 'Bình luận cũ', false, 'VISIBLE', $3::timestamptz)`,
      [oldStory.id, spammer.id, "2026-11-14T12:00:00.000Z"],
    );
    await db.query(
      `INSERT INTO story_reactions (user_id, story_id, reaction_type, created_at)
       VALUES ($1::uuid, $2::uuid, 'NOSTALGIC', $3::timestamptz)`,
      [spammer.id, oldStory.id, "2026-11-14T12:00:00.000Z"],
    );

    const firstRun = await trendingJob.recompute();
    expect(firstRun.updatedCount).toBe(1);

    const scores = await db.query<{ id: string; trending_score: number }>(
      `SELECT id, trending_score FROM stories WHERE id IN ($1::uuid, $2::uuid)`,
      [recentStory.id, oldStory.id],
    );
    const byId = new Map(scores.rows.map((r) => [r.id, Number(r.trending_score)]));
    expect(byId.get(recentStory.id)).toBe(8);
    expect(byId.get(oldStory.id)).toBe(0);

    // Chạy lần 2 ngay lập tức → IS DISTINCT FROM ngăn ghi thừa → updatedCount === 0
    const secondRun = await trendingJob.recompute();
    expect(secondRun.updatedCount).toBe(0);

    // 10 ngày sau mọi tương tác hết cửa sổ 7 ngày → điểm giảm về 0
    const laterRun = await trendingJob.recompute(new Date("2026-12-04T08:00:00.000Z"));
    expect(laterRun.updatedCount).toBe(1);
    const afterExpiry = await db.query<{ trending_score: number }>(
      `SELECT trending_score FROM stories WHERE id = $1::uuid`,
      [recentStory.id],
    );
    expect(Number(afterExpiry.rows[0]?.trending_score)).toBe(0);
    expect((await trendingJob.recompute(new Date("2026-12-04T08:00:00.000Z"))).updatedCount).toBe(0);
  });

  it("S5-01 GET /feed: đủ 3 luồng (nearby, following, trending), phân trang cursor không trùng/sót, chặn 2 chiều ẩn cả 3 luồng & không rò rỉ", async () => {
    const viewer = await seedUser(db);
    const followedAuthor = await seedUser(db);
    const blockedByViewer = await seedUser(db);
    const authorBlockingViewer = await seedUser(db);
    const deletedAuthor = await seedUser(db, {
      status: "DELETED",
      username: "deleted_feed_secret",
      displayName: "Tên đã xóa bí mật",
    });

    // Ghi lần quét ở tỉnh khác (79 - TP.HCM) để chứng minh `nearby` KHÔNG đọc user_last_checkins
    await db.query(
      `INSERT INTO user_last_checkins (user_id, last_geog, last_accuracy_m, last_checked_at)
       VALUES ($1::uuid, ST_SetSRID(ST_MakePoint(106.7009, 10.7769), 4326)::geography, 15, now())`,
      [viewer.id],
    );

    // Tạo 3 truyện ở tỉnh 46 (Huế) + 1 truyện của người bị viewer chặn + 1 truyện của người chặn viewer + 1 truyện tác giả đã xóa
    const s1 = await seedStory(db, {
      authorId: followedAuthor.id,
      provinceCode: "46",
      trendingScore: 95,
      publishedAt: "2026-11-23T12:00:00.000Z",
      rawLat: 16.463111,
      rawLng: 107.590222,
    });
    const s2 = await seedStory(db, {
      authorId: followedAuthor.id,
      provinceCode: "46",
      trendingScore: 80,
      publishedAt: "2026-11-23T11:00:00.000Z",
      rawLat: 16.464111,
      rawLng: 107.591222,
    });
    const s3 = await seedStory(db, {
      authorId: followedAuthor.id,
      provinceCode: "46",
      trendingScore: 60,
      publishedAt: "2026-11-23T10:00:00.000Z",
      rawLat: 16.465111,
      rawLng: 107.592222,
    });
    const sBlocked1 = await seedStory(db, {
      authorId: blockedByViewer.id,
      provinceCode: "46",
      trendingScore: 999,
      publishedAt: "2026-11-23T15:00:00.000Z",
    });
    const sBlocked2 = await seedStory(db, {
      authorId: authorBlockingViewer.id,
      provinceCode: "46",
      trendingScore: 998,
      publishedAt: "2026-11-23T14:00:00.000Z",
    });
    const sDeletedAuthor = await seedStory(db, {
      authorId: deletedAuthor.id,
      provinceCode: "46",
      trendingScore: 50,
      publishedAt: "2026-11-23T09:00:00.000Z",
    });

    // Follow cả followedAuthor, blockedByViewer và authorBlockingViewer
    await db.query(
      `INSERT INTO social_follows (follower_id, followee_id)
       VALUES ($1::uuid, $2::uuid), ($1::uuid, $3::uuid), ($1::uuid, $4::uuid)`,
      [viewer.id, followedAuthor.id, blockedByViewer.id, authorBlockingViewer.id],
    );
    // Chặn 2 chiều
    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id)
       VALUES ($1::uuid, $2::uuid), ($3::uuid, $1::uuid)`,
      [viewer.id, blockedByViewer.id, authorBlockingViewer.id],
    );

    // 1. nearby thiếu / sai province_code → 422 VALIDATION_FAILED
    expect((await apiRequest("GET", "/feed?tab=nearby")).status).toBe(422);
    expect((await apiRequest("GET", "/feed?tab=nearby&province_code=99")).status).toBe(422);

    // 2. nearby với province_code=46, limit=2: lọc đúng tỉnh 46, ẩn 2 truyện bị chặn, phân trang không trùng/sót
    const nearP1 = await apiRequest("GET", "/feed?tab=nearby&province_code=46&limit=2", {
      userId: viewer.id,
    });
    expect(nearP1.status).toBe(200);
    expect(nearP1.cacheControl).toBe("private, no-store");
    const parsedNearP1 = SharedFeedPageSchema.parse(nearP1.json);
    expect(parsedNearP1.province_code).toBe("46");
    expect(parsedNearP1.items.map((x) => x.id)).toEqual([s1.id, s2.id]);
    expect(parsedNearP1.items.every((x) => x.viewer.following_author === true)).toBe(true);
    expect(parsedNearP1.next_cursor).toBeTruthy();

    const nearP2 = await apiRequest(
      "GET",
      `/feed?tab=nearby&province_code=46&limit=2&cursor=${encodeURIComponent(parsedNearP1.next_cursor ?? "")}`,
      { userId: viewer.id },
    );
    expect(nearP2.status).toBe(200);
    const parsedNearP2 = SharedFeedPageSchema.parse(nearP2.json);
    expect(parsedNearP2.items.map((x) => x.id)).toEqual([s3.id, sDeletedAuthor.id]);
    expect(parsedNearP2.items[0]?.viewer.following_author).toBe(true);
    expect(parsedNearP2.items[1]?.viewer.following_author).toBe(false);
    expect(parsedNearP2.next_cursor).toBeNull();

    // Tác giả DELETED phải được ẩn danh hoàn toàn trên bảng tin
    const anonItem = parsedNearP2.items.find((x) => x.id === sDeletedAuthor.id);
    expect(anonItem?.author.is_deleted).toBe(true);
    expect(anonItem?.author.display_name).toBe("Người kể ẩn danh");
    expect(anonItem?.author.avatar_url).toBeNull();
    expectNoLeak(nearP2.json, {
      forbiddenStrings: [
        AFTER_CUT_SENTINEL,
        "deleted_feed_secret",
        "Tên đã xóa bí mật",
        sBlocked1.id,
        sBlocked2.id,
      ],
      rawCoords: [{ lat: s3.rawLat, lng: s3.rawLng }],
    });

    // 3. following: khách → 401; viewer → chỉ thấy 3 truyện của followedAuthor, ẩn 2 người bị chặn, phân trang không trùng/sót
    const guestFollowing = await apiRequest("GET", "/feed?tab=following");
    expect(guestFollowing.status).toBe(401);
    expect(ErrorBodySchema.parse(guestFollowing.json).error.code).toBe("UNAUTHENTICATED");

    const folP1 = await apiRequest("GET", "/feed?tab=following&limit=2", { userId: viewer.id });
    expect(folP1.status).toBe(200);
    const parsedFolP1 = SharedFeedPageSchema.parse(folP1.json);
    expect(parsedFolP1.items.map((x) => x.id)).toEqual([s1.id, s2.id]);
    expect(parsedFolP1.next_cursor).toBeTruthy();

    const folP2 = await apiRequest(
      "GET",
      `/feed?tab=following&limit=2&cursor=${encodeURIComponent(parsedFolP1.next_cursor ?? "")}`,
      { userId: viewer.id },
    );
    expect(folP2.status).toBe(200);
    const parsedFolP2 = SharedFeedPageSchema.parse(folP2.json);
    expect(parsedFolP2.items.map((x) => x.id)).toEqual([s3.id]);
    expect(parsedFolP2.next_cursor).toBeNull();
    expectNoLeak(folP1.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL, sBlocked1.id, sBlocked2.id],
      rawCoords: [
        { lat: s1.rawLat, lng: s1.rawLng },
        { lat: s2.rawLat, lng: s2.rawLng },
      ],
    });

    // 4. trending: khách công khai thấy cả sBlocked1, sBlocked2; viewer bị chặn không thấy 2 truyện đó
    const guestTrending = await apiRequest("GET", "/feed?tab=trending&limit=5");
    expect(guestTrending.status).toBe(200);
    expect(guestTrending.cacheControl).toBe("public, max-age=60");
    const parsedGuestTrending = SharedFeedPageSchema.parse(guestTrending.json);
    expect(parsedGuestTrending.items.slice(0, 2).map((x) => x.id)).toEqual([
      sBlocked1.id,
      sBlocked2.id,
    ]);
    expect(parsedGuestTrending.items.every((x) => x.viewer.following_author === false)).toBe(true);

    // Gửi Authorization không hợp lệ/hết hạn trên endpoint công khai PHẢI trả 401 (không nuốt thành khách)
    const expiredAuthFeed = await fetch(`${baseUrl}/feed?tab=trending&limit=5`, {
      headers: { authorization: "Bearer expired-or-invalid-jwt" },
    });
    expect(expiredAuthFeed.status).toBe(401);

    const viewerTrending = await apiRequest("GET", "/feed?tab=trending&limit=10", {
      userId: viewer.id,
    });
    expect(viewerTrending.status).toBe(200);
    const parsedViewerTrending = SharedFeedPageSchema.parse(viewerTrending.json);
    const viewerTrendingIds = parsedViewerTrending.items.map((x) => x.id);
    expect(viewerTrendingIds).not.toContain(sBlocked1.id);
    expect(viewerTrendingIds).not.toContain(sBlocked2.id);
    expect(viewerTrendingIds.slice(0, 3)).toEqual([s1.id, s2.id, s3.id]);
    expect(parsedViewerTrending.items.slice(0, 3).every((x) => x.viewer.following_author)).toBe(true);

    // Tự xem truyện của chính mình → following_author = false
    const authorOwnTrending = await apiRequest("GET", "/feed?tab=trending&limit=10", {
      userId: followedAuthor.id,
    });
    expect(authorOwnTrending.status).toBe(200);
    const ownItem = SharedFeedPageSchema.parse(authorOwnTrending.json).items.find((x) => x.id === s1.id);
    expect(ownItem?.viewer.unlock_state).toBe("OWN");
    expect(ownItem?.viewer.following_author).toBe(false);
    expectNoLeak(viewerTrending.json, {
      forbiddenStrings: [AFTER_CUT_SENTINEL],
      rawCoords: [{ lat: s1.rawLat, lng: s1.rawLng }],
    });

    // Cursor sai định dạng hoặc dùng nhầm tab → 422
    expect(
      (await apiRequest("GET", `/feed?tab=trending&cursor=${encodeURIComponent(parsedFolP1.next_cursor ?? "")}`)).status,
    ).toBe(422);
    expect((await apiRequest("GET", "/feed?tab=trending&cursor=bad-cursor")).status).toBe(422);
  });

  it("S5-02 Follow, Reaction, Bookmark & GET /me/bookmarks: idempotent, giao dịch nhất quán, lọc chặn 2 chiều", async () => {
    const alice = await seedUser(db);
    const bob = await seedUser(db);
    const carol = await seedUser(db);
    const blockedAuthor = await seedUser(db);
    const deletedUser = await seedUser(db, { status: "DELETED" });

    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [blockedAuthor.id, alice.id],
    );

    // --- Follow ---
    expect((await apiRequest("PUT", `/social/follow/${bob.id}`)).status).toBe(401);
    const selfFollow = await apiRequest("PUT", `/social/follow/${alice.id}`, { userId: alice.id });
    expect(selfFollow.status).toBe(422);
    expect(ErrorBodySchema.parse(selfFollow.json).error.code).toBe("VALIDATION_FAILED");

    expect(
      (await apiRequest("PUT", `/social/follow/${randomUUID()}`, { userId: alice.id })).status,
    ).toBe(404);
    expect(
      (await apiRequest("PUT", `/social/follow/${deletedUser.id}`, { userId: alice.id })).status,
    ).toBe(404);
    expect(
      (await apiRequest("PUT", `/social/follow/${blockedAuthor.id}`, { userId: alice.id })).status,
    ).toBe(404);

    const follow1 = await apiRequest("PUT", `/social/follow/${bob.id}`, { userId: alice.id });
    expect(follow1.status).toBe(200);
    expect(SharedFollowResultSchema.parse(follow1.json)).toEqual({ ok: true, following: true });
    // Gọi lặp PUT idempotent
    const follow2 = await apiRequest("PUT", `/social/follow/${bob.id}`, { userId: alice.id });
    expect(follow2.status).toBe(200);
    expect(SharedFollowResultSchema.parse(follow2.json)).toEqual({ ok: true, following: true });

    const unfollow = await apiRequest("DELETE", `/social/follow/${bob.id}`, { userId: alice.id });
    expect(unfollow.status).toBe(200);
    expect(SharedFollowResultSchema.parse(unfollow.json)).toEqual({ ok: true, following: false });

    // --- Reaction ---
    const story = await seedStory(db, { authorId: bob.id, provinceCode: "79" });
    const draftStory = await seedStory(db, {
      authorId: bob.id,
      provinceCode: "79",
      status: "DRAFT",
    });
    const blockedStory = await seedStory(db, { authorId: blockedAuthor.id, provinceCode: "79" });

    expect(
      (
        await apiRequest("PUT", `/stories/${story.id}/reaction`, {
          userId: alice.id,
          body: { reaction_type: "INVALID" },
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await apiRequest("PUT", `/stories/${draftStory.id}/reaction`, {
          userId: alice.id,
          body: { reaction_type: "CAPTIVATING" },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest("PUT", `/stories/${blockedStory.id}/reaction`, {
          userId: alice.id,
          body: { reaction_type: "CAPTIVATING" },
        })
      ).status,
    ).toBe(404);

    const r1 = await apiRequest("PUT", `/stories/${story.id}/reaction`, {
      userId: alice.id,
      body: { reaction_type: "CAPTIVATING" },
    });
    expect(r1.status).toBe(200);
    expect(SharedReactionResultSchema.parse(r1.json)).toEqual({
      ok: true,
      reaction_type: "CAPTIVATING",
      reaction_count: 1,
    });

    // Gọi PUT lặp lại cùng loại → 200, KHÔNG nhân đôi reaction_count
    const r1Dup = await apiRequest("PUT", `/stories/${story.id}/reaction`, {
      userId: alice.id,
      body: { reaction_type: "CAPTIVATING" },
    });
    expect(r1Dup.status).toBe(200);
    expect(SharedReactionResultSchema.parse(r1Dup.json).reaction_count).toBe(1);

    // Đổi biểu cảm sang CHILLING → giữ reaction_count = 1
    const r1Switch = await apiRequest("PUT", `/stories/${story.id}/reaction`, {
      userId: alice.id,
      body: { reaction_type: "CHILLING" },
    });
    expect(r1Switch.status).toBe(200);
    expect(SharedReactionResultSchema.parse(r1Switch.json)).toEqual({
      ok: true,
      reaction_type: "CHILLING",
      reaction_count: 1,
    });

    // Carol thả biểu cảm NOSTALGIC → reaction_count = 2
    const r2 = await apiRequest("PUT", `/stories/${story.id}/reaction`, {
      userId: carol.id,
      body: { reaction_type: "NOSTALGIC" },
    });
    expect(r2.status).toBe(200);
    expect(SharedReactionResultSchema.parse(r2.json).reaction_count).toBe(2);

    // Alice bỏ biểu cảm → reaction_count về 1
    const delR = await apiRequest("DELETE", `/stories/${story.id}/reaction`, {
      userId: alice.id,
    });
    expect(delR.status).toBe(200);
    expect(SharedReactionResultSchema.parse(delR.json)).toEqual({
      ok: true,
      reaction_type: null,
      reaction_count: 1,
    });

    // --- Bookmarks & GET /me/bookmarks ---
    const bmStory2 = await seedStory(db, { authorId: bob.id, provinceCode: "79" });
    const bmStory3 = await seedStory(db, { authorId: carol.id, provinceCode: "79" });

    expect(
      (await apiRequest("PUT", `/stories/${blockedStory.id}/bookmark`, { userId: alice.id }))
        .status,
    ).toBe(404);

    // Chèn có khoảng thời gian rõ ràng để kiểm thứ tự phân trang cursor
    expect(
      (await apiRequest("PUT", `/stories/${story.id}/bookmark`, { userId: alice.id })).status,
    ).toBe(200);
    expect(
      (await apiRequest("PUT", `/stories/${story.id}/bookmark`, { userId: alice.id })).status,
    ).toBe(200);
    expect(
      (await apiRequest("PUT", `/stories/${bmStory2.id}/bookmark`, { userId: alice.id })).status,
    ).toBe(200);
    expect(
      (await apiRequest("PUT", `/stories/${bmStory3.id}/bookmark`, { userId: alice.id })).status,
    ).toBe(200);

    await db.query(
      `UPDATE bookmarks SET created_at = '2026-11-23T01:00:00.000Z' WHERE user_id = $1::uuid AND story_id = $2::uuid`,
      [alice.id, story.id],
    );
    await db.query(
      `UPDATE bookmarks SET created_at = '2026-11-23T02:00:00.000Z' WHERE user_id = $1::uuid AND story_id = $2::uuid`,
      [alice.id, bmStory2.id],
    );
    await db.query(
      `UPDATE bookmarks SET created_at = '2026-11-23T03:00:00.000Z' WHERE user_id = $1::uuid AND story_id = $2::uuid`,
      [alice.id, bmStory3.id],
    );

    const bmP1 = await apiRequest("GET", "/me/bookmarks?limit=2", { userId: alice.id });
    expect(bmP1.status).toBe(200);
    const parsedBmP1 = SharedBookmarksPageSchema.parse(bmP1.json);
    expect(parsedBmP1.items.map((x) => x.id)).toEqual([bmStory3.id, bmStory2.id]);
    expect(parsedBmP1.next_cursor).toBeTruthy();

    const bmP2 = await apiRequest(
      "GET",
      `/me/bookmarks?limit=2&cursor=${encodeURIComponent(parsedBmP1.next_cursor ?? "")}`,
      { userId: alice.id },
    );
    expect(bmP2.status).toBe(200);
    const parsedBmP2 = SharedBookmarksPageSchema.parse(bmP2.json);
    expect(parsedBmP2.items.map((x) => x.id)).toEqual([story.id]);
    expect(parsedBmP2.next_cursor).toBeNull();
    expectNoLeak(bmP1.json, { forbiddenStrings: [AFTER_CUT_SENTINEL] });

    // Nếu tác giả bị chặn sau khi lưu, truyện tự ẩn khỏi GET /me/bookmarks
    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [alice.id, carol.id],
    );
    const bmAfterBlock = await apiRequest("GET", "/me/bookmarks", { userId: alice.id });
    const idsAfterBlock = SharedBookmarksPageSchema.parse(bmAfterBlock.json).items.map((x) => x.id);
    expect(idsAfterBlock).not.toContain(bmStory3.id);
    expect(idsAfterBlock).toEqual([bmStory2.id, story.id]);

    // Xóa bookmark idempotent
    const delBm = await apiRequest("DELETE", `/stories/${story.id}/bookmark`, { userId: alice.id });
    expect(delBm.status).toBe(200);
    expect(delBm.json).toEqual({ ok: true, bookmarked: false });
  });

  it("S5-05 GET /users/:username & GET /me/creator-stats: huy hiệu [1, 5, 20], không rò rỉ dữ liệu riêng tư hay tiền Phase 1B", async () => {
    const secretEmail = "creator.private@secret.ngheke.vn";
    const secretPhoneHash = "9f8e7d6c5b4a392817161514131211109f8e7d6c5b4a39281716151413121110";
    const creator = await seedUser(db, {
      username: "nguoigiulua_hue",
      displayName: "Người Giữ Lửa Huế",
      email: secretEmail,
      phoneHash: secretPhoneHash,
      isFoundingCreator: true,
    });
    const fan = await seedUser(db);
    const fan2 = await seedUser(db);
    const blockedViewer = await seedUser(db);
    const deletedUser = await seedUser(db, { username: "deleted_prof_u", status: "DELETED" });

    await db.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1::uuid, $2::uuid)`,
      [creator.id, blockedViewer.id],
    );
    await db.query(
      `INSERT INTO social_follows (follower_id, followee_id) VALUES ($1::uuid, $2::uuid)`,
      [fan.id, creator.id],
    );

    // 0 truyện PUBLISHED (có 1 bản nháp không được tính) → keeper_badge_level = 0
    await seedStory(db, { authorId: creator.id, status: "DRAFT", unlockCount: 99, completeReadCount: 88 });
    const prof0 = await apiRequest("GET", "/users/NGUOIGIULUA_HUE");
    expect(prof0.status).toBe(200);
    expect(prof0.cacheControl).toBe("public, max-age=60");
    const parsed0 = SharedPublicProfileSchema.parse(prof0.json);
    expect(parsed0.keeper_badge_level).toBe(0);
    expect(parsed0.published_story_count).toBe(0);
    expect(parsed0.follower_count).toBe(1);
    expect(parsed0.is_following).toBe(false);
    expect(parsed0.is_founding_creator).toBe(true);
    expectNoLeak(prof0.json, { forbiddenStrings: [secretEmail, secretPhoneHash, "dom_lua"] });

    // Kiểm tra ngưỡng [1, 5, 20] theo BUSINESS_RULES.KEEPER_BADGE_THRESHOLDS
    expect(BUSINESS_RULES.KEEPER_BADGE_THRESHOLDS).toEqual([1, 5, 20]);

    const publishedIds: string[] = [];
    const firstStory = await seedStory(db, {
      authorId: creator.id,
      status: "PUBLISHED",
      unlockCount: 3,
      completeReadCount: 2,
      rawLat: 16.469876,
      rawLng: 107.581234,
    });
    publishedIds.push(firstStory.id);

    const prof1 = await apiRequest("GET", `/users/${creator.username}`, { userId: fan.id });
    expect(prof1.status).toBe(200);
    expect(prof1.cacheControl).toBe("private, no-store");
    const parsed1 = SharedPublicProfileSchema.parse(prof1.json);
    expect(parsed1.keeper_badge_level).toBe(1);
    expect(parsed1.is_following).toBe(true);
    expectNoLeak(prof1.json, {
      forbiddenStrings: [secretEmail, secretPhoneHash, AFTER_CUT_SENTINEL],
      rawCoords: [{ lat: firstStory.rawLat, lng: firstStory.rawLng }],
    });

    // Thêm 4 truyện → tổng 5 truyện → keeper_badge_level = 2
    for (let i = 0; i < 4; i += 1) {
      const s = await seedStory(db, {
        authorId: creator.id,
        status: "PUBLISHED",
        unlockCount: 1,
        completeReadCount: 1,
      });
      publishedIds.push(s.id);
    }
    const prof5 = await apiRequest("GET", `/users/${creator.username}`);
    expect(SharedPublicProfileSchema.parse(prof5.json).keeper_badge_level).toBe(2);

    // Thêm 15 truyện → tổng 20 truyện → keeper_badge_level = 3
    for (let i = 0; i < 15; i += 1) {
      const s = await seedStory(db, { authorId: creator.id, status: "PUBLISHED" });
      publishedIds.push(s.id);
    }
    const prof20 = await apiRequest("GET", `/users/${creator.username}`);
    const parsed20 = SharedPublicProfileSchema.parse(prof20.json);
    expect(parsed20.published_story_count).toBe(20);
    expect(parsed20.keeper_badge_level).toBe(3);

    // Chặn 2 chiều hoặc tài khoản DELETED / không tồn tại → 404
    expect((await apiRequest("GET", `/users/${creator.username}`, { userId: blockedViewer.id })).status).toBe(404);
    expect((await apiRequest("GET", `/users/${deletedUser.username}`)).status).toBe(404);
    expect((await apiRequest("GET", "/users/khong_ton_tai_xyz")).status).toBe(404);

    // Gửi Authorization không hợp lệ trên GET /users/:username → 401 (không nuốt thành khách)
    const expiredAuthProfile = await fetch(`${baseUrl}/users/${creator.username}`, {
      headers: { authorization: "Bearer expired-token" },
    });
    expect(expiredAuthProfile.status).toBe(401);

    // --- GET /me/creator-stats ---
    expect((await apiRequest("GET", "/me/creator-stats")).status).toBe(401);

    // Thêm biểu cảm thực trên 2 truyện đã xuất bản của creator
    const story0 = publishedIds[0];
    const story1 = publishedIds[1];
    if (!story0 || !story1) throw new Error("Thiếu fixture story.");
    await db.query(
      `INSERT INTO story_reactions (user_id, story_id, reaction_type)
       VALUES ($1::uuid, $2::uuid, 'CAPTIVATING'),
              ($3::uuid, $2::uuid, 'CHILLING'),
              ($1::uuid, $4::uuid, 'CAPTIVATING'),
              ($3::uuid, $4::uuid, 'NOSTALGIC')`,
      [fan.id, story0, fan2.id, story1],
    );

    const statsRes = await apiRequest("GET", "/me/creator-stats", { userId: creator.id });
    expect(statsRes.status).toBe(200);
    expect(statsRes.cacheControl).toBe("private, no-store");
    const stats = SharedCreatorStatsSchema.parse(statsRes.json);
    expect(stats).toEqual({
      published_story_count: 20,
      total_unlocks: 7, // 3 + 4 * 1 (bản DRAFT có 99 bị loại!)
      total_complete_reads: 6, // 2 + 4 * 1 (bản DRAFT có 88 bị loại!)
      reactions: {
        CAPTIVATING: 2,
        NOSTALGIC: 1,
        CHILLING: 1,
      },
    });
    expectNoLeak(statsRes.json, {
      forbiddenStrings: ["xu_vang", "ngoc_ke", "earnings", "payout", "vnd"],
    });
  });

  it("S5-05 POST /media/avatar & POST /media/cover: xóa sạch EXIF/GPS khỏi JPEG, PNG, WebP; từ chối >2MB & tệp giả mạo", async () => {
    const user = await seedUser(db);
    mediaStore.clear();

    // 0. Khách chưa đăng nhập → 401
    const unauth = await fetch(`${baseUrl}/media/avatar`, {
      method: "POST",
      headers: { "content-type": "image/jpeg" },
      body: createJpegWithExifGps("Exif\0\0GPS_LAT_21.0285"),
    });
    expect(unauth.status).toBe(401);

    // 1. JPEG có khối APP1 EXIF GPS + APP13 IPTC + COM + đuôi sau EOI → POST /media/avatar (raw binary)
    const gpsMarker = "Exif\0\0GPS_LAT_21.0285";
    const dirtyJpeg = createJpegWithExifGps(gpsMarker);
    expect(dirtyJpeg.includes(Buffer.from("GPS_LAT_21.0285"))).toBe(true);

    const avatarRes = await fetch(`${baseUrl}/media/avatar`, {
      method: "POST",
      headers: {
        "x-test-user-id": user.id,
        "content-type": "image/jpeg",
      },
      body: dirtyJpeg,
    });
    expect(avatarRes.status).toBe(200);
    const avatarJson = SharedMediaUploadResponseSchema.parse(await avatarRes.json());
    expect(avatarJson.url).toMatch(/^https:\/\/cdn\.ngheke\.vn\/avatars\/[0-9a-f-]+\.jpg$/);
    expect(avatarJson.format).toBe("jpeg");
    expect(avatarJson.content_type).toBe("image/jpeg");

    // Kiểm tra users.avatar_url đã được cập nhật trong DB
    const userRow = await db.query<{ avatar_url: string | null }>(
      `SELECT avatar_url FROM users WHERE id = $1::uuid`,
      [user.id],
    );
    expect(userRow.rows[0]?.avatar_url).toBe(avatarJson.url);

    // Kiểm tra tệp JPEG thực tế ghi vào MediaObjectStore: hợp lệ và KHÔNG còn EXIF/GPS/IPTC/COM/trailing
    const storedJpeg = mediaStore.getByUrl(avatarJson.url);
    expect(storedJpeg).toBeDefined();
    if (!storedJpeg) throw new Error("Không tìm thấy ảnh JPEG trong MediaObjectStore.");
    expect(storedJpeg.body[0]).toBe(0xff);
    expect(storedJpeg.body[1]).toBe(0xd8);
    expect(storedJpeg.body[2]).toBe(0xff);
    expect(storedJpeg.body[storedJpeg.body.length - 2]).toBe(0xff);
    expect(storedJpeg.body[storedJpeg.body.length - 1]).toBe(0xd9);
    expect(storedJpeg.body.includes(Buffer.from("Exif"))).toBe(false);
    expect(storedJpeg.body.includes(Buffer.from("GPS_LAT_21.0285"))).toBe(false);
    expect(storedJpeg.body.includes(Buffer.from("IPTC_SECRET"))).toBe(false);
    expect(storedJpeg.body.includes(Buffer.from("Binh luan rieng tu"))).toBe(false);
    expect(storedJpeg.body.includes(Buffer.from("TRAILING_GPS_AFTER_EOI"))).toBe(false);
    const remainingJpegMarkers = extractJpegMarkers(storedJpeg.body);
    expect(remainingJpegMarkers).toContain(0xc0); // SOF0
    expect(remainingJpegMarkers).toContain(0xda); // SOS
    expect(remainingJpegMarkers).toContain(0xd9); // EOI
    for (const m of remainingJpegMarkers) {
      expect(m >= 0xe0 && m <= 0xef).toBe(false); // Không còn APP0..APP15
      expect(m).not.toBe(0xfe); // Không còn COM
    }

    // 2. PNG có chunk eXIf + tEXt + iTXt chứa tọa độ GPS → POST /media/cover (multipart/form-data)
    const dirtyPng = createPngWithMetadata("GPS_PNG_16.0544_108.2022");
    expect(dirtyPng.includes(Buffer.from("GPS_PNG_16.0544_108.2022"))).toBe(true);

    const boundary = "----NgheKeTestBoundary98765";
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="photo_with_gps.png"\r\nContent-Type: image/png\r\n\r\n`,
        "utf8",
      ),
      dirtyPng,
      Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"),
    ]);

    const coverPngRes = await fetch(`${baseUrl}/media/cover`, {
      method: "POST",
      headers: {
        "x-test-user-id": user.id,
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      body: multipartBody,
    });
    expect(coverPngRes.status).toBe(200);
    const coverPngJson = SharedMediaUploadResponseSchema.parse(await coverPngRes.json());
    expect(coverPngJson.url).toMatch(/^https:\/\/cdn\.ngheke\.vn\/covers\/[0-9a-f-]+\.png$/);
    expect(coverPngJson.format).toBe("png");

    const storedPng = mediaStore.getByUrl(coverPngJson.url);
    expect(storedPng).toBeDefined();
    if (!storedPng) throw new Error("Không tìm thấy ảnh PNG trong MediaObjectStore.");
    expect(storedPng.body.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    expect(storedPng.body.includes(Buffer.from("GPS_PNG_16.0544_108.2022"))).toBe(false);
    expect(storedPng.body.includes(Buffer.from("eXIf"))).toBe(false);
    expect(storedPng.body.includes(Buffer.from("tEXt"))).toBe(false);
    expect(storedPng.body.includes(Buffer.from("iTXt"))).toBe(false);
    expect(extractPngChunkTypes(storedPng.body)).toEqual(["IHDR", "IDAT", "IEND"]);

    // 3. WebP có chunk EXIF & XMP + cờ VP8X đang bật → POST /media/cover (JSON base64)
    const dirtyWebp = createWebpWithExifXmp("GPS_WEBP_10.7769");
    const coverWebpRes = await apiRequest("POST", "/media/cover", {
      userId: user.id,
      body: { data_base64: `data:image/webp;base64,${dirtyWebp.toString("base64")}` },
    });
    expect(coverWebpRes.status).toBe(200);
    const coverWebpJson = SharedMediaUploadResponseSchema.parse(coverWebpRes.json);
    expect(coverWebpJson.format).toBe("webp");

    const storedWebp = mediaStore.getByUrl(coverWebpJson.url);
    expect(storedWebp).toBeDefined();
    if (!storedWebp) throw new Error("Không tìm thấy ảnh WebP trong MediaObjectStore.");
    expect(storedWebp.body.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(storedWebp.body.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(storedWebp.body.includes(Buffer.from("EXIF"))).toBe(false);
    expect(storedWebp.body.includes(Buffer.from("XMP "))).toBe(false);
    expect(storedWebp.body.includes(Buffer.from("ICCP"))).toBe(false);
    expect(storedWebp.body.includes(Buffer.from("FAKE_ICC_PROFILE_DATA"))).toBe(false);
    expect(storedWebp.body.includes(Buffer.from("GPS_WEBP_10.7769"))).toBe(false);
    // Kiểm cờ VP8X: chỉ giữ Alpha (0x10), xóa sạch ICCP (0x20), EXIF (0x08), XMP (0x04), ANIM (0x02) → 0x10
    expect(storedWebp.body.subarray(12, 16).toString("ascii")).toBe("VP8X");
    expect(storedWebp.body[20]).toBe(0x10);

    // 4. Ảnh > 2 MB → 422 VALIDATION_FAILED (gọi req.destroy() ngay khi vượt 2 MB)
    const oversizedBuf = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff]),
      Buffer.alloc(MAX_MEDIA_UPLOAD_BYTES + 1024, 0x41),
    ]);
    let oversizedStatus: number | null = null;
    let oversizedErrorCode: string | null = null;
    let oversizedReset = false;
    try {
      const oversizedRes = await fetch(`${baseUrl}/media/avatar`, {
        method: "POST",
        headers: {
          "x-test-user-id": user.id,
          "content-type": "image/jpeg",
        },
        body: oversizedBuf,
      });
      oversizedStatus = oversizedRes.status;
      oversizedErrorCode = ErrorBodySchema.parse(await oversizedRes.json()).error.code;
    } catch {
      // Nếu TCP socket đóng sớm do req.destroy() ngay khi vượt 2 MB → xác minh thêm trực tiếp trên luồng giả lập bên dưới
      oversizedReset = true;
    }
    if (!oversizedReset) {
      expect(oversizedStatus).toBe(422);
      expect(oversizedErrorCode).toBe("VALIDATION_FAILED");
    }

    // Xác minh trực tiếp readStreamWithLimit gọi req.destroy() NGAY KHI tổng byte > 2 MB (không đọc xả)
    const directController = new MediaUploadController(db, undefined, undefined, mediaStore);
    let destroyCalled = false;
    const fakeHandlers = new Map<string, (...args: unknown[]) => void>();
    const fakeReq = {
      headers: {
        "x-test-user-id": user.id,
        "content-type": "image/jpeg",
      },
      readableEnded: false,
      on(event: string, cb: (...args: unknown[]) => void) {
        fakeHandlers.set(event, cb);
        if (event === "data") {
          queueMicrotask(() => {
            cb(Buffer.alloc(MAX_MEDIA_UPLOAD_BYTES, 0x41));
            cb(Buffer.alloc(1, 0x42));
          });
        }
        return fakeReq;
      },
      destroy() {
        destroyCalled = true;
        return fakeReq;
      },
    };
    await expect(
      directController.uploadAvatar(fakeReq as never, undefined, { setHeader() {} }),
    ).rejects.toThrow(/2 MB/);
    expect(destroyCalled).toBe(true);

    // 5. Tệp văn bản giả mạo đuôi .jpg / Content-Type: image/jpeg → 422 VALIDATION_FAILED
    const spoofMultipart = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="spoof.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
        "utf8",
      ),
      Buffer.from("Day la tep van ban gia dang anh JPEG!", "utf8"),
      Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"),
    ]);
    const spoofRes = await fetch(`${baseUrl}/media/avatar`, {
      method: "POST",
      headers: {
        "x-test-user-id": user.id,
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      body: spoofMultipart,
    });
    expect(spoofRes.status).toBe(422);
    expect(ErrorBodySchema.parse(await spoofRes.json()).error.code).toBe("VALIDATION_FAILED");

    // 6. Chống decompression bomb: ảnh PNG/JPEG/WebP có cạnh > 8192 px hoặc bằng 0 → 422 VALIDATION_FAILED
    const stripper = new SafeBinaryMetadataStripper();
    const oversizedDim = MAX_IMAGE_DIMENSION + 1;

    // PNG 8193x1
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const bigIhdr = Buffer.alloc(13);
    bigIhdr.writeUInt32BE(oversizedDim, 0);
    bigIhdr.writeUInt32BE(1, 4);
    bigIhdr[8] = 8;
    bigIhdr[9] = 2;
    const bombPng = Buffer.concat([
      pngSig,
      buildPngChunk("IHDR", bigIhdr),
      buildPngChunk("IDAT", Buffer.from([0x78, 0x9c, 0x63, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01])),
      buildPngChunk("IEND", Buffer.alloc(0)),
    ]);
    await expect(stripper.process(bombPng)).rejects.toThrow(/8192/);

    // JPEG 0x10 và 8193x10
    const buildSimpleJpeg = (w: number, h: number) =>
      Buffer.concat([
        Buffer.from([0xff, 0xd8]),
        buildJpegSegment(0xdb, Buffer.alloc(65, 16)),
        buildJpegSegment(
          0xc0,
          Buffer.from([
            0x08,
            (h >> 8) & 0xff,
            h & 0xff,
            (w >> 8) & 0xff,
            w & 0xff,
            0x01,
            0x01,
            0x11,
            0x00,
          ]),
        ),
        buildJpegSegment(0xda, Buffer.from([0x01, 0x01, 0x00, 0x00, 0x3f, 0x00])),
        Buffer.from([0x12, 0x34]),
        Buffer.from([0xff, 0xd9]),
      ]);
    await expect(stripper.process(buildSimpleJpeg(0, 10))).rejects.toThrow(/8192/);
    await expect(stripper.process(buildSimpleJpeg(oversizedDim, 10))).rejects.toThrow(/8192/);

    // WebP VP8X với canvas width = 8193 (width-1 = 8192 = 0x002000)
    const bombVp8xPayload = Buffer.from([0x10, 0x00, 0x00, 0x00, 0x00, 0x20, 0x00, 0x00, 0x00, 0x00]);
    const validVp8Payload = Buffer.from([0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 0x01, 0x00, 0x01, 0x00]);
    const bombWebpChunks = Buffer.concat([
      buildRiffChunk("VP8X", bombVp8xPayload),
      buildRiffChunk("VP8 ", validVp8Payload),
    ]);
    const bombWebpHeader = Buffer.alloc(12);
    bombWebpHeader.write("RIFF", 0, 4, "ascii");
    bombWebpHeader.writeUInt32LE(4 + bombWebpChunks.length, 4);
    bombWebpHeader.write("WEBP", 8, 4, "ascii");
    await expect(stripper.process(Buffer.concat([bombWebpHeader, bombWebpChunks]))).rejects.toThrow(
      /8192/,
    );

    // 7. Rate-limit 20 lần/phút/actor.id cho POST /media/avatar & POST /media/cover → lần 21 trả 429 RATE_LIMITED
    const rlUser = await seedUser(db);
    const tinyPngBase64 = createPngWithMetadata("RL_TEST").toString("base64");
    for (let i = 0; i < MEDIA_UPLOAD_RATE_LIMIT.limit; i += 1) {
      const endpoint = i % 2 === 0 ? "/media/avatar" : "/media/cover";
      const ok = await apiRequest("POST", endpoint, {
        userId: rlUser.id,
        body: { data_base64: tinyPngBase64 },
      });
      expect(ok.status).toBe(200);
    }
    const rateLimitedUpload = await apiRequest("POST", "/media/cover", {
      userId: rlUser.id,
      body: { data_base64: tinyPngBase64 },
    });
    expect(rateLimitedUpload.status).toBe(429);
    expect(ErrorBodySchema.parse(rateLimitedUpload.json).error.code).toBe("RATE_LIMITED");

    // 8. Production fail-closed khi chưa cấu hình MEDIA_STORE_TOKEN thật
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      expect(() => new MediaUploadController(db)).toThrow(/MEDIA_STORE_TOKEN/);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    }
  });
});
