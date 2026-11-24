import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Param,
  Put,
  Req,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  requireUuidParam,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { type ReactionResult, SocialService } from "./social.service.js";

/**
 * Endpoint thả / đổi / bỏ biểu cảm truyện (docs/06 mục 5.3 & docs/15 S5-02).
 */
@Controller()
export class ReactionsController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(SocialService) private readonly socialService: SocialService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Put("/stories/:id/reaction")
  @HttpCode(HttpStatus.OK)
  async setReaction(
    @Param("id") rawId: string,
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
  ): Promise<ReactionResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(rawId, "id");
    return this.socialService.setReaction(actor.id, storyId, body);
  }

  @Delete("/stories/:id/reaction")
  @HttpCode(HttpStatus.OK)
  async removeReaction(
    @Param("id") rawId: string,
    @Req() req: HttpRequestLike,
  ): Promise<ReactionResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(rawId, "id");
    return this.socialService.removeReaction(actor.id, storyId);
  }
}
