import { type NextRequest, NextResponse } from "next/server";

const ADMIN_TOKEN_COOKIE = "ngheke_admin_token";

function applyAdminSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isAdminAuthRequired(): boolean {
  return process.env.NODE_ENV === "production" || process.env.ADMIN_WEB_AUTH_REQUIRED === "true";
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  const adminToken = request.cookies.get(ADMIN_TOKEN_COOKIE)?.value?.trim() ?? "";
  if (isAdminAuthRequired() && !adminToken) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return applyAdminSecurityHeaders(NextResponse.redirect(loginUrl, 307));
  }

  return applyAdminSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
