import { isIP } from "node:net";
import { ConflictException, Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  CreateStoryInputSchema,
  type HardRuleIssue,
  type SensitiveTopicFlag,
  checkTier1HardRules,
  computeDisplayLocation,
  countWords,
  cutStoryPreview,
  detectSensitiveTopics,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { type Clock, SYSTEM_CLOCK, vnDayStartUtc } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

export interface StoredTierFlags {
  tier1_issues: HardRuleIssue[];
  sensitive_topics: SensitiveTopicFlag[];
  behavior_flags: {
    high_paste: boolean;
    posts_24h: number;
    provinces_24h: number;
    multi_province_burst: boolean;
  };
}

export interface SubmitStoryResult {
  id: string;
  job_id: string | null;
  status: string;
  sensitive_topic_count: number;
  idempotent: boolean;
}

export interface AuthorStoryItem {
  id: string;
  slug: string;
  title: string;
  status: string;
  category: string;
  origin_declaration: string;
  ward_display_name: string;
  province_code: string;
  word_count: number;
  moderation_note: string | null;
  created_at: string;
}

export function composeModerationBody(
  body: string,
  placeLabel?: string | null,
  sourceNote?: string | null,
  wardDisplayName?: string | null,
): string {
  return [body, wardDisplayName?.trim(), placeLabel?.trim(), sourceNote?.trim()].filter(Boolean).join("\n");
}

function sanitizeIpAddress(ip: string | null | undefined): string | null {
  const trimmed = ip?.trim();
  if (!trimmed) return null;
  return isIP(trimmed) !== 0 ? trimmed : null;
}

/**
 * Suy ra phân loại đô thị (Phường = 100 m) hay nông thôn/đặc khu (Xã/Đặc khu = 300 m) ở phía server
 * thay vì tin `isWardUrban` từ client. Mặc định fail-safe là `false` (bán kính rộng hơn) nếu tên không bắt đầu bằng "Phường".
 */
function deriveIsWardUrban(wardDisplayName: string): boolean {
  return /^phường(?:\s|$)/iu.test(wardDisplayName.trim());
}

function slugifyVietnamese(title: string, suffix: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
  return `${base || "cau-chuyen"}-${suffix.toLowerCase()}`;
}

function extractPgError(err: unknown): { code?: string; constraint?: string } {
  if (!err || typeof err !== "object") return {};
  const rec = err as { code?: unknown; constraint?: unknown };
  return {
    code: typeof rec.code === "string" ? rec.code : undefined,
    constraint: typeof rec.constraint === "string" ? rec.constraint : undefined,
  };
}

/**
 * Service DUY NHẤT ở nhóm stories được phép ghi `story_bodies` và `story_locations_private`
 * (AGENTS.md Quy tắc 2 & docs/15 mục 2.5, S4-03, TD-21).
 */
@Injectable()
export class StoryWriteService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async submitStory(params: {
    authorId: string;
    idempotencyKey: string;
    rawBody: unknown;
    ip: string | null;
    userAgent: string | null;
  }): Promise<SubmitStoryResult> {
    const parsed = CreateStoryInputSchema.parse(params.rawBody);
    const normalizedTitle = parsed.title.normalize("NFC");
    const normalizedBody = parsed.bodyContent.normalize("NFC");
    const normalizedWardDisplayName = parsed.wardDisplayName.normalize("NFC");
    const normalizedPlaceLabel = parsed.placeLabel.normalize("NFC");
    const normalizedSourceNote = parsed.sourceNote ? parsed.sourceNote.normalize("NFC") : null;

    const words = countWords(normalizedBody);
    if (words < BUSINESS_RULES.STORY_MIN_WORDS || words > BUSINESS_RULES.STORY_MAX_WORDS) {
      throw new AppError(
        "VALIDATION_FAILED",
        `Truyện cần dài từ ${BUSINESS_RULES.STORY_MIN_WORDS} đến ${BUSINESS_RULES.STORY_MAX_WORDS} từ (hiện có ${words} từ).`,
        { word_count: words, min_words: BUSINESS_RULES.STORY_MIN_WORDS, max_words: BUSINESS_RULES.STORY_MAX_WORDS },
      );
    }

    // TD-21 / S4-03: Chạy luật cứng Tầng 1 trên cả title, body, wardDisplayName, placeLabel và sourceNote TRƯỚC khi ghi DB.
    // Tôn trọng trường `action` (REJECT = chặn hẳn kèm lý do; REVISE = cho sửa rồi gửi lại).
    const moderationBody = composeModerationBody(
      normalizedBody,
      normalizedPlaceLabel,
      normalizedSourceNote,
      normalizedWardDisplayName,
    );
    const tier1Issues = checkTier1HardRules({
      title: normalizedTitle,
      body: moderationBody,
      locationType: parsed.locationType,
    });
    if (tier1Issues.length > 0) {
      const hasReject = tier1Issues.some((i) => i.action === "REJECT");
      const tier1Action: "REJECT" | "REVISE" = hasReject ? "REJECT" : "REVISE";
      const leadMessage = hasReject
        ? "Nội dung vi phạm quy tắc bắt buộc của Nghe Kể nên không thể tiếp nhận."
        : "Nội dung có chi tiết nhạy cảm cần làm mờ hoặc chỉnh sửa trước khi gửi.";
      throw new AppError("CONTENT_RULE_VIOLATION", leadMessage, {
        action: tier1Action,
        issues: tier1Issues.map((i) => ({
          ...i,
          action: i.action ?? "REVISE",
        })),
      });
    }

    // TD-21 / docs/11 mục 3.1: Cờ Tầng 1b KHÔNG chặn tác giả; lưu kèm việc kiểm duyệt để bảng 3.2 và Admin soi.
    const sensitiveTopics = detectSensitiveTopics({ title: normalizedTitle, body: moderationBody });
    const preview = cutStoryPreview(normalizedBody);
    const isWardUrban = deriveIsWardUrban(normalizedWardDisplayName);
    const pin = computeDisplayLocation({
      rawLat: parsed.lat,
      rawLng: parsed.lng,
      locationType: parsed.locationType,
      isWardUrban,
    });
    const h3Res7 = latLngToCell(pin.displayLat, pin.displayLng, 7);
    const h3Res9 = latLngToCell(pin.displayLat, pin.displayLng, 9);
    const authorId = params.authorId.trim().toLowerCase();
    const storyId = params.idempotencyKey.trim().toLowerCase();
    // Dùng 12 ký tự hex cuối của UUID (phần ngẫu nhiên kể cả với UUIDv7) để tránh va chạm slug.
    const slug = slugifyVietnamese(normalizedTitle, storyId.replace(/-/g, "").slice(-12));
    const safeIp = sanitizeIpAddress(params.ip);
    const now = this.clock.now();
    const dayStart = vnDayStartUtc(now);

    try {
      return await this.db.transaction(async (tx) => {
        // Khóa dòng ví làm mutex theo người dùng (docs/15 mục 2.6) và xác nhận dòng ví thực sự tồn tại.
        const walletLock = await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [authorId]);
        if (walletLock.rows.length !== 1) {
          throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ để gửi truyện.");
        }

        const userRes = await tx.query<{
          status: string;
          phone_verified_at: string | Date | null;
          posting_suspended_until: string | Date | null;
        }>(
          `SELECT status, phone_verified_at, posting_suspended_until FROM users WHERE id = $1::uuid LIMIT 1`,
          [authorId],
        );
        const author = userRes.rows[0];
        if (author?.status !== "ACTIVE") {
          throw new AppError("FORBIDDEN", "Tài khoản không được phép đăng truyện.");
        }
        if (!author.phone_verified_at) {
          throw new AppError(
            "PHONE_VERIFICATION_REQUIRED",
            "Vui lòng xác thực số điện thoại và xác nhận đủ 16 tuổi trước khi gửi truyện.",
          );
        }
        if (author.posting_suspended_until && new Date(author.posting_suspended_until) > now) {
          throw new AppError(
            "POSTING_SUSPENDED",
            "Quyền gửi truyện của bạn đang tạm khóa; vui lòng thử lại sau khi hết thời hạn.",
            { posting_suspended_until: new Date(author.posting_suspended_until).toISOString() },
          );
        }

        // Chống bấm lặp theo Idempotency-Key (UUID làm stories.id)
        const existing = await tx.query<{ id: string; author_id: string; status: string }>(
          `SELECT id, author_id, status FROM stories WHERE id = $1::uuid LIMIT 1`,
          [storyId],
        );
        if (existing.rows[0]) {
          if (existing.rows[0].author_id.toLowerCase() !== authorId) {
            throw new AppError("FORBIDDEN", "Khóa chống trùng đã được sử dụng bởi tài khoản khác.");
          }
          const existingJob = await tx.query<{ id: string }>(
            `SELECT id FROM moderation_jobs WHERE story_id = $1::uuid ORDER BY created_at DESC LIMIT 1`,
            [storyId],
          );
          return {
            id: existing.rows[0].id,
            job_id: existingJob.rows[0]?.id ?? null,
            status: existing.rows[0].status,
            sensitive_topic_count: sensitiveTopics.length,
            idempotent: true,
          };
        }

        const todayCountRes = await tx.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM stories WHERE author_id = $1::uuid AND created_at >= $2::timestamptz`,
          [authorId, dayStart.toISOString()],
        );
        if ((todayCountRes.rows[0]?.n ?? 0) >= BUSINESS_RULES.DAILY_STORY_SUBMISSION_LIMIT) {
          throw new AppError(
            "DAILY_LIMIT_REACHED",
            `Bạn đã gửi đủ ${BUSINESS_RULES.DAILY_STORY_SUBMISSION_LIMIT} truyện trong hôm nay; hẹn bạn ngày mai nhé.`,
          );
        }

        await tx.query(
          `INSERT INTO stories (
             id, author_id, slug, title, category, origin_declaration, source_note,
             location_type, display_geog, unlock_radius_m, h3_res7, h3_res9,
             province_code, ward_code, ward_display_name, place_label, hook_preview_content,
             word_count, reading_time_sec, price_dom_lua, price_xu_vang, status, created_at, updated_at
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4, $5, $6, $7,
             $8, ST_SetSRID(ST_MakePoint($9::float8, $10::float8), 4326)::geography, $11::int, $12, $13,
             $14, $15, $16, $17, $18,
             $19::int, $20::int, $21::int, $22::int, 'PENDING_MODERATION', $23::timestamptz, $23::timestamptz
           )`,
          [
            storyId,
            authorId,
            slug,
            normalizedTitle,
            parsed.category,
            parsed.originDeclaration,
            normalizedSourceNote,
            parsed.locationType,
            pin.displayLng,
            pin.displayLat,
            pin.unlockRadiusM,
            h3Res7,
            h3Res9,
            parsed.provinceCode,
            parsed.wardCode ?? null,
            normalizedWardDisplayName,
            normalizedPlaceLabel,
            preview.previewText,
            preview.totalWordCount,
            preview.estimatedReadingSeconds,
            BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
            BUSINESS_RULES.UNLOCK_PRICE_XU_STANDARD,
            now.toISOString(),
          ],
        );

        // Tính cờ burst 24h trực tiếp theo `s0.created_at` trong SQL (giữ nguyên độ chính xác microsecond).
        const burstRes = await tx.query<{ posts_24h: number; provinces_24h: number }>(
          `SELECT count(*)::int AS posts_24h, count(DISTINCT s2.province_code)::int AS provinces_24h
             FROM stories s0
             JOIN stories s2
               ON s2.author_id = s0.author_id
              AND s2.created_at >= s0.created_at - INTERVAL '24 hours'
              AND s2.created_at <= s0.created_at
            WHERE s0.id = $1::uuid`,
          [storyId],
        );
        const posts24h = Math.max(1, burstRes.rows[0]?.posts_24h ?? 0);
        const provinces24h = Math.max(1, burstRes.rows[0]?.provinces_24h ?? 0);

        await tx.query(
          `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`,
          [storyId, normalizedBody],
        );

        await tx.query(
          `INSERT INTO story_locations_private (story_id, raw_submitted_geog, editor_telemetry)
           VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography, $4::jsonb)`,
          [
            storyId,
            parsed.lng,
            parsed.lat,
            JSON.stringify({
              paste_ratio: parsed.pasteRatio,
              compose_seconds: parsed.composeSeconds,
              applied_offset_m: Math.round(pin.appliedOffsetM),
            }),
          ],
        );

        const tierFlags: StoredTierFlags = {
          tier1_issues: [],
          sensitive_topics: sensitiveTopics,
          behavior_flags: {
            high_paste: parsed.pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN,
            posts_24h: posts24h,
            provinces_24h: provinces24h,
            multi_province_burst: provinces24h > 3,
          },
        };

        const jobRes = await tx.query<{ id: string }>(
          `INSERT INTO moderation_jobs (story_id, job_status, tier_flags, created_at)
           VALUES ($1::uuid, 'QUEUED', $2::jsonb, $3::timestamptz)
           RETURNING id`,
          [storyId, JSON.stringify(tierFlags), now.toISOString()],
        );

        await tx.query(
          `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent, reference_id, created_at)
           VALUES ($1::uuid, 'STORY_SUBMITTED', $2::inet, $3, $4::uuid, $5::timestamptz)`,
          [
            authorId,
            safeIp,
            params.userAgent ? params.userAgent.slice(0, 300) : null,
            storyId,
            now.toISOString(),
          ],
        );

        return {
          id: storyId,
          job_id: jobRes.rows[0]?.id ?? null,
          status: "PENDING_MODERATION",
          sensitive_topic_count: sensitiveTopics.length,
          idempotent: false,
        };
      });
    } catch (err) {
      const { code, constraint } = extractPgError(err);
      if (code === "23505") {
        if (constraint === "stories_slug_key") {
          throw new ConflictException("Đường dẫn câu chuyện bị trùng, vui lòng thử lại với khóa chống trùng mới.");
        }
        throw new AppError("FORBIDDEN", "Khóa chống trùng đã được sử dụng.");
      }
      if (code === "23503") {
        throw new AppError("VALIDATION_FAILED", "Mã tỉnh/thành hoặc thông tin tham chiếu không hợp lệ.");
      }
      throw err;
    }
  }

  async listAuthorStories(authorId: string): Promise<AuthorStoryItem[]> {
    const res = await this.db.query<{
      id: string;
      slug: string;
      title: string;
      status: string;
      category: string;
      origin_declaration: string;
      ward_display_name: string;
      province_code: string;
      word_count: number;
      moderation_note: string | null;
      created_at: string | Date;
    }>(
      `SELECT s.id, s.slug, s.title, s.status, s.category, s.origin_declaration,
              s.ward_display_name, s.province_code, s.word_count, s.created_at,
              CASE
                WHEN s.status IN ('NEEDS_REVISION', 'REJECTED')
                THEN COALESCE(NULLIF(BTRIM(j.human_note), ''), NULLIF(BTRIM(j.ai_scores_json->>'reason_for_author'), ''))
                ELSE NULL
              END AS moderation_note
         FROM stories s
         LEFT JOIN LATERAL (
           SELECT human_note, ai_scores_json
             FROM moderation_jobs
            WHERE story_id = s.id
            ORDER BY created_at DESC
            LIMIT 1
         ) j ON true
        WHERE s.author_id = $1::uuid
        ORDER BY s.created_at DESC`,
      [authorId],
    );
    return res.rows.map((r) => ({
      ...r,
      created_at: new Date(r.created_at).toISOString(),
    }));
  }
}
