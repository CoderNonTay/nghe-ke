import {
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
import { type FollowResult, SocialService } from "./social.service.js";

/**
 * Endpoint theo dõi / hủy theo dõi tác giả (docs/06 mục 5.3 & docs/15 S5-02).
 */
@Controller()
export class FollowsController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(SocialService) private readonly socialService: SocialService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Put("/social/follow/:userId")
  @HttpCode(HttpStatus.OK)
  async follow(
    @Param("userId") rawUserId: string,
    @Req() req: HttpRequestLike,
  ): Promise<FollowResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const targetUserId = requireUuidParam(rawUserId, "userId");
    return this.socialService.follow(actor.id, targetUserId);
  }

  @Delete("/social/follow/:userId")
  @HttpCode(HttpStatus.OK)
  async unfollow(
    @Param("userId") rawUserId: string,
    @Req() req: HttpRequestLike,
  ): Promise<FollowResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const targetUserId = requireUuidParam(rawUserId, "userId");
    return this.socialService.unfollow(actor.id, targetUserId);
  }
}
