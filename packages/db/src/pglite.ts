import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { vector } from "@electric-sql/pglite-pgvector";
import { postgis } from "@electric-sql/pglite-postgis";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, "..", "migrations");

export function loadMigrationSql(fileName: "0001_phase_1a.sql" | "0002_phase_1b.sql"): string {
  return readFileSync(join(MIGRATIONS_DIR, fileName), "utf8");
}

/**
 * Khởi tạo PostgreSQL nhúng (PGlite) có sẵn PostGIS, pgvector (1024 chiều) và citext
 * để chạy test đơn vị/tích hợp trên máy Founder không cần mở Docker (docs/10 Mục 6).
 */
export async function createEmbeddedTestDb(options?: {
  includePhase1B?: boolean;
}): Promise<PGlite> {
  const db = await PGlite.create({
    extensions: {
      postgis,
      vector,
      citext,
    },
  });

  await db.exec(loadMigrationSql("0001_phase_1a.sql"));
  if (options?.includePhase1B) {
    await db.exec(loadMigrationSql("0002_phase_1b.sql"));
  }
  return db;
}
