import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Optional, Patch, Post, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import type { Me } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireActorForAccountDeletion,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { AccountDeletionService } from "./account-deletion.service.js";
import { ConsentService } from "./consent.service.js";
import { MeService } from "./me.service.js";

/**
 * Endpoint hồ sơ cá nhân, ghi nhận đồng ý và xóa tài khoản (docs/06 mục 5.1 & docs/15 S1-03, S6-03).
 */
@Controller()
export class MeController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(MeService) private readonly meService: MeService,
    @Inject(ConsentService) private readonly consentService: ConsentService,
    @Inject(AccountDeletionService) private readonly accountDeletion: AccountDeletionService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/me")
  async getMe(@Req() req: HttpRequestLike): Promise<Me> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.meService.getMe(actor.id);
  }

  @Patch("/me")
  async patchMe(@Req() req: HttpRequestLike, @Body() body: unknown): Promise<Me> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.meService.patchMe(actor.id, body);
  }

  @Post("/me/consents")
  @HttpCode(HttpStatus.OK)
  async postConsent(@Req() req: HttpRequestLike, @Body() body: unknown): Promise<{ ok: true }> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.consentService.recordConsent(actor.id, body);
  }

  @Delete("/me")
  @HttpCode(HttpStatus.OK)
  async deleteMe(@Req() req: HttpRequestLike, @Body() body: unknown): Promise<{ ok: true }> {
    const actor = await requireActorForAccountDeletion(this.db, this.actorResolver, req);
    const ip = typeof req.ip === "string" ? req.ip : null;
    const uaHeader = req.headers["user-agent"];
    const userAgent = Array.isArray(uaHeader) ? (uaHeader[0] ?? null) : (uaHeader ?? null);
    await this.accountDeletion.deleteAccount({
      userId: actor.id,
      rawBody: body,
      ip,
      userAgent,
    });
    return { ok: true };
  }
}
