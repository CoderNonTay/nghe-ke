import { z } from "zod";
import { BUSINESS_RULES } from "../business-rules.js";
import {
  LocationTypeSchema,
  OriginDeclarationSchema,
  ProvinceCodeSchema,
  StoryCategorySchema,
} from "../schemas.js";

/** Ba luồng bảng tin Dòng Chảy (docs/06 mục 5.3 & docs/15 S5-01). */
export const FeedTabSchema = z.enum(["nearby", "following", "trending"]);
export type FeedTab = z.infer<typeof FeedTabSchema>;

/** Ba loại biểu cảm của truyện theo bảng `story_reactions`. */
export const SocialReactionTypeSchema = z.enum([
  "CAPTIVATING",
  "NOSTALGIC",
  "CHILLING",
]);
export type SocialReactionType = z.infer<typeof SocialReactionTypeSchema>;

/** Cấp huy hiệu Người Giữ Lửa tính từ `BUSINESS_RULES.KEEPER_BADGE_THRESHOLDS` ([1, 5, 20]). */
export const KeeperBadgeLevelSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);
export type KeeperBadgeLevel = z.infer<typeof KeeperBadgeLevelSchema>;

export function computeKeeperBadgeLevel(publishedStoryCount: number): KeeperBadgeLevel {
  let level: KeeperBadgeLevel = 0;
  for (const threshold of BUSINESS_RULES.KEEPER_BADGE_THRESHOLDS) {
    if (publishedStoryCount >= threshold && level < 3) {
      level = (level + 1) as KeeperBadgeLevel;
    }
  }
  return level;
}

/** Thẻ tác giả công khai gắn trên bảng tin & danh sách lưu; ẩn danh khi tài khoản đã xóa. */
export const FeedAuthorSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  is_system_account: z.boolean(),
  is_founding_creator: z.boolean(),
  is_deleted: z.boolean(),
});
export type FeedAuthor = z.infer<typeof FeedAuthorSchema>;

/**
 * Mục truyện trên bảng tin (`GET /feed`) — chỉ chứa `hook_preview_content` và tọa độ hiển thị công khai.
 * Tuyệt đối không chứa toàn văn, tọa độ gốc hay trường tiền tệ Phase 1B.
 */
export const FeedStorySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  location_type: LocationTypeSchema,
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  unlock_radius_m: z.number().int().positive(),
  province_code: ProvinceCodeSchema,
  province_name: z.string(),
  ward_display_name: z.string(),
  place_label: z.string(),
  hook_preview_content: z.string(),
  word_count: z.number().int().positive(),
  reading_time_sec: z.number().int().positive(),
  cover_image_url: z.string().nullable(),
  author: FeedAuthorSchema,
  reaction_count: z.number().int().nonnegative(),
  comment_count: z.number().int().nonnegative(),
  trending_score: z.number().finite().nonnegative(),
  published_at: z.string().datetime(),
  viewer: z.object({
    unlock_state: z.enum(["LOCKED", "UNLOCKED", "OWN"]),
    my_reaction: SocialReactionTypeSchema.nullable(),
    bookmarked: z.boolean(),
    following_author: z.boolean().default(false),
  }),
});
export type FeedStory = z.infer<typeof FeedStorySchema>;

export const FeedPageSchema = z.object({
  tab: FeedTabSchema,
  province_code: ProvinceCodeSchema.nullable(),
  items: z.array(FeedStorySchema),
  next_cursor: z.string().nullable(),
});
export type FeedPage = z.infer<typeof FeedPageSchema>;

export const FollowResultSchema = z.object({
  ok: z.literal(true),
  following: z.boolean(),
});
export type FollowResult = z.infer<typeof FollowResultSchema>;

export const SetReactionBodySchema = z.object({
  reaction_type: SocialReactionTypeSchema,
});
export type SetReactionBody = z.infer<typeof SetReactionBodySchema>;

export const ReactionResultSchema = z.object({
  ok: z.literal(true),
  reaction_type: SocialReactionTypeSchema.nullable(),
  reaction_count: z.number().int().nonnegative(),
});
export type ReactionResult = z.infer<typeof ReactionResultSchema>;

export const BookmarkResultSchema = z.object({
  ok: z.literal(true),
  bookmarked: z.boolean(),
});
export type BookmarkResult = z.infer<typeof BookmarkResultSchema>;

export const BookmarkItemSchema = FeedStorySchema.extend({
  bookmarked_at: z.string().datetime(),
});
export type BookmarkItem = z.infer<typeof BookmarkItemSchema>;

export const BookmarksPageSchema = z.object({
  items: z.array(BookmarkItemSchema),
  next_cursor: z.string().nullable(),
});
export type BookmarksPage = z.infer<typeof BookmarksPageSchema>;

/** Thẻ truyện công khai hiển thị trên hồ sơ tác giả (`GET /users/:username`). */
export const PublicProfileStorySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  location_type: LocationTypeSchema,
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  unlock_radius_m: z.number().int().positive(),
  province_code: ProvinceCodeSchema,
  province_name: z.string(),
  ward_display_name: z.string(),
  place_label: z.string(),
  hook_preview_content: z.string(),
  word_count: z.number().int().positive(),
  reading_time_sec: z.number().int().positive(),
  cover_image_url: z.string().nullable(),
  reaction_count: z.number().int().nonnegative(),
  comment_count: z.number().int().nonnegative(),
  published_at: z.string().datetime(),
});
export type PublicProfileStory = z.infer<typeof PublicProfileStorySchema>;

/**
 * Hồ sơ công khai (`GET /users/:username`, docs/06 mục 5.1 & docs/15 S5-05).
 * Không chứa email, SĐT, ví hay Hộ chiếu Vùng Đất.
 */
export const PublicProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  bio: z.string().nullable(),
  is_founding_creator: z.boolean(),
  keeper_badge_level: KeeperBadgeLevelSchema,
  follower_count: z.number().int().nonnegative(),
  published_story_count: z.number().int().nonnegative(),
  is_following: z.boolean(),
  stories: z.array(PublicProfileStorySchema),
});
export type PublicProfile = z.infer<typeof PublicProfileSchema>;

/**
 * Thống kê tác giả Phase 1A (`GET /me/creator-stats`, docs/06 mục 5.4 & docs/15 S5-05).
 * Không chứa bất kỳ trường tiền tệ/nhuận bút nào của Phase 1B.
 */
export const CreatorStatsSchema = z.object({
  published_story_count: z.number().int().nonnegative(),
  total_unlocks: z.number().int().nonnegative(),
  total_complete_reads: z.number().int().nonnegative(),
  reactions: z.object({
    CAPTIVATING: z.number().int().nonnegative(),
    NOSTALGIC: z.number().int().nonnegative(),
    CHILLING: z.number().int().nonnegative(),
  }),
});
export type CreatorStats = z.infer<typeof CreatorStatsSchema>;

export const MediaImageFormatSchema = z.enum(["jpeg", "png", "webp"]);
export type MediaImageFormat = z.infer<typeof MediaImageFormatSchema>;

export const MediaUploadResponseSchema = z.object({
  url: z.string().url(),
  format: MediaImageFormatSchema,
  content_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
  size_bytes: z.number().int().positive(),
});
export type MediaUploadResponse = z.infer<typeof MediaUploadResponseSchema>;
