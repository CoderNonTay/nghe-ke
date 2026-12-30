import { pathToFileURL } from "node:url";
import {
  BUSINESS_RULES,
  type LeasedModerationJob,
  type ModerationAiOutput,
  type ModerationCalibrationFlag,
  type ModerationInputPayload,
} from "@nghe-ke/shared";
import { HttpWorkerApiClient, type WorkerApiClient, WorkerApiError } from "./api-client.js";
import {
  ContextTruncatedError,
  DEFAULT_LLM_MODEL,
  generateEmbeddingBgeM3,
  scoreStoryWithOllama,
  unloadOllamaModel,
} from "./ollama-moderator.js";

const DEFAULT_EMBEDDING_MODEL = "bge-m3";
const DEFAULT_WORKER_ID = "founder-local-node";
const DEFAULT_IDLE_SLEEP_MS = 20_000;
const DEFAULT_NUM_CTX = 8192;
const LONG_STORY_WORD_THRESHOLD = 1800;
const LONG_STORY_NUM_CTX = 12288;
const OUTPUT_HEADROOM_TOKENS = 512;

export interface WorkerOllamaClient {
  embed(text: string, options?: { model?: string }): Promise<number[]>;
  score(
    input: ModerationInputPayload,
    options?: { model?: string; numCtx?: number; enableCalibration?: boolean },
  ): Promise<{
    output: ModerationAiOutput;
    latencyMs: number;
    promptTokens: number;
    rawContent: string;
    calibrationUncertain?: boolean;
  }>;
  unload(model: string): Promise<void>;
}

export interface RunWorkerCycleOptions {
  apiClient: WorkerApiClient;
  ollama: WorkerOllamaClient;
  workerId?: string;
  batchSize?: number;
  embeddingModel?: string;
  llmModel?: string;
  logger?: Pick<Console, "log" | "warn" | "error">;
}

export interface WorkerCycleResult {
  leasedCount: number;
  backfilledCount: number;
  scoredCount: number;
  submittedCount: number;
  skippedTruncatedCount: number;
  conflictCount: number;
  failedCount: number;
  hadWork: boolean;
}

export function createDefaultOllamaClient(
  ollamaHost = process.env.LLM_BASE_URL ?? "http://localhost:11434",
): WorkerOllamaClient {
  return {
    embed(text, options) {
      return generateEmbeddingBgeM3(
        text,
        ollamaHost,
        options?.model ?? process.env.EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL,
      );
    },
    score(input, options) {
      return scoreStoryWithOllama(input, {
        ollamaHost,
        model: options?.model ?? process.env.LLM_MODEL ?? DEFAULT_LLM_MODEL,
        numCtx: options?.numCtx,
        enableCalibration: options?.enableCalibration,
      });
    },
    unload(model) {
      return unloadOllamaModel(model, ollamaHost);
    },
  };
}

function buildEmbedText(title: string, body: string): string {
  return `${title}\n\n${body}`;
}

function toModerationInputPayload(
  job: LeasedModerationJob,
  maxSimilarity: number,
): ModerationInputPayload {
  return {
    provinceName: job.input.province_name,
    wardDisplayName: job.input.ward_display_name,
    locationType: job.input.location_type,
    originDeclaration: job.input.origin_declaration,
    category: job.input.category,
    sourceNote: job.input.source_note,
    pasteRatio: job.input.telemetry.paste_ratio,
    composeMinutes: job.input.telemetry.compose_minutes,
    posts24h: job.input.telemetry.posts_24h,
    provinces24h: job.input.telemetry.provinces_24h,
    maxSimilarity,
    title: job.input.title,
    fullBodyContent: job.input.body,
  };
}

/**
 * Một lượt vòng lặp 2 pha (3 bước) an toàn VRAM 8 GB (docs/15 S4-04):
 * - Pha 1 (`bge-m3`): nhúng toàn bộ bài cần bù (`backfill_embeddings`) và toàn bộ lô việc vừa nhận khoán,
 *   gửi `/similarity` rồi gọi `keep_alive: 0` xả hẳn `bge-m3` khỏi VRAM.
 * - Pha 2A (`ngheke-moderator`): chấm rubric JSON lần lượt từng bài với `num_ctx = word_count > 1800 ? 12288 : 8192`,
 *   chặn bài bị cắt ngữ cảnh (`prompt_eval_count > num_ctx - 512`).
 * - Pha 2B (System-1 Jev): CHỈ chạy trên chính model đang giữ ấm trong VRAM khi D1 === "APPROVE" (0 VRAM swap);
 *   gửi `/submit-result` kèm `tier_flags: ["calibration_uncertain"]` nếu vượt ngưỡng bất định,
 *   rồi gọi `keep_alive: 0` nhả VRAM sau khi xong lô.
 */
export async function runWorkerCycle(options: RunWorkerCycleOptions): Promise<WorkerCycleResult> {
  const workerId = options.workerId ?? process.env.WORKER_ID ?? DEFAULT_WORKER_ID;
  const batchSize = options.batchSize ?? BUSINESS_RULES.MODERATION_LEASE_BATCH;
  const embeddingModel = options.embeddingModel ?? process.env.EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL;
  const llmModel = options.llmModel ?? process.env.LLM_MODEL ?? DEFAULT_LLM_MODEL;
  const logger = options.logger ?? console;

  const batch = await options.apiClient.leaseBatch({ workerId, max: batchSize });
  const jobs = batch.jobs;
  const backfills = batch.backfill_embeddings;

  const result: WorkerCycleResult = {
    leasedCount: jobs.length,
    backfilledCount: 0,
    scoredCount: 0,
    submittedCount: 0,
    skippedTruncatedCount: 0,
    conflictCount: 0,
    failedCount: 0,
    hadWork: jobs.length > 0 || backfills.length > 0,
  };

  if (!result.hadWork) {
    return result;
  }

  const similarityByJobId = new Map<string, number>();

  // --- PHA 1: Embedding bge-m3 toàn lô (gồm bài bù + bài nhận khoán) → xả VRAM ---
  try {
    for (const candidate of backfills) {
      try {
        const embedding = await options.ollama.embed(buildEmbedText(candidate.title, candidate.body), {
          model: embeddingModel,
        });
        await options.apiClient.submitSimilarity({
          storyId: candidate.story_id,
          modelName: embeddingModel,
          embedding,
        });
        result.backfilledCount += 1;
      } catch (err) {
        result.failedCount += 1;
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn(`[moderator] Lỗi bù embedding story=${candidate.story_id}: ${msg}`);
      }
    }

    for (const job of jobs) {
      try {
        const embedding = await options.ollama.embed(buildEmbedText(job.input.title, job.input.body), {
          model: embeddingModel,
        });
        const sim = await options.apiClient.submitSimilarity({
          jobId: job.job_id,
          storyId: job.story_id,
          modelName: embeddingModel,
          embedding,
        });
        similarityByJobId.set(job.job_id, sim.max_similarity);
      } catch (err) {
        result.failedCount += 1;
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn(`[moderator] Lỗi embedding job=${job.job_id}: ${msg}`);
      }
    }
  } finally {
    try {
      await options.ollama.unload(embeddingModel);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.warn(`[moderator] Không xả được ${embeddingModel} khỏi VRAM: ${msg}`);
    }
  }

  const jobsReadyForLlm = jobs.filter((job) => similarityByJobId.has(job.job_id));
  if (jobsReadyForLlm.length === 0) {
    return result;
  }

  // --- PHA 2: LLM chấm rubric lần lượt từng bài → xả VRAM ---
  try {
    for (const job of jobsReadyForLlm) {
      const numCtx =
        job.input.word_count > LONG_STORY_WORD_THRESHOLD ? LONG_STORY_NUM_CTX : DEFAULT_NUM_CTX;
      const maxSimilarity = similarityByJobId.get(job.job_id) ?? 0;
      const payload = toModerationInputPayload(job, maxSimilarity);

      try {
        const scored = await options.ollama.score(payload, { model: llmModel, numCtx });
        if (scored.promptTokens > numCtx - OUTPUT_HEADROOM_TOKENS) {
          throw new ContextTruncatedError(scored.promptTokens, numCtx);
        }

        result.scoredCount += 1;
        const tierFlags: ModerationCalibrationFlag[] = scored.calibrationUncertain
          ? ["calibration_uncertain"]
          : [];
        await options.apiClient.submitResult({
          jobId: job.job_id,
          workerId,
          aiModel: llmModel,
          scores: scored.output,
          promptTokens: scored.promptTokens,
          ...(tierFlags.length > 0 ? { tierFlags } : {}),
        });
        result.submittedCount += 1;
      } catch (err) {
        if (err instanceof ContextTruncatedError) {
          result.skippedTruncatedCount += 1;
          logger.warn(
            `[moderator] Bỏ nộp kết quả job=${job.job_id} vì chạm trần ngữ cảnh (${err.promptTokens}/${err.numCtx}).`,
          );
          continue;
        }
        if (err instanceof WorkerApiError && err.status === 409) {
          result.conflictCount += 1;
          logger.warn(`[moderator] Bỏ kết quả job=${job.job_id} vì lease đã hết hạn hoặc bị nhận lại (409).`);
          continue;
        }
        result.failedCount += 1;
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn(`[moderator] Lỗi chấm LLM job=${job.job_id}: ${msg}`);
      }
    }
  } finally {
    try {
      await options.ollama.unload(llmModel);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.warn(`[moderator] Không xả được ${llmModel} khỏi VRAM: ${msg}`);
    }
  }

  return result;
}

/**
 * Chạy một lượt kéo lô và xử lý bằng biến môi trường hiện tại (dùng cho thử tay hoặc cron).
 */
async function pollOnce(): Promise<WorkerCycleResult | null> {
  const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:4000";
  const sharedSecret = process.env.WORKER_SHARED_SECRET ?? "";
  if (sharedSecret.trim().length === 0) {
    console.warn("[moderator] Chưa cấu hình WORKER_SHARED_SECRET — đang chạy chế độ chờ.");
    return null;
  }

  const apiClient = new HttpWorkerApiClient({ apiBaseUrl, sharedSecret });
  const ollama = createDefaultOllamaClient();
  return runWorkerCycle({ apiClient, ollama });
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

const MAX_BACKOFF_EXPONENT = 3; // Tối đa 8x `idleSleepMs`

function computeBackoffSleepMs(baseMs: number, consecutiveFailures: number): number {
  const exponent = Math.min(MAX_BACKOFF_EXPONENT, Math.max(0, consecutiveFailures - 1));
  return baseMs * 2 ** exponent;
}

export async function startWorkerLoop(options?: {
  idleSleepMs?: number;
  signal?: AbortSignal;
  pollFn?: () => Promise<WorkerCycleResult | null>;
  sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<void> {
  const idleSleepMs = options?.idleSleepMs ?? DEFAULT_IDLE_SLEEP_MS;
  const signal = options?.signal;
  const runPoll = options?.pollFn ?? pollOnce;
  const wait = options?.sleepFn ?? sleep;
  let consecutiveBackoffCycles = 0;

  while (!signal?.aborted) {
    try {
      const cycle = await runPoll();
      if (!cycle?.hadWork) {
        consecutiveBackoffCycles = 0;
        await wait(idleSleepMs, signal);
        continue;
      }

      if (cycle.failedCount > 0 || cycle.scoredCount + cycle.backfilledCount === 0) {
        consecutiveBackoffCycles += 1;
        await wait(computeBackoffSleepMs(idleSleepMs, consecutiveBackoffCycles), signal);
        continue;
      }

      consecutiveBackoffCycles = 0;
    } catch (err) {
      consecutiveBackoffCycles += 1;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[moderator] Lỗi vòng lặp worker: ${msg}`);
      await wait(computeBackoffSleepMs(idleSleepMs, consecutiveBackoffCycles), signal);
    }
  }
}

export { generateEmbeddingBgeM3, pollOnce, scoreStoryWithOllama, unloadOllamaModel };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("[moderator] Worker kiểm duyệt Nghe Kể đã khởi động (vòng lặp 2 pha VRAM-safe).");
  void startWorkerLoop();
}
