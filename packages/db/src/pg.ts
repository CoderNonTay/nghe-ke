import pg from "pg";
import type { SqlExecutor } from "./executor.js";
import type { MigrationTarget } from "./migrate.js";

export interface ClosableSqlExecutor extends SqlExecutor {
  close(): Promise<void>;
}

/**
 * Tạo `pg.Pool` (tối đa 20 kết nối theo docs/16 mục 3.3) và bọc thành `SqlExecutor`
 * để `apps/api` kết nối PostgreSQL thật mà không phải phụ thuộc trực tiếp vào gói `pg`.
 */
export function createPgPoolExecutor(
  connectionString: string,
  options?: {
    max?: number;
    idleTimeoutMillis?: number;
    connectionTimeoutMillis?: number;
    statementTimeoutMs?: number;
    idleInTransactionSessionTimeoutMs?: number;
  },
): ClosableSqlExecutor {
  const pool = new pg.Pool({
    connectionString,
    max: options?.max ?? 20,
    idleTimeoutMillis: options?.idleTimeoutMillis ?? 30_000,
    connectionTimeoutMillis: options?.connectionTimeoutMillis ?? 5_000,
    statement_timeout: options?.statementTimeoutMs ?? 15_000,
    idle_in_transaction_session_timeout: options?.idleInTransactionSessionTimeoutMs ?? 15_000,
  });
  // Chặn unhandled 'error' trên kết nối nhàn rỗi làm sập tiến trình Node.
  pool.on("error", (err) => {
    console.error("[nghe-ke/db] Lỗi kết nối nhàn rỗi trong pg.Pool:", err.message);
  });
  const base = createPgExecutor(pool);
  return {
    query: base.query,
    transaction: base.transaction,
    async close() {
      await pool.end();
    },
  };
}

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
