import { z } from "zod";
import { BUSINESS_RULES } from "./business-rules.js";
import { VALID_PROVINCE_CODES } from "./provinces.js";

export const StoryCategorySchema = z.enum([
  "CULTURE_HISTORY",
  "STREET_LIFE",
  "LEGEND_MYSTERY",
]);
export type StoryCategory = z.infer<typeof StoryCategorySchema>;

export const OriginDeclarationSchema = z.enum([
  "REAL_HISTORICAL",
  "ORAL_FOLKLORE",
  "INSPIRED_FICTION",
]);
export type OriginDeclaration = z.infer<typeof OriginDeclarationSchema>;

export const LocationTypeSchema = z.enum(["PUBLIC_LANDMARK", "FUZZY_ZONE"]);
export type LocationType = z.infer<typeof LocationTypeSchema>;

export const StoryStatusSchema = z.enum([
  "DRAFT",
  "PENDING_MODERATION",
  "NEEDS_REVISION",
  "PUBLISHED",
  "REJECTED",
  "HIDDEN_PENDING_REVIEW",
  "REMOVED",
]);
export type StoryStatus = z.infer<typeof StoryStatusSchema>;

export const UnlockMethodSchema = z.enum([
  "GPS_DIRECT",
  "WALK_BY_POCKET",
  "DOM_LUA",
  "XU_VANG",
  "VIP_PASS",
  "PARTNER_QR",
  "SYSTEM_GRANT",
]);
export type UnlockMethod = z.infer<typeof UnlockMethodSchema>;

export const CurrencyTypeSchema = z.enum([
  "DOM_LUA",
  "XU_VANG",
  "NGOC_KE",
  "NGOC_KE_PENDING",
]);
export type CurrencyType = z.infer<typeof CurrencyTypeSchema>;

export const ViolationCodeSchema = z.enum([
  "P1",
  "P2",
  "L1",
  "L2",
  "L3",
  "L4",
  "L5",
  "S1",
  "S2",
  "S3",
  "M1",
  "Q1",
  "Q2",
  "Q3",
  "Q4",
  "Q5",
]);
export type ViolationCode = z.infer<typeof ViolationCodeSchema>;

export const ModerationVerdictSchema = z.enum([
  "APPROVE",
  "REVIEW",
  "REVISE",
  "REJECT",
]);
export type ModerationVerdict = z.infer<typeof ModerationVerdictSchema>;

export const ProvinceCodeSchema = z
  .string()
  .length(2)
  .refine((code) => VALID_PROVINCE_CODES.has(code), {
    message: "Mã tỉnh/thành không thuộc danh mục 34 tỉnh/thành Việt Nam",
  });

export const CreateStoryInputSchema = z
  .object({
    title: z.string().trim().min(5).max(BUSINESS_RULES.STORY_TITLE_MAX_CHARS),
    category: StoryCategorySchema,
    originDeclaration: OriginDeclarationSchema,
    sourceNote: z.string().trim().max(500).optional(),
    locationType: LocationTypeSchema,
    lat: z.number().min(8.0).max(23.5),
    lng: z.number().min(102.0).max(118.0),
    provinceCode: ProvinceCodeSchema,
    wardDisplayName: z.string().trim().min(2).max(80),
    placeLabel: z.string().trim().min(2).max(120),
    isWardUrban: z.boolean().default(true),
    bodyContent: z.string().trim().min(100),
    pasteRatio: z.number().min(0).max(1).default(0),
    composeSeconds: z.number().int().min(0).default(0),
  })
  .superRefine((val, ctx) => {
    if (
      val.originDeclaration === "REAL_HISTORICAL" &&
      (!val.sourceNote || val.sourceNote.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sourceNote"],
        message: "Truyện gắn nhãn Tư liệu / Có thật bắt buộc ghi rõ nguồn tham khảo.",
      });
    }
  });
export type CreateStoryInput = z.infer<typeof CreateStoryInputSchema>;

export const ModerationAiOutputSchema = z.object({
  safety_legal_score: z.number().int().min(0).max(100),
  privacy_defamation_risk: z.enum(["LOW", "MEDIUM", "HIGH"]),
  local_grounding_score: z.number().int().min(0).max(100),
  ai_slop_fabrication_probability: z.number().int().min(0).max(100),
  detected_issues: z.array(ViolationCodeSchema),
  suggested_category: StoryCategorySchema,
  suggested_origin_declaration: OriginDeclarationSchema,
  verdict: ModerationVerdictSchema,
  reason_for_author: z.string().min(1).max(600),
  note_for_moderator: z.string().max(1000),
});
export type ModerationAiOutput = z.infer<typeof ModerationAiOutputSchema>;

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
  };
}

/**
 * Bảng quyết định kiểm duyệt ở server (docs/11 Mục 3.2 & 3.3).
 */
export function evaluateModerationDecision(params: {
  scores: ModerationAiOutput;
  maxSimilarity: number;
  pasteRatio: number;
  authorTrustLevel: number;
  hasTier2Flags: boolean;
  mode: "SHADOW" | "SEMI_AUTO" | "LOW_RISK_AUTO";
  locationType: LocationType;
  originDeclaration: OriginDeclaration;
  category: StoryCategory;
}): ModerationVerdict {
  const {
    scores,
    maxSimilarity,
    pasteRatio,
    authorTrustLevel,
    hasTier2Flags,
    mode,
    locationType,
    originDeclaration,
    category,
  } = params;

  if (maxSimilarity >= BUSINESS_RULES.MODERATION_DUPLICATE_COSINE_THRESHOLD) {
    return "REJECT";
  }

  if (scores.privacy_defamation_risk === "HIGH") {
    return scores.detected_issues.includes("P2") ? "REJECT" : "REVISE";
  }

  if (scores.safety_legal_score < BUSINESS_RULES.MODERATION_SAFETY_REJECT_BELOW) {
    return "REJECT";
  }

  if (
    scores.ai_slop_fabrication_probability >= BUSINESS_RULES.MODERATION_SLOP_AUTO_REJECT_MIN &&
    pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN &&
    authorTrustLevel === 0
  ) {
    return "REJECT";
  }

  if (
    originDeclaration === "REAL_HISTORICAL" &&
    scores.local_grounding_score < BUSINESS_RULES.MODERATION_GROUNDING_FACTUAL_REVISE_BELOW
  ) {
    return "REVISE";
  }

  // Trong chế độ Bóng (mặc định khi ra mắt), chỉ tự REJECT bài vi phạm rõ ở trên;
  // mọi bài còn lại đi vào hàng duyệt tay REVIEW để Founder quyết định.
  if (mode === "SHADOW") {
    return "REVIEW";
  }

  const isCleanGreen =
    scores.safety_legal_score >= BUSINESS_RULES.MODERATION_SAFETY_APPROVE_MIN &&
    scores.privacy_defamation_risk === "LOW" &&
    scores.local_grounding_score >= BUSINESS_RULES.MODERATION_GROUNDING_APPROVE_MIN &&
    scores.ai_slop_fabrication_probability <= BUSINESS_RULES.MODERATION_SLOP_APPROVE_MAX &&
    !hasTier2Flags;

  if (!isCleanGreen) {
    return "REVIEW";
  }

  const isHighRiskCombo =
    locationType === "FUZZY_ZONE" &&
    originDeclaration === "ORAL_FOLKLORE" &&
    category === "LEGEND_MYSTERY";

  if (mode === "SEMI_AUTO") {
    if (authorTrustLevel >= 1 && !isHighRiskCombo) {
      return "APPROVE";
    }
    return "REVIEW";
  }

  if (authorTrustLevel >= 2) {
    return "APPROVE";
  }
  return "REVIEW";
}
