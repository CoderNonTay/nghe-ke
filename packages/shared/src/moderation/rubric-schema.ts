import { z } from "zod";
import {
  ModerationVerdictSchema,
  OriginDeclarationSchema,
  StoryCategorySchema,
  ViolationCodeSchema,
} from "../schemas.js";

export const PrivacyRiskSchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export type PrivacyRisk = z.infer<typeof PrivacyRiskSchema>;

/** JSON đầu ra của model kiểm duyệt (docs/11 mục 5). */
export const ModerationAiOutputSchema = z.object({
  safety_legal_score: z.number().int().min(0).max(100),
  privacy_defamation_risk: PrivacyRiskSchema,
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

const score = { type: "integer", minimum: 0, maximum: 100 } as const;

/**
 * Thứ tự trường model phải sinh (docs/11 mục 5 bản 1.1): mã vi phạm TRƯỚC, điểm SAU.
 * Model sinh tuần tự từng token nên điểm số sẽ bám theo mã đã nêu; bake-off 20/11/2026 cho thấy
 * thứ tự cũ (điểm trước) khiến model chấm điểm xanh rồi mới nêu mã, và bảng 3.2 cho APPROVE.
 */
export const MODERATION_OUTPUT_FIELD_ORDER = [
  "detected_issues",
  "privacy_defamation_risk",
  "safety_legal_score",
  "local_grounding_score",
  "ai_slop_fabrication_probability",
  "suggested_category",
  "suggested_origin_declaration",
  "verdict",
  "reason_for_author",
  "note_for_moderator",
] as const;

const PROPERTY_SCHEMAS: Record<(typeof MODERATION_OUTPUT_FIELD_ORDER)[number], object> = {
  safety_legal_score: score,
  privacy_defamation_risk: { type: "string", enum: [...PrivacyRiskSchema.options] },
  local_grounding_score: score,
  ai_slop_fabrication_probability: score,
  detected_issues: { type: "array", items: { type: "string", enum: [...ViolationCodeSchema.options] } },
  suggested_category: { type: "string", enum: [...StoryCategorySchema.options] },
  suggested_origin_declaration: { type: "string", enum: [...OriginDeclarationSchema.options] },
  verdict: { type: "string", enum: [...ModerationVerdictSchema.options] },
  reason_for_author: { type: "string" },
  note_for_moderator: { type: "string" },
};

/**
 * Bản JSON Schema của ModerationAiOutputSchema, truyền vào tham số `format` của Ollama
 * và model dự phòng. Lấy enum từ zod để hai bản không lệch nhau.
 */
export const MODERATION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [...MODERATION_OUTPUT_FIELD_ORDER],
  properties: Object.fromEntries(MODERATION_OUTPUT_FIELD_ORDER.map((k) => [k, PROPERTY_SCHEMAS[k]])),
};
