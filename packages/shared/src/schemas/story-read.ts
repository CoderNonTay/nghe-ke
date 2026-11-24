import { z } from "zod";
import {
  LocationTypeSchema,
  OriginDeclarationSchema,
  ProvinceCodeSchema,
  StoryCategorySchema,
  UnlockMethodSchema,
} from "../schemas.js";

/** Ba loại biểu cảm của truyện theo bảng `story_reactions` (0001_phase_1a.sql). */
export const ReactionTypeSchema = z.enum([
  "CAPTIVATING",
  "NOSTALGIC",
  "CHILLING",
]);
export type ReactionType = z.infer<typeof ReactionTypeSchema>;

/** Trạng thái mở khóa đối với người xem hiện tại (docs/15 S2-04). */
export const UnlockStateSchema = z.enum(["LOCKED", "UNLOCKED", "OWN"]);
export type UnlockState = z.infer<typeof UnlockStateSchema>;

/** Thẻ tác giả công khai gắn kèm truyện; ẩn danh an toàn khi tài khoản đã xóa. */
export const AuthorCardSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  is_system_account: z.boolean(),
  is_founding_creator: z.boolean(),
  is_deleted: z.boolean(),
});
export type AuthorCard = z.infer<typeof AuthorCardSchema>;

/**
 * Phản hồi đọc thử 20% dùng chung cho app và web (`GET /stories/:idOrSlug/preview`).
 * Phase 1A (AGENTS.md Quy tắc 6): KHÔNG chứa `xu_vang_price`, `vip_included` hay `is_premium`.
 */
export const StoryPreviewSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  location_type: LocationTypeSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  unlock_radius_m: z.number().int().positive(),
  province_code: ProvinceCodeSchema,
  province_name: z.string(),
  ward_code: z.string().nullable(),
  ward_display_name: z.string(),
  place_label: z.string(),
  hook_preview: z.string(),
  word_count: z.number().int().positive(),
  reading_time_sec: z.number().int().positive(),
  cover_image_url: z.string().nullable(),
  author: AuthorCardSchema,
  reaction_count: z.number().int().nonnegative(),
  comment_count: z.number().int().nonnegative(),
  published_at: z.string().datetime().nullable(),
  viewer: z.object({
    unlock_state: UnlockStateSchema,
    unlock_method: UnlockMethodSchema.nullable(),
    stamp_label: z.string().nullable(),
    my_reaction: ReactionTypeSchema.nullable(),
    bookmarked: z.boolean(),
  }),
  unlock_options: z.object({
    dom_lua_price: z.number().int().nonnegative().nullable(),
  }),
});
export type StoryPreview = z.infer<typeof StoryPreviewSchema>;

/** Phản hồi toàn văn truyện qua cửa duy nhất `StoryBodyReader` (`GET /stories/:id/full`). */
export const StoryFullSchema = z.object({
  id: z.string().uuid(),
  body: z.string(),
  source_note: z.string().nullable(),
});
export type StoryFull = z.infer<typeof StoryFullSchema>;

/** Thẻ truyện công khai cho trang SEO tỉnh/phường (`GET /places/:provinceCode/stories`, S6-01). */
export const PlaceStoryCardSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  location_type: LocationTypeSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  unlock_radius_m: z.number().int().positive(),
  province_code: ProvinceCodeSchema,
  province_name: z.string(),
  ward_code: z.string().nullable(),
  ward_display_name: z.string(),
  place_label: z.string(),
  hook_preview: z.string(),
  word_count: z.number().int().positive(),
  reading_time_sec: z.number().int().positive(),
  cover_image_url: z.string().nullable(),
  author: AuthorCardSchema,
  reaction_count: z.number().int().nonnegative(),
  comment_count: z.number().int().nonnegative(),
  published_at: z.string().datetime(),
});
export type PlaceStoryCard = z.infer<typeof PlaceStoryCardSchema>;

/** Trang danh sách thẻ truyện theo tỉnh/phường có phân trang con trỏ (S6-01). */
export const PlaceStoriesPageSchema = z.object({
  province_code: ProvinceCodeSchema,
  province_name: z.string(),
  ward_code: z.string().nullable(),
  items: z.array(PlaceStoryCardSchema),
  next_cursor: z.string().nullable(),
});
export type PlaceStoriesPage = z.infer<typeof PlaceStoriesPageSchema>;
