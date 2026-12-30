import { NextRequest } from "next/server";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { imageResponseCtorMock, cookiesMock } = vi.hoisted(() => ({
  imageResponseCtorMock: vi.fn(),
  cookiesMock: vi.fn(async () => ({
    get: (_name: string): { value: string } | undefined => undefined,
  })),
}));

vi.mock("next/og", () => ({
  ImageResponse: class MockImageResponse {
    private readonly payload: Promise<ArrayBuffer>;
    constructor(element: unknown, options: unknown) {
      this.payload = imageResponseCtorMock(element, options) as Promise<ArrayBuffer>;
    }
    async arrayBuffer(): Promise<ArrayBuffer> {
      return this.payload;
    }
  },
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

import {
  DELETE as deleteAdminModerationProxy,
  GET as getAdminModerationProxy,
  PATCH as patchAdminModerationProxy,
  POST as postAdminModerationProxy,
} from "../src/app/api/admin/moderation/[...path]/route";
import {
  DELETE as deleteAdminSession,
  POST as postAdminSession,
} from "../src/app/api/admin/session/route";
import sitemap from "../src/app/sitemap";
import OpenGraphImage, { revalidate as ogRevalidate } from "../src/app/truyen/[slug]/opengraph-image";
import {
  buildAndroidIntentUrl,
  detectInAppWebView,
  StoryOpenAppCta,
} from "../src/components/StoryOpenAppCta";
import {
  isJwtExpiringSoon,
  resetAdminRefreshMutexForTests,
  rotateAdminRefreshTokenSingleFlight,
  verifyAdminCsrfRequest,
} from "../src/lib/admin-security";
import {
  getActiveOgRenderCount,
  MAX_CONCURRENT_OG,
  resetOgSemaphoreForTests,
} from "../src/lib/og-semaphore";
import { middleware } from "../src/middleware";
import { resolveNextConfig } from "../next.config";

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;

function makeJwtWithExp(expSec: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: "admin-1", role: "ADMIN", exp: expSec })).toString(
    "base64url",
  );
  return `${header}.${payload}.fakesig`;
}

function makeDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  imageResponseCtorMock.mockReset();
  cookiesMock.mockReset();
  cookiesMock.mockImplementation(async () => ({
    get: (_name: string): { value: string } | undefined => undefined,
  }));
  resetOgSemaphoreForTests();
  resetAdminRefreshMutexForTests();
  globalThis.fetch = ORIGINAL_FETCH;
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

describe("@nghe-ke/web — Hardening Wave 2 (TECH-P0-14, TECH-P0-15, TECH-P1-11 & SEO Đợt A)", () => {
  it("TECH-P0-14: next.config.ts bật standalone trên Linux/Docker, cacheMaxMemorySize=20MB, images.unoptimized=true, poweredByHeader=false", () => {
    const linuxCfg = resolveNextConfig({}, "linux");
    expect(linuxCfg.output).toBe("standalone");
    expect(linuxCfg.cacheMaxMemorySize).toBe(20_971_520);
    expect(linuxCfg.images?.unoptimized).toBe(true);
    expect(linuxCfg.poweredByHeader).toBe(false);

    const forcedWinCfg = resolveNextConfig({ NEXT_BUILD_STANDALONE: "1" }, "win32");
    expect(forcedWinCfg.output).toBe("standalone");
  });

  it("TECH-P0-14: opengraph-image có revalidate=3600, trả 404 ngay khi story===null (không chạy ImageResponse) và trả 503 Retry-After:5 khi >2 concurrent", async () => {
    expect(ogRevalidate).toBe(3600);
    expect(MAX_CONCURRENT_OG).toBe(2);

    // 1. story === null -> trả 404 ngay, tuyệt đối không khởi tạo ImageResponse và không chiếm slot semaphore
    delete process.env.API_INTERNAL_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
    const notFoundRes = await OpenGraphImage({
      params: Promise.resolve({ slug: "slug-khong-ton-tai-bot-scan" }),
    });
    expect(notFoundRes.status).toBe(404);
    expect(imageResponseCtorMock).not.toHaveBeenCalled();
    expect(getActiveOgRenderCount()).toBe(0);

    // 2. Semaphore MAX_CONCURRENT_OG = 2: 2 lượt đang render → lượt thứ 3 trả ngay 503 + Retry-After: 5
    const d1 = makeDeferred<ArrayBuffer>();
    const d2 = makeDeferred<ArrayBuffer>();
    const d3 = makeDeferred<ArrayBuffer>();
    const pngBytes = new Uint8Array([137, 80, 78, 71]).buffer;
    imageResponseCtorMock
      .mockReturnValueOnce(d1.promise)
      .mockReturnValueOnce(d2.promise)
      .mockReturnValueOnce(d3.promise);

    const p1 = OpenGraphImage({
      params: Promise.resolve({ slug: "tieng-rao-banh-gio-dem-mua-pho-co" }),
    });
    const p2 = OpenGraphImage({
      params: Promise.resolve({ slug: "chuyen-con-do-ben-song-huong" }),
    });

    // Chờ microtask để p1 & p2 nhận slot semaphore và đi tới await arrayBuffer()
    await new Promise((r) => setTimeout(r, 10));
    expect(getActiveOgRenderCount()).toBe(2);

    const overloadedRes = await OpenGraphImage({
      params: Promise.resolve({ slug: "ngon-hai-dang-tren-dao-song-tu-tay" }),
    });
    expect(overloadedRes.status).toBe(503);
    expect(overloadedRes.headers.get("retry-after")).toBe("5");
    expect(imageResponseCtorMock).toHaveBeenCalledTimes(2);

    // Kết thúc 1 lượt bình thường & 1 lượt ném lỗi -> finally luôn giải phóng cả 2 slot!
    d1.resolve(pngBytes);
    d2.reject(new Error("Satori WASM failure"));

    const res1 = await p1;
    expect(res1.status).toBe(200);
    expect(res1.headers.get("content-type")).toBe("image/png");
    expect(res1.headers.get("cache-control")).toBe(
      "public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600",
    );
    await expect(p2).rejects.toThrow("Satori WASM failure");
    expect(getActiveOgRenderCount()).toBe(0);

    // Slot đã được giải phóng -> lượt tiếp theo render thành công
    d3.resolve(pngBytes);
    const res3 = await OpenGraphImage({
      params: Promise.resolve({ slug: "ngon-hai-dang-tren-dao-song-tu-tay" }),
    });
    expect(res3.status).toBe(200);
    expect(getActiveOgRenderCount()).toBe(0);
  });

  it("TECH-P0-15: kiểm tra CSRF Origin/Host + Sec-Fetch-Site trả 403 cho POST/PATCH/DELETE ở middleware, /api/admin/session và /api/admin/moderation", async () => {
    process.env.API_INTERNAL_BASE_URL = "https://api.internal.ngheke.vn";
    const upstreamSpy = vi.fn(async () => new Response("{}", { status: 200 }));
    globalThis.fetch = upstreamSpy as unknown as typeof fetch;

    // 1. Unit check verifyAdminCsrfRequest
    expect(
      verifyAdminCsrfRequest(
        new Request("https://ngheke.vn/api/admin/session", {
          method: "POST",
          headers: {
            Host: "ngheke.vn",
            Origin: "https://ngheke.vn",
            "Sec-Fetch-Site": "same-origin",
          },
        }),
      ).ok,
    ).toBe(true);

    // GET luôn hợp lệ (giữ SameSite=Lax hoạt động cho link Telegram → /admin/reports)
    expect(
      verifyAdminCsrfRequest(
        new Request("https://ngheke.vn/admin/reports", {
          method: "GET",
          headers: { "Sec-Fetch-Site": "cross-site" },
        }),
      ).ok,
    ).toBe(true);

    // Các tình huống CSRF bắt buộc trả 403
    const evilRequests = [
      // Origin khác domain
      new Request("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: {
          Host: "ngheke.vn",
          Origin: "https://evil.example",
          "Sec-Fetch-Site": "cross-site",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accessToken: "t" }),
      }),
      // Subdomain same-site không phải same-origin
      new Request("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: {
          Host: "ngheke.vn",
          Origin: "https://ngheke.vn",
          "Sec-Fetch-Site": "same-site",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accessToken: "t" }),
      }),
      // Thiếu cả Origin lẫn Sec-Fetch-Site (fail-closed)
      new Request("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: {
          Host: "ngheke.vn",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accessToken: "t" }),
      }),
      // Origin: null (sandboxed iframe CSRF)
      new Request("https://ngheke.vn/api/admin/session", {
        method: "DELETE",
        headers: {
          Host: "ngheke.vn",
          Origin: "null",
          "Sec-Fetch-Site": "cross-site",
        },
      }),
    ];

    for (const req of evilRequests) {
      expect(verifyAdminCsrfRequest(req).ok).toBe(false);
    }

    // 2. Route handlers & middleware đều trả 403 và KHÔNG gọi upstream
    const [crossOriginPostReq, , , nullOriginDeleteReq] = evilRequests;
    expect(crossOriginPostReq).toBeDefined();
    expect(nullOriginDeleteReq).toBeDefined();
    if (crossOriginPostReq) {
      const sessionPost403 = await postAdminSession(crossOriginPostReq);
      expect(sessionPost403.status).toBe(403);
    }
    if (nullOriginDeleteReq) {
      const sessionDel403 = await deleteAdminSession(nullOriginDeleteReq);
      expect(sessionDel403.status).toBe(403);
    }

    const modPost403 = await postAdminModerationProxy(
      new Request(
        "https://ngheke.vn/api/admin/moderation/jobs/11111111-1111-4111-8111-111111111111/decision",
        {
          method: "POST",
          headers: {
            Host: "ngheke.vn",
            Origin: "https://attacker.example",
            "Sec-Fetch-Site": "cross-site",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ verdict: "APPROVE" }),
        },
      ),
      { params: Promise.resolve({ path: ["jobs", "11111111-1111-4111-8111-111111111111", "decision"] }) },
    );
    expect(modPost403.status).toBe(403);

    const modPatch403 = await patchAdminModerationProxy(
      new Request("https://ngheke.vn/api/admin/moderation/queue", {
        method: "PATCH",
        headers: {
          Host: "ngheke.vn",
          Origin: "https://attacker.example",
          "Sec-Fetch-Site": "cross-site",
        },
      }),
      { params: Promise.resolve({ path: ["queue"] }) },
    );
    expect(modPatch403.status).toBe(403);

    const modDel403 = await deleteAdminModerationProxy(
      new Request("https://ngheke.vn/api/admin/moderation/queue", {
        method: "DELETE",
        headers: {
          Host: "ngheke.vn",
          "Sec-Fetch-Site": "cross-site",
        },
      }),
      { params: Promise.resolve({ path: ["queue"] }) },
    );
    expect(modDel403.status).toBe(403);

    const middleware403 = await middleware(
      new NextRequest("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: {
          host: "ngheke.vn",
          origin: "https://evil.example",
          "sec-fetch-site": "cross-site",
        },
      }),
    );
    expect(middleware403.status).toBe(403);
    expect(upstreamSpy).not.toHaveBeenCalled();
  });

  it("TECH-P0-15: single-flight Promise mutex xoay vòng refresh token đúng 1 lần khi nhiều request 401 hoặc middleware chạy song song", async () => {
    process.env.API_INTERNAL_BASE_URL = "https://api.internal.ngheke.vn";
    process.env.ADMIN_WEB_AUTH_REQUIRED = "true";

    const expiredJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) - 120);
    const freshJwt = makeJwtWithExp(Math.floor(Date.now() / 1000) + 900);
    expect(isJwtExpiringSoon(expiredJwt)).toBe(true);
    expect(isJwtExpiringSoon(freshJwt)).toBe(false);

    // 1. 4 lời gọi rotateAdminRefreshTokenSingleFlight đồng thời -> chỉ gọi POST /auth/refresh đúng 1 lần
    const refreshDeferred = makeDeferred<Response>();
    const refreshSpy = vi.fn(async () => refreshDeferred.promise);

    const batch = [
      rotateAdminRefreshTokenSingleFlight("https://api.internal.ngheke.vn", "refresh-token-A", {
        fetchImpl: refreshSpy as unknown as typeof fetch,
      }),
      rotateAdminRefreshTokenSingleFlight("https://api.internal.ngheke.vn", "refresh-token-A", {
        fetchImpl: refreshSpy as unknown as typeof fetch,
      }),
      rotateAdminRefreshTokenSingleFlight("https://api.internal.ngheke.vn", "refresh-token-A", {
        fetchImpl: refreshSpy as unknown as typeof fetch,
      }),
      rotateAdminRefreshTokenSingleFlight("https://api.internal.ngheke.vn", "refresh-token-A", {
        fetchImpl: refreshSpy as unknown as typeof fetch,
      }),
    ];

    refreshDeferred.resolve(
      new Response(
        JSON.stringify({
          access_token: freshJwt,
          refresh_token: "refresh-token-B",
          expires_in: 900,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const results = await Promise.all(batch);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    for (const r of results) {
      expect(r).toEqual({
        accessToken: freshJwt,
        refreshToken: "refresh-token-B",
        expiresInSec: 900,
      });
    }

    // 2. Proxy /api/admin/moderation nhận 2 request 401 song song -> xoay vòng đúng 1 lần, cả 2 retry thành công 200
    resetAdminRefreshMutexForTests();
    let refreshCallCount = 0;
    const proxyFetchSpy = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.internal.ngheke.vn/auth/refresh") {
        refreshCallCount += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(
          JSON.stringify({
            access_token: freshJwt,
            refresh_token: "refresh-rotated-2",
            expires_in: 900,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (auth === "Bearer stale-opaque-token") {
        return new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED" } }), { status: 401 });
      }
      if (auth === `Bearer ${freshJwt}`) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Unauthorized", { status: 401 });
    });
    globalThis.fetch = proxyFetchSpy as unknown as typeof fetch;

    cookiesMock.mockResolvedValue({
      get: (name: string) => {
        if (name === "ngheke_admin_token") return { value: "stale-opaque-token" };
        if (name === "ngheke_admin_refresh") return { value: "refresh-concurrent-1" };
        if (name === "ngheke_admin_session") return { value: "session-8h" };
        return undefined;
      },
    });

    const [proxyRes1, proxyRes2] = await Promise.all([
      getAdminModerationProxy(new Request("https://ngheke.vn/api/admin/moderation/queue"), {
        params: Promise.resolve({ path: ["queue"] }),
      }),
      getAdminModerationProxy(new Request("https://ngheke.vn/api/admin/moderation/queue"), {
        params: Promise.resolve({ path: ["queue"] }),
      }),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(proxyRes1.status).toBe(200);
    expect(proxyRes2.status).toBe(200);
    const setCookies1 = proxyRes1.headers.getSetCookie();
    expect(
      setCookies1.some(
        (c) =>
          c.startsWith(`ngheke_admin_token=${freshJwt}`) &&
          c.includes("Path=/admin") &&
          c.includes("Max-Age=900"),
      ),
    ).toBe(true);
    expect(
      setCookies1.some(
        (c) =>
          c.startsWith("ngheke_admin_refresh=refresh-rotated-2") && c.includes("Path=/api/admin"),
      ),
    ).toBe(true);

    // 3. Middleware tự xoay vòng chủ động khi JWT trong cookie đã hết hạn nhưng còn ngheke_admin_refresh
    resetAdminRefreshMutexForTests();
    refreshCallCount = 0;
    const mwRes = await middleware(
      new NextRequest("https://ngheke.vn/admin/reports", {
        headers: {
          cookie: `ngheke_admin_token=${expiredJwt}; ngheke_admin_refresh=refresh-mw-1; ngheke_admin_session=session-8h`,
        },
      }),
    );
    expect(mwRes.status).toBe(200);
    expect(refreshCallCount).toBe(1);
    const mwCookies = mwRes.headers.getSetCookie();
    expect(mwCookies.some((c) => c.startsWith(`ngheke_admin_token=${freshJwt}`))).toBe(true);
    expect(mwCookies.some((c) => c.startsWith("ngheke_admin_refresh=refresh-rotated-2"))).toBe(true);
  });

  it("SEO Đợt A & TECH-P1-11: Zalo/FB WebView Smart Banner, Android intent URL, và sitemap() tự lập chỉ mục truyện khi có API", async () => {
    expect(detectInAppWebView("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Zalo/24.10")).toBe("zalo");
    expect(detectInAppWebView("Mozilla/5.0 [FBAN/FBIOS;FBAV/480.0]")).toBe("facebook");
    expect(detectInAppWebView("Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36")).toBeNull();

    expect(
      buildAndroidIntentUrl(
        "pho-co",
        "https://play.google.com/store/apps/details?id=vn.ngheke.app",
        "https://staging.ngheke.vn/truyen/pho-co",
      ),
    ).toContain(
      "intent://staging.ngheke.vn/truyen/pho-co#Intent;scheme=https;package=vn.ngheke.app;",
    );
    expect(buildAndroidIntentUrl("pho-co", "https://ngheke.vn/truyen/pho-co")).toContain(
      "intent://ngheke.vn/truyen/pho-co#Intent;scheme=https;package=vn.ngheke.app;",
    );

    const webViewHtml = renderToStaticMarkup(
      React.createElement(StoryOpenAppCta, {
        slug: "pho-co",
        storyTitle: "Chuyện phố cổ",
        canonicalUrl: "https://ngheke.vn/truyen/pho-co",
        fallbackDeepLink: "ngheke://truyen/pho-co",
        appStoreUrl: null,
        playStoreUrl: null,
        initialWebView: "zalo",
      }),
    );
    expect(webViewHtml).toContain("Đang xem trong trình duyệt Zalo");
    expect(webViewHtml).toContain("Mở bằng trình duyệt");
    expect(webViewHtml).toContain('href="ngheke://truyen/pho-co"');
    expect(webViewHtml).toContain("Sao chép liên kết truyện");

    // Sitemap lập chỉ mục truyện thật từ endpoint có sẵn GET /places/:provinceCode/stories (0 endpoint mới)
    process.env.API_INTERNAL_BASE_URL = "https://api.internal.ngheke.vn";
    globalThis.fetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/places/01/stories")) {
        return new Response(
          JSON.stringify({
            province_code: "01",
            province_name: "Hà Nội",
            ward_code: null,
            items: [
              {
                id: "s-1",
                slug: "chuyen-ho-guom-live",
                title: "Chuyện Hồ Gươm",
                category: "CULTURE_HISTORY",
                origin_declaration: "REAL_HISTORICAL",
                location_type: "PUBLIC_LANDMARK",
                lat: 21.0285,
                lng: 105.8542,
                unlock_radius_m: 100,
                province_code: "01",
                province_name: "Hà Nội",
                ward_code: "00001",
                ward_display_name: "Phường Hoàn Kiếm",
                place_label: "Hồ Gươm",
                hook_preview: "Đoạn mở đầu chuyện Hồ Gươm.",
                word_count: 450,
                reading_time_sec: 150,
                cover_image_url: null,
                author: {
                  id: "u-1",
                  username: "nguoike",
                  display_name: "Người Kể",
                  avatar_url: null,
                  is_system_account: false,
                  is_founding_creator: false,
                  is_deleted: false,
                },
                reaction_count: 5,
                comment_count: 1,
                published_at: "2026-11-25T10:00:00.000Z",
              },
            ],
            next_cursor: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ province_code: "00", province_name: "", ward_code: null, items: [], next_cursor: null }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const liveEntries = await sitemap();
    const liveUrls = liveEntries.map((e) => e.url);
    expect(liveUrls).toContain("https://ngheke.vn/truyen/chuyen-ho-guom-live");
    expect(liveUrls).toContain("https://ngheke.vn/tinh/ha-noi/phuong-hoan-kiem-00001");
  });
});
