import { z } from "zod";

/**
 * Schema dùng chung cho Ví Đốm Lửa, Nhiệm vụ hằng ngày, Tiến độ đọc, Mời bạn & Chia sẻ
 * (docs/06 mục 5.3, 5.4 & docs/15 S3-03, S3-04, S5-06).
 * Phase 1A (AGENTS.md Quy tắc 6): chỉ có đơn vị `DOM_LUA`, không có trường tiền thật.
 */

export const WalletTxTypeSchema = z.enum([
  "WELCOME_BONUS",
  "QUEST_REWARD",
  "UNLOCK_SPEND",
  "REFERRAL_REWARD",
  "PIONEER_REWARD",
  "ACCOUNT_DELETED",
  "ADMIN_ADJUST",
]);
export type WalletTxType = z.infer<typeof WalletTxTypeSchema>;

export const WalletBalanceSchema = z.object({
  dom_lua_balance: z.number().int().min(0),
  dom_lua_cap: z.number().int().positive(),
});
export type WalletBalance = z.infer<typeof WalletBalanceSchema>;

export const WalletLedgerEntrySchema = z.object({
  id: z.string().uuid(),
  currency_type: z.literal("DOM_LUA"),
  delta_amount: z.number().int(),
  balance_after: z.number().int().min(0),
  tx_type: z.string().min(1),
  reference_type: z.string().nullable(),
  reference_id: z.string().nullable(),
  created_at: z.string().datetime(),
});
export type WalletLedgerEntry = z.infer<typeof WalletLedgerEntrySchema>;

export const WalletLedgerPageSchema = z.object({
  items: z.array(WalletLedgerEntrySchema),
  next_cursor: z.string().nullable(),
});
export type WalletLedgerPage = z.infer<typeof WalletLedgerPageSchema>;

export const QuestCodeSchema = z.enum([
  "DAILY_CHECKIN",
  "STREAK_7_BONUS",
  "READ_COMPLETE",
  "SHARE_CARD",
  "WALK_BY_SCAN",
  "REWARDED_AD",
]);
export type QuestCode = z.infer<typeof QuestCodeSchema>;

export const QuestStateSchema = z.object({
  code: z.string().min(1),
  title: z.string(),
  reward_dom_lua: z.number().int().positive(),
  daily_limit: z.number().int().positive(),
  claimed_today: z.number().int().min(0),
  eligible: z.boolean(),
  completed: z.boolean(),
});
export type QuestState = z.infer<typeof QuestStateSchema>;

const IsoDateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const StreakStateSchema = z.object({
  current_streak: z.number().int().min(0),
  target_streak: z.number().int().positive(),
  last_checkin_date: IsoDateStringSchema.nullable(),
});
export type StreakState = z.infer<typeof StreakStateSchema>;

export const DailyQuestsResponseSchema = z.object({
  date: IsoDateStringSchema,
  quests: z.array(QuestStateSchema),
  streak: StreakStateSchema,
  wallet: WalletBalanceSchema,
});
export type DailyQuestsResponse = z.infer<typeof DailyQuestsResponseSchema>;

export const ClaimQuestBodySchema = z
  .object({
    story_id: z.string().uuid().optional(),
  })
  .optional();
export type ClaimQuestBody = z.infer<typeof ClaimQuestBodySchema>;

export const ClaimQuestBonusSchema = z.object({
  code: z.literal("STREAK_7_BONUS"),
  reward_granted: z.number().int().min(0),
  capped: z.boolean(),
});
export type ClaimQuestBonus = z.infer<typeof ClaimQuestBonusSchema>;

export const ClaimQuestResponseSchema = z.object({
  reward_granted: z.number().int().min(0),
  capped: z.boolean(),
  balance: z.number().int().min(0),
  streak: StreakStateSchema.optional(),
  bonus: ClaimQuestBonusSchema.optional(),
});
export type ClaimQuestResponse = z.infer<typeof ClaimQuestResponseSchema>;

export const ReadingProgressBodySchema = z.object({
  max_scroll_pct: z.number().int().min(0).max(100),
  dwell_seconds: z.number().int().min(0).max(2_147_483_647),
});
export type ReadingProgressBody = z.infer<typeof ReadingProgressBodySchema>;

export const ReadingProgressResponseSchema = z.object({
  completed: z.boolean(),
});
export type ReadingProgressResponse = z.infer<typeof ReadingProgressResponseSchema>;

export const ApplyReferralBodySchema = z.object({
  referral_code: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập mã giới thiệu.")
    .max(12, "Mã giới thiệu tối đa 12 ký tự."),
});
export type ApplyReferralBody = z.infer<typeof ApplyReferralBodySchema>;

export const ApplyReferralResponseSchema = z.object({
  ok: z.literal(true),
});
export type ApplyReferralResponse = z.infer<typeof ApplyReferralResponseSchema>;

export const ShareEventResponseSchema = z.object({
  ok: z.literal(true),
});
export type ShareEventResponse = z.infer<typeof ShareEventResponseSchema>;
