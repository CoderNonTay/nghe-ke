"use client";

import { SOVEREIGNTY_LABELS } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckSealIcon,
  CompassIcon,
  LanternCrestIcon,
  MapPinIcon,
  QuillIcon,
  RadioWaveIcon,
} from "../demo/DemoIcons";
import {
  FEATURED_ARTIFACTS,
  HAUNTED_BENTO_SPOTS,
  HERO_ROTATING_ACTIONS,
  LANDING_METRICS,
  LIEU_TRAI_FAQS,
  PASSPORT_MATRIX_PROVINCES,
  RADAR_LANTERN_NODES,
  type RadarCategoryKey,
  VOICE_DECK_ENTRIES,
  WHISPER_TESTIMONIALS,
} from "./lieu-trai-data";

export interface LieuTraiLandingProps {
  readonly dossierSection: React.ReactNode;
}

const FLUTED_RIB_IDS = [
  "rib-01",
  "rib-02",
  "rib-03",
  "rib-04",
  "rib-05",
  "rib-06",
  "rib-07",
  "rib-08",
  "rib-09",
  "rib-10",
] as const;

const HERO_WAVE_BARS: readonly { readonly id: string; readonly height: number }[] = [
  { id: "hb-01", height: 34 },
  { id: "hb-02", height: 72 },
  { id: "hb-03", height: 48 },
  { id: "hb-04", height: 92 },
  { id: "hb-05", height: 58 },
  { id: "hb-06", height: 84 },
  { id: "hb-07", height: 42 },
  { id: "hb-08", height: 76 },
  { id: "hb-09", height: 62 },
  { id: "hb-10", height: 88 },
  { id: "hb-11", height: 50 },
  { id: "hb-12", height: 68 },
];

const EQ_SLOT_IDS = [
  "s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08",
  "s09", "s10", "s11", "s12", "s13", "s14", "s15", "s16",
] as const;

const CINEMA_PREVIEW_LINES = [
  "Mưa phùn tháng Chạp phủ kín bức tường gạch rêu cũ phía sau ngã tư Kim Mã.",
  "Người gác đêm kể rằng, đúng 02 giờ 17 phút, ngọn đèn hành lang tầng hai tự bật sáng màu vàng nghệ — dù cầu dao đã ngắt từ cuối thu năm ấy.",
  "Ai đứng trong vòng mờ ba trăm thước mà lặng im đủ một nhịp thở, sẽ nghe rõ tiếng lật trang sổ cũ từ trên gác vọng xuống...",
] as const;

const CINEMA_SEAL_DURATION_MS = 950;

const RADAR_FILTERS: readonly { readonly key: RadarCategoryKey; readonly label: string }[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "LEGEND_MYSTERY", label: "Truyền thuyết" },
  { key: "CULTURE_HISTORY", label: "Văn hóa" },
  { key: "STREET_LIFE", label: "Phố phường" },
];

function ChevronDownSvg({ rotated }: { readonly rotated?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={rotated ? "lt-chevron is-open" : "lt-chevron"}
      fill="none"
      height="18"
      viewBox="0 0 24 24"
      width="18"
    >
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.9"
      />
    </svg>
  );
}

function ArrowRightSvg() {
  return (
    <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 24 24" width="16">
      <path
        d="M5 12h14M13 6l6 6-6 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.9"
      />
    </svg>
  );
}

function MenuBarsSvg({ open }: { readonly open: boolean }) {
  return (
    <svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18">
      {open ? (
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.9"
        />
      ) : (
        <path
          d="M4 7h16M4 12h16M4 17h16"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.9"
        />
      )}
    </svg>
  );
}

/** Minh họa vector thuần *Cổng Cây Đa & Đèn Lồng Giấy Đỏ* cho Bento Tall Card (0 ảnh .webp, 0 mascot hoạt hình). */
function BanyanLanternArtwork() {
  return (
    <svg
      aria-hidden="true"
      className="lt-banyan-svg"
      fill="none"
      viewBox="0 0 360 220"
    >
      <defs>
        <radialGradient cx="50%" cy="46%" id="ltLanternHalo" r="46%">
          <stop offset="0%" stopColor="#F0B85A" stopOpacity="0.48" />
          <stop offset="48%" stopColor="#B0252A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1B090C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ltMistRibbon" x1="0%" x2="100%" y1="0%" y2="0%">
          <stop offset="0%" stopColor="#EFE8DA" stopOpacity="0" />
          <stop offset="35%" stopColor="#EFE8DA" stopOpacity="0.14" />
          <stop offset="68%" stopColor="#7CD4C8" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#EFE8DA" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Vầng sáng trăng mờ & tán đa sau cổng cổ */}
      <circle cx="182" cy="96" fill="url(#ltLanternHalo)" r="92" />
      <circle cx="272" cy="54" fill="rgba(239, 232, 218, 0.14)" r="26" />
      <circle cx="280" cy="50" fill="#2B090D" r="24" />

      {/* Cành đa buông rễ khí sinh hai bên khung */}
      <path
        d="M-8 38 C42 26, 98 34, 146 58 C120 56, 86 64, 58 84 M368 42 C312 30, 260 40, 214 62"
        stroke="rgba(239,232,218,0.18)"
        strokeLinecap="round"
        strokeWidth="2.4"
      />
      <path
        d="M36 46 C38 88, 32 130, 26 176 M74 52 C72 86, 68 118, 64 152 M314 48 C318 92, 324 134, 328 176 M282 54 C284 82, 286 112, 290 140"
        stroke="rgba(239,232,218,0.13)"
        strokeLinecap="round"
        strokeWidth="1.2"
      />

      {/* Cổng vòm cổ tam quan tối giản */}
      <path
        d="M84 196 V108 C84 82, 276 82, 276 108 V196"
        stroke="rgba(239,232,218,0.22)"
        strokeWidth="1.6"
      />
      <path
        d="M62 96 Q180 56 298 96 L282 108 Q180 76 78 108 Z"
        fill="rgba(11, 13, 18, 0.56)"
        stroke="rgba(240,184,90,0.34)"
        strokeWidth="1.2"
      />
      <path
        d="M116 196 V132 C116 104, 244 104, 244 132 V196"
        fill="rgba(7, 8, 11, 0.48)"
        stroke="rgba(239,232,218,0.16)"
        strokeWidth="1.2"
      />

      {/* Đèn lồng giấy đỏ treo giữa vòm cổng — đung đưa nhịp chậm */}
      <g className="lt-lantern-sway">
        <line stroke="rgba(240,184,90,0.6)" strokeWidth="1.3" x1="180" x2="180" y1="86" y2="112" />
        <rect fill="#2B140C" height="5" rx="2" stroke="#F0B85A" strokeWidth="1" width="18" x="171" y="110" />
        <ellipse
          cx="180"
          cy="132"
          fill="#B0252A"
          rx="18"
          ry="21"
          stroke="#F0B85A"
          strokeWidth="1.3"
        />
        <ellipse cx="180" cy="132" fill="#F0B85A" opacity="0.34" rx="8" ry="15" />
        <line stroke="rgba(240,184,90,0.55)" strokeWidth="1" x1="180" x2="180" y1="114" y2="150" />
        <rect fill="#2B140C" height="5" rx="2" stroke="#F0B85A" strokeWidth="1" width="16" x="172" y="150" />
        <line stroke="#F07C7E" strokeLinecap="round" strokeWidth="1.6" x1="180" x2="180" y1="155" y2="173" />
      </g>

      {/* Dải sương trôi thấp ngang bậc đá */}
      <rect fill="url(#ltMistRibbon)" height="24" rx="12" width="320" x="20" y="182" />
    </svg>
  );
}

/** Bóng dáng chữ S Việt Nam tối giản cùng Hoàng Sa & Trường Sa cho Chương I Radar. */
function VietnamMiniRadarSvg({
  nodes,
  selectedNodeId,
  onSelectNode,
}: {
  readonly nodes: readonly (typeof RADAR_LANTERN_NODES)[number][];
  readonly selectedNodeId: string;
  readonly onSelectNode: (id: string) => void;
}) {
  return (
    <div className="lt-radar-stage">
      <svg
        aria-label="Bản đồ radar Việt Nam 34 tỉnh/thành cùng Quần đảo Hoàng Sa và Quần đảo Trường Sa"
        className="lt-radar-svg"
        role="img"
        viewBox="0 0 260 280"
      >
        <defs>
          <radialGradient cx="48%" cy="46%" id="ltRadarGlow" r="52%">
            <stop offset="0%" stopColor="#F07C7E" stopOpacity="0.20" />
            <stop offset="62%" stopColor="#B0252A" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#07080B" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect fill="#0A0C11" height="280" rx="14" width="260" x="0" y="0" />
        <circle cx="122" cy="132" fill="url(#ltRadarGlow)" r="118" />

        {/* Vòng kinh tuyến radar đồng tâm */}
        <circle cx="122" cy="132" fill="none" r="42" stroke="rgba(239,232,218,0.10)" strokeDasharray="3 4" />
        <circle cx="122" cy="132" fill="none" r="82" stroke="rgba(239,232,218,0.08)" strokeDasharray="3 5" />
        <circle cx="122" cy="132" fill="none" r="118" stroke="rgba(239,232,218,0.06)" />

        {/* Đường dáng lãnh thổ đất liền chữ S Việt Nam */}
        <path
          d="M92 24 L118 28 L134 48 L122 66 L128 96 L146 126 L160 156 L162 192 L144 216 L124 238 L106 254 L96 244 L112 222 L124 198 L132 172 L126 140 L108 108 L92 78 L78 52 Z"
          fill="rgba(176, 37, 42, 0.18)"
          stroke="rgba(240, 184, 90, 0.45)"
          strokeLinejoin="round"
          strokeWidth="1.4"
        />

        {/* Quần đảo Hoàng Sa (Việt Nam) */}
        <g>
          <circle cx="204" cy="128" fill="none" r="13" stroke="rgba(240,184,90,0.45)" strokeDasharray="2 3" />
          <circle cx="201" cy="126" fill="#F0B85A" r="2.2" />
          <circle cx="208" cy="130" fill="#F0B85A" r="1.8" />
          <text fill="#EFE8DA" fontSize="8.2" fontWeight="600" textAnchor="middle" x="204" y="150">
            Hoàng Sa (VN)
          </text>
        </g>

        {/* Quần đảo Trường Sa (Việt Nam) */}
        <g>
          <circle cx="212" cy="214" fill="none" r="15" stroke="rgba(124,212,200,0.48)" strokeDasharray="2 3" />
          <circle cx="208" cy="212" fill="#7CD4C8" r="2.2" />
          <circle cx="216" cy="217" fill="#7CD4C8" r="1.8" />
          <text fill="#EFE8DA" fontSize="8.2" fontWeight="600" textAnchor="middle" x="212" y="238">
            Trường Sa (VN)
          </text>
        </g>
      </svg>

      {/* Đốm đèn lồng tương tác đặt theo % trên mặt radar */}
      {nodes.map((node) => {
        const active = node.id === selectedNodeId;
        return (
          <button
            aria-label={`Chọn điểm ${node.title} tại ${node.province}`}
            className={`lt-radar-pin ${node.freeReady ? "is-free" : ""} ${active ? "is-active" : ""}`}
            key={node.id}
            onClick={() => onSelectNode(node.id)}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
            type="button"
          >
            <span className="lt-radar-pin-core" />
          </button>
        );
      })}
    </div>
  );
}

export function LieuTraiLanding({ dossierSection }: LieuTraiLandingProps) {
  const [navScrolled, setNavScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hero rotating spectral verb
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  // Cinema prologue state (Hold 950ms OR 1-click/keyboard to crack wax seal)
  const [cinemaUnlocked, setCinemaUnlocked] = useState(false);
  const [cinemaHolding, setCinemaHolding] = useState(false);
  const [cinemaHoldPct, setCinemaHoldPct] = useState(0);
  const [cinemaSoundOn, setCinemaSoundOn] = useState(false);
  const [cinemaVoiceIdx, setCinemaVoiceIdx] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  // Bento active location
  const [bentoSpotId, setBentoSpotId] = useState<string>(HAUNTED_BENTO_SPOTS[0]?.id ?? "kim-ma");

  // Chapter I Radar
  const [radarFilter, setRadarFilter] = useState<RadarCategoryKey>("ALL");
  const [selectedRadarId, setSelectedRadarId] = useState<string>(
    RADAR_LANTERN_NODES[0]?.id ?? "n-hn",
  );

  // Chapter II 5-Voice Audio Deck
  const [deckVoiceId, setDeckVoiceId] = useState<string>(
    VOICE_DECK_ENTRIES[0]?.id ?? "bac-nam",
  );
  const [deckPlaying, setDeckPlaying] = useState(true);

  // Chapter III Interactive Wax Seal Mist-Peel
  const [chapterSealBroken, setChapterSealBroken] = useState(false);

  // Chapter IV Passport 34-Province matrix hover/focus
  const [selectedProvinceCode, setSelectedProvinceCode] = useState<string>("01");

  // FAQ Accordion
  const [openFaqId, setOpenFaqId] = useState<string>(LIEU_TRAI_FAQS[0]?.id ?? "faq-free");

  // Floating glass navbar scroll listener
  useEffect(() => {
    const onScroll = () => {
      setNavScrolled(window.scrollY > 28);
    };
    const onHashChange = () => {
      setMobileMenuOpen(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  // Rotating hero pill (respects prefers-reduced-motion)
  useEffect(() => {
    if (heroPaused) return undefined;
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return undefined;

    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_ROTATING_ACTIONS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [heroPaused]);

  const stopHoldAnimation = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setCinemaHolding(false);
  }, []);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearInterval(holdTimerRef.current);
      }
    };
  }, []);

  const handleStartCinemaHold = () => {
    if (cinemaUnlocked) return;
    setCinemaHolding(true);
    holdStartRef.current = Date.now();
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
    }
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / CINEMA_SEAL_DURATION_MS) * 100));
      setCinemaHoldPct(pct);
      if (pct >= 100) {
        stopHoldAnimation();
        setCinemaUnlocked(true);
      }
    }, 32);
  };

  const handleEndCinemaHold = () => {
    if (cinemaUnlocked) return;
    stopHoldAnimation();
    setCinemaHoldPct(0);
  };

  const activeHero = HERO_ROTATING_ACTIONS[heroIdx] ?? HERO_ROTATING_ACTIONS[0];
  const activeCinemaVoice = VOICE_DECK_ENTRIES[cinemaVoiceIdx] ?? VOICE_DECK_ENTRIES[0];
  const activeBentoSpot =
    HAUNTED_BENTO_SPOTS.find((spot) => spot.id === bentoSpotId) ?? HAUNTED_BENTO_SPOTS[0];
  const filteredRadarNodes =
    radarFilter === "ALL"
      ? RADAR_LANTERN_NODES
      : RADAR_LANTERN_NODES.filter((node) => node.category === radarFilter);
  const activeRadarNode =
    filteredRadarNodes.find((n) => n.id === selectedRadarId) ??
    filteredRadarNodes[0] ??
    RADAR_LANTERN_NODES[0];
  const activeDeckVoice =
    VOICE_DECK_ENTRIES.find((v) => v.id === deckVoiceId) ?? VOICE_DECK_ENTRIES[0];
  const activePassportProvince =
    PASSPORT_MATRIX_PROVINCES.find((p) => p.code === selectedProvinceCode) ??
    PASSPORT_MATRIX_PROVINCES[0];

  const sovereigntyCaption = SOVEREIGNTY_LABELS.map((item) => item.nameVi).join(" · ");

  return (
    <div className="lt-shell">
      <div aria-hidden="true" className="lt-dot-mist" />

      {/* 0. THANH ĐIỀU HƯỚNG KÍNH LỎNG NỔI 56PX (Chuyển thể 1:1 từ suite.vita.day) */}
      <header className={`lt-nav-frame ${navScrolled ? "is-scrolled" : ""}`}>
        <div className={`lt-nav-pill ${navScrolled ? "lt-liquid-glass is-scrolled" : ""}`}>
          <a className="lt-brand" href="#top">
            <span aria-hidden="true" className="lt-brand-crest">
              <LanternCrestIcon size={24} />
            </span>
            <span className="lt-brand-copy">
              <span className="lt-brand-name">Nghe Kể</span>
              <span className="lt-brand-tag">{LANDING_METRICS.provincesCount} tỉnh/thành</span>
            </span>
          </a>

          <nav aria-label="Điều hướng trang chủ" className="lt-nav-links">
            <a href="#khoi-dem">Khởi Đêm</a>
            <a href="#vi-sao">Kỳ Bối</a>
            <a href="#tu-chuong">Tứ Chương</a>
            <a href="#thi-tham">Lời Thì Thầm</a>
            <a href="#giai-nghi">Giải Nghi</a>
          </nav>

          <div className="lt-nav-actions">
            <a className="lt-nav-cta" href="/demo">
              <span>Vào Bản Đồ</span>
              <ArrowRightSvg />
            </a>
            <button
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Đóng danh mục điều hướng" : "Mở danh mục điều hướng"}
              className="lt-mobile-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              type="button"
            >
              <MenuBarsSvg open={mobileMenuOpen} />
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <nav aria-label="Điều hướng di động" className="lt-mobile-drawer lt-liquid-glass">
            <a href="#khoi-dem">Khởi Đêm · 300 Kim Mã</a>
            <a href="#vi-sao">Kỳ Bối · Địa danh Việt</a>
            <a href="#tu-chuong">Tứ Chương Đêm Sương</a>
            <a href="#thi-tham">Lời Thì Thầm Độc Giả</a>
            <a href="#giai-nghi">Giải Nghi Canh Ba</a>
            <a className="lt-mobile-drawer-cta" href="/demo">
              Mở Bản Đồ 34 Tỉnh
            </a>
          </nav>
        ) : null}
      </header>

      <main className="lt-main" id="main-content">
        {/* 1. HERO: CÂU HỎI LUÂN PHIÊN 5 VIÊN NANG + BỆ 4 WIDGET NỔI (Monolith Huyết Chu Sa) */}
        <section className="lt-hero" id="top">
          <div className="lt-hero-copy">
            <p className="lt-sovereignty-pill">
              <span aria-hidden="true" className="lt-live-dot" />
              <span>
                {LANDING_METRICS.provincesCount} tỉnh/thành · {LANDING_METRICS.sovereigntyShort} (Việt
                Nam) · Mở khóa thực địa 0đ
              </span>
            </p>

            <h1 className="lt-hero-h1">
              <span className="lt-hero-line">Đêm nay, bạn dám</span>
              <span className="lt-hero-rotator-row">
                <span
                  className={`lt-spectral-pill is-${activeHero.tone}`}
                  key={activeHero.id}
                >
                  <span aria-hidden="true" className="lt-spectral-dot" />
                  <span>{activeHero.label}</span>
                </span>
              </span>
              <span className="lt-hero-line">cùng Nghe Kể?</span>
            </h1>

            <p className="lt-hero-lead">
              Mỗi con ngõ rêu phong, cây cầu trăm năm hay mái đình ven sông đều giấu một câu chuyện
              chưa tắt đèn. Đọc thử {LANDING_METRICS.previewPercent}% ở bất cứ đâu — và tự bước chân
              tới tận nơi để phá niêm phong 0 đồng.
            </p>

            {/* Chọn trực tiếp 5 nhịp hành động (tương tác kiểu Vita, có thể tự khóa) */}
            <div aria-label="Chọn trải nghiệm đêm nay" className="lt-hero-verb-dots" role="tablist">
              {HERO_ROTATING_ACTIONS.map((action, index) => {
                const selected = index === heroIdx;
                return (
                  <button
                    aria-selected={selected}
                    className={`lt-hero-verb-btn ${selected ? "is-active" : ""}`}
                    key={action.id}
                    onClick={() => {
                      setHeroIdx(index);
                      setHeroPaused(true);
                    }}
                    role="tab"
                    type="button"
                  >
                    {action.label}
                  </button>
                );
              })}
            </div>

            <div className="lt-hero-cta-row">
              <a className="lt-btn-cinnabar" href={activeHero.ctaHref}>
                <span>{activeHero.ctaLabel}</span>
                <ArrowRightSvg />
              </a>
              <a className="lt-btn-glass" href="#khoi-dem">
                <RadioWaveIcon size={16} />
                <span>Nghe Thử Canh Ba</span>
              </a>
            </div>

            <p className="lt-hero-proof">
              Miễn phí hoàn toàn · Tặng +{LANDING_METRICS.welcomeBonusDomLua} Đốm Lửa chào mừng ·
              Không lưu lịch sử GPS
            </p>
          </div>

          {/* Cột Phải: Bệ Đá Huyết Chu Sa 32px + 4 Mini-UI Nổi Xuyên Biên */}
          <aside aria-label="Bản xem trước 4 lớp trải nghiệm Nghe Kể" className="lt-constellation">
            <div className="lt-monolith">
              <div aria-hidden="true" className="lt-monolith-dots" />
              <div className="lt-monolith-head">
                <LanternCrestIcon size={20} />
                <span>NGHE KỂ · DƯ ĐỊA CHÍ</span>
              </div>
              <div className="lt-monolith-foot">
                <span>{LANDING_METRICS.placesCount.toLocaleString("vi-VN")}+ địa danh</span>
                <span>{LANDING_METRICS.provincesCount} tỉnh/thành</span>
              </div>
            </div>

            {/* Widget 1: Radar Vùng Mờ 300m (Trên-Trái) */}
            <div
              className={`lt-float-widget lt-w-radar ${activeHero.widgetFocus === "radar" ? "is-focused" : ""}`}
            >
              <div className="lt-w-row-between">
                <span className="lt-w-kicker">
                  <CompassIcon size={13} />
                  <span>Vùng mờ {LANDING_METRICS.fuzzyRadiusDefaultM}m</span>
                </span>
                <span className="lt-w-pill-jade">Mở 0đ</span>
              </div>
              <p className="lt-w-mono">21.031°N · 105.814°E</p>
              <p className="lt-w-sub">Cách ngã tư Kim Mã 84m · Đã trong vòng phá ấn</p>
            </div>

            {/* Widget 2: Giấy Bùa Cũ — Trích đoạn 20% (Giữa-Trái, tương phản sáng kiểu Ask card của Vita) */}
            <div
              className={`lt-float-widget lt-w-paper ${activeHero.widgetFocus === "excerpt" ? "is-focused" : ""}`}
            >
              <div className="lt-w-paper-head">
                <span className="lt-paper-seal">
                  <CheckSealIcon size={12} />
                  <span>{LANDING_METRICS.previewPercent}% đọc thử</span>
                </span>
                <span className="lt-paper-code">MÃ 01 · HÀ NỘI</span>
              </div>
              <p className="lt-w-paper-quote">
                “Đêm mưa nào cũng nghe tiếng guốc gỗ ba nhịp dưới hiên cũ...”
              </p>
              <div aria-hidden="true" className="lt-w-paper-veil" />
            </div>

            {/* Widget 3: Đài Quỷ Thoại Lục Ma Trơi (Giữa-Phải, chuyển thể Vita Code terminal) */}
            <div
              className={`lt-float-widget lt-w-audio ${activeHero.widgetFocus === "audio" ? "is-focused" : ""}`}
            >
              <div className="lt-w-row-between">
                <span className="lt-w-audio-tag">Đài Quỷ Thoại</span>
                <span className="lt-w-mono-wisp">02:17</span>
              </div>
              <div aria-hidden="true" className="lt-mini-bars">
                {HERO_WAVE_BARS.map((bar) => (
                  <span
                    className="lt-mini-bar"
                    key={bar.id}
                    style={{ height: `${bar.height}%` }}
                  />
                ))}
              </div>
              <p className="lt-w-audio-sub">Khánh Toàn · Bắc Nam · {LANDING_METRICS.narratorVoicesCount} giọng</p>
            </div>

            {/* Widget 4: Hộ Chiếu & Đốm Lửa (Dưới-Phải) */}
            <div
              className={`lt-float-widget lt-w-passport ${activeHero.widgetFocus === "passport" ? "is-focused" : ""}`}
            >
              <div className="lt-w-row-between">
                <span className="lt-w-amber">+{LANDING_METRICS.welcomeBonusDomLua} Đốm Lửa</span>
                <span className="lt-w-dim">05/{LANDING_METRICS.provincesCount} tỉnh sáng</span>
              </div>
              <p className="lt-w-passport-sub">
                Triện Son Thực Địa · {LANDING_METRICS.sovereigntyShort}
              </p>
            </div>
          </aside>
        </section>

        {/* 2. KHUNG RẠP KHỞI ĐÊM (32PX OBSIDIAN THEATER — Chuyển thể #phim của suite.vita.day) */}
        <section className="lt-section" id="khoi-dem">
          <div className="lt-section-head">
            <p className="lt-eyebrow">KHỞI ĐÊM · SÂN KHẤU TƯƠNG TÁC</p>
            <h2 className="lt-h2">300 Kim Mã · 02:17 Canh Ba</h2>
            <p className="lt-section-sub">
              Cảm nhận ranh giới {LANDING_METRICS.previewPercent}% đọc thử — nơi trang viết dừng lại
              trong làn sương và chỉ bước chân thực địa hoặc ấn sáp mới mở khóa phần còn lại.
            </p>
          </div>

          <div className="lt-cinema-frame">
            <div aria-hidden="true" className="lt-cinema-lamp-glow" />

            <div className="lt-cinema-topbar">
              <span className="lt-cinema-meta">
                HỒ SƠ #01 · PHƯỜNG NGỌC HÀ, TP. HÀ NỘI · VÙNG MỜ {LANDING_METRICS.fuzzyRadiusDefaultM}M
              </span>
              <span className="lt-cinema-clock">
                <span aria-hidden="true" className="lt-lamp-dot" />
                <span>CANH BA · 02:17</span>
              </span>
            </div>

            <div className="lt-cinema-stage">
              <div className="lt-cinema-script">
                <p className="lt-cinema-chapter">TRÍCH ĐOẠN MỞ ĐẦU ({LANDING_METRICS.previewPercent}%)</p>
                {CINEMA_PREVIEW_LINES.map((line) => (
                  <p className="lt-cinema-prose" key={line}>
                    {line}
                  </p>
                ))}
                <span aria-hidden="true" className="lt-typing-caret" />

                <div className={`lt-cinema-veil-box ${cinemaUnlocked ? "is-open" : ""}`}>
                  {cinemaUnlocked ? (
                    <div className="lt-cinema-unlocked-note">
                      <p className="lt-cinema-unlocked-badge">
                        ĐÃ PHÁ NIÊM PHONG MÔ PHỎNG · SẴN SÀNG TRÊN BẢN ĐỒ
                      </p>
                      <p className="lt-cinema-prose-soft">
                        Toàn văn {LANDING_METRICS.lockedPercent}% chỉ mở khi bạn đặt chân tới địa
                        điểm (0đ) hoặc dùng {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa ngay trong
                        bản đồ tương tác Nghe Kể.
                      </p>
                      <a className="lt-inline-link" href="/demo">
                        <span>Mở toàn bộ câu chuyện tại Bản Đồ</span>
                        <ArrowRightSvg />
                      </a>
                    </div>
                  ) : (
                    <div className="lt-cinema-locked-mask">
                      <p aria-hidden="true" className="lt-cinema-blurred-lines">
                        Tiếng bước chân dừng ngay dưới chân cầu thang gỗ lim, nơi tờ lịch cũ vẫn mở
                        nguyên trang tháng Mười Một năm ấy...
                      </p>
                      <span className="lt-cinema-lock-pill">
                        Còn {LANDING_METRICS.lockedPercent}% toàn văn đang niêm phong sau sương mờ
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Cột phải trong rạp: sóng âm 5 giọng khi bật */}
              <div className={`lt-cinema-audio-panel ${cinemaSoundOn ? "is-live" : ""}`}>
                <div className="lt-cinema-audio-head">
                  <span className="lt-w-audio-tag">SÓNG ÂM ĐÊM KHUYA</span>
                  <span className="lt-w-mono-wisp">
                    {cinemaSoundOn ? activeCinemaVoice.durationLabel : "Tạm tắt"}
                  </span>
                </div>
                <p className="lt-cinema-voice-name">
                  {activeCinemaVoice.narratorName} · {activeCinemaVoice.regionTag}
                </p>
                <p className="lt-cinema-voice-note">{activeCinemaVoice.toneNote}</p>
                <div aria-hidden="true" className="lt-cinema-eq">
                  {activeCinemaVoice.bars.map((height, idx) => (
                    <span
                      className={`lt-eq-bar ${cinemaSoundOn ? "is-playing" : ""}`}
                      key={`${activeCinemaVoice.id}-${EQ_SLOT_IDS[idx] ?? "s"}`}
                      style={{
                        height: `${cinemaSoundOn ? height : Math.max(16, Math.round(height * 0.35))}%`,
                        animationDelay: `${idx * 65}ms`,
                      }}
                    />
                  ))}
                </div>
                <div className="lt-cinema-voice-pills">
                  {VOICE_DECK_ENTRIES.map((voice, idx) => (
                    <button
                      className={`lt-micro-pill ${idx === cinemaVoiceIdx ? "is-active" : ""}`}
                      key={voice.id}
                      onClick={() => {
                        setCinemaVoiceIdx(idx);
                        setCinemaSoundOn(true);
                      }}
                      type="button"
                    >
                      {voice.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Thanh điều khiển đáy rạp */}
            <div className="lt-cinema-controls">
              <button
                aria-label={
                  cinemaUnlocked
                    ? "Đặt lại màn sương niêm phong"
                    : "Nhấn giữ 950ms hoặc bấm để phá niêm phong mô phỏng"
                }
                className={`lt-seal-hold-btn ${cinemaHolding ? "is-holding" : ""} ${cinemaUnlocked ? "is-broken" : ""}`}
                onClick={() => {
                  if (cinemaUnlocked) {
                    setCinemaUnlocked(false);
                    setCinemaHoldPct(0);
                  } else if (cinemaHoldPct < 100) {
                    // Hỗ trợ 1 chạm cho bàn phím & giảm chuyển động
                    setCinemaUnlocked(true);
                    setCinemaHoldPct(100);
                  }
                }}
                onPointerCancel={handleEndCinemaHold}
                onPointerDown={handleStartCinemaHold}
                onPointerLeave={handleEndCinemaHold}
                onPointerUp={handleEndCinemaHold}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className="lt-seal-progress"
                  style={{ width: `${cinemaUnlocked ? 100 : cinemaHoldPct}%` }}
                />
                <span className="lt-seal-hold-label">
                  {cinemaUnlocked
                    ? "Đã phá ấn · Bấm để niêm phong lại"
                    : cinemaHolding
                      ? `Đang phá ấn... ${cinemaHoldPct}%`
                      : "Giữ Phá Ấn (950ms · 0đ thực địa)"}
                </span>
              </button>

              <button
                aria-pressed={cinemaSoundOn}
                className={`lt-cinema-sound-btn ${cinemaSoundOn ? "is-active" : ""}`}
                onClick={() => setCinemaSoundOn((prev) => !prev)}
                type="button"
              >
                <RadioWaveIcon size={16} />
                <span>{cinemaSoundOn ? "Tắt Sóng Âm" : "Bật Sóng Âm · 5 Giọng"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 3. BENTO BẤT ĐỐI XỨNG 5 Ô (1 Tall Haunted Stage + 4 Vi-chuyển động kiểu Vita #gioi-thieu) */}
        <section className="lt-section" id="vi-sao">
          <div className="lt-section-head">
            <p className="lt-eyebrow">KỲ BỐI · KIẾN TRÚC KỂ CHUYỆN</p>
            <h2 className="lt-h2">Chuyện đất Việt, giữ lại bằng kỹ nghệ tử tế</h2>
          </div>

          <div className="lt-bento-grid">
            {/* Tile 1: Tall Haunted Location Stage */}
            <article className="lt-bento-tall">
              <div className="lt-bento-tall-head">
                <h3 className="lt-bento-title-lg">Chạm một địa danh, gọi một giai thoại</h3>
                <span className="lt-bento-chip-tag">{activeBentoSpot.categoryLabel}</span>
              </div>

              <div className="lt-bento-artwork-wrap">
                <BanyanLanternArtwork />
                <div className="lt-bento-whisper-bubble lt-liquid-glass" key={activeBentoSpot.id}>
                  <p className="lt-bubble-place">{activeBentoSpot.placeHeading}</p>
                  <p className="lt-bubble-quote">“{activeBentoSpot.whisper}”</p>
                  <div className="lt-bubble-foot">
                    <span>{activeBentoSpot.coordTag}</span>
                    <span>{activeBentoSpot.voiceName}</span>
                  </div>
                </div>
              </div>

              <div aria-label="Chọn địa danh giai thoại" className="lt-bento-chips" role="tablist">
                {HAUNTED_BENTO_SPOTS.map((spot) => {
                  const selected = spot.id === activeBentoSpot.id;
                  return (
                    <button
                      aria-selected={selected}
                      className={`lt-spot-chip ${selected ? "is-active" : ""}`}
                      key={spot.id}
                      onClick={() => setBentoSpotId(spot.id)}
                      role="tab"
                      type="button"
                    >
                      {spot.chipLabel}
                    </button>
                  );
                })}
              </div>
            </article>

            {/* Tile 2: Radar vùng mờ 300m & Không lưu lịch sử GPS */}
            <article className="lt-bento-tile lt-tile-obsidian">
              <div className="lt-tile-copy">
                <h3 className="lt-tile-title">Tọa độ ẩn sau sương mờ</h3>
                <p className="lt-tile-desc">
                  Vùng mờ {LANDING_METRICS.fuzzyRadiusDefaultM}m lệch tâm{" "}
                  {LANDING_METRICS.fuzzyOffsetMinM}–{LANDING_METRICS.fuzzyOffsetMaxM}m. Không bao giờ
                  lưu lịch sử GPS.
                </p>
              </div>
              <div aria-hidden="true" className="lt-tile-radar-visual">
                <span className="lt-ring lt-ring-1" />
                <span className="lt-ring lt-ring-2" />
                <span className="lt-ring-sweep" />
                <span className="lt-ring-core" />
                <span className="lt-tile-pill-float">R = {LANDING_METRICS.fuzzyRadiusDefaultM}m</span>
              </div>
            </article>

            {/* Tile 3: Giấy Bùa Cũ — Chuyện có nguồn, duyệt 3 tầng */}
            <article className="lt-bento-tile lt-tile-paper">
              <div className="lt-tile-copy">
                <h3 className="lt-tile-title-dark">Chuyện có nguồn, duyệt 3 tầng</h3>
                <p className="lt-tile-desc-dark">
                  Phân rõ Tư liệu · Lời đồn dân gian · Sáng tác. Phản hồi báo cáo khẩn trong{" "}
                  {LANDING_METRICS.moderationSlaHours} giờ.
                </p>
              </div>
              <div aria-hidden="true" className="lt-provenance-stack">
                <span className="lt-prov-tag is-source">Tư liệu có nguồn</span>
                <span className="lt-prov-tag is-folklore">Lời đồn truyền miệng</span>
                <span className="lt-prov-stamp">ĐÃ KIỂM DUYỆT · 24H</span>
              </div>
            </article>

            {/* Tile 4: Con trỏ why-press nhấn Ấn Sáp Đỏ 0đ (chuyển thể Vita V-ID tile) */}
            <article className="lt-bento-tile lt-tile-indigo">
              <div className="lt-tile-copy">
                <h3 className="lt-tile-title">Một ấn sáp, mở hai lối</h3>
                <p className="lt-tile-desc">
                  Đến tận nơi mở 0đ, hoặc dùng {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa tích miễn
                  phí mỗi ngày.
                </p>
              </div>
              <div aria-hidden="true" className="lt-press-stage">
                <div className="lt-press-pill">
                  <span>Phá Ấn Thực Địa · 0đ</span>
                </div>
                <span className="lt-press-spark">+{LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa dự phòng</span>
                <svg
                  aria-hidden="true"
                  className="lt-cursor-svg"
                  fill="none"
                  height="24"
                  viewBox="0 0 24 24"
                  width="24"
                >
                  <path
                    d="M5 3l13 9-6 1.5L9 20 5 3z"
                    fill="#EFE8DA"
                    stroke="#0B0D12"
                    strokeLinejoin="round"
                    strokeWidth="1.6"
                  />
                </svg>
              </div>
            </article>

            {/* Tile 5: Quạt 3 Triện Mộc Bản why-fan (chuyển thể Vita fanned UI deck) */}
            <article className="lt-bento-tile lt-tile-charcoal">
              <div className="lt-tile-copy">
                <h3 className="lt-tile-title">
                  {LANDING_METRICS.provincesCount} Tỉnh &amp; Hai Quần Đảo
                </h3>
                <p className="lt-tile-desc">
                  Phủ {LANDING_METRICS.placesCount.toLocaleString("vi-VN")}+ địa danh Việt Nam, luôn
                  rõ {LANDING_METRICS.sovereigntyShort}.
                </p>
              </div>
              <div aria-hidden="true" className="lt-fan-deck">
                <div className="lt-fan-card lt-fan-left">
                  <span>MÃ 01</span>
                  <strong>Hà Nội</strong>
                </div>
                <div className="lt-fan-card lt-fan-center">
                  <span>MÃ 46</span>
                  <strong>TP. Huế</strong>
                </div>
                <div className="lt-fan-card lt-fan-right">
                  <span>BIỂN ĐÔNG</span>
                  <strong>Hoàng Sa · Trường Sa</strong>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* 4. TỨ CHƯƠNG XẾP CHỒNG (4 STICKY-STACKING COLOR WORLDS — Chuyển thể #san-pham của Vita) */}
        <section className="lt-section" id="tu-chuong">
          <div className="lt-section-head">
            <p className="lt-eyebrow">TỨ CHƯƠNG ĐÊM SƯƠNG</p>
            <h2 className="lt-h2">Bốn tầng trải nghiệm trong một bản đồ</h2>
            <p className="lt-section-sub">
              Từ bản đồ 34 tỉnh chi tiết từng con ngõ, Đài Quỷ Thoại 5 giọng vùng miền đến nghi lễ
              phá ấn sáp và sổ Hộ Chiếu riêng tư.
            </p>
          </div>

          <div className="lt-chapter-stack">
            {/* CHƯƠNG I — HUYẾT CHU SA: BẢN ĐỒ ÂM DƯƠNG */}
            <article className="lt-chapter-card lt-world-crimson" style={{ ["--stack-idx" as string]: 0 }}>
              <div className="lt-chapter-copy">
                <span className="lt-chapter-badge">
                  <MapPinIcon size={14} />
                  <span>CHƯƠNG I · BẢN ĐỒ ÂM DƯƠNG</span>
                </span>
                <h3 className="lt-chapter-h3">
                  Quanh bước chân bạn, sương đang giấu chuyện gì?
                </h3>
                <p className="lt-chapter-desc">
                  Bản đồ 3 phong cách cổ (Khắc Gỗ · Thủy Mặc · Bích Họa) phủ đủ{" "}
                  {LANDING_METRICS.provincesCount} tỉnh/thành cùng{" "}
                  {LANDING_METRICS.placesCount.toLocaleString("vi-VN")}+ địa danh và{" "}
                  {LANDING_METRICS.sovereigntyShort} (Việt Nam). Bấm Quét quanh đây để bỏ túi tối đa{" "}
                  {LANDING_METRICS.pocketCapPerScan} truyện/lần đọc ngoại tuyến.
                </p>
                <a className="lt-chapter-btn" href="/demo">
                  <span>Mở Bản Đồ {LANDING_METRICS.provincesCount} Tỉnh</span>
                  <ArrowRightSvg />
                </a>
              </div>

              <div className="lt-chapter-stage">
                <div className="lt-stage-bar">
                  <div className="lt-stage-chips">
                    {RADAR_FILTERS.map((f) => (
                      <button
                        className={`lt-stage-chip ${radarFilter === f.key ? "is-active" : ""}`}
                        key={f.key}
                        onClick={() => setRadarFilter(f.key)}
                        type="button"
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <span className="lt-stage-count">{filteredRadarNodes.length} ngọn đèn</span>
                </div>

                <div className="lt-radar-layout">
                  <VietnamMiniRadarSvg
                    nodes={filteredRadarNodes}
                    onSelectNode={setSelectedRadarId}
                    selectedNodeId={activeRadarNode.id}
                  />
                  <div className="lt-radar-inspector">
                    <span className="lt-inspector-kicker">{activeRadarNode.province}</span>
                    <strong className="lt-inspector-title">{activeRadarNode.title}</strong>
                    <span
                      className={`lt-inspector-status ${activeRadarNode.freeReady ? "is-free" : ""}`}
                    >
                      {activeRadarNode.distanceLabel}
                    </span>
                    <p className="lt-inspector-note">
                      Chạm bất kỳ ngọn đèn nào trên bản đồ để soi khoảng cách thực địa và vùng mờ bảo
                      vệ quyền riêng tư.
                    </p>
                    <p className="lt-inspector-sov">{sovereigntyCaption}</p>
                  </div>
                </div>
              </div>
            </article>

            {/* CHƯƠNG II — LỤC MA TRƠI: ĐÀI QUỶ THOẠI 5 GIỌNG ĐÊM KHUYA */}
            <article className="lt-chapter-card lt-world-wisp" style={{ ["--stack-idx" as string]: 1 }}>
              <div className="lt-chapter-copy">
                <span className="lt-chapter-badge">
                  <RadioWaveIcon size={14} />
                  <span>CHƯƠNG II · ĐÀI QUỶ THOẠI</span>
                </span>
                <h3 className="lt-chapter-h3">
                  Một câu chuyện, {LANDING_METRICS.narratorVoicesCount} giọng kể từ Bắc chí Nam
                </h3>
                <p className="lt-chapter-desc">
                  Âm thanh truyền phát trực tiếp từ máy chủ theo luồng HTTP Range (không đóng gói
                  nặng máy). Đổi mượt giữa giọng Bắc Nam, Bắc Nữ, Miền Trung, Nam Trầm và Miền Tây
                  mà vẫn giữ nguyên nhịp kể đang nghe.
                </p>
                <a className="lt-chapter-btn" href="/demo">
                  <span>Nghe Trên Đài Nghe Kể</span>
                  <ArrowRightSvg />
                </a>
              </div>

              <div className="lt-chapter-stage lt-voice-stage">
                <div className="lt-voice-stage-head">
                  <div>
                    <p className="lt-voice-stage-kicker">ĐANG CHỌN GIỌNG KỂ</p>
                    <strong className="lt-voice-stage-name">
                      {activeDeckVoice.narratorName} · {activeDeckVoice.regionTag}
                    </strong>
                  </div>
                  <button
                    aria-pressed={deckPlaying}
                    className="lt-voice-play-btn"
                    onClick={() => setDeckPlaying((prev) => !prev)}
                    type="button"
                  >
                    {deckPlaying ? "Tạm dừng sóng" : "Phát sóng thử"}
                  </button>
                </div>

                <p className="lt-voice-sample-quote">{activeDeckVoice.sampleQuote}</p>
                <p className="lt-voice-tone-note">{activeDeckVoice.toneNote}</p>

                <div aria-hidden="true" className="lt-voice-wave">
                  {activeDeckVoice.bars.map((h, idx) => (
                    <span
                      className={`lt-eq-bar lt-eq-wisp ${deckPlaying ? "is-playing" : ""}`}
                      key={`${activeDeckVoice.id}-${EQ_SLOT_IDS[idx] ?? "s"}`}
                      style={{
                        height: `${deckPlaying ? h : Math.max(18, Math.round(h * 0.35))}%`,
                        animationDelay: `${idx * 55}ms`,
                      }}
                    />
                  ))}
                </div>

                <div aria-label="Chọn 5 giọng kể vùng miền" className="lt-voice-selector" role="tablist">
                  {VOICE_DECK_ENTRIES.map((voice) => {
                    const selected = voice.id === activeDeckVoice.id;
                    return (
                      <button
                        aria-selected={selected}
                        className={`lt-voice-tab ${selected ? "is-active" : ""}`}
                        key={voice.id}
                        onClick={() => {
                          setDeckVoiceId(voice.id);
                          setDeckPlaying(true);
                        }}
                        role="tab"
                        type="button"
                      >
                        <span>{voice.label}</span>
                        <small>{voice.narratorName}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            </article>

            {/* CHƯƠNG III — ĐÈN DẦU HỔ PHÁCH & GIẤY BÙA CŨ: NGHI LỄ PHÁ ẤN 20% -> 80% */}
            <article className="lt-chapter-card lt-world-amber" style={{ ["--stack-idx" as string]: 2 }}>
              <div className="lt-chapter-copy">
                <span className="lt-chapter-badge">
                  <CheckSealIcon size={14} />
                  <span>CHƯƠNG III · NGHI LỄ PHÁ ẤN</span>
                </span>
                <h3 className="lt-chapter-h3">
                  Đọc thử {LANDING_METRICS.previewPercent}% ở mọi nơi — Phá ấn bằng bước chân
                </h3>
                <p className="lt-chapter-desc">
                  Đoạn đọc thử cắt đúng cuối câu ({LANDING_METRICS.previewMinWords}–
                  {LANDING_METRICS.previewMaxWords} từ). Khi thấy cuốn hút, bạn đến tận nơi mở miễn
                  phí 0đ để nhận Triện Thực Địa, hoặc mở từ xa bằng{" "}
                  {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa tích từ chuỗi thắp đèn{" "}
                  {LANDING_METRICS.streakDays} đêm.
                </p>
                <a className="lt-chapter-btn" href="/demo">
                  <span>Trải Nghiệm Nghi Lễ Khai Ấn</span>
                  <ArrowRightSvg />
                </a>
              </div>

              <div className="lt-chapter-stage lt-ritual-stage">
                <div className="lt-paper-scroll">
                  <div className="lt-paper-scroll-top">
                    <span>PHƯỜNG HOÀN KIẾM · TP. HÀ NỘI</span>
                    <span>ĐỌC THỬ {LANDING_METRICS.previewPercent}%</span>
                  </div>
                  <h4 className="lt-paper-scroll-title">Ô Quan Chưởng Đêm Trở Gió</h4>
                  <p className="lt-paper-scroll-body">
                    Cửa ô cổ duy nhất còn lại của kinh thành Thăng Long đêm ấy vắng bóng xe. Người
                    gánh hàng hoa dừng dưới vòm gạch rêu khi đồng hồ nhà thờ điểm hai tiếng trầm
                    đục...
                  </p>

                  <div className={`lt-paper-mist-zone ${chapterSealBroken ? "is-revealed" : ""}`}>
                    {chapterSealBroken ? (
                      <div className="lt-paper-revealed">
                        <p className="lt-paper-revealed-tag">
                          ĐÃ MỞ KHÓA MÔ PHỎNG · NHẬN TRIỆN SON THỰC ĐỊA
                        </p>
                        <p className="lt-paper-scroll-body">
                          Khi mở trong bản đồ Nghe Kể, lớp sương mực vén lên mượt mà kèm chữ cái đầu
                          Drop-Cap cổ tịch và toàn bộ {LANDING_METRICS.lockedPercent}% phần kết câu
                          chuyện.
                        </p>
                      </div>
                    ) : (
                      <p aria-hidden="true" className="lt-paper-blur-sample">
                        Bóng người áo vải nâu bước chậm qua cánh cổng sắt khép hờ, để lại trên bậc đá
                        một tờ giấy dó viết dòng chữ son...
                      </p>
                    )}

                    <button
                      className={`lt-wax-seal-btn ${chapterSealBroken ? "is-broken" : ""}`}
                      onClick={() => setChapterSealBroken((prev) => !prev)}
                      type="button"
                    >
                      <span>{chapterSealBroken ? "Niêm phong lại" : "Bấm Phá Ấn Sáp"}</span>
                    </button>
                  </div>

                  <div className="lt-paper-unlock-options">
                    <span>Thực địa: 0đ</span>
                    <span>Từ xa: {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa</span>
                  </div>
                </div>
              </div>
            </article>

            {/* CHƯƠNG IV — LAM CANH BA: HỘ CHIẾU 34 TỈNH & DỊ VẬT 3D */}
            <article className="lt-chapter-card lt-world-indigo" style={{ ["--stack-idx" as string]: 3 }}>
              <div className="lt-chapter-copy">
                <span className="lt-chapter-badge">
                  <QuillIcon size={14} />
                  <span>CHƯƠNG IV · HỘ CHIẾU &amp; DỊ VẬT 3D</span>
                </span>
                <h3 className="lt-chapter-h3">
                  Đóng triện {LANDING_METRICS.provincesCount} tỉnh/thành, thắp sáng 5 Cung Đường
                </h3>
                <p className="lt-chapter-desc">
                  Mỗi tỉnh sáng đèn bằng họa tiết mộc bản riêng, phân biệt rõ Triện Son Ta (thực địa
                  0đ) và Ánh Vàng Quỳ (mở từ xa). Sưu tầm 12 hiện vật văn hóa 3D xoay 360° trong Túi
                  Ký Ức hoàn toàn riêng tư.
                </p>
                <a className="lt-chapter-btn" href="/demo">
                  <span>Xem Hộ Chiếu {LANDING_METRICS.provincesCount} Tỉnh</span>
                  <ArrowRightSvg />
                </a>
              </div>

              <div className="lt-chapter-stage lt-passport-stage">
                <div className="lt-passport-head">
                  <div>
                    <span className="lt-passport-kicker">HỘ CHIẾU DƯ ĐỊA CHÍ</span>
                    <strong className="lt-passport-selected">
                      {activePassportProvince.fullName} · Mã {activePassportProvince.code}
                    </strong>
                  </div>
                  <span className="lt-passport-tier">
                    {activePassportProvince.tier === "field"
                      ? "Triện Son Thực Địa"
                      : activePassportProvince.tier === "remote"
                        ? "Ánh Vàng Quỳ"
                        : "Chờ khai mở"}
                  </span>
                </div>

                <div className="lt-passport-grid">
                  {PASSPORT_MATRIX_PROVINCES.map((prov) => {
                    const selected = prov.code === activePassportProvince.code;
                    return (
                      <button
                        aria-label={`${prov.fullName} (Mã ${prov.code})`}
                        className={`lt-prov-cell is-${prov.tier} ${selected ? "is-selected" : ""}`}
                        key={prov.code}
                        onClick={() => setSelectedProvinceCode(prov.code)}
                        type="button"
                      >
                        <span className="lt-prov-code">{prov.code}</span>
                        <span className="lt-prov-short">{prov.shortName}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="lt-artifact-strip">
                  {FEATURED_ARTIFACTS.map((item) => (
                    <div className="lt-artifact-pill" key={item.id}>
                      <strong>{item.name}</strong>
                      <span>{item.origin}</span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* 5. DẢI LỜI THÌ THẦM VÔ TẬN (Infinite Horizontal Marquee kiểu Vita #cam-nhan) */}
        <section className="lt-section lt-marquee-section" id="thi-tham">
          <div className="lt-section-head">
            <p className="lt-eyebrow">LỜI THÌ THẦM</p>
            <h2 className="lt-h2">Những người đã dừng bước sau canh hai</h2>
          </div>

          <div className="lt-marquee-viewport">
            <div className="lt-marquee-track">
              {WHISPER_TESTIMONIALS.map((item) => (
                <article className="lt-whisper-card" key={item.id}>
                  <span aria-hidden="true" className="lt-quote-mark">
                    “
                  </span>
                  <p className="lt-whisper-topic">{item.topic}</p>
                  <p className="lt-whisper-body">{item.quote}</p>
                  <div className="lt-whisper-foot">
                    <div>
                      <strong className="lt-whisper-name">{item.readerName}</strong>
                      <span className="lt-whisper-badge">{item.badge}</span>
                    </div>
                    <span className="lt-whisper-seal">
                      {item.provinceCode} · {item.provinceShort}
                    </span>
                  </div>
                </article>
              ))}
              {WHISPER_TESTIMONIALS.map((item) => (
                <article aria-hidden="true" className="lt-whisper-card" key={`${item.id}-dup`}>
                  <span className="lt-quote-mark">“</span>
                  <p className="lt-whisper-topic">{item.topic}</p>
                  <p className="lt-whisper-body">{item.quote}</p>
                  <div className="lt-whisper-foot">
                    <div>
                      <strong className="lt-whisper-name">{item.readerName}</strong>
                      <span className="lt-whisper-badge">{item.badge}</span>
                    </div>
                    <span className="lt-whisper-seal">
                      {item.provinceCode} · {item.provinceShort}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 6. GIẢI NGHI CHIA ĐÔI + POSTER KÍNH SỌC KHÚC XẠ TRĂNG HUYẾT (Chuyển thể #cau-hoi của Vita) */}
        <section className="lt-section" id="giai-nghi">
          <div className="lt-faq-layout">
            <aside className="lt-faq-poster">
              <div className="lt-faq-poster-top">
                <p className="lt-eyebrow-crimson">GIẢI NGHI CANH BA</p>
                <h2 className="lt-faq-poster-h2">Câu hỏi thường gặp</h2>
              </div>

              {/* Hiệu ứng Fluted-Glass Blood-Moon & Oil-Lamp Orb khúc xạ qua 10 thanh song kính */}
              <div aria-hidden="true" className="lt-fluted-stage">
                <div className="lt-blood-moon-orb" />
                <div className="lt-fluted-curtain">
                  {FLUTED_RIB_IDS.map((ribId) => (
                    <span className="lt-fluted-rib" key={ribId} />
                  ))}
                </div>
              </div>

              <div className="lt-faq-help-card">
                <h3>Chưa thấy câu trả lời?</h3>
                <p>
                  Gửi thắc mắc về quyền riêng tư, tư liệu địa phương hoặc góp ý trực tiếp cho ban
                  biên tập Nghe Kể.
                </p>
                <a className="lt-faq-help-link" href="/lien-he-khan">
                  <span>Liên hệ khẩn / Góp ý</span>
                  <ArrowRightSvg />
                </a>
              </div>
            </aside>

            <div className="lt-faq-list-card">
              {LIEU_TRAI_FAQS.map((faq) => {
                const isOpen = openFaqId === faq.id;
                const panelId = `panel-${faq.id}`;
                return (
                  <div className={`lt-faq-item ${isOpen ? "is-open" : ""}`} key={faq.id}>
                    <button
                      aria-controls={panelId}
                      aria-expanded={isOpen}
                      className="lt-faq-trigger"
                      onClick={() => setOpenFaqId(isOpen ? "" : faq.id)}
                      type="button"
                    >
                      <span>{faq.question}</span>
                      <ChevronDownSvg rotated={isOpen} />
                    </button>
                    <div className="lt-faq-answer-grid" id={panelId}>
                      <div className="lt-faq-answer-inner">
                        <p>{faq.answer}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7A. SONG THẺ HỒ SƠ ĐỒNG HÀNH (Server-rendered Waitlist & "Hỏi ông bà một chuyện") */}
        <section aria-label="Đồng hành cùng Nghe Kể" className="lt-section" id="hoi-ong-ba">
          {dossierSection}
        </section>

        {/* 7B. BANNER ĐÓNG 4 ẤN TRIỆN NỔI (Chuyển thể CTA banner cuối trang của suite.vita.day) */}
        <section className="lt-section">
          <div className="lt-closing-banner">
            <div aria-hidden="true" className="lt-closing-bokeh lt-bokeh-1" />
            <div aria-hidden="true" className="lt-closing-bokeh lt-bokeh-2" />

            <div aria-hidden="true" className="lt-seal-squircle lt-sq-tl">
              <RadioWaveIcon size={24} />
            </div>
            <div aria-hidden="true" className="lt-seal-squircle lt-sq-bl">
              <CompassIcon size={24} />
            </div>
            <div aria-hidden="true" className="lt-seal-squircle lt-sq-tr">
              <CheckSealIcon size={24} />
            </div>
            <div aria-hidden="true" className="lt-seal-squircle lt-sq-br">
              <LanternCrestIcon size={26} />
            </div>

            <div className="lt-closing-center">
              <p className="lt-closing-eyebrow">SẴN SÀNG THẮP ĐÈN</p>
              <h2 className="lt-closing-h2">Đêm nay, bước chân bạn sẽ mở câu chuyện nào?</h2>
              <a className="lt-closing-cta" href="/demo">
                <span>Mở Bản Đồ {LANDING_METRICS.provincesCount} Tỉnh</span>
                <ArrowRightSvg />
              </a>
            </div>
          </div>
        </section>

        {/* 7C. CHÂN TRANG BO 32PX (Chuyển thể Footer Inset Card của suite.vita.day) */}
        <footer className="lt-footer-card">
          <div className="lt-footer-grid">
            <div className="lt-footer-brand">
              <a className="lt-brand" href="#top">
                <span aria-hidden="true" className="lt-brand-crest">
                  <LanternCrestIcon size={22} />
                </span>
                <span className="lt-brand-name">Nghe Kể</span>
              </a>
              <p>
                Mạng xã hội kể chuyện gắn với địa điểm khắp {LANDING_METRICS.provincesCount}{" "}
                tỉnh/thành Việt Nam cùng {LANDING_METRICS.sovereigntyShort} (Việt Nam).
              </p>
            </div>

            <div className="lt-footer-col">
              <h3>TRẢI NGHIỆM</h3>
              <a href="/demo">Bản đồ {LANDING_METRICS.provincesCount} tỉnh</a>
              <a href="#khoi-dem">Khởi Đêm · 300 Kim Mã</a>
              <a href="#tu-chuong">Đài Quỷ Thoại · {LANDING_METRICS.narratorVoicesCount} giọng</a>
              <a href="#tu-chuong">Hộ Chiếu Vùng Đất</a>
            </div>

            <div className="lt-footer-col">
              <h3>ĐỒNG HÀNH</h3>
              <a href="/gioi-thieu">Giới thiệu Nghe Kể</a>
              <a href="#waitlist">Nhận tin ra mắt</a>
              <a href="#hoi-ong-ba">Hỏi ông bà một chuyện</a>
              <a href="/lien-he-khan">Liên hệ khẩn</a>
            </div>

            <nav aria-label="Liên kết pháp lý và hỗ trợ" className="lt-footer-col">
              <h3>PHÁP LÝ &amp; AN TOÀN</h3>
              <a href="/phap-ly/chinh-sach-quyen-rieng-tu">Chính sách quyền riêng tư</a>
              <a href="/phap-ly/dieu-khoan-su-dung">Điều khoản sử dụng</a>
              <a href="/phap-ly/quy-tac-cong-dong">Quy tắc cộng đồng</a>
              <a href="/xoa-tai-khoan">Xóa tài khoản</a>
            </nav>
          </div>

          <div className="lt-footer-bottom">
            <span>© 2026 Nghe Kể — Dư Địa Chí Kể Chuyện Việt Nam · Phase 1A (Miễn phí 0đ).</span>
            <span>{sovereigntyCaption}</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
