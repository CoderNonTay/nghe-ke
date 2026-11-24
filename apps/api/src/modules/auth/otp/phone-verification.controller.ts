import { Body, Controller, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import type { Me, RequestOtpResponse } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../../common/db.tokens.js";
import { PhoneVerificationService } from "./phone-verification.service.js";

function extractUserAgent(req: HttpRequestLike): string | null {
  const raw = req.headers["user-agent"];
  return Array.isArray(raw) ? (raw[0] ?? null) : (raw ?? null);
}

/**
 * Endpoint xác thực số điện thoại di động Việt Nam & xác nhận đủ 16 tuổi (docs/06 mục 5.1 & docs/15 S4-01).
 */
@Controller("me/phone")
export class PhoneVerificationController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(PhoneVerificationService)
    private readonly phoneVerification: PhoneVerificationService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("request-otp")
  @HttpCode(HttpStatus.OK)
  async requestOtp(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
  ): Promise<RequestOtpResponse> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.phoneVerification.requestOtp(actor.id, body);
  }

  @Post("verify")
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Req() req: HttpRequestLike, @Body() body: unknown): Promise<Me> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.phoneVerification.verifyOtp(actor.id, body, {
      ip: typeof req.ip === "string" ? req.ip : null,
      userAgent: extractUserAgent(req),
    });
  }
}
