import { Body, Controller, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { PushService } from "./push.service.js";

/**
 * Endpoint đăng ký mã thiết bị nhận thông báo đẩy `POST /me/push-tokens` (docs/06 mục 5.1 & docs/15 S4-07).
 */
@Controller()
export class PushTokensController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(PushService) private readonly pushService: PushService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("/me/push-tokens")
  @HttpCode(HttpStatus.OK)
  async registerPushToken(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
  ): Promise<{ ok: true }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.pushService.registerPushToken(actor.id, body);
  }
}
