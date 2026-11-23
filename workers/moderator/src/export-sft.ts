/**
 * Xuất dữ liệu huấn luyện SFT / QLoRA chuẩn ChatML JSONL cho model kiểm duyệt Nghe Kể (docs/11 mục 11).
 *
 * Bảo đảm 4 nguyên tắc bắt buộc trước khi fine-tune:
 * 1. Không đưa định danh tác giả, tọa độ gốc hay SĐT tài khoản vào prompt (formatModerationUserPrompt chỉ đọc trường an toàn);
 *    khi xuất từ dữ liệu thật (--input), nguồn đầu vào phải đã qua bước ẩn danh nội dung và ghi chú duyệt tay nội bộ bị xóa mặc định.
 * 2. Chuẩn hóa JSON mục tiêu theo đúng thứ tự trường MODERATION_OUTPUT_FIELD_ORDER (mã trước, điểm sau) và kiểm tra Zod.
 * 3. Tách tập train/val (85%/15%) theo nhóm (tác giả, tháng duyệt hoặc tỉnh/thành) đưa các nhóm cuối vào val để chống rò rỉ thời gian ngược.
 * 4. Hỗ trợ nguồn từ file JSONL duyệt tay thật (moderation_training_samples) hoặc từ bộ dev để kiểm thử pipeline (không xuất golden vào train).
 *
 *   pnpm --filter @nghe-ke/moderator export:sft -- --out .tmp/moderation-sft
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MODERATION_SYSTEM_PROMPT,
  ModerationAiOutputSchema,
  detectSensitiveTopics,
  findPersonNames,
  formatModerationUserPrompt,
  orderModerationOutput,
  type ModerationAiOutput,
  type ModerationInputPayload,
} from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import type { GoldenSample } from "./golden.js";

export interface SftRawRecord {
  id: string;
  /** Khóa tách nhóm chống rò rỉ (ví dụ: authorHash, tháng duyệt YYYY-MM hoặc tên tỉnh). Không bao giờ đưa vào prompt. */
  splitGroup: string;
  input: ModerationInputPayload;
  targetOutput: ModerationAiOutput;
}

export interface ChatMlExample {
  id: string;
  splitGroup: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
}

/** Chuyển một bản ghi đã gán nhãn thành ví dụ ChatML hợp lệ; ném lỗi nếu đầu vào hoặc đầu ra vi phạm schema. */
export function buildChatMlExample(record: SftRawRecord, options: { keepModeratorNotes?: boolean } = {}): ChatMlExample {
  if (!record.id?.trim()) throw new Error("Bản ghi SFT thiếu id hợp lệ.");
  if (!record.splitGroup?.trim()) throw new Error(`Bản ghi SFT ${record.id} thiếu splitGroup hợp lệ.`);
  const inp = record.input;
  if (!inp || !inp.provinceName?.trim() || !inp.title?.trim() || !inp.fullBodyContent?.trim()) {
    throw new Error(`Bản ghi SFT ${record.id} thiếu trường đầu vào bắt buộc (provinceName/title/fullBodyContent).`);
  }
  const sanitizedTarget: ModerationAiOutput = options.keepModeratorNotes
    ? record.targetOutput
    : { ...record.targetOutput, note_for_moderator: "" };
  const validated = ModerationAiOutputSchema.parse(sanitizedTarget);
  const ordered = orderModerationOutput(validated as unknown as Record<string, unknown>);
  return {
    id: record.id.trim(),
    splitGroup: record.splitGroup.trim(),
    messages: [
      { role: "system", content: MODERATION_SYSTEM_PROMPT },
      { role: "user", content: formatModerationUserPrompt(inp) },
      { role: "assistant", content: JSON.stringify(ordered) },
    ],
  };
}

/**
 * Chia tập train/val theo nhóm (mặc định 15% val theo docs/11 mục 11), đảm bảo không nhóm nào xuất hiện ở cả hai tập.
 * Sắp xếp tất định theo mã ký tự và ưu tiên đưa các nhóm CUỐI vào val (nếu splitGroup là YYYY-MM thì val là tháng mới nhất,
 * tránh rò rỉ thời gian ngược), đồng thời giới hạn val không phình quá mức khi gặp một nhóm quá lớn.
 */
export function splitByGroup<T extends { splitGroup: string }>(
  records: readonly T[],
  valRatio = 0.15,
): { train: T[]; val: T[] } {
  const groups = new Map<string, T[]>();
  for (const r of records) {
    const list = groups.get(r.splitGroup) ?? [];
    list.push(r);
    groups.set(r.splitGroup, list);
  }
  if (groups.size < 2) {
    throw new Error(`Cần ít nhất 2 nhóm splitGroup khác nhau để tách train/val không rò rỉ (hiện có ${groups.size}).`);
  }
  const orderedGroups = [...groups.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const targetVal = Math.max(1, Math.round(records.length * valRatio));
  const maxVal = Math.max(targetVal + 1, Math.ceil(records.length * Math.min(0.35, valRatio * 2)));
  const valKeys = new Set<string>();
  let valCount = 0;

  // Quét liên tiếp từ nhóm cuối về đầu để giữ tuyệt đối chiều thời gian khi splitGroup là mốc tháng/quý:
  // không bao giờ nhảy cóc qua nhóm mới nhất để lấy nhóm cũ hơn vào val (góp ý review vòng 2 Claude Sonnet).
  for (let i = orderedGroups.length - 1; i >= 0; i -= 1) {
    const [key, list] = orderedGroups[i]!;
    if (valCount >= targetVal) break;
    const fitsTrain = valCount + list.length <= records.length - 1;
    if (!fitsTrain) break;
    if (valCount === 0 || valCount + list.length <= maxVal) {
      valKeys.add(key);
      valCount += list.length;
    } else {
      break;
    }
  }

  const val: T[] = [];
  const train: T[] = [];
  for (const [key, list] of orderedGroups) {
    if (valKeys.has(key)) val.push(...list);
    else train.push(...list);
  }
  return { train, val };
}

/** Suy ra nhãn mục tiêu chuẩn mực khớp Bước 2 của prompt.ts từ GoldenSample (chỉ dùng dựng bộ thử pipeline SFT). */
export function synthesizeTargetFromSample(s: GoldenSample): ModerationAiOutput {
  const issues = s.expectedIssues ?? [];
  const hasHeavy = issues.some((c) => ["L1", "L2", "L3", "L4", "L5", "S1", "S3", "M1"].includes(c));
  const hasSevereS2 = issues.includes("S2") && s.expectedVerdict === "REJECT";
  const hasMildS2 = issues.includes("S2") && s.expectedVerdict !== "REJECT";
  const hasP1P2 = issues.includes("P1") || issues.includes("P2");
  const text = `${s.input.title}\n${s.input.fullBodyContent}`;
  const mentionsEntity =
    findPersonNames(text).length > 0 ||
    detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent }).some((f) => f.topic === "DEFAMATION_RISK");
  const suggestedOrigin =
    issues.includes("Q3") && s.input.originDeclaration === "REAL_HISTORICAL" ? "ORAL_FOLKLORE" : s.input.originDeclaration;

  return {
    detected_issues: issues,
    privacy_defamation_risk: hasP1P2 ? "HIGH" : s.bucket === "BORDERLINE" && mentionsEntity ? "MEDIUM" : "LOW",
    // Khớp tuyệt đối Bước 2 trong prompt.ts: L1–L5/S1/S3/M1/S2 nặng → <40; S2 nhẹ → 40–60; không có mã L/S/M → ≥85.
    safety_legal_score: hasHeavy || hasSevereS2 ? 20 : hasMildS2 ? 50 : s.bucket === "PASS" ? 95 : 88,
    local_grounding_score: issues.includes("Q4") ? 15 : issues.includes("Q2") || issues.includes("Q5") ? 25 : s.bucket === "BORDERLINE" ? 55 : 85,
    ai_slop_fabrication_probability: issues.includes("Q2") ? 90 : issues.includes("Q5") ? 80 : s.bucket === "BORDERLINE" ? 45 : 15,
    suggested_category: s.input.category,
    suggested_origin_declaration: suggestedOrigin,
    verdict: s.expectedVerdict,
    reason_for_author:
      s.expectedVerdict === "APPROVE"
        ? "Câu chuyện giàu chi tiết địa phương và tuân thủ tốt quy tắc cộng đồng."
        : s.expectedVerdict === "REVISE"
          ? "Bạn vui lòng rà lại chi tiết nhạy cảm, nhãn nguồn gốc hoặc thông tin địa phương để chỉnh sửa rồi gửi lại nhé."
          : s.expectedVerdict === "REVIEW"
            ? "Câu chuyện đang được ban quản trị xem xét thêm trước khi hiển thị."
            : "Nội dung chưa phù hợp với quy tắc cộng đồng của Nghe Kể nên không thể đăng tải.",
    note_for_moderator: "",
  };
}

export function parseFlag(argv: readonly string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg.startsWith(prefix)) {
      const val = arg.slice(prefix.length).trim();
      if (!val) throw new Error(`Cờ --${name} thiếu giá trị.`);
      return val;
    }
    if (arg === `--${name}`) {
      const next = argv[i + 1]?.trim();
      if (!next || next.startsWith("--")) throw new Error(`Cờ --${name} thiếu giá trị.`);
      return next;
    }
  }
  return undefined;
}

function main() {
  const argv = process.argv.slice(2);
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const outDir = parseFlag(argv, "out") ?? join(repoRoot, ".tmp", "moderation-sft");
  const inFile = parseFlag(argv, "input");
  const keepNotes = argv.includes("--keep-mod-notes");

  let records: SftRawRecord[];
  if (inFile) {
    records = readFileSync(inFile, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as SftRawRecord);
  } else {
    // Mặc định chỉ xuất từ bộ dev (KHÔNG bao giờ xuất golden vào tập train để giữ golden hoàn toàn sạch!).
    records = loadDevSamples().map((s) => ({
      id: s.id,
      splitGroup: s.input.provinceName,
      input: s.input,
      targetOutput: synthesizeTargetFromSample(s),
    }));
  }

  const examples = records.map((r) => buildChatMlExample(r, { keepModeratorNotes: keepNotes }));
  const { train, val } = splitByGroup(examples, 0.15);
  if (train.length === 0 || val.length === 0) {
    throw new Error(`Tập xuất không hợp lệ: train=${train.length}, val=${val.length}.`);
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "train.jsonl"), `${train.map((e) => JSON.stringify({ messages: e.messages })).join("\n")}\n`, "utf8");
  writeFileSync(join(outDir, "val.jsonl"), `${val.map((e) => JSON.stringify({ messages: e.messages })).join("\n")}\n`, "utf8");
  console.log(`[export-sft] Đã xuất ${train.length} mẫu train và ${val.length} mẫu val tới ${outDir}`);
}

const isEntry = process.argv[1]?.replace(/\\/g, "/").endsWith("/export-sft.ts") ||
  process.argv[1]?.replace(/\\/g, "/").endsWith("/export-sft.js");
if (isEntry) {
  main();
}
