import {
  Controller,
  Get,
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
  Optional,
  ServiceUnavailableException,
} from "@nestjs/common";
import { type ClosableSqlExecutor, type SqlExecutor, createPgPoolExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES, SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { SYSTEM_CLOCK } from "./common/clock.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  FALLBACK_LLM_CLIENT,
  SQL_EXECUTOR,
} from "./common/db.tokens.js";
import { AccountDeletionService } from "./modules/account/account-deletion.service.js";
import { ConsentService } from "./modules/account/consent.service.js";
import { CreatorStatsController } from "./modules/account/creator-stats.controller.js";
import { MeController } from "./modules/account/me.controller.js";
import { MeService } from "./modules/account/me.service.js";
import {
  InMemoryMediaObjectStore,
  MEDIA_IMAGE_PROCESSOR_TOKEN,
  MEDIA_STORE_TOKEN,
  type MediaObjectStore,
  SafeBinaryMetadataStripper,
} from "./modules/account/media-stripper.js";
import { MediaUploadController } from "./modules/account/media-upload.controller.js";
import { PassportController } from "./modules/account/passport.controller.js";
import { PublicProfileController } from "./modules/account/public-profile.controller.js";
import { AdminModerationController } from "./modules/admin/admin-moderation.controller.js";
import { AdminTotpController } from "./modules/admin/admin-totp.controller.js";
import { AdminTotpGuard, AdminTotpService } from "./modules/admin/admin-totp.guard.js";
import { AdminMetricsController } from "./modules/analytics/admin-metrics.controller.js";
import { AnalyticsController } from "./modules/analytics/analytics.controller.js";
import { AnalyticsService } from "./modules/analytics/analytics.service.js";
import { AudioModule } from "./modules/audio/audio.module.js";
import { AuthController } from "./modules/auth/auth.controller.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { JwtActorResolver } from "./modules/auth/jwt-actor.resolver.js";
import {
  APPLE_VERIFIER_TOKEN,
  AppleOAuthVerifier,
  GOOGLE_VERIFIER_TOKEN,
  GoogleOAuthVerifier,
} from "./modules/auth/oauth-verifiers.js";
import { ConsoleOtpProvider } from "./modules/auth/otp/console-otp.provider.js";
import { OTP_PROVIDER_TOKEN } from "./modules/auth/otp/otp.provider.js";
import { PhoneVerificationController } from "./modules/auth/otp/phone-verification.controller.js";
import { PhoneVerificationService } from "./modules/auth/otp/phone-verification.service.js";
import { ZaloZnsOtpProvider } from "./modules/auth/otp/zalo-zns-otp.provider.js";
import { InMemoryRateLimiter, RATE_LIMITER_TOKEN } from "./modules/auth/rate-limiter.js";
import { ReviewLoginController } from "./modules/auth/review-login.controller.js";
import { TokenService } from "./modules/auth/token.service.js";
import { PurgeJob } from "./modules/compliance/purge.job.js";
import { FeedController } from "./modules/feed/feed.controller.js";
import { FeedService } from "./modules/feed/feed.service.js";
import { TrendingJob } from "./modules/feed/trending.job.js";
import { MapController } from "./modules/geo/map.controller.js";
import { MapService } from "./modules/geo/map.service.js";
import { MapCache } from "./modules/geo/map-cache.js";
import { MapRefreshScheduler } from "./modules/geo/map-refresh.scheduler.js";
import {
  HTTP_ERROR_METRICS_PROVIDER_TOKEN,
  InMemoryHttpErrorMetricsTracker,
  OpsAlertJob,
} from "./modules/health/ops-alert.job.js";
import { AdminReviewService } from "./modules/moderation/admin-review.service.js";
import {
  FallbackModerationJob,
  OpenAiCompatFallbackLlmClient,
} from "./modules/moderation/fallback-moderation.job.js";
import { ModerationDecisionService } from "./modules/moderation/moderation-decision.service.js";
import { WorkerInternalController } from "./modules/moderation/worker-internal.controller.js";
import {
  WORKER_INTERNAL_CONFIG,
  WorkerInternalService,
} from "./modules/moderation/worker-internal.service.js";
import { ExpoPushGateway, PUSH_GATEWAY_TOKEN, PushService } from "./modules/notifications/push.service.js";
import { PushTokensController } from "./modules/notifications/push-tokens.controller.js";
import { PioneerService } from "./modules/quests/pioneer.service.js";
import { QuestsController } from "./modules/quests/quests.controller.js";
import { QuestsService } from "./modules/quests/quests.service.js";
import { ReferralsService } from "./modules/quests/referrals.service.js";
import { ShareRewardController } from "./modules/quests/share-reward.controller.js";
import { AdminReportsController } from "./modules/reports/admin-reports.controller.js";
import { AdminUsersController } from "./modules/reports/admin-users.controller.js";
import { BlocksController } from "./modules/reports/blocks.controller.js";
import { ReportsController } from "./modules/reports/reports.controller.js";
import { ReportsService } from "./modules/reports/reports.service.js";
import { BookmarksController } from "./modules/social/bookmarks.controller.js";
import { CommentsController } from "./modules/social/comments.controller.js";
import { CommentsService } from "./modules/social/comments.service.js";
import { FollowsController } from "./modules/social/follows.controller.js";
import { ReactionsController } from "./modules/social/reactions.controller.js";
import { SocialService } from "./modules/social/social.service.js";
import { AuthorStoriesController } from "./modules/stories/author-stories.controller.js";
import { ReadingProgressController } from "./modules/stories/reading-progress.controller.js";
import { ReadingProgressService } from "./modules/stories/reading-progress.service.js";
import { StoryReadController } from "./modules/stories/story-read.controller.js";
import { StoryReadService } from "./modules/stories/story-read.service.js";
import { StoryWriteService } from "./modules/stories/story-write.service.js";
import { GpsUnlockService } from "./modules/unlock/gps-unlock.service.js";
import { LocationTrustService } from "./modules/unlock/location-trust.service.js";
import { PocketController } from "./modules/unlock/pocket.controller.js";
import { PocketService } from "./modules/unlock/pocket.service.js";
import { RemoteUnlockService } from "./modules/unlock/remote-unlock.service.js";
import { ScanService } from "./modules/unlock/scan.service.js";
import { StoryBodyReader } from "./modules/unlock/story-body.reader.js";
import { UnlockController } from "./modules/unlock/unlock.controller.js";
import { WalletController } from "./modules/wallet/wallet.controller.js";
import { WalletService } from "./modules/wallet/wallet.service.js";

const UNCONFIGURED_EXECUTOR_MARKER = Symbol("UNCONFIGURED_EXECUTOR");

type TaggedSqlExecutor = SqlExecutor & {
  [UNCONFIGURED_EXECUTOR_MARKER]?: true;
  close?: () => Promise<void>;
};

const UNCONFIGURED_SQL_EXECUTOR: TaggedSqlExecutor = {
  [UNCONFIGURED_EXECUTOR_MARKER]: true,
  async query() {
    throw new Error("SQL_EXECUTOR chưa được cấu hình (thiếu DATABASE_URL).");
  },
  async transaction() {
    throw new Error("SQL_EXECUTOR chưa được cấu hình (thiếu DATABASE_URL).");
  },
};

function isTestEnv(): boolean {
  return process.env.NODE_ENV === "test" || process.env.VITEST === "true";
}

function isLocalDevOrTestEnv(): boolean {
  return process.env.NODE_ENV === "development" || isTestEnv();
}

const DISABLED_MEDIA_OBJECT_STORE: MediaObjectStore = {
  async putObject() {
    throw new ServiceUnavailableException(
      "Kho lưu trữ ảnh (Cloudflare R2) chưa được cấu hình cho môi trường hiện tại.",
    );
  },
};

function createRuntimeSqlExecutor(): TaggedSqlExecutor {
  if (isTestEnv()) {
    return UNCONFIGURED_SQL_EXECUTOR;
  }
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "Thiếu biến môi trường bắt buộc DATABASE_URL (fail-closed ngoài môi trường test).",
    );
  }
  const poolExec: ClosableSqlExecutor = createPgPoolExecutor(databaseUrl, { max: 20 });
  return poolExec;
}

@Global()
@Module({
  providers: [
    { provide: SQL_EXECUTOR, useFactory: createRuntimeSqlExecutor },
    { provide: CLOCK_TOKEN, useValue: SYSTEM_CLOCK },
    { provide: RATE_LIMITER_TOKEN, useClass: InMemoryRateLimiter },
    { provide: FALLBACK_LLM_CLIENT, useClass: OpenAiCompatFallbackLlmClient },
    { provide: HTTP_ERROR_METRICS_PROVIDER_TOKEN, useClass: InMemoryHttpErrorMetricsTracker },
    { provide: PUSH_GATEWAY_TOKEN, useClass: ExpoPushGateway },
    { provide: MEDIA_IMAGE_PROCESSOR_TOKEN, useClass: SafeBinaryMetadataStripper },
    {
      provide: MEDIA_STORE_TOKEN,
      useFactory: (): MediaObjectStore => {
        // Allowlist tường minh: chỉ development/test được dùng store bộ nhớ cục bộ; staging/production fail-closed 503.
        if (isLocalDevOrTestEnv()) {
          return new InMemoryMediaObjectStore();
        }
        return DISABLED_MEDIA_OBJECT_STORE;
      },
    },
    TokenService,
    JwtActorResolver,
    { provide: ACTOR_RESOLVER, useExisting: JwtActorResolver },
    AdminTotpService,
    AdminTotpGuard,
    MapCache,
    MapRefreshScheduler,
    PushService,
    WalletService,
    ReferralsService,
    PioneerService,
    StoryBodyReader,
    OpsAlertJob,
    PurgeJob,
  ],
  exports: [
    SQL_EXECUTOR,
    CLOCK_TOKEN,
    ACTOR_RESOLVER,
    RATE_LIMITER_TOKEN,
    FALLBACK_LLM_CLIENT,
    HTTP_ERROR_METRICS_PROVIDER_TOKEN,
    PUSH_GATEWAY_TOKEN,
    MEDIA_IMAGE_PROCESSOR_TOKEN,
    MEDIA_STORE_TOKEN,
    TokenService,
    JwtActorResolver,
    AdminTotpService,
    AdminTotpGuard,
    MapCache,
    MapRefreshScheduler,
    PushService,
    WalletService,
    ReferralsService,
    PioneerService,
    StoryBodyReader,
    OpsAlertJob,
    PurgeJob,
  ],
})
export class CoreRuntimeModule implements OnApplicationShutdown {
  constructor(@Inject(SQL_EXECUTOR) private readonly db: TaggedSqlExecutor) { }

  async onApplicationShutdown(): Promise<void> {
    if (typeof this.db.close === "function") {
      await this.db.close();
    }
  }
}

@Controller()
export class HealthController {
  constructor(
    @Optional() @Inject(SQL_EXECUTOR) private readonly db?: TaggedSqlExecutor,
    @Optional() @Inject(WorkerInternalService) private readonly workerInternal?: WorkerInternalService,
  ) { }

  @Get("/health")
  async getHealth() {
    let dbStatus: "ok" | "unconfigured" = "unconfigured";
    if (this.db && !this.db[UNCONFIGURED_EXECUTOR_MARKER]) {
      try {
        await this.db.query("SELECT 1 AS ok");
        dbStatus = "ok";
      } catch {
        throw new ServiceUnavailableException("Cơ sở dữ liệu hiện không phản hồi.");
      }
    }

    return {
      status: "ok",
      version: process.env.RELEASE_VERSION ?? process.env.GIT_SHA ?? "0.1.0",
      db: dbStatus,
      worker_last_seen_minutes: this.workerInternal?.getWorkerLastSeenMinutes() ?? null,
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
@Module({
  controllers: [AuthController, ReviewLoginController, PhoneVerificationController],
  providers: [
    { provide: GOOGLE_VERIFIER_TOKEN, useClass: GoogleOAuthVerifier },
    { provide: APPLE_VERIFIER_TOKEN, useClass: AppleOAuthVerifier },
    {
      provide: OTP_PROVIDER_TOKEN,
      useFactory: () => {
        if (process.env.OTP_PROVIDER === "zalo_zns" || !isLocalDevOrTestEnv()) {
          return new ZaloZnsOtpProvider();
        }
        return new ConsoleOtpProvider();
      },
    },
    AuthService,
    PhoneVerificationService,
  ],
  exports: [AuthService, PhoneVerificationService],
})
export class AuthModule { }

@Module({
  controllers: [
    MeController,
    PassportController,
    PublicProfileController,
    CreatorStatsController,
    MediaUploadController,
    PushTokensController,
  ],
  providers: [MeService, ConsentService, AccountDeletionService],
  exports: [MeService, ConsentService, AccountDeletionService],
})
export class UsersModule { }

@Module({
  controllers: [AuthorStoriesController, StoryReadController, ReadingProgressController],
  providers: [StoryWriteService, StoryReadService, ReadingProgressService],
  exports: [StoryWriteService, StoryReadService, ReadingProgressService],
})
export class StoriesModule { }

@Module({
  controllers: [MapController],
  providers: [MapService],
  exports: [MapService],
})
export class GeoModule { }

@Module({
  controllers: [UnlockController, PocketController],
  providers: [
    LocationTrustService,
    ScanService,
    GpsUnlockService,
    RemoteUnlockService,
    PocketService,
  ],
  exports: [LocationTrustService, ScanService, GpsUnlockService, RemoteUnlockService, PocketService],
})
export class UnlockModule { }

@Module({
  controllers: [WalletController],
})
export class WalletModule { }

@Module({
  controllers: [QuestsController, ShareRewardController],
  providers: [QuestsService],
  exports: [QuestsService],
})
export class QuestsModule { }

@Module({
  controllers: [
    FeedController,
    FollowsController,
    ReactionsController,
    BookmarksController,
    CommentsController,
    ReportsController,
    BlocksController,
  ],
  providers: [FeedService, TrendingJob, SocialService, CommentsService, ReportsService],
  exports: [FeedService, TrendingJob, SocialService, CommentsService, ReportsService],
})
export class SocialModule { }

@Module({
  controllers: [WorkerInternalController],
  providers: [
    { provide: WORKER_INTERNAL_CONFIG, useValue: {} },
    ModerationDecisionService,
    FallbackModerationJob,
    AdminReviewService,
    WorkerInternalService,
  ],
  exports: [
    ModerationDecisionService,
    FallbackModerationJob,
    AdminReviewService,
    WorkerInternalService,
  ],
})
export class ModerationModule { }

@Module({
  imports: [ModerationModule, SocialModule],
  controllers: [
    AdminTotpController,
    AdminModerationController,
    AdminReportsController,
    AdminUsersController,
  ],
})
export class AdminModule { }

@Module({
  controllers: [AnalyticsController, AdminMetricsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule { }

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
    AudioModule,
  ],
  controllers: [HealthController],
})
export class AppModule { }
