import pg from "pg";
import type { MigrationTarget } from "./migrate.js";
import type { SqlExecutor } from "./operations.js";

/**
 * Bộ chuyển đổi PostgreSQL thật (node-postgres) cho cùng giao diện SqlExecutor mà PGlite dùng trong test.
 * Mỗi transaction() mượn RIÊNG một kết nối từ pool — đây là điều kiện để test đồng thời có ý nghĩa.
 */
export function createPgExecutor(pool: pg.Pool): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await pool.query(sql, params as unknown[] | undefined);
      return { rows: res.rows as T[] };
    },
    async transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R> {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(clientExecutor(client));
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

/** Executor gắn với một kết nối đang mở giao dịch; transaction() lồng nhau dùng lại chính kết nối đó. */
function clientExecutor(client: pg.PoolClient | pg.Client): SqlExecutor {
  const self: SqlExecutor = {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await client.query(sql, params as unknown[] | undefined);
      return { rows: res.rows as T[] };
    },
    async transaction<R>(fn: (tx: SqlExecutor) => Promise<R>) {
      return fn(self);
    },
  };
  return self;
}

/**
 * Đích chạy migration trên MỘT kết nối cố định (khóa tư vấn pg_advisory_lock gắn với phiên,
 * nên lock và unlock phải đi cùng một kết nối — không dùng Pool cho việc này).
 */
export function createPgMigrationTarget(client: pg.Client): MigrationTarget {
  const target: MigrationTarget = {
    async exec(sql: string) {
      await client.query(sql);
    },
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await client.query(sql, params as unknown[] | undefined);
      return { rows: res.rows as T[] };
    },
    async transaction<R>(fn: (tx: MigrationTarget) => Promise<R>) {
      await client.query("BEGIN");
      try {
        const nested: MigrationTarget = { ...target, transaction: (inner) => inner(nested) };
        const result = await fn(nested);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      }
    },
  };
  return target;
}
