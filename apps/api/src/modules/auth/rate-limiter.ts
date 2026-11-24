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

const MAX_TRACKED_BUCKETS = 10_000;

/**
 * Bộ giới hạn tần suất cửa sổ trượt trong bộ nhớ (docs/15 S1-01, KT-06).
 * Tách giao diện `RateLimiter` để sau này có thể thay bằng Redis mà không đổi nơi gọi.
 */
@Injectable()
export class InMemoryRateLimiter implements RateLimiter {
  private readonly clock: Clock;
  private readonly buckets = new Map<string, { timestamps: number[]; windowMs: number }>();

  constructor(@Optional() @Inject(CLOCK_TOKEN) clock?: Clock) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  consume(group: string, identifier: string, limit: number, windowMs: number): RateLimitCheckResult {
    const nowMs = this.clock.now().getTime();
    const key = `${group}:${identifier || "unknown"}`;
    const cutoff = nowMs - windowMs;

    if (this.buckets.size > MAX_TRACKED_BUCKETS) {
      this.sweepExpired(nowMs);
    }

    const entry = this.buckets.get(key);
    const active = entry ? entry.timestamps.filter((ts) => ts > cutoff) : [];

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
