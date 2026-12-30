import type { Clock } from "../../common/clock.js";

export const IDEMPOTENCY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const IDEMPOTENCY_CACHE_MAX_ENTRIES = 10_000;

interface CachedResponseEntry<T> {
  readonly value: T;
  readonly expiresAtMs: number;
}

/**
 * Bộ đệm idempotency response replay trong bộ nhớ theo khóa `(userId, endpoint, idempotencyKey)`.
 * - TTL 24 giờ tính theo `Clock` (không phụ thuộc trực tiếp `Date.now()`).
 * - Giới hạn tối đa 10.000 mục, ưu tiên thu hồi mục hết hạn trước rồi đến mục cũ nhất.
 * - Chỉ lưu kết quả thành công; lỗi được ném thẳng ra ngoài để client có thể sửa điều kiện và thử lại.
 */
export class IdempotencyResponseCache<T> {
  private readonly entries = new Map<string, CachedResponseEntry<T>>();
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(
    private readonly clock: Clock,
    private readonly ttlMs = IDEMPOTENCY_CACHE_TTL_MS,
    private readonly maxEntries = IDEMPOTENCY_CACHE_MAX_ENTRIES,
  ) {}

  private buildKey(
    userId: string,
    endpoint: string,
    idempotencyKey: string,
    resourceKey?: string,
  ): string {
    const normalizedResource = resourceKey?.trim().toLowerCase();
    return normalizedResource
      ? `${userId.toLowerCase()}|${endpoint}|${normalizedResource}|${idempotencyKey.toLowerCase()}`
      : `${userId.toLowerCase()}|${endpoint}|${idempotencyKey.toLowerCase()}`;
  }

  async execute(
    userId: string,
    endpoint: string,
    idempotencyKey: string | undefined,
    compute: () => Promise<T>,
    resourceKey?: string,
  ): Promise<T> {
    const normalizedKey = idempotencyKey?.trim();
    if (!normalizedKey) {
      return compute();
    }

    const cacheKey = this.buildKey(userId, endpoint, normalizedKey, resourceKey);
    const nowMs = this.clock.now().getTime();

    const cached = this.entries.get(cacheKey);
    if (cached) {
      if (cached.expiresAtMs > nowMs) {
        // Cập nhật thứ tự sử dụng gần nhất (LRU).
        this.entries.delete(cacheKey);
        this.entries.set(cacheKey, cached);
        return structuredClone(cached.value);
      }
      this.entries.delete(cacheKey);
    }

    const running = this.inFlight.get(cacheKey);
    if (running) {
      return structuredClone(await running);
    }

    const pending = compute().then((result) => {
      const completedAtMs = this.clock.now().getTime();
      this.set(cacheKey, structuredClone(result), completedAtMs);
      return result;
    });

    this.inFlight.set(cacheKey, pending);
    try {
      return structuredClone(await pending);
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  private set(cacheKey: string, value: T, nowMs: number): void {
    if (this.entries.size >= this.maxEntries && !this.entries.has(cacheKey)) {
      for (const [key, entry] of this.entries) {
        if (entry.expiresAtMs <= nowMs) {
          this.entries.delete(key);
        }
      }
      while (this.entries.size >= this.maxEntries) {
        const oldestKey = this.entries.keys().next().value;
        if (oldestKey === undefined) break;
        this.entries.delete(oldestKey);
      }
    }
    this.entries.set(cacheKey, {
      value,
      expiresAtMs: nowMs + this.ttlMs,
    });
  }
}
