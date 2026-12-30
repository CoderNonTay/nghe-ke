import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Kiểm tra tự động Quy tắc 2 AGENTS.md, docs/15 mục 2.5 & TECH-P1-07:
 * - Cấm đọc/ghi trực tiếp các bảng và cột nhạy cảm ngoài danh sách tệp cụ thể được cấp phép.
 * - KHÔNG miễn trừ nguyên thư mục `modules/moderation/` (thu hẹp theo từng tệp cụ thể).
 * - Bảo vệ đủ 7 định danh hạn chế:
 *   `story_bodies`, `story_locations_private`, `story_audio_private`,
 *   `phone_encrypted`, `phone_hash`, `compliance_account_archives`, `compliance_security_logs`.
 */
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCAN_ROOTS = ["apps", "packages", "workers"];
const IGNORED_DIRS = new Set(["node_modules", ".next", "dist"]);
const IGNORED_REL_PREFIXES = [
  "packages/db/migrations",
  "packages/db/migrations-phase-1b",
];
const TEST_DIR_PATTERN = /^(?:apps|packages|workers)\/[^/]+\/test$/;

const GENERATED_TYPES_FILE = "packages/db/src/types.generated.ts";

/** Danh sách trắng siết chặt theo từng bảng/cột nhạy cảm và từng tệp cụ thể. */
const RESTRICTED_RULES = [
  {
    name: "story_bodies",
    pattern: /\bstory_bodies\b/i,
    allowedFiles: new Set([
      "apps/api/src/modules/unlock/story-body.reader.ts",
      "apps/api/src/modules/stories/story-write.service.ts",
      "apps/api/src/modules/account/account-deletion.service.ts",
      "apps/api/src/modules/moderation/admin-review.service.ts",
      "apps/api/src/modules/moderation/fallback-moderation.job.ts",
      "apps/api/src/modules/moderation/moderation-decision.service.ts",
      "apps/api/src/modules/moderation/worker-internal.service.ts",
      GENERATED_TYPES_FILE,
    ]),
  },
  {
    name: "story_locations_private",
    pattern: /\bstory_locations_private\b/i,
    allowedFiles: new Set([
      "apps/api/src/modules/stories/story-write.service.ts",
      "apps/api/src/modules/account/account-deletion.service.ts",
      "apps/api/src/modules/compliance/purge.job.ts",
      "apps/api/src/modules/moderation/admin-review.service.ts",
      "apps/api/src/modules/moderation/fallback-moderation.job.ts",
      "apps/api/src/modules/moderation/moderation-decision.service.ts",
      "apps/api/src/modules/moderation/worker-internal.service.ts",
      GENERATED_TYPES_FILE,
    ]),
  },
  {
    name: "story_audio_private",
    pattern: /\bstory_audio_private\b/i,
    allowedFiles: new Set([
      // Phase 1A không có audio trả phí; chỉ cho phép tệp kiểu sinh tự động nếu có ở Phase 1.5.
      GENERATED_TYPES_FILE,
    ]),
  },
  {
    name: "phone_encrypted",
    pattern: /\bphone_encrypted\b/i,
    allowedFiles: new Set([
      "apps/api/src/modules/account/account-deletion.service.ts",
      "apps/api/src/modules/account/me.service.ts",
      "apps/api/src/modules/auth/auth.service.ts",
      "apps/api/src/modules/auth/otp/phone-verification.service.ts",
      GENERATED_TYPES_FILE,
    ]),
  },
  {
    name: "phone_hash",
    pattern: /\bphone_hash\b/i,
    allowedFiles: new Set([
      "apps/api/src/modules/account/account-deletion.service.ts",
      "apps/api/src/modules/account/me.service.ts",
      "apps/api/src/modules/auth/otp/phone-verification.service.ts",
      "apps/api/src/modules/reports/reports.service.ts",
      GENERATED_TYPES_FILE,
    ]),
  },
  {
    name: "compliance_account_archives",
    pattern: /\bcompliance_account_archives\b/i,
    allowedFiles: new Set([
      "apps/api/src/modules/account/account-deletion.service.ts",
      "apps/api/src/modules/auth/otp/phone-verification.service.ts",
      "apps/api/src/modules/compliance/purge.job.ts",
      "apps/api/src/modules/reports/reports.service.ts",
      GENERATED_TYPES_FILE,
    ]),
  },
  {
    name: "compliance_security_logs",
    pattern: /\bcompliance_security_logs\b/i,
    allowedFiles: new Set([
      "apps/api/src/modules/account/account-deletion.service.ts",
      "apps/api/src/modules/auth/auth.service.ts",
      "apps/api/src/modules/auth/otp/phone-verification.service.ts",
      "apps/api/src/modules/compliance/purge.job.ts",
      "apps/api/src/modules/social/comments.service.ts",
      "apps/api/src/modules/stories/story-write.service.ts",
      GENERATED_TYPES_FILE,
    ]),
  },
];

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
    const content = readFileSync(file, "utf8");
    for (const rule of RESTRICTED_RULES) {
      if (rule.allowedFiles.has(rel)) continue;
      if (rule.pattern.test(content)) {
        violations.push(`${rel} -> ${rule.name}`);
      }
    }
  }
}

if (scannedCount === 0) {
  console.error("Lỗi check-restricted-tables: không quét được tệp mã nguồn nào từ", ROOT);
  process.exit(1);
}

if (violations.length > 0) {
  console.error("Vi phạm truy cập bảng/cột nhạy cảm ngoài danh sách trắng:", violations);
  process.exit(1);
}
console.log(
  `✓ check-restricted-tables: Không có truy cập trái phép ${RESTRICTED_RULES.length} bảng/cột nhạy cảm (đã quét ${scannedCount} tệp).`,
);
