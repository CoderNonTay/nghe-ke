"use client";

import Link from "next/link";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useState } from "react";
import { ArrowRightSvg, LanternCrestSvg, MenuSvg, MoonSvg, SunSvg } from "./LandingIcons";

export type LandingTheme = "day" | "night";

export interface LandingHeaderProps {
  readonly theme: LandingTheme;
  readonly onToggleTheme: () => void;
}

export function LandingHeader({ theme, onToggleTheme }: LandingHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    const onHash = () => setMobileOpen(false);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const isDay = theme === "day";

  return (
    <header className={`nk-header-frame ${scrolled ? "is-scrolled" : ""}`}>
      <div className={`nk-header-pill ${scrolled ? "is-glass" : ""}`}>
        <a className="nk-brand" href="#top">
          <span aria-hidden="true" className="nk-brand-crest">
            <LanternCrestSvg size={20} />
          </span>
          <span className="nk-brand-name">Nghe Kể</span>
        </a>

        <nav aria-label="Điều hướng trang chủ" className="nk-nav-links">
          <a href="#ban-do">Bản Đồ</a>
          <a href="#dai-nghe-ke">Đài Nghe Kể</a>
          <a href="#ho-chieu">Hộ Chiếu 34 Tỉnh</a>
        </nav>

        <div className="nk-header-actions">
          <button
            aria-label={isDay ? "Chuyển sang giao diện Đêm Phố Cổ" : "Chuyển sang giao diện Giấy Dó"}
            aria-pressed={!isDay}
            className="nk-theme-switch"
            onClick={onToggleTheme}
            type="button"
          >
            {isDay ? <MoonSvg size={14} /> : <SunSvg size={14} />}
            <span>{isDay ? "Đêm Phố Cổ" : "Giấy Dó"}</span>
          </button>

          <Link className="nk-header-cta" href="/demo">
            <span>Mở Bản Đồ</span>
            <ArrowRightSvg size={14} />
          </Link>

          <button
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Đóng danh mục" : "Mở danh mục"}
            className="nk-mobile-menu-btn"
            onClick={() => setMobileOpen((prev) => !prev)}
            type="button"
          >
            <MenuSvg open={mobileOpen} size={18} />
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav aria-label="Điều hướng di động" className="nk-mobile-drawer">
          <a href="#ban-do">Bản Đồ Ký Ức 34 Tỉnh</a>
          <a href="#dai-nghe-ke">Đài Nghe Kể · 5 Giọng 3 Miền</a>
          <a href="#ho-chieu">Hộ Chiếu 34 Tỉnh &amp; Mở Khóa 0đ</a>
          <Link className="nk-mobile-drawer-cta" href="/demo">
            Mở Bản Đồ ngay →
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
