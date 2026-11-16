import { describe, expect, it } from "vitest";
import { MODERATION_JSON_SCHEMA, formatModerationUserPrompt } from "../src/ollama-moderator.js";

describe("@nghe-ke/moderator — Kiểm tra khuôn prompt & JSON Schema kiểm duyệt (docs/11)", () => {
  it("sinh đúng khuôn XML <thong_tin>, <tieu_de>, <noi_dung> không lộ định danh tác giả", () => {
    const prompt = formatModerationUserPrompt({
      provinceName: "Hà Nội",
      wardDisplayName: "Phường Hoàn Kiếm",
      locationType: "FUZZY_ZONE",
      originDeclaration: "ORAL_FOLKLORE",
      category: "LEGEND_MYSTERY",
      sourceNote: null,
      pasteRatio: 0.15,
      composeMinutes: 12,
      posts24h: 1,
      provinces24h: 1,
      maxSimilarity: 0.24,
      title: "Tiếng đàn khuya cuối ngõ nhỏ",
      fullBodyContent: "Mỗi đêm mưa phùn người dân trong khu phố lại nghe tiếng đàn bầu...",
    });

    expect(prompt).toContain("<thong_tin>");
    expect(prompt).toContain("Nguồn tham khảo: (trống)");
    expect(prompt).toContain("<tieu_de>Tiếng đàn khuya cuối ngõ nhỏ</tieu_de>");
    expect(MODERATION_JSON_SCHEMA.required).toHaveLength(10);
  });
});
