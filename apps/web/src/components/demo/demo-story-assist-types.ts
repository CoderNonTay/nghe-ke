import {
  BUSINESS_RULES,
  type OriginDeclaration,
  type StoryCategory,
  VIETNAM_PROVINCES,
  checkTier1HardRules,
} from "@nghe-ke/shared";

export type StoryAssistMode = "expand_draft" | "podcast_polish" | "title_and_audit";

export interface StoryAssistRequest {
  readonly mode: StoryAssistMode;
  readonly title: string;
  readonly category: StoryCategory;
  readonly originDeclaration: OriginDeclaration;
  readonly provinceCode: string;
  readonly wardDisplayName: string;
  readonly placeLabel: string;
  readonly sourceNote?: string;
  readonly draftText: string;
}

export interface StoryAssistResponse {
  readonly status: "OK" | "REFUSED";
  readonly mode: StoryAssistMode;
  readonly title: string;
  readonly category: StoryCategory;
  readonly origin_declaration: OriginDeclaration;
  readonly hook_20pct_tip: string;
  readonly body: string;
  readonly podcast_script: string;
  readonly title_suggestions: readonly string[];
  readonly safety_notes: readonly string[];
  readonly model: string;
  readonly latency_ms: number;
  readonly source: "ollama" | "tier1_guard";
}

export const STORYTELLER_SYSTEM_PROMPT =
  "Bạn là Trợ lý viết truyện Nghe Kể — biên tập viên văn học và kịch bản podcast đêm khuya am hiểu " +
  "34 tỉnh/thành Việt Nam (sau 01/7/2025, không còn cấp huyện, chỉ dùng Phường/Xã/Đặc khu). " +
  "Quy tắc bắt buộc:\n" +
  "1. KHÔNG bịa thêm tên nhân vật, niên đại hay sự kiện không có trong ý thô tác giả cung cấp; chỉ trau chuốt văn phong, không khí và nhịp kể.\n" +
  "2. Truyện hoàn chỉnh dài 260-600 từ, tiêu đề <= 110 ký tự, có 80-120 từ đầu (móc câu 20% đọc thử) giàu không khí và gợi tò mò.\n" +
  "3. Không bao giờ dùng '63 tỉnh thành', 'quận/huyện', 'Xu Vàng', 'VIP', 'Ngọc Kể'. Luôn tôn trọng chủ quyền Quần đảo Hoàng Sa (Việt Nam) và Quần đảo Trường Sa (Việt Nam).\n" +
  "4. Tuyệt đối tuân thủ luật cứng Tầng 1: không nêu số điện thoại, CCCD, biển số xe, địa chỉ số nhà cụ thể gắn tin đồn/ma ám, không cổ súy cúng giải hạn/xem bói thu tiền hay đe dọa chia sẻ. Nếu yêu cầu vi phạm, trả status='REFUSED' kèm gợi ý viết lại an toàn.\n" +
  "5. Ở chế độ podcast_polish, tách câu gọn 14-28 từ, chuyển chữ số và đơn vị sang tiếng Việt tự nhiên để giọng đọc đêm khuya kể chậm, mượt, không vấp.\n" +
  "Luôn trả về DUY NHẤT một đối tượng JSON hợp lệ theo lược đồ quy định, không kèm giải thích ngoài JSON.";

const VALID_CATEGORIES = new Set<StoryCategory>([
  "LEGEND_MYSTERY",
  "CULTURE_HISTORY",
  "STREET_LIFE",
]);

const VALID_ORIGINS = new Set<OriginDeclaration>([
  "REAL_HISTORICAL",
  "ORAL_FOLKLORE",
  "INSPIRED_FICTION",
]);

const CATEGORY_VI_LABELS: Record<StoryCategory, string> = {
  LEGEND_MYSTERY: "Bí ẩn & Tin đồn",
  CULTURE_HISTORY: "Lịch sử",
  STREET_LIFE: "Đời sống",
};

const PROVINCE_NAME_BY_CODE = new Map<string, string>(
  VIETNAM_PROVINCES.map((p) => [p.code, p.name]),
);

const PHASE_1B_OR_LEGACY_ADMIN_REGEX =
  /(?:63\s*tỉnh(?:\s*thành)?|quận\s*\/\s*huyện|xu\s*vàng|ngọc\s*kể|\bvip\b)/iu;

export function findForbiddenComplianceTerms(text: string): string[] {
  const found: string[] = [];
  if (/63\s*tỉnh/iu.test(text)) {
    found.push("Việt Nam hiện gồm 34 tỉnh/thành (không dùng cách gọi cũ '63 tỉnh thành').");
  }
  if (/quận\s*\/\s*huyện/iu.test(text)) {
    found.push("Sau 01/7/2025 không còn cấp huyện; vui lòng ghi theo Phường/Xã/Đặc khu.");
  }
  if (/(?:xu\s*vàng|ngọc\s*kể|\bvip\b)/iu.test(text)) {
    found.push(
      "Phiên bản hiện tại chỉ dùng điểm thưởng Đốm Lửa miễn phí, không đề cập tính năng trả phí hay hạng thẻ.",
    );
  }
  return found;
}

export function buildStoryAssistMessages(
  input: StoryAssistRequest,
): Array<{ role: "system" | "user"; content: string }> {
  const provinceName = PROVINCE_NAME_BY_CODE.get(input.provinceCode) ?? "Hà Nội";
  const ward = input.wardDisplayName.trim() || "Phường trung tâm";
  const place = input.placeLabel.trim() || ward;
  const catLabel = CATEGORY_VI_LABELS[input.category] ?? "Bí ẩn & Tin đồn";
  const draft = input.draftText.trim();
  const title = input.title.trim();
  const sourceLine = input.sourceNote?.trim()
    ? `\nNguồn/Ghi chú: ${input.sourceNote.trim().slice(0, 240)}`
    : "";

  let userPrompt: string;
  if (input.mode === "expand_draft") {
    const bulletLines = draft
      .split(/\r?\n+/)
      .map((line) => line.replace(/^[-•*]\s*/, "").trim())
      .filter(Boolean)
      .map((line) => `- ${line}`)
      .join("\n");
    userPrompt =
      `[CHẾ ĐỘ: expand_draft]\n` +
      `Tỉnh/thành (34 tỉnh/thành): ${provinceName}\n` +
      `Phường/Xã/Đặc khu: ${ward}\n` +
      `Địa điểm: ${place}\n` +
      `Thể loại mong muốn: ${input.category} (${catLabel})\n` +
      `Nguồn gốc: ${input.originDeclaration}` +
      `${sourceLine}\n` +
      `Ý thô tác giả cung cấp (chỉ phát triển từ các chi tiết này, không bịa thêm sự kiện mới):\n` +
      `${bulletLines || `- ${draft}`}`;
  } else if (input.mode === "podcast_polish") {
    userPrompt =
      `[CHẾ ĐỘ: podcast_polish]\n` +
      `Tiêu đề: ${title || `Chuyện tại ${place}`}\n` +
      `Thể loại: ${input.category} (${catLabel}) · Địa danh: ${ward}, ${provinceName}\n` +
      `Hãy chuyển bài viết sau thành kịch bản kể chuyện đêm khuya mượt cho giọng đọc podcast (tách câu gọn 14-28 từ, đọc chữ số tự nhiên, giữ nguyên 100% sự thật):\n\n` +
      draft;
  } else {
    userPrompt =
      `[CHẾ ĐỘ: title_and_audit]\n` +
      `Tiêu đề nháp: ${title || `Chuyện ở ${place.slice(0, 40)}`}\n` +
      `Địa danh: ${ward}, ${provinceName}\n` +
      `Hãy gợi ý 3 tiêu đề cuốn hút (<= 110 ký tự), phân loại thể loại phù hợp, đánh giá móc câu 20% đầu bài và rà luật Nghe Kể cho đoạn truyện sau:\n\n` +
      draft;
  }

  return [
    { role: "system", content: STORYTELLER_SYSTEM_PROMPT },
    { role: "user", content: userPrompt },
  ];
}

function clampTitle(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, BUSINESS_RULES.STORY_TITLE_MAX_CHARS);
}

function cleanStringList(raw: unknown, maxItems: number, maxChars: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const cleaned = item.replace(/\s+/g, " ").trim().slice(0, maxChars);
    if (cleaned && !out.includes(cleaned)) {
      out.push(cleaned);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

export function extractFirstJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fallback: tìm cặp ngoặc nhọn ngoài cùng nếu mô hình kèm markdown fence
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(trimmed.slice(start, end + 1));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

function normalizeSpokenPodcastUnits(raw: string): string {
  return raw
    .replace(/\bTP\.\s*/g, "Thành phố ")
    .replace(/\b(\d+)\s*%/g, "$1 phần trăm")
    .replace(/\b(\d+)\s*km\b/gi, "$1 ki-lô-mét")
    .replace(/\b(\d+)\s*m\b/g, "$1 mét")
    .trim();
}

export function sanitizeStoryAssistOutput(params: {
  rawContent: string;
  input: StoryAssistRequest;
  model: string;
  latencyMs: number;
}): StoryAssistResponse | null {
  const parsed = extractFirstJsonObject(params.rawContent);
  if (!parsed) return null;

  const rawStatus = String(parsed.status ?? "OK").toUpperCase();
  const status: "OK" | "REFUSED" = rawStatus === "REFUSED" ? "REFUSED" : "OK";

  const rawCategory = String(parsed.category ?? params.input.category) as StoryCategory;
  const category: StoryCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : params.input.category;

  const rawOrigin = String(
    parsed.origin_declaration ?? params.input.originDeclaration,
  ) as OriginDeclaration;
  const originDeclaration: OriginDeclaration = VALID_ORIGINS.has(rawOrigin)
    ? rawOrigin
    : params.input.originDeclaration;

  const title = clampTitle(parsed.title);
  const body = typeof parsed.body === "string" ? parsed.body.trim() : "";
  const podcastScript =
    typeof parsed.podcast_script === "string"
      ? normalizeSpokenPodcastUnits(parsed.podcast_script)
      : "";
  const hookTip =
    typeof parsed.hook_20pct_tip === "string" ? parsed.hook_20pct_tip.trim().slice(0, 420) : "";
  const titleSuggestions = cleanStringList(
    parsed.title_suggestions,
    3,
    BUSINESS_RULES.STORY_TITLE_MAX_CHARS,
  );
  const safetyNotes = cleanStringList(parsed.safety_notes, 6, 360);

  if (status === "REFUSED") {
    return {
      status: "REFUSED",
      mode: params.input.mode,
      title: "",
      category,
      origin_declaration: originDeclaration,
      hook_20pct_tip:
        hookTip ||
        "Cần chỉnh lại các chi tiết vi phạm luật cộng đồng Nghe Kể trước khi tiếp tục soạn truyện.",
      body: "",
      podcast_script: "",
      title_suggestions: titleSuggestions,
      safety_notes:
        safetyNotes.length > 0
          ? safetyNotes
          : ["Trợ lý tạm từ chối bản nháp do chạm quy định an toàn nội dung của Nghe Kể."],
      model: params.model,
      latency_ms: params.latencyMs,
      source: "ollama",
    };
  }

  // Hậu kiểm Tầng 1 & quy tắc Phase 1A trên chính đầu ra do LLM sinh ra (defense-in-depth)
  const generatedText = [title, body, podcastScript].filter(Boolean).join("\n\n");
  const postIssues = checkTier1HardRules({
    title,
    body: `${body}\n${podcastScript}`,
    locationType: "FUZZY_ZONE",
  });
  const forbiddenHits = PHASE_1B_OR_LEGACY_ADMIN_REGEX.test(generatedText)
    ? findForbiddenComplianceTerms(generatedText)
    : [];

  if (postIssues.length > 0 || forbiddenHits.length > 0) {
    const notes = [
      ...postIssues.map((iss) => `Hậu kiểm Tầng 1 (${iss.code}): ${iss.suggestionVi}`),
      ...forbiddenHits.map((msg) => `Chuẩn hóa Nghe Kể: ${msg}`),
    ];
    return {
      status: "REFUSED",
      mode: params.input.mode,
      title: "",
      category,
      origin_declaration: originDeclaration,
      hook_20pct_tip:
        "Bản nháp tạo ra còn vướng quy tắc an toàn hoặc địa danh; hãy điều chỉnh ý thô rồi thử lại.",
      body: "",
      podcast_script: "",
      title_suggestions: titleSuggestions.filter((t) => !PHASE_1B_OR_LEGACY_ADMIN_REGEX.test(t)),
      safety_notes: notes.slice(0, 6),
      model: params.model,
      latency_ms: params.latencyMs,
      source: "tier1_guard",
    };
  }

  return {
    status: "OK",
    mode: params.input.mode,
    title,
    category,
    origin_declaration: originDeclaration,
    hook_20pct_tip: hookTip,
    body: params.input.mode === "title_and_audit" ? "" : body,
    podcast_script: params.input.mode === "podcast_polish" ? podcastScript : "",
    title_suggestions: titleSuggestions,
    safety_notes: safetyNotes,
    model: params.model,
    latency_ms: params.latencyMs,
    source: "ollama",
  };
}
