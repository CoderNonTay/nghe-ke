import { BUSINESS_RULES, SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  buildWardSlug,
  fetchPlaceStories,
  findProvinceBySlug,
  formatProvinceFullName,
  getSiteUrl,
  ORIGIN_DECLARATION_LABELS,
  provinceToSlug,
  STORY_CATEGORY_LABELS,
} from "../../../lib/public-api";

export const revalidate = 300;

export function generateStaticParams() {
  return VIETNAM_PROVINCES.map((province) => ({
    provinceSlug: provinceToSlug(province),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ provinceSlug: string }>;
}): Promise<Metadata> {
  const { provinceSlug } = await params;
  const province = findProvinceBySlug(provinceSlug);
  if (!province) {
    return {
      title: "Không tìm thấy tỉnh/thành — Nghe Kể",
      robots: { index: false, follow: false },
    };
  }

  const canonicalSlug = provinceToSlug(province);
  const fullName = formatProvinceFullName(province);
  const siteUrl = getSiteUrl();

  return {
    title: `Chuyện kể tại ${fullName} — Nghe Kể`,
    description: `Khám phá kho chuyện kể gắn với địa điểm tại ${fullName} trên bản đồ ${VIETNAM_PROVINCES.length} tỉnh/thành Việt Nam của Nghe Kể.`,
    alternates: {
      canonical: `${siteUrl}/tinh/${canonicalSlug}`,
    },
  };
}

export default async function ProvinceStoriesPage({
  params,
}: {
  params: Promise<{ provinceSlug: string }>;
}) {
  const { provinceSlug } = await params;
  const province = findProvinceBySlug(provinceSlug);
  if (!province) {
    notFound();
  }

  const canonicalSlug = provinceToSlug(province);
  const fullName = formatProvinceFullName(province);
  const placePage = await fetchPlaceStories(province.code);
  const sovereigntyHighlight = SOVEREIGNTY_LABELS.filter((s) => s.provinceCode === province.code);

  const uniqueWards = new Map<string, { label: string; slug: string }>();
  for (const story of placePage.items) {
    const wardSlug = buildWardSlug(story.ward_display_name, story.ward_code);
    if (!uniqueWards.has(wardSlug)) {
      uniqueWards.set(wardSlug, { label: story.ward_display_name, slug: wardSlug });
    }
  }

  const previewPct = Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100);

  return (
    <main id="main-content" style={{ maxWidth: 960, margin: "0 auto", padding: "32px 20px 80px" }}>
      <nav
        aria-label="Đường dẫn vị trí"
        style={{ display: "flex", gap: 8, fontSize: 14, color: "var(--text-muted)", marginBottom: 16 }}
      >
        <a href="/">Nghe Kể</a>
        <span>/</span>
        <span>{fullName}</span>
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
          Bản đồ {VIETNAM_PROVINCES.length} tỉnh/thành Việt Nam · Đơn vị hành chính 2 cấp (Tỉnh/Thành
          phố → Phường/Xã/Đặc khu)
        </p>
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(1.75rem, 3.8vw, 2.5rem)" }}>
          Chuyện kể tại {fullName}
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
          Đọc thử {previewPct}% mở đầu ngay trên web và mở trọn vẹn miễn phí khi đặt chân tới địa điểm
          trong ứng dụng Nghe Kể.
        </p>
        {province.mergedFrom ? (
          <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
            Địa giới hành chính hợp nhất từ: <strong>{province.mergedFrom}</strong>.
          </p>
        ) : null}
        {sovereigntyHighlight.length > 0 ? (
          <p style={{ margin: "10px 0 0", fontSize: 13, fontWeight: 600, color: "var(--lacquer-red-text)" }}>
            Bao gồm vùng biển đảo chủ quyền:{" "}
            {sovereigntyHighlight.map((item) => item.nameVi).join(", ")}.
          </p>
        ) : null}
      </header>

      {uniqueWards.size > 0 ? (
        <section aria-label="Khám phá theo phường xã" style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>Phường / Xã / Đặc khu có chuyện kể</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Array.from(uniqueWards.values()).map((ward) => (
              <a
                key={ward.slug}
                href={`/tinh/${canonicalSlug}/${ward.slug}`}
                style={{
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: "var(--surface-card)",
                  border: "1px solid var(--border-warm)",
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                {ward.label}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {placePage.items.length === 0 ? (
        <section
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 16,
            padding: 24,
          }}
        >
          <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>
            Chưa có câu chuyện công khai nào được lập chỉ mục tại {fullName}
          </h2>
          <p style={{ margin: "0 0 14px", color: "var(--text-muted)", fontSize: 15 }}>
            Hãy là Người Khai Mở đầu tiên kể câu chuyện về vùng đất {fullName} (nhận thưởng{" "}
            {BUSINESS_RULES.PIONEER_REWARD_DOM_LUA} Đốm Lửa khi câu chuyện đầu tiên trong khu vực được
            duyệt).
          </p>
          <a href="/">← Quay lại trang chủ Nghe Kể</a>
        </section>
      ) : (
        <section
          aria-label="Danh sách câu chuyện"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 18 }}
        >
          {placePage.items.map((story) => {
            const wardSlug = buildWardSlug(story.ward_display_name, story.ward_code);
            return (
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
                  <a href={`/truyen/${encodeURIComponent(story.slug)}`} style={{ textDecoration: "none" }}>
                    {story.title}
                  </a>
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                  📍 {story.place_label} ·{" "}
                  <a href={`/tinh/${canonicalSlug}/${wardSlug}`}>{story.ward_display_name}</a>
                </p>
                <p style={{ margin: 0, fontSize: 14, color: "var(--text-ink)" }}>
                  {story.hook_preview}
                </p>
                <div style={{ marginTop: "auto", paddingTop: 8, fontSize: 13 }}>
                  <a href={`/truyen/${encodeURIComponent(story.slug)}`}>
                    Đọc thử {previewPct}% &amp; mở trong app →
                  </a>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <section
        aria-label="Khám phá 34 tỉnh thành Việt Nam"
        style={{
          marginTop: 40,
          paddingTop: 24,
          borderTop: "1px solid var(--border-warm)",
        }}
      >
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>
          Khám phá khắp {VIETNAM_PROVINCES.length} tỉnh/thành Việt Nam
        </h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {VIETNAM_PROVINCES.map((p) => {
            const pSlug = provinceToSlug(p);
            const active = p.code === province.code;
            return (
              <a
                key={p.code}
                href={`/tinh/${pSlug}`}
                style={{
                  borderRadius: 8,
                  fontSize: 13,
                  background: active ? "var(--surface-subtle)" : "var(--surface-card)",
                  border: "1px solid var(--border-warm)",
                  fontWeight: active ? 700 : 400,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: 44,
                  padding: "6px 12px",
                }}
              >
                {p.name}
              </a>
            );
          })}
        </div>
      </section>
    </main>
  );
}
