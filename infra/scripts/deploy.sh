#!/usr/bin/env bash
set -euo pipefail

# Triển khai & quay lui tự động cho Staging / Production trên VPS Việt Nam
# Tham chiếu: docs/15-ke-hoach-code-chi-tiet.md (S1-04) & docs/16-ke-hoach-golive-chi-tiet.md (mục 8–9)
#
# Cách dùng:
#   ./infra/scripts/deploy.sh <RELEASE> [--skip-backup]
#   ./infra/scripts/deploy.sh --rollback [<PREVIOUS_RELEASE>]
#
# Biến môi trường tùy chọn:
#   DEPLOY_ENV=production|staging   (mặc định: production)
#   COMPOSE_FILE=...                (mặc định: <infra>/docker-compose.<DEPLOY_ENV>.yml)
#   HEALTH_URL=...                  (mặc định theo DEPLOY_ENV)
#   STATE_DIR=...                   (mặc định: /var/lib/ngheke/deploy)
#   PREVIOUS_RELEASE=...            (tự dò từ tệp trạng thái hoặc container đang chạy nếu để trống)
#   PRE_MIGRATE_BACKUP=true|false   (mặc định: true ở production, false ở staging)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="${INFRA_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
DEPLOY_ENV="${DEPLOY_ENV:-production}"
COMPOSE_FILE="${COMPOSE_FILE:-$INFRA_DIR/docker-compose.${DEPLOY_ENV}.yml}"
STATE_DIR="${STATE_DIR:-/var/lib/ngheke/deploy}"
CURRENT_STATE_FILE="${STATE_DIR}/${DEPLOY_ENV}.current"
PREVIOUS_STATE_FILE="${STATE_DIR}/${DEPLOY_ENV}.previous"

if [[ -z "${HEALTH_URL:-}" ]]; then
  if [[ "$DEPLOY_ENV" == "staging" ]]; then
    HEALTH_URL="https://api.staging.ngheke.vn/api/v1/health"
  else
    HEALTH_URL="https://api.ngheke.vn/api/v1/health"
  fi
fi

usage() {
  cat <<'EOF' >&2
Cách dùng:
  deploy.sh <RELEASE> [--skip-backup]
  deploy.sh --rollback [<TARGET_RELEASE>]
EOF
  exit 2
}

read_env_value() {
  local file="$1"
  local key="$2"
  local pattern="^[[:space:]]*(export[[:space:]]+)?${key}[[:space:]]*=(.*)$"
  local line val=""
  [[ -r "$file" ]] || return 0

  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^[[:space:]]*(#|$) ]] && continue
    if [[ "$line" =~ $pattern ]]; then
      val="${BASH_REMATCH[2]}"
      val="${val#"${val%%[![:space:]]*}"}"
      val="${val%"${val##*[![:space:]]}"}"
      if [[ "$val" == \"*\" && ${#val} -ge 2 ]]; then
        val="${val:1:${#val}-2}"
      elif [[ "$val" == \'*\' && ${#val} -ge 2 ]]; then
        val="${val:1:${#val}-2}"
      fi
    fi
  done < "$file"

  printf '%s' "$val"
}

if [[ -z "${POSTGRES_ENV_FILE:-}" ]]; then
  if [[ -r "$INFRA_DIR/.env.postgres" ]]; then
    POSTGRES_ENV_FILE="$INFRA_DIR/.env.postgres"
  else
    POSTGRES_ENV_FILE="$INFRA_DIR/.env.${DEPLOY_ENV}"
  fi
fi
if [[ -z "${POSTGRES_USER:-}" && -r "$POSTGRES_ENV_FILE" ]]; then
  POSTGRES_USER="$(read_env_value "$POSTGRES_ENV_FILE" "POSTGRES_USER")"
fi
if [[ -z "${POSTGRES_DB:-}" && -r "$POSTGRES_ENV_FILE" ]]; then
  POSTGRES_DB="$(read_env_value "$POSTGRES_ENV_FILE" "POSTGRES_DB")"
fi
if [[ -z "${MIGRATION_DATABASE_URL:-}" && -r "$INFRA_DIR/.env.migrate" ]]; then
  MIGRATION_DATABASE_URL="$(read_env_value "$INFRA_DIR/.env.migrate" "MIGRATION_DATABASE_URL")"
fi

detect_running_release() {
  local image_ref
  image_ref="$(docker compose -f "$COMPOSE_FILE" images -q api 2>/dev/null | head -n 1 || true)"
  if [[ -n "$image_ref" ]]; then
    docker inspect --format '{{index .RepoTags 0}}' "$image_ref" 2>/dev/null \
      | awk -F: 'NF > 1 { print $NF }' || true
  fi
}

record_state() {
  local new_release="$1"
  local prev_release="${2:-}"
  if mkdir -p "$STATE_DIR" 2>/dev/null; then
    if [[ -n "$prev_release" && "$prev_release" != "$new_release" ]]; then
      printf '%s\n' "$prev_release" > "$PREVIOUS_STATE_FILE"
    fi
    printf '%s\n' "$new_release" > "$CURRENT_STATE_FILE"
  fi
}

wait_postgres_healthy() {
  local max_wait=30
  local i
  for ((i = 1; i <= max_wait; i++)); do
    if docker compose -f "$COMPOSE_FILE" exec -T postgres pg_isready -U "${POSTGRES_USER:-postgres}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "[deploy] LỖI: PostgreSQL không sẵn sàng sau $((max_wait * 2)) giây." >&2
  return 1
}

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "[deploy] LỖI: Không tìm thấy tệp compose: $COMPOSE_FILE" >&2
  exit 1
fi

MODE="deploy"
SKIP_BACKUP="false"
RELEASE_ARG=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --rollback)
      MODE="rollback"
      shift
      ;;
    --skip-backup)
      SKIP_BACKUP="true"
      shift
      ;;
    -h|--help)
      usage
      ;;
    -*)
      echo "[deploy] LỖI: Tùy chọn không hợp lệ: $1" >&2
      usage
      ;;
    *)
      if [[ -z "$RELEASE_ARG" ]]; then
        RELEASE_ARG="$1"
      else
        usage
      fi
      shift
      ;;
  esac
done

if [[ "$MODE" == "rollback" ]]; then
  TARGET_RELEASE="${RELEASE_ARG:-${PREVIOUS_RELEASE:-}}"
  if [[ -z "$TARGET_RELEASE" && -f "$PREVIOUS_STATE_FILE" ]]; then
    TARGET_RELEASE="$(tr -d '[:space:]' < "$PREVIOUS_STATE_FILE")"
  fi
  if [[ -z "$TARGET_RELEASE" ]]; then
    echo "[deploy] LỖI: Không xác định được phiên bản cần quay lui. Truyền rõ <TARGET_RELEASE>." >&2
    exit 1
  fi

  echo "[deploy] Quay lui môi trường=${DEPLOY_ENV} về RELEASE=${TARGET_RELEASE} (KHÔNG chạy migration ngược)."
  export RELEASE="$TARGET_RELEASE"
  docker compose -f "$COMPOSE_FILE" pull api web
  docker compose -f "$COMPOSE_FILE" up -d --no-deps api web
  docker compose -f "$COMPOSE_FILE" up -d caddy

  HEALTH_URL="$HEALTH_URL" EXPECTED_VERSION="${TARGET_RELEASE}" "$SCRIPT_DIR/healthcheck.sh"
  record_state "$TARGET_RELEASE" ""
  echo "[deploy] Quay lui thành công về RELEASE=${TARGET_RELEASE}."
  exit 0
fi

RELEASE="${RELEASE_ARG:-${RELEASE:-}}"
if [[ -z "$RELEASE" ]]; then
  usage
fi
if [[ ! "$RELEASE" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$ ]]; then
  echo "[deploy] LỖI: RELEASE không hợp lệ (${RELEASE}); chỉ chấp nhận ^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$." >&2
  exit 2
fi

PREVIOUS_RELEASE="${PREVIOUS_RELEASE:-}"
if [[ -z "$PREVIOUS_RELEASE" && -f "$CURRENT_STATE_FILE" ]]; then
  PREVIOUS_RELEASE="$(tr -d '[:space:]' < "$CURRENT_STATE_FILE")"
fi
if [[ -z "$PREVIOUS_RELEASE" ]]; then
  PREVIOUS_RELEASE="$(detect_running_release)"
fi

export RELEASE

echo "[deploy] Bắt đầu triển khai môi trường=${DEPLOY_ENV} RELEASE=${RELEASE} (trước đó: ${PREVIOUS_RELEASE:-<chưa có>})."

echo "[deploy] 1/5 Kéo image api và web cho RELEASE=${RELEASE}..."
docker compose -f "$COMPOSE_FILE" pull api web

echo "[deploy] 2/5 Bảo đảm PostgreSQL đang chạy và sẵn sàng..."
docker compose -f "$COMPOSE_FILE" up -d postgres
wait_postgres_healthy

PRE_MIGRATE_BACKUP="${PRE_MIGRATE_BACKUP:-$([[ "$DEPLOY_ENV" == "production" ]] && echo "true" || echo "false")}"
RECIPIENT_FILE="${RECIPIENT_FILE:-/etc/ngheke/backup-recipient.txt}"
if [[ "$PRE_MIGRATE_BACKUP" == "true" && "$SKIP_BACKUP" != "true" ]]; then
  if [[ ! -r "$RECIPIENT_FILE" ]]; then
    if [[ "$DEPLOY_ENV" == "production" ]]; then
      echo "[deploy] LỖI: Thiếu khóa sao lưu ${RECIPIENT_FILE} ở production (fail-closed trước migration)." >&2
      exit 1
    fi
    echo "[deploy] CẢNH BÁO: Bỏ qua sao lưu trước migration ở ${DEPLOY_ENV} vì chưa có ${RECIPIENT_FILE}." >&2
  else
    echo "[deploy] 2b/5 Chụp sao lưu mã hóa nhanh trước khi chạy migration..."
    DEPLOY_ENV="$DEPLOY_ENV" COMPOSE_FILE="$COMPOSE_FILE" RECIPIENT_FILE="$RECIPIENT_FILE" \
      "$SCRIPT_DIR/backup.sh" --label "pre-deploy-${RELEASE}"
  fi
fi

echo "[deploy] 3/5 Chạy migration DB qua container api (dừng trước khi restart nếu lỗi)..."
if [[ -n "${MIGRATION_DATABASE_URL:-}" ]]; then
  docker compose -f "$COMPOSE_FILE" run --rm --no-deps \
    -e MIGRATION_DATABASE_URL="$MIGRATION_DATABASE_URL" api \
    sh -c 'DATABASE_URL="${MIGRATION_DATABASE_URL:-$DATABASE_URL}" node /app/packages/db/dist/cli/migrate.js'
else
  docker compose -f "$COMPOSE_FILE" run --rm --no-deps api \
    sh -c 'DATABASE_URL="${MIGRATION_DATABASE_URL:-$DATABASE_URL}" node /app/packages/db/dist/cli/migrate.js'
fi

echo "[deploy] 4/5 Khởi động lại api và web với RELEASE=${RELEASE}..."
docker compose -f "$COMPOSE_FILE" up -d --no-deps api web
docker compose -f "$COMPOSE_FILE" up -d caddy

echo "[deploy] 5/5 Kiểm tra sức khỏe tại ${HEALTH_URL} (EXPECTED_VERSION=${RELEASE})..."
if HEALTH_URL="$HEALTH_URL" EXPECTED_VERSION="${RELEASE}" "$SCRIPT_DIR/healthcheck.sh"; then
  record_state "$RELEASE" "$PREVIOUS_RELEASE"
  echo "[deploy] Triển khai thành công RELEASE=${RELEASE} (${DEPLOY_ENV})."
  exit 0
fi

echo "[deploy] CẢNH BÁO: Healthcheck thất bại cho RELEASE=${RELEASE}!" >&2
if [[ -n "$PREVIOUS_RELEASE" && "$PREVIOUS_RELEASE" != "$RELEASE" ]]; then
  echo "[deploy] Tự động quay lui về PREVIOUS_RELEASE=${PREVIOUS_RELEASE}..." >&2
  RELEASE="$PREVIOUS_RELEASE" docker compose -f "$COMPOSE_FILE" up -d --no-deps api web
  RELEASE="$PREVIOUS_RELEASE" docker compose -f "$COMPOSE_FILE" up -d caddy
  if HEALTH_URL="$HEALTH_URL" EXPECTED_VERSION="${PREVIOUS_RELEASE}" "$SCRIPT_DIR/healthcheck.sh"; then
    echo "[deploy] Đã quay lui an toàn về PREVIOUS_RELEASE=${PREVIOUS_RELEASE}." >&2
  else
    echo "[deploy] KHẨN CẤP: Healthcheck vẫn thất bại sau khi quay lui về ${PREVIOUS_RELEASE}!" >&2
  fi
else
  echo "[deploy] Không có PREVIOUS_RELEASE hợp lệ để tự động quay lui; cần kiểm tra thủ công ngay." >&2
fi
exit 1
