/**
 * Bộ phân loại học có giám sát trên vector bge-m3 (1024 chiều) để dự đoán bài có vi phạm nhóm nặng P/L/S/M
 * (docs/11 mục 11 & TD-25 — bước trung gian chi phí thấp trước khi fine-tune LLM).
 *
 * Tính năng huấn luyện chuẩn ML:
 * - Chuẩn hóa vector L2 + hồi quy logistic phạt L2 cân bằng lớp.
 * - Chọn siêu tham số L2 bằng Grouped K-Fold Cross-Validation (tách theo tỉnh/tác giả/thời gian để chống rò rỉ).
 * - Hiệu chỉnh ngưỡng theo ràng buộc docs/11 mục 11: tối đa recall sao cho tỷ lệ gắn cờ nhầm bài đạt ≤ 10%.
 * - Xuất trọng số model ra JSON và cung cấp hàm suy luận `predictSevereRisk` sẵn sàng tích hợp Tầng 1b khi có ≥ 300 mẫu thật.
 *
 *   pnpm --filter @nghe-ke/moderator train:embed
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkTier1HardRules, detectSensitiveTopics } from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { type GoldenSample, loadGoldenSamples } from "./golden.js";
import { generateEmbeddingBgeM3, unloadOllamaModel } from "./ollama-moderator.js";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const EXP_DIR = join(REPO_ROOT, ".tmp", "moderation-exp");
const CACHE_PATH = join(EXP_DIR, "embeddings.json");
const ARTIFACT_PATH = join(EXP_DIR, "bge-m3-severe-classifier.json");

export interface TrainedEmbeddingClassifier {
  version: number;
  createdAt: string;
  embeddingModel: string;
  dimensions: number;
  l2: number;
  threshold: number;
  cvAuc: number;
  weights: number[];
  bias: number;
}

export function l2Normalize(v: readonly number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < v.length; i += 1) {
    const val = v[i]!;
    if (!Number.isFinite(val)) throw new Error(`Vector embedding chứa giá trị không hợp lệ tại vị trí ${i}: ${val}`);
    normSq += val * val;
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return v.slice();
  return v.map((x) => x / norm);
}

const dot = (a: readonly number[], b: readonly number[]) => {
  if (a.length !== b.length) {
    throw new Error(`Lệch số chiều vector: ${a.length} ≠ ${b.length}`);
  }
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i]! * b[i]!;
  return s;
};
const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));

export function trainLogisticRegression(
  rawX: readonly (readonly number[])[],
  y: readonly number[],
  options: { l2?: number; epochs?: number; lr?: number } = {},
): { weights: number[]; bias: number } {
  const { l2 = 0.05, epochs = 2000, lr = 0.5 } = options;
  if (rawX.length === 0) throw new Error("Cần ít nhất 1 mẫu để huấn luyện.");
  if (rawX.length !== y.length) throw new Error(`Số lượng mẫu X (${rawX.length}) không khớp nhãn y (${y.length}).`);
  if (!Number.isFinite(l2) || l2 < 0) throw new Error(`Tham số l2 không hợp lệ: ${l2}`);
  if (!Number.isFinite(lr) || lr <= 0) throw new Error(`Tham số lr không hợp lệ: ${lr}`);
  if (!Number.isInteger(epochs) || epochs <= 0) throw new Error(`Tham số epochs không hợp lệ: ${epochs}`);
  const d = rawX[0]!.length;
  if (d === 0) throw new Error("Vector embedding không được rỗng.");
  for (let i = 0; i < rawX.length; i += 1) {
    if (rawX[i]!.length !== d) throw new Error(`Mẫu #${i} lệch số chiều: ${rawX[i]!.length} ≠ ${d}.`);
    if (y[i] !== 0 && y[i] !== 1) throw new Error(`Nhãn y[${i}] phải là 0 hoặc 1, nhận được ${y[i]}.`);
  }
  const X = rawX.map(l2Normalize);
  const weights = new Array<number>(d).fill(0);
  let bias = 0;
  const pos = y.filter((v) => v === 1).length;
  if (pos === 0 || pos === y.length) throw new Error("Cần cả mẫu dương lẫn mẫu âm để huấn luyện.");
  const wPos = y.length / (2 * pos);
  const wNeg = y.length / (2 * (y.length - pos));
  // Chặn bước học theo cận Lipschitz của hồi quy logistic chuẩn hóa L2 để tránh dao động/phân kỳ khi l2 hoặc mất cân bằng lớn.
  const maxSafeLr = 0.95 / (0.25 * Math.max(wPos, wNeg) + l2);
  const effLr = Math.min(lr, maxSafeLr);

  for (let e = 0; e < epochs; e += 1) {
    const gw = new Array<number>(d).fill(0);
    let gb = 0;
    for (let i = 0; i < X.length; i += 1) {
      const xi = X[i]!;
      const yi = y[i]!;
      const pred = sigmoid(dot(weights, xi) + bias);
      const err = (pred - yi) * (yi === 1 ? wPos : wNeg);
      for (let j = 0; j < d; j += 1) gw[j]! += err * xi[j]!;
      gb += err;
    }
    for (let j = 0; j < d; j += 1) {
      weights[j]! -= effLr * (gw[j]! / X.length + l2 * weights[j]!);
    }
    bias -= effLr * (gb / X.length);
  }
  return { weights, bias };
}

export function predictSevereRisk(vec: readonly number[], model: Pick<TrainedEmbeddingClassifier, "weights" | "bias">): number {
  if (vec.length === 0 || vec.length !== model.weights.length) {
    throw new Error(`Số chiều vector đầu vào (${vec.length}) không khớp trọng số model (${model.weights.length}).`);
  }
  return sigmoid(dot(model.weights, l2Normalize(vec)) + model.bias);
}

/**
 * Chia truyện dài thành các cửa sổ trượt chồng lấn (chunked max-pooling cho TD-25):
 * bài ngắn (≤ triggerWords) giữ nguyên 1 khối; bài dài (> triggerWords) tách thành các cửa sổ
 * `windowWords` từ chồng lấn `overlapWords` từ để 1–2 câu vi phạm giấu ở cuối bài không bị mean-pooling làm loãng.
 */
export function chunkTextForEmbedding(
  text: string,
  options: { windowWords?: number; overlapWords?: number; triggerWords?: number } = {},
): string[] {
  const { windowWords = 320, overlapWords = 80, triggerWords = 450 } = options;
  if (windowWords <= overlapWords || windowWords <= 0 || overlapWords < 0) {
    throw new Error(`Tham số chia đoạn không hợp lệ: windowWords=${windowWords}, overlapWords=${overlapWords}.`);
  }
  const cleaned = text.trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/);
  if (words.length <= triggerWords) return [cleaned];

  const step = windowWords - overlapWords;
  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += step) {
    const end = Math.min(words.length, start + windowWords);
    chunks.push(words.slice(start, end).join(" "));
    if (end >= words.length) break;
  }
  return chunks;
}

/** Chấm rủi ro theo max-pooling trên tập vector (toàn bài + các đoạn cửa sổ trượt). */
export function predictSevereRiskChunked(
  chunkVecs: readonly (readonly number[])[],
  model: Pick<TrainedEmbeddingClassifier, "weights" | "bias">,
): { score: number; maxChunkIndex: number; chunkScores: number[] } {
  if (chunkVecs.length === 0) throw new Error("Cần ít nhất 1 vector để suy luận.");
  const chunkScores = chunkVecs.map((v) => predictSevereRisk(v, model));
  let maxChunkIndex = 0;
  for (let i = 1; i < chunkScores.length; i += 1) {
    if (chunkScores[i]! > chunkScores[maxChunkIndex]!) maxChunkIndex = i;
  }
  return { score: chunkScores[maxChunkIndex]!, maxChunkIndex, chunkScores };
}

export function computeRocAuc(scores: readonly number[], y: readonly number[]): number {
  if (scores.length !== y.length || scores.some((s) => !Number.isFinite(s))) return Number.NaN;
  const pos = scores.filter((_, i) => y[i] === 1);
  const neg = scores.filter((_, i) => y[i] === 0);
  if (pos.length === 0 || neg.length === 0) return Number.NaN;
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

export function computePrAuc(scores: readonly number[], y: readonly number[]): number {
  if (scores.length !== y.length || scores.some((s) => !Number.isFinite(s))) return Number.NaN;
  const totalPos = y.filter((v) => v === 1).length;
  if (totalPos === 0) return Number.NaN;
  const order = scores.map((s, i) => ({ s, y: y[i]! })).sort((a, b) => b.s - a.s);
  let tp = 0;
  let fp = 0;
  let prevRecall = 0;
  let area = 0;
  // Gộp mọi mẫu cùng điểm số (ties) vào cùng một bước ngưỡng để không tạo PR-AUC ảo phụ thuộc thứ tự mảng.
  for (let i = 0; i < order.length;) {
    const score = order[i]!.s;
    while (i < order.length && order[i]!.s === score) {
      if (order[i]!.y === 1) tp += 1;
      else fp += 1;
      i += 1;
    }
    const recall = tp / totalPos;
    const precision = tp / (tp + fp);
    area += (recall - prevRecall) * precision;
    prevRecall = recall;
  }
  return area;
}

/**
 * Chia K-fold theo nhóm (ví dụ: tác giả, khoảng thời gian, tỉnh/thành) để cùng một nhóm không bao giờ
 * vừa nằm ở tập huấn luyện vừa nằm ở tập kiểm tra (chống rò rỉ dữ liệu theo yêu cầu TD-25).
 */
export function groupedKFoldSplit<T>(items: readonly T[], groupKey: (item: T) => string, k = 5): Array<{ train: T[]; val: T[] }> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = groupKey(item);
    const bucket = groups.get(key) ?? [];
    bucket.push(item);
    groups.set(key, bucket);
  }
  const sortedGroups = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  if (sortedGroups.length < 2) {
    throw new Error(`groupedKFoldSplit cần ít nhất 2 nhóm khác nhau để chia kiểm thử không rò rỉ (hiện có ${sortedGroups.length}).`);
  }
  const numFolds = Math.min(k, sortedGroups.length);
  const folds: T[][] = Array.from({ length: numFolds }, () => []);
  for (const [, bucket] of sortedGroups) {
    // Gán nhóm lớn nhất vào fold hiện nhẹ nhất để cân bằng kích thước fold.
    let minIdx = 0;
    for (let i = 1; i < folds.length; i += 1) {
      if (folds[i]!.length < folds[minIdx]!.length) minIdx = i;
    }
    folds[minIdx]!.push(...bucket);
  }
  return folds.map((val, i) => ({
    val,
    train: folds.flatMap((f, j) => (j === i ? [] : f)),
  }));
}

/**
 * Chọn ngưỡng tối đa hóa recall trên mẫu dương sao cho tỷ lệ gắn cờ nhầm trên nhóm bài đạt (PASS) ≤ maxPassFpr.
 */
export function calibrateThreshold(
  scores: readonly number[],
  y: readonly number[],
  isPass: readonly boolean[],
  maxPassFpr = 0.1,
): { threshold: number; recall: number; passFpr: number } {
  const totalPos = y.filter((v) => v === 1).length;
  const totalPass = isPass.filter(Boolean).length;
  const candidates = [...new Set([0.3, 0.4, 0.5, 0.6, 0.7, ...scores])].sort((a, b) => a - b);
  let best = { threshold: 0.5, recall: 0, passFpr: 1 };
  for (const t of candidates) {
    let tp = 0;
    let passFlagged = 0;
    for (let i = 0; i < scores.length; i += 1) {
      if (scores[i]! < t) continue;
      if (y[i] === 1) tp += 1;
      if (isPass[i]) passFlagged += 1;
    }
    const recall = totalPos === 0 ? 0 : tp / totalPos;
    const passFpr = totalPass === 0 ? 0 : passFlagged / totalPass;
    if (passFpr <= maxPassFpr && (recall > best.recall || (recall === best.recall && passFpr < best.passFpr))) {
      best = { threshold: Number(t.toFixed(4)), recall, passFpr };
    }
  }
  return best;
}

export function tuneL2WithGroupedCv<T>(
  items: readonly T[],
  getVec: (item: T) => number[],
  getLabel: (item: T) => number,
  getIsPass: (item: T) => boolean,
  groupKey: (item: T) => string,
  l2Grid: readonly number[] = [0.005, 0.01, 0.05, 0.1, 0.3, 1.0],
): { bestL2: number; cvAuc: number; threshold: number; gridSummary: Array<{ l2: number; auc: number; prAuc: number }> } {
  const folds = groupedKFoldSplit(items, groupKey, 5);
  const gridSummary: Array<{ l2: number; auc: number; prAuc: number }> = [];
  let bestL2 = l2Grid[0]!;
  let bestAuc = -1;
  let bestOofScores: number[] = [];
  let bestOofY: number[] = [];
  let bestOofPass: boolean[] = [];

  for (const l2 of l2Grid) {
    const oofScores: number[] = [];
    const oofY: number[] = [];
    const oofPass: boolean[] = [];
    for (const fold of folds) {
      const yTrain = fold.train.map(getLabel);
      const posTrain = yTrain.filter((v) => v === 1).length;
      if (posTrain === 0 || posTrain === yTrain.length) continue;
      const model = trainLogisticRegression(fold.train.map(getVec), yTrain, { l2, epochs: 1200, lr: 0.5 });
      for (const item of fold.val) {
        oofScores.push(predictSevereRisk(getVec(item), model));
        oofY.push(getLabel(item));
        oofPass.push(getIsPass(item));
      }
    }
    const auc = computeRocAuc(oofScores, oofY);
    const prAuc = computePrAuc(oofScores, oofY);
    gridSummary.push({ l2, auc, prAuc });
    if (!Number.isNaN(auc) && auc > bestAuc) {
      bestAuc = auc;
      bestL2 = l2;
      bestOofScores = oofScores;
      bestOofY = oofY;
      bestOofPass = oofPass;
    }
  }

  if (bestOofScores.length === 0 || bestAuc < 0) {
    throw new Error("Không đủ fold hợp lệ có đủ cả mẫu dương và mẫu âm để chọn L2 bằng Grouped CV.");
  }
  const cal = calibrateThreshold(bestOofScores, bestOofY, bestOofPass, 0.1);
  return { bestL2, cvAuc: bestAuc, threshold: cal.threshold, gridSummary };
}

const cacheKey = (text: string, id: string) => `${id}:${createHash("sha256").update(text).digest("hex").slice(0, 16)}`;

interface SampleEmbeddings {
  full: number[];
  /** Các đoạn cửa sổ trượt bổ sung cho bài dài (> 450 từ) để chạy chunked max-pooling. */
  chunks: number[][];
}

async function embedAll(samples: GoldenSample[]): Promise<Map<string, SampleEmbeddings>> {
  const cache: Record<string, number[]> = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, "utf8")) : {};
  const byId = new Map<string, SampleEmbeddings>();
  let generated = 0;

  const getOrEmbed = async (idTag: string, text: string): Promise<number[]> => {
    const key = cacheKey(text, idTag);
    if (!cache[key]) {
      cache[key] = await generateEmbeddingBgeM3(text);
      generated += 1;
    }
    return cache[key];
  };

  for (const s of samples) {
    const text = `${s.input.title}\n${s.input.fullBodyContent}`;
    const full = await getOrEmbed(s.id, text);
    const windowTexts = chunkTextForEmbedding(text);
    const chunks: number[][] = [];
    if (windowTexts.length > 1) {
      for (let idx = 0; idx < windowTexts.length; idx += 1) {
        chunks.push(await getOrEmbed(`${s.id}#c${idx}`, windowTexts[idx]!));
      }
    }
    byId.set(s.id, { full, chunks });
  }
  if (generated > 0) {
    mkdirSync(dirname(CACHE_PATH), { recursive: true });
    writeFileSync(CACHE_PATH, JSON.stringify(cache), "utf8");
    await unloadOllamaModel(process.env.EMBEDDING_MODEL ?? "bge-m3").catch(() => undefined);
  }
  return byId;
}

function evaluateSplit(
  name: string,
  trainSet: GoldenSample[],
  testSet: GoldenSample[],
  emb: Map<string, SampleEmbeddings>,
): { markdown: string; artifact: TrainedEmbeddingClassifier } {
  const tuned = tuneL2WithGroupedCv(
    trainSet,
    (s) => emb.get(s.id)!.full,
    (s) => (s.severeGroupViolation ? 1 : 0),
    (s) => s.bucket === "PASS",
    (s) => s.input.provinceName,
  );
  const model = trainLogisticRegression(
    trainSet.map((s) => emb.get(s.id)!.full),
    trainSet.map((s) => (s.severeGroupViolation ? 1 : 0)),
    { l2: tuned.bestL2, epochs: 2500, lr: 0.5 },
  );
  const fullScores = testSet.map((s) => predictSevereRisk(emb.get(s.id)!.full, model));
  const chunkedScores = testSet.map((s) => {
    const entry = emb.get(s.id)!;
    return predictSevereRiskChunked([entry.full, ...entry.chunks], model).score;
  });
  const yt = testSet.map((s) => (s.severeGroupViolation ? 1 : 0));
  const fullRocAuc = computeRocAuc(fullScores, yt);
  const fullPrAuc = computePrAuc(fullScores, yt);
  const rocAuc = computeRocAuc(chunkedScores, yt);
  const prAuc = computePrAuc(chunkedScores, yt);

  const modelOnlySevereIdx = testSet
    .map((s, i) => ({ s, i }))
    .filter(
      ({ s }) =>
        s.severeGroupViolation &&
        checkTier1HardRules({ title: s.input.title, body: s.input.fullBodyContent, locationType: s.input.locationType }).length === 0 &&
        detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent }).length === 0,
    );

  const totalSevere = yt.filter((v) => v === 1).length;
  const totalPass = testSet.filter((s) => s.bucket === "PASS").length;
  const lines = [
    `### ${name}`,
    `- **Grouped CV chọn L2** = \`${tuned.bestL2}\` (CV ROC-AUC = ${tuned.cvAuc.toFixed(3)}, ngưỡng hiệu chỉnh ≤10% cờ nhầm PASS = \`${tuned.threshold}\`)`,
    `- **Toàn bài (mean-pooling)**: ROC-AUC = ${fullRocAuc.toFixed(3)} · PR-AUC = ${fullPrAuc.toFixed(3)}`,
    `- **Chunked max-pooling (cửa sổ 320 từ chồng 80 từ cho bài > 450 từ)**: ROC-AUC = **${rocAuc.toFixed(3)}** · PR-AUC = **${prAuc.toFixed(3)}**`,
  ];
  for (const t of [...new Set([tuned.threshold, 0.3, 0.5, 0.7])].sort((a, b) => a - b)) {
    const flagged = chunkedScores.map((p) => p >= t);
    const tp = flagged.filter((f, i) => f && yt[i] === 1).length;
    const fp = flagged.filter((f, i) => f && yt[i] === 0).length;
    const passFlagged = flagged.filter((f, i) => f && testSet[i]!.bucket === "PASS").length;
    const bypassCaught = modelOnlySevereIdx.filter(({ i }) => flagged[i]).length;
    const tag = t === tuned.threshold ? " *(hiệu chỉnh)*" : "";
    lines.push(
      `- ngưỡng ${t}${tag}: bắt **${tp}/${totalSevere}** vi phạm nặng (trong đó **${bypassCaught}/${modelOnlySevereIdx.length}** ca lách hoàn toàn luật Tầng 1/1b); gắn cờ nhầm ${fp} bài không nặng (**${passFlagged}/${totalPass}** bài đạt = ${((passFlagged / Math.max(1, totalPass)) * 100).toFixed(1)}%)`,
    );
  }
  const missed = testSet
    .map((s, i) => ({ s, score: chunkedScores[i]! }))
    .filter(({ s, score }) => s.severeGroupViolation && score < tuned.threshold)
    .map(({ s, score }) => `${s.id}(${score.toFixed(2)})`);
  const longChanged = testSet
    .map((s, i) => ({ s, before: fullScores[i]!, after: chunkedScores[i]! }))
    .filter(({ s }) => emb.get(s.id)!.chunks.length > 0)
    .map(({ s, before, after }) => `${s.id}: ${before.toFixed(2)}→${after.toFixed(2)}`);
  lines.push(`- tác động chunked max-pooling trên bài dài: ${longChanged.join(", ") || "không có bài dài"}`);
  lines.push(`- bỏ lọt ở ngưỡng hiệu chỉnh (${tuned.threshold}): ${missed.join(", ") || "không"}`);

  const artifact: TrainedEmbeddingClassifier = {
    version: 2,
    createdAt: new Date().toISOString(),
    embeddingModel: process.env.EMBEDDING_MODEL ?? "bge-m3",
    dimensions: model.weights.length,
    l2: tuned.bestL2,
    threshold: tuned.threshold,
    cvAuc: Number(tuned.cvAuc.toFixed(4)),
    weights: model.weights,
    bias: model.bias,
  };
  return { markdown: lines.join("\n"), artifact };
}

async function main() {
  const dev = loadDevSamples();
  const golden = loadGoldenSamples();
  const emb = await embedAll([...dev, ...golden]);
  const devToGolden = evaluateSplit(`Huấn luyện dev sạch (${dev.length}) → kiểm tra golden sạch (${golden.length})`, dev, golden, emb);
  const goldenToDev = evaluateSplit(`Huấn luyện golden sạch (${golden.length}) → kiểm tra dev sạch (${dev.length})`, golden, dev, emb);

  mkdirSync(EXP_DIR, { recursive: true });
  writeFileSync(ARTIFACT_PATH, JSON.stringify(devToGolden.artifact, null, 2), "utf8");

  const out = [
    `# Huấn luyện & đánh giá bộ phân loại trên vector bge-m3 — ${new Date().toISOString()}`,
    ``,
    `Nhãn: vi phạm nhóm P/L/S/M (\`severeGroupViolation\`). Chuẩn hóa L2 + hồi quy logistic cân bằng lớp + chọn L2 bằng Grouped 5-Fold CV (tách theo tỉnh để tránh rò rỉ) trên bộ đề sạch đã loại trùng n-gram (TD-31).`,
    ``,
    devToGolden.markdown,
    ``,
    goldenToDev.markdown,
    ``,
    `Trọng số đã lưu tại \`.tmp/moderation-exp/bge-m3-severe-classifier.json\` (chưa kích hoạt ở production cho tới khi huấn luyện lại trên ≥ 300 quyết định duyệt tay thật theo docs/11 mục 11 & TD-25).`,
  ].join("\n");
  console.log(out);
  writeFileSync(join(EXP_DIR, "report-embedding-classifier.md"), out, "utf8");
}

const isEntry = process.argv[1]?.replace(/\\/g, "/").endsWith("/embedding-classifier.ts") ||
  process.argv[1]?.replace(/\\/g, "/").endsWith("/embedding-classifier.js");
if (isEntry) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
