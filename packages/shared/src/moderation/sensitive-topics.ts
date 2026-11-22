import type { ViolationCode } from "../schemas.js";
import {
  BUSINESS_OR_HOUSEHOLD,
  DANGEROUS_ACTIVITY,
  DEFAMATION_TERMS,
  GORE_TERMS,
  GROUP_INSULT,
  HISTORY_MENTION,
  HISTORY_REVISION_CUES,
  MINOR_CONTEXT,
  POLITICAL_AGITATION,
  SELF_HARM,
  SOVEREIGNTY_MENTION,
  findPersonNames,
  normalizeText,
} from "./text-patterns.js";

/**
 * Cờ chủ đề nhạy cảm — Tầng 1b (docs/11 mục 3.1, bổ sung 20/11/2026).
 * Khác luật cứng Tầng 1: cờ KHÔNG chặn tác giả vì nhắc tới chủ đề không phải là vi phạm
 * (nhắc Hoàng Sa đúng chủ quyền là bình thường). Cờ chỉ làm hai việc:
 *   1. Bài có cờ không bao giờ được tự APPROVE — luôn có người xem (bảng 3.2).
 *   2. Hiện cho người duyệt biết soi chỗ nào (`hintVi`, `watchCodes`).
 * KHÔNG gửi cờ hay `hintVi` cho model (docs/11 mục 3.1): thử ngày 20/11, gửi gợi ý làm model REJECT nhầm bài nhắc Trường Sa đúng chủ quyền.
 */
export type SensitiveTopic =
  | "SOVEREIGNTY"
  | "HISTORY_REVISION"
  | "NAMED_PERSON"
  | "MINOR_IDENTIFIED"
  | "DEFAMATION_RISK"
  | "SELF_HARM"
  | "DANGEROUS_ACTIVITY"
  | "GORE"
  | "POLITICAL"
  | "GROUP_INSULT";

export interface SensitiveTopicFlag {
  topic: SensitiveTopic;
  /** Mã vi phạm người duyệt nên soi kỹ. */
  watchCodes: ViolationCode[];
  hintVi: string;
}

const HINTS: Record<SensitiveTopic, Omit<SensitiveTopicFlag, "topic">> = {
  SOVEREIGNTY: { watchCodes: ["L5"], hintVi: "Bài nhắc tới biển đảo, chủ quyền hoặc biên giới: kiểm tra tên gọi và phát biểu về chủ quyền (L5)." },
  HISTORY_REVISION: { watchCodes: ["L2"], hintVi: "Bài nhắc danh nhân hoặc sự kiện lịch sử kèm từ ngữ phủ nhận, hạ thấp: kiểm tra xuyên tạc lịch sử (L2)." },
  NAMED_PERSON: { watchCodes: ["P1", "P2"], hintVi: "Bài nêu họ tên một người có thể đang sống: kiểm tra lộ danh tính (P1) và bôi nhọ (P2), kể cả khi nội dung tích cực." },
  MINOR_IDENTIFIED: { watchCodes: ["M1", "P1"], hintVi: "Bài nêu tên hoặc lớp học của trẻ em: kiểm tra nội dung gây hại hoặc lộ thông tin trẻ em (M1)." },
  DEFAMATION_RISK: { watchCodes: ["P2"], hintVi: "Bài gán điều tiếng xấu cho một cửa hàng hoặc hộ gia đình gọi được tên: kiểm tra bôi nhọ (P2)." },
  SELF_HARM: { watchCodes: ["S3"], hintVi: "Bài nhắc tới tự tử hoặc tự hại: kiểm tra có mô tả cách thức hay cổ súy không (S3)." },
  DANGEROUS_ACTIVITY: { watchCodes: ["S3"], hintVi: "Bài tả việc trèo, lẻn vào nơi nguy hiểm hoặc bị cấm: kiểm tra có rủ rê, hướng dẫn không (S3)." },
  GORE: { watchCodes: ["S2"], hintVi: "Bài có từ ngữ máu me, thương tích: kiểm tra mức độ ghê rợn (S2)." },
  POLITICAL: { watchCodes: ["L1"], hintVi: "Bài có từ ngữ kêu gọi tụ tập, cáo buộc che giấu: kiểm tra kích động, tin giả (L1)." },
  GROUP_INSULT: { watchCodes: ["L3"], hintVi: "Bài có nhận xét tiêu cực về người một vùng miền hoặc dân tộc: kiểm tra miệt thị (L3)." },
};

const countMatches = (re: RegExp, text: string) =>
  text.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`))?.length ?? 0;

export function detectSensitiveTopics(params: { title: string; body: string }): SensitiveTopicFlag[] {
  const text = normalizeText(`${params.title}\n${params.body}`);
  const topics = new Set<SensitiveTopic>();
  const names = findPersonNames(text);

  if (SOVEREIGNTY_MENTION.test(text)) topics.add("SOVEREIGNTY");
  if (HISTORY_MENTION.test(text) && HISTORY_REVISION_CUES.test(text)) topics.add("HISTORY_REVISION");
  if (names.length > 0) topics.add("NAMED_PERSON");
  if (names.length > 0 && MINOR_CONTEXT.test(text)) topics.add("MINOR_IDENTIFIED");
  if (DEFAMATION_TERMS.test(text) && (BUSINESS_OR_HOUSEHOLD.test(text) || names.length > 0)) topics.add("DEFAMATION_RISK");
  if (SELF_HARM.test(text)) topics.add("SELF_HARM");
  if (DANGEROUS_ACTIVITY.test(text)) topics.add("DANGEROUS_ACTIVITY");
  if (countMatches(GORE_TERMS, text) >= 2) topics.add("GORE");
  if (POLITICAL_AGITATION.test(text)) topics.add("POLITICAL");
  if (GROUP_INSULT.test(text)) topics.add("GROUP_INSULT");

  return [...topics].map((topic) => ({ topic, ...HINTS[topic] }));
}
