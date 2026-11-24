import {
  ALLOWED_ANALYTICS_EVENTS,
  ALLOWED_DISTANCE_BUCKETS,
  type AllowedAnalyticsEvent,
  ANALYTICS_MAX_BATCH_SIZE,
  type DistanceBucket,
  sanitizeAnalyticsProps,
} from "@nghe-ke/shared";
import type { ApiClient } from "./api-client";
import { type AuthStore, authStore as defaultAuthStore } from "./auth-store";

export type { AllowedAnalyticsEvent, DistanceBucket };
/**
 * Danh mục cố định 20 sự kiện đo lường nội bộ theo docs/13 mục 6 & docs/15 S6-04.
 * Đồng bộ trực tiếp nguồn chân lý từ `@nghe-ke/shared`.
 */
export {
  ALLOWED_ANALYTICS_EVENTS,
  ALLOWED_DISTANCE_BUCKETS,
  ANALYTICS_MAX_BATCH_SIZE,
  sanitizeAnalyticsProps,
};

export const ANALYTICS_EVENT_NAMES = ALLOWED_ANALYTICS_EVENTS;
export type AnalyticsEventName = AllowedAnalyticsEvent;
export const DISTANCE_BUCKETS = ALLOWED_DISTANCE_BUCKETS;

export const ANALYTICS_MAX_QUEUE_SIZE = 200;

export interface QueuedAnalyticsEvent {
  readonly event_name: AnalyticsEventName;
  readonly props: Record<string, unknown>;
  readonly occurred_at: string;
  readonly anon_id?: string;
}

export type AnalyticsTransport = (
  events: readonly QueuedAnalyticsEvent[],
) => Promise<void>;

export interface AnalyticsFlushResult {
  readonly sent: number;
  readonly remaining: number;
  readonly batches: number;
  readonly failed: boolean;
}

export interface AnalyticsQueueOptions {
  readonly transport?: AnalyticsTransport;
  readonly maxBatchSize?: number;
  readonly maxQueueSize?: number;
  readonly anonId?: string;
  readonly now?: () => Date;
  readonly authStore?: AuthStore;
  readonly registerOnAuthLogout?: boolean;
}

/** Tạo transport gửi lô sự kiện tới `POST /analytics/events` qua `ApiClient` khớp `AnalyticsBatchBodySchema`. */
export function createApiAnalyticsTransport(
  apiClient: Pick<ApiClient, "request">,
): AnalyticsTransport {
  return async (events) => {
    if (events.length === 0) return;
    const batchAnonId = events.find(
      (event) => typeof event.anon_id === "string" && event.anon_id.trim().length > 0,
    )?.anon_id;
    await apiClient.request("/analytics/events", {
      method: "POST",
      auth: true,
      body: {
        ...(batchAnonId !== undefined ? { anon_id: batchAnonId } : {}),
        events,
      },
    });
  };
}

/**
 * Hàng đợi đo lường nội bộ chạy trên thiết bị (docs/15 S6-04):
 * - Dùng trực tiếp `ALLOWED_ANALYTICS_EVENTS` (20 sự kiện chuẩn docs/13 mục 6) và `sanitizeAnalyticsProps` từ `@nghe-ke/shared`.
 * - Gửi đúng trường `anon_id` khớp `AnalyticsBatchBodySchema`.
 * - Gom tối đa 50 sự kiện mỗi lô khi `flush()` và giữ trần 200 sự kiện khi mất mạng.
 * - Tự động dọn trạng thái gắn phiên (`queue` & `anon_id`) khi `authStore.logout()` chạy.
 */
export class AnalyticsQueue {
  private readonly maxBatchSize: number;
  private readonly maxQueueSize: number;
  private readonly now: () => Date;
  private readonly unregisterLogoutCleanup: (() => void) | null;
  private anonId: string | undefined;
  private transport: AnalyticsTransport | undefined;
  private queue: QueuedAnalyticsEvent[] = [];
  private flushing: Promise<AnalyticsFlushResult> | null = null;

  constructor(options: AnalyticsQueueOptions = {}) {
    this.transport = options.transport;
    this.maxBatchSize = Math.min(
      ANALYTICS_MAX_BATCH_SIZE,
      Math.max(1, Math.trunc(options.maxBatchSize ?? ANALYTICS_MAX_BATCH_SIZE)),
    );
    this.maxQueueSize = Math.max(
      this.maxBatchSize,
      Math.trunc(options.maxQueueSize ?? ANALYTICS_MAX_QUEUE_SIZE),
    );
    this.anonId = normalizeAnonId(options.anonId);
    this.now = options.now ?? (() => new Date());

    if (options.registerOnAuthLogout === true) {
      const targetAuthStore = options.authStore ?? defaultAuthStore;
      this.unregisterLogoutCleanup = targetAuthStore.registerLogoutCleanup(() => {
        this.resetSession();
      });
    } else {
      this.unregisterLogoutCleanup = null;
    }
  }

  setTransport(transport: AnalyticsTransport | undefined): void {
    this.transport = transport;
  }

  setAnonId(anonId: string | undefined): void {
    this.anonId = normalizeAnonId(anonId);
  }

  getAnonId(): string | undefined {
    return this.anonId;
  }

  size(): number {
    return this.queue.length;
  }

  getPendingEvents(): readonly QueuedAnalyticsEvent[] {
    return [...this.queue];
  }

  clear(): void {
    this.queue = [];
  }

  /** Dọn toàn bộ sự kiện chờ và định danh tạm gắn phiên khi người dùng đăng xuất. */
  resetSession(): void {
    this.queue = [];
    this.anonId = undefined;
  }

  dispose(): void {
    this.unregisterLogoutCleanup?.();
  }

  track(
    eventName: AnalyticsEventName,
    rawProps?: Readonly<Record<string, unknown>>,
  ): QueuedAnalyticsEvent {
    const cleanProps = sanitizeAnalyticsProps(rawProps);
    const entry: QueuedAnalyticsEvent = {
      event_name: eventName,
      props: cleanProps,
      occurred_at: this.now().toISOString(),
      ...(this.anonId !== undefined ? { anon_id: this.anonId } : {}),
    };

    this.queue.push(entry);
    if (this.queue.length > this.maxQueueSize) {
      this.queue.splice(0, this.queue.length - this.maxQueueSize);
    }

    return entry;
  }

  async flush(): Promise<AnalyticsFlushResult> {
    if (this.flushing !== null) {
      return this.flushing;
    }

    const run = this.flushInternal().finally(() => {
      this.flushing = null;
    });
    this.flushing = run;
    return run;
  }

  private async flushInternal(): Promise<AnalyticsFlushResult> {
    if (this.queue.length === 0 || this.transport === undefined) {
      return {
        sent: 0,
        remaining: this.queue.length,
        batches: 0,
        failed: false,
      };
    }

    let sent = 0;
    let batches = 0;

    while (this.queue.length > 0) {
      const batch = this.queue.slice(0, this.maxBatchSize);
      try {
        await this.transport(batch);
      } catch {
        // Mất mạng hoặc lỗi máy chủ tạm thời: giữ nguyên sự kiện chưa gửi để thử lại sau.
        return {
          sent,
          remaining: this.queue.length,
          batches,
          failed: true,
        };
      }

      this.queue.splice(0, batch.length);
      sent += batch.length;
      batches += 1;
    }

    return {
      sent,
      remaining: 0,
      batches,
      failed: false,
    };
  }
}

function normalizeAnonId(value: string | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 64) : undefined;
}

export function createAnalyticsQueue(
  options: AnalyticsQueueOptions = {},
): AnalyticsQueue {
  return new AnalyticsQueue(options);
}

/** Hàng đợi mặc định dùng chung trong ứng dụng di động — tự dọn trạng thái phiên khi đăng xuất. */
export const analyticsQueue = createAnalyticsQueue({
  authStore: defaultAuthStore,
  registerOnAuthLogout: true,
});
