import { isIP } from "node:net";
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  type CommentAuthor,
  CommentAuthorSchema,
  type CommentItem,
  CommentItemSchema,
  type CommentPage,
  CommentPageSchema,
  type CommentStatus,
  CommentStatusSchema,
  type CommentZone,
  CommentZoneSchema,
  type CreateCommentBody,
  CreateCommentBodySchema,
  checkCommentHardRules,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { type AuthenticatedActor, CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

export {
  type CommentAuthor,
  CommentAuthorSchema,
  type CommentItem,
  CommentItemSchema,
  type CommentPage,
  CommentPageSchema,
  type CommentStatus,
  CommentStatusSchema,
  type CommentZone,
  CommentZoneSchema,
  type CreateCommentBody,
  CreateCommentBodySchema,
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_COMMENT_LIMIT = 20;
const MAX_COMMENT_LIMIT = 50;
const ANONYMOUS_AUTHOR_NAME = "Người kể ẩn danh";

interface CommentRow {
  id: string;
  story_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  is_spoiler_zone: boolean;
  status: CommentStatus;
  created_at: string | Date;
  created_at_cursor?: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  author_status: string;
}

interface DecodedCommentCursor {
  createdAt: string;
  id: string;
}

function sanitizeIpAddress(ip: string | null | undefined): string | null {
  const trimmed = ip?.trim();
  if (!trimmed) return null;
  const normalized =
    trimmed.startsWith("::ffff:") && isIP(trimmed.slice(7)) === 4 ? trimmed.slice(7) : trimmed;
  return isIP(normalized) !== 0 ? normalized : null;
}

function sanitizeUserAgent(userAgent: string | null | undefined): string | null {
  const trimmed = userAgent?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 300);
}

function encodeCommentCursor(createdAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ c: createdAt, i: id }), "utf8").toString("base64url");
}

function decodeCommentCursor(rawCursor: string): DecodedCommentCursor {
  const trimmed = rawCursor.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, "base64url").toString("utf8")) as {
      c?: unknown;
      i?: unknown;
    };
    if (
      typeof parsed?.c !== "string" ||
      typeof parsed?.i !== "string" ||
      !UUID_REGEX.test(parsed.i) ||
      Number.isNaN(Date.parse(parsed.c))
    ) {
      throw new Error("invalid cursor");
    }
    return {
      createdAt: parsed.c,
      id: parsed.i.toLowerCase(),
    };
  } catch {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
}

function toCommentItem(row: CommentRow): CommentItem {
  const isDeleted = row.author_status === "DELETED";
  const author: CommentAuthor = isDeleted
    ? {
        id: row.user_id,
        username: `deleted_${row.user_id.replace(/-/g, "").slice(0, 12)}`,
        display_name: ANONYMOUS_AUTHOR_NAME,
        avatar_url: null,
        is_deleted: true,
      }
    : {
        id: row.user_id,
        username: row.author_username,
        display_name: row.author_display_name,
        avatar_url: row.author_avatar_url,
        is_deleted: false,
      };

  return CommentItemSchema.parse({
    id: row.id,
    story_id: row.story_id,
    user_id: row.user_id,
    parent_id: row.parent_id,
    body: row.body,
    is_spoiler_zone: Boolean(row.is_spoiler_zone),
    status: row.status,
    created_at: new Date(row.created_at).toISOString(),
    author,
  });
}

/**
 * Service bình luận hai tầng chống lộ kết (docs/06 mục 3.3, 5.3 & docs/15 S5-03).
 * Tầng `spoiler` luôn kiểm tra quyền mở khóa hoặc tác giả TRƯỚC khi truy vấn bình luận.
 */
@Injectable()
export class CommentsService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async listComments(params: {
    storyId: string;
    zone: CommentZone;
    viewer: AuthenticatedActor | null;
    cursor?: string;
    limit?: number;
  }): Promise<CommentPage> {
    const storyId = params.storyId.toLowerCase();
    const viewerId = params.viewer ? params.viewer.id.toLowerCase() : null;
    const isSpoiler = params.zone === "spoiler";

    // Rào chắn 1: khách gọi tầng spoiler → 401 ngay trước mọi truy vấn bình luận.
    if (isSpoiler && viewerId === null) {
      throw new AppError(
        "UNAUTHENTICATED",
        "Vui lòng đăng nhập và mở khóa câu chuyện để xem tầng bàn luận sau khi đọc.",
      );
    }

    const limit = Math.min(
      MAX_COMMENT_LIMIT,
      Math.max(1, Math.trunc(params.limit ?? DEFAULT_COMMENT_LIMIT)),
    );
    const decodedCursor = params.cursor ? decodeCommentCursor(params.cursor) : null;

    // Rào chắn 2: kiểm tra truyện tồn tại, PUBLISHED (hoặc tác giả xem truyện mình) và không bị chặn hai chiều.
    const storyRes = await this.db.query<{
      id: string;
      author_id: string;
      status: string;
      is_blocked: boolean;
    }>(
      `SELECT s.id,
              s.author_id,
              s.status,
              CASE
                WHEN $2::uuid IS NULL THEN false
                ELSE EXISTS (
                  SELECT 1
                    FROM user_blocks b
                   WHERE (b.blocker_id = $2::uuid AND b.blocked_id = s.author_id)
                      OR (b.blocker_id = s.author_id AND b.blocked_id = $2::uuid)
                )
              END AS is_blocked
         FROM stories s
        WHERE s.id = $1::uuid
        LIMIT 1`,
      [storyId, viewerId],
    );
    const story = storyRes.rows[0];
    if (!story || story.status === "REMOVED") {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    const isAuthor = viewerId !== null && story.author_id.toLowerCase() === viewerId;
    if (story.status !== "PUBLISHED" && !isAuthor) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }
    if (viewerId !== null && !isAuthor && story.is_blocked) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    // Rào chắn 3: tầng spoiler PHẢI kiểm tra tác giả hoặc story_unlocks TRƯỚC khi chạy câu lệnh đọc comments.
    if (isSpoiler && !isAuthor && viewerId !== null) {
      const unlockRes = await this.db.query<{ id: string }>(
        `SELECT id
           FROM story_unlocks
          WHERE user_id = $1::uuid
            AND story_id = $2::uuid
          LIMIT 1`,
        [viewerId, storyId],
      );
      if (unlockRes.rows.length === 0) {
        throw new AppError(
          "STORY_LOCKED",
          "Bạn cần mở khóa câu chuyện trước khi xem bình luận tầng bàn luận sâu.",
        );
      }
    }

    const res = await this.db.query<CommentRow>(
      `SELECT c.id,
              c.story_id,
              c.user_id,
              c.parent_id,
              c.body,
              c.is_spoiler_zone,
              c.status,
              c.created_at,
              to_char(c.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_cursor,
              u.username AS author_username,
              u.display_name AS author_display_name,
              u.avatar_url AS author_avatar_url,
              u.status AS author_status
         FROM comments c
         JOIN users u ON u.id = c.user_id
        WHERE c.story_id = $1::uuid
          AND c.is_spoiler_zone = $2::boolean
          AND c.status = 'VISIBLE'
          AND ($3::uuid IS NULL OR NOT EXISTS (
                SELECT 1
                  FROM user_blocks b
                 WHERE (b.blocker_id = $3::uuid AND b.blocked_id = c.user_id)
                    OR (b.blocker_id = c.user_id AND b.blocked_id = $3::uuid)
              ))
          AND ($4::timestamptz IS NULL OR (c.created_at, c.id) < ($4::timestamptz, $5::uuid))
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT $6::int`,
      [
        storyId,
        isSpoiler,
        viewerId,
        decodedCursor?.createdAt ?? null,
        decodedCursor?.id ?? null,
        limit + 1,
      ],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow?.created_at_cursor
        ? encodeCommentCursor(lastRow.created_at_cursor, lastRow.id)
        : null;

    return CommentPageSchema.parse({
      items: pageRows.map(toCommentItem),
      next_cursor: nextCursor,
    });
  }

  async createComment(params: {
    actor: AuthenticatedActor;
    storyId: string;
    idempotencyKey: string;
    rawBody: unknown;
    ip: string | null;
    userAgent: string | null;
  }): Promise<CommentItem> {
    const parsed = CreateCommentBodySchema.parse(params.rawBody);
    const normalizedBody = parsed.body.normalize("NFC");
    const actorId = params.actor.id.toLowerCase();
    const storyId = params.storyId.toLowerCase();
    const commentId = params.idempotencyKey.toLowerCase();
    const now = this.clock.now();

    // Kiểm tra quyền đăng sớm (và sẽ kiểm tra lại sau khi khóa ví bên trong giao dịch).
    if (!params.actor.phoneVerifiedAt) {
      throw new AppError(
        "PHONE_VERIFICATION_REQUIRED",
        "Vui lòng xác thực số điện thoại trước khi bình luận.",
      );
    }
    if (params.actor.postingSuspendedUntil && params.actor.postingSuspendedUntil > now) {
      throw new AppError(
        "POSTING_SUSPENDED",
        "Quyền bình luận của bạn đang tạm khóa; vui lòng thử lại sau khi hết thời hạn.",
        { posting_suspended_until: params.actor.postingSuspendedUntil.toISOString() },
      );
    }

    const safeIp = sanitizeIpAddress(params.ip);
    const safeUserAgent = sanitizeUserAgent(params.userAgent);
    const nowIso = now.toISOString();
    const hourWindowStartIso = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

    const assertReplayMatches = (
      existing: CommentRow,
      expectedParentId: string | null,
      expectedIsSpoilerZone: boolean,
    ): void => {
      if (
        existing.user_id.toLowerCase() !== actorId ||
        existing.story_id.toLowerCase() !== storyId
      ) {
        throw new AppError("FORBIDDEN", "Khóa chống trùng đã được sử dụng cho yêu cầu khác.");
      }
      const existingParentId = existing.parent_id ? existing.parent_id.toLowerCase() : null;
      if (
        existing.body !== normalizedBody ||
        existingParentId !== expectedParentId ||
        Boolean(existing.is_spoiler_zone) !== expectedIsSpoilerZone
      ) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Khóa chống trùng (Idempotency-Key) không khớp nội dung bình luận trước đó.",
        );
      }
    };

    return this.db.transaction(async (tx) => {
      // Khóa dòng ví làm mutex theo người dùng (docs/15 mục 2.6).
      const walletLock = await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [
        actorId,
      ]);
      if (walletLock.rows.length !== 1) {
        throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ để gửi bình luận.");
      }

      const userRes = await tx.query<{
        username: string;
        display_name: string;
        avatar_url: string | null;
        status: string;
        phone_verified_at: string | Date | null;
        posting_suspended_until: string | Date | null;
      }>(
        `SELECT username, display_name, avatar_url, status, phone_verified_at, posting_suspended_until
           FROM users
          WHERE id = $1::uuid
          LIMIT 1`,
        [actorId],
      );
      const user = userRes.rows[0];
      if (user?.status !== "ACTIVE") {
        throw new AppError("FORBIDDEN", "Tài khoản không ở trạng thái hoạt động.");
      }
      if (!user.phone_verified_at) {
        throw new AppError(
          "PHONE_VERIFICATION_REQUIRED",
          "Vui lòng xác thực số điện thoại trước khi bình luận.",
        );
      }
      if (user.posting_suspended_until && new Date(user.posting_suspended_until) > now) {
        throw new AppError(
          "POSTING_SUSPENDED",
          "Quyền bình luận của bạn đang tạm khóa; vui lòng thử lại sau khi hết thời hạn.",
          { posting_suspended_until: new Date(user.posting_suspended_until).toISOString() },
        );
      }

      // Kiểm tra truyện PUBLISHED và không bị chặn 2 chiều NGAY TRONG GIAO DỊCH (chống TOCTOU).
      const storyRes = await tx.query<{
        id: string;
        author_id: string;
        status: string;
        is_blocked: boolean;
      }>(
        `SELECT s.id,
                s.author_id,
                s.status,
                EXISTS (
                  SELECT 1
                    FROM user_blocks b
                   WHERE (b.blocker_id = $2::uuid AND b.blocked_id = s.author_id)
                      OR (b.blocker_id = s.author_id AND b.blocked_id = $2::uuid)
                ) AS is_blocked
           FROM stories s
          WHERE s.id = $1::uuid
          LIMIT 1`,
        [storyId, actorId],
      );
      const story = storyRes.rows[0];
      if (story?.status !== "PUBLISHED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }
      const isAuthor = story.author_id.toLowerCase() === actorId;
      if (!isAuthor && story.is_blocked) {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }

      // Xác định quyền truy cập tầng spoiler bên trong cùng giao dịch.
      let hasSpoilerAccess = isAuthor;
      if (!hasSpoilerAccess) {
        const unlockRes = await tx.query<{ id: string }>(
          `SELECT id
             FROM story_unlocks
            WHERE user_id = $1::uuid
              AND story_id = $2::uuid
            LIMIT 1`,
          [actorId, storyId],
        );
        hasSpoilerAccess = unlockRes.rows.length > 0;
      }

      // Nếu gửi trực tiếp vào tầng spoiler khi chưa mở khóa → chặn 403 STORY_LOCKED ngay trước khi đọc parent_id.
      if (parsed.is_spoiler_zone && !hasSpoilerAccess) {
        throw new AppError(
          "STORY_LOCKED",
          "Bạn cần mở khóa câu chuyện trước khi gửi bình luận ở tầng bàn luận sâu.",
        );
      }

      // Xác định cây tối đa 2 cấp và tầng bình luận hiệu lực (chống oracle tầng spoiler / chặn / ẩn / khác truyện).
      let effectiveParentId: string | null = null;
      let effectiveIsSpoilerZone = parsed.is_spoiler_zone;
      if (parsed.parent_id) {
        const requestedParentId = parsed.parent_id.toLowerCase();
        const parentRes = await tx.query<{
          id: string;
          story_id: string;
          user_id: string;
          parent_id: string | null;
          is_spoiler_zone: boolean;
          status: string;
          is_blocked: boolean;
          parent_story_status: string;
          parent_story_author_id: string;
          is_parent_story_blocked: boolean;
          has_parent_story_unlock: boolean;
        }>(
          `SELECT c.id,
                  c.story_id,
                  c.user_id,
                  c.parent_id,
                  c.is_spoiler_zone,
                  c.status,
                  EXISTS (
                    SELECT 1
                      FROM user_blocks b
                     WHERE (b.blocker_id = $2::uuid AND b.blocked_id = c.user_id)
                        OR (b.blocker_id = c.user_id AND b.blocked_id = $2::uuid)
                  ) AS is_blocked,
                  ps.status AS parent_story_status,
                  ps.author_id AS parent_story_author_id,
                  EXISTS (
                    SELECT 1
                      FROM user_blocks b
                     WHERE (b.blocker_id = $2::uuid AND b.blocked_id = ps.author_id)
                        OR (b.blocker_id = ps.author_id AND b.blocked_id = $2::uuid)
                  ) AS is_parent_story_blocked,
                  EXISTS (
                    SELECT 1
                      FROM story_unlocks su
                     WHERE su.user_id = $2::uuid
                       AND su.story_id = ps.id
                  ) AS has_parent_story_unlock
             FROM comments c
             JOIN stories ps ON ps.id = c.story_id
            WHERE c.id = $1::uuid
            LIMIT 1`,
          [requestedParentId, actorId],
        );
        const parent = parentRes.rows[0];
        if (!parent) {
          throw new AppError("NOT_FOUND", "Không tìm thấy bình luận cha để trả lời.");
        }

        if (parent.story_id.toLowerCase() !== storyId) {
          // Chỉ trả 422 khi người gọi thật sự có quyền nhìn thấy bình luận cha ở truyện kia;
          // ngược lại trả 404 để tránh dò tồn tại UUID bình luận ở truyện khác / tầng spoiler chưa mở khóa.
          const isParentStoryAuthor = parent.parent_story_author_id.toLowerCase() === actorId;
          const canSeeCrossStoryParent =
            parent.parent_story_status === "PUBLISHED" &&
            parent.status === "VISIBLE" &&
            !parent.is_blocked &&
            (isParentStoryAuthor || !parent.is_parent_story_blocked) &&
            (!parent.is_spoiler_zone || isParentStoryAuthor || parent.has_parent_story_unlock);
          if (!canSeeCrossStoryParent) {
            throw new AppError("NOT_FOUND", "Không tìm thấy bình luận cha để trả lời.");
          }
          throw new AppError("VALIDATION_FAILED", "Bình luận cha không thuộc câu chuyện này.");
        }

        // Luôn kiểm quyền mở khóa tầng spoiler TRƯỚC khi kiểm trạng thái ẩn/chặn của bình luận cha
        // để người chưa mở khóa không thể dò xem bình luận spoiler bị ẩn hay bị chặn.
        if (parent.is_spoiler_zone && !hasSpoilerAccess) {
          throw new AppError(
            "STORY_LOCKED",
            "Bạn cần mở khóa câu chuyện trước khi gửi bình luận ở tầng bàn luận sâu.",
          );
        }

        if (parent.status !== "VISIBLE" || parent.is_blocked) {
          throw new AppError("NOT_FOUND", "Không tìm thấy bình luận cha để trả lời.");
        }

        effectiveParentId = parent.parent_id ? parent.parent_id.toLowerCase() : parent.id.toLowerCase();
        // Buộc bình luận trả lời nằm cùng tầng với dòng cha để không bao giờ rò rỉ bàn luận sâu ra tầng công khai.
        effectiveIsSpoilerZone = Boolean(parent.is_spoiler_zone);
      }

      // Kiểm tra chống trùng theo Idempotency-Key trước khi tính hạn mức 10 bình luận/giờ.
      const existingRes = await tx.query<CommentRow>(
        `SELECT c.id,
                c.story_id,
                c.user_id,
                c.parent_id,
                c.body,
                c.is_spoiler_zone,
                c.status,
                c.created_at,
                u.username AS author_username,
                u.display_name AS author_display_name,
                u.avatar_url AS author_avatar_url,
                u.status AS author_status
           FROM comments c
           JOIN users u ON u.id = c.user_id
          WHERE c.id = $1::uuid
          LIMIT 1`,
        [commentId],
      );
      const existing = existingRes.rows[0];
      if (existing) {
        assertReplayMatches(existing, effectiveParentId, effectiveIsSpoilerZone);
        return toCommentItem(existing);
      }

      // Luật cứng cho bình luận (không qua LLM) — vi phạm trả 422 CONTENT_RULE_VIOLATION, KHÔNG ghi DB.
      const hardRuleIssues = checkCommentHardRules(normalizedBody);
      if (hardRuleIssues.length > 0) {
        const hasReject = hardRuleIssues.some((issue) => issue.action === "REJECT");
        throw new AppError(
          "CONTENT_RULE_VIOLATION",
          "Bình luận có nội dung không phù hợp với quy tắc cộng đồng của Nghe Kể.",
          {
            action: hasReject ? "REJECT" : "REVISE",
            issues: hardRuleIssues.map((issue) => ({
              ...issue,
              action: issue.action ?? "REVISE",
            })),
          },
        );
      }

      // Giới hạn 10 bình luận trong 60 phút gần nhất.
      const hourlyCountRes = await tx.query<{ n: number }>(
        `SELECT count(*)::int AS n
           FROM comments
          WHERE user_id = $1::uuid
            AND created_at >= $2::timestamptz`,
        [actorId, hourWindowStartIso],
      );
      if ((hourlyCountRes.rows[0]?.n ?? 0) >= BUSINESS_RULES.HOURLY_COMMENT_LIMIT) {
        throw new AppError(
          "RATE_LIMITED",
          `Bạn đã gửi tối đa ${BUSINESS_RULES.HOURLY_COMMENT_LIMIT} bình luận trong 60 phút gần nhất; vui lòng thử lại sau.`,
        );
      }

      const insertedRes = await tx.query<{
        id: string;
        story_id: string;
        user_id: string;
        parent_id: string | null;
        body: string;
        is_spoiler_zone: boolean;
        status: CommentStatus;
        created_at: string | Date;
      }>(
        `INSERT INTO comments (
           id, story_id, user_id, parent_id, body, is_spoiler_zone, status, created_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6::boolean, 'VISIBLE', $7::timestamptz
         )
         ON CONFLICT (id) DO NOTHING
         RETURNING id, story_id, user_id, parent_id, body, is_spoiler_zone, status, created_at`,
        [
          commentId,
          storyId,
          actorId,
          effectiveParentId,
          normalizedBody,
          effectiveIsSpoilerZone,
          nowIso,
        ],
      );
      const inserted = insertedRes.rows[0];
      if (!inserted) {
        const replayedRes = await tx.query<CommentRow>(
          `SELECT c.id,
                  c.story_id,
                  c.user_id,
                  c.parent_id,
                  c.body,
                  c.is_spoiler_zone,
                  c.status,
                  c.created_at,
                  u.username AS author_username,
                  u.display_name AS author_display_name,
                  u.avatar_url AS author_avatar_url,
                  u.status AS author_status
             FROM comments c
             JOIN users u ON u.id = c.user_id
            WHERE c.id = $1::uuid
            LIMIT 1`,
          [commentId],
        );
        const replayed = replayedRes.rows[0];
        if (!replayed) {
          throw new AppError("FORBIDDEN", "Khóa chống trùng đã được sử dụng cho yêu cầu khác.");
        }
        assertReplayMatches(replayed, effectiveParentId, effectiveIsSpoilerZone);
        return toCommentItem(replayed);
      }

      await tx.query(
        `UPDATE stories
            SET comment_count = comment_count + 1
          WHERE id = $1::uuid`,
        [storyId],
      );

      await tx.query(
        `INSERT INTO compliance_security_logs (
           user_id, action_type, ip_address, user_agent, reference_id, created_at, purge_after
         ) VALUES (
           $1::uuid,
           'COMMENT_POSTED',
           $2::inet,
           $3::varchar,
           $4::uuid,
           $5::timestamptz,
           $5::timestamptz + make_interval(months => $6::int)
         )`,
        [
          actorId,
          safeIp,
          safeUserAgent,
          inserted.id,
          nowIso,
          BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS,
        ],
      );

      return toCommentItem({
        ...inserted,
        author_username: user.username,
        author_display_name: user.display_name,
        author_avatar_url: user.avatar_url,
        author_status: user.status,
      });
    });
  }

  async hideCommentByAuthor(params: {
    actor: AuthenticatedActor;
    commentId: string;
  }): Promise<{ ok: true }> {
    const actorId = params.actor.id.toLowerCase();
    const commentId = params.commentId.toLowerCase();
    const nowIso = this.clock.now().toISOString();

    return this.db.transaction(async (tx) => {
      const res = await tx.query<{
        id: string;
        story_id: string;
        user_id: string;
        status: CommentStatus;
        author_id: string;
      }>(
        `SELECT c.id,
                c.story_id,
                c.user_id,
                c.status,
                s.author_id
           FROM comments c
           JOIN stories s ON s.id = c.story_id
          WHERE c.id = $1::uuid
          FOR UPDATE OF c`,
        [commentId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new AppError("NOT_FOUND", "Không tìm thấy bình luận.");
      }
      if (row.author_id.toLowerCase() !== actorId) {
        throw new AppError("FORBIDDEN", "Chỉ tác giả của câu chuyện mới được ẩn bình luận này.");
      }
      if (row.status === "DELETED") {
        throw new AppError("NOT_FOUND", "Bình luận đã bị xóa.");
      }
      if (row.status === "HIDDEN_MOD") {
        return { ok: true };
      }

      await tx.query(`UPDATE comments SET status = 'HIDDEN_MOD' WHERE id = $1::uuid`, [row.id]);
      if (row.status === "VISIBLE") {
        await tx.query(
          `UPDATE stories
              SET comment_count = GREATEST(comment_count - 1, 0)
            WHERE id = $1::uuid`,
          [row.story_id],
        );
      }

      await tx.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, 'COMMENT_HIDDEN_BY_AUTHOR', 'COMMENT', $2::uuid, $3::jsonb, $4::timestamptz)`,
        [
          actorId,
          row.id,
          JSON.stringify({
            story_id: row.story_id,
            comment_user_id: row.user_id,
            previous_status: row.status,
          }),
          nowIso,
        ],
      );

      return { ok: true };
    });
  }

  async deleteOwnComment(params: {
    actor: AuthenticatedActor;
    commentId: string;
  }): Promise<{ ok: true }> {
    const actorId = params.actor.id.toLowerCase();
    const commentId = params.commentId.toLowerCase();

    return this.db.transaction(async (tx) => {
      const res = await tx.query<{
        id: string;
        story_id: string;
        user_id: string;
        status: CommentStatus;
      }>(
        `SELECT id, story_id, user_id, status
           FROM comments
          WHERE id = $1::uuid
          FOR UPDATE`,
        [commentId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new AppError("NOT_FOUND", "Không tìm thấy bình luận.");
      }
      if (row.user_id.toLowerCase() !== actorId) {
        throw new AppError("FORBIDDEN", "Bạn chỉ có thể xóa bình luận do chính mình viết.");
      }
      if (row.status === "DELETED") {
        return { ok: true };
      }

      await tx.query(`UPDATE comments SET status = 'DELETED', body = '' WHERE id = $1::uuid`, [
        row.id,
      ]);
      if (row.status === "VISIBLE") {
        await tx.query(
          `UPDATE stories
              SET comment_count = GREATEST(comment_count - 1, 0)
            WHERE id = $1::uuid`,
          [row.story_id],
        );
      }

      return { ok: true };
    });
  }
}
