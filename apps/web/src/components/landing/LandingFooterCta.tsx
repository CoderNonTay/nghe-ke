"use client";

import Link from "next/link";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { type ReactNode } from "react";
import { ArrowRightSvg, LanternCrestSvg, SealSvg } from "./LandingIcons";
import { FOOTER_LEGAL_LINKS, LANDING_METRICS } from "./nghe-ke-landing-data";

export interface LandingFooterCtaProps {
  readonly dossierSection: ReactNode;
}

export function LandingFooterCta({ dossierSection }: LandingFooterCtaProps) {
  return (
    <>
      {/* Khối CTA cuối trang phong cách đóng ấn */}
      <section aria-label="Bắt đầu hành trình Nghe Kể" className="nk-footer-cta-section">
        <div className="nk-seal-cta-card">
          <div className="nk-seal-cta-stamp">
            <span aria-hidden="true" className="nk-seal-cta-ring">
              <SealSvg size={26} />
            </span>
            <span className="nk-seal-cta-tag">
              KHAI ẤN · {LANDING_METRICS.provincesCount} TỈNH/THÀNH
            </span>
          </div>

          <h2 className="nk-seal-cta-h2">
            &ldquo;Mỗi con ngõ đều có một câu chuyện chưa tắt đèn.&rdquo;
          </h2>

          <p className="nk-seal-cta-sub">
            Bước vào bản đồ ký ức {LANDING_METRICS.provincesCount} tỉnh/thành Việt Nam — đọc thử{" "}
            {LANDING_METRICS.previewPercent}%, lắng nghe 5 giọng 3 miền và đóng triện hành trình của
            riêng bạn.
          </p>

          <div className="nk-seal-cta-actions">
            <Link className="nk-btn-primary nk-btn-lg" href="/demo">
              <span>Bước vào Bản Đồ</span>
              <ArrowRightSvg size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* Sổ chờ khai ấn & Chiến dịch Hỏi ông bà một chuyện */}
      <section aria-label="Sổ chờ ra mắt và đóng góp chuyện vùng đất" className="nk-dossier-section">
        {dossierSection}
      </section>

      {/* Footer pháp lý & chủ quyền */}
      <footer className="nk-footer">
        <div className="nk-footer-top">
          <div className="nk-footer-brand">
            <span aria-hidden="true" className="nk-brand-crest">
              <LanternCrestSvg size={20} />
            </span>
            <div>
              <p className="nk-footer-name">Nghe Kể</p>
              <p className="nk-footer-sovereignty">
                {LANDING_METRICS.provincesCount} tỉnh/thành · Quần đảo Hoàng Sa &amp; Quần đảo
                Trường Sa (Việt Nam)
              </p>
            </div>
          </div>

          <nav aria-label="Liên kết pháp lý và hỗ trợ" className="nk-footer-links">
            {FOOTER_LEGAL_LINKS.map((item) => (
              <Link href={item.href} key={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="nk-footer-bottom">
          <p>
            Văn hóa – Lịch sử · Chuyện phố phường · Truyền thuyết – Bí ẩn · Phase 1A miễn phí 0đ
          </p>
        </div>
      </footer>
    </>
  );
}
