import { Body, Controller, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import type { HttpRequestLike } from "../../common/db.tokens.js";
import { AuthService, type RequestClientMeta, sanitizeIpAddress } from "./auth.service.js";
import {
  AUTH_RATE_LIMIT,
  InMemoryRateLimiter,
  RATE_LIMITER_TOKEN,
  type RateLimiter,
} from "./rate-limiter.js";

function extractClientMeta(req: HttpRequestLike): RequestClientMeta {
  const ip = sanitizeIpAddress(typeof req.ip === "string" ? req.ip : null);
  const rawUa = req.headers["user-agent"];
  const userAgent = Array.isArray(rawUa) ? (rawUa[0] ?? null) : (rawUa ?? null);
  return { ip, userAgent };
}

/**
 * Các endpoint xác thực theo docs/06 mục 5.1 & docs/15 S1-02:
 * `POST /auth/google`, `POST /auth/apple`, `POST /auth/refresh`, `POST /auth/logout`.
 */
@Controller("auth")
export class AuthController {
  private readonly rateLimiter: RateLimiter;

  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Optional() @Inject(RATE_LIMITER_TOKEN) rateLimiter?: RateLimiter,
  ) {
    this.rateLimiter = rateLimiter ?? new InMemoryRateLimiter();
  }

  @Post("google")
  @HttpCode(HttpStatus.OK)
  async loginWithGoogle(@Req() req: HttpRequestLike, @Body() body: unknown) {
    const client = extractClientMeta(req);
    this.rateLimiter.assertAllowed(AUTH_RATE_LIMIT, client.ip ?? "unknown");
    return this.authService.loginWithGoogle(body, client);
  }

  @Post("apple")
  @HttpCode(HttpStatus.OK)
  async loginWithApple(@Req() req: HttpRequestLike, @Body() body: unknown) {
    const client = extractClientMeta(req);
    this.rateLimiter.assertAllowed(AUTH_RATE_LIMIT, client.ip ?? "unknown");
    return this.authService.loginWithApple(body, client);
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: HttpRequestLike, @Body() body: unknown) {
    const client = extractClientMeta(req);
    this.rateLimiter.assertAllowed(AUTH_RATE_LIMIT, client.ip ?? "unknown");
    return this.authService.refreshSession(body, client);
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: HttpRequestLike, @Body() body: unknown) {
    const client = extractClientMeta(req);
    this.rateLimiter.assertAllowed(AUTH_RATE_LIMIT, client.ip ?? "unknown");
    return this.authService.logout(body, client);
  }
}
