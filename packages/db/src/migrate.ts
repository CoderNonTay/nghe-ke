import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Trình chạy migration SQL thuần (docs/10 KT-05, docs/15 S0-02).
 * - Mỗi tệp *.sql chạy trong MỘT giao dịch; lỗi thì tự rollback, tệp sau không chạy.
 * - Ghi lại phiên bản + checksum vào schema_migrations; tệp đã chạy mà bị sửa nội dung → từ chối chạy.
 * - Phase 1B nằm ở thư mục riêng và chỉ chạy khi được gọi tường minh (CLAUDE.md quy tắc 6).
 */

const PACKAGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const PHASE_1A_MIGRATIONS_DIR = join(PACKAGE_ROOT, "migrations");
export const PHASE_1B_MIGRATIONS_DIR = join(PACKAGE_ROOT, "migrations-phase-1b");

export interface MigrationTarget {
  /** Chạy một chuỗi nhiều câu lệnh SQL (không tham số). */
  exec(sql: string): Promise<void>;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  transaction<R>(fn: (tx: MigrationTarget) => Promise<R>): Promise<R>;
}

export interface MigrationFile {
  version: string;
  sql: string;
  checksum: string;
}

export class MigrationChecksumError extends Error {
  constructor(public readonly version: string) {
    super(
      `Migration ${version} đã được áp dụng nhưng nội dung tệp đã bị sửa. ` +
        `Không sửa migration cũ; hãy viết một migration mới.`,
    );
    this.name = "MigrationChecksumError";
  }
}

/** Băm nội dung sau khi đưa xuống dòng về LF, để Windows và Linux cho cùng checksum. */
export function checksumOf(sql: string): string {
  return createHash("sha256").update(sql.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

export function readMigrationFiles(dir: string): MigrationFile[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => {
      const sql = readFileSync(join(dir, name), "utf8");
      return { version: name.replace(/\.sql$/, ""), sql, checksum: checksumOf(sql) };
    });
}

const MIGRATION_LOCK_KEY = 7_331_001; // khóa tư vấn: hai lần triển khai chạy cùng lúc không đè nhau

export async function runMigrations(
  db: MigrationTarget,
  dir: string,
): Promise<{ applied: string[]; alreadyApplied: string[] }> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
        version    text PRIMARY KEY,
        checksum   text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  await db.query(`SELECT pg_advisory_lock($1)`, [MIGRATION_LOCK_KEY]);
  try {
    const done = new Map(
      (await db.query<{ version: string; checksum: string }>(`SELECT version, checksum FROM schema_migrations`)).rows.map(
        (r) => [r.version, r.checksum] as const,
      ),
    );

    const applied: string[] = [];
    const alreadyApplied: string[] = [];
    for (const file of readMigrationFiles(dir)) {
      const recorded = done.get(file.version);
      if (recorded !== undefined) {
        if (recorded !== file.checksum) throw new MigrationChecksumError(file.version);
        alreadyApplied.push(file.version);
        continue;
      }
      await db.transaction(async (tx) => {
        await tx.exec(file.sql);
        await tx.query(`INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)`, [
          file.version,
          file.checksum,
        ]);
      });
      applied.push(file.version);
    }
    return { applied, alreadyApplied };
  } finally {
    await db.query(`SELECT pg_advisory_unlock($1)`, [MIGRATION_LOCK_KEY]);
  }
}

export async function migrationStatus(
  db: MigrationTarget,
  dir: string,
): Promise<Array<{ version: string; state: "APPLIED" | "PENDING" | "CHECKSUM_MISMATCH" }>> {
  const exists = await db.query<{ ok: boolean }>(`SELECT to_regclass('public.schema_migrations') IS NOT NULL AS ok`);
  const done = new Map<string, string>();
  if (exists.rows[0]?.ok) {
    for (const r of (await db.query<{ version: string; checksum: string }>(`SELECT version, checksum FROM schema_migrations`)).rows) {
      done.set(r.version, r.checksum);
    }
  }
  return readMigrationFiles(dir).map((f) => {
    const recorded = done.get(f.version);
    if (recorded === undefined) return { version: f.version, state: "PENDING" as const };
    return { version: f.version, state: recorded === f.checksum ? ("APPLIED" as const) : ("CHECKSUM_MISMATCH" as const) };
  });
}
