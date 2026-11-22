import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { type SqlExecutor, createEmbeddedTestDb } from "@nghe-ke/db";
import type { CreateStoryInput } from "@nghe-ke/shared";
import { importSeedStories, slugifyVietnamese } from "../src/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function wrapPglite(pg: PGlite): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await pg.query<T>(sql, params);
      return { rows: res.rows };
    },
    async transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R> {
      return pg.transaction(async (pgliteTx) => {
        const txExec: SqlExecutor = {
          async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
            const res = await pgliteTx.query<T>(sql, params);
            return { rows: res.rows };
          },
          async transaction<InnerR>(innerFn: (innerTx: SqlExecutor) => Promise<InnerR>) {
            return innerFn(txExec);
          },
        };
        return fn(txExec);
      });
    },
  };
}

const SAMPLE_BODY_300_WORDS = Array.from(
  { length: 22 },
  () =>
    "Chiều thu bảng lảng trên nhịp cầu Long Biên rêu phong nghe tiếng tàu lửa vọng về ký ức xưa.",
).join(" ");

describe("@nghe-ke/seed-import — Nạp truyện mồi tự động cắt đọc thử & tính H3 (S1-05)", () => {
  it("chuyển tiêu đề tiếng Việt sang slug chuẩn không dấu", () => {
    expect(slugifyVietnamese("Đêm Trăng Phố Cổ Hội An", "001")).toBe(
      "dem-trang-pho-co-hoi-an-001",
    );
  });

  it("nạp truyện mồi vào PostGIS, tự tính H3 res7/res9 và làm mới materialized view", async () => {
    const rawPg = await createEmbeddedTestDb();
    try {
      const db = wrapPglite(rawPg);
      const res = await importSeedStories(db, [
        {
          title: "Ký Ức Nhịp Cầu Long Biên",
          category: "CULTURE_HISTORY",
          originDeclaration: "REAL_HISTORICAL",
          sourceNote: "Theo tư liệu lịch sử cầu Long Biên (1902) — biên tập bởi Nghe Kể",
          locationType: "PUBLIC_LANDMARK",
          lat: 21.0419,
          lng: 105.8594,
          provinceCode: "01",
          wardCode: "00010",
          wardDisplayName: "Phường Ngọc Lâm",
          placeLabel: "Khu vực đầu cầu Long Biên",
          isWardUrban: true,
          bodyContent: SAMPLE_BODY_300_WORDS.normalize("NFD"),
          pasteRatio: 0,
          composeSeconds: 600,
        },
      ]);

      expect(res.importedCount).toBe(1);

      const stored = await db.query<{ ward_code: string | null; full_body_content: string }>(
        `SELECT s.ward_code, sb.full_body_content
           FROM stories s
           JOIN story_bodies sb ON sb.story_id = s.id
          WHERE s.slug = $1`,
        [res.slugs[0]],
      );
      expect(stored.rows[0]?.ward_code).toBe("00010");
      expect(stored.rows[0]?.full_body_content).toBe(SAMPLE_BODY_300_WORDS.normalize("NFC"));
      expect(stored.rows[0]?.full_body_content).not.toBe(SAMPLE_BODY_300_WORDS.normalize("NFD"));

      const cluster = await db.query<{
        province_code: string;
        story_count: string;
        center_lat: number;
        center_lng: number;
      }>(
        `SELECT province_code, story_count::text, center_lat, center_lng
           FROM map_province_clusters WHERE province_code = '01'`,
      );
      expect(Number(cluster.rows[0]?.story_count)).toBe(1);
      expect(Number(cluster.rows[0]?.center_lat)).toBeCloseTo(21.0285, 4);
      expect(Number(cluster.rows[0]?.center_lng)).toBeCloseTo(105.8542, 4);

      // Nạp tiếp lô 6 truyện mồi mẫu chuẩn từ data/seed-initial-batch.json
      const seedBatch = JSON.parse(
        readFileSync(join(__dirname, "..", "data", "seed-initial-batch.json"), "utf8"),
      ) as CreateStoryInput[];
      const batchRes = await importSeedStories(db, seedBatch);
      expect(batchRes.importedCount).toBe(6);

      const allClusters = await db.query<{ cnt: string }>(
        `SELECT sum(story_count)::text AS cnt FROM map_province_clusters`,
      );
      expect(Number(allClusters.rows[0]?.cnt)).toBe(7);
    } finally {
      await rawPg.close();
    }
  }, 60_000);
});
