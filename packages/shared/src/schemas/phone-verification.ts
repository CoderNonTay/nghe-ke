import { z } from "zod";
import { BUSINESS_RULES } from "../business-rules.js";

const ALLOWED_PHONE_CHARS_REGEX = /^[0-9+\s().-]+$/;
const VN_MOBILE_COMPACT_REGEX = /^(?:\+84|84|0)([35789]\d{8})$/;

/**
 * Chuẩn hóa số di động Việt Nam về định dạng E.164 `+84xxxxxxxxx`
 * (9 chữ số sau `+84`, đầu số `3|5|7|8|9`). Trả `null` nếu sai định dạng.
 */
export function normalizeVietnameseMobile(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || !ALLOWED_PHONE_CHARS_REGEX.test(trimmed)) {
    return null;
  }
  const compact = trimmed.replace(/[\s().-]+/g, "");
  const match = VN_MOBILE_COMPACT_REGEX.exec(compact);
  if (!match?.[1]) {
    return null;
  }
  return `+84${match[1]}`;
}

const VietnameseMobileInputSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập số điện thoại di động Việt Nam.")
  .max(32, "Số điện thoại di động Việt Nam không hợp lệ.")
  .refine(
    (value) => normalizeVietnameseMobile(value) !== null,
    "Số điện thoại di động Việt Nam không hợp lệ.",
  );

const AgeConfirmedSchema = z.literal(true, {
  errorMap: () => ({
    message: `Bạn cần xác nhận đã đủ ${BUSINESS_RULES.MINIMUM_USER_AGE} tuổi để tiếp tục.`,
  }),
});

export const RequestOtpBodySchema = z.object({
  phone: VietnameseMobileInputSchema,
  age_confirmed: AgeConfirmedSchema,
  device_id: z
    .string()
    .trim()
    .min(4, "Mã thiết bị phải từ 4 đến 128 ký tự.")
    .max(128, "Mã thiết bị phải từ 4 đến 128 ký tự."),
});
export type RequestOtpBody = z.infer<typeof RequestOtpBodySchema>;

export const RequestOtpResponseSchema = z.object({
  resend_after_sec: z.number().int().positive(),
  expires_in_sec: z.number().int().positive(),
});
export type RequestOtpResponse = z.infer<typeof RequestOtpResponseSchema>;

export const VerifyOtpBodySchema = z.object({
  phone: VietnameseMobileInputSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Mã xác thực OTP phải gồm đúng 6 chữ số."),
  age_confirmed: AgeConfirmedSchema,
});
export type VerifyOtpBody = z.infer<typeof VerifyOtpBodySchema>;

export const PushPlatformSchema = z.enum(["IOS", "ANDROID"]);
export type PushPlatform = z.infer<typeof PushPlatformSchema>;

export const RegisterPushTokenBodySchema = z.object({
  token: z
    .string()
    .trim()
    .min(10, "Mã nhận thông báo phải từ 10 đến 255 ký tự.")
    .max(255, "Mã nhận thông báo phải từ 10 đến 255 ký tự."),
  platform: PushPlatformSchema,
});
export type RegisterPushTokenBody = z.infer<typeof RegisterPushTokenBodySchema>;
