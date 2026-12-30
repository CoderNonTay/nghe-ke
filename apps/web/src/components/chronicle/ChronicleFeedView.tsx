"use client";

import type { FeedStory, StoryCategory } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useMemo, useState } from "react";
import { CloseIcon, MapPinIcon, SearchIcon } from "../demo/DemoIcons";
import {
  CATEGORY_META,
  formatProvinceDisplay,
  normalizeVietnameseSearch,
  PROVINCE_BY_CODE,
} from "../demo/demo-data";
import { handleCardTiltPointerLeave, handleCardTiltPointerMove } from "./data/card-tilt";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  type ChronicleFeedViewProps,
} from "./types";

type FeedStreamId = "nearby" | "trending" | "following";

const STREAM_TABS: ReadonlyArray<{ readonly id: FeedStreamId; readonly label: string }> = [
  { id: "nearby", label: "Quanh bạn" },
  { id: "trending", label: "Thịnh hành" },
  { id: "following", label: "Đang theo dõi" },
];

const QUICK_PROVINCE_CODES = ["01", "46", "48", "68", "79", "92", "96", "56"] as const;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistanceVi(km: number): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 10) * 10);
    return `${meters} m`;
  }
  const rounded = km < 10 ? km.toFixed(1).replace(".", ",") : Math.round(km).toString();
  return `${rounded} km`;
}

function formatReadingMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} phút đọc`;
}

function formatAuthorDisplay(author: FeedStory["author"]): string {
  if (author.is_deleted) return "Người kể ẩn danh";
  const raw = author.display_name.trim();
  if (!raw || /reviewer|demo/i.test(raw)) return "Lữ Khách Đất Việt";
  return raw;
}

function categoryCssVar(category: StoryCategory): string {
  if (category === "LEGEND_MYSTERY") return "var(--chr-cat-mystery)";
  if (category === "CULTURE_HISTORY") return "var(--chr-cat-history)";
  return "var(--chr-cat-life)";
}

export function ChronicleFeedView({
  theme,
  stories,
  loading,
  selectedStoryId,
  activeProvinceCode,
  focusCoords,
  reducedMotion = false,
  dailyCheckin,
  onClaimDailyCheckin,
  onSelectStory,
  onSelectProvince,
  onOpenOracle,
}: ChronicleFeedViewProps) {
  const [stream, setStream] = useState<FeedStreamId>("nearby");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<StoryCategory | "ALL">("ALL");
  const [visibleLimit, setVisibleLimit] = useState(24);

  const activeProvince =
    activeProvinceCode !== "ALL" ? (PROVINCE_BY_CODE.get(activeProvinceCode) ?? null) : null;

  const distanceByStoryId = useMemo(() => {
    const map = new Map<string, number>();
    for (const story of stories) {
      map.set(story.id, haversineKm(focusCoords.lat, focusCoords.lng, story.lat, story.lng));
    }
    return map;
  }, [stories, focusCoords.lat, focusCoords.lng]);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseSearch(query);
    const list = stories.filter((story) => {
      if (stream === "following" && !story.viewer.following_author) return false;
      if (category !== "ALL" && story.category !== category) return false;
      if (activeProvinceCode !== "ALL" && story.province_code !== activeProvinceCode) return false;
      if (q) {
        const hay = normalizeVietnameseSearch(
          `${story.title} ${story.place_label} ${story.province_name} ${story.ward_display_name} ${story.hook_preview_content}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (stream === "nearby") {
      return [...list].sort(
        (a, b) =>
          (distanceByStoryId.get(a.id) ?? Number.POSITIVE_INFINITY) -
          (distanceByStoryId.get(b.id) ?? Number.POSITIVE_INFINITY),
      );
    }
    if (stream === "trending") {
      return [...list].sort((a, b) => {
        if (b.trending_score !== a.trending_score) return b.trending_score - a.trending_score;
        return b.reaction_count - a.reaction_count;
      });
    }
    return [...list].sort((a, b) => b.published_at.localeCompare(a.published_at));
  }, [stories, stream, query, category, activeProvinceCode, distanceByStoryId]);

  const isSearching = query.trim().length > 0;

  const heroStory = useMemo(() => {
    if (isSearching || filtered.length === 0) return null;
    if (stream === "nearby" && category === "ALL" && activeProvinceCode === "ALL") {
      const topWindow = filtered.slice(0, 8);
      return topWindow.find((s) => s.category === "LEGEND_MYSTERY") ?? filtered[0] ?? null;
    }
    return filtered[0] ?? null;
  }, [isSearching, filtered, stream, category, activeProvinceCode]);

  const gridStories = useMemo(() => {
    if (!heroStory) return filtered;
    return filtered.filter((s) => s.id !== heroStory.id);
  }, [filtered, heroStory]);

  const visibleGridStories = gridStories.slice(0, visibleLimit);
  const heroArt = heroStory ? resolveStoryArtwork(heroStory, { variantIndex: 0 }) : null;

  const resetFilters = () => {
    setQuery("");
    setCategory("ALL");
    onSelectProvince("ALL");
    if (stream === "following") {
      setStream("trending");
    }
  };

  return (
    <section
      className="chr-ed-page"
      data-editorial-theme={theme}
      aria-label="Bảng Tin câu chuyện địa phương"
    >
      <div className="chr-ed-container">
        <header className="chr-ed-masthead">
          <div>
            <p className="chr-ed-kicker chr-t-micro">Đọc nhanh truyện Quanh bạn · Đang theo dõi · Thịnh hành</p>
            <h1 className="chr-ed-heading chr-t-display">Bảng Tin Truyện</h1>
          </div>

          <div className="chr-ed-masthead-aside">
            <span className="chr-ed-count chr-t-label chr-tabular">
              {filtered.length} câu chuyện
            </span>
            {activeProvince && (
              <button
                type="button"
                className="chr-ed-active-prov chr-t-label"
                onClick={() => onSelectProvince("ALL")}
              >
                <span>{formatProvinceDisplay(activeProvince)}</span>
                <CloseIcon size={12} />
              </button>
            )}
          </div>
        </header>

        <div className="chr-ed-toolbar">
          <div className="chr-ed-streams" role="tablist" aria-label="Phân luồng Dòng Chảy">
            {STREAM_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={stream === tab.id}
                className="chr-ed-stream-tab chr-t-label"
                onClick={() => {
                  setStream(tab.id);
                  setVisibleLimit(24);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="chr-ed-toolbar-actions">
            {dailyCheckin && (
              <button
                type="button"
                className={`chr-checkin-pill chr-t-label chr-tabular${dailyCheckin.completedToday ? " is-done" : ""}`}
                disabled={dailyCheckin.claiming || dailyCheckin.completedToday}
                onClick={onClaimDailyCheckin}
              >
                <span className="chr-checkin-pill__flame" aria-hidden="true" />
                <span>Dấu Đêm Hôm Nay</span>
                <span className="chr-checkin-pill__streak">
                  {dailyCheckin.currentStreak}/{dailyCheckin.targetStreak}
                </span>
                <span className="chr-checkin-pill__badge">
                  {dailyCheckin.completedToday
                    ? "Đã thắp"
                    : dailyCheckin.claiming
                      ? "Đang thắp…"
                      : `+${dailyCheckin.rewardDomLua}`}
                </span>
              </button>
            )}

            {onOpenOracle && (
              <button
                type="button"
                className="chr-ed-oracle-btn chr-t-label"
                onClick={onOpenOracle}
              >
                <span>Quẻ Đêm 3D</span>
              </button>
            )}

            <div className="chr-ed-search">
              <SearchIcon size={15} className="chr-ed-search-icon" />
              <label htmlFor="chr-editorial-search" className="chr-sr-only">
                Tìm câu chuyện trong Dòng Chảy
              </label>
              <input
                id="chr-editorial-search"
                name="editorial_query"
                type="search"
                autoComplete="off"
                className="chr-ed-search-input"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(24);
                }}
                placeholder="Tìm truyện, phố, tỉnh..."
              />
              {query && (
                <button
                  type="button"
                  className="chr-ed-search-clear"
                  onClick={() => setQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <CloseIcon size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="chr-ed-filter-stack">
          <fieldset className="chr-ed-chip-row" aria-label="Lọc theo chủ đề Dòng Chảy">
            <legend className="chr-sr-only">Lọc theo chủ đề</legend>
            <button
              type="button"
              className="chr-ed-chip chr-t-label"
              aria-pressed={category === "ALL"}
              onClick={() => {
                setCategory("ALL");
                setVisibleLimit(24);
              }}
            >
              Tất cả
            </button>
            {(["CULTURE_HISTORY", "STREET_LIFE", "LEGEND_MYSTERY"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className="chr-ed-chip chr-t-label"
                aria-pressed={category === cat}
                onClick={() => {
                  setCategory(cat);
                  setVisibleLimit(24);
                }}
              >
                <span
                  className="chr-cat-dot"
                  style={{ backgroundColor: categoryCssVar(cat) }}
                  aria-hidden="true"
                />
                <span>{CHRONICLE_CANONICAL_CATEGORIES[cat]}</span>
              </button>
            ))}
          </fieldset>

          <fieldset
            className="chr-ed-chip-row chr-ed-chip-row--provinces"
            aria-label="Lọc nhanh tỉnh thành tiêu biểu"
          >
            <legend className="chr-sr-only">Lọc nhanh tỉnh thành</legend>
            <button
              type="button"
              className="chr-ed-chip chr-ed-chip--quiet chr-t-label"
              aria-pressed={activeProvinceCode === "ALL"}
              onClick={() => {
                onSelectProvince("ALL");
                setVisibleLimit(24);
              }}
            >
              34 tỉnh/thành
            </button>
            {QUICK_PROVINCE_CODES.map((code) => {
              const prov = PROVINCE_BY_CODE.get(code);
              if (!prov) return null;
              const isSelected = activeProvinceCode === code;
              return (
                <button
                  key={code}
                  type="button"
                  className="chr-ed-chip chr-ed-chip--quiet chr-t-label"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onSelectProvince(isSelected ? "ALL" : code);
                    setVisibleLimit(24);
                  }}
                >
                  {prov.name}
                </button>
              );
            })}
          </fieldset>
        </div>

        {loading && stories.length === 0 ? (
          <div className="chr-ed-loading-plate" aria-live="polite">
            <div className="chr-ed-loading-seal" aria-hidden="true">
              <RegionalSealGlyph provinceCode="01" size={38} />
            </div>
            <div>
              <p className="chr-t-micro chr-ed-kicker">Đang mở bản thảo</p>
              <h2 className="chr-t-title">Đang lắng nghe nhịp chuyện khắp 34 tỉnh, thành…</h2>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="chr-ed-empty">
            <h2 className="chr-t-title">
              {stream === "following"
                ? "Bạn chưa theo dõi tác giả nào"
                : "Chưa thấy câu chuyện khớp bộ lọc"}
            </h2>
            <p className="chr-t-body">
              Thử đổi từ khóa, chọn chủ đề khác hoặc mở lại toàn bộ kho chuyện 34 tỉnh/thành Việt Nam.
            </p>
            <button type="button" className="chr-ed-reset-btn chr-t-label" onClick={resetFilters}>
              Xem tất cả câu chuyện
            </button>
          </div>
        ) : (
          <>
            {heroStory && heroArt && (
              <article
                className={`chr-ed-hero chr-tilt-card${heroStory.id === selectedStoryId ? " is-selected" : ""}`}
                data-cat={heroStory.category}
                onPointerMove={(e) => handleCardTiltPointerMove(e, reducedMotion)}
                onPointerLeave={handleCardTiltPointerLeave}
              >
                <div className="chr-ed-hero-plate">
                  <div className="chr-ed-hero-badges">
                    <span className="chr-ed-media-pill chr-t-micro">
                      <span
                        className="chr-cat-dot"
                        style={{ backgroundColor: categoryCssVar(heroStory.category) }}
                        aria-hidden="true"
                      />
                      {CHRONICLE_CANONICAL_CATEGORIES[heroStory.category]}
                    </span>
                    <span
                      className={`chr-ed-seal-pill chr-t-micro${heroStory.viewer.unlock_state !== "LOCKED" ? " is-open" : ""}`}
                    >
                      {heroStory.viewer.unlock_state !== "LOCKED" ? "Đã khai ấn" : "Đọc thử 20%"}
                    </span>
                  </div>

                  <div className="chr-ed-hero-monograph" aria-hidden="true">
                    <span className="chr-ed-hero-seal">
                      <RegionalSealGlyph provinceCode={heroStory.province_code} size={42} />
                    </span>
                    <span className="chr-ed-hero-monogram">{heroArt.monogram}</span>
                    <span className="chr-ed-hero-region chr-t-micro">{heroArt.regionBadge}</span>
                    <span className="chr-ed-hero-coords chr-t-micro chr-tabular">
                      {heroArt.coordLabel}
                    </span>
                  </div>
                </div>

                <div className="chr-ed-hero-body">
                  <p className="chr-ed-hero-kicker chr-t-micro">
                    Tiêu điểm đêm nay · {heroStory.province_name}
                  </p>
                  <h2 className="chr-ed-hero-title">
                    <button
                      type="button"
                      className="chr-ed-card-trigger"
                      onClick={() => onSelectStory(heroStory)}
                    >
                      {heroStory.title}
                    </button>
                  </h2>

                  <p className="chr-ed-hero-place chr-t-label">
                    <MapPinIcon size={14} />
                    <span>
                      {heroStory.place_label} · {heroStory.ward_display_name}
                    </span>
                    {stream === "nearby" && distanceByStoryId.has(heroStory.id) && (
                      <span className="chr-tabular">
                        · {formatDistanceVi(distanceByStoryId.get(heroStory.id) ?? 0)}
                      </span>
                    )}
                  </p>

                  {heroStory.hook_preview_content && (
                    <p className="chr-ed-hero-excerpt">{heroStory.hook_preview_content}</p>
                  )}

                  <div className="chr-ed-hero-foot">
                    <div className="chr-ed-hero-byline chr-t-label chr-tabular">
                      <span>{formatAuthorDisplay(heroStory.author)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatReadingMinutes(heroStory.reading_time_sec)}</span>
                    </div>
                    <button
                      type="button"
                      className="chr-ed-hero-cta chr-t-label"
                      onClick={() => onSelectStory(heroStory)}
                    >
                      {heroStory.viewer.unlock_state !== "LOCKED" ? "Đọc trọn vẹn →" : "Đọc 20% →"}
                    </button>
                  </div>
                </div>
              </article>
            )}

            {visibleGridStories.length > 0 && (
              <ul className="chr-ed-grid">
                {visibleGridStories.map((story, idx) => {
                  const art = resolveStoryArtwork(story, {
                    variantIndex: heroStory ? idx + 1 : idx,
                  });
                  const isUnlocked = story.viewer.unlock_state !== "LOCKED";
                  const distKm = distanceByStoryId.get(story.id);
                  return (
                    <li key={story.id}>
                      <article
                        className={`chr-ed-card chr-tilt-card${story.id === selectedStoryId ? " is-selected" : ""}`}
                        data-cat={story.category}
                        onPointerMove={(e) => handleCardTiltPointerMove(e, reducedMotion)}
                        onPointerLeave={handleCardTiltPointerLeave}
                      >
                        <div className="chr-ed-card-body">
                          <div className="chr-ed-card-top">
                            <div className="chr-ed-card-kicker chr-t-micro">
                              <span
                                className="chr-cat-dot"
                                style={{ backgroundColor: categoryCssVar(story.category) }}
                                aria-hidden="true"
                              />
                              <span>{CATEGORY_META[story.category].shortLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="chr-ed-card-prov-name">{story.province_name}</span>
                            </div>
                            <span className={`chr-ed-card-seal chr-t-micro${isUnlocked ? " is-open" : ""}`}>
                              {isUnlocked ? "Đã mở" : "20%"}
                            </span>
                          </div>

                          <h3 className="chr-ed-card-title">
                            <button
                              type="button"
                              className="chr-ed-card-trigger"
                              onClick={() => onSelectStory(story)}
                            >
                              {story.title}
                            </button>
                          </h3>

                          {story.hook_preview_content && (
                            <p className="chr-ed-card-excerpt">{story.hook_preview_content}</p>
                          )}

                          <div className="chr-ed-card-foot chr-t-label chr-tabular">
                            <span className="chr-ed-card-place">
                              <MapPinIcon size={12} />
                              <span>{story.place_label}</span>
                            </span>
                            <span>
                              {stream === "nearby" && distKm !== undefined
                                ? formatDistanceVi(distKm)
                                : formatReadingMinutes(story.reading_time_sec)}
                            </span>
                          </div>

                          <div className="chr-ed-card-meta-foot chr-t-micro chr-tabular">
                            <span>{formatAuthorDisplay(story.author)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{art.monogram} · {art.coordLabel}</span>
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}

            {gridStories.length > visibleLimit && (
              <div className="chr-ed-load-more-wrap">
                <button
                  type="button"
                  className="chr-ed-load-more chr-t-label chr-tabular"
                  onClick={() => setVisibleLimit((prev) => prev + 24)}
                >
                  Xem thêm ({gridStories.length - visibleLimit} câu chuyện)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
