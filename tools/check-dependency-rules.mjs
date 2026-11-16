import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Kiểm tra tự động 3 luật phụ thuộc package trong docs/15 mục 1.1:
 * apps/mobile, apps/web, workers/moderator KHÔNG được import @nghe-ke/db.
 */
const ROOT = process.cwd();
const FORBIDDEN_DB_CONSUMERS = ["apps/mobile", "apps/web", "workers/moderator"];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "dist") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|mjs|json)$/.test(name)) out.push(full);
  }
  return out;
}

const violations = [];
for (const folder of FORBIDDEN_DB_CONSUMERS) {
  for (const file of walk(join(ROOT, folder))) {
    const content = readFileSync(file, "utf8");
    if (content.includes("@nghe-ke/db")) {
      violations.push(relative(ROOT, file).replace(/\\/g, "/"));
    }
  }
}

if (violations.length > 0) {
  console.error("Vi phạm luật phụ thuộc (@nghe-ke/db bị import ở tầng không được phép):", violations);
  process.exit(1);
}
console.log("✓ check-dependency-rules: Ranh giới phụ thuộc giữa các package hợp lệ.");
