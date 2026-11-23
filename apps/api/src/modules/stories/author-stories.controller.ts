import { isIP } from "node:net";
import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  SQL_EXECUTOR,
  requireAuthenticatedActor,
  requireUuidHeader,
} from "../../common/db.tokens.js";
import { StoryWriteService } from "./story-write.service.js";

/**
 * Endpoint gửi & quản lý truyện của tác giả theo docs/06 mục 5.3 & docs/15 S4-03.
 */
@Controller()
export class AuthorStoriesController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(StoryWriteService) private readonly storyWrite: StoryWriteService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("/stories")
  @HttpCode(HttpStatus.CREATED)
  async createStory(@Req() req: HttpRequestLike, @Body() body: unknown) {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const idempotencyKey = requireUuidHeader(req, "Idempotency-Key");
    const rawIp = typeof req.ip === "string" ? req.ip.trim() : "";
    const ip = rawIp && isIP(rawIp) !== 0 ? rawIp : null;
    const uaHeader = req.headers["user-agent"];
    const userAgent = Array.isArray(uaHeader) ? (uaHeader[0] ?? null) : (uaHeader ?? null);
    const result = await this.storyWrite.submitStory({
      authorId: actor.id,
      idempotencyKey,
      rawBody: body,
      ip,
      userAgent,
    });
    return {
      id: result.id,
      job_id: result.job_id,
      status: result.status,
    };
  }

  @Get("/me/stories")
  async getMyStories(@Req() req: HttpRequestLike) {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const items = await this.storyWrite.listAuthorStories(actor.id);
    return { items };
  }
}
