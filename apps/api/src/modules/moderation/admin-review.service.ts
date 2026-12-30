import { ConflictException, Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  checkTier1HardRules,
  detectSensitiveTopics,
  evaluateModerationDecision,
  type HardRuleIssue,
  type LocationType,
  type ModerationAiOutput,
  ModerationAiOutputSchema,
  type ModerationVerdict,
  type OriginDeclaration,
  type SensitiveTopicFlag,
  type StoryCategory,
  ViolationCodeSchema,
} from "@nghe-ke/shared";
import { z } from "zod";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { WebRevalidateClient } from "../../common/web-revalidate.client.js";
import { MapRefreshScheduler } from "../geo/map-refresh.scheduler.js";
import { PushService } from "../notifications/push.service.js";
import { PioneerService } from "../quests/pioneer.service.js";
import {
  composeModerationBody,
  normalizeCalibrationFlags,
  parsePendingRevision,
  type StoredTierFlags,
} from "../stories/story-write.service.js";

export const AdminDecisionBodySchema = z
  .object({
    verdict: z.enum(["APPROVE", "REVISE", "REJECT"]),
    reason_code: ViolationCodeSchema.optional(),
    note: z.string().trim().max(1000).optional(),
    adjusted_radius_m: z
      .number()
      .int()
      .min(BUSINESS_RULES.FUZZY_RADIUS_MIN_M)
      .max(BUSINESS_RULES.FUZZY_RADIUS_MAX_M)
      .optional(),
  })
  .superRefine((val, ctx) => {
    if ((val.verdict === "REVISE" || val.verdict === "REJECT") && !val.reason_code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason_code"],
        message: "Bắt buộc chọn mã lý do chuẩn (P1..Q5) khi trả về sửa hoặc từ chối truyện.",
      });
    }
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
  applied_offset_m: number;
  display_location: {
    lat: number;
    lng: number;
    unlock_radius_m: number;
    applied_offset_m: number;
  };
  similar_stories: Array<{ story_id: string; title: string; similarity: number }>;
}

function resolveAppliedOffsetM(params: {
  locationType: LocationType;
  geometricOffsetM: unknown;
  editorTelemetry: Record<string, unknown> | null;
}): number {
  if (params.locationType !== "FUZZY_ZONE") return 0;
  const geom = Number(params.geometricOffsetM ?? 0);
  const tel = Number(params.editorTelemetry?.applied_offset_m ?? 0);
  const safeGeom = Number.isFinite(geom) && geom > 0 ? geom : 0;
  const safeTel = Number.isFinite(tel) && tel > 0 ? tel : 0;
  return Math.max(safeGeom, safeTel);
}

/**
 * Tính quyết định giả định của hệ thống ở chế độ `SEMI_AUTO` (Bảng 3.2 `docs/11` & L1 `TD-24`),
 * đồng bộ 100% với `ModerationDecisionService.applyModerationScores`.
 */
function computeProjectedSemiAutoDecision(params: {
  scores: ModerationAiOutput;
  maxSimilarity: number | null;
  pasteRatio: number;
  authorTrustLevel: number;
  authorStatus: string;
  locationType: LocationType;
  originDeclaration: OriginDeclaration;
  category: StoryCategory;
  tierFlags: StoredTierFlags;
  isFallback: boolean;
}): ModerationVerdict {
  const calibrationFlags = normalizeCalibrationFlags(
    params.tierFlags.calibration_flags,
    params.isFallback,
  );
  const calibrationUncertain = calibrationFlags.includes("calibration_uncertain");
  const fallbackUncalibrated =
    params.isFallback || calibrationFlags.includes("fallback_uncalibrated");

  let projected: ModerationVerdict;
  if (params.tierFlags.tier1_issues.some((i) => i.action === "REJECT")) {
    projected = "REJECT";
  } else if (params.tierFlags.tier1_issues.length > 0) {
    projected = "REVISE";
  } else {
    projected = evaluateModerationDecision({
      scores: params.scores,
      maxSimilarity: params.maxSimilarity ?? 0,
      pasteRatio: params.pasteRatio,
      authorTrustLevel: params.authorTrustLevel,
      hasTier2Flags:
        params.tierFlags.behavior_flags.high_paste ||
        params.tierFlags.behavior_flags.multi_province_burst,
      mode: "SEMI_AUTO",
      locationType: params.locationType,
      originDeclaration: params.originDeclaration,
      category: params.category,
      sensitiveTopics: params.tierFlags.sensitive_topics.map((f) => f.topic),
      calibrationUncertain,
      fallbackUncalibrated,
    });
  }

  if (
    (params.isFallback || params.maxSimilarity === null || params.authorStatus !== "ACTIVE") &&
    projected === "APPROVE"
  ) {
    projected = "REVIEW";
  }

  return projected;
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
  const calibrationFlags = normalizeCalibrationFlags(
    obj.calibration_flags,
    obj.is_fallback === true,
  );
  return {
    tier1_issues: tier1Issues,
    sensitive_topics: sensitiveTopics,
    behavior_flags: behavior,
    calibration_flags: calibrationFlags,
    ...(typeof obj.author_trust_level_at_score === "number"
      ? { author_trust_level_at_score: obj.author_trust_level_at_score }
      : {}),
    ...(typeof obj.is_fallback === "boolean" ? { is_fallback: obj.is_fallback } : {}),
  };
}

/**
 * Service hàng duyệt cho Web Admin (docs/15 S4-06, TD-22, TECH-P0-08 & Data L1 TD-24).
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
    @Optional() @Inject(WebRevalidateClient) private readonly webRevalidate?: WebRevalidateClient,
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

    // Không đọc `full_body_content` ở màn hình danh sách (nguyên tắc đặc quyền tối thiểu);
    // chỉ kiểm tra `pending_revision_json` cho bản chỉnh sửa của truyện `PUBLISHED`.
    const res = await this.db.query<{
      job_id: string;
      story_id: string;
      story_status: string;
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
      pending_revision_json: unknown;
      ai_model: string | null;
      ai_verdict: string | null;
      system_decision: string | null;
      max_similarity: number | null;
      tier_flags: unknown;
      created_at: string | Date;
    }>(
      `SELECT j.id AS job_id,
              s.id AS story_id,
              s.status AS story_status,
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
              b.pending_revision_json,
              j.ai_model,
              j.ai_verdict,
              j.system_decision,
              j.max_similarity,
              j.tier_flags,
              j.created_at
         FROM moderation_jobs j
         JOIN stories s ON s.id = j.story_id
         JOIN provinces p ON p.code = s.province_code
         LEFT JOIN story_bodies b ON b.story_id = s.id AND s.status = 'PUBLISHED'
        WHERE j.job_status IN ('QUEUED', 'LEASED', 'SCORED', 'FAILED')
          AND (
                s.status = 'PENDING_MODERATION'
             OR (s.status = 'PUBLISHED' AND b.pending_revision_json IS NOT NULL)
          )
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

    const parsedRows = res.rows.map((r) => ({
      row: r,
      pending: r.story_status === "PUBLISHED" ? parsePendingRevision(r.pending_revision_json) : null,
    }));

    const missingStoryIds = parsedRows
      .filter((entry) => !hasCompleteStoredFlags(entry.row.tier_flags) && entry.pending === null)
      .map((entry) => entry.row.story_id);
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

    return parsedRows.map(({ row: r, pending }) => {
      const effectiveTitle = pending?.title ?? r.title;
      const effectiveWardDisplayName = pending?.ward_display_name ?? r.ward_display_name;
      const effectivePlaceLabel = pending?.place_label ?? r.place_label;
      const effectiveSourceNote = pending ? pending.source_note : r.source_note;
      const fallbackBody = pending?.body_content ?? bodyByStoryId.get(r.story_id);
      return {
        job_id: r.job_id,
        story_id: r.story_id,
        job_status: r.job_status,
        title: effectiveTitle,
        province_name: r.province_name,
        ward_display_name: effectiveWardDisplayName,
        location_type: r.location_type,
        origin_declaration: pending?.origin_declaration ?? r.origin_declaration,
        category: pending?.category ?? r.category,
        word_count: pending?.word_count ?? r.word_count,
        ai_model: r.ai_model,
        ai_verdict: r.ai_verdict,
        system_decision: r.system_decision,
        max_similarity: r.max_similarity,
        tier_flags: normalizeTierFlags(
          r.tier_flags,
          fallbackBody !== undefined
            ? {
                title: effectiveTitle,
                body: composeModerationBody(
                  fallbackBody,
                  effectivePlaceLabel,
                  effectiveSourceNote,
                  effectiveWardDisplayName,
                ),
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
      pending_revision_json: unknown;
      raw_lat: number;
      raw_lng: number;
      display_lat: number;
      display_lng: number;
      unlock_radius_m: number;
      actual_offset_m: number | null;
      editor_telemetry: Record<string, unknown> | null;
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
              b.pending_revision_json,
              ST_Y(lp.raw_submitted_geog::geometry) AS raw_lat,
              ST_X(lp.raw_submitted_geog::geometry) AS raw_lng,
              ST_Y(s.display_geog::geometry) AS display_lat,
              ST_X(s.display_geog::geometry) AS display_lng,
              s.unlock_radius_m,
              ST_Distance(lp.raw_submitted_geog, s.display_geog)::float8 AS actual_offset_m,
              lp.editor_telemetry,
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

    const pendingRevision =
      r.story_status === "PUBLISHED" ? parsePendingRevision(r.pending_revision_json) : null;
    const effectiveTitle = pendingRevision?.title ?? r.title;
    const effectiveWardDisplayName = pendingRevision?.ward_display_name ?? r.ward_display_name;
    const effectivePlaceLabel = pendingRevision?.place_label ?? r.place_label;
    const effectiveOriginDeclaration = pendingRevision?.origin_declaration ?? r.origin_declaration;
    const effectiveCategory = pendingRevision?.category ?? r.category;
    const effectiveSourceNote = pendingRevision ? pendingRevision.source_note : r.source_note;
    const effectiveWordCount = pendingRevision?.word_count ?? r.word_count;
    const effectiveBody = pendingRevision?.body_content ?? r.full_body_content;

    // Chỉ trả tọa độ gốc khi việc đang chờ duyệt trên truyện PENDING_MODERATION / bản sửa PUBLISHED (hoặc quyền ADMIN) và LUÔN ghi audit log.
    const isPendingModerationItem = r.story_status === "PENDING_MODERATION" || pendingRevision !== null;
    const canViewRawLocation =
      (r.job_status !== "DONE" && isPendingModerationItem) || params.actorRole === "ADMIN";
    const rawLocation = canViewRawLocation ? { lat: r.raw_lat, lng: r.raw_lng } : null;
    const appliedOffsetM = Math.round(
      resolveAppliedOffsetM({
        locationType: r.location_type,
        geometricOffsetM: r.actual_offset_m,
        editorTelemetry: r.editor_telemetry,
      }),
    );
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
      title: effectiveTitle,
      province_name: r.province_name,
      ward_display_name: effectiveWardDisplayName,
      place_label: effectivePlaceLabel,
      location_type: r.location_type,
      origin_declaration: effectiveOriginDeclaration,
      category: effectiveCategory,
      source_note: effectiveSourceNote,
      word_count: effectiveWordCount,
      ai_model: r.ai_model,
      ai_verdict: r.ai_verdict,
      system_decision: r.system_decision,
      max_similarity: r.max_similarity,
      ai_scores: r.ai_scores_json,
      tier_flags: normalizeTierFlags(r.tier_flags, {
        title: effectiveTitle,
        body: composeModerationBody(
          effectiveBody,
          effectivePlaceLabel,
          effectiveSourceNote,
          effectiveWardDisplayName,
        ),
        locationType: r.location_type,
      }),
      full_body_content: effectiveBody,
      raw_location: rawLocation,
      applied_offset_m: appliedOffsetM,
      display_location: {
        lat: r.display_lat,
        lng: r.display_lng,
        unlock_radius_m: r.unlock_radius_m,
        applied_offset_m: appliedOffsetM,
      },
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
        story_slug: string;
        province_code: string;
        story_status: string;
        author_id: string;
        author_status: string;
        author_trust_level: number;
        ai_model: string | null;
        ai_verdict: string | null;
        max_similarity: number | null;
        ai_scores_json: Record<string, unknown> | null;
        tier_flags: unknown;
        title: string;
        province_name: string;
        ward_display_name: string;
        place_label: string;
        location_type: LocationType;
        origin_declaration: OriginDeclaration;
        category: StoryCategory;
        source_note: string | null;
        full_body_content: string;
        pending_revision_json: unknown;
        actual_offset_m: number | null;
        editor_telemetry: Record<string, unknown> | null;
      }>(
        `SELECT j.id AS job_id,
                j.job_status,
                j.human_final_verdict,
                s.id AS story_id,
                s.slug AS story_slug,
                s.province_code,
                s.status AS story_status,
                s.author_id,
                u.status AS author_status,
                u.trust_level AS author_trust_level,
                j.ai_model,
                j.ai_verdict,
                j.max_similarity,
                j.ai_scores_json,
                j.tier_flags,
                s.title,
                p.name AS province_name,
                s.ward_display_name,
                s.place_label,
                s.location_type,
                s.origin_declaration,
                s.category,
                s.source_note,
                b.full_body_content,
                b.pending_revision_json,
                ST_Distance(lp.raw_submitted_geog, s.display_geog)::float8 AS actual_offset_m,
                lp.editor_telemetry
           FROM moderation_jobs j
           JOIN stories s ON s.id = j.story_id
           JOIN users u ON u.id = s.author_id
           JOIN provinces p ON p.code = s.province_code
           JOIN story_bodies b ON b.story_id = s.id
           JOIN story_locations_private lp ON lp.story_id = s.id
          WHERE j.id = $1::uuid
          FOR UPDATE OF j, s`,
        [params.jobId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new AppError("NOT_FOUND", "Không tìm thấy việc kiểm duyệt.");
      }

      const pendingRevision =
        row.story_status === "PUBLISHED" ? parsePendingRevision(row.pending_revision_json) : null;
      const isModeratableStory =
        row.story_status === "PENDING_MODERATION" || pendingRevision !== null;

      if (row.job_status === "DONE" || row.human_final_verdict !== null || !isModeratableStory) {
        throw new ConflictException("Việc kiểm duyệt hoặc truyện này đã được xử lý trước đó, không thể duyệt trùng.");
      }
      if (row.author_id === params.actorId) {
        throw new AppError("FORBIDDEN", "Không thể tự kiểm duyệt câu chuyện do chính bạn đăng.");
      }
      if (body.adjusted_radius_m !== undefined) {
        if (row.location_type !== "FUZZY_ZONE") {
          throw new AppError("VALIDATION_FAILED", "Chỉ được điều chỉnh bán kính vùng mờ cho truyện loại FUZZY_ZONE.");
        }
        const appliedOffsetM = resolveAppliedOffsetM({
          locationType: row.location_type,
          geometricOffsetM: row.actual_offset_m,
          editorTelemetry: row.editor_telemetry,
        });
        const minSafeRadiusFloat = appliedOffsetM + BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M;
        const minSafeRadiusM = Math.max(BUSINESS_RULES.FUZZY_RADIUS_MIN_M, Math.ceil(minSafeRadiusFloat));
        if (body.adjusted_radius_m < minSafeRadiusFloat) {
          throw new AppError(
            "VALIDATION_FAILED",
            `Bán kính vùng mờ (${body.adjusted_radius_m} m) vi phạm ranh giới an toàn ${BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M} m so với độ lệch tâm (${Math.round(appliedOffsetM)} m); cần tối thiểu ${minSafeRadiusM} m.`,
            {
              applied_offset_m: Math.round(appliedOffsetM),
              safety_margin_m: BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M,
              min_safe_radius_m: minSafeRadiusM,
            },
          );
        }
      }

      const effectiveTitle = pendingRevision?.title ?? row.title;
      const effectiveBody = pendingRevision?.body_content ?? row.full_body_content;
      const effectiveWardDisplayName = pendingRevision?.ward_display_name ?? row.ward_display_name;
      const effectivePlaceLabel = pendingRevision?.place_label ?? row.place_label;
      const effectiveOriginDeclaration = pendingRevision?.origin_declaration ?? row.origin_declaration;
      const effectiveCategory = pendingRevision?.category ?? row.category;
      const effectiveSourceNote = pendingRevision ? pendingRevision.source_note : row.source_note;

      // L1 (TD-24): Tính `ai_agreed` theo quyết định giả định của `evaluateModerationDecision` ở chế độ `SEMI_AUTO`
      // thay vì so sánh thô `row.ai_verdict === body.verdict`. Ca hệ thống thận trọng đẩy `REVIEW` trả `ai_agreed = null` (KHÔNG coi là `false`).
      const parsedAiScores = row.ai_scores_json ? ModerationAiOutputSchema.safeParse(row.ai_scores_json) : null;
      const hasAiScore = row.ai_verdict !== null && Boolean(parsedAiScores?.success);
      let projectedDecision: ModerationVerdict | null = null;
      if (hasAiScore && parsedAiScores?.success) {
        const normalizedFlags = normalizeTierFlags(row.tier_flags, {
          title: effectiveTitle,
          body: composeModerationBody(
            effectiveBody,
            effectivePlaceLabel,
            effectiveSourceNote,
            effectiveWardDisplayName,
          ),
          locationType: row.location_type,
        });
        const pasteRatioRaw = Number(row.editor_telemetry?.paste_ratio ?? Number.NaN);
        const pasteRatio = Number.isFinite(pasteRatioRaw)
          ? pasteRatioRaw
          : normalizedFlags.behavior_flags.high_paste
            ? BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN
            : 0;
        const effectiveTrustLevel =
          typeof normalizedFlags.author_trust_level_at_score === "number"
            ? normalizedFlags.author_trust_level_at_score
            : Number(row.author_trust_level);
        const isFallback =
          normalizedFlags.is_fallback === true || Boolean(row.ai_model?.startsWith("fallback:"));

        projectedDecision = computeProjectedSemiAutoDecision({
          scores: parsedAiScores.data,
          maxSimilarity: row.max_similarity,
          pasteRatio,
          authorTrustLevel: effectiveTrustLevel,
          authorStatus: row.author_status,
          locationType: row.location_type,
          originDeclaration: effectiveOriginDeclaration,
          category: effectiveCategory,
          tierFlags: normalizedFlags,
          isFallback,
        });
      }

      const aiAgreed: boolean | null =
        projectedDecision === null || projectedDecision === "REVIEW"
          ? null
          : projectedDecision === body.verdict;

      if ((!hasAiScore || aiAgreed === false || body.verdict !== "APPROVE") && !normalizedNote) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Vui lòng nhập lý do duyệt tay khi trả về, từ chối hoặc khi quyết định khác với quyết định dự kiến của hệ thống.",
        );
      }

      const appliedRadiusM = row.location_type === "FUZZY_ZONE" ? (body.adjusted_radius_m ?? null) : null;
      const nowIso = now.toISOString();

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
        [row.job_id, body.verdict, normalizedReasonCode, normalizedNote, params.actorId, nowIso],
      );

      let storyStatus: string;
      let shouldRevalidate = false;

      if (pendingRevision) {
        // Bản sửa truyện PUBLISHED (docs/15:1726): APPROVE áp dụng lên bản sống; REVISE/REJECT hủy bản sửa nhưng GIỮ NGUYÊN PUBLISHED.
        storyStatus = "PUBLISHED";
        if (body.verdict === "APPROVE") {
          await tx.query(
            `UPDATE stories
                SET title = $2,
                    category = $3,
                    origin_declaration = $4,
                    source_note = $5,
                    ward_code = $6,
                    ward_display_name = $7,
                    place_label = $8,
                    hook_preview_content = $9,
                    word_count = $10::int,
                    reading_time_sec = $11::int,
                    unlock_radius_m = COALESCE($12::int, unlock_radius_m),
                    updated_at = $13::timestamptz
              WHERE id = $1::uuid`,
            [
              row.story_id,
              pendingRevision.title,
              pendingRevision.category,
              pendingRevision.origin_declaration,
              pendingRevision.source_note,
              pendingRevision.ward_code,
              pendingRevision.ward_display_name,
              pendingRevision.place_label,
              pendingRevision.hook_preview_content,
              pendingRevision.word_count,
              pendingRevision.reading_time_sec,
              appliedRadiusM,
              nowIso,
            ],
          );
          await tx.query(
            `UPDATE story_bodies
                SET full_body_content = $2,
                    pending_revision_json = NULL
              WHERE story_id = $1::uuid`,
            [row.story_id, pendingRevision.body_content],
          );
          shouldRevalidate = true;
        } else {
          await tx.query(
            `UPDATE story_bodies
                SET pending_revision_json = NULL
              WHERE story_id = $1::uuid`,
            [row.story_id],
          );
          await tx.query(
            `UPDATE stories
                SET updated_at = $2::timestamptz
              WHERE id = $1::uuid`,
            [row.story_id, nowIso],
          );
        }
      } else {
        storyStatus =
          body.verdict === "APPROVE"
            ? "PUBLISHED"
            : body.verdict === "REVISE"
              ? "NEEDS_REVISION"
              : "REJECTED";

        await tx.query(
          `UPDATE stories
              SET status = $2::varchar,
                  unlock_radius_m = COALESCE($3::int, unlock_radius_m),
                  published_at = CASE WHEN $2::varchar = 'PUBLISHED' AND published_at IS NULL THEN $4::timestamptz ELSE published_at END,
                  updated_at = $4::timestamptz
            WHERE id = $1::uuid`,
          [row.story_id, storyStatus, appliedRadiusM, nowIso],
        );

        if (body.verdict === "APPROVE") {
          await this.pioneerService?.tryGrantPioneerReward(tx, row.story_id);
        }
        shouldRevalidate = storyStatus === "PUBLISHED";
      }

      // Chỉ ghi `moderation_training_samples` khi hệ thống có quyết định tự động dự kiến (`aiAgreed !== null`)
      // để không làm lệch cột `ai_agreed boolean NOT NULL` bằng ca `REVIEW` thận trọng.
      // Ảnh chụp huấn luyện ĐÃ LOẠI BỎ author_id và tọa độ gốc (docs/15 S4-06 & docs/11 mục 11).
      if (hasAiScore && aiAgreed !== null) {
        const storySnapshot = {
          title: effectiveTitle,
          full_body_content: effectiveBody,
          province_name: row.province_name,
          ward_display_name: effectiveWardDisplayName,
          location_type: row.location_type,
          origin_declaration: effectiveOriginDeclaration,
          category: effectiveCategory,
          source_note: effectiveSourceNote,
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
            nowIso,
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
            projected_decision: projectedDecision,
            ai_agreed: aiAgreed,
            adjusted_radius_m: appliedRadiusM,
            is_pending_revision: Boolean(pendingRevision),
          }),
          nowIso,
        ],
      );

      return {
        authorId: row.author_id,
        storyTitle: effectiveTitle,
        storySlug: row.story_slug,
        provinceCode: row.province_code,
        shouldRevalidate,
        result: {
          job_id: row.job_id,
          story_id: row.story_id,
          story_status: storyStatus,
          ai_agreed: aiAgreed,
        },
      };
    });

    if (committed.shouldRevalidate) {
      this.mapRefresh?.markDirty();
      void this.webRevalidate
        ?.revalidateStory({ slug: committed.storySlug, provinceCode: committed.provinceCode })
        .catch(() => {});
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
