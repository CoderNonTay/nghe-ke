import {
  Body,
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
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  requireUuidParam,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import {
  type ReadingProgressResult,
  ReadingProgressService,
} from "./reading-progress.service.js";

/**
 * Endpoint ghi nhận tiến độ đọc truyện (docs/06 mục 5.3 & docs/15 S3-04).
 */
@Controller()
export class ReadingProgressController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(ReadingProgressService) private readonly readingProgress: ReadingProgressService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("/stories/:id/progress")
  @HttpCode(HttpStatus.OK)
  async postProgress(
    @Param("id") id: string,
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
  ): Promise<ReadingProgressResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(id, "id");
    return this.readingProgress.recordProgress(actor.id, storyId, body);
  }
}
