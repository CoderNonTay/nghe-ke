import {
  BUSINESS_RULES,
  MODERATION_JSON_SCHEMA,
  ModerationAiOutputSchema,
  buildModerationMessages,
  checkTier1HardRules,
  countWords,
  detectSensitiveTopics,
  evaluateModerationDecision,
  type ChatMessage,
  type ModerationAiOutput,
  type ModerationInputPayload,
  type ModerationVerdict,
} from "@nghe-ke/shared";
import {
  DEFAULT_JEV_CALIBRATION,
  type JevCalibrationConfig,
  type JevCalibrationEvaluation,
  type TopLogprobEntry,
  buildJevChoiceMessages,
  evaluateJevCalibration,
} from "./jev-calibration.js";

/** Model tạo từ `Modelfile` (docs/10: `LLM_MODEL=ngheke-moderator`). */
export const DEFAULT_LLM_MODEL = "ngheke-moderator";

/**
 * Chừa chỗ cho JSON trả lời (~300 token). Prompt chạm sát num_ctx nghĩa là Ollama đã cắt bớt
 * đầu vào mà không báo lỗi (docs/15 S0-04, mục Bẫy) — coi như lần chấm hỏng.
 */
const OUTPUT_HEADROOM_TOKENS = 512;
/** docs/15 S4-04: ngữ cảnh mặc định 8192; bài dài hơn ngần này từ gửi num_ctx 12288. */
const DEFAULT_NUM_CTX = 8192;
const LONG_STORY_WORDS = 1800;
const LONG_STORY_NUM_CTX = 12288;
/** bge-m3 nhận tới 8192 token; mặc định của Ollama (4096) cắt mất nửa sau bài 2.500 từ mà không báo. */
const EMBED_NUM_CTX = 8192;
/** Ollama treo thì ném lỗi để việc quay lại hàng đợi, không để worker chờ mãi. Lần đầu nạp model 9B mất khoảng 20 giây. */
const CHAT_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS ?? 180_000);
const EMBED_TIMEOUT_MS = 60_000;

export class ContextTruncatedError extends Error {
  constructor(
    readonly promptTokens: number,
    readonly numCtx: number,
  ) {
    super(`Prompt dùng ${promptTokens}/${numCtx} token — nguy cơ bị cắt ngữ cảnh.`);
    this.name = "ContextTruncatedError";
  }
}

/** Bỏ đuôi `/v1` (đường tương thích OpenAI) và dấu `/` cuối: worker gọi đường gốc `/api/*` của Ollama. */
export function ollamaBase(host: string): string {
  return host.replace(/\/+$/, "").replace(/\/v1$/, "");
}

/** Nhả VRAM của một model (docs/15 S4-04: máy 8 GB không chứa cùng lúc bge-m3 và LLM). */
export async function unloadOllamaModel(model: string, ollamaHost = process.env.LLM_BASE_URL ?? "http://localhost:11434"): Promise<void> {
  const res = await fetch(`${ollamaBase(ollamaHost)}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, keep_alive: 0 }),
    signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Không xả được ${model} khỏi VRAM (${res.status}): ${await res.text()}`);
  }
}

/** Số ngữ cảnh cho một bài: chọn tường minh > bài dài (12288) > LLM_NUM_CTX > 8192. */
export function chooseNumCtx(input: ModerationInputPayload, explicit?: number): number {
  const fromEnv = process.env.LLM_NUM_CTX === undefined ? DEFAULT_NUM_CTX : Number(process.env.LLM_NUM_CTX);
  const base = explicit ?? fromEnv;
  // NaN hay số lạ làm phép so cắt ngữ cảnh luôn sai, tức là tắt hẳn kiểm tra: báo lỗi cấu hình ngay.
  if (!Number.isInteger(base) || base < DEFAULT_NUM_CTX) {
    throw new Error(`num_ctx không hợp lệ: ${String(explicit ?? process.env.LLM_NUM_CTX)} (cần số nguyên ≥ ${DEFAULT_NUM_CTX}).`);
  }
  if (explicit !== undefined) return base;
  return countWords(input.fullBodyContent) > LONG_STORY_WORDS ? Math.max(base, LONG_STORY_NUM_CTX) : base;
}

export async function generateEmbeddingBgeM3(
  text: string,
  ollamaHost = process.env.LLM_BASE_URL ?? "http://localhost:11434",
  model = process.env.EMBEDDING_MODEL ?? "bge-m3",
  options?: { keepAlive?: string | number },
): Promise<number[]> {
  const res = await fetch(`${ollamaBase(ollamaHost)}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // truncate=false: bài vượt ngữ cảnh thì Ollama báo lỗi thay vì lặng lẽ chỉ nhúng phần đầu.
    // num_batch=8192 bắt buộc cho bge-m3 (BERT encoder): thiếu num_batch thì Ollama chặn HTTP 413 ở ~2.048 token (~1.500 từ tiếng Việt).
    body: JSON.stringify({
      model,
      input: text,
      truncate: false,
      options: { num_ctx: EMBED_NUM_CTX, num_batch: EMBED_NUM_CTX },
      ...(options?.keepAlive === undefined ? {} : { keep_alive: options.keepAlive }),
    }),
    signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Ollama embed thất bại (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as { embeddings?: number[][] };
  const vec = data.embeddings?.[0];
  if (!vec || vec.length !== BUSINESS_RULES.EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Vector embedding không đúng ${BUSINESS_RULES.EMBEDDING_DIMENSIONS} chiều (nhận ${vec?.length ?? 0}).`,
    );
  }
  return vec;
}

export interface JevCalibrationProbeResult extends JevCalibrationEvaluation {
  latencyMs: number;
  promptTokens?: number;
}

export interface ScoreStoryWithOllamaResult {
  output: ModerationAiOutput;
  /** Tổng thời gian (Pha 2A + Pha 2B nếu kích hoạt). */
  latencyMs: number;
  /** Thời gian riêng Pha 2A (chấm JSON Rubric). */
  pass1LatencyMs: number;
  promptTokens: number;
  rawContent: string;
  /** Quyết định sơ bộ sau Pha 2A + Bảng 3.2 (chưa xét Pha 2B). */
  preliminaryDecision: ModerationVerdict;
  /** Kết quả Pha 2B System-1 Jev — chỉ có mặt khi `preliminaryDecision === "APPROVE"` và `enableCalibration !== false`. */
  calibration?: JevCalibrationProbeResult;
  /** true khi Pha 2B trả về `calibration_uncertain` (pRiskCal >= tau* hoặc M_O < 0,50). */
  calibrationUncertain: boolean;
}

/**
 * Tính quyết định sơ bộ D1 sau Pha 2A (chưa áp Pha 2B System-1 Jev).
 * Mặc định dùng `authorTrustLevel = 2, mode = "LOW_RISK_AUTO"` (tình huống thoáng nhất phía server):
 * nếu D1 đã là REJECT/REVISE/REVIEW ở đây thì server không bao giờ tự APPROVE, nên có thể bỏ qua Pha 2B.
 */
export function computePreliminaryDecision(
  input: ModerationInputPayload,
  output: ModerationAiOutput,
  overrides?: {
    authorTrustLevel?: number;
    hasTier2Flags?: boolean;
  },
): ModerationVerdict {
  const text = { title: input.title, body: input.fullBodyContent };
  const hard = checkTier1HardRules({ ...text, locationType: input.locationType });
  if (hard.some((h) => h.action === "REJECT")) return "REJECT";
  if (hard.length > 0) return "REVISE";

  const hasTier2Flags =
    overrides?.hasTier2Flags ??
    (input.pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN || input.provinces24h > 3);

  return evaluateModerationDecision({
    sensitiveTopics: detectSensitiveTopics(text).map((f) => f.topic),
    scores: output,
    maxSimilarity: input.maxSimilarity,
    pasteRatio: input.pasteRatio,
    authorTrustLevel: overrides?.authorTrustLevel ?? 2,
    hasTier2Flags,
    mode: "LOW_RISK_AUTO",
    locationType: input.locationType,
    originDeclaration: input.originDeclaration,
    category: input.category,
  });
}

/**
 * Pha 2B — Cổng Hiệu Chỉnh Bất Định System-1 kiểu Jev/OpenJev (docs/11 mục 5.1, TD-39).
 * Gọi `/api/chat` trên chính model đang nạp sẵn trong VRAM (0 VRAM swap):
 * `logprobs: true, top_logprobs: 20, think: false, options: { temperature: 0, num_ctx, num_predict: 1 }`, KHÔNG gắn `format`.
 */
export async function runJevCalibrationProbe(
  input: ModerationInputPayload,
  options?: {
    ollamaHost?: string;
    model?: string;
    numCtx?: number;
    think?: boolean;
    calibrationConfig?: JevCalibrationConfig;
  },
): Promise<JevCalibrationProbeResult> {
  const host = ollamaBase(options?.ollamaHost ?? process.env.LLM_BASE_URL ?? "http://localhost:11434");
  const model = options?.model ?? process.env.LLM_MODEL ?? DEFAULT_LLM_MODEL;
  const numCtx = chooseNumCtx(input, options?.numCtx);
  const config = options?.calibrationConfig ?? DEFAULT_JEV_CALIBRATION;

  const body = {
    model,
    stream: false,
    think: options?.think ?? false,
    logprobs: true,
    top_logprobs: config.topLogprobs,
    options: { temperature: 0, num_ctx: numCtx, num_predict: 1 },
    messages: buildJevChoiceMessages(input),
  };

  const t0 = performance.now();
  let res = await postChat(host, body);
  if (res.status === 400) {
    const detail = await res.text();
    if (!/think/i.test(detail)) {
      throw new Error(`Ollama Pha 2B thất bại (400): ${detail}`);
    }
    const { think: _unused, ...withoutThink } = body;
    res = await postChat(host, withoutThink);
  }
  if (!res.ok) {
    throw new Error(`Ollama Pha 2B thất bại (${res.status}): ${await res.text()}`);
  }

  const raw = (await res.json()) as {
    message?: { content?: string };
    prompt_eval_count?: number;
    logprobs?: Array<{ token: string; logprob: number; top_logprobs?: TopLogprobEntry[] }>;
  };
  const promptTokens = raw.prompt_eval_count;
  if (typeof promptTokens === "number" && promptTokens > numCtx - OUTPUT_HEADROOM_TOKENS) {
    throw new ContextTruncatedError(promptTokens, numCtx);
  }

  const latencyMs = Math.round(performance.now() - t0);
  const evaluation = evaluateJevCalibration(raw.logprobs?.[0]?.top_logprobs, config);
  return {
    ...evaluation,
    latencyMs,
    ...(typeof promptTokens === "number" ? { promptTokens } : {}),
  };
}

export async function scoreStoryWithOllama(
  input: ModerationInputPayload,
  options?: {
    ollamaHost?: string;
    model?: string;
    numCtx?: number;
    /** Thay prompt mặc định (dùng khi thử biến thể prompt). */
    messages?: ChatMessage[];
    /** Thay JSON Schema mặc định; trường thừa ngoài ModerationAiOutputSchema bị bỏ khi parse. */
    format?: object;
    /** Bật chế độ suy nghĩ của model (chỉ dùng khi thí nghiệm; mặc định tắt). */
    think?: boolean;
    /**
     * Bật Pha 2B hiệu chỉnh System-1 kiểu Jev (mặc định `true`; CHỈ kích hoạt khi quyết định sơ bộ `D1 === "APPROVE"`).
     * Đặt `false` để chỉ chạy Pha 2A (thử nghiệm hoặc kiểm thử tách riêng Pha 2A).
     */
    enableCalibration?: boolean;
    /** Cấu hình hiệu chỉnh phiên bản (mặc định `DEFAULT_JEV_CALIBRATION`: T*=2,134, τ*=0,65595). */
    calibrationConfig?: JevCalibrationConfig;
    /** Ghi đè mức tin cậy tác giả khi tính D1 sơ bộ (mặc định 2). */
    authorTrustLevel?: number;
    /** Ghi đè cờ tầng 2 khi tính D1 sơ bộ. */
    hasTier2Flags?: boolean;
  },
): Promise<ScoreStoryWithOllamaResult> {
  const host = ollamaBase(options?.ollamaHost ?? process.env.LLM_BASE_URL ?? "http://localhost:11434");
  const model = options?.model ?? process.env.LLM_MODEL ?? DEFAULT_LLM_MODEL;
  const numCtx = chooseNumCtx(input, options?.numCtx);

  const body = {
    model,
    stream: false,
    // Model có chế độ suy nghĩ (Qwen3, Gemma 4…) phải tắt: suy nghĩ làm chậm gấp nhiều lần và phá khuôn JSON.
    think: options?.think ?? false,
    format: options?.format ?? MODERATION_JSON_SCHEMA,
    options: { temperature: 0, num_ctx: numCtx },
    messages: options?.messages ?? buildModerationMessages(input),
  };

  const t0 = performance.now();
  let res = await postChat(host, body);
  if (res.status === 400) {
    const detail = await res.text();
    // Chỉ gửi lại khi lỗi đúng là model không nhận tham số `think`; lỗi 400 khác (sai model, sai schema) báo ngay.
    if (!/think/i.test(detail)) {
      throw new Error(`Ollama chat thất bại (400): ${detail}`);
    }
    const { think: _unused, ...withoutThink } = body;
    res = await postChat(host, withoutThink);
  }

  if (!res.ok) {
    throw new Error(`Ollama chat thất bại (${res.status}): ${await res.text()}`);
  }

  const raw = (await res.json()) as { message?: { content?: string }; prompt_eval_count?: number; done_reason?: string };
  const promptTokens = raw.prompt_eval_count;
  // Không đo được số token thì không chứng minh được bài không bị cắt: coi như lần chấm hỏng.
  // (0 vẫn hợp lệ: Ollama dùng lại bộ nhớ đệm khi gửi lại đúng prompt vừa chấm.)
  if (typeof promptTokens !== "number") {
    throw new Error("Ollama không trả prompt_eval_count — không kiểm được việc cắt ngữ cảnh.");
  }
  if (promptTokens > numCtx - OUTPUT_HEADROOM_TOKENS) {
    throw new ContextTruncatedError(promptTokens, numCtx);
  }
  if (raw.done_reason === "length") {
    throw new Error("Câu trả lời của model bị cắt giữa chừng (done_reason = length).");
  }
  const rawContent = raw.message?.content ?? "";
  const output = ModerationAiOutputSchema.parse(JSON.parse(rawContent));
  const pass1LatencyMs = Math.round(performance.now() - t0);

  const preliminaryDecision = computePreliminaryDecision(input, output, {
    authorTrustLevel: options?.authorTrustLevel,
    hasTier2Flags: options?.hasTier2Flags,
  });

  // Pha 2B CHỈ chạy khi D1 === "APPROVE" và không tắt tường minh (`enableCalibration !== false`).
  let calibration: JevCalibrationProbeResult | undefined;
  if (preliminaryDecision === "APPROVE" && options?.enableCalibration !== false) {
    calibration = await runJevCalibrationProbe(input, {
      ollamaHost: host,
      model,
      numCtx,
      think: options?.think,
      calibrationConfig: options?.calibrationConfig,
    });
  }

  return {
    output,
    latencyMs: pass1LatencyMs + (calibration?.latencyMs ?? 0),
    pass1LatencyMs,
    promptTokens,
    rawContent,
    preliminaryDecision,
    calibration,
    calibrationUncertain: calibration?.uncertain ?? false,
  };
}

function postChat(host: string, body: object): Promise<Response> {
  return fetch(`${host}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  });
}
