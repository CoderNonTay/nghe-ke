import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  type AdminMetricsResponse,
  AdminMetricsResponseSchema,
  ALLOWED_ANALYTICS_EVENT_SET,
  AnalyticsBatchBodySchema,
  type AnalyticsBatchResponse,
  AnalyticsBatchResponseSchema,
  sanitizeAnalyticsProps,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

const REVIEWER_USERNAME = "app_reviewer";
const OCCURRED_AT_MAX_PAST_MS = 7 * 24 * 60 * 60 * 1000;
const OCCURRED_AT_MAX_FUTURE_MS = 5 * 60 * 1000;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function resolveEventCreatedAt(occurredAt: string | undefined, now: Date): string {
  const nowIso = now.toISOString();
  if (!occurredAt) return nowIso;
  const parsedMs = Date.parse(occurredAt);
  if (!Number.isFinite(parsedMs)) return nowIso;
  const nowMs = now.getTime();
  if (
    parsedMs < nowMs - OCCURRED_AT_MAX_PAST_MS ||
    parsedMs > nowMs + OCCURRED_AT_MAX_FUTURE_MS
  ) {
    return nowIso;
  }
  return new Date(parsedMs).toISOString();
}

/**
 * Dịch vụ đo lường nội bộ & tổng hợp chỉ số quản trị (docs/15 S6-04).
 * - Không gửi dữ liệu hành vi ra bên thứ ba.
 * - Mọi sự kiện được làm sạch qua `sanitizeAnalyticsProps` trước khi ghi xuống `analytics_events`.
 * - Mọi chỉ số Admin đều loại trừ tài khoản thẩm định Store (`username = 'app_reviewer'`).
 */
@Injectable()
export class AnalyticsService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async ingestBatch(params: {
    userId: string | null;
    rawBody: unknown;
  }): Promise<AnalyticsBatchResponse> {
    const parsed = AnalyticsBatchBodySchema.parse(params.rawBody);
    const now = this.clock.now();

    const rowsToInsert: Array<{
      userId: string | null;
      anonId: string | null;
      eventName: string;
      propsJson: string;
      createdAt: string;
    }> = [];
    let ignored = 0;

    for (const item of parsed.events) {
      if (!ALLOWED_ANALYTICS_EVENT_SET.has(item.event_name)) {
        ignored += 1;
        continue;
      }

      const sanitizedProps = sanitizeAnalyticsProps(item.props);
      rowsToInsert.push({
        userId: params.userId,
        anonId: item.anon_id ?? parsed.anon_id ?? null,
        eventName: item.event_name,
        propsJson: JSON.stringify(sanitizedProps),
        createdAt: resolveEventCreatedAt(item.occurred_at, now),
      });
    }

    if (rowsToInsert.length > 0) {
      const valuesSql: string[] = [];
      const queryParams: unknown[] = [];

      for (const row of rowsToInsert) {
        const base = queryParams.length;
        valuesSql.push(
          `($${base + 1}::uuid, $${base + 2}::varchar, $${base + 3}::varchar, $${base + 4}::jsonb, $${base + 5}::timestamptz)`,
        );
        queryParams.push(row.userId, row.anonId, row.eventName, row.propsJson, row.createdAt);
      }

      await this.db.query(
        `INSERT INTO analytics_events (user_id, anon_id, event_name, props, created_at)
         VALUES ${valuesSql.join(", ")}`,
        queryParams,
      );
    }

    return AnalyticsBatchResponseSchema.parse({
      accepted: rowsToInsert.length,
      ignored,
    });
  }

  async getAdminMetrics(): Promise<AdminMetricsResponse> {
    const now = this.clock.now();
    const nowIso = now.toISOString();

    const [
      weeklyReadsRes,
      activeUsersRes,
      unlocksRes,
      locationConsentRes,
      moderationRes,
      urgentReportsRes,
    ] = await Promise.all([
      // 1. Sao Bắc Đẩu: số lượt đọc trọn vẹn trong 7 ngày gần nhất (loại trừ app_reviewer)
      this.db.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt
           FROM reading_progress rp
           JOIN users u ON u.id = rp.user_id
          WHERE rp.completed_at IS NOT NULL
            AND rp.completed_at >= $1::timestamptz - interval '7 days'
            AND rp.completed_at <= $1::timestamptz
            AND u.username <> $2`,
        [nowIso, REVIEWER_USERNAME],
      ),

      // 2. DAU (24h) & MAU (30 ngày) hợp nhất từ analytics_events, story_unlocks, reading_progress
      this.db.query<{ dau: number; mau: number }>(
        `WITH excluded_users AS (
           SELECT id FROM users WHERE username = $2
         ),
         activity_30d AS (
           SELECT CASE
                    WHEN ae.user_id IS NOT NULL THEN 'u:' || ae.user_id::text
                    ELSE 'a:' || ae.anon_id
                  END AS actor_key,
                  ae.created_at AS active_at
             FROM analytics_events ae
            WHERE ae.created_at >= $1::timestamptz - interval '30 days'
              AND ae.created_at <= $1::timestamptz
              AND (ae.user_id IS NOT NULL OR ae.anon_id IS NOT NULL)
              AND (ae.user_id IS NULL OR ae.user_id NOT IN (SELECT id FROM excluded_users))
           UNION ALL
           SELECT 'u:' || su.user_id::text AS actor_key,
                  su.unlocked_at AS active_at
             FROM story_unlocks su
            WHERE su.unlocked_at >= $1::timestamptz - interval '30 days'
              AND su.unlocked_at <= $1::timestamptz
              AND su.user_id NOT IN (SELECT id FROM excluded_users)
           UNION ALL
           SELECT 'u:' || rp.user_id::text AS actor_key,
                  GREATEST(rp.updated_at, COALESCE(rp.completed_at, rp.updated_at)) AS active_at
             FROM reading_progress rp
            WHERE GREATEST(rp.updated_at, COALESCE(rp.completed_at, rp.updated_at)) >= $1::timestamptz - interval '30 days'
              AND GREATEST(rp.updated_at, COALESCE(rp.completed_at, rp.updated_at)) <= $1::timestamptz
              AND rp.user_id NOT IN (SELECT id FROM excluded_users)
         )
         SELECT count(DISTINCT actor_key) FILTER (WHERE active_at >= $1::timestamptz - interval '24 hours')::int AS dau,
                count(DISTINCT actor_key)::int AS mau
           FROM activity_30d`,
        [nowIso, REVIEWER_USERNAME],
      ),

      // 3. Tổng mở khóa 7 ngày & tỷ lệ mở khóa thực địa (GPS_DIRECT + WALK_BY_POCKET)
      this.db.query<{ total_unlocks: number; field_unlocks: number }>(
        `SELECT count(*)::int AS total_unlocks,
                count(*) FILTER (WHERE su.unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET'))::int AS field_unlocks
           FROM story_unlocks su
           JOIN users u ON u.id = su.user_id
          WHERE su.unlocked_at >= $1::timestamptz - interval '7 days'
            AND su.unlocked_at <= $1::timestamptz
            AND u.username <> $2`,
        [nowIso, REVIEWER_USERNAME],
      ),

      // 4. Tỷ lệ đồng ý LOCATION theo bản ghi gần nhất của mỗi người dùng
      this.db.query<{ total_users: number; granted_users: number }>(
        `WITH latest_location_consents AS (
           SELECT DISTINCT ON (uc.user_id)
                  uc.user_id,
                  uc.granted
             FROM user_consents uc
             JOIN users u ON u.id = uc.user_id
            WHERE uc.consent_type = 'LOCATION'
              AND u.username <> $1
              AND u.status <> 'DELETED'
            ORDER BY uc.user_id, uc.created_at DESC, uc.id DESC
         )
         SELECT count(*)::int AS total_users,
                count(*) FILTER (WHERE granted)::int AS granted_users
           FROM latest_location_consents`,
        [REVIEWER_USERNAME],
      ),

      // 5. Số bài kiểm duyệt đang mở & thời gian chờ duyệt trung vị (phút)
      this.db.query<{ pending_count: number; median_wait_minutes: number }>(
        `SELECT count(*)::int AS pending_count,
                COALESCE(
                  percentile_cont(0.5) WITHIN GROUP (
                    ORDER BY GREATEST(0, EXTRACT(EPOCH FROM ($1::timestamptz - mj.created_at)) / 60.0)
                  ),
                  0
                )::double precision AS median_wait_minutes
           FROM moderation_jobs mj
           JOIN stories s ON s.id = mj.story_id
           JOIN users u ON u.id = s.author_id
          WHERE mj.job_status IN ('QUEUED', 'LEASED', 'SCORED')
            AND u.username <> $2`,
        [nowIso, REVIEWER_USERNAME],
      ),

      // 6. Số báo cáo khẩn đang mở (chỉ tính STORY + ABOUT_ME_OR_MY_PLACE)
      this.db.query<{ urgent_count: number }>(
        `SELECT count(*)::int AS urgent_count
           FROM reports r
           JOIN users u ON u.id = r.reporter_id
          WHERE r.status = 'OPEN'
            AND r.target_type = 'STORY'
            AND r.reason_code = 'ABOUT_ME_OR_MY_PLACE'
            AND u.username <> $1`,
        [REVIEWER_USERNAME],
      ),
    ]);

    const totalUnlocks7d = Number(unlocksRes.rows[0]?.total_unlocks ?? 0);
    const fieldUnlocks7d = Number(unlocksRes.rows[0]?.field_unlocks ?? 0);
    const fieldUnlockRatio7d =
      totalUnlocks7d > 0 ? roundTo(fieldUnlocks7d / totalUnlocks7d, 4) : 0;

    const totalConsentUsers = Number(locationConsentRes.rows[0]?.total_users ?? 0);
    const grantedConsentUsers = Number(locationConsentRes.rows[0]?.granted_users ?? 0);
    const locationConsentRate =
      totalConsentUsers > 0 ? roundTo(grantedConsentUsers / totalConsentUsers, 4) : 0;

    const medianModerationWaitMinutes = roundTo(
      Math.max(0, Number(moderationRes.rows[0]?.median_wait_minutes ?? 0)),
      2,
    );

    return AdminMetricsResponseSchema.parse({
      weekly_completed_reads: Number(weeklyReadsRes.rows[0]?.cnt ?? 0),
      dau: Number(activeUsersRes.rows[0]?.dau ?? 0),
      mau: Number(activeUsersRes.rows[0]?.mau ?? 0),
      total_unlocks_7d: totalUnlocks7d,
      field_unlock_ratio_7d: fieldUnlockRatio7d,
      location_consent_rate: locationConsentRate,
      pending_moderation_count: Number(moderationRes.rows[0]?.pending_count ?? 0),
      median_moderation_wait_minutes: medianModerationWaitMinutes,
      open_urgent_reports_count: Number(urgentReportsRes.rows[0]?.urgent_count ?? 0),
      generated_at: nowIso,
    });
  }
}
