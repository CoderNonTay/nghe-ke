import { readFile, statfs } from "node:fs/promises";
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

export const OPS_ALERT_CHANNEL_TOKEN = Symbol("OPS_ALERT_CHANNEL_TOKEN");
export const HTTP_ERROR_METRICS_PROVIDER_TOKEN = Symbol("HTTP_ERROR_METRICS_PROVIDER_TOKEN");
export const BACKUP_TIMESTAMP_READER_TOKEN = Symbol("BACKUP_TIMESTAMP_READER_TOKEN");
export const DISK_USAGE_PROVIDER_TOKEN = Symbol("DISK_USAGE_PROVIDER_TOKEN");

export const OPS_ALERT_INTERVAL_MS = 15 * 60 * 1000;

function isTestRuntime(): boolean {
  return process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
}

function isHealthCheckPath(rawPath?: string): boolean {
  if (!rawPath) return false;
  const cleanPath = (rawPath.split("?")[0] ?? "").replace(/\/+$/, "") || "/";
  return cleanPath === "/health" || cleanPath === "/api/v1/health";
}

export const OPS_ALERT_THRESHOLDS = {
  MODERATION_WAIT_HOURS: 12,
  URGENT_REPORT_WAIT_MINUTES: 30,
  HTTP_5XX_WINDOW_MINUTES: 5,
  HTTP_5XX_MAX_RATE: 0.02,
  BACKUP_MAX_AGE_HOURS: 26,
  DISK_MAX_USED_PERCENT: 80,
  COOLDOWN_MINUTES: 60,
} as const;

export type OpsAlertCode =
  | "MODERATION_QUEUE_STALE"
  | "URGENT_REPORT_STALE"
  | "HTTP_5XX_RATE_HIGH"
  | "BACKUP_STALE"
  | "DISK_USAGE_HIGH";

export interface OpsAlertEvent {
  code: OpsAlertCode;
  severity: "WARNING" | "CRITICAL";
  metricValue: number;
  threshold: number;
  occurredAt: string;
  /** Chỉ gồm mã sự kiện và số đếm/ngưỡng — tuyệt đối không chứa PII. */
  message: string;
}

export interface OpsAlertChannel {
  send(alert: OpsAlertEvent): Promise<void>;
}

export interface HttpErrorWindowStats {
  totalRequests: number;
  error5xxCount: number;
}

export interface HttpErrorMetricsProvider {
  getLast5MinutesStats(now: Date): Promise<HttpErrorWindowStats> | HttpErrorWindowStats;
}

export interface BackupTimestampReader {
  isEnabled(): boolean;
  readLastSuccessEpochSeconds(): Promise<number | null>;
}

export interface DiskUsageStats {
  usedPercent: number;
}

export interface DiskUsageProvider {
  getDiskUsage(): Promise<DiskUsageStats | null>;
}

export interface OpsAlertCheckResult {
  checkedAt: string;
  triggered: OpsAlertCode[];
  sent: OpsAlertEvent[];
  suppressed: OpsAlertCode[];
}

const HTTP_METRICS_RING_SLOTS = OPS_ALERT_THRESHOLDS.HTTP_5XX_WINDOW_MINUTES * 60;

/**
 * Bộ đếm HTTP 5xx trong cửa sổ trượt 5 phút bằng ring buffer 300 ô 1-giây O(1) (TECH-P1-04).
 * Bộ nhớ cố định (~4,8 KB), bỏ qua `/health`, chỉ lưu đếm tổng và đếm 5xx, tuyệt đối không PII.
 */
export class InMemoryHttpErrorMetricsTracker implements HttpErrorMetricsProvider {
  private readonly slotEpochSec = new Float64Array(HTTP_METRICS_RING_SLOTS).fill(-1);
  private readonly slotTotal = new Uint32Array(HTTP_METRICS_RING_SLOTS);
  private readonly slot5xx = new Uint32Array(HTTP_METRICS_RING_SLOTS);

  recordResponse(statusCode: number, now: Date = new Date(), path?: string): void {
    if (isHealthCheckPath(path)) return;
    const epochSec = Math.floor(now.getTime() / 1000);
    const idx = ((epochSec % HTTP_METRICS_RING_SLOTS) + HTTP_METRICS_RING_SLOTS) % HTTP_METRICS_RING_SLOTS;
    if (this.slotEpochSec[idx] !== epochSec) {
      this.slotEpochSec[idx] = epochSec;
      this.slotTotal[idx] = 0;
      this.slot5xx[idx] = 0;
    }
    this.slotTotal[idx] = (this.slotTotal[idx] ?? 0) + 1;
    if (statusCode >= 500) {
      this.slot5xx[idx] = (this.slot5xx[idx] ?? 0) + 1;
    }
  }

  getLast5MinutesStats(now: Date): HttpErrorWindowStats {
    const nowSec = Math.floor(now.getTime() / 1000);
    const minSec = nowSec - HTTP_METRICS_RING_SLOTS + 1;
    let totalRequests = 0;
    let error5xxCount = 0;
    for (let i = 0; i < HTTP_METRICS_RING_SLOTS; i += 1) {
      const slotSec = this.slotEpochSec[i] ?? -1;
      if (slotSec >= minSec && slotSec <= nowSec) {
        totalRequests += this.slotTotal[i] ?? 0;
        error5xxCount += this.slot5xx[i] ?? 0;
      }
    }
    return {
      totalRequests,
      error5xxCount,
    };
  }
}

/**
 * Đọc tệp dấu thời gian sao lưu đêm (`/backup-status/last_success` do `backup.sh` ghi `date -u +%s`).
 */
export class FileBackupTimestampReader implements BackupTimestampReader {
  private readonly filePath: string;
  private readonly enabled: boolean;

  constructor(
    filePath: string = process.env.OPS_BACKUP_STATUS_PATH?.trim() || "/backup-status/last_success",
    enabled: boolean = process.env.OPS_BACKUP_CHECK_ENABLED === "true",
  ) {
    this.filePath = filePath;
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async readLastSuccessEpochSeconds(): Promise<number | null> {
    try {
      const raw = (await readFile(this.filePath, "utf8")).trim();
      if (!raw) return null;
      if (/^\d+$/.test(raw)) {
        const epoch = Number(raw);
        return Number.isSafeInteger(epoch) && epoch > 0 ? epoch : null;
      }
      const parsedMs = Date.parse(raw);
      return Number.isFinite(parsedMs) ? Math.floor(parsedMs / 1000) : null;
    } catch {
      return null;
    }
  }
}

/**
 * Đọc phần trăm dung lượng đĩa đang dùng qua `fs.statfs` chuẩn của Node 22.
 */
export class StatfsDiskUsageProvider implements DiskUsageProvider {
  private readonly targetPath: string;

  constructor(targetPath: string = process.env.OPS_DISK_CHECK_PATH?.trim() || "/") {
    this.targetPath = targetPath;
  }

  async getDiskUsage(): Promise<DiskUsageStats | null> {
    try {
      const stats = await statfs(this.targetPath);
      if (!stats.blocks || stats.blocks <= 0) return null;
      const usedBlocks = stats.blocks - stats.bavail;
      const usedPercent = Math.round((usedBlocks / stats.blocks) * 10_000) / 100;
      return { usedPercent: Math.max(0, Math.min(100, usedPercent)) };
    } catch {
      return null;
    }
  }
}

export class DefaultOpsAlertChannel implements OpsAlertChannel {
  private readonly logger = new Logger(DefaultOpsAlertChannel.name);

  async send(alert: OpsAlertEvent): Promise<void> {
    const botToken = process.env.OPS_ALERT_TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.OPS_ALERT_TELEGRAM_CHAT_ID?.trim();
    if (botToken && chatId) {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: alert.message,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        const msg = `Gửi cảnh báo Telegram thất bại HTTP ${res.status} cho ${alert.code}`;
        this.logger.warn(msg);
        throw new Error(msg);
      }
      return;
    }
    this.logger.warn(alert.message);
  }
}

/**
 * Tác vụ giám sát & cảnh báo vận hành chạy định kỳ mỗi 15 phút (docs/15 S6-05 & docs/16 mục 3.8).
 * - Kiểm tra đủ 4 ngưỡng: hàng duyệt > 12h / báo cáo khẩn > 30p, HTTP 5xx > 2%, sao lưu > 26h, đĩa > 80%.
 * - Chống dội tin: mỗi mã cảnh báo chỉ gửi lại sau 60 phút nếu tình trạng chưa hết.
 * - Nội dung cảnh báo CHỈ chứa mã sự kiện và số đếm/ngưỡng — tuyệt đối không chứa PII.
 */
@Injectable()
export class OpsAlertJob implements OnModuleInit, OnModuleDestroy {
  private readonly clock: Clock;
  private readonly alertChannel: OpsAlertChannel;
  private readonly httpMetrics: HttpErrorMetricsProvider;
  private readonly backupReader: BackupTimestampReader;
  private readonly diskProvider: DiskUsageProvider;
  private readonly lastSentAtMs = new Map<OpsAlertCode, number>();
  private readonly logger = new Logger(OpsAlertJob.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight = false;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(OPS_ALERT_CHANNEL_TOKEN) alertChannel?: OpsAlertChannel,
    @Optional() @Inject(HTTP_ERROR_METRICS_PROVIDER_TOKEN) httpMetrics?: HttpErrorMetricsProvider,
    @Optional() @Inject(BACKUP_TIMESTAMP_READER_TOKEN) backupReader?: BackupTimestampReader,
    @Optional() @Inject(DISK_USAGE_PROVIDER_TOKEN) diskProvider?: DiskUsageProvider,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
    this.alertChannel = alertChannel ?? new DefaultOpsAlertChannel();
    this.httpMetrics = httpMetrics ?? new InMemoryHttpErrorMetricsTracker();
    this.backupReader = backupReader ?? new FileBackupTimestampReader();
    this.diskProvider = diskProvider ?? new StatfsDiskUsageProvider();
  }

  onModuleInit(): void {
    if (isTestRuntime()) return;
    this.startScheduler();
  }

  onModuleDestroy(): void {
    this.stopScheduler();
  }

  startScheduler(intervalMs: number = OPS_ALERT_INTERVAL_MS): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.runScheduledCheck().catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Tác vụ OpsAlertJob định kỳ gặp lỗi: ${msg}`);
      });
    }, intervalMs);
    this.timer.unref?.();
  }

  stopScheduler(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  isSchedulerRunning(): boolean {
    return this.timer !== null;
  }

  async runScheduledCheck(overrideNow?: Date): Promise<OpsAlertCheckResult | null> {
    if (this.inFlight) return null;
    this.inFlight = true;
    try {
      return await this.runCheck(overrideNow);
    } finally {
      this.inFlight = false;
    }
  }

  async runCheck(overrideNow?: Date): Promise<OpsAlertCheckResult> {
    const now = overrideNow ?? this.clock.now();
    const nowIso = now.toISOString();
    const nowMs = now.getTime();
    const candidates: OpsAlertEvent[] = [];

    // Ngưỡng 1a: Bài kiểm duyệt đang mở quá 12 giờ (CHỈ truy vấn count(*), không đọc PII)
    const staleModRes = await this.db.query<{ stale_count: number }>(
      `SELECT count(*)::int AS stale_count
         FROM moderation_jobs
        WHERE job_status IN ('QUEUED', 'LEASED', 'SCORED')
          AND created_at < $1::timestamptz - make_interval(hours => $2::int)`,
      [nowIso, OPS_ALERT_THRESHOLDS.MODERATION_WAIT_HOURS],
    );
    const staleModCount = Number(staleModRes.rows[0]?.stale_count ?? 0);
    if (staleModCount > 0) {
      candidates.push({
        code: "MODERATION_QUEUE_STALE",
        severity: "WARNING",
        metricValue: staleModCount,
        threshold: OPS_ALERT_THRESHOLDS.MODERATION_WAIT_HOURS,
        occurredAt: nowIso,
        message: `[OPS_ALERT] code=MODERATION_QUEUE_STALE count=${staleModCount} threshold_hours=${OPS_ALERT_THRESHOLDS.MODERATION_WAIT_HOURS}`,
      });
    }

    // Ngưỡng 1b: Báo cáo khẩn ABOUT_ME_OR_MY_PLACE trên STORY đang OPEN quá 30 phút (CHỈ truy vấn count(*))
    const staleUrgentRes = await this.db.query<{ stale_count: number }>(
      `SELECT count(*)::int AS stale_count
         FROM reports
        WHERE status = 'OPEN'
          AND target_type = 'STORY'
          AND reason_code = 'ABOUT_ME_OR_MY_PLACE'
          AND created_at < $1::timestamptz - make_interval(mins => $2::int)`,
      [nowIso, OPS_ALERT_THRESHOLDS.URGENT_REPORT_WAIT_MINUTES],
    );
    const staleUrgentCount = Number(staleUrgentRes.rows[0]?.stale_count ?? 0);
    if (staleUrgentCount > 0) {
      candidates.push({
        code: "URGENT_REPORT_STALE",
        severity: "CRITICAL",
        metricValue: staleUrgentCount,
        threshold: OPS_ALERT_THRESHOLDS.URGENT_REPORT_WAIT_MINUTES,
        occurredAt: nowIso,
        message: `[OPS_ALERT] code=URGENT_REPORT_STALE count=${staleUrgentCount} threshold_minutes=${OPS_ALERT_THRESHOLDS.URGENT_REPORT_WAIT_MINUTES}`,
      });
    }

    // Ngưỡng 2: Tỷ lệ HTTP 5xx trong 5 phút qua > 2%
    const httpStats = await this.httpMetrics.getLast5MinutesStats(now);
    if (httpStats.totalRequests > 0) {
      const errorRate = httpStats.error5xxCount / httpStats.totalRequests;
      if (errorRate > OPS_ALERT_THRESHOLDS.HTTP_5XX_MAX_RATE) {
        const ratePct = Math.round(errorRate * 10_000) / 100;
        candidates.push({
          code: "HTTP_5XX_RATE_HIGH",
          severity: "CRITICAL",
          metricValue: ratePct,
          threshold: OPS_ALERT_THRESHOLDS.HTTP_5XX_MAX_RATE * 100,
          occurredAt: nowIso,
          message: `[OPS_ALERT] code=HTTP_5XX_RATE_HIGH error_5xx=${httpStats.error5xxCount} total=${httpStats.totalRequests} rate_pct=${ratePct} threshold_pct=2`,
        });
      }
    }

    // Ngưỡng 3: Tệp dấu thời gian sao lưu cũ hơn 26 giờ (hoặc thiếu khi bật kiểm tra)
    if (this.backupReader.isEnabled()) {
      const lastSuccessSec = await this.backupReader.readLastSuccessEpochSeconds();
      if (lastSuccessSec === null) {
        candidates.push({
          code: "BACKUP_STALE",
          severity: "CRITICAL",
          metricValue: -1,
          threshold: OPS_ALERT_THRESHOLDS.BACKUP_MAX_AGE_HOURS,
          occurredAt: nowIso,
          message: `[OPS_ALERT] code=BACKUP_STALE missing=1 threshold_hours=${OPS_ALERT_THRESHOLDS.BACKUP_MAX_AGE_HOURS}`,
        });
      } else {
        const ageHours = (nowMs / 1000 - lastSuccessSec) / 3600;
        if (ageHours > OPS_ALERT_THRESHOLDS.BACKUP_MAX_AGE_HOURS) {
          const roundedAgeHours = Math.round(ageHours * 100) / 100;
          candidates.push({
            code: "BACKUP_STALE",
            severity: "CRITICAL",
            metricValue: roundedAgeHours,
            threshold: OPS_ALERT_THRESHOLDS.BACKUP_MAX_AGE_HOURS,
            occurredAt: nowIso,
            message: `[OPS_ALERT] code=BACKUP_STALE age_hours=${roundedAgeHours} threshold_hours=${OPS_ALERT_THRESHOLDS.BACKUP_MAX_AGE_HOURS}`,
          });
        }
      }
    }

    // Ngưỡng 4: Tỷ lệ dung lượng đĩa đầy > 80%
    const diskStats = await this.diskProvider.getDiskUsage();
    if (diskStats && diskStats.usedPercent > OPS_ALERT_THRESHOLDS.DISK_MAX_USED_PERCENT) {
      const roundedPct = Math.round(diskStats.usedPercent * 100) / 100;
      candidates.push({
        code: "DISK_USAGE_HIGH",
        severity: "CRITICAL",
        metricValue: roundedPct,
        threshold: OPS_ALERT_THRESHOLDS.DISK_MAX_USED_PERCENT,
        occurredAt: nowIso,
        message: `[OPS_ALERT] code=DISK_USAGE_HIGH used_pct=${roundedPct} threshold_pct=${OPS_ALERT_THRESHOLDS.DISK_MAX_USED_PERCENT}`,
      });
    }

    const cooldownMs = OPS_ALERT_THRESHOLDS.COOLDOWN_MINUTES * 60 * 1000;
    const triggered: OpsAlertCode[] = [];
    const sent: OpsAlertEvent[] = [];
    const suppressed: OpsAlertCode[] = [];

    for (const alert of candidates) {
      triggered.push(alert.code);
      const prevSentMs = this.lastSentAtMs.get(alert.code);
      if (prevSentMs !== undefined && nowMs - prevSentMs < cooldownMs) {
        suppressed.push(alert.code);
        continue;
      }
      try {
        await this.alertChannel.send(alert);
        this.lastSentAtMs.set(alert.code, nowMs);
        sent.push(alert);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Gửi cảnh báo ${alert.code} thất bại (không kích hoạt cooldown): ${msg}`);
      }
    }

    return {
      checkedAt: nowIso,
      triggered,
      sent,
      suppressed,
    };
  }
}
