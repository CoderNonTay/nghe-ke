import { BUSINESS_RULES } from "@nghe-ke/shared";
import type { Metadata } from "next";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { readLegalSiteConfig } from "../../lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Liên hệ khẩn & Yêu cầu tạm ẩn truyện — Nghe Kể",
  description:
    "Kênh tiếp nhận phản ánh khẩn cho cư dân và khách chưa có tài khoản khi phát hiện câu chuyện nhắc tới cá nhân hoặc nơi ở. Cam kết xử lý trong 24 giờ.",
};

const STORY_SLUG_PATTERN = /^[a-z0-9-]{1,140}$/;
const STORY_PATH_PATTERN = /^\/truyen\/([a-z0-9-]{1,140})$/;

function hasControlCharacters(input: string): boolean {
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function sanitizeStoryReference(raw: string | undefined, siteUrl: string): string | null {
  if (!raw || hasControlCharacters(raw)) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500 || trimmed.includes("..")) return null;

  const normalizedSiteUrl = siteUrl.replace(/\/+$/, "");

  if (STORY_SLUG_PATTERN.test(trimmed)) {
    return `${normalizedSiteUrl}/truyen/${trimmed}`;
  }

  const relativePathMatch = trimmed.match(STORY_PATH_PATTERN);
  if (relativePathMatch?.[1]) {
    return `${normalizedSiteUrl}/truyen/${relativePathMatch[1]}`;
  }

  try {
    const siteOrigin = new URL(normalizedSiteUrl).origin;
    const parsed = new URL(trimmed);
    if (
      parsed.origin === siteOrigin &&
      !parsed.username &&
      !parsed.password &&
      parsed.search === "" &&
      parsed.hash === ""
    ) {
      const urlPathMatch = parsed.pathname.match(STORY_PATH_PATTERN);
      if (urlPathMatch?.[1]) {
        return `${normalizedSiteUrl}/truyen/${urlPathMatch[1]}`;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export default async function UrgentContactPage({
  searchParams,
}: {
  searchParams?: Promise<{ story?: string | string[] }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const rawStory = Array.isArray(resolvedParams.story)
    ? resolvedParams.story[0]
    : resolvedParams.story;
  const config = readLegalSiteConfig();
  const storyReference = sanitizeStoryReference(rawStory, config.siteUrl);

  const subject = "[KHẨN - NGHE KỂ] Yêu cầu tạm ẩn câu chuyện liên quan cá nhân / nơi ở";
  const bodyLines = [
    "Kính gửi Ban quản trị Nghe Kể,",
    "",
    "Tôi gửi phản ánh khẩn về một câu chuyện trên Nghe Kể có nội dung liên quan đến tôi, gia đình hoặc nơi ở/cơ sở của tôi:",
    `- Đường dẫn câu chuyện: ${storyReference ?? `(dán đường dẫn ${config.siteUrl}/truyen/... tại đây)`}`,
    "- Nội dung cần tạm ẩn / chỉnh sửa: ",
    "- Thông tin liên hệ lại (tùy chọn): ",
    "",
    "Đề nghị Nghe Kể xem xét tạm ẩn theo cam kết xử lý trong 24 giờ.",
  ];
  const mailtoHref = `mailto:${config.urgentEmail}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(bodyLines.join("\n"))}`;

  return (
    <main id="main-content" style={{ maxWidth: 820, margin: "0 auto", padding: "36px 20px 80px" }}>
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
          gap: 20,
        }}
      >
        <header style={{ borderBottom: "1px solid var(--border-warm)", paddingBottom: 16 }}>
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 13,
              fontWeight: 700,
              color: "var(--lacquer-red)",
            }}
          >
            Kênh phản ánh khẩn · Không cần đăng nhập tài khoản
          </p>
          <h1 style={{ margin: "0 0 8px", fontSize: "clamp(1.65rem, 3.6vw, 2.25rem)" }}>
            Phản ánh khẩn về câu chuyện liên quan đến bạn hoặc nơi ở
          </h1>
          <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
            Nếu bạn phát hiện một câu chuyện trên Nghe Kể nêu thông tin có thể nhận diện nhà riêng,
            cơ sở kinh doanh hoặc đời tư của bạn mà chưa có tài khoản trong ứng dụng, hãy gửi thư
            trực tiếp qua kênh ưu tiên này.
          </p>
        </header>

        <section
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 12,
            padding: 18,
          }}
        >
          <strong style={{ color: "var(--lacquer-red)", fontSize: 16 }}>
            Cam kết xử lý &amp; tạm ẩn trong vòng {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ
          </strong>
          <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--text-ink)" }}>
            Nghe Kể mặc định ưu tiên bảo vệ cư dân ngoài đời thực: ngay khi tiếp nhận phản ánh hợp
            lệ, ban quản trị sẽ tạm ẩn câu chuyện khỏi bản đồ và web trong vòng{" "}
            <strong>{BUSINESS_RULES.MODERATION_SLA_HOURS} giờ</strong> (với yêu cầu từ cơ quan nhà
            nước có thẩm quyền: chậm nhất {BUSINESS_RULES.AUTHORITY_TAKEDOWN_SLA_HOURS} giờ; phản
            hồi khiếu nại thông thường trong {BUSINESS_RULES.USER_COMPLAINT_SLA_HOURS} giờ).
          </p>
        </section>

        {storyReference ? (
          <section
            style={{
              background: "var(--bg-giay-do)",
              border: "1px solid var(--border-warm)",
              borderRadius: 12,
              padding: 16,
              fontSize: 14,
            }}
          >
            <div style={{ color: "var(--text-muted)", marginBottom: 4 }}>
              Đường dẫn câu chuyện đã được điền sẵn vào nội dung thư:
            </div>
            <code style={{ wordBreak: "break-all" }}>{storyReference}</code>
          </section>
        ) : null}

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Gửi thư phản ánh khẩn ngay</h2>
          <p style={{ margin: 0, fontSize: 15, color: "var(--text-muted)" }}>
            Bấm nút bên dưới để mở ứng dụng email của bạn với tiêu đề và đường dẫn câu chuyện đã
            điền sẵn.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <a
              href={mailtoHref}
              style={{
                display: "inline-block",
                padding: "13px 20px",
                borderRadius: 10,
                background: "var(--lacquer-red)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 15,
                textDecoration: "none",
              }}
            >
              Soạn email phản ánh khẩn
            </a>
            <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
              Hoặc gửi thủ công tới: <code>{config.urgentEmail}</code>
            </span>
          </div>
        </section>

        <section
          style={{
            borderTop: "1px solid var(--border-warm)",
            paddingTop: 16,
            fontSize: 14,
            color: "var(--text-muted)",
          }}
        >
          <strong>Nếu bạn đã có tài khoản xác thực SĐT trong ứng dụng Nghe Kể:</strong> chạm menu{" "}
          <code>⋯</code> ở góc truyện → <strong>Báo cáo</strong> → chọn{" "}
          <em>&ldquo;Liên quan đến tôi / nơi ở của tôi&rdquo;</em> để hệ thống tự động tạm ẩn truyện
          khỏi bản đồ ngay lập tức.
        </section>
      </article>
    </main>
  );
}
