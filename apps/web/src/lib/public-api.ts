import {
  type AdminMetricsResponse,
  AdminMetricsResponseSchema,
  BUSINESS_RULES,
  type LocationType,
  type OriginDeclaration,
  type ProvinceInfo,
  type StoryCategory,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { cache } from "react";

const FETCH_TIMEOUT_MS = 5000;

export const ADMIN_TOKEN_COOKIE = "ngheke_admin_token";
export const ADMIN_REFRESH_COOKIE = "ngheke_admin_refresh";
export const ADMIN_SESSION_COOKIE = "ngheke_admin_session";

export interface PublicAuthorCard {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_system_account: boolean;
  is_founding_creator: boolean;
  is_deleted: boolean;
}

/**
 * Dữ liệu đọc thử 20% công khai cho Web SEO (khớp `GET /stories/:idOrSlug/preview`).
 * Tuyệt đối chỉ giữ phần đọc thử `hook_preview` và tọa độ hiển thị công khai.
 */
export interface PublicStoryPreview {
  id: string;
  slug: string;
  title: string;
  category: StoryCategory;
  origin_declaration: OriginDeclaration;
  location_type: LocationType;
  lat: number;
  lng: number;
  unlock_radius_m: number;
  province_code: string;
  province_name: string;
  ward_code: string | null;
  ward_display_name: string;
  place_label: string;
  hook_preview: string;
  word_count: number;
  reading_time_sec: number;
  cover_image_url: string | null;
  author: PublicAuthorCard;
  reaction_count: number;
  comment_count: number;
  published_at: string | null;
  unlock_options: {
    dom_lua_price: number | null;
  };
}

export interface PublicPlaceStoryCard {
  id: string;
  slug: string;
  title: string;
  category: StoryCategory;
  origin_declaration: OriginDeclaration;
  location_type: LocationType;
  lat: number;
  lng: number;
  unlock_radius_m: number;
  province_code: string;
  province_name: string;
  ward_code: string | null;
  ward_display_name: string;
  place_label: string;
  hook_preview: string;
  word_count: number;
  reading_time_sec: number;
  cover_image_url: string | null;
  author: PublicAuthorCard;
  reaction_count: number;
  comment_count: number;
  published_at: string;
}

export interface PublicPlaceStoriesPage {
  province_code: string;
  province_name: string;
  ward_code: string | null;
  items: PublicPlaceStoryCard[];
  next_cursor: string | null;
  is_sample: boolean;
  error?: string | null;
}

export type AdminReportReasonCode =
  | "ABOUT_ME_OR_MY_PLACE"
  | "ILLEGAL"
  | "DEFAMATION"
  | "SPAM"
  | "AI_SLOP"
  | "PLAGIARISM"
  | "WRONG_LOCATION"
  | "FACT_CORRECTION"
  | "OTHER";

export type AdminReportStatus = "OPEN" | "RESOLVED_ACTIONED" | "RESOLVED_DISMISSED";

export interface AdminReportItem {
  id: string;
  targetType: "STORY" | "COMMENT" | "USER";
  targetId: string;
  targetTitle: string;
  targetSlug: string | null;
  storyStatus: string | null;
  reasonCode: AdminReportReasonCode;
  note: string | null;
  status: AdminReportStatus;
  priority: number;
  autoHidden: boolean;
  reporterLabel: string;
  provinceName: string | null;
  createdAt: string;
  slaDeadlineAt: string | null;
}

export interface AdminReportsResult {
  items: AdminReportItem[];
  isSample: boolean;
  error: string | null;
}

export type AdminMetricsSnapshot = AdminMetricsResponse;

export interface AdminMetricsResult {
  metrics: AdminMetricsSnapshot | null;
  isSample: boolean;
  error: string | null;
}

export interface LegalSiteConfig {
  siteUrl: string;
  companyName: string;
  taxCode: string;
  companyAddress: string;
  contentManager: string;
  contactEmail: string;
  urgentEmail: string;
  hotline: string | null;
  mau21BadgeUrl: string | null;
  mau21BadgeImageUrl: string | null;
  mau21RegNumber: string | null;
  mau21IssuedDate: string | null;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
}

export const STORY_CATEGORY_LABELS: Record<StoryCategory, string> = {
  CULTURE_HISTORY: "Văn hóa & Lịch sử",
  STREET_LIFE: "Đời sống phố phường",
  LEGEND_MYSTERY: "Giai thoại & Kỳ bí",
};

export const ORIGIN_DECLARATION_LABELS: Record<OriginDeclaration, string> = {
  REAL_HISTORICAL: "Tư liệu có thật",
  ORAL_FOLKLORE: "Lời đồn truyền miệng",
  INSPIRED_FICTION: "Truyện sáng tác",
};

export const REPORT_REASON_LABELS: Record<AdminReportReasonCode, string> = {
  ABOUT_ME_OR_MY_PLACE: "Khẩn · Liên quan đến tôi / nơi ở",
  ILLEGAL: "Khẩn · Vi phạm pháp luật / Chủ quyền",
  DEFAMATION: "Bôi nhọ / Xâm phạm đời tư",
  SPAM: "Rác / Đăng lặp hàng loạt",
  AI_SLOP: "Nghi nội dung AI rác",
  PLAGIARISM: "Nghi sao chép / Đạo văn",
  WRONG_LOCATION: "Sai vị trí địa điểm",
  FACT_CORRECTION: "Góp ý đính chính tư liệu",
  OTHER: "Lý do khác",
};

const REPORT_PRIORITY_RANK: Record<AdminReportReasonCode, number> = {
  ABOUT_ME_OR_MY_PLACE: 0,
  ILLEGAL: 1,
  DEFAMATION: 2,
  PLAGIARISM: 3,
  WRONG_LOCATION: 4,
  AI_SLOP: 5,
  SPAM: 6,
  FACT_CORRECTION: 7,
  OTHER: 8,
};

function readRuntimeEnv(
  env: Record<string, string | undefined>,
  key: string,
): string | undefined {
  const val = env[key];
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : undefined;
}

export function isProductionEnv(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.NODE_ENV === "production";
}

export function parseSafeHttpsUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function parseSafeEmail(raw: string | undefined): string | null {
  if (!raw || raw.length > 254 || raw.includes("..")) return null;
  if (/[?&#/\s\\]/.test(raw)) return null;
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(raw) ? raw : null;
}

export function buildAdminAuthHeaders(cookiesLike: {
  token?: string | null;
  session?: string | null;
}): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = cookiesLike.token?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const session = cookiesLike.session?.trim();
  if (session) {
    headers["x-admin-session"] = session;
  }
  return headers;
}

export function getSiteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = readRuntimeEnv(env, "NEXT_PUBLIC_SITE_URL") ?? readRuntimeEnv(env, "SITE_URL");
  if (!raw) return "https://ngheke.vn";
  try {
    const parsed = new URL(raw);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    ) {
      return parsed.toString().replace(/\/+$/, "");
    }
  } catch {
    // Rơi về tên miền mặc định nếu biến môi trường không hợp lệ.
  }
  return "https://ngheke.vn";
}

export function getInternalApiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw = readRuntimeEnv(env, "API_INTERNAL_BASE_URL");
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().replace(/\/+$/, "");
    }
  } catch {
    return null;
  }
  return null;
}

export function getApiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const internal = getInternalApiBaseUrl(env);
  if (internal) return internal;
  if (isProductionEnv(env)) {
    return null;
  }
  const raw = readRuntimeEnv(env, "NEXT_PUBLIC_API_BASE_URL");
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().replace(/\/+$/, "");
    }
  } catch {
    return null;
  }
  return null;
}

export function readLegalSiteConfig(
  env: Record<string, string | undefined> = process.env,
): LegalSiteConfig {
  const contactEmail =
    parseSafeEmail(readRuntimeEnv(env, "NEXT_PUBLIC_CONTACT_EMAIL")) ??
    parseSafeEmail(readRuntimeEnv(env, "CONTACT_EMAIL")) ??
    "lienhe@ngheke.vn";
  const urgentEmail =
    parseSafeEmail(readRuntimeEnv(env, "NEXT_PUBLIC_URGENT_CONTACT_EMAIL")) ??
    parseSafeEmail(readRuntimeEnv(env, "URGENT_CONTACT_EMAIL")) ??
    contactEmail;

  return {
    siteUrl: getSiteUrl(env),
    companyName:
      readRuntimeEnv(env, "NEXT_PUBLIC_COMPANY_NAME") ??
      readRuntimeEnv(env, "COMPANY_NAME") ??
      "Công ty TNHH MTV Nghe Kể (đang cập nhật theo Giấy chứng nhận ĐKDN)",
    taxCode:
      readRuntimeEnv(env, "NEXT_PUBLIC_COMPANY_TAX_CODE") ??
      readRuntimeEnv(env, "COMPANY_TAX_CODE") ??
      "Đang cập nhật theo Giấy chứng nhận ĐKDN",
    companyAddress:
      readRuntimeEnv(env, "NEXT_PUBLIC_COMPANY_ADDRESS") ??
      readRuntimeEnv(env, "COMPANY_ADDRESS") ??
      "Việt Nam (cập nhật trụ sở chính thức trước ngày ra mắt công khai)",
    contentManager:
      readRuntimeEnv(env, "NEXT_PUBLIC_CONTENT_MANAGER") ??
      readRuntimeEnv(env, "CONTENT_MANAGER") ??
      "Người đại diện pháp luật — Phụ trách quản lý nội dung Nghe Kể",
    contactEmail,
    urgentEmail,
    hotline:
      readRuntimeEnv(env, "NEXT_PUBLIC_CONTACT_PHONE") ??
      readRuntimeEnv(env, "CONTACT_PHONE") ??
      null,
    mau21BadgeUrl:
      parseSafeHttpsUrl(readRuntimeEnv(env, "NEXT_PUBLIC_MAU21_BADGE_URL")) ??
      parseSafeHttpsUrl(readRuntimeEnv(env, "MAU21_BADGE_URL")),
    mau21BadgeImageUrl:
      parseSafeHttpsUrl(readRuntimeEnv(env, "NEXT_PUBLIC_MAU21_BADGE_IMAGE_URL")) ??
      parseSafeHttpsUrl(readRuntimeEnv(env, "MAU21_BADGE_IMAGE_URL")),
    mau21RegNumber:
      readRuntimeEnv(env, "NEXT_PUBLIC_MAU21_REG_NUMBER") ??
      readRuntimeEnv(env, "MAU21_REG_NUMBER") ??
      null,
    mau21IssuedDate:
      readRuntimeEnv(env, "NEXT_PUBLIC_MAU21_ISSUED_DATE") ??
      readRuntimeEnv(env, "MAU21_ISSUED_DATE") ??
      null,
    appStoreUrl: parseSafeHttpsUrl(readRuntimeEnv(env, "NEXT_PUBLIC_APP_STORE_URL")),
    playStoreUrl: parseSafeHttpsUrl(readRuntimeEnv(env, "NEXT_PUBLIC_PLAY_STORE_URL")),
  };
}

/** Chuẩn hóa chuỗi tiếng Việt sang slug không dấu, chữ thường, chỉ gồm `[a-z0-9-]`. */
export function toVietnameseSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Tạo slug chuẩn SEO cho một trong 34 tỉnh/thành Việt Nam. */
export function provinceToSlug(province: ProvinceInfo | string): string {
  if (typeof province === "string") {
    const byCode = VIETNAM_PROVINCES.find((p) => p.code === province.trim());
    return toVietnameseSlug(byCode ? byCode.name : province);
  }
  return toVietnameseSlug(province.name);
}

const PROVINCE_BY_SLUG = new Map<string, ProvinceInfo>(
  VIETNAM_PROVINCES.map((p) => [provinceToSlug(p), p]),
);

const PROVINCE_BY_CODE = new Map<string, ProvinceInfo>(
  VIETNAM_PROVINCES.map((p) => [p.code, p]),
);

/** Tra cứu thông tin tỉnh/thành theo slug đường dẫn `/tinh/[provinceSlug]`. */
export function findProvinceBySlug(slug: string): ProvinceInfo | null {
  const normalized = toVietnameseSlug(slug.trim());
  if (!normalized) return null;
  return PROVINCE_BY_SLUG.get(normalized) ?? null;
}

export function formatProvinceFullName(province: ProvinceInfo): string {
  return province.unitType === "THANH_PHO" ? `TP. ${province.name}` : `Tỉnh ${province.name}`;
}

/** Tạo slug phường/xã gắn mã `ward_code` (nếu có) để tránh trùng tên giữa các địa phương. */
export function buildWardSlug(wardDisplayName: string, wardCode?: string | null): string {
  const base = toVietnameseSlug(wardDisplayName);
  const code = wardCode?.trim().toLowerCase();
  if (code && /^[a-z0-9]+$/.test(code) && !base.endsWith(`-${code}`)) {
    return base ? `${base}-${code}` : code;
  }
  return base || code || "phuong-xa";
}

/** Tách `ward_code` từ `wardSlug` (hỗ trợ cả `/tinh/ha-noi/00001` và `/tinh/ha-noi/phuong-hoan-kiem-00001`). */
export function extractWardCodeFromSlug(wardSlug: string): string | null {
  const cleaned = wardSlug.trim();
  if (/^\d{3,8}$/.test(cleaned)) {
    return cleaned;
  }
  const trailing = cleaned.match(/-(\d{3,8})$/);
  return trailing?.[1] ?? null;
}

/** Chuyển JSON-LD sang chuỗi nhúng an toàn trong `<script type="application/ld+json">` (chống XSS). */
export function serializeSafeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

const SAMPLE_AUTHOR: PublicAuthorCard = {
  id: "00000000-0000-4000-8000-000000000001",
  username: "ban_bien_tap_nghe_ke",
  display_name: "Ban biên tập Nghe Kể",
  avatar_url: null,
  is_system_account: true,
  is_founding_creator: false,
  is_deleted: false,
};

/**
 * Bộ dữ liệu mẫu đọc thử (chỉ đúng 20% mở đầu) dùng khi môi trường phát triển/kiểm thử chưa nối API thật.
 */
export const SAMPLE_PUBLIC_STORIES: readonly PublicStoryPreview[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    slug: "tieng-rao-banh-gio-dem-mua-pho-co",
    title: "Tiếng rao bánh giò đêm mưa phố cổ",
    category: "STREET_LIFE",
    origin_declaration: "INSPIRED_FICTION",
    location_type: "FUZZY_ZONE",
    lat: 21.0324,
    lng: 105.8511,
    unlock_radius_m: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    province_code: "01",
    province_name: "Hà Nội",
    ward_code: "00001",
    ward_display_name: "Phường Hoàn Kiếm",
    place_label: "Khu vực phố cổ quanh hồ Hoàn Kiếm",
    hook_preview:
      "Cứ qua mười giờ đêm, khi phố phường quanh hồ Hoàn Kiếm đã thưa bóng xe cộ, tiếng rao bánh giò trầm ấm lại ngân lên dưới hàng cây sấu già. Dưới ánh đèn vàng hắt qua tán lá ướt mưa, người bán hàng luôn dừng lại trước bậc thềm cũ bên góc phố như giữ một lời hẹn lặng lẽ từ nhiều mùa thu trước.",
    word_count: 680,
    reading_time_sec: 210,
    cover_image_url: null,
    author: SAMPLE_AUTHOR,
    reaction_count: 42,
    comment_count: 9,
    published_at: "2026-11-15T12:00:00.000Z",
    unlock_options: { dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA },
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    slug: "chuyen-con-do-ben-song-huong",
    title: "Chuyện con đò sương sớm trên bến sông Hương",
    category: "CULTURE_HISTORY",
    origin_declaration: "REAL_HISTORICAL",
    location_type: "PUBLIC_LANDMARK",
    lat: 16.4637,
    lng: 107.5909,
    unlock_radius_m: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    province_code: "46",
    province_name: "Huế",
    ward_code: "19744",
    ward_display_name: "Phường Phú Xuân",
    place_label: "Bến đò cổ gần cầu Trường Tiền",
    hook_preview:
      "Khi sương mù còn phủ kín mặt nước sông Hương trước giờ gà gáy, những nhịp chèo khoan thai từng nối đôi bờ Nam Bắc bằng những điệu hò mái nhì dịu nhẹ. Người già ven sông vẫn nhớ tiếng chuông chùa Thiên Mụ ngân qua làn khói bếp trên khoang đò cũ.",
    word_count: 740,
    reading_time_sec: 230,
    cover_image_url: null,
    author: SAMPLE_AUTHOR,
    reaction_count: 35,
    comment_count: 6,
    published_at: "2026-11-16T08:30:00.000Z",
    unlock_options: { dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA },
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    slug: "ngon-hai-dang-tren-dao-song-tu-tay",
    title: "Ngọn hải đăng giữ biển trên đảo Song Tử Tây",
    category: "CULTURE_HISTORY",
    origin_declaration: "REAL_HISTORICAL",
    location_type: "PUBLIC_LANDMARK",
    lat: 11.4335,
    lng: 114.3315,
    unlock_radius_m: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    province_code: "56",
    province_name: "Khánh Hòa",
    ward_code: "22732",
    ward_display_name: "Đặc khu Trường Sa",
    place_label: "Khu vực hải đăng đảo Song Tử Tây",
    hook_preview:
      "Mỗi mùa gió chướng thổi qua quần đảo Trường Sa của Việt Nam, ánh đèn biển trên đảo Song Tử Tây lại quét từng vòng sáng đều đặn suốt đêm dài để dẫn lối cho tàu cá ngư dân về tránh sóng. Giữa tiếng gió mặn và tiếng chuông đổi ca, cuốn sổ trực đèn giữ trọn bao mùa biển lặng lẫn mùa giông.",
    word_count: 820,
    reading_time_sec: 250,
    cover_image_url: null,
    author: SAMPLE_AUTHOR,
    reaction_count: 64,
    comment_count: 14,
    published_at: "2026-11-18T06:00:00.000Z",
    unlock_options: { dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA },
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    slug: "goc-tra-da-duoi-tan-me-sai-gon",
    title: "Góc trà đá dưới tán me già buổi trưa Sài Gòn",
    category: "STREET_LIFE",
    origin_declaration: "ORAL_FOLKLORE",
    location_type: "FUZZY_ZONE",
    lat: 10.7769,
    lng: 106.7009,
    unlock_radius_m: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    province_code: "79",
    province_name: "Hồ Chí Minh",
    ward_code: "26734",
    ward_display_name: "Phường Sài Gòn",
    place_label: "Khu vực hàng me cổ thụ trung tâm",
    hook_preview:
      "Giữa trưa nắng gắt, chiếc bàn gỗ nhỏ đặt gọn dưới tán me già vẫn giữ thói quen để sẵn một bình trà đá mát lạnh cho người đi đường dừng chân. Những câu chuyện vụn vặt của chú sửa đồng hồ và cô bán báo từng giúp bao người xa quê thấy mình thân thuộc với thành phố này.",
    word_count: 610,
    reading_time_sec: 190,
    cover_image_url: null,
    author: SAMPLE_AUTHOR,
    reaction_count: 29,
    comment_count: 5,
    published_at: "2026-11-19T09:15:00.000Z",
    unlock_options: { dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA },
  },
];

function sanitizeStoryPreview(raw: Record<string, unknown>): PublicStoryPreview | null {
  if (typeof raw.slug !== "string" || typeof raw.title !== "string") return null;
  const hook =
    typeof raw.hook_preview === "string"
      ? raw.hook_preview
      : typeof raw.hook_preview_content === "string"
        ? raw.hook_preview_content
        : "";
  if (!hook) return null;

  const rawAuthor = (raw.author ?? {}) as Record<string, unknown>;
  const rawUnlock = (raw.unlock_options ?? {}) as Record<string, unknown>;
  const provinceCode = typeof raw.province_code === "string" ? raw.province_code : "01";
  const provinceInfo = PROVINCE_BY_CODE.get(provinceCode);

  const wardCodeRaw = typeof raw.ward_code === "string" ? raw.ward_code.trim() : "";
  const domLuaPrice =
    rawUnlock.dom_lua_price === null
      ? null
      : typeof rawUnlock.dom_lua_price === "number" && Number.isFinite(rawUnlock.dom_lua_price)
        ? rawUnlock.dom_lua_price
        : BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA;

  return {
    id: typeof raw.id === "string" ? raw.id : raw.slug,
    slug: raw.slug,
    title: raw.title,
    category:
      raw.category === "CULTURE_HISTORY" ||
      raw.category === "STREET_LIFE" ||
      raw.category === "LEGEND_MYSTERY"
        ? raw.category
        : "CULTURE_HISTORY",
    origin_declaration:
      raw.origin_declaration === "REAL_HISTORICAL" ||
      raw.origin_declaration === "ORAL_FOLKLORE" ||
      raw.origin_declaration === "INSPIRED_FICTION"
        ? raw.origin_declaration
        : "ORAL_FOLKLORE",
    location_type: raw.location_type === "PUBLIC_LANDMARK" ? "PUBLIC_LANDMARK" : "FUZZY_ZONE",
    lat: typeof raw.lat === "number" ? raw.lat : (provinceInfo?.centerLat ?? 21.0285),
    lng: typeof raw.lng === "number" ? raw.lng : (provinceInfo?.centerLng ?? 105.8542),
    unlock_radius_m:
      typeof raw.unlock_radius_m === "number" && raw.unlock_radius_m > 0
        ? raw.unlock_radius_m
        : BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    province_code: provinceCode,
    province_name:
      typeof raw.province_name === "string"
        ? raw.province_name
        : (provinceInfo?.name ?? provinceCode),
    ward_code: wardCodeRaw.length > 0 ? wardCodeRaw : null,
    ward_display_name:
      typeof raw.ward_display_name === "string" ? raw.ward_display_name : "Khu vực địa phương",
    place_label: typeof raw.place_label === "string" ? raw.place_label : "Địa điểm câu chuyện",
    hook_preview: hook,
    word_count:
      typeof raw.word_count === "number" && raw.word_count > 0
        ? raw.word_count
        : BUSINESS_RULES.STORY_MIN_WORDS,
    reading_time_sec:
      typeof raw.reading_time_sec === "number" && raw.reading_time_sec > 0
        ? raw.reading_time_sec
        : 180,
    cover_image_url:
      typeof raw.cover_image_url === "string" ? parseSafeHttpsUrl(raw.cover_image_url) : null,
    author: {
      id: typeof rawAuthor.id === "string" ? rawAuthor.id : SAMPLE_AUTHOR.id,
      username: typeof rawAuthor.username === "string" ? rawAuthor.username : "nguoi_ke",
      display_name:
        typeof rawAuthor.display_name === "string" ? rawAuthor.display_name : "Người kể ẩn danh",
      avatar_url:
        typeof rawAuthor.avatar_url === "string" ? parseSafeHttpsUrl(rawAuthor.avatar_url) : null,
      is_system_account: Boolean(rawAuthor.is_system_account),
      is_founding_creator: Boolean(rawAuthor.is_founding_creator),
      is_deleted: Boolean(rawAuthor.is_deleted),
    },
    reaction_count: typeof raw.reaction_count === "number" ? raw.reaction_count : 0,
    comment_count: typeof raw.comment_count === "number" ? raw.comment_count : 0,
    published_at: typeof raw.published_at === "string" ? raw.published_at : null,
    unlock_options: {
      dom_lua_price: domLuaPrice,
    },
  };
}

const fetchPublicStoryPreviewCached = cache(
  async (
    trimmedSlug: string,
    baseUrl: string | null,
    doFetch: typeof fetch,
  ): Promise<PublicStoryPreview | null> => {
    if (!baseUrl) {
      if (isProductionEnv()) {
        return null;
      }
      return (
        SAMPLE_PUBLIC_STORIES.find((s) => s.slug === trimmedSlug || s.id === trimmedSlug) ?? null
      );
    }

    try {
      const res = await doFetch(`${baseUrl}/stories/${encodeURIComponent(trimmedSlug)}/preview`, {
        method: "GET",
        headers: { Accept: "application/json" },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (res.status === 404 || !res.ok) {
        return null;
      }
      const json = (await res.json()) as Record<string, unknown>;
      return sanitizeStoryPreview(json);
    } catch {
      return null;
    }
  },
);

export async function fetchPublicStoryPreview(
  slug: string,
  options: { apiBaseUrl?: string | null; fetchImpl?: typeof fetch } = {},
): Promise<PublicStoryPreview | null> {
  const trimmed = slug.trim();
  if (!trimmed) return null;

  const baseUrl = options.apiBaseUrl !== undefined ? options.apiBaseUrl : getApiBaseUrl();
  const doFetch = options.fetchImpl ?? globalThis.fetch;
  return fetchPublicStoryPreviewCached(trimmed, baseUrl, doFetch);
}

const fetchPlaceStoriesCached = cache(
  async (
    provinceCode: string,
    wardCode: string | null,
    cursor: string,
    limit: number,
    baseUrl: string | null,
    doFetch: typeof fetch,
  ): Promise<PublicPlaceStoriesPage> => {
    const province = PROVINCE_BY_CODE.get(provinceCode);
    const provinceName = province?.name ?? provinceCode;

    if (!baseUrl) {
      if (isProductionEnv()) {
        return {
          province_code: provinceCode,
          province_name: provinceName,
          ward_code: wardCode,
          items: [],
          next_cursor: null,
          is_sample: false,
          error: "Thiếu cấu hình API_INTERNAL_BASE_URL trên môi trường production.",
        };
      }

      const filtered = SAMPLE_PUBLIC_STORIES.filter(
        (s) => s.province_code === provinceCode && (!wardCode || s.ward_code === wardCode),
      ).map<PublicPlaceStoryCard>((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        category: s.category,
        origin_declaration: s.origin_declaration,
        location_type: s.location_type,
        lat: s.lat,
        lng: s.lng,
        unlock_radius_m: s.unlock_radius_m,
        province_code: s.province_code,
        province_name: s.province_name,
        ward_code: s.ward_code,
        ward_display_name: s.ward_display_name,
        place_label: s.place_label,
        hook_preview: s.hook_preview,
        word_count: s.word_count,
        reading_time_sec: s.reading_time_sec,
        cover_image_url: s.cover_image_url,
        author: s.author,
        reaction_count: s.reaction_count,
        comment_count: s.comment_count,
        published_at: s.published_at ?? "2026-11-15T12:00:00.000Z",
      }));
      return {
        province_code: provinceCode,
        province_name: provinceName,
        ward_code: wardCode,
        items: filtered,
        next_cursor: null,
        is_sample: true,
        error: null,
      };
    }

    const query = new URLSearchParams();
    if (wardCode) query.set("ward_code", wardCode);
    if (cursor) query.set("cursor", cursor);
    if (limit > 0) query.set("limit", String(limit));
    const qs = query.toString();
    const url = `${baseUrl}/places/${encodeURIComponent(provinceCode)}/stories${qs ? `?${qs}` : ""}`;

    try {
      const res = await doFetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        return {
          province_code: provinceCode,
          province_name: provinceName,
          ward_code: wardCode,
          items: [],
          next_cursor: null,
          is_sample: false,
          error: `Không tải được danh sách truyện địa phương từ API (HTTP ${res.status}).`,
        };
      }
      const json = (await res.json()) as {
        province_code?: string;
        province_name?: string;
        ward_code?: string | null;
        items?: Array<Record<string, unknown>>;
        next_cursor?: string | null;
      };
      const items = (json.items ?? [])
        .map((item) => sanitizeStoryPreview(item))
        .filter((item): item is PublicStoryPreview => item !== null)
        .map<PublicPlaceStoryCard>((s) => ({
          id: s.id,
          slug: s.slug,
          title: s.title,
          category: s.category,
          origin_declaration: s.origin_declaration,
          location_type: s.location_type,
          lat: s.lat,
          lng: s.lng,
          unlock_radius_m: s.unlock_radius_m,
          province_code: s.province_code,
          province_name: s.province_name,
          ward_code: s.ward_code,
          ward_display_name: s.ward_display_name,
          place_label: s.place_label,
          hook_preview: s.hook_preview,
          word_count: s.word_count,
          reading_time_sec: s.reading_time_sec,
          cover_image_url: s.cover_image_url,
          author: s.author,
          reaction_count: s.reaction_count,
          comment_count: s.comment_count,
          published_at: s.published_at ?? "2026-11-15T12:00:00.000Z",
        }));

      return {
        province_code: json.province_code ?? provinceCode,
        province_name: json.province_name ?? provinceName,
        ward_code: json.ward_code ?? wardCode,
        items,
        next_cursor: json.next_cursor ?? null,
        is_sample: false,
        error: null,
      };
    } catch {
      return {
        province_code: provinceCode,
        province_name: provinceName,
        ward_code: wardCode,
        items: [],
        next_cursor: null,
        is_sample: false,
        error: "Không kết nối được API để tải danh sách truyện địa phương.",
      };
    }
  },
);

export async function fetchPlaceStories(
  provinceCode: string,
  options: {
    wardCode?: string | null;
    cursor?: string;
    limit?: number;
    apiBaseUrl?: string | null;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<PublicPlaceStoriesPage> {
  const wardCode = options.wardCode?.trim() || null;
  const cursor = options.cursor?.trim() || "";
  const limit =
    typeof options.limit === "number" && Number.isFinite(options.limit) && options.limit > 0
      ? Math.trunc(options.limit)
      : 0;
  const baseUrl = options.apiBaseUrl !== undefined ? options.apiBaseUrl : getApiBaseUrl();
  const doFetch = options.fetchImpl ?? globalThis.fetch;

  return fetchPlaceStoriesCached(provinceCode, wardCode, cursor, limit, baseUrl, doFetch);
}

export function sortAdminReportsByPriority(items: readonly AdminReportItem[]): AdminReportItem[] {
  return [...items].sort((a, b) => {
    const aOpen = a.status === "OPEN" ? 0 : 1;
    const bOpen = b.status === "OPEN" ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;

    if (a.priority !== b.priority) return a.priority - b.priority;

    const aRank = REPORT_PRIORITY_RANK[a.reasonCode] ?? 99;
    const bRank = REPORT_PRIORITY_RANK[b.reasonCode] ?? 99;
    if (aRank !== bRank) return aRank - bRank;

    return Date.parse(a.createdAt) - Date.parse(b.createdAt);
  });
}

export function computeReportSla(
  createdAtIso: string,
  nowMs: number = Date.now(),
  slaDeadlineIso?: string | null,
): {
  deadlineIso: string;
  remainingMs: number;
  isOverdue: boolean;
  labelVi: string;
} {
  const slaMs = BUSINESS_RULES.MODERATION_SLA_HOURS * 60 * 60 * 1000;
  const parsedDeadline = slaDeadlineIso ? Date.parse(slaDeadlineIso) : Number.NaN;
  const createdMs = Number.isNaN(Date.parse(createdAtIso)) ? nowMs : Date.parse(createdAtIso);
  const deadlineMs = Number.isNaN(parsedDeadline) ? createdMs + slaMs : parsedDeadline;
  const remainingMs = deadlineMs - nowMs;
  const isOverdue = remainingMs < 0;
  const absMinutes = Math.max(0, Math.round(Math.abs(remainingMs) / 60_000));
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  const labelVi = isOverdue
    ? `Quá hạn ${hours}g ${minutes}p`
    : `Còn ${hours}g ${minutes}p / ${BUSINESS_RULES.MODERATION_SLA_HOURS}g`;

  return {
    deadlineIso: new Date(deadlineMs).toISOString(),
    remainingMs,
    isOverdue,
    labelVi,
  };
}

export function buildSampleAdminReports(nowMs: number = Date.now()): AdminReportItem[] {
  const slaMs = BUSINESS_RULES.MODERATION_SLA_HOURS * 60 * 60 * 1000;
  const hoursAgo = (h: number) => {
    const createdMs = nowMs - h * 60 * 60 * 1000;
    return {
      createdAt: new Date(createdMs).toISOString(),
      slaDeadlineAt: new Date(createdMs + slaMs).toISOString(),
    };
  };
  const r3 = hoursAgo(8);
  const r1 = hoursAgo(2.5);
  const r2 = hoursAgo(5);
  const r4 = hoursAgo(30);

  return [
    {
      id: "sample-rep-003",
      targetType: "COMMENT",
      targetId: "comment-sample-1",
      targetTitle: "Bình luận dưới bài 'Tiếng rao bánh giò đêm mưa phố cổ'",
      targetSlug: "tieng-rao-banh-gio-dem-mua-pho-co",
      storyStatus: null,
      reasonCode: "SPAM",
      note: "Đăng lặp nội dung không liên quan.",
      status: "OPEN",
      priority: 3,
      autoHidden: false,
      reporterLabel: "Thành viên đã xác thực (•••812)",
      provinceName: "Hà Nội",
      createdAt: r3.createdAt,
      slaDeadlineAt: r3.slaDeadlineAt,
    },
    {
      id: "sample-rep-001",
      targetType: "STORY",
      targetId: "story-sample-urgent",
      targetTitle: "Chuyện căn nhà cũ cuối con hẻm nhỏ",
      targetSlug: "chuyen-can-nha-cu-cuoi-con-hem-nho",
      storyStatus: "HIDDEN_PENDING_REVIEW",
      reasonCode: "ABOUT_ME_OR_MY_PLACE",
      note: "Cư dân phản ánh chi tiết dễ nhận diện nhà riêng gia đình đang sinh sống.",
      status: "OPEN",
      priority: 1,
      autoHidden: true,
      reporterLabel: "Cư dân đã xác thực (•••309)",
      provinceName: "Hà Nội",
      createdAt: r1.createdAt,
      slaDeadlineAt: r1.slaDeadlineAt,
    },
    {
      id: "sample-rep-002",
      targetType: "STORY",
      targetId: "story-sample-illegal",
      targetTitle: "Lời đồn sai sự thật về di tích địa phương",
      targetSlug: null,
      storyStatus: "PUBLISHED",
      reasonCode: "ILLEGAL",
      note: "Cần rà soát thông tin pháp lý và nguồn tư liệu ngay trong khung SLA.",
      status: "OPEN",
      priority: 2,
      autoHidden: false,
      reporterLabel: "Thành viên đã xác thực (•••540)",
      provinceName: "Đà Nẵng",
      createdAt: r2.createdAt,
      slaDeadlineAt: r2.slaDeadlineAt,
    },
    {
      id: "sample-rep-004",
      targetType: "STORY",
      targetId: "story-sample-resolved",
      targetTitle: "Chuyện con đò sương sớm trên bến sông Hương",
      targetSlug: "chuyen-con-do-ben-song-huong",
      storyStatus: "PUBLISHED",
      reasonCode: "FACT_CORRECTION",
      note: "Góp ý năm xây dựng cầu cổ đã được biên tập viên kiểm tra.",
      status: "RESOLVED_ACTIONED",
      priority: 3,
      autoHidden: false,
      reporterLabel: "Thành viên đã xác thực (•••221)",
      provinceName: "Huế",
      createdAt: r4.createdAt,
      slaDeadlineAt: r4.slaDeadlineAt,
    },
  ];
}

function normalizeReasonCode(raw: unknown): AdminReportReasonCode {
  const allowed: AdminReportReasonCode[] = [
    "ABOUT_ME_OR_MY_PLACE",
    "ILLEGAL",
    "DEFAMATION",
    "SPAM",
    "AI_SLOP",
    "PLAGIARISM",
    "WRONG_LOCATION",
    "FACT_CORRECTION",
    "OTHER",
  ];
  return typeof raw === "string" && allowed.includes(raw as AdminReportReasonCode)
    ? (raw as AdminReportReasonCode)
    : "OTHER";
}

function defaultPriorityForReason(reason: AdminReportReasonCode): number {
  if (reason === "ABOUT_ME_OR_MY_PLACE") return 1;
  if (reason === "ILLEGAL") return 2;
  return 3;
}

function mapRawReport(raw: Record<string, unknown>, idx: number): AdminReportItem {
  const status =
    raw.status === "RESOLVED_ACTIONED" || raw.status === "RESOLVED_DISMISSED"
      ? raw.status
      : "OPEN";
  const targetType =
    raw.target_type === "COMMENT" || raw.target_type === "USER"
      ? raw.target_type
      : raw.targetType === "COMMENT" || raw.targetType === "USER"
        ? raw.targetType
        : "STORY";
  const reasonCode = normalizeReasonCode(raw.reason_code ?? raw.reasonCode);
  const targetId = String(raw.target_id ?? raw.targetId ?? "");
  const targetTitle =
    typeof raw.target_title === "string" && raw.target_title.trim().length > 0
      ? raw.target_title
      : typeof raw.targetTitle === "string" && raw.targetTitle.trim().length > 0
        ? raw.targetTitle
        : targetId || "Đối tượng báo cáo";
  const targetSlug =
    typeof raw.target_slug === "string" && raw.target_slug.trim().length > 0
      ? raw.target_slug.trim()
      : typeof raw.targetSlug === "string" && raw.targetSlug.trim().length > 0
        ? raw.targetSlug.trim()
        : null;
  const storyStatus =
    typeof raw.story_status === "string" && raw.story_status.trim().length > 0
      ? raw.story_status.trim()
      : typeof raw.storyStatus === "string" && raw.storyStatus.trim().length > 0
        ? raw.storyStatus.trim()
        : null;
  const priority =
    typeof raw.priority === "number" && Number.isFinite(raw.priority)
      ? raw.priority
      : defaultPriorityForReason(reasonCode);
  // Đọc trung thực cờ `story_auto_hidden` từ API; tuyệt đối không tự suy diễn từ `reason_code`.
  const autoHidden =
    typeof raw.story_auto_hidden === "boolean"
      ? raw.story_auto_hidden
      : typeof raw.auto_hidden === "boolean"
        ? raw.auto_hidden
        : typeof raw.autoHidden === "boolean"
          ? raw.autoHidden
          : false;
  const reporterLabel =
    typeof raw.reporter_label === "string" && raw.reporter_label.trim().length > 0
      ? raw.reporter_label
      : typeof raw.reporterLabel === "string" && raw.reporterLabel.trim().length > 0
        ? raw.reporterLabel
        : typeof raw.reporter_id === "string" && raw.reporter_id.trim().length > 0
          ? `Tài khoản ${raw.reporter_id.slice(0, 8)}`
          : "Tài khoản đã xác thực";
  const slaDeadlineAt =
    typeof raw.sla_deadline_at === "string" && raw.sla_deadline_at.trim().length > 0
      ? raw.sla_deadline_at
      : typeof raw.slaDeadlineAt === "string" && raw.slaDeadlineAt.trim().length > 0
        ? raw.slaDeadlineAt
        : null;

  return {
    id: String(raw.id ?? `report-${idx}`),
    targetType,
    targetId,
    targetTitle,
    targetSlug,
    storyStatus,
    reasonCode,
    note: typeof raw.note === "string" ? raw.note : null,
    status,
    priority,
    autoHidden,
    reporterLabel,
    provinceName:
      typeof raw.province_name === "string"
        ? raw.province_name
        : typeof raw.provinceName === "string"
          ? raw.provinceName
          : null,
    createdAt:
      typeof raw.created_at === "string"
        ? raw.created_at
        : typeof raw.createdAt === "string"
          ? raw.createdAt
          : new Date().toISOString(),
    slaDeadlineAt,
  };
}

export async function fetchAdminReports(
  options: {
    apiBaseUrl?: string | null;
    fetchImpl?: typeof fetch;
    headers?: Record<string, string>;
  } = {},
): Promise<AdminReportsResult> {
  const baseUrl = options.apiBaseUrl !== undefined ? options.apiBaseUrl : getApiBaseUrl();
  if (!baseUrl) {
    if (isProductionEnv()) {
      return {
        items: [],
        isSample: false,
        error: "Thiếu cấu hình API_INTERNAL_BASE_URL trên môi trường production.",
      };
    }
    return {
      items: sortAdminReportsByPriority(buildSampleAdminReports()),
      isSample: true,
      error: null,
    };
  }

  const doFetch = options.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${baseUrl}/admin/reports`, {
      method: "GET",
      headers: { Accept: "application/json", ...options.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {
        items: [],
        isSample: false,
        error: `Không tải được danh sách báo cáo từ API (HTTP ${res.status}).`,
      };
    }
    const body = (await res.json()) as
      | { items?: Array<Record<string, unknown>> }
      | Array<Record<string, unknown>>;
    const rawItems = Array.isArray(body) ? body : (body.items ?? []);
    return {
      items: sortAdminReportsByPriority(rawItems.map(mapRawReport)),
      isSample: false,
      error: null,
    };
  } catch {
    return {
      items: [],
      isSample: false,
      error: "Không kết nối được API quản trị để tải hàng báo cáo.",
    };
  }
}

export function buildSampleAdminMetrics(): AdminMetricsSnapshot {
  return {
    weekly_completed_reads: 418,
    dau: 124,
    mau: 640,
    total_unlocks_7d: 466,
    field_unlock_ratio_7d: 0.3305,
    location_consent_rate: 0.74,
    pending_moderation_count: 4,
    median_moderation_wait_minutes: 270,
    open_urgent_reports_count: 2,
    generated_at: "2026-11-24T08:00:00.000Z",
  };
}

export async function fetchAdminMetrics(
  options: {
    apiBaseUrl?: string | null;
    fetchImpl?: typeof fetch;
    headers?: Record<string, string>;
  } = {},
): Promise<AdminMetricsResult> {
  const baseUrl = options.apiBaseUrl !== undefined ? options.apiBaseUrl : getApiBaseUrl();
  if (!baseUrl) {
    if (isProductionEnv()) {
      return {
        metrics: null,
        isSample: false,
        error: "Thiếu cấu hình API_INTERNAL_BASE_URL trên môi trường production.",
      };
    }
    return {
      metrics: buildSampleAdminMetrics(),
      isSample: true,
      error: null,
    };
  }

  const doFetch = options.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${baseUrl}/admin/metrics`, {
      method: "GET",
      headers: { Accept: "application/json", ...options.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {
        metrics: null,
        isSample: false,
        error: `Không tải được bảng chỉ số từ API (HTTP ${res.status}).`,
      };
    }
    const raw = (await res.json()) as unknown;
    const parsed = AdminMetricsResponseSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        metrics: null,
        isSample: false,
        error: "Dữ liệu chỉ số trả về từ API không khớp AdminMetricsResponseSchema.",
      };
    }

    return {
      metrics: parsed.data,
      isSample: false,
      error: null,
    };
  } catch {
    return {
      metrics: null,
      isSample: false,
      error: "Không kết nối được API quản trị để tải chỉ số vận hành.",
    };
  }
}
