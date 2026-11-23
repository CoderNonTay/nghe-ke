import { ConflictException, Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  type LocationType,
  type ModerationAiOutput,
  ModerationAiOutputSchema,
  type ModerationMode,
  type ModerationVerdict,
  type OriginDeclaration,
  type StoryCategory,
  checkTier1HardRules,
  detectSensitiveTopics,
  evaluateModerationDecision,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { type StoredTierFlags, composeModerationBody } from "../stories/story-write.service.js";

export interface ApplyModerationScoresParams {
  jobId: string;
  aiModel: string;
  scores: ModerationAiOutput;
  maxSimilarity: number | null;
  mode?: ModerationMode;
  /** true khi chấm qua đường dự phòng cloud (VPS không có GPU tính embedding → không tự APPROVE). */
  isFallback?: boolean;
  /** Khi áp điểm từ worker đang giữ lease, đối chiếu `moderation_jobs.leased_by` để tránh ghi đè sau khi hết lease. */
  expectedLeasedBy?: string;
}

export interface AppliedModerationOutcome {
  jobId: string;
  storyId: string;
  decision: ModerationVerdict;
  storyStatus: string;
  tierFlags: StoredTierFlags;
}

function readModerationMode(override?: ModerationMode): ModerationMode {
  if (override) return override;
  const raw = process.env.MODERATION_MODE;
  if (raw === "SEMI_AUTO" || raw === "LOW_RISK_AUTO" || raw === "SHADOW") return raw;
  return "SHADOW";
}

/**
 * Bảng quyết định ở server (docs/11 mục 3.2–3.3, docs/15 S4-05, TD-21).
 * Luôn chạy `detectSensitiveTopics`, truyền `sensitiveTopics` bắt buộc vào `evaluateModerationDecision`
 * và lưu đầy đủ cờ Tầng 1/1b/2 vào `moderation_jobs.tier_flags` cho Web Admin hiển thị.
 */
@Injectable()
export class ModerationDecisionService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async applyModerationScores(params: ApplyModerationScoresParams): Promise<AppliedModerationOutcome> {
    const validatedScores = ModerationAiOutputSchema.parse(params.scores);
    if (
      params.maxSimilarity !== null &&
      (!Number.isFinite(params.maxSimilarity) || params.maxSimilarity < 0 || params.maxSimilarity > 1)
    ) {
      throw new AppError("VALIDATION_FAILED", "Giá trị độ tương đồng maxSimilarity phải nằm trong khoảng [0, 1].");
    }
    const mode = readModerationMode(params.mode);
    const now = this.clock.now();

    return this.db.transaction(async (tx) => {
      const res = await tx.query<{
        job_id: string;
        job_status: string;
        leased_by: string | null;
        human_final_verdict: string | null;
        story_id: string;
        story_status: string;
        author_id: string;
        author_status: string;
        title: string;
        ward_display_name: string;
        place_label: string;
        source_note: string | null;
        location_type: LocationType;
        origin_declaration: OriginDeclaration;
        category: StoryCategory;
        full_body_content: string;
        editor_telemetry: Record<string, unknown> | null;
        trust_level: number;
      }>(
        `SELECT j.id AS job_id,
                j.job_status,
                j.leased_by,
                j.human_final_verdict,
                s.id AS story_id,
                s.status AS story_status,
                s.author_id,
                u.status AS author_status,
                s.title,
                s.ward_display_name,
                s.place_label,
                s.source_note,
                s.location_type,
                s.origin_declaration,
                s.category,
                b.full_body_content,
                lp.editor_telemetry,
                u.trust_level
           FROM moderation_jobs j
           JOIN stories s ON s.id = j.story_id
           JOIN story_bodies b ON b.story_id = s.id
           JOIN story_locations_private lp ON lp.story_id = s.id
           JOIN users u ON u.id = s.author_id
          WHERE j.id = $1::uuid
          FOR UPDATE OF j, s`,
        [params.jobId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new AppError("NOT_FOUND", "Không tìm thấy việc kiểm duyệt.");
      }

      // Chặn worker chạy chậm ghi đè quyết định duyệt tay của Admin hoặc bài đã đổi trạng thái.
      if (row.job_status === "DONE" || row.human_final_verdict !== null || row.story_status !== "PENDING_MODERATION") {
        throw new ConflictException("Việc kiểm duyệt hoặc truyện đã được xử lý trước đó, không thể ghi đè kết quả.");
      }
      if (row.job_status !== "QUEUED" && row.job_status !== "LEASED") {
        throw new ConflictException(`Không thể áp điểm AI cho việc kiểm duyệt ở trạng thái ${row.job_status}.`);
      }
      if (params.expectedLeasedBy && row.leased_by !== params.expectedLeasedBy) {
        throw new ConflictException("Quyền nhận khoán việc kiểm duyệt đã hết hạn hoặc thuộc về worker khác.");
      }

      // Neo cửa sổ 24h trực tiếp bằng `s0.created_at` trong SQL để không bị cắt microsecond khi đi qua JS Date.
      const burstRes = await tx.query<{ posts_24h: number; provinces_24h: number }>(
        `SELECT count(*)::int AS posts_24h, count(DISTINCT s2.province_code)::int AS provinces_24h
           FROM stories s0
           JOIN stories s2
             ON s2.author_id = s0.author_id
            AND s2.created_at >= s0.created_at - INTERVAL '24 hours'
            AND s2.created_at <= s0.created_at
          WHERE s0.id = $1::uuid`,
        [row.story_id],
      );
      const posts24h = Math.max(1, burstRes.rows[0]?.posts_24h ?? 0);
      const provinces24h = Math.max(1, burstRes.rows[0]?.provinces_24h ?? 0);
      const pasteRatio = Number(row.editor_telemetry?.paste_ratio ?? 0);
      const highPaste = pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN;
      const multiProvinceBurst = provinces24h > 3;

      const moderationBody = composeModerationBody(
        row.full_body_content,
        row.place_label,
        row.source_note,
        row.ward_display_name,
      );
      const tier1Issues = checkTier1HardRules({
        title: row.title,
        body: moderationBody,
        locationType: row.location_type,
      });
      const sensitiveFlags = detectSensitiveTopics({
        title: row.title,
        body: moderationBody,
      });

      const tierFlags: StoredTierFlags = {
        tier1_issues: tier1Issues,
        sensitive_topics: sensitiveFlags,
        behavior_flags: {
          high_paste: highPaste,
          posts_24h: posts24h,
          provinces_24h: provinces24h,
          multi_province_burst: multiProvinceBurst,
        },
      };

      let decision: ModerationVerdict;
      if (tier1Issues.some((i) => i.action === "REJECT")) {
        decision = mode === "SHADOW" ? "REVIEW" : "REJECT";
      } else if (tier1Issues.length > 0) {
        decision = mode === "SHADOW" ? "REVIEW" : "REVISE";
      } else {
        decision = evaluateModerationDecision({
          scores: validatedScores,
          maxSimilarity: params.maxSimilarity ?? 0,
          pasteRatio,
          authorTrustLevel: row.trust_level,
          hasTier2Flags: highPaste || multiProvinceBurst,
          mode,
          locationType: row.location_type,
          originDeclaration: row.origin_declaration,
          category: row.category,
          sensitiveTopics: sensitiveFlags.map((f) => f.topic),
        });
      }

      // Không bao giờ tự APPROVE nếu dùng đường dự phòng cloud, thiếu embedding kiểm trùng, hoặc tác giả không còn ACTIVE.
      if ((params.isFallback || params.maxSimilarity === null || row.author_status !== "ACTIVE") && decision === "APPROVE") {
        decision = "REVIEW";
      }

      const jobStatus = decision === "REVIEW" ? "SCORED" : "DONE";
      const storyStatus =
        decision === "APPROVE"
          ? "PUBLISHED"
          : decision === "REVISE"
            ? "NEEDS_REVISION"
            : decision === "REJECT"
              ? "REJECTED"
              : "PENDING_MODERATION";

      await tx.query(
        `UPDATE moderation_jobs
            SET job_status = $2::varchar,
                ai_model = $3,
                ai_scores_json = $4::jsonb,
                ai_verdict = $5::varchar,
                system_decision = $6::varchar,
                max_similarity = $7::real,
                tier_flags = $8::jsonb,
                leased_by = NULL,
                lease_until = NULL
          WHERE id = $1::uuid`,
        [
          row.job_id,
          jobStatus,
          params.aiModel,
          JSON.stringify(validatedScores),
          validatedScores.verdict,
          decision,
          params.maxSimilarity,
          JSON.stringify(tierFlags),
        ],
      );

      await tx.query(
        `UPDATE stories
            SET status = $2::varchar,
                published_at = CASE WHEN $2::varchar = 'PUBLISHED' AND published_at IS NULL THEN $3::timestamptz ELSE published_at END,
                updated_at = $3::timestamptz
          WHERE id = $1::uuid`,
        [row.story_id, storyStatus, now.toISOString()],
      );

      return {
        jobId: row.job_id,
        storyId: row.story_id,
        decision,
        storyStatus,
        tierFlags,
      };
    });
  }
}
