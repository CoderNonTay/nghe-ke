import { z } from "zod";
import { BUSINESS_RULES } from "../business-rules.js";
import { ModerationAiOutputSchema } from "../moderation/rubric-schema.js";
import {
  LocationTypeSchema,
  ModerationVerdictSchema,
  OriginDeclarationSchema,
  StoryCategorySchema,
  StoryStatusSchema,
} from "../schemas.js";

/**
 * Schema trao đổi nội bộ giữa API và Worker kiểm duyệt cục bộ (docs/06 mục 5.7 & docs/15 S4-04).
 * Thuần dữ liệu trình duyệt/RN — không import module Node hay biến môi trường.
 * TUYỆT ĐỐI KHÔNG chứa author_id, username, display_name, số điện thoại hay raw_submitted_geog.
 */

export const LeaseBatchBodySchema = z.object({
  worker_id: z.string().trim().min(1).max(60),
  max: z
    .number()
    .int()
    .min(1)
    .max(BUSINESS_RULES.MODERATION_LEASE_BATCH)
    .default(BUSINESS_RULES.MODERATION_LEASE_BATCH),
});
export type LeaseBatchBody = z.infer<typeof LeaseBatchBodySchema>;

export const WorkerModerationTelemetrySchema = z.object({
  paste_ratio: z.number().finite().min(0).max(1),
  compose_minutes: z.number().finite().min(0),
  posts_24h: z.number().int().min(1),
  provinces_24h: z.number().int().min(1),
});
export type WorkerModerationTelemetry = z.infer<typeof WorkerModerationTelemetrySchema>;

export const WorkerModerationInputSchema = z.object({
  title: z.string(),
  body: z.string(),
  word_count: z.number().int().positive(),
  province_name: z.string(),
  ward_display_name: z.string(),
  location_type: LocationTypeSchema,
  origin_declaration: OriginDeclarationSchema,
  category: StoryCategorySchema,
  source_note: z.string().nullable(),
  telemetry: WorkerModerationTelemetrySchema,
});
export type WorkerModerationInput = z.infer<typeof WorkerModerationInputSchema>;

export const LeasedModerationJobSchema = z.object({
  job_id: z.string().uuid(),
  story_id: z.string().uuid(),
  attempts: z.number().int().positive(),
  input: WorkerModerationInputSchema,
});
export type LeasedModerationJob = z.infer<typeof LeasedModerationJobSchema>;

/** Ứng viên bù embedding cho các bài đã đi đường dự phòng cloud — không có định danh tác giả hay tọa độ gốc. */
export const BackfillEmbeddingCandidateSchema = z.object({
  story_id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
});
export type BackfillEmbeddingCandidate = z.infer<typeof BackfillEmbeddingCandidateSchema>;

export const LeaseBatchResponseSchema = z.object({
  jobs: z.array(LeasedModerationJobSchema),
  backfill_embeddings: z.array(BackfillEmbeddingCandidateSchema).default([]),
});
export type LeaseBatchResponse = z.infer<typeof LeaseBatchResponseSchema>;

export const SimilarityBodySchema = z.object({
  job_id: z.string().uuid().optional(),
  story_id: z.string().uuid(),
  model_name: z.string().trim().min(1).max(60).default("bge-m3"),
  embedding: z
    .array(z.number().finite())
    .length(BUSINESS_RULES.EMBEDDING_DIMENSIONS)
    .refine((vec) => vec.some((v) => v !== 0), {
      message: "Vector embedding không được là vector 0.",
    }),
});
export type SimilarityBody = z.infer<typeof SimilarityBodySchema>;

export const SimilarStoryMatchSchema = z.object({
  story_id: z.string().uuid(),
  similarity: z.number().finite().min(0).max(1),
});
export type SimilarStoryMatch = z.infer<typeof SimilarStoryMatchSchema>;

export const SimilarityResponseSchema = z.object({
  max_similarity: z.number().finite().min(0).max(1),
  top: z.array(SimilarStoryMatchSchema).max(3),
});
export type SimilarityResponse = z.infer<typeof SimilarityResponseSchema>;

/** Cờ hiệu chỉnh Pha 2B System-1 Jev và đường dự phòng cloud thiếu logprobs (docs/06 mục 5.7, docs/11 mục 3.2 bản 1.3). */
export const ModerationCalibrationFlagSchema = z.enum([
  "calibration_uncertain",
  "fallback_uncalibrated",
]);
export type ModerationCalibrationFlag = z.infer<typeof ModerationCalibrationFlagSchema>;

export const SubmitWorkerResultBodySchema = z.object({
  job_id: z.string().uuid(),
  worker_id: z.string().trim().min(1).max(60),
  ai_model: z.string().trim().min(1).max(80),
  scores: ModerationAiOutputSchema,
  prompt_tokens: z.number().int().min(0).optional(),
  tier_flags: z.array(ModerationCalibrationFlagSchema).max(4).optional(),
});
export type SubmitWorkerResultBody = z.infer<typeof SubmitWorkerResultBodySchema>;

export const SubmitWorkerResultResponseSchema = z.object({
  job_id: z.string().uuid(),
  story_id: z.string().uuid(),
  decision: ModerationVerdictSchema,
  story_status: StoryStatusSchema,
});
export type SubmitWorkerResultResponse = z.infer<typeof SubmitWorkerResultResponseSchema>;
