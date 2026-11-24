import { z } from "zod";
import { BUSINESS_RULES } from "../business-rules.js";

// --- Bình luận hai tầng (S5-03) ---

export const CommentZoneSchema = z.enum(["public", "spoiler"]);
export type CommentZone = z.infer<typeof CommentZoneSchema>;

export const CommentStatusSchema = z.enum([
  "VISIBLE",
  "HIDDEN_AUTO",
  "HIDDEN_MOD",
  "DELETED",
]);
export type CommentStatus = z.infer<typeof CommentStatusSchema>;

export const CommentAuthorSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  is_deleted: z.boolean(),
});
export type CommentAuthor = z.infer<typeof CommentAuthorSchema>;

export const CreateCommentBodySchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Nội dung bình luận không được để trống.")
    .max(
      BUSINESS_RULES.COMMENT_MAX_CHARS,
      `Bình luận tối đa ${BUSINESS_RULES.COMMENT_MAX_CHARS} ký tự.`,
    ),
  is_spoiler_zone: z.boolean().default(true),
  parent_id: z.string().uuid().nullable().optional(),
});
export type CreateCommentBody = z.infer<typeof CreateCommentBodySchema>;

export const CommentItemSchema = z.object({
  id: z.string().uuid(),
  story_id: z.string().uuid(),
  user_id: z.string().uuid(),
  parent_id: z.string().uuid().nullable(),
  body: z.string(),
  is_spoiler_zone: z.boolean(),
  status: CommentStatusSchema,
  created_at: z.string().datetime(),
  author: CommentAuthorSchema,
});
export type CommentItem = z.infer<typeof CommentItemSchema>;

export const CommentPageSchema = z.object({
  items: z.array(CommentItemSchema),
  next_cursor: z.string().nullable(),
});
export type CommentPage = z.infer<typeof CommentPageSchema>;

// --- Báo cáo & Chặn (S5-04) ---

export const ReportTargetTypeSchema = z.enum(["STORY", "COMMENT", "USER"]);
export type ReportTargetType = z.infer<typeof ReportTargetTypeSchema>;

export const ReportReasonCodeSchema = z.enum([
  "ABOUT_ME_OR_MY_PLACE",
  "ILLEGAL",
  "DEFAMATION",
  "SPAM",
  "AI_SLOP",
  "PLAGIARISM",
  "WRONG_LOCATION",
  "FACT_CORRECTION",
  "OTHER",
]);
export type ReportReasonCode = z.infer<typeof ReportReasonCodeSchema>;

export const ReportStatusSchema = z.enum([
  "OPEN",
  "RESOLVED_ACTIONED",
  "RESOLVED_DISMISSED",
]);
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

export const CreateReportBodySchema = z.object({
  target_type: ReportTargetTypeSchema,
  target_id: z.string().uuid(),
  reason_code: ReportReasonCodeSchema,
  note: z.string().trim().max(1000, "Ghi chú tối đa 1000 ký tự.").nullable().optional(),
});
export type CreateReportBody = z.infer<typeof CreateReportBodySchema>;

export const CreateReportResponseSchema = z.object({
  id: z.string().uuid(),
  target_type: ReportTargetTypeSchema,
  target_id: z.string().uuid(),
  reason_code: ReportReasonCodeSchema,
  status: ReportStatusSchema,
  story_auto_hidden: z.boolean(),
  comment_auto_hidden: z.boolean(),
  idempotent: z.boolean(),
  created_at: z.string().datetime(),
});
export type CreateReportResponse = z.infer<typeof CreateReportResponseSchema>;

export const BlockedUserItemSchema = z.object({
  user_id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  blocked_at: z.string().datetime(),
});
export type BlockedUserItem = z.infer<typeof BlockedUserItemSchema>;

export const BlockedUsersPageSchema = z.object({
  items: z.array(BlockedUserItemSchema),
  next_cursor: z.string().nullable(),
});
export type BlockedUsersPage = z.infer<typeof BlockedUsersPageSchema>;

// --- Quản trị Báo cáo & Khóa/Mở khóa Tài khoản (docs/06 mục 5.6) ---

export const AdminReportItemSchema = z.object({
  id: z.string().uuid(),
  reporter_id: z.string().uuid(),
  target_type: ReportTargetTypeSchema,
  target_id: z.string().uuid(),
  reason_code: ReportReasonCodeSchema,
  note: z.string().nullable(),
  status: ReportStatusSchema,
  priority: z.number().int().min(1).max(3),
  resolved_by: z.string().uuid().nullable(),
  resolved_at: z.string().datetime().nullable(),
  created_at: z.string().datetime(),
  sla_deadline_at: z.string().datetime(),
});
export type AdminReportItem = z.infer<typeof AdminReportItemSchema>;

export const AdminReportsListResponseSchema = z.object({
  items: z.array(AdminReportItemSchema),
});
export type AdminReportsListResponse = z.infer<typeof AdminReportsListResponseSchema>;

export const ResolveReportStoryActionSchema = z.enum([
  "KEEP_PUBLISHED",
  "REMOVE",
  "KEEP_HIDDEN",
]);
export type ResolveReportStoryAction = z.infer<typeof ResolveReportStoryActionSchema>;

export const ResolveReportBodySchema = z.object({
  status: z.enum(["RESOLVED_ACTIONED", "RESOLVED_DISMISSED"]),
  story_action: ResolveReportStoryActionSchema.optional(),
  note: z.string().trim().max(1000, "Ghi chú tối đa 1000 ký tự.").optional(),
});
export type ResolveReportBody = z.infer<typeof ResolveReportBodySchema>;

export const ResolveReportResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["RESOLVED_ACTIONED", "RESOLVED_DISMISSED"]),
  target_type: ReportTargetTypeSchema,
  target_id: z.string().uuid(),
  story_status: z.string().nullable(),
  resolved_at: z.string().datetime(),
});
export type ResolveReportResponse = z.infer<typeof ResolveReportResponseSchema>;

export const AdminSuspendScopeSchema = z.enum(["ACCOUNT", "POSTING"]);
export type AdminSuspendScope = z.infer<typeof AdminSuspendScopeSchema>;

export const AdminSuspendUserBodySchema = z
  .object({
    scope: AdminSuspendScopeSchema,
    days: z.number().int().min(1).max(3650).optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Vui lòng nêu rõ lý do khóa (tối thiểu 3 ký tự).")
      .max(500, "Lý do tối đa 500 ký tự."),
  })
  .superRefine((val, ctx) => {
    if (val.scope === "POSTING" && val.days === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["days"],
        message: "Khóa quyền đăng bắt buộc chỉ định số ngày (days).",
      });
    }
  });
export type AdminSuspendUserBody = z.infer<typeof AdminSuspendUserBodySchema>;

export const AdminSuspendUserResponseSchema = z.object({
  user_id: z.string().uuid(),
  status: z.enum(["ACTIVE", "SUSPENDED", "DELETED"]),
  posting_suspended_until: z.string().datetime().nullable(),
  revoked_refresh_tokens: z.number().int().nonnegative(),
});
export type AdminSuspendUserResponse = z.infer<typeof AdminSuspendUserResponseSchema>;

export const AdminRestoreUserBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Vui lòng nêu rõ lý do khôi phục (tối thiểu 3 ký tự).")
    .max(500, "Lý do tối đa 500 ký tự."),
});
export type AdminRestoreUserBody = z.infer<typeof AdminRestoreUserBodySchema>;

export const AdminRestoreUserResponseSchema = z.object({
  user_id: z.string().uuid(),
  status: z.literal("ACTIVE"),
  posting_suspended_until: z.null(),
});
export type AdminRestoreUserResponse = z.infer<typeof AdminRestoreUserResponseSchema>;
