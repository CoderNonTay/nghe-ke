import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { vector } from "@electric-sql/pglite-pgvector";
import { postgis } from "@electric-sql/pglite-postgis";
import type { SqlExecutor } from "./executor.js";
import {
  type MigrationTarget,
  PHASE_1A_MIGRATIONS_DIR,
  PHASE_1B_MIGRATIONS_DIR,
  runMigrations,
} from "./migrate.js";

/** Bộ chuyển đổi PGlite sang giao diện `SqlExecutor` dùng chung giữa API và test tích hợp. */
export function createPgliteExecutor(db: PGlite): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await db.query<T>(sql, params);
      return { rows: res.rows };
    },
    async transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R> {
      return db.transaction(async (pgTx) => {
        const txExec: SqlExecutor = {
          async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
            const res = await pgTx.query<T>(sql, params);
            return { rows: res.rows };
          },
          transaction: (inner) => inner(txExec),
        };
        return fn(txExec);
      });
    },
  };
}

/** Đích chạy migration trên PGlite (một kết nối duy nhất). */
export function createPgliteMigrationTarget(db: PGlite): MigrationTarget {
  const target: MigrationTarget = {
    async exec(sql: string) {
      await db.exec(sql);
    },
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await db.query<T>(sql, params);
      return { rows: res.rows };
    },
    async transaction<R>(fn: (tx: MigrationTarget) => Promise<R>) {
      return db.transaction(async (pgTx) => {
        const txTarget: MigrationTarget = {
          async exec(sql: string) {
            await pgTx.exec(sql);
          },
          async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
            const res = await pgTx.query<T>(sql, params);
            return { rows: res.rows };
          },
          transaction: (inner) => inner(txTarget),
        };
        return fn(txTarget);
      });
    },
  };
  return target;
}

/**
 * Khởi tạo PostgreSQL nhúng (PGlite) có sẵn PostGIS, pgvector (1024 chiều) và citext
 * để chạy test đơn vị/tích hợp trên máy Founder không cần Docker (docs/10 mục 6).
 * Chạy đúng trình migration của production; Phase 1B chỉ khi được yêu cầu tường minh.
 */
export async function createEmbeddedTestDb(options?: { includePhase1B?: boolean }): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { postgis, vector, citext } });
  const target = createPgliteMigrationTarget(db);
  await runMigrations(target, PHASE_1A_MIGRATIONS_DIR);
  if (options?.includePhase1B) {
    await runMigrations(target, PHASE_1B_MIGRATIONS_DIR);
  }
  return db;
}
