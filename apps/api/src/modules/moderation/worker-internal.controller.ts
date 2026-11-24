import { Body, Controller, HttpCode, HttpStatus, Inject, Post, Req } from "@nestjs/common";
import type { HttpRequestLike } from "../../common/db.tokens.js";
import { WorkerInternalService } from "./worker-internal.service.js";

/**
 * Endpoint nội bộ cho Pull-Worker kiểm duyệt cục bộ (docs/06 mục 5.7 & docs/15 S4-04).
 * Đúng 3 endpoint: `lease-batch`, `similarity`, `submit-result`.
 * Mọi yêu cầu đều phải vượt qua kiểm tra `X-Worker-Secret-Key` hằng thời gian & giới hạn 120 lần/phút.
 */
@Controller("/internal/moderation-worker")
export class WorkerInternalController {
  constructor(
    @Inject(WorkerInternalService) private readonly workerInternal: WorkerInternalService,
  ) {}

  @Post("/lease-batch")
  @HttpCode(HttpStatus.OK)
  async leaseBatch(@Req() req: HttpRequestLike, @Body() body: unknown) {
    this.workerInternal.authenticateAndRateLimit(req);
    return this.workerInternal.leaseBatch(body);
  }

  @Post("/similarity")
  @HttpCode(HttpStatus.OK)
  async similarity(@Req() req: HttpRequestLike, @Body() body: unknown) {
    this.workerInternal.authenticateAndRateLimit(req);
    return this.workerInternal.recordSimilarity(body);
  }

  @Post("/submit-result")
  @HttpCode(HttpStatus.OK)
  async submitResult(@Req() req: HttpRequestLike, @Body() body: unknown) {
    this.workerInternal.authenticateAndRateLimit(req);
    return this.workerInternal.submitResult(body);
  }
}
