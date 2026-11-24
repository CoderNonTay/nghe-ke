import { ConflictException, Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  checkTier1HardRules,
  detectSensitiveTopics,
  type HardRuleIssue,
  type LocationType,
  type ModerationAiOutput,
  type SensitiveTopicFlag,
} from "@nghe-ke/shared";
import { z } from "zod";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { MapRefreshScheduler } from "../geo/map-refresh.scheduler.js";
import { PushService } from "../notifications/push.service.js";
import { PioneerService } from "../quests/pioneer.service.js";
import { composeModerationBody, type StoredTierFlags } from "../stories/story-write.service.js";

export const AdminDecisionBodySchema = z.object({
  verdict: z.enum(["APPROVE", "REVISE", "REJECT"]),
  reason_code: z.string().trim().max(8).optional(),
  note: z.string().trim().max(1000).optional(),
  adjusted_radius_m: z
    .number()
    .int()
    .min(BUSINESS_RULES.FUZZY_RADIUS_MIN_M)
    .max(BUSINESS_RULES.FUZZY_RADIUS_MAX_M)
    .optional(),
});
export type AdminDecisionBody = z.infer<typeof AdminDecisionBodySchema>;

export const AdminQueueStatusSchema = z.enum(["QUEUED", "LEASED", "SCORED", "FAILED"]);
export type AdminQueueStatus = z.infer<typeof AdminQueueStatusSchema>;

export interface AdminQueueSummary {
  job_id: string;
  story_id: string;
  job_status: string;
  title: string;
  province_name: string;
  ward_display_name: string;
  location_type: LocationType;
  origin_declaration: string;
  category: string;
  word_count: number;
  ai_model: string | null;
  ai_verdict: string | null;
  system_decision: string | null;
  max_similarity: number | null;
  tier_flags: StoredTierFlags;
  created_at: string;
}

export interface AdminJobDetail extends AdminQueueSummary {
  full_body_content: string;
  source_note: string | null;
  place_label: string;
  ai_scores: ModerationAiOutput | null;
  raw_location: { lat: number; lng: number } | null;
  display_location: { lat: number; lng: number; unlock_radius_m: number };
  similar_stories: Array<{ story_id: string; title: string; similarity: number }>;
}

function hasCompleteStoredFlags(stored: unknown): stored is StoredTierFlags {
  if (!stored || typeof stored !== "object") return false;
  const obj = stored as Partial<StoredTierFlags>;
  return Array.isArray(obj.tier1_issues) && Array.isArray(obj.sensitive_topics);
}

function normalizeTierFlags(
  stored: unknown,
  fallbackText?: { title: string; body: string; locationType: LocationType },
): StoredTierFlags {
  const obj = (stored && typeof stored === "object" ? stored : {}) as Partial<StoredTierFlags>;
  const tier1Issues: HardRuleIssue[] = Array.isArray(obj.tier1_issues)
    ? obj.tier1_issues
    : fallbackText
      ? checkTier1HardRules(fallbackText)
      : [];
  const sensitiveTopics: SensitiveTopicFlag[] = Array.isArray(obj.sensitive_topics)
    ? obj.sensitive_topics
    : fallbackText
      ? detectSensitiveTopics({ title: fallbackText.title, body: fallbackText.body })
      : [];
  const behavior = obj.behavior_flags ?? {
    high_paste: false,
    posts_24h: 1,
    provinces_24h: 1,
    multi_province_burst: false,
  };
  return {
    tier1_issues: tier1Issues,
    sensitive_topics: sensitiveTopics,
    behavior_flags: behavior,
  };
}

/**
 * Service hàng duyệt cho Web Admin (docs/15 S4-06 & TD-22).
 * Nằm trong `modules/moderation/` (nơi được phép đọc `story_bodies` & `story_locations_private`).
 */
@Injectable()
export class AdminReviewService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(PioneerService) private readonly pioneerService?: PioneerService,
    @Optional() @Inject(PushService) private readonly pushService?: PushService,
    @Optional() @Inject(MapRefreshScheduler) private readonly mapRefresh?: MapRefreshScheduler,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async listQueue(options?: {
    status?: AdminQueueStatus;
    limit?: number;
    offset?: number;
  }): Promise<AdminQueueSummary[]> {
    const limit = Math.min(100, Math.max(1, Math.trunc(options?.limit ?? 50)));
    const offset = Math.min(100_000, Math.max(0, Math.trunc(options?.offset ?? 0)));
    const statusFilter = options?.status ?? null;

    // Không JOIN `story_bodies` vô điều kiện ở màn hình danh sách (nguyên tắc đặc quyền tối thiểu).
    const res = await this.db.query<{
      job_id: string;
      story_id: string;
      job_status: string;
      title: string;
      place_label: string;
      source_note: string | null;
      province_name: string;
      ward_display_name: string;
      location_type: LocationType;
      origin_declaration: string;
      category: string;
      word_count: number;
      ai_model: string | null;
      ai_verdict: string | null;
      system_decision: string | null;
      max_similarity: number | null;
      tier_flags: unknown;
      created_at: string | Date;
    }>(
      `SELECT j.id AS job_id,
              s.id AS story_id,
              j.job_status,
              s.title,
              s.place_label,
              s.source_note,
              p.name AS province_name,
              s.ward_display_name,
              s.location_type,
              s.origin_declaration,
              s.category,
              s.word_count,
              j.ai_model,
              j.ai_verdict,
              j.system_decision,
              j.max_similarity,
              j.tier_flags,
              j.created_at
         FROM moderation_jobs j
         JOIN stories s ON s.id = j.story_id
         JOIN provinces p ON p.code = s.province_code
        WHERE j.job_status IN ('QUEUED', 'LEASED', 'SCORED', 'FAILED')
          AND s.status = 'PENDING_MODERATION'
          AND ($1::varchar IS NULL OR j.job_status = $1::varchar)
        ORDER BY CASE j.job_status
                   WHEN 'SCORED' THEN 0
                   WHEN 'QUEUED' THEN 1
                   WHEN 'LEASED' THEN 2
                   ELSE 3
                 END ASC,
                 j.created_at ASC
        LIMIT $2::int
       OFFSET $3::int`,
      [statusFilter, limit, offset],
    );

    const missingStoryIds = res.rows.filter((r) => !hasCompleteStoredFlags(r.tier_flags)).map((r) => r.story_id);
    const bodyByStoryId = new Map<string, string>();
    if (missingStoryIds.length > 0) {
      const bodies = await this.db.query<{ story_id: string; full_body_content: string }>(
        `SELECT story_id, full_body_content FROM story_bodies WHERE story_id = ANY($1::uuid[])`,
        [missingStoryIds],
      );
      for (const row of bodies.rows) {
        bodyByStoryId.set(row.story_id, row.full_body_content);
      }
    }

    return res.rows.map((r) => {
      const fallbackBody = bodyByStoryId.get(r.story_id);
      return {
        job_id: r.job_id,
        story_id: r.story_id,
        job_status: r.job_status,
        title: r.title,
        province_name: r.province_name,
        ward_display_name: r.ward_display_name,
        location_type: r.location_type,
        origin_declaration: r.origin_declaration,
        category: r.category,
        word_count: r.word_count,
        ai_model: r.ai_model,
        ai_verdict: r.ai_verdict,
        system_decision: r.system_decision,
        max_similarity: r.max_similarity,
        tier_flags: normalizeTierFlags(
          r.tier_flags,
          fallbackBody !== undefined
            ? {
                title: r.title,
                body: composeModerationBody(fallbackBody, r.place_label, r.source_note, r.ward_display_name),
                locationType: r.location_type,
              }
            : undefined,
        ),
        created_at: new Date(r.created_at).toISOString(),
      };
    });
  }

  async getJobDetail(params: {
    jobId: string;
    actorId: string;
    actorRole: "MODERATOR" | "ADMIN";
  }): Promise<AdminJobDetail> {
    const now = this.clock.now();
    const res = await this.db.query<{
      job_id: string;
      story_id: string;
      story_status: string;
      author_id: string;
      job_status: string;
      title: string;
      province_name: string;
      ward_display_name: string;
      place_label: string;
      location_type: LocationType;
      origin_declaration: string;
      category: string;
      source_note: string | null;
      word_count: number;
      ai_model: string | null;
      ai_verdict: string | null;
      system_decision: string | null;
      max_similarity: number | null;
      ai_scores_json: ModerationAiOutput | null;
      tier_flags: unknown;
      full_body_content: string;
      raw_lat: number;
      raw_lng: number;
      display_lat: number;
      display_lng: number;
      unlock_radius_m: number;
      created_at: string | Date;
    }>(
      `SELECT j.id AS job_id,
              s.id AS story_id,
              s.status AS story_status,
              s.author_id,
              j.job_status,
              s.title,
              p.name AS province_name,
              s.ward_display_name,
              s.place_label,
              s.location_type,
              s.origin_declaration,
              s.category,
              s.source_note,
              s.word_count,
              j.ai_model,
              j.ai_verdict,
              j.system_decision,
              j.max_similarity,
              j.ai_scores_json,
              j.tier_flags,
              b.full_body_content,
              ST_Y(lp.raw_submitted_geog::geometry) AS raw_lat,
              ST_X(lp.raw_submitted_geog::geometry) AS raw_lng,
              ST_Y(s.display_geog::geometry) AS display_lat,
              ST_X(s.display_geog::geometry) AS display_lng,
              s.unlock_radius_m,
              j.created_at
         FROM moderation_jobs j
         JOIN stories s ON s.id = j.story_id
         JOIN provinces p ON p.code = s.province_code
         JOIN story_bodies b ON b.story_id = s.id
         JOIN story_locations_private lp ON lp.story_id = s.id
        WHERE j.id = $1::uuid
        LIMIT 1`,
      [params.jobId],
    );
    const r = res.rows[0];
    if (!r) {
      throw new AppError("NOT_FOUND", "Không tìm thấy việc kiểm duyệt.");
    }

    // Chỉ trả tọa độ gốc khi việc đang chờ duyệt trên truyện còn PENDING_MODERATION (hoặc quyền ADMIN) và LUÔN ghi audit log.
    const canViewRawLocation =
      (r.job_status !== "DONE" && r.story_status === "PENDING_MODERATION") || params.actorRole === "ADMIN";
    const rawLocation = canViewRawLocation ? { lat: r.raw_lat, lng: r.raw_lng } : null;
    if (rawLocation) {
      await this.db.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, 'MODERATION_JOB_VIEWED', 'MODERATION_JOB', $2::uuid, $3::jsonb, $4::timestamptz)`,
        [
          params.actorId,
          r.job_id,
          JSON.stringify({
            story_id: r.story_id,
            job_status: r.job_status,
            accessed_raw_location: true,
          }),
          now.toISOString(),
        ],
      );
    }

    const simRes = await this.db.query<{ story_id: string; title: string; similarity: number }>(
      `SELECT e2.story_id, s2.title, (1 - (e2.embedding <=> e1.embedding))::float8 AS similarity
         FROM story_embeddings e1
         JOIN story_embeddings e2 ON e2.story_id <> e1.story_id
         JOIN stories s2 ON s2.id = e2.story_id
        WHERE e1.story_id = $1::uuid
          AND s2.author_id <> $2::uuid
          AND s2.status IN ('PUBLISHED', 'PENDING_MODERATION')
        ORDER BY e2.embedding <=> e1.embedding
        LIMIT 3`,
      [r.story_id, r.author_id],
    );

    return {
      job_id: r.job_id,
      story_id: r.story_id,
      job_status: r.job_status,
      title: r.title,
      province_name: r.province_name,
      ward_display_name: r.ward_display_name,
      place_label: r.place_label,
      location_type: r.location_type,
      origin_declaration: r.origin_declaration,
      category: r.category,
      source_note: r.source_note,
      word_count: r.word_count,
      ai_model: r.ai_model,
      ai_verdict: r.ai_verdict,
      system_decision: r.system_decision,
      max_similarity: r.max_similarity,
      ai_scores: r.ai_scores_json,
      tier_flags: normalizeTierFlags(r.tier_flags, {
        title: r.title,
        body: composeModerationBody(r.full_body_content, r.place_label, r.source_note, r.ward_display_name),
        locationType: r.location_type,
      }),
      full_body_content: r.full_body_content,
      raw_location: rawLocation,
      display_location: { lat: r.display_lat, lng: r.display_lng, unlock_radius_m: r.unlock_radius_m },
      similar_stories: simRes.rows,
      created_at: new Date(r.created_at).toISOString(),
    };
  }

  async submitDecision(params: {
    jobId: string;
    actorId: string;
    actorRole?: "MODERATOR" | "ADMIN";
    rawBody: unknown;
  }): Promise<{ job_id: string; story_id: string; story_status: string; ai_agreed: boolean | null }> {
    const body = AdminDecisionBodySchema.parse(params.rawBody);
    const normalizedReasonCode = body.reason_code?.trim() || null;
    const normalizedNote = body.note?.trim() || null;
    const now = this.clock.now();

    const committed = await this.db.transaction(async (tx) => {
      // Đồng bộ thứ tự khóa với AccountDeletionService (khóa `wallets` TRƯỚC `stories`) để tránh AB-BA deadlock
      // khi duyệt APPROVE và trao thưởng Người Khai Mở qua `wallet_apply`.
      if (body.verdict === "APPROVE") {
        const authorLookup = await tx.query<{ author_id: string }>(
          `SELECT s.author_id
             FROM moderation_jobs j
             JOIN stories s ON s.id = j.story_id
            WHERE j.id = $1::uuid
            LIMIT 1`,
          [params.jobId],
        );
        const authorIdToLock = authorLookup.rows[0]?.author_id;
        if (authorIdToLock) {
          await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [authorIdToLock]);
        }
      }

      const res = await tx.query<{
        job_id: string;
        job_status: string;
        human_final_verdict: string | null;
        story_id: string;
        story_status: string;
        author_id: string;
        ai_verdict: string | null;
        ai_scores_json: Record<string, unknown> | null;
        title: string;
        province_name: string;
        ward_display_name: string;
        location_type: LocationType;
        origin_declaration: string;
        category: string;
        source_note: string | null;
        full_body_content: string;
      }>(
        `SELECT j.id AS job_id,
                j.job_status,
                j.human_final_verdict,
                s.id AS story_id,
                s.status AS story_status,
                s.author_id,
                j.ai_verdict,
                j.ai_scores_json,
                s.title,
                p.name AS province_name,
                s.ward_display_name,
                s.location_type,
                s.origin_declaration,
                s.category,
                s.source_note,
                b.full_body_content
           FROM moderation_jobs j
           JOIN stories s ON s.id = j.story_id
           JOIN provinces p ON p.code = s.province_code
           JOIN story_bodies b ON b.story_id = s.id
          WHERE j.id = $1::uuid
          FOR UPDATE OF j, s`,
        [params.jobId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new AppError("NOT_FOUND", "Không tìm thấy việc kiểm duyệt.");
      }

      if (row.job_status === "DONE" || row.human_final_verdict !== null || row.story_status !== "PENDING_MODERATION") {
        throw new ConflictException("Việc kiểm duyệt hoặc truyện này đã được xử lý trước đó, không thể duyệt trùng.");
      }
      if (row.author_id === params.actorId) {
        throw new AppError("FORBIDDEN", "Không thể tự kiểm duyệt câu chuyện do chính bạn đăng.");
      }
      if (body.adjusted_radius_m !== undefined && row.location_type !== "FUZZY_ZONE") {
        throw new AppError("VALIDATION_FAILED", "Chỉ được điều chỉnh bán kính vùng mờ cho truyện loại FUZZY_ZONE.");
      }

      const hasAiScore = row.ai_verdict !== null;
      const aiAgreed: boolean | null = hasAiScore ? row.ai_verdict === body.verdict : null;
      if ((!hasAiScore || !aiAgreed || body.verdict !== "APPROVE") && !normalizedNote) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Vui lòng nhập lý do duyệt tay khi trả về, từ chối hoặc khi quyết định khác với gợi ý của AI.",
        );
      }

      const storyStatus =
        body.verdict === "APPROVE"
          ? "PUBLISHED"
          : body.verdict === "REVISE"
            ? "NEEDS_REVISION"
            : "REJECTED";
      const appliedRadiusM = row.location_type === "FUZZY_ZONE" ? (body.adjusted_radius_m ?? null) : null;

      await tx.query(
        `UPDATE moderation_jobs
            SET job_status = 'DONE',
                human_final_verdict = $2::varchar,
                human_reason_code = $3,
                human_note = $4,
                reviewed_by = $5::uuid,
                reviewed_at = $6::timestamptz,
                leased_by = NULL,
                lease_until = NULL
          WHERE id = $1::uuid`,
        [row.job_id, body.verdict, normalizedReasonCode, normalizedNote, params.actorId, now.toISOString()],
      );

      await tx.query(
        `UPDATE stories
            SET status = $2::varchar,
                unlock_radius_m = COALESCE($3::int, unlock_radius_m),
                published_at = CASE WHEN $2::varchar = 'PUBLISHED' AND published_at IS NULL THEN $4::timestamptz ELSE published_at END,
                updated_at = $4::timestamptz
          WHERE id = $1::uuid`,
        [row.story_id, storyStatus, appliedRadiusM, now.toISOString()],
      );

      if (body.verdict === "APPROVE") {
        await this.pioneerService?.tryGrantPioneerReward(tx, row.story_id);
      }

      // Chỉ ghi `moderation_training_samples` khi AI đã chấm điểm (`ai_verdict !== null`) để không làm lệch KPI `ai_agreed`.
      // Ảnh chụp huấn luyện ĐÃ LOẠI BỎ author_id và tọa độ gốc (docs/15 S4-06 & docs/11 mục 11).
      if (hasAiScore && aiAgreed !== null) {
        const storySnapshot = {
          title: row.title,
          full_body_content: row.full_body_content,
          province_name: row.province_name,
          ward_display_name: row.ward_display_name,
          location_type: row.location_type,
          origin_declaration: row.origin_declaration,
          category: row.category,
          source_note: row.source_note,
        };
        await tx.query(
          `INSERT INTO moderation_training_samples (job_id, story_snapshot, ai_output, human_verdict, human_reason, ai_agreed, created_at)
           VALUES ($1::uuid, $2::jsonb, $3::jsonb, $4::varchar, $5, $6::boolean, $7::timestamptz)`,
          [
            row.job_id,
            JSON.stringify(storySnapshot),
            row.ai_scores_json ? JSON.stringify(row.ai_scores_json) : null,
            body.verdict,
            normalizedNote,
            aiAgreed,
            now.toISOString(),
          ],
        );
      }

      await tx.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, 'MODERATION_DECISION', 'MODERATION_JOB', $2::uuid, $3::jsonb, $4::timestamptz)`,
        [
          params.actorId,
          row.job_id,
          JSON.stringify({
            story_id: row.story_id,
            verdict: body.verdict,
            reason_code: normalizedReasonCode,
            ai_agreed: aiAgreed,
            adjusted_radius_m: appliedRadiusM,
          }),
          now.toISOString(),
        ],
      );

      return {
        authorId: row.author_id,
        storyTitle: row.title,
        result: {
          job_id: row.job_id,
          story_id: row.story_id,
          story_status: storyStatus,
          ai_agreed: aiAgreed,
        },
      };
    });

    if (committed.result.story_status === "PUBLISHED") {
      this.mapRefresh?.markDirty();
    }

    void this.pushService
      ?.notifyModerationOutcome({
        userId: committed.authorId,
        storyId: committed.result.story_id,
        storyTitle: committed.storyTitle,
        verdict: body.verdict,
      })
      .catch(() => {
        // Bắt lỗi gửi thông báo đẩy êm để không làm hỏng phản hồi duyệt bài của quản trị viên.
      });

    return committed.result;
  }
}
