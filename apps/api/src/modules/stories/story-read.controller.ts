import {
  Controller,
  Get,
  Inject,
  Optional,
  Param,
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
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { StoryReadService } from "./story-read.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const POSITIVE_INT_REGEX = /^\d+$/;

function parseBoundedLimit(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!POSITIVE_INT_REGEX.test(trimmed)) {
    throw new AppError(
      "VALIDATION_FAILED",
      "Tham số limit phải là số nguyên dương hợp lệ.",
    );
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > 50) {
    throw new AppError(
      "VALIDATION_FAILED",
      "Tham số limit phải nằm trong khoảng [1, 50].",
    );
  }
  return value;
}

/**
 * Endpoint đọc thử 20%, đọc toàn văn (qua cửa duy nhất StoryBodyReader)
 * và danh sách truyện công khai theo tỉnh/phường (docs/06 mục 5.3, docs/15 S2-04 & S6-01).
 */
@Controller()
export class StoryReadController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(StoryReadService) private readonly storyRead: StoryReadService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/stories/:idOrSlug/preview")
  async getPreview(
    @Param("idOrSlug") idOrSlug: string,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Vary", "Authorization");
    const actor = await resolveOptionalAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    if (actor) {
      res.setHeader("Cache-Control", "private, no-store");
    }
    const preview = await this.storyRead.getPreview(idOrSlug, actor);
    if (!actor) {
      res.setHeader("Cache-Control", "public, max-age=60");
    }
    return preview;
  }

  @Get("/stories/:id/full")
  async getFull(
    @Param("id") id: string,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    const storyId = requireUuidParam(id, "id");
    return this.storyRead.getFull(actor, storyId);
  }

  @Get("/places/:provinceCode/stories")
  async listPlaceStories(
    @Param("provinceCode") provinceCode: string,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("ward_code") wardCode?: string,
    @Query("ward") wardAlias?: string,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ) {
    const limit = parseBoundedLimit(limitRaw);
    const page = await this.storyRead.listPlaceStories({
      provinceCode,
      wardCode: wardCode ?? wardAlias,
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
    });
    res.setHeader("Cache-Control", "public, max-age=60");
    return page;
  }
}
