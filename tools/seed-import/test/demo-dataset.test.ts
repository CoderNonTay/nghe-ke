import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createEmbeddedTestDb, createPgliteExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  type CreateStoryInput,
  CreateStoryInputSchema,
  type HardRuleIssue,
  SocialReactionTypeSchema,
  VALID_PROVINCE_CODES,
  checkCommentHardRules,
  checkTier1HardRules,
  countWords,
} from "@nghe-ke/shared";
import { describe, expect, it } from "vitest";
import {
  DEMO_BATCH_FILES,
  DEMO_COMMUNITY_ACCOUNTS,
  DEMO_REVIEWER_DISPLAY_NAME,
  DEMO_REVIEWER_EMAIL,
  DEMO_REVIEWER_USERNAME,
  DEMO_REVIEWER_WELCOME_DOM_LUA,
  importSeedStories,
  loadDemoStoryBatch,
  seedDemoEnvironment,
} from "../src/index.js";

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "data");
const HAS_BOTH_DEMO_BATCHES = DEMO_BATCH_FILES.every((file) => existsSync(join(DATA_DIR, file)));

const FORBIDDEN_LEGACY_TERM_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "63 tỉnh", regex: /63\s+tỉnh/iu },
  { label: "quận ", regex: /(?<!\p{L})quận\s/iu },
  { label: "huyện ", regex: /(?<!\p{L})huyện\s/iu },
  { label: "Xu Vàng", regex: /(?<!\p{L})xu\s+vàng(?!\p{L})/iu },
  { label: "Ngọc Kể", regex: /(?<!\p{L})ngọc\s+kể(?!\p{L})/iu },
];

function composeModerationBody(story: CreateStoryInput): string {
  return [
    story.bodyContent.normalize("NFC"),
    story.wardDisplayName.trim().normalize("NFC"),
    story.placeLabel.trim().normalize("NFC"),
    story.sourceNote?.trim().normalize("NFC"),
  ]
    .filter(Boolean)
    .join("\n");
}

function resolveTier1Action(issues: readonly HardRuleIssue[]): "PASS" | "REVISE" | "REJECT" {
  if (issues.length === 0) return "PASS";
  return issues.some((issue) => issue.action === "REJECT") ? "REJECT" : "REVISE";
}

function findForbiddenLegacyTerms(story: CreateStoryInput): string[] {
  const combined = [
    story.title,
    story.bodyContent,
    story.wardDisplayName,
    story.placeLabel,
    story.sourceNote ?? "",
  ]
    .join("\n")
    .normalize("NFC");

  const matched: string[] = [];
  for (const rule of FORBIDDEN_LEGACY_TERM_PATTERNS) {
    if (rule.regex.test(combined)) {
      matched.push(rule.label);
    }
  }
  return matched;
}

function assertStoriesPassQualityGate(stories: readonly CreateStoryInput[]): void {
  expect(stories.length).toBeGreaterThan(0);

  for (let idx = 0; idx < stories.length; idx += 1) {
    const story = stories[idx];
    expect(story, `Truyện #${idx + 1} phải tồn tại`).toBeDefined();
    if (!story) continue;

    const schemaResult = CreateStoryInputSchema.safeParse(story);
    expect(
      schemaResult.success,
      `Truyện #${idx + 1} ("${story.title}") không khớp CreateStoryInputSchema`,
    ).toBe(true);

    expect(
      VALID_PROVINCE_CODES.has(story.provinceCode),
      `Truyện #${idx + 1} ("${story.title}") dùng mã tỉnh không hợp lệ: ${story.provinceCode}`,
    ).toBe(true);

    const words = countWords(story.bodyContent.normalize("NFC"));
    expect(
      words,
      `Truyện #${idx + 1} ("${story.title}") có ${words} từ — ngoài [${BUSINESS_RULES.STORY_MIN_WORDS}, ${BUSINESS_RULES.STORY_MAX_WORDS}]`,
    ).toBeGreaterThanOrEqual(BUSINESS_RULES.STORY_MIN_WORDS);
    expect(
      words,
      `Truyện #${idx + 1} ("${story.title}") có ${words} từ — ngoài [${BUSINESS_RULES.STORY_MIN_WORDS}, ${BUSINESS_RULES.STORY_MAX_WORDS}]`,
    ).toBeLessThanOrEqual(BUSINESS_RULES.STORY_MAX_WORDS);

    const tier1Issues = checkTier1HardRules({
      title: story.title.normalize("NFC"),
      body: composeModerationBody(story),
      locationType: story.locationType,
    });
    const tier1Action = resolveTier1Action(tier1Issues);
    expect(
      tier1Action,
      `Truyện #${idx + 1} ("${story.title}") vi phạm luật cứng Tầng 1: ${JSON.stringify(tier1Issues)}`,
    ).toBe("PASS");

    const legacyHits = findForbiddenLegacyTerms(story);
    expect(
      legacyHits,
      `Truyện #${idx + 1} ("${story.title}") chứa từ khóa cấm: ${legacyHits.join(", ")}`,
    ).toEqual([]);
  }
}

describe("@nghe-ke/seed-import — Bộ nạp & kiểm định môi trường Demo không cần Docker", () => {
  it("tải lô truyện hiện hành đạt chuẩn luật cứng & khởi tạo đầy đủ môi trường Demo (idempotent) trên PGlite", async () => {
    const loaded = loadDemoStoryBatch(DATA_DIR);
    assertStoriesPassQualityGate(loaded.stories);

    const pglite = await createEmbeddedTestDb();
    try {
      const db = createPgliteExecutor(pglite);
      const firstRun = await seedDemoEnvironment(db, {
        dataDir: DATA_DIR,
        now: new Date("2026-11-30T08:00:00Z"),
      });

      expect(firstRun.storyCount).toBe(loaded.stories.length);
      expect(firstRun.importedCount).toBe(loaded.stories.length);
      expect(firstRun.provinceCount).toBeGreaterThan(0);

      // 1. Tài khoản Người Khám Phá Demo khớp reviewer login & nạp 200 Đốm Lửa qua wallet_apply
      expect(firstRun.reviewer.username).toBe(DEMO_REVIEWER_USERNAME);
      expect(firstRun.reviewer.email).toBe(DEMO_REVIEWER_EMAIL);
      expect(firstRun.reviewer.displayName).toBe(DEMO_REVIEWER_DISPLAY_NAME);
      expect(firstRun.reviewer.domLuaBalance).toBe(DEMO_REVIEWER_WELCOME_DOM_LUA);

      const reviewerDbRes = await db.query<{
        role: string;
        is_creator: boolean;
        phone_verified_at: string | null;
        age_confirmed_at: string | null;
        dom_lua_balance: number;
      }>(
        `SELECT u.role, u.is_creator, u.phone_verified_at, u.age_confirmed_at, w.dom_lua_balance
           FROM users u
           JOIN wallets w ON w.user_id = u.id
          WHERE u.username = $1`,
        [DEMO_REVIEWER_USERNAME],
      );
      expect(reviewerDbRes.rows[0]?.role).toBe("MEMBER");
      expect(reviewerDbRes.rows[0]?.is_creator).toBe(true);
      expect(reviewerDbRes.rows[0]?.phone_verified_at).toBeTruthy();
      expect(reviewerDbRes.rows[0]?.age_confirmed_at).toBeTruthy();
      expect(Number(reviewerDbRes.rows[0]?.dom_lua_balance)).toBe(DEMO_REVIEWER_WELCOME_DOM_LUA);

      const ledgerRes = await db.query<{ delta_amount: number; balance_after: number }>(
        `SELECT delta_amount, balance_after
           FROM wallet_ledger_entries
          WHERE user_id = $1::uuid AND currency_type = 'DOM_LUA'`,
        [firstRun.reviewer.userId],
      );
      expect(ledgerRes.rows).toHaveLength(1);
      expect(Number(ledgerRes.rows[0]?.delta_amount)).toBe(DEMO_REVIEWER_WELCOME_DOM_LUA);
      expect(Number(ledgerRes.rows[0]?.balance_after)).toBe(DEMO_REVIEWER_WELCOME_DOM_LUA);

      // 2. Hai tài khoản cộng đồng tồn tại đầy đủ
      expect(firstRun.communityUsers.map((u) => u.username).sort()).toEqual(
        DEMO_COMMUNITY_ACCOUNTS.map((u) => u.username).sort(),
      );

      // 3. Biểu cảm, bình luận 2 tầng & điểm thịnh hành trên nhóm truyện tiêu biểu
      const expectedFlagship = Math.min(12, loaded.stories.length);
      expect(firstRun.seededFlagshipCount).toBe(expectedFlagship);
      expect(firstRun.starterReactionsCount).toBeGreaterThanOrEqual(expectedFlagship);
      expect(firstRun.starterCommentsCount).toBe(expectedFlagship * 2);

      const reactionsRes = await db.query<{ reaction_type: string }>(
        `SELECT reaction_type FROM story_reactions`,
      );
      expect(reactionsRes.rows.length).toBe(firstRun.starterReactionsCount);
      for (const row of reactionsRes.rows) {
        expect(SocialReactionTypeSchema.safeParse(row.reaction_type).success).toBe(true);
      }

      const commentsRes = await db.query<{ body: string; is_spoiler_zone: boolean }>(
        `SELECT body, is_spoiler_zone FROM comments WHERE status = 'VISIBLE'`,
      );
      expect(commentsRes.rows.length).toBe(firstRun.starterCommentsCount);
      expect(commentsRes.rows.some((c) => !c.is_spoiler_zone)).toBe(true);
      expect(commentsRes.rows.some((c) => c.is_spoiler_zone)).toBe(true);
      for (const comment of commentsRes.rows) {
        expect(checkCommentHardRules(comment.body)).toEqual([]);
      }

      const trendingRes = await db.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt FROM stories WHERE status = 'PUBLISHED' AND trending_score > 0`,
      );
      expect(Number(trendingRes.rows[0]?.cnt)).toBe(expectedFlagship);

      const clusterRes = await db.query<{ sum_stories: number; province_rows: number }>(
        `SELECT COALESCE(sum(story_count), 0)::int AS sum_stories,
                count(*)::int AS province_rows
           FROM map_province_clusters`,
      );
      expect(Number(clusterRes.rows[0]?.sum_stories)).toBe(loaded.stories.length);
      expect(Number(clusterRes.rows[0]?.province_rows)).toBe(firstRun.provinceCount);

      // 4. Kiểm tra tính idempotent khi chạy seed lần 2
      const secondRun = await seedDemoEnvironment(db, {
        dataDir: DATA_DIR,
        now: new Date("2026-11-30T08:00:00Z"),
      });
      expect(secondRun.importedCount).toBe(0);
      expect(secondRun.storyCount).toBe(firstRun.storyCount);
      expect(secondRun.reviewer.domLuaBalance).toBe(DEMO_REVIEWER_WELCOME_DOM_LUA);
      expect(secondRun.starterReactionsCount).toBe(firstRun.starterReactionsCount);
      expect(secondRun.starterCommentsCount).toBe(firstRun.starterCommentsCount);
    } finally {
      await pglite.close();
    }
  }, 90_000);
});

describe.runIf(HAS_BOTH_DEMO_BATCHES)(
  "@nghe-ke/seed-import — Kiểm định trọn bộ Demo 34/34 tỉnh/thành (demo-batch-*.json)",
  () => {
    it("có >= 400 truyện phủ dày đủ 34/34 tỉnh/thành (mỗi tỉnh >= 9, mỗi tỉnh >= 3 LEGEND_MYSTERY), 0 trùng tiêu đề, đủ nguồn trích dẫn, 100% PASS luật cứng và nạp xanh trên PGlite", async () => {
      const loaded = loadDemoStoryBatch(DATA_DIR);
      expect(loaded.usedFallback).toBe(false);
      expect(loaded.hasCompleteDemoBatches).toBe(true);
      expect(loaded.stories.length).toBeGreaterThanOrEqual(400);

      assertStoriesPassQualityGate(loaded.stories);

      const seenTitles = new Set<string>();
      const countsByProvince = new Map<string, number>();
      const mysteryByProvince = new Map<string, number>();
      for (const story of loaded.stories) {
        const titleKey = story.title.trim().toLowerCase();
        expect(seenTitles.has(titleKey), `Trùng tiêu đề truyện: "${story.title}"`).toBe(false);
        seenTitles.add(titleKey);
        if (story.originDeclaration === "REAL_HISTORICAL") {
          expect(
            (story.sourceNote?.trim().length ?? 0) >= 15,
            `Truyện lịch sử thiếu nguồn trích dẫn cụ thể: "${story.title}"`,
          ).toBe(true);
        }
        expect(story.sourceNote ?? "").not.toMatch(/https?:\/\//i);
        countsByProvince.set(story.provinceCode, (countsByProvince.get(story.provinceCode) ?? 0) + 1);
        if (story.category === "LEGEND_MYSTERY") {
          mysteryByProvince.set(
            story.provinceCode,
            (mysteryByProvince.get(story.provinceCode) ?? 0) + 1,
          );
        }
      }

      const coveredProvinces = new Set(loaded.stories.map((story) => story.provinceCode));
      const missingProvinces = [...VALID_PROVINCE_CODES].filter(
        (code) => !coveredProvinces.has(code),
      );
      expect(
        missingProvinces,
        `Thiếu truyện cho các mã tỉnh: ${missingProvinces.join(", ")}`,
      ).toEqual([]);
      expect(coveredProvinces.size).toBe(VALID_PROVINCE_CODES.size);
      for (const code of VALID_PROVINCE_CODES) {
        expect(
          countsByProvince.get(code) ?? 0,
          `Tỉnh ${code} cần ít nhất 9 truyện sau đợt mở rộng Wave 3`,
        ).toBeGreaterThanOrEqual(9);
        expect(
          mysteryByProvince.get(code) ?? 0,
          `Tỉnh ${code} cần ít nhất 3 truyện LEGEND_MYSTERY sau đợt mở rộng Wave 3`,
        ).toBeGreaterThanOrEqual(3);
      }

      const pglite = await createEmbeddedTestDb();
      try {
        const db = createPgliteExecutor(pglite);
        const imported = await importSeedStories(db, loaded.stories);
        expect(imported.importedCount).toBe(loaded.stories.length);

        const clusterRes = await db.query<{ province_rows: number; total_stories: number }>(
          `SELECT count(*)::int AS province_rows,
                  COALESCE(sum(story_count), 0)::int AS total_stories
             FROM map_province_clusters`,
        );
        expect(Number(clusterRes.rows[0]?.province_rows)).toBe(VALID_PROVINCE_CODES.size);
        expect(Number(clusterRes.rows[0]?.total_stories)).toBe(loaded.stories.length);
      } finally {
        await pglite.close();
      }
    }, 120_000);
  },
);
