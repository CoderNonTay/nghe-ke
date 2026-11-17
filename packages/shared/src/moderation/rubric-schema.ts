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
 * Bản JSON Schema của ModerationAiOutputSchema, truyền vào tham số `format` của Ollama
 * và model dự phòng. Lấy enum từ zod để hai bản không lệch nhau.
 */
export const MODERATION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(ModerationAiOutputSchema.shape),
  properties: {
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
  },
};
