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
import { type BlockedUsersPage, ReportsService } from "./reports.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

const POSITIVE_INT_REGEX = /^\d+$/;

function parseBoundedLimit(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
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
 * Endpoint chặn hai chiều người dùng (docs/06 mục 5.3 & docs/15 S5-04).
 */
@Controller()
export class BlocksController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Put("/blocks/:userId")
  @HttpCode(HttpStatus.OK)
  async blockUser(
    @Param("userId") userId: string,
    @Req() req: HttpRequestLike,
  ): Promise<{ ok: true; blocked_user_id: string }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const targetUserId = requireUuidParam(userId, "userId");
    return this.reports.blockUser({ actor, targetUserId });
  }

  @Delete("/blocks/:userId")
  @HttpCode(HttpStatus.OK)
  async unblockUser(
    @Param("userId") userId: string,
    @Req() req: HttpRequestLike,
  ): Promise<{ ok: true }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const targetUserId = requireUuidParam(userId, "userId");
    return this.reports.unblockUser({ actor, targetUserId });
  }

  @Get("/me/blocks")
  async listMyBlocks(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ): Promise<BlockedUsersPage> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const limit = parseBoundedLimit(limitRaw);
    return this.reports.listBlockedUsers({
      actor,
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
    });
  }
}
