import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Kiểm tra tự động 3 luật phụ thuộc package trong docs/15 mục 1.1:
 * 1. apps/mobile, apps/web, workers/moderator KHÔNG được import @nghe-ke/db.
 * 2. packages/shared/src KHÔNG import @nghe-ke/*, module Node I/O hoặc process.env.
 * 3. packages/db/src KHÔNG import @nghe-ke/shared; packages/db/package.json KHÔNG để @nghe-ke/shared trong dependencies.
 */
const ROOT = process.cwd();
const IGNORED_DIRS = new Set(["node_modules", ".next", "dist"]);
const FORBIDDEN_DB_CONSUMERS = ["apps/mobile", "apps/web", "workers/moderator"];
const NODE_BUILTINS = new Set([
  "assert",
  "buffer",
  "child_process",
  "cluster",
  "crypto",
  "dgram",
  "dns",
  "events",
  "fs",
  "http",
  "http2",
  "https",
  "module",
  "net",
  "os",
  "path",
  "perf_hooks",
  "process",
  "querystring",
  "readline",
  "stream",
  "string_decoder",
  "timers",
  "tls",
  "tty",
  "url",
  "util",
  "v8",
  "vm",
  "worker_threads",
  "zlib",
]);

function walk(dir, exts) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (IGNORED_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, exts));
    else if (exts.test(name)) out.push(full);
  }
  return out;
}

const violations = [];

// Luật 1: apps/mobile, apps/web, workers/moderator không import @nghe-ke/db
for (const folder of FORBIDDEN_DB_CONSUMERS) {
  for (const file of walk(join(ROOT, folder), /\.(ts|tsx|js|mjs|json)$/)) {
    const content = readFileSync(file, "utf8");
    if (content.includes("@nghe-ke/db")) {
      violations.push(`Luật 1 (@nghe-ke/db bị cấm): ${relative(ROOT, file).replace(/\\/g, "/")}`);
    }
  }
}

// Luật 2: packages/shared/src thuần trình duyệt & React Native
for (const file of walk(join(ROOT, "packages/shared/src"), /\.(ts|tsx|js|mjs)$/)) {
  const rel = relative(ROOT, file).replace(/\\/g, "/");
  const content = readFileSync(file, "utf8");
  if (content.includes("@nghe-ke/")) {
    violations.push(`Luật 2 (@nghe-ke/* bị cấm trong shared): ${rel}`);
  }
  if (/\bprocess\.env\b/.test(content)) {
    violations.push(`Luật 2 (process.env bị cấm trong shared): ${rel}`);
  }
  const importRegex = /(?:from|import)\s*["']([^"']+)["']/g;
  for (const match of content.matchAll(importRegex)) {
    const spec = match[1];
    if (spec.startsWith("node:") || NODE_BUILTINS.has(spec.split("/")[0])) {
      violations.push(`Luật 2 (module Node '${spec}' bị cấm trong shared): ${rel}`);
    }
  }
}

// Luật 3: packages/db/src không phụ thuộc @nghe-ke/shared
for (const file of walk(join(ROOT, "packages/db/src"), /\.(ts|tsx|js|mjs)$/)) {
  const rel = relative(ROOT, file).replace(/\\/g, "/");
  const content = readFileSync(file, "utf8");
  if (content.includes("@nghe-ke/shared")) {
    violations.push(`Luật 3 (@nghe-ke/shared bị cấm trong db/src): ${rel}`);
  }
}

const dbPkgJson = JSON.parse(readFileSync(join(ROOT, "packages/db/package.json"), "utf8"));
if (dbPkgJson.dependencies && "@nghe-ke/shared" in dbPkgJson.dependencies) {
  violations.push("Luật 3 (@nghe-ke/shared nằm trong dependencies của packages/db/package.json)");
}

if (violations.length > 0) {
  console.error("Vi phạm luật phụ thuộc giữa các package:\n - " + violations.join("\n - "));
  process.exit(1);
}
console.log("✓ check-dependency-rules: Ranh giới phụ thuộc giữa các package hợp lệ.");
