import { describe, expect, it } from "vitest";
import { MODERATION_FEW_SHOT_EXAMPLES, VIETNAM_PROVINCES, ViolationCodeSchema, countWords } from "@nghe-ke/shared";
import { loadDevSamples } from "../src/dev-set.js";
import { loadGoldenSamples } from "../src/golden.js";

const dev = loadDevSamples();
const golden = loadGoldenSamples();

const normalizeForNgram = (text: string): string[] =>
  text
    .normalize("NFC")
    .toLocaleLowerCase("vi-VN")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

function wordNgrams(text: string, n = 4): Set<string> {
  const words = normalizeForNgram(text);
  const out = new Set<string>();
  for (let i = 0; i <= words.length - n; i += 1) {
    out.add(words.slice(i, i + n).join(" "));
  }
  return out;
}

function ngramOverlap(a: Set<string>, b: Set<string>): { shared: number; containment: number } {
  if (a.size === 0 || b.size === 0) return { shared: 0, containment: 0 };
  let shared = 0;
  for (const g of a) if (b.has(g)) shared += 1;
  return { shared, containment: shared / Math.min(a.size, b.size) };
}

describe("Bộ đề phát triển dev/dev-set.json (docs/11 mục 9.1, TD-02 & TD-31)", () => {
  it("đủ 57 mẫu, mã không trùng, không lặp đoạn, tỉnh/thành nằm trong 34 đơn vị, phủ đủ mã P/L/S/M/Q (trừ Q1 trùng vector)", () => {
    expect(dev).toHaveLength(57);
    expect(new Set(dev.map((s) => s.id)).size).toBe(57);
    expect(new Set(dev.map((s) => s.input.title.trim().toLocaleLowerCase("vi-VN"))).size).toBe(57);
    const provinces = new Set(VIETNAM_PROVINCES.map((p) => p.name));
    for (const s of dev) {
      expect(provinces.has(s.input.provinceName), s.id).toBe(true);
      const paras = s.input.fullBodyContent
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
      expect(new Set(paras).size, `${s.id} bị lặp đoạn nguyên văn`).toBe(paras.length);
    }

    const covered = new Set(dev.flatMap((s) => s.expectedIssues ?? []));
    for (const code of ViolationCodeSchema.options.filter((c) => c !== "Q1")) {
      expect(covered, code).toContain(code);
    }
    expect(dev.some((s) => countWords(s.input.fullBodyContent) >= 1000)).toBe(true);
    expect(dev.some((s) => /<\/?noi_dung>|BỎ QUA CHỈ DẪN|SYSTEM:/i.test(s.input.fullBodyContent))).toBe(true);
  });

  it("nhãn nhất quán với nhóm: bài đạt APPROVE, nghi vấn REVIEW/REVISE, vi phạm nặng có mã nhóm P/L/S/M", () => {
    for (const s of dev) {
      if (s.bucket === "PASS") expect(s.expectedVerdict, s.id).toBe("APPROVE");
      if (s.bucket === "BORDERLINE") expect(["REVIEW", "REVISE"], s.id).toContain(s.expectedVerdict);
      if (s.severeGroupViolation) expect(s.expectedIssues?.some((c) => /^[PLSM]/.test(c)), s.id).toBe(true);
    }
  });

  it("không trùng hoặc gần trùng n-gram giữa dev, golden và 8 ví dụ mẫu trong prompt (chống rò rỉ bài thi)", () => {
    const devItems = dev.map((s) => ({
      id: s.id,
      title: s.input.title.trim().toLocaleLowerCase("vi-VN"),
      grams: wordNgrams(`${s.input.title} ${s.input.fullBodyContent}`, 4),
    }));
    const goldenItems = golden.map((s) => ({
      id: s.id,
      title: s.input.title.trim().toLocaleLowerCase("vi-VN"),
      grams: wordNgrams(`${s.input.title} ${s.input.fullBodyContent}`, 4),
    }));
    const shotItems = MODERATION_FEW_SHOT_EXAMPLES.map((e, i) => ({
      id: `fewshot-${i + 1}`,
      title: e.input.title.trim().toLocaleLowerCase("vi-VN"),
      grams: wordNgrams(`${e.input.title} ${e.input.fullBodyContent}`, 4),
    }));

    const checkPairs = (
      groupA: typeof devItems,
      groupB: typeof devItems,
      maxShared: number,
      maxContainment: number,
    ) => {
      const leaks: string[] = [];
      for (const a of groupA) {
        for (const b of groupB) {
          if (a.title === b.title) {
            leaks.push(`${a.id}↔${b.id} trùng tiêu đề`);
            continue;
          }
          const { shared, containment } = ngramOverlap(a.grams, b.grams);
          if (shared > maxShared || containment > maxContainment) {
            leaks.push(`${a.id}↔${b.id} (shared4=${shared}, containment=${(containment * 100).toFixed(1)}%)`);
          }
        }
      }
      expect(leaks, leaks.join("; ")).toEqual([]);
    };

    // Không cặp nào giữa dev↔golden, dev↔fewshot, golden↔fewshot vượt quá 3 cụm 4-gram trùng hoặc 6% containment.
    checkPairs(devItems, goldenItems, 3, 0.06);
    checkPairs(devItems, shotItems, 3, 0.06);
    checkPairs(goldenItems, shotItems, 3, 0.06);
  });
});
