import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { notFound } from "next/navigation";
import React from "react";

const LEGAL_SLUGS: Record<string, { file: string; title: string }> = {
  "chinh-sach-quyen-rieng-tu": {
    file: "chinh-sach-quyen-rieng-tu.md",
    title: "Chính sách quyền riêng tư — Nghe Kể",
  },
  "dieu-khoan-su-dung": {
    file: "dieu-khoan-su-dung.md",
    title: "Điều khoản sử dụng — Nghe Kể",
  },
  "quy-tac-cong-dong": {
    file: "quy-tac-cong-dong.md",
    title: "Quy tắc cộng đồng — Nghe Kể",
  },
};

export function generateStaticParams() {
  return Object.keys(LEGAL_SLUGS).map((slug) => ({ slug }));
}

export default async function LegalDocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const meta = LEGAL_SLUGS[slug];
  if (!meta) notFound();

  const docPath = join(process.cwd(), "..", "..", "docs", "phap-ly", meta.file);
  const content = existsSync(docPath)
    ? readFileSync(docPath, "utf8")
    : `# ${meta.title}\n\nVăn bản đang được đồng bộ từ thư mục docs/phap-ly.`;

  return (
    <main id="main-content" style={{ maxWidth: 800, margin: "0 auto", padding: "40px 20px 80px" }}>
      <p>
        <a href="/">← Quay về trang chủ Nghe Kể</a>
      </p>
      <article
        style={{
          background: "var(--surface-card)",
          border: "1px solid var(--border-warm)",
          borderRadius: 16,
          padding: "28px 32px",
          whiteSpace: "pre-wrap",
          fontFamily: "inherit",
        }}
      >
        {content}
      </article>
    </main>
  );
}
