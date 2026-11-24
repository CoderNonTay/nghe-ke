import { BUSINESS_RULES, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import type { Metadata } from "next";
import { cookies } from "next/headers";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  ADMIN_TOTP_COOKIE,
  buildAdminAuthHeaders,
  fetchAdminMetrics,
} from "../../../lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bảng chỉ số vận hành — Quản trị Nghe Kể",
  robots: { index: false, follow: false },
};

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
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

export default async function AdminMetricsPage() {
  const adminHeaders = await readAdminHeaders();
  const { metrics, isSample, error } = await fetchAdminMetrics({ headers: adminHeaders });

  const dauMauRatio = metrics && metrics.mau > 0 ? metrics.dau / metrics.mau : 0;
  const medianWaitHours = metrics ? metrics.median_moderation_wait_minutes / 60 : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <nav
        aria-label="Điều hướng phân hệ quản trị"
        style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 14 }}
      >
        <a href="/admin/queue">Hàng duyệt truyện</a>
        <span style={{ color: "var(--text-muted)" }}>·</span>
        <a href="/admin/reports">Hàng báo cáo khẩn</a>
        <span style={{ color: "var(--text-muted)" }}>·</span>
        <strong>Bảng chỉ số Sao Bắc Đẩu</strong>
      </nav>

      <header>
        <h1 style={{ margin: "0 0 6px", fontSize: 28 }}>Bảng chỉ số vận hành Phase 1A</h1>
        <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
          Đo lường nội bộ trên {VIETNAM_PROVINCES.length} tỉnh/thành (không gửi hành vi người dùng
          sang bên thứ ba và không lưu tọa độ GPS trong sự kiện đo lường).
          {metrics ? (
            <>
              {" "}
              Cập nhật: <code>{metrics.generated_at}</code>.
            </>
          ) : null}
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
          <strong>Chế độ số liệu mẫu:</strong> Chưa cấu hình <code>API_INTERNAL_BASE_URL</code> /{" "}
          <code>NEXT_PUBLIC_API_BASE_URL</code>, đang hiển thị bảng chỉ số minh họa cấu trúc báo cáo
          của <code>GET /admin/metrics</code>.
        </div>
      ) : null}

      {error || !metrics ? (
        <section
          role="alert"
          aria-label="Lỗi tải chỉ số vận hành"
          style={{
            background: "#fee2e2",
            border: "1px solid var(--lacquer-red)",
            borderRadius: 12,
            padding: "18px 20px",
            color: "var(--lacquer-red)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <strong>Không tải được bảng chỉ số vận hành từ API.</strong>
          <p style={{ margin: 0, fontSize: 14 }}>
            {error ?? "Không có dữ liệu hợp lệ từ GET /admin/metrics."}
          </p>
          <div>
            <a href="/admin/login" style={{ color: "var(--lacquer-red)", fontWeight: 700 }}>
              Đăng nhập / xác thực lại 2FA quản trị →
            </a>
          </div>
        </section>
      ) : (
        <>
          {/* Chỉ số Sao Bắc Đẩu */}
          <section
            aria-label="Chỉ số Sao Bắc Đẩu"
            style={{
              background: "var(--surface-card)",
              border: "2px solid var(--accent-amber-accessible)",
              borderRadius: 14,
              padding: 22,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 16,
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  color: "var(--accent-amber-accessible)",
                }}
              >
                Chỉ số Sao Bắc Đẩu (North Star)
              </div>
              <h2 style={{ margin: "4px 0 6px", fontSize: 22 }}>Truyện đọc trọn vẹn / tuần</h2>
              <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                Tổng lượt đọc hoàn tất trong 7 ngày gần nhất (khớp <code>weekly_completed_reads</code>
                ) · Tổng mở khóa 7 ngày: <strong>{metrics.total_unlocks_7d}</strong>
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 40, fontWeight: 700, color: "var(--text-ink)" }}>
                {metrics.weekly_completed_reads}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>lượt đọc trọn vẹn / 7 ngày</div>
            </div>
          </section>

          {/* Lưới chỉ số chính */}
          <section
            aria-label="Chỉ số hoạt động, thực địa và kiểm duyệt"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
            }}
          >
            <div
              style={{
                background: "var(--surface-card)",
                border: "1px solid var(--border-warm)",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Hoạt động · DAU / MAU</div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: "6px 0" }}>
                {metrics.dau} / {metrics.mau}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Tỷ lệ gắn bó DAU/MAU: <strong>{formatPercent(dauMauRatio)}</strong> · Mục tiêu 90
                ngày: 2.000 MAU
              </div>
            </div>

            <div
              style={{
                background: "var(--surface-card)",
                border: "1px solid var(--border-warm)",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Tỷ lệ cấp quyền vị trí</div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: "6px 0" }}>
                {formatPercent(metrics.location_consent_rate)}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Người dùng đồng ý quyền vị trí (<code>location_consent_rate</code> · mục tiêu ≥ 70%)
              </div>
            </div>

            <div
              style={{
                background: "var(--surface-card)",
                border: "1px solid var(--border-warm)",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Tỷ lệ mở khóa thực địa</div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  margin: "6px 0",
                  color: "var(--accent-jade)",
                }}
              >
                {formatPercent(metrics.field_unlock_ratio_7d)}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Tỷ lệ mở khóa thực địa trong 7 ngày trên tổng{" "}
                <strong>{metrics.total_unlocks_7d}</strong> lượt mở khóa
              </div>
            </div>

            <div
              style={{
                background: "var(--surface-card)",
                border: "1px solid var(--border-warm)",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Hàng chờ duyệt &amp; Thời gian chờ trung vị
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: "6px 0" }}>
                {metrics.pending_moderation_count} bài · {medianWaitHours.toFixed(1)}g
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Trung vị chờ: <strong>{Math.round(metrics.median_moderation_wait_minutes)} phút</strong>{" "}
                · Báo cáo khẩn đang mở: <strong>{metrics.open_urgent_reports_count}</strong> · Trần
                SLA: {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
