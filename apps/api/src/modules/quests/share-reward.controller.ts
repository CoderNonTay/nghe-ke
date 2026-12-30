import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  requireUuidParam,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";

/**
 * Endpoint ghi nhận sự kiện mở bảng chia sẻ thẻ truyện (`POST /stories/:id/share-event`)
 * để mở điều kiện nhiệm vụ `SHARE_CARD` trong ngày (docs/06 mục 5.3 & docs/15 S5-06).
 * Tuyệt đối không ghi tọa độ vào `analytics_events.props`.
 */
@Controller()
export class ShareRewardController {
  private readonly actorResolver: ActorResolver;
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("/stories/:id/share-event")
  @HttpCode(HttpStatus.OK)
  async recordShareEvent(
    @Param("id") id: string,
    @Req() req: HttpRequestLike,
  ): Promise<{ ok: true }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(id, "id");

    const storyRes = await this.db.query<{ id: string; province_code: string }>(
      `SELECT id, province_code
         FROM stories
        WHERE id = $1::uuid
          AND status = 'PUBLISHED'
        LIMIT 1`,
      [storyId],
    );
    const story = storyRes.rows[0];
    if (!story) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    const nowIso = this.clock.now().toISOString();
    await this.db.query(
      `INSERT INTO analytics_events (user_id, event_name, props, created_at)
       VALUES ($1::uuid, 'share_card_created', $2::jsonb, $3::timestamptz)`,
      [
        actor.id,
        JSON.stringify({
          story_id: storyId,
          province_code: story.province_code,
          stage: "sheet_opened",
        }),
        nowIso,
      ],
    );

    return { ok: true };
  }
}
