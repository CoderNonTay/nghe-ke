import { Controller, Get, Inject, Optional, Param, Req, Res } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  computeKeeperBadgeLevel,
  type KeeperBadgeLevel,
  KeeperBadgeLevelSchema,
  type PublicProfile,
  PublicProfileSchema,
  type PublicProfileStory,
  PublicProfileStorySchema,
} from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";

export {
  computeKeeperBadgeLevel,
  type KeeperBadgeLevel,
  KeeperBadgeLevelSchema,
  type PublicProfile,
  PublicProfileSchema,
  type PublicProfileStory,
  PublicProfileStorySchema,
};

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const MAX_PROFILE_STORIES = 50;

interface PublicProfileUserRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  status: string;
  is_founding_creator: boolean;
  follower_count: number | string;
  published_story_count: number | string;
  is_following: boolean;
  is_blocked: boolean;
}

interface PublicProfileStoryRow {
  id: string;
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
  published_at: string | Date;
}

/**
 * Hồ sơ công khai `GET /users/:username` (docs/06 mục 5.1 & docs/15 S5-05).
 * Tuyệt đối không truy vấn hay trả email, SĐT, số dư ví hay Hộ chiếu Vùng Đất.
 */
@Controller()
export class PublicProfileController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/users/:username")
  async getPublicProfile(
    @Param("username") rawUsername: string,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<PublicProfile> {
    const username = rawUsername.trim();
    if (!username || username.length > 80) {
      throw new AppError("NOT_FOUND", "Không tìm thấy người dùng.");
    }

    res.setHeader("Vary", "Authorization");
    const actor = await resolveOptionalAuthenticatedActor(this.db, this.actorResolver, req);
    if (actor) {
      res.setHeader("Cache-Control", "private, no-store");
    }

    const viewerId = actor?.id.toLowerCase() ?? null;
    const userRes = await this.db.query<PublicProfileUserRow>(
      `SELECT u.id,
              u.username,
              u.display_name,
              u.avatar_url,
              u.bio,
              u.status,
              u.is_founding_creator,
              (SELECT count(*)::int FROM social_follows sf WHERE sf.followee_id = u.id) AS follower_count,
              (SELECT count(*)::int FROM stories s WHERE s.author_id = u.id AND s.status = 'PUBLISHED') AS published_story_count,
              CASE
                WHEN $2::uuid IS NULL THEN false
                ELSE EXISTS (
                  SELECT 1
                    FROM social_follows sf
                   WHERE sf.follower_id = $2::uuid
                     AND sf.followee_id = u.id
                )
              END AS is_following,
              CASE
                WHEN $2::uuid IS NULL OR $2::uuid = u.id THEN false
                ELSE EXISTS (
                  SELECT 1
                    FROM user_blocks ub
                   WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = u.id)
                      OR (ub.blocker_id = u.id AND ub.blocked_id = $2::uuid)
                )
              END AS is_blocked
         FROM users u
        WHERE u.username = $1::citext
        LIMIT 1`,
      [username, viewerId],
    );

    const userRow = userRes.rows[0];
    if (userRow?.status !== "ACTIVE" || userRow.is_blocked) {
      throw new AppError("NOT_FOUND", "Không tìm thấy người dùng.");
    }

    const storiesRes = await this.db.query<PublicProfileStoryRow>(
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
              s.ward_display_name,
              s.place_label,
              s.hook_preview_content,
              s.word_count,
              s.reading_time_sec,
              s.cover_image_url,
              s.reaction_count,
              s.comment_count,
              s.published_at
         FROM stories s
         JOIN provinces p ON p.code = s.province_code
        WHERE s.author_id = $1::uuid
          AND s.status = 'PUBLISHED'
          AND s.published_at IS NOT NULL
        ORDER BY s.published_at DESC, s.id DESC
        LIMIT $2::int`,
      [userRow.id, MAX_PROFILE_STORIES],
    );

    const publishedStoryCount = Number(userRow.published_story_count);
    const profile = PublicProfileSchema.parse({
      id: userRow.id,
      username: userRow.username,
      display_name: userRow.display_name,
      avatar_url: userRow.avatar_url,
      bio: userRow.bio,
      is_founding_creator: Boolean(userRow.is_founding_creator),
      keeper_badge_level: computeKeeperBadgeLevel(publishedStoryCount),
      follower_count: Number(userRow.follower_count),
      published_story_count: publishedStoryCount,
      is_following: Boolean(userRow.is_following),
      stories: storiesRes.rows.map((story) => ({
        id: story.id,
        slug: story.slug,
        title: story.title,
        category: story.category,
        origin_declaration: story.origin_declaration,
        location_type: story.location_type,
        lat: Number(story.lat),
        lng: Number(story.lng),
        unlock_radius_m: Number(story.unlock_radius_m),
        province_code: story.province_code,
        province_name: story.province_name,
        ward_display_name: story.ward_display_name,
        place_label: story.place_label,
        hook_preview_content: story.hook_preview_content,
        word_count: Number(story.word_count),
        reading_time_sec: Number(story.reading_time_sec),
        cover_image_url: story.cover_image_url,
        reaction_count: Number(story.reaction_count),
        comment_count: Number(story.comment_count),
        published_at: new Date(story.published_at).toISOString(),
      })),
    });

    if (!actor) {
      res.setHeader("Cache-Control", "public, max-age=60");
    }
    return profile;
  }
}
