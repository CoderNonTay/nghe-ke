import { BUSINESS_RULES } from "@nghe-ke/shared";
import { ImageResponse } from "next/og";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  MAX_CONCURRENT_OG,
  OG_RETRY_AFTER_SECONDS,
  tryAcquireOgSlot,
} from "../../../lib/og-semaphore";
import {
  fetchPublicStoryPreview,
  getSiteUrl,
  ORIGIN_DECLARATION_LABELS,
  STORY_CATEGORY_LABELS,
} from "../../../lib/public-api";

export const alt = "Thẻ đọc thử câu chuyện trên Nghe Kể";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";
export const revalidate = 3600;

function clampText(input: string, maxChars: number): string {
  const compact = input.replace(/\s+/g, " ").trim();
  if (compact.length <= maxChars) return compact;
  return `${compact.slice(0, maxChars - 1).trimEnd()}…`;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }> | { slug: string };
}) {
  const { slug } = await Promise.resolve(params);
  const story = await fetchPublicStoryPreview(slug);

  // Trả ngay 404 khi không tìm thấy truyện — tuyệt đối không chạy Satori/Resvg WASM (TECH-P0-14).
  if (!story) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }

  const releaseSlot = tryAcquireOgSlot(MAX_CONCURRENT_OG);
  if (!releaseSlot) {
    return new Response("Service Unavailable", {
      status: 503,
      headers: {
        "Retry-After": String(OG_RETRY_AFTER_SECONDS),
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    const previewPct = Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100);
    let siteHost = "ngheke.vn";
    try {
      siteHost = new URL(getSiteUrl()).host;
    } catch {
      siteHost = "ngheke.vn";
    }

    const title = clampText(story.title, 92);
    const regionLabel = `${story.place_label} · ${story.ward_display_name}, ${story.province_name}`;
    const badgeLabel = `${STORY_CATEGORY_LABELS[story.category]} · ${ORIGIN_DECLARATION_LABELS[story.origin_declaration]}`;
    const excerpt = clampText(story.hook_preview, 150);

    const imageResponse = new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#F7F3E8",
          padding: 36,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#FFFDF9",
            border: "6px solid #991B1B",
            borderRadius: 24,
            padding: "44px 52px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: 24,
                fontWeight: 700,
                color: "#991B1B",
                letterSpacing: 1,
              }}
            >
              NGHE KỂ
            </div>
            <div
              style={{
                display: "flex",
                backgroundColor: "#EFE6D0",
                color: "#9A4F12",
                fontSize: 20,
                fontWeight: 700,
                padding: "8px 18px",
                borderRadius: 999,
              }}
            >
              {badgeLabel}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              style={{
                display: "flex",
                fontSize: 52,
                fontWeight: 700,
                color: "#1F2328",
                lineHeight: 1.2,
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 25,
                color: "#57534E",
                lineHeight: 1.45,
              }}
            >
              {excerpt}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "2px solid #E6DEC8",
              paddingTop: 22,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 24,
                fontWeight: 700,
                color: "#9A4F12",
              }}
            >
              {clampText(regionLabel, 64)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 20,
                color: "#57534E",
              }}
            >
              {`Đọc thử ${previewPct}% · ${siteHost}`}
            </div>
          </div>
        </div>
      </div>,
      {
        ...size,
      },
    );

    const pngBuffer = await imageResponse.arrayBuffer();
    return new Response(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600",
      },
    });
  } finally {
    releaseSlot();
  }
}
