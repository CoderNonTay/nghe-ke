import { Inject, Injectable, Optional } from "@nestjs/common";
import type { StoryCategory } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN } from "../../common/db.tokens.js";
import { formatRoundedBboxKey, type GeoBbox } from "./bbox.js";

export const MAP_CACHE_TTL_MS = 30_000;
const MAP_CACHE_MAX_ENTRIES = 1_000;

interface CacheEntry<T> {
  readonly value: T;
  readonly expiresAtMs: number;
}

export function buildMapCacheKey(params: {
  mode: "province" | "cell";
  category: StoryCategory | null;
  bbox: GeoBbox;
}): string {
  const cat = params.category ?? "ALL";
  if (params.mode === "province") {
    return `province:${cat}`;
  }
  return `cell:${cat}:${formatRoundedBboxKey(params.bbox)}`;
}

/**
 * Bộ nhớ đệm trong tiến trình 30 giây dùng `Clock` cho chế độ `province` và `cell` của khách (`viewerId === null`).
 * Tuyệt đối không dùng cho chế độ `pins` hoặc kết quả của người dùng đã đăng nhập.
 */
@Injectable()
export class MapCache {
  private readonly clock: Clock;
  private readonly entries = new Map<string, CacheEntry<unknown>>();

  constructor(@Optional() @Inject(CLOCK_TOKEN) clock?: Clock) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  get<T>(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAtMs <= this.clock.now().getTime()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs = MAP_CACHE_TTL_MS): void {
    const nowMs = this.clock.now().getTime();
    if (this.entries.size >= MAP_CACHE_MAX_ENTRIES && !this.entries.has(key)) {
      this.evictExpiredOrOldest(nowMs);
    }
    this.entries.set(key, {
      value,
      expiresAtMs: nowMs + ttlMs,
    });
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) {
        this.entries.delete(key);
      }
    }
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }

  private evictExpiredOrOldest(nowMs: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.expiresAtMs <= nowMs) {
        this.entries.delete(key);
      }
    }
    if (this.entries.size >= MAP_CACHE_MAX_ENTRIES) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }
  }
}
