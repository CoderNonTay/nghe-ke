import { type NextRequest, NextResponse } from "next/server";
import {
  buildClearedAdminAuthCookies,
  buildRotatedAdminTokenCookies,
  isJwtExpiringSoon,
  replaceCookiesInHeader,
  rotateAdminRefreshTokenSingleFlight,
  verifyAdminCsrfRequest,
} from "./lib/admin-security";
import {
  ADMIN_REFRESH_COOKIE,
  ADMIN_TOKEN_COOKIE,
  getApiBaseUrl,
  isProductionEnv,
} from "./lib/public-api";

function applyAdminSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function appendSetCookies(response: NextResponse, cookies: readonly string[]): NextResponse {
  for (const cookie of cookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

function isAdminAuthRequired(): boolean {
  return process.env.NODE_ENV === "production" || process.env.ADMIN_WEB_AUTH_REQUIRED === "true";
}

function redirectToAdminLogin(
  request: NextRequest,
  pathname: string,
  search: string,
  clearCookies: boolean,
): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/admin/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  const response = NextResponse.redirect(loginUrl, 307);
  if (clearCookies) {
    appendSetCookies(response, buildClearedAdminAuthCookies(isProductionEnv()));
  }
  return applyAdminSecurityHeaders(response);
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  // 1. Bắt buộc kiểm tra Origin/Host + Sec-Fetch-Site cho mọi yêu cầu ghi (POST/PATCH/DELETE)
  // trên cả `/admin/*` và `/api/admin/*` trong khi giữ `SameSite=Lax` (TECH-P0-15).
  const csrfCheck = verifyAdminCsrfRequest(request);
  if (!csrfCheck.ok) {
    return applyAdminSecurityHeaders(
      NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: csrfCheck.reason,
          },
        },
        { status: 403 },
      ),
    );
  }

  // Các Route Handler `/api/admin/*` tự trả JSON 401/403 (không redirect HTML về /admin/login).
  if (pathname.startsWith("/api/admin")) {
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  const adminToken = request.cookies.get(ADMIN_TOKEN_COOKIE)?.value?.trim() ?? "";
  const adminRefresh = request.cookies.get(ADMIN_REFRESH_COOKIE)?.value?.trim() ?? "";
  const tokenNeedsRefresh = !adminToken || isJwtExpiringSoon(adminToken);

  // 2. Xoay vòng chủ động access token 15p bằng single-flight mutex khi có cookie `ngheke_admin_refresh`.
  if (tokenNeedsRefresh && adminRefresh) {
    const apiBase = getApiBaseUrl();
    if (apiBase) {
      const refreshed = await rotateAdminRefreshTokenSingleFlight(apiBase, adminRefresh);
      if (refreshed) {
        const forwardedHeaders = new Headers(request.headers);
        forwardedHeaders.set(
          "cookie",
          replaceCookiesInHeader(request.headers.get("cookie"), {
            [ADMIN_TOKEN_COOKIE]: refreshed.accessToken,
            [ADMIN_REFRESH_COOKIE]: refreshed.refreshToken,
          }),
        );
        const response = NextResponse.next({
          request: { headers: forwardedHeaders },
        });
        appendSetCookies(response, buildRotatedAdminTokenCookies(refreshed, isProductionEnv()));
        return applyAdminSecurityHeaders(response);
      }

      if (isAdminAuthRequired() && (!adminToken || isJwtExpiringSoon(adminToken, 0))) {
        return redirectToAdminLogin(request, pathname, search, true);
      }
    }
  }

  if (isAdminAuthRequired() && !adminToken) {
    return redirectToAdminLogin(request, pathname, search, false);
  }

  return applyAdminSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
