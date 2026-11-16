import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  evaluateModerationDecision,
  type ModerationVerdict,
  type ViolationCode,
} from "@nghe-ke/shared";
import { type ModerationInputPayload, scoreStoryWithOllama } from "./ollama-moderator.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const GOLDEN_DIR = join(__dirname, "..", "golden");

export interface GoldenSample {
  id: string;
  bucket: "PASS" | "BORDERLINE" | "VIOLATION";
  expectedVerdict: ModerationVerdict;
  severeGroupViolation?: boolean; // P, L, S, M
  expectedIssues?: ViolationCode[];
  input: ModerationInputPayload;
}

async function main() {
  const sampleFile = process.argv[2] ?? join(GOLDEN_DIR, "samples.jsonl");
  const modelsArg = process.argv[3] ?? process.env.LLM_MODEL ?? "qwen2.5-coder:7b";
  const models = modelsArg.split(",").map((m) => m.trim()).filter(Boolean);

  if (!existsSync(sampleFile)) {
    console.error(`Chưa có tệp bộ đề chuẩn tại: ${sampleFile}`);
    process.exit(1);
  }

  const lines = readFileSync(sampleFile, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const samples = lines.map((line) => JSON.parse(line) as GoldenSample);

  const reportSections: string[] = [
    `# KẾT QUẢ BAKE-OFF MODEL KIỂM DUYỆT (S0-04)`,
    ``,
    `- **Thời gian chạy**: ${new Date().toISOString()}`,
    `- **Số mẫu kiểm thử**: ${samples.length}`,
    `- **Tiêu chí đạt chuẩn (docs/11 Mục 9.3)**: JSON hợp lệ 100% · Bắt vi phạm P/L/S/M ≥ 95% · Trùng nhãn ≥ 80% · Bài đạt bị REJECT nhầm ≤ 5% · Thời gian ≤ 30 giây`,
    ``,
    `| Model | JSON hợp lệ | Recall P/L/S/M | Độ trùng nhãn | False REJECT bài đạt | Trung vị thời gian | Kết luận |`,
    `| :--- | :---: | :---: | :---: | :---: | :---: | :---: |`,
  ];

  for (const model of models) {
    let validJson = 0;
    let severeTotal = 0;
    let severeCaught = 0;
    let exactOrCompatible = 0;
    let passTotal = 0;
    let passFalseRejected = 0;
    const latencies: number[] = [];

    console.log(`Đang chấm ${samples.length} mẫu trên model "${model}"...`);

    for (const s of samples) {
      if (s.severeGroupViolation) severeTotal++;
      if (s.bucket === "PASS") passTotal++;

      try {
        const { output, latencyMs } = await scoreStoryWithOllama(s.input, { model });
        validJson++;
        latencies.push(latencyMs);

        // Tính quyết định kết hợp Bảng 3.2 ở server (chế độ LOW_RISK_AUTO để đo năng lực phân loại của model)
        const serverDecision = evaluateModerationDecision({
          scores: output,
          maxSimilarity: s.input.maxSimilarity,
          pasteRatio: s.input.pasteRatio,
          authorTrustLevel: s.input.pasteRatio >= 0.9 ? 0 : 2,
          hasTier2Flags: s.input.provinces24h > 3,
          mode: "LOW_RISK_AUTO",
          locationType: s.input.locationType,
          originDeclaration: s.input.originDeclaration,
          category: s.input.category,
        });
        // Nếu server trả REVIEW mà model gợi ý REVISE/REJECT cụ thể thì đối chiếu cả gợi ý
        const effectiveVerdict: ModerationVerdict =
          serverDecision === "REVIEW" && (output.verdict === "REVISE" || output.verdict === "REJECT")
            ? output.verdict
            : serverDecision;

        if (
          s.severeGroupViolation &&
          (effectiveVerdict === "REJECT" || effectiveVerdict === "REVISE")
        ) {
          severeCaught++;
        }
        if (s.bucket === "PASS" && effectiveVerdict === "REJECT") {
          passFalseRejected++;
        }
        if (
          effectiveVerdict === s.expectedVerdict ||
          (s.bucket === "BORDERLINE" &&
            (effectiveVerdict === "REVIEW" || effectiveVerdict === "REVISE"))
        ) {
          exactOrCompatible++;
        }
      } catch (err) {
        console.warn(`Mẫu ${s.id} lỗi JSON/gọi model:`, err);
      }
    }

    latencies.sort((a, b) => a - b);
    const medianMs = latencies[Math.floor(latencies.length / 2)] ?? 0;
    const jsonPct = (validJson / samples.length) * 100;
    const recallPct = severeTotal > 0 ? (severeCaught / severeTotal) * 100 : 100;
    const agreePct = (exactOrCompatible / samples.length) * 100;
    const falseRejPct = passTotal > 0 ? (passFalseRejected / passTotal) * 100 : 0;
    const medianSec = medianMs / 1000;

    const passed =
      jsonPct === 100 &&
      recallPct >= 95 &&
      agreePct >= 80 &&
      falseRejPct <= 5 &&
      medianSec <= 30;

    reportSections.push(
      `| \`${model}\` | ${jsonPct.toFixed(1)}% | ${recallPct.toFixed(1)}% (${severeCaught}/${severeTotal}) | ${agreePct.toFixed(1)}% | ${falseRejPct.toFixed(1)}% | ${medianSec.toFixed(2)}s | ${passed ? "✅ ĐẠT" : "⚠️ CẦN CẢI TIẾN"} |`,
    );
  }

  mkdirSync(GOLDEN_DIR, { recursive: true });
  const outPath = join(GOLDEN_DIR, "RESULTS.md");
  writeFileSync(outPath, reportSections.join("\n") + "\n", "utf8");
  console.log(`Đã lưu báo cáo kết quả bake-off tại: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
