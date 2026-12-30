import "reflect-metadata";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { type DynamicModule, Global, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { createEmbeddedTestDb, createPgliteExecutor, type SqlExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import {
  AdminModule,
  AnalyticsModule,
  AuthModule,
  GeoModule,
  HealthController,
  ModerationModule,
  QuestsModule,
  SocialModule,
  StoriesModule,
  UnlockModule,
  UsersModule,
  WalletModule,
} from "./app.module.js";
import { SYSTEM_CLOCK } from "./common/clock.js";
import {
  ACTOR_RESOLVER,
  CLOCK_TOKEN,
  FALLBACK_LLM_CLIENT,
  SQL_EXECUTOR,
} from "./common/db.tokens.js";
import { UnifiedErrorFilter } from "./common/unified-error.filter.js";
import { WebRevalidateClient } from "./common/web-revalidate.client.js";
import {
  InMemoryMediaObjectStore,
  MEDIA_IMAGE_PROCESSOR_TOKEN,
  MEDIA_STORE_TOKEN,
  SafeBinaryMetadataStripper,
} from "./modules/account/media-stripper.js";
import { AdminTotpGuard, AdminTotpService } from "./modules/admin/admin-totp.guard.js";
import { JwtActorResolver } from "./modules/auth/jwt-actor.resolver.js";
import {
  InMemoryRateLimiter,
  RATE_LIMITER_TOKEN,
  type RateLimitPolicy,
} from "./modules/auth/rate-limiter.js";
import { TokenService } from "./modules/auth/token.service.js";
import { PurgeJob } from "./modules/compliance/purge.job.js";
import { MapCache } from "./modules/geo/map-cache.js";
import { MapRefreshScheduler } from "./modules/geo/map-refresh.scheduler.js";
import {
  HTTP_ERROR_METRICS_PROVIDER_TOKEN,
  InMemoryHttpErrorMetricsTracker,
  OpsAlertJob,
} from "./modules/health/ops-alert.job.js";
import { AudioModule } from "./modules/audio/audio.module.js";
import { OpenAiCompatFallbackLlmClient } from "./modules/moderation/fallback-moderation.job.js";
import { ExpoPushGateway, PUSH_GATEWAY_TOKEN, PushService } from "./modules/notifications/push.service.js";
import { PioneerService } from "./modules/quests/pioneer.service.js";
import { ReferralsService } from "./modules/quests/referrals.service.js";
import {
  GPS_ACCURACY_TOO_LOW_MESSAGE,
  LOCATION_NOT_TRUSTED_MESSAGE,
  LocationTrustService,
} from "./modules/unlock/location-trust.service.js";
import { StoryBodyReader } from "./modules/unlock/story-body.reader.js";
import { WalletService } from "./modules/wallet/wallet.service.js";

const DEFAULT_DEMO_PORT = "4000";
const DEFAULT_DEMO_REVIEW_CODE = "NGHEKE-DEMO-2026";
const DEFAULT_DEMO_CORS_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000";
const DEFAULT_DEMO_JWT_SECRET = "nghe-ke-local-demo-jwt-access-secret-dev-only-2026";
const DEFAULT_DEMO_PHONE_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const DEFAULT_DEMO_PHONE_PEPPER = "nghe-ke-local-demo-phone-pepper-dev-only-2026";

interface RawRequestShape {
  originalUrl?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface RawResponseShape {
  statusCode: number;
  on: (event: string, listener: () => void) => void;
}

export interface DemoSeedSummary {
  storyCount: number;
  importedCount: number;
  provinceCount: number;
  usedFallback: boolean;
  hasCompleteDemoBatches: boolean;
  sourceFiles: string[];
  reviewer: {
    userId: string;
    username: string;
    email: string;
    displayName: string;
    domLuaBalance: number;
  };
  communityUsers: Array<{ userId: string; username: string; displayName: string }>;
  seededFlagshipCount: number;
  starterReactionsCount: number;
  starterCommentsCount: number;
  trendingUpdatedCount: number;
}

interface DemoLoaderModule {
  seedDemoEnvironment: (
    db: SqlExecutor,
    options?: { dataDir?: string; now?: Date },
  ) => Promise<DemoSeedSummary>;
}

function setEnvDefault(key: string, fallbackValue: string): string {
  const existing = process.env[key]?.trim();
  if (existing) {
    return existing;
  }
  process.env[key] = fallbackValue;
  return fallbackValue;
}

function configureDemoEnvDefaults(): {
  reviewCodeDisplay: string;
  port: number;
} {
  if (process.env.NODE_ENV?.trim().toLowerCase() === "production") {
    throw new Error(
      "demo-server chỉ dành cho môi trường phát triển cục bộ; không được chạy khi NODE_ENV=production.",
    );
  }

  setEnvDefault("NODE_ENV", "development");
  const portRaw = setEnvDefault("PORT", DEFAULT_DEMO_PORT);
  setEnvDefault("JWT_ACCESS_SECRET", DEFAULT_DEMO_JWT_SECRET);
  setEnvDefault("PHONE_ENCRYPTION_KEY", DEFAULT_DEMO_PHONE_KEY);
  setEnvDefault("PHONE_HASH_PEPPER", DEFAULT_DEMO_PHONE_PEPPER);
  setEnvDefault("APP_REVIEW_LOGIN_ENABLED", "true");
  setEnvDefault("CORS_ALLOWED_ORIGINS", DEFAULT_DEMO_CORS_ORIGINS);
  setEnvDefault("MODERATION_MODE", "SHADOW");

  const hasExplicitHash = Boolean(process.env.APP_REVIEW_CODE_HASH?.trim());
  const demoReviewCode = process.env.DEMO_REVIEW_CODE?.trim() || DEFAULT_DEMO_REVIEW_CODE;
  if (!hasExplicitHash) {
    process.env.APP_REVIEW_CODE_HASH = createHash("sha256")
      .update(demoReviewCode, "utf8")
      .digest("hex");
  }

  if (!/^\d+$/.test(portRaw)) {
    throw new Error(`Biến PORT không hợp lệ: "${portRaw}".`);
  }
  const port = Number.parseInt(portRaw, 10);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Biến PORT phải nằm trong [1, 65535], nhận được: ${port}.`);
  }

  return {
    reviewCodeDisplay: hasExplicitHash ? "<tùy chỉnh qua APP_REVIEW_CODE_HASH>" : demoReviewCode,
    port,
  };
}

function isPrivateLanIpv4Host(hostname: string): boolean {
  if (hostname === "localhost" || hostname === "127.0.0.1") return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  const match172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(hostname);
  if (match172) {
    const secondOctet = Number.parseInt(match172[1] ?? "", 10);
    return secondOctet >= 16 && secondOctet <= 31;
  }
  return false;
}

function getLanIpv4Addresses(): string[] {
  const interfaces = networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal && entry.address) {
        ips.push(entry.address);
      }
    }
  }
  return ips;
}

function parseAllowedCorsOrigins(): Set<string> {
  const raw = process.env.CORS_ALLOWED_ORIGINS?.trim() || DEFAULT_DEMO_CORS_ORIGINS;
  const origins = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || item === "*" || item.toLowerCase() === "null") return false;
      try {
        const parsed = new URL(item);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    });
  return new Set(origins);
}

function buildDemoCorsOriginMatcher(): (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
) => void {
  const explicitOrigins = parseAllowedCorsOrigins();
  return (origin, callback) => {
    if (!origin || origin.toLowerCase() === "null") {
      callback(null, true);
      return;
    }
    if (origin === "*") {
      callback(null, false);
      return;
    }
    if (explicitOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    try {
      const parsed = new URL(origin);
      if (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        isPrivateLanIpv4Host(parsed.hostname)
      ) {
        callback(null, true);
        return;
      }
    } catch {
      // Origin không hợp lệ -> từ chối bên dưới
    }
    callback(null, false);
  };
}

function parseTrustProxy(raw: string | undefined): number | boolean {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) return 1;
  if (trimmed === "false" || trimmed === "0") return false;
  if (/^\d+$/.test(trimmed)) {
    const hops = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(hops) && hops >= 0 && hops <= 10 ? hops : 1;
  }
  return 1;
}

function isMediaUploadPath(req: RawRequestShape): boolean {
  const urlPath = (req.originalUrl ?? req.url ?? "").split("?")[0] ?? "";
  return urlPath.startsWith("/api/v1/media/");
}

function readContentType(req: RawRequestShape): string {
  const ct = req.headers?.["content-type"];
  return (Array.isArray(ct) ? ct[0] : ct) ?? "";
}

async function loadDemoSeedHelper(): Promise<DemoLoaderModule> {
  const currentFile = fileURLToPath(import.meta.url);
  const repoRoot = resolve(dirname(currentFile), "../../..");
  const srcPath = join(repoRoot, "tools", "seed-import", "src", "demo-loader.ts");
  const distPath = join(repoRoot, "tools", "seed-import", "dist", "demo-loader.js");

  const candidates = currentFile.endsWith(".ts") ? [srcPath, distPath] : [distPath, srcPath];
  const resolvedPath = candidates.find((candidate) => existsSync(candidate));
  if (!resolvedPath) {
    throw new Error(
      `Không tìm thấy trình nạp dữ liệu demo tại ${srcPath} hoặc ${distPath}.`,
    );
  }

  const mod = (await import(pathToFileURL(resolvedPath).href)) as Partial<DemoLoaderModule>;
  if (typeof mod.seedDemoEnvironment !== "function") {
    throw new Error(`Module ${resolvedPath} không xuất hàm seedDemoEnvironment.`);
  }
  return mod as DemoLoaderModule;
}

/**
 * Giới hạn tần suất dành riêng cho `demo-server` cục bộ (không ảnh hưởng production `app.module.ts`):
 * nới hạn mức `reviewer-login` để Founder & QA tải lại trang liên tục không bị 429 rơi vào ngoại tuyến.
 */
class LocalDemoRateLimiter extends InMemoryRateLimiter {
  override assertAllowed(policy: RateLimitPolicy, identifier: string): void {
    if (policy.group === "reviewer-login") {
      super.assertAllowed({ ...policy, limit: Math.max(policy.limit, 120) }, identifier);
      return;
    }
    super.assertAllowed(policy, identifier);
  }
}

@Global()
@Module({})
class DemoCoreRuntimeModule {}

@Module({})
class DemoAppModule {}

/**
 * Thay thế `CoreRuntimeModule` bằng đúng 23 provider runtime của production nhưng gắn `SQL_EXECUTOR`
 * vào PostgreSQL nhúng PGlite — chạy qua `NestFactory.create` thật, không cần `@nestjs/testing` hay Docker.
 */
function buildDemoCoreRuntimeModule(db: SqlExecutor): DynamicModule {
  return {
    module: DemoCoreRuntimeModule,
    global: true,
    providers: [
      { provide: SQL_EXECUTOR, useValue: db },
      { provide: CLOCK_TOKEN, useValue: SYSTEM_CLOCK },
      { provide: RATE_LIMITER_TOKEN, useClass: LocalDemoRateLimiter },
      { provide: FALLBACK_LLM_CLIENT, useClass: OpenAiCompatFallbackLlmClient },
      { provide: HTTP_ERROR_METRICS_PROVIDER_TOKEN, useClass: InMemoryHttpErrorMetricsTracker },
      { provide: PUSH_GATEWAY_TOKEN, useClass: ExpoPushGateway },
      { provide: MEDIA_IMAGE_PROCESSOR_TOKEN, useClass: SafeBinaryMetadataStripper },
      { provide: MEDIA_STORE_TOKEN, useClass: InMemoryMediaObjectStore },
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
      WebRevalidateClient,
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
      WebRevalidateClient,
      OpsAlertJob,
      PurgeJob,
    ],
  };
}

function buildDemoAppModule(db: SqlExecutor): DynamicModule {
  return {
    module: DemoAppModule,
    imports: [
      buildDemoCoreRuntimeModule(db),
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
  };
}

export interface RunningDemoServer {
  app: NestExpressApplication;
  port: number;
  seedResult: DemoSeedSummary;
  close: () => Promise<void>;
}

/**
 * Khởi chạy máy chủ API Nghe Kể cục bộ không cần Docker:
 * - PostgreSQL nhúng PGlite + PostGIS + pgvector chạy đúng migration Phase 1A.
 * - Nạp tự động toàn bộ bộ truyện demo + tài khoản `app_reviewer` (200 Đốm Lửa) + tương tác cộng đồng.
 * - Phục vụ nguyên vẹn 11 module production tại `http://localhost:<PORT>/api/v1`.
 */
export async function startDemoServer(): Promise<RunningDemoServer> {
  const { reviewCodeDisplay, port } = configureDemoEnvDefaults();

  console.log("[nghe-ke-demo] Đang khởi tạo PostgreSQL nhúng (PGlite + PostGIS + pgvector)...");
  const pglite = await createEmbeddedTestDb();
  const db = createPgliteExecutor(pglite);

  let app: NestExpressApplication | null = null;
  let closed = false;

  const closeAll = async (): Promise<void> => {
    if (closed) return;
    closed = true;
    try {
      if (app) {
        await app.close();
      }
    } finally {
      await pglite.close();
    }
  };

  try {
    const loader = await loadDemoSeedHelper();
    console.log("[nghe-ke-demo] Đang nạp dữ liệu truyện, tài khoản demo và tương tác cộng đồng...");
    const seedResult = await loader.seedDemoEnvironment(db);

    app = await NestFactory.create<NestExpressApplication>(buildDemoAppModule(db), {
      bodyParser: false,
    });

    app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY));
    app.disable("x-powered-by");
    app.setGlobalPrefix("api/v1");

    app.useBodyParser("json", {
      limit: "256kb",
      type: (req: RawRequestShape) => {
        if (isMediaUploadPath(req)) return false;
        return /^application\/(?:[\w.+-]+\+)?json\b/i.test(readContentType(req));
      },
    });
    app.useBodyParser("urlencoded", {
      extended: false,
      limit: "256kb",
      type: (req: RawRequestShape) => {
        if (isMediaUploadPath(req)) return false;
        return /^application\/x-www-form-urlencoded\b/i.test(readContentType(req));
      },
    });

    app.enableCors({
      origin: buildDemoCorsOriginMatcher(),
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization", "Range", "Idempotency-Key"],
      exposedHeaders: ["Content-Range", "Accept-Ranges", "Content-Length"],
    });

    const allowStagingMockGps = process.env.ALLOW_STAGING_MOCK_GPS === "true";
    if (allowStagingMockGps) {
      const unlockTrust = app.select(UnlockModule).get(LocationTrustService, { strict: false });
      if (unlockTrust && typeof unlockTrust.evaluate === "function") {
        const originalEvaluate = unlockTrust.evaluate.bind(unlockTrust);
        unlockTrust.evaluate = async (tx, userId, fix) => {
          if (
            !Number.isFinite(fix.accuracy_m) ||
            fix.accuracy_m < 0 ||
            fix.accuracy_m > BUSINESS_RULES.GPS_MAX_ACCEPTED_ACCURACY_M
          ) {
            return {
              trusted: false,
              code: "GPS_ACCURACY_TOO_LOW",
              message: GPS_ACCURACY_TOO_LOW_MESSAGE,
            };
          }
          const maybeTimestampMs = (fix as { timestampMs?: unknown }).timestampMs;
          if (typeof maybeTimestampMs === "number") {
            const ageMs = Date.now() - maybeTimestampMs;
            if (!Number.isFinite(ageMs) || ageMs < -5_000 || ageMs > 15_000) {
              return {
                trusted: false,
                code: "LOCATION_NOT_TRUSTED",
                message: LOCATION_NOT_TRUSTED_MESSAGE,
              };
            }
          }
          // Xóa mốc vị trí trước đó của user trong cùng tx để bỏ qua kiểm tra vận tốc khi chuyển preset mock GPS trên staging
          await tx.query("DELETE FROM user_last_checkins WHERE user_id = $1::uuid", [userId]);
          return originalEvaluate(tx, userId, { ...fix, is_mock: false });
        };
      }
    }

    const metricsTracker = app.get<InMemoryHttpErrorMetricsTracker>(
      HTTP_ERROR_METRICS_PROVIDER_TOKEN,
      { strict: false },
    );
    if (metricsTracker && typeof metricsTracker.recordResponse === "function") {
      app.use((req: RawRequestShape, res: RawResponseShape, next: () => void) => {
        const reqPath = req.originalUrl ?? req.url ?? "";
        res.on("finish", () => {
          metricsTracker.recordResponse(res.statusCode, undefined, reqPath);
        });
        next();
      });
    }

    app.useGlobalFilters(new UnifiedErrorFilter());
    app.enableShutdownHooks();

    await app.listen(port, "0.0.0.0");

    const lanIps = getLanIpv4Addresses();
    const datasetLabel = seedResult.usedFallback
      ? `dự phòng (${seedResult.sourceFiles.join(", ")})`
      : seedResult.sourceFiles.join(" + ");

    console.log("====================================================================");
    console.log(`[nghe-ke-demo] API Demo sẵn sàng tại: http://localhost:${port}/api/v1`);
    for (const lanIp of lanIps) {
      console.log(`[nghe-ke-demo] LAN API URL (APK)  : http://${lanIp}:${port}/api/v1`);
    }
    console.log(`[nghe-ke-demo] Health check       : http://localhost:${port}/api/v1/health`);
    if (allowStagingMockGps) {
      console.log("[nghe-ke-demo] Mock GPS Staging   : ĐÃ BẬT (ALLOW_STAGING_MOCK_GPS=true)");
    }
    console.log(`[nghe-ke-demo] Cơ sở dữ liệu      : Embedded PGlite (PostGIS + pgvector, 0 Docker)`);
    console.log(
      `[nghe-ke-demo] Bộ truyện          : ${seedResult.storyCount} truyện · ${seedResult.provinceCount}/${VIETNAM_PROVINCES.length} tỉnh/thành (${datasetLabel})`,
    );
    console.log(
      `[nghe-ke-demo] Cộng đồng mồi      : ${seedResult.seededFlagshipCount} truyện tiêu biểu · ${seedResult.starterReactionsCount} biểu cảm · ${seedResult.starterCommentsCount} bình luận`,
    );
    console.log(
      `[nghe-ke-demo] Đăng nhập Demo     : POST /api/v1/auth/reviewer-login`,
    );
    console.log(
      `[nghe-ke-demo]   email            : ${seedResult.reviewer.email}`,
    );
    console.log(
      `[nghe-ke-demo]   code             : ${reviewCodeDisplay}`,
    );
    console.log(
      `[nghe-ke-demo]   tài khoản        : ${seedResult.reviewer.displayName} (@${seedResult.reviewer.username}) · ${seedResult.reviewer.domLuaBalance} Đốm Lửa`,
    );
    console.log("====================================================================");

    return {
      app,
      port,
      seedResult,
      close: closeAll,
    };
  } catch (err) {
    await closeAll();
    throw err;
  }
}

function isDirectEntryInvocation(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const normalizedEntry = resolve(entry);
  const normalizedSelf = resolve(fileURLToPath(import.meta.url));
  if (process.platform === "win32") {
    return normalizedEntry.toLowerCase() === normalizedSelf.toLowerCase();
  }
  return normalizedEntry === normalizedSelf;
}

if (isDirectEntryInvocation()) {
  let activeServer: RunningDemoServer | null = null;
  let shuttingDown = false;

  const handleShutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[nghe-ke-demo] Nhận tín hiệu ${signal}, đang tắt máy chủ và đóng PGlite...`);
    const cleanup = activeServer ? activeServer.close() : Promise.resolve();
    void cleanup
      .then(() => {
        console.log("[nghe-ke-demo] Đã đóng gọn máy chủ Demo.");
        process.exit(0);
      })
      .catch((err) => {
        console.error("[nghe-ke-demo] Lỗi khi đóng máy chủ Demo:", err);
        process.exit(1);
      });
  };

  process.once("SIGINT", () => handleShutdown("SIGINT"));
  process.once("SIGTERM", () => handleShutdown("SIGTERM"));

  void startDemoServer()
    .then((server) => {
      activeServer = server;
    })
    .catch((err) => {
      console.error("[nghe-ke-demo] Không thể khởi chạy máy chủ Demo:", err);
      process.exit(1);
    });
}
