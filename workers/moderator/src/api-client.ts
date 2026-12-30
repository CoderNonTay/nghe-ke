import {
  BUSINESS_RULES,
  type LeaseBatchResponse,
  LeaseBatchResponseSchema,
  type ModerationAiOutput,
  type ModerationCalibrationFlag,
  type SimilarityResponse,
  SimilarityResponseSchema,
  type SubmitWorkerResultResponse,
  SubmitWorkerResultResponseSchema,
} from "@nghe-ke/shared";

const DEFAULT_API_TIMEOUT_MS = 30_000;
const API_V1_SUFFIX = "/api/v1";
const WORKER_API_SUFFIX = "/internal/moderation-worker";
const DEFAULT_WORKER_API_PREFIX = `${API_V1_SUFFIX}${WORKER_API_SUFFIX}`;

export class WorkerApiError extends Error {
  constructor(
    readonly status: number,
    readonly endpoint: string,
    readonly detail: string,
  ) {
    super(`API kiểm duyệt nội bộ ${endpoint} trả lỗi HTTP ${status}: ${detail}`);
    this.name = "WorkerApiError";
  }
}

export interface WorkerApiClient {
  leaseBatch(params: { workerId: string; max?: number }): Promise<LeaseBatchResponse>;
  submitSimilarity(params: {
    jobId?: string;
    storyId: string;
    modelName?: string;
    embedding: number[];
  }): Promise<SimilarityResponse>;
  submitResult(params: {
    jobId: string;
    workerId: string;
    aiModel: string;
    scores: ModerationAiOutput;
    promptTokens?: number;
    tierFlags?: readonly ModerationCalibrationFlag[];
  }): Promise<SubmitWorkerResultResponse>;
}

export interface HttpWorkerApiClientOptions {
  apiBaseUrl: string;
  sharedSecret: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

/**
 * HTTP client gọi đúng 3 endpoint nội bộ ở `docs/06` mục 5.7 với header `X-Worker-Secret-Key`.
 */
export class HttpWorkerApiClient implements WorkerApiClient {
  private readonly endpointBaseUrl: string;
  private readonly sharedSecret: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(options: HttpWorkerApiClientOptions) {
    const normalizedBaseUrl = options.apiBaseUrl.replace(/\/+$/, "");
    this.endpointBaseUrl = normalizedBaseUrl.endsWith(API_V1_SUFFIX)
      ? `${normalizedBaseUrl}${WORKER_API_SUFFIX}`
      : `${normalizedBaseUrl}${DEFAULT_WORKER_API_PREFIX}`;
    this.sharedSecret = options.sharedSecret;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  private async postJson<T>(endpoint: string, payload: unknown, parse: (data: unknown) => T): Promise<T> {
    const url = `${this.endpointBaseUrl}${endpoint}`;
    const res = await this.fetchFn(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret-Key": this.sharedSecret,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new WorkerApiError(res.status, endpoint, detail);
    }

    const raw: unknown = await res.json();
    return parse(raw);
  }

  leaseBatch(params: { workerId: string; max?: number }): Promise<LeaseBatchResponse> {
    return this.postJson(
      "/lease-batch",
      {
        worker_id: params.workerId,
        max: params.max ?? BUSINESS_RULES.MODERATION_LEASE_BATCH,
      },
      (data) => LeaseBatchResponseSchema.parse(data),
    );
  }

  submitSimilarity(params: {
    jobId?: string;
    storyId: string;
    modelName?: string;
    embedding: number[];
  }): Promise<SimilarityResponse> {
    return this.postJson(
      "/similarity",
      {
        ...(params.jobId ? { job_id: params.jobId } : {}),
        story_id: params.storyId,
        model_name: params.modelName ?? "bge-m3",
        embedding: params.embedding,
      },
      (data) => SimilarityResponseSchema.parse(data),
    );
  }

  submitResult(params: {
    jobId: string;
    workerId: string;
    aiModel: string;
    scores: ModerationAiOutput;
    promptTokens?: number;
    tierFlags?: readonly ModerationCalibrationFlag[];
  }): Promise<SubmitWorkerResultResponse> {
    return this.postJson(
      "/submit-result",
      {
        job_id: params.jobId,
        worker_id: params.workerId,
        ai_model: params.aiModel,
        scores: params.scores,
        ...(params.promptTokens !== undefined ? { prompt_tokens: params.promptTokens } : {}),
        ...(params.tierFlags && params.tierFlags.length > 0 ? { tier_flags: [...params.tierFlags] } : {}),
      },
      (data) => SubmitWorkerResultResponseSchema.parse(data),
    );
  }
}
