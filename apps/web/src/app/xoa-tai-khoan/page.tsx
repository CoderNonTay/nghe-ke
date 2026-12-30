import { BUSINESS_RULES } from "@nghe-ke/shared";
import type { Metadata } from "next";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { readLegalSiteConfig } from "../../lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hướng dẫn xóa tài khoản & dữ liệu — Nghe Kể",
  description:
    "Quy trình xóa tài khoản hai pha trên ứng dụng Nghe Kể theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Điều 27 Nghị định 147/2024/NĐ-CP.",
};

export default function DeleteAccountPage() {
  const config = readLegalSiteConfig();
  const deleteMailto = `mailto:${config.contactEmail}?subject=${encodeURIComponent(
    "[YÊU CẦU XÓA TÀI KHOẢN] Nghe Kể",
  )}&body=${encodeURIComponent(
    [
      "Kính gửi Ban quản trị Nghe Kể,",
      "",
      "Tôi đề nghị xóa tài khoản Nghe Kể của mình với thông tin sau:",
      "- Tên người dùng (username): ",
      "- Email đăng nhập Google/Apple: ",
      "- Lựa chọn xử lý truyện đã xuất bản (chọn 1): [Gỡ truyện chưa có người mở khóa / Chuyển sang Người kể ẩn danh]",
      "",
      "Tôi xác nhận đã đọc chính sách lưu trữ tuân thủ theo Nghị định 147/2024/NĐ-CP.",
    ].join("\n"),
  )}`;

  return (
    <main id="main-content" style={{ maxWidth: 840, margin: "0 auto", padding: "36px 20px 80px" }}>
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
            Quyền xóa dữ liệu · Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 &amp; Google Play / App
            Store
          </p>
          <h1 style={{ margin: "0 0 8px", fontSize: "clamp(1.7rem, 3.6vw, 2.3rem)" }}>
            Hướng dẫn xóa tài khoản Nghe Kể
          </h1>
          <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
            Bạn có thể tự xóa hoàn toàn tài khoản ngay trong ứng dụng Nghe Kể bất cứ lúc nào, hoặc
            gửi yêu cầu qua email nếu không còn truy cập được thiết bị.
          </p>
        </header>

        <section>
          <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>
            1. Cách xóa tài khoản trực tiếp trong ứng dụng
          </h2>
          <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 8 }}>
            <li>
              Mở ứng dụng <strong>Nghe Kể</strong> và chọn tab <strong>Hồ Sơ</strong>.
            </li>
            <li>
              Chạm biểu tượng <strong>Cài đặt</strong> (bánh răng) → chọn{" "}
              <strong>Xóa tài khoản</strong>.
            </li>
            <li>
              Chọn một trong <strong>2 phương án xử lý truyện bạn đã xuất bản</strong>:
              <ul style={{ marginTop: 6, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4 }}>
                <li>
                  <strong>Gỡ truyện đã đăng:</strong> gỡ khỏi bản đồ mọi bản nháp, truyện chờ duyệt,
                  truyện bị từ chối và truyện đã xuất bản chưa có người đọc khác dùng Đốm Lửa mở
                  khóa. Những truyện đã xuất bản mà người đọc khác đã mở khóa bằng Đốm Lửa sẽ tự
                  động chuyển sang tên <em>&ldquo;Người kể ẩn danh&rdquo;</em> để bảo toàn quyền đọc
                  của họ.
                </li>
                <li>
                  <strong>Giữ truyện dưới tên &ldquo;Người kể ẩn danh&rdquo;:</strong> toàn bộ tên
                  tài khoản, ảnh đại diện và thông tin cá nhân của bạn bị xóa trắng; truyện tiếp tục
                  hiển thị dưới tên tác giả <em>&ldquo;Người kể ẩn danh&rdquo;</em>.
                </li>
              </ul>
            </li>
            <li>
              Nhập lại đúng tên người dùng (<code>username</code>) để xác nhận và hoàn tất yêu cầu.
            </li>
          </ol>
        </section>

        <section>
          <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>
            2. Pha 1 — Dữ liệu được xóa ngay lập tức
          </h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
            <li>
              Thu hồi và xóa ngay toàn bộ phiên đăng nhập (<code>refresh token</code>), liên kết
              đăng nhập Google/Apple và mã thông báo đẩy trên thiết bị.
            </li>
            <li>
              Xóa trắng hồ sơ công khai: tên hiển thị, email đăng nhập, tiểu sử và ảnh đại diện.
            </li>
            <li>
              Xóa ngay bản ghi vị trí lần quét gần nhất (máy chủ không lưu lịch sử di chuyển và tự
              xóa sau {BUSINESS_RULES.LAST_CHECKIN_RETENTION_DAYS} ngày không hoạt động).
            </li>
            <li>
              Xóa tiến độ đọc, Túi Ký Ức, danh sách truyện đã lưu, lịch sử mở khóa, chuỗi điểm danh,
              lượt nhận nhiệm vụ, danh sách theo dõi, danh sách chặn và tương tác.
            </li>
            <li>
              Đưa số dư <strong>Đốm Lửa</strong> về <code>0</code> (sổ cái chỉ-ghi-thêm chỉ còn trỏ
              về dòng tài khoản đã ẩn danh, không còn gắn với danh tính cá nhân của bạn).
            </li>
          </ul>
        </section>

        <section
          style={{
            background: "var(--bg-giay-do)",
            border: "1px solid var(--border-warm)",
            borderRadius: 12,
            padding: 18,
          }}
        >
          <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>
            3. Pha 2 — Dữ liệu tối thiểu lưu trữ đóng băng theo pháp luật (
            {BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS} tháng)
          </h2>
          <p style={{ margin: "0 0 10px", fontSize: 15 }}>
            Theo nghĩa vụ bắt buộc của mạng xã hội tại{" "}
            <strong>Điều 27 Nghị định 147/2024/NĐ-CP</strong> và{" "}
            <strong>Điều 26 Nghị định 53/2022/NĐ-CP</strong>, một tập dữ liệu định danh tối thiểu
            được tách sang phân vùng lưu trữ đóng băng có mã hóa, chỉ phục vụ thanh tra/cơ quan có
            thẩm quyền và tuyệt đối không hiển thị lại trên ứng dụng:
          </p>
          <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
            <li>
              <strong>Dữ liệu lưu đóng băng:</strong> tên đăng nhập, email, định danh nhà cung cấp
              đăng nhập và số điện thoại đã xác thực ở dạng mã hóa; lịch sử thời điểm đăng nhập/đăng
              xuất, địa chỉ IP và nhật ký xử lý nội dung đăng tải.
            </li>
            <li>
              <strong>Thời hạn tự động xóa cứng:</strong> đúng{" "}
              <strong>{BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS} tháng (02 năm)</strong> kể từ
              thời điểm xóa tài khoản hoặc phát sinh nhật ký, sau đó tác vụ dọn dữ liệu định kỳ tự
              động xóa vĩnh viễn khỏi cơ sở dữ liệu.
            </li>
            <li>
              <strong>Thời gian chờ số điện thoại (cooldown):</strong> số điện thoại đã xác thực áp
              dụng thời gian chờ <strong>{BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS} ngày</strong>{" "}
              trước khi có thể dùng để xác thực cho tài khoản mới.
            </li>
            <li>
              <strong>Bản sao lưu hệ thống:</strong> bản sao lưu mã hóa đặt tại Việt Nam tự động
              xoay vòng xóa sau tối đa 6 tháng và không dùng để khôi phục tài khoản đã xóa.
            </li>
          </ul>
        </section>

        <section>
          <h2 style={{ margin: "0 0 10px", fontSize: 20 }}>
            4. Yêu cầu xóa tài khoản khi không còn truy cập được ứng dụng
          </h2>
          <p style={{ margin: "0 0 14px", fontSize: 15, color: "var(--text-muted)" }}>
            Nếu bạn đã gỡ ứng dụng hoặc mất quyền truy cập thiết bị, hãy gửi email yêu cầu xóa từ
            địa chỉ email đã dùng để đăng nhập Nghe Kể. Chúng tôi xác minh và xử lý tối đa trong{" "}
            <strong>{BUSINESS_RULES.BREACH_NOTIFICATION_SLA_HOURS} giờ</strong>.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <a
              href={deleteMailto}
              style={{
                display: "inline-block",
                padding: "12px 18px",
                borderRadius: 10,
                background: "var(--lacquer-red)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 15,
                textDecoration: "none",
              }}
            >
              Gửi email yêu cầu xóa tài khoản
            </a>
            <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
              Email tiếp nhận: <code>{config.contactEmail}</code>
            </span>
          </div>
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
          <a href="/gioi-thieu">Giới thiệu &amp; Thông tin pháp nhân</a>
          <a href="/lien-he-khan">Liên hệ khẩn</a>
        </footer>
      </article>
    </main>
  );
}
