#!/usr/bin/env bash
set -euo pipefail

# Kiểm tra sức khỏe API sau triển khai (có thử lại)
# Tham chiếu: docs/15-ke-hoach-code-chi-tiet.md (S1-04) & docs/16-ke-hoach-golive-chi-tiet.md (mục 3.8, 8.3)
#
# Cách dùng:
#   HEALTH_URL=https://api.staging.ngheke.vn/api/v1/health ./infra/scripts/healthcheck.sh
#   ./infra/scripts/healthcheck.sh https://api.ngheke.vn/api/v1/health [EXPECTED_VERSION]

HEALTH_URL="${1:-${HEALTH_URL:-}}"
EXPECTED_VERSION="${2:-${EXPECTED_VERSION:-}}"
MAX_RETRIES="${HEALTH_MAX_RETRIES:-15}"
RETRY_INTERVAL="${HEALTH_RETRY_INTERVAL:-3}"
CURL_TIMEOUT="${HEALTH_TIMEOUT:-5}"
REQUIRE_VERSION_MATCH="${REQUIRE_VERSION_MATCH:-false}"

if [[ -z "$HEALTH_URL" ]]; then
  echo "[healthcheck] LỖI: Thiếu biến HEALTH_URL hoặc tham số URL." >&2
  exit 2
fi

verify_payload() {
  local body="$1"
  local expected_ver="$2"
  local require_ver="$3"

  if command -v node >/dev/null 2>&1; then
    node -e '
      const raw = process.argv[1];
      const expectedVersion = process.argv[2];
      const requireVersion = process.argv[3] === "true";
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        process.exit(1);
      }
      if (data?.status !== "ok") process.exit(1);
      if (expectedVersion) {
        if (typeof data.version === "string" && data.version.length > 0) {
          if (data.version !== expectedVersion) process.exit(2);
        } else if (requireVersion) {
          process.exit(2);
        }
      }
    ' "$body" "$expected_ver" "$require_ver"
    return $?
  fi

  if command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
try:
    data = json.loads(sys.argv[1])
except Exception:
    sys.exit(1)
if data.get("status") != "ok":
    sys.exit(1)
expected = sys.argv[2]
require_ver = sys.argv[3] == "true"
if expected:
    ver = data.get("version")
    if isinstance(ver, str) and ver:
        if ver != expected:
            sys.exit(2)
    elif require_ver:
        sys.exit(2)
' "$body" "$expected_ver" "$require_ver"
    return $?
  fi

  # Dự phòng khi máy không có node/python3
  printf '%s' "$body" | grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'
}

last_http="000"
for ((attempt = 1; attempt <= MAX_RETRIES; attempt++)); do
  response="$(curl -sS --max-time "$CURL_TIMEOUT" -w "\n%{http_code}" "$HEALTH_URL" 2>/dev/null || true)"
  http_code="$(printf '%s' "$response" | tail -n 1)"
  body="$(printf '%s' "$response" | sed '$d')"
  last_http="${http_code:-000}"

  if [[ "$http_code" == "200" ]]; then
    if verify_payload "$body" "$EXPECTED_VERSION" "$REQUIRE_VERSION_MATCH"; then
      echo "[healthcheck] ĐẠT (${HEALTH_URL}, HTTP 200, status=ok, lần thử ${attempt}/${MAX_RETRIES})."
      exit 0
    fi
  fi

  echo "[healthcheck] Chưa sẵn sàng (lần ${attempt}/${MAX_RETRIES}, HTTP ${last_http}); thử lại sau ${RETRY_INTERVAL}s..." >&2
  if (( attempt < MAX_RETRIES )); then
    sleep "$RETRY_INTERVAL"
  fi
done

echo "[healthcheck] THẤT BẠI sau ${MAX_RETRIES} lần thử tại ${HEALTH_URL} (HTTP cuối: ${last_http})." >&2
exit 1
