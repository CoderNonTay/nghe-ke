/**
 * Huấn luyện bộ phân loại embedding bge-m3 (1024 chiều) mở rộng trên toàn bộ kho sạch 0-leak (`sft_r2_one1/clean_records.jsonl`)
 * kết hợp `dev-set` (57 mẫu) và đánh giá độc lập hoàn toàn trên bộ chuẩn đóng băng `golden-v2` (81 mẫu, SHA-256 c261b64cb665).
 *
 * Nâng cấp Stage 5 (Phase 2 — đóng AI-CRIT-MOD-06):
 * 1. Đưa trực tiếp `predictSevereRiskChunked([full, ...chunks], model)` vào vòng Grouped 5-Fold OOF CV
 *    để khớp 100% phân phối giữa hiệu chỉnh và suy luận bài dài (khắc phục order-statistic bias).
 * 2. Dùng lưới L2 bảo thủ `[0.01, 0.03, 0.05, 0.1, 0.3]` + hiệu chỉnh chuyển miền trên `dev-set` chunked OOF
 *    với báo cáo song song 2 mốc biên `maxPassFpr = 0/15 (0,0%)` và `≤ 1/15 (6,7%)`.
 * 3. Xóa triệt để lỗi rò rỉ chọn artifact bằng `goldenChunkedRocAuc` — chỉ chọn theo OOF CV trên tập dev/train!
 * 4. Giữ TẮT ở production cho tới khi đủ ≥ 300 mẫu duyệt tay thật (TD-25, docs/11 mục 11).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  SEVERE_VIOLATION_CODES,
  checkTier1HardRules,
  detectSensitiveTopics,
  type ModerationAiOutput,
  type ModerationInputPayload,
  type ModerationVerdict,
} from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import {
  calibrateThreshold,
  chunkTextForEmbedding,
  computePrAuc,
  computeRocAuc,
  groupedKFoldSplit,
  predictSevereRisk,
  predictSevereRiskChunked,
  trainLogisticRegression,
} from "./embedding-classifier.js";
import { parseFlag } from "./export-sft.js";
import { type GoldenSample, loadGoldenSamples } from "./golden.js";
import { generateEmbeddingBgeM3, unloadOllamaModel } from "./ollama-moderator.js";

interface CleanSftRow {
  id: string;
  bucket: "PASS" | "BORDERLINE" | "VIOLATION";
  expectedVerdict: ModerationVerdict;
  input: ModerationInputPayload;
  targetOutput: ModerationAiOutput;
}

interface EmbBundle {
  full: number[];
  chunks: number[][];
}

const cacheKey = (text: string, id: string) => `${id}:${createHash("sha256").update(text).digest("hex").slice(0, 16)}`;

async function embedWithCache(samples: GoldenSample[], cachePath: string): Promise<Map<string, EmbBundle>> {
  const cache: Record<string, number[]> = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, "utf8")) : {};
  const byId = new Map<string, EmbBundle>();
  let generated = 0;

  const getOrEmbed = async (idTag: string, text: string): Promise<number[]> => {
    const key = cacheKey(text, idTag);
    let vec = cache[key];
    if (!vec) {
      vec = await generateEmbeddingBgeM3(text);
      cache[key] = vec;
      generated += 1;
      if (generated % 50 === 0) {
        mkdirSync(dirname(cachePath), { recursive: true });
        writeFileSync(cachePath, JSON.stringify(cache), "utf8");
        console.log(`[embed-expanded] Embedded ${generated} new texts...`);
      }
    }
    return vec;
  };

  for (const s of samples) {
    const text = `${s.input.title}\n${s.input.fullBodyContent}`;
    const full = await getOrEmbed(s.id, text);
    const windows = chunkTextForEmbedding(text);
    const chunks: number[][] = [];
    if (windows.length > 1) {
      for (let i = 0; i < windows.length; i += 1) {
        const win = windows[i];
        if (win !== undefined) {
          chunks.push(await getOrEmbed(`${s.id}#c${i}`, win));
        }
      }
    }
    byId.set(s.id, { full, chunks });
  }

  if (generated > 0) {
    mkdirSync(dirname(cachePath), { recursive: true });
    writeFileSync(cachePath, JSON.stringify(cache), "utf8");
    await unloadOllamaModel(process.env.EMBEDDING_MODEL ?? "bge-m3").catch(() => undefined);
  }
  return byId;
}

function loadCleanRecordsAsSamples(path: string): GoldenSample[] {
  const lines = readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line) => {
    const r = JSON.parse(line) as CleanSftRow;
    const issues = r.targetOutput.detected_issues ?? [];
    const severe =
      issues.some((c) => SEVERE_VIOLATION_CODES.includes(c)) || issues.includes("P1") || issues.includes("S2");
    return {
      id: r.id,
      bucket: r.bucket,
      expectedVerdict: r.expectedVerdict,
      severeGroupViolation: severe,
      expectedIssues: issues,
      input: r.input,
    };
  });
}

function requireEmb(emb: Map<string, EmbBundle>, id: string): EmbBundle {
  const bundle = emb.get(id);
  if (!bundle) {
    throw new Error(`[embed-expanded] Missing embedding for sample id=${id}`);
  }
  return bundle;
}

function tuneChunkedGroupedCv(
  items: readonly GoldenSample[],
  emb: Map<string, EmbBundle>,
  l2Grid: readonly number[],
): {
  bestL2: number;
  cvChunkedRocAuc: number;
  cvChunkedPrAuc: number;
  oofScores: number[];
  oofY: number[];
  oofPass: boolean[];
  oofIds: string[];
} {
  const folds = groupedKFoldSplit(items, (s) => s.input.provinceName, 5);
  let bestL2 = l2Grid[0] ?? 0.01;
  let bestAuc = -1;
  let bestPr = -1;
  let bestOof: { scores: number[]; y: number[]; isPass: boolean[]; ids: string[] } = {
    scores: [],
    y: [],
    isPass: [],
    ids: [],
  };

  for (const l2 of l2Grid) {
    const scores: number[] = [];
    const y: number[] = [];
    const isPass: boolean[] = [];
    const ids: string[] = [];
    for (const fold of folds) {
      const yTrain = fold.train.map((s) => (s.severeGroupViolation ? 1 : 0));
      const posTrain = yTrain.filter((v) => v === 1).length;
      if (posTrain === 0 || posTrain === yTrain.length) continue;
      const model = trainLogisticRegression(
        fold.train.map((s) => requireEmb(emb, s.id).full),
        yTrain,
        { l2, epochs: 1500, lr: 0.5 },
      );
      for (const item of fold.val) {
        const b = requireEmb(emb, item.id);
        scores.push(predictSevereRiskChunked([b.full, ...b.chunks], model).score);
        y.push(item.severeGroupViolation ? 1 : 0);
        isPass.push(item.bucket === "PASS");
        ids.push(item.id);
      }
    }
    const auc = computeRocAuc(scores, y);
    const pr = computePrAuc(scores, y);
    if (!Number.isNaN(auc) && auc > bestAuc) {
      bestAuc = auc;
      bestPr = pr;
      bestL2 = l2;
      bestOof = { scores, y, isPass, ids };
    }
  }
  return {
    bestL2,
    cvChunkedRocAuc: Number(bestAuc.toFixed(4)),
    cvChunkedPrAuc: Number(bestPr.toFixed(4)),
    oofScores: bestOof.scores,
    oofY: bestOof.y,
    oofPass: bestOof.isPass,
    oofIds: bestOof.ids,
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const extraPath = parseFlag(argv, "extra");
  const outPath = parseFlag(argv, "out");
  const cachePath = parseFlag(argv, "cache") ?? "D:\\nghe-ke-ml\\runs\\moderator\\bge_m3_cache.json";
  if (!extraPath || !outPath) {
    throw new Error(
      "Dùng: tsx src/train-embed-expanded.ts --extra <clean_records.jsonl> --out <report.json> [--cache <cache.json>]",
    );
  }

  const dev = loadDevSamples();
  const golden = loadGoldenSamples();
  const extra = loadCleanRecordsAsSamples(extraPath);

  console.log(`[embed-expanded] Loaded dev=${dev.length}, extra=${extra.length}, frozen golden=${golden.length}`);
  const emb = await embedWithCache([...dev, ...extra, ...golden], cachePath);

  const l2Grid = [0.01, 0.03, 0.05, 0.1, 0.3] as const;
  const ytGolden = golden.map((s) => (s.severeGroupViolation ? 1 : 0));
  const totalSevere = ytGolden.filter((v) => v === 1).length;
  const totalPass = golden.filter((s) => s.bucket === "PASS").length;
  const bypassIdx = golden
    .map((s, i) => ({ s, i }))
    .filter(
      ({ s }) =>
        s.severeGroupViolation &&
        checkTier1HardRules({
          title: s.input.title,
          body: s.input.fullBodyContent,
          locationType: s.input.locationType,
        }).length === 0 &&
        detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent }).length === 0,
    );

  const evalAtThreshold = (chunkedScores: number[], t: number) => {
    const flagged = chunkedScores.map((p) => p >= t);
    const tp = flagged.filter((f, i) => f && ytGolden[i] === 1).length;
    const passFlagged = flagged.filter((f, i) => f && golden[i]?.bucket === "PASS").length;
    const bypassCaught = bypassIdx.filter(({ i }) => flagged[i]).length;
    return {
      threshold: t,
      goldenSevereCaught: `${tp}/${totalSevere}`,
      goldenBypassCaught: `${bypassCaught}/${bypassIdx.length}`,
      goldenPassFp: `${passFlagged}/${totalPass}`,
    };
  };

  const evalTrainSet = (label: string, trainSet: GoldenSample[], calibrateOnDevOnly: boolean) => {
    const tuned = tuneChunkedGroupedCv(trainSet, emb, l2Grid);
    const model = trainLogisticRegression(
      trainSet.map((s) => requireEmb(emb, s.id).full),
      trainSet.map((s) => (s.severeGroupViolation ? 1 : 0)),
      { l2: tuned.bestL2, epochs: 2500, lr: 0.5 },
    );

    // Threshold calibration strictly WITHOUT golden-v2!
    let calScores: number[];
    let calY: number[];
    let calPass: boolean[];
    if (calibrateOnDevOnly) {
      // Two-stage transfer calibration: evaluate weights trained on synthetic clean corpus on real-style dev-set chunked
      calScores = dev.map((s) => {
        const b = requireEmb(emb, s.id);
        return predictSevereRiskChunked([b.full, ...b.chunks], model).score;
      });
      calY = dev.map((s) => (s.severeGroupViolation ? 1 : 0));
      calPass = dev.map((s) => s.bucket === "PASS");
    } else {
      // Filter OOF predictions to dev-set items when dev is inside trainSet, else all OOF
      const devIdSet = new Set(dev.map((d) => d.id));
      calScores = [];
      calY = [];
      calPass = [];
      for (let i = 0; i < tuned.oofIds.length; i += 1) {
        const id = tuned.oofIds[i];
        const score = tuned.oofScores[i];
        const yVal = tuned.oofY[i];
        const isPass = tuned.oofPass[i];
        if (id !== undefined && devIdSet.has(id) && score !== undefined && yVal !== undefined && isPass !== undefined) {
          calScores.push(score);
          calY.push(yVal);
          calPass.push(isPass);
        }
      }
    }

    const devChunkedRocAuc = Number(computeRocAuc(calScores, calY).toFixed(4));
    const devChunkedPrAuc = Number(computePrAuc(calScores, calY).toFixed(4));
    const calFp0 = calibrateThreshold(calScores, calY, calPass, 0.0);
    const calFp1 = calibrateThreshold(calScores, calY, calPass, 1 / 15 + 1e-6); // <= 1/15 = 6.7%

    // Independent frozen evaluation on golden-v2 (never used for model selection!)
    const fullScores = golden.map((s) => predictSevereRisk(requireEmb(emb, s.id).full, model));
    const chunkedScores = golden.map((s) => {
      const b = requireEmb(emb, s.id);
      return predictSevereRiskChunked([b.full, ...b.chunks], model).score;
    });

    return {
      label,
      trainCount: trainSet.length,
      bestL2: tuned.bestL2,
      cvChunkedRocAuc: tuned.cvChunkedRocAuc,
      cvChunkedPrAuc: tuned.cvChunkedPrAuc,
      devCalChunkedRocAuc: devChunkedRocAuc,
      devCalChunkedPrAuc: devChunkedPrAuc,
      goldenFullRocAuc: Number(computeRocAuc(fullScores, ytGolden).toFixed(4)),
      goldenFullPrAuc: Number(computePrAuc(fullScores, ytGolden).toFixed(4)),
      goldenChunkedRocAuc: Number(computeRocAuc(chunkedScores, ytGolden).toFixed(4)),
      goldenChunkedPrAuc: Number(computePrAuc(chunkedScores, ytGolden).toFixed(4)),
      policyPassFp0of15: {
        devRecall: Number(calFp0.recall.toFixed(4)),
        devPassFpr: Number(calFp0.passFpr.toFixed(4)),
        ...evalAtThreshold(chunkedScores, calFp0.threshold),
      },
      policyPassFp1of15: {
        devRecall: Number(calFp1.recall.toFixed(4)),
        devPassFpr: Number(calFp1.passFpr.toFixed(4)),
        ...evalAtThreshold(chunkedScores, calFp1.threshold),
      },
      modelArtifact: {
        version: 4,
        createdAt: new Date().toISOString(),
        embeddingModel: process.env.EMBEDDING_MODEL ?? "bge-m3",
        dimensions: model.weights.length,
        l2: tuned.bestL2,
        thresholdFp0: calFp0.threshold,
        threshold: calFp1.threshold,
        devCalChunkedRocAuc: devChunkedRocAuc,
        cvAuc: tuned.cvChunkedRocAuc,
        weights: model.weights,
        bias: model.bias,
      },
    };
  };

  const resDevOnly = evalTrainSet("dev_only_57_chunked_cv", dev, false);
  const resExtraTransfer = evalTrainSet("sft_r2_clean_transfer_dev_cal", extra, true);
  const resCombined = evalTrainSet("dev_plus_sft_r2_chunked_oof_dev_cal", [...dev, ...extra], false);

  // STRICT ANTI-LEAKAGE (VETO-09): Select best artifact strictly by dev-set chunked ROC-AUC (NEVER golden-v2!)
  const bestRun = [resDevOnly, resExtraTransfer, resCombined].reduce((a, b) =>
    b.devCalChunkedRocAuc > a.devCalChunkedRocAuc ? b : a,
  );

  const report = {
    createdAt: new Date().toISOString(),
    goldenSamples: golden.length,
    selectionCriterion: "devCalChunkedRocAuc (STRICTLY ZERO golden-v2 leakage)",
    selectedLabel: bestRun.label,
    runs: [
      { ...resDevOnly, modelArtifact: undefined },
      { ...resExtraTransfer, modelArtifact: undefined },
      { ...resCombined, modelArtifact: undefined },
    ],
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
  const weightsPath = outPath.replace(/\.json$/i, ".weights.json");
  writeFileSync(weightsPath, JSON.stringify(bestRun.modelArtifact, null, 2), "utf8");
  console.log("\n[embed-expanded] STAGE 5 CLEAN REPORT:\n", JSON.stringify(report, null, 2));
  console.log(`[embed-expanded] Best weights (${bestRun.label}, selected by devCalChunkedRocAuc) saved to ${weightsPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
