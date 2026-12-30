"use client";

import type { FeedStory, StoryCategory } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useMemo, useState } from "react";
import { CATEGORY_META, normalizeVietnameseSearch } from "./demo-data";
import { CheckSealIcon, CloseIcon, LockIcon, SearchIcon } from "./DemoIcons";
import type { DemoTheme } from "./VietnamMapCanvas";

interface StoryBrowseModalProps {
  open: boolean;
  theme?: DemoTheme;
  stories: readonly FeedStory[];
  selectedStoryId: string | null;
  onSelectStory: (story: FeedStory) => void;
  onClose: () => void;
}

function formatReadingMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} phút đọc`;
}

export function StoryBrowseModal({
  open,
  theme = "night",
  stories,
  selectedStoryId,
  onSelectStory,
  onClose,
}: StoryBrowseModalProps) {
  const [localQuery, setLocalQuery] = useState("");
  const [localCategory, setLocalCategory] = useState<StoryCategory | "ALL">("ALL");

  const filtered = useMemo(() => {
    const q = normalizeVietnameseSearch(localQuery);
    return stories.filter((story) => {
      if (localCategory !== "ALL" && story.category !== localCategory) return false;
      if (q) {
        const hay = normalizeVietnameseSearch(
          `${story.title} ${story.place_label} ${story.province_name} ${story.ward_display_name}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stories, localQuery, localCategory]);

  const groupedByProvince = useMemo(() => {
    const groups = new Map<string, { provinceName: string; items: FeedStory[] }>();
    for (const story of filtered) {
      const existing = groups.get(story.province_code);
      if (existing) {
        existing.items.push(story);
      } else {
        groups.set(story.province_code, {
          provinceName: story.province_name,
          items: [story],
        });
      }
    }
    return Array.from(groups.entries()).sort((a, b) =>
      a[1].provinceName.localeCompare(b[1].provinceName, "vi"),
    );
  }, [filtered]);

  if (!open) return null;

  return (
    <div
      className="nk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Danh sách tất cả câu chuyện theo 34 tỉnh thành"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="nk-modal-sheet nk-modal-wide">
        <div className="nk-sheet-grabber" aria-hidden="true" />
        <header className="nk-modal-header">
          <div className="nk-modal-head-copy">
            <h2 className="nk-browse-title">
              Tất cả câu chuyện ({filtered.length})
            </h2>
            <p className="nk-browse-sub">
              Phân theo {groupedByProvince.length} tỉnh/thành — chạm để bay thẳng tới địa điểm trên
              bản đồ
            </p>
          </div>
          <button
            type="button"
            className="nk-circle-icon-btn"
            onClick={onClose}
            aria-label="Đóng danh sách câu chuyện"
          >
            <CloseIcon size={17} />
          </button>
        </header>

        <div className="nk-browse-toolbar">
          <div className="nk-browse-search">
            <SearchIcon size={15} className="nk-search-icon" />
            <label htmlFor="nk-browse-search-input" className="nk-sr-only">
              Lọc câu chuyện theo tên địa danh hoặc tỉnh thành
            </label>
            <input
              id="nk-browse-search-input"
              name="browse_query"
              type="search"
              autoComplete="off"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Lọc theo tên truyện, địa danh, tỉnh thành…"
            />
            {localQuery && (
              <button
                type="button"
                className="nk-search-clear-btn"
                onClick={() => setLocalQuery("")}
                aria-label="Xóa bộ lọc tìm kiếm"
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>

          <fieldset className="nk-browse-cat-row" aria-label="Lọc nhanh chủ đề">
            <button
              type="button"
              className={`nk-filter-chip${localCategory === "ALL" ? " is-active" : ""}`}
              onClick={() => setLocalCategory("ALL")}
            >
              Tất cả
            </button>
            {(["LEGEND_MYSTERY", "CULTURE_HISTORY", "STREET_LIFE"] as const).map((cat) => {
              const meta = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  className={`nk-filter-chip${localCategory === cat ? " is-active" : ""}`}
                  onClick={() => setLocalCategory(cat)}
                >
                  <span
                    className="nk-cat-dot"
                    style={{ background: theme === "day" ? meta.dayColor : meta.nightColor }}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </fieldset>
        </div>

        <div className="nk-modal-body">
          {groupedByProvince.length === 0 ? (
            <div className="nk-empty-state">
              <p className="nk-empty-note">
                Chưa thấy câu chuyện nào khớp với bộ lọc hiện tại.
              </p>
              {(localQuery || localCategory !== "ALL") && (
                <button
                  type="button"
                  className="nk-btn-secondary"
                  onClick={() => {
                    setLocalQuery("");
                    setLocalCategory("ALL");
                  }}
                >
                  Xem lại toàn bộ truyện
                </button>
              )}
            </div>
          ) : (
            <div className="nk-browse-groups">
              {groupedByProvince.map(([code, group]) => (
                <section key={code} className="nk-browse-group">
                  <div className="nk-browse-group-head">
                    <h3>{group.provinceName}</h3>
                    <span className="nk-tabular">{group.items.length} truyện</span>
                  </div>
                  <div className="nk-browse-grid">
                    {group.items.map((story) => {
                      const isUnlocked = story.viewer.unlock_state !== "LOCKED";
                      const isSelected = story.id === selectedStoryId;
                      const dotColor =
                        theme === "day"
                          ? CATEGORY_META[story.category].dayColor
                          : CATEGORY_META[story.category].nightColor;
                      return (
                        <button
                          key={story.id}
                          type="button"
                          className={`nk-browse-item${isSelected ? " is-selected" : ""}`}
                          onClick={() => {
                            onSelectStory(story);
                            onClose();
                          }}
                        >
                          <div className="nk-browse-item-top">
                            <span className="nk-card-cat-meta">
                              <span
                                className="nk-cat-dot"
                                style={{ background: dotColor }}
                                aria-hidden="true"
                              />
                              <span>{story.place_label}</span>
                            </span>
                          </div>
                          <strong className="nk-browse-item-title">{story.title}</strong>
                          <div className="nk-browse-item-foot nk-tabular">
                            <span>{formatReadingMinutes(story.reading_time_sec)}</span>
                            <span className={`nk-lock-tag${isUnlocked ? " is-open" : ""}`}>
                              {isUnlocked ? (
                                <>
                                  <CheckSealIcon size={12} />
                                  Đã mở
                                </>
                              ) : (
                                <>
                                  <LockIcon size={12} />
                                  Đọc thử 20%
                                </>
                              )}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
