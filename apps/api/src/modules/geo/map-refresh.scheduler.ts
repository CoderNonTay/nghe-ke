import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";
import { MapCache } from "./map-cache.js";

export const MAP_REFRESH_INTERVAL_MS = 60_000;

export interface MapRefreshResult {
  readonly refreshed: boolean;
  readonly strategy: "concurrent" | "non_concurrent" | "skipped";
}

function shouldFallbackToNonConcurrent(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const rec = err as { code?: unknown; message?: unknown };
  const code = typeof rec.code === "string" ? rec.code : "";
  if (code === "42883" || code === "0A000" || code === "55000") {
    return true;
  }
  if (code.length > 0) {
    return false;
  }
  const message = typeof rec.message === "string" ? rec.message : "";
  return /concurrently|not populated|feature not supported|unique index/i.test(message);
}

/**
 * Lịch làm mới materialized view `map_province_clusters` (docs/06 mục 4.2 & docs/15 S2-02).
 * - Gọi `markDirty()` khi truyện được xuất bản, gỡ, tạm ẩn hoặc sau khi nạp seed.
 * - Tác vụ định kỳ mỗi phút kiểm tra cờ dirty rồi mới làm mới, không chạy trên đường xử lý request.
 * - Ưu tiên hàm `SECURITY DEFINER` `SELECT refresh_map_province_clusters()` (0002_roles_and_grants.sql) để tương thích vai trò `ngheke_app`,
 *   chỉ dự phòng sang `REFRESH MATERIALIZED VIEW map_province_clusters` khi mã lỗi `42883` / `0A000` / `55000`.
 */
@Injectable()
export class MapRefreshScheduler implements OnModuleInit, OnModuleDestroy {
  private dirty = false;
  private inFlight: Promise<MapRefreshResult> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(MapCache) private readonly cache?: MapCache,
  ) {}

  onModuleInit(): void {
    const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
    if (isTestEnv) return;

    void this.refreshNow().catch(() => {
      // Không làm sập tiến trình khởi động nếu DB chưa sẵn sàng; giữ cờ dirty để thử lại ở chu kỳ sau.
      this.dirty = true;
    });

    this.timer = setInterval(() => {
      void this.refreshIfDirty().catch(() => {
        // Giữ nguyên cờ dirty để thử lại ở chu kỳ tiếp theo.
      });
    }, MAP_REFRESH_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  markDirty(): void {
    this.dirty = true;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  async refreshIfDirty(): Promise<MapRefreshResult> {
    if (!this.dirty) {
      return { refreshed: false, strategy: "skipped" };
    }
    return this.refreshNow();
  }

  async refreshNow(): Promise<MapRefreshResult> {
    if (this.inFlight) {
      return this.inFlight;
    }

    this.dirty = false;
    const task = this.executeRefresh()
      .then((strategy) => {
        this.cache?.invalidatePrefix("province:");
        return { refreshed: true, strategy } satisfies MapRefreshResult;
      })
      .catch((err) => {
        this.dirty = true;
        throw err;
      })
      .finally(() => {
        this.inFlight = null;
      });

    this.inFlight = task;
    return task;
  }

  private async executeRefresh(): Promise<"concurrent" | "non_concurrent"> {
    try {
      await this.db.query(`SELECT refresh_map_province_clusters()`);
      return "concurrent";
    } catch (err) {
      if (!shouldFallbackToNonConcurrent(err)) {
        throw err;
      }
      await this.db.query(`REFRESH MATERIALIZED VIEW map_province_clusters`);
      return "non_concurrent";
    }
  }
}
