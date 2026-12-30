"use client";

import type { FeedStory, ProvinceInfo, StoryCategory } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  HeadphonesIcon,
  MapPinIcon,
  ScanWaveIcon,
} from "../demo/DemoIcons";
import { CATEGORY_META, formatProvinceDisplay, resolveStoryAudioForStory } from "../demo/demo-data";
import { LT_AUDIO_ENABLED } from "../demo/motion/lt-motion";
import { handleCardTiltPointerLeave, handleCardTiltPointerMove } from "./data/card-tilt";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import { formatMapAwakeSubtitle, getVietnamCanhInfo } from "./data/vietnam-time";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  type DailyCheckinState,
  type DemoTheme,
  type LanternTrail,
  type StoryDistanceRow,
} from "./types";

export interface StoryDiscoveryDockProps {
  theme: DemoTheme;
  collapsed: boolean;
  loadingFeed: boolean;
  focusLabel: string;
  featuredRow: StoryDistanceRow | null;
  storyRows: readonly StoryDistanceRow[];
  totalVisibleCount: number;
  categoryFilter: StoryCategory | "ALL";
  activeProvinceInfo: ProvinceInfo | null;
  selectedStoryId: string | null;
  hoveredStoryId: string | null;
  scanning: boolean;
  trails: readonly LanternTrail[];
  activeTrailId: string | null;
  reducedMotion?: boolean;
  dailyCheckin?: DailyCheckinState;
  illuminatedCount?: number;
  totalProvinces?: number;
  onClaimDailyCheckin?: () => void;
  onToggleCollapsed: () => void;
  onChangeCategory: (cat: StoryCategory | "ALL") => void;
  onClearProvinceFilter: () => void;
  onResetOverview: () => void;
  onHoverStory: (storyId: string | null) => void;
  onOpenStory: (story: FeedStory) => void;
  onScanNearby: () => void;
  onSelectTrail: (trailId: string | null) => void;
  onOpenOracle: () => void;
}

const CATEGORY_ORDER: readonly StoryCategory[] = [
  "CULTURE_HISTORY",
  "STREET_LIFE",
  "LEGEND_MYSTERY",
];

function formatDistanceLabel(km: number): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 10) * 10);
    return `${meters} m`;
  }
  const rounded = km < 10 ? km.toFixed(1).replace(".", ",") : Math.round(km).toString();
  return `${rounded} km`;
}

function OracleSlipIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="7.5" y="3" width="9" height="18" rx="2.6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 7.2v3.6M10.2 9h3.6M10.4 15.2h3.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function LanternTrailIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="5.5" cy="17.5" r="2.2" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="6.5" r="2.2" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="18.5" cy="15.5" r="2.2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M6.8 15.6 10.6 8.4M13.5 8.2l3.6 5.4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="2.2 2"
      />
    </svg>
  );
}

export function StoryDiscoveryDock({
  theme,
  collapsed,
  loadingFeed,
  focusLabel,
  featuredRow,
  storyRows,
  totalVisibleCount,
  categoryFilter,
  activeProvinceInfo,
  selectedStoryId,
  hoveredStoryId,
  scanning,
  trails,
  activeTrailId,
  reducedMotion = false,
  dailyCheckin,
  illuminatedCount,
  totalProvinces = 34,
  onClaimDailyCheckin,
  onToggleCollapsed,
  onChangeCategory,
  onClearProvinceFilter,
  onResetOverview,
  onHoverStory,
  onOpenStory,
  onScanNearby,
  onSelectTrail,
  onOpenOracle,
}: StoryDiscoveryDockProps) {
  const [trailMenuOpen, setTrailMenuOpen] = useState(false);

  const canhInfo = getVietnamCanhInfo();
  const awakeSubtitle = formatMapAwakeSubtitle(totalVisibleCount);
  const activeTrail = trails.find((t) => t.id === activeTrailId) ?? null;

  if (collapsed) {
    return (
      <div className="chr-dock-pill chr-glass">
        <button
          type="button"
          className="chr-dock-pill__btn chr-t-label"
          onClick={onToggleCollapsed}
          aria-label="Mở bảng Câu chuyện quanh bạn"
          aria-expanded={false}
        >
          <span className="chr-dock-pill__dot" aria-hidden="true" />
          <span className="chr-dock-pill__copy">
            <strong>Câu chuyện quanh bạn</strong>
            <span className="chr-tabular">
              {focusLabel} · {awakeSubtitle}
            </span>
          </span>
          <ChevronRightIcon size={16} />
        </button>
      </div>
    );
  }

  const featuredStory = featuredRow?.story ?? null;
  const featuredArt = featuredStory ? resolveStoryArtwork(featuredStory) : null;
  const remainingRows = featuredStory
    ? storyRows.filter((row) => row.story.id !== featuredStory.id)
    : storyRows;

  return (
    <aside className="chr-dock chr-glass" aria-label="Câu chuyện quanh bạn">
      <header className="chr-dock__head">
        <div className="chr-dock__head-copy">
          <p className="chr-dock__kicker chr-t-micro">
            <span>{focusLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{canhInfo.canhLabel}</span>
          </p>
          <h2 className="chr-dock__title">Câu chuyện quanh bạn</h2>
          <p className="chr-dock__sub chr-t-label chr-tabular">
            {loadingFeed && totalVisibleCount === 0
              ? "Đang thắp đèn quanh vùng đất này…"
              : awakeSubtitle}
          </p>
        </div>
        <button
          type="button"
          className="chr-dock__collapse"
          onClick={onToggleCollapsed}
          aria-label="Thu gọn bảng Câu chuyện quanh bạn"
          aria-expanded
          title="Thu gọn để mở rộng bản đồ"
        >
          <ChevronLeftIcon size={16} />
        </button>
      </header>

      <div className="chr-dock__controls">
        {dailyCheckin && (
          <div className="chr-dock__checkin">
            <button
              type="button"
              className={`chr-checkin-pill chr-t-micro chr-tabular${dailyCheckin.completedToday ? " is-done" : ""}`}
              disabled={dailyCheckin.claiming || dailyCheckin.completedToday}
              onClick={onClaimDailyCheckin}
              aria-label={`Dấu Đêm Hôm Nay: chuỗi ${dailyCheckin.currentStreak}/${dailyCheckin.targetStreak} đêm`}
            >
              <span className="chr-checkin-pill__flame" aria-hidden="true" />
              <span>Dấu Đêm Hôm Nay</span>
              <span className="chr-checkin-pill__streak">
                {dailyCheckin.currentStreak}/{dailyCheckin.targetStreak} đêm
              </span>
              <span className="chr-checkin-pill__badge">
                {dailyCheckin.completedToday
                  ? "Đã thắp"
                  : dailyCheckin.claiming
                    ? "Đang thắp…"
                    : `+${dailyCheckin.rewardDomLua}`}
              </span>
            </button>
            {typeof illuminatedCount === "number" && (
              <span className="chr-dock__fog-tally chr-t-micro chr-tabular">
                {illuminatedCount}/{totalProvinces} tỉnh sáng đèn
              </span>
            )}
          </div>
        )}

        <div className="chr-dock__rituals">
          <button
            type="button"
            className="chr-ritual-chip is-oracle chr-t-label"
            onClick={onOpenOracle}
            aria-label="Mở Quẻ Đêm 3D"
          >
            <OracleSlipIcon size={14} />
            <span>Quẻ Đêm 3D</span>
          </button>

          <button
            type="button"
            className="chr-ritual-chip is-trail chr-t-label"
            aria-pressed={activeTrail !== null}
            aria-expanded={trailMenuOpen}
            onClick={() => setTrailMenuOpen((prev) => !prev)}
          >
            <LanternTrailIcon size={14} />
            <span>{activeTrail ? activeTrail.title : "5 Cung Đường Đèn Lồng"}</span>
          </button>
        </div>

        {trailMenuOpen && trails.length > 0 && (
          <section className="chr-trail-drawer" aria-label="Chọn 5 Cung Đường Đèn Lồng">
            <div className="chr-trail-drawer__head">
              <span className="chr-t-micro">5 Cung Đường Đèn Lồng</span>
              {activeTrail && (
                <button
                  type="button"
                  className="chr-trail-drawer__clear chr-t-micro"
                  onClick={() => {
                    onSelectTrail(null);
                    setTrailMenuOpen(false);
                  }}
                >
                  Tắt tuyến
                </button>
              )}
            </div>
            <ul className="chr-trail-drawer__list">
              {trails.map((trail) => {
                const isSelected = trail.id === activeTrailId;
                return (
                  <li key={trail.id}>
                    <button
                      type="button"
                      className="chr-trail-drawer__item"
                      aria-pressed={isSelected}
                      onClick={() => {
                        onSelectTrail(isSelected ? null : trail.id);
                        setTrailMenuOpen(false);
                      }}
                    >
                      <span className="chr-trail-drawer__name">{trail.title}</span>
                      <span className="chr-trail-drawer__meta chr-tabular">
                        {trail.provinceName} · {trail.stops.length} chặng
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <fieldset className="chr-dock__cats" aria-label="Lọc câu chuyện theo chủ đề">
          <button
            type="button"
            className="chr-cat-chip chr-t-label"
            aria-pressed={categoryFilter === "ALL"}
            onClick={() => onChangeCategory("ALL")}
          >
            Tất cả
          </button>
          {CATEGORY_ORDER.map((cat) => (
            <button
              key={cat}
              type="button"
              className="chr-cat-chip chr-t-label"
              aria-pressed={categoryFilter === cat}
              onClick={() => onChangeCategory(cat)}
            >
              <span
                className="chr-cat-dot"
                style={{
                  backgroundColor:
                    theme === "day" ? CATEGORY_META[cat].dayColor : CATEGORY_META[cat].nightColor,
                }}
                aria-hidden="true"
              />
              <span>{CHRONICLE_CANONICAL_CATEGORIES[cat]}</span>
            </button>
          ))}
          {activeProvinceInfo && (
            <button
              type="button"
              className="chr-cat-chip chr-cat-chip--province chr-t-label"
              aria-pressed
              onClick={onClearProvinceFilter}
            >
              <span>{formatProvinceDisplay(activeProvinceInfo)}</span>
              <CloseIcon size={12} />
            </button>
          )}
        </fieldset>
      </div>

      <div className="chr-dock__scroll">
        {featuredStory && featuredArt && featuredRow ? (
          <article
            className="chr-featured chr-tilt-card"
            data-cat={featuredStory.category}
            data-hovered={
              hoveredStoryId === featuredStory.id || selectedStoryId === featuredStory.id
                ? "true"
                : undefined
            }
            onMouseEnter={() => onHoverStory(featuredStory.id)}
            onMouseLeave={() => onHoverStory(null)}
            onPointerMove={(e) => handleCardTiltPointerMove(e, reducedMotion)}
            onPointerLeave={handleCardTiltPointerLeave}
          >
            <button
              type="button"
              className="chr-featured__btn"
              onClick={() => onOpenStory(featuredStory)}
            >
              <div className="chr-featured__header">
                <div className="chr-featured__badges chr-t-micro chr-tabular">
                  <span className="chr-featured__badge">
                    <span
                      className="chr-cat-dot"
                      style={{
                        backgroundColor:
                          theme === "day"
                            ? CATEGORY_META[featuredStory.category].dayColor
                            : CATEGORY_META[featuredStory.category].nightColor,
                      }}
                      aria-hidden="true"
                    />
                    <span>{CHRONICLE_CANONICAL_CATEGORIES[featuredStory.category]}</span>
                  </span>
                  <span className="chr-featured__badge">
                    {formatDistanceLabel(featuredRow.distanceKm)}
                  </span>
                  <span className="chr-featured__badge is-jade">
                    {featuredStory.viewer.unlock_state === "LOCKED" ? "Đọc thử 20%" : "Đã mở"}
                  </span>
                  {LT_AUDIO_ENABLED && resolveStoryAudioForStory(featuredStory).episode && (
                    <span className="chr-featured__badge is-audio">
                      <HeadphonesIcon size={11} />
                      <span>Có giọng kể</span>
                    </span>
                  )}
                </div>
                <span className="chr-featured__monogram chr-t-micro chr-tabular" aria-hidden="true">
                  <RegionalSealGlyph provinceCode={featuredStory.province_code} size={18} />
                  <span>{featuredArt.monogram} · {featuredStory.province_name}</span>
                </span>
              </div>

              <div className="chr-featured__body">
                <h3 className="chr-featured__title">{featuredStory.title}</h3>
                {featuredStory.hook_preview_content && (
                  <p className="chr-featured__hook">{featuredStory.hook_preview_content}</p>
                )}
                <div className="chr-featured__foot chr-t-label">
                  <span className="chr-featured__place">
                    <MapPinIcon size={13} />
                    <span>{featuredStory.place_label}</span>
                  </span>
                  <span className="chr-featured__cta">
                    {featuredStory.viewer.unlock_state === "LOCKED"
                      ? "Khai ấn đọc tiếp →"
                      : "Mở trang đọc →"}
                  </span>
                </div>
              </div>
            </button>
          </article>
        ) : (
          <div className="chr-dock__empty">
            <p className="chr-t-body">
              Chưa có câu chuyện nào trong bộ lọc này. Hãy thử chuyển sang toàn cảnh 34 tỉnh/thành.
            </p>
            <button type="button" className="chr-text-cta chr-t-label" onClick={onResetOverview}>
              Xem toàn cảnh Việt Nam →
            </button>
          </div>
        )}

        {remainingRows.length > 0 && (
          <ul className="chr-dock__list">
            {remainingRows.map(({ story, distanceKm }, idx) => {
              const art = resolveStoryArtwork(story, { variantIndex: idx + 1 });
              const isUnlocked = story.viewer.unlock_state !== "LOCKED";
              const isHighlighted = hoveredStoryId === story.id || selectedStoryId === story.id;
              const catColor =
                theme === "day"
                  ? CATEGORY_META[story.category].dayColor
                  : CATEGORY_META[story.category].nightColor;

              return (
                <li key={story.id}>
                  <button
                    type="button"
                    className="chr-dock-card chr-tilt-card"
                    data-cat={story.category}
                    data-hovered={isHighlighted ? "true" : undefined}
                    onMouseEnter={() => onHoverStory(story.id)}
                    onMouseLeave={() => onHoverStory(null)}
                    onPointerMove={(e) => handleCardTiltPointerMove(e, reducedMotion)}
                    onPointerLeave={handleCardTiltPointerLeave}
                    onClick={() => onOpenStory(story)}
                  >
                    <span className="chr-dock-card__monogram chr-t-micro" aria-hidden="true">
                      <RegionalSealGlyph provinceCode={story.province_code} size={20} />
                      <span>{art.monogram}</span>
                    </span>
                    <span className="chr-dock-card__copy">
                      <span className="chr-dock-card__title">{story.title}</span>
                      <span className="chr-dock-card__meta chr-t-micro chr-tabular">
                        <span
                          className="chr-cat-dot"
                          style={{ backgroundColor: catColor }}
                          aria-hidden="true"
                        />
                        <span>
                          {story.place_label} · {formatDistanceLabel(distanceKm)}
                        </span>
                        {LT_AUDIO_ENABLED && (
                          <span className="chr-dock-card__audio-tag">· Có giọng kể</span>
                        )}
                      </span>
                    </span>
                    <span className={`chr-status-pill chr-t-micro${isUnlocked ? " is-open" : ""}`}>
                      {isUnlocked ? "Đã mở" : "20%"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="chr-dock__foot">
        <button
          type="button"
          className="chr-scan-btn chr-t-label"
          onClick={onScanNearby}
          disabled={scanning}
          data-busy={scanning ? "true" : undefined}
        >
          <ScanWaveIcon size={17} />
          <span>{scanning ? "Đang quét quanh đây…" : "Quét quanh đây · Mở 0đ"}</span>
        </button>
      </footer>
    </aside>
  );
}
