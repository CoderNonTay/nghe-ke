"use client";

import type { FeedStory, MapLayerVisibility, StoryCategory } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  ChevronUpIcon,
  HeadphonesIcon,
  MapPinIcon,
  SearchIcon,
} from "../demo/DemoIcons";
import { MorphTabGlyph } from "./MorphIcon";
import { useEdgeFadeScroll } from "./useEdgeFadeScroll";
import { CATEGORY_META } from "../demo/demo-data";
import {
  LT_AUDIO_ENABLED,
  LT_DRAG_SLOP_PX,
  LT_EASE_DRAWER,
  LT_EASE_OUT,
  LT_FLICK_MIN_PX_PER_MS,
  LT_RUBBERBAND,
  LT_SPRING,
  ltPrefersReducedMotion,
} from "../demo/motion/lt-motion";
import { animateSpring, pickDetent, rubberband } from "../demo/motion/lt-spring";
import type { SheetDetent } from "../demo/motion/sheet-detents";
import { CHRONICLE_CITY_PRESETS } from "./data/camera";
import {
  CHRONICLE_TAB_LABELS,
  CHRONICLE_TAB_ORDER,
  type ChronicleTab,
  type DailyCheckinState,
  type DemoTheme,
  type LanternTrail,
  type MapFocus,
  type StoryDistanceRow,
} from "./types";

export type MobileSheetDetent = "collapsed" | SheetDetent;

const MOBILE_DETENT_ORDER: readonly MobileSheetDetent[] = ["collapsed", "peek", "half", "full"];

const MOBILE_CATEGORY_CHIPS: ReadonlyArray<{
  readonly id: StoryCategory | "ALL";
  readonly label: string;
}> = [
  { id: "ALL", label: "Tất cả" },
  { id: "CULTURE_HISTORY", label: "Văn hóa" },
  { id: "STREET_LIFE", label: "Phố phường" },
  { id: "LEGEND_MYSTERY", label: "Bí ẩn" },
];

function computeMobileDetentYs(frameHeight: number, peekHeight: number): Record<MobileSheetDetent, number> {
  const full = 104;
  const tabbarHeight = 66;
  const collapsed = Math.max(full, frameHeight - tabbarHeight - 54);
  const peek = Math.max(full, Math.min(collapsed, frameHeight - tabbarHeight - peekHeight));
  const half = Math.min(peek, Math.max(full, Math.round(frameHeight * 0.48)));
  return { collapsed, peek, half, full };
}

function nextMobileDetent(current: MobileSheetDetent): MobileSheetDetent {
  if (current === "collapsed") return "half";
  if (current === "peek") return "half";
  if (current === "half") return "full";
  return "collapsed";
}

interface DragSample {
  readonly t: number;
  readonly y: number;
}

interface DragState {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly inScroll: boolean;
  readonly caught: boolean;
  phase: "pending" | "active";
  originPointerY: number;
  originSheetY: number;
  samples: DragSample[];
}

function readRenderedY(el: HTMLElement): number {
  const raw = getComputedStyle(el).transform;
  if (!raw || raw === "none") return 0;
  return new DOMMatrixReadOnly(raw).m42;
}

function formatDistanceLabel(km: number): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 10) * 10);
    return `${meters} m`;
  }
  const rounded = km < 10 ? km.toFixed(1).replace(".", ",") : Math.round(km).toString();
  return `${rounded} km`;
}

export interface MobileMapHudProps {
  theme: DemoTheme;
  mapFocus: MapFocus;
  reducedMotion: boolean;
  detent: MobileSheetDetent;
  hidden: boolean;
  loadingFeed: boolean;
  storyRows: readonly StoryDistanceRow[];
  categoryFilter: StoryCategory | "ALL";
  selectedStoryId: string | null;
  scanning: boolean;
  trails: readonly LanternTrail[];
  activeTrailId: string | null;
  dailyCheckin?: DailyCheckinState;
  illuminatedCount?: number;
  totalProvinces?: number;
  onClaimDailyCheckin?: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenOracle: () => void;
  onResetOverview: () => void;
  onSelectCity: (provinceCode: string, coords: { lat: number; lng: number; zoom: number }) => void;
  onDetentChange: (next: MobileSheetDetent) => void;
  onChangeCategory: (cat: StoryCategory | "ALL") => void;
  onOpenStory: (story: FeedStory) => void;
  onScanNearby: () => void;
  onSelectTrail: (trailId: string | null) => void;
  selectedProvinceCode?: string;
  mapLayers?: MapLayerVisibility;
  onChangeMapLayers?: (next: MapLayerVisibility) => void;
  onOpenGazetteer?: (provinceCode: string) => void;
  onOpenArtifacts?: () => void;
}

export function MobileMapHud({
  theme,
  mapFocus,
  reducedMotion,
  detent,
  hidden,
  loadingFeed,
  storyRows,
  categoryFilter,
  selectedStoryId,
  trails,
  activeTrailId,
  illuminatedCount,
  totalProvinces = 34,
  onOpenSearch,
  onSelectCity,
  onDetentChange,
  onChangeCategory,
  onOpenStory,
  onSelectTrail,
  selectedProvinceCode = "ALL",
  onOpenGazetteer,
  onOpenArtifacts,
}: MobileMapHudProps) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const catEdgeFade = useEdgeFadeScroll<HTMLFieldSetElement>();
  const sheetChipsEdgeFade = useEdgeFadeScroll<HTMLDivElement>();
  const deckEdgeFade = useEdgeFadeScroll<HTMLDivElement>();

  const detentRef = useRef<MobileSheetDetent>(detent);
  const hiddenRef = useRef(hidden);
  const onChangeRef = useRef(onDetentChange);
  detentRef.current = detent;
  hiddenRef.current = hidden;
  onChangeRef.current = onDetentChange;

  const frameHeightRef = useRef(844);
  const detentYsRef = useRef(computeMobileDetentYs(844, 186));
  const yRef = useRef(Number.NaN);
  const springRef = useRef<{ stop: () => number } | null>(null);
  const tweenTimerRef = useRef<number | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const lastTargetRef = useRef<MobileSheetDetent>(detent);
  const wasHiddenRef = useRef(hidden);

  const isReduced = reducedMotion || ltPrefersReducedMotion();

  const setY = useCallback((y: number) => {
    yRef.current = y;
    const el = sheetRef.current;
    if (el) el.style.transform = `translate3d(0, ${y}px, 0)`;
  }, []);

  const stopMotion = useCallback((): number => {
    const el = sheetRef.current;
    let y = yRef.current;
    if (springRef.current) {
      y = springRef.current.stop();
      springRef.current = null;
    } else if (tweenTimerRef.current !== null && el) {
      y = readRenderedY(el);
    }
    if (tweenTimerRef.current !== null) {
      window.clearTimeout(tweenTimerRef.current);
      tweenTimerRef.current = null;
    }
    if (el) el.style.transition = "none";
    if (Number.isFinite(y)) setY(y);
    return yRef.current;
  }, [setY]);

  const tweenTo = useCallback(
    (targetY: number, ms: number, ease: string) => {
      const el = sheetRef.current;
      if (!el) return;
      if (tweenTimerRef.current !== null) window.clearTimeout(tweenTimerRef.current);
      el.style.transition = `transform ${ms}ms ${ease}`;
      setY(targetY);
      tweenTimerRef.current = window.setTimeout(() => {
        tweenTimerRef.current = null;
        el.style.transition = "none";
      }, ms + 40);
    },
    [setY],
  );

  const animateTo = useCallback(
    (targetY: number, velocityPxPerMs: number, kind: "settle" | "flick" | "drawer") => {
      if (isReduced) {
        tweenTo(targetY, 120, LT_EASE_OUT);
        return;
      }
      const el = sheetRef.current;
      if (el) el.style.transition = "none";
      springRef.current = animateSpring({
        from: yRef.current,
        to: targetY,
        velocityPxPerMs,
        ...LT_SPRING[kind],
        onUpdate: setY,
        onComplete: () => {
          springRef.current = null;
        },
      });
    },
    [isReduced, setY, tweenTo],
  );

  const measure = useCallback(() => {
    const el = sheetRef.current;
    const parent = el?.offsetParent ?? el?.parentElement;
    if (!el || !(parent instanceof HTMLElement)) return;
    const frameHeight = parent.clientHeight || 844;
    const measuredHead = headRef.current?.offsetHeight ?? 0;
    frameHeightRef.current = frameHeight;
    detentYsRef.current = computeMobileDetentYs(frameHeight, Math.max(176, measuredHead + 60));
  }, []);

  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    measure();
    const hiddenOffsetY = Math.round(frameHeightRef.current * 1.2);
    setY(hiddenRef.current ? hiddenOffsetY : detentYsRef.current[detentRef.current]);
    lastTargetRef.current = detentRef.current;

    const parent = el.offsetParent ?? el.parentElement;
    if (!(parent instanceof HTMLElement) || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (dragRef.current?.phase === "active") return;
      measure();
      stopMotion();
      setY(
        hiddenRef.current
          ? Math.round(frameHeightRef.current * 1.2)
          : detentYsRef.current[detentRef.current],
      );
    });
    observer.observe(parent);
    if (headRef.current) observer.observe(headRef.current);
    return () => observer.disconnect();
  }, [measure, setY, stopMotion]);

  useEffect(() => {
    if (dragRef.current?.phase === "active") return;
    const becameHidden = hidden && !wasHiddenRef.current;
    const becameVisible = !hidden && wasHiddenRef.current;
    wasHiddenRef.current = hidden;

    if (becameHidden) {
      stopMotion();
      tweenTo(Math.round(frameHeightRef.current * 1.2), 240, isReduced ? LT_EASE_OUT : LT_EASE_DRAWER);
      return;
    }
    if (hidden) return;
    if (becameVisible) {
      stopMotion();
      lastTargetRef.current = detent;
      animateTo(detentYsRef.current[detent], 0, "drawer");
      return;
    }
    if (detent !== lastTargetRef.current) {
      stopMotion();
      lastTargetRef.current = detent;
      animateTo(detentYsRef.current[detent], 0, "settle");
    }
  }, [detent, hidden, animateTo, stopMotion, tweenTo, isReduced]);

  useEffect(
    () => () => {
      springRef.current?.stop();
      if (tweenTimerRef.current !== null) window.clearTimeout(tweenTimerRef.current);
    },
    [],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || hiddenRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea")) return;

    const inScroll = Boolean(scrollRef.current?.contains(target));
    const caught = Boolean(springRef.current || tweenTimerRef.current !== null);
    const currentY = stopMotion();

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      inScroll,
      caught,
      phase: caught ? "active" : "pending",
      originPointerY: e.clientY,
      originSheetY: currentY,
      samples: [{ t: e.timeStamp, y: e.clientY }],
    };

    if (caught) {
      try {
        sheetRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;

    if (d.phase === "pending") {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.hypot(dx, dy) < LT_DRAG_SLOP_PX) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        dragRef.current = null;
        return;
      }
      if (d.inScroll && scrollRef.current) {
        const atTop = scrollRef.current.scrollTop <= 0;
        if (dy < 0 || !atTop) {
          dragRef.current = null;
          return;
        }
      }
      d.phase = "active";
      d.originPointerY = e.clientY;
      d.originSheetY = yRef.current;
      d.samples = [{ t: e.timeStamp, y: e.clientY }];
      try {
        sheetRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    const { full, collapsed } = detentYsRef.current;
    const raw = d.originSheetY + (e.clientY - d.originPointerY);
    const dim = frameHeightRef.current * 0.45;
    let clamped = raw;
    if (raw < full) clamped = full - rubberband(full - raw, dim, LT_RUBBERBAND);
    else if (raw > collapsed) clamped = collapsed + rubberband(raw - collapsed, dim, LT_RUBBERBAND);

    setY(clamped);
    d.samples.push({ t: e.timeStamp, y: e.clientY });
    if (d.samples.length > 4) d.samples.shift();
  };

  const finishDrag = (e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (d.phase !== "active") {
      if (d.caught) animateTo(detentYsRef.current[detentRef.current], 0, "settle");
      return;
    }

    let v = 0;
    if (!cancelled && d.samples.length >= 2) {
      const first = d.samples[0];
      const last = d.samples[d.samples.length - 1];
      const dt = last.t - first.t;
      if (dt > 0) v = (last.y - first.y) / dt;
    }

    const ys = MOBILE_DETENT_ORDER.map((key) => detentYsRef.current[key]);
    const fromIdx = MOBILE_DETENT_ORDER.indexOf(detentRef.current);
    const nextIdx = pickDetent(yRef.current, v, ys, fromIdx);
    const nextDetent = MOBILE_DETENT_ORDER[nextIdx] ?? detentRef.current;
    const flick = Math.abs(v) >= LT_FLICK_MIN_PX_PER_MS;

    lastTargetRef.current = nextDetent;
    animateTo(detentYsRef.current[nextDetent], v, flick ? "flick" : "settle");
    if (nextDetent !== detentRef.current) {
      onChangeRef.current(nextDetent);
    }
  };

  const isExpanded = detent === "half" || detent === "full";

  return (
    <>
      <div className="chr-mobile-top">
        <div className="chr-mobile-strip">
          <button
            type="button"
            className="chr-mobile-strip__search chr-t-label"
            onClick={onOpenSearch}
            aria-label="Tìm địa danh, tỉnh thành hoặc câu chuyện"
          >
            <SearchIcon size={15} />
            <span>{mapFocus.label}</span>
          </button>
        </div>

        <fieldset
          ref={catEdgeFade.ref}
          className="chr-mobile-cat-row"
          style={catEdgeFade.style}
          onScroll={catEdgeFade.onScroll}
          aria-label="Lọc thể loại truyện"
        >
          {MOBILE_CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="chr-mobile-cat-chip chr-t-micro"
              aria-pressed={categoryFilter === chip.id}
              onClick={() => onChangeCategory(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </fieldset>
      </div>

      <section
        ref={sheetRef}
        className="chr-mobile-sheet"
        data-detent={detent}
        data-hidden={hidden ? "true" : undefined}
        aria-label="Câu chuyện quanh đây"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
      >
        <div ref={headRef} className="chr-mobile-sheet__head">
          <button
            type="button"
            className="chr-mobile-sheet__slim-row"
            aria-expanded={isExpanded}
            onClick={() => onDetentChange(nextMobileDetent(detent))}
          >
            <span className="chr-mobile-sheet__slim-label chr-tabular">
              {storyRows.length} câu chuyện quanh đây
            </span>
            <span className="chr-rot" data-open={isExpanded ? "true" : "false"} aria-hidden="true">
              <ChevronUpIcon size={16} />
            </span>
          </button>
        </div>

        <div ref={scrollRef} className="chr-mobile-sheet__body">
          {typeof illuminatedCount === "number" && (
            <p className="chr-mobile-sheet__tally chr-t-micro chr-tabular">
              {illuminatedCount}/{totalProvinces} tỉnh sáng đèn
            </p>
          )}

          {/* Băng chip thành phố & 5 Cung Đường Đèn Lồng */}
          <div
            ref={sheetChipsEdgeFade.ref}
            className="chr-mobile-sheet__chips"
            style={sheetChipsEdgeFade.style}
            onScroll={sheetChipsEdgeFade.onScroll}
          >
            {CHRONICLE_CITY_PRESETS.slice(0, 5).map((city) => (
              <button
                key={city.id}
                type="button"
                className="chr-cat-chip chr-t-micro"
                onClick={() =>
                  onSelectCity(city.provinceCode, {
                    lat: city.lat,
                    lng: city.lng,
                    zoom: city.zoom,
                  })
                }
              >
                {city.buttonLabel}
              </button>
            ))}
            {trails[0] && (
              <button
                type="button"
                className="chr-cat-chip chr-t-micro"
                aria-pressed={activeTrailId !== null}
                onClick={() => onSelectTrail(activeTrailId ? null : trails[0].id)}
              >
                Cung Đường
              </button>
            )}
            {onOpenGazetteer && (
              <button
                type="button"
                className="chr-cat-chip chr-t-micro"
                onClick={() =>
                  onOpenGazetteer(selectedProvinceCode !== "ALL" ? selectedProvinceCode : "01")
                }
              >
                Dư Địa Chí
              </button>
            )}
            {onOpenArtifacts && (
              <button
                type="button"
                className="chr-cat-chip chr-t-micro"
                onClick={onOpenArtifacts}
              >
                Hiện vật 3D
              </button>
            )}
          </div>

          {loadingFeed && storyRows.length === 0 ? (
            <p className="chr-t-body chr-mobile-sheet__empty">Đang tìm câu chuyện quanh đây…</p>
          ) : (
            <div
              ref={deckEdgeFade.ref}
              className="chr-mobile-deck"
              style={deckEdgeFade.style}
              onScroll={deckEdgeFade.onScroll}
            >
              {storyRows.map(({ story, distanceKm }) => {
                const isUnlocked = story.viewer.unlock_state !== "LOCKED";
                const isActive = selectedStoryId === story.id;
                return (
                  <button
                    key={story.id}
                    type="button"
                    className={`chr-mobile-card${isActive ? " is-active" : ""}`}
                    data-cat={story.category}
                    onClick={() => onOpenStory(story)}
                  >
                    <span className="chr-mobile-card__copy">
                      <span className="chr-mobile-card__meta chr-t-micro chr-tabular">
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
                        <span>{story.place_label}</span>
                        <span>· {formatDistanceLabel(distanceKm)}</span>
                        <span>· {isUnlocked ? "Đã mở" : "20%"}</span>
                      </span>
                      <span className="chr-mobile-card__title">{story.title}</span>
                      <span className="chr-mobile-card__place chr-t-micro">
                        <MapPinIcon size={11} />
                        <span>{story.province_name}</span>
                        {LT_AUDIO_ENABLED && (
                          <span className="chr-mobile-card__audio">
                            <HeadphonesIcon size={10} />
                            <span>Nghe</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export interface MobileTabBarProps {
  activeTab: ChronicleTab;
  tabDots: Readonly<Partial<Record<ChronicleTab, boolean>>>;
  onSelectTab: (tab: ChronicleTab) => void;
}

export function MobileTabBar({ activeTab, tabDots, onSelectTab }: MobileTabBarProps) {
  return (
    <nav className="chr-tabbar" aria-label="Điều hướng 5 tab chính Nghe Kể">
      {CHRONICLE_TAB_ORDER.map((tab) => {
        const isActive = activeTab === tab;
        const hasDot = Boolean(tabDots[tab]);
        return (
          <button
            key={tab}
            type="button"
            className="chr-tabbar__btn"
            aria-current={isActive ? "page" : undefined}
            aria-label={hasDot ? `${CHRONICLE_TAB_LABELS[tab]}, có mục mới` : undefined}
            onClick={() => onSelectTab(tab)}
          >
            <span className="chr-tabbar__icon">
              <MorphTabGlyph tab={tab} active={isActive} size={20} />
              {hasDot && <span className="chr-tabbar__dot" aria-hidden="true" />}
            </span>
            <span className="chr-tabbar__label chr-t-micro">{CHRONICLE_TAB_LABELS[tab]}</span>
          </button>
        );
      })}
    </nav>
  );
}

export interface MobileImmersiveStageProps {
  theme: DemoTheme;
  inDesktopFrame: boolean;
  onExitMobileImmersive: () => void;
  children: React.ReactNode;
}

export function MobileImmersiveStage({
  theme,
  inDesktopFrame,
  onExitMobileImmersive,
  children,
}: MobileImmersiveStageProps) {
  if (!inDesktopFrame) {
    return <>{children}</>;
  }

  return (
    <div className="chr-mobile-stage" data-theme={theme}>
      <div className="chr-mobile-stage__bar chr-glass-thin">
        <span className="chr-mobile-stage__label chr-t-label">
          Chế độ Mobile 100% Immersive · 390×844
        </span>
        <button
          type="button"
          className="chr-mobile-stage__exit chr-t-label"
          onClick={onExitMobileImmersive}
        >
          Thoát Mobile · Quay lại Desktop
        </button>
      </div>
      <div className="chr-mobile-device">{children}</div>
    </div>
  );
}
