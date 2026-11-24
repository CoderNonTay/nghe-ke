import { Inject, Injectable } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  type FeedAuthor,
  type FeedPage,
  FeedPageSchema,
  type FeedStory,
  FeedStorySchema,
  type FeedTab,
  FeedTabSchema,
  ProvinceCodeSchema,
} from "@nghe-ke/shared";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";

export {
  type FeedPage,
  FeedPageSchema,
  type FeedStory,
  FeedStorySchema,
  type FeedTab,
  FeedTabSchema,
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_FEED_LIMIT = 20;
const MAX_FEED_LIMIT = 50;
const ANONYMOUS_AUTHOR_NAME = "Người kể ẩn danh";

interface FeedRow {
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
  published_at_cursor: string;
  author_user_id: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  author_is_system_account: boolean;
  author_is_founding_creator: boolean;
  author_status: string;
  unlock_state: string;
  my_reaction: string | null;
  bookmarked: boolean;
  following_author: boolean;
}

interface ScoreCursor {
  score: number;
  id: string;
}

interface TimeCursor {
  publishedAt: string;
  id: string;
}

function buildAuthorCard(row: FeedRow): FeedAuthor {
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

function mapFeedRow(row: FeedRow): FeedStory {
  return FeedStorySchema.parse({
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
      bookmarked: Boolean(row.bookmarked),
      following_author: Boolean(row.following_author),
    },
  });
}

function encodeScoreCursor(score: number, id: string): string {
  return Buffer.from(JSON.stringify({ k: "score", s: score, i: id }), "utf8").toString(
    "base64url",
  );
}

function decodeScoreCursor(raw: string): ScoreCursor {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, "base64url").toString("utf8")) as {
      k?: unknown;
      s?: unknown;
      i?: unknown;
    };
    if (
      parsed?.k !== "score" ||
      typeof parsed.s !== "number" ||
      !Number.isFinite(parsed.s) ||
      typeof parsed.i !== "string" ||
      !UUID_REGEX.test(parsed.i)
    ) {
      throw new Error("invalid score cursor");
    }
    return { score: parsed.s, id: parsed.i.toLowerCase() };
  } catch {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
}

function encodeTimeCursor(publishedAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ k: "time", p: publishedAt, i: id }), "utf8").toString(
    "base64url",
  );
}

function decodeTimeCursor(raw: string): TimeCursor {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, "base64url").toString("utf8")) as {
      k?: unknown;
      p?: unknown;
      i?: unknown;
    };
    if (
      parsed?.k !== "time" ||
      typeof parsed.p !== "string" ||
      Number.isNaN(Date.parse(parsed.p)) ||
      typeof parsed.i !== "string" ||
      !UUID_REGEX.test(parsed.i)
    ) {
      throw new Error("invalid time cursor");
    }
    return { publishedAt: parsed.p, id: parsed.i.toLowerCase() };
  } catch {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
}

const FEED_SELECT_COLUMNS = `
  s.id,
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
  to_char(s.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS published_at_cursor,
  u.id AS author_user_id,
  u.username AS author_username,
  u.display_name AS author_display_name,
  u.avatar_url AS author_avatar_url,
  u.is_system_account AS author_is_system_account,
  u.is_founding_creator AS author_is_founding_creator,
  u.status AS author_status,
  CASE
    WHEN $1::uuid IS NOT NULL AND s.author_id = $1::uuid THEN 'OWN'
    WHEN su.id IS NOT NULL THEN 'UNLOCKED'
    ELSE 'LOCKED'
  END AS unlock_state,
  sr.reaction_type AS my_reaction,
  (bm.user_id IS NOT NULL) AS bookmarked,
  CASE
    WHEN $1::uuid IS NULL OR s.author_id = $1::uuid THEN false
    ELSE (sf.follower_id IS NOT NULL)
  END AS following_author
`;

/**
 * Dịch vụ bảng tin 3 luồng (`nearby`, `following`, `trending`) theo docs/06 mục 5.3 & docs/15 S5-01.
 * - Luồng `nearby` lọc thuần theo `province_code` do app gửi lên; KHÔNG đọc lịch sử/lần quét vị trí.
 * - Chỉ đọc cột công khai từ `stories` (`hook_preview_content`, `display_geog`).
 * - Mọi 3 luồng đều loại trừ tác giả có quan hệ chặn hai chiều với người xem (`user_blocks`).
 */
@Injectable()
export class FeedService {
  constructor(@Inject(SQL_EXECUTOR) private readonly db: SqlExecutor) {}

  async getFeed(params: {
    tab: FeedTab;
    provinceCode?: string;
    cursor?: string;
    limit?: number;
    viewerId: string | null;
  }): Promise<FeedPage> {
    const limit = Math.min(
      MAX_FEED_LIMIT,
      Math.max(1, Math.trunc(params.limit ?? DEFAULT_FEED_LIMIT)),
    );
    const viewerId = params.viewerId ? params.viewerId.toLowerCase() : null;

    if (params.tab === "nearby") {
      const rawProvince = params.provinceCode?.trim();
      if (!rawProvince) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Luồng Quanh bạn bắt buộc truyền mã tỉnh/thành hợp lệ (province_code).",
        );
      }
      const provinceCode = ProvinceCodeSchema.parse(rawProvince);
      const cursor = params.cursor ? decodeScoreCursor(params.cursor) : null;

      const res = await this.db.query<FeedRow>(
        `SELECT ${FEED_SELECT_COLUMNS}
           FROM stories s
           JOIN provinces p ON p.code = s.province_code
           JOIN users u ON u.id = s.author_id
           LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $1::uuid
           LEFT JOIN story_reactions sr ON sr.story_id = s.id AND sr.user_id = $1::uuid
           LEFT JOIN bookmarks bm ON bm.story_id = s.id AND bm.user_id = $1::uuid
           LEFT JOIN social_follows sf ON sf.follower_id = $1::uuid AND sf.followee_id = s.author_id
          WHERE s.status = 'PUBLISHED'
            AND s.published_at IS NOT NULL
            AND s.province_code = $2::varchar
            AND ($1::uuid IS NULL OR NOT EXISTS (
                  SELECT 1
                    FROM user_blocks ub
                   WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = s.author_id)
                      OR (ub.blocker_id = s.author_id AND ub.blocked_id = $1::uuid)
                ))
            AND (
              $3::double precision IS NULL
              OR (s.trending_score, s.id) < ($3::double precision, $4::uuid)
            )
          ORDER BY s.trending_score DESC, s.id DESC
          LIMIT $5::int`,
        [viewerId, provinceCode, cursor?.score ?? null, cursor?.id ?? null, limit + 1],
      );

      const hasMore = res.rows.length > limit;
      const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
      const lastRow = pageRows[pageRows.length - 1];
      const nextCursor =
        hasMore && lastRow ? encodeScoreCursor(Number(lastRow.trending_score), lastRow.id) : null;

      return FeedPageSchema.parse({
        tab: "nearby",
        province_code: provinceCode,
        items: pageRows.map(mapFeedRow),
        next_cursor: nextCursor,
      });
    }

    if (params.tab === "following") {
      if (!viewerId) {
        throw new AppError("UNAUTHENTICATED", "Vui lòng đăng nhập để xem luồng Đang theo dõi.");
      }
      const cursor = params.cursor ? decodeTimeCursor(params.cursor) : null;

      const res = await this.db.query<FeedRow>(
        `SELECT ${FEED_SELECT_COLUMNS}
           FROM stories s
           JOIN social_follows sf ON sf.followee_id = s.author_id AND sf.follower_id = $1::uuid
           JOIN provinces p ON p.code = s.province_code
           JOIN users u ON u.id = s.author_id
           LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $1::uuid
           LEFT JOIN story_reactions sr ON sr.story_id = s.id AND sr.user_id = $1::uuid
           LEFT JOIN bookmarks bm ON bm.story_id = s.id AND bm.user_id = $1::uuid
          WHERE s.status = 'PUBLISHED'
            AND s.published_at IS NOT NULL
            AND NOT EXISTS (
                  SELECT 1
                    FROM user_blocks ub
                   WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = s.author_id)
                      OR (ub.blocker_id = s.author_id AND ub.blocked_id = $1::uuid)
                )
            AND (
              $2::timestamptz IS NULL
              OR (s.published_at, s.id) < ($2::timestamptz, $3::uuid)
            )
          ORDER BY s.published_at DESC, s.id DESC
          LIMIT $4::int`,
        [viewerId, cursor?.publishedAt ?? null, cursor?.id ?? null, limit + 1],
      );

      const hasMore = res.rows.length > limit;
      const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
      const lastRow = pageRows[pageRows.length - 1];
      const nextCursor =
        hasMore && lastRow ? encodeTimeCursor(lastRow.published_at_cursor, lastRow.id) : null;

      return FeedPageSchema.parse({
        tab: "following",
        province_code: null,
        items: pageRows.map(mapFeedRow),
        next_cursor: nextCursor,
      });
    }

    const cursor = params.cursor ? decodeScoreCursor(params.cursor) : null;
    const res = await this.db.query<FeedRow>(
      `SELECT ${FEED_SELECT_COLUMNS}
         FROM stories s
         JOIN provinces p ON p.code = s.province_code
         JOIN users u ON u.id = s.author_id
         LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $1::uuid
         LEFT JOIN story_reactions sr ON sr.story_id = s.id AND sr.user_id = $1::uuid
         LEFT JOIN bookmarks bm ON bm.story_id = s.id AND bm.user_id = $1::uuid
         LEFT JOIN social_follows sf ON sf.follower_id = $1::uuid AND sf.followee_id = s.author_id
        WHERE s.status = 'PUBLISHED'
          AND s.published_at IS NOT NULL
          AND ($1::uuid IS NULL OR NOT EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $1::uuid AND ub.blocked_id = s.author_id)
                    OR (ub.blocker_id = s.author_id AND ub.blocked_id = $1::uuid)
              ))
          AND (
            $2::double precision IS NULL
            OR (s.trending_score, s.id) < ($2::double precision, $3::uuid)
          )
        ORDER BY s.trending_score DESC, s.id DESC
        LIMIT $4::int`,
      [viewerId, cursor?.score ?? null, cursor?.id ?? null, limit + 1],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow ? encodeScoreCursor(Number(lastRow.trending_score), lastRow.id) : null;

    return FeedPageSchema.parse({
      tab: "trending",
      province_code: null,
      items: pageRows.map(mapFeedRow),
      next_cursor: nextCursor,
    });
  }
}
