import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PHASE_1A_MIGRATIONS_DIR,
  type SqlExecutor,
  applyWalletDelta,
  createPgExecutor,
  createPgMigrationTarget,
  runMigrations,
} from "../src/index.js";

async function unlockStoryWithDomLua(
  db: SqlExecutor,
  params: { userId: string; storyId: string },
): Promise<void> {
  await db.transaction(async (tx) => {
    const existing = await tx.query<{ id: string }>(
      `SELECT id FROM story_unlocks WHERE user_id = $1::uuid AND story_id = $2::uuid LIMIT 1`,
      [params.userId, params.storyId],
    );
    if (existing.rows[0]) {
      return;
    }

    const story = (
      await tx.query<{ price_dom_lua: number }>(
        `SELECT price_dom_lua FROM stories WHERE id = $1::uuid AND status = 'PUBLISHED'`,
        [params.storyId],
      )
    ).rows[0];
    if (!story) {
      throw new Error("STORY_NOT_FOUND");
    }

    await applyWalletDelta(tx, {
      userId: params.userId,
      currency: "DOM_LUA",
      delta: -story.price_dom_lua,
      txType: "UNLOCK_SPEND",
      referenceType: "STORY",
      referenceId: params.storyId,
      idempotencyKey: `unlock:${params.userId}:${params.storyId}`,
    });

    await tx.query(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
       VALUES ($1::uuid, $2::uuid, 'DOM_LUA', $3)
       ON CONFLICT (user_id, story_id) DO NOTHING`,
      [params.userId, params.storyId, story.price_dom_lua],
    );
  });
}

/**
 * Test ĐỒNG THỜI bắt buộc (docs/10 mục 6, docs/15 mục 2.9): cần PostgreSQL thật có PostGIS + pgvector,
 * vì PGlite chỉ có một kết nối. Chạy bằng:  TEST_DATABASE_URL=postgres://user:pass@host:5432/postgres pnpm test:pg
 * Test tự tạo một database tạm, chạy migration Phase 1A, và xóa database khi xong.
 * Khi không có TEST_DATABASE_URL, cả khối bị bỏ qua (máy chưa cài Docker); CI luôn đặt biến này.
 */
const ADMIN_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!ADMIN_URL)("@nghe-ke/db — Đồng thời trên PostgreSQL thật (20 yêu cầu cùng lúc)", () => {
  const dbName = `ngheke_test_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let admin: pg.Client;
  let pool: pg.Pool;
  let db: SqlExecutor;

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${dbName}`);

    const url = new URL(ADMIN_URL!);
    url.pathname = `/${dbName}`;
    const migrator = new pg.Client({ connectionString: url.toString() });
    await migrator.connect();
    try {
      await runMigrations(createPgMigrationTarget(migrator), PHASE_1A_MIGRATIONS_DIR);
    } finally {
      await migrator.end();
    }

    pool = new pg.Pool({ connectionString: url.toString(), max: 25 });
    db = createPgExecutor(pool);
  }, 120_000);

  afterAll(async () => {
    await pool?.end();
    if (admin) {
      await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
      await admin.end();
    }
  });

  async function makeUser(name: string, domLua: number): Promise<string> {
    const id = (
      await db.query<{ id: string }>(
        // username là citext, display_name là varchar: mỗi cột một tham số riêng (docs/10 mục 5)
        `INSERT INTO users (username, display_name, referral_code) VALUES ($1, $2, $3) RETURNING id`,
        [name, name, randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()],
      )
    ).rows[0]!.id;
    await db.query(`INSERT INTO wallets (user_id) VALUES ($1)`, [id]);
    if (domLua > 0) {
      await applyWalletDelta(db, { userId: id, currency: "DOM_LUA", delta: domLua, txType: "QUEST_REWARD", idempotencyKey: `seed:${id}` });
    }
    return id;
  }

  async function makeStory(authorId: string, slug: string): Promise<string> {
    const id = (
      await db.query<{ id: string }>(
        `INSERT INTO stories (author_id, slug, title, category, origin_declaration, location_type, display_geog,
                              unlock_radius_m, h3_res7, h3_res9, province_code, ward_display_name, place_label,
                              hook_preview_content, word_count, reading_time_sec, status, published_at)
         VALUES ($1, $2, $2, 'STREET_LIFE', 'ORAL_FOLKLORE', 'PUBLIC_LANDMARK',
                 ST_SetSRID(ST_MakePoint(105.85, 21.03), 4326)::geography, 100, 'c7', 'c9', '01',
                 'Phường Hoàn Kiếm', 'Khu vực Hồ Gươm', 'mở đầu', 400, 120, 'PUBLISHED', now())
         RETURNING id`,
        [authorId, slug],
      )
    ).rows[0]!.id;
    await db.query(`INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1, 'toàn văn')`, [id]);
    return id;
  }

  async function balance(userId: string): Promise<number> {
    return (await db.query<{ b: number }>(`SELECT dom_lua_balance AS b FROM wallets WHERE user_id = $1`, [userId])).rows[0]!.b;
  }

  async function ledgerRows(userId: string, txType: string): Promise<number> {
    return Number(
      (
        await db.query<{ n: string }>(
          `SELECT count(*) AS n FROM wallet_ledger_entries WHERE user_id = $1 AND tx_type = $2`,
          [userId, txType],
        )
      ).rows[0]!.n,
    );
  }

  it("wallet_apply: 20 lệnh trừ 20 Đốm Lửa đồng thời khi số dư 20 → đúng 1 thành công, số dư 0", async () => {
    const u = await makeUser("conc_debit", 20);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) =>
        db.transaction((tx) =>
          applyWalletDelta(tx, { userId: u, currency: "DOM_LUA", delta: -20, txType: "UNLOCK_SPEND", idempotencyKey: `debit:${i}` }),
        ),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balance(u)).toBe(0);
    expect(await ledgerRows(u, "UNLOCK_SPEND")).toBe(1);
  });

  it("wallet_apply: 20 lệnh cộng cùng một khóa chống trùng → đúng 1 dòng sổ cái", async () => {
    const u = await makeUser("conc_idem", 0);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        db.transaction((tx) =>
          applyWalletDelta(tx, { userId: u, currency: "DOM_LUA", delta: 5, txType: "QUEST_REWARD", idempotencyKey: "quest:same-key" }),
        ),
      ),
    );
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(await balance(u)).toBe(5);
    expect(await ledgerRows(u, "QUEST_REWARD")).toBe(1);
  });

  it("mở khóa từ xa: 20 truyện khác nhau đồng thời, số dư chỉ đủ 1 truyện → đúng 1 thành công", async () => {
    const author = await makeUser("conc_author_a", 0);
    const reader = await makeUser("conc_reader_a", 20);
    const stories = await Promise.all(Array.from({ length: 20 }, (_, i) => makeStory(author, `conc-a-${i}`)));
    const results = await Promise.allSettled(stories.map((storyId) => unlockStoryWithDomLua(db, { userId: reader, storyId })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balance(reader)).toBe(0);
    expect(
      Number((await db.query<{ n: string }>(`SELECT count(*) AS n FROM story_unlocks WHERE user_id = $1`, [reader])).rows[0]!.n),
    ).toBe(1);
  });

  it("mở khóa từ xa: 20 yêu cầu cùng 1 truyện, số dư 100 → chỉ trừ 20 một lần", async () => {
    const author = await makeUser("conc_author_b", 0);
    const reader = await makeUser("conc_reader_b", 100);
    const storyId = await makeStory(author, "conc-b-0");
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => unlockStoryWithDomLua(db, { userId: reader, storyId })),
    );
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(await balance(reader)).toBe(80);
    expect(await ledgerRows(reader, "UNLOCK_SPEND")).toBe(1);
  });
});
