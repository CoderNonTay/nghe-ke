import React from "react";
import { SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { readPublicForms } from "../lib/public-forms";

const card: React.CSSProperties = {
  background: "var(--surface-card)",
  border: "1px solid var(--border-warm)",
  borderRadius: 16,
  padding: 24,
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const button = (background: string): React.CSSProperties => ({
  display: "inline-block",
  padding: "12px 18px",
  borderRadius: 10,
  background,
  color: "#fff",
  fontWeight: 600,
  fontSize: 15,
  textAlign: "center",
  textDecoration: "none",
});

const fineprint: React.CSSProperties = { color: "var(--text-muted)", fontSize: 13, margin: 0 };

function FormLink({ href, label, color }: { href: string | null; label: string; color: string }) {
  if (!href) {
    return (
      <p style={{ ...fineprint, fontSize: 15, fontWeight: 600 }} role="status">
        Biểu mẫu sắp mở — bạn quay lại sau ít hôm nhé.
      </p>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" style={button(color)}>
      {label}
    </a>
  );
}

function DeletionNote({ contactEmail }: { contactEmail: string | null }) {
  return contactEmail ? (
    <>
      Muốn xóa thông tin đã gửi, viết thư tới <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
    </>
  ) : (
    <>
      Muốn xóa thông tin đã gửi, liên hệ theo{" "}
      <a href="/phap-ly/chinh-sach-quyen-rieng-tu">Chính sách quyền riêng tư</a>.
    </>
  );
}

export default function LandingPage() {
  const forms = readPublicForms();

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
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 24,
          marginTop: 36,
        }}
      >
        <div style={card}>
          <h2 style={{ margin: 0, fontSize: 22 }}>🔔 Báo cho tôi khi app ra mắt</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 15, margin: 0 }}>
            Để lại một email hoặc số Zalo, Nghe Kể sẽ báo bạn khi ứng dụng lên App Store và Google
            Play.
          </p>
          <FormLink href={forms.waitlistUrl} label="Để lại liên hệ" color="var(--accent-amber-accessible)" />
          <p style={fineprint}>
            Liên hệ này chỉ dùng để báo tin ra mắt.{" "}
            <DeletionNote contactEmail={forms.contactEmail} />
          </p>
        </div>

        <div style={card}>
          <h2 style={{ margin: 0, fontSize: 22 }}>✍️ Gửi câu chuyện nơi bạn sống</h2>
          <p style={{ color: "var(--text-muted)", fontSize: 15, margin: 0 }}>
            Chiến dịch &ldquo;Hỏi ông bà một chuyện&rdquo;: hỏi ông bà, cha mẹ một chuyện về nơi mình
            sống theo 5 câu hỏi gợi ý, rồi gửi về cho ban biên tập.
          </p>
          <FormLink href={forms.storyUrl} label="Mở biểu mẫu gửi chuyện" color="var(--accent-jade)" />
          <p style={fineprint}>
            Chuyện bạn gửi là nguyên liệu để ban biên tập viết lại, không đăng nguyên văn; chuyện được
            chọn sẽ ghi tên người gửi. Đừng ghi số nhà, số điện thoại hay tên thật của người đang
            sống. <DeletionNote contactEmail={forms.contactEmail} />
          </p>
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
        <nav style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
          <a href="/phap-ly/chinh-sach-quyen-rieng-tu">Chính sách quyền riêng tư</a>
          <a href="/phap-ly/dieu-khoan-su-dung">Điều khoản sử dụng</a>
          <a href="/phap-ly/quy-tac-cong-dong">Quy tắc cộng đồng</a>
        </nav>
      </footer>
    </main>
  );
}
