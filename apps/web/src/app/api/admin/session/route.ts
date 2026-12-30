import {
  ADMIN_ACCESS_TOKEN_MAX_AGE_SEC,
  ADMIN_SESSION_MAX_AGE_SEC,
  buildAdminCookies,
  buildClearedAdminAuthCookies,
  buildClearedLegacyTotpCookies,
  SAFE_TOKEN_PATTERN,
  verifyAdminCsrfRequest,
} from "../../../../lib/admin-security";
import {
  ADMIN_REFRESH_COOKIE,
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  buildAdminAuthHeaders,
  getApiBaseUrl,
  isProductionEnv,
} from "../../../../lib/public-api";

export const dynamic = "force-dynamic";

const FETCH_TIMEOUT_MS = 5000;
const SIX_DIGIT_TOTP_PATTERN = /^\d{6}$/;

function jsonWithCookies(
  body: unknown,
  status: number,
  setCookies: readonly string[] = [],
): Response {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  });
  for (const cookie of setCookies) {
    headers.append("Set-Cookie", cookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

interface AdminSessionPostBody {
  accessToken?: unknown;
  token?: unknown;
  refreshToken?: unknown;
  refresh_token?: unknown;
  totpCode?: unknown;
  totp?: unknown;
  adminSession?: unknown;
  session?: unknown;
}

interface AdminTotpSessionExchangeResponse {
  admin_session?: unknown;
  expires_in_sec?: unknown;
}

/**
 * Thiết lập phiên quản trị Web Admin bằng HttpOnly cookie scoped `/admin` & `/api/admin` (TECH-P0-15).
 * - Bảo vệ CSRF bắt buộc bằng `Origin`/`Host` + `Sec-Fetch-Site` (giữ `SameSite=Lax`).
 * - `ngheke_admin_token` giữ đúng TTL 15 phút (`Max-Age=900`), `ngheke_admin_session` & `ngheke_admin_refresh` giữ tối đa 8 giờ.
 * - Luôn xóa legacy cookie `ngheke_admin_totp` nếu còn tồn dư trên trình duyệt.
 */
export async function POST(request: Request): Promise<Response> {
  const csrf = verifyAdminCsrfRequest(request);
  if (!csrf.ok) {
    return jsonWithCookies({ error: { code: "FORBIDDEN", message: csrf.reason } }, 403);
  }

  let body: AdminSessionPostBody;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonWithCookies(
        { error: { code: "VALIDATION_FAILED", message: "Dữ liệu đăng nhập quản trị không hợp lệ." } },
        400,
      );
    }
    body = parsed as AdminSessionPostBody;
  } catch {
    return jsonWithCookies(
      { error: { code: "VALIDATION_FAILED", message: "Thân yêu cầu JSON không hợp lệ." } },
      400,
    );
  }

  const rawToken = body.accessToken ?? body.token;
  const rawRefresh = body.refreshToken ?? body.refresh_token;
  const rawTotp = body.totpCode ?? body.totp;
  const rawSession = body.adminSession ?? body.session;

  const token = typeof rawToken === "string" ? rawToken.trim() : "";
  const refreshToken = typeof rawRefresh === "string" ? rawRefresh.trim() : "";
  const totp = typeof rawTotp === "string" ? rawTotp.trim() : "";
  const session = typeof rawSession === "string" ? rawSession.trim() : "";

  if (!token || !SAFE_TOKEN_PATTERN.test(token)) {
    return jsonWithCookies(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Access token quản trị không hợp lệ hoặc chứa ký tự không được phép.",
        },
      },
      400,
    );
  }

  if (refreshToken && !SAFE_TOKEN_PATTERN.test(refreshToken)) {
    return jsonWithCookies(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Refresh token quản trị không hợp lệ hoặc chứa ký tự không được phép.",
        },
      },
      400,
    );
  }

  if (totp && !SIX_DIGIT_TOTP_PATTERN.test(totp)) {
    return jsonWithCookies(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Mã xác thực hai lớp (TOTP) phải gồm đúng 6 chữ số.",
        },
      },
      400,
    );
  }

  if (session && !SAFE_TOKEN_PATTERN.test(session)) {
    return jsonWithCookies(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Mã phiên quản trị (x-admin-session) không hợp lệ.",
        },
      },
      400,
    );
  }

  const secure = isProductionEnv();
  const apiBase = getApiBaseUrl();

  if (secure && !apiBase) {
    return jsonWithCookies(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Thiếu cấu hình API_INTERNAL_BASE_URL trên môi trường production.",
        },
      },
      503,
    );
  }

  let resolvedSession = session;
  let resolvedSessionMaxAgeSec = ADMIN_SESSION_MAX_AGE_SEC;

  if (!session && totp) {
    if (!apiBase) {
      return jsonWithCookies(
        {
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: "Chưa cấu hình API_INTERNAL_BASE_URL để đổi mã TOTP sang phiên quản trị 8 giờ.",
          },
        },
        503,
      );
    }

    try {
      const exchangeRes = await fetch(`${apiBase}/admin/totp/session`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: totp }),
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!exchangeRes.ok) {
        const status =
          exchangeRes.status === 401
            ? 401
            : exchangeRes.status === 403
              ? 403
              : exchangeRes.status === 400
                ? 400
                : 502;
        const code =
          status === 401
            ? "UNAUTHENTICATED"
            : status === 403
              ? "FORBIDDEN"
              : status === 400
                ? "VALIDATION_FAILED"
                : "UPSTREAM_UNAVAILABLE";
        const message =
          status === 401
            ? "Access token quản trị không hợp lệ hoặc đã hết hạn."
            : status === 403
              ? "Tài khoản không đủ quyền quản trị hoặc mã 2FA TOTP không đúng / đã được sử dụng."
              : status === 400
                ? "Mã xác thực hai lớp (TOTP) không hợp lệ."
                : `Không thể đổi mã TOTP sang phiên quản trị (HTTP ${exchangeRes.status}).`;
        return jsonWithCookies({ error: { code, message } }, status);
      }

      const exchanged = (await exchangeRes.json().catch(() => null)) as
        | AdminTotpSessionExchangeResponse
        | null;
      const exchangedSession =
        typeof exchanged?.admin_session === "string" ? exchanged.admin_session.trim() : "";

      if (!exchangedSession || !SAFE_TOKEN_PATTERN.test(exchangedSession)) {
        return jsonWithCookies(
          {
            error: {
              code: "UPSTREAM_INVALID_RESPONSE",
              message: "API không trả về mã phiên quản trị (admin_session) hợp lệ.",
            },
          },
          502,
        );
      }

      resolvedSession = exchangedSession;
      if (
        typeof exchanged?.expires_in_sec === "number" &&
        Number.isFinite(exchanged.expires_in_sec) &&
        exchanged.expires_in_sec > 0
      ) {
        resolvedSessionMaxAgeSec = Math.min(
          ADMIN_SESSION_MAX_AGE_SEC,
          Math.floor(exchanged.expires_in_sec),
        );
      }
    } catch {
      return jsonWithCookies(
        {
          error: {
            code: "UPSTREAM_UNAVAILABLE",
            message: "Không kết nối được tới API nội bộ để đổi mã TOTP sang phiên quản trị.",
          },
        },
        502,
      );
    }
  } else if (apiBase) {
    try {
      const verifyRes = await fetch(`${apiBase}/admin/metrics`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...buildAdminAuthHeaders({ token, session: session || undefined }),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!verifyRes.ok) {
        const status = verifyRes.status === 401 ? 401 : verifyRes.status === 403 ? 403 : 502;
        const message =
          verifyRes.status === 401
            ? "Access token quản trị không hợp lệ hoặc đã hết hạn."
            : verifyRes.status === 403
              ? "Tài khoản không đủ quyền quản trị hoặc mã phiên x-admin-session không đúng / đã hết hạn."
              : `Không thể xác thực với API quản trị (HTTP ${verifyRes.status}).`;
        return jsonWithCookies(
          {
            error: {
              code:
                status === 401
                  ? "UNAUTHENTICATED"
                  : status === 403
                    ? "FORBIDDEN"
                    : "UPSTREAM_UNAVAILABLE",
              message,
            },
          },
          status,
        );
      }
    } catch {
      return jsonWithCookies(
        {
          error: {
            code: "UPSTREAM_UNAVAILABLE",
            message: "Không kết nối được tới API nội bộ để xác thực phiên quản trị.",
          },
        },
        502,
      );
    }
  }

  const accessTokenMaxAgeSec = Math.min(ADMIN_ACCESS_TOKEN_MAX_AGE_SEC, resolvedSessionMaxAgeSec);
  const cookiesToSet: string[] = [
    ...buildAdminCookies(ADMIN_TOKEN_COOKIE, token, accessTokenMaxAgeSec, secure),
    ...(refreshToken
      ? buildAdminCookies(ADMIN_REFRESH_COOKIE, refreshToken, resolvedSessionMaxAgeSec, secure)
      : buildAdminCookies(ADMIN_REFRESH_COOKIE, "", 0, secure)),
    ...(resolvedSession
      ? buildAdminCookies(ADMIN_SESSION_COOKIE, resolvedSession, resolvedSessionMaxAgeSec, secure)
      : buildAdminCookies(ADMIN_SESSION_COOKIE, "", 0, secure)),
    // Luôn xóa cookie TOTP cũ nếu có — tuyệt đối không lưu mã TOTP 6 số vào cookie.
    ...buildClearedLegacyTotpCookies(secure),
  ];

  return jsonWithCookies({ ok: true, expires_in_sec: resolvedSessionMaxAgeSec }, 200, cookiesToSet);
}

/** Xóa toàn bộ HttpOnly cookie phiên quản trị (đăng xuất). */
export async function DELETE(request: Request): Promise<Response> {
  const csrf = verifyAdminCsrfRequest(request);
  if (!csrf.ok) {
    return jsonWithCookies({ error: { code: "FORBIDDEN", message: csrf.reason } }, 403);
  }

  const secure = isProductionEnv();
  return jsonWithCookies({ ok: true }, 200, buildClearedAdminAuthCookies(secure));
}
