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
import { type CreateReportResponse, ReportsService } from "./reports.service.js";

/**
 * Endpoint gửi báo cáo nội dung/tài khoản (docs/06 mục 5.3 & docs/15 S5-04).
 */
@Controller()
export class ReportsController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("/reports")
  @HttpCode(HttpStatus.CREATED)
  async createReport(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
  ): Promise<CreateReportResponse> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.reports.createReport({ actor, rawBody: body });
  }
}
