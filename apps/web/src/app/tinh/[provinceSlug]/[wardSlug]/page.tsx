import { BUSINESS_RULES } from "@nghe-ke/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  buildWardSlug,
  extractWardCodeFromSlug,
  fetchPlaceStories,
  findProvinceBySlug,
  formatProvinceFullName,
  getSiteUrl,
  ORIGIN_DECLARATION_LABELS,
  provinceToSlug,
  STORY_CATEGORY_LABELS,
  toVietnameseSlug,
} from "../../../../lib/public-api";

export const revalidate = 300;

const VALID_WARD_SLUG_PATTERN = /^[a-z0-9-]{2,120}$/;

function humanizeWardSlug(wardSlug: string): string {
  const withoutTrailingCode = wardSlug.replace(/-\d{3,8}$/, "");
  return withoutTrailingCode
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ provinceSlug: string; wardSlug: string }>;
}): Promise<Metadata> {
  const { provinceSlug, wardSlug } = await params;
  const province = findProvinceBySlug(provinceSlug);
  if (!province || !VALID_WARD_SLUG_PATTERN.test(wardSlug)) {
    return {
      title: "Không tìm thấy địa phương — Nghe Kể",
      robots: { index: false, follow: false },
    };
  }

  const wardCode = extractWardCodeFromSlug(wardSlug);
  const placePage = await fetchPlaceStories(province.code, { wardCode });
  const normalizedSlug = toVietnameseSlug(wardSlug);
  const matching = wardCode
    ? placePage.items
    : placePage.items.filter((item) => toVietnameseSlug(item.ward_display_name) === normalizedSlug);

  const resolvedWardCode = matching[0]?.ward_code ?? wardCode;
  const resolvedWardLabel = matching[0]?.ward_display_name ?? humanizeWardSlug(wardSlug);
  const hasConfirmedWard = matching.length > 0;
  const fullProvince = formatProvinceFullName(province);
  const canonicalWardSlug = resolvedWardCode
    ? buildWardSlug(resolvedWardLabel, resolvedWardCode)
    : buildWardSlug(resolvedWardLabel, null);
  const canonical = `${getSiteUrl()}/tinh/${provinceToSlug(province)}/${canonicalWardSlug}`;

  return {
    title: `Chuyện kể tại ${resolvedWardLabel}, ${fullProvince} — Nghe Kể`,
    description: `Tổng hợp câu chuyện địa phương tại ${resolvedWardLabel}, ${fullProvince} trên Nghe Kể. Đọc thử ${Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100)}% miễn phí và mở khóa thực địa.`,
    alternates: { canonical },
    ...(hasConfirmedWard ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function WardStoriesPage({
  params,
}: {
  params: Promise<{ provinceSlug: string; wardSlug: string }>;
}) {
  const { provinceSlug, wardSlug } = await params;
  const province = findProvinceBySlug(provinceSlug);
  if (!province || !VALID_WARD_SLUG_PATTERN.test(wardSlug)) {
    notFound();
  }

  const canonicalProvinceSlug = provinceToSlug(province);
  const fullProvince = formatProvinceFullName(province);
  const wardCode = extractWardCodeFromSlug(wardSlug);
  const placePage = await fetchPlaceStories(province.code, { wardCode });
  const normalizedWardSlug = toVietnameseSlug(wardSlug);

  const stories = wardCode
    ? placePage.items
    : placePage.items.filter(
        (item) => toVietnameseSlug(item.ward_display_name) === normalizedWardSlug,
      );

  const resolvedWardCode = stories[0]?.ward_code ?? wardCode;
  const wardLabel = stories[0]?.ward_display_name ?? humanizeWardSlug(wardSlug);
  const previewPct = Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100);

  return (
    <main id="main-content" style={{ maxWidth: 920, margin: "0 auto", padding: "32px 20px 80px" }}>
      <nav
        aria-label="Đường dẫn vị trí"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          fontSize: 14,
          color: "var(--text-muted)",
          marginBottom: 16,
        }}
      >
        <a href="/">Nghe Kể</a>
        <span>/</span>
        <a href={`/tinh/${canonicalProvinceSlug}`}>{fullProvince}</a>
        <span>/</span>
        <span>{wardLabel}</span>
      </nav>

      <header
        style={{
          background: "var(--surface-card)",
          border: "1px solid var(--border-warm)",
          borderRadius: 16,
          padding: 24,
          marginBottom: 24,
        }}
      >
        <p
          style={{
            margin: "0 0 8px",
            fontSize: 13,
            fontWeight: 700,
            color: "var(--accent-amber-accessible)",
          }}
        >
          Phường / Xã / Đặc khu trực thuộc {fullProvince}
          {resolvedWardCode ? ` · Mã địa phương ${resolvedWardCode}` : ""}
        </p>
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(1.65rem, 3.5vw, 2.3rem)" }}>
          Chuyện kể tại {wardLabel}, {province.name}
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
          Mỗi câu chuyện gắn với một vùng đất cụ thể, cho đọc thử {previewPct}% mở đầu và mở trọn vẹn
          khi bạn ghé thăm ngoài thực địa trong ứng dụng Nghe Kể.
        </p>
      </header>

      {stories.length === 0 ? (
        <section
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 16,
            padding: 24,
          }}
        >
          <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>
            Chưa có câu chuyện công khai tại {wardLabel}
          </h2>
          <p style={{ margin: "0 0 14px", color: "var(--text-muted)", fontSize: 15 }}>
            Bạn biết một ký ức hay giai thoại về {wardLabel}, {province.name}? Mở ứng dụng Nghe Kể để
            đăng câu chuyện đầu tiên cho khu vực này.
          </p>
          <a href={`/tinh/${canonicalProvinceSlug}`}>← Xem tất cả chuyện kể tại {fullProvince}</a>
        </section>
      ) : (
        <section
          aria-label="Danh sách câu chuyện tại phường xã"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            gap: 18,
          }}
        >
          {stories.map((story) => (
            <article
              key={story.id}
              style={{
                background: "var(--surface-card)",
                border: "1px solid var(--border-warm)",
                borderRadius: 14,
                padding: 20,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ fontSize: 12, color: "var(--accent-amber-accessible)", fontWeight: 700 }}>
                {STORY_CATEGORY_LABELS[story.category]} ·{" "}
                {ORIGIN_DECLARATION_LABELS[story.origin_declaration]}
              </div>
              <h2 style={{ margin: 0, fontSize: 20 }}>
                <a
                  href={`/truyen/${encodeURIComponent(story.slug)}`}
                  style={{ textDecoration: "none" }}
                >
                  {story.title}
                </a>
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                📍 {story.place_label}
              </p>
              <p style={{ margin: 0, fontSize: 14 }}>{story.hook_preview}</p>
              <div style={{ marginTop: "auto", paddingTop: 8, fontSize: 13 }}>
                <a href={`/truyen/${encodeURIComponent(story.slug)}`}>
                  Đọc thử {previewPct}% &amp; mở trong app →
                </a>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
