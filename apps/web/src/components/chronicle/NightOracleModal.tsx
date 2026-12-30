"use client";

import {
  type FeedStory,
  ORACLE_SLIP_LABELS,
  ORACLE_SLIP_NUMERALS,
  pickOracleStories,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon, MapPinIcon } from "../demo/DemoIcons";
import { CATEGORY_META } from "../demo/demo-data";
import { ltPrefersReducedMotion } from "../demo/motion/lt-motion";
import { extractBestPostcardQuote, resolveVietnamCanhLabel } from "./data/postcard-renderer";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import { createOracleScene, type OracleSceneState } from "./three/oracle-scene";
import { ThreeCanvasHost } from "./three/ThreeCanvasHost";
import { CHRONICLE_CANONICAL_CATEGORIES, type DemoTheme } from "./types";

export { pickOracleStories };

export interface NightOracleModalProps {
  open: boolean;
  theme: DemoTheme;
  stories: readonly FeedStory[];
  reducedMotion?: boolean;
  onClose: () => void;
  onFollowStory: (story: FeedStory) => void;
}

function LyTranCloudOrnament({ position }: { position: "top" | "bottom" }) {
  return (
    <svg
      className={`chr-oracle-card__cloud chr-oracle-card__cloud--${position}`}
      viewBox="0 0 180 42"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16 26 C34 10, 56 10, 72 22 C82 8, 98 8, 108 22 C124 10, 146 10, 164 26"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path
        d="M36 33 C54 24, 72 26, 90 32 C108 26, 126 24, 144 33"
        stroke="currentColor"
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity="0.46"
      />
    </svg>
  );
}

function OracleMedallionRings() {
  return (
    <svg className="chr-oracle-card__medallion-svg" viewBox="0 0 112 112" fill="none" aria-hidden="true">
      <circle cx="56" cy="56" r="48" stroke="currentColor" strokeWidth="1.15" opacity="0.54" />
      <circle
        cx="56"
        cy="56"
        r="39"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeDasharray="3 4"
        opacity="0.46"
      />
      <path
        d="M56 3 L58.6 7.5 L56 12 L53.4 7.5 Z M56 100 L58.6 104.5 L56 109 L53.4 104.5 Z"
        fill="currentColor"
        opacity="0.58"
      />
      <path
        d="M3 56 L7.5 53.4 L12 56 L7.5 58.6 Z M100 56 L104.5 53.4 L109 56 L104.5 58.6 Z"
        fill="currentColor"
        opacity="0.58"
      />
    </svg>
  );
}

function ReshuffleGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19 8a7.5 7.5 0 0 0-12.8-2.6L4.5 7.2M4.5 3.5v3.7h3.7M5 16a7.5 7.5 0 0 0 12.8 2.6l1.7-1.8M19.5 20.5v-3.7h-3.7"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NightOracleModal({
  open,
  theme,
  stories,
  reducedMotion = false,
  onClose,
  onFollowStory,
}: NightOracleModalProps) {
  const [drawSeed, setDrawSeed] = useState(0);
  const [excludeIds, setExcludeIds] = useState<ReadonlySet<string>>(() => new Set());
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [flippedIndex, setFlippedIndex] = useState<number | null>(null);
  const [shaking, setShaking] = useState(false);

  const prevOpenRef = useRef(false);
  const flipRafRef = useRef(0);
  const shakeTimerRef = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isReduced = reducedMotion || ltPrefersReducedMotion();

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (open && !wasOpen) {
      setSelectedIndex(null);
      setFlippedIndex(null);
      setExcludeIds(new Set());
      setDrawSeed((prev) => prev + 1 + (Date.now() % 97));
    }
  }, [open]);

  useEffect(() => {
    if (selectedIndex === null) {
      setFlippedIndex(null);
      return;
    }
    if (isReduced) {
      setFlippedIndex(selectedIndex);
      return;
    }
    flipRafRef.current = window.requestAnimationFrame(() => {
      flipRafRef.current = window.requestAnimationFrame(() => {
        setFlippedIndex(selectedIndex);
      });
    });
    return () => {
      window.cancelAnimationFrame(flipRafRef.current);
    };
  }, [selectedIndex, isReduced]);

  useEffect(
    () => () => {
      window.cancelAnimationFrame(flipRafRef.current);
      window.clearTimeout(shakeTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const oracleStories = useMemo(
    () => pickOracleStories(stories, drawSeed, excludeIds),
    [stories, drawSeed, excludeIds],
  );

  const canhLabel = useMemo(() => resolveVietnamCanhLabel(), []);

  const handleReshuffle = useCallback(() => {
    const currentIds = new Set(oracleStories.map((s) => s.id));
    setSelectedIndex(null);
    setFlippedIndex(null);
    setExcludeIds(currentIds);
    setDrawSeed((prev) => prev + 1);
    if (!isReduced) {
      setShaking(true);
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => setShaking(false), 320);
    }
  }, [oracleStories, isReduced]);

  const handleSelectCard = useCallback((index: number) => {
    setSelectedIndex(index);
  }, []);

  const oracleSceneState = useMemo<OracleSceneState>(
    () => ({
      slips: oracleStories.map((story, idx) => ({
        slipNumeral: ORACLE_SLIP_NUMERALS[idx] ?? String(idx + 1),
        slipLabel: ORACLE_SLIP_LABELS[idx] ?? `Quẻ ${idx + 1}`,
        provinceName: story.province_name,
        title: story.title,
        accentColor:
          theme === "day"
            ? CATEGORY_META[story.category].dayColor
            : CATEGORY_META[story.category].nightColor,
      })),
      selectedIndex,
      shaking,
      theme,
      reducedMotion: isReduced,
      onSelectSlip: handleSelectCard,
    }),
    [oracleStories, theme, selectedIndex, shaking, isReduced, handleSelectCard],
  );

  if (!open) return null;

  const hasSelection = selectedIndex !== null;

  return (
    <div className="chr-ritual-layer" data-ritual="oracle" data-theme={theme}>
      <button
        type="button"
        className="chr-ritual__scrim"
        aria-label="Đóng nghi thức Quẻ Đêm"
        tabIndex={-1}
        onClick={onClose}
      />

      <section
        className="chr-oracle chr-glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chr-oracle-title"
        data-theme={theme}
        data-has-selection={hasSelection ? "true" : "false"}
      >
        <header className="chr-oracle__head">
          <div className="chr-oracle__heading-group">
            <p className="chr-oracle__kicker chr-t-micro">
              <span>Nghi thức Quẻ Đêm</span>
              <span aria-hidden="true">·</span>
              <span>{canhLabel}</span>
            </p>
            <h2 id="chr-oracle-title" className="chr-oracle__title">
              Quẻ Đêm — Gieo Duyên Đất Việt
            </h2>
            <p className="chr-oracle__subtitle">
              Chọn một thẻ tre sơn mài để lật mở câu chuyện định mệnh từ 3 tỉnh thành khác nhau
            </p>
          </div>

          <button
            type="button"
            className="chr-ritual__close"
            onClick={onClose}
            aria-label="Đóng Quẻ Đêm"
          >
            <CloseIcon size={18} />
          </button>
        </header>

        {oracleStories.length === 0 ? (
          <div className="chr-oracle__empty">
            <p className="chr-t-body">
              Đang sắp lại ống quẻ từ 34 miền đất Việt. Bạn hãy thử mở lại sau giây lát nhé.
            </p>
            <button type="button" className="chr-oracle__secondary-btn" onClick={onClose}>
              Quay lại bản đồ
            </button>
          </div>
        ) : (
          <>
            <div className="chr-oracle__three-wrap">
              <ThreeCanvasHost
                className="chr-oracle__three-host"
                ariaLabel="Ống xóc quẻ sơn mài 3D và ba thẻ tre"
                reducedMotion={isReduced}
                sceneState={oracleSceneState}
                createScene={createOracleScene}
              />
            </div>

            <div
              className="chr-oracle__stage"
              data-has-selection={hasSelection ? "true" : "false"}
              data-shaking={shaking ? "true" : undefined}
              data-reduced={isReduced ? "true" : "false"}
            >
              {oracleStories.map((story, idx) => {
                const isSelected = selectedIndex === idx;
                const isFlipped = flippedIndex === idx;
                const isDimmed = hasSelection && !isSelected;
                const artwork = resolveStoryArtwork(story);
                const catMeta = CATEGORY_META[story.category];
                const epigraph = extractBestPostcardQuote(story.hook_preview_content, null, 136);
                const slipLabel = ORACLE_SLIP_LABELS[idx] ?? `Quẻ ${idx + 1}`;
                const slipNumeral = ORACLE_SLIP_NUMERALS[idx] ?? String(idx + 1);
                const isLocked = story.viewer.unlock_state === "LOCKED";
                const visualSlot = oracleStories.length === 1 ? 1 : idx;

                return (
                  <div
                    key={`${drawSeed}-${story.id}`}
                    className="chr-oracle-card"
                    data-slot={visualSlot}
                    data-selected={isSelected ? "true" : "false"}
                    data-flipped={isFlipped ? "true" : "false"}
                    data-dimmed={isDimmed ? "true" : "false"}
                  >
                    <div className="chr-oracle-card__inner">
                      <span className="chr-oracle-card__specular" aria-hidden="true" />
                      <div
                        className="chr-oracle-card__face chr-oracle-card__face--front"
                        aria-hidden={isFlipped}
                      >
                        <button
                          type="button"
                          className="chr-oracle-card__pick-btn"
                          tabIndex={hasSelection ? -1 : 0}
                          disabled={hasSelection}
                          aria-label={`Chọn ${slipLabel} để lật câu chuyện định mệnh`}
                          onClick={() => handleSelectCard(idx)}
                        >
                          <span className="chr-oracle-card__frame" aria-hidden="true" />
                          <LyTranCloudOrnament position="top" />
                          <span className="chr-oracle-card__medallion" aria-hidden="true">
                            <OracleMedallionRings />
                            <span className="chr-oracle-card__numeral">{slipNumeral}</span>
                          </span>
                          <span className="chr-oracle-card__slip-copy">
                            <span className="chr-oracle-card__slip-rule" aria-hidden="true">
                              <i />
                            </span>
                            <span className="chr-oracle-card__slip-label">{slipLabel}</span>
                            <span className="chr-oracle-card__slip-hint">Chạm để lật quẻ</span>
                          </span>
                          <LyTranCloudOrnament position="bottom" />
                        </button>
                      </div>

                      <div
                        className="chr-oracle-card__face chr-oracle-card__face--back"
                        aria-hidden={!isFlipped}
                      >
                        <div className="chr-oracle-card__plate">
                          <div className="chr-oracle-card__badges">
                            <span className="chr-oracle-card__cat">
                              <span
                                className="chr-oracle-card__cat-dot"
                                style={{
                                  backgroundColor:
                                    theme === "day" ? catMeta.dayColor : catMeta.nightColor,
                                }}
                                aria-hidden="true"
                              />
                              <span>{CHRONICLE_CANONICAL_CATEGORIES[story.category]}</span>
                            </span>
                            <span className="chr-oracle-card__slip-pill">{slipLabel}</span>
                          </div>
                          <div className="chr-oracle-card__seal-band" aria-hidden="true">
                            <RegionalSealGlyph provinceCode={story.province_code} size={30} />
                            <span className="chr-oracle-card__monogram">{artwork.monogram}</span>
                            <span className="chr-oracle-card__coords chr-t-micro chr-tabular">
                              {artwork.coordLabel}
                            </span>
                          </div>
                        </div>

                        <div className="chr-oracle-card__body">
                          <p className="chr-oracle-card__place">
                            <MapPinIcon size={13} />
                            <span>
                              {story.province_name} · {story.place_label}
                            </span>
                          </p>
                          <h3 className="chr-oracle-card__story-title">{story.title}</h3>
                          <p className="chr-oracle-card__epigraph">“{epigraph}”</p>
                          <p className="chr-oracle-card__status">
                            {isLocked
                              ? "Đọc thử 20% · Mở miễn phí 0đ khi đến tận nơi"
                              : "Câu chuyện đã mở trong hành trình của bạn"}
                          </p>
                        </div>

                        <div className="chr-oracle-card__actions">
                          <button
                            type="button"
                            className="chr-oracle__primary-btn"
                            tabIndex={isFlipped ? 0 : -1}
                            onClick={() => onFollowStory(story)}
                          >
                            <span>Đi tới câu chuyện</span>
                            <span aria-hidden="true">→</span>
                          </button>
                          <button
                            type="button"
                            className="chr-oracle__secondary-btn"
                            tabIndex={isFlipped ? 0 : -1}
                            onClick={handleReshuffle}
                          >
                            <ReshuffleGlyph />
                            <span>Xóc lại ống quẻ</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {!hasSelection && (
              <footer className="chr-oracle__foot">
                <button
                  type="button"
                  className="chr-oracle__reshuffle-link"
                  onClick={handleReshuffle}
                >
                  <ReshuffleGlyph />
                  <span>Xóc lại ống quẻ</span>
                </button>
              </footer>
            )}
          </>
        )}
      </section>
    </div>
  );
}
