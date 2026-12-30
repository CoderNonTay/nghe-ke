// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { LanternCrestSvg, QuillSvg } from "../components/landing/LandingIcons";
import { NgheKeLanding } from "../components/landing/NgheKeLanding";
import { readPublicForms } from "../lib/public-forms";
import "./landing.css";

function FormLink({
  href,
  label,
  variant,
}: {
  href: string | null;
  label: string;
  variant: "son" | "jade";
}) {
  if (!href) {
    return (
      <p className="nk-dossier-status" role="status">
        Biểu mẫu sắp mở — bạn quay lại sau ít hôm nhé.
      </p>
    );
  }
  return (
    <a
      className={variant === "jade" ? "nk-dossier-btn is-jade" : "nk-dossier-btn is-son"}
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
    <div className="nk-dossier-grid">
      <article className="nk-dossier-card is-waitlist" id="waitlist">
        <div className="nk-dossier-head">
          <span aria-hidden="true" className="nk-dossier-icon is-son">
            <LanternCrestSvg size={20} />
          </span>
          <div>
            <p className="nk-dossier-kicker">SỔ CHỜ KHAI ẤN</p>
            <h2>Báo cho tôi khi app ra mắt</h2>
          </div>
        </div>
        <p className="nk-dossier-body">
          Để lại một email hoặc số Zalo, Nghe Kể sẽ báo bạn ngay khi ứng dụng chính thức lên App
          Store và Google Play.
        </p>
        <div className="nk-dossier-foot">
          <FormLink href={forms.waitlistUrl} label="Để lại liên hệ" variant="son" />
          <p className="nk-dossier-fineprint">
            Liên hệ này chỉ dùng để báo tin ra mắt. <DeletionNote contactEmail={forms.contactEmail} />
          </p>
        </div>
      </article>

      <article className="nk-dossier-card is-community" id="hoi-ong-ba">
        <div className="nk-dossier-head">
          <span aria-hidden="true" className="nk-dossier-icon is-jade">
            <QuillSvg size={19} />
          </span>
          <div>
            <p className="nk-dossier-kicker is-jade">CHIẾN DỊCH CỘNG ĐỒNG</p>
            <h2>Gửi câu chuyện nơi bạn sống</h2>
          </div>
        </div>
        <p className="nk-dossier-body">
          Chiến dịch &ldquo;Hỏi ông bà một chuyện&rdquo;: hỏi ông bà, cha mẹ một giai thoại về vùng
          đất mình sống theo 5 câu hỏi gợi ý, rồi gửi về cho ban biên tập.
        </p>
        <div className="nk-dossier-foot">
          <FormLink href={forms.storyUrl} label="Mở biểu mẫu gửi chuyện" variant="jade" />
          <p className="nk-dossier-fineprint">
            Chuyện bạn gửi là nguyên liệu để ban biên tập viết lại, không đăng nguyên văn; chuyện
            được chọn sẽ ghi tên người gửi. Đừng ghi số nhà, số điện thoại hay tên thật của người
            đang sống. <DeletionNote contactEmail={forms.contactEmail} />
          </p>
        </div>
      </article>
    </div>
  );

  return <NgheKeLanding dossierSection={dossierSection} />;
}
