import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  buildAdminAuthHeaders,
  getApiBaseUrl,
} from "../../../../../lib/public-api";

export const dynamic = "force-dynamic";

const FETCH_TIMEOUT_MS = 8000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_TOKEN_PATTERN = /^[A-Za-z0-9._~+/=-]{1,4096}$/;
const SAFE_SEGMENT_PATTERN = /^[a-z0-9-]+$/i;
const ALLOWED_QUEUE_QUERY_PARAMS = new Set(["status", "limit", "offset"]);

interface RouteContext {
  params: Promise<{ path?: string[] }>;
}

function jsonNoStore(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return undefined;
}

async function readAdminCookies(
  request: Request,
): Promise<{ token: string; session: string }> {
  let token = "";
  let session = "";

  try {
    const cookieStore = await cookies();
    token = cookieStore.get(ADMIN_TOKEN_COOKIE)?.value?.trim() ?? "";
    session = cookieStore.get(ADMIN_SESSION_COOKIE)?.value?.trim() ?? "";
  } catch {
    // Rơi về đọc trực tiếp header Cookie nếu chạy ngoài request context chuẩn.
  }

  const rawHeader = request.headers.get("cookie");
  if (!token) {
    token = parseCookieHeader(rawHeader, ADMIN_TOKEN_COOKIE) ?? "";
  }
  if (!session) {
    session = parseCookieHeader(rawHeader, ADMIN_SESSION_COOKIE) ?? "";
  }

  return { token, session };
}

type WhitelistCheckResult =
  | { ok: true; subpath: string; allowQueueQuery: boolean }
  | { ok: false; status: 400 | 405; code: string; message: string };

function resolveWhitelistedSubpath(
  method: "GET" | "POST",
  segments: readonly string[] | undefined,
): WhitelistCheckResult {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 3) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_FAILED",
      message: "Đường dẫn kiểm duyệt không hợp lệ.",
    };
  }

  for (const segment of segments) {
    if (typeof segment !== "string" || !SAFE_SEGMENT_PATTERN.test(segment)) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_FAILED",
        message: "Đường dẫn kiểm duyệt chứa ký tự không được phép.",
      };
    }
  }

  if (segments.length === 1 && segments[0] === "queue") {
    if (method !== "GET") {
      return {
        ok: false,
        status: 405,
        code: "METHOD_NOT_ALLOWED",
        message: "Endpoint hàng duyệt chỉ hỗ trợ phương thức GET.",
      };
    }
    return { ok: true, subpath: "queue", allowQueueQuery: true };
  }

  if (segments.length === 2 && segments[0] === "jobs" && UUID_PATTERN.test(segments[1] ?? "")) {
    if (method !== "GET") {
      return {
        ok: false,
        status: 405,
        code: "METHOD_NOT_ALLOWED",
        message: "Endpoint chi tiết việc duyệt chỉ hỗ trợ phương thức GET.",
      };
    }
    return { ok: true, subpath: `jobs/${segments[1]}`, allowQueueQuery: false };
  }

  if (
    segments.length === 3 &&
    segments[0] === "jobs" &&
    UUID_PATTERN.test(segments[1] ?? "") &&
    segments[2] === "decision"
  ) {
    if (method !== "POST") {
      return {
        ok: false,
        status: 405,
        code: "METHOD_NOT_ALLOWED",
        message: "Endpoint gửi quyết định duyệt chỉ hỗ trợ phương thức POST.",
      };
    }
    return { ok: true, subpath: `jobs/${segments[1]}/decision`, allowQueueQuery: false };
  }

  return {
    ok: false,
    status: 400,
    code: "VALIDATION_FAILED",
    message:
      "Đường dẫn không nằm trong danh sách cho phép (queue, jobs/<uuid>, jobs/<uuid>/decision).",
  };
}

function buildFilteredQueryString(requestUrl: string): string {
  try {
    const parsed = new URL(requestUrl);
    const out = new URLSearchParams();
    for (const [key, value] of parsed.searchParams.entries()) {
      if (ALLOWED_QUEUE_QUERY_PARAMS.has(key) && value.trim().length > 0) {
        out.set(key, value.trim());
      }
    }
    const qs = out.toString();
    return qs ? `?${qs}` : "";
  } catch {
    return "";
  }
}

async function proxyModerationRequest(
  method: "GET" | "POST",
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const { path } = await context.params;
  const resolved = resolveWhitelistedSubpath(method, path);
  if (!resolved.ok) {
    return jsonNoStore({ error: { code: resolved.code, message: resolved.message } }, resolved.status);
  }

  const apiBase = getApiBaseUrl();
  if (!apiBase) {
    return jsonNoStore(
      {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Thiếu cấu hình API_INTERNAL_BASE_URL cho proxy kiểm duyệt.",
        },
      },
      503,
    );
  }

  const { token, session } = await readAdminCookies(request);
  if (!token || !SAFE_TOKEN_PATTERN.test(token)) {
    return jsonNoStore(
      {
        error: {
          code: "UNAUTHENTICATED",
          message: "Thiếu phiên đăng nhập quản trị. Vui lòng đăng nhập lại tại /admin/login.",
        },
      },
      401,
    );
  }

  if (session && !SAFE_TOKEN_PATTERN.test(session)) {
    return jsonNoStore(
      {
        error: {
          code: "UNAUTHENTICATED",
          message: "Mã phiên quản trị (x-admin-session) trong cookie không hợp lệ.",
        },
      },
      401,
    );
  }

  let bodyToForward: string | undefined;
  if (method === "POST") {
    try {
      const parsedBody = (await request.json()) as unknown;
      if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
        return jsonNoStore(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Thân yêu cầu quyết định duyệt phải là đối tượng JSON hợp lệ.",
            },
          },
          400,
        );
      }
      bodyToForward = JSON.stringify(parsedBody);
    } catch {
      return jsonNoStore(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Thân yêu cầu JSON không hợp lệ.",
          },
        },
        400,
      );
    }
  }

  const querySuffix = resolved.allowQueueQuery ? buildFilteredQueryString(request.url) : "";
  const upstreamUrl = `${apiBase}/admin/moderation/${resolved.subpath}${querySuffix}`;

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method,
      headers: {
        Accept: "application/json",
        ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
        ...buildAdminAuthHeaders({ token, session: session || undefined }),
      },
      body: bodyToForward,
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const rawText = await upstreamRes.text();
    try {
      const parsed = rawText.length > 0 ? (JSON.parse(rawText) as unknown) : {};
      return jsonNoStore(parsed, upstreamRes.status);
    } catch {
      return jsonNoStore(
        {
          error: {
            code: "UPSTREAM_ERROR",
            message: rawText.slice(0, 300) || `Lỗi từ API kiểm duyệt (HTTP ${upstreamRes.status}).`,
          },
        },
        upstreamRes.status,
      );
    }
  } catch {
    return jsonNoStore(
      {
        error: {
          code: "UPSTREAM_UNAVAILABLE",
          message: "Không kết nối được tới API kiểm duyệt nội bộ.",
        },
      },
      502,
    );
  }
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return proxyModerationRequest("GET", request, context);
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return proxyModerationRequest("POST", request, context);
}
