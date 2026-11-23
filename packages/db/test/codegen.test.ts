import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createEmbeddedTestDb, createPgliteExecutor, generateDbTypes } from "../src/index.js";

const TYPES_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "types.generated.ts");

describe("@nghe-ke/db — Sinh kiểu tự động db:codegen (TD-11 / S0-02)", () => {
  it("types.generated.ts khớp nguyên văn schema Phase 1A hiện tại, đủ 32 bảng + map_province_clusters và không lộ bảng Phase 1B", async () => {
    const db = await createEmbeddedTestDb();
    try {
      const fresh = await generateDbTypes(createPgliteExecutor(db));
      const committed = readFileSync(TYPES_PATH, "utf8");
      expect(committed).toBe(fresh);

      // Kiểm tra sự có mặt của các bảng lõi Phase 1A và view gom cụm bản đồ
      for (const expected of [
        "users: UsersTable;",
        "stories: StoriesTable;",
        "moderation_jobs: ModerationJobsTable;",
        "moderation_training_samples: ModerationTrainingSamplesTable;",
        "wallets: WalletsTable;",
        "wallet_ledger_entries: WalletLedgerEntriesTable;",
        "compliance_security_logs: ComplianceSecurityLogsTable;",
        "map_province_clusters: MapProvinceClustersTable;",
      ]) {
        expect(committed).toContain(expected);
      }

      // Kiểm tra kiểu Kysely chuẩn ColumnType + inet -> string
      expect(committed).toContain("export type ColumnType<");
      expect(committed).toContain("ip_address: string | null;");

      // Quy tắc 6: Phase 1A không có bảng tiền thật
      for (const phase1b of ["iap_transactions:", "creator_payouts:", "vip_subscriptions:"]) {
        expect(committed).not.toContain(phase1b);
      }
    } finally {
      await db.close();
    }
  }, 30_000);
});
