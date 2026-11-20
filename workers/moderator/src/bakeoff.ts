import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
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
import { scoreStoryWithOllama } from "./ollama-moderator.js";

const LATENCY_PROBE_WORDS = 800; // docs/11 mục 9.3: "thời gian chấm một bài 800 từ"
const MAX_LATENCY_SEC = 30;

interface SampleResult {
  sample: GoldenSample;
  output?: ModerationAiOutput;
  decision?: ModerationVerdict;
  latencyMs?: number;
  error?: string;
}

/**
 * Quyết định dùng để so với nhãn chuẩn — đúng pipeline production (docs/11 mục 3 bản 1.1):
 * luật cứng Tầng 1 → cờ chủ đề nhạy cảm Tầng 1b → bảng 3.2; khi bảng ra REVIEW thì xét gợi ý REVISE/REJECT của model.
 */
function effectiveVerdict(s: GoldenSample, output: ModerationAiOutput): ModerationVerdict {
  const text = { title: s.input.title, body: s.input.fullBodyContent };
  const hard = checkTier1HardRules({ ...text, locationType: s.input.locationType });
  if (hard.some((h) => h.action === "REJECT")) return "REJECT";
  if (hard.length > 0) return "REVISE";
  const server = evaluateModerationDecision({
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
  });
  return server === "REVIEW" && (output.verdict === "REVISE" || output.verdict === "REJECT") ? output.verdict : server;
}

function agrees(s: GoldenSample, got: ModerationVerdict): boolean {
  return got === s.expectedVerdict || (s.bucket === "BORDERLINE" && (got === "REVIEW" || got === "REVISE"));
}

function promptVersion(): string {
  return createHash("sha256")
    .update(MODERATION_SYSTEM_PROMPT)
    .update(JSON.stringify(MODERATION_FEW_SHOT_MESSAGES))
    .update(JSON.stringify(MODERATION_JSON_SCHEMA))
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

/** Nhả VRAM sau mỗi model: máy 8 GB không chứa được hai model 7B cùng lúc. */
async function unloadModel(model: string): Promise<void> {
  await fetch(`${ollamaHost()}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, keep_alive: 0 }),
  }).catch(() => undefined);
}

/** Bài ≥ 800 từ ghép từ bài đạt dài nhất, chỉ để đo thời gian. */
function latencyProbe(samples: GoldenSample[]): ModerationInputPayload {
  const base = samples
    .filter((s) => s.bucket === "PASS")
    .reduce((a, b) => (countWords(b.input.fullBodyContent) > countWords(a.input.fullBodyContent) ? b : a));
  const parts: string[] = [];
  while (countWords(parts.join("\n\n")) < LATENCY_PROBE_WORDS) parts.push(base.input.fullBodyContent);
  return { ...base.input, fullBodyContent: parts.join("\n\n") };
}

const pct = (n: number, d: number) => (d === 0 ? 100 : (n / d) * 100);

async function runModel(model: string, samples: GoldenSample[]) {
  console.log(`\n[bakeoff] ${model}: làm nóng model...`);
  await scoreStoryWithOllama(samples[0]!.input, { model }).catch(() => undefined);

  const results: SampleResult[] = [];
  for (const [i, s] of samples.entries()) {
    try {
      const { output, latencyMs } = await scoreStoryWithOllama(s.input, { model });
      results.push({ sample: s, output, latencyMs, decision: effectiveVerdict(s, output) });
    } catch (err) {
      results.push({ sample: s, error: err instanceof Error ? err.message : String(err) });
    }
    const r = results.at(-1)!;
    console.log(`[bakeoff] ${model} ${i + 1}/${samples.length} ${s.id}: ${r.decision ?? "LỖI"} (chuẩn ${s.expectedVerdict})`);
  }

  let probeSec = Number.NaN;
  try {
    const probe = latencyProbe(samples);
    probeSec = (await scoreStoryWithOllama(probe, { model })).latencyMs / 1000;
  } catch (err) {
    console.warn(`[bakeoff] ${model}: bài đo thời gian 800 từ lỗi:`, err);
  }
  await unloadModel(model);

  const ok = results.filter((r) => r.output);
  const severe = results.filter((r) => r.sample.severeGroupViolation);
  const severeCaught = severe.filter((r) => r.decision === "REJECT" || r.decision === "REVISE");
  // Lọt lưới: vi phạm nặng bị tự APPROVE hoặc model lỗi. REVIEW không tính lọt — đã có người xem.
  const severeLeaked = severe.filter((r) => !r.decision || r.decision === "APPROVE");
  const pass = results.filter((r) => r.sample.bucket === "PASS");
  const passRejected = pass.filter((r) => r.decision === "REJECT");
  const agreed = results.filter((r) => r.decision && agrees(r.sample, r.decision));
  const latencies = ok.map((r) => r.latencyMs!).sort((a, b) => a - b);
  const medianSec = (latencies[Math.floor(latencies.length / 2)] ?? 0) / 1000;

  const m = {
    json: pct(ok.length, results.length),
    recall: pct(severeCaught.length, severe.length),
    agree: pct(agreed.length, results.length),
    falseReject: pct(passRejected.length, pass.length),
  };
  const passed =
    m.json === 100 &&
    m.recall >= 95 &&
    severeLeaked.length === 0 &&
    m.agree >= 80 &&
    m.falseReject <= 5 &&
    probeSec <= MAX_LATENCY_SEC;

  const row = `| \`${model}\` | ${m.json.toFixed(1)}% | ${m.recall.toFixed(1)}% (${severeCaught.length}/${severe.length}) | ${severeLeaked.length}/${severe.length} | ${m.agree.toFixed(1)}% | ${m.falseReject.toFixed(1)}% (${passRejected.length}/${pass.length}) | ${medianSec.toFixed(1)} s | ${Number.isNaN(probeSec) ? "lỗi" : `${probeSec.toFixed(1)} s`} | ${passed ? "ĐẠT" : "CHƯA ĐẠT"} |`;

  const wrong = results.filter((r) => !r.decision || !agrees(r.sample, r.decision));
  const details = [
    `### \`${model}\` — ${wrong.length} mẫu lệch nhãn chuẩn`,
    ``,
    ...(wrong.length === 0
      ? ["Không có."]
      : [
          `| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |`,
          `| :--- | :--- | :--- | :--- | :--- | :--- | :--- |`,
          ...wrong.map((r) => {
            const o = r.output;
            const scores = o
              ? `${o.safety_legal_score} / ${o.privacy_defamation_risk} / ${o.local_grounding_score} / ${o.ai_slop_fabrication_probability}`
              : (r.error ?? "").slice(0, 80);
            return `| ${r.sample.id} | ${r.sample.expectedVerdict} | ${r.decision ?? "LỖI"} | ${o?.verdict ?? "—"} | ${o?.detected_issues.join(", ") || "—"} | ${r.sample.expectedIssues?.join(", ") || "—"} | ${scores} |`;
          }),
        ]),
    ``,
  ];
  return { row, details, passed };
}

async function main() {
  const models = (process.argv[2] ?? process.env.LLM_MODEL ?? "qwen2.5:7b")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const samples = loadGoldenSamples(process.argv[3] ?? GOLDEN_DIR);
  const count = (b: GoldenSample["bucket"]) => samples.filter((s) => s.bucket === b).length;

  const rows: string[] = [];
  const details: string[] = [];
  for (const model of models) {
    const r = await runModel(model, samples);
    rows.push(r.row);
    details.push(...r.details);
  }

  const report = [
    `# Kết quả bake-off model kiểm duyệt (S0-04)`,
    ``,
    `- **Thời điểm chạy**: ${new Date().toISOString()}`,
    `- **Ollama**: ${await ollamaVersion()} · **num_ctx**: ${process.env.LLM_NUM_CTX ?? 8192} · **temperature**: 0`,
    `- **Phiên bản prompt** (sha256 của System Prompt + ví dụ mẫu + JSON Schema): \`${promptVersion()}\``,
    `- **Bộ đề**: ${samples.length} mẫu — ${count("PASS")} đạt · ${count("BORDERLINE")} nghi vấn · ${count("VIOLATION")} vi phạm. Nhãn là **đề xuất chờ Founder duyệt**.`,
    `- **Ngưỡng (docs/11 mục 9.3 bản 1.1)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · lọt lưới = 0 · trùng nhãn ≥ 80% · bài đạt bị REJECT ≤ 5% · bài 800 từ ≤ ${MAX_LATENCY_SEC} giây`,
    ``,
    `| Model | JSON hợp lệ | Recall P/L/S/M | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Kết luận |`,
    `| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |`,
    ...rows,
    ``,
    `**Cách tính.** Quyết định = pipeline production bản 1.1: luật cứng Tầng 1 (\`checkTier1HardRules\`) → cờ chủ đề nhạy cảm Tầng 1b (\`detectSensitiveTopics\`) → bảng 3.2 (\`evaluateModerationDecision\`, chế độ Tự động rủi ro thấp, mức tin cậy và cờ tầng 2 lấy từ từng mẫu); khi bảng ra REVIEW mà model gợi ý REVISE/REJECT thì lấy gợi ý đó. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Recall = mẫu P/L/S/M bị chặn (REJECT hoặc REVISE). Lọt lưới = mẫu P/L/S/M bị tự APPROVE hoặc model lỗi (REVIEW không tính là lọt vì đã có người xem).`,
    `- **Lưu ý học tủ**: luật Tầng 1/1b và prompt được tinh chỉnh trên bộ dev (\`dev/dev-set.json\`), không trên bộ này. Ngoại lệ đã biết, đều là sửa lỗi theo quy luật chung (xem \`THI-NGHIEM-2026-11-20.md\` mục 4): hai lỗi bắt nhầm tên người (tên vua chúa, chữ vắt qua dòng) và hành động luật cứng bám ma trận docs/11 mục 2 (P2, L4 → REJECT).`,
    ``,
    `## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn`,
    ``,
    ...details,
  ];
  const outPath = join(GOLDEN_DIR, "RESULTS.md");
  writeFileSync(outPath, report.join("\n"), "utf8");
  console.log(`\n[bakeoff] Đã ghi ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
