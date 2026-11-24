import { BUSINESS_RULES } from "@nghe-ke/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  buildWardSlug,
  fetchPublicStoryPreview,
  ORIGIN_DECLARATION_LABELS,
  provinceToSlug,
  readLegalSiteConfig,
  STORY_CATEGORY_LABELS,
  serializeSafeJsonLd,
} from "../../../lib/public-api";

export const revalidate = 300;

function truncateDescription(text: string, maxChars = 160): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= maxChars) return compact;
  return `${compact.slice(0, maxChars - 1).trimEnd()}…`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = await fetchPublicStoryPreview(slug);
  if (!story) {
    return {
      title: "Không tìm thấy câu chuyện — Nghe Kể",
      robots: { index: false, follow: false },
    };
  }

  const config = readLegalSiteConfig();
  const canonicalUrl = `${config.siteUrl}/truyen/${encodeURIComponent(story.slug)}`;
  const description = truncateDescription(story.hook_preview);
  const title = `${story.title} — ${story.ward_display_name}, ${story.province_name} | Nghe Kể`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "article",
      url: canonicalUrl,
      title: story.title,
      description,
      siteName: "Nghe Kể",
      locale: "vi_VN",
      publishedTime: story.published_at ?? undefined,
      images: [
        {
          url: `${canonicalUrl}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: story.title,
        },
      ],
    },
  };
}

export default async function StoryPreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = await fetchPublicStoryPreview(slug);
  if (!story) {
    notFound();
  }

  const config = readLegalSiteConfig();
  const provinceSlug = provinceToSlug(story.province_code);
  const wardSlug = buildWardSlug(story.ward_display_name, story.ward_code);
  const canonicalUrl = `${config.siteUrl}/truyen/${encodeURIComponent(story.slug)}`;
  const fallbackDeepLink = `ngheke://truyen/${encodeURIComponent(story.slug)}`;
  const previewPct = Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100);
  const readingMinutes = Math.max(1, Math.round(story.reading_time_sec / 60));
  const unlockDomLua = story.unlock_options.dom_lua_price;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: story.title,
    description: truncateDescription(story.hook_preview),
    inLanguage: "vi-VN",
    url: canonicalUrl,
    datePublished: story.published_at ?? undefined,
    image: `${canonicalUrl}/opengraph-image`,
    author: {
      "@type": "Person",
      name: story.author.display_name,
    },
    publisher: {
      "@type": "Organization",
      name: "Nghe Kể",
      url: config.siteUrl,
    },
    contentLocation: {
      "@type": "Place",
      name: `${story.place_label}, ${story.ward_display_name}, ${story.province_name}`,
    },
  };

  const safeJsonLd = serializeSafeJsonLd(jsonLd);

  return (
    <main style={{ maxWidth: 820, margin: "0 auto", padding: "32px 20px 80px" }}>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD đã escape ký tự '<' thành '\u003c' để chống XSS
        dangerouslySetInnerHTML={{ __html: safeJsonLd }}
      />

      <nav
        aria-label="Đường dẫn vị trí"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          fontSize: 14,
          color: "var(--text-muted)",
          marginBottom: 20,
        }}
      >
        <a href="/">Nghe Kể</a>
        <span>/</span>
        <a href={`/tinh/${provinceSlug}`}>{story.province_name}</a>
        <span>/</span>
        <a href={`/tinh/${provinceSlug}/${wardSlug}`}>{story.ward_display_name}</a>
      </nav>

      <article
        style={{
          background: "var(--surface-card)",
          border: "1px solid var(--border-warm)",
          borderRadius: 18,
          padding: "28px 28px 32px",
        }}
      >
        <header style={{ borderBottom: "1px solid var(--border-warm)", paddingBottom: 18 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "#efe6d0",
                color: "var(--accent-amber-accessible)",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {STORY_CATEGORY_LABELS[story.category]}
            </span>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "#f3f4f6",
                color: "var(--text-ink)",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {ORIGIN_DECLARATION_LABELS[story.origin_declaration]}
            </span>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: story.location_type === "FUZZY_ZONE" ? "#fef3c7" : "#dcfce7",
                color:
                  story.location_type === "FUZZY_ZONE"
                    ? "var(--accent-amber-accessible)"
                    : "var(--accent-jade)",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {story.location_type === "FUZZY_ZONE"
                ? `Vùng mờ bảo vệ riêng tư (~${story.unlock_radius_m} m)`
                : `Địa danh công cộng (~${story.unlock_radius_m} m)`}
            </span>
          </div>

          <h1 style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.35rem)", margin: "0 0 10px" }}>
            {story.title}
          </h1>

          <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
            📍 {story.place_label} · {story.ward_display_name}, {story.province_name}
          </p>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
            Người kể: <strong>{story.author.display_name}</strong> · Khoảng {story.word_count} từ (
            {readingMinutes} phút đọc) · Bản đọc thử {previewPct}%
          </p>
        </header>

        {/* Chỉ hiển thị đúng 20% đoạn mở đầu kèm lớp mờ dần */}
        <section
          aria-label="Đoạn đọc thử 20 phần trăm"
          style={{ position: "relative", marginTop: 22, paddingBottom: 32 }}
        >
          <div
            style={{
              fontFamily: '"Lora", "Literata", Georgia, serif',
              fontSize: 18,
              lineHeight: 1.8,
              whiteSpace: "pre-line",
              color: "var(--text-ink)",
            }}
          >
            {story.hook_preview}
          </div>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 68,
              background:
                "linear-gradient(to bottom, rgba(255, 253, 249, 0), rgba(255, 253, 249, 0.96) 80%)",
              pointerEvents: "none",
            }}
          />
        </section>

        {/* Khung mời mở ứng dụng + liên kết dự phòng ngheke:// cho trình duyệt nhúng Zalo/Facebook */}
        <section
          aria-label="Mở trọn vẹn trong ứng dụng Nghe Kể"
          style={{
            marginTop: 8,
            background: "var(--bg-giay-do)",
            border: "1px solid var(--border-warm)",
            borderRadius: 14,
            padding: 22,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 20 }}>
            Phần còn lại của câu chuyện nằm ở chính nơi này
          </h2>
          <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
            Bạn vừa đọc {previewPct}% mở đầu miễn phí. Mở ứng dụng Nghe Kể để mở khóa trọn vẹn{" "}
            <strong>0 đồng</strong> khi đặt chân tới khu vực câu chuyện (bán kính{" "}
            {story.unlock_radius_m} m)
            {unlockDomLua !== null ? (
              <>
                , hoặc mở từ xa bằng <strong>{unlockDomLua} Đốm Lửa</strong> (điểm thưởng miễn phí
                từ nhiệm vụ hằng ngày).
              </>
            ) : (
              "."
            )}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 4 }}>
            <a
              href={fallbackDeepLink}
              style={{
                display: "inline-block",
                padding: "12px 20px",
                borderRadius: 10,
                background: "var(--lacquer-red)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 15,
                textDecoration: "none",
              }}
            >
              Mở trong ứng dụng Nghe Kể
            </a>

            {config.appStoreUrl ? (
              <a
                href={config.appStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-block",
                  padding: "12px 18px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  background: "var(--surface-card)",
                  color: "var(--text-ink)",
                  fontWeight: 600,
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                Tải trên App Store
              </a>
            ) : null}

            {config.playStoreUrl ? (
              <a
                href={config.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-block",
                  padding: "12px 18px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  background: "var(--surface-card)",
                  color: "var(--text-ink)",
                  fontWeight: 600,
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                Tải trên Google Play
              </a>
            ) : null}

            {!config.appStoreUrl && !config.playStoreUrl ? (
              <a
                href="/"
                style={{
                  display: "inline-block",
                  padding: "12px 18px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  background: "var(--surface-card)",
                  color: "var(--accent-amber-accessible)",
                  fontWeight: 600,
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                Đăng ký nhận tin khi app ra mắt
              </a>
            ) : null}
          </div>

          <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
            Nếu mở từ trình duyệt trong Zalo hoặc Facebook và ứng dụng chưa tự chuyển, hãy chạm nút{" "}
            <strong>Mở trong ứng dụng Nghe Kể</strong> ở trên.
          </p>
        </section>
      </article>

      <footer
        style={{
          marginTop: 24,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 12,
          fontSize: 13,
          color: "var(--text-muted)",
        }}
      >
        <a href={`/tinh/${provinceSlug}`}>← Xem thêm chuyện kể tại {story.province_name}</a>
        <a href={`/lien-he-khan?story=${encodeURIComponent(canonicalUrl)}`}>
          Câu chuyện liên quan đến bạn hoặc nơi ở của bạn? Phản ánh khẩn (xử lý trong{" "}
          {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ)
        </a>
      </footer>
    </main>
  );
}
