import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { initSentry } from "./common/sentry/sentry.init.js";
import { UnifiedErrorFilter } from "./common/unified-error.filter.js";
import {
  HTTP_ERROR_METRICS_PROVIDER_TOKEN,
  type InMemoryHttpErrorMetricsTracker,
} from "./modules/health/ops-alert.job.js";

const LOCAL_DEV_CORS_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];

interface RawRequestShape {
  originalUrl?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface RawResponseShape {
  statusCode: number;
  on: (event: string, listener: () => void) => void;
}

function isLocalDevOrTestEnv(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test" ||
    process.env.VITEST === "true"
  );
}

/**
 * Fail-closed theo allowlist môi trường:
 * - Chặn mọi giá trị `*` hoặc `null` trong `CORS_ALLOWED_ORIGINS`.
 * - Khi thiếu biến môi trường: chỉ mở danh sách localhost cụ thể ở `development`/`test`,
 *   tuyệt đối không dùng `origin: true` kèm `credentials: true` trên staging/production.
 */
function parseAllowedCorsOrigins(): string[] | false {
  const raw = process.env.CORS_ALLOWED_ORIGINS?.trim();
  if (!raw) {
    return isLocalDevOrTestEnv() ? LOCAL_DEV_CORS_ORIGINS : false;
  }
  const origins = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || item === "*" || item.toLowerCase() === "null") return false;
      try {
        const parsed = new URL(item);
        return parsed.protocol === "https:" || (isLocalDevOrTestEnv() && parsed.protocol === "http:");
      } catch {
        return false;
      }
    });
  return origins.length > 0 ? origins : false;
}

function parsePort(raw: string | undefined): number {
  const trimmed = raw?.trim();
  if (!trimmed) return 4000;
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Biến PORT không hợp lệ: "${trimmed}".`);
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Biến PORT phải nằm trong [1, 65535], nhận được: ${parsed}.`);
  }
  return parsed;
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

async function bootstrap() {
  initSentry();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  // Đứng sau Caddy (docs/15 S1-01): mặc định tin cậy 1 tầng proxy, cấu hình được qua TRUST_PROXY.
  app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY));
  app.disable("x-powered-by");
  app.setGlobalPrefix("api/v1");

  // Tách /api/v1/media/* khỏi global json/urlencoded parser 256 KB để MediaUploadController tự đọc luồng
  // an toàn tối đa 2 MB SAU khi đã xác thực JWT và kiểm tra rate-limit (chống DoS pre-auth & lỗi 413).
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
    origin: parseAllowedCorsOrigins(),
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "Range", "Idempotency-Key"],
    exposedHeaders: ["Content-Range", "Accept-Ranges", "Content-Length"],
  });

  // Nối bộ đếm tỷ lệ lỗi HTTP 5xx (cửa sổ 5 phút) vào OpsAlertJob (S6-05), bỏ qua /health, không lưu PII.
  const metricsTracker = app.get<InMemoryHttpErrorMetricsTracker>(HTTP_ERROR_METRICS_PROVIDER_TOKEN, {
    strict: false,
  });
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

  const port = parsePort(process.env.PORT);
  const host = process.env.HOST?.trim() || (isLocalDevOrTestEnv() ? "0.0.0.0" : undefined);
  if (host) {
    await app.listen(port, host);
  } else {
    await app.listen(port);
  }
  console.log(
    `[nghe-ke-api] Đang lắng nghe tại http://${host ?? "localhost"}:${port}/api/v1/health`,
  );
}

void bootstrap();
