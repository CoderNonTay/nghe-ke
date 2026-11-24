import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  type RegisterPushTokenBody,
  RegisterPushTokenBodySchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

export { type RegisterPushTokenBody, RegisterPushTokenBodySchema };

export const PUSH_GATEWAY_TOKEN = Symbol("PUSH_GATEWAY_TOKEN");

const DEFAULT_EXPO_PUSH_API_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_PUSH_BATCH_SIZE = 100;
const EXPO_PUSH_TIMEOUT_MS = 10_000;
const MAX_PUSH_TOKENS_PER_USER = 10;
const PUSH_TOKEN_ASCII_REGEX = /^[\x21-\x7E]{10,255}$/;

export type ModerationNotificationVerdict = "APPROVE" | "REVISE" | "REJECT";

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  sound?: "default";
  data?: Record<string, string>;
}

export interface PushTicketResult {
  token: string;
  status: "ok" | "error";
  ticketId?: string;
  errorCode?: string;
  message?: string;
}

export interface PushGateway {
  sendBatch(messages: PushMessage[]): Promise<PushTicketResult[]>;
}

export interface ExpoPushGatewayOptions {
  apiUrl?: string;
  accessToken?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ExpoPushApiResponse {
  data?: Array<{
    status?: string;
    id?: string;
    message?: string;
    details?: {
      error?: string;
    };
  }>;
}

const MODERATION_TITLES: Record<ModerationNotificationVerdict, string> = {
  APPROVE: "Câu chuyện của bạn đã lên bản đồ!",
  REVISE: "Câu chuyện cần chỉnh sửa nhẹ trước khi lên bản đồ",
  REJECT: "Câu chuyện chưa thể đăng lên bản đồ",
};

function sanitizeNotificationTitle(storyTitle: string): string {
  const normalized = storyTitle.replace(/[\r\n\t]+/g, " ").trim();
  const max = BUSINESS_RULES.STORY_TITLE_MAX_CHARS;
  return normalized.length > max ? `${normalized.slice(0, max - 3)}...` : normalized;
}

/**
 * Cổng gửi thông báo đẩy mặc định qua Expo Push API (docs/15 S4-07).
 */
export class ExpoPushGateway implements PushGateway {
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: ExpoPushGatewayOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? EXPO_PUSH_TIMEOUT_MS;
  }

  async sendBatch(messages: PushMessage[]): Promise<PushTicketResult[]> {
    if (messages.length === 0) {
      return [];
    }

    const apiUrl =
      this.options.apiUrl?.trim() ||
      process.env.EXPO_PUSH_API_URL?.trim() ||
      DEFAULT_EXPO_PUSH_API_URL;
    const accessToken =
      this.options.accessToken?.trim() || process.env.EXPO_PUSH_ACCESS_TOKEN?.trim() || "";

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const allResults: PushTicketResult[] = [];
    for (let offset = 0; offset < messages.length; offset += EXPO_PUSH_BATCH_SIZE) {
      const chunk = messages.slice(offset, offset + EXPO_PUSH_BATCH_SIZE);
      try {
        const res = await this.fetchImpl(apiUrl, {
          method: "POST",
          headers,
          body: JSON.stringify(chunk),
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (!res.ok) {
          for (const msg of chunk) {
            allResults.push({
              token: msg.to,
              status: "error",
              errorCode: `HTTP_${res.status}`,
              message: `Expo Push trả về HTTP ${res.status}.`,
            });
          }
          continue;
        }
        const parsed = (await res.json()) as ExpoPushApiResponse;
        const tickets = Array.isArray(parsed.data) ? parsed.data : [];
        for (let i = 0; i < chunk.length; i += 1) {
          const msg = chunk[i];
          if (!msg) continue;
          const ticket = tickets[i];
          if (ticket?.status === "ok") {
            allResults.push({
              token: msg.to,
              status: "ok",
              ticketId: typeof ticket.id === "string" ? ticket.id : undefined,
            });
          } else {
            allResults.push({
              token: msg.to,
              status: "error",
              errorCode:
                typeof ticket?.details?.error === "string" ? ticket.details.error : "UNKNOWN_ERROR",
              message: typeof ticket?.message === "string" ? ticket.message : undefined,
            });
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Lỗi kết nối Expo Push.";
        for (const msg of chunk) {
          allResults.push({
            token: msg.to,
            status: "error",
            errorCode: "NETWORK_ERROR",
            message,
          });
        }
      }
    }

    return allResults;
  }
}

export interface NotifyModerationOutcomeParams {
  userId: string;
  storyId: string;
  storyTitle: string;
  verdict: ModerationNotificationVerdict;
}

export interface NotifyModerationOutcomeResult {
  attempted: number;
  delivered: number;
  removedTokens: string[];
}

/**
 * Quản lý mã nhận thông báo đẩy `push_tokens` và gửi thông báo kết quả kiểm duyệt (docs/15 S4-07).
 * Nội dung thông báo chỉ gồm lời nhắn trạng thái và tiêu đề truyện — tuyệt đối không chứa tên người khác, SĐT hay tọa độ.
 */
@Injectable()
export class PushService {
  private readonly gateway: PushGateway;
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(PUSH_GATEWAY_TOKEN) gateway?: PushGateway,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.gateway = gateway ?? new ExpoPushGateway();
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async registerPushToken(userId: string, rawBody: unknown): Promise<{ ok: true }> {
    const input = RegisterPushTokenBodySchema.parse(rawBody);
    if (!PUSH_TOKEN_ASCII_REGEX.test(input.token)) {
      throw new AppError(
        "VALIDATION_FAILED",
        "Mã nhận thông báo chỉ được chứa ký tự ASCII in được, không có khoảng trắng và dài từ 10 đến 255 ký tự.",
      );
    }
    const nowIso = this.clock.now().toISOString();

    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO push_tokens (user_id, token, platform, created_at)
         VALUES ($1::uuid, $2, $3::varchar, $4::timestamptz)
         ON CONFLICT (token) DO UPDATE
            SET user_id = EXCLUDED.user_id,
                platform = EXCLUDED.platform,
                created_at = EXCLUDED.created_at`,
        [userId, input.token, input.platform, nowIso],
      );

      // Giữ tối đa 10 token mới nhất cho mỗi người dùng, xóa các token cũ nhất theo created_at ASC.
      await tx.query(
        `DELETE FROM push_tokens
          WHERE id IN (
            SELECT id
              FROM push_tokens
             WHERE user_id = $1::uuid
             ORDER BY created_at DESC, id DESC
            OFFSET $2::int
          )`,
        [userId, MAX_PUSH_TOKENS_PER_USER],
      );
    });

    return { ok: true };
  }

  async notifyModerationOutcome(
    params: NotifyModerationOutcomeParams,
  ): Promise<NotifyModerationOutcomeResult> {
    const tokenRows = await this.db.query<{ token: string }>(
      `SELECT token
         FROM push_tokens
        WHERE user_id = $1::uuid
        ORDER BY created_at ASC`,
      [params.userId],
    );
    if (tokenRows.rows.length === 0) {
      return { attempted: 0, delivered: 0, removedTokens: [] };
    }

    const title = MODERATION_TITLES[params.verdict];
    const body = sanitizeNotificationTitle(params.storyTitle);
    const messages: PushMessage[] = tokenRows.rows.map((row) => ({
      to: row.token,
      title,
      body,
      sound: "default",
      data: {
        type: "MODERATION_OUTCOME",
        story_id: params.storyId,
        verdict: params.verdict,
      },
    }));

    const results = await this.gateway.sendBatch(messages);
    let delivered = 0;
    const deadTokens = new Set<string>();

    for (const result of results) {
      if (result.status === "ok") {
        delivered += 1;
      } else if (result.errorCode === "DeviceNotRegistered") {
        deadTokens.add(result.token);
      }
    }

    const removedTokens: string[] = [];
    for (const token of deadTokens) {
      await this.db.query(`DELETE FROM push_tokens WHERE token = $1`, [token]);
      removedTokens.push(token);
    }

    return {
      attempted: tokenRows.rows.length,
      delivered,
      removedTokens,
    };
  }
}
