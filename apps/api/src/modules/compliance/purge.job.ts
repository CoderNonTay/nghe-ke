import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK, vnDateOf } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

const SECURITY_LOG_BATCH_LIMIT = 5000;
const REFRESH_TOKEN_PURGE_GRACE_DAYS = 7;

export const PURGE_POLL_INTERVAL_MS = 60_000;
export const PURGE_SCHEDULE_HOUR_VN = 3;
export const PURGE_SCHEDULE_MINUTE_VN = 15;

const VN_TIME_PARTS_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_RULES.TIMEZONE_VN,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function getVnHourMinute(date: Date): { hour: number; minute: number } {
  let hour = 0;
  let minute = 0;
  for (const part of VN_TIME_PARTS_FMT.formatToParts(date)) {
    if (part.type === "hour") hour = Number(part.value);
    else if (part.type === "minute") minute = Number(part.value);
  }
  return { hour, minute };
}

function isTestRuntime(): boolean {
  return process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
}

export interface PurgeStats {
  userLastCheckinsDeleted: number;
  editorTelemetryCleared: number;
  complianceArchivesDeleted: number;
  complianceSecurityLogsDeleted: number;
  removedStoryLocationsDeleted: number;
  deletedUserConsentsDeleted: number;
  refreshTokensDeleted: number;
  errors: string[];
}

/**
 * Tác vụ dọn dữ liệu định kỳ hằng đêm thực thi chính sách "Thu ít, Giữ ngắn" (docs/15 S6-03 & TECH-P0-01).
 * Lập lịch kiểm tra mỗi phút theo giờ `Asia/Ho_Chi_Minh`, chạy đúng 1 lần/ngày trong khung 03:15–03:59 VN.
 * Tệp này được cấp phép trong `tools/check-restricted-tables.mjs` để xóa `editor_telemetry`
 * quá 180 ngày và xóa dòng `story_locations_private` của truyện đã gỡ quá 24 tháng.
 */
@Injectable()
export class PurgeJob implements OnModuleInit, OnModuleDestroy {
  private readonly clock: Clock;
  private readonly logger = new Logger(PurgeJob.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight = false;
  private lastRunVnDate: string | null = null;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  onModuleInit(): void {
    if (isTestRuntime()) return;
    this.startScheduler();
  }

  onModuleDestroy(): void {
    this.stopScheduler();
  }

  startScheduler(intervalMs: number = PURGE_POLL_INTERVAL_MS): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.runScheduledTick().catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Tác vụ PurgeJob định kỳ gặp lỗi: ${msg}`);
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

  /**
   * Kiểm tra khung giờ 03:15 `Asia/Ho_Chi_Minh` (chạy tối đa 1 lần/ngày VN) kèm khóa `inFlight` chống chồng lấn.
   */
  async runScheduledTick(overrideNow?: Date): Promise<PurgeStats | null> {
    if (this.inFlight) return null;

    const now = overrideNow ?? this.clock.now();
    const { hour, minute } = getVnHourMinute(now);
    if (hour !== PURGE_SCHEDULE_HOUR_VN || minute < PURGE_SCHEDULE_MINUTE_VN) {
      return null;
    }

    const vnDate = vnDateOf(now);
    if (this.lastRunVnDate === vnDate) {
      return null;
    }

    this.inFlight = true;
    try {
      const stats = await this.runPurge(now);
      this.lastRunVnDate = vnDate;
      return stats;
    } finally {
      this.inFlight = false;
    }
  }

  async runPurge(now?: Date): Promise<PurgeStats> {
    const nowIso = (now ?? this.clock.now()).toISOString();
    const errors: string[] = [];

    const runStep = async (stepName: string, fn: () => Promise<number>): Promise<number> => {
      try {
        return await fn();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`${stepName}: ${message}`);
        return 0;
      }
    };

    // 1. Xóa lần quét GPS gần nhất quá 30 ngày
    const userLastCheckinsDeleted = await runStep("user_last_checkins", async () => {
      const checkinsRes = await this.db.query<{ n: number }>(
        `WITH deleted AS (
           DELETE FROM user_last_checkins
            WHERE last_checked_at < $1::timestamptz - make_interval(days => $2::int)
           RETURNING 1
         )
         SELECT count(*)::int AS n FROM deleted`,
        [nowIso, BUSINESS_RULES.LAST_CHECKIN_RETENTION_DAYS],
      );
      return Number(checkinsRes.rows[0]?.n ?? 0);
    });

    // 2. Xóa rỗng editor_telemetry quá 180 ngày
    const editorTelemetryCleared = await runStep("editor_telemetry", async () => {
      const telemetryRes = await this.db.query<{ n: number }>(
        `WITH updated AS (
           UPDATE story_locations_private p
              SET editor_telemetry = '{}'::jsonb
             FROM stories s
            WHERE s.id = p.story_id
              AND s.created_at < $1::timestamptz - make_interval(days => $2::int)
              AND p.editor_telemetry <> '{}'::jsonb
           RETURNING 1
         )
         SELECT count(*)::int AS n FROM updated`,
        [nowIso, BUSINESS_RULES.EDITOR_TELEMETRY_RETENTION_DAYS],
      );
      return Number(telemetryRes.rows[0]?.n ?? 0);
    });

    // 3. Xóa hồ sơ đóng băng tài khoản đã hết hạn lưu trữ 24 tháng
    const complianceArchivesDeleted = await runStep("compliance_account_archives", async () => {
      const archivesRes = await this.db.query<{ n: number }>(
        `WITH deleted AS (
           DELETE FROM compliance_account_archives
            WHERE purge_after < $1::timestamptz
           RETURNING 1
         )
         SELECT count(*)::int AS n FROM deleted`,
        [nowIso],
      );
      return Number(archivesRes.rows[0]?.n ?? 0);
    });

    // 4. Xóa nhật ký an ninh tuân thủ theo lô 5.000 dòng để tránh giữ khóa lâu
    let complianceSecurityLogsDeleted = 0;
    try {
      while (true) {
        const batchRes = await this.db.query<{ n: number }>(
          `WITH deleted AS (
             DELETE FROM compliance_security_logs
              WHERE id IN (
                SELECT id
                  FROM compliance_security_logs
                 WHERE purge_after < $1::timestamptz
                 ORDER BY id
                 LIMIT $2::int
              )
             RETURNING 1
           )
           SELECT count(*)::int AS n FROM deleted`,
          [nowIso, SECURITY_LOG_BATCH_LIMIT],
        );
        const batchCount = Number(batchRes.rows[0]?.n ?? 0);
        complianceSecurityLogsDeleted += batchCount;
        if (batchCount < SECURITY_LOG_BATCH_LIMIT) break;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`compliance_security_logs: ${message}`);
    }

    // 5. Xóa tọa độ gốc của truyện REMOVED quá 24 tháng
    const removedStoryLocationsDeleted = await runStep("removed_story_locations", async () => {
      const removedLocationsRes = await this.db.query<{ n: number }>(
        `WITH deleted AS (
           DELETE FROM story_locations_private p
            USING stories s
            WHERE s.id = p.story_id
              AND s.status = 'REMOVED'
              AND s.updated_at < $1::timestamptz - make_interval(months => $2::int)
           RETURNING 1
         )
         SELECT count(*)::int AS n FROM deleted`,
        [nowIso, BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS],
      );
      return Number(removedLocationsRes.rows[0]?.n ?? 0);
    });

    // 6. Xóa bằng chứng đồng ý của tài khoản đã xóa quá 24 tháng
    const deletedUserConsentsDeleted = await runStep("deleted_user_consents", async () => {
      const consentsRes = await this.db.query<{ n: number }>(
        `WITH deleted AS (
           DELETE FROM user_consents c
            USING users u
            WHERE u.id = c.user_id
              AND u.status = 'DELETED'
              AND u.deleted_at < $1::timestamptz - make_interval(months => $2::int)
           RETURNING 1
         )
         SELECT count(*)::int AS n FROM deleted`,
        [nowIso, BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS],
      );
      return Number(consentsRes.rows[0]?.n ?? 0);
    });

    // 7. Xóa refresh token đã hết hạn hoặc thu hồi quá 7 ngày
    const refreshTokensDeleted = await runStep("refresh_tokens", async () => {
      const tokensRes = await this.db.query<{ n: number }>(
        `WITH deleted AS (
           DELETE FROM refresh_tokens
            WHERE expires_at < $1::timestamptz - make_interval(days => $2::int)
               OR revoked_at < $1::timestamptz - make_interval(days => $2::int)
           RETURNING 1
         )
         SELECT count(*)::int AS n FROM deleted`,
        [nowIso, REFRESH_TOKEN_PURGE_GRACE_DAYS],
      );
      return Number(tokensRes.rows[0]?.n ?? 0);
    });

    return {
      userLastCheckinsDeleted,
      editorTelemetryCleared,
      complianceArchivesDeleted,
      complianceSecurityLogsDeleted,
      removedStoryLocationsDeleted,
      deletedUserConsentsDeleted,
      refreshTokensDeleted,
      errors,
    };
  }
}
