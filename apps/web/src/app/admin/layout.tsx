import type { Metadata } from "next";
import type React from "react";

export const metadata: Metadata = {
  title: "Quản trị kiểm duyệt — Nghe Kể",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-giay-do)" }}>
      <header
        style={{
          background: "var(--surface-card)",
          borderBottom: "1px solid var(--border-warm)",
          padding: "14px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <strong style={{ fontSize: 18 }}>Nghe Kể · Quản trị kiểm duyệt</strong>
          <span style={{ marginLeft: 10, fontSize: 13, color: "var(--text-muted)" }}>
            Chế độ Bóng · 34 tỉnh/thành
          </span>
        </div>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 14 }}>
          <a href="/admin/queue">Hàng duyệt truyện</a>
          <a href="/admin/reports">Báo cáo khẩn</a>
          <a href="/admin/metrics">Bảng chỉ số</a>
          <a href="/admin/login">Phiên quản trị</a>
          <a href="/">Trang công khai</a>
        </nav>
      </header>
      <main style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 20px 64px" }}>{children}</main>
    </div>
  );
}
