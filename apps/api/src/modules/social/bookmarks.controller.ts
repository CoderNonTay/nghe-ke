import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Param,
  Put,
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
  requireUuidParam,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import {
  type BookmarkResult,
  type BookmarksPage,
  SocialService,
} from "./social.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const POSITIVE_INT_REGEX = /^\d+$/;

function parseBoundedLimit(raw: string | undefined): number | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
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
 * Endpoint lưu truyện, bỏ lưu và danh sách truyện đã lưu `GET /me/bookmarks` (docs/06 mục 5.3 & docs/15 S5-02).
 */
@Controller()
export class BookmarksController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(SocialService) private readonly socialService: SocialService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Put("/stories/:id/bookmark")
  @HttpCode(HttpStatus.OK)
  async addBookmark(
    @Param("id") rawId: string,
    @Req() req: HttpRequestLike,
  ): Promise<BookmarkResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(rawId, "id");
    return this.socialService.addBookmark(actor.id, storyId);
  }

  @Delete("/stories/:id/bookmark")
  @HttpCode(HttpStatus.OK)
  async removeBookmark(
    @Param("id") rawId: string,
    @Req() req: HttpRequestLike,
  ): Promise<BookmarkResult> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const storyId = requireUuidParam(rawId, "id");
    return this.socialService.removeBookmark(actor.id, storyId);
  }

  @Get("/me/bookmarks")
  async listBookmarks(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ): Promise<BookmarksPage> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const limit = parseBoundedLimit(limitRaw);
    return this.socialService.listBookmarks(actor.id, {
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
    });
  }
}
