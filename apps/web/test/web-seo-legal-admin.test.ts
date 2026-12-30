import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { revalidatePathMock, cookiesMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
  cookiesMock: vi.fn(async () => ({
    get: (_name: string): { value: string } | undefined => undefined,
  })),
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { GET as getAasa } from "../src/app/.well-known/apple-app-site-association/route";
import { GET as getAssetLinks } from "../src/app/.well-known/assetlinks.json/route";
import AdminMetricsPage, { metadata as adminMetricsMetadata } from "../src/app/admin/metrics/page";
import AdminModerationQueuePage, {
  metadata as adminQueueMetadata,
} from "../src/app/admin/queue/page";
import AdminReportsPage, { metadata as adminReportsMetadata } from "../src/app/admin/reports/page";
import {
  GET as getAdminModerationProxy,
  POST as postAdminModerationProxy,
} from "../src/app/api/admin/moderation/[...path]/route";
import {
  DELETE as deleteAdminSession,
  POST as postAdminSession,
} from "../src/app/api/admin/session/route";
import { POST as postRevalidate } from "../src/app/api/revalidate/route";
import AboutPage from "../src/app/gioi-thieu/page";
import UrgentContactPage from "../src/app/lien-he-khan/page";
import robots, { dynamic as robotsDynamic } from "../src/app/robots";
import * as sitemapModule from "../src/app/sitemap";
import sitemap, { revalidate as sitemapRevalidate } from "../src/app/sitemap";
import WardStoriesPage, {
  generateMetadata as wardMetadata,
} from "../src/app/tinh/[provinceSlug]/[wardSlug]/page";
import ProvinceStoriesPage from "../src/app/tinh/[provinceSlug]/page";
import {
  contentType as ogContentType,
  size as ogSize,
} from "../src/app/truyen/[slug]/opengraph-image";
import StoryPreviewPage, { generateMetadata as storyMetadata } from "../src/app/truyen/[slug]/page";
import DeleteAccountPage from "../src/app/xoa-tai-khoan/page";
import {
  fetchAdminMetrics,
  fetchAdminReports,
  fetchPlaceStories,
  fetchPublicStoryPreview,
  findProvinceBySlug,
  parseSafeEmail,
  parseSafeHttpsUrl,
  provinceToSlug,
  SAMPLE_PUBLIC_STORIES,
  serializeSafeJsonLd,
  sortAdminReportsByPriority,
} from "../src/lib/public-api";
import { middleware } from "../src/middleware";

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;

const VALID_SHA256_A =
  "AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99";
const VALID_SHA256_B =
  "11:22:33:44:55:66:77:88:99:00:AA:BB:CC:DD:EE:FF:11:22:33:44:55:66:77:88:99:00:AA:BB:CC:DD:EE:FF";

afterEach(() => {
  revalidatePathMock.mockReset();
  cookiesMock.mockReset();
  cookiesMock.mockImplementation(async () => ({
    get: (_name: string): { value: string } | undefined => undefined,
  }));
  globalThis.fetch = ORIGINAL_FETCH;
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

const FORBIDDEN_PHASE1A_PATTERNS = [/Xu Vàng/i, /Ngọc Kể/i, /63 tỉnh/i, /quận\/huyện/i];

function expectPhase1ACompliantHtml(html: string) {
  for (const pattern of FORBIDDEN_PHASE1A_PATTERNS) {
    expect(html).not.toMatch(pattern);
  }
}

describe("@nghe-ke/web — Sprint 5 & Sprint 6 (SEO, .well-known, Pháp lý, Admin & Security)", () => {
  it("SSR /truyen/[slug] chỉ xuất hook_preview (20%), escape <, >, & trong JSON-LD, lọc URL nguy hiểm và giữ nguyên dom_lua_price: null", async () => {
    const postCutoffMarker = "BI_MAT_PHAN_CON_LAI_80_PHAN_TRAM_KHONG_DUOC_LO";
    const xssTitle = 'Chuyện </script><script>alert("xss")</script> & phố cổ';
    const hookText =
      "Đoạn đọc thử hai mươi phần trăm mở đầu giữa đêm mưa phố cổ Hà Nội với ánh đèn vàng hắt lên mái ngói cũ.";

    process.env.API_INTERNAL_BASE_URL = "https://api.staging.ngheke.vn";
    globalThis.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          id: "11111111-1111-4111-8111-111111111999",
          slug: "chuyen-pho-co-thu-nghiem",
          title: xssTitle,
          category: "STREET_LIFE",
          origin_declaration: "INSPIRED_FICTION",
          location_type: "FUZZY_ZONE",
          lat: 21.03,
          lng: 105.85,
          unlock_radius_m: 300,
          province_code: "01",
          province_name: "Hà Nội",
          ward_code: "00001",
          ward_display_name: "Phường Hoàn Kiếm",
          place_label: "Khu vực phố cổ",
          hook_preview: hookText,
          full_body_content: `${hookText} ${postCutoffMarker}`,
          word_count: 600,
          reading_time_sec: 180,
          cover_image_url: "https://user:pass@evil.example/cover.png",
          author: {
            id: "00000000-0000-4000-8000-000000000001",
            username: "tacgia_test",
            display_name: "Người kể phố cổ",
            avatar_url: "http://insecure.example/avatar.png",
            is_system_account: false,
            is_founding_creator: false,
            is_deleted: false,
          },
          reaction_count: 10,
          comment_count: 2,
          published_at: "2026-11-20T10:00:00.000Z",
          unlock_options: { dom_lua_price: null },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const preview = await fetchPublicStoryPreview("chuyen-pho-co-thu-nghiem");
    expect(preview).not.toBeNull();
    expect(preview?.unlock_options.dom_lua_price).toBeNull();
    expect(preview?.cover_image_url).toBeNull();
    expect(preview?.author.avatar_url).toBeNull();
    expect(preview?.ward_code).toBe("00001");

    const element = await StoryPreviewPage({
      params: Promise.resolve({ slug: "chuyen-pho-co-thu-nghiem" }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain(hookText);
    expect(html).not.toContain(postCutoffMarker);
    expect(html).not.toContain("20 Đốm Lửa");
    expect(html).toContain('type="application/ld+json"');
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain("\\u003c/script\\u003e");
    expect(html).toContain("\\u0026");
    expect(html).not.toContain('</script><script>alert("xss")</script>');
    expect(html).toContain('href="ngheke://truyen/chuyen-pho-co-thu-nghiem"');
    expect(html).toContain('href="/tinh/ha-noi/phuong-hoan-kiem-00001"');
    expectPhase1ACompliantHtml(html);

    const meta = await storyMetadata({
      params: Promise.resolve({ slug: "chuyen-pho-co-thu-nghiem" }),
    });
    expect(meta.alternates?.canonical).toBe("https://ngheke.vn/truyen/chuyen-pho-co-thu-nghiem");
    expect(meta.openGraph?.title).toBe(xssTitle);
    expect(ogSize).toEqual({ width: 1200, height: 630 });
    expect(ogContentType).toBe("image/png");

    // Kiểm tra độc lập helper an toàn URL, email và JSON-LD
    expect(parseSafeHttpsUrl("https://user:pass@cdn.ngheke.vn/a.png")).toBeNull();
    expect(parseSafeHttpsUrl("https://cdn.ngheke.vn/a.png")).toBe("https://cdn.ngheke.vn/a.png");
    expect(parseSafeEmail("lienhe@ngheke.vn")).toBe("lienhe@ngheke.vn");
    expect(parseSafeEmail("a?bcc=evil@ngheke.vn")).toBeNull();
    expect(parseSafeEmail("a&b@ngheke.vn")).toBeNull();
    expect(parseSafeEmail("a#b@ngheke.vn")).toBeNull();
    expect(parseSafeEmail("a/b@ngheke.vn")).toBeNull();
    expect(serializeSafeJsonLd({ text: "<script>&</script>" })).toBe(
      '{"text":"\\u003cscript\\u003e\\u0026\\u003c/script\\u003e"}',
    );
  });

  it("helper 34 tỉnh/thành ánh xạ đủ 34 slug và /tinh/[province]/[ward] chặn Soft-404 / Reflected SEO spam", async () => {
    delete process.env.API_INTERNAL_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;

    expect(VIETNAM_PROVINCES).toHaveLength(34);
    const slugs = VIETNAM_PROVINCES.map((p) => provinceToSlug(p));
    expect(new Set(slugs).size).toBe(34);

    for (const province of VIETNAM_PROVINCES) {
      const found = findProvinceBySlug(provinceToSlug(province));
      expect(found?.code).toBe(province.code);
    }

    const provinceEl = await ProvinceStoriesPage({
      params: Promise.resolve({ provinceSlug: "ha-noi" }),
    });
    const provinceHtml = renderToStaticMarkup(provinceEl);
    expect(provinceHtml).toContain("Hà Nội");
    expect(provinceHtml).toContain(SAMPLE_PUBLIC_STORIES[0]?.title ?? "");
    expectPhase1ACompliantHtml(provinceHtml);

    const wardEl = await WardStoriesPage({
      params: Promise.resolve({ provinceSlug: "ha-noi", wardSlug: "phuong-hoan-kiem-00001" }),
    });
    const wardHtml = renderToStaticMarkup(wardEl);
    expect(wardHtml).toContain("Phường Hoàn Kiếm");
    expect(wardHtml).toContain(SAMPLE_PUBLIC_STORIES[0]?.title ?? "");
    expectPhase1ACompliantHtml(wardHtml);

    // Ward hợp lệ nhưng prefix bị giả mạo -> ép canonical về buildWardSlug(resolvedLabel, resolvedCode)
    const canonicalCheckMeta = await wardMetadata({
      params: Promise.resolve({ provinceSlug: "ha-noi", wardSlug: "spam-prefix-00001" }),
    });
    expect(canonicalCheckMeta.alternates?.canonical).toBe(
      "https://ngheke.vn/tinh/ha-noi/phuong-hoan-kiem-00001",
    );
    expect(canonicalCheckMeta.robots).toBeUndefined();

    // Ward không có truyện & không có wardCode xác nhận -> noindex, nofollow chống SEO spam
    const spamWardMeta = await wardMetadata({
      params: Promise.resolve({ provinceSlug: "ha-noi", wardSlug: "nha-cai-khuyen-mai-vip" }),
    });
    expect(spamWardMeta.robots).toEqual({ index: false, follow: false });

    // wardSlug chứa ký tự không hợp lệ (chữ hoa, dấu gạch dưới, XSS) -> gọi notFound()
    await expect(
      WardStoriesPage({
        params: Promise.resolve({ provinceSlug: "ha-noi", wardSlug: "Invalid_Ward!" }),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("endpoint /.well-known trả no-store khi thiếu/sai Team ID hoặc SHA-256; trả max-age=3600 và loại trừ opengraph-image khi hợp lệ", async () => {
    // 1. Thiếu cấu hình hoặc sai định dạng -> Cache-Control: no-store
    delete process.env.APPLE_TEAM_ID;
    delete process.env.ANDROID_SHA256_CERT_FINGERPRINTS;

    const unsetAasa = await getAasa();
    expect(unsetAasa.status).toBe(200);
    expect(unsetAasa.headers.get("cache-control")).toBe("no-store");

    const unsetAsset = await getAssetLinks();
    expect(unsetAsset.status).toBe(200);
    expect(unsetAsset.headers.get("cache-control")).toBe("no-store");

    process.env.APPLE_TEAM_ID = "short";
    process.env.ANDROID_SHA256_CERT_FINGERPRINTS = "AA:BB:CC:11";
    expect((await getAasa()).headers.get("cache-control")).toBe("no-store");
    const badAsset = await getAssetLinks();
    expect(badAsset.headers.get("cache-control")).toBe("no-store");
    const badAssetJson = (await badAsset.json()) as Array<{
      target: { sha256_cert_fingerprints: string[] };
    }>;
    expect(badAssetJson[0]?.target.sha256_cert_fingerprints).toEqual([]);

    // 2. Cấu hình chuẩn -> Cache-Control: public, max-age=3600 & loại trừ /truyen/*/opengraph-image
    process.env.APPLE_TEAM_ID = "ABCDE12345";
    process.env.IOS_BUNDLE_ID = "vn.ngheke.app";
    process.env.ANDROID_APP_PACKAGE = "vn.ngheke.app";
    process.env.ANDROID_SHA256_CERT_FINGERPRINTS = `${VALID_SHA256_A.toLowerCase()}, ${VALID_SHA256_B}`;

    const aasaRes = await getAasa();
    expect(aasaRes.status).toBe(200);
    expect(aasaRes.headers.get("content-type")).toBe("application/json");
    expect(aasaRes.headers.get("cache-control")).toContain("max-age=3600");
    const aasaJson = (await aasaRes.json()) as {
      applinks: {
        details: Array<{
          appID: string;
          paths: string[];
          components: Array<{ "/": string; exclude?: boolean }>;
        }>;
      };
    };
    expect(aasaJson.applinks.details[0]?.appID).toBe("ABCDE12345.vn.ngheke.app");
    expect(aasaJson.applinks.details[0]?.paths).toEqual([
      "NOT /truyen/*/opengraph-image",
      "/truyen/*",
    ]);
    expect(aasaJson.applinks.details[0]?.components[0]).toMatchObject({
      "/": "/truyen/*/opengraph-image",
      exclude: true,
    });

    const assetRes = await getAssetLinks();
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers.get("content-type")).toBe("application/json");
    expect(assetRes.headers.get("cache-control")).toContain("max-age=3600");
    const assetJson = (await assetRes.json()) as Array<{
      relation: string[];
      target: { namespace: string; package_name: string; sha256_cert_fingerprints: string[] };
    }>;
    expect(assetJson[0]?.relation).toContain("delegate_permission/common.handle_all_urls");
    expect(assetJson[0]?.target.namespace).toBe("android_app");
    expect(assetJson[0]?.target.package_name).toBe("vn.ngheke.app");
    expect(assetJson[0]?.target.sha256_cert_fingerprints).toEqual([VALID_SHA256_A, VALID_SHA256_B]);
  });

  it("POST /api/revalidate fail-closed, từ chối chữ hoa /TRUYEN/Abc, >50 phần tử, phần tử không phải string, đường dẫn dài >200 ký tự", async () => {
    // 1. Fail-closed khi chưa đặt WEB_REVALIDATE_SECRET
    delete process.env.WEB_REVALIDATE_SECRET;
    const resUnset = await postRevalidate(
      new Request("https://ngheke.vn/api/revalidate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-revalidate-secret": "any-secret",
        },
        body: JSON.stringify({ paths: ["/truyen/demo-slug"] }),
      }),
    );
    expect(resUnset.status).toBe(401);
    expect(revalidatePathMock).not.toHaveBeenCalled();

    // 2. Sai secret → 401
    process.env.WEB_REVALIDATE_SECRET = "super-secret-key-2026";
    const resWrong = await postRevalidate(
      new Request("https://ngheke.vn/api/revalidate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-revalidate-secret": "wrong-secret",
        },
        body: JSON.stringify({ paths: ["/truyen/demo-slug"] }),
      }),
    );
    expect(resWrong.status).toBe(401);
    expect(revalidatePathMock).not.toHaveBeenCalled();

    const makeAuthedRequest = (payload: unknown) =>
      postRevalidate(
        new Request("https://ngheke.vn/api/revalidate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-revalidate-secret": "super-secret-key-2026",
          },
          body: JSON.stringify(payload),
        }),
      );

    // 3. Từ chối /admin, chữ hoa /TRUYEN/Abc, segment phụ sai, phần tử không phải string, >50 phần tử, >200 ký tự
    expect((await makeAuthedRequest({ paths: ["/admin/queue"] })).status).toBe(400);
    expect((await makeAuthedRequest({ paths: ["/TRUYEN/Abc"] })).status).toBe(400);
    expect((await makeAuthedRequest({ paths: ["/truyen/demo-slug/secret"] })).status).toBe(400);
    expect((await makeAuthedRequest({ paths: ["/truyen/demo-slug", 123] })).status).toBe(400);
    expect((await makeAuthedRequest({ paths: [null] })).status).toBe(400);
    expect(
      (
        await makeAuthedRequest({
          paths: Array.from({ length: 51 }, (_, i) => `/truyen/slug-${i}`),
        })
      ).status,
    ).toBe(400);
    expect(
      (await makeAuthedRequest({ paths: [`/truyen/${"a".repeat(200)}`] })).status,
    ).toBe(400);
    expect(revalidatePathMock).not.toHaveBeenCalled();

    // 4. Đúng secret + đường dẫn hợp lệ (kể cả opengraph-image và phường/xã) → 200
    const resOk = await makeAuthedRequest({
      paths: [
        "/truyen/demo-slug",
        "/truyen/demo-slug/opengraph-image",
        "/tinh/ha-noi",
        "/tinh/ha-noi/phuong-hoan-kiem-00001",
      ],
    });
    expect(resOk.status).toBe(200);
    const okBody = (await resOk.json()) as { ok: boolean; revalidated: string[] };
    expect(okBody.ok).toBe(true);
    expect(okBody.revalidated).toEqual([
      "/truyen/demo-slug",
      "/truyen/demo-slug/opengraph-image",
      "/tinh/ha-noi",
      "/tinh/ha-noi/phuong-hoan-kiem-00001",
    ]);
    expect(revalidatePathMock).toHaveBeenCalledTimes(4);

    // 5. Gửi riêng slug hoặc /truyen/<slug> tự động gọi kèm /truyen/<slug>/opengraph-image (TECH-P0-14)
    revalidatePathMock.mockReset();
    const resSlugOnly = await makeAuthedRequest({ slug: "chuyen-pho-co" });
    expect(resSlugOnly.status).toBe(200);
    const slugOnlyBody = (await resSlugOnly.json()) as { ok: boolean; revalidated: string[] };
    expect(slugOnlyBody.revalidated).toEqual([
      "/truyen/chuyen-pho-co",
      "/truyen/chuyen-pho-co/opengraph-image",
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/truyen/chuyen-pho-co");
    expect(revalidatePathMock).toHaveBeenCalledWith("/truyen/chuyen-pho-co/opengraph-image");
    expect(revalidatePathMock).toHaveBeenCalledTimes(2);
  });

  it("sitemap() dùng ISR revalidate = 3600 (KHÔNG force-dynamic), đủ 34 tỉnh/thành + pháp lý và chặn /admin, /api/", async () => {
    delete process.env.API_INTERNAL_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;

    expect(sitemapRevalidate).toBe(3600);
    expect("dynamic" in sitemapModule).toBe(false);
    expect(robotsDynamic).toBe("force-dynamic");

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain("https://ngheke.vn/");
    expect(urls).toContain("https://ngheke.vn/phap-ly/chinh-sach-quyen-rieng-tu");
    expect(urls).toContain("https://ngheke.vn/phap-ly/dieu-khoan-su-dung");
    expect(urls).toContain("https://ngheke.vn/phap-ly/quy-tac-cong-dong");
    expect(urls).toContain("https://ngheke.vn/gioi-thieu");
    expect(urls).toContain("https://ngheke.vn/xoa-tai-khoan");
    expect(urls).toContain("https://ngheke.vn/lien-he-khan");

    const provinceUrls = urls.filter((u) => u.startsWith("https://ngheke.vn/tinh/"));
    expect(provinceUrls).toHaveLength(34);
    for (const province of VIETNAM_PROVINCES) {
      expect(provinceUrls).toContain(`https://ngheke.vn/tinh/${provinceToSlug(province)}`);
    }

    const robotConfig = robots();
    const rules = Array.isArray(robotConfig.rules) ? robotConfig.rules : [robotConfig.rules];
    const disallow = rules.flatMap((r) =>
      Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : [],
    );
    expect(disallow).toContain("/admin");
    expect(disallow).toContain("/api/");
    expect(robotConfig.sitemap).toBe("https://ngheke.vn/sitemap.xml");
  });

  it("/lien-he-khan từ chối URL phishing ngoài domain, CRLF \\r\\n, query lạ, path traversal; chỉ chấp nhận slug / path / URL cùng origin hợp lệ", async () => {
    const deleteHtml = renderToStaticMarkup(DeleteAccountPage());
    expect(deleteHtml).toContain("Người kể ẩn danh");
    expect(deleteHtml).toContain("24 tháng");
    expect(deleteHtml).toContain("Nghị định 147/2024/NĐ-CP");
    expect(deleteHtml).toContain("30 ngày");
    expect(deleteHtml).toContain("mailto:");
    expectPhase1ACompliantHtml(deleteHtml);

    process.env.NEXT_PUBLIC_MAU21_BADGE_URL = "https://giayphep.abei.gov.vn/xac-nhan/ngheke";
    process.env.NEXT_PUBLIC_MAU21_REG_NUMBER = "21/GXN-TTĐT";
    const aboutHtml = renderToStaticMarkup(AboutPage());
    expect(aboutHtml).toContain("Mẫu 21");
    expect(aboutHtml).toContain("21/GXN-TTĐT");
    expect(aboutHtml).toContain("https://giayphep.abei.gov.vn/xac-nhan/ngheke");
    expect(aboutHtml).toContain("34 tỉnh/thành");
    expectPhase1ACompliantHtml(aboutHtml);

    // 1. Chấp nhận slug thuần, đường dẫn /truyen/<slug> và URL cùng origin
    for (const validInput of [
      "tieng-rao-banh-gio-dem-mua-pho-co",
      "/truyen/tieng-rao-banh-gio-dem-mua-pho-co",
      "https://ngheke.vn/truyen/tieng-rao-banh-gio-dem-mua-pho-co",
    ]) {
      const el = await UrgentContactPage({
        searchParams: Promise.resolve({ story: validInput }),
      });
      const html = renderToStaticMarkup(el);
      expect(html).toContain("https://ngheke.vn/truyen/tieng-rao-banh-gio-dem-mua-pho-co");
      expect(html).toContain("Đường dẫn câu chuyện đã được điền sẵn vào nội dung thư");
      expectPhase1ACompliantHtml(html);
    }

    // 2. Từ chối URL phishing domain ngoài, CRLF injection, query lạ và traversal `..`
    for (const maliciousInput of [
      "https://evil.example/login",
      "https://evil.example/truyen/tieng-rao-banh-gio",
      "tieng-rao-banh-gio\r\nBcc: attacker@evil.example",
      "https://ngheke.vn/truyen/tieng-rao-banh-gio?redirect=https://evil.example",
      "https://ngheke.vn/truyen/foo/../admin",
      "/truyen/UPPERCASE-SLUG",
      "a".repeat(141),
    ]) {
      const el = await UrgentContactPage({
        searchParams: Promise.resolve({ story: maliciousInput }),
      });
      const html = renderToStaticMarkup(el);
      expect(html).not.toContain("evil.example");
      expect(html).not.toContain("attacker@evil.example");
      expect(html).not.toContain("Đường dẫn câu chuyện đã được điền sẵn vào nội dung thư");
    }
  });

  it("middleware bảo vệ /admin/* bằng cookie ngheke_admin_token, gắn X-Robots-Tag noindex & Cache-Control private, no-store", async () => {
    process.env.ADMIN_WEB_AUTH_REQUIRED = "true";

    // Chưa có cookie -> redirect 307 về /admin/login?next=...
    const unauthReq = new NextRequest("https://ngheke.vn/admin/reports?status=OPEN");
    const unauthRes = await middleware(unauthReq);
    expect(unauthRes.status).toBe(307);
    expect(unauthRes.headers.get("location")).toBe(
      "https://ngheke.vn/admin/login?next=%2Fadmin%2Freports%3Fstatus%3DOPEN",
    );
    expect(unauthRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(unauthRes.headers.get("cache-control")).toBe("private, no-store");

    // Trang /admin/login không bị lặp redirect, vẫn gắn header noindex/no-store
    const loginReq = new NextRequest("https://ngheke.vn/admin/login");
    const loginRes = await middleware(loginReq);
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(loginRes.headers.get("cache-control")).toBe("private, no-store");

    // Đã có cookie ngheke_admin_token -> cho đi qua và vẫn gắn header noindex/no-store
    const authedReq = new NextRequest("https://ngheke.vn/admin/reports", {
      headers: { cookie: "ngheke_admin_token=valid-admin-jwt" },
    });
    const authedRes = await middleware(authedReq);
    expect(authedRes.status).toBe(200);
    expect(authedRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(authedRes.headers.get("cache-control")).toBe("private, no-store");

    // Metadata của trang reports và metrics đều đặt noindex, nofollow
    expect(adminReportsMetadata.robots).toEqual({ index: false, follow: false });
    expect(adminMetricsMetadata.robots).toEqual({ index: false, follow: false });
  });

  it("POST/DELETE /api/admin/session đổi TOTP 6 số qua POST /admin/totp/session sang admin_session 8h (không lưu ngheke_admin_totp) và hỗ trợ adminSession + refreshToken trực tiếp", async () => {
    process.env.API_INTERNAL_BASE_URL = "https://api.internal.ngheke.vn";
    const sameOriginHeaders = {
      "Content-Type": "application/json",
      Host: "ngheke.vn",
      Origin: "https://ngheke.vn",
      "Sec-Fetch-Site": "same-origin",
    };

    // 1. Đổi TOTP bị API từ chối 403 -> từ chối, không set cookie
    globalThis.fetch = vi.fn(async () => new Response("Forbidden", { status: 403 })) as unknown as typeof fetch;
    const rejectedRes = await postAdminSession(
      new Request("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: sameOriginHeaders,
        body: JSON.stringify({ accessToken: "admin-token-1", totpCode: "123456" }),
      }),
    );
    expect(rejectedRes.status).toBe(403);
    expect(rejectedRes.headers.getSetCookie()).toHaveLength(0);

    // 2. Đổi TOTP 6 số thành công qua POST /admin/totp/session -> set ngheke_admin_token (Max-Age=900), ngheke_admin_refresh & ngheke_admin_session, KHÔNG lưu totpCode vào ngheke_admin_totp
    const totpExchangeSpy = vi.fn(async () =>
      new Response(
        JSON.stringify({
          admin_session: "signed-8h-admin-session.hmacsig",
          expires_in_sec: 28800,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    globalThis.fetch = totpExchangeSpy as unknown as typeof fetch;

    const okTotpRes = await postAdminSession(
      new Request("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: sameOriginHeaders,
        body: JSON.stringify({
          accessToken: "admin-token-1",
          refreshToken: "admin-refresh-1",
          totpCode: "654321",
        }),
      }),
    );
    expect(okTotpRes.status).toBe(200);
    expect(totpExchangeSpy).toHaveBeenCalledWith(
      "https://api.internal.ngheke.vn/admin/totp/session",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer admin-token-1",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ code: "654321" }),
      }),
    );
    const totpCookies = okTotpRes.headers.getSetCookie();
    expect(
      totpCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_token=admin-token-1") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax") &&
          c.includes("Max-Age=900") &&
          c.includes("Path=/admin"),
      ),
    ).toBe(true);
    expect(
      totpCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_refresh=admin-refresh-1") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax") &&
          c.includes("Path=/admin"),
      ),
    ).toBe(true);
    expect(
      totpCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_refresh=admin-refresh-1") &&
          c.includes("Path=/api/admin"),
      ),
    ).toBe(true);
    expect(
      totpCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_session=signed-8h-admin-session.hmacsig") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax") &&
          c.includes("Path=/admin"),
      ),
    ).toBe(true);
    expect(
      totpCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_session=signed-8h-admin-session.hmacsig") &&
          c.includes("Path=/api/admin"),
      ),
    ).toBe(true);
    // Tuyệt đối không lưu mã TOTP 6 số vào cookie ngheke_admin_totp
    expect(totpCookies.some((c) => c.includes("654321"))).toBe(false);
    expect(
      totpCookies.some((c) => c.startsWith("ngheke_admin_totp=") && !c.startsWith("ngheke_admin_totp=;")),
    ).toBe(false);

    // 3. Đăng nhập trực tiếp bằng { accessToken, adminSession } -> xác minh qua GET /admin/metrics
    const sessionVerifySpy = vi.fn(async () =>
      new Response(
        JSON.stringify({
          weekly_completed_reads: 10,
          dau: 5,
          mau: 20,
          total_unlocks_7d: 8,
          field_unlock_ratio_7d: 0.5,
          location_consent_rate: 0.8,
          pending_moderation_count: 1,
          median_moderation_wait_minutes: 30,
          open_urgent_reports_count: 0,
          generated_at: "2026-11-24T09:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    globalThis.fetch = sessionVerifySpy as unknown as typeof fetch;

    const okSessionRes = await postAdminSession(
      new Request("https://ngheke.vn/api/admin/session", {
        method: "POST",
        headers: sameOriginHeaders,
        body: JSON.stringify({
          accessToken: "admin-token-2",
          adminSession: "existing-session-token",
        }),
      }),
    );
    expect(okSessionRes.status).toBe(200);
    expect(sessionVerifySpy).toHaveBeenCalledWith(
      "https://api.internal.ngheke.vn/admin/metrics",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer admin-token-2",
          "x-admin-session": "existing-session-token",
        }),
      }),
    );
    const sessionCookies = okSessionRes.headers.getSetCookie();
    expect(
      sessionCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_token=admin-token-2") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax") &&
          c.includes("Path=/admin"),
      ),
    ).toBe(true);
    expect(
      sessionCookies.some(
        (c) =>
          c.startsWith("ngheke_admin_session=existing-session-token") &&
          c.includes("HttpOnly") &&
          c.includes("SameSite=Lax") &&
          c.includes("Path=/admin"),
      ),
    ).toBe(true);

    // 4. DELETE xóa cookie đăng xuất (yêu cầu cùng origin)
    const logoutRes = await deleteAdminSession(
      new Request("https://ngheke.vn/api/admin/session", {
        method: "DELETE",
        headers: {
          Host: "ngheke.vn",
          Origin: "https://ngheke.vn",
          "Sec-Fetch-Site": "same-origin",
        },
      }),
    );
    expect(logoutRes.status).toBe(200);
    const clearedCookies = logoutRes.headers.getSetCookie();
    expect(clearedCookies.some((c) => c.startsWith("ngheke_admin_token=;") && c.includes("Max-Age=0"))).toBe(
      true,
    );
    expect(
      clearedCookies.some((c) => c.startsWith("ngheke_admin_refresh=;") && c.includes("Max-Age=0")),
    ).toBe(true);
    expect(
      clearedCookies.some((c) => c.startsWith("ngheke_admin_session=;") && c.includes("Max-Age=0")),
    ).toBe(true);
  });

  it("proxy /api/admin/moderation/[...path] chặn path lạ 400, thiếu cookie 401, forward chuẩn khi có cookie và /admin/queue fail-closed ở production", async () => {
    process.env.API_INTERNAL_BASE_URL = "https://api.internal.ngheke.vn";
    const upstreamSpy = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.includes("/admin/moderation/queue")) {
        return new Response(JSON.stringify({ items: [{ job_id: "11111111-1111-4111-8111-111111111111" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (target.endsWith("/admin/moderation/jobs/11111111-1111-4111-8111-111111111111/decision") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            job_id: "11111111-1111-4111-8111-111111111111",
            story_id: "22222222-2222-4222-8222-222222222222",
            story_status: "PUBLISHED",
            ai_agreed: true,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), { status: 404 });
    });
    globalThis.fetch = upstreamSpy as unknown as typeof fetch;

    // 1. Chặn path traversal / path lạ -> 400 (không gọi upstream)
    for (const badSegments of [
      ["..", "metrics"],
      ["metrics"],
      ["jobs", "not-a-uuid"],
      ["jobs", "11111111-1111-4111-8111-111111111111", "secret"],
    ]) {
      const badRes = await getAdminModerationProxy(
        new Request("https://ngheke.vn/api/admin/moderation/bad"),
        { params: Promise.resolve({ path: badSegments }) },
      );
      expect(badRes.status).toBe(400);
      expect(badRes.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(upstreamSpy).not.toHaveBeenCalled();

    // 2. Thiếu cookie ngheke_admin_token -> 401 (không gọi upstream)
    const unauthRes = await getAdminModerationProxy(
      new Request("https://ngheke.vn/api/admin/moderation/queue"),
      { params: Promise.resolve({ path: ["queue"] }) },
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("cache-control")).toBe("private, no-store");
    expect(upstreamSpy).not.toHaveBeenCalled();

    // 3. Có HttpOnly cookie ngheke_admin_token & ngheke_admin_session -> forward GET queue & POST decision
    cookiesMock.mockResolvedValue({
      get: (name: string) => {
        if (name === "ngheke_admin_token") return { value: "proxy-bearer-jwt" };
        if (name === "ngheke_admin_session") return { value: "proxy-session-sig" };
        return undefined;
      },
    });

    const okQueueRes = await getAdminModerationProxy(
      new Request("https://ngheke.vn/api/admin/moderation/queue?status=SCORED&limit=25&evil=1"),
      { params: Promise.resolve({ path: ["queue"] }) },
    );
    expect(okQueueRes.status).toBe(200);
    expect(okQueueRes.headers.get("cache-control")).toBe("private, no-store");
    expect(await okQueueRes.json()).toEqual({
      items: [{ job_id: "11111111-1111-4111-8111-111111111111" }],
    });
    expect(upstreamSpy).toHaveBeenCalledWith(
      "https://api.internal.ngheke.vn/admin/moderation/queue?status=SCORED&limit=25",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer proxy-bearer-jwt",
          "x-admin-session": "proxy-session-sig",
        }),
      }),
    );

    const okDecisionRes = await postAdminModerationProxy(
      new Request(
        "https://ngheke.vn/api/admin/moderation/jobs/11111111-1111-4111-8111-111111111111/decision",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Host: "ngheke.vn",
            Origin: "https://ngheke.vn",
            "Sec-Fetch-Site": "same-origin",
          },
          body: JSON.stringify({ verdict: "APPROVE", note: "Đã kiểm tra." }),
        },
      ),
      {
        params: Promise.resolve({
          path: ["jobs", "11111111-1111-4111-8111-111111111111", "decision"],
        }),
      },
    );
    expect(okDecisionRes.status).toBe(201);
    expect(okDecisionRes.headers.get("cache-control")).toBe("private, no-store");
    expect(await okDecisionRes.json()).toMatchObject({ story_status: "PUBLISHED" });
    expect(upstreamSpy).toHaveBeenCalledWith(
      "https://api.internal.ngheke.vn/admin/moderation/jobs/11111111-1111-4111-8111-111111111111/decision",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer proxy-bearer-jwt",
          "x-admin-session": "proxy-session-sig",
          "Content-Type": "application/json",
        }),
      }),
    );

    // 4. Trang /admin/queue: metadata noindex, live mode không lộ bài mẫu, production thiếu API_INTERNAL_BASE_URL -> fail-closed
    expect(adminQueueMetadata.robots).toEqual({ index: false, follow: false });
    const liveQueueHtml = renderToStaticMarkup(AdminModerationQueuePage());
    expect(liveQueueHtml).toContain("Đang tải hàng duyệt từ API quản trị");
    expect(liveQueueHtml).not.toContain("Ngọn hải đăng trên đảo Song Tử Tây");
    expect(liveQueueHtml).not.toContain("api.internal.ngheke.vn");

    delete process.env.API_INTERNAL_BASE_URL;
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://public.ngheke.vn";
    vi.stubEnv("NODE_ENV", "production");
    try {
      const prodUnconfigProxyRes = await getAdminModerationProxy(
        new Request("https://ngheke.vn/api/admin/moderation/queue"),
        { params: Promise.resolve({ path: ["queue"] }) },
      );
      expect(prodUnconfigProxyRes.status).toBe(503);

      const prodQueueHtml = renderToStaticMarkup(AdminModerationQueuePage());
      expect(prodQueueHtml).toContain('role="alert"');
      expect(prodQueueHtml).toContain("API_INTERNAL_BASE_URL");
      expect(prodQueueHtml).not.toContain("Ngọn hải đăng trên đảo Song Tử Tây");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("fetchAdminMetrics & fetchAdminReports khớp đúng schema API thật, không ngụy trang dữ liệu mẫu khi lỗi, và fail-closed ở production", async () => {
    process.env.API_INTERNAL_BASE_URL = "https://api.internal.ngheke.vn";

    // 1. Khi API lỗi HTTP 500 -> metrics === null / items === [], isSample === false, có error
    globalThis.fetch = vi.fn(async () => new Response("Internal Error", { status: 500 })) as unknown as typeof fetch;

    const failedMetrics = await fetchAdminMetrics();
    expect(failedMetrics.metrics).toBeNull();
    expect(failedMetrics.isSample).toBe(false);
    expect(failedMetrics.error).toContain("HTTP 500");

    const failedMetricsHtml = renderToStaticMarkup(await AdminMetricsPage());
    expect(failedMetricsHtml).toContain("Không tải được bảng chỉ số vận hành");
    expect(failedMetricsHtml).not.toContain("418");

    const failedReports = await fetchAdminReports();
    expect(failedReports.items).toEqual([]);
    expect(failedReports.isSample).toBe(false);
    expect(failedReports.error).toContain("HTTP 500");

    // 2. Khi API trả đúng AdminMetricsResponseSchema & báo cáo thật (không suy diễn autoHidden)
    const liveFetchSpy = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.endsWith("/admin/metrics")) {
        return new Response(
          JSON.stringify({
            weekly_completed_reads: 777,
            dau: 90,
            mau: 450,
            total_unlocks_7d: 320,
            field_unlock_ratio_7d: 0.425,
            location_consent_rate: 0.81,
            pending_moderation_count: 6,
            median_moderation_wait_minutes: 150,
            open_urgent_reports_count: 3,
            generated_at: "2026-11-24T09:15:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          items: [
            {
              id: "rep-live-1",
              reporter_id: "11111111-1111-4111-8111-111111111111",
              target_type: "STORY",
              target_id: "22222222-2222-4222-8222-222222222222",
              target_title: "Truyện báo cáo khẩn chưa bị tự ẩn",
              target_slug: "truyen-bao-cao-khan",
              story_status: "PUBLISHED",
              story_auto_hidden: false,
              reason_code: "ABOUT_ME_OR_MY_PLACE",
              note: "Người báo cáo đã bị thu hồi quyền tự ẩn.",
              status: "OPEN",
              priority: 1,
              created_at: "2026-11-24T01:00:00.000Z",
              sla_deadline_at: "2026-11-25T01:00:00.000Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    globalThis.fetch = liveFetchSpy as unknown as typeof fetch;

    cookiesMock.mockResolvedValue({
      get: (name: string) => {
        if (name === "ngheke_admin_token") return { value: "live-bearer-jwt" };
        if (name === "ngheke_admin_session") return { value: "live-session-sig" };
        return undefined;
      },
    });

    const liveMetricsHtml = renderToStaticMarkup(await AdminMetricsPage());
    expect(liveMetricsHtml).toContain("777");
    expect(liveMetricsHtml).toContain("90 / 450");
    expect(liveMetricsHtml).toContain("42.5%");
    expect(liveMetricsHtml).toContain("81.0%");
    expect(liveMetricsHtml).toContain("2.5g"); // 150 phút / 60 = 2.5g
    expect(liveMetricsHtml).toContain("150 phút");
    expectPhase1ACompliantHtml(liveMetricsHtml);

    const liveReports = await fetchAdminReports();
    expect(liveReports.items).toHaveLength(1);
    expect(liveReports.items[0]?.autoHidden).toBe(false);
    expect(liveReports.items[0]?.targetTitle).toBe("Truyện báo cáo khẩn chưa bị tự ẩn");
    expect(liveReports.items[0]?.targetSlug).toBe("truyen-bao-cao-khan");
    expect(liveReports.items[0]?.storyStatus).toBe("PUBLISHED");
    expect(liveReports.items[0]?.priority).toBe(1);
    expect(liveReports.items[0]?.slaDeadlineAt).toBe("2026-11-25T01:00:00.000Z");

    const liveReportsHtml = renderToStaticMarkup(await AdminReportsPage());
    expect(liveReportsHtml).not.toContain("Đã tự tạm ẩn khỏi bản đồ");
    expect(liveReportsHtml).toContain("PUBLISHED");
    expect(liveFetchSpy).toHaveBeenCalledWith(
      "https://api.internal.ngheke.vn/admin/reports",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer live-bearer-jwt",
          "x-admin-session": "live-session-sig",
        }),
      }),
    );

    // 3. Fail-closed ở production khi thiếu API_INTERNAL_BASE_URL
    delete process.env.API_INTERNAL_BASE_URL;
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://public.ngheke.vn";
    vi.stubEnv("NODE_ENV", "production");
    try {
      const prodMetrics = await fetchAdminMetrics();
      expect(prodMetrics.metrics).toBeNull();
      expect(prodMetrics.isSample).toBe(false);
      expect(prodMetrics.error).toContain("API_INTERNAL_BASE_URL");

      const prodReports = await fetchAdminReports();
      expect(prodReports.items).toEqual([]);
      expect(prodReports.isSample).toBe(false);
      expect(prodReports.error).toContain("API_INTERNAL_BASE_URL");

      expect(await fetchPublicStoryPreview("tieng-rao-banh-gio-dem-mua-pho-co")).toBeNull();
      const prodPlace = await fetchPlaceStories("01");
      expect(prodPlace.items).toEqual([]);
      expect(prodPlace.is_sample).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("chế độ dữ liệu mẫu ở dev: SSR /admin/reports ưu tiên ABOUT_ME_OR_MY_PLACE & ILLEGAL; /admin/metrics đủ khối Sao Bắc Đẩu", async () => {
    delete process.env.API_INTERNAL_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;

    const reportsEl = await AdminReportsPage();
    const reportsHtml = renderToStaticMarkup(reportsEl);
    const idxAboutMe = reportsHtml.indexOf('data-reason-code="ABOUT_ME_OR_MY_PLACE"');
    const idxIllegal = reportsHtml.indexOf('data-reason-code="ILLEGAL"');
    const idxSpam = reportsHtml.indexOf('data-reason-code="SPAM"');
    expect(idxAboutMe).toBeGreaterThan(-1);
    expect(idxIllegal).toBeGreaterThan(idxAboutMe);
    expect(idxSpam).toBeGreaterThan(idxIllegal);
    expect(reportsHtml).toContain("SLA 24");
    expectPhase1ACompliantHtml(reportsHtml);

    const sorted = sortAdminReportsByPriority([
      {
        id: "r1",
        targetType: "STORY",
        targetId: "s1",
        targetTitle: "Spam",
        targetSlug: null,
        storyStatus: "PUBLISHED",
        reasonCode: "SPAM",
        note: null,
        status: "OPEN",
        priority: 3,
        autoHidden: false,
        reporterLabel: "u1",
        provinceName: "Hà Nội",
        createdAt: "2026-11-24T01:00:00.000Z",
        slaDeadlineAt: "2026-11-25T01:00:00.000Z",
      },
      {
        id: "r2",
        targetType: "STORY",
        targetId: "s2",
        targetTitle: "Illegal",
        targetSlug: null,
        storyStatus: "PUBLISHED",
        reasonCode: "ILLEGAL",
        note: null,
        status: "OPEN",
        priority: 2,
        autoHidden: false,
        reporterLabel: "u2",
        provinceName: "Huế",
        createdAt: "2026-11-24T02:00:00.000Z",
        slaDeadlineAt: "2026-11-25T02:00:00.000Z",
      },
      {
        id: "r3",
        targetType: "STORY",
        targetId: "s3",
        targetTitle: "Home",
        targetSlug: null,
        storyStatus: "HIDDEN_PENDING_REVIEW",
        reasonCode: "ABOUT_ME_OR_MY_PLACE",
        note: null,
        status: "OPEN",
        priority: 1,
        autoHidden: true,
        reporterLabel: "u3",
        provinceName: "Hà Nội",
        createdAt: "2026-11-24T03:00:00.000Z",
        slaDeadlineAt: "2026-11-25T03:00:00.000Z",
      },
    ]);
    expect(sorted.map((r) => r.reasonCode)).toEqual([
      "ABOUT_ME_OR_MY_PLACE",
      "ILLEGAL",
      "SPAM",
    ]);

    const metricsEl = await AdminMetricsPage();
    const metricsHtml = renderToStaticMarkup(metricsEl);
    expect(metricsHtml).toContain("Sao Bắc Đẩu");
    expect(metricsHtml).toContain("Truyện đọc trọn vẹn / tuần");
    expect(metricsHtml).toContain("DAU / MAU");
    expect(metricsHtml).toContain("Tỷ lệ mở khóa thực địa");
    expect(metricsHtml).toContain("Hàng chờ duyệt");
    expect(metricsHtml).toContain("4.5g");
    expectPhase1ACompliantHtml(metricsHtml);
  });
});
