import { Controller, Get, Global, Module } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES, SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { SYSTEM_CLOCK } from "./common/clock.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  FALLBACK_LLM_CLIENT,
  SQL_EXECUTOR,
} from "./common/db.tokens.js";
import { AdminModerationController } from "./modules/admin/admin-moderation.controller.js";
import { AdminReviewService } from "./modules/moderation/admin-review.service.js";
import {
  FallbackModerationJob,
  OpenAiCompatFallbackLlmClient,
} from "./modules/moderation/fallback-moderation.job.js";
import { ModerationDecisionService } from "./modules/moderation/moderation-decision.service.js";
import { AuthorStoriesController } from "./modules/stories/author-stories.controller.js";
import { StoryWriteService } from "./modules/stories/story-write.service.js";

const UNCONFIGURED_SQL_EXECUTOR: SqlExecutor = {
  async query() {
    throw new Error("SQL_EXECUTOR chưa được cấu hình (thiếu DATABASE_URL).");
  },
  async transaction() {
    throw new Error("SQL_EXECUTOR chưa được cấu hình (thiếu DATABASE_URL).");
  },
};

@Global()
@Module({
  providers: [
    { provide: SQL_EXECUTOR, useValue: UNCONFIGURED_SQL_EXECUTOR },
    { provide: CLOCK_TOKEN, useValue: SYSTEM_CLOCK },
    { provide: ACTOR_RESOLVER, useValue: DEFAULT_ACTOR_RESOLVER },
    { provide: FALLBACK_LLM_CLIENT, useClass: OpenAiCompatFallbackLlmClient },
  ],
  exports: [SQL_EXECUTOR, CLOCK_TOKEN, ACTOR_RESOLVER, FALLBACK_LLM_CLIENT],
})
export class CoreRuntimeModule {}

@Controller()
export class HealthController {
  @Get("/health")
  getHealth() {
    return {
      status: "ok",
      service: "nghe-ke-api",
      phase: "1A",
      provincesCount: VIETNAM_PROVINCES.length,
      sovereigntyLabels: SOVEREIGNTY_LABELS.map((s) => s.nameVi),
      moderationMode: process.env.MODERATION_MODE ?? "SHADOW",
      timezone: BUSINESS_RULES.TIMEZONE_VN,
      timestamp: new Date().toISOString(),
    };
  }
}

// 11 module kiến trúc Modular Monolith theo KT-04 & docs/10 Mục 4
@Module({})
export class AuthModule {}
@Module({})
export class UsersModule {}
@Module({
  controllers: [AuthorStoriesController],
  providers: [StoryWriteService],
  exports: [StoryWriteService],
})
export class StoriesModule {}
@Module({})
export class GeoModule {}
@Module({})
export class UnlockModule {}
@Module({})
export class WalletModule {}
@Module({})
export class QuestsModule {}
@Module({})
export class SocialModule {}
@Module({
  providers: [ModerationDecisionService, FallbackModerationJob, AdminReviewService],
  exports: [ModerationDecisionService, FallbackModerationJob, AdminReviewService],
})
export class ModerationModule {}
@Module({
  imports: [ModerationModule],
  controllers: [AdminModerationController],
})
export class AdminModule {}
@Module({})
export class AnalyticsModule {}

@Module({
  imports: [
    CoreRuntimeModule,
    AuthModule,
    UsersModule,
    StoriesModule,
    GeoModule,
    UnlockModule,
    WalletModule,
    QuestsModule,
    SocialModule,
    ModerationModule,
    AdminModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
