"use client";

import {
  BUSINESS_RULES,
  computeFogLightingState,
  type FeedStory,
  type PassportProgressSummary,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookmarkIcon, CloseIcon, FlameIcon, MapPinIcon } from "../demo/DemoIcons";
import { CATEGORY_META, formatProvinceDisplay, PROVINCE_BY_CODE } from "../demo/demo-data";
import { ArtifactCabinetWeb } from "./ArtifactCabinetWeb";
import {
  getProvinceSealMotifDescription,
  getProvinceSealMotifName,
  RegionalSealGlyph,
} from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import { Medallion3DWeb } from "./Medallion3DWeb";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  type Passport34ViewProps,
  type PassportSegment,
  type PostcardPayload,
  VIETNAM_REGIONS,
} from "./types";

let passportSeenStamped: ReadonlySet<string> | null = null;

export function stampRotationDeg(provinceCode: string): number {
  const numeric = Number.parseInt(provinceCode, 10) || 0;
  return -3 + (((numeric * 37) % 5) - 2);
}

function shortProvinceName(name: string): string {
  return name.replace(/^(Thành phố|TP\.?|Tỉnh)\s+/i, "");
}

function formatDateVi(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatReadingMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} phút đọc`;
}

function categoryCssVar(category: FeedStory["category"]): string {
  if (category === "LEGEND_MYSTERY") return "var(--chr-cat-mystery)";
  if (category === "CULTURE_HISTORY") return "var(--chr-cat-history)";
  return "var(--chr-cat-life)";
}

function PostcardGlyph({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="14.2" y="7.8" width="3.6" height="4.2" rx="0.6" stroke="currentColor" strokeWidth="1.35" />
      <path d="M6.8 10.2h4.8M6.8 13.4h4.8M6.8 16h3.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function OilLampGlyph({ lit, milestone }: { lit: boolean; milestone: boolean }) {
  return (
    <svg
      width={milestone ? 28 : 24}
      height={milestone ? 32 : 28}
      viewBox="0 0 28 32"
      fill="none"
      className="chr-pp-lamp-svg"
      aria-hidden="true"
    >
      <path
        d="M14 4.2c1.2 2.9 3.6 4.7 3.6 7.5a3.6 3.6 0 1 1-7.2 0c0-2.8 2.4-4.6 3.6-7.5Z"
        fill={lit ? "currentColor" : "none"}
        fillOpacity={lit ? "0.9" : "0"}
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      {lit && <circle cx="14" cy="11.8" r="1.2" fill="var(--chr-bg-surface)" />}
      <path
        d="M9.4 17.5h9.2l1.3 4.2a2 2 0 0 1-1.9 2.6H10a2 2 0 0 1-1.9-2.6l1.3-4.2Z"
        stroke="currentColor"
        strokeWidth="1.45"
        fill={lit ? "currentColor" : "none"}
        fillOpacity={lit ? "0.14" : "0"}
        strokeLinejoin="round"
      />
      <path d="M11.6 17.5v-1.8h4.8v1.8M8.5 27.2h11" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    </svg>
  );
}

type ExtendedPassport34Props = Passport34ViewProps & {
  passportSummary?: PassportProgressSummary;
};

export function Passport34View({
  theme,
  segment,
  onChangeSegment,
  stories,
  wallet,
  passport,
  passportSummary,
  fogLighting,
  trails = [],
  streakDays,
  reducedMotion = false,
  questsData,
  claimingQuestCode,
  onClaimQuest,
  onSelectStory,
  onSelectProvince,
  onGoToMap,
  onOpenPostcard,
  onOpenGazetteer,
  initialArtifactId = null,
  onClearInitialArtifact,
}: ExtendedPassport34Props) {
  const [passportFilter, setPassportFilter] = useState<"all" | "stamped" | "unvisited">("all");
  const [selectedProvinceCode, setSelectedProvinceCode] = useState<string | null>(null);
  const pageRef = useRef<HTMLElement | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement | null>(null);

  const pocketStories = useMemo(
    () => stories.filter((s) => s.viewer.unlock_state !== "LOCKED" || s.viewer.bookmarked),
    [stories],
  );

  const storiesByProvince = useMemo(() => {
    const map = new Map<string, FeedStory[]>();
    for (const story of stories) {
      const bucket = map.get(story.province_code);
      if (bucket) {
        bucket.push(story);
      } else {
        map.set(story.province_code, [story]);
      }
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => {
        if (b.trending_score !== a.trending_score) return b.trending_score - a.trending_score;
        return b.reaction_count - a.reaction_count;
      });
    }
    return map;
  }, [stories]);

  const provinces = useMemo(
    () =>
      passport?.provinces ??
      VIETNAM_PROVINCES.map((p) => ({
        province_code: p.code,
        name: p.name,
        stamped: p.code === "01" || p.code === "48",
        count: p.code === "01" || p.code === "48" ? 1 : 0,
        first_stamped_at: null as string | null,
      })),
    [passport],
  );

  const provinceMap = useMemo(() => {
    const map = new Map<string, (typeof provinces)[number]>();
    for (const item of provinces) {
      map.set(item.province_code, item);
    }
    return map;
  }, [provinces]);

  const effectiveFogLighting = useMemo(() => {
    if (fogLighting) return fogLighting;
    const unlockedIds = new Set(
      stories.filter((s) => s.viewer.unlock_state !== "LOCKED").map((s) => s.id),
    );
    return computeFogLightingState(stories, unlockedIds, provinces);
  }, [fogLighting, stories, provinces]);

  const remoteIlluminatedSet = useMemo(
    () => new Set(effectiveFogLighting.remoteIlluminatedProvinces),
    [effectiveFogLighting.remoteIlluminatedProvinces],
  );

  const freshStampCodes = useMemo(() => {
    const previous = passportSeenStamped;
    if (!previous) return new Set<string>();
    return new Set(
      provinces
        .filter((p) => p.stamped && !previous.has(p.province_code))
        .map((p) => p.province_code),
    );
  }, [provinces]);

  useEffect(() => {
    passportSeenStamped = new Set(provinces.filter((p) => p.stamped).map((p) => p.province_code));
    if (freshStampCodes.size > 0 && typeof navigator !== "undefined") {
      navigator.vibrate?.(10);
    }
  }, [provinces, freshStampCodes]);

  const activeProvinceEntry =
    segment === "passport" && selectedProvinceCode
      ? (provinceMap.get(selectedProvinceCode) ?? null)
      : null;

  useEffect(() => {
    if (segment !== "passport" && selectedProvinceCode !== null) {
      setSelectedProvinceCode(null);
    }
  }, [segment, selectedProvinceCode]);

  useEffect(() => {
    if (!activeProvinceEntry) return;
    closeModalBtnRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedProvinceCode(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeProvinceEntry]);

  const regionProgress = useMemo(
    () =>
      VIETNAM_REGIONS.map((region) => {
        const items = region.provinceCodes
          .map((code) => provinceMap.get(code))
          .filter((item): item is (typeof provinces)[number] => item !== undefined);
        const stampedCount = items.filter((p) => p.stamped).length;
        const filteredItems = items.filter((p) => {
          if (passportFilter === "stamped") return p.stamped;
          if (passportFilter === "unvisited") return !p.stamped;
          return true;
        });
        return {
          ...region,
          total: region.provinceCodes.length,
          stampedCount,
          filteredItems,
        };
      }),
    [provinceMap, passportFilter],
  );

  const totalVisibleInPassport = useMemo(
    () => regionProgress.reduce((sum, r) => sum + r.filteredItems.length, 0),
    [regionProgress],
  );

  const totalProvinces = passportSummary?.totalProvinces ?? passport?.total ?? VIETNAM_PROVINCES.length;
  const illuminatedCount =
    passportSummary?.illuminatedCount ?? effectiveFogLighting.illuminatedCount;
  const visitedCount = passportSummary?.fieldStampedCount ?? passport?.visited ?? provinces.filter((p) => p.stamped).length;
  const fanSealItems = useMemo(() => {
    const litCodes: string[] = [];
    for (const p of provinces) {
      if (p.stamped && !litCodes.includes(p.province_code)) {
        litCodes.push(p.province_code);
      }
    }
    for (const code of effectiveFogLighting.remoteIlluminatedProvinces) {
      if (!litCodes.includes(code)) litCodes.push(code);
    }
    const defaults = ["01", "46", "79"];
    const result: Array<{ code: string; lit: boolean }> = [];
    for (const code of litCodes.slice(0, 3)) {
      result.push({ code, lit: true });
    }
    for (const fallbackCode of defaults) {
      if (result.length >= 3) break;
      if (!result.some((r) => r.code === fallbackCode)) {
        result.push({ code: fallbackCode, lit: false });
      }
    }
    return result;
  }, [provinces, effectiveFogLighting.remoteIlluminatedProvinces]);
  const currentStreak = questsData?.streak.current_streak ?? 3;
  const targetStreak = questsData?.streak.target_streak ?? BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS;
  const streakNights = Array.from({ length: targetStreak }, (_, idx) => idx + 1);
  // Phase 1A (AGENTS.md #6): strictly exclude REWARDED_AD
  const visibleQuests = (questsData?.quests ?? []).filter((q) => q.code !== "REWARDED_AD");
  const balance = wallet?.dom_lua_balance ?? 0;
  const cap = wallet?.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP;
  const balanceRatio = Math.min(1, Math.max(0, balance / Math.max(1, cap)));

  const segments: ReadonlyArray<{ readonly id: PassportSegment; readonly label: string }> = [
    { id: "passport", label: `Hộ Chiếu ${illuminatedCount}/${totalProvinces}` },
    { id: "pocket", label: `Túi Ký Ức (${pocketStories.length})` },
    { id: "artifacts", label: "Hiện vật 3D" },
    { id: "quests", label: "Trạm Đốm Lửa" },
  ];

  const pageTitle =
    segment === "passport"
      ? "Hộ Chiếu 34 Tỉnh/Thành"
      : segment === "pocket"
        ? "Túi Ký Ức"
        : segment === "artifacts"
          ? "Tủ Hiện Vật 3D"
          : "Trạm Đốm Lửa";

  const renderSealDetailModal = () => {
    if (!activeProvinceEntry) return null;

    const code = activeProvinceEntry.province_code;
    const isRemoteIlluminated = !activeProvinceEntry.stamped && remoteIlluminatedSet.has(code);
    const provinceMeta = PROVINCE_BY_CODE.get(code);
    const provinceDisplayName = provinceMeta
      ? formatProvinceDisplay(provinceMeta)
      : activeProvinceEntry.name;
    const shortName = shortProvinceName(provinceMeta?.name ?? activeProvinceEntry.name);
    const motifName = getProvinceSealMotifName(code);
    const motifDescription = getProvinceSealMotifDescription(code);
    const provinceStories = storiesByProvince.get(code) ?? [];
    const featuredStories = provinceStories.slice(0, 3);
    const leadStory = featuredStories[0] ?? null;
    const representativeArt = resolveStoryArtwork(
      leadStory
        ? leadStory
        : {
            province_code: code,
            province_name: provinceDisplayName,
            category: "CULTURE_HISTORY",
          },
      { variantIndex: 0 },
    );
    const visitedAtLabel = activeProvinceEntry.stamped
      ? activeProvinceEntry.first_stamped_at
        ? `Đóng triện ${formatDateVi(activeProvinceEntry.first_stamped_at)}`
        : `${Math.max(1, activeProvinceEntry.count)} lượt thực địa`
      : isRemoteIlluminated
        ? "Đã thắp từ xa"
        : "Chưa đặt chân";

    const handleOpenProvincePostcard = () => {
      if (!onOpenPostcard) return;
      const payload: PostcardPayload = {
        kind: "province",
        title: `${motifName} · ${provinceDisplayName}`,
        quote:
          leadStory?.hook_preview_content?.trim() ||
          `${motifDescription} — dấu ấn vùng đất trong Hộ Chiếu Dư Địa Chí 34 tỉnh, thành Việt Nam.`,
        placeLabel: leadStory ? `${leadStory.place_label} · ${provinceDisplayName}` : provinceDisplayName,
        provinceCode: code,
        provinceName: provinceDisplayName,
        categoryLabel: motifName,
        visitedAtLabel,
      };
      setSelectedProvinceCode(null);
      onOpenPostcard(payload);
    };

    const modalNode = (
      <div
        className="chr-pp-modal-layer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chr-pp-seal-dialog-title"
      >
        <button
          type="button"
          className="chr-pp-modal-scrim"
          aria-label="Đóng thẻ chi tiết ấn triện"
          onClick={() => setSelectedProvinceCode(null)}
        />

        <article className="chr-pp-modal-card">
          <div className="chr-pp-modal-plate">
            <div className="chr-pp-modal-plate-meta">
              <span className="chr-pp-modal-region-pill chr-t-micro">{representativeArt.regionMood}</span>
              <span className="chr-pp-modal-coords chr-t-micro chr-tabular">
                {representativeArt.coordLabel}
              </span>
            </div>
            <button
              ref={closeModalBtnRef}
              type="button"
              className="chr-pp-modal-close"
              aria-label="Đóng thẻ chi tiết ấn triện"
              onClick={() => setSelectedProvinceCode(null)}
            >
              <CloseIcon size={18} />
            </button>
          </div>

          <div className="chr-pp-modal-body">
            <Medallion3DWeb
              provinceCode={code}
              provinceName={provinceDisplayName}
              stamped={activeProvinceEntry.stamped}
              remoteIlluminated={isRemoteIlluminated}
              visitedAtLabel={visitedAtLabel}
              storyCount={provinceStories.length}
              reducedMotion={reducedMotion}
              onOpenPostcard={onOpenPostcard ? handleOpenProvincePostcard : undefined}
            />

            <header className="chr-pp-modal-head">
              <div className="chr-pp-modal-identity">
                <p className="chr-pp-modal-motif-desc chr-t-micro">{motifDescription}</p>
                <h2 id="chr-pp-seal-dialog-title" className="chr-pp-modal-title">
                  {motifName} · {provinceDisplayName}
                </h2>
                <div className="chr-pp-modal-status-row">
                  <span
                    className={`chr-pp-modal-status chr-t-label chr-tabular${activeProvinceEntry.stamped ? " is-stamped" : isRemoteIlluminated ? " is-remote" : ""}`}
                  >
                    {activeProvinceEntry.stamped
                      ? activeProvinceEntry.first_stamped_at
                        ? `Thực địa · Triện Son Ta · ${formatDateVi(activeProvinceEntry.first_stamped_at)}`
                        : `Thực địa · Triện Son Ta · ${Math.max(1, activeProvinceEntry.count)} lượt`
                      : isRemoteIlluminated
                        ? "Đã đọc từ xa · Đến tận nơi để đóng Triện Son Ta"
                        : "Chưa đặt chân · Mở khóa thực địa miễn phí"}
                  </span>
                </div>
              </div>
            </header>

            <section
              className="chr-pp-modal-stories"
              aria-label={`Truyện tiêu biểu tại ${provinceDisplayName}`}
            >
              <div className="chr-pp-modal-stories-head">
                <h3 className="chr-t-micro">Truyện tiêu biểu tại {shortName}</h3>
                <span className="chr-t-label chr-tabular">{provinceStories.length} câu chuyện</span>
              </div>

              {featuredStories.length === 0 ? (
                <p className="chr-pp-modal-stories-empty chr-t-body">
                  Vùng đất này đang chờ những câu chuyện đầu tiên — hãy mở Bản Đồ để khám phá các tỉnh lân cận.
                </p>
              ) : (
                <ul className="chr-pp-modal-story-list">
                  {featuredStories.map((story, idx) => {
                    const thumb = resolveStoryArtwork(story, { variantIndex: idx });
                    const isUnlocked = story.viewer.unlock_state !== "LOCKED";
                    return (
                      <li key={story.id}>
                        <button
                          type="button"
                          className="chr-pp-modal-story-btn"
                          onClick={() => {
                            setSelectedProvinceCode(null);
                            onSelectStory(story);
                          }}
                        >
                          <span className="chr-pp-modal-story-seal" aria-hidden="true">
                            <RegionalSealGlyph provinceCode={story.province_code} size={20} />
                            <span className="chr-t-micro">{thumb.monogram}</span>
                          </span>
                          <span className="chr-pp-modal-story-copy">
                            <span className="chr-pp-modal-story-meta chr-t-micro">
                              <span
                                className="chr-pp-modal-cat-dot"
                                style={{ backgroundColor: categoryCssVar(story.category) }}
                                aria-hidden="true"
                              />
                              <span>{CATEGORY_META[story.category].shortLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="chr-pp-modal-story-place">{story.place_label}</span>
                            </span>
                            <span className="chr-pp-modal-story-title">{story.title}</span>
                          </span>
                          <span className={`chr-pp-modal-story-seal chr-t-micro${isUnlocked ? " is-open" : ""}`}>
                            {isUnlocked ? "Đã mở" : "20%"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <footer className="chr-pp-modal-actions">
              <button
                type="button"
                className="chr-pp-modal-btn is-primary chr-t-label"
                onClick={() => {
                  setSelectedProvinceCode(null);
                  onSelectProvince(code);
                }}
              >
                <MapPinIcon size={15} />
                <span>Bay tới {shortName} trên Bản Đồ</span>
              </button>

              {onOpenGazetteer && (
                <button
                  type="button"
                  className="chr-pp-modal-btn chr-t-label"
                  onClick={() => {
                    setSelectedProvinceCode(null);
                    onOpenGazetteer(code);
                  }}
                >
                  <span>Xem Dư Địa Chí {shortName}</span>
                </button>
              )}

              {onOpenPostcard && (
                <button
                  type="button"
                  className="chr-pp-modal-btn is-postcard chr-t-label"
                  onClick={handleOpenProvincePostcard}
                >
                  <PostcardGlyph size={15} />
                  <span>In Bưu Thiếp 9:16</span>
                </button>
              )}
            </footer>
          </div>
        </article>
      </div>
    );

    const portalTarget =
      typeof document !== "undefined"
        ? (pageRef.current?.closest(".chr-root") ?? document.body)
        : null;

    return portalTarget ? createPortal(modalNode, portalTarget) : modalNode;
  };

  return (
    <section
      ref={pageRef}
      className="chr-pp-page"
      data-passport-theme={theme}
      aria-label="Hộ Chiếu 34 Tỉnh/Thành, Túi Ký Ức và Trạm Đốm Lửa"
    >
      <div className="chr-pp-container">
        <header className="chr-pp-head">
          <div>
            <p className="chr-pp-eyebrow chr-t-micro">Hành Trình Đất Việt · 34 Tỉnh/Thành</p>
            <h1 className="chr-pp-title chr-t-display">{pageTitle}</h1>
          </div>

          <div
            className="chr-pp-subtabs"
            role="tablist"
            aria-label="Chuyển ngăn Hộ Chiếu, Túi Ký Ức và Trạm Đốm Lửa"
          >
            {segments.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={segment === item.id}
                className="chr-pp-subtab chr-t-label chr-tabular"
                onClick={() => onChangeSegment(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* Chuỗi 7 đêm ngọn đèn dầu hiển thị xuyên suốt tab Túi Ký Ức */}
        <section className="chr-pp-streak-strip" aria-label="Chuỗi ngọn đèn đêm">
          <div className="chr-pp-streak-strip__head">
            <div>
              <p className="chr-pp-eyebrow chr-t-micro">Thắp sáng 7 đêm liên tiếp</p>
              <h2 className="chr-pp-streak-title">
                Ngọn đèn đêm thứ {currentStreak} / {targetStreak}
              </h2>
            </div>
            <span className="chr-pp-streak-reward chr-t-micro chr-tabular">
              Mốc 7 đêm: +{BUSINESS_RULES.QUEST_STREAK_7_REWARD} Đốm Lửa
            </span>
          </div>

          <ol className="chr-pp-lamps">
            {streakNights.map((night) => {
              const lit = night <= currentStreak;
              const isMilestone = night === targetStreak;
              return (
                <li
                  key={night}
                  className={`chr-pp-lamp${lit ? " is-lit" : ""}${isMilestone ? " is-milestone" : ""}`}
                >
                  <span className="chr-pp-lamp-halo" aria-hidden="true" />
                  <OilLampGlyph lit={lit} milestone={isMilestone} />
                  <span className="chr-t-micro chr-tabular">Đêm {night}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {segment === "passport" && (
          <div className="chr-pp-book" data-book-theme={theme}>
            <div className="chr-pp-left">
              <div className="chr-pp-emblem-frame">
                <div className="chr-pp-emblem-glyph" aria-hidden="true">
                  <RegionalSealGlyph provinceCode="01" size={34} />
                </div>
                <div className="chr-pp-emblem-copy">
                  <span className="chr-pp-emblem-kicker chr-t-micro">Dư Địa Chí Việt Nam</span>
                  <h2 className="chr-pp-emblem-heading">34 Tỉnh/Thành Đóng Triện</h2>
                </div>
              </div>

              <div className="chr-pp-seal-fan" aria-hidden="true">
                {fanSealItems.map((item, idx) => (
                  <span
                    key={item.code}
                    data-slot={idx}
                    className={`chr-pp-seal-fan__item${item.lit ? " is-lit" : " is-unlit"}`}
                  >
                    <RegionalSealGlyph provinceCode={item.code} size={28} />
                  </span>
                ))}
              </div>

              <div className="chr-pp-counter-block">
                <div className="chr-pp-big-counter chr-tabular">
                  <span className="chr-pp-big-num">{illuminatedCount}</span>
                  <span className="chr-pp-big-sep" aria-hidden="true">
                    /
                  </span>
                  <span className="chr-pp-big-den">{totalProvinces}</span>
                </div>
                <p className="chr-pp-counter-caption chr-t-body">
                  tỉnh, thành đã sáng đèn ({visitedCount} thực địa)
                </p>
              </div>

              <section className="chr-pp-regions-summary" aria-label="Tiến độ 3 miền Bắc, Trung, Nam">
                {regionProgress.map((region) => {
                  const ratio = region.stampedCount / Math.max(1, region.total);
                  return (
                    <div key={region.id} className="chr-pp-region-meter">
                      <div className="chr-pp-region-meter-head chr-t-label">
                        <span>{region.label}</span>
                        <span className="chr-pp-region-meter-num chr-tabular">
                          {region.stampedCount} / {region.total}
                        </span>
                      </div>
                      <div className="chr-pp-meter-track" aria-hidden="true">
                        <span className="chr-pp-meter-fill" style={{ transform: `scaleX(${ratio})` }} />
                      </div>
                    </div>
                  );
                })}
              </section>

              <div className="chr-pp-left-foot">
                <p className="chr-pp-privacy chr-t-label">
                  Nghe Kể không lưu lịch sử di chuyển của bạn.
                </p>
                <button
                  type="button"
                  className={`chr-pp-explore-btn chr-t-label${visitedCount === 0 ? " is-primary" : ""}`}
                  onClick={onGoToMap}
                >
                  {visitedCount === 0
                    ? "Khám phá tỉnh đầu tiên trên Bản Đồ →"
                    : "Mở Bản Đồ để đóng thêm triện →"}
                </button>
                {onOpenGazetteer && (
                  <button
                    type="button"
                    className="chr-pp-explore-btn chr-t-label"
                    onClick={() => onOpenGazetteer("01")}
                  >
                    Đọc Dư Địa Chí 34 Tỉnh/Thành →
                  </button>
                )}
              </div>
            </div>

            <div className="chr-pp-right">
              <div className="chr-pp-right-head">
                <fieldset className="chr-pp-filters" aria-label="Lọc 34 tỉnh thành trong Hộ Chiếu">
                  <legend className="chr-sr-only">Lọc trạng thái 34 tỉnh thành</legend>
                  <button
                    type="button"
                    className="chr-pp-filter-chip chr-t-label chr-tabular"
                    aria-pressed={passportFilter === "all"}
                    onClick={() => setPassportFilter("all")}
                  >
                    Tất cả {totalProvinces}
                  </button>
                  <button
                    type="button"
                    className="chr-pp-filter-chip chr-t-label chr-tabular"
                    aria-pressed={passportFilter === "stamped"}
                    onClick={() => setPassportFilter("stamped")}
                  >
                    Đã đóng triện ({visitedCount})
                  </button>
                  <button
                    type="button"
                    className="chr-pp-filter-chip chr-t-label chr-tabular"
                    aria-pressed={passportFilter === "unvisited"}
                    onClick={() => setPassportFilter("unvisited")}
                  >
                    Chưa đặt chân ({Math.max(0, totalProvinces - visitedCount)})
                  </button>
                </fieldset>
                <p className="chr-pp-tap-hint chr-t-label">
                  Chạm từng ấn triện để mở chi tiết tỉnh, đọc truyện và in bưu thiếp 9:16
                </p>
              </div>

              {totalVisibleInPassport === 0 ? (
                <div className="chr-pp-right-empty">
                  <h3 className="chr-t-title">Trang triện đang chờ dấu chân đầu tiên</h3>
                  <p className="chr-t-body">
                    Đến gần địa danh và mở miễn phí để đóng dấu triện vào trang sổ này.
                  </p>
                  <button
                    type="button"
                    className="chr-pp-explore-btn is-primary chr-t-label"
                    onClick={() => setPassportFilter("all")}
                  >
                    Xem đủ 34 tỉnh/thành
                  </button>
                </div>
              ) : (
                <div className="chr-pp-region-groups">
                  {regionProgress.map((region) => {
                    if (region.filteredItems.length === 0) return null;
                    return (
                      <section key={region.id} className="chr-pp-region-section">
                        <header className="chr-pp-region-header">
                          <h3 className="chr-pp-region-title">{region.label}</h3>
                          <span className="chr-pp-region-tally chr-t-micro chr-tabular">
                            {region.stampedCount}/{region.total} tỉnh
                          </span>
                        </header>

                        <ul className="chr-pp-stamp-grid">
                          {region.filteredItems.map((prov) => {
                            const availableCount =
                              storiesByProvince.get(prov.province_code)?.length ?? 0;
                            const isFresh = freshStampCodes.has(prov.province_code);
                            const rot = stampRotationDeg(prov.province_code);
                            const isRemote = !prov.stamped && remoteIlluminatedSet.has(prov.province_code);
                            const motifName = getProvinceSealMotifName(prov.province_code);
                            const detailText = prov.stamped
                              ? `${motifName} · đã đóng triện`
                              : isRemote
                                ? `${motifName} · đã thắp từ xa`
                                : availableCount > 0
                                  ? `${motifName} · ${availableCount} truyện chờ`
                                  : `${motifName} · chưa đặt chân`;
                            return (
                              <li key={prov.province_code}>
                                <button
                                  type="button"
                                  className={`chr-pp-seal-cell${prov.stamped ? " is-stamped" : isRemote ? " is-remote" : ""}${isFresh ? " is-fresh" : ""}`}
                                  style={{ "--chr-rot": `${rot}deg` } as React.CSSProperties}
                                  aria-label={`${prov.name}, ${detailText}`}
                                  aria-haspopup="dialog"
                                  onClick={() => setSelectedProvinceCode(prov.province_code)}
                                >
                                  {prov.stamped ? (
                                    <span className="chr-pp-chop">
                                      <span className="chr-pp-chop-glyph-wrap" aria-hidden="true">
                                        <RegionalSealGlyph
                                          provinceCode={prov.province_code}
                                          size={28}
                                          className="chr-pp-chop-glyph"
                                        />
                                      </span>
                                      <span className="chr-pp-chop-name">
                                        {shortProvinceName(prov.name)}
                                      </span>
                                      <span className="chr-pp-chop-date chr-tabular">
                                        {prov.first_stamped_at
                                          ? formatDateVi(prov.first_stamped_at)
                                          : `${Math.max(1, prov.count)} thực địa`}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="chr-pp-plaque">
                                      <span className="chr-pp-plaque-glyph-wrap" aria-hidden="true">
                                        <RegionalSealGlyph
                                          provinceCode={prov.province_code}
                                          size={28}
                                          className="chr-pp-plaque-glyph"
                                        />
                                      </span>
                                      <span className="chr-pp-plaque-name">
                                        {shortProvinceName(prov.name)}
                                      </span>
                                      <span className="chr-pp-plaque-meta chr-tabular">
                                        {availableCount > 0
                                          ? `${availableCount} truyện chờ`
                                          : "Chờ khám phá"}
                                      </span>
                                    </span>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {segment === "pocket" && (
          <div className="chr-pp-pocket">
            {pocketStories.length === 0 ? (
              <div className="chr-pp-pocket-empty">
                <h2 className="chr-t-title">Túi Ký Ức đang đợi trang truyện đầu tiên</h2>
                <p className="chr-t-body">
                  Mở khóa một câu chuyện trên Bản Đồ (miễn phí tại chỗ hoặc{" "}
                  {BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa) để lưu lại đọc sau.
                </p>
                <button
                  type="button"
                  className="chr-pp-explore-btn is-primary chr-t-label"
                  onClick={onGoToMap}
                >
                  Khám phá Bản Đồ ngay →
                </button>
              </div>
            ) : (
              <ul className="chr-pp-pocket-grid">
                {pocketStories.map((story, idx) => {
                  const art = resolveStoryArtwork(story, { variantIndex: idx });
                  const isUnlocked = story.viewer.unlock_state !== "LOCKED";
                  return (
                    <li key={story.id}>
                      <article className="chr-pp-pocket-card" data-cat={story.category}>
                        <div className="chr-pp-pocket-top">
                          <span className="chr-pp-pocket-region chr-t-micro">
                            <RegionalSealGlyph provinceCode={story.province_code} size={15} />
                            <span>{art.monogram} · {story.province_name}</span>
                          </span>
                          <div className="chr-pp-pocket-status">
                            <span className={`chr-pp-pocket-badge chr-t-micro${isUnlocked ? " is-open" : ""}`}>
                              {isUnlocked ? "Đã khai ấn" : "Đọc thử 20%"}
                            </span>
                            {story.viewer.bookmarked && (
                              <span className="chr-pp-pocket-bm" title="Đã lưu">
                                <BookmarkIcon size={13} filled />
                                <span className="chr-sr-only">Đã lưu</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="chr-pp-pocket-body">
                          <p className="chr-pp-pocket-cat chr-t-micro">
                            <span
                              className="chr-cat-dot"
                              style={{ backgroundColor: categoryCssVar(story.category) }}
                              aria-hidden="true"
                            />
                            <span>{CHRONICLE_CANONICAL_CATEGORIES[story.category]}</span>
                          </p>
                          <h3 className="chr-pp-pocket-title">
                            <button
                              type="button"
                              className="chr-pp-pocket-trigger"
                              onClick={() => onSelectStory(story)}
                            >
                              {story.title}
                            </button>
                          </h3>
                          <p className="chr-pp-pocket-foot chr-t-label chr-tabular">
                            <span>{story.place_label}</span>
                            <span>{formatReadingMinutes(story.reading_time_sec)}</span>
                          </p>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {segment === "artifacts" && (
          <ArtifactCabinetWeb
            theme={theme}
            stories={stories}
            passport={passport}
            trails={trails}
            streakDays={streakDays ?? currentStreak}
            reducedMotion={reducedMotion}
            initialArtifactId={initialArtifactId}
            onClearInitialArtifact={onClearInitialArtifact}
            onSelectProvince={onSelectProvince}
            onOpenGazetteer={onOpenGazetteer}
          />
        )}

        {segment === "quests" && (
          <div className="chr-pp-quests">
            <div className="chr-pp-wallet-banner">
              <div className="chr-pp-wallet-top">
                <p className="chr-pp-eyebrow chr-t-micro">Ví Đốm Lửa · Hoàn toàn miễn phí</p>
                <div className="chr-pp-wallet-num chr-tabular">
                  <FlameIcon size={18} className="chr-pp-wallet-flame" />
                  <strong>{balance}</strong>
                  <span className="chr-t-label">/ {cap} Đốm Lửa</span>
                </div>
              </div>
              <div className="chr-pp-wallet-meter">
                <div className="chr-pp-meter-track" aria-hidden="true">
                  <span className="chr-pp-meter-fill" style={{ transform: `scaleX(${balanceRatio})` }} />
                </div>
                <p className="chr-t-label chr-pp-wallet-hint">
                  Dùng {BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa để mở từ xa một câu chuyện bạn yêu thích.
                </p>
              </div>
            </div>

            {visibleQuests.length === 0 ? (
              <div className="chr-pp-pocket-empty">
                <h2 className="chr-t-title">Nhiệm vụ hằng ngày</h2>
                <p className="chr-t-body">
                  Điểm danh hằng đêm, đọc trọn vẹn câu chuyện và quét thực địa quanh bạn để tích lũy thêm Đốm Lửa miễn phí.
                </p>
              </div>
            ) : (
              <ul className="chr-pp-quest-list">
                {visibleQuests.map((quest) => {
                  const isBusy = claimingQuestCode === quest.code;
                  return (
                    <li key={quest.code} className="chr-pp-quest-row">
                      <div className="chr-pp-quest-info">
                        <h3 className="chr-t-card">{quest.title}</h3>
                        <p className="chr-t-label chr-tabular">
                          Thưởng +{quest.reward_dom_lua} Đốm Lửa · {quest.claimed_today}/{quest.daily_limit} lượt hôm nay
                        </p>
                      </div>
                      <button
                        type="button"
                        className="chr-pp-quest-btn chr-t-label"
                        disabled={!quest.eligible || quest.completed || isBusy}
                        onClick={() => onClaimQuest(quest.code)}
                      >
                        {quest.completed ? "Đã nhận" : isBusy ? "Đang nhận…" : `+${quest.reward_dom_lua} Đốm Lửa`}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {renderSealDetailModal()}
    </section>
  );
}
