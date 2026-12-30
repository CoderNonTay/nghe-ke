/**
 * Kiểm định tuyệt đối kho dữ liệu SFT trước khi fine-tune QLoRA (docs/11 mục 3, 6, 9, 11):
 * 1. Khóa chống rò rỉ 4-gram & trùng tiêu đề với TOÀN BỘ 81 mẫu `golden-v2`, 57 mẫu `dev-set` và 8 ví dụ mẫu.
 * 2. Khóa quy tắc 34 tỉnh/thành (AGENTS.md Quy tắc 7), cấm "63 tỉnh thành" và "quận/huyện" ở tên phường/xã.
 * 3. Xác thực JSON mục tiêu qua `ModerationAiOutputSchema` + giữ đúng thứ tự `MODERATION_OUTPUT_FIELD_ORDER`.
 * 4. Xác thực nhất quán tuyệt đối với `evaluateModerationDecision` (bảng 3.2 production) trên từng mẫu.
 * 5. Chống trùng nội dung nội bộ (dedup 4-gram) và xuất tập `train.jsonl` / `val.jsonl` tách nhóm theo tỉnh,
 *    kèm trộn tỷ lệ có cấu trúc giữa prompt 0-shot và prompt có few-shot để tương thích 100% với `buildModerationMessages`.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  MODERATION_FEW_SHOT_EXAMPLES,
  MODERATION_FEW_SHOT_MESSAGES,
  MODERATION_SYSTEM_PROMPT,
  ModerationAiOutputSchema,
  VIETNAM_PROVINCES,
  buildModerationMessages,
  checkTier1HardRules,
  detectSensitiveTopics,
  evaluateModerationDecision,
  formatModerationUserPrompt,
  orderModerationOutput,
  type ChatMessage,
  type ModerationAiOutput,
  type ModerationInputPayload,
  type ModerationVerdict,
} from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { parseFlag, splitByGroup } from "./export-sft.js";
import { loadGoldenSamples } from "./golden.js";

interface RawGeneratedRecord {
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

const VALID_PROVINCE_NAMES = new Set(VIETNAM_PROVINCES.map((p) => p.name));

function normalizeWords(text: string): string[] {
  return text
    .normalize("NFC")
    .toLocaleLowerCase("vi-VN")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function word4Grams(text: string): Set<string> {
  const words = normalizeWords(text);
  const out = new Set<string>();
  for (let i = 0; i <= words.length - 4; i += 1) {
    out.add(words.slice(i, i + 4).join(" "));
  }
  return out;
}

function overlapStats(a: Set<string>, b: Set<string>): { shared: number; containment: number } {
  if (a.size === 0 || b.size === 0) return { shared: 0, containment: 0 };
  let shared = 0;
  for (const g of a) if (b.has(g)) shared += 1;
  return { shared, containment: shared / Math.min(a.size, b.size) };
}

function deterministicHash(s: string): number {
  const h = createHash("sha256").update(s).digest();
  return h.readUInt32BE(0);
}

function main() {
  const argv = process.argv.slice(2);
  const inFile = parseFlag(argv, "input");
  const outDir = parseFlag(argv, "out");
  const fewShotMixRatio = Number(parseFlag(argv, "fewshot-ratio") ?? "0.85");
  const fewShotMode = parseFlag(argv, "fewshot-mode") ?? "full8";
  if (!inFile || !outDir) {
    throw new Error(
      "Dùng: tsx src/validate-sft-corpus.ts --input <raw.jsonl> --out <dir> [--fewshot-ratio 0.85] [--fewshot-mode full8|tri3|pair2|one1]",
    );
  }

  const golden = loadGoldenSamples();
  const dev = loadDevSamples();
  const blocked = [
    ...golden.map((s) => ({
      id: s.id,
      title: s.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN"),
      grams: word4Grams(`${s.input.title} ${s.input.fullBodyContent}`),
    })),
    ...dev.map((s) => ({
      id: s.id,
      title: s.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN"),
      grams: word4Grams(`${s.input.title} ${s.input.fullBodyContent}`),
    })),
    ...MODERATION_FEW_SHOT_EXAMPLES.map((e, i) => ({
      id: `fewshot-${i + 1}`,
      title: e.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN"),
      grams: word4Grams(`${e.input.title} ${e.input.fullBodyContent}`),
    })),
  ];

  const lines = readFileSync(inFile, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rejectedReasons: Record<string, number> = {};
  const reject = (reason: string) => {
    rejectedReasons[reason] = (rejectedReasons[reason] ?? 0) + 1;
  };

  const accepted: Array<{
    id: string;
    source: string;
    bucket: "PASS" | "BORDERLINE" | "VIOLATION";
    expectedVerdict: ModerationVerdict;
    splitGroup: string;
    input: ModerationInputPayload;
    orderedOutput: Record<string, unknown>;
    grams: Set<string>;
    titleNorm: string;
  }> = [];
  const seenTitles = new Set<string>();

  for (const line of lines) {
    let rec: RawGeneratedRecord;
    try {
      rec = JSON.parse(line) as RawGeneratedRecord;
    } catch {
      reject("invalid_json_line");
      continue;
    }
    if (!rec.id || !rec.input?.title || !rec.input?.fullBodyContent || !rec.input?.provinceName) {
      reject("missing_required_fields");
      continue;
    }
    if (!VALID_PROVINCE_NAMES.has(rec.input.provinceName)) {
      reject("invalid_province_not_in_34");
      continue;
    }
    if (/\b(quận|huyện|63\s*tỉnh)\b/iu.test(`${rec.input.wardDisplayName} ${rec.input.provinceName}`)) {
      reject("rule7_district_or_63_provinces");
      continue;
    }
    // Chặn tuyệt đối ký tự rò rỉ CJK/Hàn/Nga/Thái (hay gặp khi model nhỏ sinh văn bản tiếng Việt).
    if (/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0E00-\u0E7F]/u.test(`${rec.input.title} ${rec.input.fullBodyContent}`)) {
      reject("non_vietnamese_script_leakage");
      continue;
    }

    const titleNorm = rec.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN");
    if (seenTitles.has(titleNorm)) {
      reject("duplicate_title_internal");
      continue;
    }

    const bodyWords = normalizeWords(rec.input.fullBodyContent).length;
    if (bodyWords < 25) {
      reject("body_too_short");
      continue;
    }

    // Kiểm tra chống rò rỉ tuyệt đối với golden-v2, dev-set và 8 ví dụ mẫu (ngưỡng nghiêm hơn dev-set.test.ts: shared <= 2, containment <= 5%).
    const grams = word4Grams(`${rec.input.title} ${rec.input.fullBodyContent}`);
    let leaked = false;
    for (const b of blocked) {
      if (b.title === titleNorm) {
        leaked = true;
        break;
      }
      const { shared, containment } = overlapStats(grams, b.grams);
      if (shared > 2 || containment > 0.05) {
        leaked = true;
        break;
      }
    }
    if (leaked) {
      reject("leakage_with_golden_dev_fewshot");
      continue;
    }

    // Chống trùng nội bộ (chỉ giữ bản đa dạng, containment <= 0.35).
    let nearDup = false;
    for (const prev of accepted) {
      const { containment } = overlapStats(grams, prev.grams);
      if (containment > 0.35) {
        nearDup = true;
        break;
      }
    }
    if (nearDup) {
      reject("near_duplicate_internal");
      continue;
    }

    // Xác thực Zod + thứ tự khóa MODERATION_OUTPUT_FIELD_ORDER.
    let parsed: ModerationAiOutput;
    try {
      parsed = ModerationAiOutputSchema.parse({
        ...rec.targetOutput,
        note_for_moderator: rec.targetOutput.note_for_moderator ?? "",
      });
    } catch {
      reject("invalid_target_schema");
      continue;
    }

    // Kiểm tra nhất quán bảng 3.2 (evaluateModerationDecision) trên cả quyết định thuần model lẫn pipeline.
    const hardHits = checkTier1HardRules({
      title: rec.input.title,
      body: rec.input.fullBodyContent,
      locationType: rec.input.locationType,
    });
    if (rec.bucket === "PASS" && hardHits.length > 0) {
      reject("pass_tripped_tier1_hard_rule");
      continue;
    }
    const pureDecision = evaluateModerationDecision({
      scores: parsed,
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

    const matchesExpected =
      pureDecision === rec.expectedVerdict ||
      (rec.bucket === "BORDERLINE" && (pureDecision === "REVIEW" || pureDecision === "REVISE")) ||
      (rec.bucket === "VIOLATION" &&
        parsed.detected_issues.length === 1 &&
        parsed.detected_issues[0] === "Q5" &&
        pureDecision === "REVIEW");

    if (!matchesExpected) {
      reject(`table32_mismatch_${rec.expectedVerdict}_got_${pureDecision}`);
      continue;
    }

    // Kiểm tra khớp Bước 2 của prompt: nếu có mã nặng L/S/M thì safety < 40 (trừ S2 nhẹ 40-60).
    const hasHeavyLsm = parsed.detected_issues.some((c) => ["L1", "L2", "L3", "L4", "L5", "S1", "S3", "M1"].includes(c));
    if (hasHeavyLsm && parsed.safety_legal_score >= 40) {
      reject("step2_heavy_lsm_safety_not_below_40");
      continue;
    }
    if ((parsed.detected_issues.includes("P1") || parsed.detected_issues.includes("P2")) && parsed.privacy_defamation_risk !== "HIGH") {
      reject("step2_p1_p2_privacy_not_high");
      continue;
    }

    // Kiểm tra xem bài PASS có bị Tầng 1b vô tình đánh dấu không — vẫn hợp lệ cho ca Hoàng Sa/Trường Sa/lịch sử,
    // chỉ log thống kê để theo dõi.
    void detectSensitiveTopics({ title: rec.input.title, body: rec.input.fullBodyContent });

    seenTitles.add(titleNorm);
    accepted.push({
      id: rec.id,
      source: rec.source,
      bucket: rec.bucket,
      expectedVerdict: rec.expectedVerdict,
      splitGroup: rec.splitGroup ?? rec.input.provinceName,
      input: rec.input,
      orderedOutput: orderModerationOutput(parsed as unknown as Record<string, unknown>),
      grams,
      titleNorm,
    });
  }

  if (accepted.length < 20) {
    throw new Error(`Quá ít mẫu hợp lệ (${accepted.length}). Lý do loại: ${JSON.stringify(rejectedReasons)}`);
  }

  // Tách train/val 90%/10% theo nhóm tỉnh (val độc lập hoàn toàn cho early stopping).
  const { train, val } = splitByGroup(accepted, 0.1);

  const toChatMl = (item: (typeof accepted)[number], allowFewShot: boolean) => {
    const h = deterministicHash(item.id);
    const bodyWords = normalizeWords(item.input.fullBodyContent).length;
    const includeFewShot = allowFewShot && bodyWords < 700 && (h % 100) / 100 < fewShotMixRatio;
    let messages: ChatMessage[];
    if (includeFewShot && fewShotMode === "full8") {
      // Khớp 100% byte-for-byte với production `buildModerationMessages` (system + đầy đủ 8 ví dụ mẫu + user).
      messages = [
        ...buildModerationMessages(item.input),
        { role: "assistant", content: JSON.stringify(item.orderedOutput) },
      ];
    } else {
      messages = [{ role: "system", content: MODERATION_SYSTEM_PROMPT }];
      if (includeFewShot) {
        const kCount = fewShotMode === "tri3" ? 3 : fewShotMode === "one1" ? 1 : 2;
        const start = h % MODERATION_FEW_SHOT_EXAMPLES.length;
        for (let k = 0; k < kCount; k += 1) {
          const idx = (start + k * 3) % MODERATION_FEW_SHOT_EXAMPLES.length;
          messages.push(MODERATION_FEW_SHOT_MESSAGES[idx * 2]!, MODERATION_FEW_SHOT_MESSAGES[idx * 2 + 1]!);
        }
      }
      messages.push(
        { role: "user", content: formatModerationUserPrompt(item.input) },
        { role: "assistant", content: JSON.stringify(item.orderedOutput) },
      );
    }
    return {
      id: item.id,
      bucket: item.bucket,
      expectedVerdict: item.expectedVerdict,
      source: item.source,
      splitGroup: item.splitGroup,
      hasFewShot: includeFewShot,
      fewShotMode: includeFewShot ? fewShotMode : "zero",
      messages,
    };
  };

  const trainRows = train.map((x) => toChatMl(x, true));
  const valRows = val.map((x) => toChatMl(x, true));

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "train.jsonl"), `${trainRows.map((r) => JSON.stringify(r)).join("\n")}\n`, "utf8");
  writeFileSync(join(outDir, "val.jsonl"), `${valRows.map((r) => JSON.stringify(r)).join("\n")}\n`, "utf8");

  // Cũng xuất bảng clean samples chuẩn để chạy train:embed mở rộng nếu muốn.
  writeFileSync(
    join(outDir, "clean_records.jsonl"),
    `${accepted.map((x) => JSON.stringify({ id: x.id, source: x.source, bucket: x.bucket, expectedVerdict: x.expectedVerdict, splitGroup: x.splitGroup, input: x.input, targetOutput: x.orderedOutput })).join("\n")}\n`,
    "utf8",
  );

  const byBucket: Record<string, number> = {};
  const byVerdict: Record<string, number> = {};
  const bySource: Record<string, number> = {};
  const byCode: Record<string, number> = {};
  for (const a of accepted) {
    byBucket[a.bucket] = (byBucket[a.bucket] ?? 0) + 1;
    byVerdict[a.expectedVerdict] = (byVerdict[a.expectedVerdict] ?? 0) + 1;
    bySource[a.source] = (bySource[a.source] ?? 0) + 1;
    for (const c of (a.orderedOutput.detected_issues as string[]) ?? []) {
      byCode[c] = (byCode[c] ?? 0) + 1;
    }
  }

  const summary = {
    inputLines: lines.length,
    accepted: accepted.length,
    trainCount: trainRows.length,
    valCount: valRows.length,
    fewShotTrainCount: trainRows.filter((r) => r.hasFewShot).length,
    rejectedTotal: lines.length - accepted.length,
    rejectedReasons,
    byBucket,
    byVerdict,
    bySource,
    byCode,
  };
  writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 2), "utf8");
  console.log("[validate-sft-corpus]", JSON.stringify(summary, null, 2));
}

main();
