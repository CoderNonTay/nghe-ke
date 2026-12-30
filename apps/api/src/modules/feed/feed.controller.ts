import { Controller, Get, Inject, Optional, Query, Req, Res } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  type AuthenticatedActor,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { type FeedPage, FeedService, FeedTabSchema } from "./feed.service.js";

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
 * Endpoint bảng tin Dòng Chảy 3 luồng `GET /feed?tab=nearby|following|trending` (docs/06 mục 5.3 & docs/15 S5-01).
 */
@Controller()
export class FeedController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(FeedService) private readonly feedService: FeedService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/feed")
  async getFeed(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("tab") tabRaw?: string,
    @Query("province_code") provinceCode?: string,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ): Promise<FeedPage> {
    res.setHeader("Vary", "Authorization");
    const tab = FeedTabSchema.parse(tabRaw?.trim() || "trending");
    const limit = parseBoundedLimit(limitRaw);

    let actor: AuthenticatedActor | null;
    if (tab === "following") {
      res.setHeader("Cache-Control", "private, no-store");
      actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    } else {
      actor = await resolveOptionalAuthenticatedActor(this.db, this.actorResolver, req);
      if (actor) {
        res.setHeader("Cache-Control", "private, no-store");
      }
    }

    const page = await this.feedService.getFeed({
      tab,
      provinceCode,
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
      viewerId: actor?.id ?? null,
    });

    if (!actor && tab !== "following") {
      res.setHeader("Cache-Control", "public, max-age=60");
    }
    return page;
  }
}
