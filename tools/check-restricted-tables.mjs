import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Kiểm tra tự động Quy tắc 2 AGENTS.md & docs/15 mục 2.5:
 * Cấm đọc/ghi trực tiếp bảng story_bodies và story_locations_private ngoài danh sách được cấp phép.
 */
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCAN_ROOTS = ["apps", "packages", "workers"];
const IGNORED_DIRS = new Set(["node_modules", ".next", "dist"]);
const IGNORED_REL_PREFIXES = [
  "packages/db/migrations",
  "packages/db/migrations-phase-1b",
];
const TEST_DIR_PATTERN = /^(?:apps|packages|workers)\/[^/]+\/test$/;
const ALLOWED_FILES = new Set([
  "apps/api/src/modules/unlock/story-body.reader.ts",
  "apps/api/src/modules/stories/story-write.service.ts",
  "apps/api/src/modules/account/account-deletion.service.ts",
  "apps/api/src/modules/compliance/purge.job.ts",
  // Tệp khai báo kiểu TypeScript sinh tự động từ schema (TD-11 / S0-02) — chỉ chứa interface, không có truy vấn SQL.
  "packages/db/src/types.generated.ts",
]);

function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (IGNORED_DIRS.has(name)) continue;
    const full = join(dir, name);
    const rel = relative(ROOT, full).replace(/\\/g, "/");
    if (statSync(full).isDirectory()) {
      if (
        TEST_DIR_PATTERN.test(rel) ||
        IGNORED_REL_PREFIXES.some((prefix) => rel === prefix || rel.startsWith(`${prefix}/`))
      ) {
        continue;
      }
      out.push(...walk(full));
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|sql)$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

let scannedCount = 0;
const violations = [];
for (const scanRoot of SCAN_ROOTS) {
  for (const file of walk(join(ROOT, scanRoot))) {
    scannedCount += 1;
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    if (ALLOWED_FILES.has(rel) || rel.startsWith("apps/api/src/modules/moderation/")) continue;
    const content = readFileSync(file, "utf8");
    if (/\b(story_bodies|story_locations_private)\b/i.test(content)) {
      violations.push(rel);
    }
  }
}

if (scannedCount === 0) {
  console.error("Lỗi check-restricted-tables: không quét được tệp mã nguồn nào từ", ROOT);
  process.exit(1);
}

if (violations.length > 0) {
  console.error("Vi phạm truy cập bảng nhạy cảm (story_bodies / story_locations_private):", violations);
  process.exit(1);
}
console.log(`✓ check-restricted-tables: Không có truy cập trái phép bảng nhạy cảm (đã quét ${scannedCount} tệp).`);
