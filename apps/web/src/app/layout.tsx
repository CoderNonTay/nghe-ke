import type { Metadata, Viewport } from "next";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { getSiteUrl, readLegalSiteConfig, serializeSafeJsonLd } from "../lib/public-api";
import { ltDisplay, ltRead, ltUi } from "./fonts";
import "./globals.css";

const SITE_URL = getSiteUrl();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#14110f" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Nghe Kể — Mỗi góc đất Việt giấu một câu chuyện chưa kể",
    template: "%s | Nghe Kể",
  },
  description:
    "Mạng xã hội kể chuyện gắn với địa điểm khắp 34 tỉnh/thành Việt Nam. Đọc thử 20%, mở khóa miễn phí khi đặt chân tới thực địa.",
  applicationName: "Nghe Kể",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Nghe Kể",
    url: SITE_URL,
    title: "Nghe Kể — Mỗi góc đất Việt giấu một câu chuyện chưa kể",
    description:
      "Mạng xã hội kể chuyện gắn với địa điểm khắp 34 tỉnh/thành Việt Nam. Đọc thử 20%, mở khóa miễn phí khi đặt chân tới thực địa.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nghe Kể — Mỗi góc đất Việt giấu một câu chuyện chưa kể",
    description:
      "Đọc thử 20% chuyện kể 34 tỉnh/thành Việt Nam, mở khóa trọn vẹn miễn phí khi đặt chân tới địa điểm.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = readLegalSiteConfig();
  const orgJsonLd = serializeSafeJsonLd({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "Nghe Kể",
        legalName: config.companyName,
        url: config.siteUrl,
        email: config.contactEmail,
      },
      {
        "@type": "WebSite",
        name: "Nghe Kể",
        url: config.siteUrl,
        inLanguage: "vi-VN",
      },
    ],
  });

  return (
    <html lang="vi" className={`${ltDisplay.variable} ${ltRead.variable} ${ltUi.variable}`}>
      <body>
        <a href="#main-content" className="skip-link">
          Chuyển tới nội dung chính
        </a>
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD đã escape ký tự '<', '>', '&' để chống XSS
          dangerouslySetInnerHTML={{ __html: orgJsonLd }}
        />
        {children}
      </body>
    </html>
  );
}
