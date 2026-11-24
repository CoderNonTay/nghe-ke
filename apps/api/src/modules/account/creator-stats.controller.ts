import { Controller, Get, Inject, Optional, Req, Res } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { type CreatorStats, CreatorStatsSchema } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";

export { type CreatorStats, CreatorStatsSchema };

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

interface CreatorSummaryRow {
  published_story_count: number | string;
  total_unlocks: number | string;
  total_complete_reads: number | string;
}

interface ReactionBreakdownRow {
  reaction_type: string;
  c: number | string;
}

/**
 * Thống kê tác giả Phase 1A `GET /me/creator-stats` (docs/06 mục 5.4 & docs/15 S5-05).
 * Không chứa bất kỳ trường Xu Vàng, Ngọc Kể hay doanh thu tiền thật nào ở Phase 1A (AGENTS.md Quy tắc 6).
 */
@Controller()
export class CreatorStatsController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/me/creator-stats")
  async getCreatorStats(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<CreatorStats> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);

    const summaryRes = await this.db.query<CreatorSummaryRow>(
      `WITH my_stories AS (
         SELECT id, unlock_count, complete_read_count
           FROM stories
          WHERE author_id = $1::uuid
            AND status = 'PUBLISHED'
       ),
       unlock_counts AS (
         SELECT su.story_id, count(*)::int AS c
           FROM story_unlocks su
           JOIN my_stories ms ON ms.id = su.story_id
          GROUP BY su.story_id
       ),
       read_counts AS (
         SELECT rp.story_id, count(*)::int AS c
           FROM reading_progress rp
           JOIN my_stories ms ON ms.id = rp.story_id
          WHERE rp.completed_at IS NOT NULL
          GROUP BY rp.story_id
       )
       SELECT count(*)::int AS published_story_count,
              COALESCE(sum(GREATEST(ms.unlock_count, COALESCE(uc.c, 0))), 0)::int AS total_unlocks,
              COALESCE(sum(GREATEST(ms.complete_read_count, COALESCE(rc.c, 0))), 0)::int AS total_complete_reads
         FROM my_stories ms
         LEFT JOIN unlock_counts uc ON uc.story_id = ms.id
         LEFT JOIN read_counts rc ON rc.story_id = ms.id`,
      [actor.id],
    );

    const reactionsRes = await this.db.query<ReactionBreakdownRow>(
      `SELECT sr.reaction_type,
              count(*)::int AS c
         FROM story_reactions sr
         JOIN stories s ON s.id = sr.story_id
        WHERE s.author_id = $1::uuid
          AND s.status = 'PUBLISHED'
        GROUP BY sr.reaction_type`,
      [actor.id],
    );

    const reactions = {
      CAPTIVATING: 0,
      NOSTALGIC: 0,
      CHILLING: 0,
    };
    for (const row of reactionsRes.rows) {
      if (row.reaction_type === "CAPTIVATING") {
        reactions.CAPTIVATING = Number(row.c);
      } else if (row.reaction_type === "NOSTALGIC") {
        reactions.NOSTALGIC = Number(row.c);
      } else if (row.reaction_type === "CHILLING") {
        reactions.CHILLING = Number(row.c);
      }
    }

    const summary = summaryRes.rows[0];
    return CreatorStatsSchema.parse({
      published_story_count: Number(summary?.published_story_count ?? 0),
      total_unlocks: Number(summary?.total_unlocks ?? 0),
      total_complete_reads: Number(summary?.total_complete_reads ?? 0),
      reactions,
    });
  }
}
