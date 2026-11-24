import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  ReadingProgressBodySchema,
  type ReadingProgressResponse,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

export type ReadingProgressResult = ReadingProgressResponse;

const INITIAL_DWELL_CAP_SECONDS = 30;
const DWELL_DRIFT_GRACE_SECONDS = 5;

/**
 * Service ghi nhận tiến độ đọc chống khai khống thời gian (docs/06 mục 5.3 & docs/15 S3-04).
 * Chỉ tính cho người đọc đã mở khóa truyện `PUBLISHED`; tác giả tự đọc truyện mình không tăng `complete_read_count`.
 */
@Injectable()
export class ReadingProgressService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async recordProgress(
    userId: string,
    storyId: string,
    rawBody: unknown,
  ): Promise<ReadingProgressResult> {
    const input = ReadingProgressBodySchema.parse(rawBody);
    const now = this.clock.now();
    const nowIso = now.toISOString();

    return this.db.transaction(async (tx) => {
      const storyRes = await tx.query<{
        id: string;
        author_id: string;
        status: string;
        reading_time_sec: number;
      }>(
        `SELECT id, author_id, status, reading_time_sec
           FROM stories
          WHERE id = $1::uuid
          LIMIT 1`,
        [storyId],
      );
      const story = storyRes.rows[0];
      if (story?.status !== "PUBLISHED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }

      if (story.author_id.toLowerCase() === userId.toLowerCase()) {
        return { completed: false };
      }

      const unlockRes = await tx.query<{ ok: number }>(
        `SELECT 1 AS ok
           FROM story_unlocks
          WHERE user_id = $1::uuid
            AND story_id = $2::uuid
          LIMIT 1`,
        [userId, storyId],
      );
      if (unlockRes.rows.length === 0) {
        throw new AppError(
          "STORY_LOCKED",
          "Bạn cần mở khóa câu chuyện trước khi ghi nhận tiến độ đọc.",
        );
      }

      const upsertRes = await tx.query<{
        max_scroll_pct: number;
        dwell_seconds: number;
        completed_at: string | Date | null;
      }>(
        `INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds, updated_at)
         VALUES ($1::uuid, $2::uuid, $3::smallint, LEAST($4::int, $6::int), $5::timestamptz)
         ON CONFLICT (user_id, story_id) DO UPDATE SET
             max_scroll_pct = GREATEST(reading_progress.max_scroll_pct, EXCLUDED.max_scroll_pct),
             dwell_seconds  = CASE
               WHEN EXTRACT(EPOCH FROM ($5::timestamptz - reading_progress.updated_at)) >= 1
               THEN LEAST(
                 GREATEST(reading_progress.dwell_seconds, $4::int),
                 reading_progress.dwell_seconds
                   + FLOOR(EXTRACT(EPOCH FROM ($5::timestamptz - reading_progress.updated_at)))::int
                   + $7::int
               )
               ELSE reading_progress.dwell_seconds
             END,
             updated_at     = CASE
               WHEN EXTRACT(EPOCH FROM ($5::timestamptz - reading_progress.updated_at)) >= 1
               THEN $5::timestamptz
               ELSE reading_progress.updated_at
             END
         RETURNING max_scroll_pct, dwell_seconds, completed_at`,
        [
          userId,
          storyId,
          input.max_scroll_pct,
          input.dwell_seconds,
          nowIso,
          INITIAL_DWELL_CAP_SECONDS,
          DWELL_DRIFT_GRACE_SECONDS,
        ],
      );
      const progress = upsertRes.rows[0];
      if (!progress) {
        return { completed: false };
      }

      if (progress.completed_at !== null) {
        return { completed: true };
      }

      const minScrollPct = BUSINESS_RULES.COMPLETE_READ_MIN_SCROLL_PCT;
      const minDwellSeconds = Math.max(
        BUSINESS_RULES.COMPLETE_READ_MIN_DWELL_SECONDS,
        Math.ceil(BUSINESS_RULES.COMPLETE_READ_MIN_DWELL_RATIO * Number(story.reading_time_sec)),
      );

      const completeRes = await tx.query<{ completed_at: string | Date }>(
        `UPDATE reading_progress
            SET completed_at = $5::timestamptz
          WHERE user_id = $1::uuid
            AND story_id = $2::uuid
            AND completed_at IS NULL
            AND max_scroll_pct >= $3::int
            AND dwell_seconds >= $4::int
         RETURNING completed_at`,
        [userId, storyId, minScrollPct, minDwellSeconds, nowIso],
      );

      if (completeRes.rows.length > 0) {
        await tx.query(
          `UPDATE stories
              SET complete_read_count = complete_read_count + 1
            WHERE id = $1::uuid`,
          [storyId],
        );
        return { completed: true };
      }

      return { completed: false };
    });
  }
}
