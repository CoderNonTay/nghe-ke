"use client";

import type { NarratorVoiceId } from "@nghe-ke/shared";
import Link from "next/link";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { type PointerEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRightSvg,
  CompassSvg,
  FlameSvg,
  LandmarkVignetteSvg,
  MapPinSvg,
  PauseSvg,
  PlaySvg,
  SealSvg,
} from "./LandingIcons";
import {
  INTERACTIVE_MAP_LANDMARKS,
  INTERACTIVE_PROVINCE_SEALS,
  LANDING_METRICS,
  LANDING_VOICE_TRACKS,
  type LandingVoiceTrack,
} from "./nghe-ke-landing-data";

export interface LandingStickyShowcaseProps {
  readonly activeDeckVoiceId: NarratorVoiceId;
  readonly deckPlaying: boolean;
  readonly deckProgressPct: number;
  readonly deckTimeLabel: string;
  readonly deckAudioNote: string | null;
  readonly onSelectDeckVoice: (track: LandingVoiceTrack, autoPlay: boolean) => void;
  readonly onToggleDeckPlay: () => void;
}

const REGION_FILTERS = ["Tất cả", "Bắc Bộ", "Miền Trung", "Nam Bộ", "Biển Đảo"] as const;

const WAVE_BAR_SLOTS = [
  "w01",
  "w02",
  "w03",
  "w04",
  "w05",
  "w06",
  "w07",
  "w08",
  "w09",
  "w10",
  "w11",
  "w12",
  "w13",
  "w14",
] as const;

export function LandingStickyShowcase({
  activeDeckVoiceId,
  deckPlaying,
  deckProgressPct,
  deckTimeLabel,
  deckAudioNote,
  onSelectDeckVoice,
  onToggleDeckPlay,
}: LandingStickyShowcaseProps) {
  const [regionFilter, setRegionFilter] = useState<(typeof REGION_FILTERS)[number]>("Tất cả");
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>(
    INTERACTIVE_MAP_LANDMARKS[0]?.id ?? "lm-thap-rua",
  );
  const [selectedSealCode, setSelectedSealCode] = useState<string>(
    INTERACTIVE_PROVINCE_SEALS[0]?.code ?? "01",
  );
  const [sealYaw, setSealYaw] = useState<number>(-14);
  const [sealPitch, setSealPitch] = useState<number>(8);
  const [draggingSeal, setDraggingSeal] = useState(false);
  const dragOriginRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const card1Ref = useRef<HTMLDivElement | null>(null);
  const card2Ref = useRef<HTMLDivElement | null>(null);
  const card3Ref = useRef<HTMLDivElement | null>(null);
  const [cardScales, setCardScales] = useState<[number, number, number]>([1, 1, 1]);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return undefined;

    let rafId = 0;
    const updateScales = () => {
      rafId = 0;
      const cards = [card1Ref.current, card2Ref.current, card3Ref.current];
      const next: [number, number, number] = [1, 1, 1];
      for (let i = 0; i < 2; i += 1) {
        const current = cards[i];
        const nextCard = cards[i + 1];
        if (!current || !nextCard) continue;
        const nextTop = nextCard.getBoundingClientRect().top;
        const threshold = window.innerHeight * 0.72;
        if (nextTop < threshold) {
          const progress = Math.min(1, Math.max(0, (threshold - nextTop) / (threshold * 0.65)));
          next[i] = Number((1 - progress * 0.04).toFixed(4));
        }
      }
      setCardScales(next);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScales);
      }
    };

    updateScales();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const visibleLandmarks =
    regionFilter === "Tất cả"
      ? INTERACTIVE_MAP_LANDMARKS
      : INTERACTIVE_MAP_LANDMARKS.filter((lm) => lm.regionTag === regionFilter);

  const activeLandmark =
    visibleLandmarks.find((lm) => lm.id === selectedLandmarkId) ??
    visibleLandmarks[0] ??
    INTERACTIVE_MAP_LANDMARKS[0];

  const activeVoice =
    LANDING_VOICE_TRACKS.find((v) => v.voiceId === activeDeckVoiceId) ?? LANDING_VOICE_TRACKS[0];

  const activeSeal =
    INTERACTIVE_PROVINCE_SEALS.find((s) => s.code === selectedSealCode) ??
    INTERACTIVE_PROVINCE_SEALS[0];

  const handleSealPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    setDraggingSeal(true);
    dragOriginRef.current = {
      x: event.clientX,
      y: event.clientY,
      yaw: sealYaw,
      pitch: sealPitch,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSealPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingSeal || !dragOriginRef.current) return;
    const dx = event.clientX - dragOriginRef.current.x;
    const dy = event.clientY - dragOriginRef.current.y;
    setSealYaw(Math.max(-42, Math.min(42, dragOriginRef.current.yaw + dx * 0.38)));
    setSealPitch(Math.max(-24, Math.min(24, dragOriginRef.current.pitch - dy * 0.28)));
  };

  const handleSealPointerUp = () => {
    setDraggingSeal(false);
    dragOriginRef.current = null;
  };

  return (
    <section aria-label="Ba trụ cột trải nghiệm Nghe Kể" className="nk-sticky-section">
      <div className="nk-section-head">
        <p className="nk-section-eyebrow">BA TRỤ CỘT DI SẢN</p>
        <h2 className="nk-section-h2">
          Văn hóa – Lịch sử, Chuyện phố phường &amp; Truyền thuyết – Bí ẩn
        </h2>
        <p className="nk-section-sub">
          Từ bản đồ 2D vẽ tay tới giọng kể 3 miền và cuốn hộ chiếu đóng triện từng tỉnh thành.
        </p>
      </div>

      <div className="nk-sticky-stack">
        {/* THẺ 1 — GIẤY DÓ CỔ: BẢN ĐỒ KÝ ỨC 34 TỈNH & 1.000+ TIỂU HỌA */}
        <div className="nk-sticky-slot" id="ban-do" ref={card1Ref} style={{ zIndex: 1 }}>
          <article
            className={`nk-stack-card is-paper ${cardScales[0] < 0.995 ? "is-receded" : ""}`}
            style={{ transform: `scale(${cardScales[0]})` }}
          >
            <div className="nk-stack-left">
              <p className="nk-stack-kicker">01 · BẢN ĐỒ KÝ ỨC 34 TỈNH</p>
              <h3 className="nk-stack-h3">
                Bản Đồ Ký Ức {LANDING_METRICS.provincesCount} Tỉnh &amp;{" "}
                {LANDING_METRICS.placesCount.toLocaleString("vi-VN")}+ Tiểu Họa
              </h3>
              <p className="nk-stack-copy">
                Mỗi địa danh trên nền bản đồ khắc gỗ – thủy mặc đều mang tiểu họa 2D vẽ tay cùng
                vùng mờ {LANDING_METRICS.fuzzyMinM}–{LANDING_METRICS.fuzzyMaxM}m bảo vệ không gian
                sống. Chạm vào từng vùng để đọc thử {LANDING_METRICS.previewPercent}% ngay lập tức.
              </p>

              <fieldset aria-label="Lọc vùng miền trên bản đồ thử" className="nk-chip-row">
                {REGION_FILTERS.map((region) => (
                  <button
                    aria-pressed={regionFilter === region}
                    className={`nk-chip-btn ${regionFilter === region ? "is-active" : ""}`}
                    key={region}
                    onClick={() => {
                      setRegionFilter(region);
                      const first =
                        region === "Tất cả"
                          ? INTERACTIVE_MAP_LANDMARKS[0]
                          : INTERACTIVE_MAP_LANDMARKS.find((lm) => lm.regionTag === region);
                      if (first) setSelectedLandmarkId(first.id);
                    }}
                    type="button"
                  >
                    {region}
                  </button>
                ))}
              </fieldset>

              <div className="nk-stack-actions">
                <Link className="nk-stack-link" href="/demo">
                  <span>Mở bản đồ đầy đủ</span>
                  <ArrowRightSvg size={15} />
                </Link>
              </div>
            </div>

            <div className="nk-stack-right">
              <div className="nk-mini-map-board">
                <div className="nk-mini-map-canvas">
                  <svg
                    aria-label="Bản đồ tương tác 34 tỉnh/thành cùng Quần đảo Hoàng Sa và Quần đảo Trường Sa"
                    className="nk-mini-map-svg"
                    fill="none"
                    role="img"
                    viewBox="0 0 280 280"
                  >
                    <circle
                      cx="126"
                      cy="138"
                      fill="none"
                      r="106"
                      stroke="currentColor"
                      strokeDasharray="3 5"
                      strokeOpacity="0.16"
                    />
                    <path
                      d="M96 22 L124 26 L140 46 L128 66 L136 98 L156 130 L170 162 L172 198 L152 224 L132 246 L112 260 L102 248 L120 226 L132 200 L140 172 L132 140 L114 108 L98 78 L84 52 Z"
                      fill="currentColor"
                      fillOpacity="0.12"
                      stroke="currentColor"
                      strokeLinejoin="round"
                      strokeOpacity="0.45"
                      strokeWidth="1.5"
                    />
                    <g>
                      <circle
                        cx="216"
                        cy="126"
                        fill="none"
                        r="13"
                        stroke="currentColor"
                        strokeDasharray="2 3"
                        strokeOpacity="0.45"
                      />
                      <circle cx="213" cy="124" fill="currentColor" r="2.2" />
                      <circle cx="220" cy="128" fill="currentColor" r="1.8" />
                      <text
                        fill="currentColor"
                        fontSize="8.5"
                        fontWeight="600"
                        opacity="0.82"
                        textAnchor="middle"
                        x="216"
                        y="150"
                      >
                        Hoàng Sa (VN)
                      </text>
                    </g>
                    <g>
                      <circle
                        cx="222"
                        cy="208"
                        fill="none"
                        r="14"
                        stroke="currentColor"
                        strokeDasharray="2 3"
                        strokeOpacity="0.45"
                      />
                      <circle cx="218" cy="206" fill="currentColor" r="2.2" />
                      <circle cx="226" cy="210" fill="currentColor" r="1.8" />
                      <text
                        fill="currentColor"
                        fontSize="8.5"
                        fontWeight="600"
                        opacity="0.82"
                        textAnchor="middle"
                        x="222"
                        y="233"
                      >
                        Trường Sa (VN)
                      </text>
                    </g>
                  </svg>

                  {visibleLandmarks.map((lm) => {
                    const active = lm.id === activeLandmark.id;
                    return (
                      <button
                        aria-label={`Xem truyện ${lm.name} tại ${lm.provinceLabel}`}
                        aria-pressed={active}
                        className={`nk-mini-pin ${active ? "is-active" : ""}`}
                        key={lm.id}
                        onClick={() => setSelectedLandmarkId(lm.id)}
                        style={{ left: `${lm.mapX}%`, top: `${lm.mapY}%` }}
                        type="button"
                      >
                        <span className="nk-mini-pin-dot" />
                      </button>
                    );
                  })}
                </div>

                <section
                  aria-label="Xem trước địa danh đang chọn"
                  aria-live="polite"
                  className="nk-mini-preview-card"
                >
                  <div className="nk-mini-preview-top">
                    <div className="nk-mini-preview-vignette">
                      <LandmarkVignetteSvg kind={activeLandmark.vignette} size={46} />
                    </div>
                    <div className="nk-mini-preview-meta">
                      <p className="nk-mini-preview-pillar">{activeLandmark.pillar}</p>
                      <h4 className="nk-mini-preview-title">{activeLandmark.name}</h4>
                      <p className="nk-mini-preview-place">
                        <MapPinSvg size={12} />
                        <span>{activeLandmark.provinceLabel}</span>
                      </p>
                    </div>
                  </div>
                  <p className="nk-mini-preview-excerpt">{activeLandmark.previewExcerpt}</p>
                  <div className="nk-mini-preview-foot">
                    <span>{activeLandmark.unlockHint}</span>
                    <Link href="/demo">Đọc tại /demo →</Link>
                  </div>
                </section>
              </div>
            </div>
          </article>
        </div>

        {/* THẺ 2 — SƠN MÀI SON TRẦM (#7A281B): ĐÀI NGHE KỂ & 5 GIỌNG ĐỌC 3 MIỀN */}
        <div className="nk-sticky-slot" id="dai-nghe-ke" ref={card2Ref} style={{ zIndex: 2 }}>
          <article
            className={`nk-stack-card is-lacquer ${cardScales[1] < 0.995 ? "is-receded" : ""}`}
            style={{ transform: `scale(${cardScales[1]})` }}
          >
            <div className="nk-stack-left">
              <p className="nk-stack-kicker">02 · ĐÀI NGHE KỂ</p>
              <h3 className="nk-stack-h3">
                Đài Nghe Kể &amp; {LANDING_METRICS.narratorVoicesCount} Giọng Đọc 3 Miền
              </h3>
              <p className="nk-stack-copy">
                Chuyển mượt giữa 5 giọng kể Bắc – Trung – Nam – Miền Tây ngay trong khi đọc hoặc
                nghe rảnh tay. Phát trực tuyến chuẩn HTTP Range để máy luôn nhẹ nhàng.
              </p>

              <div aria-label="Chọn giọng đọc vùng miền" className="nk-voice-selector" role="tablist">
                {LANDING_VOICE_TRACKS.map((track) => {
                  const active = track.voiceId === activeVoice.voiceId;
                  return (
                    <button
                      aria-selected={active}
                      className={`nk-voice-tab ${active ? "is-active" : ""}`}
                      key={track.voiceId}
                      onClick={() => onSelectDeckVoice(track, true)}
                      role="tab"
                      type="button"
                    >
                      <span>{track.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="nk-stack-actions">
                <Link className="nk-stack-link is-light" href="/demo">
                  <span>Nghe trọn bộ tại Đài Nghe Kể</span>
                  <ArrowRightSvg size={15} />
                </Link>
              </div>
            </div>

            <div className="nk-stack-right">
              <div className="nk-lacquer-player">
                <div className="nk-lacquer-player-head">
                  <div>
                    <p className="nk-lacquer-region">{activeVoice.regionTag}</p>
                    <h4 className="nk-lacquer-narrator">
                      {activeVoice.narratorName} · {activeVoice.label}
                    </h4>
                  </div>
                  <span className="nk-lacquer-duration">
                    {deckTimeLabel} / {activeVoice.durationLabel}
                  </span>
                </div>

                <p className="nk-lacquer-quote">{activeVoice.sampleLine}</p>

                <div aria-hidden="true" className="nk-lacquer-wave">
                  {activeVoice.bars.map((height, idx) => (
                    <span
                      className={`nk-lacquer-bar ${deckPlaying ? "is-playing" : ""}`}
                      key={`${activeVoice.voiceId}-${WAVE_BAR_SLOTS[idx] ?? "bar"}`}
                      style={{
                        height: `${deckPlaying ? height : Math.max(20, Math.round(height * 0.42))}%`,
                        animationDelay: `${idx * 65}ms`,
                      }}
                    />
                  ))}
                </div>

                <div className="nk-lacquer-controls">
                  <button
                    aria-label={
                      deckPlaying
                        ? `Tạm dừng giọng ${activeVoice.narratorName}`
                        : `Phát thử giọng ${activeVoice.narratorName}`
                    }
                    aria-pressed={deckPlaying}
                    className="nk-lacquer-play-btn"
                    onClick={onToggleDeckPlay}
                    type="button"
                  >
                    {deckPlaying ? <PauseSvg size={15} /> : <PlaySvg size={15} />}
                    <span>{deckPlaying ? "Tạm dừng" : "Phát giọng này"}</span>
                  </button>

                  <div aria-hidden="true" className="nk-lacquer-progress-rail">
                    <div
                      className="nk-lacquer-progress-fill"
                      style={{ width: `${Math.min(100, Math.max(6, deckProgressPct))}%` }}
                    />
                  </div>
                </div>

                {deckAudioNote ? (
                  <p className="nk-lacquer-note" role="status">
                    {deckAudioNote}
                  </p>
                ) : null}
              </div>
            </div>
          </article>
        </div>

        {/* THẺ 3 — MEN LAM / TRÀM CỔ (#1F3A3D): HỘ CHIẾU ẤN TRIỆN 3D & MỞ KHÓA KÉP 0Đ */}
        <div className="nk-sticky-slot" id="ho-chieu" ref={card3Ref} style={{ zIndex: 3 }}>
          <article className="nk-stack-card is-indigo" style={{ transform: `scale(${cardScales[2]})` }}>
            <div className="nk-stack-left">
              <p className="nk-stack-kicker">03 · HỘ CHIẾU 34 TỈNH &amp; MỞ KHÓA 0Đ</p>
              <h3 className="nk-stack-h3">Hộ Chiếu Ấn Triện 3D &amp; Mở Khóa Kép 0đ</h3>
              <p className="nk-stack-copy">
                Đặt chân tới nơi để đóng dấu Triện Son thực địa 0đ, hoặc dùng{" "}
                {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa tích miễn phí hằng ngày để mở chuyện
                từ xa. Giai đoạn Phase 1A không có giao dịch tiền thật.
              </p>

              <div className="nk-dual-unlock-pills">
                <div className="nk-unlock-pill">
                  <CompassSvg size={15} />
                  <span>Thực địa GPS · 0đ</span>
                </div>
                <div className="nk-unlock-pill">
                  <FlameSvg size={15} />
                  <span>{LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa · Miễn phí</span>
                </div>
              </div>

              <fieldset aria-label="Chọn ấn triện tỉnh thành" className="nk-seal-province-row">
                {INTERACTIVE_PROVINCE_SEALS.map((seal) => {
                  const active = seal.code === activeSeal.code;
                  return (
                    <button
                      aria-pressed={active}
                      className={`nk-seal-prov-btn ${active ? "is-active" : ""}`}
                      key={seal.code}
                      onClick={() => {
                        setSelectedSealCode(seal.code);
                        setSealYaw((prev) => (prev >= 0 ? -16 : 16));
                      }}
                      type="button"
                    >
                      {seal.shortName}
                    </button>
                  );
                })}
              </fieldset>

              <div className="nk-stack-actions">
                <Link className="nk-stack-link is-light" href="/demo">
                  <span>Xem Hộ Chiếu 34 tỉnh</span>
                  <ArrowRightSvg size={15} />
                </Link>
              </div>
            </div>

            <div className="nk-stack-right">
              <div className="nk-seal-stage-box">
                <div
                  className={`nk-seal-3d-viewport ${draggingSeal ? "is-dragging" : ""}`}
                  onPointerCancel={handleSealPointerUp}
                  onPointerDown={handleSealPointerDown}
                  onPointerMove={handleSealPointerMove}
                  onPointerUp={handleSealPointerUp}
                >
                  <div
                    aria-label={`Ấn triện 3D ${activeSeal.sealTitle} — kéo hoặc nhấn nút để xoay`}
                    className={`nk-seal-medallion is-${activeSeal.accentHue}`}
                    role="img"
                    style={{
                      transform: `rotateX(${sealPitch}deg) rotateY(${sealYaw}deg)`,
                    }}
                  >
                    <div className="nk-seal-rim" />
                    <div className="nk-seal-core">
                      <SealSvg size={28} />
                      <span className="nk-seal-code-tag">MÃ {activeSeal.code}</span>
                      <strong className="nk-seal-name">{activeSeal.sealTitle}</strong>
                      <span className="nk-seal-region">{activeSeal.fullName}</span>
                    </div>
                  </div>
                </div>

                <div className="nk-seal-caption">
                  <div className="nk-seal-caption-head">
                    <span>{activeSeal.regionLabel}</span>
                    <span className="nk-seal-mode-tag">{activeSeal.unlockMode}</span>
                  </div>
                  <p className="nk-seal-lore">{activeSeal.loreSummary}</p>
                  <div className="nk-seal-rotate-controls">
                    <button
                      className="nk-seal-rotate-btn"
                      onClick={() => setSealYaw((y) => Math.max(-40, y - 16))}
                      type="button"
                    >
                      ↺ Xoay trái
                    </button>
                    <button
                      className="nk-seal-rotate-btn"
                      onClick={() => {
                        setSealYaw(0);
                        setSealPitch(0);
                      }}
                      type="button"
                    >
                      Chính diện
                    </button>
                    <button
                      className="nk-seal-rotate-btn"
                      onClick={() => setSealYaw((y) => Math.min(40, y + 16))}
                      type="button"
                    >
                      Xoay phải ↻
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
