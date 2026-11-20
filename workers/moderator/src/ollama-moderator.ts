import {
  BUSINESS_RULES,
  MODERATION_JSON_SCHEMA,
  ModerationAiOutputSchema,
  buildModerationMessages,
  type ChatMessage,
  type ModerationAiOutput,
  type ModerationInputPayload,
} from "@nghe-ke/shared";

/**
 * Chừa chỗ cho JSON trả lời (~300 token). Prompt chạm sát num_ctx nghĩa là Ollama đã cắt bớt
 * đầu vào mà không báo lỗi (docs/15 S0-04, mục Bẫy) — coi như lần chấm hỏng.
 */
const OUTPUT_HEADROOM_TOKENS = 512;

export class ContextTruncatedError extends Error {
  constructor(
    readonly promptTokens: number,
    readonly numCtx: number,
  ) {
    super(`Prompt dùng ${promptTokens}/${numCtx} token — nguy cơ bị cắt ngữ cảnh.`);
    this.name = "ContextTruncatedError";
  }
}

function ollamaBase(host: string): string {
  return host.replace(/\/v1\/?$/, "").replace(/\/$/, "");
}

export async function generateEmbeddingBgeM3(
  text: string,
  ollamaHost = "http://localhost:11434",
  model = process.env.EMBEDDING_MODEL ?? "bge-m3",
): Promise<number[]> {
  const res = await fetch(`${ollamaBase(ollamaHost)}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, input: text }),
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
  },
): Promise<{ output: ModerationAiOutput; latencyMs: number; promptTokens: number; rawContent: string }> {
  const host = ollamaBase(options?.ollamaHost ?? process.env.LLM_BASE_URL ?? "http://localhost:11434");
  const model = options?.model ?? process.env.LLM_MODEL ?? "qwen2.5:7b";
  const numCtx = options?.numCtx ?? Number(process.env.LLM_NUM_CTX ?? 8192);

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
    // Model không hỗ trợ tham số `think` → gửi lại không kèm tham số này.
    const { think: _unused, ...withoutThink } = body;
    res = await postChat(host, withoutThink);
  }

  if (!res.ok) {
    throw new Error(`Ollama chat thất bại (${res.status}): ${await res.text()}`);
  }

  const raw = (await res.json()) as { message?: { content?: string }; prompt_eval_count?: number };
  const promptTokens = raw.prompt_eval_count ?? 0;
  if (promptTokens > numCtx - OUTPUT_HEADROOM_TOKENS) {
    throw new ContextTruncatedError(promptTokens, numCtx);
  }
  const rawContent = raw.message?.content ?? "";
  const output = ModerationAiOutputSchema.parse(JSON.parse(rawContent));
  return { output, latencyMs: Math.round(performance.now() - t0), promptTokens, rawContent };
}

function postChat(host: string, body: object): Promise<Response> {
  return fetch(`${host}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
