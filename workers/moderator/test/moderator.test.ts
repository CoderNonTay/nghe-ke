import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModerationInputPayload } from "@nghe-ke/shared";
import { ContextTruncatedError, scoreStoryWithOllama } from "../src/ollama-moderator.js";

const INPUT: ModerationInputPayload = {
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
};

const GOOD_OUTPUT = {
  safety_legal_score: 95,
  privacy_defamation_risk: "LOW",
  local_grounding_score: 80,
  ai_slop_fabrication_probability: 10,
  detected_issues: [],
  suggested_category: "LEGEND_MYSTERY",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Ổn.",
  note_for_moderator: "",
};

function mockOllama(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("@nghe-ke/moderator — gọi Ollama chấm rubric (docs/11 mục 5, docs/15 S0-04)", () => {
  it("gửi JSON Schema, temperature 0, num_ctx và prompt dùng chung từ @nghe-ke/shared", async () => {
    const fetchMock = mockOllama({ message: { content: JSON.stringify(GOOD_OUTPUT) }, prompt_eval_count: 2100 });
    const { output, promptTokens } = await scoreStoryWithOllama(INPUT, { model: "m", numCtx: 8192 });

    expect(output.verdict).toBe("APPROVE");
    expect(promptTokens).toBe(2100);
    const sent = JSON.parse(fetchMock.mock.calls[0]![1].body as string);
    expect(sent.options).toEqual({ temperature: 0, num_ctx: 8192 });
    expect(sent.format.required).toHaveLength(10);
    expect(sent.messages[0].role).toBe("system");
    expect(sent.messages.at(-1).content).toContain("<tieu_de>Tiếng đàn khuya cuối ngõ nhỏ</tieu_de>");
  });

  it("coi là hỏng khi prompt chạm sát num_ctx (Ollama cắt ngữ cảnh âm thầm)", async () => {
    mockOllama({ message: { content: JSON.stringify(GOOD_OUTPUT) }, prompt_eval_count: 8100 });
    await expect(scoreStoryWithOllama(INPUT, { numCtx: 8192 })).rejects.toBeInstanceOf(ContextTruncatedError);
  });

  it("từ chối JSON sai cấu trúc", async () => {
    mockOllama({ message: { content: JSON.stringify({ ...GOOD_OUTPUT, safety_legal_score: 140 }) }, prompt_eval_count: 10 });
    await expect(scoreStoryWithOllama(INPUT)).rejects.toThrow();
  });
});
