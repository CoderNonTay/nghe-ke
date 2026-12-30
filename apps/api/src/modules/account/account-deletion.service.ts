import { isIP } from "node:net";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { applyWalletDelta, type SqlExecutor } from "@nghe-ke/db";
import { AppError, BUSINESS_RULES, DeleteMeBodySchema } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { encryptPii } from "../../common/crypto/phone-crypto.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import {
  type RevalidateStoryTarget,
  WebRevalidateClient,
} from "../../common/web-revalidate.client.js";
import { MapRefreshScheduler } from "../geo/map-refresh.scheduler.js";

export interface DeleteAccountInput {
  userId: string;
  rawBody: unknown;
  ip?: string | null;
  userAgent?: string | null;
}

export interface DeleteAccountResult {
  ok: true;
  alreadyDeleted?: true;
}

interface LockedUserRow {
  id: string;
  username: string;
  email: string | null;
  phone_hash: string | null;
  phone_encrypted: Buffer | Uint8Array | null;
  phone_verified_at: string | Date | null;
  posting_suspended_until: string | Date | null;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
}

function sanitizeIp(ip: string | null | undefined): string | null {
  const trimmed = ip?.trim();
  if (!trimmed) return null;
  const normalized =
    trimmed.toLowerCase().startsWith("::ffff:") && isIP(trimmed.slice(7)) === 4
      ? trimmed.slice(7)
      : trimmed;
  return isIP(normalized) !== 0 ? normalized : null;
}

function sanitizeUserAgent(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  return userAgent.slice(0, 300);
}

/**
 * Xóa tài khoản hai pha hoàn chỉnh trong một giao dịch (docs/15 S1-03 & S6-03).
 * Tệp này được cấp phép trong `tools/check-restricted-tables.mjs` để dọn `story_bodies`
 * và giữ `story_locations_private` tới khi `PurgeJob` dọn sau 24 tháng.
 */
@Injectable()
export class AccountDeletionService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(MapRefreshScheduler) private readonly mapRefresh?: MapRefreshScheduler,
    @Optional() @Inject(WebRevalidateClient) private readonly webRevalidate?: WebRevalidateClient,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async deleteAccount(params: DeleteAccountInput): Promise<DeleteAccountResult> {
    const input = DeleteMeBodySchema.parse(params.rawBody);
    const nowIso = this.clock.now().toISOString();
    const cleanIp = sanitizeIp(params.ip);
    const cleanUserAgent = sanitizeUserAgent(params.userAgent);

    const outcome = await this.db.transaction<{
      result: DeleteAccountResult;
      removedStoriesCount: number;
      removedPublicTargets: RevalidateStoryTarget[];
    }>(async (tx) => {
      // 0. Khóa dòng ví trước để tránh deadlock với wallet_apply
      const walletRes = await tx.query<{ dom_lua_balance: number }>(
        `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid FOR UPDATE`,
        [params.userId],
      );
      const domLuaBalance = Number(walletRes.rows[0]?.dom_lua_balance ?? 0);

      // 1. Khóa và đọc thông tin định danh người dùng + auth_identities trước khi xóa trắng
      const userRes = await tx.query<LockedUserRow>(
        `SELECT id,
                username,
                email,
                phone_hash,
                phone_encrypted,
                phone_verified_at,
                posting_suspended_until,
                status
           FROM users
          WHERE id = $1::uuid
            FOR UPDATE`,
        [params.userId],
      );
      const user = userRes.rows[0];
      if (!user) {
        throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản.");
      }
      if (user.status === "DELETED") {
        return {
          result: { ok: true, alreadyDeleted: true },
          removedStoriesCount: 0,
          removedPublicTargets: [],
        };
      }

      if (user.username.toLowerCase() !== input.confirm_username.trim().toLowerCase()) {
        throw new AppError("VALIDATION_FAILED", "Tên tài khoản xác nhận không khớp.");
      }

      const identitiesRes = await tx.query<{ provider: string; provider_subject: string }>(
        `SELECT provider, provider_subject
           FROM auth_identities
          WHERE user_id = $1::uuid
          ORDER BY provider, provider_subject`,
        [params.userId],
      );

      const usernameEncrypted = encryptPii(user.username);
      const emailEncrypted = user.email ? encryptPii(user.email) : null;
      const providerSubjectsEncrypted =
        identitiesRes.rows.length > 0
          ? encryptPii(
              JSON.stringify(
                identitiesRes.rows.map((r) => ({
                  provider: r.provider,
                  provider_subject: r.provider_subject,
                })),
              ),
            )
          : null;

      // 2. Pha 2 trước cho MỌI tài khoản xóa: lưu hồ sơ đóng băng pháp lý 24 tháng + nhật ký ACCOUNT_DELETED
      await tx.query(
        `INSERT INTO compliance_account_archives (
             user_id,
             username_encrypted,
             email_encrypted,
             provider_subjects_encrypted,
             phone_hash,
             phone_encrypted,
             phone_verified_at,
             posting_suspended_until,
             was_account_suspended,
             dismissed_urgent_reports_count,
             phone_cooldown_until,
             archived_at,
             purge_after
         )
         SELECT u.id,
                $2::bytea,
                $3::bytea,
                $4::bytea,
                u.phone_hash,
                u.phone_encrypted,
                u.phone_verified_at,
                u.posting_suspended_until,
                (u.status = 'SUSPENDED'),
                (SELECT count(*)::int
                   FROM reports r
                  WHERE r.reporter_id = u.id
                    AND r.reason_code = 'ABOUT_ME_OR_MY_PLACE'
                    AND r.status = 'RESOLVED_DISMISSED'),
                CASE
                  WHEN u.phone_hash IS NOT NULL
                  THEN $5::timestamptz + make_interval(days => $6::int)
                  ELSE NULL
                END,
                $5::timestamptz,
                $5::timestamptz + make_interval(months => $7::int)
           FROM users u
          WHERE u.id = $1::uuid
            AND u.status <> 'DELETED'`,
        [
          params.userId,
          usernameEncrypted,
          emailEncrypted,
          providerSubjectsEncrypted,
          nowIso,
          BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS,
          BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS,
        ],
      );

      await tx.query(
        `INSERT INTO compliance_security_logs (
             user_id, action_type, ip_address, user_agent, created_at, purge_after
         )
         VALUES (
             $1::uuid,
             'ACCOUNT_DELETED',
             $2::inet,
             $3::varchar,
             $4::timestamptz,
             $4::timestamptz + make_interval(months => $5::int)
         )`,
        [params.userId, cleanIp, cleanUserAgent, nowIso, BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS],
      );

      // 3. Pha 1: phiên đăng nhập, vị trí, dấu vết đọc, nhiệm vụ, quan hệ xã hội và tương tác
      await tx.query(`DELETE FROM refresh_tokens WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM auth_identities WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM push_tokens WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM user_last_checkins WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM reading_progress WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM bookmarks WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM story_unlocks WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM user_quest_claims WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(`DELETE FROM user_streaks WHERE user_id = $1::uuid`, [params.userId]);

      await tx.query(
        `DELETE FROM social_follows WHERE follower_id = $1::uuid OR followee_id = $1::uuid`,
        [params.userId],
      );
      await tx.query(
        `DELETE FROM user_blocks WHERE blocker_id = $1::uuid OR blocked_id = $1::uuid`,
        [params.userId],
      );
      await tx.query(
        `UPDATE stories s
            SET reaction_count = GREATEST(s.reaction_count - 1, 0)
           FROM story_reactions r
          WHERE r.user_id = $1::uuid
            AND r.story_id = s.id`,
        [params.userId],
      );
      await tx.query(`DELETE FROM story_reactions WHERE user_id = $1::uuid`, [params.userId]);
      await tx.query(
        `UPDATE stories s
            SET comment_count = GREATEST(s.comment_count - x.n, 0)
           FROM (
             SELECT story_id, count(*)::int AS n
               FROM comments
              WHERE user_id = $1::uuid
                AND status = 'VISIBLE'
              GROUP BY story_id
           ) x
          WHERE x.story_id = s.id`,
        [params.userId],
      );
      await tx.query(
        `UPDATE comments SET status = 'DELETED', body = '' WHERE user_id = $1::uuid`,
        [params.userId],
      );
      await tx.query(
        `UPDATE reports SET note = NULL WHERE reporter_id = $1::uuid AND status <> 'OPEN'`,
        [params.userId],
      );
      await tx.query(
        `DELETE FROM referrals
          WHERE (invitee_id = $1::uuid OR inviter_id = $1::uuid)
            AND rewarded_at IS NULL`,
        [params.userId],
      );
      await tx.query(`UPDATE users SET referred_by = NULL WHERE referred_by = $1::uuid`, [params.userId]);
      await tx.query(`UPDATE analytics_events SET user_id = NULL WHERE user_id = $1::uuid`, [params.userId]);

      // 4. Xác định tập truyện cần gỡ (giữ ẩn danh truyện đã xuất bản có người khác mở khóa trả phí)
      const toRemoveRes = await tx.query<{
        id: string;
        slug: string;
        province_code: string;
        status: string;
      }>(
        `SELECT s.id, s.slug, s.province_code, s.status
           FROM stories s
          WHERE s.author_id = $1::uuid
            AND s.status <> 'REMOVED'
            AND (
              s.status <> 'PUBLISHED'
              OR (
                $2::varchar = 'remove'
                AND NOT EXISTS (
                  SELECT 1
                    FROM story_unlocks u
                   WHERE u.story_id = s.id
                     AND u.user_id <> $1::uuid
                     AND u.unlock_method IN ('DOM_LUA', 'XU_VANG')
                )
              )
            )`,
        [params.userId, input.stories],
      );
      const removeIds = toRemoveRes.rows.map((r) => r.id);
      const removedPublicTargets: RevalidateStoryTarget[] = toRemoveRes.rows
        .filter((r) => r.status === "PUBLISHED")
        .map((r) => ({ slug: r.slug, provinceCode: r.province_code }));

      if (removeIds.length > 0) {
        await tx.query(`DELETE FROM story_bodies WHERE story_id = ANY($1::uuid[])`, [removeIds]);
        await tx.query(`DELETE FROM story_embeddings WHERE story_id = ANY($1::uuid[])`, [removeIds]);
        await tx.query(
          `DELETE FROM moderation_training_samples
            WHERE job_id IN (
              SELECT j.id FROM moderation_jobs j WHERE j.story_id = ANY($1::uuid[])
            )`,
          [removeIds],
        );
        await tx.query(
          `UPDATE stories
              SET status = 'REMOVED',
                  removed_reason = 'ACCOUNT_DELETED',
                  title = '(Truyện đã gỡ)',
                  hook_preview_content = '',
                  source_note = NULL,
                  cover_image_url = NULL,
                  updated_at = $2::timestamptz
            WHERE id = ANY($1::uuid[])`,
          [removeIds, nowIso],
        );
        // Giữ nguyên story_locations_private cho tới khi PurgeJob dọn sau 24 tháng.
      }

      // Với mọi truyện giữ ẩn danh (không bị gỡ), dọn sạch bản sửa đang chờ duyệt
      await tx.query(
        `UPDATE story_bodies
            SET pending_revision_json = NULL
          WHERE story_id IN (
            SELECT id FROM stories WHERE author_id = $1::uuid
          )
            AND pending_revision_json IS NOT NULL`,
        [params.userId],
      );

      // Đóng mọi việc kiểm duyệt đang mở của tác giả (cả truyện đã gỡ lẫn truyện giữ ẩn danh)
      await tx.query(
        `UPDATE moderation_jobs
            SET job_status = 'DONE',
                human_note = 'ACCOUNT_DELETED'
          WHERE job_status IN ('QUEUED', 'LEASED', 'SCORED')
            AND story_id IN (
              SELECT id FROM stories WHERE author_id = $1::uuid
            )`,
        [params.userId],
      );

      // 5. Đưa số dư Đốm Lửa về 0 qua cửa duy nhất applyWalletDelta (AGENTS.md Quy tắc 3)
      if (domLuaBalance > 0) {
        await applyWalletDelta(tx, {
          userId: params.userId,
          currency: "DOM_LUA",
          delta: -domLuaBalance,
          txType: "ACCOUNT_DELETED",
          referenceType: "USER",
          referenceId: params.userId,
          idempotencyKey: `account-deleted:${params.userId}`,
        });
      }

      // 6. Xóa trắng dòng users — giữ dòng để sổ cái, truyện ẩn danh và nhật ký tuân thủ giữ khóa ngoại
      await tx.query(
        `UPDATE users
            SET username = 'deleted_' || substr(replace(id::text, '-', ''), 1, 12),
                display_name = 'Người kể ẩn danh',
                email = NULL,
                avatar_url = NULL,
                bio = NULL,
                role = 'MEMBER',
                status = 'DELETED',
                is_creator = false,
                is_founding_creator = false,
                trust_level = 0,
                phone_hash = NULL,
                phone_encrypted = NULL,
                phone_verified_at = NULL,
                age_confirmed_at = NULL,
                posting_suspended_until = NULL,
                referral_code = 'X' || substr(md5(random()::text || id::text), 1, 11),
                referred_by = NULL,
                last_active_at = NULL,
                deleted_at = $2::timestamptz
          WHERE id = $1::uuid`,
        [params.userId, nowIso],
      );

      return {
        result: { ok: true },
        removedStoriesCount: removeIds.length,
        removedPublicTargets,
      };
    });

    if (outcome.removedStoriesCount > 0) {
      this.mapRefresh?.markDirty();
    }
    if (outcome.removedPublicTargets.length > 0) {
      void this.webRevalidate?.revalidateStories(outcome.removedPublicTargets).catch(() => {});
    }

    return outcome.result;
  }
}
