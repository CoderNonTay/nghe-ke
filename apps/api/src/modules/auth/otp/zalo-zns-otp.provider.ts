import { randomUUID } from "node:crypto";
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { OtpProvider, OtpSendResult, SendOtpPayload } from "./otp.provider.js";

export const ZALO_ZNS_OTP_OPTIONS_TOKEN = Symbol("ZALO_ZNS_OTP_OPTIONS_TOKEN");

const DEFAULT_ZALO_ZNS_API_URL = "https://business.openapi.zalo.me/message/template";
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

export interface ZaloZnsOtpOptions {
  zaloApiUrl?: string;
  zaloAccessToken?: string;
  zaloTemplateId?: string;
  smsFallbackEnabled?: boolean;
  smsFallbackApiUrl?: string;
  smsFallbackApiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ZaloZnsApiResponse {
  error?: number;
  message?: string;
  data?: {
    msg_id?: string;
  };
}

interface SmsFallbackResponse {
  id?: string;
  message_id?: string;
}

/**
 * Gửi OTP qua Zalo ZNS (~300 đ/tin) và tự động dự phòng sang cổng SMS
 * nếu thuê bao không nhận được qua Zalo hoặc Zalo trả lỗi (docs/15 S4-01).
 */
@Injectable()
export class ZaloZnsOtpProvider implements OtpProvider {
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(
    @Optional() @Inject(ZALO_ZNS_OTP_OPTIONS_TOKEN) private readonly options: ZaloZnsOtpOptions = {},
  ) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  }

  async sendOtp(payload: SendOtpPayload): Promise<OtpSendResult> {
    const zaloApiUrl =
      this.options.zaloApiUrl?.trim() ||
      process.env.ZALO_ZNS_API_URL?.trim() ||
      DEFAULT_ZALO_ZNS_API_URL;
    const zaloAccessToken =
      this.options.zaloAccessToken?.trim() || process.env.ZALO_ZNS_ACCESS_TOKEN?.trim() || "";
    const zaloTemplateId =
      this.options.zaloTemplateId?.trim() || process.env.ZALO_ZNS_TEMPLATE_ID?.trim() || "";

    if (zaloAccessToken && zaloTemplateId) {
      const zaloResult = await this.trySendViaZaloZns({
        apiUrl: zaloApiUrl,
        accessToken: zaloAccessToken,
        templateId: zaloTemplateId,
        payload,
      });
      if (zaloResult) {
        return zaloResult;
      }
    }

    if (!this.isSmsFallbackEnabled()) {
      throw new Error(
        "Không thể gửi mã xác thực OTP qua Zalo ZNS và cổng dự phòng SMS đang tắt (OTP_FALLBACK_SMS_ENABLED=false).",
      );
    }

    const smsUrl =
      this.options.smsFallbackApiUrl?.trim() || process.env.SMS_FALLBACK_API_URL?.trim() || "";
    const smsApiKey =
      this.options.smsFallbackApiKey?.trim() || process.env.SMS_FALLBACK_API_KEY?.trim() || "";

    if (!smsUrl || !smsApiKey) {
      throw new Error(
        "Không thể gửi mã xác thực OTP qua Zalo ZNS và chưa cấu hình cổng SMS dự phòng.",
      );
    }

    return this.sendViaSmsFallback({
      apiUrl: smsUrl,
      apiKey: smsApiKey,
      payload,
    });
  }

  private isSmsFallbackEnabled(): boolean {
    if (typeof this.options.smsFallbackEnabled === "boolean") {
      return this.options.smsFallbackEnabled;
    }
    const raw = process.env.OTP_FALLBACK_SMS_ENABLED?.trim().toLowerCase();
    if (raw === "false" || raw === "0" || raw === "no" || raw === "off") {
      return false;
    }
    return true;
  }

  private async trySendViaZaloZns(params: {
    apiUrl: string;
    accessToken: string;
    templateId: string;
    payload: SendOtpPayload;
  }): Promise<OtpSendResult | null> {
    const zaloPhone = params.payload.phoneE164.replace(/^\+/, "");
    try {
      const res = await this.fetchImpl(params.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          access_token: params.accessToken,
        },
        body: JSON.stringify({
          phone: zaloPhone,
          template_id: params.templateId,
          template_data: {
            otp: params.payload.code,
          },
          tracking_id: randomUUID(),
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!res.ok) {
        return null;
      }
      const parsed = (await res.json()) as ZaloZnsApiResponse;
      if (parsed.error !== 0) {
        return null;
      }
      return {
        channel: "zalo_zns",
        providerMessageId:
          typeof parsed.data?.msg_id === "string" ? parsed.data.msg_id : undefined,
      };
    } catch {
      return null;
    }
  }

  private async sendViaSmsFallback(params: {
    apiUrl: string;
    apiKey: string;
    payload: SendOtpPayload;
  }): Promise<OtpSendResult> {
    const ttlMinutes = Math.max(1, Math.round(params.payload.ttlSeconds / 60));
    const res = await this.fetchImpl(params.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        phone: params.payload.phoneE164,
        message: `Ma xac thuc Nghe Ke cua ban la ${params.payload.code}. Ma co hieu luc trong ${ttlMinutes} phut.`,
        ttl_seconds: params.payload.ttlSeconds,
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!res.ok) {
      throw new Error(`Cổng SMS dự phòng trả về mã lỗi HTTP ${res.status}.`);
    }

    let providerMessageId: string | undefined;
    try {
      const body = (await res.json()) as SmsFallbackResponse;
      providerMessageId =
        typeof body.message_id === "string"
          ? body.message_id
          : typeof body.id === "string"
            ? body.id
            : undefined;
    } catch {
      providerMessageId = undefined;
    }

    return {
      channel: "sms_fallback",
      providerMessageId,
    };
  }
}
