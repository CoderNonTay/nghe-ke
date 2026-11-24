import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import type { ClaimQuestResponse, DailyQuestsResponse } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  requireUuidHeader,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { QuestsService } from "./quests.service.js";
import { ReferralsService } from "./referrals.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

/**
 * Endpoint Trạm Đốm Lửa (nhiệm vụ ngày, nhận thưởng, chuỗi 7 ngày) và nhập mã mời bạn
 * (docs/06 mục 5.3, 5.4 & docs/15 S3-04, S5-06).
 */
@Controller()
export class QuestsController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(QuestsService) private readonly questsService: QuestsService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ReferralsService) private readonly referralsService?: ReferralsService,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/quests/daily")
  async getDailyQuests(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<DailyQuestsResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    return this.questsService.getDailyQuests(actor.id);
  }

  @Post("/quests/:questCode/claim")
  @HttpCode(HttpStatus.OK)
  async claimQuest(
    @Param("questCode") questCode: string,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Body() body?: unknown,
  ): Promise<ClaimQuestResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const idempotencyKey = requireUuidHeader(req, "Idempotency-Key");
    return this.questsService.claimQuest(actor.id, questCode, idempotencyKey, body);
  }

  @Post("/me/referral/apply")
  @HttpCode(HttpStatus.OK)
  async applyReferral(
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: HttpResponseLike,
    @Body() body: unknown,
  ): Promise<{ ok: true }> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    if (!this.referralsService) {
      throw new Error("ReferralsService chưa được cấu hình trong QuestsModule.");
    }
    return this.referralsService.applyReferralCode(actor.id, body);
  }
}
