/**
 * Client kiểm duyệt tương thích OpenAI (/chat/completions) dùng cho đường dự phòng cloud
 * (MODERATION_FALLBACK_BASE_URL — docs/11 mục 3.4, TD-32).
 *
 * Dùng chung `buildModerationMessages` và `MODERATION_JSON_SCHEMA` từ `@nghe-ke/shared`
 * và kiểm tra tường minh nhà cung cấp có giữ đúng thứ tự khóa `MODERATION_OUTPUT_FIELD_ORDER`
 * (mã vi phạm trước, điểm sau) hay không.
 */
import {
  MODERATION_JSON_SCHEMA,
  MODERATION_OUTPUT_FIELD_ORDER,
  ModerationAiOutputSchema,
  buildModerationMessages,
  type ModerationAiOutput,
  type ModerationCalibrationFlag,
  type ModerationInputPayload,
} from "@nghe-ke/shared";
import { loadGoldenSamples } from "./golden.js";

const FALLBACK_TIMEOUT_MS = Number(process.env.MODERATION_FALLBACK_TIMEOUT_MS ?? 90_000);

export interface FallbackScoreResult {
  output: ModerationAiOutput;
  rawContent: string;
  rawKeyOrder: string[];
  keyOrderPreserved: boolean;
  latencyMs: number;
  /** true nếu nhà cung cấp cloud trả về mảng `choices[0].logprobs.content` không rỗng. */
  hasLogprobs: boolean;
  /**
   * true khi kết quả cloud dự phòng không có Pha 2B System-1 Jev (thiếu `logprobs` hoặc không qua cổng hiệu chỉnh).
   * Dùng để gắn cờ `fallback_uncalibrated` (leo thang 1 chiều APPROVE → REVIEW theo docs/11 mục 3.2 bản 1.3).
   */
  fallbackUncalibrated: boolean;
  /** Cờ gửi kèm theo đặc tả `docs/06` mục 5.7. */
  tierFlags: ModerationCalibrationFlag[];
}

export function extractRawKeyOrder(rawJson: string): string[] {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  return Object.keys(parsed);
}

export function isKeyOrderPreserved(rawKeyOrder: readonly string[]): boolean {
  if (rawKeyOrder.length !== MODERATION_OUTPUT_FIELD_ORDER.length) return false;
  return MODERATION_OUTPUT_FIELD_ORDER.every((k, i) => rawKeyOrder[i] === k);
}

export async function scoreStoryViaOpenAiCompat(
  input: ModerationInputPayload,
  options: {
    baseUrl: string;
    apiKey?: string;
    model: string;
  },
): Promise<FallbackScoreResult> {
  const base = options.baseUrl.replace(/\/+$/, "");
  const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.apiKey) headers.Authorization = `Bearer ${options.apiKey}`;

  const body = {
    model: options.model,
    temperature: 0,
    messages: buildModerationMessages(input),
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "ngheke_moderation",
        strict: true,
        schema: { ...MODERATION_JSON_SCHEMA, additionalProperties: false },
      },
    },
  };

  const t0 = performance.now();
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(FALLBACK_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Fallback cloud HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: { content?: string | null };
      finish_reason?: string;
      logprobs?: { content?: Array<unknown> | null } | null;
    }>;
  };
  const choice = data.choices?.[0];
  if (choice?.finish_reason === "length") {
    throw new Error("Phản hồi từ đường dự phòng cloud bị cắt giữa chừng (finish_reason = length).");
  }
  const rawContent = choice?.message?.content?.trim() ?? "";
  if (!rawContent) {
    throw new Error("Đường dự phòng cloud trả về nội dung rỗng.");
  }

  const rawKeyOrder = extractRawKeyOrder(rawContent);
  const output = ModerationAiOutputSchema.parse(JSON.parse(rawContent));
  // Đường dự phòng cloud (OpenRouter ZDR) không chạy Pha 2B System-1 Jev (T*, τ* chỉ hiệu chỉnh cho qwen3.5:4b local)
  // và đa số host ZDR không trả logprobs → luôn gắn `fallback_uncalibrated` khi không có logprobs hiệu chỉnh.
  const hasLogprobs = Array.isArray(choice?.logprobs?.content) && choice.logprobs.content.length > 0;
  const fallbackUncalibrated = true;
  const tierFlags: ModerationCalibrationFlag[] = ["fallback_uncalibrated"];

  return {
    output,
    rawContent,
    rawKeyOrder,
    keyOrderPreserved: isKeyOrderPreserved(rawKeyOrder),
    latencyMs: Math.round(performance.now() - t0),
    hasLogprobs,
    fallbackUncalibrated,
    tierFlags,
  };
}

async function main() {
  const baseUrl = process.env.MODERATION_FALLBACK_BASE_URL?.trim();
  const model = process.env.MODERATION_FALLBACK_MODEL?.trim();
  if (!baseUrl || !model) {
    console.error("Thiếu MODERATION_FALLBACK_BASE_URL hoặc MODERATION_FALLBACK_MODEL trong môi trường.");
    process.exit(1);
  }
  const apiKey = process.env.MODERATION_FALLBACK_API_KEY?.trim() || undefined;
  const count = Number(process.argv[2] ?? 5);
  const samples = loadGoldenSamples().slice(0, Math.max(1, count));
  let valid = 0;
  let ordered = 0;
  for (const s of samples) {
    try {
      const r = await scoreStoryViaOpenAiCompat(s.input, { baseUrl, apiKey, model });
      valid += 1;
      if (r.keyOrderPreserved) ordered += 1;
      console.log(
        `[fallback-probe] ${s.id}: OK (${r.latencyMs}ms) keyOrder=${r.keyOrderPreserved ? "EXACT" : r.rawKeyOrder.slice(0, 3).join(",")} verdict=${r.output.verdict} issues=${r.output.detected_issues.join(",") || "none"}`,
      );
    } catch (err) {
      console.log(`[fallback-probe] ${s.id}: ERROR ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  console.log(`\n[fallback-probe] Tổng kết (${model} @ ${baseUrl}): JSON hợp lệ ${valid}/${samples.length}, giữ đúng thứ tự khóa ${ordered}/${samples.length}.`);
}

const isEntry = process.argv[1]?.replace(/\\/g, "/").endsWith("/fallback-client.ts") ||
  process.argv[1]?.replace(/\\/g, "/").endsWith("/fallback-client.js");
if (isEntry) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
