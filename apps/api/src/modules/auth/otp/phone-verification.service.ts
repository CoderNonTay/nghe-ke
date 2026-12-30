import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  type Me,
  MeSchema,
  normalizeVietnameseMobile,
  RequestOtpBodySchema,
  type RequestOtpResponse,
  RequestOtpResponseSchema,
  VerifyOtpBodySchema,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK, vnDateOf, vnDayStartUtc } from "../../../common/clock.js";
import { decryptPhone, encryptPhone, hashPhone } from "../../../common/crypto/phone-crypto.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../../common/db.tokens.js";
import { ReferralsService } from "../../quests/referrals.service.js";
import { OTP_PROVIDER_TOKEN, type OtpProvider } from "./otp.provider.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 5 * 60_000;
const PRUNE_MAP_THRESHOLD = 1_000;
const PROBE_RATE_WINDOW_MS = 60_000;
const MAX_OTP_REQUESTS_PER_USER_WINDOW = 10;
const MAX_OTP_REQUESTS_PER_DEVICE_WINDOW = 10;

export interface PhoneVerificationClientMeta {
  ip?: string | null;
  userAgent?: string | null;
}

interface OtpChallengeRecord {
  salt: Buffer;
  codeHash: Buffer;
  expiresAtMs: number;
  failedAttempts: number;
  verifying: boolean;
}

interface DailyCounterRecord {
  vnDate: string;
  count: number;
}

interface ArchiveCheckRow {
  was_account_suspended: boolean;
  posting_suspended_until: string | Date | null;
  phone_cooldown_until: string | Date | null;
}

interface VerifiedUserMeRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  role: "MEMBER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  is_creator: boolean;
  is_founding_creator: boolean;
  trust_level: number;
  phone_encrypted: Buffer | Uint8Array | null;
  phone_verified_at: string | Date | null;
  age_confirmed_at: string | Date | null;
  posting_suspended_until: string | Date | null;
  referral_code: string;
  created_at: string | Date;
  dom_lua_balance: number;
}

function hashOtpCode(salt: Buffer, code: string): Buffer {
  return createHash("sha256").update(salt).update(":").update(code, "utf8").digest();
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
  const trimmed = userAgent?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 300);
}

function extractPgError(err: unknown): { code?: string; constraint?: string } {
  if (!err || typeof err !== "object") return {};
  const rec = err as { code?: unknown; constraint?: unknown };
  return {
    code: typeof rec.code === "string" ? rec.code : undefined,
    constraint: typeof rec.constraint === "string" ? rec.constraint : undefined,
  };
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function extractPhoneLast3(phoneEncrypted: Buffer | Uint8Array | null): string | null {
  if (!phoneEncrypted) return null;
  try {
    const plain = decryptPhone(phoneEncrypted);
    return plain.length >= 3 ? plain.slice(-3) : null;
  } catch {
    return null;
  }
}

/**
 * Xác thực số điện thoại di động Việt Nam, xác nhận đủ 16 tuổi,
 * cooldown 30 ngày & chống xóa tài khoản lách án phạt theo NĐ 147/2024 (docs/15 S4-01).
 */
@Injectable()
export class PhoneVerificationService {
  private readonly clock: Clock;
  private readonly activeChallenges = new Map<string, OtpChallengeRecord>();
  private readonly phoneDailyCounts = new Map<string, DailyCounterRecord>();
  private readonly deviceDailyCounts = new Map<string, DailyCounterRecord>();
  private readonly lastSentAtByPhone = new Map<string, number>();
  private readonly lastSentAtByUserPhone = new Map<string, number>();
  private readonly userAttemptTimestamps = new Map<string, number[]>();
  private readonly deviceAttemptTimestamps = new Map<string, number[]>();
  private readonly inFlightOtpRequests = new Set<string>();
  private lastPrunedAtMs = 0;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(OTP_PROVIDER_TOKEN) private readonly otpProvider: OtpProvider,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
    @Optional() @Inject(ReferralsService) private readonly referrals?: ReferralsService,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async requestOtp(userId: string, rawBody: unknown): Promise<RequestOtpResponse> {
    const input = RequestOtpBodySchema.parse(rawBody);
    const phoneE164 = normalizeVietnameseMobile(input.phone);
    if (!phoneE164) {
      throw new AppError("VALIDATION_FAILED", "Số điện thoại di động Việt Nam không hợp lệ.");
    }

    const phoneHash = hashPhone(phoneE164);
    const now = this.clock.now();
    const nowMs = now.getTime();
    const vnDate = vnDateOf(now);
    this.maybePruneExpiredMaps(nowMs, vnDate);

    const nextResetUtc = new Date(vnDayStartUtc(now).getTime() + MS_PER_DAY);
    const nextResetIso = nextResetUtc.toISOString();
    const resendWindowMs = BUSINESS_RULES.OTP_RESEND_AFTER_SECONDS * 1000;
    const challengeKey = this.buildChallengeKey(userId, phoneHash);

    // Chống Enumeration Oracle: kiểm tra giới hạn theo thiết bị, SĐT, gửi lại và tần suất
    // theo userId/device_id TRƯỚC khi chạm DB (assertPhoneEligible).
    const initialDeviceCount = this.readDailyCount(this.deviceDailyCounts, input.device_id, vnDate);
    if (initialDeviceCount >= BUSINESS_RULES.DAILY_OTP_PER_DEVICE_LIMIT) {
      throw new AppError(
        "DAILY_LIMIT_REACHED",
        "Thiết bị này đã hết lượt yêu cầu mã xác thực trong ngày. Giới hạn sẽ được đặt lại vào 00:00 hôm sau (giờ Việt Nam).",
        {
          scope: "device",
          limit: BUSINESS_RULES.DAILY_OTP_PER_DEVICE_LIMIT,
          reset_at: nextResetIso,
        },
      );
    }

    const initialPhoneCount = this.readDailyCount(this.phoneDailyCounts, phoneHash, vnDate);
    if (initialPhoneCount >= BUSINESS_RULES.DAILY_OTP_PER_PHONE_LIMIT) {
      throw new AppError(
        "DAILY_LIMIT_REACHED",
        "Số điện thoại này đã hết lượt nhận mã xác thực trong ngày. Giới hạn sẽ được đặt lại vào 00:00 hôm sau (giờ Việt Nam).",
        {
          scope: "phone",
          limit: BUSINESS_RULES.DAILY_OTP_PER_PHONE_LIMIT,
          reset_at: nextResetIso,
        },
      );
    }

    const lastUserPhoneSentMs = this.lastSentAtByUserPhone.get(challengeKey);
    if (lastUserPhoneSentMs !== undefined && nowMs - lastUserPhoneSentMs < resendWindowMs) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((resendWindowMs - (nowMs - lastUserPhoneSentMs)) / 1000),
      );
      throw new AppError(
        "RATE_LIMITED",
        `Vui lòng chờ ${retryAfterSec} giây trước khi yêu cầu gửi lại mã xác thực.`,
        { retry_after_sec: retryAfterSec },
      );
    }

    this.assertAndRecordProbeAttempt(
      this.userAttemptTimestamps,
      userId,
      nowMs,
      MAX_OTP_REQUESTS_PER_USER_WINDOW,
    );
    this.assertAndRecordProbeAttempt(
      this.deviceAttemptTimestamps,
      input.device_id,
      nowMs,
      MAX_OTP_REQUESTS_PER_DEVICE_WINDOW,
    );

    // Chống race đốt tiền OTP: khóa đồng thời theo phoneHash, userId và device_id trước mọi lệnh await.
    const lockKeys = [`phone:${phoneHash}`, `user:${userId}`, `device:${input.device_id}`];
    if (lockKeys.some((key) => this.inFlightOtpRequests.has(key))) {
      throw new AppError(
        "RATE_LIMITED",
        "Yêu cầu gửi mã xác thực đang được xử lý. Vui lòng chờ giây lát.",
      );
    }
    for (const key of lockKeys) {
      this.inFlightOtpRequests.add(key);
    }

    try {
      await this.assertPhoneEligible(this.db, { userId, phoneHash, now });

      const lastSentMs = this.lastSentAtByPhone.get(phoneHash);
      if (lastSentMs !== undefined && nowMs - lastSentMs < resendWindowMs) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil((resendWindowMs - (nowMs - lastSentMs)) / 1000),
        );
        throw new AppError(
          "RATE_LIMITED",
          `Vui lòng chờ ${retryAfterSec} giây trước khi yêu cầu gửi lại mã xác thực.`,
          { retry_after_sec: retryAfterSec },
        );
      }

      const phoneCount = this.readDailyCount(this.phoneDailyCounts, phoneHash, vnDate);
      if (phoneCount >= BUSINESS_RULES.DAILY_OTP_PER_PHONE_LIMIT) {
        throw new AppError(
          "DAILY_LIMIT_REACHED",
          "Số điện thoại này đã hết lượt nhận mã xác thực trong ngày. Giới hạn sẽ được đặt lại vào 00:00 hôm sau (giờ Việt Nam).",
          {
            scope: "phone",
            limit: BUSINESS_RULES.DAILY_OTP_PER_PHONE_LIMIT,
            reset_at: nextResetIso,
          },
        );
      }

      const deviceCount = this.readDailyCount(this.deviceDailyCounts, input.device_id, vnDate);
      if (deviceCount >= BUSINESS_RULES.DAILY_OTP_PER_DEVICE_LIMIT) {
        throw new AppError(
          "DAILY_LIMIT_REACHED",
          "Thiết bị này đã hết lượt yêu cầu mã xác thực trong ngày. Giới hạn sẽ được đặt lại vào 00:00 hôm sau (giờ Việt Nam).",
          {
            scope: "device",
            limit: BUSINESS_RULES.DAILY_OTP_PER_DEVICE_LIMIT,
            reset_at: nextResetIso,
          },
        );
      }

      // Tăng bộ đếm và ghi dấu gửi TRƯỚC khi gọi nhà cung cấp OTP; chỉ hoàn trả nếu nhà cung cấp ném lỗi.
      const prevLastSentMs = this.lastSentAtByPhone.get(phoneHash);
      const prevUserPhoneSentMs = this.lastSentAtByUserPhone.get(challengeKey);
      const prevPhoneRecord = this.phoneDailyCounts.get(phoneHash);
      const prevDeviceRecord = this.deviceDailyCounts.get(input.device_id);

      this.lastSentAtByPhone.set(phoneHash, nowMs);
      this.lastSentAtByUserPhone.set(challengeKey, nowMs);
      this.phoneDailyCounts.set(phoneHash, { vnDate, count: phoneCount + 1 });
      this.deviceDailyCounts.set(input.device_id, { vnDate, count: deviceCount + 1 });

      const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
      try {
        await this.otpProvider.sendOtp({
          phoneE164,
          code,
          ttlSeconds: BUSINESS_RULES.OTP_TTL_SECONDS,
        });
      } catch (err) {
        if (prevLastSentMs === undefined) {
          this.lastSentAtByPhone.delete(phoneHash);
        } else {
          this.lastSentAtByPhone.set(phoneHash, prevLastSentMs);
        }
        if (prevUserPhoneSentMs === undefined) {
          this.lastSentAtByUserPhone.delete(challengeKey);
        } else {
          this.lastSentAtByUserPhone.set(challengeKey, prevUserPhoneSentMs);
        }
        if (prevPhoneRecord === undefined) {
          this.phoneDailyCounts.delete(phoneHash);
        } else {
          this.phoneDailyCounts.set(phoneHash, prevPhoneRecord);
        }
        if (prevDeviceRecord === undefined) {
          this.deviceDailyCounts.delete(input.device_id);
        } else {
          this.deviceDailyCounts.set(input.device_id, prevDeviceRecord);
        }
        throw err;
      }

      const salt = randomBytes(16);
      this.activeChallenges.set(challengeKey, {
        salt,
        codeHash: hashOtpCode(salt, code),
        expiresAtMs: nowMs + BUSINESS_RULES.OTP_TTL_SECONDS * 1000,
        failedAttempts: 0,
        verifying: false,
      });

      return RequestOtpResponseSchema.parse({
        resend_after_sec: BUSINESS_RULES.OTP_RESEND_AFTER_SECONDS,
        expires_in_sec: BUSINESS_RULES.OTP_TTL_SECONDS,
      });
    } finally {
      for (const key of lockKeys) {
        this.inFlightOtpRequests.delete(key);
      }
    }
  }

  async verifyOtp(
    userId: string,
    rawBody: unknown,
    client: PhoneVerificationClientMeta = {},
  ): Promise<Me> {
    const input = VerifyOtpBodySchema.parse(rawBody);
    const phoneE164 = normalizeVietnameseMobile(input.phone);
    if (!phoneE164) {
      throw new AppError("VALIDATION_FAILED", "Số điện thoại di động Việt Nam không hợp lệ.");
    }

    const phoneHash = hashPhone(phoneE164);
    const now = this.clock.now();
    const nowMs = now.getTime();
    this.maybePruneExpiredMaps(nowMs, vnDateOf(now));

    const challengeKey = this.buildChallengeKey(userId, phoneHash);
    const challenge = this.activeChallenges.get(challengeKey);

    if (!challenge || challenge.verifying) {
      throw new AppError("OTP_INVALID", "Mã xác thực không chính xác hoặc đã hết hạn.");
    }
    if (
      nowMs > challenge.expiresAtMs ||
      challenge.failedAttempts >= BUSINESS_RULES.OTP_MAX_ATTEMPTS
    ) {
      this.activeChallenges.delete(challengeKey);
      throw new AppError("OTP_INVALID", "Mã xác thực không chính xác hoặc đã hết hạn.");
    }

    const candidateHash = hashOtpCode(challenge.salt, input.code);
    const matches =
      candidateHash.length === challenge.codeHash.length &&
      timingSafeEqual(challenge.codeHash, candidateHash);

    if (!matches) {
      challenge.failedAttempts += 1;
      if (challenge.failedAttempts >= BUSINESS_RULES.OTP_MAX_ATTEMPTS) {
        this.activeChallenges.delete(challengeKey);
      }
      throw new AppError("OTP_INVALID", "Mã xác thực không chính xác hoặc đã hết hạn.");
    }

    // Chống TOCTOU: khóa challenge đồng bộ trước khi mở giao dịch DB để 2 request đồng thời không ghi trùng PHONE_VERIFIED.
    challenge.verifying = true;

    const phoneEncrypted = encryptPhone(phoneE164);
    const nowIso = now.toISOString();
    const safeIp = sanitizeIp(client.ip);
    const safeUserAgent = sanitizeUserAgent(client.userAgent);

    let verifiedMe: Me;
    try {
      verifiedMe = await this.db.transaction(async (tx) => {
        // TECH-P0-02: Khóa dòng `wallets` TRƯỚC `users` để tuân thủ bất biến khóa `wallets → users → stories`.
        await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [userId]);

        // Kiểm tra lại trong cùng giao dịch (và khóa dòng users) để chống race giữa request-otp và verify.
        await this.assertPhoneEligible(tx, { userId, phoneHash, now, lockSelf: true });

        const updated = await tx.query<{ id: string }>(
          `UPDATE users
              SET phone_hash = $1,
                  phone_encrypted = $2,
                  phone_verified_at = $3::timestamptz,
                  age_confirmed_at = $3::timestamptz
            WHERE id = $4::uuid
              AND status = 'ACTIVE'
              AND phone_verified_at IS NULL
            RETURNING id`,
          [phoneHash, phoneEncrypted, nowIso, userId],
        );
        if (updated.rows.length === 0) {
          throw new AppError(
            "VALIDATION_FAILED",
            "Tài khoản này đã xác thực số điện thoại và không thể thay đổi số điện thoại.",
          );
        }

        await tx.query(
          `INSERT INTO compliance_security_logs (
             user_id, action_type, ip_address, user_agent, created_at, purge_after
           )
           VALUES (
             $1::uuid,
             'PHONE_VERIFIED',
             $2::inet,
             $3::varchar,
             $4::timestamptz,
             $4::timestamptz + make_interval(months => $5::int)
           )`,
          [
            userId,
            safeIp,
            safeUserAgent,
            nowIso,
            BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS,
          ],
        );

        return this.loadVerifiedMe(tx, userId);
      });
    } catch (err) {
      const { code, constraint } = extractPgError(err);
      if (code === "23505" && (!constraint || constraint === "users_phone_hash_key")) {
        this.activeChallenges.delete(challengeKey);
        throw new AppError(
          "PHONE_ALREADY_USED",
          "Số điện thoại này đã được liên kết với một tài khoản khác.",
        );
      }
      if (
        err instanceof AppError &&
        (err.httpStatus === 409 || err.httpStatus === 403 || err.httpStatus === 422)
      ) {
        this.activeChallenges.delete(challengeKey);
        throw err;
      }
      // Lỗi hạ tầng tạm thời (không phải từ chối nghiệp vụ 409/403/422): khôi phục challenge để người dùng thử lại.
      challenge.verifying = false;
      throw err;
    }

    this.activeChallenges.delete(challengeKey);

    // Kích hoạt thưởng mời bạn hậu-commit (best-effort) nếu user đã mở khóa truyện đầu tiên TRƯỚC khi xác thực SĐT.
    if (this.referrals) {
      const referralReward = await this.referrals.tryGrantReferralRewardAfterCommit(userId);
      if (referralReward.inviteeRewarded) {
        try {
          return await this.loadVerifiedMe(this.db, userId);
        } catch {
          // Giữ bản verifiedMe đã commit nếu lần đọc cập nhật số dư tạm lỗi.
        }
      }
    }

    return verifiedMe;
  }

  private async assertPhoneEligible(
    executor: SqlExecutor,
    params: { userId: string; phoneHash: string; now: Date; lockSelf?: boolean },
  ): Promise<void> {
    const selfRes = await executor.query<{
      status: "ACTIVE" | "SUSPENDED" | "DELETED";
      phone_verified_at: string | Date | null;
    }>(
      params.lockSelf
        ? `SELECT status, phone_verified_at FROM users WHERE id = $1::uuid FOR UPDATE`
        : `SELECT status, phone_verified_at FROM users WHERE id = $1::uuid LIMIT 1`,
      [params.userId],
    );
    const selfRow = selfRes.rows[0];
    if (selfRow?.status !== "ACTIVE") {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
    }
    if (selfRow.phone_verified_at !== null) {
      throw new AppError(
        "VALIDATION_FAILED",
        "Tài khoản này đã xác thực số điện thoại và không thể thay đổi số điện thoại.",
      );
    }

    const existing = await executor.query<{ id: string }>(
      `SELECT id FROM users WHERE phone_hash = $1 AND id <> $2::uuid LIMIT 1`,
      [params.phoneHash, params.userId],
    );
    if (existing.rows.length > 0) {
      throw new AppError(
        "PHONE_ALREADY_USED",
        "Số điện thoại này đã được liên kết với một tài khoản khác.",
      );
    }

    // Không dùng ORDER BY archived_at vì vai trò ngheke_app chỉ được GRANT SELECT các cột nghiệp vụ/cooldown.
    const archives = await executor.query<ArchiveCheckRow>(
      `SELECT was_account_suspended, posting_suspended_until, phone_cooldown_until
         FROM compliance_account_archives
        WHERE phone_hash = $1`,
      [params.phoneHash],
    );

    const nowMs = params.now.getTime();
    for (const row of archives.rows) {
      const postingSuspendedMs = row.posting_suspended_until
        ? new Date(row.posting_suspended_until).getTime()
        : null;
      if (row.was_account_suspended || (postingSuspendedMs !== null && postingSuspendedMs > nowMs)) {
        throw new AppError(
          "POSTING_SUSPENDED",
          "Số điện thoại này gắn với tài khoản đang bị hạn chế hoạt động và không thể xác thực.",
        );
      }
    }

    let latestCooldownUntil: Date | null = null;
    for (const row of archives.rows) {
      if (!row.phone_cooldown_until) continue;
      const cooldownUntil = new Date(row.phone_cooldown_until);
      if (cooldownUntil.getTime() > nowMs) {
        if (!latestCooldownUntil || cooldownUntil.getTime() > latestCooldownUntil.getTime()) {
          latestCooldownUntil = cooldownUntil;
        }
      }
    }

    if (latestCooldownUntil) {
      const cooldownIso = latestCooldownUntil.toISOString();
      throw new AppError(
        "FORBIDDEN",
        `Số điện thoại này vừa gắn với một tài khoản đã xóa. Vui lòng chờ đủ ${BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS} ngày (sau ${cooldownIso}) mới có thể sử dụng lại.`,
        {
          cooldown_days: BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS,
          cooldown_until: cooldownIso,
        },
      );
    }
  }

  private assertAndRecordProbeAttempt(
    store: Map<string, number[]>,
    key: string,
    nowMs: number,
    limit: number,
  ): void {
    const cutoff = nowMs - PROBE_RATE_WINDOW_MS;
    const active = (store.get(key) ?? []).filter((ts) => ts > cutoff);
    if (active.length >= limit) {
      store.set(key, active);
      const oldest = active[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + PROBE_RATE_WINDOW_MS - nowMs) / 1000));
      throw new AppError(
        "RATE_LIMITED",
        `Bạn gửi quá nhiều yêu cầu xác thực trong thời gian ngắn. Vui lòng thử lại sau ${retryAfterSec} giây.`,
        { retry_after_sec: retryAfterSec },
      );
    }
    active.push(nowMs);
    store.set(key, active);
  }

  private maybePruneExpiredMaps(nowMs: number, vnDate: string): void {
    const oversized =
      this.activeChallenges.size > PRUNE_MAP_THRESHOLD ||
      this.phoneDailyCounts.size > PRUNE_MAP_THRESHOLD ||
      this.deviceDailyCounts.size > PRUNE_MAP_THRESHOLD ||
      this.lastSentAtByPhone.size > PRUNE_MAP_THRESHOLD ||
      this.lastSentAtByUserPhone.size > PRUNE_MAP_THRESHOLD ||
      this.userAttemptTimestamps.size > PRUNE_MAP_THRESHOLD ||
      this.deviceAttemptTimestamps.size > PRUNE_MAP_THRESHOLD;

    if (!oversized && nowMs - this.lastPrunedAtMs < PRUNE_INTERVAL_MS) {
      return;
    }
    this.lastPrunedAtMs = nowMs;

    for (const [key, challenge] of this.activeChallenges) {
      if (!challenge.verifying && nowMs > challenge.expiresAtMs) {
        this.activeChallenges.delete(key);
      }
    }
    for (const [key, record] of this.phoneDailyCounts) {
      if (record.vnDate !== vnDate) {
        this.phoneDailyCounts.delete(key);
      }
    }
    for (const [key, record] of this.deviceDailyCounts) {
      if (record.vnDate !== vnDate) {
        this.deviceDailyCounts.delete(key);
      }
    }
    const resendWindowMs = BUSINESS_RULES.OTP_RESEND_AFTER_SECONDS * 1000;
    for (const [key, sentMs] of this.lastSentAtByPhone) {
      if (nowMs - sentMs >= resendWindowMs) {
        this.lastSentAtByPhone.delete(key);
      }
    }
    for (const [key, sentMs] of this.lastSentAtByUserPhone) {
      if (nowMs - sentMs >= resendWindowMs) {
        this.lastSentAtByUserPhone.delete(key);
      }
    }
    const probeCutoff = nowMs - PROBE_RATE_WINDOW_MS;
    for (const [key, timestamps] of this.userAttemptTimestamps) {
      const remaining = timestamps.filter((ts) => ts > probeCutoff);
      if (remaining.length === 0) {
        this.userAttemptTimestamps.delete(key);
      } else {
        this.userAttemptTimestamps.set(key, remaining);
      }
    }
    for (const [key, timestamps] of this.deviceAttemptTimestamps) {
      const remaining = timestamps.filter((ts) => ts > probeCutoff);
      if (remaining.length === 0) {
        this.deviceAttemptTimestamps.delete(key);
      } else {
        this.deviceAttemptTimestamps.set(key, remaining);
      }
    }
  }

  private async loadVerifiedMe(tx: SqlExecutor, userId: string): Promise<Me> {
    const res = await tx.query<VerifiedUserMeRow>(
      `SELECT u.id,
              u.username,
              u.display_name,
              u.avatar_url,
              u.bio,
              u.role,
              u.status,
              u.is_creator,
              u.is_founding_creator,
              u.trust_level,
              u.phone_encrypted,
              u.phone_verified_at,
              u.age_confirmed_at,
              u.posting_suspended_until,
              u.referral_code,
              u.created_at,
              COALESCE(w.dom_lua_balance, 0)::int AS dom_lua_balance
         FROM users u
         LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.id = $1::uuid
        LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row || row.status === "DELETED") {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
    }

    return MeSchema.parse({
      id: row.id,
      username: row.username,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      bio: row.bio,
      role: row.role,
      is_creator: row.is_creator,
      is_founding_creator: row.is_founding_creator,
      trust_level: Number(row.trust_level),
      phone_verified: row.phone_verified_at !== null,
      phone_last3: extractPhoneLast3(row.phone_encrypted),
      age_confirmed: row.age_confirmed_at !== null,
      posting_suspended_until: row.posting_suspended_until ? toIso(row.posting_suspended_until) : null,
      referral_code: row.referral_code,
      created_at: toIso(row.created_at),
      wallet: {
        dom_lua_balance: Number(row.dom_lua_balance),
        dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
      },
    });
  }

  private readDailyCount(
    store: Map<string, DailyCounterRecord>,
    key: string,
    vnDate: string,
  ): number {
    const record = store.get(key);
    if (!record || record.vnDate !== vnDate) {
      return 0;
    }
    return record.count;
  }

  private buildChallengeKey(userId: string, phoneHash: string): string {
    return `${userId}:${phoneHash}`;
  }
}
