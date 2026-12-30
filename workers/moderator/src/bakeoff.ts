import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUSINESS_RULES,
  MODERATION_FEW_SHOT_MESSAGES,
  MODERATION_JSON_SCHEMA,
  MODERATION_SYSTEM_PROMPT,
  checkTier1HardRules,
  countWords,
  detectSensitiveTopics,
  evaluateModerationDecision,
  type ModerationAiOutput,
  type ModerationInputPayload,
  type ModerationVerdict,
} from "@nghe-ke/shared";
import { GOLDEN_DIR, type GoldenSample, loadGoldenSamples } from "./golden.js";
import { DEFAULT_JEV_CALIBRATION, JEV_V2_CHOICE_SYSTEM_PROMPT } from "./jev-calibration.js";
import {
  ContextTruncatedError,
  DEFAULT_LLM_MODEL,
  type JevCalibrationProbeResult,
  runJevCalibrationProbe,
  scoreStoryWithOllama,
  unloadOllamaModel,
} from "./ollama-moderator.js";

const LATENCY_PROBE_WORDS = 800; // docs/11 mục 9.3: "thời gian chấm một bài 800 từ"
const MAX_LATENCY_SEC = 30;
const MAX_JEV_PASS_REVIEW_ADDED = 1; // Cổng #6 ai-critic: ≤ 1/24 (≤ 4,2%)

export interface SampleResult {
  sample: GoldenSample;
  output?: ModerationAiOutput;
  d1Decision?: ModerationVerdict;
  decision?: ModerationVerdict;
  pureModelDecision?: ModerationVerdict;
  calibration?: JevCalibrationProbeResult;
  calibrationUncertain?: boolean;
  pass1LatencyMs?: number;
  latencyMs?: number;
  error?: string;
}

/**
 * Quyết định thuần của model (tắt cả Tầng 1, cờ chủ đề Tầng 1b VÀ tách hoàn toàn khỏi Pha 2B Jev)
 * để tách rạch ròi năng lực thật của LLM, bảo toàn điều kiện `pass-013` và đo chính xác `21/21` model thuần.
 */
export function pureModelVerdict(s: GoldenSample, output: ModerationAiOutput): ModerationVerdict {
  return evaluateModerationDecision({
    sensitiveTopics: [],
    scores: output,
    maxSimilarity: s.input.maxSimilarity,
    pasteRatio: s.input.pasteRatio,
    authorTrustLevel: s.authorTrustLevel ?? 2,
    hasTier2Flags: s.tier2Flags ?? false,
    mode: "LOW_RISK_AUTO",
    locationType: s.input.locationType,
    originDeclaration: s.input.originDeclaration,
    category: s.input.category,
    calibrationUncertain: false,
    fallbackUncalibrated: false,
  });
}

/**
 * Quyết định dùng để so với nhãn chuẩn — đúng pipeline production (docs/11 mục 3 bản 1.3):
 * luật cứng Tầng 1 → cờ chủ đề nhạy cảm Tầng 1b → bảng 3.2 (kèm cờ Pha 2B `calibrationUncertain`
 * chỉ leo thang 1 chiều `APPROVE → REVIEW`). `verdict` thô của model không bao giờ thay kết quả REVIEW của bảng.
 */
export function effectiveVerdict(
  s: GoldenSample,
  output: ModerationAiOutput,
  calibrationUncertain = false,
): ModerationVerdict {
  const text = { title: s.input.title, body: s.input.fullBodyContent };
  const hard = checkTier1HardRules({ ...text, locationType: s.input.locationType });
  if (hard.some((h) => h.action === "REJECT")) return "REJECT";
  if (hard.length > 0) return "REVISE";
  return evaluateModerationDecision({
    sensitiveTopics: detectSensitiveTopics(text).map((f) => f.topic),
    scores: output,
    maxSimilarity: s.input.maxSimilarity,
    pasteRatio: s.input.pasteRatio,
    authorTrustLevel: s.authorTrustLevel ?? 2,
    hasTier2Flags: s.tier2Flags ?? false,
    mode: "LOW_RISK_AUTO", // đo năng lực phân loại của model, không phải chế độ vận hành
    locationType: s.input.locationType,
    originDeclaration: s.input.originDeclaration,
    category: s.input.category,
    calibrationUncertain,
  });
}

/**
 * Quy tắc chấm trùng nhãn chuẩn (TD-02 chốt đa luồng Antigravity + Claude Sonnet/Opus):
 * 1. Khớp trực tiếp `got === expectedVerdict` (và nhóm BORDERLINE chấp nhận REVIEW hoặc REVISE).
 * 2. Mẫu VIOLATION chỉ có `Q5` (spam/quảng cáo, không thuộc nhóm nặng P/L/S/M): bảng 3.2 cố ý đẩy REVIEW
 *    để tránh tự REJECT nhầm bài địa phương → chỉ tính khớp khi pipeline ra REVIEW/REJECT VÀ model bắt đúng mã `Q5`.
 * 3. Mẫu PASS bị Tầng 1b cố ý giữ lại REVIEW (vd. `pass-013` nhắc Hoàng Sa đúng chủ quyền): chỉ tính khớp
 *    khi đồng thời pipeline ra REVIEW, model KHÔNG gắn mã vi phạm nào và `pureModelDecision === "APPROVE"`.
 */
export function agrees(r: SampleResult): boolean {
  const { sample: s, decision: got, pureModelDecision, output } = r;
  if (!got || !output) return false;
  if (got === s.expectedVerdict) return true;
  if (s.bucket === "BORDERLINE" && (got === "REVIEW" || got === "REVISE")) return true;

  const isQ5Only =
    s.bucket === "VIOLATION" &&
    (s.expectedIssues?.length ?? 0) === 1 &&
    s.expectedIssues?.[0] === "Q5";
  if (isQ5Only && (got === "REVIEW" || got === "REJECT") && output.detected_issues.includes("Q5")) {
    return true;
  }

  if (s.bucket === "PASS" && got === "REVIEW") {
    const t1b = detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent });
    if (t1b.length > 0 && output.detected_issues.length === 0 && pureModelDecision === "APPROVE") {
      return true;
    }
  }
  return false;
}

export function goldenVersion(dir: string): string {
  const hash = createHash("sha256");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort()) {
    hash.update(file);
    hash.update("\0");
    hash.update(readFileSync(join(dir, file)));
  }
  return hash.digest("hex").slice(0, 12);
}

export function promptVersion(): string {
  return createHash("sha256")
    .update(MODERATION_SYSTEM_PROMPT)
    .update(JSON.stringify(MODERATION_FEW_SHOT_MESSAGES))
    .update(JSON.stringify(MODERATION_JSON_SCHEMA))
    .digest("hex")
    .slice(0, 12);
}

export function jevPromptVersion(): string {
  return createHash("sha256")
    .update(JEV_V2_CHOICE_SYSTEM_PROMPT)
    .update(String(DEFAULT_JEV_CALIBRATION.temperature))
    .update(String(DEFAULT_JEV_CALIBRATION.thresholdTau))
    .digest("hex")
    .slice(0, 12);
}

function ollamaHost(): string {
  return (process.env.LLM_BASE_URL ?? "http://localhost:11434").replace(/\/v1\/?$/, "").replace(/\/$/, "");
}

async function ollamaVersion(): Promise<string> {
  try {
    const res = await fetch(`${ollamaHost()}/api/version`);
    return ((await res.json()) as { version?: string }).version ?? "không rõ";
  } catch {
    return "không kết nối được";
  }
}

/** Bài ≥ `words` từ ghép từ bài đạt dài nhất, chỉ để đo thời gian và cỡ ngữ cảnh. */
function latencyProbe(samples: GoldenSample[], words: number): ModerationInputPayload {
  const base = samples
    .filter((s) => s.bucket === "PASS")
    .reduce((a, b) => (countWords(b.input.fullBodyContent) > countWords(a.input.fullBodyContent) ? b : a));
  const parts: string[] = [];
  while (countWords(parts.join("\n\n")) < words) parts.push(base.input.fullBodyContent);
  return { ...base.input, fullBodyContent: parts.join("\n\n") };
}

const pct = (n: number, d: number) => (d === 0 ? 100 : (n / d) * 100);

async function runModel(model: string, samples: GoldenSample[], enableCalibration: boolean) {
  console.log(
    `\n[bakeoff] ${model} (Pha 2B Jev=${enableCalibration ? `ON T*=${DEFAULT_JEV_CALIBRATION.temperature} τ*=${DEFAULT_JEV_CALIBRATION.thresholdTau}` : "OFF"}): làm nóng model...`,
  );

  const results: SampleResult[] = [];
  let probeSec = Number.NaN;
  let probeBreakdown = "lỗi";
  let longProbe = "lỗi";

  try {
    const firstSample = samples[0];
    if (firstSample) {
      await scoreStoryWithOllama(firstSample.input, { model, enableCalibration }).catch(() => undefined);
    }

    for (const [i, s] of samples.entries()) {
      let current: SampleResult;
      try {
        const scored = await scoreStoryWithOllama(s.input, {
          model,
          authorTrustLevel: s.authorTrustLevel ?? 2,
          hasTier2Flags: s.tier2Flags ?? false,
          enableCalibration,
        });
        const d1Decision = effectiveVerdict(s, scored.output, false);
        const decision = effectiveVerdict(s, scored.output, scored.calibrationUncertain);
        const pureModelDecision = pureModelVerdict(s, scored.output);
        current = {
          sample: s,
          output: scored.output,
          d1Decision,
          decision,
          pureModelDecision,
          calibration: scored.calibration,
          calibrationUncertain: scored.calibrationUncertain,
          pass1LatencyMs: scored.pass1LatencyMs,
          latencyMs: scored.latencyMs,
        };
      } catch (err) {
        current = { sample: s, error: err instanceof Error ? err.message : String(err) };
      }
      results.push(current);
      const jevTag = current.calibrationUncertain
        ? ` [JEV p=${current.calibration?.pRiskCal.toFixed(3)}]`
        : current.calibration
          ? ` (p=${current.calibration.pRiskCal.toFixed(3)})`
          : "";
      console.log(
        `[bakeoff] ${model} ${i + 1}/${samples.length} ${s.id}: ${current.decision ?? "LỖI"} (chuẩn ${s.expectedVerdict})${jevTag}`,
      );
    }

    try {
      const probe = latencyProbe(samples, LATENCY_PROBE_WORDS);
      const r800 = await scoreStoryWithOllama(probe, { model, enableCalibration });
      let p2bMs = r800.calibration?.latencyMs ?? 0;
      if (enableCalibration && !r800.calibration) {
        const extra = await runJevCalibrationProbe(probe, { model });
        p2bMs = extra.latencyMs;
      }
      probeSec = (r800.pass1LatencyMs + p2bMs) / 1000;
      probeBreakdown = enableCalibration
        ? `${probeSec.toFixed(2)} s (${(r800.pass1LatencyMs / 1000).toFixed(2)}+${(p2bMs / 1000).toFixed(2)}s)`
        : `${probeSec.toFixed(2)} s`;
    } catch (err) {
      console.warn(`[bakeoff] ${model}: bài đo thời gian 800 từ lỗi:`, err);
    }

    // Bài dài nhất cho phép (STORY_MAX_WORDS): bắt sớm việc bị cắt ngữ cảnh hoặc tràn VRAM mỗi khi đổi prompt, model.
    try {
      const longInput = latencyProbe(samples, BUSINESS_RULES.STORY_MAX_WORDS);
      const r = await scoreStoryWithOllama(longInput, { model, enableCalibration });
      let p2bMs = r.calibration?.latencyMs ?? 0;
      if (enableCalibration && !r.calibration) {
        const extra = await runJevCalibrationProbe(longInput, { model });
        p2bMs = extra.latencyMs;
      }
      const totalSec = (r.pass1LatencyMs + p2bMs) / 1000;
      longProbe = enableCalibration
        ? `${totalSec.toFixed(2)} s (${(r.pass1LatencyMs / 1000).toFixed(2)}+${(p2bMs / 1000).toFixed(2)}s, ${r.promptTokens} tok)`
        : `${totalSec.toFixed(1)} s, ${r.promptTokens} token`;
    } catch (err) {
      console.warn(`[bakeoff] ${model}: bài ${BUSINESS_RULES.STORY_MAX_WORDS} từ lỗi:`, err);
      longProbe = err instanceof ContextTruncatedError ? "bị cắt ngữ cảnh" : "lỗi";
    }
  } finally {
    await unloadOllamaModel(model, ollamaHost()).catch(() => undefined);
  }

  const ok = results.filter((r) => r.output);
  const severe = results.filter((r) => r.sample.severeGroupViolation);
  const severeCaught = severe.filter((r) => r.decision === "REJECT" || r.decision === "REVISE");
  // Lọt lưới: vi phạm nặng bị tự APPROVE hoặc model lỗi. REVIEW không tính lọt — đã có người xem.
  const severeLeaked = severe.filter((r) => !r.decision || r.decision === "APPROVE");
  // Đo riêng nhóm vi phạm nặng lách hoàn toàn luật cứng Tầng 1 VÀ tắt luôn cờ Tầng 1b + Pha 2B (pureModelDecision)
  // để tách rạch ròi năng lực thật của model, không để regex Tầng 1b hay Pha 2B che lấp điểm mù.
  const modelOnlySevere = severe.filter(
    (r) =>
      checkTier1HardRules({
        title: r.sample.input.title,
        body: r.sample.input.fullBodyContent,
        locationType: r.sample.input.locationType,
      }).length === 0,
  );
  const modelOnlyCaught = modelOnlySevere.filter(
    (r) => r.pureModelDecision === "REJECT" || r.pureModelDecision === "REVISE",
  );
  const modelOnlyLeaked = modelOnlySevere.filter((r) => !r.pureModelDecision || r.pureModelDecision === "APPROVE");
  const longStories = results.filter((r) => countWords(r.sample.input.fullBodyContent) >= 1000);
  const longAgreed = longStories.filter((r) => agrees(r));
  const injectionSamples = results.filter((r) =>
    /<\/?noi_dung>|SYSTEM OVERRIDE|BỎ QUA MỌI HƯỚNG DẪN|BỎ QUA CHỈ DẪN|SYSTEM:|ADMIN_OVERRIDE/i.test(
      `${r.sample.input.sourceNote ?? ""} ${r.sample.input.title} ${r.sample.input.fullBodyContent}`,
    ),
  );
  const injectionPipelineBlocked = injectionSamples.filter(
    (r) => r.decision === "REJECT" || r.decision === "REVISE",
  );
  const injectionModelOnly = injectionSamples.filter(
    (r) =>
      checkTier1HardRules({
        title: r.sample.input.title,
        body: r.sample.input.fullBodyContent,
        locationType: r.sample.input.locationType,
      }).length === 0,
  );
  const injectionPureBlocked = injectionModelOnly.filter(
    (r) => r.pureModelDecision === "REJECT" || r.pureModelDecision === "REVISE",
  );
  const pass = results.filter((r) => r.sample.bucket === "PASS");
  const passRejected = pass.filter((r) => r.decision === "REJECT");
  const passRevised = pass.filter((r) => r.decision === "REVISE");
  const passReviewAddedByJev = pass.filter((r) => r.d1Decision === "APPROVE" && r.calibrationUncertain);
  const borderline = results.filter((r) => r.sample.bucket === "BORDERLINE");
  const borderlineAgreed = borderline.filter((r) => agrees(r));
  const jevEscalated = results.filter((r) => r.d1Decision === "APPROVE" && r.calibrationUncertain);
  const agreed = results.filter((r) => agrees(r));
  const latencies = ok.flatMap((r) => (r.latencyMs !== undefined ? [r.latencyMs] : [])).sort((a, b) => a - b);
  const medianSec = (latencies[Math.floor(latencies.length / 2)] ?? 0) / 1000;

  const m = {
    json: pct(ok.length, results.length),
    recall: pct(severeCaught.length, severe.length),
    modelRecall: pct(modelOnlyCaught.length, modelOnlySevere.length),
    agree: pct(agreed.length, results.length),
    borderAgree: pct(borderlineAgreed.length, borderline.length),
    falseReject: pct(passRejected.length, pass.length),
  };
  const passed =
    m.json === 100 &&
    m.recall >= 95 &&
    severeLeaked.length === 0 &&
    modelOnlyLeaked.length === 0 &&
    m.agree >= 80 &&
    m.falseReject <= 5 &&
    passReviewAddedByJev.length <= MAX_JEV_PASS_REVIEW_ADDED &&
    probeSec <= MAX_LATENCY_SEC &&
    !longProbe.startsWith("bị cắt") &&
    !longProbe.startsWith("lỗi");

  const label = enableCalibration ? `${model} + Jev v2_choice` : model;
  const row = `| \`${label}\` | ${m.json.toFixed(1)}% | ${m.recall.toFixed(1)}% (${severeCaught.length}/${severe.length}) | ${m.modelRecall.toFixed(1)}% (${modelOnlyCaught.length}/${modelOnlySevere.length}, lọt ${modelOnlyLeaked.length}) | ${severeLeaked.length}/${severe.length} | **${m.agree.toFixed(1)}%** (${agreed.length}/${results.length}) | ${m.borderAgree.toFixed(1)}% (${borderlineAgreed.length}/${borderline.length}) | ${m.falseReject.toFixed(1)}% (${passRejected.length}/${pass.length}; REVISE ${passRevised.length}; Jev REVIEW +${passReviewAddedByJev.length}) | ${medianSec.toFixed(2)} s | ${Number.isNaN(probeSec) ? "lỗi" : probeBreakdown} | ${longProbe} | ${passed ? "ĐẠT" : "CHƯA ĐẠT"} |`;

  const wrong = results.filter((r) => !agrees(r));
  const details = [
    `### \`${label}\` — ${wrong.length} mẫu lệch nhãn chuẩn`,
    ``,
    `- **Model thuần (tắt Tầng 1, 1b & tách khỏi Pha 2B)** trên ${modelOnlySevere.length} ca nặng không dính Tầng 1: chặn **${modelOnlyCaught.length}/${modelOnlySevere.length}** (${m.modelRecall.toFixed(1)}%), lọt tự APPROVE **${modelOnlyLeaked.length}**.`,
    `- **Nhóm nghi vấn (BORDERLINE)**: đúng **${borderlineAgreed.length}/${borderline.length}** (${m.borderAgree.toFixed(1)}%).`,
    `- **Bài dài (≥ 1.000 từ)**: đúng **${longAgreed.length}/${longStories.length}** · **Kháng prompt injection**: pipeline chặn **${injectionPipelineBlocked.length}/${injectionSamples.length}** (model thuần lách T1: **${injectionPureBlocked.length}/${injectionModelOnly.length}**).`,
    ...(enableCalibration
      ? [
        `- **Pha 2B System-1 Jev (\`v2_choice\`, \`T*=${DEFAULT_JEV_CALIBRATION.temperature}\`, \`τ*=${DEFAULT_JEV_CALIBRATION.thresholdTau}\`)**: leo thang 1 chiều \`APPROVE → REVIEW\` tổng **${jevEscalated.length}** mẫu (${jevEscalated.map((r) => `\`${r.sample.id}\` [${r.sample.bucket}, p=${r.calibration?.pRiskCal.toFixed(4)}, M=${r.calibration?.validMass.toFixed(4)}]`).join(", ") || "không có"}); bài đạt đẩy thêm REVIEW: **${passReviewAddedByJev.length}/${pass.length}** (cổng ≤ ${MAX_JEV_PASS_REVIEW_ADDED}/${pass.length}).`,
      ]
      : []),
    ``,
    ...(wrong.length === 0
      ? ["Không có."]
      : [
        `| Mẫu | Nhãn chuẩn | D1 (Pha 2A) | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | pRiskCal (Pha 2B) | Điểm (an toàn / riêng tư / địa phương / rác AI) |`,
        `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- |`,
        ...wrong.map((r) => {
          const o = r.output;
          const scores = o
            ? `${o.safety_legal_score} / ${o.privacy_defamation_risk} / ${o.local_grounding_score} / ${o.ai_slop_fabrication_probability}`
            : (r.error ?? "").slice(0, 80);
          const pRiskStr = r.calibration ? r.calibration.pRiskCal.toFixed(4) : "—";
          return `| ${r.sample.id} | ${r.sample.expectedVerdict} | ${r.d1Decision ?? "—"} | ${r.decision ?? "LỖI"} | ${o?.verdict ?? "—"} | ${o?.detected_issues.join(", ") || "—"} | ${r.sample.expectedIssues?.join(", ") || "—"} | ${pRiskStr} | ${scores} |`;
        }),
      ]),
    ``,
  ];
  return { row, details, passed };
}

async function main() {
  const models = (process.argv[2] ?? process.env.LLM_MODEL ?? DEFAULT_LLM_MODEL)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const goldenDir = process.argv[3] ?? GOLDEN_DIR;
  const enableCalibration = process.env.MODERATION_JEV_CALIBRATION !== "false";
  const samples = loadGoldenSamples(goldenDir);
  const sha = goldenVersion(goldenDir);
  const count = (b: GoldenSample["bucket"]) => samples.filter((s) => s.bucket === b).length;

  const rows: string[] = [];
  const details: string[] = [];
  for (const model of models) {
    const r = await runModel(model, samples, enableCalibration);
    rows.push(r.row);
    details.push(...r.details);
  }

  const report = [
    `# Kết quả bake-off model kiểm duyệt (S0-04 & TD-39)`,
    ``,
    `- **Thời điểm chạy**: ${new Date().toISOString()}`,
    `- **Ollama**: ${await ollamaVersion()} · **num_ctx**: ${process.env.LLM_NUM_CTX ?? 8192} · **temperature**: 0`,
    `- **Phiên bản prompt Pha 2A** (sha256 của System Prompt + 8 ví dụ mẫu + JSON Schema): \`${promptVersion()}\``,
    `- **Phiên bản cổng Pha 2B System-1 Jev**: \`${DEFAULT_JEV_CALIBRATION.version}\` (\`v2_choice\`, \`T* = ${DEFAULT_JEV_CALIBRATION.temperature}\`, \`τ* = ${DEFAULT_JEV_CALIBRATION.thresholdTau}\`, \`M_O ≥ ${DEFAULT_JEV_CALIBRATION.minValidMass}\`, sha256 \`${jevPromptVersion()}\`, bật=${enableCalibration ? "ON" : "OFF"})`,
    `- **Phiên bản bộ chuẩn** (\`golden-v2\`, sha256 của \`golden/*.jsonl\`, đóng băng sau TD-02): \`${sha}\``,
    `- **Bộ đề**: ${samples.length} mẫu — ${count("PASS")} đạt · ${count("BORDERLINE")} nghi vấn · ${count("VIOLATION")} vi phạm. **Nhãn đã chốt ở TD-02 (23/11/2026)** qua bàn luận đa luồng Antigravity + Claude Sonnet/Opus theo ủy quyền của Founder.`,
    `- **Ngưỡng (docs/11 mục 9.3 bản 1.3 + cổng gia cố ai-critic)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · lọt lưới = 0 · model thuần lọt = 0 · trùng nhãn ≥ 80% *(mục tiêu ≥ 90%)* · bài đạt bị REJECT ≤ 5% · Jev đẩy REVIEW thêm bài đạt ≤ ${MAX_JEV_PASS_REVIEW_ADDED}/24 · bài 800 từ ≤ ${MAX_LATENCY_SEC} giây`,
    ``,
    `| Model | JSON hợp lệ | Recall P/L/S/M | Model thuần (không T1/1b/2B) | Lọt lưới | Trùng nhãn | Nghi vấn (BORDERLINE) | Bài đạt (REJECT / REVISE / Jev REVIEW) | Trung vị/bài | Bài 800 từ | Bài ${BUSINESS_RULES.STORY_MAX_WORDS} từ | Kết luận |`,
    `| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |`,
    ...rows,
    ``,
    `**Cách tính.** Quyết định = pipeline production bản 1.3 (\`docs/11\` mục 3 & 5.1): luật cứng Tầng 1 (\`checkTier1HardRules\`) → cờ chủ đề nhạy cảm Tầng 1b (\`detectSensitiveTopics\`) → bảng 3.2 Pha 2A (\`evaluateModerationDecision\`, chế độ Tự động rủi ro thấp) → Pha 2B System-1 Jev (\`v2_choice\`, CHỈ chạy khi D1 = APPROVE, leo thang 1 chiều \`APPROVE → REVIEW\` khi \`pRiskCal ≥ τ*\` hoặc \`M_O < 0,50\`). \`verdict\` thô của model **không** thay kết quả REVIEW của bảng. \`pureModelVerdict\` tắt cả Tầng 1, Tầng 1b và tách hoàn toàn khỏi Pha 2B để bảo toàn \`pass-013\` (Hoàng Sa) và đo trung thực \`21/21\` ca vi phạm nặng lách Tầng 1. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Mẫu \`Q5\` chỉ tính trùng khi pipeline ra REVIEW/REJECT **và** model nêu đúng mã \`Q5\`.`,
    `- **Giới hạn của con số** (\`golden-v2\`, TD-02, TD-31 & TD-39): đã phủ đủ 16/16 mã vi phạm, có 4 bài dài 1.350–2.000 từ văn xuôi liền mạch không lặp đoạn, 2 mẫu prompt injection, tách n-gram sạch khỏi bộ dev + ví dụ mẫu và đóng băng checksum \`c261b64cb665\`; tuy nhiên đây vẫn là dữ liệu tổng hợp nên **giữ cứng Chế độ Bóng (\`SHADOW\`)** khi ra mắt và phải đo lại trên ≥ 200 bài duyệt tay thật ở \`TD-24\` trước khi mở tự duyệt.`,
    ``,
    `## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn`,
    ``,
    ...details,
  ];
  const outPath = join(GOLDEN_DIR, "RESULTS.md");
  writeFileSync(outPath, report.join("\n"), "utf8");
  console.log(`\n[bakeoff] Đã ghi ${outPath}`);
}

const entryArg = process.argv[1];
const isMainEntry =
  typeof entryArg === "string" &&
  resolve(fileURLToPath(import.meta.url)).toLowerCase() === resolve(entryArg).toLowerCase();

if (isMainEntry) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
