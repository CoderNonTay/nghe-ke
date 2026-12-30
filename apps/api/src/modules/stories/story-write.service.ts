import { isIP } from "node:net";
import { ConflictException, Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  CreateStoryInputSchema,
  type HardRuleIssue,
  type LocationType,
  type ModerationCalibrationFlag,
  ModerationCalibrationFlagSchema,
  OriginDeclarationSchema,
  type OriginDeclaration,
  type SensitiveTopicFlag,
  StoryCategorySchema,
  type StoryCategory,
  checkTier1HardRules,
  computeDisplayLocation,
  countWords,
  cutStoryPreview,
  detectSensitiveTopics,
} from "@nghe-ke/shared";
import { latLngToCell } from "h3-js";
import { z } from "zod";
import { type Clock, SYSTEM_CLOCK, vnDayStartUtc } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { WebRevalidateClient } from "../../common/web-revalidate.client.js";
import { MapRefreshScheduler } from "../geo/map-refresh.scheduler.js";

export const UpdateStoryInputSchema = z.object({
  title: z.string().trim().min(5).max(BUSINESS_RULES.STORY_TITLE_MAX_CHARS).optional(),
  category: StoryCategorySchema.optional(),
  originDeclaration: OriginDeclarationSchema.optional(),
  sourceNote: z.string().trim().max(500).nullable().optional(),
  wardCode: z.string().trim().min(1).max(16).nullable().optional(),
  wardDisplayName: z.string().trim().min(2).max(80).optional(),
  placeLabel: z.string().trim().min(2).max(120).optional(),
  bodyContent: z.string().trim().min(100).optional(),
  pasteRatio: z.number().min(0).max(1).optional(),
  composeSeconds: z.number().int().min(0).optional(),
});
export type UpdateStoryInput = z.infer<typeof UpdateStoryInputSchema>;

export interface StoredTierFlags {
  tier1_issues: HardRuleIssue[];
  sensitive_topics: SensitiveTopicFlag[];
  behavior_flags: {
    high_paste: boolean;
    posts_24h: number;
    provinces_24h: number;
    multi_province_burst: boolean;
  };
  /** Cờ leo thang 1 chiều APPROVE → REVIEW từ Pha 2B System-1 Jev và đường dự phòng cloud (docs/06 §5.7, docs/11 §3.2). */
  calibration_flags?: ModerationCalibrationFlag[];
  author_trust_level_at_score?: number;
  is_fallback?: boolean;
}

export interface PendingStoryRevision {
  title: string;
  category: StoryCategory;
  origin_declaration: OriginDeclaration;
  source_note: string | null;
  ward_code: string | null;
  ward_display_name: string;
  place_label: string;
  body_content: string;
  hook_preview_content: string;
  word_count: number;
  reading_time_sec: number;
  submitted_at?: string;
}

const PendingStoryRevisionSchema = z.object({
  title: z.string().min(1),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  source_note: z.string().nullable(),
  ward_code: z.string().nullable(),
  ward_display_name: z.string().min(1),
  place_label: z.string().min(1),
  body_content: z.string().min(1),
  hook_preview_content: z.string().min(1),
  word_count: z.number().int().positive(),
  reading_time_sec: z.number().int().positive(),
  submitted_at: z.string().optional(),
});

export function parsePendingRevision(raw: unknown): PendingStoryRevision | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const parsed = PendingStoryRevisionSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function normalizeCalibrationFlags(
  rawFlags?: readonly unknown[],
  isFallback?: boolean,
): ModerationCalibrationFlag[] {
  const seen = new Set<ModerationCalibrationFlag>();
  if (Array.isArray(rawFlags)) {
    for (const item of rawFlags) {
      const parsed = ModerationCalibrationFlagSchema.safeParse(item);
      if (parsed.success) {
        seen.add(parsed.data);
      }
    }
  }
  if (isFallback === true) {
    seen.add("fallback_uncalibrated");
  }
  return Array.from(seen);
}

export interface SubmitStoryResult {
  id: string;
  job_id: string | null;
  status: string;
  sensitive_topic_count: number;
  idempotent: boolean;
}

export interface UpdateStoryResult {
  id: string;
  job_id: string | null;
  status: string;
  pending_revision: boolean;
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
    @Optional() @Inject(MapRefreshScheduler) private readonly mapRefresh?: MapRefreshScheduler,
    @Optional() @Inject(WebRevalidateClient) private readonly webRevalidate?: WebRevalidateClient,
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
          calibration_flags: [],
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

  async updateStory(params: {
    authorId: string;
    storyId: string;
    rawBody: unknown;
    ip: string | null;
    userAgent: string | null;
  }): Promise<UpdateStoryResult> {
    const parsed = UpdateStoryInputSchema.parse(params.rawBody);
    const hasEditableField =
      parsed.title !== undefined ||
      parsed.category !== undefined ||
      parsed.originDeclaration !== undefined ||
      parsed.sourceNote !== undefined ||
      parsed.wardCode !== undefined ||
      parsed.wardDisplayName !== undefined ||
      parsed.placeLabel !== undefined ||
      parsed.bodyContent !== undefined;
    if (!hasEditableField) {
      throw new AppError("VALIDATION_FAILED", "Cần cung cấp ít nhất một trường nội dung cần cập nhật.");
    }

    const authorId = params.authorId.trim().toLowerCase();
    const storyId = params.storyId.trim().toLowerCase();
    const safeIp = sanitizeIpAddress(params.ip);
    const now = this.clock.now();
    const nowIso = now.toISOString();

    return this.db.transaction(async (tx) => {
      // Khóa ví trước `users` và `stories` theo bất biến chống deadlock `wallets → users → stories`.
      const walletLock = await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [authorId]);
      if (walletLock.rows.length !== 1) {
        throw new AppError("FORBIDDEN", "Tài khoản chưa có ví hợp lệ để chỉnh sửa truyện.");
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
        throw new AppError("FORBIDDEN", "Tài khoản không được phép chỉnh sửa truyện.");
      }
      if (!author.phone_verified_at) {
        throw new AppError(
          "PHONE_VERIFICATION_REQUIRED",
          "Vui lòng xác thực số điện thoại và xác nhận đủ 16 tuổi trước khi chỉnh sửa truyện.",
        );
      }
      if (author.posting_suspended_until && new Date(author.posting_suspended_until) > now) {
        throw new AppError(
          "POSTING_SUSPENDED",
          "Quyền đăng và sửa truyện của bạn đang tạm khóa; vui lòng thử lại sau khi hết thời hạn.",
          { posting_suspended_until: new Date(author.posting_suspended_until).toISOString() },
        );
      }

      const existingRes = await tx.query<{
        id: string;
        author_id: string;
        status: string;
        title: string;
        category: StoryCategory;
        origin_declaration: OriginDeclaration;
        source_note: string | null;
        location_type: LocationType;
        ward_code: string | null;
        ward_display_name: string;
        place_label: string;
        full_body_content: string;
        pending_revision_json: unknown;
      }>(
        `SELECT s.id,
                s.author_id,
                s.status,
                s.title,
                s.category,
                s.origin_declaration,
                s.source_note,
                s.location_type,
                s.ward_code,
                s.ward_display_name,
                s.place_label,
                b.full_body_content,
                b.pending_revision_json
           FROM stories s
           JOIN story_bodies b ON b.story_id = s.id
          WHERE s.id = $1::uuid
          FOR UPDATE OF s`,
        [storyId],
      );
      const existing = existingRes.rows[0];
      if (!existing || existing.status === "REMOVED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }
      if (existing.author_id.toLowerCase() !== authorId) {
        throw new AppError("FORBIDDEN", "Bạn không có quyền chỉnh sửa câu chuyện này.");
      }
      if (
        existing.status !== "DRAFT" &&
        existing.status !== "NEEDS_REVISION" &&
        existing.status !== "PUBLISHED"
      ) {
        throw new ConflictException("Không thể chỉnh sửa câu chuyện ở trạng thái hiện tại.");
      }

      const existingPending =
        existing.status === "PUBLISHED" ? parsePendingRevision(existing.pending_revision_json) : null;
      const baseTitle = existingPending?.title ?? existing.title;
      const baseCategory = existingPending?.category ?? existing.category;
      const baseOriginDeclaration = existingPending?.origin_declaration ?? existing.origin_declaration;
      const baseSourceNote = existingPending ? existingPending.source_note : existing.source_note;
      const baseWardCode = existingPending ? existingPending.ward_code : existing.ward_code;
      const baseWardDisplayName = existingPending?.ward_display_name ?? existing.ward_display_name;
      const basePlaceLabel = existingPending?.place_label ?? existing.place_label;
      const baseBody = existingPending?.body_content ?? existing.full_body_content;

      const nextTitle = (parsed.title ?? baseTitle).normalize("NFC");
      const nextCategory = parsed.category ?? baseCategory;
      const nextOriginDeclaration = parsed.originDeclaration ?? baseOriginDeclaration;
      const nextSourceNote =
        parsed.sourceNote !== undefined
          ? parsed.sourceNote
            ? parsed.sourceNote.normalize("NFC")
            : null
          : baseSourceNote;
      const nextWardCode = parsed.wardCode !== undefined ? parsed.wardCode : baseWardCode;
      const nextWardDisplayName = (parsed.wardDisplayName ?? baseWardDisplayName).normalize("NFC");
      const nextPlaceLabel = (parsed.placeLabel ?? basePlaceLabel).normalize("NFC");
      const nextBody = (parsed.bodyContent ?? baseBody).normalize("NFC");

      if (
        nextOriginDeclaration === "REAL_HISTORICAL" &&
        (!nextSourceNote || nextSourceNote.trim().length < 5)
      ) {
        throw new AppError(
          "VALIDATION_FAILED",
          "Truyện gắn nhãn Tư liệu / Có thật bắt buộc ghi rõ nguồn tham khảo.",
        );
      }

      const words = countWords(nextBody);
      if (words < BUSINESS_RULES.STORY_MIN_WORDS || words > BUSINESS_RULES.STORY_MAX_WORDS) {
        throw new AppError(
          "VALIDATION_FAILED",
          `Truyện cần dài từ ${BUSINESS_RULES.STORY_MIN_WORDS} đến ${BUSINESS_RULES.STORY_MAX_WORDS} từ (hiện có ${words} từ).`,
          { word_count: words, min_words: BUSINESS_RULES.STORY_MIN_WORDS, max_words: BUSINESS_RULES.STORY_MAX_WORDS },
        );
      }

      const moderationBody = composeModerationBody(
        nextBody,
        nextPlaceLabel,
        nextSourceNote,
        nextWardDisplayName,
      );
      const tier1Issues = checkTier1HardRules({
        title: nextTitle,
        body: moderationBody,
        locationType: existing.location_type,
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

      const sensitiveTopics = detectSensitiveTopics({ title: nextTitle, body: moderationBody });
      const preview = cutStoryPreview(nextBody);

      const burstRes = await tx.query<{ posts_24h: number; provinces_24h: number }>(
        `SELECT count(*)::int AS posts_24h, count(DISTINCT s2.province_code)::int AS provinces_24h
           FROM stories s0
           JOIN stories s2
             ON s2.author_id = s0.author_id
            AND s2.created_at >= $2::timestamptz - INTERVAL '24 hours'
            AND s2.created_at <= $2::timestamptz
          WHERE s0.id = $1::uuid`,
        [storyId, nowIso],
      );
      const posts24h = Math.max(1, burstRes.rows[0]?.posts_24h ?? 0);
      const provinces24h = Math.max(1, burstRes.rows[0]?.provinces_24h ?? 0);
      const pasteRatio = parsed.pasteRatio ?? 0;

      const tierFlags: StoredTierFlags = {
        tier1_issues: [],
        sensitive_topics: sensitiveTopics,
        behavior_flags: {
          high_paste: pasteRatio >= BUSINESS_RULES.MODERATION_PASTE_RATIO_AUTO_REJECT_MIN,
          posts_24h: posts24h,
          provinces_24h: provinces24h,
          multi_province_burst: provinces24h > 3,
        },
        calibration_flags: [],
      };

      // Giữ nguyên tuyệt đối `display_geog`, `unlock_radius_m`, `h3_res7`, `h3_res9` theo docs/06:L152.
      let resultStatus: string;
      let pendingRevision: boolean;

      if (existing.status === "DRAFT" || existing.status === "NEEDS_REVISION") {
        await tx.query(
          `UPDATE stories
              SET title = $2,
                  category = $3,
                  origin_declaration = $4,
                  source_note = $5,
                  ward_code = $6,
                  ward_display_name = $7,
                  place_label = $8,
                  hook_preview_content = $9,
                  word_count = $10::int,
                  reading_time_sec = $11::int,
                  status = 'PENDING_MODERATION',
                  updated_at = $12::timestamptz
            WHERE id = $1::uuid`,
          [
            storyId,
            nextTitle,
            nextCategory,
            nextOriginDeclaration,
            nextSourceNote,
            nextWardCode,
            nextWardDisplayName,
            nextPlaceLabel,
            preview.previewText,
            preview.totalWordCount,
            preview.estimatedReadingSeconds,
            nowIso,
          ],
        );

        await tx.query(
          `UPDATE story_bodies
              SET full_body_content = $2,
                  pending_revision_json = NULL
            WHERE story_id = $1::uuid`,
          [storyId, nextBody],
        );
        resultStatus = "PENDING_MODERATION";
        pendingRevision = false;
      } else {
        // Truyện đang PUBLISHED: giữ bản công khai hiện tại, lưu bản sửa vào `pending_revision_json` (docs/15:L1726).
        const revisionPayload = {
          title: nextTitle,
          category: nextCategory,
          origin_declaration: nextOriginDeclaration,
          source_note: nextSourceNote,
          ward_code: nextWardCode,
          ward_display_name: nextWardDisplayName,
          place_label: nextPlaceLabel,
          body_content: nextBody,
          hook_preview_content: preview.previewText,
          word_count: preview.totalWordCount,
          reading_time_sec: preview.estimatedReadingSeconds,
          submitted_at: nowIso,
        };
        await tx.query(
          `UPDATE story_bodies
              SET pending_revision_json = $2::jsonb
            WHERE story_id = $1::uuid`,
          [storyId, JSON.stringify(revisionPayload)],
        );
        await tx.query(
          `UPDATE stories
              SET updated_at = $2::timestamptz
            WHERE id = $1::uuid`,
          [storyId, nowIso],
        );
        resultStatus = "PUBLISHED";
        pendingRevision = true;
      }

      // Đóng mọi việc kiểm duyệt đang mở chưa duyệt tay của truyện này (đặc biệt khi sửa truyện PUBLISHED nhiều lần)
      // để không đẻ job mồ côi gây bão cảnh báo MODERATION_QUEUE_STALE và vô hiệu hóa lease cũ.
      await tx.query(
        `UPDATE moderation_jobs
            SET job_status = 'DONE',
                leased_by = NULL,
                lease_until = NULL,
                human_note = COALESCE(human_note, 'Bị thay thế bởi bản chỉnh sửa mới hơn của tác giả.')
          WHERE story_id = $1::uuid
            AND human_final_verdict IS NULL
            AND job_status IN ('QUEUED', 'LEASED', 'SCORED', 'FAILED')`,
        [storyId],
      );

      const jobRes = await tx.query<{ id: string }>(
        `INSERT INTO moderation_jobs (story_id, job_status, tier_flags, created_at)
         VALUES ($1::uuid, 'QUEUED', $2::jsonb, $3::timestamptz)
         RETURNING id`,
        [storyId, JSON.stringify(tierFlags), nowIso],
      );

      await tx.query(
        `INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent, reference_id, created_at)
         VALUES ($1::uuid, 'STORY_UPDATED', $2::inet, $3, $4::uuid, $5::timestamptz)`,
        [
          authorId,
          safeIp,
          params.userAgent ? params.userAgent.slice(0, 300) : null,
          storyId,
          nowIso,
        ],
      );

      return {
        id: storyId,
        job_id: jobRes.rows[0]?.id ?? null,
        status: resultStatus,
        pending_revision: pendingRevision,
      };
    });
  }

  /**
   * Tác giả tự gỡ truyện (`DELETE /api/v1/stories/:id`, docs/06 §5.3, docs/15:L1727 & TECH-P0-08).
   * - Rào Q4 bắt buộc: từ chối `409` nếu đã có người đọc khác mở khóa trả phí (`DOM_LUA` / `XU_VANG`).
   * - Khi hợp lệ: đặt `status = 'REMOVED'`, xóa cứng `story_bodies` & `story_embeddings`,
   *   GIỮ NGUYÊN `story_locations_private` 24 tháng để `PurgeJob` dọn theo luật,
   *   gọi `mapRefresh.markDirty()` và `webRevalidate.revalidateStory(...)`.
   */
  async deleteStory(params: {
    authorId: string;
    storyId: string;
  }): Promise<{ ok: true }> {
    const authorId = params.authorId.trim().toLowerCase();
    const storyId = params.storyId.trim().toLowerCase();
    const nowIso = this.clock.now().toISOString();

    const committed = await this.db.transaction(async (tx) => {
      await tx.query(`SELECT 1 FROM wallets WHERE user_id = $1::uuid FOR UPDATE`, [authorId]);

      const storyRes = await tx.query<{
        id: string;
        author_id: string;
        status: string;
        slug: string;
        province_code: string;
      }>(
        `SELECT id, author_id, status, slug, province_code
           FROM stories
          WHERE id = $1::uuid
          FOR UPDATE`,
        [storyId],
      );
      const story = storyRes.rows[0];
      if (!story || story.status === "REMOVED") {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }
      if (story.author_id.toLowerCase() !== authorId) {
        throw new AppError("FORBIDDEN", "Bạn không có quyền gỡ câu chuyện này.");
      }

      // Rào Q4 bảo vệ người đọc đã mở khóa trả phí (DOM_LUA / XU_VANG).
      const paidUnlockRes = await tx.query<{ has_paid_unlock: boolean }>(
        `SELECT EXISTS (
           SELECT 1
             FROM story_unlocks
            WHERE story_id = $1::uuid
              AND user_id <> $2::uuid
              AND unlock_method IN ('DOM_LUA', 'XU_VANG')
         ) AS has_paid_unlock`,
        [storyId, authorId],
      );
      if (paidUnlockRes.rows[0]?.has_paid_unlock === true) {
        throw new ConflictException(
          "Không thể gỡ câu chuyện vì đã có người đọc mở khóa trả phí. Nếu phát hiện lỗi nghiêm trọng, vui lòng báo cáo quản trị viên.",
        );
      }

      await tx.query(`DELETE FROM story_bodies WHERE story_id = $1::uuid`, [storyId]);
      await tx.query(`DELETE FROM story_embeddings WHERE story_id = $1::uuid`, [storyId]);
      await tx.query(
        `UPDATE stories
            SET status = 'REMOVED',
                removed_reason = 'AUTHOR_DELETED',
                hook_preview_content = '',
                updated_at = $2::timestamptz
          WHERE id = $1::uuid`,
        [storyId, nowIso],
      );
      await tx.query(
        `UPDATE moderation_jobs
            SET job_status = 'DONE',
                human_note = 'AUTHOR_DELETED',
                leased_by = NULL,
                lease_until = NULL
          WHERE story_id = $1::uuid
            AND job_status IN ('QUEUED', 'LEASED', 'SCORED')`,
        [storyId],
      );
      // GIỮ NGUYÊN story_locations_private cho tới khi PurgeJob xóa cứng sau 24 tháng.

      return {
        wasPublished: story.status === "PUBLISHED",
        slug: story.slug,
        provinceCode: story.province_code,
      };
    });

    this.mapRefresh?.markDirty();
    if (committed.wasPublished) {
      void this.webRevalidate
        ?.revalidateStory({ slug: committed.slug, provinceCode: committed.provinceCode })
        .catch(() => {});
    }

    return { ok: true };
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
