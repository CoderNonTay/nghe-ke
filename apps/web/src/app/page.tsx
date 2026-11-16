"use client";

import React, { useState } from "react";
import { SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";

export default function LandingPage() {
  const [waitlistContact, setWaitlistContact] = useState("");
  const [waitlistSent, setWaitlistSent] = useState(false);
  const [storyTitle, setStoryTitle] = useState("");
  const [storyProvince, setStoryProvince] = useState("01");
  const [storyContent, setStoryContent] = useState("");
  const [storySent, setStorySent] = useState(false);

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "40px 20px 80px" }}>
      <header style={{ borderBottom: "1px solid var(--border-warm)", paddingBottom: 32 }}>
        <p
          style={{
            display: "inline-block",
            margin: 0,
            padding: "4px 12px",
            borderRadius: 999,
            background: "#efe6d0",
            color: "var(--accent-amber-accessible)",
            fontWeight: 600,
            fontSize: 13,
          }}
        >
          🏮 Hoài Cổ Đương Đại • Phủ sóng {VIETNAM_PROVINCES.length} tỉnh/thành &{" "}
          {SOVEREIGNTY_LABELS.map((s) => s.nameVi.replace(" (Việt Nam)", "")).join(", ")}
        </p>
        <h1 style={{ fontSize: "clamp(2rem, 4.5vw, 3.2rem)", margin: "16px 0 12px" }}>
          Nghe Kể — Lắng nghe ký ức dưới từng bước chân đất Việt
        </h1>
        <p style={{ fontSize: 18, color: "var(--text-muted)", maxWidth: 720, margin: 0 }}>
          Mạng xã hội kể chuyện gắn với địa điểm. Đọc miễn phí 20% đoạn mở đầu ở bất cứ đâu — và mở
          khóa trọn vẹn 0 đồng khi bạn thực sự đặt chân tới con ngõ, cây cầu, mái đình nơi câu
          chuyện ra đời.
        </p>
      </header>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 24,
          marginTop: 36,
        }}
      >
        <div
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 16,
            padding: 24,
          }}
        >
          <h2 style={{ marginTop: 0, fontSize: 22 }}>🔔 Nhận lời mời dùng thử sớm</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 15 }}>
            Để lại Email hoặc số Zalo — chúng tôi sẽ gửi vé mời Beta kèm 200 Đốm Lửa mở màn.
          </p>
          {waitlistSent ? (
            <p style={{ color: "var(--accent-jade)", fontWeight: 600 }}>
              ✓ Cảm ơn bạn! Nghe Kể đã ghi nhận liên hệ: {waitlistContact}
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (waitlistContact.trim()) setWaitlistSent(true);
              }}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <input
                type="text"
                required
                placeholder="Email hoặc số Zalo của bạn..."
                value={waitlistContact}
                onChange={(e) => setWaitlistContact(e.target.value)}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  fontSize: 15,
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "12px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "var(--accent-amber-accessible)",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 15,
                  cursor: "pointer",
                }}
              >
                Báo cho tôi khi ứng dụng ra mắt
              </button>
            </form>
          )}
        </div>

        <div
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-warm)",
            borderRadius: 16,
            padding: 24,
          }}
        >
          <h2 style={{ marginTop: 0, fontSize: 22 }}>✍️ Gửi câu chuyện nơi bạn sống</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 15 }}>
            Chiến dịch &ldquo;Hỏi ông bà một chuyện&rdquo;: góp ký ức bản địa để nhận huy hiệu Người
            Giữ Lửa sáng lập.
          </p>
          {storySent ? (
            <p style={{ color: "var(--accent-jade)", fontWeight: 600 }}>
              ✓ Ban biên tập đã nhận bản thảo &ldquo;{storyTitle}&rdquo;. Cảm ơn Người Giữ Lửa!
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (storyTitle.trim() && storyContent.trim()) setStorySent(true);
              }}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <select
                value={storyProvince}
                onChange={(e) => setStoryProvince(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  fontSize: 14,
                }}
              >
                {VIETNAM_PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Tiêu đề hoặc địa danh gắn với câu chuyện..."
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  fontSize: 14,
                }}
              />
              <textarea
                required
                rows={4}
                placeholder="Kể tóm tắt giai thoại, truyền thuyết hoặc ký ức phố phường (không nêu số nhà riêng tư)..."
                value={storyContent}
                onChange={(e) => setStoryContent(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border-warm)",
                  fontSize: 14,
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "12px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "var(--accent-jade)",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 15,
                  cursor: "pointer",
                }}
              >
                Gửi câu chuyện về Ban biên tập
              </button>
            </form>
          )}
        </div>
      </section>

      <footer
        style={{
          marginTop: 56,
          paddingTop: 24,
          borderTop: "1px solid var(--border-warm)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 16,
          fontSize: 14,
          color: "var(--text-muted)",
        }}
      >
        <span>© 2026 Nghe Kể — Mạng xã hội kể chuyện gắn với địa điểm Việt Nam.</span>
        <nav style={{ display: "flex", gap: 18 }}>
          <a href="/phap-ly/chinh-sach-quyen-rieng-tu">Chính sách quyền riêng tư</a>
          <a href="/phap-ly/dieu-khoan-su-dung">Điều khoản sử dụng</a>
          <a href="/phap-ly/quy-tac-cong-dong">Quy tắc cộng đồng</a>
        </nav>
      </footer>
    </main>
  );
}
