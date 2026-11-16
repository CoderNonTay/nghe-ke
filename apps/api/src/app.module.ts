import { Controller, Get, Module } from "@nestjs/common";
import { BUSINESS_RULES, SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";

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
@Module({})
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
@Module({})
export class ModerationModule {}
@Module({})
export class AdminModule {}
@Module({})
export class AnalyticsModule {}

@Module({
  imports: [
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
