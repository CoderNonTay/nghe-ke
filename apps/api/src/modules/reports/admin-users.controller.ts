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
  Res,
} from "@nestjs/common";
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
  requireUuidParam,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { AdminTotpService } from "../admin/admin-totp.guard.js";
import {
  type AdminRestoreUserResponse,
  type AdminSuspendUserResponse,
  ReportsService,
} from "./reports.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

/**
 * Endpoint quản trị khóa/mở khóa tài khoản hoặc quyền đăng (docs/06 mục 5.6).
 */
@Controller("/admin/users")
export class AdminUsersController {
  private readonly actorResolver: ActorResolver;
  private readonly adminTotp: AdminTotpService;

  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
    @Optional() @Inject(AdminTotpService) adminTotp?: AdminTotpService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
    this.adminTotp = adminTotp ?? new AdminTotpService(clock);
  }

  private async requireModerator(req: HttpRequestLike) {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    if (actor.role !== "ADMIN" && actor.role !== "MODERATOR") {
      throw new AppError(
        "FORBIDDEN",
        "Chỉ quản trị viên hoặc kiểm duyệt viên mới được truy cập khu vực này.",
      );
    }
    this.adminTotp.assertRequestAuthorized(actor.id, req);
    return actor;
  }

  @Post("/:id/suspend")
  @HttpCode(HttpStatus.OK)
  async suspendUser(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<AdminSuspendUserResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await this.requireModerator(req);
    const targetUserId = requireUuidParam(id, "user_id");
    return this.reports.suspendUser({ actor, targetUserId, rawBody: body });
  }

  @Post("/:id/restore")
  @HttpCode(HttpStatus.OK)
  async restoreUser(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<AdminRestoreUserResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await this.requireModerator(req);
    const targetUserId = requireUuidParam(id, "user_id");
    return this.reports.restoreUser({ actor, targetUserId, rawBody: body });
  }
}
