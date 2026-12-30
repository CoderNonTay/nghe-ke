"use client";

import { BUSINESS_RULES, type ViolationCode } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useState } from "react";
import {
  type AdminModerationQueueItem,
  type AdminModerationQueueSummary,
  fetchLiveAdminModerationJobDetail,
  fetchLiveAdminModerationQueue,
  isValidAdjustedFuzzyRadius,
  minimumSafeFuzzyRadiusM,
  submitLiveAdminDecision,
  suggestViolationCode,
  VIOLATION_CODE_OPTIONS,
} from "../lib/admin-moderation";
import { ModerationFlagsPanel } from "./ModerationFlagsPanel";

const panelStyle: React.CSSProperties = {
  background: "var(--surface-card)",
  border: "1px solid var(--border-warm)",
  borderRadius: 12,
  padding: 16,
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const actionBtn = (bg: string): React.CSSProperties => ({
  border: "none",
  borderRadius: 8,
  minHeight: 44,
  padding: "10px 16px",
  background: bg,
  color: "#fff",
  fontWeight: 600,
  fontSize: 14,
  cursor: "pointer",
});

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
}

export function AdminModerationWorkbench({
  initialItems,
  apiBaseUrl,
  isProductionUnconfigured = false,
}: {
  initialItems: AdminModerationQueueItem[];
  apiBaseUrl: string | null;
  isProductionUnconfigured?: boolean;
}) {
  const isDemoMode = !apiBaseUrl && !isProductionUnconfigured;
  const [summaries, setSummaries] = useState<AdminModerationQueueSummary[]>(initialItems);
  const [detailsById, setDetailsById] = useState<Record<string, AdminModerationQueueItem>>(() => {
    const initialMap: Record<string, AdminModerationQueueItem> = {};
    for (const item of initialItems) {
      initialMap[item.jobId] = item;
    }
    return initialMap;
  });
  // Ở chế độ live, không tự động chọn bài đầu tiên để tránh gọi `/jobs/:id` trước khi Admin bấm chọn (TECH-P0-15).
  const [selectedId, setSelectedId] = useState<string>(
    isDemoMode ? (initialItems[0]?.jobId ?? "") : "",
  );
  const [radiusOverride, setRadiusOverride] = useState<number | null>(null);
  const [reasonCode, setReasonCode] = useState<ViolationCode | "">(() =>
    isDemoMode ? suggestViolationCode(initialItems[0]) : "",
  );
  const [note, setNote] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loadingLive, setLoadingLive] = useState(!isDemoMode && !isProductionUnconfigured);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tải CHỈ danh sách tóm tắt (`GET /queue`) — đúng 1 request duy nhất khi mở `/admin/queue`.
  useEffect(() => {
    if (!apiBaseUrl || isProductionUnconfigured) return;
    const controller = new AbortController();
    setLoadingLive(true);
    fetchLiveAdminModerationQueue(apiBaseUrl, { signal: controller.signal })
      .then((liveSummaries) => {
        if (controller.signal.aborted) return;
        setSummaries(liveSummaries);
        setDetailsById({});
        setSelectedId("");
        setStatusMsg(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setSummaries([]);
        setDetailsById({});
        setSelectedId("");
        setStatusMsg(err instanceof Error ? err.message : "Không kết nối được API quản trị.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLive(false);
      });
    return () => {
      controller.abort();
    };
  }, [apiBaseUrl, isProductionUnconfigured]);

  // Chỉ tải chi tiết 1 bài duy nhất (`GET /jobs/:selectedId`) khi Admin bấm chọn, hủy request cũ bằng AbortController.
  const cachedDetail = selectedId ? (detailsById[selectedId] ?? null) : null;

  useEffect(() => {
    if (!apiBaseUrl || isProductionUnconfigured || !selectedId || cachedDetail) {
      setLoadingDetail(false);
      return;
    }
    const controller = new AbortController();
    setLoadingDetail(true);
    setDetailError(null);
    fetchLiveAdminModerationJobDetail(apiBaseUrl, selectedId, { signal: controller.signal })
      .then((detail) => {
        if (controller.signal.aborted) return;
        setDetailsById((prev) => ({ ...prev, [detail.jobId]: detail }));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setDetailError(
          err instanceof Error ? err.message : "Không tải được chi tiết câu chuyện từ API.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetail(false);
      });
    return () => {
      controller.abort();
    };
  }, [apiBaseUrl, isProductionUnconfigured, selectedId, cachedDetail]);

  // Tự gợi ý mã vi phạm đầu tiên từ Tầng 1 hoặc AI khi mở chi tiết 1 bài mới.
  useEffect(() => {
    setReasonCode(suggestViolationCode(cachedDetail));
  }, [cachedDetail]);

  if (isProductionUnconfigured) {
    return (
      <section
        role="alert"
        aria-label="Lỗi cấu hình hàng duyệt trên production"
        style={{
          background: "var(--surface-danger)",
          border: "1px solid var(--lacquer-red)",
          borderRadius: 12,
          padding: "18px 20px",
          color: "var(--lacquer-red-text)",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <strong>Không tải được hàng duyệt truyện từ API.</strong>
        <p style={{ margin: 0, fontSize: 14 }}>
          Thiếu cấu hình <code>API_INTERNAL_BASE_URL</code> trên môi trường production. Hệ thống từ
          chối hiển thị bài mẫu để đảm bảo an toàn kiểm duyệt.
        </p>
        <div>
          <a href="/admin/login" style={{ color: "var(--lacquer-red-text)", fontWeight: 700 }}>
            Kiểm tra phiên quản trị →
          </a>
        </div>
      </section>
    );
  }

  if (loadingLive) {
    return (
      <div style={panelStyle}>
        <p style={{ margin: 0 }}>Đang tải hàng duyệt từ API quản trị…</p>
      </div>
    );
  }

  if (summaries.length === 0) {
    return (
      <div style={panelStyle}>
        <h2 style={{ margin: 0 }}>Hàng duyệt đang trống</h2>
        <p style={{ margin: 0, color: "var(--text-muted)" }}>
          {statusMsg ?? "Tất cả truyện chờ kiểm duyệt đã được xử lý xong."}
        </p>
        {statusMsg && apiBaseUrl ? (
          <div>
            <a href="/admin/login" style={{ color: "var(--lacquer-red-text)", fontWeight: 700 }}>
              Đăng nhập / xác thực lại 2FA quản trị →
            </a>
          </div>
        ) : null}
      </div>
    );
  }

  const selected = cachedDetail;
  const minRadius = selected
    ? minimumSafeFuzzyRadiusM(selected.displayLocation.appliedOffsetM)
    : BUSINESS_RULES.FUZZY_RADIUS_MIN_M;
  const currentRadius = selected
    ? Math.max(minRadius, radiusOverride ?? selected.displayLocation.unlockRadiusM)
    : BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M;

  const handleDecision = async (verdict: "APPROVE" | "REVISE" | "REJECT") => {
    if (!selected) return;
    if ((verdict === "REVISE" || verdict === "REJECT") && !reasonCode) {
      setStatusMsg(
        "Bắt buộc chọn mã lý do chuẩn (P1..Q5) khi trả về sửa hoặc từ chối truyện.",
      );
      return;
    }
    const disagreesAi = selected.aiVerdict !== verdict;
    if ((disagreesAi || verdict !== "APPROVE") && !note.trim()) {
      setStatusMsg(
        "Cần ghi rõ lý do khi trả về, từ chối hoặc quyết định khác gợi ý AI (dữ liệu huấn luyện).",
      );
      return;
    }

    if (
      selected.locationType === "FUZZY_ZONE" &&
      !isValidAdjustedFuzzyRadius(currentRadius, selected.displayLocation.appliedOffsetM)
    ) {
      setStatusMsg(
        `Bán kính vùng mờ phải từ ${minRadius} m đến ${BUSINESS_RULES.FUZZY_RADIUS_MAX_M} m (độ lệch ${selected.displayLocation.appliedOffsetM} m + biên an toàn ${BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M} m).`,
      );
      return;
    }

    const label =
      verdict === "APPROVE" ? "Duyệt xuất bản" : verdict === "REVISE" ? "Trả về sửa" : "Từ chối";
    if (apiBaseUrl) {
      setSubmitting(true);
      try {
        const res = await submitLiveAdminDecision(apiBaseUrl, {
          jobId: selected.jobId,
          verdict,
          reasonCode: verdict === "APPROVE" ? undefined : reasonCode || undefined,
          note,
          adjustedRadiusM: selected.locationType === "FUZZY_ZONE" ? currentRadius : undefined,
          appliedOffsetM:
            selected.locationType === "FUZZY_ZONE"
              ? selected.displayLocation.appliedOffsetM
              : undefined,
        });
        setStatusMsg(`Đã lưu quyết định "${label}" → trạng thái truyện: ${res.story_status}.`);
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : "Gửi quyết định tới API thất bại.");
        setSubmitting(false);
        return;
      }
      setSubmitting(false);
    } else {
      setStatusMsg(
        `[Chế độ bài mẫu] Đã ghi nhận "${label}"${verdict !== "APPROVE" && reasonCode ? ` (${reasonCode})` : ""} cho bài "${selected.title}" (bán kính ${currentRadius} m).`,
      );
    }

    const remaining = summaries.filter((it) => it.jobId !== selected.jobId);
    setSummaries(remaining);
    setDetailsById((prev) => {
      const next = { ...prev };
      delete next[selected.jobId];
      return next;
    });
    // Ở chế độ live, không tự tải tọa độ bài kế tiếp trước khi Admin bấm chọn.
    const nextSelectedId = isDemoMode ? (remaining[0]?.jobId ?? "") : "";
    setSelectedId(nextSelectedId);
    setRadiusOverride(null);
    setReasonCode("");
    setNote("");
    setDetailError(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {isDemoMode && (
        <div
          role="status"
          style={{
            background: "var(--surface-warn)",
            border: "1px solid var(--accent-amber-accessible)",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 13,
          }}
        >
          <strong>Chế độ bài mẫu (TD-22):</strong> Chưa cấu hình <code>API_INTERNAL_BASE_URL</code>{" "}
          / <code>NEXT_PUBLIC_API_BASE_URL</code>, đang hiển thị 3 bài mẫu chạy trực tiếp qua{" "}
          <code>checkTier1HardRules</code> và <code>detectSensitiveTopics</code> của{" "}
          <code>@nghe-ke/shared</code>.
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          style={{
            background: "var(--surface-subtle)",
            border: "1px solid var(--border-warm)",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 14,
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Thanh chọn bài trong hàng đợi (chỉ tải chi tiết 1 bài khi Admin bấm) */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {summaries.map((item) => {
          const active = item.jobId === selectedId;
          const flagCount =
            item.tierFlags.tier1Issues.length +
            item.tierFlags.sensitiveTopics.length +
            item.tierFlags.calibrationFlags.length;
          return (
            <button
              key={item.jobId}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setSelectedId(item.jobId);
                setRadiusOverride(null);
                setNote("");
                setDetailError(null);
                setStatusMsg(null);
              }}
              style={{
                minHeight: 48,
                padding: "8px 12px",
                borderRadius: 8,
                border: active
                  ? "2px solid var(--accent-amber-accessible)"
                  : "1px solid var(--border-warm)",
                background: active ? "var(--surface-subtle)" : "var(--surface-card)",
                cursor: "pointer",
                textAlign: "left",
                fontSize: 13,
              }}
            >
              <strong>{item.title.slice(0, 36)}</strong>
              <div style={{ color: "var(--text-muted)", fontSize: 12 }}>
                {item.provinceName} · {flagCount} cờ · AI: {item.aiVerdict ?? "Chờ"}
              </div>
            </button>
          );
        })}
      </div>

      {!selectedId ? (
        <section style={panelStyle} aria-label="Chọn bài để mở chi tiết">
          <h2 style={{ margin: 0, fontSize: 18 }}>Chọn một câu chuyện để xem chi tiết</h2>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
            Để bảo vệ tọa độ gốc và nhật ký kiểm toán (<code>admin_audit_logs</code>), chi tiết bài
            viết chỉ được nạp khi bạn chọn từng câu chuyện cụ thể trong danh sách phía trên.
          </p>
        </section>
      ) : loadingDetail ? (
        <section style={panelStyle} aria-busy="true">
          <p style={{ margin: 0 }}>Đang tải chi tiết câu chuyện được chọn…</p>
        </section>
      ) : detailError || !selected ? (
        <section
          role="alert"
          style={{
            ...panelStyle,
            background: "var(--surface-danger)",
            borderColor: "var(--lacquer-red)",
            color: "var(--lacquer-red-text)",
          }}
        >
          <strong>Không tải được chi tiết câu chuyện.</strong>
          <p style={{ margin: 0, fontSize: 14 }}>
            {detailError ?? "Vui lòng chọn lại câu chuyện hoặc kiểm tra phiên quản trị."}
          </p>
        </section>
      ) : (
        /* Bố cục 3 cột chuẩn docs/15 S4-06 (tự thu về 1 cột trên màn hình dọc) */
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            gap: 16,
            alignItems: "start",
          }}
        >
          {/* Cột 1: Nội dung toàn văn & siêu dữ liệu */}
          <article style={panelStyle}>
            <div>
              <span
                style={{ fontSize: 12, color: "var(--accent-amber-accessible)", fontWeight: 700 }}
              >
                {selected.category} · {selected.originDeclaration} · {selected.locationType}
              </span>
              <h2 style={{ margin: "6px 0 4px", fontSize: 21 }}>{selected.title}</h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                {selected.wardDisplayName}, {selected.provinceName} — {selected.placeLabel} (
                {selected.wordCount} từ)
              </p>
            </div>
            <p style={{ margin: 0, fontSize: 13 }}>
              <strong>Nguồn tham khảo:</strong> {selected.sourceNote ?? "(trống)"}
            </p>
            <div
              style={{
                background: "var(--bg-giay-do)",
                borderRadius: 8,
                padding: 14,
                whiteSpace: "pre-wrap",
                fontFamily: '"Lora", Georgia, serif',
                fontSize: 15,
              }}
            >
              {selected.fullBodyContent}
            </div>
          </article>

          {/* Cột 2: Vị trí gốc vs vùng mờ & chỉnh bán kính */}
          <section style={panelStyle} aria-label="Tọa độ gốc và vùng mờ">
            <h3 style={{ margin: 0, fontSize: 17 }}>Tọa độ gốc &amp; Vùng mờ (chỉ Admin thấy)</h3>
            <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
              <div>
                <strong>Điểm tác giả chấm (chấm đỏ — tuyệt mật):</strong>{" "}
                {selected.rawLocation ? (
                  <code>
                    {selected.rawLocation.lat.toFixed(5)}, {selected.rawLocation.lng.toFixed(5)}
                  </code>
                ) : (
                  <span>Đã ẩn (việc kiểm duyệt đã đóng)</span>
                )}
              </div>
              <div>
                <strong>Tâm hiển thị công khai:</strong>{" "}
                <code>
                  {selected.displayLocation.lat.toFixed(5)},{" "}
                  {selected.displayLocation.lng.toFixed(5)}
                </code>
              </div>
              <div>
                <strong>Độ lệch làm mờ:</strong> {selected.displayLocation.appliedOffsetM} m ·{" "}
                <strong>Bán kính mở khóa:</strong> {currentRadius} m (tối thiểu an toàn {minRadius}{" "}
                m)
              </div>
            </div>

            {selected.locationType === "FUZZY_ZONE" && (
              <label style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                <span>
                  Chỉnh bán kính vùng mờ ({minRadius} m – {BUSINESS_RULES.FUZZY_RADIUS_MAX_M} m,
                  offset + {BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M} m):{" "}
                  <strong>{currentRadius} m</strong>
                </span>
                <input
                  type="range"
                  min={minRadius}
                  max={BUSINESS_RULES.FUZZY_RADIUS_MAX_M}
                  step={10}
                  value={currentRadius}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setRadiusOverride(Math.max(minRadius, nextVal));
                  }}
                />
              </label>
            )}

            <div style={{ borderTop: "1px solid var(--border-warm)", paddingTop: 10 }}>
              <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>
                Điểm AI ({selected.aiModel ?? "chưa chấm"})
              </h4>
              {selected.aiScores ? (
                <dl
                  style={{
                    margin: 0,
                    display: "grid",
                    gridTemplateColumns: "1fr auto",
                    rowGap: 6,
                    fontSize: 13,
                  }}
                >
                  <dt>An toàn &amp; pháp lý</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    {selected.aiScores.safety_legal_score}/100
                  </dd>
                  <dt>Rủi ro riêng tư / bôi nhọ</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    {selected.aiScores.privacy_defamation_risk}
                  </dd>
                  <dt>Bám sát địa phương</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    {selected.aiScores.local_grounding_score}/100
                  </dd>
                  <dt>Nguy cơ rác AI</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    {selected.aiScores.ai_slop_fabrication_probability}/100
                  </dd>
                  <dt>Mã AI phát hiện</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    {selected.aiScores.detected_issues.join(", ") || "Không"}
                  </dd>
                  <dt>Gợi ý AI / Hệ thống</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    {selected.aiVerdict} / {selected.systemDecision}
                  </dd>
                </dl>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                  Đang chờ worker chấm điểm.
                </p>
              )}
            </div>
          </section>

          {/* Cột 3: Cờ Tầng 1, Tầng 1b (hintVi) & Pha 2B + Thao tác quyết định */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <ModerationFlagsPanel
              tier1Issues={selected.tierFlags.tier1Issues}
              sensitiveTopics={selected.tierFlags.sensitiveTopics}
              calibrationFlags={selected.tierFlags.calibrationFlags}
              behaviorFlags={selected.tierFlags.behaviorFlags}
              maxSimilarity={selected.maxSimilarity}
            />

            <section style={panelStyle} aria-label="Quyết định của quản trị viên">
              <h3 style={{ margin: 0, fontSize: 17 }}>Quyết định duyệt tay</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label htmlFor="admin-reason-code" style={{ fontSize: 13, fontWeight: 600 }}>
                  Mã lý do chuẩn (P1..Q5 — bắt buộc khi Trả về sửa hoặc Từ chối)
                </label>
                <select
                  id="admin-reason-code"
                  name="reasonCode"
                  value={reasonCode}
                  onChange={(e) => setReasonCode(e.target.value as ViolationCode | "")}
                  style={{
                    width: "100%",
                    minHeight: 44,
                    borderRadius: 8,
                    border: "1px solid var(--border-warm)",
                    padding: "8px 10px",
                    background: "var(--bg-giay-do)",
                    color: "var(--text-ink)",
                    fontFamily: "inherit",
                    fontSize: 13,
                  }}
                >
                  <option value="">— Chọn mã vi phạm chuẩn (nếu Trả về / Từ chối) —</option>
                  {VIOLATION_CODE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.labelVi}
                    </option>
                  ))}
                </select>
              </div>
              <label style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                <span>
                  Lý do / lời nhắn gửi tác giả (bắt buộc khi Trả về, Từ chối hoặc khác AI)
                </span>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi lịch sự những chỗ cần chỉnh sửa hoặc lý do khác với gợi ý AI..."
                  style={{
                    width: "100%",
                    borderRadius: 8,
                    border: "1px solid var(--border-warm)",
                    padding: 8,
                    background: "var(--bg-giay-do)",
                    fontFamily: "inherit",
                    fontSize: 13,
                  }}
                />
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  disabled={submitting}
                  style={actionBtn("var(--accent-jade)")}
                  onClick={() => void handleDecision("APPROVE")}
                >
                  Duyệt xuất bản
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  style={actionBtn("var(--accent-amber-accessible)")}
                  onClick={() => void handleDecision("REVISE")}
                >
                  Trả về sửa
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  style={actionBtn("var(--lacquer-red)")}
                  onClick={() => void handleDecision("REJECT")}
                >
                  Từ chối
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
