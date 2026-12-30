import {
  type OriginDeclaration,
  type StoryCategory,
  VALID_PROVINCE_CODES,
  checkTier1HardRules,
} from "@nghe-ke/shared";
import {
  type StoryAssistMode,
  type StoryAssistRequest,
  type StoryAssistResponse,
  buildStoryAssistMessages,
  findForbiddenComplianceTerms,
  sanitizeStoryAssistOutput,
} from "../../../components/demo/demo-story-assist-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_STORYTELLER_MODEL = "ngheke-storyteller:latest";
const FALLBACK_STORYTELLER_MODEL = "qwen3.5:4b";
const OLLAMA_TIMEOUT_MS = 75_000;

const VALID_MODES = new Set<StoryAssistMode>(["expand_draft", "podcast_polish", "title_and_audit"]);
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

function isDemoStoryAssistEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return (
    env.NODE_ENV !== "production" ||
    env.ENABLE_DEMO_STORY_ASSIST === "true" ||
    env.ENABLE_DEMO_AUDIO === "true"
  );
}

function errorJson(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function parseRequestBody(raw: unknown): StoryAssistRequest | string {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return "Dữ liệu gửi lên không đúng định dạng JSON.";
  }
  const obj = raw as Record<string, unknown>;
  const mode = String(obj.mode ?? "") as StoryAssistMode;
  if (!VALID_MODES.has(mode)) {
    return "Chế độ trợ lý không hợp lệ (chỉ nhận expand_draft, podcast_polish hoặc title_and_audit).";
  }

  const provinceCode = String(obj.provinceCode ?? "01").trim();
  if (!VALID_PROVINCE_CODES.has(provinceCode)) {
    return "Mã tỉnh/thành không thuộc danh mục 34 tỉnh/thành Việt Nam.";
  }

  const category = (
    VALID_CATEGORIES.has(String(obj.category ?? "") as StoryCategory)
      ? String(obj.category)
      : "LEGEND_MYSTERY"
  ) as StoryCategory;
  const originDeclaration = (
    VALID_ORIGINS.has(String(obj.originDeclaration ?? "") as OriginDeclaration)
      ? String(obj.originDeclaration)
      : "ORAL_FOLKLORE"
  ) as OriginDeclaration;

  const title = typeof obj.title === "string" ? obj.title.trim().slice(0, 200) : "";
  const wardDisplayName =
    typeof obj.wardDisplayName === "string" ? obj.wardDisplayName.trim().slice(0, 80) : "";
  const placeLabel = typeof obj.placeLabel === "string" ? obj.placeLabel.trim().slice(0, 120) : "";
  const sourceNote =
    typeof obj.sourceNote === "string" ? obj.sourceNote.trim().slice(0, 500) : undefined;
  const draftText = typeof obj.draftText === "string" ? obj.draftText.trim() : "";

  if (draftText.length < 12) {
    return "Hãy nhập ít nhất vài ý thô hoặc đoạn nháp (tối thiểu 12 ký tự) để trợ lý hỗ trợ chính xác mà không bịa thêm sự kiện.";
  }
  if (draftText.length > 12_000) {
    return "Đoạn nháp quá dài (tối đa 12.000 ký tự). Hãy rút gọn trước khi gọi trợ lý.";
  }

  return {
    mode,
    title,
    category,
    originDeclaration,
    provinceCode,
    wardDisplayName,
    placeLabel,
    sourceNote,
    draftText,
  };
}

export async function POST(request: Request): Promise<Response> {
  if (!isDemoStoryAssistEnabled()) {
    return errorJson(
      "NOT_FOUND",
      "Trợ lý AI viết truyện hiện chỉ mở trên môi trường thử nghiệm nội bộ.",
      404,
    );
  }

  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return errorJson("INVALID_JSON", "Không đọc được nội dung yêu cầu JSON.", 400);
  }

  const parsed = parseRequestBody(bodyJson);
  if (typeof parsed === "string") {
    return errorJson("VALIDATION_ERROR", parsed, 400);
  }

  const t0 = Date.now();
  const configuredModel = process.env.DEMO_STORYTELLER_MODEL?.trim() || DEFAULT_STORYTELLER_MODEL;
  const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL?.trim() || DEFAULT_OLLAMA_BASE_URL).replace(
    /\/+$/,
    "",
  );

  // Tiền kiểm luật cứng Tầng 1 tức thì trước khi gửi sang LLM địa phương
  const tier1Issues = checkTier1HardRules({
    title: parsed.title,
    body: parsed.draftText,
    locationType: "FUZZY_ZONE",
  });
  if (tier1Issues.length > 0) {
    const refused: StoryAssistResponse = {
      status: "REFUSED",
      mode: parsed.mode,
      title: "",
      category: parsed.category,
      origin_declaration: parsed.originDeclaration,
      hook_20pct_tip:
        "Vui lòng gỡ bỏ số điện thoại, giấy tờ cá nhân, số nhà cụ thể gắn tin đồn hoặc nội dung bị cấm theo luật cứng Tầng 1 trước khi trợ lý biên tập.",
      body: "",
      podcast_script: "",
      title_suggestions: [],
      safety_notes: tier1Issues
        .slice(0, 6)
        .map((iss) => `Luật cứng Tầng 1 (${iss.code}): ${iss.suggestionVi}`),
      model: configuredModel,
      latency_ms: Date.now() - t0,
      source: "tier1_guard",
    };
    return Response.json(refused, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const messages = buildStoryAssistMessages(parsed);

  const callOllamaModel = (modelName: string) =>
    fetch(`${ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: modelName,
        messages,
        stream: false,
        think: false,
        format: "json",
        options: {
          temperature: parsed.mode === "expand_draft" ? 0.42 : 0.32,
          top_p: 0.9,
          num_predict: 1800,
        },
      }),
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
    });

  let activeModel = configuredModel;
  let ollamaRes: Response;
  try {
    ollamaRes = await callOllamaModel(activeModel);
    if (ollamaRes.status === 404 && activeModel !== FALLBACK_STORYTELLER_MODEL) {
      activeModel = FALLBACK_STORYTELLER_MODEL;
      ollamaRes = await callOllamaModel(activeModel);
    }
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return errorJson(
      "STORYTELLER_UNAVAILABLE",
      isTimeout
        ? "Trợ lý viết truyện địa phương xử lý quá thời gian chờ. Hãy thử rút gọn ý thô hoặc bấm lại sau vài giây."
        : "Trợ lý AI địa phương (Ollama · ngheke-storyteller) đang tạm nghỉ. Bạn vẫn có thể tự soạn và gửi câu chuyện bình thường.",
      503,
    );
  }

  if (!ollamaRes.ok) {
    return errorJson(
      "STORYTELLER_ERROR",
      `Mô hình trợ lý địa phương (${activeModel}) chưa sẵn sàng (HTTP ${ollamaRes.status}). Hãy kiểm tra Ollama đang chạy và đã nạp mô hình.`,
      503,
    );
  }

  let ollamaJson: { message?: { content?: unknown } };
  try {
    ollamaJson = (await ollamaRes.json()) as { message?: { content?: unknown } };
  } catch {
    return errorJson("STORYTELLER_BAD_RESPONSE", "Phản hồi từ mô hình địa phương không hợp lệ.", 502);
  }

  const rawContent =
    typeof ollamaJson?.message?.content === "string" ? ollamaJson.message.content : "";
  const sanitized = sanitizeStoryAssistOutput({
    rawContent,
    input: parsed,
    model: activeModel,
    latencyMs: Date.now() - t0,
  });

  if (!sanitized) {
    return errorJson(
      "STORYTELLER_PARSE_ERROR",
      "Trợ lý chưa định dạng đúng kết quả câu chuyện lần này. Bạn hãy bấm thử lại nhé.",
      502,
    );
  }

  // Bổ sung nhắc chuẩn hóa nếu người dùng lỡ ghi cụm từ cũ trong input nhưng LLM đã xử lý ổn
  const inputWarnings = findForbiddenComplianceTerms(`${parsed.title}\n${parsed.draftText}`);
  const mergedNotes =
    inputWarnings.length > 0 && sanitized.status === "OK"
      ? [...sanitized.safety_notes, ...inputWarnings].slice(0, 6)
      : sanitized.safety_notes;

  return Response.json(
    {
      ...sanitized,
      safety_notes: mergedNotes,
    } satisfies StoryAssistResponse,
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
