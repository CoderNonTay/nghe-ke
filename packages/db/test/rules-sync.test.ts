import type { PGlite } from "@electric-sql/pglite";
import { BUSINESS_RULES as R, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEmbeddedTestDb } from "../src/index.js";

/**
 * Vài con số buộc phải nằm ở cả SQL lẫn TypeScript. Test này khóa chúng lại với nhau
 * để không ai sửa một nơi mà quên nơi kia (docs/15 mục 1.1 luật 3).
 */
describe("@nghe-ke/db — Hằng số trong SQL khớp business-rules.ts", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createEmbeddedTestDb();
  }, 60_000);

  afterAll(async () => {
    await db?.close();
  });

  it("trần Đốm Lửa trong wallet_apply = DOM_LUA_BALANCE_CAP", async () => {
    const id = (
      await db.query<{ id: string }>(
        `INSERT INTO users (username, display_name, referral_code) VALUES ('cap_sync', 'Cap', 'CAPSYNC01') RETURNING id`,
      )
    ).rows[0]!.id;
    await db.query(`INSERT INTO wallets (user_id) VALUES ($1)`, [id]);
    const res = await db.query<{ b: number }>(
      `SELECT wallet_apply($1, 'DOM_LUA', $2, 'QUEST_REWARD', 'TEST', 'x', 'cap-sync') AS b`,
      [id, R.DOM_LUA_BALANCE_CAP * 10],
    );
    expect(res.rows[0]?.b).toBe(R.DOM_LUA_BALANCE_CAP);
  });

  it("giá mặc định của cột stories.price_dom_lua = UNLOCK_PRICE_DOM_LUA; price_xu_vang = UNLOCK_PRICE_XU_STANDARD", async () => {
    const res = await db.query<{ column_name: string; column_default: string }>(
      `SELECT column_name, column_default FROM information_schema.columns
        WHERE table_name = 'stories' AND column_name IN ('price_dom_lua', 'price_xu_vang') ORDER BY 1`,
    );
    expect(res.rows).toEqual([
      { column_name: "price_dom_lua", column_default: String(R.UNLOCK_PRICE_DOM_LUA) },
      { column_name: "price_xu_vang", column_default: String(R.UNLOCK_PRICE_XU_STANDARD) },
    ]);
  });

  it("thưởng và giới hạn trong quest_definitions khớp business-rules", async () => {
    const rows = (
      await db.query<{ code: string; reward_dom_lua: number; daily_limit: number }>(
        `SELECT code, reward_dom_lua, daily_limit FROM quest_definitions ORDER BY code`,
      )
    ).rows;
    expect(rows).toEqual([
      { code: "DAILY_CHECKIN", reward_dom_lua: R.QUEST_DAILY_CHECKIN_REWARD, daily_limit: 1 },
      { code: "READ_COMPLETE", reward_dom_lua: R.QUEST_READ_COMPLETE_REWARD, daily_limit: 1 },
      { code: "REWARDED_AD", reward_dom_lua: R.QUEST_REWARDED_AD_REWARD, daily_limit: R.QUEST_REWARDED_AD_DAILY_LIMIT },
      { code: "SHARE_CARD", reward_dom_lua: R.QUEST_SHARE_CARD_REWARD, daily_limit: 1 },
      { code: "STREAK_7_BONUS", reward_dom_lua: R.QUEST_STREAK_7_REWARD, daily_limit: 1 },
      { code: "WALK_BY_SCAN", reward_dom_lua: R.QUEST_WALK_BY_SCAN_REWARD, daily_limit: 1 },
    ]);
  });

  it("vector embedding 1024 chiều = EMBEDDING_DIMENSIONS", async () => {
    const res = await db.query<{ t: string }>(
      `SELECT format_type(atttypid, atttypmod) AS t FROM pg_attribute
        WHERE attrelid = 'story_embeddings'::regclass AND attname = 'embedding'`,
    );
    expect(res.rows[0]?.t).toBe(`vector(${R.EMBEDDING_DIMENSIONS})`);
  });

  it("tọa độ tâm 34 tỉnh/thành trong provinces khớp VIETNAM_PROVINCES", async () => {
    const rows = (
      await db.query<{
        code: string;
        name: string;
        unit_type: string;
        center_lat: number;
        center_lng: number;
      }>(`SELECT code, name, unit_type, center_lat, center_lng FROM provinces ORDER BY code`)
    ).rows;
    const expected = [...VIETNAM_PROVINCES]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((p) => ({
        code: p.code,
        name: p.name,
        unit_type: p.unitType,
        center_lat: p.centerLat,
        center_lng: p.centerLng,
      }));
    expect(rows).toHaveLength(34);
    expect(
      rows.map((r) => ({
        ...r,
        center_lat: Number(r.center_lat),
        center_lng: Number(r.center_lng),
      })),
    ).toEqual(expected);
  });
});
