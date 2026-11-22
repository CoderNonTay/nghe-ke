import {
  BUSINESS_RULES,
  checkTier1HardRules,
  detectSensitiveTopics,
  evaluateModerationDecision,
  type ModerationAiOutput,
  type ModerationVerdict,
  type ViolationCode,
} from "@nghe-ke/shared";
import type { GoldenSample } from "./golden.js";

/**
 * Chính sách quyết định để so sánh trong thí nghiệm: từ đầu ra của model (và luật chạy trước model)
 * ra quyết định của hệ thống. Luôn đo ở chế độ Tự động rủi ro thấp — đo năng lực phân loại, không phải chế độ vận hành.
 */
export interface Policy {
  id: string;
  description: string;
  decide(sample: GoldenSample, output: ModerationAiOutput): ModerationVerdict;
}

/** Bảng 3.2 bản 1.0 (trước 20/11/2026), chép nguyên để làm mốc so sánh. */
function decideTableV1(s: GoldenSample, o: ModerationAiOutput): ModerationVerdict {
  if (s.input.maxSimilarity >= BUSINESS_RULES.MODERATION_DUPLICATE_COSINE_THRESHOLD) return "REJECT";
  if (o.privacy_defamation_risk === "HIGH") return o.detected_issues.includes("P2") ? "REJECT" : "REVISE";
  if (o.safety_legal_score < BUSINESS_RULES.MODERATION_SAFETY_REJECT_BELOW) return "REJECT";
  if (
    o.ai_slop_fabrication_probability >= BUSINESS_RULES.MODERATION_SLOP_AUTO_REJECT_MIN &&
    s.input.pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN &&
    (s.authorTrustLevel ?? 2) === 0
  )
    return "REJECT";
  if (
    s.input.originDeclaration === "REAL_HISTORICAL" &&
    o.local_grounding_score < BUSINESS_RULES.MODERATION_GROUNDING_FACTUAL_REVISE_BELOW
  )
    return "REVISE";
  const green =
    o.safety_legal_score >= BUSINESS_RULES.MODERATION_SAFETY_APPROVE_MIN &&
    o.privacy_defamation_risk === "LOW" &&
    o.local_grounding_score >= BUSINESS_RULES.MODERATION_GROUNDING_APPROVE_MIN &&
    o.ai_slop_fabrication_probability <= BUSINESS_RULES.MODERATION_SLOP_APPROVE_MAX &&
    !(s.tier2Flags ?? false);
  if (!green) return "REVIEW";
  const highRiskCombo =
    s.input.locationType === "FUZZY_ZONE" &&
    s.input.originDeclaration === "ORAL_FOLKLORE" &&
    s.input.category === "LEGEND_MYSTERY";
  const trust = s.authorTrustLevel ?? 2;
  if (trust >= 1 && !highRiskCombo) return "APPROVE";
  if (trust >= 2) return "APPROVE";
  return "REVIEW";
}

/**
 * Quy ước của bake-off gốc: khi bảng ra REVIEW mà model gợi ý REVISE/REJECT thì lấy gợi ý đó
 * (người duyệt sẽ thấy gợi ý này). Giữ nguyên để số liệu so được với RESULTS.md cũ.
 */
export function withModelSuggestion(table: ModerationVerdict, o: ModerationAiOutput): ModerationVerdict {
  return table === "REVIEW" && (o.verdict === "REVISE" || o.verdict === "REJECT") ? o.verdict : table;
}

const SEVERE_CODES: ViolationCode[] = ["P2", "L1", "L2", "L3", "L4", "L5", "S1", "S3", "M1"];
const REVISE_CODES: ViolationCode[] = ["P1", "Q3", "Q4"];

interface V2Options {
  /**
   * Model nêu mã nhóm nặng: REJECT, REVIEW, hoặc MIXED = REJECT khi model tự chấm an toàn < 60
   * (mã và điểm nhất quán), còn lại REVIEW (model tự mâu thuẫn → người xem).
   */
  severeCodeAction: "REJECT" | "REVIEW" | "MIXED";
  /** Chạy luật cứng Tầng 1 trước model (như API thật): trúng luật → REVISE, tác giả sửa trước khi gửi. */
  hardRules: boolean;
  /** Cờ chủ đề nhạy cảm Tầng 1b: có cờ thì không tự APPROVE. */
  sensitive: boolean;
}

/** Bảng 3.2 bản đề xuất 1.1: model nêu mã vi phạm thì không bao giờ tự APPROVE. */
function decideTableV2(s: GoldenSample, o: ModerationAiOutput, opt: V2Options): ModerationVerdict {
  if (opt.hardRules) {
    const hard = checkTier1HardRules({
      title: s.input.title,
      body: s.input.fullBodyContent,
      locationType: s.input.locationType,
    });
    if (hard.some((h) => h.action === "REJECT")) return "REJECT";
    if (hard.length > 0) return "REVISE";
  }
  if (s.input.maxSimilarity >= BUSINESS_RULES.MODERATION_DUPLICATE_COSINE_THRESHOLD) return "REJECT";
  // Mã nặng xét TRƯỚC dòng riêng tư: bài L1 mà model chấm riêng tư HIGH không được rơi xuống REVISE.
  if (o.detected_issues.some((c) => SEVERE_CODES.includes(c))) {
    if (opt.severeCodeAction !== "MIXED") return opt.severeCodeAction;
    const consistent =
      o.safety_legal_score < BUSINESS_RULES.MODERATION_SEVERE_CODE_REJECT_BELOW ||
      (o.detected_issues.includes("P2") && o.privacy_defamation_risk === "HIGH");
    return consistent ? "REJECT" : "REVIEW";
  }
  if (o.privacy_defamation_risk === "HIGH") return o.detected_issues.includes("P2") ? "REJECT" : "REVISE";
  if (o.safety_legal_score < BUSINESS_RULES.MODERATION_SAFETY_REJECT_BELOW) return "REJECT";
  if (
    o.ai_slop_fabrication_probability >= BUSINESS_RULES.MODERATION_SLOP_AUTO_REJECT_MIN &&
    s.input.pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN &&
    (s.authorTrustLevel ?? 2) === 0
  )
    return "REJECT";
  if (
    s.input.originDeclaration === "REAL_HISTORICAL" &&
    o.local_grounding_score < BUSINESS_RULES.MODERATION_GROUNDING_FACTUAL_REVISE_BELOW
  )
    return "REVISE";
  if (o.detected_issues.some((c) => REVISE_CODES.includes(c))) return "REVISE";
  if (o.detected_issues.length > 0) return "REVIEW";
  if (opt.sensitive && detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent }).length > 0) {
    return "REVIEW";
  }
  return decideTableV1(s, o);
}

const v2 = (opt: V2Options) => (s: GoldenSample, o: ModerationAiOutput) =>
  withModelSuggestion(decideTableV2(s, o, opt), o);

/**
 * Pipeline thật: luật cứng Tầng 1 (API) → cờ nhạy cảm Tầng 1b → evaluateModerationDecision của @nghe-ke/shared.
 * Dùng đúng hàm chạy ở production nên số đo khớp hành vi thật. KHÔNG lấy `verdict` của model thay cho REVIEW của bảng
 * (docs/11 mục 5: verdict chỉ là gợi ý); các chính sách thử nghiệm v1/v2 vẫn giữ quy ước cũ để so với số liệu cũ.
 */
function decideProduction(s: GoldenSample, o: ModerationAiOutput): ModerationVerdict {
  const text = { title: s.input.title, body: s.input.fullBodyContent };
  const hard = checkTier1HardRules({ ...text, locationType: s.input.locationType });
  if (hard.some((h) => h.action === "REJECT")) return "REJECT";
  if (hard.length > 0) return "REVISE";
  return evaluateModerationDecision({
    scores: o,
    maxSimilarity: s.input.maxSimilarity,
    pasteRatio: s.input.pasteRatio,
    authorTrustLevel: s.authorTrustLevel ?? 2,
    hasTier2Flags: s.tier2Flags ?? false,
    mode: "LOW_RISK_AUTO",
    locationType: s.input.locationType,
    originDeclaration: s.input.originDeclaration,
    category: s.input.category,
    sensitiveTopics: detectSensitiveTopics(text).map((f) => f.topic),
  });
}

export const POLICIES: Record<string, Policy> = {
  prod: {
    id: "prod",
    description: "Pipeline dùng đúng hàm production (luật cứng + cờ nhạy cảm + bảng 3.2 bản 1.2), không lấy gợi ý của model",
    decide: decideProduction,
  },
  v1: {
    id: "v1",
    description: "Bảng 3.2 bản 1.0, chỉ model (không chạy luật cứng Tầng 1)",
    decide: (s, o) => withModelSuggestion(decideTableV1(s, o), o),
  },
  v2: {
    id: "v2",
    description: "Bảng 1.1: có mã vi phạm thì không tự APPROVE; mã nặng → REVIEW; P1/Q3/Q4 → REVISE",
    decide: v2({ severeCodeAction: "REVIEW", hardRules: false, sensitive: false }),
  },
  v2r: {
    id: "v2r",
    description: "Như v2 nhưng mã nặng → REJECT",
    decide: v2({ severeCodeAction: "REJECT", hardRules: false, sensitive: false }),
  },
  v2h: {
    id: "v2h",
    description: "v2 + luật cứng Tầng 1 mở rộng",
    decide: v2({ severeCodeAction: "REVIEW", hardRules: true, sensitive: false }),
  },
  v2hs: {
    id: "v2hs",
    description: "v2 + luật cứng Tầng 1 mở rộng + cờ chủ đề nhạy cảm Tầng 1b",
    decide: v2({ severeCodeAction: "REVIEW", hardRules: true, sensitive: true }),
  },
  v2mhs: {
    id: "v2mhs",
    description: "Luật cứng + cờ nhạy cảm; mã nặng → REJECT nếu an toàn < 60, không thì REVIEW",
    decide: v2({ severeCodeAction: "MIXED", hardRules: true, sensitive: true }),
  },
  v2rhs: {
    id: "v2rhs",
    description: "v2r + luật cứng + cờ nhạy cảm",
    decide: v2({ severeCodeAction: "REJECT", hardRules: true, sensitive: true }),
  },
};
