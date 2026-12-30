"use client";

// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  LanternCrestIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
} from "../demo/DemoIcons";
import { MorphTabGlyph } from "./MorphIcon";
import {
  CHRONICLE_TAB_LABELS,
  CHRONICLE_TAB_ORDER,
  type ChronicleTab,
  type DemoTheme,
} from "./types";

export interface ChronicleTopBarProps {
  activeTab: ChronicleTab;
  theme: DemoTheme;
  canhLabel: string;
  pitchEnabled?: boolean;
  reducedMotion?: boolean;
  mobileImmersive: boolean;
  showMobileToggle: boolean;
  tabDots: Readonly<Partial<Record<ChronicleTab, boolean>>>;
  onSelectTab: (tab: ChronicleTab) => void;
  onToggleTheme: () => void;
  onTogglePitch?: () => void;
  onToggleMobileImmersive: () => void;
  onOpenSearch: () => void;
}

function MobileFrameIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="6.5"
        y="2.5"
        width="11"
        height="19"
        rx="2.4"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M10.5 18.2h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ChronicleTopBar({
  activeTab,
  theme,
  canhLabel,
  mobileImmersive,
  showMobileToggle,
  tabDots,
  onSelectTab,
  onToggleTheme,
  onToggleMobileImmersive,
  onOpenSearch,
}: ChronicleTopBarProps) {
  return (
    <header className="chr-topbar chr-glass">
      <button
        type="button"
        className="chr-topbar__brand"
        onClick={() => onSelectTab("map")}
        aria-label="Nghe Kể — Về Bản Đồ chính"
      >
        <span className="chr-topbar__crest" aria-hidden="true">
          <LanternCrestIcon size={19} />
        </span>
        <span className="chr-topbar__wordmark">Nghe Kể</span>
        <span className="chr-topbar__canh chr-t-micro">{canhLabel}</span>
      </button>

      <nav className="chr-topbar__nav" aria-label="Điều hướng 5 tab chính Nghe Kể">
        {CHRONICLE_TAB_ORDER.map((tab) => {
          const isActive = activeTab === tab;
          const hasDot = Boolean(tabDots[tab]);
          return (
            <button
              key={tab}
              type="button"
              className="chr-topbar__tab chr-t-label"
              aria-current={isActive ? "page" : undefined}
              aria-label={hasDot ? `${CHRONICLE_TAB_LABELS[tab]}, có mục mới` : undefined}
              onClick={() => onSelectTab(tab)}
            >
              <MorphTabGlyph tab={tab} active={isActive} size={15} />
              <span>{CHRONICLE_TAB_LABELS[tab]}</span>
              {hasDot && <span className="chr-topbar__tab-dot" aria-hidden="true" />}
              {isActive && <span className="chr-topbar__tab-line" aria-hidden="true" />}
            </button>
          );
        })}
      </nav>

      <div className="chr-topbar__actions">
        <button
          type="button"
          className="chr-topbar__pill-btn chr-t-label"
          onClick={onOpenSearch}
          aria-label="Tìm hơn 1.000 địa danh, 34 tỉnh thành và câu chuyện"
          title="Tìm nhanh (⌘K)"
        >
          <SearchIcon size={14} />
          <span className="chr-hide-md">Tìm</span>
          <kbd className="chr-topbar__kbd">⌘K</kbd>
        </button>

        <button
          type="button"
          className="chr-topbar__pill-btn chr-t-label"
          onClick={onToggleTheme}
          aria-pressed={theme === "day"}
          aria-label={
            theme === "night"
              ? "Đổi sang chất liệu Giấy Dó"
              : "Đổi sang chất liệu Đêm Phố Cổ"
          }
          title="Đổi giao diện Đêm Phố Cổ / Giấy Dó"
        >
          {theme === "night" ? <SunIcon size={14} /> : <MoonIcon size={14} />}
          <span className="chr-hide-lg">{theme === "night" ? "Đêm Phố Cổ" : "Giấy Dó"}</span>
        </button>

        {showMobileToggle && (
          <button
            type="button"
            className="chr-topbar__pill-btn chr-topbar__mobile-btn chr-t-label"
            aria-pressed={mobileImmersive}
            onClick={onToggleMobileImmersive}
            title="Xem thử giao diện di động 390×844"
          >
            <MobileFrameIcon size={14} />
            <span>Chế độ Mobile (390×844)</span>
          </button>
        )}
      </div>
    </header>
  );
}
