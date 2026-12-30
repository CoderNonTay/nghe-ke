#!/usr/bin/env bash
set -euo pipefail

# Xoay vòng bản sao lưu mã hóa trên kho S3 nội địa Việt Nam qua rclone (tách riêng theo DEPLOY_ENV)
# Chính sách lưu giữ (docs/16 mục 3.6):
#   - 7 bản hằng ngày  (daily/)
#   - 4 bản hằng tuần  (weekly/ — sao chép vào Chủ nhật)
#   - 6 bản hằng tháng (monthly/ — sao chép vào ngày 1 hằng tháng)

DEPLOY_ENV="${DEPLOY_ENV:-production}"
if [[ ! "$DEPLOY_ENV" =~ ^[a-z0-9][a-z0-9_-]{0,31}$ ]]; then
  echo "[rotate] LỖI: DEPLOY_ENV không hợp lệ (${DEPLOY_ENV})." >&2
  exit 2
fi

RCLONE_BASE_REMOTE="${RCLONE_BASE_REMOTE:-${RCLONE_BASE:-backup-vn:ngheke-backups/${DEPLOY_ENV}}}"
RCLONE_BASE_REMOTE="${RCLONE_BASE_REMOTE%/}"
KEEP_DAILY="${KEEP_DAILY:-7}"
KEEP_WEEKLY="${KEEP_WEEKLY:-4}"
KEEP_MONTHLY="${KEEP_MONTHLY:-6}"

prune_keep_latest() {
  local remote_dir="$1"
  local keep_count="$2"
  local files total delete_count idx

  mapfile -t files < <(
    rclone lsf --files-only --include "*.dump.age" "$remote_dir" 2>/dev/null | sort
  )

  total="${#files[@]}"
  if (( total <= keep_count )); then
    return 0
  fi

  delete_count=$(( total - keep_count ))
  for (( idx = 0; idx < delete_count; idx++ )); do
    echo "[rotate] Xóa bản sao lưu cũ: ${remote_dir}/${files[$idx]}"
    rclone deletefile "${remote_dir}/${files[$idx]}"
  done
}

LATEST_DAILY="$(
  rclone lsf --files-only --include "*.dump.age" "${RCLONE_BASE_REMOTE}/daily/" 2>/dev/null \
    | sort | tail -n 1 || true
)"

DAY_OF_WEEK="$(TZ=Asia/Ho_Chi_Minh date +%u)"   # 7 = Chủ nhật (giờ Việt Nam)
DAY_OF_MONTH="$(TZ=Asia/Ho_Chi_Minh date +%d)"  # 01 = Ngày 1 đầu tháng (giờ Việt Nam)

if [[ -n "$LATEST_DAILY" ]]; then
  if [[ "$DAY_OF_WEEK" == "7" ]]; then
    echo "[rotate] Chủ nhật: lưu bản tuần ${LATEST_DAILY}"
    rclone copyto "${RCLONE_BASE_REMOTE}/daily/${LATEST_DAILY}" "${RCLONE_BASE_REMOTE}/weekly/${LATEST_DAILY}"
  fi

  if [[ "$DAY_OF_MONTH" == "01" ]]; then
    echo "[rotate] Ngày 1: lưu bản tháng ${LATEST_DAILY}"
    rclone copyto "${RCLONE_BASE_REMOTE}/daily/${LATEST_DAILY}" "${RCLONE_BASE_REMOTE}/monthly/${LATEST_DAILY}"
  fi
fi

prune_keep_latest "${RCLONE_BASE_REMOTE}/daily" "$KEEP_DAILY"
prune_keep_latest "${RCLONE_BASE_REMOTE}/weekly" "$KEEP_WEEKLY"
prune_keep_latest "${RCLONE_BASE_REMOTE}/monthly" "$KEEP_MONTHLY"

echo "[rotate] Hoàn tất xoay vòng ${DEPLOY_ENV} (giữ ${KEEP_DAILY} ngày / ${KEEP_WEEKLY} tuần / ${KEEP_MONTHLY} tháng)."
