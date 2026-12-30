"use client";

// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useState } from "react";

export type InAppWebViewKind = "zalo" | "facebook" | "other_webview" | null;

/**
 * Nhận diện trình duyệt nhúng trong ứng dụng (Zalo, Facebook, Instagram, TikTok, Line)
 * nơi custom scheme `ngheke://` hoặc Universal Link thường bị chặn.
 */
export function detectInAppWebView(userAgent: string): InAppWebViewKind {
  if (!userAgent) return null;
  if (/Zalo/i.test(userAgent)) return "zalo";
  if (/FBAN|FBAV|FB_IAB|Messenger/i.test(userAgent)) return "facebook";
  if (/Instagram|Line\/|TikTok|BytedanceWebview|\bwv\)/i.test(userAgent)) return "other_webview";
  return null;
}

export function buildAndroidIntentUrl(
  slug: string,
  fallbackUrl: string,
  canonicalUrl?: string,
): string {
  const encodedSlug = encodeURIComponent(slug);
  const encodedFallback = encodeURIComponent(fallbackUrl);
  let intentHost = "ngheke.vn";
  for (const candidate of [canonicalUrl, fallbackUrl]) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.host) {
        intentHost = parsed.host;
        break;
      }
    } catch {
      // Giữ host mặc định ngheke.vn nếu URL không hợp lệ.
    }
  }
  return `intent://${intentHost}/truyen/${encodedSlug}#Intent;scheme=https;package=vn.ngheke.app;S.browser_fallback_url=${encodedFallback};end;`;
}

function webViewNameVi(kind: Exclude<InAppWebViewKind, null>): string {
  if (kind === "zalo") return "Zalo";
  if (kind === "facebook") return "Facebook";
  return "ứng dụng hiện tại";
}

export interface StoryOpenAppCtaProps {
  slug: string;
  storyTitle: string;
  canonicalUrl: string;
  fallbackDeepLink: string;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
  initialWebView?: InAppWebViewKind;
}

export function StoryOpenAppCta({
  slug,
  storyTitle,
  canonicalUrl,
  fallbackDeepLink,
  appStoreUrl,
  playStoreUrl,
  initialWebView = null,
}: StoryOpenAppCtaProps) {
  const [webViewKind, setWebViewKind] = useState<InAppWebViewKind>(initialWebView);
  const [isAndroid, setIsAndroid] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const ua = navigator.userAgent || "";
    if (!initialWebView) {
      setWebViewKind(detectInAppWebView(ua));
    }
    setIsAndroid(/Android/i.test(ua));
  }, [initialWebView]);

  const handleOpenAppClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isAndroid) return;
    const fallbackTarget = playStoreUrl ?? canonicalUrl;
    const intentUrl = buildAndroidIntentUrl(slug, fallbackTarget, canonicalUrl);
    event.preventDefault();
    window.location.assign(intentUrl);
  };

  const handleCopyStory = async () => {
    const shareText = `${storyTitle} — ${canonicalUrl}`;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 3000);
      }
    } catch {
      setCopied(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {webViewKind ? (
        <section
          aria-label="Hướng dẫn mở từ trình duyệt trong ứng dụng"
          style={{
            background: "var(--surface-warn)",
            border: "1px solid var(--accent-amber-accessible)",
            borderRadius: 12,
            padding: "12px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 15, color: "var(--text-ink)" }}>
            Đang xem trong trình duyệt {webViewNameVi(webViewKind)}
          </h3>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-ink)" }}>
            Trình duyệt trong {webViewNameVi(webViewKind)} có thể chặn mở thẳng ứng dụng. Hãy chạm
            biểu tượng <strong>⋯</strong> (hoặc <strong>⋮</strong>) ở góc trên màn hình và chọn{" "}
            <strong>Mở bằng trình duyệt</strong> (Safari / Chrome), hoặc sao chép liên kết bên dưới.
          </p>
        </section>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 2 }}>
        <a
          href={fallbackDeepLink}
          onClick={handleOpenAppClick}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 48,
            padding: "12px 22px",
            borderRadius: 10,
            background: "var(--lacquer-red)",
            color: "#ffffff",
            fontWeight: 700,
            fontSize: 15,
            textDecoration: "none",
          }}
        >
          Mở trong ứng dụng Nghe Kể
        </a>

        {appStoreUrl ? (
          <a
            href={appStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 48,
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

        {playStoreUrl ? (
          <a
            href={playStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 48,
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

        {!appStoreUrl && !playStoreUrl ? (
          <a
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 48,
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

        <button
          type="button"
          onClick={() => void handleCopyStory()}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 48,
            padding: "12px 16px",
            borderRadius: 10,
            border: "1px solid var(--border-warm)",
            background: "var(--surface-card)",
            color: "var(--text-ink)",
            fontWeight: 600,
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          {copied ? "Đã sao chép liên kết" : "Sao chép liên kết truyện"}
        </button>
      </div>

      <span
        aria-live="polite"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
        }}
      >
        {copied ? "Đã sao chép tên và đường dẫn câu chuyện vào bộ nhớ tạm." : ""}
      </span>

      <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
        Nếu mở từ trình duyệt trong Zalo hoặc Facebook và ứng dụng chưa tự chuyển, hãy chạm nút{" "}
        <strong>Mở trong ứng dụng Nghe Kể</strong> ở trên hoặc chọn{" "}
        <strong>Mở bằng trình duyệt</strong> từ menu <strong>⋯</strong>.
      </p>
    </div>
  );
}
