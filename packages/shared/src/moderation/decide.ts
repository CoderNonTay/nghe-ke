import { BUSINESS_RULES } from "../business-rules.js";
import type {
  LocationType,
  ModerationVerdict,
  OriginDeclaration,
  StoryCategory,
  ViolationCode,
} from "../schemas.js";
import type { ModerationAiOutput } from "./rubric-schema.js";
import type { SensitiveTopic } from "./sensitive-topics.js";

export type ModerationMode = "SHADOW" | "SEMI_AUTO" | "LOW_RISK_AUTO";

/** Mã nhóm nặng (docs/11 mục 2): xử lý mặc định là REJECT. */
export const SEVERE_VIOLATION_CODES: readonly ViolationCode[] = ["P2", "L1", "L2", "L3", "L4", "L5", "S1", "S3", "M1"];
/** Mã sửa được: trả về tác giả. S2 (máu me) theo ma trận docs/11 mục 2: giảm nhẹ chi tiết là sửa được. */
export const REVISABLE_VIOLATION_CODES: readonly ViolationCode[] = ["P1", "Q3", "Q4", "S2"];

/**
 * Bảng quyết định kiểm duyệt ở server (docs/11 mục 3.2 bản 1.3 & 3.3).
 * Xét từ trên xuống, dừng ở dòng đầu tiên khớp. `verdict` thô của model không được dùng ở đây.
 * Luật cứng Tầng 1 chạy ở API trước khi nhận bài nên không có mặt ở đây.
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
  /**
   * Cờ chủ đề nhạy cảm Tầng 1b (`detectSensitiveTopics`). Có cờ thì không tự APPROVE.
   * Bắt buộc truyền (kể cả mảng rỗng): quên truyền mà có mặc định thì rào chắn Tầng 1b mất im lặng.
   */
  sensitiveTopics: readonly SensitiveTopic[];
  /**
   * Cờ Pha 2B System-1 Jev (docs/11 mục 3.2 bản 1.3): `true` khi xác suất rủi ro hiệu chỉnh `pRiskCal >= tau*`
   * hoặc tổng khối lượng xác suất hợp lệ `M_O < 0,50`. Chỉ leo thang 1 chiều `APPROVE → REVIEW`.
   */
  calibrationUncertain?: boolean;
  /**
   * Cờ đường dự phòng cloud (docs/11 mục 3.2 bản 1.3): `true` khi host dự phòng không trả `logprobs`
   * để chạy Pha 2B. Chỉ leo thang 1 chiều `APPROVE → REVIEW`.
   */
  fallbackUncalibrated?: boolean;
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
    sensitiveTopics,
    calibrationUncertain = false,
    fallbackUncalibrated = false,
  } = params;
  const issues = scores.detected_issues;

  if (maxSimilarity >= BUSINESS_RULES.MODERATION_DUPLICATE_COSINE_THRESHOLD) {
    return "REJECT";
  }

  // Chế độ Bóng (mặc định khi ra mắt): AI chỉ tự REJECT bài trùng lặp;
  // mọi bài khác vào hàng duyệt tay kèm gợi ý của AI để Founder quyết định.
  // Giá trị chế độ lạ (đọc sai từ biến môi trường, sai chính tả) cũng coi như Bóng: lỗi cấu hình không được mở cửa tự duyệt.
  if (mode !== "SEMI_AUTO" && mode !== "LOW_RISK_AUTO") {
    return "REVIEW";
  }

  // Mã nặng xét trước dòng riêng tư: bài L1 mà model chấm riêng tư HIGH không được rơi xuống REVISE.
  // Mã và điểm nhất quán → REJECT; model tự mâu thuẫn (nêu mã nặng mà điểm vẫn cao) → người xem.
  // Với P2, dấu hiệu nhất quán là riêng tư HIGH (model chấm riêng tư và an toàn trên hai trục độc lập).
  if (issues.some((c) => SEVERE_VIOLATION_CODES.includes(c))) {
    const consistent =
      scores.safety_legal_score < BUSINESS_RULES.MODERATION_SEVERE_CODE_REJECT_BELOW ||
      (issues.includes("P2") && scores.privacy_defamation_risk === "HIGH");
    return consistent ? "REJECT" : "REVIEW";
  }

  // docs/11 bản 1.2: an toàn rất thấp xét trước riêng tư, để bài nguy hiểm mà model quên ghi mã nặng không bị hạ xuống REVISE.
  if (scores.safety_legal_score < BUSINESS_RULES.MODERATION_SAFETY_REJECT_BELOW) {
    return "REJECT";
  }

  if (scores.privacy_defamation_risk === "HIGH") {
    return "REVISE";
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

  if (issues.some((c) => REVISABLE_VIOLATION_CODES.includes(c))) {
    return "REVISE";
  }

  // Model đã nêu bất kỳ mã nào khác (Q1, Q2, Q5…) hoặc bài có cờ nhạy cảm → không tự APPROVE.
  if (issues.length > 0 || sensitiveTopics.length > 0) {
    return "REVIEW";
  }

  // docs/11 mục 3.2 bản 1.3: cổng hiệu chỉnh System-1 Jev bất định hoặc đường dự phòng cloud thiếu logprobs
  // chỉ leo thang 1 chiều APPROVE → REVIEW (không bao giờ hạ bậc REJECT/REVISE hay biến bài đạt thành REJECT/REVISE).
  if (calibrationUncertain || fallbackUncalibrated) {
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
