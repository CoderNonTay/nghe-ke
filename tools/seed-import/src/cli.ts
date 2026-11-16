import { readFileSync } from "node:fs";
import pg from "pg";
import type { SqlExecutor } from "@nghe-ke/db";
import type { CreateStoryInput } from "@nghe-ke/shared";
import { importSeedStories } from "./importer.js";

function createPgPoolExecutor(pool: pg.Pool): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await pool.query(sql, params);
      return { rows: res.rows as T[] };
    },
    async transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R> {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const txExec: SqlExecutor = {
          async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
            const res = await client.query(sql, params);
            return { rows: res.rows as T[] };
          },
          async transaction<InnerR>(innerFn: (innerTx: SqlExecutor) => Promise<InnerR>) {
            return innerFn(txExec);
          },
        };
        const out = await fn(txExec);
        await client.query("COMMIT");
        return out;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Cách dùng: pnpm --filter @nghe-ke/seed-import start <duong-dan-file.json>");
    process.exit(1);
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("Thiếu biến môi trường DATABASE_URL.");
    process.exit(1);
  }

  const stories = JSON.parse(readFileSync(filePath, "utf8")) as CreateStoryInput[];
  const pool = new pg.Pool({ connectionString: databaseUrl });
  try {
    const result = await importSeedStories(createPgPoolExecutor(pool), stories);
    console.log(`Đã nạp thành công ${result.importedCount} truyện mồi lên bản đồ.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
