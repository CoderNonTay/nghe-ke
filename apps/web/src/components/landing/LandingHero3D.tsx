"use client";

import Link from "next/link";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { type PointerEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRightSvg,
  AudioWaveSvg,
  LandmarkVignetteSvg,
  PauseSvg,
  PlaySvg,
  SealSvg,
} from "./LandingIcons";
import {
  HERO_AUDIO_TRACK,
  HERO_ROTATING_PHRASES,
  LANDING_METRICS,
  type LandmarkVignetteKind,
  THREE_STORY_PILLARS,
} from "./nghe-ke-landing-data";

export interface LandingHero3DProps {
  readonly heroAudioPlaying: boolean;
  readonly heroAudioProgressPct: number;
  readonly heroAudioTimeLabel: string;
  readonly heroAudioNote: string | null;
  readonly onToggleHeroAudio: () => void;
}

const HERO_VIGNETTE_CYCLE: readonly {
  readonly kind: LandmarkVignetteKind;
  readonly title: string;
  readonly sub: string;
}[] = [
  { kind: "thap-rua", title: "Tháp Rùa", sub: "Hồ Gươm · Hà Nội" },
  { kind: "o-quan-chuong", title: "Ô Quan Chưởng", sub: "Phố cổ · Hà Nội" },
  { kind: "truong-tien", title: "Cầu Trường Tiền", sub: "Sông Hương · Huế" },
] as const;

const HERO_WAVE_BARS = [
  { id: "hw-01", height: 34 },
  { id: "hw-02", height: 72 },
  { id: "hw-03", height: 48 },
  { id: "hw-04", height: 92 },
  { id: "hw-05", height: 58 },
  { id: "hw-06", height: 84 },
  { id: "hw-07", height: 42 },
  { id: "hw-08", height: 76 },
  { id: "hw-09", height: 62 },
  { id: "hw-10", height: 88 },
  { id: "hw-11", height: 50 },
  { id: "hw-12", height: 68 },
] as const;

export function LandingHero3D({
  heroAudioPlaying,
  heroAudioProgressPct,
  heroAudioTimeLabel,
  heroAudioNote,
  onToggleHeroAudio,
}: LandingHero3DProps) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return undefined;

    const timer = window.setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % HERO_ROTATING_PHRASES.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rx: Number((-ny * 5.5).toFixed(2)),
      ry: Number((nx * 6).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const activePhrase = HERO_ROTATING_PHRASES[phraseIdx] ?? HERO_ROTATING_PHRASES[0];
  const activeVignette =
    HERO_VIGNETTE_CYCLE[phraseIdx % HERO_VIGNETTE_CYCLE.length] ?? HERO_VIGNETTE_CYCLE[0];

  return (
    <section className="nk-hero" id="top">
      <div className="nk-hero-copy">
        <p className="nk-hero-eyebrow">
          <span aria-hidden="true" className="nk-eyebrow-dot" />
          <span>
            {LANDING_METRICS.provincesCount} tỉnh/thành · {LANDING_METRICS.sovereigntyShort} ·{" "}
            {LANDING_METRICS.placesCount.toLocaleString("vi-VN")}+ địa danh vẽ tay
          </span>
        </p>

        <h1 className="nk-hero-h1">
          <span className="nk-hero-h1-line">Mở trang bản đồ,</span>
          <span className="nk-hero-rotator-slot">
            <span className={`nk-rotating-pill is-${activePhrase.tone}`} key={activePhrase.id}>
              <span aria-hidden="true" className="nk-rotating-dot" />
              <span>{activePhrase.label}</span>
            </span>
          </span>
          <span className="nk-hero-h1-line">giữa đất Việt.</span>
        </h1>

        <p className="nk-hero-desc">
          Đọc thử {LANDING_METRICS.previewPercent}% mọi câu chuyện khắp{" "}
          {LANDING_METRICS.provincesCount} tỉnh/thành, mở khóa trọn vẹn 0đ khi đặt chân tới địa
          điểm thực tế hoặc dùng {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa miễn phí.
        </p>

        <ul aria-label="Ba mạch chuyện chính của Nghe Kể" className="nk-pillar-row">
          {THREE_STORY_PILLARS.map((pillar) => (
            <li className="nk-pillar-chip" key={pillar.id}>
              {pillar.label}
            </li>
          ))}
        </ul>

        <div className="nk-hero-cta-row">
          <Link className="nk-btn-primary" href="/demo">
            <span>Mở Bản Đồ ngay</span>
            <ArrowRightSvg size={16} />
          </Link>

          <button
            aria-label={
              heroAudioPlaying
                ? `Tạm dừng nghe thử: ${HERO_AUDIO_TRACK.title}`
                : `Nghe thử 1 phút: ${HERO_AUDIO_TRACK.title}`
            }
            aria-pressed={heroAudioPlaying}
            className={`nk-btn-audio ${heroAudioPlaying ? "is-playing" : ""}`}
            onClick={onToggleHeroAudio}
            type="button"
          >
            <span aria-hidden="true" className="nk-audio-btn-icon">
              {heroAudioPlaying ? <PauseSvg size={14} /> : <PlaySvg size={14} />}
            </span>
            <span className="nk-audio-btn-copy">
              <span>{heroAudioPlaying ? "Đang phát · Tạm dừng" : "Nghe thử 1 phút"}</span>
              <span className="nk-audio-btn-time">{heroAudioTimeLabel}</span>
            </span>
          </button>
        </div>

        {heroAudioPlaying || heroAudioProgressPct > 0 || heroAudioNote ? (
          <div className="nk-hero-audio-strip" role="status">
            <div className="nk-hero-audio-meta">
              <span>{HERO_AUDIO_TRACK.title}</span>
              <span>{HERO_AUDIO_TRACK.narrator}</span>
            </div>
            <div aria-hidden="true" className="nk-hero-audio-track">
              <div
                className="nk-hero-audio-fill"
                style={{ width: `${Math.min(100, Math.max(4, heroAudioProgressPct))}%` }}
              />
            </div>
            {heroAudioNote ? <p className="nk-hero-audio-note">{heroAudioNote}</p> : null}
          </div>
        ) : null}

        <p className="nk-hero-footnote">
          Miễn phí 100% ở Phase 1A · Tặng +{LANDING_METRICS.welcomeBonusDomLua} Đốm Lửa chào mừng ·
          Không lưu lịch sử GPS
        </p>
      </div>

      {/* Cột Phải: Khung Bản Đồ Giấy Dó 3D Đa Tầng + 4 Mảnh UI Nổi */}
      <aside
        aria-label="Khung tương tác bản đồ cổ Giấy Dó và 4 lớp trải nghiệm Nghe Kể"
        className="nk-hero-stage"
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        ref={stageRef}
      >
        <div
          className="nk-hero-scene"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          {/* Tấm nền Bản Đồ Giấy Dó Cổ */}
          <div className="nk-hero-backdrop-card">
            <div aria-hidden="true" className="nk-backdrop-grid" />
            <svg
              aria-hidden="true"
              className="nk-backdrop-map-svg"
              fill="none"
              viewBox="0 0 360 440"
            >
              <circle
                cx="166"
                cy="210"
                r="142"
                stroke="currentColor"
                strokeDasharray="4 6"
                strokeOpacity="0.16"
              />
              <circle cx="166" cy="210" r="88" stroke="currentColor" strokeOpacity="0.11" />
              <path
                d="M126 42 L162 48 L184 74 L168 98 L178 142 L202 186 L220 232 L222 282 L198 322 L170 358 L142 382 L128 366 L152 332 L168 294 L180 254 L170 206 L146 160 L124 114 L106 76 Z"
                fill="currentColor"
                fillOpacity="0.08"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeOpacity="0.34"
                strokeWidth="1.6"
              />
              <circle cx="272" cy="196" fill="currentColor" fillOpacity="0.5" r="2.6" />
              <circle
                cx="272"
                cy="196"
                r="14"
                stroke="currentColor"
                strokeDasharray="2 3"
                strokeOpacity="0.32"
              />
              <text
                fill="currentColor"
                fontSize="9.5"
                fontWeight="600"
                opacity="0.72"
                textAnchor="middle"
                x="272"
                y="222"
              >
                Hoàng Sa (VN)
              </text>
              <circle cx="282" cy="322" fill="currentColor" fillOpacity="0.5" r="2.6" />
              <circle
                cx="282"
                cy="322"
                r="16"
                stroke="currentColor"
                strokeDasharray="2 3"
                strokeOpacity="0.32"
              />
              <text
                fill="currentColor"
                fontSize="9.5"
                fontWeight="600"
                opacity="0.72"
                textAnchor="middle"
                x="282"
                y="350"
              >
                Trường Sa (VN)
              </text>
            </svg>
            <div className="nk-backdrop-footer">
              <span>Dư Địa Chí 34 Tỉnh</span>
              <span>Hoàng Sa · Trường Sa</span>
            </div>
          </div>

          {/* Mảnh 1: Tiểu họa địa danh 2D */}
          <div
            className={`nk-float-frag nk-frag-vignette ${activePhrase.focusFragment === "vignette" ? "is-focused" : ""}`}
          >
            <div className="nk-frag-vignette-art">
              <LandmarkVignetteSvg kind={activeVignette.kind} size={52} />
            </div>
            <div>
              <p className="nk-frag-title">{activeVignette.title}</p>
              <p className="nk-frag-sub">{activeVignette.sub}</p>
            </div>
          </div>

          {/* Mảnh 2: Con dấu sáp đỏ NGHE KỂ · Mở 0đ tại thực địa */}
          <div
            className={`nk-float-frag nk-frag-seal ${activePhrase.focusFragment === "seal" ? "is-focused" : ""}`}
          >
            <span aria-hidden="true" className="nk-wax-disc">
              <SealSvg size={18} />
            </span>
            <div>
              <p className="nk-frag-seal-kicker">NGHE KỂ</p>
              <p className="nk-frag-seal-label">Mở 0đ tại thực địa</p>
            </div>
          </div>

          {/* Mảnh 3: Thẻ trích đoạn đọc thử 20% kiểu sách in */}
          <div
            className={`nk-float-frag nk-frag-excerpt ${activePhrase.focusFragment === "excerpt" ? "is-focused" : ""}`}
          >
            <div className="nk-frag-excerpt-head">
              <span className="nk-frag-badge">Đọc thử {LANDING_METRICS.previewPercent}%</span>
              <span className="nk-frag-code">MÃ 01 · HÀ NỘI</span>
            </div>
            <p className="nk-frag-quote">
              “Sương sớm phủ mặt hồ Lục Thủy, tiếng chuông hòa cùng nhịp chèo khua nước quanh gò
              rùa cổ…”
            </p>
          </div>

          {/* Mảnh 4: Thanh sóng âm Đài Nghe Kể · 5 giọng 3 miền */}
          <div
            className={`nk-float-frag nk-frag-audio ${activePhrase.focusFragment === "audio" ? "is-focused" : ""} ${heroAudioPlaying ? "is-live" : ""}`}
          >
            <div className="nk-frag-audio-head">
              <span className="nk-frag-audio-tag">
                <AudioWaveSvg size={14} />
                <span>Đài Nghe Kể</span>
              </span>
              <span className="nk-frag-audio-sub">
                {LANDING_METRICS.narratorVoicesCount} giọng 3 miền
              </span>
            </div>
            <div aria-hidden="true" className="nk-frag-bars">
              {HERO_WAVE_BARS.map((bar, i) => (
                <span
                  className={`nk-frag-bar ${heroAudioPlaying ? "is-animating" : ""}`}
                  key={bar.id}
                  style={{
                    height: `${bar.height}%`,
                    animationDelay: `${i * 75}ms`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </aside>
    </section>
  );
}
