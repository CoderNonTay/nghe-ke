import { Body, Controller, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import type { Clock } from "../../common/clock.js";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { sanitizeIpAddress } from "../auth/auth.service.js";
import {
  InMemoryRateLimiter,
  RATE_LIMITER_TOKEN,
  type RateLimiter,
  type RateLimitPolicy,
} from "../auth/rate-limiter.js";
import { AnalyticsService } from "./analytics.service.js";

export const ANALYTICS_EVENTS_RATE_LIMIT: RateLimitPolicy = {
  group: "analytics-events",
  limit: 60,
  windowMs: 60_000,
};

/**
 * Endpoint ghi nhận lô sự kiện đo lường nội bộ (`POST /analytics/events`, docs/06 mục 5.5 & docs/15 S6-04).
 * Hỗ trợ cả khách chưa đăng nhập (dùng `anon_id`) lẫn thành viên đã đăng nhập.
 */
@Controller("/analytics")
export class AnalyticsController {
  private readonly actorResolver: ActorResolver;
  private readonly rateLimiter: RateLimiter;

  constructor(
    @Inject(AnalyticsService) private readonly analyticsService: AnalyticsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
    @Optional() @Inject(RATE_LIMITER_TOKEN) rateLimiter?: RateLimiter,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
    this.rateLimiter = rateLimiter ?? new InMemoryRateLimiter(clock);
  }

  private async resolveOptionalUserId(req: HttpRequestLike): Promise<string | null> {
    const rawUserId = await this.actorResolver.resolveUserId(req);
    if (!rawUserId) return null;
    const actor = await requireAuthenticatedActor(
      this.db,
      { resolveUserId: async () => rawUserId },
      req,
    );
    return actor.id;
  }

  @Post("/events")
  @HttpCode(HttpStatus.OK)
  async ingestEvents(@Req() req: HttpRequestLike, @Body() body: unknown) {
    const ip = sanitizeIpAddress(typeof req.ip === "string" ? req.ip : null);
    this.rateLimiter.assertAllowed(ANALYTICS_EVENTS_RATE_LIMIT, ip ?? "unknown");
    const userId = await this.resolveOptionalUserId(req);
    return this.analyticsService.ingestBatch({ userId, rawBody: body });
  }
}
