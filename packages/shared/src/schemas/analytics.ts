import { z } from "zod";
import { VALID_PROVINCE_CODES } from "../provinces.js";

/**
 * Danh mục cố định 20 tên sự kiện đo lường nội bộ Phase 1A (đúng 100% docs/13 mục 6 & docs/15 S6-04).
 * Tệp thuần trình duyệt / React Native — không phụ thuộc module Node hay biến môi trường.
 */
export const ALLOWED_ANALYTICS_EVENTS = [
  "app_open",
  "sign_in_completed",
  "phone_verified",
  "location_prompt_shown",
  "location_permission_result",
  "map_pin_tapped",
  "preview_viewed",
  "unlock_gate_shown",
  "story_unlocked",
  "scan_nearby",
  "pocket_claimed",
  "story_read_completed",
  "reaction_added",
  "comment_posted",
  "follow_added",
  "share_card_created",
  "quest_claimed",
  "story_submitted",
  "story_moderated",
  "report_submitted",
] as const;

export type AllowedAnalyticsEvent = (typeof ALLOWED_ANALYTICS_EVENTS)[number];
export const AllowedAnalyticsEventSchema = z.enum(ALLOWED_ANALYTICS_EVENTS);
export const ALLOWED_ANALYTICS_EVENT_SET: ReadonlySet<string> = new Set(ALLOWED_ANALYTICS_EVENTS);

export const ALLOWED_DISTANCE_BUCKETS = [
  "in_zone",
  "under_1km",
  "1_to_10km",
  "over_10km",
] as const;

export type DistanceBucket = (typeof ALLOWED_DISTANCE_BUCKETS)[number];
export const DistanceBucketSchema = z.enum(ALLOWED_DISTANCE_BUCKETS);
const ALLOWED_DISTANCE_BUCKET_SET: ReadonlySet<string> = new Set(ALLOWED_DISTANCE_BUCKETS);

/**
 * Danh sách khóa / token nhạy cảm bị cắt bỏ hoàn toàn ở mọi cấp lồng nhau
 * trước khi ghi vào bảng `analytics_events`.
 */
export const FORBIDDEN_ANALYTICS_PROP_KEYS = [
  "lat",
  "lng",
  "lon",
  "latitude",
  "longitude",
  "coord",
  "coords",
  "coordinate",
  "coordinates",
  "h3_res9",
  "geohash",
  "gps",
  "raw_location",
  "phone",
  "phone_number",
  "mobile",
  "email",
  "cccd",
  "cmnd",
  "citizen_id",
  "bank_account",
  "raw_submitted_geog",
  "full_body_content",
  "full_body",
  "story_body",
  "address",
  "token",
  "authorization",
  "cookie",
  "secret",
  "password",
  "ip",
  "ip_address",
  "imei",
  "idfa",
  "gaid",
  "bssid",
  "ssid",
] as const;

const FORBIDDEN_ANALYTICS_PROP_KEY_SET: ReadonlySet<string> = new Set(
  FORBIDDEN_ANALYTICS_PROP_KEYS.map((key) => key.toLowerCase()),
);
const DANGEROUS_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_KEY_TOKENS = new Set([
  "lat",
  "lng",
  "lon",
  "latitude",
  "longitude",
  "coord",
  "coords",
  "coordinate",
  "coordinates",
  "geog",
  "geohash",
  "gps",
  "phone",
  "mobile",
  "email",
  "cccd",
  "cmnd",
  "citizen",
  "bank",
  "address",
  "token",
  "authorization",
  "cookie",
  "secret",
  "password",
  "ip",
  "imei",
  "idfa",
  "gaid",
  "bssid",
  "ssid",
]);

const UUID_EXACT_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WKT_POINT_IN_TEXT_REGEX = /\bPOINT\s*(?:Z|M|ZM)?\s*\([^)]+\)/gi;
const COORD_PAIR_IN_TEXT_REGEX =
  /(?<![\d.])-?\d{1,3}\.\d{4,}\s*[,;\s]\s*-?\d{1,3}\.\d{4,}(?![\d.])/g;
const EMAIL_IN_TEXT_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const VN_CCCD_12_IN_TEXT_REGEX = /(?<!\d)0\d{11}(?!\d)/g;
const VN_PHONE_IN_TEXT_REGEX = /(?<!\d)(?:\+?84|0)[35789](?:[\s.-]?\d){8}(?!\d)/g;

export const ANALYTICS_MAX_BATCH_SIZE = 50;
const MAX_SANITIZE_DEPTH = 6;
const MAX_KEYS_PER_OBJECT = 30;
const MAX_ARRAY_ITEMS = 30;
const MAX_STRING_LENGTH = 500;

function isForbiddenAnalyticsKey(rawKey: string): boolean {
  const trimmed = rawKey.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (DANGEROUS_OBJECT_KEYS.has(lower)) return true;
  if (FORBIDDEN_ANALYTICS_PROP_KEY_SET.has(lower)) return true;
  if (lower.includes("h3_res9") || lower.includes("h3res9")) return true;
  const tokens = trimmed
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (tokens.includes("h3") && tokens.includes("res9")) return true;
  const joined = tokens.join("_");
  if (
    joined.includes("raw_location") ||
    joined.includes("full_body") ||
    joined.includes("story_body")
  ) {
    return true;
  }
  return tokens.some((tok) => FORBIDDEN_KEY_TOKENS.has(tok));
}

function scrubAnalyticsString(value: string): string {
  const truncated = value.length > MAX_STRING_LENGTH ? value.slice(0, MAX_STRING_LENGTH) : value;
  if (UUID_EXACT_REGEX.test(truncated.trim())) {
    return truncated;
  }
  return truncated
    .replace(WKT_POINT_IN_TEXT_REGEX, "[REDACTED]")
    .replace(COORD_PAIR_IN_TEXT_REGEX, "[REDACTED]")
    .replace(EMAIL_IN_TEXT_REGEX, "[REDACTED]")
    .replace(VN_CCCD_12_IN_TEXT_REGEX, "[REDACTED]")
    .replace(VN_PHONE_IN_TEXT_REGEX, "[REDACTED]");
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sanitizeValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null) return null;
  if (typeof value === "string") return scrubAnalyticsString(value);
  if (typeof value === "boolean") return value;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (depth >= MAX_SANITIZE_DEPTH) return undefined;

  if (Array.isArray(value)) {
    if (seen.has(value)) return undefined;
    seen.add(value);
    const out: unknown[] = [];
    for (const item of value.slice(0, MAX_ARRAY_ITEMS)) {
      const cleaned = sanitizeValue(item, depth + 1, seen);
      if (cleaned !== undefined) {
        out.push(cleaned);
      }
    }
    return out;
  }

  if (isPlainRecord(value)) {
    if (seen.has(value)) return undefined;
    seen.add(value);
    return sanitizeRecord(value, depth + 1, seen);
  }

  return undefined;
}

function sanitizeRecord(
  record: Record<string, unknown>,
  depth: number,
  seen: WeakSet<object>,
): Record<string, unknown> {
  const out = Object.create(null) as Record<string, unknown>;
  let keyCount = 0;
  for (const [rawKey, rawVal] of Object.entries(record)) {
    if (keyCount >= MAX_KEYS_PER_OBJECT) break;
    if (isForbiddenAnalyticsKey(rawKey)) {
      continue;
    }

    const normalizedKey = rawKey.trim().toLowerCase();
    if (normalizedKey === "distance_bucket") {
      if (typeof rawVal === "string" && ALLOWED_DISTANCE_BUCKET_SET.has(rawVal)) {
        out[rawKey] = rawVal;
        keyCount += 1;
      }
      continue;
    }

    if (normalizedKey === "province_code") {
      if (typeof rawVal === "string") {
        const code = rawVal.trim();
        if (VALID_PROVINCE_CODES.has(code)) {
          out[rawKey] = code;
          keyCount += 1;
        }
      }
      continue;
    }

    const cleaned = sanitizeValue(rawVal, depth, seen);
    if (cleaned !== undefined) {
      out[rawKey] = cleaned;
      keyCount += 1;
    }
  }
  return { ...out };
}

/**
 * Hàm thuần làm sạch thuộc tính sự kiện đo lường:
 * - Duyệt đệ quy xóa sạch mọi khóa thuộc `FORBIDDEN_ANALYTICS_PROP_KEYS` (không phân biệt hoa/thường).
 * - Khóa `distance_bucket` chỉ chấp nhận 4 ngưỡng chuẩn (`in_zone`, `under_1km`, `1_to_10km`, `over_10km`).
 */
export function sanitizeAnalyticsProps(raw: unknown): Record<string, unknown> {
  if (!isPlainRecord(raw)) {
    return {};
  }
  const seen = new WeakSet<object>();
  seen.add(raw);
  return sanitizeRecord(raw, 0, seen);
}

/**
 * Mỗi mục sự kiện trong lô `POST /analytics/events`.
 * `event_name` chấp nhận chuỗi bất kỳ (tối đa 48 ký tự) để sự kiện lạ từ bản app cũ/mới
 * được bỏ qua êm ở tầng service mà không làm hỏng cả lô.
 */
export const AnalyticsEventItemSchema = z.object({
  event_name: z.string().trim().min(1, "Thiếu tên sự kiện.").max(48, "Tên sự kiện tối đa 48 ký tự."),
  props: z.record(z.unknown()).optional().default({}),
  anon_id: z.string().trim().min(1).max(64).optional(),
  occurred_at: z.string().datetime().optional(),
});
export type AnalyticsEventItem = z.infer<typeof AnalyticsEventItemSchema>;

export const AnalyticsBatchBodySchema = z.object({
  anon_id: z.string().trim().min(1).max(64).optional(),
  events: z
    .array(AnalyticsEventItemSchema)
    .min(1, "Lô sự kiện phải có ít nhất 1 mục.")
    .max(ANALYTICS_MAX_BATCH_SIZE, `Mỗi lô chỉ chấp nhận tối đa ${ANALYTICS_MAX_BATCH_SIZE} sự kiện.`),
});
export type AnalyticsBatchBody = z.infer<typeof AnalyticsBatchBodySchema>;

export const AnalyticsBatchResponseSchema = z.object({
  accepted: z.number().int().min(0),
  ignored: z.number().int().min(0),
});
export type AnalyticsBatchResponse = z.infer<typeof AnalyticsBatchResponseSchema>;

export const AdminMetricsResponseSchema = z.object({
  weekly_completed_reads: z.number().int().min(0),
  dau: z.number().int().min(0),
  mau: z.number().int().min(0),
  total_unlocks_7d: z.number().int().min(0),
  field_unlock_ratio_7d: z.number().min(0).max(1),
  location_consent_rate: z.number().min(0).max(1),
  pending_moderation_count: z.number().int().min(0),
  median_moderation_wait_minutes: z.number().min(0),
  open_urgent_reports_count: z.number().int().min(0),
  generated_at: z.string().datetime(),
});
export type AdminMetricsResponse = z.infer<typeof AdminMetricsResponseSchema>;
