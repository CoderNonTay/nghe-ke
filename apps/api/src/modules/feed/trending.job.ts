import {
  Inject,
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

export const TRENDING_RECOMPUTE_INTERVAL_MS = 60 * 60 * 1000;
const TRENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface TrendingRecomputeResult {
  readonly updatedCount: number;
}

/**
 * Tác vụ tính lại điểm thịnh hành 7 ngày mỗi giờ (docs/15 S5-01):
 * `complete_read * 3 + unlock * 2 + visible_comment * 2 + reaction * 1` với `count(DISTINCT user_id)`.
 * Bắt buộc giữ `IS DISTINCT FROM` để tránh ghi lại những truyện không đổi điểm.
 */
@Injectable()
export class TrendingJob implements OnModuleInit, OnModuleDestroy {
  private readonly clock: Clock;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  onModuleInit(): void {
    const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
    if (isTestEnv) return;

    this.timer = setInterval(() => {
      void this.recompute().catch(() => {
        // Thử lại ở chu kỳ tiếp theo nếu DB tạm thời bận.
      });
    }, TRENDING_RECOMPUTE_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async recompute(now?: Date): Promise<TrendingRecomputeResult> {
    const effectiveNow = now ?? this.clock.now();
    const windowStartIso = new Date(effectiveNow.getTime() - TRENDING_WINDOW_MS).toISOString();

    const res = await this.db.query<{ n: number }>(
      `WITH recent_reads AS (
          SELECT story_id, count(DISTINCT user_id) AS c
            FROM reading_progress
           WHERE completed_at >= $1::timestamptz
           GROUP BY story_id
       ),
       recent_unlocks AS (
          SELECT story_id, count(DISTINCT user_id) AS c
            FROM story_unlocks
           WHERE unlocked_at >= $1::timestamptz
           GROUP BY story_id
       ),
       recent_comments AS (
          SELECT story_id, count(DISTINCT user_id) AS c
            FROM comments
           WHERE status = 'VISIBLE' AND created_at >= $1::timestamptz
           GROUP BY story_id
       ),
       recent_reactions AS (
          SELECT story_id, count(DISTINCT user_id) AS c
            FROM story_reactions
           WHERE created_at >= $1::timestamptz
           GROUP BY story_id
       ),
       updated AS (
          UPDATE stories s
             SET trending_score = (
                   COALESCE(r.c, 0) * 3
                   + COALESCE(u.c, 0) * 2
                   + COALESCE(cm.c, 0) * 2
                   + COALESCE(rx.c, 0) * 1
                 )::double precision
            FROM (SELECT id FROM stories WHERE status = 'PUBLISHED') pub
            LEFT JOIN recent_reads     r  ON r.story_id  = pub.id
            LEFT JOIN recent_unlocks   u  ON u.story_id  = pub.id
            LEFT JOIN recent_comments  cm ON cm.story_id = pub.id
            LEFT JOIN recent_reactions rx ON rx.story_id = pub.id
           WHERE s.id = pub.id
             AND s.trending_score IS DISTINCT FROM (
                   COALESCE(r.c, 0) * 3
                   + COALESCE(u.c, 0) * 2
                   + COALESCE(cm.c, 0) * 2
                   + COALESCE(rx.c, 0) * 1
                 )::double precision
          RETURNING 1
       )
       SELECT count(*)::int AS n FROM updated`,
      [windowStartIso],
    );

    return {
      updatedCount: Number(res.rows[0]?.n ?? 0),
    };
  }
}
