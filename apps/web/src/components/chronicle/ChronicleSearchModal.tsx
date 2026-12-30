"use client";

import type { FeedStory, ProvinceInfo, VietnamFamousPlaceEntry } from "@nghe-ke/shared";
import {
  searchVietnamFamousPlaces,
  VIETNAM_FAMOUS_PLACES_CATALOG,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CloseIcon, CompassIcon, MapPinIcon, OverviewVietnamIcon, SearchIcon } from "../demo/DemoIcons";
import {
  CATEGORY_META,
  DEMO_HOTSPOTS,
  type DemoHotspot,
  formatProvinceDisplay,
  normalizeVietnameseSearch,
  PROVINCE_BY_CODE,
} from "../demo/demo-data";
import type { ChronicleTab, DemoTheme } from "./types";

type SearchKindFilter = "all" | "places" | "provinces" | "stories";

interface SearchActionItem {
  readonly key: string;
  readonly run: () => void;
}

const POPULAR_QUERY_CHIPS: readonly string[] = [
  "Hồ Gươm",
  "Ngọ Môn Huế",
  "Chùa Cầu",
  "Cầu Rồng",
  "Đà Lạt",
  "Bến Nhà Rồng",
  "Chợ Nổi Cái Răng",
  "Hoàng Sa",
  "Trường Sa",
];

const EMPTY_RECOVERY_CHIPS: readonly string[] = ["Hà Nội", "Huế", "Phú Quốc"];

export interface ChronicleSearchModalProps {
  open: boolean;
  theme: DemoTheme;
  stories: readonly FeedStory[];
  onClose: () => void;
  onSelectStory: (story: FeedStory) => void;
  onSelectProvince: (provinceCode: string) => void;
  onJumpHotspot: (spot: DemoHotspot) => void;
  onSelectFamousPlace?: (place: VietnamFamousPlaceEntry) => void;
  onResetOverview: () => void;
  onSelectTab: (tab: ChronicleTab) => void;
}

export function ChronicleSearchModal({
  open,
  theme,
  stories,
  onClose,
  onSelectStory,
  onSelectProvince,
  onJumpHotspot,
  onSelectFamousPlace,
  onResetOverview,
  onSelectTab,
}: ChronicleSearchModalProps) {
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<SearchKindFilter>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setKindFilter("all");
      setActiveIndex(0);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  const normalized = normalizeVietnameseSearch(query);

  const matchedFamousPlaces = useMemo<readonly VietnamFamousPlaceEntry[]>(() => {
    if (kindFilter === "provinces" || kindFilter === "stories") return [];
    if (!normalized) return [];
    return searchVietnamFamousPlaces(query, { limit: 16 });
  }, [kindFilter, normalized, query]);

  const matchedProvinces = useMemo<readonly ProvinceInfo[]>(() => {
    if (kindFilter === "places" || kindFilter === "stories") return [];
    if (!normalized) return [];
    return VIETNAM_PROVINCES.filter((p) => {
      const hay = normalizeVietnameseSearch(
        `${p.name} ${formatProvinceDisplay(p)} ${p.mergedFrom ?? ""}`,
      );
      return hay.includes(normalized);
    }).slice(0, 8);
  }, [kindFilter, normalized]);

  const matchedHotspots = useMemo(() => {
    if (kindFilter === "provinces" || kindFilter === "stories") return [];
    if (!normalized) return DEMO_HOTSPOTS;
    return DEMO_HOTSPOTS.filter((h) => {
      const hay = normalizeVietnameseSearch(`${h.label} ${h.subtitle}`);
      return hay.includes(normalized);
    }).slice(0, 6);
  }, [kindFilter, normalized]);

  const matchedStories = useMemo(() => {
    if (kindFilter === "places" || kindFilter === "provinces") return [];
    if (!normalized) return stories.slice(0, 6);
    return stories
      .filter((s) => {
        const hay = normalizeVietnameseSearch(
          `${s.title} ${s.place_label} ${s.ward_display_name} ${s.province_name}`,
        );
        return hay.includes(normalized);
      })
      .slice(0, 8);
  }, [kindFilter, stories, normalized]);

  const handleSelectPlace = useMemo(
    () => (place: VietnamFamousPlaceEntry) => {
      if (onSelectFamousPlace) {
        onSelectFamousPlace(place);
      } else {
        onJumpHotspot({
          id: place.id,
          label: place.nameVi,
          subtitle: place.summary,
          lat: place.lat,
          lng: place.lng,
          zoom: place.targetZoom,
          provinceCode: place.provinceCode,
          isSovereignty: place.id === "hai-dang-hs" || place.id === "hai-dang-ts",
        });
      }
      onClose();
    },
    [onSelectFamousPlace, onJumpHotspot, onClose],
  );

  const flatActions = useMemo<readonly SearchActionItem[]>(() => {
    const list: SearchActionItem[] = [];
    if (!normalized && kindFilter === "all") {
      list.push({
        key: "quick:overview",
        run: () => {
          onResetOverview();
          onClose();
        },
      });
      list.push({
        key: "quick:passport",
        run: () => {
          onSelectTab("passport");
          onClose();
        },
      });
    }
    for (const place of matchedFamousPlaces) {
      list.push({
        key: `place:${place.id}`,
        run: () => handleSelectPlace(place),
      });
    }
    for (const spot of matchedHotspots) {
      list.push({
        key: `hotspot:${spot.id}`,
        run: () => {
          onJumpHotspot(spot);
          onClose();
        },
      });
    }
    for (const prov of matchedProvinces) {
      list.push({
        key: `prov:${prov.code}`,
        run: () => {
          onSelectProvince(prov.code);
          onClose();
        },
      });
    }
    for (const story of matchedStories) {
      list.push({
        key: `story:${story.id}`,
        run: () => {
          onSelectStory(story);
          onClose();
        },
      });
    }
    return list;
  }, [
    normalized,
    kindFilter,
    matchedFamousPlaces,
    matchedHotspots,
    matchedProvinces,
    matchedStories,
    handleSelectPlace,
    onResetOverview,
    onClose,
    onSelectTab,
    onJumpHotspot,
    onSelectProvince,
    onSelectStory,
  ]);

  const activeKey = flatActions[activeIndex]?.key ?? null;

  useEffect(() => {
    if (!open) return;
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onWinKeyDown);
    return () => window.removeEventListener("keydown", onWinKeyDown);
  }, [open, onClose]);

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (flatActions.length > 0 ? (prev + 1) % flatActions.length : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        flatActions.length > 0 ? (prev - 1 + flatActions.length) % flatActions.length : 0,
      );
      return;
    }
    if (e.key === "Enter" && flatActions.length > 0) {
      const target = flatActions[activeIndex] ?? flatActions[0];
      if (target) {
        e.preventDefault();
        target.run();
      }
    }
  };

  if (!open) return null;

  const hasAnyResult =
    matchedFamousPlaces.length > 0 ||
    matchedHotspots.length > 0 ||
    matchedProvinces.length > 0 ||
    matchedStories.length > 0 ||
    (!normalized && kindFilter === "all");

  return (
    <div className="chr-palette-layer" data-theme={theme}>
      <button
        type="button"
        className="chr-palette__scrim"
        aria-label="Đóng hộp tìm kiếm"
        tabIndex={-1}
        onClick={onClose}
      />

      <div
        className="chr-palette chr-glass"
        role="dialog"
        aria-modal="true"
        aria-label="Tìm nhanh 34 tỉnh thành, >1.000 địa danh và câu chuyện"
      >
        <div className="chr-palette__search">
          <SearchIcon size={17} />
          <label htmlFor="chr-palette-input" className="chr-sr-only">
            Tìm câu chuyện, địa danh Việt Nam hoặc 34 tỉnh thành
          </label>
          <input
            ref={inputRef}
            id="chr-palette-input"
            name="palette_query"
            type="search"
            autoComplete="off"
            className="chr-palette-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Tìm trong hơn 1.000 địa danh, 34 tỉnh/thành, Hoàng Sa, Trường Sa…"
          />
          <span className="chr-palette__count chr-t-micro chr-tabular">
            {VIETNAM_FAMOUS_PLACES_CATALOG.length.toLocaleString("vi-VN")} địa danh
          </span>
          <button
            type="button"
            className="chr-palette__close"
            onClick={onClose}
            aria-label="Đóng tìm kiếm"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="chr-palette__filters" role="toolbar" aria-label="Lọc nhóm kết quả tìm kiếm">
          {(
            [
              { id: "all", label: "Tất cả" },
              { id: "places", label: "Địa danh" },
              { id: "provinces", label: "34 Tỉnh/TP" },
              { id: "stories", label: "Truyện" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className="chr-palette__filter-pill chr-t-micro"
              aria-pressed={kindFilter === item.id}
              onClick={() => {
                setKindFilter(item.id);
                setActiveIndex(0);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {!normalized && (
          <fieldset className="chr-palette__quick-chips" aria-label="Gợi ý tìm nhanh phổ biến">
            {POPULAR_QUERY_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="chr-palette__quick-chip chr-t-micro"
                onClick={() => {
                  setQuery(chip);
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
              >
                {chip}
              </button>
            ))}
          </fieldset>
        )}

        <div className="chr-palette__results">
          {!hasAnyResult && (
            <div className="chr-palette__empty">
              <p className="chr-t-body">
                Không thấy địa danh hoặc câu chuyện khớp “{query.trim()}”. Thử gõ tên tỉnh hoặc địa
                danh nổi tiếng gần đó:
              </p>
              <div className="chr-palette__empty-chips">
                {EMPTY_RECOVERY_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="chr-palette__quick-chip chr-t-micro"
                    onClick={() => {
                      setQuery(chip);
                      setActiveIndex(0);
                      inputRef.current?.focus();
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!normalized && kindFilter === "all" && (
            <div className="chr-palette__group">
              <p className="chr-palette__label chr-t-micro">Lối đi nhanh</p>
              <button
                type="button"
                className={`chr-palette__row${activeKey === "quick:overview" ? " is-highlighted" : ""}`}
                onClick={() => {
                  onResetOverview();
                  onClose();
                }}
              >
                <span className="chr-palette__row-main">
                  <OverviewVietnamIcon size={16} />
                  <span className="chr-palette__row-copy">
                    <strong>Toàn cảnh 34 tỉnh/thành &amp; Biển Đảo Việt Nam</strong>
                    <span>Thu tầm nhìn về trọn vẹn dải đất chữ S, Hoàng Sa và Trường Sa</span>
                  </span>
                </span>
                <span className="chr-palette__kind-badge chr-t-micro">Toàn cảnh</span>
              </button>
              <button
                type="button"
                className={`chr-palette__row${activeKey === "quick:passport" ? " is-highlighted" : ""}`}
                onClick={() => {
                  onSelectTab("passport");
                  onClose();
                }}
              >
                <span className="chr-palette__row-main">
                  <CompassIcon size={16} />
                  <span className="chr-palette__row-copy">
                    <strong>Mở Sổ Hộ Chiếu 34 Tỉnh/Thành</strong>
                    <span>Xem ấn triện son ta và Túi Ký Ức của bạn</span>
                  </span>
                </span>
                <span className="chr-palette__kind-badge chr-t-micro">Hộ chiếu</span>
              </button>
            </div>
          )}

          {matchedFamousPlaces.length > 0 && (
            <div className="chr-palette__group">
              <p className="chr-palette__label chr-t-micro">
                Địa danh Việt Nam ({matchedFamousPlaces.length})
              </p>
              {matchedFamousPlaces.map((place) => {
                const prov = PROVINCE_BY_CODE.get(place.provinceCode);
                const provLabel = prov ? formatProvinceDisplay(prov) : `Mã ${place.provinceCode}`;
                const isIsland = place.id === "hai-dang-hs" || place.id === "hai-dang-ts";
                return (
                  <button
                    key={place.id}
                    type="button"
                    className={`chr-palette__row${activeKey === `place:${place.id}` ? " is-highlighted" : ""}`}
                    onClick={() => handleSelectPlace(place)}
                  >
                    <span className="chr-palette__row-main">
                      <MapPinIcon size={16} />
                      <span className="chr-palette__row-copy">
                        <strong>{place.nameVi}</strong>
                        <span>
                          {provLabel} · {place.summary}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`chr-palette__kind-badge chr-t-micro${isIsland ? " is-island" : ""}`}
                    >
                      {isIsland ? "Biển đảo" : "Địa danh"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {matchedHotspots.length > 0 && (
            <div className="chr-palette__group">
              <p className="chr-palette__label chr-t-micro">Vùng nổi bật &amp; Biển đảo</p>
              {matchedHotspots.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  className={`chr-palette__row${activeKey === `hotspot:${spot.id}` ? " is-highlighted" : ""}`}
                  onClick={() => {
                    onJumpHotspot(spot);
                    onClose();
                  }}
                >
                  <span className="chr-palette__row-main">
                    <MapPinIcon size={16} />
                    <span className="chr-palette__row-copy">
                      <strong>{spot.label}</strong>
                      <span>{spot.subtitle}</span>
                    </span>
                  </span>
                  <span
                    className={`chr-palette__kind-badge chr-t-micro${spot.isSovereignty ? " is-island" : ""}`}
                  >
                    {spot.isSovereignty ? "Biển đảo" : "Vùng trọng điểm"}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedProvinces.length > 0 && (
            <div className="chr-palette__group">
              <p className="chr-palette__label chr-t-micro">34 Tỉnh / Thành phố</p>
              {matchedProvinces.map((prov) => (
                <button
                  key={prov.code}
                  type="button"
                  className={`chr-palette__row${activeKey === `prov:${prov.code}` ? " is-highlighted" : ""}`}
                  onClick={() => {
                    onSelectProvince(prov.code);
                    onClose();
                  }}
                >
                  <span className="chr-palette__row-main">
                    <CompassIcon size={15} />
                    <span className="chr-palette__row-copy">
                      <strong>{formatProvinceDisplay(prov)}</strong>
                      <span>
                        {prov.mergedFrom ? `${prov.mergedFrom} · ` : ""}Mở vùng bản đồ tỉnh/thành này
                      </span>
                    </span>
                  </span>
                  <span className="chr-palette__kind-badge is-province chr-t-micro">Tỉnh/TP</span>
                </button>
              ))}
            </div>
          )}

          {matchedStories.length > 0 && (
            <div className="chr-palette__group">
              <p className="chr-palette__label chr-t-micro">
                {normalized ? "Câu chuyện phù hợp" : "Câu chuyện gợi ý"}
              </p>
              {matchedStories.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  className={`chr-palette__row${activeKey === `story:${story.id}` ? " is-highlighted" : ""}`}
                  onClick={() => {
                    onSelectStory(story);
                    onClose();
                  }}
                >
                  <span className="chr-palette__row-main">
                    <span
                      className="chr-cat-dot"
                      style={{
                        backgroundColor:
                          theme === "day"
                            ? CATEGORY_META[story.category].dayColor
                            : CATEGORY_META[story.category].nightColor,
                      }}
                      aria-hidden="true"
                    />
                    <span className="chr-palette__row-copy">
                      <strong>{story.title}</strong>
                      <span>
                        {story.place_label} · {story.province_name}
                      </span>
                    </span>
                  </span>
                  <span className="chr-palette__kind-badge is-story chr-t-micro">Câu chuyện</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
