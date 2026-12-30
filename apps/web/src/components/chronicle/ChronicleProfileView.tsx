"use client";

import {
  ANTIQUE_MAP_ART_STYLES,
  buildJourneyNotebook,
  BUSINESS_RULES,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  type PassportProgressSummary,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useMemo, useState } from "react";
import { FlameIcon, MoonIcon, PassportIcon, SunIcon } from "../demo/DemoIcons";
import { WALLET_TX_LABELS } from "../demo/demo-data";
import type { ChronicleProfileViewProps } from "./types";

function sanitizeDisplayName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || /reviewer|demo/i.test(trimmed)) return "Lữ Khách Phố Cổ";
  return trimmed;
}

function sanitizeUsername(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, "");
  if (!cleaned || /reviewer|demo/i.test(cleaned)) return "lu_khach_viet";
  return cleaned;
}

function extractInitials(displayName: string): string {
  const words = displayName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return "NK";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[words.length - 1][0] ?? ""}`.toUpperCase();
}

function formatTxTimeVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

type ExtendedProfileProps = ChronicleProfileViewProps & {
  passportSummary?: PassportProgressSummary;
};

export function ChronicleProfileView({
  theme,
  onChangeTheme,
  mapArtStyle = DEFAULT_ANTIQUE_MAP_ART_STYLE,
  onChangeMapArtStyle,
  reducedMotionPreview,
  onToggleReducedMotion,
  displayName,
  username,
  unlockedCount,
  currentStreak,
  wallet,
  ledger,
  passport,
  passportSummary,
  stories = [],
  trails = [],
  postcardArchive = [],
  onOpenPassport,
  onOpenArtifacts,
  onOpenQuests,
}: ExtendedProfileProps) {
  const [versionTapCount, setVersionTapCount] = useState(0);
  const safeDisplayName = sanitizeDisplayName(displayName);
  const safeUsername = sanitizeUsername(username);
  const balance = wallet?.dom_lua_balance ?? 0;
  const cap = wallet?.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP;
  const balanceRatio = Math.min(1, Math.max(0, balance / Math.max(1, cap)));
  const visited = passportSummary?.illuminatedCount ?? passport?.visited ?? 0;
  const total = passportSummary?.totalProvinces ?? passport?.total ?? VIETNAM_PROVINCES.length;

  const activeMapArtMeta =
    ANTIQUE_MAP_ART_STYLES.find((item) => item.id === mapArtStyle) ?? ANTIQUE_MAP_ART_STYLES[2];

  const notebook = useMemo(() => {
    const unlockedIds = new Set(
      stories.filter((s) => s.viewer.unlock_state !== "LOCKED").map((s) => s.id),
    );
    return buildJourneyNotebook({
      stories,
      unlockedStoryIds: unlockedIds,
      passportEntries: passport?.provinces ?? [],
      trails,
      streakDays: currentStreak,
      postcards: postcardArchive,
    });
  }, [stories, passport?.provinces, trails, currentStreak, postcardArchive]);

  return (
    <section className="chr-pr-page" aria-label="Hồ Sơ Lữ Khách và Ví Đốm Lửa">
      <div className="chr-pr-container">
        <header className="chr-pr-head">
          <p className="chr-cp-eyebrow chr-t-micro">Con Dấu Cá Nhân · Hành Trình Đất Việt</p>
          <h1 className="chr-cp-title chr-t-display">Hồ Sơ Lữ Khách</h1>
        </header>

        <div className="chr-pr-grid">
          <div className="chr-pr-col">
            <article className="chr-pr-card chr-pr-identity-card">
              <div className="chr-pr-identity-top">
                <div className="chr-pr-seal" aria-hidden="true">
                  <span>{extractInitials(safeDisplayName)}</span>
                </div>
                <div className="chr-pr-identity-copy">
                  <span className="chr-pr-rank-pill chr-t-micro">{notebook.travelerRankTitle}</span>
                  <h2 className="chr-pr-name">{safeDisplayName}</h2>
                  <p className="chr-pr-handle chr-t-label">
                    @{safeUsername} · Người tìm chuyện đất Việt
                  </p>
                </div>
              </div>

              <dl className="chr-pr-stats chr-tabular">
                <div className="chr-pr-stat">
                  <dt className="chr-t-micro">Đã khai ấn</dt>
                  <dd>{unlockedCount}</dd>
                </div>
                <div className="chr-pr-stat">
                  <dt className="chr-t-micro">Hộ Chiếu</dt>
                  <dd>
                    {visited}/{total}
                  </dd>
                </div>
                <div className="chr-pr-stat">
                  <dt className="chr-t-micro">Chuỗi đèn</dt>
                  <dd>{currentStreak} đêm</dd>
                </div>
              </dl>
            </article>

            <article className="chr-pr-card chr-pr-prefs-card">
              <div className="chr-pr-pref-row">
                <div className="chr-pr-pref-copy">
                  <h3 className="chr-t-card">Chất liệu hiển thị</h3>
                  <p className="chr-t-label">
                    {theme === "night"
                      ? "Đêm Phố Cổ — sơn mài sâu lắng khi đọc khuya"
                      : "Giấy Dó — ấm sáng, vân xơ dó tự nhiên"}
                  </p>
                </div>

                <fieldset
                  className="chr-pr-theme-seg"
                  aria-label="Chọn giao diện Đêm Phố Cổ hoặc Giấy Dó"
                >
                  <legend className="chr-sr-only">Chế độ giao diện</legend>
                  <button
                    type="button"
                    className="chr-pr-theme-btn chr-t-label"
                    aria-pressed={theme === "night"}
                    onClick={() => onChangeTheme("night")}
                  >
                    <MoonIcon size={14} />
                    <span>Đêm Phố Cổ</span>
                  </button>
                  <button
                    type="button"
                    className="chr-pr-theme-btn chr-t-label"
                    aria-pressed={theme === "day"}
                    onClick={() => onChangeTheme("day")}
                  >
                    <SunIcon size={14} />
                    <span>Giấy Dó</span>
                  </button>
                </fieldset>
              </div>

              <div className="chr-pr-pref-row">
                <div className="chr-pr-pref-copy">
                  <h3 className="chr-t-card">Phong cách bản đồ cổ</h3>
                  <p className="chr-t-label">
                    {activeMapArtMeta
                      ? `${activeMapArtMeta.labelVi} — ${activeMapArtMeta.subtitleVi}`
                      : "Bích Họa Pha Hợp — phố khắc nét rõ kết hợp tiểu họa màu cổ & sương mực âm u."}
                  </p>
                </div>

                <fieldset
                  className="chr-pr-style-seg"
                  aria-label="Chọn phong cách bản đồ cổ 2D: Khắc Gỗ Cổ, Thủy Mặc Âm U hoặc Bích Họa Pha Hợp"
                >
                  <legend className="chr-sr-only">Phong cách bản đồ cổ</legend>
                  {ANTIQUE_MAP_ART_STYLES.map((styleOption) => (
                    <button
                      key={styleOption.id}
                      type="button"
                      className="chr-pr-theme-btn chr-t-label"
                      aria-pressed={mapArtStyle === styleOption.id}
                      onClick={() => onChangeMapArtStyle?.(styleOption.id)}
                    >
                      <span>{styleOption.shortLabelVi}</span>
                    </button>
                  ))}
                </fieldset>
              </div>

              <div className="chr-pr-pref-row">
                <div className="chr-pr-pref-copy">
                  <h3 className="chr-t-card">Giảm chuyển động (Thử nghiệm)</h3>
                  <p className="chr-t-label">
                    Chuyển khai ấn thành 1 chạm và khóa bản đồ góc nhìn phẳng 0°.
                  </p>
                </div>
                <button
                  type="button"
                  className="chr-pr-toggle-btn chr-t-label"
                  aria-pressed={reducedMotionPreview}
                  onClick={() => onToggleReducedMotion(!reducedMotionPreview)}
                >
                  {reducedMotionPreview ? "Đang bật" : "Đang tắt"}
                </button>
              </div>

              <button type="button" className="chr-pr-nav-row" onClick={onOpenPassport}>
                <span className="chr-pr-nav-icon" aria-hidden="true">
                  <PassportIcon size={18} />
                </span>
                <span className="chr-pr-nav-copy">
                  <strong className="chr-t-card">Sổ Hộ Chiếu 34 Tỉnh/Thành</strong>
                  <span className="chr-t-label chr-tabular">
                    {visited}/{total} tỉnh, thành đã sáng đèn
                  </span>
                </span>
                <span className="chr-pr-nav-arrow" aria-hidden="true">
                  →
                </span>
              </button>

              {onOpenArtifacts && (
                <button type="button" className="chr-pr-nav-row" onClick={onOpenArtifacts}>
                  <span className="chr-pr-nav-icon" aria-hidden="true">
                    <FlameIcon size={18} />
                  </span>
                  <span className="chr-pr-nav-copy">
                    <strong className="chr-t-card">Tủ Hiện Vật 3D Sưu Tầm</strong>
                    <span className="chr-t-label chr-tabular">
                      {notebook.unlockedArtifactsCount}/12 hiện vật văn hóa 3D đã mở khóa
                    </span>
                  </span>
                  <span className="chr-pr-nav-arrow" aria-hidden="true">
                    →
                  </span>
                </button>
              )}
            </article>

            <aside className="chr-pr-privacy-card" aria-label="Cam kết quyền riêng tư vị trí">
              <p className="chr-t-micro chr-cp-eyebrow">Quyền riêng tư</p>
              <p className="chr-t-body">
                Nghe Kể không lưu lịch sử di chuyển và không bao giờ hiển thị tọa độ gốc.
              </p>
            </aside>
          </div>

          <div className="chr-pr-col">
            <article className="chr-pr-card chr-pr-wallet-card">
              <div className="chr-pr-wallet-top">
                <div>
                  <p className="chr-cp-eyebrow chr-t-micro">Ví Đốm Lửa · Hoàn toàn miễn phí</p>
                  <div className="chr-pr-wallet-figure chr-tabular">
                    <FlameIcon size={22} className="chr-pr-wallet-flame" />
                    <strong>{wallet ? balance : "—"}</strong>
                    <span className="chr-t-label">/ {cap} Đốm Lửa</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="chr-pr-quest-cta chr-t-label"
                  onClick={onOpenQuests}
                >
                  Trạm Đốm Lửa →
                </button>
              </div>

              <div className="chr-pr-meter-track" aria-hidden="true">
                <span className="chr-pr-meter-fill" style={{ transform: `scaleX(${balanceRatio})` }} />
              </div>

              <p className="chr-pr-wallet-note chr-t-label">
                Mở từ xa bằng {BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa hoặc mở miễn phí tại chỗ.
              </p>
            </article>

            <article className="chr-pr-card chr-pr-ledger-card">
              <header className="chr-pr-ledger-head">
                <h2 className="chr-t-card">Sổ cái Đốm Lửa gần đây</h2>
                <span className="chr-t-micro chr-tabular">{ledger.length} mục</span>
              </header>

              {ledger.length === 0 ? (
                <p className="chr-pr-ledger-empty chr-t-body">
                  Chưa có biến động Đốm Lửa gần đây.
                </p>
              ) : (
                <ul className="chr-pr-ledger-list">
                  {ledger.slice(0, 10).map((tx) => {
                    const isCredit = tx.delta_amount >= 0;
                    return (
                      <li key={tx.id} className="chr-pr-ledger-row">
                        <div className="chr-pr-ledger-copy">
                          <strong className="chr-t-body">
                            {WALLET_TX_LABELS[tx.tx_type] ?? "Hoạt động Đốm Lửa"}
                          </strong>
                          <span className="chr-t-label chr-tabular">
                            {formatTxTimeVi(tx.created_at)}
                          </span>
                        </div>
                        <span className={`chr-pr-ledger-delta chr-tabular${isCredit ? " is-plus" : ""}`}>
                          {isCredit ? `+${tx.delta_amount}` : tx.delta_amount}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          </div>
        </div>

        {/* Sổ Tay Hành Trình Lữ Khách */}
        <section className="chr-pr-notebook chr-pr-card" aria-label="Sổ Tay Hành Trình Lữ Khách">
          <header className="chr-pr-notebook__head">
            <div>
              <p className="chr-cp-eyebrow chr-t-micro">Sổ Tay Hành Trình Lữ Khách</p>
              <h2 className="chr-t-title">Dấu Ấn &amp; Mốc Khám Phá ({notebook.travelerRankTitle})</h2>
            </div>
            <span className="chr-t-micro chr-tabular">
              {visited}/{total} tỉnh sáng đèn · {notebook.completedTrailsCount} tuyến hoàn tất
            </span>
          </header>

          <div className="chr-pr-notebook__stamps">
            {notebook.regionalStamps.map((stamp) => (
              <div key={stamp.region} className="chr-pr-stamp-chip">
                <span className="chr-t-micro">{stamp.label}</span>
                <strong className="chr-t-label chr-tabular">
                  {stamp.stampedCount}/{stamp.totalCount}
                </strong>
              </div>
            ))}
          </div>

          <div className="chr-pr-notebook__cols">
            <div>
              <h3 className="chr-t-card">Mốc hành trình</h3>
              <ul className="chr-pr-milestone-list">
                {notebook.milestones.map((m) => {
                  const ratio = Math.min(1, Math.max(0, m.current / Math.max(1, m.target)));
                  return (
                    <li key={m.id} className={`chr-pr-milestone${m.completed ? " is-done" : ""}`}>
                      <div className="chr-pr-milestone__top">
                        <strong className="chr-t-label">{m.title}</strong>
                        <span className="chr-t-micro chr-tabular">
                          {m.current}/{m.target}
                        </span>
                      </div>
                      <p className="chr-t-micro chr-pr-milestone__desc">{m.description}</p>
                      <div className="chr-pr-meter-track" aria-hidden="true">
                        <span className="chr-pr-meter-fill" style={{ transform: `scaleX(${ratio})` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="chr-pr-notebook__logs">
              <div>
                <h3 className="chr-t-card">Nhật ký manh mối ({notebook.unlockedClueLog.length})</h3>
                {notebook.unlockedClueLog.length === 0 ? (
                  <p className="chr-t-label chr-pr-milestone__desc">
                    Mở các chặng trên 5 Cung Đường Đèn Lồng để lưu manh mối hành trình tại đây.
                  </p>
                ) : (
                  <ul className="chr-pr-clue-list">
                    {notebook.unlockedClueLog.slice(0, 5).map((item) => (
                      <li key={`${item.trailId}-${item.order}`} className="chr-pr-clue-item">
                        <strong className="chr-t-micro">
                          {item.trailTitle} · Chặng {item.order}
                        </strong>
                        <span className="chr-t-label">{item.cluePrompt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="chr-t-card">Kho Bưu Thiếp Ký Ức ({notebook.postcardArchive.length})</h3>
                {notebook.postcardArchive.length === 0 ? (
                  <p className="chr-t-label chr-pr-milestone__desc">
                    Chưa có bưu thiếp 9:16 nào được in trong phiên này.
                  </p>
                ) : (
                  <ul className="chr-pr-clue-list">
                    {notebook.postcardArchive.slice(0, 4).map((card) => (
                      <li key={card.id} className="chr-pr-clue-item">
                        <strong className="chr-t-micro">
                          {card.provinceName} · {card.title}
                        </strong>
                        <span className="chr-t-label">“{card.quote}”</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        <footer className="chr-pr-version-footer">
          <button
            type="button"
            className="chr-pr-version-btn chr-t-micro"
            onClick={() => setVersionTapCount((c) => c + 1)}
          >
            Nghe Kể · Phiên bản 1.0 (Phase 1A)
          </button>
          {versionTapCount >= 5 && (
            <p className="chr-pr-debug-note chr-t-micro chr-tabular">
              Chẩn đoán kỹ thuật đã mở · Hộ chiếu đồng bộ {visited}/{total} tỉnh
            </p>
          )}
        </footer>
      </div>
    </section>
  );
}
