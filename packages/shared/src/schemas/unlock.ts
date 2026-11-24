import { z } from "zod";
import { BUSINESS_RULES } from "../business-rules.js";
import {
  OriginDeclarationSchema,
  ProvinceCodeSchema,
  StoryCategorySchema,
  UnlockMethodSchema,
} from "../schemas.js";
import { StoryFullSchema } from "./story-read.js";

const LatitudeSchema = z.number().finite().min(-90).max(90);
const LongitudeSchema = z.number().finite().min(-180).max(180);

/**
 * Tín hiệu GPS gửi từ thiết bị cho các endpoint quét/mở khóa thực địa (docs/15 mục 2.4 & S3-02).
 * Không chặn `accuracy_m > 100` ở lớp Zod để server phân biệt rõ mã lỗi `GPS_ACCURACY_TOO_LOW` (422).
 */
export const GpsFixSchema = z.object({
  lat: LatitudeSchema,
  lng: LongitudeSchema,
  accuracy_m: z.number().finite().nonnegative(),
  is_mock: z.boolean().default(false),
});
export type GpsFix = z.infer<typeof GpsFixSchema>;

export const ScanNearbyBodySchema = GpsFixSchema;
export type ScanNearbyBody = z.infer<typeof ScanNearbyBodySchema>;

export const NearbyStorySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  category: StoryCategorySchema,
  ward_display_name: z.string(),
  place_label: z.string(),
  unlock_radius_m: z.number().int().positive(),
  distance_m: z.number().nonnegative(),
});
export type NearbyStory = z.infer<typeof NearbyStorySchema>;

export const ScanNearbyResponseSchema = z.object({
  stories: z.array(NearbyStorySchema),
  remaining_today: z.number().int().min(0),
  pioneer_cell_open: z.boolean(),
});
export type ScanNearbyResponse = z.infer<typeof ScanNearbyResponseSchema>;

export const GpsUnlockBodySchema = GpsFixSchema.extend({
  story_id: z.string().uuid(),
});
export type GpsUnlockBody = z.infer<typeof GpsUnlockBodySchema>;

export const UnlockResultMethodSchema = z.union([
  UnlockMethodSchema,
  z.literal("OWN"),
]);
export type UnlockResultMethod = z.infer<typeof UnlockResultMethodSchema>;

export const UnlockResultSchema = z.object({
  story: StoryFullSchema,
  unlock_method: UnlockResultMethodSchema,
  stamp_label: z.string().nullable(),
  already_unlocked: z.boolean(),
});
export type UnlockResult = z.infer<typeof UnlockResultSchema>;

export const PocketClaimBodySchema = GpsFixSchema.extend({
  story_ids: z
    .array(z.string().uuid())
    .min(1, "Cần chọn ít nhất 1 câu chuyện để bỏ túi.")
    .max(
      BUSINESS_RULES.SCAN_NEARBY_LIMIT,
      `Chỉ được bỏ túi tối đa ${BUSINESS_RULES.SCAN_NEARBY_LIMIT} câu chuyện mỗi lần.`,
    ),
});
export type PocketClaimBody = z.infer<typeof PocketClaimBodySchema>;

export const PocketClaimSkipReasonSchema = z.enum([
  "OUT_OF_RANGE",
  "ALREADY_UNLOCKED",
  "DAILY_LIMIT",
  "NOT_AVAILABLE",
]);
export type PocketClaimSkipReason = z.infer<typeof PocketClaimSkipReasonSchema>;

export const PocketClaimSkippedItemSchema = z.object({
  story_id: z.string().uuid(),
  reason: PocketClaimSkipReasonSchema,
});
export type PocketClaimSkippedItem = z.infer<
  typeof PocketClaimSkippedItemSchema
>;

export const PocketClaimResponseSchema = z.object({
  claimed: z.array(z.string().uuid()),
  skipped: z.array(PocketClaimSkippedItemSchema),
  remaining_today: z.number().int().min(0),
});
export type PocketClaimResponse = z.infer<typeof PocketClaimResponseSchema>;

/** Phase 1A chỉ hỗ trợ mở khóa từ xa bằng Đốm Lửa (AGENTS.md Quy tắc 6 & docs/15 S3-03). */
export const RemoteUnlockMethodSchema = z.literal("DOM_LUA");
export type RemoteUnlockMethod = z.infer<typeof RemoteUnlockMethodSchema>;

export const RemoteUnlockBodySchema = z.object({
  story_id: z.string().uuid(),
  method: RemoteUnlockMethodSchema,
});
export type RemoteUnlockBody = z.infer<typeof RemoteUnlockBodySchema>;

export const RemoteUnlockResponseSchema = UnlockResultSchema.extend({
  balance: z.number().int().min(0),
});
export type RemoteUnlockResponse = z.infer<typeof RemoteUnlockResponseSchema>;

export const PocketStorySummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  place_label: z.string(),
  ward_display_name: z.string(),
  province_code: ProvinceCodeSchema,
  author_display_name: z.string(),
  word_count: z.number().int().positive(),
});
export type PocketStorySummary = z.infer<typeof PocketStorySummarySchema>;

export const PocketItemSchema = z.object({
  story: PocketStorySummarySchema,
  unlock_method: UnlockMethodSchema,
  stamp_label: z.string().nullable(),
  unlocked_at: z.string().datetime(),
});
export type PocketItem = z.infer<typeof PocketItemSchema>;

export const PocketPageSchema = z.object({
  items: z.array(PocketItemSchema),
  next_cursor: z.string().nullable(),
});
export type PocketPage = z.infer<typeof PocketPageSchema>;

export const PocketIdsResponseSchema = z.object({
  ids: z.array(z.string().uuid()),
});
export type PocketIdsResponse = z.infer<typeof PocketIdsResponseSchema>;
