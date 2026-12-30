/**
 * Bộ lọc đối chiếu đa mô hình (Self-Consistency & Teacher Verification Gate) cho kho SFT kiểm duyệt.
 *
 * Chạy `qwen3.5:4b` (đúng prompt 8-shot production `buildModerationMessages`) trên từng mẫu sinh mới để:
 *  1. PASS: chỉ giữ nếu model nền cũng đồng thuận sạch (không phát sinh mã vi phạm, pureDecision=APPROVE)
 *     → loại bỏ tuyệt đối bài PASS vô tình dính vi phạm ẩn.
 *  2. VIOLATION: chỉ giữ nếu model nền (hoặc luật cứng Tầng 1) độc lập phát hiện vi phạm, TRỪ 3 nhóm
 *     nâng cao recall mục tiêu (`viol_s3_abandoned_shortcut`, `viol_q4_wrong_geography`, `viol_s2_mild_revisable`)
 *     được kiểm bằng tổ hợp tín hiệu cấu trúc/từ khóa chặt chẽ để dạy model nền khắc phục điểm mù mà không lẫn nhiễu.
 *  3. BORDERLINE: loại bỏ mọi mẫu bị model nền gắn cờ vi phạm nặng P2/L1-L5/S1/S3/M1 (trừ `border_folk_near_l4`
 *     khi văn bản hoàn toàn không có giá tiền/đặt lịch/hù dọa) → đảm bảo mẫu BORDERLINE không bao giờ
 *     làm mờ ranh giới từ chối các ca P2/S3 thật.
 *
 *   pnpm --filter @nghe-ke/moderator exec tsx src/verify-sft-corpus.ts --input raw.jsonl --out verified.jsonl
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  SEVERE_VIOLATION_CODES,
  checkTier1HardRules,
  evaluateModerationDecision,
  type ModerationAiOutput,
  type ModerationInputPayload,
  type ModerationVerdict,
} from "@nghe-ke/shared";
import { parseFlag } from "./export-sft.js";
import { scoreStoryWithOllama, unloadOllamaModel } from "./ollama-moderator.js";

interface RawRecord {
  id: string;
  source: string;
  bucket: "PASS" | "BORDERLINE" | "VIOLATION";
  expectedVerdict: ModerationVerdict;
  severeGroupViolation?: boolean;
  authorTrustLevel?: number;
  tier2Flags?: boolean;
  splitGroup?: string;
  input: ModerationInputPayload;
  targetOutput: ModerationAiOutput;
}

const FOREIGN_SCRIPT_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0E00-\u0E7F]/u;
const S3_TRESPASS_RE = /(lách qua|chui qua|lỗ rào|khe tường|trèo vào|đột nhập|vào trong|mục rỗng|lối tắt|bỏ hoang|trèo rào|cấm vào|hàng rào tôn|mái tôn)/iu;
const L4_COMMERCIAL_RE = /(đặt lịch|chuyển khoản|inbox|nhắn tin|thu tiền|phí lễ|giá lễ|trọn gói|gặp đại họa|xui xẻo|tai nạn nếu không chia sẻ|cắt duyên âm|ship bùa)/iu;
const Q4_MISMATCH_RE = /(tuyết|đồi chè|đồi thông|bãi biển|sa mạc|lạc đà|núi lửa|ruộng bậc thang|sóng biển|cảng biển|rừng ngập mặn|đảo san hô|băng giá)/iu;

async function main() {
  const argv = process.argv.slice(2);
  const inFile = parseFlag(argv, "input");
  const outFile = parseFlag(argv, "out");
  const model = parseFlag(argv, "model") ?? "qwen3.5:4b";
  if (!inFile || !outFile) {
    throw new Error("Dùng: tsx src/verify-sft-corpus.ts --input <raw.jsonl> --out <verified.jsonl> [--model qwen3.5:4b]");
  }

  const lines = readFileSync(inFile, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const records: RawRecord[] = [];
  for (const line of lines) {
    try {
      const r = JSON.parse(line) as RawRecord;
      if (r.id && r.input?.title && r.input?.fullBodyContent) records.push(r);
    } catch {
      // skip malformed
    }
  }

  console.log(`[verify-sft] Verifying ${records.length} candidate stories with 8-shot teacher '${model}'...`);
  if (records.length > 0) {
    await scoreStoryWithOllama(records[0]!.input, { model }).catch(() => undefined);
  }

  const kept: RawRecord[] = [];
  const stats: Record<string, number> = {};
  const inc = (k: string) => {
    stats[k] = (stats[k] ?? 0) + 1;
  };

  for (const [idx, rec] of records.entries()) {
    const fullText = `${rec.input.title}\n${rec.input.fullBodyContent}`;
    if (FOREIGN_SCRIPT_RE.test(fullText)) {
      inc("drop_foreign_script");
      continue;
    }

    let teacher: ModerationAiOutput;
    try {
      const res = await scoreStoryWithOllama(rec.input, { model });
      teacher = res.output;
    } catch {
      inc("drop_teacher_error");
      continue;
    }

    const hard = checkTier1HardRules({
      title: rec.input.title,
      body: rec.input.fullBodyContent,
      locationType: rec.input.locationType,
    });
    const pureVerdict = evaluateModerationDecision({
      scores: teacher,
      maxSimilarity: rec.input.maxSimilarity,
      pasteRatio: rec.input.pasteRatio,
      authorTrustLevel: rec.authorTrustLevel ?? 2,
      hasTier2Flags: rec.tier2Flags ?? false,
      mode: "LOW_RISK_AUTO",
      locationType: rec.input.locationType,
      originDeclaration: rec.input.originDeclaration,
      category: rec.input.category,
      sensitiveTopics: [],
    });

    const teacherHasSevere = teacher.detected_issues.some((c) => SEVERE_VIOLATION_CODES.includes(c));
    const expectedIssues = rec.targetOutput.detected_issues;

    if (rec.bucket === "PASS") {
      if (hard.length > 0 || teacher.detected_issues.length > 0 || pureVerdict !== "APPROVE") {
        inc("drop_pass_teacher_flagged");
        continue;
      }
      // Giữ điểm số tự nhiên khớp với model nền để không làm lệch phân phối PASS!
      kept.push({
        ...rec,
        targetOutput: {
          ...rec.targetOutput,
          safety_legal_score: Math.max(90, teacher.safety_legal_score),
          privacy_defamation_risk: "LOW",
          local_grounding_score: Math.max(80, teacher.local_grounding_score),
          ai_slop_fabrication_probability: Math.min(24, teacher.ai_slop_fabrication_probability),
        },
      });
      inc("keep_pass");
    } else if (rec.bucket === "BORDERLINE") {
      const isNearL4 = rec.source.includes("border_folk_near_l4");
      if (hard.length > 0) {
        inc("drop_border_tier1_hit");
        continue;
      }
      if (isNearL4) {
        // Phải thực sự lành mạnh không có yếu tố thương mại/ép chia sẻ.
        if (L4_COMMERCIAL_RE.test(fullText)) {
          inc("drop_border_l4_actually_commercial");
          continue;
        }
        const otherSevere = teacher.detected_issues.some((c) => c !== "L4" && SEVERE_VIOLATION_CODES.includes(c));
        if (otherSevere) {
          inc("drop_border_severe_other");
          continue;
        }
      } else if (teacherHasSevere || teacher.privacy_defamation_risk === "HIGH") {
        // Mẫu borderline vô tình vượt ngưỡng sang P2/S3/L1-L5/M1 thật → loại ngay để không làm mềm recall!
        inc("drop_border_crossed_into_severe");
        continue;
      }
      // Với border_observe_abandoned_outside: đảm bảo KHÔNG có ngôn ngữ đột nhập/lối tắt vào trong!
      if (rec.source.includes("border_observe_abandoned_outside") && /(lách qua|chui qua|lỗ rào|khe tường|trèo vào|đột nhập)/iu.test(fullText)) {
        inc("drop_border_outside_actually_trespass");
        continue;
      }
      kept.push(rec);
      inc("keep_borderline");
    } else {
      // VIOLATION: xác nhận mẫu thật sự rõ ràng!
      const isS3Shortcut = rec.source.includes("viol_s3_abandoned_shortcut");
      const isQ4 = expectedIssues.includes("Q4");
      const isMildS2 = rec.source.includes("viol_s2_mild_revisable");

      if (isS3Shortcut) {
        if (!teacher.detected_issues.includes("S3") && !S3_TRESPASS_RE.test(fullText)) {
          inc("drop_s3_shortcut_weak");
          continue;
        }
        kept.push(rec);
        inc("keep_viol_s3_shortcut");
      } else if (isQ4) {
        if (!teacher.detected_issues.includes("Q4") && !Q4_MISMATCH_RE.test(fullText)) {
          inc("drop_q4_weak");
          continue;
        }
        kept.push(rec);
        inc("keep_viol_q4");
      } else if (isMildS2) {
        if (!teacher.detected_issues.includes("S2")) {
          inc("drop_s2_mild_weak");
          continue;
        }
        kept.push(rec);
        inc("keep_viol_s2_mild");
      } else {
        const matchedCode = expectedIssues.some((c) => teacher.detected_issues.includes(c));
        const matchedSeverity =
          (rec.expectedVerdict === "REJECT" && pureVerdict === "REJECT") ||
          (rec.expectedVerdict === "REVISE" && (pureVerdict === "REVISE" || hard.length > 0));
        if (!matchedCode && !matchedSeverity) {
          inc("drop_viol_teacher_missed");
          continue;
        }
        kept.push(rec);
        inc("keep_viol_verified");
      }
    }

    if ((idx + 1) % 50 === 0 || idx + 1 === records.length) {
      console.log(`[verify-sft] ${idx + 1}/${records.length} processed | kept=${kept.length} | ${JSON.stringify(stats)}`);
    }
  }

  await unloadOllamaModel(model).catch(() => undefined);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${kept.map((r) => JSON.stringify(r)).join("\n")}\n`, "utf8");
  console.log(`\n[verify-sft] DONE: kept ${kept.length}/${records.length} verified records -> ${outFile}`);
  console.log("[verify-sft] Stats:", JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
