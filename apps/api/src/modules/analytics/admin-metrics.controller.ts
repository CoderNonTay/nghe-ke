import { Controller, Get, Inject, Optional, Req, Res } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";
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
import { AdminTotpService } from "../admin/admin-totp.guard.js";
import { AnalyticsService } from "./analytics.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

/**
 * Endpoint chỉ số vận hành & Sao Bắc Đẩu cho trang Admin (`GET /admin/metrics`, docs/06 mục 5.6 & docs/15 S6-04).
 * Yêu cầu vai trò `ADMIN` hoặc `MODERATOR`; nếu `ADMIN_TOTP_SECRET` được cấu hình thì kiểm tra thêm TOTP / phiên 8 giờ.
 */
@Controller("/admin")
export class AdminMetricsController {
  private readonly actorResolver: ActorResolver;
  private readonly adminTotp: AdminTotpService;

  constructor(
    @Inject(AnalyticsService) private readonly analyticsService: AnalyticsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
    @Optional() @Inject(AdminTotpService) adminTotp?: AdminTotpService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
    this.adminTotp = adminTotp ?? new AdminTotpService(clock);
  }

  @Get("/metrics")
  async getMetrics(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    if (actor.role !== "ADMIN" && actor.role !== "MODERATOR") {
      throw new AppError(
        "FORBIDDEN",
        "Chỉ quản trị viên hoặc kiểm duyệt viên mới được xem bảng chỉ số.",
      );
    }
    this.adminTotp.assertRequestAuthorized(actor.id, req);
    return this.analyticsService.getAdminMetrics();
  }
}
