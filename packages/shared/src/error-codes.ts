import { z } from "zod";

/**
 * 19 mã lỗi chuẩn của API Nghe Kể (docs/06 mục 6 & docs/15 mục 2.3).
 * Không thêm mã mới khi chưa cập nhật docs/06 mục 6.
 */
export const ERROR_HTTP_STATUS = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  PHONE_VERIFICATION_REQUIRED: 403,
  POSTING_SUSPENDED: 403,
  STORY_LOCKED: 403,
  NOT_FOUND: 404,
  PHONE_ALREADY_USED: 409,
  OUT_OF_RANGE: 409,
  LOCATION_NOT_TRUSTED: 409,
  QUEST_ALREADY_CLAIMED: 409,
  QUEST_NOT_ELIGIBLE: 409,
  INSUFFICIENT_BALANCE: 402,
  OTP_INVALID: 400,
  IDEMPOTENCY_KEY_REQUIRED: 400,
  VALIDATION_FAILED: 422,
  GPS_ACCURACY_TOO_LOW: 422,
  CONTENT_RULE_VIOLATION: 422,
  RATE_LIMITED: 429,
  DAILY_LIMIT_REACHED: 429,
} as const;

export type ErrorCode = keyof typeof ERROR_HTTP_STATUS;

export const ErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.unknown()).default({}),
  }),
});

export type ApiErrorEnvelope = z.infer<typeof ErrorBodySchema>;

/** Lỗi nghiệp vụ chuẩn hóa để `UnifiedErrorFilter` ánh xạ sang đúng HTTP status & khuôn phản hồi. */
export class AppError extends Error {
  public readonly httpStatus: number;

  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "AppError";
    this.httpStatus = ERROR_HTTP_STATUS[code];
  }
}
