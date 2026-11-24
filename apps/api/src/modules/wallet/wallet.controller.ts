import { Controller, Get, Inject, Optional, Query, Req, Res } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError, type WalletBalance, type WalletLedgerPage } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { WalletService } from "./wallet.service.js";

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
 * Endpoint Ví Đốm Lửa và Sổ cái Phase 1A (docs/06 mục 5.4 & docs/15 S3-03).
 */
@Controller()
export class WalletController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(WalletService) private readonly walletService: WalletService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/wallet")
  async getWallet(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<WalletBalance> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.walletService.getBalance(actor.id);
  }

  @Get("/wallet/ledger")
  async getLedger(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Query("cursor") cursor?: string,
    @Query("limit") limitRaw?: string,
  ): Promise<WalletLedgerPage> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const limit = parseBoundedLimit(limitRaw);
    return this.walletService.listLedger(actor.id, {
      cursor: cursor?.trim() ? cursor : undefined,
      limit,
    });
  }
}
