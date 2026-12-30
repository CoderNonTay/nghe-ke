import { Body, Controller, Header, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";
import { z } from "zod";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  SQL_EXECUTOR,
  requireAuthenticatedActor,
} from "../../common/db.tokens.js";
import {
  InMemoryRateLimiter,
  RATE_LIMITER_TOKEN,
  type RateLimitPolicy,
  type RateLimiter,
} from "../auth/rate-limiter.js";
import { AdminTotpService } from "./admin-totp.guard.js";

export const ADMIN_TOTP_RATE_LIMIT: RateLimitPolicy = {
  group: "admin-totp",
  limit: 5,
  windowMs: 15 * 60_000,
};

const ExchangeTotpBodySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Mã TOTP phải gồm đúng 6 chữ số.").optional(),
});

/**
 * Endpoint đổi mã TOTP 6 số dùng một lần sang phiên quản trị ký HMAC hạn 8 giờ
 * (`docs/06` mục 5.6, `docs/15` S4-06 & TECH-P0-07).
 * Khóa cứng về vai trò `ADMIN` cho Phase 1A Solo Founder và giới hạn 5 lần / 15 phút theo `userId + IP`.
 */
@Controller("/admin/totp")
export class AdminTotpController {
  private readonly actorResolver: ActorResolver;
  private readonly clock: Clock;
  private readonly rateLimiter: RateLimiter;

  constructor(
    @Inject(AdminTotpService) private readonly adminTotp: AdminTotpService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(RATE_LIMITER_TOKEN) rateLimiter?: RateLimiter,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
    this.clock = clock ?? SYSTEM_CLOCK;
    this.rateLimiter = rateLimiter ?? new InMemoryRateLimiter(this.clock);
  }

  @Post("/session")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "private, no-store")
  async exchangeTotpForSession(@Req() req: HttpRequestLike, @Body() rawBody: unknown) {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    if (actor.role !== "ADMIN") {
      throw new AppError("FORBIDDEN", "Chỉ quản trị viên mới được cấp phiên quản trị.");
    }

    const clientIp = typeof req.ip === "string" && req.ip.trim().length > 0 ? req.ip.trim() : "unknown";
    this.rateLimiter.assertAllowed(ADMIN_TOTP_RATE_LIMIT, `${actor.id.toLowerCase()}:${clientIp}`);

    const parsed = ExchangeTotpBodySchema.parse(rawBody ?? {});
    const rawHeader = req.headers["x-admin-totp"];
    const headerCode = (Array.isArray(rawHeader) ? rawHeader[0] : rawHeader)?.trim();
    const code = parsed.code ?? headerCode;
    if (!code || !/^\d{6}$/.test(code)) {
      throw new AppError("VALIDATION_FAILED", "Thiếu hoặc sai định dạng mã TOTP 6 chữ số.");
    }

    const now = this.clock.now();
    const session = this.adminTotp.issueSessionForTotp(actor.id, code, now);
    const expiresInSec = Math.max(0, Math.round((session.expiresAt.getTime() - now.getTime()) / 1000));
    return {
      admin_session: session.token,
      expires_at: session.expiresAt.toISOString(),
      expires_in_sec: expiresInSec,
    };
  }
}
