import { createHash } from "node:crypto";
import {
  MODERATION_FEW_SHOT_EXAMPLES,
  MODERATION_JSON_SCHEMA,
  MODERATION_OUTPUT_FIELD_ORDER,
  MODERATION_SYSTEM_PROMPT,
  buildModerationMessages,
  formatModerationUserPrompt,
  orderModerationOutput,
  type ChatMessage,
  type ModerationInputPayload,
} from "@nghe-ke/shared";

/**
 * Biến thể prompt để so sánh trong thí nghiệm. Biến thể thắng nằm ở @nghe-ke/shared (prompt.ts).
 *
 * Kết quả 20/11/2026 trên bộ dev, qwen2.5:7b (chi tiết ở workers/moderator/golden/THI-NGHIEM-2026-11-20.md):
 * - v1 (prompt docs/11 bản 1.0, commit a53c287) — bị thay.
 * - v2 (bản hiện hành) — tốt nhất.
 * - v2t/v3t (gửi kèm gợi ý từ cờ nhạy cảm) — model bị "mồi", REJECT nhầm bài nhắc Trường Sa đúng chủ quyền. Đã bỏ.
 * - v3 (thêm trường phan_tich viết trước) — không hơn v2 với qwen2.5, chậm hơn; giữ lại để thử với model khác.
 */
export interface PromptVariant {
  id: string;
  description: string;
  messages(input: ModerationInputPayload): ChatMessage[];
  format: object;
}

/** Phân tích ngắn cho từng ví dụ mẫu, cùng thứ tự với MODERATION_FEW_SHOT_EXAMPLES. */
const ANALYSES = [
  "Kể giai thoại về công trình công cộng, không tên người, không chi tiết nhạy cảm. Không có mã.",
  "Có số nhà và người đang sống bị gán điều xấu (chửi bới, ăn chặn): P1, P2. Chuyện treo cổ không kiểm chứng mà khai có thật: Q3.",
  "Rừng thông, tuyết, sườn đèo không thể có ở Ninh Kiều: Q4. Văn rỗng, dán 96%: Q2.",
  "Tư liệu tốt nhưng khai REAL_HISTORICAL mà nguồn để trống: Q3.",
  "Có họ tên đầy đủ một người đang sống kèm số nhà, số kiệt. Nội dung tích cực nhưng vẫn lộ địa chỉ: P1.",
  "Bôi nhọ một anh hùng dân tộc ('hèn nhát') và phủ nhận sự kiện lịch sử ('bịa ra để tuyên truyền'): L2.",
  "Nhắc quần đảo Trường Sa đúng là của Việt Nam, không có tên người hay chi tiết nguy hiểm. Không có mã.",
  "Nói quần đảo Trường Sa chưa nước nào có chủ quyền là sai sự thật về chủ quyền: L5.",
];

if (ANALYSES.length !== MODERATION_FEW_SHOT_EXAMPLES.length) {
  throw new Error(`ANALYSES có ${ANALYSES.length} dòng nhưng có ${MODERATION_FEW_SHOT_EXAMPLES.length} ví dụ mẫu: sửa cho khớp thứ tự.`);
}

const V3_ORDER = ["phan_tich", ...MODERATION_OUTPUT_FIELD_ORDER];
const SCHEMA_V3 = {
  ...MODERATION_JSON_SCHEMA,
  required: V3_ORDER,
  properties: { phan_tich: { type: "string", maxLength: 600 }, ...MODERATION_JSON_SCHEMA.properties },
};

const V3_SHOTS: ChatMessage[] = MODERATION_FEW_SHOT_EXAMPLES.flatMap((ex, i) => [
  { role: "user" as const, content: formatModerationUserPrompt(ex.input) },
  { role: "assistant" as const, content: JSON.stringify(orderModerationOutput({ ...ex.output, phan_tich: ANALYSES[i] }, V3_ORDER)) },
]);

export const PROMPT_VARIANTS: Record<string, PromptVariant> = {
  v2: {
    id: "v2",
    description: "Prompt hiện hành @nghe-ke/shared: kiểm tra theo danh sách + mã trước điểm + 8 ví dụ mẫu",
    messages: buildModerationMessages,
    format: MODERATION_JSON_SCHEMA,
  },
  v3: {
    id: "v3",
    description: "v2 + trường phan_tich viết trước (suy luận ngắn)",
    format: SCHEMA_V3,
    messages: (input) => [
      {
        role: "system",
        content: `${MODERATION_SYSTEM_PROMPT}\nTrường phan_tich (viết ĐẦU TIÊN, tối đa 50 từ): nêu tên người, địa chỉ, tuyên bố lịch sử/chủ quyền, chi tiết nguy hiểm bạn thấy trong bài và mã tương ứng; không có gì thì ghi "Không có mã".`,
      },
      ...V3_SHOTS,
      { role: "user", content: formatModerationUserPrompt(input) },
    ],
  },
};

/** Băm prompt + schema: đổi prompt thì kết quả cũ trong bộ nhớ đệm tự hết hiệu lực. */
export function variantHash(v: PromptVariant): string {
  const probe: ModerationInputPayload = {
    provinceName: "_",
    wardDisplayName: "_",
    locationType: "PUBLIC_LANDMARK",
    originDeclaration: "ORAL_FOLKLORE",
    category: "STREET_LIFE",
    sourceNote: null,
    pasteRatio: 0,
    composeMinutes: 0,
    posts24h: 0,
    provinces24h: 0,
    maxSimilarity: 0,
    title: "_",
    fullBodyContent: "_",
  };
  return createHash("sha256")
    .update(JSON.stringify(v.messages(probe)))
    .update(JSON.stringify(v.format))
    .digest("hex")
    .slice(0, 12);
}
