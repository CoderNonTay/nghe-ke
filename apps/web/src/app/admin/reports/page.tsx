import { BUSINESS_RULES } from "@nghe-ke/shared";
import type { Metadata } from "next";
import { cookies } from "next/headers";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  ADMIN_TOTP_COOKIE,
  type AdminReportReasonCode,
  buildAdminAuthHeaders,
  computeReportSla,
  fetchAdminReports,
  REPORT_REASON_LABELS,
  sortAdminReportsByPriority,
} from "../../../lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hàng báo cáo cộng đồng & SLA 24 giờ — Quản trị Nghe Kể",
  robots: { index: false, follow: false },
};

function isUrgentReason(code: AdminReportReasonCode): boolean {
  return code === "ABOUT_ME_OR_MY_PLACE" || code === "ILLEGAL";
}

function statusLabel(status: "OPEN" | "RESOLVED_ACTIONED" | "RESOLVED_DISMISSED"): string {
  if (status === "OPEN") return "Đang mở";
  if (status === "RESOLVED_ACTIONED") return "Đã xử lý (có biện pháp)";
  return "Đã đóng (bác báo cáo)";
}

async function readAdminHeaders(): Promise<Record<string, string>> {
  try {
    const cookieStore = await cookies();
    return buildAdminAuthHeaders({
      token: cookieStore.get(ADMIN_TOKEN_COOKIE)?.value,
      session: cookieStore.get(ADMIN_SESSION_COOKIE)?.value,
      totp: cookieStore.get(ADMIN_TOTP_COOKIE)?.value,
    });
  } catch {
    return {};
  }
}

export default async function AdminReportsPage() {
  const adminHeaders = await readAdminHeaders();
  const { items: rawItems, isSample, error } = await fetchAdminReports({ headers: adminHeaders });
  const items = sortAdminReportsByPriority(rawItems);
  const nowMs = Date.now();

  const openCount = items.filter((item) => item.status === "OPEN").length;
  const urgentOpenCount = items.filter(
    (item) => item.status === "OPEN" && isUrgentReason(item.reasonCode),
  ).length;
  const overdueCount = items.filter(
    (item) =>
      item.status === "OPEN" && computeReportSla(item.createdAt, nowMs, item.slaDeadlineAt).isOverdue,
  ).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <nav
        aria-label="Điều hướng phân hệ quản trị"
        style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 14 }}
      >
        <a href="/admin/queue">Hàng duyệt truyện</a>
        <span style={{ color: "var(--text-muted)" }}>·</span>
        <strong>Hàng báo cáo khẩn (SLA {BUSINESS_RULES.MODERATION_SLA_HOURS}h)</strong>
        <span style={{ color: "var(--text-muted)" }}>·</span>
        <a href="/admin/metrics">Bảng chỉ số</a>
      </nav>

      <header>
        <h1 style={{ margin: "0 0 6px", fontSize: 28 }}>Hàng báo cáo cộng đồng &amp; SLA 24 giờ</h1>
        <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
          Tự động xếp ưu tiên tuyệt đối nhóm <code>ABOUT_ME_OR_MY_PLACE</code> và{" "}
          <code>ILLEGAL</code> lên đầu hàng cùng đồng hồ đếm ngược SLA{" "}
          {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ. Mọi quyết định xử lý ghi nhật ký{" "}
          <code>admin_audit_logs</code>.
        </p>
      </header>

      {isSample ? (
        <div
          role="status"
          style={{
            background: "#fef3c7",
            border: "1px solid #d97706",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 13,
          }}
        >
          <strong>Chế độ dữ liệu mẫu:</strong> Chưa cấu hình <code>API_INTERNAL_BASE_URL</code> /{" "}
          <code>NEXT_PUBLIC_API_BASE_URL</code>, đang hiển thị hàng báo cáo minh họa thứ tự ưu tiên
          và đồng hồ SLA {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ.
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          style={{
            background: "#fee2e2",
            border: "1px solid var(--lacquer-red)",
            borderRadius: 10,
            padding: "12px 14px",
            fontSize: 13,
            color: "var(--lacquer-red)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 10,
            alignItems: "center",
          }}
        >
          <span>{error}</span>
          <a href="/admin/login" style={{ color: "var(--lacquer-red)", fontWeight: 700 }}>
            Đăng nhập lại phiên quản trị →
          </a>
        </div>
      ) : null}

      <section
        aria-label="Tổng quan hàng báo cáo"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
        }}
      >
        <div
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 12,
            padding: 16,
          }}
        >
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Báo cáo đang mở</div>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{openCount}</div>
        </div>
        <div
          style={{
            background: urgentOpenCount > 0 ? "#fef2f2" : "var(--surface-card)",
            border:
              urgentOpenCount > 0
                ? "1px solid var(--lacquer-red)"
                : "1px solid var(--border-warm)",
            borderRadius: 12,
            padding: 16,
          }}
        >
          <div style={{ fontSize: 12, color: "var(--lacquer-red)", fontWeight: 700 }}>
            Ưu tiên khẩn (ABOUT_ME / ILLEGAL)
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, color: "var(--lacquer-red)" }}>
            {urgentOpenCount}
          </div>
        </div>
        <div
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 12,
            padding: 16,
          }}
        >
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Quá hạn SLA {BUSINESS_RULES.MODERATION_SLA_HOURS}h
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: overdueCount > 0 ? "var(--lacquer-red)" : "var(--accent-jade)",
            }}
          >
            {overdueCount}
          </div>
        </div>
        <div
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 12,
            padding: 16,
          }}
        >
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Giới hạn chống lạm dụng</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>
            Tối đa {BUSINESS_RULES.URGENT_REPORTS_PER_DAY} báo cáo khẩn/ngày · Thu hồi tự ẩn sau{" "}
            {BUSINESS_RULES.URGENT_REPORT_DISMISSALS_TO_REVOKE} lần bị bác
          </div>
        </div>
      </section>

      <section
        aria-label="Danh sách báo cáo xếp theo mức ưu tiên"
        style={{
          background: "var(--surface-card)",
          border: "1px solid var(--border-warm)",
          borderRadius: 12,
          overflowX: "auto",
        }}
      >
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-warm)", textAlign: "left" }}>
              <th style={{ padding: "12px 14px" }}>Ưu tiên &amp; Mã lý do</th>
              <th style={{ padding: "12px 14px" }}>Đối tượng bị báo cáo</th>
              <th style={{ padding: "12px 14px" }}>Ghi chú phản ánh</th>
              <th style={{ padding: "12px 14px" }}>
                Đồng hồ SLA {BUSINESS_RULES.MODERATION_SLA_HOURS}h
              </th>
              <th style={{ padding: "12px 14px" }}>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 20, color: "var(--text-muted)" }}>
                  {error
                    ? "Không tải được dữ liệu hàng báo cáo từ API."
                    : "Hiện không có báo cáo nào trong hàng đợi."}
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const sla = computeReportSla(item.createdAt, nowMs, item.slaDeadlineAt);
                const urgent = isUrgentReason(item.reasonCode);
                return (
                  <tr
                    key={item.id}
                    data-reason-code={item.reasonCode}
                    style={{
                      borderBottom: "1px solid var(--border-warm)",
                      background:
                        item.status === "OPEN" && item.reasonCode === "ABOUT_ME_OR_MY_PLACE"
                          ? "#fef2f2"
                          : item.status === "OPEN" && item.reasonCode === "ILLEGAL"
                            ? "#fffbeb"
                            : "transparent",
                    }}
                  >
                    <td style={{ padding: "12px 14px", verticalAlign: "top" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "2px 6px",
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 700,
                              background: "#f3f4f6",
                              color: "var(--text-ink)",
                            }}
                          >
                            P{item.priority}
                          </span>
                          <span
                            style={{
                              display: "inline-block",
                              width: "fit-content",
                              padding: "2px 8px",
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 700,
                              background: urgent ? "#fee2e2" : "#efe6d0",
                              color: urgent
                                ? "var(--lacquer-red)"
                                : "var(--accent-amber-accessible)",
                            }}
                          >
                            {item.reasonCode}
                          </span>
                        </div>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          {REPORT_REASON_LABELS[item.reasonCode]}
                        </span>
                        {item.autoHidden ? (
                          <span
                            style={{
                              display: "inline-block",
                              width: "fit-content",
                              padding: "2px 6px",
                              borderRadius: 4,
                              fontSize: 11,
                              fontWeight: 700,
                              background: "#dcfce7",
                              color: "var(--accent-jade)",
                            }}
                          >
                            Đã tự tạm ẩn khỏi bản đồ
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td style={{ padding: "12px 14px", verticalAlign: "top" }}>
                      <div style={{ fontWeight: 700 }}>
                        [{item.targetType}] {item.targetTitle}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                        {item.provinceName ? `${item.provinceName} · ` : ""}
                        {item.storyStatus ? `Trạng thái truyện: ${item.storyStatus} · ` : ""}
                        Người báo: {item.reporterLabel}
                      </div>
                      {item.targetSlug ? (
                        <div style={{ fontSize: 12, marginTop: 4 }}>
                          <a href={`/truyen/${encodeURIComponent(item.targetSlug)}`}>
                            Xem trang đọc thử ↗
                          </a>
                        </div>
                      ) : null}
                    </td>
                    <td style={{ padding: "12px 14px", verticalAlign: "top", maxWidth: 320 }}>
                      {item.note ?? <span style={{ color: "var(--text-muted)" }}>(Không có ghi chú)</span>}
                    </td>
                    <td style={{ padding: "12px 14px", verticalAlign: "top", whiteSpace: "nowrap" }}>
                      {item.status === "OPEN" ? (
                        <span
                          style={{
                            display: "inline-block",
                            padding: "3px 8px",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 700,
                            background: sla.isOverdue ? "#fee2e2" : "#efe6d0",
                            color: sla.isOverdue
                              ? "var(--lacquer-red)"
                              : "var(--accent-amber-accessible)",
                          }}
                        >
                          {sla.labelVi}
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Đã hoàn tất</span>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px", verticalAlign: "top", whiteSpace: "nowrap" }}>
                      {statusLabel(item.status)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
