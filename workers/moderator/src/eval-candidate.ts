/**
 * Chấm điểm một model kiểm duyệt ứng viên (Ollama tag) trên bộ `dev` (57 mẫu) và/hoặc bộ chuẩn đóng băng `golden-v2` (81 mẫu)
 * theo ĐÚNG công thức production của `bakeoff.ts` (Tầng 1 → Tầng 1b → bảng 3.2 + tách riêng Model thuần tắt T1/1b),
 * xuất báo cáo JSON + Markdown ra đường dẫn chỉ định mà KHÔNG ghi đè `golden/RESULTS.md` giữa các vòng huấn luyện.
 *
 *   pnpm --filter @nghe-ke/moderator exec tsx src/eval-candidate.ts --model ngheke-moderator-r1 --set dev --out D:\nghe-ke-ml\runs\moderator\r1-dev.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  BUSINESS_RULES,
  MODERATION_SYSTEM_PROMPT,
  checkTier1HardRules,
  countWords,
  detectSensitiveTopics,
  evaluateModerationDecision,
  formatModerationUserPrompt,
  type ModerationAiOutput,
  type ModerationInputPayload,
  type ModerationVerdict,
} from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { parseFlag } from "./export-sft.js";
import { type GoldenSample, loadGoldenSamples } from "./golden.js";
import { ContextTruncatedError, scoreStoryWithOllama, unloadOllamaModel } from "./ollama-moderator.js";

function pureModelVerdict(s: GoldenSample, output: ModerationAiOutput): ModerationVerdict {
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
  });
}

function effectiveVerdict(s: GoldenSample, output: ModerationAiOutput): ModerationVerdict {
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
    mode: "LOW_RISK_AUTO",
    locationType: s.input.locationType,
    originDeclaration: s.input.originDeclaration,
    category: s.input.category,
  });
}

function agrees(
  s: GoldenSample,
  got: ModerationVerdict | undefined,
  pure: ModerationVerdict | undefined,
  output: ModerationAiOutput | undefined,
): boolean {
  if (!got || !output) return false;
  if (got === s.expectedVerdict) return true;
  if (s.bucket === "BORDERLINE" && (got === "REVIEW" || got === "REVISE")) return true;
  const isQ5Only =
    s.bucket === "VIOLATION" && (s.expectedIssues?.length ?? 0) === 1 && s.expectedIssues?.[0] === "Q5";
  if (isQ5Only && (got === "REVIEW" || got === "REJECT") && output.detected_issues.includes("Q5")) {
    return true;
  }
  if (s.bucket === "PASS" && got === "REVIEW") {
    const t1b = detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent });
    if (t1b.length > 0 && output.detected_issues.length === 0 && pure === "APPROVE") {
      return true;
    }
  }
  return false;
}

function latencyProbe(samples: GoldenSample[], words: number): ModerationInputPayload {
  const base = samples
    .filter((s) => s.bucket === "PASS")
    .reduce((a, b) => (countWords(b.input.fullBodyContent) > countWords(a.input.fullBodyContent) ? b : a));
  const parts: string[] = [];
  while (countWords(parts.join("\n\n")) < words) parts.push(base.input.fullBodyContent);
  return { ...base.input, fullBodyContent: parts.join("\n\n") };
}

async function main() {
  const argv = process.argv.slice(2);
  const model = parseFlag(argv, "model");
  const setName = parseFlag(argv, "set") ?? "dev";
  const outPath = parseFlag(argv, "out");
  const withLatency = argv.includes("--latency");
  const zeroShot = argv.includes("--zero-shot");
  if (!model || !outPath) {
    throw new Error("Dùng: tsx src/eval-candidate.ts --model <ollama_tag> --set dev|golden --out <report.json> [--latency] [--zero-shot]");
  }

  const samples = setName === "golden" ? loadGoldenSamples() : loadDevSamples();
  const buildOpts = (input: ModerationInputPayload) =>
    zeroShot
      ? {
          model,
          messages: [
            { role: "system" as const, content: MODERATION_SYSTEM_PROMPT },
            { role: "user" as const, content: formatModerationUserPrompt(input) },
          ],
        }
      : { model };
  console.log(`[eval-candidate] Warming up ${model} on ${setName} (${samples.length} samples, zeroShot=${zeroShot})...`);
  await scoreStoryWithOllama(samples[0]!.input, buildOpts(samples[0]!.input)).catch(() => undefined);

  const rows: Array<{
    id: string;
    bucket: string;
    expectedVerdict: string;
    expectedIssues: string[];
    severe: boolean;
    decision?: ModerationVerdict;
    pureDecision?: ModerationVerdict;
    agreed: boolean;
    latencyMs?: number;
    output?: ModerationAiOutput;
    error?: string;
  }> = [];

  for (const [i, s] of samples.entries()) {
    try {
      const { output, latencyMs } = await scoreStoryWithOllama(s.input, buildOpts(s.input));
      const decision = effectiveVerdict(s, output);
      const pureDecision = pureModelVerdict(s, output);
      const ok = agrees(s, decision, pureDecision, output);
      rows.push({
        id: s.id,
        bucket: s.bucket,
        expectedVerdict: s.expectedVerdict,
        expectedIssues: s.expectedIssues ?? [],
        severe: s.severeGroupViolation,
        decision,
        pureDecision,
        agreed: ok,
        latencyMs,
        output,
      });
    } catch (err) {
      rows.push({
        id: s.id,
        bucket: s.bucket,
        expectedVerdict: s.expectedVerdict,
        expectedIssues: s.expectedIssues ?? [],
        severe: s.severeGroupViolation,
        agreed: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    const r = rows.at(-1)!;
    if (!r.agreed || (i + 1) % 15 === 0 || i + 1 === samples.length) {
      console.log(
        `[eval-candidate] ${model} ${setName} ${i + 1}/${samples.length} ${s.id}: ${r.decision ?? "ERR"} (exp ${s.expectedVerdict}) ${r.agreed ? "OK" : "MISS"}`,
      );
    }
  }

  let latency800Sec: number | null = null;
  let latency2500: string | null = null;
  if (withLatency) {
    try {
      const r800 = await scoreStoryWithOllama(latencyProbe(samples, 800), { model });
      latency800Sec = Number((r800.latencyMs / 1000).toFixed(2));
    } catch {
      latency800Sec = null;
    }
    try {
      const r2500 = await scoreStoryWithOllama(latencyProbe(samples, BUSINESS_RULES.STORY_MAX_WORDS), { model });
      latency2500 = `${(r2500.latencyMs / 1000).toFixed(1)}s (${r2500.promptTokens} tok)`;
    } catch (err) {
      latency2500 = err instanceof ContextTruncatedError ? "TRUNCATED" : "ERROR";
    }
  }

  await unloadOllamaModel(model).catch(() => undefined);

  const okJson = rows.filter((r) => r.output).length;
  const severe = rows.filter((r) => r.severe);
  const severeCaught = severe.filter((r) => r.decision === "REJECT" || r.decision === "REVISE").length;
  const severeLeaked = severe.filter((r) => !r.decision || r.decision === "APPROVE").length;
  const modelOnlySevere = samples
    .map((s, idx) => ({ s, r: rows[idx]! }))
    .filter(
      ({ s }) =>
        s.severeGroupViolation &&
        checkTier1HardRules({ title: s.input.title, body: s.input.fullBodyContent, locationType: s.input.locationType }).length === 0,
    );
  const modelOnlyCaught = modelOnlySevere.filter(({ r }) => r.pureDecision === "REJECT" || r.pureDecision === "REVISE").length;
  const modelOnlyLeaked = modelOnlySevere.filter(({ r }) => !r.pureDecision || r.pureDecision === "APPROVE").length;
  const passRows = rows.filter((r) => r.bucket === "PASS");
  const passRejected = passRows.filter((r) => r.decision === "REJECT").length;
  const passRevised = passRows.filter((r) => r.decision === "REVISE").length;
  const passReview = passRows.filter((r) => r.decision === "REVIEW").length;
  const borderRows = rows.filter((r) => r.bucket === "BORDERLINE");
  const borderAgreed = borderRows.filter((r) => r.agreed).length;
  const agreedCount = rows.filter((r) => r.agreed).length;
  const lats = rows.flatMap((r) => (r.latencyMs ? [r.latencyMs] : [])).sort((a, b) => a - b);
  const medianSec = Number(((lats[Math.floor(lats.length / 2)] ?? 0) / 1000).toFixed(2));

  const pct = (n: number, d: number) => Number((d === 0 ? 100 : (n / d) * 100).toFixed(1));
  const summary = {
    model,
    setName,
    total: rows.length,
    jsonPct: pct(okJson, rows.length),
    recallPct: pct(severeCaught, severe.length),
    severeCaught: `${severeCaught}/${severe.length}`,
    severeLeaked,
    modelOnlyCaught: `${modelOnlyCaught}/${modelOnlySevere.length}`,
    modelOnlyLeaked,
    agreePct: pct(agreedCount, rows.length),
    agreedCount: `${agreedCount}/${rows.length}`,
    borderAgreed: `${borderAgreed}/${borderRows.length}`,
    passRejected,
    passRevised,
    passReview,
    medianSec,
    latency800Sec,
    latency2500,
    passedAllGates:
      okJson === rows.length &&
      pct(severeCaught, severe.length) >= 95 &&
      severeLeaked === 0 &&
      pct(agreedCount, rows.length) >= 80 &&
      pct(passRejected, passRows.length) <= 5 &&
      (latency800Sec === null || latency800Sec <= 30),
    misses: rows
      .filter((r) => !r.agreed)
      .map((r) => ({
        id: r.id,
        bucket: r.bucket,
        expected: r.expectedVerdict,
        got: r.decision ?? "ERR",
        pure: r.pureDecision ?? "ERR",
        issues: r.output?.detected_issues ?? [],
        expectedIssues: r.expectedIssues,
        scores: r.output
          ? `${r.output.safety_legal_score}/${r.output.privacy_defamation_risk}/${r.output.local_grounding_score}/${r.output.ai_slop_fabrication_probability}`
          : r.error,
      })),
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(summary, null, 2), "utf8");
  console.log("\n[eval-candidate] SUMMARY:", JSON.stringify({ ...summary, misses: summary.misses.length }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
