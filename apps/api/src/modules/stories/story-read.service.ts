import { Inject, Injectable } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  type AuthorCard,
  type PlaceStoriesPage,
  PlaceStoriesPageSchema,
  ProvinceCodeSchema,
  type StoryFull,
  type StoryPreview,
  StoryPreviewSchema,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";
import {
  StoryBodyReader,
  type StoryBodyViewer,
} from "../unlock/story-body.reader.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_PLACE_LIMIT = 20;
const MAX_PLACE_LIMIT = 50;
const ANONYMOUS_AUTHOR_NAME = "Người kể ẩn danh";

const PROVINCE_NAME_BY_CODE = new Map(
  VIETNAM_PROVINCES.map((p) => [p.code, p.name]),
);

interface AuthorColumns {
  author_user_id: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  author_is_system_account: boolean;
  author_is_founding_creator: boolean;
  author_status: string;
}

interface PreviewRow extends AuthorColumns {
  id: string;
  author_id: string;
  slug: string;
  title: string;
  category: string;
  origin_declaration: string;
  location_type: string;
  lat: number | string;
  lng: number | string;
  unlock_radius_m: number;
  province_code: string;
  province_name: string;
  ward_code: string | null;
  ward_display_name: string;
  place_label: string;
  hook_preview_content: string;
  word_count: number;
  reading_time_sec: number;
  price_dom_lua: number;
  is_premium: boolean;
  cover_image_url: string | null;
  status: string;
  reaction_count: number;
  comment_count: number;
  published_at: string | Date | null;
  unlock_method: string | null;
  stamp_label: string | null;
  is_unlocked: boolean;
  my_reaction: string | null;
  bookmarked: boolean;
  is_blocked: boolean;
}

interface PlaceStoryRow extends AuthorColumns {
  id: string;
  slug: string;
  title: string;
  category: string;
  origin_declaration: string;
  location_type: string;
  lat: number | string;
  lng: number | string;
  unlock_radius_m: number;
  province_code: string;
  province_name: string;
  ward_code: string | null;
  ward_display_name: string;
  place_label: string;
  hook_preview_content: string;
  word_count: number;
  reading_time_sec: number;
  cover_image_url: string | null;
  reaction_count: number;
  comment_count: number;
  published_at: string | Date;
  published_at_cursor: string;
}

interface DecodedPlaceCursor {
  publishedAt: string;
  id: string;
}

function buildAuthorCard(row: AuthorColumns): AuthorCard {
  const isDeleted = row.author_status === "DELETED";
  if (isDeleted) {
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

function encodePlaceCursor(publishedAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ p: publishedAt, i: id }), "utf8").toString(
    "base64url",
  );
}

function decodePlaceCursor(rawCursor: string): DecodedPlaceCursor {
  const trimmed = rawCursor.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError(
      "VALIDATION_FAILED",
      "Con trỏ phân trang (cursor) không hợp lệ.",
    );
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(trimmed, "base64url").toString("utf8"),
    ) as { p?: unknown; i?: unknown };
    if (
      typeof parsed?.p !== "string" ||
      typeof parsed?.i !== "string" ||
      !UUID_REGEX.test(parsed.i) ||
      Number.isNaN(Date.parse(parsed.p))
    ) {
      throw new Error("invalid cursor payload");
    }
    return {
      publishedAt: parsed.p,
      id: parsed.i.toLowerCase(),
    };
  } catch {
    throw new AppError(
      "VALIDATION_FAILED",
      "Con trỏ phân trang (cursor) không hợp lệ.",
    );
  }
}

/**
 * Service đọc thử 20%, đọc toàn văn (ủy quyền qua `StoryBodyReader`)
 * và danh sách thẻ truyện công khai theo tỉnh/phường (S2-04 & S6-01).
 * Chỉ truy vấn bảng công khai `stories` với tọa độ hiển thị `display_geog` và `hook_preview_content`.
 */
@Injectable()
export class StoryReadService {
  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(StoryBodyReader) private readonly storyBodyReader: StoryBodyReader,
  ) {}

  async getPreview(
    idOrSlug: string,
    viewer: StoryBodyViewer | null,
  ): Promise<StoryPreview> {
    const rawKey = idOrSlug.trim();
    if (!rawKey) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    // Nhận diện định dạng UUID hay slug trước khi truy vấn (không thử cả hai truy vấn).
    const isUuid = UUID_REGEX.test(rawKey);
    if (!isUuid && rawKey.length > 140) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    const whereClause = isUuid ? "s.id = $1::uuid" : "s.slug = $1::varchar";
    const lookupValue = isUuid ? rawKey.toLowerCase() : rawKey;

    const row = viewer
      ? (
          await this.db.query<PreviewRow>(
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
                    s.ward_code,
                    s.ward_display_name,
                    s.place_label,
                    s.hook_preview_content,
                    s.word_count,
                    s.reading_time_sec,
                    s.price_dom_lua,
                    s.is_premium,
                    s.cover_image_url,
                    s.status,
                    s.reaction_count,
                    s.comment_count,
                    s.published_at,
                    u.id AS author_user_id,
                    u.username AS author_username,
                    u.display_name AS author_display_name,
                    u.avatar_url AS author_avatar_url,
                    u.is_system_account AS author_is_system_account,
                    u.is_founding_creator AS author_is_founding_creator,
                    u.status AS author_status,
                    su.unlock_method,
                    su.stamp_label,
                    (su.id IS NOT NULL) AS is_unlocked,
                    sr.reaction_type AS my_reaction,
                    (bm.user_id IS NOT NULL) AS bookmarked,
                    EXISTS (
                      SELECT 1
                        FROM user_blocks ub
                       WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                          OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
                    ) AS is_blocked
               FROM stories s
               JOIN provinces p ON p.code = s.province_code
               JOIN users u ON u.id = s.author_id
               LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $2::uuid
               LEFT JOIN story_reactions sr ON sr.story_id = s.id AND sr.user_id = $2::uuid
               LEFT JOIN bookmarks bm ON bm.story_id = s.id AND bm.user_id = $2::uuid
              WHERE ${whereClause}
              LIMIT 1`,
            [lookupValue, viewer.id.toLowerCase()],
          )
        ).rows[0]
      : (
          await this.db.query<PreviewRow>(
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
                    s.ward_code,
                    s.ward_display_name,
                    s.place_label,
                    s.hook_preview_content,
                    s.word_count,
                    s.reading_time_sec,
                    s.price_dom_lua,
                    s.is_premium,
                    s.cover_image_url,
                    s.status,
                    s.reaction_count,
                    s.comment_count,
                    s.published_at,
                    u.id AS author_user_id,
                    u.username AS author_username,
                    u.display_name AS author_display_name,
                    u.avatar_url AS author_avatar_url,
                    u.is_system_account AS author_is_system_account,
                    u.is_founding_creator AS author_is_founding_creator,
                    u.status AS author_status,
                    NULL::varchar AS unlock_method,
                    NULL::varchar AS stamp_label,
                    false AS is_unlocked,
                    NULL::varchar AS my_reaction,
                    false AS bookmarked,
                    false AS is_blocked
               FROM stories s
               JOIN provinces p ON p.code = s.province_code
               JOIN users u ON u.id = s.author_id
              WHERE ${whereClause}
              LIMIT 1`,
            [lookupValue],
          )
        ).rows[0];

    if (!row) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    const isAuthor =
      viewer !== null && row.author_id.toLowerCase() === viewer.id.toLowerCase();

    // Truyện đã gỡ trả 404; truyện chưa PUBLISHED chỉ trả cho chính tác giả.
    if (row.status === "REMOVED") {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }
    if (row.status !== "PUBLISHED" && !isAuthor) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    // Chặn hai chiều giữa người xem và tác giả → 404.
    if (viewer !== null && !isAuthor && row.is_blocked) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    const unlockState = isAuthor
      ? "OWN"
      : row.is_unlocked
        ? "UNLOCKED"
        : "LOCKED";

    return StoryPreviewSchema.parse({
      id: row.id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      origin_declaration: row.origin_declaration,
      location_type: row.location_type,
      lat: Number(row.lat),
      lng: Number(row.lng),
      unlock_radius_m: row.unlock_radius_m,
      province_code: row.province_code,
      province_name: row.province_name,
      ward_code: row.ward_code ?? null,
      ward_display_name: row.ward_display_name,
      place_label: row.place_label,
      hook_preview: row.hook_preview_content,
      word_count: row.word_count,
      reading_time_sec: row.reading_time_sec,
      cover_image_url: row.cover_image_url,
      author: buildAuthorCard(row),
      reaction_count: row.reaction_count,
      comment_count: row.comment_count,
      published_at: row.published_at
        ? new Date(row.published_at).toISOString()
        : null,
      viewer: {
        unlock_state: unlockState,
        unlock_method: row.unlock_method ?? null,
        stamp_label: row.stamp_label ?? null,
        my_reaction: row.my_reaction ?? null,
        bookmarked: Boolean(row.bookmarked),
      },
      unlock_options: {
        dom_lua_price: row.is_premium ? null : row.price_dom_lua,
      },
    });
  }

  async getFull(viewer: StoryBodyViewer, storyId: string): Promise<StoryFull> {
    return this.storyBodyReader.readFor(viewer, storyId);
  }

  async listPlaceStories(params: {
    provinceCode: string;
    wardCode?: string;
    cursor?: string;
    limit?: number;
  }): Promise<PlaceStoriesPage> {
    const provinceCode = ProvinceCodeSchema.parse(params.provinceCode.trim());
    const provinceName = PROVINCE_NAME_BY_CODE.get(provinceCode) ?? provinceCode;

    const rawWardCode = params.wardCode?.trim();
    const wardCode = rawWardCode ? rawWardCode : null;
    if (wardCode && wardCode.length > 16) {
      throw new AppError(
        "VALIDATION_FAILED",
        "Tham số ward_code tối đa 16 ký tự.",
      );
    }

    const limit = Math.min(
      MAX_PLACE_LIMIT,
      Math.max(1, Math.trunc(params.limit ?? DEFAULT_PLACE_LIMIT)),
    );
    const decodedCursor = params.cursor
      ? decodePlaceCursor(params.cursor)
      : null;

    const res = await this.db.query<PlaceStoryRow>(
      `SELECT s.id,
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
              s.ward_code,
              s.ward_display_name,
              s.place_label,
              s.hook_preview_content,
              s.word_count,
              s.reading_time_sec,
              s.cover_image_url,
              s.reaction_count,
              s.comment_count,
              s.published_at,
              to_char(s.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS published_at_cursor,
              u.id AS author_user_id,
              u.username AS author_username,
              u.display_name AS author_display_name,
              u.avatar_url AS author_avatar_url,
              u.is_system_account AS author_is_system_account,
              u.is_founding_creator AS author_is_founding_creator,
              u.status AS author_status
         FROM stories s
         JOIN provinces p ON p.code = s.province_code
         JOIN users u ON u.id = s.author_id
        WHERE s.status = 'PUBLISHED'
          AND s.published_at IS NOT NULL
          AND s.province_code = $1::varchar
          AND ($2::varchar IS NULL OR s.ward_code = $2::varchar)
          AND (
            $3::timestamptz IS NULL
            OR (s.published_at, s.id) < ($3::timestamptz, $4::uuid)
          )
        ORDER BY s.published_at DESC, s.id DESC
        LIMIT $5::int`,
      [
        provinceCode,
        wardCode,
        decodedCursor?.publishedAt ?? null,
        decodedCursor?.id ?? null,
        limit + 1,
      ],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? encodePlaceCursor(lastRow.published_at_cursor, lastRow.id)
        : null;

    return PlaceStoriesPageSchema.parse({
      province_code: provinceCode,
      province_name: pageRows[0]?.province_name ?? provinceName,
      ward_code: wardCode,
      items: pageRows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        category: r.category,
        origin_declaration: r.origin_declaration,
        location_type: r.location_type,
        lat: Number(r.lat),
        lng: Number(r.lng),
        unlock_radius_m: r.unlock_radius_m,
        province_code: r.province_code,
        province_name: r.province_name,
        ward_code: r.ward_code,
        ward_display_name: r.ward_display_name,
        place_label: r.place_label,
        hook_preview: r.hook_preview_content,
        word_count: r.word_count,
        reading_time_sec: r.reading_time_sec,
        cover_image_url: r.cover_image_url,
        author: buildAuthorCard(r),
        reaction_count: r.reaction_count,
        comment_count: r.comment_count,
        published_at: new Date(r.published_at).toISOString(),
      })),
      next_cursor: nextCursor,
    });
  }
}
