import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { vector } from "@electric-sql/pglite-pgvector";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  MigrationChecksumError,
  PHASE_1A_MIGRATIONS_DIR,
  PHASE_1B_MIGRATIONS_DIR,
  checksumOf,
  createEmbeddedTestDb,
  createPgliteMigrationTarget,
  migrationStatus,
  runMigrations,
} from "../src/index.js";

const PHASE_1B_TABLES = ["iap_transactions", "vip_subscriptions", "vip_read_logs", "royalty_accruals", "creator_payouts"];

async function count(db: PGlite, sql: string, params: unknown[] = []): Promise<number> {
  const res = await db.query<{ n: number }>(sql, params);
  return Number(res.rows[0]?.n ?? 0);
}

describe("@nghe-ke/db — Migration Phase 1A (S0-02)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createEmbeddedTestDb();
  }, 60_000);

  afterAll(async () => {
    await db?.close();
  });

  it("tạo đúng 32 bảng Phần A (gồm 2 bảng lưu trữ tuân thủ A11) và KHÔNG có bảng tiền thật của Phase 1B", async () => {
    const tables = await count(
      db,
      `SELECT count(*)::int AS n FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
          AND table_name NOT IN ('spatial_ref_sys', 'schema_migrations')`,
    );
    expect(tables).toBe(32);
    const money = await count(db, `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name = ANY($1)`, [
      PHASE_1B_TABLES,
    ]);
    expect(money).toBe(0);
    expect(await count(db, `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name LIKE 'compliance_%'`)).toBe(2);
  });

  it("dữ liệu danh mục: 34 tỉnh/thành (6 thành phố), 6 nhiệm vụ (5 đang bật, REWARDED_AD tắt)", async () => {
    expect(await count(db, `SELECT count(*)::int AS n FROM provinces`)).toBe(34);
    expect(await count(db, `SELECT count(*)::int AS n FROM provinces WHERE unit_type = 'THANH_PHO'`)).toBe(6);
    expect(await count(db, `SELECT count(*)::int AS n FROM quest_definitions`)).toBe(6);
    expect(await count(db, `SELECT count(*)::int AS n FROM quest_definitions WHERE is_active`)).toBe(5);
    expect(
      await count(db, `SELECT count(*)::int AS n FROM quest_definitions WHERE code = 'REWARDED_AD' AND NOT is_active`),
    ).toBe(1);
  });

  it("bảng stories không chứa toàn văn hay tọa độ gốc; có chỉ mục GIST, HNSW và cột mới tiền Sprint 1", async () => {
    const storyCols = (
      await db.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'stories'`,
      )
    ).rows.map((r) => r.column_name);
    expect(storyCols).not.toContain("full_body_content");
    expect(storyCols).not.toContain("raw_submitted_geog");
    expect(storyCols).toContain("ward_code");

    const provinceCols = (
      await db.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'provinces'`,
      )
    ).rows.map((r) => r.column_name);
    expect(provinceCols).toContain("center_lat");
    expect(provinceCols).toContain("center_lng");

    const bodyCols = (
      await db.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'story_bodies'`,
      )
    ).rows.map((r) => r.column_name);
    expect(bodyCols).toContain("pending_revision_json");

    expect(await count(db, `SELECT count(*)::int AS n FROM pg_indexes WHERE indexname = 'idx_stories_display_geog'`)).toBe(1);
    expect(await count(db, `SELECT count(*)::int AS n FROM pg_indexes WHERE indexname = 'idx_story_embeddings_hnsw'`)).toBe(1);
  });

  it("ghi lại 2 migration với checksum; chạy lại không áp dụng thêm gì", async () => {
    const target = createPgliteMigrationTarget(db);
    const status = await migrationStatus(target, PHASE_1A_MIGRATIONS_DIR);
    expect(status).toEqual([
      { version: "0001_phase_1a", state: "APPLIED" },
      { version: "0002_roles_and_grants", state: "APPLIED" },
    ]);
    const rerun = await runMigrations(target, PHASE_1A_MIGRATIONS_DIR);
    expect(rerun.applied).toEqual([]);
    expect(rerun.alreadyApplied).toEqual(["0001_phase_1a", "0002_roles_and_grants"]);
  });

  it("checksum không phụ thuộc kiểu xuống dòng (CRLF trên Windows = LF trên Linux)", () => {
    const sql = readFileSync(join(PHASE_1A_MIGRATIONS_DIR, "0002_roles_and_grants.sql"), "utf8");
    expect(checksumOf(sql.replace(/\r?\n/g, "\r\n"))).toBe(checksumOf(sql.replace(/\r\n/g, "\n")));
  });

  it("từ chối chạy khi một migration đã áp dụng bị sửa nội dung", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ngheke-mig-"));
    writeFileSync(join(dir, "0001_a.sql"), "CREATE TABLE t_a (id int);");
    const fresh = await PGlite.create();
    try {
      const target = createPgliteMigrationTarget(fresh);
      expect((await runMigrations(target, dir)).applied).toEqual(["0001_a"]);
      writeFileSync(join(dir, "0001_a.sql"), "CREATE TABLE t_a (id bigint);");
      await expect(runMigrations(target, dir)).rejects.toBeInstanceOf(MigrationChecksumError);
    } finally {
      await fresh.close();
    }
  });

  it("migration lỗi được rollback trọn vẹn, không ghi vào schema_migrations, tệp sau không chạy", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ngheke-mig-"));
    writeFileSync(join(dir, "0001_ok.sql"), "CREATE TABLE t_ok (id int);");
    writeFileSync(join(dir, "0002_bad.sql"), "CREATE TABLE t_half (id int); SELECT * FROM bang_khong_ton_tai;");
    writeFileSync(join(dir, "0003_after.sql"), "CREATE TABLE t_after (id int);");
    const fresh = await PGlite.create();
    try {
      const target = createPgliteMigrationTarget(fresh);
      await expect(runMigrations(target, dir)).rejects.toThrow(/bang_khong_ton_tai/);
      const tables = (
        await fresh.query<{ table_name: string }>(
          `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`,
        )
      ).rows.map((r) => r.table_name);
      expect(tables).toEqual(["schema_migrations", "t_ok"]);
      const versions = (await fresh.query<{ version: string }>(`SELECT version FROM schema_migrations`)).rows;
      expect(versions.map((v) => v.version)).toEqual(["0001_ok"]);
    } finally {
      await fresh.close();
    }
  });

  it("Phase 1B chỉ chạy khi được gọi tường minh và cũng được ghi checksum", async () => {
    const withB = await PGlite.create({ extensions: { postgis, vector, citext } });
    try {
      const target = createPgliteMigrationTarget(withB);
      await runMigrations(target, PHASE_1A_MIGRATIONS_DIR);
      const res = await runMigrations(target, PHASE_1B_MIGRATIONS_DIR);
      expect(res.applied).toEqual(["0100_phase_1b"]);
      expect(
        await count(withB, `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name = ANY($1)`, [
          PHASE_1B_TABLES,
        ]),
      ).toBe(5);
    } finally {
      await withB.close();
    }
  }, 60_000);
});

describe("@nghe-ke/db — Vai trò ngheke_app không phải superuser (0002_roles_and_grants)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createEmbeddedTestDb();
  }, 60_000);

  afterAll(async () => {
    await db?.close();
  });

  async function asApp<T>(fn: () => Promise<T>): Promise<T> {
    await db.exec("SET ROLE ngheke_app");
    try {
      return await fn();
    } finally {
      await db.exec("RESET ROLE");
    }
  }

  it("hai vai trò đều NOLOGIN và không phải superuser", async () => {
    const roles = (
      await db.query<{ rolname: string; rolsuper: boolean; rolcanlogin: boolean }>(
        `SELECT rolname, rolsuper, rolcanlogin FROM pg_roles WHERE rolname IN ('ngheke_app', 'ngheke_audit') ORDER BY 1`,
      )
    ).rows;
    expect(roles).toEqual([
      { rolname: "ngheke_app", rolsuper: false, rolcanlogin: false },
      { rolname: "ngheke_audit", rolsuper: false, rolcanlogin: false },
    ]);
  });

  it("được gọi wallet_apply; KHÔNG được sửa/xóa sổ cái, sửa danh mục, đụng schema_migrations", async () => {
    const userId = (
      await db.query<{ id: string }>(
        `INSERT INTO users (username, display_name, referral_code) VALUES ('role_test', 'Role', 'ROLE0001') RETURNING id`,
      )
    ).rows[0]!.id;
    await db.query(`INSERT INTO wallets (user_id) VALUES ($1)`, [userId]);

    await asApp(() =>
      db.query(`SELECT wallet_apply($1, 'DOM_LUA', 50, 'QUEST_REWARD', 'QUEST', 'x', 'role-test-1')`, [userId]),
    );
    await expect(asApp(() => db.query(`UPDATE wallet_ledger_entries SET delta_amount = 1`))).rejects.toThrow(
      /permission denied/,
    );
    await expect(asApp(() => db.query(`DELETE FROM wallet_ledger_entries`))).rejects.toThrow(/permission denied/);
    await expect(asApp(() => db.query(`UPDATE provinces SET name = 'x' WHERE code = '01'`))).rejects.toThrow(
      /permission denied/,
    );
    await expect(asApp(() => db.query(`SELECT * FROM schema_migrations`))).rejects.toThrow(/permission denied/);
  });

  it("ghi được nhật ký tuân thủ và xóa bản quá hạn, nhưng KHÔNG đọc được IP/user agent hay cột mã hóa PII", async () => {
    await asApp(() =>
      db.query(
        `INSERT INTO compliance_security_logs (action_type, ip_address, user_agent) VALUES ('SIGN_IN', '203.0.113.9', 'test')`,
      ),
    );
    await expect(asApp(() => db.query(`SELECT ip_address, user_agent FROM compliance_security_logs`))).rejects.toThrow(
      /permission denied/,
    );
    await asApp(() =>
      db.query(`DELETE FROM compliance_security_logs WHERE purge_after < $1::timestamptz`, [new Date().toISOString()]),
    );
    await expect(asApp(() => db.query(`UPDATE compliance_account_archives SET purge_after = now()`))).rejects.toThrow(
      /permission denied/,
    );

    const archUserId = (
      await db.query<{ id: string }>(
        `INSERT INTO users (username, display_name, referral_code) VALUES ('arch_app_test', 'Arch App', 'ARCHAPP1') RETURNING id`,
      )
    ).rows[0]!.id;
    await asApp(() =>
      db.query(
        `INSERT INTO compliance_account_archives (user_id, phone_hash, phone_encrypted, email_encrypted, phone_cooldown_until)
         VALUES ($1::uuid, 'hash_arch_app', $2::bytea, $3::bytea, now() + interval '30 days')`,
        [archUserId, Buffer.from([1, 2]), Buffer.from([3, 4])],
      ),
    );
    await expect(
      asApp(() => db.query(`SELECT phone_encrypted, email_encrypted FROM compliance_account_archives`)),
    ).rejects.toThrow(/permission denied/);
    const cooled = await asApp(() =>
      db.query<{ phone_cooldown_until: unknown }>(
        `SELECT phone_cooldown_until FROM compliance_account_archives WHERE user_id = $1::uuid`,
        [archUserId],
      ),
    );
    expect(cooled.rows[0]?.phone_cooldown_until).toBeTruthy();
  });

  it("chỉ làm mới được bản đồ cụm tỉnh qua hàm SECURITY DEFINER và giữ tọa độ đất liền Đà Nẵng", async () => {
    const authorId = (
      await db.query<{ id: string }>(
        `INSERT INTO users (username, display_name, referral_code) VALUES ('cluster_author', 'Tác Giả ĐN', 'CLUST001') RETURNING id`,
      )
    ).rows[0]!.id;
    await db.query(
      `INSERT INTO stories (
         author_id, slug, title, category, origin_declaration, location_type,
         display_geog, unlock_radius_m, h3_res7, h3_res9, province_code,
         ward_display_name, place_label, hook_preview_content, word_count,
         reading_time_sec, status, published_at
       ) VALUES (
         $1::uuid, 'hoang-sa-da-nang-cluster-test', 'Ký Ức Hoàng Sa',
         'CULTURE_HISTORY', 'REAL_HISTORICAL', 'PUBLIC_LANDMARK',
         ST_SetSRID(ST_MakePoint(111.6167, 16.5333), 4326)::geography,
         100, '876526369ffffff', '89652636903ffff', '48',
         'Đặc khu Hoàng Sa', 'Quần đảo Hoàng Sa, Đà Nẵng',
         'Đoạn mở đầu về chủ quyền biển đảo Việt Nam...', 400, 120, 'PUBLISHED', now()
       )`,
      [authorId],
    );

    await expect(asApp(() => db.query(`REFRESH MATERIALIZED VIEW map_province_clusters`))).rejects.toThrow(
      /permission denied|must be owner/,
    );
    await asApp(() => db.query(`SELECT refresh_map_province_clusters()`));

    const cluster = (
      await asApp(() =>
        db.query<{ center_lat: number; center_lng: number; story_count: string }>(
          `SELECT center_lat, center_lng, story_count::text FROM map_province_clusters WHERE province_code = '48'`,
        ),
      )
    ).rows[0];
    expect(Number(cluster?.story_count)).toBe(1);
    expect(Number(cluster?.center_lat)).toBeCloseTo(16.0544, 4);
    expect(Number(cluster?.center_lng)).toBeCloseTo(108.2022, 4);
  });

  it("vai trò kiểm toán chỉ đọc được 2 bảng tuân thủ", async () => {
    await db.exec("SET ROLE ngheke_audit");
    try {
      await db.query(`SELECT ip_address FROM compliance_security_logs`);
      await expect(db.query(`SELECT * FROM users`)).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("RESET ROLE");
    }
  });
});
