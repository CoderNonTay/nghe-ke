#!/usr/bin/env bash
set -euo pipefail

# Sao lưu mã hóa hằng đêm (cron 02:30 giờ Việt Nam, trước PurgeJob 03:15)
# Tham chiếu: docs/16-ke-hoach-golive-chi-tiet.md mục 3.6
# - Mã hóa trực tiếp trên đường ống bằng khóa công khai age: bản rõ KHÔNG BAO GIỜ chạm đĩa.
# - Chỉ đẩy tới kho lưu trữ S3 nội địa Việt Nam (remote rclone: backup-vn), tách biệt theo DEPLOY_ENV.

umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="${INFRA_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
DEPLOY_ENV="${DEPLOY_ENV:-production}"

if [[ ! "$DEPLOY_ENV" =~ ^[a-z0-9][a-z0-9_-]{0,31}$ ]]; then
  echo "[backup] LỖI: DEPLOY_ENV không hợp lệ (${DEPLOY_ENV})." >&2
  exit 2
fi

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

if [[ -z "${ENV_FILE:-}" ]]; then
  if [[ -r "$INFRA_DIR/.env.postgres" ]]; then
    ENV_FILE="$INFRA_DIR/.env.postgres"
  else
    ENV_FILE="$INFRA_DIR/.env.${DEPLOY_ENV}"
  fi
fi
if [[ -z "${POSTGRES_USER:-}" && -r "$ENV_FILE" ]]; then
  POSTGRES_USER="$(read_env_value "$ENV_FILE" "POSTGRES_USER")"
fi
if [[ -z "${POSTGRES_DB:-}" && -r "$ENV_FILE" ]]; then
  POSTGRES_DB="$(read_env_value "$ENV_FILE" "POSTGRES_DB")"
fi

COMPOSE_FILE="${COMPOSE_FILE:-$INFRA_DIR/docker-compose.${DEPLOY_ENV}.yml}"
RECIPIENT_FILE="${RECIPIENT_FILE:-/etc/ngheke/backup-recipient.txt}"
BACKUP_TMP_DIR="${BACKUP_TMP_DIR:-/var/backups/ngheke}"
RCLONE_BASE_REMOTE="${RCLONE_BASE_REMOTE:-backup-vn:ngheke-backups/${DEPLOY_ENV}}"
RCLONE_BASE_REMOTE="${RCLONE_BASE_REMOTE%/}"
RCLONE_DAILY_REMOTE="${RCLONE_DAILY_REMOTE:-${RCLONE_BASE_REMOTE}/daily/}"
RCLONE_MANUAL_REMOTE="${RCLONE_MANUAL_REMOTE:-${RCLONE_BASE_REMOTE}/manual/}"
STATUS_FILE="${STATUS_FILE:-/var/lib/ngheke/backup-status/last_success}"
MIN_BACKUP_BYTES="${MIN_BACKUP_BYTES:-50000}"
PG_USER="${POSTGRES_USER:-postgres}"
PG_DB="${POSTGRES_DB:-ngheke}"

LABEL=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --label)
      LABEL="${2:-}"
      if [[ -z "$LABEL" ]]; then
        echo "[backup] LỖI: --label cần một giá trị." >&2
        exit 2
      fi
      shift 2
      ;;
    *)
      echo "[backup] LỖI: Tham số không hợp lệ: $1" >&2
      exit 2
      ;;
  esac
done

if [[ ! -r "$RECIPIENT_FILE" ]]; then
  echo "[backup] LỖI: Không đọc được tệp khóa công khai age tại ${RECIPIENT_FILE}." >&2
  exit 1
fi

RECIPIENT="$(tr -d '[:space:]' < "$RECIPIENT_FILE")"
if [[ -z "$RECIPIENT" ]]; then
  echo "[backup] LỖI: Tệp khóa công khai age rỗng (${RECIPIENT_FILE})." >&2
  exit 1
fi

mkdir -p "$BACKUP_TMP_DIR"
STAMP="$(date -u +%Y-%m-%dT%H%MZ)"
if [[ -n "$LABEL" ]]; then
  SAFE_LABEL="$(printf '%s' "$LABEL" | tr -c 'A-Za-z0-9._-' '-')"
  OUT="${BACKUP_TMP_DIR}/ngheke_${STAMP}_${SAFE_LABEL}.dump.age"
  TARGET_REMOTE="$RCLONE_MANUAL_REMOTE"
else
  OUT="${BACKUP_TMP_DIR}/ngheke_${STAMP}.dump.age"
  TARGET_REMOTE="$RCLONE_DAILY_REMOTE"
fi

cleanup() {
  rm -f "${OUT:-}"
}
trap cleanup EXIT

echo "[backup] Bắt đầu sao lưu mã hóa DB=${PG_DB} (${DEPLOY_ENV})..."

# Mã hóa ngay trên đường ống: bản rõ không bao giờ nằm trên đĩa
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$PG_USER" -Fc "$PG_DB" \
  | age -r "$RECIPIENT" > "$OUT"

FILE_SIZE="$(stat -c %s "$OUT")"
if [[ "$FILE_SIZE" -lt "$MIN_BACKUP_BYTES" ]]; then
  echo "[backup] LỖI: Bản sao lưu quá nhỏ (${FILE_SIZE} bytes < ngưỡng ${MIN_BACKUP_BYTES} bytes)." >&2
  exit 1
fi

# Đẩy sang kho S3 của nhà cung cấp trong nước (remote backup-vn đã cấu hình sẵn trong rclone)
rclone copy "$OUT" "$TARGET_REMOTE"

if [[ -z "$LABEL" ]]; then
  # Giữ 7 bản ngày, 4 bản tuần (chủ nhật), 6 bản tháng (ngày 1)
  DEPLOY_ENV="$DEPLOY_ENV" RCLONE_BASE_REMOTE="$RCLONE_BASE_REMOTE" "$SCRIPT_DIR/rotate-backups.sh"
fi

rm -f "$OUT"

mkdir -p "$(dirname "$STATUS_FILE")"
TMP_STATUS="${STATUS_FILE}.tmp.$$"
date -u +%s > "$TMP_STATUS"
mv -f "$TMP_STATUS" "$STATUS_FILE"

echo "[backup] Hoàn tất sao lưu mã hóa (${FILE_SIZE} bytes) -> ${TARGET_REMOTE}"
