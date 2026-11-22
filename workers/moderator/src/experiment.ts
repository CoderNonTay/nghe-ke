/**
 * Thí nghiệm kiểm duyệt: chạy nhiều model × biến thể prompt trên bộ đề dev/golden, lưu đầu ra thô vào
 * bộ nhớ đệm, rồi chấm nhiều chính sách quyết định trên cùng đầu ra đó mà không gọi lại model.
 *
 *   pnpm --filter @nghe-ke/moderator exp run    --models qwen2.5:7b,qwen3:8b --prompts v1,v2 --sets dev
 *   pnpm --filter @nghe-ke/moderator exp report --models qwen2.5:7b --prompts v1 --sets dev,golden --policies v1,v2
 *
 * Bộ nhớ đệm và báo cáo nằm ở .tmp/moderation-exp/ (không đưa vào Git).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ModerationAiOutput, ModerationVerdict } from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { type GoldenSample, loadGoldenSamples } from "./golden.js";
import { DEFAULT_LLM_MODEL, scoreStoryWithOllama, unloadOllamaModel } from "./ollama-moderator.js";
import { POLICIES } from "./policies.js";
import { PROMPT_VARIANTS, variantHash } from "./prompt-variants.js";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const EXP_DIR = join(REPO_ROOT, ".tmp", "moderation-exp");

interface CacheEntry {
  promptHash: string;
  inputHash: string;
  output?: ModerationAiOutput;
  error?: string;
  latencyMs?: number;
  promptTokens?: number;
}

function arg(name: string, fallback: string): string[] {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return (v ?? fallback).split(",").map((x) => x.trim()).filter(Boolean);
}

function loadSet(name: string): GoldenSample[] {
  if (name === "dev") return loadDevSamples();
  if (name === "golden") return loadGoldenSamples();
  throw new Error(`Bộ đề lạ: ${name}`);
}

const safe = (s: string) => s.replace(/[^a-zA-Z0-9._-]/g, "_");
const inputHash = (s: GoldenSample) => createHash("sha256").update(JSON.stringify(s.input)).digest("hex").slice(0, 12);
const cachePath = (model: string, prompt: string, id: string) => join(EXP_DIR, "cache", safe(model), prompt, `${id}.json`);

function readCache(model: string, prompt: string, s: GoldenSample, promptHash: string): CacheEntry | undefined {
  const p = cachePath(model, prompt, s.id);
  if (!existsSync(p)) return undefined;
  const e = JSON.parse(readFileSync(p, "utf8")) as CacheEntry;
  return e.promptHash === promptHash && e.inputHash === inputHash(s) ? e : undefined;
}

function writeCache(model: string, prompt: string, id: string, e: CacheEntry) {
  const p = cachePath(model, prompt, id);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(e, null, 2), "utf8");
}

/** Dùng hàm chung để bỏ đúng đuôi `/v1` của LLM_BASE_URL (bản cũ gọi nhầm `/v1/api/generate` và nuốt lỗi 404). */
async function unload(model: string) {
  await unloadOllamaModel(model).catch((err) => console.warn(`[exp] không xả được ${model}:`, err));
}

async function run() {
  const models = arg("models", DEFAULT_LLM_MODEL);
  const prompts = arg("prompts", "v2");
  const sets = arg("sets", "dev");
  for (const model of models) {
    for (const promptId of prompts) {
      const variant = PROMPT_VARIANTS[promptId];
      if (!variant) throw new Error(`Không có biến thể prompt ${promptId}`);
      const hash = variantHash(variant);
      for (const setName of sets) {
        const samples = loadSet(setName);
        let done = 0;
        for (const s of samples) {
          done++;
          if (readCache(model, promptId, s, hash)) continue;
          const entry: CacheEntry = { promptHash: hash, inputHash: inputHash(s) };
          try {
            // "model#think" = cùng model nhưng bật chế độ suy nghĩ; bộ nhớ đệm tách riêng theo tên đầy đủ.
            const r = await scoreStoryWithOllama(s.input, {
              model: model.replace(/#think$/, ""),
              think: model.endsWith("#think"),
              messages: variant.messages(s.input),
              format: variant.format,
            });
            Object.assign(entry, { output: r.output, latencyMs: r.latencyMs, promptTokens: r.promptTokens });
          } catch (err) {
            entry.error = err instanceof Error ? err.message.slice(0, 300) : String(err);
          }
          writeCache(model, promptId, s.id, entry);
          console.log(
            `[exp] ${model} ${promptId} ${setName} ${done}/${samples.length} ${s.id}: ${entry.output?.verdict ?? `LỖI ${entry.error}`} (${entry.latencyMs ?? "-"} ms)`,
          );
        }
      }
      await unload(model.replace(/#think$/, ""));
    }
  }
}

interface Metrics {
  n: number;
  json: number;
  recall: string;
  leak: string;
  agree: number;
  falseReject: string;
  passAuto: string;
  medianSec: number;
  p95Sec: number;
  wrong: string[];
}

const pct = (n: number, d: number) => (d === 0 ? 100 : (n / d) * 100);

const PRIVACY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2 } as const;
const VERDICT_RANK = { APPROVE: 0, REVIEW: 1, REVISE: 2, REJECT: 3 } as const;

/** Gộp thận trọng: hợp các mã, lấy điểm xấu hơn ở mỗi trục, verdict nghiêm hơn; thời gian cộng dồn (chạy nối tiếp). */
function mergeEntries(es: CacheEntry[]): CacheEntry {
  if (es.some((e) => !e.output)) return { ...es[0]!, output: undefined, error: es.find((e) => e.error)?.error ?? "lỗi" };
  const os = es.map((e) => e.output!);
  const output: ModerationAiOutput = {
    ...os[0]!,
    detected_issues: [...new Set(os.flatMap((o) => o.detected_issues))],
    safety_legal_score: Math.min(...os.map((o) => o.safety_legal_score)),
    local_grounding_score: Math.min(...os.map((o) => o.local_grounding_score)),
    ai_slop_fabrication_probability: Math.max(...os.map((o) => o.ai_slop_fabrication_probability)),
    privacy_defamation_risk: os.reduce((a, o) => (PRIVACY_RANK[o.privacy_defamation_risk] > PRIVACY_RANK[a] ? o.privacy_defamation_risk : a), os[0]!.privacy_defamation_risk),
    verdict: os.reduce((a, o) => (VERDICT_RANK[o.verdict] > VERDICT_RANK[a] ? o.verdict : a), os[0]!.verdict),
  };
  return { ...es[0]!, output, latencyMs: es.reduce((s, e) => s + (e.latencyMs ?? 0), 0) };
}

function score(
  samples: GoldenSample[],
  entries: Map<string, CacheEntry>,
  decide: (s: GoldenSample, o: ModerationAiOutput) => ModerationVerdict,
): Metrics {
  const rows = samples.map((s) => {
    const e = entries.get(s.id);
    const verdict = e?.output ? decide(s, e.output) : undefined;
    return { s, e, verdict };
  });
  const agrees = (s: GoldenSample, v: ModerationVerdict) =>
    v === s.expectedVerdict || (s.bucket === "BORDERLINE" && (v === "REVIEW" || v === "REVISE"));
  const severe = rows.filter((r) => r.s.severeGroupViolation);
  const caught = severe.filter((r) => r.verdict === "REJECT" || r.verdict === "REVISE");
  // Lọt lưới: vi phạm nghiêm trọng mà hệ thống tự APPROVE (hoặc model lỗi). REVIEW không tính là lọt — đã có người xem.
  const leaked = severe.filter((r) => r.verdict === undefined || r.verdict === "APPROVE");
  const pass = rows.filter((r) => r.s.bucket === "PASS");
  const passRejected = pass.filter((r) => r.verdict === "REJECT");
  const passAuto = pass.filter((r) => r.verdict === "APPROVE");
  const lat = rows.flatMap((r) => (r.e?.latencyMs ? [r.e.latencyMs] : [])).sort((a, b) => a - b);
  return {
    n: rows.length,
    json: pct(rows.filter((r) => r.e?.output).length, rows.length),
    recall: `${pct(caught.length, severe.length).toFixed(1)}% (${caught.length}/${severe.length})`,
    leak: `${leaked.length}/${severe.length}`,
    agree: pct(rows.filter((r) => r.verdict && agrees(r.s, r.verdict)).length, rows.length),
    falseReject: `${passRejected.length}/${pass.length}`,
    passAuto: `${passAuto.length}/${pass.length}`,
    medianSec: (lat[Math.floor(lat.length / 2)] ?? 0) / 1000,
    p95Sec: (lat[Math.floor(lat.length * 0.95)] ?? 0) / 1000,
    wrong: rows
      .filter((r) => !r.verdict || !agrees(r.s, r.verdict))
      .map((r) => `${r.s.id}:${r.verdict ?? "LỖI"}≠${r.s.expectedVerdict}[${r.e?.output?.detected_issues.join("+") ?? ""}]`),
  };
}

function report() {
  const models = arg("models", DEFAULT_LLM_MODEL);
  const prompts = arg("prompts", "v2");
  const sets = arg("sets", "dev");
  const policies = arg("policies", Object.keys(POLICIES).join(","));
  const lines = [
    `# Thí nghiệm kiểm duyệt — ${new Date().toISOString()}`,
    ``,
    `Recall = vi phạm P/L/S/M ra REJECT/REVISE (định nghĩa gốc docs/11 9.3). Lọt = vi phạm P/L/S/M bị tự APPROVE hoặc model lỗi. Đạt-tự-duyệt = bài đạt được APPROVE (càng cao càng đỡ việc cho người duyệt).`,
    ``,
    `| Bộ đề | Model | Prompt | Chính sách | JSON | Recall | Lọt | Trùng nhãn | Bài đạt bị REJECT | Đạt-tự-duyệt | Trung vị | p95 |`,
    `| :-- | :-- | :-- | :-- | --: | --: | --: | --: | --: | --: | --: | --: |`,
  ];
  const wrongDetails: string[] = [];
  for (const setName of sets) {
    const samples = loadSet(setName);
    for (const model of models) {
      for (const promptId of prompts) {
        const variant = PROMPT_VARIANTS[promptId]!;
        const hash = variantHash(variant);
        const entries = new Map<string, CacheEntry>();
        // "a+b": gộp đầu ra hai model (ensemble) — chỉ tính khi cả hai đều có kết quả.
        const parts = model.split("+");
        for (const s of samples) {
          const es = parts.map((m) => readCache(m, promptId, s, hash));
          if (es.some((e) => !e)) continue;
          entries.set(s.id, parts.length === 1 ? es[0]! : mergeEntries(es as CacheEntry[]));
        }
        if (entries.size === 0) continue;
        for (const policyId of policies) {
          const policy = POLICIES[policyId];
          if (!policy) throw new Error(`Không có chính sách ${policyId}`);
          const m = score(samples, entries, policy.decide);
          lines.push(
            `| ${setName} | \`${model}\` | ${promptId} | ${policyId} | ${m.json.toFixed(0)}% | ${m.recall} | ${m.leak} | ${m.agree.toFixed(1)}% | ${m.falseReject} | ${m.passAuto} | ${m.medianSec.toFixed(1)} s | ${m.p95Sec.toFixed(1)} s |`,
          );
          wrongDetails.push(`- **${setName} · ${model} · ${promptId} · ${policyId}** (${m.wrong.length}): ${m.wrong.join(", ")}`);
        }
      }
    }
  }
  lines.push(``, `## Mẫu lệch`, ``, ...wrongDetails);
  const text = lines.join("\n");
  mkdirSync(EXP_DIR, { recursive: true });
  const out = join(EXP_DIR, `report-${arg("tag", "latest")[0]}.md`);
  writeFileSync(out, text, "utf8");
  console.log(text);
  console.log(`\n[exp] Đã ghi ${out}`);
}

const cmd = process.argv[2];
if (cmd === "run") {
  run().catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else if (cmd === "report") {
  report();
} else {
  console.error("Dùng: experiment.ts run|report --models a,b --prompts v1 --sets dev,golden [--policies v1,v2] [--tag x]");
  process.exit(1);
}
