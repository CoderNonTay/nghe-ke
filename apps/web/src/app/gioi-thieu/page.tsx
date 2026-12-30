import { BUSINESS_RULES, SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import type { Metadata } from "next";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { readLegalSiteConfig } from "../../lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Giới thiệu & Thông tin đơn vị vận hành — Nghe Kể",
  description:
    "Thông tin pháp nhân vận hành mạng xã hội Nghe Kể, người chịu trách nhiệm quản lý nội dung, kênh liên hệ và biểu tượng xác nhận Mẫu 21.",
};

export default function AboutPage() {
  const config = readLegalSiteConfig();
  const hasMau21Badge = Boolean(config.mau21BadgeUrl || config.mau21RegNumber);

  return (
    <main id="main-content" style={{ maxWidth: 860, margin: "0 auto", padding: "36px 20px 80px" }}>
      <p style={{ margin: "0 0 16px", fontSize: 14 }}>
        <a href="/">← Quay về trang chủ Nghe Kể</a>
      </p>

      <article
        style={{
          background: "var(--surface-card)",
          border: "1px solid var(--border-warm)",
          borderRadius: 16,
          padding: "28px 30px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <header style={{ borderBottom: "1px solid var(--border-warm)", paddingBottom: 18 }}>
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 13,
              fontWeight: 700,
              color: "var(--accent-amber-accessible)",
            }}
          >
            Mạng xã hội kể chuyện gắn với địa điểm · {VIETNAM_PROVINCES.length} tỉnh/thành &amp;{" "}
            {SOVEREIGNTY_LABELS.map((item) => item.nameVi).join(", ")}
          </p>
          <h1 style={{ margin: "0 0 8px", fontSize: "clamp(1.7rem, 3.6vw, 2.35rem)" }}>
            Giới thiệu Nghe Kể
          </h1>
          <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
            Nghe Kể kết nối ký ức, văn hóa, đời sống phố phường và giai thoại dân gian tới đúng tọa
            độ vùng đất nơi câu chuyện ra đời. Phiên bản hiện tại hoàn toàn miễn phí — đọc thử{" "}
            {Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100)}% mở đầu ở bất cứ đâu và mở khóa trọn
            vẹn khi đến tận nơi hoặc bằng điểm thưởng Đốm Lửa.
          </p>
        </header>

        <section aria-label="Thông tin đơn vị vận hành">
          <h2 style={{ margin: "0 0 12px", fontSize: 20 }}>
            Thông tin đơn vị vận hành &amp; quản lý nội dung
          </h2>
          <dl
            style={{
              margin: 0,
              display: "grid",
              gridTemplateColumns: "minmax(180px, 240px) 1fr",
              rowGap: 10,
              columnGap: 16,
              fontSize: 15,
            }}
          >
            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Đơn vị cung cấp dịch vụ</dt>
            <dd style={{ margin: 0 }}>{config.companyName}</dd>

            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Mã số doanh nghiệp</dt>
            <dd style={{ margin: 0 }}>{config.taxCode}</dd>

            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Địa chỉ trụ sở</dt>
            <dd style={{ margin: 0 }}>{config.companyAddress}</dd>

            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>
              Người chịu trách nhiệm nội dung
            </dt>
            <dd style={{ margin: 0 }}>{config.contentManager}</dd>

            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Email liên hệ &amp; khiếu nại</dt>
            <dd style={{ margin: 0 }}>
              <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a> (phản hồi khiếu
              nại trong {BUSINESS_RULES.USER_COMPLAINT_SLA_HOURS} giờ)
            </dd>

            {config.hotline ? (
              <>
                <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Điện thoại hỗ trợ</dt>
                <dd style={{ margin: 0 }}>{config.hotline}</dd>
              </>
            ) : null}

            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Kênh phản ánh khẩn</dt>
            <dd style={{ margin: 0 }}>
              <a href="/lien-he-khan">Gửi yêu cầu tạm ẩn khẩn cấp</a> (xử lý trong{" "}
              {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ cho cả khách chưa đăng nhập)
            </dd>

            <dt style={{ color: "var(--text-muted)", fontWeight: 600 }}>Độ tuổi sử dụng</dt>
            <dd style={{ margin: 0 }}>Từ đủ {BUSINESS_RULES.MINIMUM_USER_AGE} tuổi trở lên</dd>
          </dl>
        </section>

        {/* Ô gắn biểu tượng xác nhận Mẫu 21 — đọc trực tiếp từ biến môi trường để bật ngày G không cần build lại app */}
        <section
          aria-label="Biểu tượng xác nhận thông báo mạng xã hội Mẫu 21"
          style={{
            background: hasMau21Badge ? "#f0fdf4" : "var(--bg-giay-do)",
            border: hasMau21Badge ? "1px solid var(--accent-jade)" : "1px dashed var(--border-warm)",
            borderRadius: 14,
            padding: 20,
          }}
        >
          <h2 style={{ margin: "0 0 8px", fontSize: 19 }}>
            Giấy xác nhận thông báo mạng xã hội (Mẫu 21 — Nghị định 147/2024/NĐ-CP)
          </h2>

          {hasMau21Badge ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ margin: 0, fontSize: 15, color: "var(--accent-jade)", fontWeight: 700 }}>
                ✓ Đã được Cục Thông tin điện tử và Chuyển đổi số (Bộ Văn hóa, Thể thao và Du lịch)
                cấp Giấy xác nhận thông báo cung cấp dịch vụ mạng xã hội (Mẫu 21).
              </p>
              {config.mau21RegNumber ? (
                <p style={{ margin: 0, fontSize: 14 }}>
                  Số giấy xác nhận: <strong>{config.mau21RegNumber}</strong>
                  {config.mau21IssuedDate ? ` · Ngày cấp: ${config.mau21IssuedDate}` : ""}
                </p>
              ) : null}
              {config.mau21BadgeUrl ? (
                <div>
                  <a
                    href={config.mau21BadgeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 16px",
                      borderRadius: 10,
                      background: "var(--accent-jade)",
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 14,
                      textDecoration: "none",
                    }}
                  >
                    {config.mau21BadgeImageUrl ? (
                      // biome-ignore lint/performance/noImgElement: Biểu tượng Mẫu 21 nạp từ URL ngoài cấu hình động lúc runtime
                      <img
                        src={config.mau21BadgeImageUrl}
                        alt="Biểu tượng xác nhận Mẫu 21"
                        width={28}
                        height={28}
                        style={{ borderRadius: 4 }}
                      />
                    ) : null}
                    <span>Xem xác nhận Mẫu 21 chính thức ↗</span>
                  </a>
                </div>
              ) : null}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Ô gắn mã biểu tượng xác nhận <strong>Mẫu 21</strong> (Cục Thông tin điện tử và Chuyển
              đổi số — Bộ Văn hóa, Thể thao và Du lịch). Biểu tượng xác nhận và đường dẫn tra cứu sẽ
              tự động hiển thị tại đây ngay khi có số xác nhận chính thức (đồng bộ trực tiếp tới màn
              hình Giới thiệu trong ứng dụng).
            </p>
          )}
        </section>

        <footer
          style={{
            borderTop: "1px solid var(--border-warm)",
            paddingTop: 16,
            display: "flex",
            flexWrap: "wrap",
            gap: 16,
            fontSize: 14,
          }}
        >
          <a href="/phap-ly/chinh-sach-quyen-rieng-tu">Chính sách quyền riêng tư</a>
          <a href="/phap-ly/dieu-khoan-su-dung">Điều khoản sử dụng</a>
          <a href="/phap-ly/quy-tac-cong-dong">Quy tắc cộng đồng</a>
          <a href="/xoa-tai-khoan">Xóa tài khoản</a>
          <a href="/lien-he-khan">Liên hệ khẩn</a>
        </footer>
      </article>
    </main>
  );
}
