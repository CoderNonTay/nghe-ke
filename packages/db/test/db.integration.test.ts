import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  type SqlExecutor,
  WalletDbError,
  applyWalletDelta,
  createEmbeddedTestDb,
} from "../src/index.js";

async function readStoryBodyIfAuthorizedForTest(
  db: SqlExecutor,
  params: { userId: string; storyId: string },
): Promise<string> {
  const res = await db.query<{ full_body_content: string }>(
    `SELECT sb.full_body_content
       FROM stories s
       JOIN story_bodies sb ON sb.story_id = s.id
      WHERE s.id = $1::uuid
        AND s.status = 'PUBLISHED'
        AND (
          s.author_id = $2::uuid
          OR EXISTS (
            SELECT 1 FROM story_unlocks u
             WHERE u.story_id = s.id AND u.user_id = $2::uuid
          )
        )`,
    [params.storyId, params.userId],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error("STORY_LOCKED");
  }
  return row.full_body_content;
}

async function unlockStoryWithDomLuaForTest(
  db: SqlExecutor,
  params: { userId: string; storyId: string },
): Promise<{ fullBodyContent: string; alreadyUnlocked: boolean }> {
  return db.transaction(async (tx) => {
    const existing = await tx.query<{ id: string }>(
      `SELECT id FROM story_unlocks WHERE user_id = $1::uuid AND story_id = $2::uuid LIMIT 1`,
      [params.userId, params.storyId],
    );
    if (existing.rows[0]) {
      const fullBodyContent = await readStoryBodyIfAuthorizedForTest(tx, params);
      return { fullBodyContent, alreadyUnlocked: true };
    }

    const storyRes = await tx.query<{ price_dom_lua: number }>(
      `SELECT price_dom_lua FROM stories WHERE id = $1::uuid AND status = 'PUBLISHED' FOR SHARE`,
      [params.storyId],
    );
    const story = storyRes.rows[0];
    if (!story) {
      throw new Error("NOT_FOUND");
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

    const fullBodyContent = await readStoryBodyIfAuthorizedForTest(tx, params);
    return { fullBodyContent, alreadyUnlocked: false };
  });
}

async function deleteAccountTwoPhaseForTest(
  db: SqlExecutor,
  params: {
    userId: string;
    wasAccountSuspended: boolean;
    dismissedUrgentReportsCount: number;
  },
): Promise<void> {
  await db.transaction(async (tx) => {
    const userRes = await tx.query<{
      id: string;
      username: string;
      email: string | null;
      phone_hash: string | null;
      phone_encrypted: Uint8Array | null;
      phone_verified_at: string | null;
      posting_suspended_until: string | null;
    }>(
      `SELECT id, username, email, phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until
         FROM users WHERE id = $1::uuid FOR UPDATE`,
      [params.userId],
    );
    const user = userRes.rows[0];
    if (!user) {
      throw new Error("NOT_FOUND");
    }

    const identities = await tx.query<{ provider: string; provider_subject: string }>(
      `SELECT provider, provider_subject FROM auth_identities WHERE user_id = $1::uuid`,
      [params.userId],
    );

    await tx.query(
      `INSERT INTO compliance_account_archives (
         user_id, username_encrypted, email_encrypted, provider_subjects_encrypted,
         phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until,
         was_account_suspended, dismissed_urgent_reports_count, phone_cooldown_until
       ) VALUES (
         $1::uuid, $2::bytea, $3::bytea, $4::bytea,
         $5, $6::bytea, $7::timestamptz, $8::timestamptz,
         $9, $10, now() + interval '30 days'
       )`,
      [
        params.userId,
        Buffer.from(`enc:${user.username}`, "utf8"),
        user.email ? Buffer.from(`enc:${user.email}`, "utf8") : null,
        Buffer.from(`enc:${JSON.stringify(identities.rows)}`, "utf8"),
        user.phone_hash,
        user.phone_encrypted,
        user.phone_verified_at,
        user.posting_suspended_until,
        params.wasAccountSuspended,
        params.dismissedUrgentReportsCount,
      ],
    );

    await tx.query(`DELETE FROM auth_identities WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM refresh_tokens WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(
      `UPDATE users
          SET status = 'DELETED',
              username = $2,
              display_name = 'Người kể ẩn danh',
              email = NULL,
              phone_hash = NULL,
              phone_encrypted = NULL,
              deleted_at = now()
        WHERE id = $1::uuid`,
      [params.userId, `deleted_${params.userId.replace(/-/g, "").slice(0, 12)}`],
    );
  });
}

function wrapPglite(pg: PGlite): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await pg.query<T>(sql, params);
      return { rows: res.rows };
    },
    async transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R> {
      return pg.transaction(async (pgliteTx) => {
        const txExec: SqlExecutor = {
          async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
            const res = await pgliteTx.query<T>(sql, params);
            return { rows: res.rows };
          },
          async transaction<InnerR>(innerFn: (innerTx: SqlExecutor) => Promise<InnerR>) {
            return innerFn(txExec);
          },
        };
        return fn(txExec);
      });
    },
  };
}

describe("@nghe-ke/db — Kiểm thử tích hợp PostgreSQL + PostGIS + pgvector (docs/10 Mục 6)", () => {
  let rawPg: PGlite;
  let db: SqlExecutor;

  beforeAll(async () => {
    rawPg = await createEmbeddedTestDb({ includePhase1B: true });
    db = wrapPglite(rawPg);
  }, 60_000);

  afterAll(async () => {
    if (rawPg) {
      await rawPg.close();
    }
  });

  it("chạy sạch toàn bộ schema 06a (Phần A + A11 + Phần B): đủ 34 tỉnh/thành và 6 nhiệm vụ", async () => {
    const prov = await db.query<{ cnt: string }>(`SELECT count(*)::text AS cnt FROM provinces`);
    expect(Number(prov.rows[0]?.cnt)).toBe(34);

    const quests = await db.query<{ cnt: string }>(`SELECT count(*)::text AS cnt FROM quest_definitions`);
    expect(Number(quests.rows[0]?.cnt)).toBe(6);
  });

  it("wallet_apply đảm bảo chống trùng idempotency, trần 300 Đốm Lửa, không âm, sổ cái chỉ-ghi-thêm", async () => {
    const uRes = await db.query<{ id: string }>(
      `INSERT INTO users (username, display_name, referral_code)
       VALUES ('wanderer1', 'Lữ Khách Một', 'REF00001') RETURNING id`,
    );
    const userId = uRes.rows[0]!.id;
    await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 0)`, [userId]);

    // 1. Cộng vượt trần 300 → tự chặn ở 300
    const bal1 = await applyWalletDelta(db, {
      userId,
      currency: "DOM_LUA",
      delta: 350,
      txType: "QUEST_REWARD",
      idempotencyKey: "idem-cap-1",
    });
    expect(bal1).toBe(300);

    // 2. Gọi lặp cùng idempotencyKey → không cộng thêm, sổ cái vẫn chỉ có 1 dòng
    const balReplay = await applyWalletDelta(db, {
      userId,
      currency: "DOM_LUA",
      delta: 350,
      txType: "QUEST_REWARD",
      idempotencyKey: "idem-cap-1",
    });
    expect(balReplay).toBe(300);

    const ledgerCnt = await db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM wallet_ledger_entries WHERE user_id = $1::uuid`,
      [userId],
    );
    expect(Number(ledgerCnt.rows[0]?.cnt)).toBe(1);

    // 3. Trừ quá số dư → lỗi WalletDbError(INSUFFICIENT_BALANCE), số dư giữ nguyên 300
    await expect(
      applyWalletDelta(db, {
        userId,
        currency: "DOM_LUA",
        delta: -500,
        txType: "UNLOCK_SPEND",
        idempotencyKey: "idem-overspend",
      }),
    ).rejects.toBeInstanceOf(WalletDbError);

    await expect(
      applyWalletDelta(db, {
        userId,
        currency: "DOM_LUA",
        delta: -500,
        txType: "UNLOCK_SPEND",
        idempotencyKey: "idem-overspend-2",
      }),
    ).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });

    // 4. Sổ cái cấm UPDATE/DELETE trực tiếp
    await expect(
      db.query(`DELETE FROM wallet_ledger_entries WHERE user_id = $1::uuid`, [userId]),
    ).rejects.toThrow(/LEDGER_IS_APPEND_ONLY/);
  });

  it("mở khóa truyện nguyên tử, chặn đọc trái phép (403 STORY_LOCKED) và không lộ tọa độ gốc", async () => {
    const authorRes = await db.query<{ id: string }>(
      `INSERT INTO users (username, display_name, referral_code)
       VALUES ('author_hn', 'Người Giữ Lửa Hà Nội', 'REFAUTH1') RETURNING id`,
    );
    const readerRes = await db.query<{ id: string }>(
      `INSERT INTO users (username, display_name, referral_code)
       VALUES ('reader_sg', 'Độc Giả Phương Xa', 'REFREAD1') RETURNING id`,
    );
    const authorId = authorRes.rows[0]!.id;
    const readerId = readerRes.rows[0]!.id;

    await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 25)`, [readerId]);

    const storyRes = await db.query<{ id: string }>(
      `INSERT INTO stories (
         author_id, slug, title, category, origin_declaration, location_type,
         display_geog, unlock_radius_m, h3_res7, h3_res9, province_code,
         ward_display_name, place_label, hook_preview_content, word_count,
         reading_time_sec, price_dom_lua, status, published_at
       ) VALUES (
         $1::uuid, 'tieng-chuong-ho-guom', 'Tiếng Chuông Đêm Hồ Gươm',
         'LEGEND_MYSTERY', 'ORAL_FOLKLORE', 'FUZZY_ZONE',
         ST_SetSRID(ST_MakePoint(105.8535, 21.0292), 4326)::geography,
         300, '876526369ffffff', '89652636903ffff', '01',
         'Phường Hoàn Kiếm', 'Khu vực quanh Hồ Gươm',
         'Đoạn mở đầu 20% gây tò mò...', 450, 135, 20, 'PUBLISHED', now()
       ) RETURNING id`,
      [authorId],
    );
    const storyId = storyRes.rows[0]!.id;

    await db.query(
      `INSERT INTO story_bodies (story_id, full_body_content)
       VALUES ($1::uuid, 'Toàn văn câu chuyện bí mật chỉ hiển thị sau khi mở khóa.')`,
      [storyId],
    );
    await db.query(
      `INSERT INTO story_locations_private (story_id, raw_submitted_geog)
       VALUES ($1::uuid, ST_SetSRID(ST_MakePoint(105.8522, 21.0285), 4326)::geography)`,
      [storyId],
    );

    // 1. Chưa mở khóa → đọc toàn văn bị chặn STORY_LOCKED
    await expect(
      readStoryBodyIfAuthorizedForTest(db, { userId: readerId, storyId }),
    ).rejects.toThrow(/STORY_LOCKED/);

    // 2. Bấm mở khóa 10 lần liên tiếp → chỉ trừ 20 Đốm Lửa đúng 1 lần (còn 5 Đốm Lửa)
    for (let i = 0; i < 10; i++) {
      const unlocked = await unlockStoryWithDomLuaForTest(db, { userId: readerId, storyId });
      expect(unlocked.fullBodyContent).toContain("Toàn văn câu chuyện bí mật");
      if (i > 0) expect(unlocked.alreadyUnlocked).toBe(true);
    }

    const balAfter = await db.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [readerId],
    );
    expect(balAfter.rows[0]?.dom_lua_balance).toBe(5);

    // 3. Truyện bị gỡ/tạm ẩn (HIDDEN_PENDING_REVIEW, REMOVED) → chặn đọc toàn văn dù đã mở khóa
    await db.query(`UPDATE stories SET status = 'HIDDEN_PENDING_REVIEW' WHERE id = $1::uuid`, [storyId]);
    await expect(
      readStoryBodyIfAuthorizedForTest(db, { userId: readerId, storyId }),
    ).rejects.toThrow(/STORY_LOCKED/);

    await db.query(`UPDATE stories SET status = 'REMOVED' WHERE id = $1::uuid`, [storyId]);
    await expect(
      readStoryBodyIfAuthorizedForTest(db, { userId: readerId, storyId }),
    ).rejects.toThrow(/STORY_LOCKED/);

    await db.query(`UPDATE stories SET status = 'PUBLISHED' WHERE id = $1::uuid`, [storyId]);
    await expect(
      readStoryBodyIfAuthorizedForTest(db, { userId: readerId, storyId }),
    ).resolves.toContain("Toàn văn câu chuyện bí mật");

    // 4. Kiểm tra bảng stories công khai tuyệt đối không có cột raw_submitted_geog hay full_body_content
    const publicStory = await db.query<Record<string, unknown>>(
      `SELECT * FROM stories WHERE id = $1::uuid`,
      [storyId],
    );
    expect(publicStory.rows[0]).not.toHaveProperty("raw_submitted_geog");
    expect(publicStory.rows[0]).not.toHaveProperty("full_body_content");
  });

  it("xóa tài khoản 2 pha: tẩy sạch PII trên users và lưu lưu trữ tuân thủ + cooldown SĐT 30 ngày", async () => {
    const uRes = await db.query<{ id: string }>(
      `INSERT INTO users (
         username, display_name, email, phone_hash, phone_encrypted, phone_verified_at,
         posting_suspended_until, referral_code
       ) VALUES (
         'todelete', 'Người Dùng Thử', 'test@ngheke.vn', 'hash_phone_0988', $1::bytea, now(),
         now() + interval '7 days', 'REFDEL01'
       ) RETURNING id`,
      [Buffer.from("enc:0988000001", "utf8")],
    );
    const userId = uRes.rows[0]!.id;
    await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 40)`, [userId]);
    await db.query(
      `INSERT INTO auth_identities (user_id, provider, provider_subject) VALUES ($1::uuid, 'GOOGLE', 'sub-123')`,
      [userId],
    );

    await deleteAccountTwoPhaseForTest(db, {
      userId,
      wasAccountSuspended: true,
      dismissedUrgentReportsCount: 2,
    });

    const scrubbed = await db.query<{
      status: string;
      email: string | null;
      phone_hash: string | null;
      display_name: string;
    }>(`SELECT status, email, phone_hash, display_name FROM users WHERE id = $1::uuid`, [userId]);
    expect(scrubbed.rows[0]).toEqual({
      status: "DELETED",
      email: null,
      phone_hash: null,
      display_name: "Người kể ẩn danh",
    });

    const archive = await db.query<{
      phone_hash: string;
      username_encrypted: Uint8Array | null;
      email_encrypted: Uint8Array | null;
      provider_subjects_encrypted: Uint8Array | null;
      was_account_suspended: boolean;
      dismissed_urgent_reports_count: number;
      phone_cooldown_until: string | null;
      posting_suspended_until: string | null;
    }>(
      `SELECT phone_hash, username_encrypted, email_encrypted, provider_subjects_encrypted,
              was_account_suspended, dismissed_urgent_reports_count,
              phone_cooldown_until, posting_suspended_until
         FROM compliance_account_archives WHERE user_id = $1::uuid`,
      [userId],
    );
    expect(archive.rows[0]).toMatchObject({
      phone_hash: "hash_phone_0988",
      was_account_suspended: true,
      dismissed_urgent_reports_count: 2,
    });
    expect(archive.rows[0]?.username_encrypted).toBeTruthy();
    expect(archive.rows[0]?.email_encrypted).toBeTruthy();
    expect(archive.rows[0]?.provider_subjects_encrypted).toBeTruthy();
    expect(archive.rows[0]?.phone_cooldown_until).toBeTruthy();
    expect(archive.rows[0]?.posting_suspended_until).toBeTruthy();
  });
});
