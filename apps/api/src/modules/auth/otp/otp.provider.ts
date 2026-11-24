export const OTP_PROVIDER_TOKEN = Symbol("OTP_PROVIDER_TOKEN");

export interface SendOtpPayload {
  phoneE164: string;
  code: string;
  ttlSeconds: number;
}

export interface OtpSendResult {
  channel: "console" | "zalo_zns" | "sms_fallback";
  providerMessageId?: string;
}

export interface OtpProvider {
  sendOtp(payload: SendOtpPayload): Promise<OtpSendResult>;
}

/**
 * Che toàn bộ số điện thoại, chỉ giữ tối đa 3 chữ số cuối (`***678`) để an toàn khi ghi log.
 */
export function maskPhoneForLog(phoneE164: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  if (digits.length < 3) {
    return "***";
  }
  return `***${digits.slice(-3)}`;
}
