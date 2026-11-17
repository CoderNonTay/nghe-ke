import { BUSINESS_RULES } from "../business-rules.js";
import type {
  LocationType,
  ModerationVerdict,
  OriginDeclaration,
  StoryCategory,
} from "../schemas.js";
import type { ModerationAiOutput } from "./rubric-schema.js";

export type ModerationMode = "SHADOW" | "SEMI_AUTO" | "LOW_RISK_AUTO";

/**
 * Bảng quyết định kiểm duyệt ở server (docs/11 mục 3.2 & 3.3).
 * Xét từ trên xuống, dừng ở dòng đầu tiên khớp. `verdict` thô của model không được dùng ở đây.
 */
export function evaluateModerationDecision(params: {
  scores: ModerationAiOutput;
  maxSimilarity: number;
  pasteRatio: number;
  authorTrustLevel: number;
  hasTier2Flags: boolean;
  mode: ModerationMode;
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

  // Chế độ Bóng (mặc định khi ra mắt): AI chỉ tự REJECT bài trùng lặp;
  // mọi bài khác vào hàng duyệt tay kèm gợi ý của AI để Founder quyết định.
  if (mode === "SHADOW") {
    return "REVIEW";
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

  // Bán tự động: tác giả mức ≥ 1, trừ tổ hợp rủi ro cao. Chế độ Tự động rủi ro thấp giữ quyền này.
  if (authorTrustLevel >= 1 && !isHighRiskCombo) {
    return "APPROVE";
  }
  // Tự động rủi ro thấp: thêm mọi bài xanh của tác giả mức 2, kể cả tổ hợp rủi ro cao.
  if (mode === "LOW_RISK_AUTO" && authorTrustLevel >= 2) {
    return "APPROVE";
  }
  return "REVIEW";
}
