import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Kiểm tra tự động Quy tắc 2 AGENTS.md & docs/15 mục 2.5:
 * Cấm đọc/ghi trực tiếp bảng story_bodies và story_locations_private ngoài danh sách được cấp phép.
 */
const ROOT = process.cwd();
const SCAN_ROOTS = ["apps", "packages/db/src"];
const IGNORED_DIRS = new Set(["node_modules", ".next", "dist", "test", "migrations", "migrations-phase-1b"]);
const ALLOWED_FILES = new Set([
  "apps/api/src/modules/unlock/story-body.reader.ts",
  "apps/api/src/modules/stories/story-write.service.ts",
  "apps/api/src/modules/account/account-deletion.service.ts",
  "apps/api/src/modules/compliance/purge.job.ts",
]);

function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (IGNORED_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

const violations = [];
for (const scanRoot of SCAN_ROOTS) {
  for (const file of walk(join(ROOT, scanRoot))) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    if (ALLOWED_FILES.has(rel) || rel.startsWith("apps/api/src/modules/moderation/")) continue;
    const content = readFileSync(file, "utf8");
    if (/\b(story_bodies|story_locations_private)\b/.test(content)) {
      violations.push(rel);
    }
  }
}

if (violations.length > 0) {
  console.error("Vi phạm truy cập bảng nhạy cảm (story_bodies / story_locations_private):", violations);
  process.exit(1);
}
console.log("✓ check-restricted-tables: Không có truy cập trái phép bảng nhạy cảm.");
