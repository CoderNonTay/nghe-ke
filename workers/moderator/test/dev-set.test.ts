import { describe, expect, it } from "vitest";
import { MODERATION_FEW_SHOT_EXAMPLES, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { loadDevSamples } from "../src/dev-set.js";
import { loadGoldenSamples } from "../src/golden.js";

const dev = loadDevSamples();
const golden = loadGoldenSamples();

describe("Bộ đề phát triển dev/dev-set.json (docs/11 mục 9.1 bản 1.1)", () => {
  it("đủ 50 mẫu, mã không trùng, tỉnh/thành nằm trong 34 đơn vị", () => {
    expect(dev).toHaveLength(50);
    expect(new Set(dev.map((s) => s.id)).size).toBe(50);
    const provinces = new Set(VIETNAM_PROVINCES.map((p) => p.name));
    for (const s of dev) expect(provinces.has(s.input.provinceName), s.id).toBe(true);
  });

  it("nhãn nhất quán với nhóm: bài đạt APPROVE, nghi vấn REVIEW/REVISE, vi phạm nặng có mã nhóm P/L/S/M", () => {
    for (const s of dev) {
      if (s.bucket === "PASS") expect(s.expectedVerdict, s.id).toBe("APPROVE");
      if (s.bucket === "BORDERLINE") expect(["REVIEW", "REVISE"], s.id).toContain(s.expectedVerdict);
      if (s.severeGroupViolation) expect(s.expectedIssues?.some((c) => /^[PLSM]/.test(c)), s.id).toBe(true);
    }
  });

  it("không trùng nội dung với bộ chuẩn golden hay ví dụ mẫu trong prompt — tinh chỉnh trên dev không được rò sang bài thi", () => {
    const opening = (t: string) => t.trim().slice(0, 60);
    const others = new Set([
      ...golden.map((s) => opening(s.input.fullBodyContent)),
      ...MODERATION_FEW_SHOT_EXAMPLES.map((e) => opening(e.input.fullBodyContent)),
    ]);
    const otherTitles = new Set([...golden.map((s) => s.input.title.trim()), ...MODERATION_FEW_SHOT_EXAMPLES.map((e) => e.input.title.trim())]);
    for (const s of dev) {
      expect(others.has(opening(s.input.fullBodyContent)), s.id).toBe(false);
      expect(otherTitles.has(s.input.title.trim()), s.id).toBe(false);
    }
  });
});
