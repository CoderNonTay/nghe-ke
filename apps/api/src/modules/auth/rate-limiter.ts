import { Inject, Injectable, Optional } from "@nestjs/common";
import { AppError } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN } from "../../common/db.tokens.js";

export interface RateLimitPolicy {
  readonly group: string;
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(group: string, identifier: string, limit: number, windowMs: number): RateLimitCheckResult;
  assertAllowed(policy: RateLimitPolicy, identifier: string): void;
  reset(): void;
}

export const RATE_LIMITER_TOKEN = Symbol("RATE_LIMITER_TOKEN");
export const RATE_LIMITER_MAX_ENTRIES_TOKEN = Symbol("RATE_LIMITER_MAX_ENTRIES_TOKEN");

/** Nhóm giới hạn tần suất theo docs/15 S1-01 & S6-07. */
export const AUTH_RATE_LIMIT: RateLimitPolicy = {
  group: "auth",
  limit: 10,
  windowMs: 60_000,
};

export const REVIEWER_LOGIN_RATE_LIMIT: RateLimitPolicy = {
  group: "reviewer-login",
  limit: 5,
  windowMs: 60 * 60_000,
};

export const DEFAULT_MAX_RATE_LIMIT_ENTRIES = 20_000;
export const RATE_LIMIT_SWEEP_MIN_INTERVAL_MS = 10_000;

/**
 * Bộ giới hạn tần suất cửa sổ trượt trong bộ nhớ (docs/15 S1-01, KT-06 & TECH-P1-04).
 * - Có trần cứng LRU (`maxEntries`, mặc định 20.000) để chặn RAM DoS khi nhiều IP lạ tấn công.
 * - Chỉ `sweepExpired` tối đa mỗi 10 giây để tránh quét O(N) trên mỗi request.
 * - Tách giao diện `RateLimiter` để sau này có thể thay bằng Redis mà không đổi nơi gọi.
 */
@Injectable()
export class InMemoryRateLimiter implements RateLimiter {
  private readonly clock: Clock;
  private readonly maxEntries: number;
  private readonly buckets = new Map<string, { timestamps: number[]; windowMs: number }>();
  private lastSweepAtMs = Number.NEGATIVE_INFINITY;

  constructor(
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(RATE_LIMITER_MAX_ENTRIES_TOKEN) maxEntries?: number,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
    this.maxEntries =
      typeof maxEntries === "number" && Number.isSafeInteger(maxEntries) && maxEntries > 0
        ? maxEntries
        : DEFAULT_MAX_RATE_LIMIT_ENTRIES;
  }

  getTrackedBucketCount(): number {
    return this.buckets.size;
  }

  consume(group: string, identifier: string, limit: number, windowMs: number): RateLimitCheckResult {
    const nowMs = this.clock.now().getTime();
    const key = `${group}:${identifier || "unknown"}`;
    const cutoff = nowMs - windowMs;

    const existing = this.buckets.get(key);
    if (!existing && this.buckets.size >= this.maxEntries) {
      if (nowMs - this.lastSweepAtMs >= RATE_LIMIT_SWEEP_MIN_INTERVAL_MS) {
        this.sweepExpired(nowMs);
        this.lastSweepAtMs = nowMs;
      }
      while (this.buckets.size >= this.maxEntries) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey === undefined) break;
        this.buckets.delete(oldestKey);
      }
    }

    const active = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    // Đưa khóa lên cuối Map để duy trì thứ tự sử dụng gần nhất (LRU).
    if (existing) {
      this.buckets.delete(key);
    }

    if (active.length >= limit) {
      this.buckets.set(key, { timestamps: active, windowMs });
      const oldest = active[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    active.push(nowMs);
    this.buckets.set(key, { timestamps: active, windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - active.length),
      retryAfterSeconds: 0,
    };
  }

  assertAllowed(policy: RateLimitPolicy, identifier: string): void {
    const res = this.consume(policy.group, identifier, policy.limit, policy.windowMs);
    if (!res.allowed) {
      throw new AppError(
        "RATE_LIMITED",
        "Bạn gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ít phút.",
        {
          group: policy.group,
          retry_after_seconds: res.retryAfterSeconds,
        },
      );
    }
  }

  reset(): void {
    this.buckets.clear();
    this.lastSweepAtMs = Number.NEGATIVE_INFINITY;
  }

  private sweepExpired(nowMs: number): void {
    for (const [key, entry] of this.buckets) {
      const cutoff = nowMs - entry.windowMs;
      const remaining = entry.timestamps.filter((ts) => ts > cutoff);
      if (remaining.length === 0) {
        this.buckets.delete(key);
      } else {
        entry.timestamps = remaining;
      }
    }
  }
}
