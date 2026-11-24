import { Inject, Injectable } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  type BookmarkItem,
  BookmarkItemSchema,
  type BookmarkResult,
  BookmarkResultSchema,
  type BookmarksPage,
  BookmarksPageSchema,
  type FollowResult,
  FollowResultSchema,
  type ReactionResult,
  ReactionResultSchema,
  type SetReactionBody,
  SetReactionBodySchema,
  type SocialReactionType,
  SocialReactionTypeSchema,
} from "@nghe-ke/shared";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";

export {
  type BookmarkItem,
  BookmarkItemSchema,
  type BookmarkResult,
  BookmarkResultSchema,
  type BookmarksPage,
  BookmarksPageSchema,
  type FollowResult,
  FollowResultSchema,
  type ReactionResult,
  ReactionResultSchema,
  type SetReactionBody,
  SetReactionBodySchema,
  type SocialReactionType,
  SocialReactionTypeSchema,
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_BOOKMARKS_LIMIT = 20;
const MAX_BOOKMARKS_LIMIT = 50;
const ANONYMOUS_AUTHOR_NAME = "Người kể ẩn danh";

interface TargetUserRow {
  id: string;
  status: string;
  is_blocked: boolean;
}

interface TargetStoryRow {
  id: string;
  author_id: string;
  status: string;
  is_blocked: boolean;
}

interface BookmarkRow {
  id: string;
  author_id: string;
  slug: string;
  title: string;
  category: string;
  origin_declaration: string;
  location_type: string;
  lat: number | string;
  lng: number | string;
  unlock_radius_m: number | string;
  province_code: string;
  province_name: string;
  ward_display_name: string;
  place_label: string;
  hook_preview_content: string;
  word_count: number | string;
  reading_time_sec: number | string;
  cover_image_url: string | null;
  reaction_count: number | string;
  comment_count: number | string;
  trending_score: number | string;
  published_at: string | Date;
  bookmarked_at: string | Date;
  bookmarked_at_cursor: string;
  author_user_id: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  author_is_system_account: boolean;
  author_is_founding_creator: boolean;
  author_status: string;
  unlock_state: string;
  my_reaction: string | null;
  following_author: boolean;
}

interface BookmarkCursor {
  bookmarkedAt: string;
  storyId: string;
}

function encodeBookmarkCursor(bookmarkedAt: string, storyId: string): string {
  return Buffer.from(JSON.stringify({ k: "bm", t: bookmarkedAt, s: storyId }), "utf8").toString(
    "base64url",
  );
}

function decodeBookmarkCursor(raw: string): BookmarkCursor {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, "base64url").toString("utf8")) as {
      k?: unknown;
      t?: unknown;
      s?: unknown;
    };
    if (
      parsed?.k !== "bm" ||
      typeof parsed.t !== "string" ||
      Number.isNaN(Date.parse(parsed.t)) ||
      typeof parsed.s !== "string" ||
      !UUID_REGEX.test(parsed.s)
    ) {
      throw new Error("invalid bookmark cursor");
    }
    return {
      bookmarkedAt: parsed.t,
      storyId: parsed.s.toLowerCase(),
    };
  } catch {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
}

function buildAuthorCard(row: BookmarkRow) {
  if (row.author_status === "DELETED") {
    const anonSuffix = row.author_user_id.replace(/-/g, "").slice(0, 12);
    return {
      id: row.author_user_id,
      username: `deleted_${anonSuffix}`,
      display_name: ANONYMOUS_AUTHOR_NAME,
      avatar_url: null,
      is_system_account: false,
      is_founding_creator: false,
      is_deleted: true,
    };
  }
  return {
    id: row.author_user_id,
    username: row.author_username,
    display_name: row.author_display_name,
    avatar_url: row.author_avatar_url,
    is_system_account: Boolean(row.author_is_system_account),
    is_founding_creator: Boolean(row.author_is_founding_creator),
    is_deleted: false,
  };
}

/**
 * Dịch vụ tương tác xã hội: Theo dõi, Biểu cảm & Lưu truyện (docs/06 mục 5.3 & docs/15 S5-02).
 * - Tất cả thao tác `PUT` / `DELETE` lặp lại an toàn (idempotent).
 * - Biểu cảm cập nhật `stories.reaction_count` từ `count(*)` trong cùng một giao dịch có khóa dòng.
 */
@Injectable()
export class SocialService {
  constructor(@Inject(SQL_EXECUTOR) private readonly db: SqlExecutor) {}

  async follow(actorId: string, targetUserId: string): Promise<FollowResult> {
    const me = actorId.toLowerCase();
    const target = targetUserId.toLowerCase();
    if (me === target) {
      throw new AppError("VALIDATION_FAILED", "Bạn không thể tự theo dõi chính mình.");
    }

    const res = await this.db.query<TargetUserRow>(
      `SELECT u.id,
              u.status,
              EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = u.id)
                    OR (ub.blocker_id = u.id AND ub.blocked_id = $1::uuid)
              ) AS is_blocked
         FROM users u
        WHERE u.id = $2::uuid
        LIMIT 1`,
      [me, target],
    );
    const row = res.rows[0];
    if (row?.status !== "ACTIVE" || row.is_blocked) {
      throw new AppError("NOT_FOUND", "Không tìm thấy người dùng.");
    }

    await this.db.query(
      `INSERT INTO social_follows (follower_id, followee_id)
       VALUES ($1::uuid, $2::uuid)
       ON CONFLICT (follower_id, followee_id) DO NOTHING`,
      [me, target],
    );

    return FollowResultSchema.parse({ ok: true, following: true });
  }

  async unfollow(actorId: string, targetUserId: string): Promise<FollowResult> {
    const me = actorId.toLowerCase();
    const target = targetUserId.toLowerCase();
    if (me === target) {
      throw new AppError("VALIDATION_FAILED", "Không thể hủy theo dõi chính mình.");
    }

    await this.db.query(
      `DELETE FROM social_follows
        WHERE follower_id = $1::uuid
          AND followee_id = $2::uuid`,
      [me, target],
    );

    return FollowResultSchema.parse({ ok: true, following: false });
  }

  async setReaction(actorId: string, storyId: string, rawBody: unknown): Promise<ReactionResult> {
    const input = SetReactionBodySchema.parse(rawBody);
    const me = actorId.toLowerCase();
    const targetStoryId = storyId.toLowerCase();

    return this.db.transaction(async (tx) => {
      const storyRes = await tx.query<TargetStoryRow>(
        `SELECT s.id,
                s.author_id,
                s.status,
                EXISTS (
                  SELECT 1
                    FROM user_blocks ub
                   WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                      OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
                ) AS is_blocked
           FROM stories s
          WHERE s.id = $1::uuid
            FOR UPDATE`,
        [targetStoryId, me],
      );
      const story = storyRes.rows[0];
      if (story?.status !== "PUBLISHED" || (story.author_id.toLowerCase() !== me && story.is_blocked)) {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }

      await tx.query(
        `INSERT INTO story_reactions (user_id, story_id, reaction_type)
         VALUES ($1::uuid, $2::uuid, $3::varchar)
         ON CONFLICT (user_id, story_id)
         DO UPDATE SET reaction_type = EXCLUDED.reaction_type`,
        [me, targetStoryId, input.reaction_type],
      );

      const countRes = await tx.query<{ reaction_count: number | string }>(
        `UPDATE stories
            SET reaction_count = (
                  SELECT count(*)::int
                    FROM story_reactions
                   WHERE story_id = $1::uuid
                )
          WHERE id = $1::uuid
         RETURNING reaction_count`,
        [targetStoryId],
      );

      return ReactionResultSchema.parse({
        ok: true,
        reaction_type: input.reaction_type,
        reaction_count: Number(countRes.rows[0]?.reaction_count ?? 0),
      });
    });
  }

  async removeReaction(actorId: string, storyId: string): Promise<ReactionResult> {
    const me = actorId.toLowerCase();
    const targetStoryId = storyId.toLowerCase();

    return this.db.transaction(async (tx) => {
      const storyRes = await tx.query<TargetStoryRow>(
        `SELECT s.id,
                s.author_id,
                s.status,
                EXISTS (
                  SELECT 1
                    FROM user_blocks ub
                   WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                      OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
                ) AS is_blocked
           FROM stories s
          WHERE s.id = $1::uuid
            FOR UPDATE`,
        [targetStoryId, me],
      );
      const story = storyRes.rows[0];
      if (story?.status !== "PUBLISHED" || (story.author_id.toLowerCase() !== me && story.is_blocked)) {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }

      await tx.query(
        `DELETE FROM story_reactions
          WHERE user_id = $1::uuid
            AND story_id = $2::uuid`,
        [me, targetStoryId],
      );

      const countRes = await tx.query<{ reaction_count: number | string }>(
        `UPDATE stories
            SET reaction_count = (
                  SELECT count(*)::int
                    FROM story_reactions
                   WHERE story_id = $1::uuid
                )
          WHERE id = $1::uuid
         RETURNING reaction_count`,
        [targetStoryId],
      );

      return ReactionResultSchema.parse({
        ok: true,
        reaction_type: null,
        reaction_count: Number(countRes.rows[0]?.reaction_count ?? 0),
      });
    });
  }

  async addBookmark(actorId: string, storyId: string): Promise<BookmarkResult> {
    const me = actorId.toLowerCase();
    const targetStoryId = storyId.toLowerCase();

    const storyRes = await this.db.query<TargetStoryRow>(
      `SELECT s.id,
              s.author_id,
              s.status,
              EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                    OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
              ) AS is_blocked
         FROM stories s
        WHERE s.id = $1::uuid
        LIMIT 1`,
      [targetStoryId, me],
    );
    const story = storyRes.rows[0];
    if (story?.status !== "PUBLISHED" || (story.author_id.toLowerCase() !== me && story.is_blocked)) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    await this.db.query(
      `INSERT INTO bookmarks (user_id, story_id)
       VALUES ($1::uuid, $2::uuid)
       ON CONFLICT (user_id, story_id) DO NOTHING`,
      [me, targetStoryId],
    );

    return BookmarkResultSchema.parse({ ok: true, bookmarked: true });
  }

  async removeBookmark(actorId: string, storyId: string): Promise<BookmarkResult> {
    const me = actorId.toLowerCase();
    const targetStoryId = storyId.toLowerCase();

    await this.db.query(
      `DELETE FROM bookmarks
        WHERE user_id = $1::uuid
          AND story_id = $2::uuid`,
      [me, targetStoryId],
    );

    return BookmarkResultSchema.parse({ ok: true, bookmarked: false });
  }

  async listBookmarks(
    actorId: string,
    params: { cursor?: string; limit?: number },
  ): Promise<BookmarksPage> {
    const me = actorId.toLowerCase();
    const limit = Math.min(
      MAX_BOOKMARKS_LIMIT,
      Math.max(1, Math.trunc(params.limit ?? DEFAULT_BOOKMARKS_LIMIT)),
    );
    const cursor = params.cursor ? decodeBookmarkCursor(params.cursor) : null;

    const res = await this.db.query<BookmarkRow>(
      `SELECT s.id,
              s.author_id,
              s.slug,
              s.title,
              s.category,
              s.origin_declaration,
              s.location_type,
              ST_Y(s.display_geog::geometry) AS lat,
              ST_X(s.display_geog::geometry) AS lng,
              s.unlock_radius_m,
              s.province_code,
              p.name AS province_name,
              s.ward_display_name,
              s.place_label,
              s.hook_preview_content,
              s.word_count,
              s.reading_time_sec,
              s.cover_image_url,
              s.reaction_count,
              s.comment_count,
              s.trending_score,
              s.published_at,
              b.created_at AS bookmarked_at,
              to_char(b.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS bookmarked_at_cursor,
              u.id AS author_user_id,
              u.username AS author_username,
              u.display_name AS author_display_name,
              u.avatar_url AS author_avatar_url,
              u.is_system_account AS author_is_system_account,
              u.is_founding_creator AS author_is_founding_creator,
              u.status AS author_status,
              CASE
                WHEN s.author_id = $1::uuid THEN 'OWN'
                WHEN su.id IS NOT NULL THEN 'UNLOCKED'
                ELSE 'LOCKED'
              END AS unlock_state,
              sr.reaction_type AS my_reaction,
              CASE
                WHEN s.author_id = $1::uuid THEN false
                ELSE (sf.follower_id IS NOT NULL)
              END AS following_author
         FROM bookmarks b
         JOIN stories s ON s.id = b.story_id
         JOIN provinces p ON p.code = s.province_code
         JOIN users u ON u.id = s.author_id
         LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $1::uuid
         LEFT JOIN story_reactions sr ON sr.story_id = s.id AND sr.user_id = $1::uuid
         LEFT JOIN social_follows sf ON sf.follower_id = $1::uuid AND sf.followee_id = s.author_id
        WHERE b.user_id = $1::uuid
          AND s.status = 'PUBLISHED'
          AND s.published_at IS NOT NULL
          AND NOT EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = s.author_id)
                    OR (ub.blocker_id = s.author_id AND ub.blocked_id = $1::uuid)
              )
          AND (
            $2::timestamptz IS NULL
            OR (b.created_at, b.story_id) < ($2::timestamptz, $3::uuid)
          )
        ORDER BY b.created_at DESC, b.story_id DESC
        LIMIT $4::int`,
      [me, cursor?.bookmarkedAt ?? null, cursor?.storyId ?? null, limit + 1],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? encodeBookmarkCursor(lastRow.bookmarked_at_cursor, lastRow.id)
        : null;

    return BookmarksPageSchema.parse({
      items: pageRows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        category: row.category,
        origin_declaration: row.origin_declaration,
        location_type: row.location_type,
        lat: Number(row.lat),
        lng: Number(row.lng),
        unlock_radius_m: Number(row.unlock_radius_m),
        province_code: row.province_code,
        province_name: row.province_name,
        ward_display_name: row.ward_display_name,
        place_label: row.place_label,
        hook_preview_content: row.hook_preview_content,
        word_count: Number(row.word_count),
        reading_time_sec: Number(row.reading_time_sec),
        cover_image_url: row.cover_image_url,
        author: buildAuthorCard(row),
        reaction_count: Number(row.reaction_count),
        comment_count: Number(row.comment_count),
        trending_score: Number(row.trending_score),
        published_at: new Date(row.published_at).toISOString(),
        viewer: {
          unlock_state: row.unlock_state,
          my_reaction: row.my_reaction ?? null,
          bookmarked: true,
          following_author: Boolean(row.following_author),
        },
        bookmarked_at: new Date(row.bookmarked_at).toISOString(),
      })),
      next_cursor: nextCursor,
    });
  }
}
