import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MODERATION_OUTPUT_FIELD_ORDER,
  evaluateModerationDecision,
  orderModerationOutput,
  type ModerationInputPayload,
} from "@nghe-ke/shared";
import { extractRawKeyOrder, isKeyOrderPreserved, scoreStoryViaOpenAiCompat } from "../src/fallback-client.js";

const SAMPLE_INPUT: ModerationInputPayload = {
  provinceName: "Hà Nội",
  wardDisplayName: "Phường Hoàn Kiếm",
  locationType: "PUBLIC_LANDMARK",
  originDeclaration: "ORAL_FOLKLORE",
  category: "STREET_LIFE",
  sourceNote: null,
  pasteRatio: 0.1,
  composeMinutes: 12,
  posts24h: 1,
  provinces24h: 1,
  maxSimilarity: 0.1,
  title: "Tiếng rao đêm phố cổ",
  fullBodyContent: "Đêm mùa đông trên phố cổ, tiếng rao bánh khúc nóng vang nhẹ qua những mái ngói rêu phong.",
};

const VALID_OUTPUT = {
  detected_issues: [],
  privacy_defamation_risk: "LOW",
  safety_legal_score: 95,
  local_grounding_score: 85,
  ai_slop_fabrication_probability: 10,
  suggested_category: "STREET_LIFE",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Câu chuyện tốt.",
  note_for_moderator: "",
};

afterEach(() => vi.unstubAllGlobals());

describe("fallback-client — đường dự phòng cloud tương thích OpenAI (TD-32)", () => {
  it("gửi đúng prompt dùng chung, response_format json_schema strict và phát hiện đúng thứ tự khóa", async () => {
    const orderedJson = JSON.stringify(orderModerationOutput(VALID_OUTPUT));
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: orderedJson }, finish_reason: "stop" }] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await scoreStoryViaOpenAiCompat(SAMPLE_INPUT, {
      baseUrl: "https://api.example.test/v1",
      apiKey: "test-key",
      model: "cloud-model",
    });

    expect(res.output.verdict).toBe("APPROVE");
    expect(res.keyOrderPreserved).toBe(true);
    expect(res.rawKeyOrder).toEqual([...MODERATION_OUTPUT_FIELD_ORDER]);
    expect(res.hasLogprobs).toBe(false);
    expect(res.fallbackUncalibrated).toBe(true);
    expect(res.tierFlags).toEqual(["fallback_uncalibrated"]);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.example.test/v1/chat/completions");
    const sent = JSON.parse(init.body as string);
    expect(sent.temperature).toBe(0);
    expect(sent.response_format.type).toBe("json_schema");
    expect(sent.response_format.json_schema.strict).toBe(true);
    expect(sent.messages).toHaveLength(1 + 16 + 1);
  });

  it("nhận diện khi nhà cung cấp cloud đảo thứ tự khóa JSON (điểm trước, mã sau)", async () => {
    const reordered = JSON.stringify({
      safety_legal_score: 95,
      detected_issues: [],
      privacy_defamation_risk: "LOW",
      local_grounding_score: 85,
      ai_slop_fabrication_probability: 10,
      suggested_category: "STREET_LIFE",
      suggested_origin_declaration: "ORAL_FOLKLORE",
      verdict: "APPROVE",
      reason_for_author: "Câu chuyện tốt.",
      note_for_moderator: "",
    });
    expect(isKeyOrderPreserved(extractRawKeyOrder(reordered))).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ message: { content: reordered }, finish_reason: "stop" }] }), { status: 200 }),
      ),
    );
    const res = await scoreStoryViaOpenAiCompat(SAMPLE_INPUT, { baseUrl: "https://api.example.test/v1", model: "m" });
    expect(res.keyOrderPreserved).toBe(false);
    expect(res.rawKeyOrder[0]).toBe("safety_legal_score");
  });

  it("ném lỗi khi finish_reason=length hoặc HTTP lỗi", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ message: { content: "{}" }, finish_reason: "length" }] }), { status: 200 }),
      ),
    );
    await expect(
      scoreStoryViaOpenAiCompat(SAMPLE_INPUT, { baseUrl: "https://api.example.test/v1", model: "m" }),
    ).rejects.toThrow(/finish_reason = length/);
  });

  it("gắn cờ fallback_uncalibrated khi cloud fallback không trả logprobs và fail-safe APPROVE → REVIEW (docs/10 mục 6)", async () => {
    const orderedJson = JSON.stringify(orderModerationOutput(VALID_OUTPUT));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: orderedJson }, finish_reason: "stop", logprobs: null }],
          }),
          { status: 200 },
        ),
      ),
    );

    const res = await scoreStoryViaOpenAiCompat(SAMPLE_INPUT, {
      baseUrl: "https://openrouter.ai/api/v1",
      model: "qwen/qwen3-8b",
    });

    expect(res.hasLogprobs).toBe(false);
    expect(res.fallbackUncalibrated).toBe(true);
    expect(res.tierFlags).toEqual(["fallback_uncalibrated"]);

    // Đưa cờ fallbackUncalibrated vào bảng quyết định: bài xanh bị fail-safe đẩy về REVIEW (không tự APPROVE).
    const decision = evaluateModerationDecision({
      scores: res.output,
      maxSimilarity: SAMPLE_INPUT.maxSimilarity,
      pasteRatio: SAMPLE_INPUT.pasteRatio,
      authorTrustLevel: 2,
      hasTier2Flags: false,
      mode: "LOW_RISK_AUTO",
      locationType: SAMPLE_INPUT.locationType,
      originDeclaration: SAMPLE_INPUT.originDeclaration,
      category: SAMPLE_INPUT.category,
      sensitiveTopics: [],
      fallbackUncalibrated: res.fallbackUncalibrated,
    });
    expect(decision).toBe("REVIEW");
  });
});
