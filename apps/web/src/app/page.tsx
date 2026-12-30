// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { LanternCrestIcon, QuillIcon } from "../components/demo/DemoIcons";
import { LieuTraiLanding } from "../components/landing/LieuTraiLanding";
import { readPublicForms } from "../lib/public-forms";
import "./landing.css";

function FormLink({
  href,
  label,
  variant,
}: {
  href: string | null;
  label: string;
  variant: "cinnabar" | "jade";
}) {
  if (!href) {
    return (
      <p className="lt-dossier-status" role="status">
        Biểu mẫu sắp mở — bạn quay lại sau ít hôm nhé.
      </p>
    );
  }
  return (
    <a
      className={variant === "jade" ? "lt-dossier-btn-jade" : "lt-dossier-btn-cinnabar"}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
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

  const dossierSection = (
    <div className="lt-dossier-grid">
      <article className="lt-dossier-card lt-dossier-dark" id="waitlist">
        <div className="lt-dossier-head">
          <span aria-hidden="true" className="lt-dossier-icon-dark">
            <LanternCrestIcon size={20} />
          </span>
          <div>
            <p className="lt-dossier-kicker-dark">SỔ CHỜ KHAI ẤN</p>
            <h2>Báo cho tôi khi app ra mắt</h2>
          </div>
        </div>
        <p className="lt-dossier-body-dark">
          Để lại một email hoặc số Zalo, Nghe Kể sẽ báo bạn ngay khi ứng dụng chính thức lên App
          Store và Google Play.
        </p>
        <div className="lt-dossier-foot">
          <FormLink href={forms.waitlistUrl} label="Để lại liên hệ" variant="cinnabar" />
          <p className="lt-dossier-fineprint-dark">
            Liên hệ này chỉ dùng để báo tin ra mắt. <DeletionNote contactEmail={forms.contactEmail} />
          </p>
        </div>
      </article>

      <article className="lt-dossier-card lt-dossier-paper">
        <div className="lt-dossier-head">
          <span aria-hidden="true" className="lt-dossier-icon-paper">
            <QuillIcon size={19} />
          </span>
          <div>
            <p className="lt-dossier-kicker-paper">CHIẾN DỊCH CỘNG ĐỒNG</p>
            <h2>Gửi câu chuyện nơi bạn sống</h2>
          </div>
        </div>
        <p className="lt-dossier-body-paper">
          Chiến dịch &ldquo;Hỏi ông bà một chuyện&rdquo;: hỏi ông bà, cha mẹ một giai thoại về vùng
          đất mình sống theo 5 câu hỏi gợi ý, rồi gửi về cho ban biên tập.
        </p>
        <div className="lt-dossier-foot">
          <FormLink href={forms.storyUrl} label="Mở biểu mẫu gửi chuyện" variant="jade" />
          <p className="lt-dossier-fineprint-paper">
            Chuyện bạn gửi là nguyên liệu để ban biên tập viết lại, không đăng nguyên văn; chuyện
            được chọn sẽ ghi tên người gửi. Đừng ghi số nhà, số điện thoại hay tên thật của người
            đang sống. <DeletionNote contactEmail={forms.contactEmail} />
          </p>
        </div>
      </article>
    </div>
  );

  return <LieuTraiLanding dossierSection={dossierSection} />;
}
