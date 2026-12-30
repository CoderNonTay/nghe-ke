import { randomUUID } from "node:crypto";
import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  type LocationType,
  MODERATION_JSON_SCHEMA,
  type ModerationAiOutput,
  ModerationAiOutputSchema,
  type ModerationInputPayload,
  type ModerationMode,
  type OriginDeclaration,
  type StoryCategory,
  buildModerationMessages,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, FALLBACK_LLM_CLIENT, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { parsePendingRevision } from "../stories/story-write.service.js";
import {
  type AppliedModerationOutcome,
  ModerationDecisionService,
} from "./moderation-decision.service.js";

const FALLBACK_BATCH_LIMIT = 3;
const FALLBACK_REQUEST_TIMEOUT_MS = 60_000;
const FALLBACK_LEASE_MINUTES = 10; // 10 phút > 3 job × 60s = 3 phút, tránh hết lease giữa chừng
export const FALLBACK_MODERATION_INTERVAL_MS = 5 * 60 * 1000;

function isTestRuntime(): boolean {
  return process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
}

export interface FallbackLlmClient {
  isConfigured?(): boolean;
  score(input: ModerationInputPayload): Promise<{ aiModel: string; scores: ModerationAiOutput }>;
}

function enforceStrictJsonSchema(node: unknown): unknown {
  if (!node || typeof node !== "object" || Array.isArray(node)) return node;
  const obj = { ...(node as Record<string, unknown>) };
  if (obj.type === "object") {
    obj.additionalProperties = false;
    if (obj.properties && typeof obj.properties === "object" && !Array.isArray(obj.properties)) {
      const nextProps: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj.properties as Record<string, unknown>)) {
        nextProps[k] = enforceStrictJsonSchema(v);
      }
      obj.properties = nextProps;
    }
  }
  if (obj.items) {
    obj.items = enforceStrictJsonSchema(obj.items);
  }
  return obj;
}

/**
 * Client mặc định gọi endpoint tương thích OpenAI (`MODERATION_FALLBACK_BASE_URL`)
 * bằng cùng hàm `buildModerationMessages` và `MODERATION_JSON_SCHEMA` của `@nghe-ke/shared` (docs/15 S4-04).
 */
export class OpenAiCompatFallbackLlmClient implements FallbackLlmClient {
  isConfigured(): boolean {
    return Boolean(process.env.MODERATION_FALLBACK_BASE_URL?.trim() && process.env.MODERATION_FALLBACK_MODEL?.trim());
  }

  async score(input: ModerationInputPayload): Promise<{ aiModel: string; scores: ModerationAiOutput }> {
    const baseUrl = process.env.MODERATION_FALLBACK_BASE_URL?.trim();
    const model = process.env.MODERATION_FALLBACK_MODEL?.trim();
    if (!baseUrl || !model) {
      throw new Error("Thiếu MODERATION_FALLBACK_BASE_URL hoặc MODERATION_FALLBACK_MODEL cho đường dự phòng.");
    }
    const apiKey = process.env.MODERATION_FALLBACK_API_KEY?.trim();
    const cleanBase = baseUrl.replace(/\/+$/, "");
    const url = cleanBase.endsWith("/chat/completions") ? cleanBase : `${cleanBase}/chat/completions`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: buildModerationMessages(input),
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "ngheke_moderation",
            strict: true,
            schema: enforceStrictJsonSchema(MODERATION_JSON_SCHEMA),
          },
        },
      }),
      signal: AbortSignal.timeout(FALLBACK_REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Fallback LLM HTTP ${res.status}: ${(await res.text()).slice(0, 250)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null }; finish_reason?: string }>;
    };
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "length") {
      throw new Error("Fallback LLM trả về JSON bị cắt ngắn (finish_reason=length).");
    }
    const content = choice?.message?.content?.trim();
    if (!content) throw new Error("Fallback LLM trả về nội dung rỗng.");
    const scores = ModerationAiOutputSchema.parse(JSON.parse(content));
    return { aiModel: `fallback:${model}`, scores };
  }
}

/**
 * Tác vụ dự phòng cloud khi worker local tắt quá 30 phút (docs/15 S4-04 & TD-21).
 * - Kiểm tra cấu hình trước khi nhận khoán để không đốt `attempts` khi thiếu khóa/URL.
 * - Nhận khoán bằng `FOR UPDATE OF j SKIP LOCKED` kèm định danh lượt chạy `api-fallback:<runId>` và lease 10 phút > batch × timeout.
 * - Chỉ gửi payload an toàn (KHÔNG gửi author_id, username, SĐT hay tọa độ gốc).
 * - Chuyển điểm qua `ModerationDecisionService` (`isFallback = true`, `expectedLeasedBy`) nên LUÔN chạy `detectSensitiveTopics`,
 *   không bao giờ tự APPROVE khi chưa có embedding, và không bao giờ ghi đè quyết định duyệt tay của Admin.
 */
@Injectable()
export class FallbackModerationJob implements OnModuleInit, OnModuleDestroy {
  private readonly llmClient: FallbackLlmClient;
  private readonly clock: Clock;
  private readonly logger = new Logger(FallbackModerationJob.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight = false;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(ModerationDecisionService) private readonly decisionService: ModerationDecisionService,
    @Optional() @Inject(FALLBACK_LLM_CLIENT) llmClient?: FallbackLlmClient,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.llmClient = llmClient ?? new OpenAiCompatFallbackLlmClient();
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  onModuleInit(): void {
    if (isTestRuntime()) return;
    this.startScheduler();
  }

  onModuleDestroy(): void {
    this.stopScheduler();
  }

  startScheduler(intervalMs: number = FALLBACK_MODERATION_INTERVAL_MS): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.runScheduledOnce().catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Tác vụ FallbackModerationJob định kỳ gặp lỗi: ${msg}`);
      });
    }, intervalMs);
    this.timer.unref?.();
  }

  stopScheduler(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  isSchedulerRunning(): boolean {
    return this.timer !== null;
  }

  async runScheduledOnce(options?: {
    fallbackAfterMinutes?: number;
    mode?: ModerationMode;
  }): Promise<{ processed: AppliedModerationOutcome[]; failedJobIds: string[] } | null> {
    if (this.inFlight) return null;
    this.inFlight = true;
    try {
      return await this.runOnce(options);
    } finally {
      this.inFlight = false;
    }
  }

  async runOnce(options?: {
    fallbackAfterMinutes?: number;
    mode?: ModerationMode;
  }): Promise<{ processed: AppliedModerationOutcome[]; failedJobIds: string[] }> {
    if (this.llmClient.isConfigured && !this.llmClient.isConfigured()) {
      this.logger.warn("Bỏ qua lượt kiểm duyệt dự phòng vì chưa cấu hình MODERATION_FALLBACK_BASE_URL/MODEL.");
      return { processed: [], failedJobIds: [] };
    }

    const afterMinutes = options?.fallbackAfterMinutes ?? BUSINESS_RULES.MODERATION_FALLBACK_AFTER_MINUTES;
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - afterMinutes * 60 * 1000);
    const leaseUntil = new Date(now.getTime() + FALLBACK_LEASE_MINUTES * 60 * 1000);
    const leaseOwner = `api-fallback:${randomUUID().slice(0, 8)}`;

    const claimed = await this.db.query<{ id: string; attempts: number }>(
      `UPDATE moderation_jobs
          SET job_status = 'LEASED',
              leased_by = $1,
              lease_until = $2::timestamptz,
              attempts = attempts + 1
        WHERE id IN (
              SELECT j.id
                FROM moderation_jobs j
                JOIN stories s ON s.id = j.story_id
                JOIN story_bodies b ON b.story_id = s.id
               WHERE j.ai_scores_json IS NULL
                 AND j.human_final_verdict IS NULL
                 AND (
                       s.status = 'PENDING_MODERATION'
                    OR (s.status = 'PUBLISHED' AND b.pending_revision_json IS NOT NULL)
                 )
                 AND j.attempts < $6::int
                 AND j.created_at < $3::timestamptz
                 AND (j.job_status = 'QUEUED' OR (j.job_status = 'LEASED' AND j.lease_until < $4::timestamptz))
               ORDER BY j.created_at
               LIMIT $5::int
               FOR UPDATE OF j SKIP LOCKED
        )
       RETURNING id, attempts`,
      [
        leaseOwner,
        leaseUntil.toISOString(),
        cutoff.toISOString(),
        now.toISOString(),
        FALLBACK_BATCH_LIMIT,
        BUSINESS_RULES.MODERATION_MAX_ATTEMPTS,
      ],
    );

    const processed: AppliedModerationOutcome[] = [];
    const failedJobIds: string[] = [];

    for (const job of claimed.rows) {
      if (job.attempts > BUSINESS_RULES.MODERATION_MAX_ATTEMPTS) {
        const res = await this.db.query<{ id: string }>(
          `UPDATE moderation_jobs
              SET job_status = 'FAILED', leased_by = NULL, lease_until = NULL
            WHERE id = $1::uuid AND job_status = 'LEASED' AND leased_by = $2
           RETURNING id`,
          [job.id, leaseOwner],
        );
        if (res.rows.length > 0) failedJobIds.push(job.id);
        continue;
      }

      try {
        const payload = await this.loadSanitizedPayload(job.id);
        const { aiModel, scores } = await this.llmClient.score(payload);
        const outcome = await this.decisionService.applyModerationScores({
          jobId: job.id,
          aiModel,
          scores,
          maxSimilarity: null,
          mode: options?.mode,
          isFallback: true,
          expectedLeasedBy: leaseOwner,
          workerTierFlags: ["fallback_uncalibrated"],
        });
        processed.push(outcome);
      } catch (err) {
        // Chỉ ghi log có cấu trúc (jobId + thông điệp lỗi) — TUYỆT ĐỐI không log nội dung truyện hay tọa độ.
        const errMsg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Fallback moderation lỗi cho job=${job.id} (attempt=${job.attempts}): ${errMsg}`);
        if (err instanceof ConflictException) {
          continue;
        }
        const nextStatus = job.attempts >= BUSINESS_RULES.MODERATION_MAX_ATTEMPTS ? "FAILED" : "QUEUED";
        const reverted = await this.db.query<{ id: string }>(
          `UPDATE moderation_jobs
              SET job_status = $2::varchar, leased_by = NULL, lease_until = NULL
            WHERE id = $1::uuid AND job_status = 'LEASED' AND leased_by = $3
           RETURNING id`,
          [job.id, nextStatus, leaseOwner],
        );
        if (nextStatus === "FAILED" && reverted.rows.length > 0) failedJobIds.push(job.id);
      }
    }

    return { processed, failedJobIds };
  }

  private async loadSanitizedPayload(jobId: string): Promise<ModerationInputPayload> {
    const res = await this.db.query<{
      story_id: string;
      story_status: string;
      province_name: string;
      ward_display_name: string;
      location_type: LocationType;
      origin_declaration: OriginDeclaration;
      category: StoryCategory;
      source_note: string | null;
      title: string;
      full_body_content: string;
      pending_revision_json: unknown;
      editor_telemetry: Record<string, unknown> | null;
    }>(
      `SELECT s.id AS story_id,
              s.status AS story_status,
              p.name AS province_name,
              s.ward_display_name,
              s.location_type,
              s.origin_declaration,
              s.category,
              s.source_note,
              s.title,
              b.full_body_content,
              b.pending_revision_json,
              lp.editor_telemetry
         FROM moderation_jobs j
         JOIN stories s ON s.id = j.story_id
         JOIN provinces p ON p.code = s.province_code
         JOIN story_bodies b ON b.story_id = s.id
         JOIN story_locations_private lp ON lp.story_id = s.id
        WHERE j.id = $1::uuid
        LIMIT 1`,
      [jobId],
    );
    const row = res.rows[0];
    if (!row) throw new Error(`Không tìm thấy dữ liệu truyện cho việc kiểm duyệt ${jobId}.`);

    const pending =
      row.story_status === "PUBLISHED" ? parsePendingRevision(row.pending_revision_json) : null;

    const burstRes = await this.db.query<{ posts_24h: number; provinces_24h: number }>(
      `SELECT count(*)::int AS posts_24h, count(DISTINCT s2.province_code)::int AS provinces_24h
         FROM stories s0
         JOIN stories s2
           ON s2.author_id = s0.author_id
          AND s2.created_at >= s0.created_at - INTERVAL '24 hours'
          AND s2.created_at <= s0.created_at
        WHERE s0.id = $1::uuid`,
      [row.story_id],
    );

    const pasteRatio = Number(row.editor_telemetry?.paste_ratio ?? 0);
    const composeSeconds = Number(row.editor_telemetry?.compose_seconds ?? 0);

    // Tuyệt đối chỉ trích các trường cho phép trong docs/11 mục 3.4 — KHÔNG trả author_id, username, SĐT, tọa độ gốc.
    return {
      provinceName: row.province_name,
      wardDisplayName: pending?.ward_display_name ?? row.ward_display_name,
      locationType: row.location_type,
      originDeclaration: pending?.origin_declaration ?? row.origin_declaration,
      category: pending?.category ?? row.category,
      sourceNote: pending ? pending.source_note : row.source_note,
      pasteRatio,
      composeMinutes: Math.max(0, Math.round(composeSeconds / 60)),
      posts24h: Math.max(1, burstRes.rows[0]?.posts_24h ?? 0),
      provinces24h: Math.max(1, burstRes.rows[0]?.provinces_24h ?? 0),
      maxSimilarity: 0,
      title: pending?.title ?? row.title,
      fullBodyContent: pending?.body_content ?? row.full_body_content,
    };
  }
}
