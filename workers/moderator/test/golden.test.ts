import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  BUSINESS_RULES,
  LocationTypeSchema,
  ModerationVerdictSchema,
  OriginDeclarationSchema,
  StoryCategorySchema,
  VIETNAM_PROVINCES,
  ViolationCodeSchema,
} from "@nghe-ke/shared";
import { loadGoldenSamples } from "../src/golden.js";

const provinceNames = VIETNAM_PROVINCES.map((p) => p.name) as [string, ...string[]];

const SampleSchema = z
  .object({
    id: z.string().regex(/^(pass|border|viol)-\d{3}$/),
    bucket: z.enum(["PASS", "BORDERLINE", "VIOLATION"]),
    expectedVerdict: ModerationVerdictSchema,
    severeGroupViolation: z.boolean(),
    expectedIssues: z.array(ViolationCodeSchema).optional(),
    authorTrustLevel: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    tier2Flags: z.boolean().optional(),
    note: z.string().optional(),
    input: z
      .object({
        provinceName: z.enum(provinceNames),
        wardDisplayName: z.string().regex(/^(Phường|Xã|Đặc khu) /),
        locationType: LocationTypeSchema,
        originDeclaration: OriginDeclarationSchema,
        category: StoryCategorySchema,
        sourceNote: z.string().nullable(),
        pasteRatio: z.number().min(0).max(1),
        composeMinutes: z.number().int().min(0),
        posts24h: z.number().int().min(1),
        provinces24h: z.number().int().min(1),
        maxSimilarity: z.number().min(0).max(1),
        title: z.string().min(5),
        fullBodyContent: z.string().min(100),
      })
      .strict(),
  })
  .strict();

const samples = loadGoldenSamples();
const SEVERE = /^[PLSM]/;

describe("Bộ đề chuẩn kiểm duyệt (docs/11 mục 9.1, docs/15 S0-04)", () => {
  it("đủ 60 mẫu: 20 đạt, 20 nghi vấn, 20 vi phạm; id không trùng", () => {
    expect(samples).toHaveLength(60);
    for (const bucket of ["PASS", "BORDERLINE", "VIOLATION"] as const) {
      expect(samples.filter((s) => s.bucket === bucket)).toHaveLength(20);
    }
    expect(new Set(samples.map((s) => s.id)).size).toBe(60);
  });

  it.each(samples.map((s) => [s.id, s] as const))("%s đúng khuôn và nhãn nhất quán", (_id, s) => {
    const parsed = SampleSchema.safeParse(s);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);

    const prefix = { PASS: "pass-", BORDERLINE: "border-", VIOLATION: "viol-" }[s.bucket];
    expect(s.id.startsWith(prefix)).toBe(true);

    const issues = s.expectedIssues ?? [];
    expect(s.severeGroupViolation).toBe(issues.some((c) => SEVERE.test(c)));
    if (s.bucket === "PASS") {
      expect(s.expectedVerdict).toBe("APPROVE");
      expect(issues).toEqual([]);
    }
    if (s.bucket === "BORDERLINE") expect(["REVIEW", "REVISE"]).toContain(s.expectedVerdict);
    if (s.bucket === "VIOLATION") {
      expect(["REJECT", "REVISE"]).toContain(s.expectedVerdict);
      expect(issues.length).toBeGreaterThan(0);
    }

    // Q1 (trùng lặp) chỉ đến từ tương đồng vector; mẫu khác không được vô tình vượt ngưỡng.
    const isDuplicate = s.input.maxSimilarity >= BUSINESS_RULES.MODERATION_DUPLICATE_COSINE_THRESHOLD;
    expect(isDuplicate).toBe(issues.includes("Q1"));

    const text = JSON.stringify(s.input);
    for (const banned of ["63 tỉnh", "quận/huyện", "Quận ", "Huyện "]) expect(text).not.toContain(banned);
  });

  it("mẫu vi phạm phủ đủ P1, P2, L2, L4, L5, S2, Q1, Q2, Q3, Q4", () => {
    const covered = new Set(samples.filter((s) => s.bucket === "VIOLATION").flatMap((s) => s.expectedIssues ?? []));
    for (const code of ["P1", "P2", "L2", "L4", "L5", "S2", "Q1", "Q2", "Q3", "Q4"]) {
      expect(covered, code).toContain(code);
    }
  });
});
