import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { generateDbTypes } from "../codegen.js";
import { createPgExecutor } from "../pg.js";
import { createEmbeddedTestDb, createPgliteExecutor } from "../pglite.js";

/**
 * Sinh `packages/db/src/types.generated.ts` từ PostgreSQL thật (`DATABASE_URL`) hoặc PostgreSQL nhúng (`--pglite`).
 * Cách dùng:
 *   DATABASE_URL=postgres://... node dist/cli/codegen.js
 *   pnpm --filter @nghe-ke/db exec tsx src/cli/codegen.ts --pglite
 */
async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const usePglite = args.has("--pglite") || !process.env.DATABASE_URL;
  const outPath = join(dirname(fileURLToPath(import.meta.url)), "..", "types.generated.ts");

  let content: string;
  if (usePglite) {
    const pglite = await createEmbeddedTestDb();
    try {
      content = await generateDbTypes(createPgliteExecutor(pglite));
    } finally {
      await pglite.close();
    }
    writeFileSync(outPath, content, "utf8");
    console.log(`[db:codegen] Đã sinh ${outPath} từ PostgreSQL nhúng (PGlite / Phase 1A).`);
    return;
  }

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    content = await generateDbTypes(createPgExecutor(pool));
  } finally {
    await pool.end();
  }
  writeFileSync(outPath, content, "utf8");
  console.log(`[db:codegen] Đã sinh ${outPath} từ PostgreSQL thật (DATABASE_URL).`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
