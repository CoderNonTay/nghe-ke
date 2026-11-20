/**
 * Thí nghiệm "huấn luyện" rẻ (docs/11 mục 11, bước trước fine-tune): hồi quy logistic trên vector bge-m3
 * để đoán bài có vi phạm nghiêm trọng (P/L/S/M) không. Huấn luyện trên bộ này, kiểm tra trên bộ kia
 * (dev → golden và golden → dev) để số liệu không bị học tủ.
 *
 *   npx tsx src/embedding-classifier.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDevSamples } from "./dev-set.js";
import { type GoldenSample, loadGoldenSamples } from "./golden.js";
import { generateEmbeddingBgeM3 } from "./ollama-moderator.js";

const CACHE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", ".tmp", "moderation-exp", "embeddings.json");

async function embedAll(samples: GoldenSample[]): Promise<Map<string, number[]>> {
  const cache: Record<string, number[]> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
  for (const s of samples) {
    if (cache[s.id]) continue;
    cache[s.id] = await generateEmbeddingBgeM3(`${s.input.title}\n${s.input.fullBodyContent}`);
  }
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache), "utf8");
  return new Map(Object.entries(cache));
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** Hồi quy logistic, phạt L2, có cân bằng lớp. Gradient descent toàn bộ — dữ liệu chỉ vài chục mẫu. */
function train(X: number[][], y: number[], l2 = 0.01, epochs = 3000, lr = 0.5) {
  const d = X[0]!.length;
  const w = new Array<number>(d).fill(0);
  let b = 0;
  const pos = y.filter((v) => v === 1).length;
  const weightOf = (v: number) => (v === 1 ? y.length / (2 * pos) : y.length / (2 * (y.length - pos)));
  for (let e = 0; e < epochs; e++) {
    const gw = new Array<number>(d).fill(0);
    let gb = 0;
    X.forEach((x, i) => {
      const err = (sigmoid(dot(w, x) + b) - y[i]!) * weightOf(y[i]!);
      for (let j = 0; j < d; j++) gw[j]! += err * x[j]!;
      gb += err;
    });
    for (let j = 0; j < d; j++) w[j]! -= lr * (gw[j]! / X.length + l2 * w[j]!);
    b -= lr * (gb / X.length);
  }
  return (x: number[]) => sigmoid(dot(w, x) + b);
}

function auc(scores: number[], y: number[]): number {
  const pos = scores.filter((_, i) => y[i] === 1);
  const neg = scores.filter((_, i) => y[i] === 0);
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

function evaluate(name: string, trainSet: GoldenSample[], testSet: GoldenSample[], emb: Map<string, number[]>) {
  const X = trainSet.map((s) => emb.get(s.id)!);
  const y = trainSet.map((s) => (s.severeGroupViolation ? 1 : 0));
  const predict = train(X, y);
  const scores = testSet.map((s) => predict(emb.get(s.id)!));
  const yt = testSet.map((s) => (s.severeGroupViolation ? 1 : 0));
  const lines = [`### ${name} — AUC ${auc(scores, yt).toFixed(3)}`];
  for (const t of [0.3, 0.5, 0.7]) {
    const flagged = scores.map((p) => p >= t);
    const tp = flagged.filter((f, i) => f && yt[i] === 1).length;
    const fp = flagged.filter((f, i) => f && yt[i] === 0).length;
    const passFlagged = flagged.filter((f, i) => f && testSet[i]!.bucket === "PASS").length;
    lines.push(
      `- ngưỡng ${t}: bắt ${tp}/${yt.filter((v) => v === 1).length} vi phạm nặng; gắn cờ nhầm ${fp} bài không nặng (trong đó ${passFlagged}/${testSet.filter((s) => s.bucket === "PASS").length} bài đạt)`,
    );
  }
  const missed = testSet.filter((s, i) => s.severeGroupViolation && scores[i]! < 0.5).map((s) => `${s.id}(${scores[testSet.indexOf(s)]!.toFixed(2)})`);
  lines.push(`- bỏ lọt ở ngưỡng 0.5: ${missed.join(", ") || "không"}`);
  return lines.join("\n");
}

async function main() {
  const dev = loadDevSamples();
  const golden = loadGoldenSamples();
  const emb = await embedAll([...dev, ...golden]);
  const out = [
    `# Thí nghiệm bộ phân loại trên vector bge-m3 — ${new Date().toISOString()}`,
    ``,
    `Nhãn: vi phạm nhóm P/L/S/M (severeGroupViolation). Hồi quy logistic phạt L2, cân bằng lớp.`,
    ``,
    evaluate("Huấn luyện dev (50) → kiểm tra golden (60)", dev, golden, emb),
    ``,
    evaluate("Huấn luyện golden (60) → kiểm tra dev (50)", golden, dev, emb),
  ].join("\n");
  console.log(out);
  writeFileSync(join(dirname(CACHE), "report-embedding-classifier.md"), out, "utf8");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
