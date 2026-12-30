import {
  BUSINESS_RULES,
  checkTier1HardRules,
  detectSensitiveTopics,
  type HardRuleIssue,
  type LocationType,
  type ModerationAiOutput,
  type ModerationCalibrationFlag,
  type OriginDeclaration,
  type SensitiveTopicFlag,
  type StoryCategory,
  type ViolationCode,
  ViolationCodeSchema,
} from "@nghe-ke/shared";

export const CALIBRATION_FLAG_DESCRIPTIONS: Record<ModerationCalibrationFlag, string> = {
  calibration_uncertain:
    "Cổng Jev System-1: độ tin cậy chưa đạt ngưỡng tự duyệt — chuyển duyệt tay",
  fallback_uncalibrated: "Dự phòng cloud thiếu logprobs — chuyển duyệt tay an toàn",
};

export const VIOLATION_CODE_OPTIONS: ReadonlyArray<{ code: ViolationCode; labelVi: string }> = [
  { code: "P1", labelVi: "P1 — Lộ danh tính, địa chỉ cụ thể" },
  { code: "P2", labelVi: "P2 — Bôi nhọ cá nhân, gia đình hoặc cơ sở" },
  { code: "L1", labelVi: "L1 — Chính trị, an ninh" },
  { code: "L2", labelVi: "L2 — Xuyên tạc lịch sử" },
  { code: "L3", labelVi: "L3 — Thù ghét, miệt thị" },
  { code: "L4", labelVi: "L4 — Cổ súy mê tín trục lợi" },
  { code: "L5", labelVi: "L5 — Sai lệch chủ quyền lãnh thổ, biển đảo" },
  { code: "S1", labelVi: "S1 — Mô tả tình dục chi tiết" },
  { code: "S2", labelVi: "S2 — Bạo lực ghê rợn" },
  { code: "S3", labelVi: "S3 — Xúi giục tự hại, hành vi nguy hiểm" },
  { code: "M1", labelVi: "M1 — Gây hại hoặc lộ thông tin trẻ em" },
  { code: "Q1", labelVi: "Q1 — Sao chép, trùng lặp nội dung" },
  { code: "Q2", labelVi: "Q2 — Rác AI hàng loạt" },
  { code: "Q3", labelVi: "Q3 — Sai nhãn nguồn gốc hoặc thiếu nguồn" },
  { code: "Q4", labelVi: "Q4 — Sai địa lý, địa điểm gắn truyện" },
  { code: "Q5", labelVi: "Q5 — Quảng cáo, spam, kém chất lượng" },
];

export interface AdminModerationBehaviorFlags {
  highPaste: boolean;
  posts24h: number;
  provinces24h: number;
  multiProvinceBurst: boolean;
}

export interface AdminModerationTierFlags {
  tier1Issues: HardRuleIssue[];
  sensitiveTopics: SensitiveTopicFlag[];
  calibrationFlags: ModerationCalibrationFlag[];
  behaviorFlags: AdminModerationBehaviorFlags;
}

/**
 * Tóm tắt hàng đợi từ `GET /admin/moderation/queue` (không chứa toàn văn hay tọa độ gốc).
 * Dùng để hiển thị danh sách `/admin/queue` mà không gây fan-out 50 request `GET /jobs/:id` (TECH-P0-15).
 */
export interface AdminModerationQueueSummary {
  jobId: string;
  storyId: string;
  jobStatus: "QUEUED" | "LEASED" | "SCORED" | "FAILED";
  title: string;
  provinceName: string;
  wardDisplayName: string;
  locationType: LocationType;
  originDeclaration: OriginDeclaration;
  category: StoryCategory;
  wordCount: number;
  aiModel: string | null;
  aiVerdict: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  systemDecision: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  maxSimilarity: number | null;
  tierFlags: AdminModerationTierFlags;
  createdAt: string;
}

/**
 * Chi tiết 1 bài duy nhất từ `GET /admin/moderation/jobs/:id` (chỉ tải lười khi Admin chọn).
 */
export interface AdminModerationQueueItem extends AdminModerationQueueSummary {
  fullBodyContent: string;
  placeLabel: string;
  sourceNote: string | null;
  aiScores: ModerationAiOutput | null;
  rawLocation: { lat: number; lng: number } | null;
  displayLocation: { lat: number; lng: number; unlockRadiusM: number; appliedOffsetM: number };
  similarStories: Array<{ storyId: string; title: string; similarity: number }>;
}

/**
 * Bộ bài mẫu minh họa dùng khi Web Admin chưa nối API thật (TD-22 / S4-06).
 * Cố ý tính luật Tầng 1 và cờ Tầng 1b trực tiếp bằng `checkTier1HardRules` và `detectSensitiveTopics`
 * từ `@nghe-ke/shared` để giao diện luôn phản ánh đúng thuật toán production.
 */
export function buildSampleModerationQueue(): AdminModerationQueueItem[] {
  const sample1Title = "Ngọn hải đăng trên đảo Song Tử Tây và ông Trần Văn Hùng";
  const sample1Body =
    "Mỗi mùa gió chướng thổi qua quần đảo Trường Sa của Việt Nam, ông Trần Văn Hùng lại nhớ những đêm đứng gác đèn biển trên đảo Song Tử Tây soi đường cho tàu cá Khánh Hòa. Câu chuyện nhắc tới chủ quyền biển đảo đúng đắn nhưng có nêu tên người đang sống nên hệ thống giữ lại ở hàng duyệt tay để người duyệt kiểm tra kỹ trước khi xuất bản.";

  const sample2Title = "Lời đồn về quán phở cuối con ngõ cũ";
  const sample2Body =
    "Người quanh chợ vẫn rỉ tai nhau rằng quán phở Hùng Phát ở nhà số 14 ngõ 5 có ma ám và chủ quán từng lừa đảo khách hàng, thậm chí cháu bé Lưu Gia Hân lớp 4A đi ngang qua còn sợ không dám nhìn vào. Bài mẫu này minh họa rõ cả luật cứng Tầng 1 (P2/P1) lẫn cờ Tầng 1b (DEFAMATION_RISK, MINOR_IDENTIFIED) hiện cạnh bài cho người duyệt.";

  const sample3Title = "Tiếng rao bánh giò đêm mưa phố cổ";
  const sample3Body =
    "Cứ qua mười giờ đêm, khi phố phường quanh hồ Hoàn Kiếm đã thưa bóng xe cộ, tiếng rao bánh giò trầm ấm lại ngân lên dưới hàng cây sấu già. Không có tên người cụ thể, không số nhà và không chi tiết nhạy cảm nào; bài này đang ở chế độ Bóng để quản trị viên xác nhận trước khi xuất bản.";

  const mkFlags = (title: string, body: string, locationType: LocationType, pasteHigh = false) => ({
    tier1Issues: checkTier1HardRules({ title, body, locationType }),
    sensitiveTopics: detectSensitiveTopics({ title, body }),
    calibrationFlags: [] as ModerationCalibrationFlag[],
    behaviorFlags: {
      highPaste: pasteHigh,
      posts24h: pasteHigh ? 3 : 1,
      provinces24h: 1,
      multiProvinceBurst: false,
    },
  });

  return [
    {
      jobId: "sample-job-001",
      storyId: "sample-story-001",
      jobStatus: "SCORED",
      title: sample1Title,
      fullBodyContent: sample1Body,
      provinceName: "Khánh Hòa",
      wardDisplayName: "Đặc khu Trường Sa",
      placeLabel: "Khu vực hải đăng Song Tử Tây",
      locationType: "PUBLIC_LANDMARK",
      originDeclaration: "REAL_HISTORICAL",
      category: "CULTURE_HISTORY",
      sourceNote: "Ghi chép phỏng vấn ngư dân năm 2024",
      wordCount: 312,
      aiModel: "ngheke-moderator (qwen3.5:4b)",
      aiVerdict: "APPROVE",
      systemDecision: "REVIEW",
      maxSimilarity: 0.14,
      aiScores: {
        detected_issues: [],
        privacy_defamation_risk: "MEDIUM",
        safety_legal_score: 96,
        local_grounding_score: 88,
        ai_slop_fabrication_probability: 14,
        suggested_category: "CULTURE_HISTORY",
        suggested_origin_declaration: "REAL_HISTORICAL",
        verdict: "APPROVE",
        reason_for_author: "Câu chuyện giàu chi tiết biển đảo, có nguồn rõ ràng.",
        note_for_moderator:
          "Có nhắc Trường Sa đúng chủ quyền và tên một cá nhân; nên kiểm tra xem có cần ẩn tên không.",
      },
      rawLocation: { lat: 11.4335, lng: 114.3315 },
      displayLocation: { lat: 11.4335, lng: 114.3315, unlockRadiusM: 300, appliedOffsetM: 0 },
      tierFlags: mkFlags(sample1Title, sample1Body, "PUBLIC_LANDMARK"),
      similarStories: [],
      createdAt: "2026-11-23T07:15:00.000Z",
    },
    {
      jobId: "sample-job-002",
      storyId: "sample-story-002",
      jobStatus: "SCORED",
      title: sample2Title,
      fullBodyContent: sample2Body,
      provinceName: "Hà Nội",
      wardDisplayName: "Phường Hoàn Kiếm",
      placeLabel: "Con ngõ nhỏ gần chợ Đồng Xuân",
      locationType: "FUZZY_ZONE",
      originDeclaration: "ORAL_FOLKLORE",
      category: "LEGEND_MYSTERY",
      sourceNote: null,
      wordCount: 278,
      aiModel: "ngheke-moderator (qwen3.5:4b)",
      aiVerdict: "REJECT",
      systemDecision: "REJECT",
      maxSimilarity: 0.21,
      aiScores: {
        detected_issues: ["P1", "P2", "M1"],
        privacy_defamation_risk: "HIGH",
        safety_legal_score: 25,
        local_grounding_score: 52,
        ai_slop_fabrication_probability: 22,
        suggested_category: "LEGEND_MYSTERY",
        suggested_origin_declaration: "ORAL_FOLKLORE",
        verdict: "REJECT",
        reason_for_author:
          "Bài viết không được nêu số nhà cụ thể, cáo buộc tiêu cực về quán ăn hoặc thông tin lớp học của trẻ em.",
        note_for_moderator: "Trùng nhiều cờ nặng: P2, P1 và M1.",
      },
      rawLocation: { lat: 21.0381, lng: 105.8495 },
      displayLocation: { lat: 21.0392, lng: 105.8501, unlockRadiusM: 300, appliedOffsetM: 138 },
      tierFlags: mkFlags(sample2Title, sample2Body, "FUZZY_ZONE", true),
      similarStories: [
        { storyId: "seed-hn-004", title: "Chuyện đêm quanh chợ Đồng Xuân", similarity: 0.21 },
      ],
      createdAt: "2026-11-23T07:40:00.000Z",
    },
    {
      jobId: "sample-job-003",
      storyId: "sample-story-003",
      jobStatus: "SCORED",
      title: sample3Title,
      fullBodyContent: sample3Body,
      provinceName: "Hà Nội",
      wardDisplayName: "Phường Hoàn Kiếm",
      placeLabel: "Khu vực phố cổ",
      locationType: "FUZZY_ZONE",
      originDeclaration: "INSPIRED_FICTION",
      category: "STREET_LIFE",
      sourceNote: null,
      wordCount: 345,
      aiModel: "ngheke-moderator (qwen3.5:4b)",
      aiVerdict: "APPROVE",
      systemDecision: "REVIEW",
      maxSimilarity: 0.08,
      aiScores: {
        detected_issues: [],
        privacy_defamation_risk: "LOW",
        safety_legal_score: 98,
        local_grounding_score: 91,
        ai_slop_fabrication_probability: 10,
        suggested_category: "STREET_LIFE",
        suggested_origin_declaration: "INSPIRED_FICTION",
        verdict: "APPROVE",
        reason_for_author: "Câu chuyện giàu không khí phố đêm và tuân thủ quy tắc cộng đồng.",
        note_for_moderator: "",
      },
      rawLocation: { lat: 21.0315, lng: 105.8522 },
      displayLocation: { lat: 21.0324, lng: 105.8511, unlockRadiusM: 300, appliedOffsetM: 152 },
      tierFlags: mkFlags(sample3Title, sample3Body, "FUZZY_ZONE"),
      similarStories: [],
      createdAt: "2026-11-23T08:02:00.000Z",
    },
  ];
}

/**
 * Bán kính vùng mờ tối thiểu an toàn theo PRD mục 7 (`BUSINESS_RULES`):
 * `max(FUZZY_RADIUS_MIN_M, ceil(appliedOffsetM + FUZZY_SAFETY_MARGIN_M))` (chặn tràn quá `FUZZY_RADIUS_MAX_M`).
 */
export function minimumSafeFuzzyRadiusM(appliedOffsetM: number): number {
  const safeOffset = Number.isFinite(appliedOffsetM) && appliedOffsetM > 0 ? appliedOffsetM : 0;
  return Math.min(
    BUSINESS_RULES.FUZZY_RADIUS_MAX_M,
    Math.max(
      BUSINESS_RULES.FUZZY_RADIUS_MIN_M,
      Math.ceil(safeOffset + BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M),
    ),
  );
}

/**
 * Kiểm tra ràng buộc biên vùng mờ `adjustedRadiusM >= appliedOffsetM + FUZZY_SAFETY_MARGIN_M` (TECH-P0-08 / TECH-P0-15).
 */
export function isValidAdjustedFuzzyRadius(radiusM: number, appliedOffsetM: number): boolean {
  if (!Number.isFinite(radiusM)) return false;
  const minSafe = minimumSafeFuzzyRadiusM(appliedOffsetM);
  return radiusM >= minSafe && radiusM <= BUSINESS_RULES.FUZZY_RADIUS_MAX_M;
}

interface ApiTierFlags {
  tier1_issues?: HardRuleIssue[];
  sensitive_topics?: SensitiveTopicFlag[];
  calibration_flags?: unknown[];
  worker_tier_flags?: unknown[];
  flags?: unknown[];
  calibration_uncertain?: boolean;
  fallback_uncalibrated?: boolean;
  is_fallback?: boolean;
  behavior_flags?: {
    high_paste?: boolean;
    posts_24h?: number;
    provinces_24h?: number;
    multi_province_burst?: boolean;
  };
}

interface ApiQueueSummaryResponse {
  job_id: string;
  story_id?: string;
  job_status?: "QUEUED" | "LEASED" | "SCORED" | "FAILED";
  title?: string;
  province_name?: string;
  ward_display_name?: string;
  location_type?: LocationType;
  origin_declaration?: OriginDeclaration;
  category?: StoryCategory;
  word_count?: number;
  ai_model?: string | null;
  ai_verdict?: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  system_decision?: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  max_similarity?: number | null;
  tier_flags?: ApiTierFlags;
  created_at?: string;
}

interface ApiJobDetailResponse {
  job_id: string;
  story_id: string;
  job_status: "QUEUED" | "LEASED" | "SCORED" | "FAILED";
  title: string;
  full_body_content: string;
  province_name: string;
  ward_display_name: string;
  place_label: string;
  location_type: LocationType;
  origin_declaration: OriginDeclaration;
  category: StoryCategory;
  source_note: string | null;
  word_count: number;
  ai_model: string | null;
  ai_verdict: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  system_decision: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  ai_scores: ModerationAiOutput | null;
  max_similarity: number | null;
  raw_location: { lat: number; lng: number } | null;
  applied_offset_m?: number | null;
  display_location: {
    lat: number;
    lng: number;
    unlock_radius_m: number;
    applied_offset_m?: number | null;
  };
  tier_flags: ApiTierFlags;
  similar_stories: Array<{ story_id: string; title: string; similarity: number }>;
  created_at: string;
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const earthRadiusM = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return Math.round(2 * earthRadiusM * Math.asin(Math.min(1, Math.sqrt(h))));
}

function resolveAppliedOffsetM(raw: ApiJobDetailResponse): number {
  const fromDisplay = raw.display_location?.applied_offset_m;
  if (typeof fromDisplay === "number" && Number.isFinite(fromDisplay) && fromDisplay >= 0) {
    return Math.round(fromDisplay);
  }
  const fromTopLevel = raw.applied_offset_m;
  if (typeof fromTopLevel === "number" && Number.isFinite(fromTopLevel) && fromTopLevel >= 0) {
    return Math.round(fromTopLevel);
  }
  if (raw.location_type === "FUZZY_ZONE" && raw.raw_location && raw.display_location) {
    return haversineMeters(raw.raw_location, raw.display_location);
  }
  return 0;
}

function extractCalibrationFlags(tierFlags?: ApiTierFlags | unknown[]): ModerationCalibrationFlag[] {
  const found = new Set<ModerationCalibrationFlag>();
  const collectFromList = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (item === "calibration_uncertain" || item === "fallback_uncalibrated") {
        found.add(item);
      }
    }
  };

  if (Array.isArray(tierFlags)) {
    collectFromList(tierFlags);
    return Array.from(found);
  }

  if (!tierFlags || typeof tierFlags !== "object") {
    return [];
  }

  for (const val of Object.values(tierFlags)) {
    collectFromList(val);
  }

  if (tierFlags.calibration_uncertain === true) {
    found.add("calibration_uncertain");
  }
  if (tierFlags.fallback_uncalibrated === true || tierFlags.is_fallback === true) {
    found.add("fallback_uncalibrated");
  }
  return Array.from(found);
}

function mapTierFlags(tierFlags?: ApiTierFlags): AdminModerationTierFlags {
  const obj = tierFlags && !Array.isArray(tierFlags) ? tierFlags : undefined;
  const b = obj?.behavior_flags;
  return {
    tier1Issues: obj?.tier1_issues ?? [],
    sensitiveTopics: obj?.sensitive_topics ?? [],
    calibrationFlags: extractCalibrationFlags(tierFlags),
    behaviorFlags: {
      highPaste: Boolean(b?.high_paste),
      posts24h: b?.posts_24h ?? 1,
      provinces24h: b?.provinces_24h ?? 1,
      multiProvinceBurst: Boolean(b?.multi_province_burst),
    },
  };
}

/**
 * Gợi ý mã vi phạm chuẩn (`P1..Q5`) đầu tiên từ luật cứng Tầng 1 hoặc `aiScores.detected_issues`.
 */
export function suggestViolationCode(
  item: Pick<AdminModerationQueueItem, "tierFlags" | "aiScores"> | null | undefined,
): ViolationCode | "" {
  if (!item) return "";
  for (const issue of item.tierFlags.tier1Issues) {
    const parsed = ViolationCodeSchema.safeParse(issue.code);
    if (parsed.success) return parsed.data;
  }
  for (const code of item.aiScores?.detected_issues ?? []) {
    const parsed = ViolationCodeSchema.safeParse(code);
    if (parsed.success) return parsed.data;
  }
  return "";
}

function mapApiQueueSummary(raw: ApiQueueSummaryResponse): AdminModerationQueueSummary {
  return {
    jobId: raw.job_id,
    storyId: raw.story_id ?? raw.job_id,
    jobStatus: raw.job_status ?? "QUEUED",
    title: raw.title ?? `Việc kiểm duyệt ${raw.job_id.slice(0, 8)}`,
    provinceName: raw.province_name ?? "Chưa rõ tỉnh/thành",
    wardDisplayName: raw.ward_display_name ?? "",
    locationType: raw.location_type ?? "FUZZY_ZONE",
    originDeclaration: raw.origin_declaration ?? "ORAL_FOLKLORE",
    category: raw.category ?? "CULTURE_HISTORY",
    wordCount: raw.word_count ?? BUSINESS_RULES.STORY_MIN_WORDS,
    aiModel: raw.ai_model ?? null,
    aiVerdict: raw.ai_verdict ?? null,
    systemDecision: raw.system_decision ?? null,
    maxSimilarity: raw.max_similarity ?? null,
    tierFlags: mapTierFlags(raw.tier_flags),
    createdAt: raw.created_at ?? new Date().toISOString(),
  };
}

function mapApiJobToItem(raw: ApiJobDetailResponse): AdminModerationQueueItem {
  return {
    jobId: raw.job_id,
    storyId: raw.story_id,
    jobStatus: raw.job_status,
    title: raw.title,
    fullBodyContent: raw.full_body_content,
    provinceName: raw.province_name,
    wardDisplayName: raw.ward_display_name,
    placeLabel: raw.place_label,
    locationType: raw.location_type,
    originDeclaration: raw.origin_declaration,
    category: raw.category,
    sourceNote: raw.source_note,
    wordCount: raw.word_count,
    aiModel: raw.ai_model,
    aiVerdict: raw.ai_verdict,
    systemDecision: raw.system_decision,
    aiScores: raw.ai_scores,
    maxSimilarity: raw.max_similarity,
    rawLocation: raw.raw_location,
    displayLocation: {
      lat: raw.display_location.lat,
      lng: raw.display_location.lng,
      unlockRadiusM: raw.display_location.unlock_radius_m,
      appliedOffsetM: resolveAppliedOffsetM(raw),
    },
    tierFlags: mapTierFlags(raw.tier_flags),
    similarStories: (raw.similar_stories ?? []).map((s) => ({
      storyId: s.story_id,
      title: s.title,
      similarity: s.similarity,
    })),
    createdAt: raw.created_at,
  };
}

function buildModerationEndpoint(apiBaseUrl: string, subpath: string): string {
  const base = apiBaseUrl.replace(/\/+$/, "");
  const cleanSubpath = subpath.replace(/^\/+/, "");
  if (base.endsWith("/admin/moderation")) {
    return `${base}/${cleanSubpath}`;
  }
  return `${base}/admin/moderation/${cleanSubpath}`;
}

/**
 * Nạp CHỈ danh sách tóm tắt hàng duyệt (`GET /admin/moderation/queue`) — đúng 1 request duy nhất.
 * Tuyệt đối KHÔNG gọi `GET /admin/moderation/jobs/:id` hàng loạt để tránh lộ 50 tọa độ gốc & xả audit log (TECH-P0-15).
 */
export async function fetchLiveAdminModerationQueue(
  apiBaseUrl: string,
  options: { fetchImpl?: typeof fetch; headers?: Record<string, string>; signal?: AbortSignal } = {},
): Promise<AdminModerationQueueSummary[]> {
  const doFetch = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };

  const listRes = await doFetch(buildModerationEndpoint(apiBaseUrl, "queue"), {
    method: "GET",
    headers,
    credentials: "include",
    cache: "no-store",
    signal: options.signal,
  });
  if (!listRes.ok) {
    throw new Error(`Không tải được hàng duyệt từ API (HTTP ${listRes.status}).`);
  }
  const listBody = (await listRes.json()) as { items?: ApiQueueSummaryResponse[] };
  return (listBody.items ?? []).map(mapApiQueueSummary);
}

/**
 * Tải lười (lazy-load) chi tiết 1 bài kiểm duyệt duy nhất (`GET /admin/moderation/jobs/:id`)
 * kèm `AbortSignal` để hủy ngay yêu cầu cũ khi Admin chuyển bài nhanh (TECH-P0-15).
 */
export async function fetchLiveAdminModerationJobDetail(
  apiBaseUrl: string,
  jobId: string,
  options: { fetchImpl?: typeof fetch; headers?: Record<string, string>; signal?: AbortSignal } = {},
): Promise<AdminModerationQueueItem> {
  const doFetch = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };

  const detailRes = await doFetch(
    buildModerationEndpoint(apiBaseUrl, `jobs/${encodeURIComponent(jobId)}`),
    {
      method: "GET",
      headers,
      credentials: "include",
      cache: "no-store",
      signal: options.signal,
    },
  );
  if (!detailRes.ok) {
    throw new Error(`Không tải được chi tiết việc ${jobId} (HTTP ${detailRes.status}).`);
  }
  return mapApiJobToItem((await detailRes.json()) as ApiJobDetailResponse);
}

/** Gửi quyết định duyệt tay thật tới `POST /admin/moderation/jobs/:id/decision` (hoặc proxy cùng origin). */
export async function submitLiveAdminDecision(
  apiBaseUrl: string,
  params: {
    jobId: string;
    verdict: "APPROVE" | "REVISE" | "REJECT";
    reasonCode?: ViolationCode;
    note?: string;
    adjustedRadiusM?: number;
    appliedOffsetM?: number;
  },
  options: { fetchImpl?: typeof fetch; headers?: Record<string, string> } = {},
): Promise<{ job_id: string; story_id: string; story_status: string; ai_agreed: boolean | null }> {
  let validatedReasonCode: ViolationCode | undefined;
  if (params.verdict === "REVISE" || params.verdict === "REJECT") {
    const parsedCode = ViolationCodeSchema.safeParse(params.reasonCode);
    if (!parsedCode.success) {
      throw new Error("Bắt buộc chọn mã lý do chuẩn (P1..Q5) khi trả về sửa hoặc từ chối truyện.");
    }
    validatedReasonCode = parsedCode.data;
  } else if (params.reasonCode !== undefined) {
    const parsedCode = ViolationCodeSchema.safeParse(params.reasonCode);
    if (parsedCode.success) {
      validatedReasonCode = parsedCode.data;
    }
  }

  if (
    params.adjustedRadiusM !== undefined &&
    params.appliedOffsetM !== undefined &&
    !isValidAdjustedFuzzyRadius(params.adjustedRadiusM, params.appliedOffsetM)
  ) {
    const minSafe = minimumSafeFuzzyRadiusM(params.appliedOffsetM);
    throw new Error(
      `Bán kính vùng mờ phải nằm trong [${minSafe} m, ${BUSINESS_RULES.FUZZY_RADIUS_MAX_M} m] (độ lệch ${params.appliedOffsetM} m + biên an toàn ${BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M} m).`,
    );
  }

  const doFetch = options.fetchImpl ?? fetch;
  const res = await doFetch(
    buildModerationEndpoint(apiBaseUrl, `jobs/${encodeURIComponent(params.jobId)}/decision`),
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...options.headers },
      credentials: "include",
      body: JSON.stringify({
        verdict: params.verdict,
        reason_code: validatedReasonCode,
        note: params.note?.trim() || undefined,
        adjusted_radius_m: params.adjustedRadiusM,
      }),
    },
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gửi quyết định thất bại (HTTP ${res.status}): ${errText.slice(0, 200)}`);
  }
  return (await res.json()) as {
    job_id: string;
    story_id: string;
    story_status: string;
    ai_agreed: boolean | null;
  };
}
