import { createHash, timingSafeEqual } from "node:crypto";
import { ConflictException, Inject, Injectable, Logger, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  type BackfillEmbeddingCandidate,
  BackfillEmbeddingCandidateSchema,
  BUSINESS_RULES,
  LeaseBatchBodySchema,
  type LeaseBatchResponse,
  LeaseBatchResponseSchema,
  type LeasedModerationJob,
  LeasedModerationJobSchema,
  type LocationType,
  type OriginDeclaration,
  SimilarityBodySchema,
  type SimilarityResponse,
  SimilarityResponseSchema,
  type StoryCategory,
  SubmitWorkerResultBodySchema,
  type SubmitWorkerResultResponse,
  SubmitWorkerResultResponseSchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, type HttpRequestLike, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { parsePendingRevision } from "../stories/story-write.service.js";
import {
  type CommittedModerationDecision,
  ModerationDecisionService,
} from "./moderation-decision.service.js";

const WORKER_RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_WORKER_RATE_LIMIT_PER_MINUTE = 120;
const DEFAULT_BACKFILL_BATCH_LIMIT = 5;
const MIN_PRODUCTION_WORKER_SECRET_LENGTH = 32;
const BACKFILL_COOLDOWN_TTL_MS = 5 * 60 * 1000;
const BACKFILL_COOLDOWN_MAX_ENTRIES = 10_000;

export interface WorkerInternalConfig {
  /** Khóa bí mật chia sẻ; bỏ trống sẽ đọc từ `process.env.WORKER_SHARED_SECRET`. */
  sharedSecret?: string | (() => string | undefined);
  /** Giới hạn tần suất nhóm `worker` (mặc định 120 lần/phút theo docs/15 mục 2.4). */
  rateLimitPerMinute?: number;
  /** Số bài tối đa trả kèm để bù embedding mỗi lượt `lease-batch` (mặc định 5). */
  backfillBatchLimit?: number;
}

export const WORKER_INTERNAL_CONFIG = Symbol("WORKER_INTERNAL_CONFIG");

/**
 * So sánh khóa bí mật theo thời gian hằng bằng SHA-256 + `timingSafeEqual`:
 * không bao giờ ném lỗi độ dài hay làm lộ độ dài khóa thật.
 */
export function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const providedHash = createHash("sha256").update(provided, "utf8").digest();
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedHash, expectedHash);
}

function clampUnitInterval(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function extractTelemetryNumbers(raw: Record<string, unknown> | null): {
  pasteRatio: number;
  composeMinutes: number;
} {
  const pasteRaw = Number(raw?.paste_ratio ?? 0);
  const pasteRatio = clampUnitInterval(pasteRaw);

  let composeMinutes = 0;
  if (raw && raw.compose_seconds !== undefined && raw.compose_seconds !== null) {
    const seconds = Number(raw.compose_seconds);
    composeMinutes = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds / 60)) : 0;
  } else if (raw && raw.compose_minutes !== undefined && raw.compose_minutes !== null) {
    const minutes = Number(raw.compose_minutes);
    composeMinutes = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  }

  return { pasteRatio, composeMinutes };
}

/**
 * Service nội bộ cho Pull-Worker kiểm duyệt (docs/06 mục 4.4 & 5.7, docs/15 S4-04).
 * Nằm trong `modules/moderation/` (đã được whitelist đọc `story_bodies` & `story_locations_private`):
 * - CHỈ đọc `editor_telemetry` từ `story_locations_private`, TUYỆT ĐỐI KHÔNG đọc `raw_submitted_geog`.
 * - Mọi phản hồi đi qua schema Zod không chứa định danh tác giả hay tọa độ gốc.
 * - Mọi quyết định cuối đi qua `ModerationDecisionService` (server-side bảng 3.2).
 */
@Injectable()
export class WorkerInternalService {
  private readonly clock: Clock;
  private readonly logger = new Logger(WorkerInternalService.name);
  private readonly requestTimestampsMs: number[] = [];
  private readonly backfillCooldownMap = new Map<string, number>();
  private readonly rateLimitPerMinute: number;
  private readonly backfillBatchLimit: number;
  private lastWorkerSeenAt: Date | null = null;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(ModerationDecisionService) private readonly decisionService: ModerationDecisionService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(WORKER_INTERNAL_CONFIG) private readonly config?: WorkerInternalConfig,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
    this.rateLimitPerMinute = Math.max(
      1,
      Math.trunc(config?.rateLimitPerMinute ?? DEFAULT_WORKER_RATE_LIMIT_PER_MINUTE),
    );
    this.backfillBatchLimit = Math.max(
      0,
      Math.trunc(config?.backfillBatchLimit ?? DEFAULT_BACKFILL_BATCH_LIMIT),
    );
  }

  private resolveConfiguredSecret(): string {
    if (this.config?.sharedSecret !== undefined) {
      const value =
        typeof this.config.sharedSecret === "function"
          ? this.config.sharedSecret()
          : this.config.sharedSecret;
      return value ?? "";
    }
    return process.env.WORKER_SHARED_SECRET ?? "";
  }

  /**
   * Xác thực header `X-Worker-Secret-Key` TRƯỚC rồi mới áp giới hạn 120 lần/phút (chống DoS cạn quota bằng request sai khóa).
   * Fail-closed: khóa trống hoặc dưới 32 ký tự ngoài môi trường test luôn trả 401 UNAUTHENTICATED.
   * Thống nhất `.trim()` ở cả khóa cấu hình lẫn header gửi lên; chỉ cập nhật `lastWorkerSeenAt` sau khi qua cả hai bước.
   */
  authenticateAndRateLimit(req: HttpRequestLike): void {
    const expectedSecret = this.resolveConfiguredSecret().trim();
    if (expectedSecret.length === 0) {
      throw new AppError("UNAUTHENTICATED", "Khóa xác thực worker chưa được cấu hình.");
    }
    const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
    if (!isTestEnv && expectedSecret.length < MIN_PRODUCTION_WORKER_SECRET_LENGTH) {
      throw new AppError(
        "UNAUTHENTICATED",
        `Khóa xác thực worker phải dài ít nhất ${MIN_PRODUCTION_WORKER_SECRET_LENGTH} ký tự.`,
      );
    }

    const rawHeader = req.headers["x-worker-secret-key"];
    const providedSecret = typeof rawHeader === "string" ? rawHeader.trim() : "";
    if (providedSecret.length === 0) {
      throw new AppError("UNAUTHENTICATED", "Thiếu hoặc sai định dạng header X-Worker-Secret-Key.");
    }

    if (!timingSafeSecretEquals(providedSecret, expectedSecret)) {
      throw new AppError("UNAUTHENTICATED", "Khóa xác thực worker không hợp lệ.");
    }

    const now = this.clock.now();
    const nowMs = now.getTime();
    const windowStartMs = nowMs - WORKER_RATE_LIMIT_WINDOW_MS;
    while (this.requestTimestampsMs.length > 0 && (this.requestTimestampsMs[0] ?? 0) <= windowStartMs) {
      this.requestTimestampsMs.shift();
    }
    if (this.requestTimestampsMs.length >= this.rateLimitPerMinute) {
      throw new AppError("RATE_LIMITED", "Worker vượt quá giới hạn tần suất cho phép.");
    }
    this.requestTimestampsMs.push(nowMs);
    this.lastWorkerSeenAt = now;
  }

  getLastWorkerSeenAt(): Date | null {
    return this.lastWorkerSeenAt;
  }

  /** Số phút kể từ lần cuối worker xác thực thành công (dùng cho `GET /health`). */
  getWorkerLastSeenMinutes(referenceNow: Date = this.clock.now()): number | null {
    if (!this.lastWorkerSeenAt) return null;
    const elapsedMs = referenceNow.getTime() - this.lastWorkerSeenAt.getTime();
    return Math.max(0, Math.floor(elapsedMs / 60_000));
  }

  resetRateLimit(): void {
    this.requestTimestampsMs.length = 0;
  }

  resetBackfillCooldown(): void {
    this.backfillCooldownMap.clear();
  }

  private pruneAndCollectBackfillCooldownIds(nowMs: number): string[] {
    const activeIds: string[] = [];
    for (const [storyId, expiresAtMs] of this.backfillCooldownMap) {
      if (expiresAtMs <= nowMs) {
        this.backfillCooldownMap.delete(storyId);
      } else {
        activeIds.push(storyId);
      }
    }
    return activeIds;
  }

  private markBackfillCooldown(storyId: string, nowMs: number): void {
    const key = storyId.toLowerCase();
    if (this.backfillCooldownMap.size >= BACKFILL_COOLDOWN_MAX_ENTRIES && !this.backfillCooldownMap.has(key)) {
      const oldestKey = this.backfillCooldownMap.keys().next().value;
      if (oldestKey !== undefined) {
        this.backfillCooldownMap.delete(oldestKey);
      }
    }
    this.backfillCooldownMap.set(key, nowMs + BACKFILL_COOLDOWN_TTL_MS);
  }

  async leaseBatch(rawBody: unknown): Promise<LeaseBatchResponse> {
    const body = LeaseBatchBodySchema.parse(rawBody);
    const now = this.clock.now();
    const nowIso = now.toISOString();
    const leaseUntilIso = new Date(
      now.getTime() + BUSINESS_RULES.MODERATION_LEASE_MINUTES * 60 * 1000,
    ).toISOString();

    return this.db.transaction(async (tx) => {
      // 1. Thu dọn các việc đã chạm trần MODERATION_MAX_ATTEMPTS (3) và hết lease → FAILED để đưa thẳng vào hàng duyệt tay.
      await tx.query(
        `UPDATE moderation_jobs
            SET job_status = 'FAILED',
                leased_by = NULL,
                lease_until = NULL
          WHERE attempts >= $1::int
            AND (
                  job_status = 'QUEUED'
               OR (job_status = 'LEASED' AND lease_until < $2::timestamptz)
            )`,
        [BUSINESS_RULES.MODERATION_MAX_ATTEMPTS, nowIso],
      );

      // 2. Nhận khoán nguyên tử bằng FOR UPDATE SKIP LOCKED (docs/06a A6 & docs/15 S4-04).
      const claimed = await tx.query<{ id: string; story_id: string; attempts: number }>(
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
                 WHERE j.attempts < $3::int
                   AND j.human_final_verdict IS NULL
                   AND (
                         s.status = 'PENDING_MODERATION'
                      OR (s.status = 'PUBLISHED' AND b.pending_revision_json IS NOT NULL)
                   )
                   AND (
                         j.job_status = 'QUEUED'
                      OR (j.job_status = 'LEASED' AND j.lease_until < $4::timestamptz)
                   )
                 ORDER BY j.created_at ASC
                 LIMIT $5::int
                 FOR UPDATE OF j SKIP LOCKED
          )
         RETURNING id, story_id, attempts`,
        [
          body.worker_id,
          leaseUntilIso,
          BUSINESS_RULES.MODERATION_MAX_ATTEMPTS,
          nowIso,
          body.max,
        ],
      );

      const jobs: LeasedModerationJob[] = [];
      if (claimed.rows.length > 0) {
        const claimedJobIds = claimed.rows.map((r) => r.id);
        // TUYỆT ĐỐI KHÔNG chọn author_id, username, display_name, SĐT hay raw_submitted_geog.
        const detailRes = await tx.query<{
          job_id: string;
          story_id: string;
          story_status: string;
          attempts: number;
          title: string;
          body: string;
          pending_revision_json: unknown;
          word_count: number;
          province_name: string;
          ward_display_name: string;
          location_type: LocationType;
          origin_declaration: OriginDeclaration;
          category: StoryCategory;
          source_note: string | null;
          editor_telemetry: Record<string, unknown> | null;
          posts_24h: number;
          provinces_24h: number;
        }>(
          `SELECT j.id AS job_id,
                  j.story_id,
                  s.status AS story_status,
                  j.attempts,
                  s.title,
                  b.full_body_content AS body,
                  b.pending_revision_json,
                  s.word_count,
                  p.name AS province_name,
                  s.ward_display_name,
                  s.location_type,
                  s.origin_declaration,
                  s.category,
                  s.source_note,
                  lp.editor_telemetry,
                  COALESCE(burst.posts_24h, 1)::int AS posts_24h,
                  COALESCE(burst.provinces_24h, 1)::int AS provinces_24h
             FROM moderation_jobs j
             JOIN stories s ON s.id = j.story_id
             JOIN provinces p ON p.code = s.province_code
             JOIN story_bodies b ON b.story_id = s.id
             LEFT JOIN story_locations_private lp ON lp.story_id = s.id
             LEFT JOIN LATERAL (
               SELECT count(*)::int AS posts_24h,
                      count(DISTINCT s2.province_code)::int AS provinces_24h
                 FROM stories s2
                WHERE s2.author_id = s.author_id
                  AND s2.created_at >= s.created_at - INTERVAL '24 hours'
                  AND s2.created_at <= s.created_at
             ) burst ON true
            WHERE j.id = ANY($1::uuid[])
            ORDER BY j.created_at ASC`,
          [claimedJobIds],
        );

        for (const row of detailRes.rows) {
          const { pasteRatio, composeMinutes } = extractTelemetryNumbers(row.editor_telemetry);
          const pending =
            row.story_status === "PUBLISHED" ? parsePendingRevision(row.pending_revision_json) : null;
          jobs.push(
            LeasedModerationJobSchema.parse({
              job_id: row.job_id,
              story_id: row.story_id,
              attempts: row.attempts,
              input: {
                title: pending?.title ?? row.title,
                body: pending?.body_content ?? row.body,
                word_count: pending?.word_count ?? row.word_count,
                province_name: row.province_name,
                ward_display_name: pending?.ward_display_name ?? row.ward_display_name,
                location_type: row.location_type,
                origin_declaration: pending?.origin_declaration ?? row.origin_declaration,
                category: pending?.category ?? row.category,
                source_note: pending ? pending.source_note : row.source_note,
                telemetry: {
                  paste_ratio: pasteRatio,
                  compose_minutes: composeMinutes,
                  posts_24h: Math.max(1, row.posts_24h),
                  provinces_24h: Math.max(1, row.provinces_24h),
                },
              },
            }),
          );
        }
      }

      // 3. Trả kèm tối đa `backfillBatchLimit` bài PUBLISHED/PENDING_MODERATION chưa có vector embedding
      //    (chẳng hạn bài đã đi đường dự phòng cloud), loại trừ bài đang có job QUEUED/LEASED và bài đang trong cooldown 5 phút.
      const backfillEmbeddings: BackfillEmbeddingCandidate[] = [];
      if (this.backfillBatchLimit > 0) {
        const nowMs = now.getTime();
        const cooledDownStoryIds = this.pruneAndCollectBackfillCooldownIds(nowMs);
        const backfillRes = await tx.query<{
          story_id: string;
          title: string;
          body: string;
        }>(
          `SELECT s.id AS story_id,
                  s.title,
                  b.full_body_content AS body
             FROM stories s
             JOIN story_bodies b ON b.story_id = s.id
             LEFT JOIN story_embeddings e ON e.story_id = s.id
            WHERE e.story_id IS NULL
              AND s.status IN ('PUBLISHED', 'PENDING_MODERATION')
              AND NOT (s.id = ANY($2::uuid[]))
              AND NOT EXISTS (
                SELECT 1
                  FROM moderation_jobs j
                 WHERE j.story_id = s.id
                   AND j.job_status IN ('QUEUED', 'LEASED')
              )
            ORDER BY s.created_at ASC
            LIMIT $1::int`,
          [this.backfillBatchLimit, cooledDownStoryIds],
        );

        for (const row of backfillRes.rows) {
          this.markBackfillCooldown(row.story_id, nowMs);
          backfillEmbeddings.push(
            BackfillEmbeddingCandidateSchema.parse({
              story_id: row.story_id,
              title: row.title,
              body: row.body,
            }),
          );
        }
      }

      return LeaseBatchResponseSchema.parse({
        jobs,
        backfill_embeddings: backfillEmbeddings,
      });
    });
  }

  async recordSimilarity(rawBody: unknown): Promise<SimilarityResponse> {
    const body = SimilarityBodySchema.parse(rawBody);
    const vectorLiteral = `[${body.embedding.join(",")}]`;

    return this.db.transaction(async (tx) => {
      const storyRes = await tx.query<{ id: string; author_id: string }>(
        `SELECT id, author_id FROM stories WHERE id = $1::uuid LIMIT 1`,
        [body.story_id],
      );
      const story = storyRes.rows[0];
      if (!story) {
        throw new AppError("NOT_FOUND", "Không tìm thấy truyện cần lưu vector tương đồng.");
      }

      await tx.query(
        `INSERT INTO story_embeddings (story_id, model_name, embedding)
         VALUES ($1::uuid, $2, $3::vector)
         ON CONFLICT (story_id)
         DO UPDATE SET model_name = EXCLUDED.model_name,
                       embedding = EXCLUDED.embedding`,
        [story.id, body.model_name, vectorLiteral],
      );

      // Truy vấn docs/06 mục 4.4: CHỈ so sánh với truyện của TÁC GIẢ KHÁC ở trạng thái PUBLISHED / PENDING_MODERATION.
      const simRes = await tx.query<{ story_id: string; similarity: number }>(
        `SELECT e.story_id,
                (1 - (e.embedding <=> $1::vector))::float8 AS similarity
           FROM story_embeddings e
           JOIN stories s ON s.id = e.story_id
          WHERE s.author_id <> $2::uuid
            AND s.status IN ('PUBLISHED', 'PENDING_MODERATION')
            AND e.story_id <> $3::uuid
          ORDER BY e.embedding <=> $1::vector ASC
          LIMIT 3`,
        [vectorLiteral, story.author_id, story.id],
      );

      const top = simRes.rows.map((row) => ({
        story_id: row.story_id,
        similarity: clampUnitInterval(Number(row.similarity)),
      }));
      const maxSimilarity = top.reduce((max, item) => Math.max(max, item.similarity), 0);

      if (body.job_id) {
        await tx.query(
          `UPDATE moderation_jobs
              SET max_similarity = $3::real
            WHERE id = $1::uuid
              AND story_id = $2::uuid
              AND (
                job_status IN ('LEASED', 'QUEUED')
                OR (job_status = 'SCORED' AND max_similarity IS NULL)
              )`,
          [body.job_id, story.id, maxSimilarity],
        );
      } else {
        await tx.query(
          `UPDATE moderation_jobs
              SET max_similarity = $2::real
            WHERE story_id = $1::uuid
              AND job_status = 'SCORED'
              AND max_similarity IS NULL`,
          [story.id, maxSimilarity],
        );
      }

      this.backfillCooldownMap.delete(story.id.toLowerCase());

      return SimilarityResponseSchema.parse({
        max_similarity: maxSimilarity,
        top,
      });
    });
  }

  async submitResult(rawBody: unknown): Promise<SubmitWorkerResultResponse> {
    const body = SubmitWorkerResultBodySchema.parse(rawBody);
    const now = this.clock.now();

    const applyInSingleTransaction = async (
      tx: SqlExecutor,
    ): Promise<{
      jobId: string;
      storyId: string;
      maxSimilarity: number | null;
      committed?: CommittedModerationDecision;
    }> => {
      const res = await tx.query<{
        job_id: string;
        story_id: string;
        job_status: string;
        leased_by: string | null;
        lease_until: string | Date | null;
        max_similarity: number | null;
        human_final_verdict: string | null;
        story_status: string;
        has_pending_revision: boolean;
      }>(
        `SELECT j.id AS job_id,
                j.story_id,
                j.job_status,
                j.leased_by,
                j.lease_until,
                j.max_similarity,
                j.human_final_verdict,
                s.status AS story_status,
                (b.pending_revision_json IS NOT NULL) AS has_pending_revision
           FROM moderation_jobs j
           JOIN stories s ON s.id = j.story_id
           JOIN story_bodies b ON b.story_id = s.id
          WHERE j.id = $1::uuid
          FOR UPDATE OF j, s`,
        [body.job_id],
      );
      const row = res.rows[0];
      if (!row) {
        throw new AppError("NOT_FOUND", "Không tìm thấy việc kiểm duyệt.");
      }

      const leaseUntilMs = row.lease_until ? new Date(row.lease_until).getTime() : Number.NaN;
      const leaseExpired = !Number.isFinite(leaseUntilMs) || leaseUntilMs < now.getTime();
      const isModeratableStory =
        row.story_status === "PENDING_MODERATION" ||
        (row.story_status === "PUBLISHED" && row.has_pending_revision);
      if (
        row.job_status !== "LEASED" ||
        row.leased_by !== body.worker_id ||
        leaseExpired ||
        row.human_final_verdict !== null ||
        !isModeratableStory
      ) {
        throw new ConflictException(
          "Quyền nhận khoán việc kiểm duyệt đã hết hạn, thuộc về worker khác hoặc đã được xử lý.",
        );
      }

      const maxSimilarity =
        row.max_similarity === null || row.max_similarity === undefined
          ? null
          : clampUnitInterval(Number(row.max_similarity));

      // Khi dùng ModerationDecisionService thật, tái sử dụng ngay transaction `tx` đang khóa dòng (tránh deadlock & TOCTOU),
      // rồi kích hoạt `notifyPublishedAfterCommit` SAU KHI transaction commit để giữ nguyên `mapRefresh` & `webRevalidate`.
      if (this.decisionService instanceof ModerationDecisionService) {
        const committed = await this.decisionService.applyModerationScoresInTx(tx, {
          jobId: row.job_id,
          aiModel: body.ai_model,
          scores: body.scores,
          maxSimilarity,
          isFallback: false,
          expectedLeasedBy: body.worker_id,
          workerTierFlags: body.tier_flags,
        });
        return { jobId: row.job_id, storyId: row.story_id, maxSimilarity, committed };
      }

      return { jobId: row.job_id, storyId: row.story_id, maxSimilarity };
    };

    const txResult = await this.db.transaction(applyInSingleTransaction);
    if (txResult.committed && this.decisionService instanceof ModerationDecisionService) {
      this.decisionService.notifyPublishedAfterCommit(txResult.committed);
    }
    const outcome =
      txResult.committed?.outcome ??
      (await this.decisionService.applyModerationScores({
        jobId: txResult.jobId,
        aiModel: body.ai_model,
        scores: body.scores,
        maxSimilarity: txResult.maxSimilarity,
        isFallback: false,
        expectedLeasedBy: body.worker_id,
        workerTierFlags: body.tier_flags,
      }));

    if (body.prompt_tokens !== undefined) {
      this.logger.log(
        `Worker ${body.worker_id} đã nộp điểm job=${outcome.jobId} model=${body.ai_model} prompt_tokens=${body.prompt_tokens} decision=${outcome.decision}`,
      );
    }

    return SubmitWorkerResultResponseSchema.parse({
      job_id: outcome.jobId,
      story_id: outcome.storyId,
      decision: outcome.decision,
      story_status: outcome.storyStatus,
    });
  }
}
