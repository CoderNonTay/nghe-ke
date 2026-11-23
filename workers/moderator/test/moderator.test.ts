import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModerationInputPayload } from "@nghe-ke/shared";
import {
  ContextTruncatedError,
  chooseNumCtx,
  generateEmbeddingBgeM3,
  scoreStoryWithOllama,
  unloadOllamaModel,
} from "../src/ollama-moderator.js";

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
  // Mỗi lời gọi một Response mới: thân Response chỉ đọc được một lần.
  const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify(body), { status: 200 }));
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

/** Các nhánh an toàn thêm sau review chéo 22/11/2026: lỗi phải ném ra để việc quay lại hàng đợi, không bao giờ ra APPROVE. */
describe("@nghe-ke/moderator — xử lý lỗi khi chạy thật", () => {
  const longStory = { ...INPUT, fullBodyContent: Array.from({ length: 1900 }, () => "chữ").join(" ") };
  const ok = (extra: object = {}) => ({ message: { content: JSON.stringify(GOOD_OUTPUT) }, prompt_eval_count: 2100, ...extra });

  it("bài dài hơn 1.800 từ tự nâng num_ctx lên 12288 (docs/15 S4-04); bài ngắn giữ 8192", async () => {
    const fetchMock = mockOllama(ok());
    await scoreStoryWithOllama(longStory);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body as string).options.num_ctx).toBe(12288);
    expect(chooseNumCtx(INPUT)).toBe(8192);
  });

  it("LLM_NUM_CTX sai định dạng thì báo lỗi, không lặng lẽ tắt kiểm tra cắt ngữ cảnh", () => {
    vi.stubEnv("LLM_NUM_CTX", "tám nghìn");
    expect(() => chooseNumCtx(INPUT)).toThrow(/num_ctx không hợp lệ/);
    vi.unstubAllEnvs();
  });

  it("thiếu prompt_eval_count hoặc câu trả lời bị cắt (done_reason = length) đều là lỗi", async () => {
    mockOllama({ message: { content: JSON.stringify(GOOD_OUTPUT) } });
    await expect(scoreStoryWithOllama(INPUT)).rejects.toThrow(/prompt_eval_count/);
    mockOllama(ok({ done_reason: "length" }));
    await expect(scoreStoryWithOllama(INPUT)).rejects.toThrow(/bị cắt/);
  });

  it("phản hồi rỗng hoặc không phải JSON, HTTP 500 đều ném lỗi", async () => {
    mockOllama({ message: { content: "" }, prompt_eval_count: 10 });
    await expect(scoreStoryWithOllama(INPUT)).rejects.toThrow();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("sập", { status: 500 })));
    await expect(scoreStoryWithOllama(INPUT)).rejects.toThrow(/500/);
  });

  it("HTTP 400 chỉ gửi lại không kèm think khi lỗi đúng là về think", async () => {
    const thinkError = vi.fn()
      .mockResolvedValueOnce(new Response('{"error":"model does not support think"}', { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(ok()), { status: 200 }));
    vi.stubGlobal("fetch", thinkError);
    await scoreStoryWithOllama(INPUT);
    expect(thinkError).toHaveBeenCalledTimes(2);
    expect(JSON.parse(thinkError.mock.calls[1]![1].body as string)).not.toHaveProperty("think");

    const otherError = vi.fn().mockResolvedValue(new Response('{"error":"model not found"}', { status: 400 }));
    vi.stubGlobal("fetch", otherError);
    await expect(scoreStoryWithOllama(INPUT)).rejects.toThrow(/model not found/);
    expect(otherError).toHaveBeenCalledTimes(1);
  });

  it("mọi lời gọi Ollama đều có hạn chờ", async () => {
    const fetchMock = mockOllama(ok());
    await scoreStoryWithOllama(INPUT);
    expect(fetchMock.mock.calls[0]![1].signal).toBeInstanceOf(AbortSignal);
  });

  it("bge-m3 dùng ngữ cảnh 8192, num_batch 8192 và truncate=false để không cắt/413 bài dài; sai số chiều thì báo lỗi", async () => {
    const fetchMock = mockOllama({ embeddings: [Array.from({ length: 1024 }, () => 0.1)] });
    await generateEmbeddingBgeM3("bài", "http://localhost:11434/v1/");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://localhost:11434/api/embed");
    expect(JSON.parse(init.body as string)).toMatchObject({ truncate: false, options: { num_ctx: 8192, num_batch: 8192 } });
    mockOllama({ embeddings: [[0.1, 0.2]] });
    await expect(generateEmbeddingBgeM3("bài")).rejects.toThrow(/1024/);
  });

  it("xả VRAM gửi keep_alive 0 tới đúng đường gốc, cả khi LLM_BASE_URL có đuôi /v1", async () => {
    const fetchMock = mockOllama({});
    await unloadOllamaModel("bge-m3", "http://localhost:11434/v1");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://localhost:11434/api/generate");
    expect(JSON.parse(init.body as string)).toEqual({ model: "bge-m3", keep_alive: 0 });
  });
});
