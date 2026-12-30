import { ConflictException, Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  type AdminRestoreUserBody,
  AdminRestoreUserBodySchema,
  type AdminRestoreUserResponse,
  AdminRestoreUserResponseSchema,
  type AdminSuspendScope,
  AdminSuspendScopeSchema,
  type AdminSuspendUserBody,
  AdminSuspendUserBodySchema,
  type AdminSuspendUserResponse,
  AdminSuspendUserResponseSchema,
  AppError,
  type BlockedUserItem,
  BlockedUserItemSchema,
  type BlockedUsersPage,
  BlockedUsersPageSchema,
  BUSINESS_RULES,
  type CreateReportBody,
  CreateReportBodySchema,
  type CreateReportResponse,
  CreateReportResponseSchema,
  type ReportReasonCode,
  ReportReasonCodeSchema,
  type ReportStatus,
  ReportStatusSchema,
  type ReportTargetType,
  ReportTargetTypeSchema,
  type ResolveReportBody,
  ResolveReportBodySchema,
  type ResolveReportResponse,
  ResolveReportResponseSchema,
  type ResolveReportStoryAction,
  ResolveReportStoryActionSchema,
  AdminReportItemSchema as SharedAdminReportItemSchema,
} from "@nghe-ke/shared";
import { z } from "zod";
import { type Clock, SYSTEM_CLOCK, vnDayStartUtc } from "../../common/clock.js";
import { type AuthenticatedActor, CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import {
  type RevalidateStoryTarget,
  WebRevalidateClient,
} from "../../common/web-revalidate.client.js";
import { MapRefreshScheduler } from "../geo/map-refresh.scheduler.js";

export {
  type AdminRestoreUserBody,
  AdminRestoreUserBodySchema,
  type AdminRestoreUserResponse,
  AdminRestoreUserResponseSchema,
  type AdminSuspendScope,
  AdminSuspendScopeSchema,
  type AdminSuspendUserBody,
  AdminSuspendUserBodySchema,
  type AdminSuspendUserResponse,
  AdminSuspendUserResponseSchema,
  type BlockedUserItem,
  BlockedUserItemSchema,
  type BlockedUsersPage,
  BlockedUsersPageSchema,
  type CreateReportBody,
  CreateReportBodySchema,
  type CreateReportResponse,
  CreateReportResponseSchema,
  type ReportReasonCode,
  ReportReasonCodeSchema,
  type ReportStatus,
  ReportStatusSchema,
  type ReportTargetType,
  ReportTargetTypeSchema,
  type ResolveReportBody,
  ResolveReportBodySchema,
  type ResolveReportResponse,
  ResolveReportResponseSchema,
  type ResolveReportStoryAction,
  ResolveReportStoryActionSchema,
};

export const AdminReportItemSchema = SharedAdminReportItemSchema.extend({
  target_title: z.string().nullable(),
  target_slug: z.string().nullable(),
  story_status: z.string().nullable(),
  story_auto_hidden: z.boolean(),
});
export type AdminReportItem = z.infer<typeof AdminReportItemSchema>;

export const AdminReportsListResponseSchema = z.object({
  items: z.array(AdminReportItemSchema),
});
export type AdminReportsListResponse = z.infer<typeof AdminReportsListResponseSchema>;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_BLOCKS_LIMIT = 20;
const MAX_BLOCKS_LIMIT = 50;
const SLA_MS = BUSINESS_RULES.MODERATION_SLA_HOURS * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

interface DecodedBlockCursor {
  blockedAt: string;
  userId: string;
}

function encodeBlockCursor(blockedAt: string, userId: string): string {
  return Buffer.from(JSON.stringify({ b: blockedAt, u: userId }), "utf8").toString("base64url");
}

function decodeBlockCursor(rawCursor: string): DecodedBlockCursor {
  const trimmed = rawCursor.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, "base64url").toString("utf8")) as {
      b?: unknown;
      u?: unknown;
    };
    if (
      typeof parsed?.b !== "string" ||
      typeof parsed?.u !== "string" ||
      !UUID_REGEX.test(parsed.u) ||
      Number.isNaN(Date.parse(parsed.b))
    ) {
      throw new Error("invalid cursor");
    }
    return {
      blockedAt: parsed.b,
      userId: parsed.u.toLowerCase(),
    };
  } catch {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
}

/**
 * Service Báo cáo, Tự tạm ẩn khẩn cấp, Chặn hai chiều và Quản trị Báo cáo / Tài khoản
 * (docs/06 mục 3.3, 5.3, 5.6 & docs/15 S5-04).
 */
@Injectable()
export class ReportsService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(MapRefreshScheduler) private readonly mapRefresh?: MapRefreshScheduler,
    @Optional() @Inject(WebRevalidateClient) private readonly webRevalidate?: WebRevalidateClient,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async createReport(params: {
    actor: AuthenticatedActor;
    rawBody: unknown;
  }): Promise<CreateReportResponse> {
    const parsed = CreateReportBodySchema.parse(params.rawBody);
    const reporterId = params.actor.id.toLowerCase();
    const targetId = parsed.target_id.toLowerCase();
    const note = parsed.note?.trim().normalize("NFC") || null;

    if (!params.actor.phoneVerifiedAt) {
      throw new AppError(
        "PHONE_VERIFICATION_REQUIRED",
        "Vui lòng xác thực số điện thoại trước khi gửi báo cáo.",
      );
    }
    if (parsed.target_type === "USER" && targetId === reporterId) {
      throw new AppError("VALIDATION_FAILED", "Không thể tự báo cáo tài khoản của chính mình.");
    }

    const now = this.clock.now();
    const nowIso = now.toISOString();
    const vnDayStartIso = vnDayStartUtc(now).toISOString();
    let shouldRefreshMap = false;
    let revalidateTarget: RevalidateStoryTarget | null = null;

    const result = await this.db.transaction(async (tx) => {
      // Khóa dòng ví của người báo cáo làm mutex để chống đua vượt hạn mức báo cáo khẩn/ngày.
      const walletLock = await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [
        reporterId,
      ]);
      if (walletLock.rows.length !== 1) {
        throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ để gửi báo cáo.");
      }

      const reporterRes = await tx.query<{
        status: string;
        phone_verified_at: string | Date | null;
        phone_hash: string | null;
      }>(
        `SELECT status, phone_verified_at, phone_hash
           FROM users
          WHERE id = $1::uuid
          LIMIT 1`,
        [reporterId],
      );
      const reporter = reporterRes.rows[0];
      if (reporter?.status !== "ACTIVE") {
        throw new AppError("FORBIDDEN", "Tài khoản không ở trạng thái hoạt động.");
      }
      if (!reporter.phone_verified_at) {
        throw new AppError(
          "PHONE_VERIFICATION_REQUIRED",
          "Vui lòng xác thực số điện thoại trước khi gửi báo cáo.",
        );
      }

      // Chống trùng (reporter_id, target_type, target_id) — trả idempotent không đếm lại.
      const existingRes = await tx.query<{
        id: string;
        target_type: ReportTargetType;
        target_id: string;
        reason_code: ReportReasonCode;
        status: ReportStatus;
        created_at: string | Date;
      }>(
        `SELECT id, target_type, target_id, reason_code, status, created_at
           FROM reports
          WHERE reporter_id = $1::uuid
            AND target_type = $2::varchar
            AND target_id = $3::uuid
          LIMIT 1`,
        [reporterId, parsed.target_type, targetId],
      );
      const existing = existingRes.rows[0];
      if (existing) {
        return CreateReportResponseSchema.parse({
          id: existing.id,
          target_type: existing.target_type,
          target_id: existing.target_id,
          reason_code: existing.reason_code,
          status: existing.status,
          story_auto_hidden: false,
          comment_auto_hidden: false,
          idempotent: true,
          created_at: new Date(existing.created_at).toISOString(),
        });
      }

      // Xác minh đối tượng báo cáo tồn tại và khóa hàng đích nếu cần cập nhật trạng thái.
      let storyStatusBefore: string | null = null;
      let storyMeta: RevalidateStoryTarget | null = null;
      let commentBefore: { story_id: string; status: string } | null = null;

      if (parsed.target_type === "STORY") {
        const storyRes = await tx.query<{
          id: string;
          status: string;
          slug: string;
          province_code: string;
        }>(
          `SELECT id, status, slug, province_code FROM stories WHERE id = $1::uuid FOR UPDATE`,
          [targetId],
        );
        const story = storyRes.rows[0];
        if (!story || (story.status !== "PUBLISHED" && story.status !== "HIDDEN_PENDING_REVIEW")) {
          throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện cần báo cáo.");
        }
        storyStatusBefore = story.status;
        storyMeta = { slug: story.slug, provinceCode: story.province_code };
      } else if (parsed.target_type === "COMMENT") {
        const commentRes = await tx.query<{
          id: string;
          story_id: string;
          user_id: string;
          status: string;
          is_spoiler_zone: boolean;
          story_status: string;
          story_author_id: string;
          is_blocked: boolean;
          has_unlock: boolean;
        }>(
          `SELECT c.id,
                  c.story_id,
                  c.user_id,
                  c.status,
                  c.is_spoiler_zone,
                  s.status AS story_status,
                  s.author_id AS story_author_id,
                  EXISTS (
                    SELECT 1
                      FROM user_blocks ub
                     WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id IN (c.user_id, s.author_id))
                        OR (ub.blocker_id IN (c.user_id, s.author_id) AND ub.blocked_id = $2::uuid)
                  ) AS is_blocked,
                  EXISTS (
                    SELECT 1
                      FROM story_unlocks su
                     WHERE su.user_id = $2::uuid
                       AND su.story_id = c.story_id
                  ) AS has_unlock
             FROM comments c
             JOIN stories s ON s.id = c.story_id
            WHERE c.id = $1::uuid
            FOR UPDATE OF c`,
          [targetId, reporterId],
        );
        const comment = commentRes.rows[0];
        const isStoryAuthor = comment?.story_author_id.toLowerCase() === reporterId;
        if (
          !comment ||
          comment.status === "DELETED" ||
          comment.story_status !== "PUBLISHED" ||
          comment.is_blocked ||
          (comment.is_spoiler_zone && !isStoryAuthor && !comment.has_unlock)
        ) {
          throw new AppError("NOT_FOUND", "Không tìm thấy bình luận cần báo cáo.");
        }
        commentBefore = { story_id: comment.story_id, status: comment.status };
      } else {
        const targetUserRes = await tx.query<{ id: string; status: string }>(
          `SELECT id, status FROM users WHERE id = $1::uuid LIMIT 1`,
          [targetId],
        );
        const targetUser = targetUserRes.rows[0];
        if (!targetUser || targetUser.status === "DELETED") {
          throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản cần báo cáo.");
        }
      }

      const isUrgentStoryReport =
        parsed.target_type === "STORY" && parsed.reason_code === "ABOUT_ME_OR_MY_PLACE";
      let canAutoHideStory = false;

      if (isUrgentStoryReport) {
        // Giới hạn 3 báo cáo khẩn / ngày theo giờ Việt Nam.
        const todayUrgentRes = await tx.query<{ n: number }>(
          `SELECT count(*)::int AS n
             FROM reports
            WHERE reporter_id = $1::uuid
              AND target_type = 'STORY'
              AND reason_code = 'ABOUT_ME_OR_MY_PLACE'
              AND created_at >= $2::timestamptz`,
          [reporterId, vnDayStartIso],
        );
        if ((todayUrgentRes.rows[0]?.n ?? 0) >= BUSINESS_RULES.URGENT_REPORTS_PER_DAY) {
          throw new AppError(
            "DAILY_LIMIT_REACHED",
            `Bạn đã sử dụng hết ${BUSINESS_RULES.URGENT_REPORTS_PER_DAY} lượt báo cáo khẩn trong hôm nay.`,
          );
        }

        // Kế thừa số lần báo cáo khẩn bị bác từ chính tài khoản + compliance_account_archives cùng phone_hash.
        const dismissedRes = await tx.query<{ total_dismissed: number }>(
          `SELECT (
             (SELECT count(*)::int
                FROM reports r
               WHERE r.reporter_id = $1::uuid
                 AND r.reason_code = 'ABOUT_ME_OR_MY_PLACE'
                 AND r.status = 'RESOLVED_DISMISSED')
             +
             COALESCE(
               (SELECT SUM(a.dismissed_urgent_reports_count)::int
                  FROM compliance_account_archives a
                 WHERE $2::varchar IS NOT NULL
                   AND a.phone_hash = $2::varchar),
               0
             )
           )::int AS total_dismissed`,
          [reporterId, reporter.phone_hash],
        );
        const totalDismissed = Number(dismissedRes.rows[0]?.total_dismissed ?? 0);
        canAutoHideStory = totalDismissed < BUSINESS_RULES.URGENT_REPORT_DISMISSALS_TO_REVOKE;
      }

      const insertRes = await tx.query<{
        id: string;
        target_type: ReportTargetType;
        target_id: string;
        reason_code: ReportReasonCode;
        status: ReportStatus;
        created_at: string | Date;
      }>(
        `INSERT INTO reports (
           reporter_id, target_type, target_id, reason_code, note, status, created_at
         ) VALUES (
           $1::uuid, $2::varchar, $3::uuid, $4::varchar, $5, 'OPEN', $6::timestamptz
         )
         RETURNING id, target_type, target_id, reason_code, status, created_at`,
        [reporterId, parsed.target_type, targetId, parsed.reason_code, note, nowIso],
      );
      const inserted = insertRes.rows[0];
      if (!inserted) {
        throw new Error("Không tạo được bản ghi báo cáo.");
      }

      let storyAutoHidden = false;
      if (isUrgentStoryReport && canAutoHideStory && storyStatusBefore === "PUBLISHED") {
        const hiddenRes = await tx.query<{ id: string }>(
          `UPDATE stories
              SET status = 'HIDDEN_PENDING_REVIEW',
                  updated_at = $2::timestamptz
            WHERE id = $1::uuid
              AND status = 'PUBLISHED'
           RETURNING id`,
          [targetId, nowIso],
        );
        if (hiddenRes.rows.length === 1) {
          storyAutoHidden = true;
          shouldRefreshMap = true;
          revalidateTarget = storyMeta;
        }
      }

      let commentAutoHidden = false;
      if (parsed.target_type === "COMMENT" && commentBefore) {
        // Đúng câu lệnh chuẩn docs/15 S5-04: chỉ đếm báo cáo từ tài khoản đã xác thực SĐT.
        const commentUpdateRes = await tx.query<{ status: string; report_count: number }>(
          `UPDATE comments c
              SET report_count = x.n,
                  status = CASE
                             WHEN x.n >= $2::int AND c.status = 'VISIBLE' THEN 'HIDDEN_AUTO'
                             ELSE c.status
                           END
             FROM (
               SELECT count(*)::int AS n
                 FROM reports r
                 JOIN users u ON u.id = r.reporter_id
                WHERE r.target_type = 'COMMENT'
                  AND r.target_id = $1::uuid
                  AND u.phone_verified_at IS NOT NULL
             ) x
            WHERE c.id = $1::uuid
           RETURNING c.status, c.report_count`,
          [targetId, BUSINESS_RULES.COMMENT_AUTO_HIDE_REPORT_COUNT],
        );
        const updatedComment = commentUpdateRes.rows[0];
        if (commentBefore.status === "VISIBLE" && updatedComment?.status === "HIDDEN_AUTO") {
          commentAutoHidden = true;
          await tx.query(
            `UPDATE stories
                SET comment_count = GREATEST(comment_count - 1, 0)
              WHERE id = $1::uuid`,
            [commentBefore.story_id],
          );
        }
      }

      return CreateReportResponseSchema.parse({
        id: inserted.id,
        target_type: inserted.target_type,
        target_id: inserted.target_id,
        reason_code: inserted.reason_code,
        status: inserted.status,
        story_auto_hidden: storyAutoHidden,
        comment_auto_hidden: commentAutoHidden,
        idempotent: false,
        created_at: new Date(inserted.created_at).toISOString(),
      });
    });

    if (shouldRefreshMap) {
      this.mapRefresh?.markDirty();
    }
    if (revalidateTarget) {
      void this.webRevalidate?.revalidateStory(revalidateTarget).catch(() => {});
    }

    return result;
  }

  async blockUser(params: {
    actor: AuthenticatedActor;
    targetUserId: string;
  }): Promise<{ ok: true; blocked_user_id: string }> {
    const blockerId = params.actor.id.toLowerCase();
    const blockedId = params.targetUserId.toLowerCase();

    if (blockerId === blockedId) {
      throw new AppError("VALIDATION_FAILED", "Không thể tự chặn chính mình.");
    }

    const nowIso = this.clock.now().toISOString();

    return this.db.transaction(async (tx) => {
      const targetRes = await tx.query<{ id: string; status: string }>(
        `SELECT id, status FROM users WHERE id = $1::uuid LIMIT 1`,
        [blockedId],
      );
      const target = targetRes.rows[0];
      if (!target || target.status === "DELETED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy người dùng cần chặn.");
      }

      await tx.query(
        `INSERT INTO user_blocks (blocker_id, blocked_id, created_at)
         VALUES ($1::uuid, $2::uuid, $3::timestamptz)
         ON CONFLICT (blocker_id, blocked_id) DO NOTHING`,
        [blockerId, blockedId, nowIso],
      );

      // Xóa luôn quan hệ theo dõi hai chiều giữa hai người dùng (docs/15 S5-04).
      await tx.query(
        `DELETE FROM social_follows
          WHERE (follower_id = $1::uuid AND followee_id = $2::uuid)
             OR (follower_id = $2::uuid AND followee_id = $1::uuid)`,
        [blockerId, blockedId],
      );

      return { ok: true, blocked_user_id: blockedId };
    });
  }

  async unblockUser(params: {
    actor: AuthenticatedActor;
    targetUserId: string;
  }): Promise<{ ok: true }> {
    const blockerId = params.actor.id.toLowerCase();
    const blockedId = params.targetUserId.toLowerCase();

    await this.db.query(
      `DELETE FROM user_blocks
        WHERE blocker_id = $1::uuid
          AND blocked_id = $2::uuid`,
      [blockerId, blockedId],
    );

    return { ok: true };
  }

  async listBlockedUsers(params: {
    actor: AuthenticatedActor;
    cursor?: string;
    limit?: number;
  }): Promise<BlockedUsersPage> {
    const blockerId = params.actor.id.toLowerCase();
    const limit = Math.min(
      MAX_BLOCKS_LIMIT,
      Math.max(1, Math.trunc(params.limit ?? DEFAULT_BLOCKS_LIMIT)),
    );
    const decodedCursor = params.cursor ? decodeBlockCursor(params.cursor) : null;

    const res = await this.db.query<{
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      blocked_at: string | Date;
      blocked_at_cursor: string;
    }>(
      `SELECT b.blocked_id AS user_id,
              u.username,
              u.display_name,
              u.avatar_url,
              b.created_at AS blocked_at,
              to_char(b.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS blocked_at_cursor
         FROM user_blocks b
         JOIN users u ON u.id = b.blocked_id
        WHERE b.blocker_id = $1::uuid
          AND u.status <> 'DELETED'
          AND ($2::timestamptz IS NULL OR (b.created_at, b.blocked_id) < ($2::timestamptz, $3::uuid))
        ORDER BY b.created_at DESC, b.blocked_id DESC
        LIMIT $4::int`,
      [blockerId, decodedCursor?.blockedAt ?? null, decodedCursor?.userId ?? null, limit + 1],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow ? encodeBlockCursor(lastRow.blocked_at_cursor, lastRow.user_id) : null;

    return BlockedUsersPageSchema.parse({
      items: pageRows.map((row) => ({
        user_id: row.user_id,
        username: row.username,
        display_name: row.display_name,
        avatar_url: row.avatar_url,
        blocked_at: new Date(row.blocked_at).toISOString(),
      })),
      next_cursor: nextCursor,
    });
  }

  async listAdminReports(params?: {
    status?: ReportStatus | "ALL";
    limit?: number;
    offset?: number;
  }): Promise<AdminReportsListResponse> {
    const limit = Math.min(100, Math.max(1, Math.trunc(params?.limit ?? 50)));
    const offset = Math.min(100_000, Math.max(0, Math.trunc(params?.offset ?? 0)));
    const statusFilter = params?.status === "ALL" ? null : (params?.status ?? "OPEN");

    const res = await this.db.query<{
      id: string;
      reporter_id: string;
      target_type: ReportTargetType;
      target_id: string;
      reason_code: ReportReasonCode;
      note: string | null;
      status: ReportStatus;
      priority: number;
      target_title: string | null;
      target_slug: string | null;
      story_status: string | null;
      story_auto_hidden: boolean;
      resolved_by: string | null;
      resolved_at: string | Date | null;
      created_at: string | Date;
    }>(
      `SELECT r.id,
              r.reporter_id,
              r.target_type,
              r.target_id,
              r.reason_code,
              r.note,
              r.status,
              CASE
                WHEN r.target_type = 'STORY' AND r.reason_code = 'ABOUT_ME_OR_MY_PLACE' THEN 1
                WHEN r.reason_code = 'ILLEGAL' THEN 2
                ELSE 3
              END AS priority,
              s.title AS target_title,
              s.slug AS target_slug,
              s.status AS story_status,
              COALESCE(
                r.target_type = 'STORY'
                  AND r.reason_code = 'ABOUT_ME_OR_MY_PLACE'
                  AND s.status = 'HIDDEN_PENDING_REVIEW',
                false
              ) AS story_auto_hidden,
              r.resolved_by,
              r.resolved_at,
              r.created_at
         FROM reports r
         LEFT JOIN stories s ON r.target_type = 'STORY' AND s.id = r.target_id
        WHERE ($1::varchar IS NULL OR r.status = $1::varchar)
        ORDER BY priority ASC, r.created_at ASC, r.id ASC
        LIMIT $2::int
       OFFSET $3::int`,
      [statusFilter, limit, offset],
    );

    return AdminReportsListResponseSchema.parse({
      items: res.rows.map((row) => {
        const createdAt = new Date(row.created_at);
        return {
          id: row.id,
          reporter_id: row.reporter_id,
          target_type: row.target_type,
          target_id: row.target_id,
          reason_code: row.reason_code,
          note: row.note,
          status: row.status,
          priority: Number(row.priority),
          target_title: row.target_title ?? null,
          target_slug: row.target_slug ?? null,
          story_status: row.story_status ?? null,
          story_auto_hidden: Boolean(row.story_auto_hidden),
          resolved_by: row.resolved_by,
          resolved_at: row.resolved_at ? new Date(row.resolved_at).toISOString() : null,
          created_at: createdAt.toISOString(),
          sla_deadline_at: new Date(createdAt.getTime() + SLA_MS).toISOString(),
        };
      }),
    });
  }

  async resolveReport(params: {
    actor: AuthenticatedActor;
    reportId: string;
    rawBody: unknown;
  }): Promise<ResolveReportResponse> {
    const body = ResolveReportBodySchema.parse(params.rawBody);
    const actorId = params.actor.id.toLowerCase();
    const reportId = params.reportId.toLowerCase();
    const normalizedNote = body.note?.trim().normalize("NFC") || null;
    const nowIso = this.clock.now().toISOString();
    let shouldRefreshMap = false;
    let revalidateTarget: RevalidateStoryTarget | null = null;

    const result = await this.db.transaction(async (tx) => {
      const reportRes = await tx.query<{
        id: string;
        reporter_id: string;
        target_type: ReportTargetType;
        target_id: string;
        reason_code: ReportReasonCode;
        status: ReportStatus;
      }>(
        `SELECT id, reporter_id, target_type, target_id, reason_code, status
           FROM reports
          WHERE id = $1::uuid
          FOR UPDATE`,
        [reportId],
      );
      const report = reportRes.rows[0];
      if (!report) {
        throw new AppError("NOT_FOUND", "Không tìm thấy báo cáo cần xử lý.");
      }
      if (report.status !== "OPEN") {
        throw new ConflictException("Báo cáo này đã được xử lý trước đó.");
      }
      if (body.story_action !== undefined && report.target_type !== "STORY") {
        throw new AppError(
          "VALIDATION_FAILED",
          "Tham số story_action chỉ áp dụng cho báo cáo đối tượng STORY.",
        );
      }

      await tx.query(
        `UPDATE reports
            SET status = $2::varchar,
                resolved_by = $3::uuid,
                resolved_at = $4::timestamptz
          WHERE id = $1::uuid`,
        [report.id, body.status, actorId, nowIso],
      );

      let storyStatusAfter: string | null = null;
      let commentStatusAfter: string | null = null;
      let remainingOpenUrgentReports = 0;

      if (report.target_type === "STORY") {
        const storyRes = await tx.query<{
          id: string;
          status: string;
          slug: string;
          province_code: string;
        }>(
          `SELECT id, status, slug, province_code FROM stories WHERE id = $1::uuid FOR UPDATE`,
          [report.target_id],
        );
        const story = storyRes.rows[0];
        if (story) {
          storyStatusAfter = story.status;
          if (body.story_action === "KEEP_PUBLISHED") {
            if (story.status === "REMOVED") {
              throw new AppError(
                "VALIDATION_FAILED",
                "Không thể khôi phục xuất bản cho truyện đã bị gỡ hẳn.",
              );
            }
            if (story.status !== "PUBLISHED") {
              // Chỉ khôi phục PUBLISHED khi không còn báo cáo khẩn ABOUT_ME_OR_MY_PLACE nào khác đang OPEN trên cùng truyện.
              const otherOpenUrgentRes = await tx.query<{ n: number }>(
                `SELECT count(*)::int AS n
                   FROM reports
                  WHERE target_type = 'STORY'
                    AND target_id = $1::uuid
                    AND reason_code = 'ABOUT_ME_OR_MY_PLACE'
                    AND status = 'OPEN'
                    AND id <> $2::uuid`,
                [story.id, report.id],
              );
              remainingOpenUrgentReports = Number(otherOpenUrgentRes.rows[0]?.n ?? 0);
              if (remainingOpenUrgentReports === 0) {
                await tx.query(
                  `UPDATE stories
                      SET status = 'PUBLISHED',
                          published_at = COALESCE(published_at, $2::timestamptz),
                          updated_at = $2::timestamptz
                    WHERE id = $1::uuid`,
                  [story.id, nowIso],
                );
                storyStatusAfter = "PUBLISHED";
                shouldRefreshMap = true;
                revalidateTarget = { slug: story.slug, provinceCode: story.province_code };
              }
            }
          } else if (body.story_action === "REMOVE") {
            const removedReason = (normalizedNote ?? "REPORT_ACTIONED").slice(0, 200);
            await tx.query(
              `UPDATE stories
                  SET status = 'REMOVED',
                      removed_reason = $2::varchar,
                      updated_at = $3::timestamptz
                WHERE id = $1::uuid`,
              [story.id, removedReason, nowIso],
            );
            storyStatusAfter = "REMOVED";
            shouldRefreshMap = true;
            revalidateTarget = { slug: story.slug, provinceCode: story.province_code };
          } else if (body.story_action === "KEEP_HIDDEN") {
            if (story.status === "PUBLISHED") {
              await tx.query(
                `UPDATE stories
                    SET status = 'HIDDEN_PENDING_REVIEW',
                        updated_at = $2::timestamptz
                  WHERE id = $1::uuid`,
                [story.id, nowIso],
              );
              storyStatusAfter = "HIDDEN_PENDING_REVIEW";
              shouldRefreshMap = true;
              revalidateTarget = { slug: story.slug, provinceCode: story.province_code };
            }
          }
        }
      } else if (report.target_type === "COMMENT") {
        const commentRes = await tx.query<{ id: string; story_id: string; status: string }>(
          `SELECT id, story_id, status
             FROM comments
            WHERE id = $1::uuid
            FOR UPDATE`,
          [report.target_id],
        );
        const comment = commentRes.rows[0];
        if (comment) {
          commentStatusAfter = comment.status;
          if (body.status === "RESOLVED_ACTIONED") {
            if (comment.status !== "DELETED" && comment.status !== "HIDDEN_MOD") {
              await tx.query(`UPDATE comments SET status = 'HIDDEN_MOD' WHERE id = $1::uuid`, [
                comment.id,
              ]);
              commentStatusAfter = "HIDDEN_MOD";
            }
          } else if (body.status === "RESOLVED_DISMISSED") {
            if (comment.status === "HIDDEN_AUTO") {
              await tx.query(`UPDATE comments SET status = 'VISIBLE' WHERE id = $1::uuid`, [
                comment.id,
              ]);
              commentStatusAfter = "VISIBLE";
            }
          }

          await tx.query(
            `UPDATE stories
                SET comment_count = (
                      SELECT count(*)::int
                        FROM comments
                       WHERE story_id = $1::uuid
                         AND status = 'VISIBLE'
                    )
              WHERE id = $1::uuid`,
            [comment.story_id],
          );
        }
      }

      await tx.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, 'REPORT_RESOLVED', 'REPORT', $2::uuid, $3::jsonb, $4::timestamptz)`,
        [
          actorId,
          report.id,
          JSON.stringify({
            report_target_type: report.target_type,
            report_target_id: report.target_id,
            reason_code: report.reason_code,
            resolution_status: body.status,
            story_action: body.story_action ?? null,
            story_status_after: storyStatusAfter,
            comment_status_after: commentStatusAfter,
            remaining_open_urgent_reports: remainingOpenUrgentReports,
            note: normalizedNote,
          }),
          nowIso,
        ],
      );

      return ResolveReportResponseSchema.parse({
        id: report.id,
        status: body.status,
        target_type: report.target_type,
        target_id: report.target_id,
        story_status: storyStatusAfter,
        resolved_at: nowIso,
      });
    });

    if (shouldRefreshMap) {
      this.mapRefresh?.markDirty();
    }
    if (revalidateTarget) {
      void this.webRevalidate?.revalidateStory(revalidateTarget).catch(() => {});
    }

    return result;
  }

  async suspendUser(params: {
    actor: AuthenticatedActor;
    targetUserId: string;
    rawBody: unknown;
  }): Promise<AdminSuspendUserResponse> {
    const body = AdminSuspendUserBodySchema.parse(params.rawBody);
    const actorId = params.actor.id.toLowerCase();
    const targetUserId = params.targetUserId.toLowerCase();
    const reason = body.reason.normalize("NFC");

    if (actorId === targetUserId) {
      throw new AppError("FORBIDDEN", "Không thể tự khóa tài khoản của chính mình.");
    }

    const now = this.clock.now();
    const nowIso = now.toISOString();

    return this.db.transaction(async (tx) => {
      const userRes = await tx.query<{
        id: string;
        role: "MEMBER" | "MODERATOR" | "ADMIN";
        status: "ACTIVE" | "SUSPENDED" | "DELETED";
        posting_suspended_until: string | Date | null;
      }>(
        `SELECT id, role, status, posting_suspended_until
           FROM users
          WHERE id = $1::uuid
          FOR UPDATE`,
        [targetUserId],
      );
      const target = userRes.rows[0];
      if (!target || target.status === "DELETED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản cần xử lý.");
      }
      if (params.actor.role === "MODERATOR" && target.role === "ADMIN") {
        throw new AppError("FORBIDDEN", "Kiểm duyệt viên không được khóa tài khoản quản trị viên.");
      }

      let nextStatus: "ACTIVE" | "SUSPENDED" | "DELETED" = target.status;
      let nextPostingUntilIso: string | null = target.posting_suspended_until
        ? new Date(target.posting_suspended_until).toISOString()
        : null;
      let revokedCount = 0;

      if (body.scope === "ACCOUNT") {
        nextStatus = "SUSPENDED";
        await tx.query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1::uuid`, [target.id]);
        const revokedRes = await tx.query<{ id: string }>(
          `UPDATE refresh_tokens
              SET revoked_at = $2::timestamptz
            WHERE user_id = $1::uuid
              AND revoked_at IS NULL
           RETURNING id`,
          [target.id, nowIso],
        );
        revokedCount = revokedRes.rows.length;
      } else {
        const days = body.days ?? 1;
        nextPostingUntilIso = new Date(now.getTime() + days * DAY_MS).toISOString();
        await tx.query(
          `UPDATE users
              SET posting_suspended_until = $2::timestamptz
            WHERE id = $1::uuid`,
          [target.id, nextPostingUntilIso],
        );
      }

      await tx.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, $2::varchar, 'USER', $3::uuid, $4::jsonb, $5::timestamptz)`,
        [
          actorId,
          body.scope === "ACCOUNT" ? "USER_ACCOUNT_SUSPENDED" : "USER_POSTING_SUSPENDED",
          target.id,
          JSON.stringify({
            scope: body.scope,
            days: body.days ?? null,
            posting_suspended_until: nextPostingUntilIso,
            revoked_refresh_tokens: revokedCount,
            reason,
          }),
          nowIso,
        ],
      );

      return AdminSuspendUserResponseSchema.parse({
        user_id: target.id,
        status: nextStatus,
        posting_suspended_until: nextPostingUntilIso,
        revoked_refresh_tokens: revokedCount,
      });
    });
  }

  async restoreUser(params: {
    actor: AuthenticatedActor;
    targetUserId: string;
    rawBody: unknown;
  }): Promise<AdminRestoreUserResponse> {
    const body = AdminRestoreUserBodySchema.parse(params.rawBody);
    const actorId = params.actor.id.toLowerCase();
    const targetUserId = params.targetUserId.toLowerCase();
    const reason = body.reason.normalize("NFC");
    const nowIso = this.clock.now().toISOString();

    return this.db.transaction(async (tx) => {
      const userRes = await tx.query<{
        id: string;
        role: "MEMBER" | "MODERATOR" | "ADMIN";
        status: "ACTIVE" | "SUSPENDED" | "DELETED";
        posting_suspended_until: string | Date | null;
      }>(
        `SELECT id, role, status, posting_suspended_until
           FROM users
          WHERE id = $1::uuid
          FOR UPDATE`,
        [targetUserId],
      );
      const target = userRes.rows[0];
      if (!target || target.status === "DELETED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản có thể khôi phục.");
      }
      if (params.actor.role === "MODERATOR" && target.role === "ADMIN") {
        throw new AppError(
          "FORBIDDEN",
          "Kiểm duyệt viên không được thay đổi trạng thái tài khoản quản trị viên.",
        );
      }

      await tx.query(
        `UPDATE users
            SET status = 'ACTIVE',
                posting_suspended_until = NULL
          WHERE id = $1::uuid`,
        [target.id],
      );

      await tx.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, 'USER_RESTORED', 'USER', $2::uuid, $3::jsonb, $4::timestamptz)`,
        [
          actorId,
          target.id,
          JSON.stringify({
            previous_status: target.status,
            previous_posting_suspended_until: target.posting_suspended_until
              ? new Date(target.posting_suspended_until).toISOString()
              : null,
            reason,
          }),
          nowIso,
        ],
      );

      return AdminRestoreUserResponseSchema.parse({
        user_id: target.id,
        status: "ACTIVE",
        posting_suspended_until: null,
      });
    });
  }
}
