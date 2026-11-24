import {
  Body,
  Controller,
  Get,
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
import { AdminQueueStatusSchema, AdminReviewService } from "../moderation/admin-review.service.js";
import { AdminTotpService } from "./admin-totp.guard.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const NON_NEGATIVE_INT_REGEX = /^\d+$/;

function parseBoundedIntQuery(raw: string | undefined, label: string, min: number, max: number): number | undefined {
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
 * Endpoint quản trị kiểm duyệt theo docs/06 mục 5.6 & docs/15 S4-06.
 * Chỉ gọi `AdminReviewService` (trong modules/moderation) — không chạm bảng nhạy cảm trực tiếp.
 */
@Controller("/admin/moderation")
export class AdminModerationController {
  private readonly actorResolver: ActorResolver;
  private readonly adminTotp: AdminTotpService;

  constructor(
    @Inject(AdminReviewService) private readonly adminReview: AdminReviewService,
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
      throw new AppError("FORBIDDEN", "Chỉ quản trị viên hoặc kiểm duyệt viên mới được truy cập khu vực này.");
    }
    this.adminTotp.assertRequestAuthorized(actor.id, req);
    return actor as typeof actor & { role: "ADMIN" | "MODERATOR" };
  }

  @Get("/queue")
  async getQueue(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("status") statusRaw?: string,
    @Query("limit") limitRaw?: string,
    @Query("offset") offsetRaw?: string,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    await this.requireModerator(req);
    const status = statusRaw ? AdminQueueStatusSchema.parse(statusRaw) : undefined;
    const limit = parseBoundedIntQuery(limitRaw, "limit", 1, 100);
    const offset = parseBoundedIntQuery(offsetRaw, "offset", 0, 100_000);
    const items = await this.adminReview.listQueue({ status, limit, offset });
    return { items };
  }

  @Get("/jobs/:id")
  async getJob(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Param("id") id: string,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await this.requireModerator(req);
    const jobId = requireUuidParam(id, "job_id");
    return this.adminReview.getJobDetail({
      jobId,
      actorId: actor.id,
      actorRole: actor.role,
    });
  }

  @Post("/jobs/:id/decision")
  async decideJob(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await this.requireModerator(req);
    const jobId = requireUuidParam(id, "job_id");
    return this.adminReview.submitDecision({
      jobId,
      actorId: actor.id,
      actorRole: actor.role,
      rawBody: body,
    });
  }
}
