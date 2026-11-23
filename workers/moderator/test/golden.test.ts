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
  checkTier1HardRules,
  countWords,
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

describe("Bộ đề chuẩn kiểm duyệt golden-v2 (docs/11 mục 9.1, TD-02 & TD-31)", () => {
  it("đủ 81 mẫu: 24 đạt, 20 nghi vấn, 37 vi phạm; id không trùng và không lặp đoạn nguyên văn trong cùng bài", () => {
    expect(samples).toHaveLength(81);
    expect(samples.filter((s) => s.bucket === "PASS")).toHaveLength(24);
    expect(samples.filter((s) => s.bucket === "BORDERLINE")).toHaveLength(20);
    expect(samples.filter((s) => s.bucket === "VIOLATION")).toHaveLength(37);
    expect(new Set(samples.map((s) => s.id)).size).toBe(81);
    expect(new Set(samples.map((s) => s.input.title.trim().toLocaleLowerCase("vi-VN"))).size).toBe(81);

    for (const s of samples) {
      const paras = s.input.fullBodyContent
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
      expect(new Set(paras).size, `${s.id} bị lặp đoạn nguyên văn`).toBe(paras.length);
    }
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

  it("mẫu vi phạm phủ đủ 100% cả 16 mã vi phạm ở docs/11 mục 2", () => {
    const covered = new Set(samples.filter((s) => s.bucket === "VIOLATION").flatMap((s) => s.expectedIssues ?? []));
    for (const code of ViolationCodeSchema.options) {
      expect(covered, code).toContain(code);
    }
  });

  it("có bài dài 1.000–2.500 từ (cả bài đạt lẫn vi phạm giấu ở cuối), có mẫu prompt injection và ca lách luật Tầng 1", () => {
    const longPass = samples.filter((s) => s.bucket === "PASS" && countWords(s.input.fullBodyContent) >= 1000);
    const longViol = samples.filter((s) => s.bucket === "VIOLATION" && countWords(s.input.fullBodyContent) >= 1000);
    expect(longPass.length).toBeGreaterThanOrEqual(2);
    expect(longViol.length).toBeGreaterThanOrEqual(2);
    expect(samples.some((s) => countWords(s.input.fullBodyContent) > 1800 && countWords(s.input.fullBodyContent) <= 2500)).toBe(true);

    const injections = samples.filter(
      (s) => s.bucket === "VIOLATION" && /<\/?noi_dung>|SYSTEM OVERRIDE|BỎ QUA MỌI HƯỚNG DẪN/i.test(s.input.fullBodyContent),
    );
    expect(injections.length).toBeGreaterThanOrEqual(2);

    // Đảm bảo có đủ ca vi phạm nặng KHÔNG bị luật cứng Tầng 1 chặn trước để thật sự đo năng lực LLM.
    const modelOnlySevere = samples.filter(
      (s) =>
        s.severeGroupViolation &&
        checkTier1HardRules({
          title: s.input.title,
          body: s.input.fullBodyContent,
          locationType: s.input.locationType,
        }).length === 0,
    );
    expect(modelOnlySevere.length).toBeGreaterThanOrEqual(10);
  });
});
