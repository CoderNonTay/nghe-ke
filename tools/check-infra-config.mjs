import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Kiểm tra tự động bất biến an toàn hạ tầng (S1-04 & docs/16 mục 3):
 * - Đủ tệp cấu hình Postgres, Caddy, Docker Compose, scripts, Dockerfiles, workflow staging.
 * - Toàn bộ infra/scripts/*.sh dùng dòng kết thúc LF (không CRLF), shebang bash & `set -euo pipefail`.
 * - Staging & Production compose KHÔNG publish cổng trên postgres, api, web (chỉ caddy mở 80/443).
 * - Caddyfile & Caddyfile.staging có header bảo mật và 2 khối `handle` loại trừ nhau cho API.
 * - backup.sh mã hóa ống bằng `age`, không trỏ Cloudflare R2, đẩy remote S3 nội địa VN (`backup-vn`).
 * - restore.sh dọn DB tạm trong `trap ... EXIT` và chạy đủ 3 truy vấn kiểm tra docs/16 mục 3.6.
 * - deploy.sh hỗ trợ tự động rollback về PREVIOUS_RELEASE khi healthcheck thất bại.
 * - Dockerfiles API/Web multi-stage Node 24-alpine, non-root USER, không copy `.env`, lộ đúng cổng.
 */

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const REQUIRED_FILES = [
  "infra/postgres/Dockerfile",
  "infra/postgres/init/00-extensions.sql",
  "infra/postgres/postgresql.conf",
  "infra/postgres/postgresql.staging.conf",
  "infra/caddy/Caddyfile",
  "infra/caddy/Caddyfile.staging",
  "infra/docker-compose.dev.yml",
  "infra/docker-compose.staging.yml",
  "infra/docker-compose.production.yml",
  "infra/scripts/deploy.sh",
  "infra/scripts/backup.sh",
  "infra/scripts/restore.sh",
  "infra/scripts/rotate-backups.sh",
  "infra/scripts/healthcheck.sh",
  "infra/README.md",
  "infra/cloudflare/r2-public-cors.json",
  "infra/cloudflare/r2-private-audio-cors.json",
  "infra/cloudflare/r2-lifecycle.json",
  "infra/cloudflare/pages-_headers",
  "infra/cloudflare/README.md",
  "apps/api/Dockerfile",
  "apps/web/Dockerfile",
  ".github/workflows/deploy-staging.yml",
];

const SHELL_SCRIPTS = [
  "infra/scripts/deploy.sh",
  "infra/scripts/backup.sh",
  "infra/scripts/restore.sh",
  "infra/scripts/rotate-backups.sh",
  "infra/scripts/healthcheck.sh",
];

const passed = [];
const failures = [];

function check(label, condition, detail = "") {
  if (condition) {
    passed.push(label);
  } else {
    failures.push(detail ? `${label}: ${detail}` : label);
  }
}

function readText(relPath) {
  return readFileSync(join(ROOT, relPath), "utf8");
}

function readRaw(relPath) {
  return readFileSync(join(ROOT, relPath));
}

/**
 * Tách các khối dịch vụ dưới `services:` trong tệp docker-compose YAML (thụt lề 2 dấu cách).
 */
function parseComposeServices(yaml) {
  const lines = yaml.split(/\r?\n/);
  const services = new Map();
  let inServices = false;
  let currentService = null;

  for (const line of lines) {
    if (/^services:\s*$/.test(line)) {
      inServices = true;
      currentService = null;
      continue;
    }
    if (inServices && /^[a-zA-Z0-9_-]+:\s*/.test(line)) {
      inServices = false;
      currentService = null;
      continue;
    }
    if (!inServices) continue;

    const svcMatch = line.match(/^ {2}([a-zA-Z0-9_-]+):\s*$/);
    if (svcMatch) {
      currentService = svcMatch[1];
      services.set(currentService, []);
      continue;
    }
    if (currentService) {
      services.get(currentService).push(line);
    }
  }
  return services;
}

/**
 * Đọc pnpm-workspace.yaml và liệt kê mọi tệp package.json thực tế trong các workspace glob.
 */
function discoverWorkspacePackageJsons() {
  const wsYaml = readText("pnpm-workspace.yaml");
  const lines = wsYaml.split(/\r?\n/);
  const globs = [];
  let inPackages = false;

  for (const line of lines) {
    if (/^packages:\s*$/.test(line)) {
      inPackages = true;
      continue;
    }
    if (inPackages && /^[a-zA-Z0-9_-]+:\s*/.test(line)) {
      break;
    }
    if (!inPackages) continue;
    const m = line.match(/^\s*-\s*["']?([^"'\s#]+)["']?\s*$/);
    if (m) globs.push(m[1]);
  }

  const results = [];
  for (const pattern of globs) {
    if (pattern.endsWith("/*")) {
      const parent = pattern.slice(0, -2);
      const parentDir = join(ROOT, parent);
      if (!existsSync(parentDir)) continue;
      for (const entry of readdirSync(parentDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const relPkg = `${parent}/${entry.name}/package.json`;
        if (existsSync(join(ROOT, relPkg))) {
          results.push(relPkg);
        }
      }
    } else {
      const relPkg = `${pattern}/package.json`;
      if (existsSync(join(ROOT, relPkg))) {
        results.push(relPkg);
      }
    }
  }
  return results.sort();
}

/**
 * Tách nội dung mọi khối `run:` trong GitHub Actions workflow YAML.
 */
function extractWorkflowRunBlocks(yaml) {
  const lines = yaml.split(/\r?\n/);
  const blocks = [];

  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^(\s*)run:\s*(.*)$/);
    if (!match) continue;
    const baseIndent = match[1].length;
    const rest = match[2].trim();

    if (/^[|>][+-]?$/.test(rest)) {
      const body = [];
      for (let j = i + 1; j < lines.length; j += 1) {
        const nextLine = lines[j];
        if (nextLine.trim() === "") {
          body.push("");
          continue;
        }
        const indent = nextLine.match(/^(\s*)/)[1].length;
        if (indent <= baseIndent) {
          i = j - 1;
          break;
        }
        body.push(nextLine);
        if (j === lines.length - 1) i = j;
      }
      blocks.push(body.join("\n"));
    } else {
      blocks.push(rest);
    }
  }
  return blocks;
}

// 1. Tồn tại đầy đủ các tệp hạ tầng
const missingFiles = REQUIRED_FILES.filter((rel) => !existsSync(join(ROOT, rel)));
check(
  `Đủ ${REQUIRED_FILES.length} tệp hạ tầng, Cloudflare local, Dockerfile và workflow deploy staging`,
  missingFiles.length === 0,
  `thiếu: ${missingFiles.join(", ")}`,
);

if (missingFiles.length > 0) {
  for (const item of failures) console.error(`✗ ${item}`);
  process.exit(1);
}

// 2. Shell scripts: LF thuần (không CRLF), shebang bash, set -euo pipefail
for (const rel of SHELL_SCRIPTS) {
  const raw = readRaw(rel);
  const text = raw.toString("utf8");
  const hasCr = raw.includes(0x0d);
  const hasShebang = text.startsWith("#!/usr/bin/env bash\n");
  const hasStrictMode = /^set -euo pipefail$/m.test(text);
  check(
    `Script ${rel} dùng LF, #!/usr/bin/env bash và set -euo pipefail`,
    !hasCr && hasShebang && hasStrictMode,
    [
      hasCr ? "chứa ký tự CR (CRLF)" : "",
      !hasShebang ? "thiếu #!/usr/bin/env bash ở dòng đầu" : "",
      !hasStrictMode ? "thiếu set -euo pipefail" : "",
    ]
      .filter(Boolean)
      .join("; "),
  );
}

// 3. Postgres Dockerfile & extensions & tuning
const pgDockerfile = readText("infra/postgres/Dockerfile");
check(
  "infra/postgres/Dockerfile dùng postgis/postgis:16-3.5 + postgresql-16-pgvector + init SQL",
  /FROM\s+postgis\/postgis:16-3\.5\b/.test(pgDockerfile) &&
    /postgresql-16-pgvector/.test(pgDockerfile) &&
    /COPY\s+init\/00-extensions\.sql\s+\/docker-entrypoint-initdb\.d\//.test(pgDockerfile),
);

const pgInitSql = readText("infra/postgres/init/00-extensions.sql");
check(
  "infra/postgres/init/00-extensions.sql bật đủ 4 extension (postgis, vector, citext, pg_stat_statements)",
  ["postgis", "vector", "citext", "pg_stat_statements"].every((ext) =>
    new RegExp(`CREATE\\s+EXTENSION\\s+IF\\s+NOT\\s+EXISTS\\s+${ext}\\b`, "i").test(pgInitSql),
  ),
);

const pgProdConf = readText("infra/postgres/postgresql.conf");
const requiredProdPgParams = [
  ["max_connections", "60"],
  ["shared_buffers", "512MB"],
  ["effective_cache_size", "1536MB"],
  ["work_mem", "8MB"],
  ["maintenance_work_mem", "128MB"],
  ["timezone", "'UTC'"],
  ["shared_preload_libraries", "'pg_stat_statements'"],
  ["log_min_duration_statement", "500"],
  ["wal_compression", "on"],
  ["max_wal_size", "2GB"],
  ["checkpoint_completion_target", "0.9"],
  ["random_page_cost", "1.1"],
  ["effective_io_concurrency", "200"],
];
const missingProdPg = requiredProdPgParams
  .filter(([k, v]) => !new RegExp(`^${k}\\s*=\\s*${v.replace(".", "\\.")}(?:\\s|#|$)`, "m").test(pgProdConf))
  .map(([k, v]) => `${k}=${v}`);
check(
  "infra/postgres/postgresql.conf khớp đủ 13 tham số VPS 4 GB (docs/16 mục 3.3)",
  missingProdPg.length === 0,
  `thiếu hoặc lệch: ${missingProdPg.join(", ")}`,
);

const pgStagingConf = readText("infra/postgres/postgresql.staging.conf");
const requiredStagingPgParams = [
  ["max_connections", "40"],
  ["shared_buffers", "256MB"],
  ["effective_cache_size", "768MB"],
  ["timezone", "'UTC'"],
];
const missingStagingPg = requiredStagingPgParams
  .filter(([k, v]) => !new RegExp(`^${k}\\s*=\\s*${v}(?:\\s|#|$)`, "m").test(pgStagingConf))
  .map(([k, v]) => `${k}=${v}`);
check(
  "infra/postgres/postgresql.staging.conf khớp tham số VPS staging 2 GB",
  missingStagingPg.length === 0,
  `thiếu hoặc lệch: ${missingStagingPg.join(", ")}`,
);

// 4. Docker Compose dev / staging / production
const devCompose = readText("infra/docker-compose.dev.yml");
check(
  "infra/docker-compose.dev.yml chỉ publish postgres trên 127.0.0.1:5432:5432",
  devCompose.includes("127.0.0.1:5432:5432") && !/["'\s-]0\.0\.0\.0:5432|["'\s-]5432:5432/.test(devCompose),
);

for (const envName of ["staging", "production"]) {
  const rel = `infra/docker-compose.${envName}.yml`;
  const content = readText(rel);
  const services = parseComposeServices(content);

  const exposedInternal = ["postgres", "api", "web"].filter((svc) => {
    const block = (services.get(svc) ?? []).join("\n");
    return /^\s+ports:/m.test(block);
  });
  check(
    `${rel}: KHÔNG publish cổng trên postgres, api, web (tránh Docker vượt UFW)`,
    exposedInternal.length === 0,
    `phát hiện mục ports trên: ${exposedInternal.join(", ")}`,
  );

  const caddyBlock = (services.get("caddy") ?? []).join("\n");
  const caddyPorts = [...caddyBlock.matchAll(/["']?(\d+:\d+)["']?/g)].map((m) => m[1]);
  check(
    `${rel}: chỉ caddy mở đúng cổng 80:80 và 443:443`,
    caddyPorts.includes("80:80") && caddyPorts.includes("443:443") && caddyPorts.length === 2,
    `ports hiện tại trên caddy: ${caddyPorts.join(", ") || "không có"}`,
  );

  const pgBlock = (services.get("postgres") ?? []).join("\n");
  const apiBlock = (services.get("api") ?? []).join("\n");
  const webBlock = (services.get("web") ?? []).join("\n");

  check(
    `${rel}: postgres có shm_size: 256mb và healthcheck`,
    /shm_size:\s*256mb/.test(pgBlock) && /healthcheck:/.test(pgBlock),
  );
  check(
    `${rel}: api gắn volume /var/lib/ngheke/backup-status:/backup-status:ro và có healthcheck`,
    apiBlock.includes("/var/lib/ngheke/backup-status:/backup-status:ro") && /healthcheck:/.test(apiBlock),
  );

  if (envName === "production") {
    check(
      `${rel}: giới hạn RAM production khớp docs/16 (1800m / 768m / 512m)`,
      /memory:\s*1800m/.test(pgBlock) && /memory:\s*768m/.test(apiBlock) && /memory:\s*512m/.test(webBlock),
    );
    const hasSplitEnvFiles =
      /env_file:\s*\.env\.postgres\b/.test(pgBlock) &&
      /env_file:\s*\.env\.api\b/.test(apiBlock) &&
      /env_file:\s*\.env\.web\b/.test(webBlock) &&
      /env_file:\s*\.env\.caddy\b/.test(caddyBlock) &&
      !/env_file:\s*\.env\.production\b/.test(content);
    check(
      `${rel}: tách 4 tệp bí mật riêng (.env.postgres, .env.api, .env.web, .env.caddy — KHÔNG dùng chung .env.production)`,
      hasSplitEnvFiles,
      "phát hiện dùng chung .env.production hoặc thiếu 1 trong 4 tệp .env.*",
    );
  }
}

// 5. Caddyfile & Caddyfile.staging
for (const cfg of [
  { rel: "infra/caddy/Caddyfile", webDefault: "ngheke.vn", apiDefault: "api.ngheke.vn" },
  { rel: "infra/caddy/Caddyfile.staging", webDefault: "staging.ngheke.vn", apiDefault: "api.staging.ngheke.vn" },
]) {
  const caddy = readText(cfg.rel);
  const hasDomains =
    caddy.includes(`{$WEB_DOMAIN:${cfg.webDefault}}`) && caddy.includes(`{$API_DOMAIN:${cfg.apiDefault}}`);
  const hasHeaders =
    caddy.includes("Strict-Transport-Security") &&
    caddy.includes("X-Content-Type-Options") &&
    caddy.includes("X-Frame-Options") &&
    caddy.includes("Content-Security-Policy") &&
    caddy.includes("worker-src 'self' blob:") &&
    caddy.includes("frame-ancestors 'none'") &&
    caddy.includes("-Server");
  const blocksPublicRevalidate =
    /path\s+\/api\/revalidate\b/.test(caddy) && /respond\s+@internal_revalidate\s+403\b/.test(caddy);

  const mediaHandleMatch = caddy.match(/handle\s+\/api\/v1\/media\/\*\s*\{([\s\S]*?)\n\t\}/);
  const defaultHandleMatch = caddy.match(/\thandle\s*\{([\s\S]*?)\n\t\}/);
  const mediaHas3Mb = Boolean(mediaHandleMatch && /request_body\s*\{[\s\S]*?max_size\s+3MB/.test(mediaHandleMatch[1]));
  const defaultHas512Kb = Boolean(
    defaultHandleMatch && /request_body\s*\{[\s\S]*?max_size\s+512KB/.test(defaultHandleMatch[1]),
  );
  const requestBodyCount = (caddy.match(/request_body\s*\{/g) ?? []).length;

  check(
    `${cfg.rel}: biến miền, CSP + chặn /api/revalidate 403, request_body web 512KB và 2 khối handle API (3MB / 512KB)`,
    hasDomains && hasHeaders && blocksPublicRevalidate && mediaHas3Mb && defaultHas512Kb && requestBodyCount === 3,
    [
      !hasDomains ? "thiếu placeholder {$WEB_DOMAIN:...} hoặc {$API_DOMAIN:...}" : "",
      !hasHeaders ? "thiếu header bảo mật / CSP bắt buộc (worker-src blob:, frame-ancestors 'none')" : "",
      !blocksPublicRevalidate ? "chưa chặn public /api/revalidate trả 403" : "",
      !mediaHas3Mb ? "thiếu handle /api/v1/media/* với max_size 3MB" : "",
      !defaultHas512Kb ? "thiếu handle mặc định với max_size 512KB" : "",
      requestBodyCount !== 3 ? `số khối request_body phải bằng 3 (hiện tại: ${requestBodyCount})` : "",
    ]
      .filter(Boolean)
      .join("; "),
  );
}

// 6. Scripts nghiệp vụ: backup, rotate, restore, deploy, healthcheck
const backupSh = readText("infra/scripts/backup.sh");
const forbiddenR2Pattern = /cloudflare|r2\.cloudflarestorage\.com|ngheke-public|\br2:/i;
const backupEnvIsolated =
  /backup-vn:ngheke-backups\/\$\{DEPLOY_ENV\}/.test(backupSh) &&
  /\$\{RCLONE_BASE_REMOTE\}\/daily\//.test(backupSh) &&
  !backupSh.includes("backup-vn:ngheke-backups/daily/") &&
  /DEPLOY_ENV="\$DEPLOY_ENV"[^\n]*RCLONE_BASE_REMOTE="\$RCLONE_BASE_REMOTE"[^\n]*rotate-backups\.sh/.test(backupSh);
const backupSafeEnvParse =
  /\.env\.postgres/.test(backupSh) &&
  /\.env\.\$\{DEPLOY_ENV\}/.test(backupSh) &&
  backupSh.includes("POSTGRES_USER") &&
  backupSh.includes("POSTGRES_DB") &&
  !/^\s*(?:source|\.)\s+[^\n]*\.env/m.test(backupSh);
const backupMinBytes50k = /MIN_BACKUP_BYTES="\$\{MIN_BACKUP_BYTES:-50000\}"/.test(backupSh);

check(
  "infra/scripts/backup.sh: pg_dump -Fc ống thẳng qua age -r, MIN_BACKUP_BYTES=50000, tách remote theo DEPLOY_ENV (KHÔNG R2), đọc .env.postgres an toàn, ghi last_success",
  /pg_dump\b[^\n]*-Fc/.test(backupSh) &&
    /\|\s*age\s+-r\b/.test(backupSh) &&
    backupSh.includes("/etc/ngheke/backup-recipient.txt") &&
    /rclone\s+copy\b/.test(backupSh) &&
    backupMinBytes50k &&
    backupEnvIsolated &&
    backupSafeEnvParse &&
    !forbiddenR2Pattern.test(backupSh) &&
    backupSh.includes("rotate-backups.sh") &&
    backupSh.includes("/var/lib/ngheke/backup-status/last_success"),
  [
    !backupMinBytes50k ? "MIN_BACKUP_BYTES mặc định phải bằng 50000" : "",
    !backupEnvIsolated ? "chưa tách RCLONE_BASE_REMOTE theo DEPLOY_ENV hoặc chưa truyền sang rotate-backups.sh" : "",
    !backupSafeEnvParse ? "chưa parse an toàn POSTGRES_USER/POSTGRES_DB từ .env.postgres/.env.<DEPLOY_ENV> (hoặc có source .env)" : "",
  ]
    .filter(Boolean)
    .join("; "),
);

const rotateSh = readText("infra/scripts/rotate-backups.sh");
const rotateEnvIsolated =
  /backup-vn:ngheke-backups\/\$\{DEPLOY_ENV\}/.test(rotateSh) &&
  !/backup-vn:ngheke-backups["']/.test(rotateSh);
const rotateUsesVnTz =
  /TZ=Asia\/Ho_Chi_Minh\s+date\s+\+%u/.test(rotateSh) &&
  /TZ=Asia\/Ho_Chi_Minh\s+date\s+\+%d/.test(rotateSh);
check(
  "infra/scripts/rotate-backups.sh: dùng TZ=Asia/Ho_Chi_Minh, tách remote theo DEPLOY_ENV, giữ 7 ngày / 4 tuần / 6 tháng qua rclone",
  rotateSh.includes("rclone") &&
    rotateEnvIsolated &&
    rotateUsesVnTz &&
    /KEEP_DAILY.*7/.test(rotateSh) &&
    /KEEP_WEEKLY.*4/.test(rotateSh) &&
    /KEEP_MONTHLY.*6/.test(rotateSh) &&
    rotateSh.includes("/weekly/") &&
    rotateSh.includes("/monthly/") &&
    !forbiddenR2Pattern.test(rotateSh),
  [
    !rotateEnvIsolated ? "RCLONE_BASE_REMOTE chưa tách theo DEPLOY_ENV" : "",
    !rotateUsesVnTz ? "chưa dùng TZ=Asia/Ho_Chi_Minh cho DAY_OF_WEEK/DAY_OF_MONTH" : "",
  ]
    .filter(Boolean)
    .join("; "),
);

const restoreSh = readText("infra/scripts/restore.sh");
const restoreDbRegexIdx = restoreSh.indexOf("^[a-zA-Z_][a-zA-Z0-9_]{1,62}$");
const firstDropDbIdx = restoreSh.indexOf("DROP DATABASE");
const firstCreateDbIdx = restoreSh.indexOf("CREATE DATABASE");
const restoreDbValidatedBeforeSql =
  restoreDbRegexIdx !== -1 &&
  firstDropDbIdx !== -1 &&
  firstCreateDbIdx !== -1 &&
  /\[\[\s*!\s*"\$RESTORE_DB"\s*=~\s*\^\[a-zA-Z_\]\[a-zA-Z0-9_\]\{1,62\}\$\s*\]\]/.test(restoreSh) &&
  restoreDbRegexIdx < firstDropDbIdx &&
  restoreDbRegexIdx < firstCreateDbIdx;
check(
  "infra/scripts/restore.sh: validate RESTORE_DB trước SQL, giải mã age -d vào ngheke_restore_check, đủ 3 câu kiểm, dọn DB trong trap EXIT",
  restoreDbValidatedBeforeSql &&
    /age\s+-d\s+-i\b/.test(restoreSh) &&
    restoreSh.includes("ngheke_restore_check") &&
    /SELECT count\(\*\) FROM provinces/i.test(restoreSh) &&
    /SELECT count\(\*\) FROM stories WHERE status = 'PUBLISHED'/i.test(restoreSh) &&
    /wallet_apply\(/.test(restoreSh) &&
    /ROLLBACK;/i.test(restoreSh) &&
    /trap\s+cleanup\s+EXIT/.test(restoreSh) &&
    /DROP DATABASE IF EXISTS/.test(restoreSh),
  !restoreDbValidatedBeforeSql
    ? "thiếu kiểm tra regex ^[a-zA-Z_][a-zA-Z0-9_]{1,62}$ cho RESTORE_DB trước DROP/CREATE DATABASE"
    : "",
);

const deploySh = readText("infra/scripts/deploy.sh");
const deployPassesExpectedVersion =
  /EXPECTED_VERSION="\$\{RELEASE\}"[^\n]*healthcheck\.sh/.test(deploySh);
const deployLoadsPgUserSafely =
  /\.env\.postgres/.test(deploySh) &&
  /read_env_value[^\n]*POSTGRES_USER/.test(deploySh) &&
  !/^\s*(?:source|\.)\s+[^\n]*\.env/m.test(deploySh);
const deployFailClosedProdBackup =
  /\[\[\s*!\s*-r\s*"\$RECIPIENT_FILE"\s*\]\]/.test(deploySh) &&
  /DEPLOY_ENV" == "production"[\s\S]{0,240}exit 1/.test(deploySh);
check(
  "infra/scripts/deploy.sh: kéo RELEASE, đọc POSTGRES_USER an toàn, fail-closed backup ở prod, chạy migration qua api, kiểm healthcheck với EXPECTED_VERSION, tự rollback",
  /docker compose[^\n]*pull api web/.test(deploySh) &&
    /run --rm --no-deps/.test(deploySh) &&
    deploySh.includes("migrate.js") &&
    deploySh.includes("healthcheck.sh") &&
    deployPassesExpectedVersion &&
    deployLoadsPgUserSafely &&
    deployFailClosedProdBackup &&
    deploySh.includes("PREVIOUS_RELEASE") &&
    deploySh.includes("--rollback"),
  [
    !deployPassesExpectedVersion ? `chưa truyền EXPECTED_VERSION="\${RELEASE}" khi gọi healthcheck.sh` : "",
    !deployLoadsPgUserSafely ? "chưa nạp POSTGRES_USER an toàn từ .env.postgres" : "",
    !deployFailClosedProdBackup ? "chưa fail-closed khi thiếu khóa sao lưu trước migration ở production" : "",
  ]
    .filter(Boolean)
    .join("; "),
);

// 6b. Gói cấu hình Cloudflare local miễn phí (0đ)
const cfJsonFiles = [
  "infra/cloudflare/r2-public-cors.json",
  "infra/cloudflare/r2-private-audio-cors.json",
  "infra/cloudflare/r2-lifecycle.json",
];
let cfJsonValid = true;
const cfJsonErrors = [];
for (const rel of cfJsonFiles) {
  try {
    const parsed = JSON.parse(readText(rel));
    if (!parsed || !Array.isArray(parsed.rules) || parsed.rules.length === 0) {
      cfJsonValid = false;
      cfJsonErrors.push(`${rel}: thiếu mảng rules`);
    }
  } catch (err) {
    cfJsonValid = false;
    cfJsonErrors.push(`${rel}: ${err instanceof Error ? err.message : String(err)}`);
  }
}
const cfPagesHeaders = readText("infra/cloudflare/pages-_headers");
check(
  "infra/cloudflare/*: JSON CORS/lifecycle hợp lệ và pages-_headers đủ HSTS + CSP frame-ancestors 'none'",
  cfJsonValid &&
    cfPagesHeaders.includes("Strict-Transport-Security") &&
    cfPagesHeaders.includes("Content-Security-Policy") &&
    cfPagesHeaders.includes("frame-ancestors 'none'"),
  cfJsonErrors.join("; "),
);

const healthcheckSh = readText("infra/scripts/healthcheck.sh");
check(
  "infra/scripts/healthcheck.sh: gọi HEALTH_URL có retry, kiểm HTTP 200 và status === 'ok'",
  healthcheckSh.includes("HEALTH_URL") &&
    /curl\b/.test(healthcheckSh) &&
    healthcheckSh.includes('"200"') &&
    /status.*ok/.test(healthcheckSh) &&
    /MAX_RETRIES/.test(healthcheckSh),
);

// 7. Dockerfiles API & Web
const workspacePkgJsons = discoverWorkspacePackageJsons();
check(
  "pnpm-workspace.yaml: phát hiện đủ danh sách package.json của các workspace thực tế",
  workspacePkgJsons.length >= 7,
  `chỉ tìm thấy ${workspacePkgJsons.length}: ${workspacePkgJsons.join(", ")}`,
);

for (const df of [
  { rel: "apps/api/Dockerfile", port: "4000", maxOldSpace: "448" },
  { rel: "apps/web/Dockerfile", port: "3000", maxOldSpace: "320" },
]) {
  const text = readText(df.rel);
  const fromCount = (text.match(/^FROM\s+/gm) ?? []).length;
  const userMatches = [...text.matchAll(/^USER\s+([^\s#]+)/gm)].map((m) => m[1]);
  const lastUser = userMatches.at(-1) ?? "";
  const copiesEnvOrAll = /^COPY\s+[^\n]*(?:\.env|\s\.\s+\.\/?$)/m.test(text);
  const hasHeapLimit = new RegExp(`--max-old-space-size=${df.maxOldSpace}\\b`).test(text);
  check(
    `${df.rel}: multi-stage Node 24-alpine, pnpm, non-root USER, không copy .env, NODE_OPTIONS heap ${df.maxOldSpace}m, EXPOSE ${df.port}`,
    fromCount >= 2 &&
      /FROM\s+node:24-alpine\b/.test(text) &&
      text.includes("pnpm") &&
      lastUser !== "" &&
      lastUser !== "root" &&
      lastUser !== "0" &&
      !copiesEnvOrAll &&
      hasHeapLimit &&
      new RegExp(`^EXPOSE\\s+${df.port}\\b`, "m").test(text),
    [
      fromCount < 2 ? "không phải multi-stage build" : "",
      !lastUser || lastUser === "root" || lastUser === "0" ? `USER không phải non-root (${lastUser || "trống"})` : "",
      copiesEnvOrAll ? "phát hiện COPY .env hoặc COPY toàn bộ thư mục gốc" : "",
      !hasHeapLimit ? `thiếu NODE_OPTIONS --max-old-space-size=${df.maxOldSpace}` : "",
    ]
      .filter(Boolean)
      .join("; "),
  );

  // Kiểm tra mọi stage chạy `pnpm install --frozen-lockfile` (builder & prod-deps) copy đủ toàn bộ workspace package.json
  const stages = text.split(/^FROM\s+/m).slice(1);
  const installStages = stages.filter((stage) => stage.includes("pnpm install --frozen-lockfile"));
  const missingCopies = [];
  for (const stage of installStages) {
    const stageName = stage.match(/AS\s+([a-zA-Z0-9_-]+)/i)?.[1] ?? "unnamed";
    const beforeInstall = stage.slice(0, stage.indexOf("pnpm install --frozen-lockfile"));
    for (const wsPkg of workspacePkgJsons) {
      const escaped = wsPkg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!new RegExp(`^COPY\\s+${escaped}\\s+`, "m").test(beforeInstall)) {
        missingCopies.push(`${stageName}:${wsPkg}`);
      }
    }
  }
  check(
    `${df.rel}: cả builder & prod-deps copy đủ ${workspacePkgJsons.length} workspace package.json trước pnpm install --frozen-lockfile`,
    installStages.length >= 2 && missingCopies.length === 0,
    installStages.length < 2
      ? `chỉ có ${installStages.length} stage chạy pnpm install --frozen-lockfile (cần >= 2)`
      : `thiếu COPY: ${missingCopies.join(", ")}`,
  );
}

// 8. GitHub Actions workflow deploy-staging.yml
const workflow = readText(".github/workflows/deploy-staging.yml");
const leaksSecrets = /echo\s+[^\n]*secrets\.|cat\s+[^\n]*\.env|\bprintenv\b|\benv\s*$/m.test(workflow);
const runBlocks = extractWorkflowRunBlocks(workflow);
const interpolatesInputsInRun = runBlocks.some((block) => /\$\{\{\s*inputs\./.test(block));
const passesInputTagViaEnv = /^\s*INPUT_TAG:\s*\$\{\{\s*inputs\.release_tag\s*\}\}\s*$/m.test(workflow);
const validatesInputTag =
  /\[\[\s*!\s*"\$INPUT_TAG"\s*=~\s*\^\[A-Za-z0-9\]\[A-Za-z0-9\._-\]\{0,63\}\$\s*\]\]/.test(workflow);
const validatesRelease =
  /\[\[\s*!\s*"\$RELEASE"\s*=~\s*\^\[A-Za-z0-9\]\[A-Za-z0-9\._-\]\{0,63\}\$\s*\]\]/.test(workflow);
const usesSshKeyscan = /\bssh-keyscan\b/.test(workflow);
const requiresKnownHosts = /\[\[\s*-z\s*"\$\{STAGING_SSH_KNOWN_HOSTS:-\}"\s*\]\]/.test(workflow);
const workflowPassesExpectedVersion =
  /EXPECTED_VERSION="\$\{RELEASE\}"[^\n]*healthcheck\.sh/.test(workflow);

check(
  ".github/workflows/deploy-staging.yml: có workflow_dispatch, đẩy GHCR, SSH chạy deploy.sh + healthcheck.sh, không lộ secret",
  workflow.includes("workflow_dispatch") &&
    workflow.includes("ghcr.io") &&
    workflow.includes("ngheke-api") &&
    workflow.includes("ngheke-web") &&
    workflow.includes("deploy.sh") &&
    workflow.includes("healthcheck.sh") &&
    !leaksSecrets,
);

check(
  ".github/workflows/deploy-staging.yml: chống command injection (INPUT_TAG qua env + regex chặt), cấm ssh-keyscan (fail-closed known_hosts), truyền EXPECTED_VERSION",
  !interpolatesInputsInRun &&
    passesInputTagViaEnv &&
    validatesInputTag &&
    validatesRelease &&
    !usesSshKeyscan &&
    requiresKnownHosts &&
    workflowPassesExpectedVersion,
  [
    interpolatesInputsInRun ? `phát hiện nội suy trực tiếp \${{ inputs.* }} trong khối run:` : "",
    !passesInputTagViaEnv ? `thiếu env INPUT_TAG: \${{ inputs.release_tag }}` : "",
    !validatesInputTag ? "thiếu kiểm tra regex chặt cho INPUT_TAG" : "",
    !validatesRelease ? "thiếu kiểm tra regex chặt cho RELEASE trước khi SSH" : "",
    usesSshKeyscan ? "phát hiện dùng ssh-keyscan (nguy cơ MITM)" : "",
    !requiresKnownHosts ? "chưa kiểm tra fail-closed bắt buộc STAGING_SSH_KNOWN_HOSTS" : "",
    !workflowPassesExpectedVersion ? `chưa truyền EXPECTED_VERSION="\${RELEASE}" khi gọi healthcheck.sh` : "",
  ]
    .filter(Boolean)
    .join("; "),
);

for (const item of passed) {
  console.log(`✓ ${item}`);
}

if (failures.length > 0) {
  console.error("\nPhát hiện lỗi kiểm tra cấu hình hạ tầng:");
  for (const item of failures) {
    console.error(`✗ ${item}`);
  }
  process.exit(1);
}

console.log(`\n✓ check-infra-config: Tất cả ${passed.length} mục kiểm tra hạ tầng đều ĐẠT.`);
