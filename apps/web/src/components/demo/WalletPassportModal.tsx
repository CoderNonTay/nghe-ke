"use client";

import type {
  DailyQuestsResponse,
  PassportResponse,
  WalletBalance,
  WalletLedgerEntry,
} from "@nghe-ke/shared";
import { BUSINESS_RULES, VIETNAM_PROVINCES } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { WALLET_TX_LABELS } from "./demo-data";
import { CheckSealIcon, CloseIcon, FlameIcon, PassportIcon } from "./DemoIcons";

export type AccountModalTab = "passport" | "wallet" | "quests";

interface WalletPassportModalProps {
  open: boolean;
  activeTab: AccountModalTab;
  onChangeTab: (tab: AccountModalTab) => void;
  onClose: () => void;
  passport: PassportResponse | null;
  wallet: WalletBalance | null;
  ledger: readonly WalletLedgerEntry[];
  questsData: DailyQuestsResponse | null;
  loading: boolean;
  claimingQuestCode: string | null;
  onClaimQuest: (questCode: string) => void;
  onSelectProvince: (provinceCode: string) => void;
  onRefresh: () => void;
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

export function WalletPassportModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  passport,
  wallet,
  ledger,
  questsData,
  loading,
  claimingQuestCode,
  onClaimQuest,
  onSelectProvince,
  onRefresh,
}: WalletPassportModalProps) {
  if (!open) return null;

  const provinces =
    passport?.provinces ??
    VIETNAM_PROVINCES.map((p) => ({
      province_code: p.code,
      name: p.name,
      stamped: false,
      count: 0,
      first_stamped_at: null,
    }));

  const visitedCount = passport?.visited ?? 0;
  const totalProvinces = passport?.total ?? VIETNAM_PROVINCES.length;
  const progressPct = Math.round((visitedCount / Math.max(totalProvinces, 1)) * 100);

  // Chỉ giữ các nhiệm vụ thuần Phase 1A (không hiển thị quảng cáo thưởng)
  const visibleQuests = (questsData?.quests ?? []).filter((q) => q.code !== "REWARDED_AD");

  return (
    <div
      className="nk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ví Đốm Lửa và Hộ chiếu 34 Tỉnh/Thành"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="nk-modal-sheet nk-modal-wide">
        <div className="nk-sheet-grabber" aria-hidden="true" />
        <header className="nk-modal-header has-tabs">
          <div className="nk-segmented-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "wallet"}
              className={`nk-seg-tab${activeTab === "wallet" ? " is-active" : ""}`}
              onClick={() => onChangeTab("wallet")}
            >
              <FlameIcon size={15} />
              Ví Đốm Lửa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "passport"}
              className={`nk-seg-tab${activeTab === "passport" ? " is-active" : ""}`}
              onClick={() => onChangeTab("passport")}
            >
              <PassportIcon size={15} />
              Hộ chiếu {totalProvinces} tỉnh
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "quests"}
              className={`nk-seg-tab${activeTab === "quests" ? " is-active" : ""}`}
              onClick={() => onChangeTab("quests")}
            >
              Nhiệm vụ ngày
            </button>
          </div>

          <div className="nk-modal-header-actions">
            <button
              type="button"
              className="nk-link-inline-btn"
              onClick={onRefresh}
              disabled={loading}
            >
              {loading ? "Đang cập nhật…" : "Làm mới"}
            </button>
            <button
              type="button"
              className="nk-circle-icon-btn"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
            >
              <CloseIcon size={17} />
            </button>
          </div>
        </header>

        <div className="nk-modal-body">
          {activeTab === "wallet" && (
            <div className="nk-wallet-view">
              <div className="nk-summary-strip">
                <div>
                  <h2>Ví Đốm Lửa</h2>
                  <p>
                    Đốm Lửa hoàn toàn miễn phí — tích tối đa{" "}
                    {wallet?.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP} Đốm Lửa qua hành
                    trình khám phá để mở chuyện từ xa ({BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm
                    Lửa/truyện).
                  </p>
                </div>
                <div className="nk-balance-figure nk-tabular">
                  <FlameIcon size={20} />
                  <strong>{wallet?.dom_lua_balance ?? "—"}</strong>
                  <span>/ {wallet?.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP}</span>
                </div>
              </div>

              <h3 className="nk-section-subhead">Lịch sử gần đây</h3>
              {ledger.length === 0 ? (
                <p className="nk-empty-note">Chưa có giao dịch Đốm Lửa nào gần đây.</p>
              ) : (
                <ul className="nk-ledger-list">
                  {ledger.map((tx) => {
                    const isCredit = tx.delta_amount >= 0;
                    return (
                      <li key={tx.id} className="nk-ledger-row">
                        <div className="nk-ledger-info">
                          <strong>{WALLET_TX_LABELS[tx.tx_type] ?? "Hoạt động Đốm Lửa"}</strong>
                          <span className="nk-tabular">{formatTxTimeVi(tx.created_at)}</span>
                        </div>
                        <div className="nk-ledger-nums nk-tabular">
                          <span className={`nk-ledger-delta ${isCredit ? "is-plus" : "is-minus"}`}>
                            {isCredit ? `+${tx.delta_amount}` : tx.delta_amount} Đốm Lửa
                          </span>
                          <span className="nk-ledger-after">Còn {tx.balance_after}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {activeTab === "passport" && (
            <div className="nk-passport-view">
              <div className="nk-summary-strip">
                <div>
                  <h2>Hộ chiếu {totalProvinces} Tỉnh/Thành Việt Nam</h2>
                  <p>
                    Mở khóa miễn phí khi đặt chân tới địa điểm sẽ đóng một dấu mộc kỷ niệm vào sổ
                    hành trình của bạn. Chạm vào bất kỳ tỉnh nào để xem truyện tại đó.
                  </p>
                </div>
                <div className="nk-balance-figure nk-tabular">
                  <strong>
                    {visitedCount}/{totalProvinces}
                  </strong>
                  <span>vùng đất đã đặt chân</span>
                </div>
              </div>

              <div className="nk-progress-track" aria-hidden="true">
                <div
                  className="nk-progress-fill"
                  style={{ transform: `scaleX(${Math.min(100, Math.max(0, progressPct)) / 100})` }}
                />
              </div>

              <div className="nk-passport-grid">
                {provinces.map((p) => (
                  <button
                    key={p.province_code}
                    type="button"
                    className={`nk-stamp-tile${p.stamped ? " is-stamped" : ""}`}
                    onClick={() => {
                      onSelectProvince(p.province_code);
                      onClose();
                    }}
                  >
                    <div className="nk-stamp-top">
                      <strong className="nk-stamp-name">{p.name}</strong>
                      {p.stamped && (
                        <span className="nk-stamp-seal" title="Đã đóng dấu thực địa">
                          <CheckSealIcon size={15} />
                        </span>
                      )}
                    </div>
                    <span className="nk-stamp-foot nk-tabular">
                      {p.stamped
                        ? `${p.count} truyện · ${formatDateVi(p.first_stamped_at)}`
                        : "Chưa đặt chân"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === "quests" && (
            <div className="nk-quests-view">
              <div className="nk-summary-strip">
                <div>
                  <h2>Trạm Đốm Lửa hằng ngày</h2>
                  <p>
                    Hoàn thành hoạt động mỗi ngày để tích thêm Đốm Lửa miễn phí, giữ chuỗi{" "}
                    {questsData?.streak.target_streak ?? BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS}{" "}
                    ngày nhận thêm +{BUSINESS_RULES.QUEST_STREAK_7_REWARD} Đốm Lửa.
                  </p>
                </div>
                <div className="nk-balance-figure nk-tabular">
                  <strong>
                    {questsData?.streak.current_streak ?? 0}/
                    {questsData?.streak.target_streak ?? BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS}
                  </strong>
                  <span>ngày liên tiếp</span>
                </div>
              </div>

              {visibleQuests.length === 0 ? (
                <p className="nk-empty-note">Danh sách nhiệm vụ hôm nay đang được tải.</p>
              ) : (
                <ul className="nk-quest-list">
                  {visibleQuests.map((q) => {
                    const isBusy = claimingQuestCode === q.code;
                    return (
                      <li key={q.code} className="nk-quest-row">
                        <div className="nk-quest-info">
                          <strong>{q.title}</strong>
                          <span className="nk-quest-sub nk-tabular">
                            +{q.reward_dom_lua} Đốm Lửa · Đã nhận {q.claimed_today}/{q.daily_limit}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`nk-quest-claim-btn${q.completed ? " is-done" : ""}`}
                          disabled={!q.eligible || q.completed || isBusy}
                          onClick={() => onClaimQuest(q.code)}
                        >
                          {q.completed
                            ? "Đã nhận"
                            : isBusy
                              ? "Đang nhận…"
                              : q.eligible
                                ? `Nhận +${q.reward_dom_lua}`
                                : "Chưa hoàn thành"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
