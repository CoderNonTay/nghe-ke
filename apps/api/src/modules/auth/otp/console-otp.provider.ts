import { Inject, Injectable, Optional } from "@nestjs/common";
import { maskPhoneForLog, type OtpProvider, type OtpSendResult, type SendOtpPayload } from "./otp.provider.js";

export const CONSOLE_OTP_LOGGER_TOKEN = Symbol("CONSOLE_OTP_LOGGER_TOKEN");

export type ConsoleOtpLogger = (message: string) => void;

/**
 * Nhà cung cấp OTP cho môi trường dev/test (docs/15 S4-01).
 * Chỉ ghi log mã ngoài môi trường production và tuyệt đối không in số điện thoại đầy đủ.
 */
@Injectable()
export class ConsoleOtpProvider implements OtpProvider {
  constructor(
    @Optional() @Inject(CONSOLE_OTP_LOGGER_TOKEN) private readonly logger?: ConsoleOtpLogger,
  ) {}

  async sendOtp(payload: SendOtpPayload): Promise<OtpSendResult> {
    const isProduction = process.env.NODE_ENV === "production" && process.env.VITEST !== "true";
    if (!isProduction) {
      const maskedPhone = maskPhoneForLog(payload.phoneE164);
      const ttlMinutes = Math.max(1, Math.round(payload.ttlSeconds / 60));
      const line = `[OTP][console] ${maskedPhone} -> ${payload.code} (hết hạn sau ${ttlMinutes} phút)`;
      if (this.logger) {
        this.logger(line);
      } else {
        console.info(line);
      }
    }
    return { channel: "console" };
  }
}
