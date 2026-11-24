import {
  checkTier1HardRules,
  detectSensitiveTopics,
  type HardRuleIssue,
  type LocationType,
  type ModerationAiOutput,
  type OriginDeclaration,
  type SensitiveTopicFlag,
  type StoryCategory,
} from "@nghe-ke/shared";

export interface AdminModerationQueueItem {
  jobId: string;
  storyId: string;
  jobStatus: "QUEUED" | "LEASED" | "SCORED" | "FAILED";
  title: string;
  fullBodyContent: string;
  provinceName: string;
  wardDisplayName: string;
  placeLabel: string;
  locationType: LocationType;
  originDeclaration: OriginDeclaration;
  category: StoryCategory;
  sourceNote: string | null;
  wordCount: number;
  aiModel: string | null;
  aiVerdict: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  systemDecision: "APPROVE" | "REVIEW" | "REVISE" | "REJECT" | null;
  aiScores: ModerationAiOutput | null;
  maxSimilarity: number | null;
  rawLocation: { lat: number; lng: number } | null;
  displayLocation: { lat: number; lng: number; unlockRadiusM: number; appliedOffsetM: number };
  tierFlags: {
    tier1Issues: HardRuleIssue[];
    sensitiveTopics: SensitiveTopicFlag[];
    behaviorFlags: {
      highPaste: boolean;
      posts24h: number;
      provinces24h: number;
      multiProvinceBurst: boolean;
    };
  };
  similarStories: Array<{ storyId: string; title: string; similarity: number }>;
  createdAt: string;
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
        note_for_moderator: "Có nhắc Trường Sa đúng chủ quyền và tên một cá nhân; nên kiểm tra xem có cần ẩn tên không.",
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
      similarStories: [{ storyId: "seed-hn-004", title: "Chuyện đêm quanh chợ Đồng Xuân", similarity: 0.21 }],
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

export function minimumSafeFuzzyRadiusM(appliedOffsetM: number): number {
  return Math.max(200, Math.ceil(appliedOffsetM + 50));
}

interface ApiTierFlags {
  tier1_issues?: HardRuleIssue[];
  sensitive_topics?: SensitiveTopicFlag[];
  behavior_flags?: {
    high_paste?: boolean;
    posts_24h?: number;
    provinces_24h?: number;
    multi_province_burst?: boolean;
  };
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
  display_location: { lat: number; lng: number; unlock_radius_m: number };
  tier_flags: ApiTierFlags;
  similar_stories: Array<{ story_id: string; title: string; similarity: number }>;
  created_at: string;
}

function mapApiJobToItem(raw: ApiJobDetailResponse): AdminModerationQueueItem {
  const b = raw.tier_flags?.behavior_flags;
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
      appliedOffsetM: 0,
    },
    tierFlags: {
      tier1Issues: raw.tier_flags?.tier1_issues ?? [],
      sensitiveTopics: raw.tier_flags?.sensitive_topics ?? [],
      behaviorFlags: {
        highPaste: Boolean(b?.high_paste),
        posts24h: b?.posts_24h ?? 1,
        provinces24h: b?.provinces_24h ?? 1,
        multiProvinceBurst: Boolean(b?.multi_province_burst),
      },
    },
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
 * Nạp hàng duyệt thật từ API (`/admin/moderation/queue` + `/admin/moderation/jobs/:id`,
 * hoặc proxy cùng origin `/api/admin/moderation/*`).
 * Không âm thầm rơi về dữ liệu mẫu khi API thật lỗi — trả lỗi tường minh để quản trị viên biết.
 */
export async function fetchLiveAdminModerationQueue(
  apiBaseUrl: string,
  options: { fetchImpl?: typeof fetch; headers?: Record<string, string> } = {},
): Promise<AdminModerationQueueItem[]> {
  const doFetch = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };

  const listRes = await doFetch(buildModerationEndpoint(apiBaseUrl, "queue"), {
    method: "GET",
    headers,
    credentials: "include",
    cache: "no-store",
  });
  if (!listRes.ok) {
    throw new Error(`Không tải được hàng duyệt từ API (HTTP ${listRes.status}).`);
  }
  const listBody = (await listRes.json()) as { items?: Array<{ job_id: string }> };
  const summaries = listBody.items ?? [];
  const detailed = await Promise.all(
    summaries.map(async (s) => {
      const detailRes = await doFetch(
        buildModerationEndpoint(apiBaseUrl, `jobs/${encodeURIComponent(s.job_id)}`),
        {
          method: "GET",
          headers,
          credentials: "include",
          cache: "no-store",
        },
      );
      if (!detailRes.ok) {
        throw new Error(`Không tải được chi tiết việc ${s.job_id} (HTTP ${detailRes.status}).`);
      }
      return mapApiJobToItem((await detailRes.json()) as ApiJobDetailResponse);
    }),
  );
  return detailed;
}

/** Gửi quyết định duyệt tay thật tới `POST /admin/moderation/jobs/:id/decision` (hoặc proxy cùng origin). */
export async function submitLiveAdminDecision(
  apiBaseUrl: string,
  params: {
    jobId: string;
    verdict: "APPROVE" | "REVISE" | "REJECT";
    note?: string;
    adjustedRadiusM?: number;
  },
  options: { fetchImpl?: typeof fetch; headers?: Record<string, string> } = {},
): Promise<{ job_id: string; story_id: string; story_status: string; ai_agreed: boolean | null }> {
  const doFetch = options.fetchImpl ?? fetch;
  const res = await doFetch(
    buildModerationEndpoint(apiBaseUrl, `jobs/${encodeURIComponent(params.jobId)}/decision`),
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...options.headers },
      credentials: "include",
      body: JSON.stringify({
        verdict: params.verdict,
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
