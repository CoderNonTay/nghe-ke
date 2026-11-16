import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Kiểm tra tự động Quy tắc 2 CLAUDE.md & docs/15 mục 2.5:
 * Cấm đọc/ghi trực tiếp bảng story_bodies và story_locations_private ngoài danh sách được cấp phép.
 */
const ROOT = process.cwd();
const APPS_DIR = join(ROOT, "apps");
const ALLOWED_FILES = new Set([
  "apps/api/src/modules/unlock/story-body.reader.ts",
  "apps/api/src/modules/stories/story-write.service.ts",
  "apps/api/src/modules/account/account-deletion.service.ts",
  "apps/api/src/modules/compliance/purge.job.ts",
]);

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "dist" || name === "test") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

const violations = [];
for (const file of walk(APPS_DIR)) {
  const rel = relative(ROOT, file).replace(/\\/g, "/");
  if (ALLOWED_FILES.has(rel) || rel.startsWith("apps/api/src/modules/moderation/")) continue;
  const content = readFileSync(file, "utf8");
  if (/\b(story_bodies|story_locations_private)\b/.test(content)) {
    violations.push(rel);
  }
}

if (violations.length > 0) {
  console.error("Vi phạm truy cập bảng nhạy cảm (story_bodies / story_locations_private):", violations);
  process.exit(1);
}
console.log("✓ check-restricted-tables: Không có truy cập trái phép bảng nhạy cảm.");
