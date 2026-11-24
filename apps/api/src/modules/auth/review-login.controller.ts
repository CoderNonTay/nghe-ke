import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Optional, Post, Req } from "@nestjs/common";
import { AppError, PublicConfigSchema } from "@nghe-ke/shared";
import type { HttpRequestLike } from "../../common/db.tokens.js";
import { AuthService, sanitizeIpAddress } from "./auth.service.js";
import {
  InMemoryRateLimiter,
  RATE_LIMITER_TOKEN,
  type RateLimiter,
  REVIEWER_LOGIN_RATE_LIMIT,
} from "./rate-limiter.js";

/**
 * Cờ cấu hình công khai Phase 1A và lối đăng nhập cho nhân viên thẩm định Store
 * (docs/06 mục 5.1 & docs/15 S6-07).
 */
@Controller()
export class ReviewLoginController {
  private readonly rateLimiter: RateLimiter;

  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Optional() @Inject(RATE_LIMITER_TOKEN) rateLimiter?: RateLimiter,
  ) {
    this.rateLimiter = rateLimiter ?? new InMemoryRateLimiter();
  }

  @Get("config")
  getPublicConfig() {
    return PublicConfigSchema.parse({
      review_login: process.env.APP_REVIEW_LOGIN_ENABLED === "true",
    });
  }

  @Post("auth/reviewer-login")
  @HttpCode(HttpStatus.OK)
  async reviewerLogin(@Req() req: HttpRequestLike, @Body() body: unknown) {
    if (process.env.APP_REVIEW_LOGIN_ENABLED !== "true") {
      throw new AppError("NOT_FOUND", "Không tìm thấy đường dẫn yêu cầu.");
    }

    const ip = sanitizeIpAddress(typeof req.ip === "string" ? req.ip : null);
    this.rateLimiter.assertAllowed(REVIEWER_LOGIN_RATE_LIMIT, ip ?? "unknown");

    const rawUa = req.headers["user-agent"];
    const userAgent = Array.isArray(rawUa) ? (rawUa[0] ?? null) : (rawUa ?? null);
    return this.authService.loginAsReviewer(body, { ip, userAgent });
  }
}
