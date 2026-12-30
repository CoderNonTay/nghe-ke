import { Controller, Get, Inject, Optional, Query, Req, Res } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { MapService } from "./map.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

/**
 * Endpoint bản đồ công khai theo docs/06 mục 5.2 & docs/15 S2-02.
 * Xác thực tùy chọn nhất quán qua `resolveOptionalAuthenticatedActor`:
 * - Không gửi header xác thực → khách (`viewerId = null`, `Cache-Control: public, max-age=30`).
 * - Có gửi `Authorization` nhưng hết hạn / không hợp lệ → trả 401 để Mobile tự refresh token.
 */
@Controller("/map")
export class MapController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(MapService) private readonly mapService: MapService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/clusters")
  async getClusters(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("bbox") bbox?: string,
    @Query("zoom") zoom?: string,
    @Query("category") category?: string,
    @Query("sort") sort?: string,
  ) {
    res.setHeader("Vary", "Authorization");
    const actor = await resolveOptionalAuthenticatedActor(this.db, this.actorResolver, req);
    if (actor) {
      res.setHeader("Cache-Control", "private, no-store");
    }
    const result = await this.mapService.getClusters({
      bbox,
      zoom,
      category,
      sort,
      viewerId: actor?.id ?? null,
    });
    if (!actor) {
      res.setHeader("Cache-Control", "public, max-age=30");
    }
    return result;
  }
}
