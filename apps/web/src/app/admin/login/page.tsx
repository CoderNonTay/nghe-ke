"use client";

import type React from "react";
import { useState } from "react";

const SAFE_ADMIN_NEXT_PATTERN = /^\/admin(?:\/[a-z0-9/_-]*)?(?:\?[a-z0-9=&_%-]*)?$/i;

function resolveSafeNextPath(): string {
  if (typeof window === "undefined") return "/admin/reports";
  const candidate = new URLSearchParams(window.location.search).get("next")?.trim() ?? "";
  if (
    candidate &&
    !candidate.startsWith("//") &&
    !candidate.includes("\\") &&
    !candidate.startsWith("/admin/login") &&
    SAFE_ADMIN_NEXT_PATTERN.test(candidate)
  ) {
    return candidate;
  }
  return "/admin/reports";
}

export default function AdminLoginPage() {
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [adminSession, setAdminSession] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: accessToken.trim(),
          refreshToken: refreshToken.trim() || undefined,
          totpCode: totpCode.trim() || undefined,
          adminSession: adminSession.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !payload.ok) {
        setError(payload.error?.message ?? `Đăng nhập quản trị thất bại (HTTP ${response.status}).`);
        return;
      }

      window.location.assign(resolveSafeNextPath());
    } catch {
      setError("Không kết nối được tới máy chủ để khởi tạo phiên quản trị.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      await fetch("/api/admin/session", { method: "DELETE" });
      setAccessToken("");
      setRefreshToken("");
      setTotpCode("");
      setAdminSession("");
      setStatusMessage("Đã xóa cookie phiên quản trị trên trình duyệt này.");
    } catch {
      setError("Không xóa được phiên quản trị hiện tại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      style={{
        maxWidth: 520,
        margin: "24px auto 0",
        background: "var(--surface-card)",
        border: "1px solid var(--border-warm)",
        borderRadius: 16,
        padding: 28,
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <header>
        <h1 style={{ margin: "0 0 8px", fontSize: 24 }}>Đăng nhập quản trị &amp; 2FA TOTP</h1>
        <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
          Phiên quản trị được lưu trong cookie <code>HttpOnly; SameSite=Lax; Path=/admin</code> và
          xác thực trực tiếp với API quản trị trước khi cấp phép truy cập.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          style={{
            background: "#fee2e2",
            border: "1px solid var(--lacquer-red)",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 13,
            color: "var(--lacquer-red)",
          }}
        >
          {error}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          style={{
            background: "#dcfce7",
            border: "1px solid var(--accent-jade)",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 13,
            color: "var(--accent-jade)",
          }}
        >
          {statusMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="admin-access-token" style={{ fontSize: 14, fontWeight: 700 }}>
            Access token quản trị (Bearer)
          </label>
          <input
            id="admin-access-token"
            name="accessToken"
            type="password"
            required
            autoComplete="off"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder="Dán access token của tài khoản ADMIN"
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-warm)",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="admin-refresh-token" style={{ fontSize: 14, fontWeight: 700 }}>
            Refresh token quản trị (tùy chọn — tự động gia hạn phiên 15 phút)
          </label>
          <input
            id="admin-refresh-token"
            name="refreshToken"
            type="password"
            autoComplete="off"
            value={refreshToken}
            onChange={(e) => setRefreshToken(e.target.value)}
            placeholder="Dán refresh token để tự xoay vòng không bị ngắt phiên mỗi 15 phút"
            style={{
              padding: "10px 12px",
              minHeight: 44,
              borderRadius: 8,
              border: "1px solid var(--border-warm)",
              background: "var(--bg-giay-do)",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="admin-totp-code" style={{ fontSize: 14, fontWeight: 700 }}>
            Mã xác thực 2 lớp TOTP (6 chữ số)
          </label>
          <input
            id="admin-totp-code"
            name="totpCode"
            type="text"
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            autoComplete="one-time-code"
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
            placeholder="Ví dụ: 123456"
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-warm)",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="admin-session-token" style={{ fontSize: 14, fontWeight: 700 }}>
            Hoặc mã phiên 8 giờ (<code>x-admin-session</code>)
          </label>
          <input
            id="admin-session-token"
            name="adminSession"
            type="password"
            autoComplete="off"
            value={adminSession}
            onChange={(e) => setAdminSession(e.target.value)}
            placeholder="Tùy chọn nếu bạn đã có mã phiên x-admin-session"
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--border-warm)",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
          <button
            type="submit"
            disabled={submitting}
            style={{
              minHeight: 48,
              padding: "11px 18px",
              borderRadius: 10,
              border: "none",
              background: "var(--lacquer-red)",
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
              cursor: submitting ? "wait" : "pointer",
            }}
          >
            {submitting ? "Đang xác thực..." : "Xác thực & vào khu vực quản trị"}
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleLogout}
            style={{
              minHeight: 48,
              padding: "11px 16px",
              borderRadius: 10,
              border: "1px solid var(--border-warm)",
              background: "var(--bg-giay-do)",
              color: "var(--text-ink)",
              fontWeight: 600,
              fontSize: 14,
              cursor: submitting ? "wait" : "pointer",
            }}
          >
            Đăng xuất phiên hiện tại
          </button>
        </div>
      </form>
    </section>
  );
}
