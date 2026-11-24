import { z } from "zod";

/**
 * Phiên bản văn bản pháp lý & quyền riêng tư hiện hành (docs/09 & docs/15 S1-02, S1-03).
 * Đồng bộ giữa API và Mobile; không chứa bất kỳ phụ thuộc Node hay biến môi trường nào.
 */
export const POLICY_VERSIONS = {
  TERMS: "1.0",
  PRIVACY: "1.0",
  LOCATION: "1.0",
  PUSH: "1.0",
} as const;

export const ConsentTypeSchema = z.enum(["TERMS", "PRIVACY", "LOCATION", "PUSH"]);
export type ConsentType = z.infer<typeof ConsentTypeSchema>;

export const UserRoleSchema = z.enum(["MEMBER", "MODERATOR", "ADMIN"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

const OptionalTrimmedDeviceLabel = z
  .string()
  .trim()
  .max(120, "Tên thiết bị tối đa 120 ký tự.")
  .nullish()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const GoogleAuthBodySchema = z.object({
  id_token: z.string().trim().min(1, "Thiếu mã xác thực Google."),
  device_label: OptionalTrimmedDeviceLabel,
  accepted_terms_version: z.string().trim().min(1).max(16).optional(),
  accepted_privacy_version: z.string().trim().min(1).max(16).optional(),
});
export type GoogleAuthBody = z.infer<typeof GoogleAuthBodySchema>;

export const AppleAuthBodySchema = z.object({
  identity_token: z.string().trim().min(1, "Thiếu mã xác thực Apple."),
  full_name: z
    .string()
    .trim()
    .max(60, "Tên hiển thị tối đa 60 ký tự.")
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  device_label: OptionalTrimmedDeviceLabel,
  accepted_terms_version: z.string().trim().min(1).max(16).optional(),
  accepted_privacy_version: z.string().trim().min(1).max(16).optional(),
});
export type AppleAuthBody = z.infer<typeof AppleAuthBodySchema>;

export const RefreshBodySchema = z.object({
  refresh_token: z.string().trim().min(1, "Thiếu mã làm mới phiên đăng nhập."),
});
export type RefreshBody = z.infer<typeof RefreshBodySchema>;

export const LogoutBodySchema = z.object({
  refresh_token: z.string().trim().min(1, "Thiếu mã làm mới phiên đăng nhập."),
});
export type LogoutBody = z.infer<typeof LogoutBodySchema>;

export const ReviewerLoginBodySchema = z.object({
  email: z.string().trim().email("Địa chỉ email thẩm định không hợp lệ."),
  code: z.string().trim().min(1, "Thiếu mã thẩm định.").max(128),
  device_label: OptionalTrimmedDeviceLabel,
});
export type ReviewerLoginBody = z.infer<typeof ReviewerLoginBodySchema>;

/**
 * Tóm tắt tài khoản trả về cùng phiên đăng nhập (khớp cấu trúc `Me` ở docs/15 S1-03).
 * Phase 1A chỉ có Đốm Lửa — tuyệt đối không có trường tiền thật hay cột nhạy cảm.
 */
export const AuthUserSummarySchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  bio: z.string().nullable(),
  role: UserRoleSchema,
  is_creator: z.boolean(),
  is_founding_creator: z.boolean(),
  trust_level: z.number().int(),
  phone_verified: z.boolean(),
  phone_last3: z.string().length(3).nullable(),
  age_confirmed: z.boolean(),
  posting_suspended_until: z.string().datetime().nullable(),
  referral_code: z.string(),
  created_at: z.string().datetime(),
  wallet: z.object({
    dom_lua_balance: z.number().int().min(0),
    dom_lua_cap: z.number().int().positive(),
  }),
});
export type AuthUserSummary = z.infer<typeof AuthUserSummarySchema>;

export const AuthResultSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().int().positive(),
  is_new_user: z.boolean(),
  user: AuthUserSummarySchema,
});
export type AuthResult = z.infer<typeof AuthResultSchema>;

export const RefreshResultSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().int().positive(),
});
export type RefreshResult = z.infer<typeof RefreshResultSchema>;

/**
 * Cấu hình công khai Phase 1A cho ứng dụng (docs/06 mục 5.1 & docs/15 S6-07).
 * Không phát hành cờ tiền thật ở Phase 1A.
 */
export const PublicConfigSchema = z.object({
  review_login: z.boolean(),
});
export type PublicConfig = z.infer<typeof PublicConfigSchema>;
