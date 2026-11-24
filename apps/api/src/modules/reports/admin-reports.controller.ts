import {
  Body,
  Controller,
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
  type AdminReportsListResponse,
  type ReportStatus,
  ReportStatusSchema,
  ReportsService,
  type ResolveReportResponse,
} from "./reports.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const NON_NEGATIVE_INT_REGEX = /^\d+$/;

function parseBoundedIntQuery(
  raw: string | undefined,
  label: string,
  min: number,
  max: number,
): number | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!NON_NEGATIVE_INT_REGEX.test(trimmed)) {
    throw new AppError("VALIDATION_FAILED", `Tham số ${label} phải là số nguyên không âm hợp lệ.`);
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new AppError("VALIDATION_FAILED", `Tham số ${label} phải nằm trong khoảng [${min}, ${max}].`);
  }
  return value;
}

/**
 * Endpoint hàng báo cáo quản trị (docs/06 mục 5.6 & docs/15 S5-04).
 */
@Controller("/admin/reports")
export class AdminReportsController {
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

  @Get()
  async listReports(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("status") statusRaw?: string,
    @Query("limit") limitRaw?: string,
    @Query("offset") offsetRaw?: string,
  ): Promise<AdminReportsListResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    await this.requireModerator(req);
    let status: ReportStatus | "ALL" | undefined;
    if (statusRaw !== undefined) {
      const trimmed = statusRaw.trim();
      status = trimmed === "ALL" ? "ALL" : ReportStatusSchema.parse(trimmed);
    }
    const limit = parseBoundedIntQuery(limitRaw, "limit", 1, 100);
    const offset = parseBoundedIntQuery(offsetRaw, "offset", 0, 100_000);
    return this.reports.listAdminReports({ status, limit, offset });
  }

  @Post("/:id/resolve")
  @HttpCode(HttpStatus.OK)
  async resolveReport(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<ResolveReportResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await this.requireModerator(req);
    const reportId = requireUuidParam(id, "report_id");
    return this.reports.resolveReport({ actor, reportId, rawBody: body });
  }
}
