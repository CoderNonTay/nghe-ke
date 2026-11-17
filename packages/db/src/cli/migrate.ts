import pg from "pg";
import { PHASE_1A_MIGRATIONS_DIR, PHASE_1B_MIGRATIONS_DIR, migrationStatus, runMigrations } from "../migrate.js";
import { createPgMigrationTarget } from "../pg.js";

/**
 * Cách dùng:
 *   DATABASE_URL=postgres://... node dist/cli/migrate.js            # áp dụng migration Phase 1A còn thiếu
 *   DATABASE_URL=postgres://... node dist/cli/migrate.js --status   # chỉ in trạng thái
 *   DATABASE_URL=postgres://... node dist/cli/migrate.js --phase-1b # CHỈ dùng khi mở Phase 1B (có Giấy phép MXH)
 * Kết nối bằng tài khoản sở hữu schema (không phải ngheke_app).
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("Thiếu biến môi trường DATABASE_URL.");
    process.exit(2);
  }
  const args = new Set(process.argv.slice(2));
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const target = createPgMigrationTarget(client);
    const dirs = [PHASE_1A_MIGRATIONS_DIR, ...(args.has("--phase-1b") ? [PHASE_1B_MIGRATIONS_DIR] : [])];

    if (args.has("--status")) {
      for (const dir of dirs) {
        for (const row of await migrationStatus(target, dir)) console.log(`${row.state.padEnd(18)} ${row.version}`);
      }
      return;
    }

    for (const dir of dirs) {
      const { applied, alreadyApplied } = await runMigrations(target, dir);
      for (const v of alreadyApplied) console.log(`đã có   ${v}`);
      for (const v of applied) console.log(`áp dụng ${v}`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
