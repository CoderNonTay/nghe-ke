import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Param,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  requireUuidHeader,
  requireUuidParam,
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import {
  type CommentItem,
  type CommentPage,
  CommentsService,
  CommentZoneSchema,
} from "./comments.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const POSITIVE_INT_REGEX = /^\d+$/;

function parseBoundedLimit(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!POSITIVE_INT_REGEX.test(trimmed)) {
    throw new AppError("VALIDATION_FAILED", "Tham số limit phải là số nguyên dương hợp lệ.");
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > 50) {
    throw new AppError("VALIDATION_FAILED", "Tham số limit phải nằm trong khoảng [1, 50].");
  }
  return value;
}

/**
 * Endpoint bình luận hai tầng chống lộ kết (docs/06 mục 5.3 & docs/15 S5-03).
 */
@Controller()
export class CommentsController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(CommentsService) private readonly comments: CommentsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/stories/:id/comments")
  async listComments(
    @Param("id") id: string,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("zone") zoneRaw?: string,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ): Promise<CommentPage> {
    const storyId = requireUuidParam(id, "id");
    const zone = CommentZoneSchema.parse(zoneRaw?.trim() || "public");
    const limit = parseBoundedLimit(limitRaw);
    res.setHeader("Vary", "Authorization");
    const viewer = await resolveOptionalAuthenticatedActor(this.db, this.actorResolver, req);

    if (viewer || zone === "spoiler") {
      res.setHeader("Cache-Control", "private, no-store");
    } else {
      res.setHeader("Cache-Control", "public, max-age=30");
    }

    return this.comments.listComments({
      storyId,
      zone,
      viewer,
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
    });
  }

  @Post("/stories/:id/comments")
  @HttpCode(HttpStatus.CREATED)
  async createComment(
    @Param("id") id: string,
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
  ): Promise<CommentItem> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(id, "id");
    const idempotencyKey = requireUuidHeader(req, "Idempotency-Key");
    const uaHeader = req.headers["user-agent"];
    const userAgent = Array.isArray(uaHeader) ? (uaHeader[0] ?? null) : (uaHeader ?? null);

    return this.comments.createComment({
      actor,
      storyId,
      idempotencyKey,
      rawBody: body,
      ip: typeof req.ip === "string" ? req.ip : null,
      userAgent,
    });
  }

  @Post("/comments/:id/hide")
  @HttpCode(HttpStatus.OK)
  async hideComment(@Param("id") id: string, @Req() req: HttpRequestLike): Promise<{ ok: true }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const commentId = requireUuidParam(id, "id");
    return this.comments.hideCommentByAuthor({ actor, commentId });
  }

  @Delete("/comments/:id")
  @HttpCode(HttpStatus.OK)
  async deleteComment(@Param("id") id: string, @Req() req: HttpRequestLike): Promise<{ ok: true }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const commentId = requireUuidParam(id, "id");
    return this.comments.deleteOwnComment({ actor, commentId });
  }
}
