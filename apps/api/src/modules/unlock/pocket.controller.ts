import {
  Controller,
  Get,
  Inject,
  Optional,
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
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { PocketService } from "./pocket.service.js";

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
 * Endpoint Túi Ký Ức và danh sách mã truyện đồng bộ ngoại tuyến
 * (docs/06 mục 5.2 & docs/15 S3-05).
 */
@Controller()
export class PocketController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(PocketService) private readonly pocketService: PocketService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/me/pocket")
  async getMyPocket(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    const limit = parseBoundedLimit(limitRaw);
    return this.pocketService.listPocket(actor.id, {
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
    });
  }

  @Get("/me/pocket/ids")
  async getMyPocketIds(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    return this.pocketService.listPocketIds(actor.id);
  }
}
