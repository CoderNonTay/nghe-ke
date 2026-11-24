#!/usr/bin/env bash
set -euo pipefail

# Diễn tập khôi phục bản sao lưu mã hóa vào DB tạm ngheke_restore_check
# Tham chiếu: docs/15-ke-hoach-code-chi-tiet.md (S1-04) & docs/16-ke-hoach-golive-chi-tiet.md mục 3.6
#
# Cách dùng:
#   ./infra/scripts/restore.sh <tệp.dump.age> <đường-dẫn-khóa-bí-mật-age-tạm>
#
# CẢNH BÁO BẢO MẬT:
# - KHÔNG BAO GIỜ lưu khóa bí mật age (identity) vĩnh viễn trên VPS.
# - Chép khóa lên tạm để diễn tập trên staging, chạy xong PHẢI xóa ngay (shred -u / rm -f).
# - Script luôn tự xóa DB tạm ngheke_restore_check khi thoát (trap EXIT).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="${INFRA_DIR:-$(cd "$SCRIPT_DIR/.." && pwd)}"
DEPLOY_ENV="${DEPLOY_ENV:-staging}"
COMPOSE_FILE="${COMPOSE_FILE:-$INFRA_DIR/docker-compose.${DEPLOY_ENV}.yml}"
RESTORE_DB="${RESTORE_DB:-ngheke_restore_check}"

if [[ ! "$RESTORE_DB" =~ ^[a-zA-Z_][a-zA-Z0-9_]{1,62}$ ]]; then
  echo "[restore] LỖI: Tên RESTORE_DB không hợp lệ (${RESTORE_DB}); chỉ chấp nhận ^[a-zA-Z_][a-zA-Z0-9_]{1,62}$." >&2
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

ENV_FILE="${ENV_FILE:-$INFRA_DIR/.env.${DEPLOY_ENV}}"
if [[ -z "${POSTGRES_USER:-}" && -r "$ENV_FILE" ]]; then
  POSTGRES_USER="$(read_env_value "$ENV_FILE" "POSTGRES_USER")"
fi
MAIN_PG_DB="${POSTGRES_DB:-}"
if [[ -z "$MAIN_PG_DB" && -r "$ENV_FILE" ]]; then
  MAIN_PG_DB="$(read_env_value "$ENV_FILE" "POSTGRES_DB")"
fi
PG_USER="${POSTGRES_USER:-postgres}"

if [[ $# -ne 2 ]]; then
  echo "Cách dùng: $0 <backup.dump.age> <path-to-temp-age-identity>" >&2
  exit 2
fi

BACKUP_FILE="$1"
IDENTITY_FILE="$2"

if [[ ! -r "$BACKUP_FILE" ]]; then
  echo "[restore] LỖI: Không đọc được tệp sao lưu: $BACKUP_FILE" >&2
  exit 1
fi
if [[ ! -r "$IDENTITY_FILE" ]]; then
  echo "[restore] LỖI: Không đọc được tệp khóa giải mã age: $IDENTITY_FILE" >&2
  exit 1
fi
if [[ "$RESTORE_DB" == "ngheke" || "$RESTORE_DB" == "postgres" || "$RESTORE_DB" == "template0" || "$RESTORE_DB" == "template1" || ( -n "$MAIN_PG_DB" && "$RESTORE_DB" == "$MAIN_PG_DB" ) ]]; then
  echo "[restore] LỖI: Từ chối khôi phục diễn tập đè lên DB chính (${RESTORE_DB})." >&2
  exit 1
fi

echo "========================================================================"
echo "CẢNH BÁO: KHÔNG để khóa bí mật age vĩnh viễn trên VPS!"
echo "Sau khi script kết thúc, hãy xóa ngay tệp khóa tạm: ${IDENTITY_FILE}"
echo "========================================================================"

psql_exec() {
  local db="$1"
  shift
  docker compose -f "$COMPOSE_FILE" exec -T postgres \
    psql -U "$PG_USER" -d "$db" -v ON_ERROR_STOP=1 "$@"
}

cleanup() {
  echo "[restore] Đang dọn dẹp DB tạm ${RESTORE_DB}..."
  docker compose -f "$COMPOSE_FILE" exec -T postgres \
    psql -U "$PG_USER" -d postgres -v ON_ERROR_STOP=1 -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${RESTORE_DB}' AND pid <> pg_backend_pid();" \
    >/dev/null 2>&1 || true
  docker compose -f "$COMPOSE_FILE" exec -T postgres \
    psql -U "$PG_USER" -d postgres -v ON_ERROR_STOP=1 -c \
    "DROP DATABASE IF EXISTS ${RESTORE_DB};" \
    >/dev/null 2>&1 || true
  echo "[restore] Đã xóa DB tạm ${RESTORE_DB}. Nhớ xóa tệp khóa bí mật tạm (${IDENTITY_FILE}) ngay lập tức!"
}
trap cleanup EXIT

START_TS="$(date +%s)"
BACKUP_SIZE="$(stat -c %s "$BACKUP_FILE")"

echo "[restore] 1/4 Tạo DB tạm ${RESTORE_DB} và bật extension..."
psql_exec postgres -c "DROP DATABASE IF EXISTS ${RESTORE_DB};"
psql_exec postgres -c "CREATE DATABASE ${RESTORE_DB};"
psql_exec "$RESTORE_DB" -c "CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pg_stat_statements;"

echo "[restore] 2/4 Giải mã trực tiếp trên đường ống và nạp vào ${RESTORE_DB}..."
age -d -i "$IDENTITY_FILE" "$BACKUP_FILE" \
  | docker compose -f "$COMPOSE_FILE" exec -T postgres \
      pg_restore -U "$PG_USER" -d "$RESTORE_DB" --no-owner --exit-on-error

echo "[restore] 3/4 Chạy 3 câu kiểm tra toàn vẹn dữ liệu (docs/16 mục 3.6)..."

PROVINCE_COUNT="$(psql_exec "$RESTORE_DB" -tA -c "SELECT count(*) FROM provinces;")"
echo "  - provinces = ${PROVINCE_COUNT} (yêu cầu: 34)"
if [[ "$PROVINCE_COUNT" != "34" ]]; then
  echo "[restore] LỖI: Số tỉnh/thành không đúng 34 (nhận ${PROVINCE_COUNT})." >&2
  exit 1
fi

PUBLISHED_COUNT="$(psql_exec "$RESTORE_DB" -tA -c "SELECT count(*) FROM stories WHERE status = 'PUBLISHED';")"
echo "  - stories (PUBLISHED) = ${PUBLISHED_COUNT}"
if [[ -n "${EXPECTED_PUBLISHED_STORIES:-}" && "$PUBLISHED_COUNT" != "$EXPECTED_PUBLISHED_STORIES" ]]; then
  echo "[restore] LỖI: Số truyện PUBLISHED (${PUBLISHED_COUNT}) không khớp EXPECTED_PUBLISHED_STORIES (${EXPECTED_PUBLISHED_STORIES})." >&2
  exit 1
fi

WALLET_COUNT="$(psql_exec "$RESTORE_DB" -tA -c "SELECT count(*) FROM wallets;")"
if [[ "$WALLET_COUNT" -gt 0 ]]; then
  psql_exec "$RESTORE_DB" -c \
    "BEGIN; SELECT wallet_apply((SELECT user_id FROM wallets LIMIT 1), 'DOM_LUA', 1, 'ADMIN_ADJUST', 'TEST', 'x', 'restore-check'); ROLLBACK;"
  echo "  - wallet_apply(...): ĐẠT (đã ROLLBACK)"
else
  echo "  - Cảnh báo: bảng wallets chưa có dòng nào; kiểm tra hàm wallet_apply bằng dữ liệu giả trong giao dịch ROLLBACK..."
  psql_exec "$RESTORE_DB" <<'SQL'
BEGIN;
WITH u AS (
  INSERT INTO users (username, display_name, referral_code)
  VALUES ('restore_check_tmp', 'Restore Check', 'RSTCHK000001')
  RETURNING id
), w AS (
  INSERT INTO wallets (user_id, dom_lua_balance)
  SELECT id, 0 FROM u
  RETURNING user_id
)
SELECT wallet_apply((SELECT user_id FROM w), 'DOM_LUA', 1, 'ADMIN_ADJUST', 'TEST', 'x', 'restore-check');
ROLLBACK;
SQL
  echo "  - wallet_apply(...) (giao dịch giả lập): ĐẠT (đã ROLLBACK)"
fi

ELAPSED="$(( $(date +%s) - START_TS ))"
echo "[restore] 4/4 Diễn tập khôi phục ĐẠT (${ELAPSED}s, kích thước=${BACKUP_SIZE} bytes, provinces=${PROVINCE_COUNT}, published=${PUBLISHED_COUNT})."
echo "[restore] Ghi biên bản kết quả này vào docs/qa/khoi-phuc/$(date -u +%Y-%m-%d).md."
