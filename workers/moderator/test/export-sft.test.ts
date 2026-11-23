import { describe, expect, it } from "vitest";
import { MODERATION_OUTPUT_FIELD_ORDER, ModerationAiOutputSchema } from "@nghe-ke/shared";
import { loadDevSamples } from "../src/dev-set.js";
import { buildChatMlExample, parseFlag, splitByGroup, synthesizeTargetFromSample } from "../src/export-sft.js";

describe("export-sft — xuất dữ liệu huấn luyện QLoRA/SFT (docs/11 mục 11)", () => {
  it("sinh ví dụ ChatML đúng thứ tự khóa mã trước điểm sau, xóa note_for_moderator mặc định và không lộ PII/tọa độ", () => {
    const s = loadDevSamples()[0]!;
    const leakyInput = {
      ...s.input,
      authorId: "secret-author-uuid",
      phoneE164: "+84912345678",
      originalLat: 21.0285,
    };
    const ex = buildChatMlExample({
      id: s.id,
      splitGroup: "author_001",
      input: leakyInput,
      targetOutput: { ...synthesizeTargetFromSample(s), note_for_moderator: "Ghi chú nội bộ có SĐT quản trị" },
    });
    expect(ex.messages).toHaveLength(3);
    const full = JSON.stringify(ex.messages);
    expect(full).not.toContain("secret-author-uuid");
    expect(full).not.toContain("+84912345678");
    expect(full).not.toContain("21.0285");
    expect(full).not.toContain("Ghi chú nội bộ");

    const parsed = JSON.parse(ex.messages[2]!.content) as Record<string, unknown>;
    expect(ModerationAiOutputSchema.safeParse(parsed).success).toBe(true);
    expect(Object.keys(parsed)).toEqual([...MODERATION_OUTPUT_FIELD_ORDER]);
  });

  it("synthesizeTargetFromSample nhất quán với Bước 2 prompt (không L/S/M thì safety ≥ 85, Q3 gợi ý đổi nhãn)", () => {
    const dev = loadDevSamples();
    for (const s of dev) {
      const target = synthesizeTargetFromSample(s);
      const hasLsm = (s.expectedIssues ?? []).some((c) => /^[LSM]/.test(c));
      if (!hasLsm) expect(target.safety_legal_score, s.id).toBeGreaterThanOrEqual(85);
      if (s.expectedIssues?.includes("Q3") && s.input.originDeclaration === "REAL_HISTORICAL") {
        expect(target.suggested_origin_declaration, s.id).toBe("ORAL_FOLKLORE");
      }
    }
  });

  it("splitByGroup giữ nguyên nhóm, đưa mốc mới nhất vào val để tránh rò rỉ thời gian ngược và báo lỗi khi chỉ có 1 nhóm", () => {
    const dev = loadDevSamples().map((s) => ({
      id: s.id,
      splitGroup: s.input.provinceName,
    }));
    const { train, val } = splitByGroup(dev, 0.15);
    expect(train.length + val.length).toBe(dev.length);
    expect(val.length).toBeGreaterThan(0);
    const trainGroups = new Set(train.map((x) => x.splitGroup));
    for (const v of val) {
      expect(trainGroups.has(v.splitGroup)).toBe(false);
    }

    // Mốc thời gian YYYY-MM: tháng mới nhất phải nằm ở val, các tháng cũ ở train.
    const timed = [
      { id: "1", splitGroup: "2026-08" },
      { id: "2", splitGroup: "2026-08" },
      { id: "3", splitGroup: "2026-09" },
      { id: "4", splitGroup: "2026-09" },
      { id: "5", splitGroup: "2026-10" },
      { id: "6", splitGroup: "2026-10" },
      { id: "7", splitGroup: "2026-11" },
    ];
    const tSplit = splitByGroup(timed, 0.15);
    expect(tSplit.val.map((x) => x.splitGroup)).toEqual(["2026-11"]);
    expect(tSplit.train.every((x) => x.splitGroup < "2026-11")).toBe(true);

    // Kể cả khi tháng mới nhất lớn hơn trần maxVal, vẫn giữ nó ở val (không nhảy cóc lấy tháng cũ hơn gây rò rỉ ngược).
    const heavyLast = [
      { id: "1", splitGroup: "2026-09" },
      { id: "2", splitGroup: "2026-10" },
      { id: "3", splitGroup: "2026-11" },
      { id: "4", splitGroup: "2026-11" },
      { id: "5", splitGroup: "2026-11" },
    ];
    const hSplit = splitByGroup(heavyLast, 0.15);
    expect(new Set(hSplit.val.map((x) => x.splitGroup))).toEqual(new Set(["2026-11"]));
    expect(hSplit.train.every((x) => x.splitGroup < "2026-11")).toBe(true);

    expect(() => splitByGroup([{ id: "1", splitGroup: "only" }, { id: "2", splitGroup: "only" }])).toThrow(/ít nhất 2 nhóm/);
  });

  it("parseFlag hỗ trợ --flag=value và báo lỗi khi thiếu giá trị", () => {
    expect(parseFlag(["--out=/tmp/a"], "out")).toBe("/tmp/a");
    expect(parseFlag(["--out", "/tmp/b"], "out")).toBe("/tmp/b");
    expect(() => parseFlag(["--out", "--input", "x.jsonl"], "out")).toThrow(/thiếu giá trị/);
  });
});
