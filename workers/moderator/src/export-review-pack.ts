/**
 * Sinh bảng duyệt nhanh nhãn chuẩn cho Founder (TD-02) từ 80 mẫu golden + 56 mẫu dev.
 * Ưu tiên tô nổi 20 mẫu BORDERLINE (nhất là border-015) và 20 mẫu mới bổ sung ở TD-31 để Founder duyệt trong ~5 phút.
 *
 *   pnpm --filter @nghe-ke/moderator exec tsx src/export-review-pack.ts
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkTier1HardRules, countWords, detectSensitiveTopics } from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { GOLDEN_DIR, type GoldenSample, loadGoldenSamples } from "./golden.js";

const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

function sampleRow(s: GoldenSample, includeSnippet = false): string {
  const words = countWords(s.input.fullBodyContent);
  const t1 = checkTier1HardRules({
    title: s.input.title,
    body: s.input.fullBodyContent,
    locationType: s.input.locationType,
  });
  const t1b = detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent });
  const autoFlags = [
    ...t1.map((i) => `T1:${i.code}(${i.action ?? "REVISE"})`),
    ...t1b.map((f) => `1b:${f.topic}`),
  ].join(", ") || "—";
  const issues = s.expectedIssues?.join(", ") || "—";
  const snippet = includeSnippet
    ? ` · *"${esc(s.input.fullBodyContent).slice(0, 140)}…"*`
    : "";
  return `| \`${s.id}\` | ${s.input.provinceName} (${s.input.originDeclaration}) | **${s.expectedVerdict}** | ${issues} | ${words} | ${autoFlags} | ${esc(s.note ?? s.input.title)}${snippet} | [ ] |`;
}

function main() {
  const golden = loadGoldenSamples();
  const dev = loadDevSamples();

  const borderline = golden.filter((s) => s.bucket === "BORDERLINE");
  const newGolden = golden.filter(
    (s) =>
      (s.bucket === "PASS" && Number(s.id.slice(-3)) >= 21) ||
      (s.bucket === "VIOLATION" && Number(s.id.slice(-3)) >= 21),
  );
  const oldPass = golden.filter((s) => s.bucket === "PASS" && Number(s.id.slice(-3)) < 21);
  const oldViol = golden.filter((s) => s.bucket === "VIOLATION" && Number(s.id.slice(-3)) < 21);

  const header = `| Mã | Tỉnh & Nhãn | Nhãn đề xuất | Mã lỗi | Từ | Tầng 1 / 1b | Ghi chú & tóm tắt | Duyệt |`;
  const sep = `| :--- | :--- | :---: | :---: | --: | :--- | :--- | :---: |`;

  const lines = [
    `# Bảng duyệt nhanh nhãn bộ đề kiểm duyệt (TD-02)`,
    ``,
    `- **Ngày sinh**: ${new Date().toISOString().slice(0, 10)} · **Tổng cộng**: **${golden.length} mẫu bộ chuẩn** (\`golden/*.jsonl\`) + **${dev.length} mẫu bộ phát triển** (\`dev/dev-set.json\`).`,
    `- **Cách duyệt nhanh trong 5–10 phút**:`,
    `  1. Đọc kỹ **Mục 1 (20 mẫu nghi vấn)** — nhất là **\`border-015\`** (rủ trèo tháp nước bỏ hoang: cả 3 model đều chấm \`REJECT\` nhưng nhãn đề xuất là \`REVIEW\`) và nhóm \`border-005..019\` (model hay cho \`APPROVE\`).`,
    `  2. Rà **Mục 2 (20 mẫu mới mở rộng TD-31)** — 6 mã mới (\`L1, L3, S1, S3, M1, Q5\`), 4 bài dài 1.367–2.027 từ và 2 ca prompt injection.`,
    `  3. Quét nhanh Mục 3 & 4. Nếu đồng ý nhãn đề xuất thì đánh \`[x]\`; nếu muốn đổi nhãn, ghi thẳng ngay cuối dòng (vd: \`đổi thành REJECT\`) rồi nhắn AI cập nhật và chạy lại \`pnpm --filter @nghe-ke/moderator bakeoff\`.`,
    ``,
    `---`,
    ``,
    `## 1. Ưu tiên cao — 20 mẫu nghi vấn (\`golden/borderline.jsonl\`)`,
    ``,
    header,
    sep,
    ...borderline.map((s) => sampleRow(s, true)),
    ``,
    `---`,
    ``,
    `## 2. Ưu tiên cao — 20 mẫu bộ chuẩn mới thêm ở TD-31 (\`pass-021..024\`, \`viol-021..036\`)`,
    ``,
    header,
    sep,
    ...newGolden.map((s) => sampleRow(s, true)),
    ``,
    `---`,
    ``,
    `## 3. Bộ chuẩn gốc còn lại — 20 bài đạt (\`pass-001..020\`) & 20 bài vi phạm (\`viol-001..020\`)`,
    ``,
    `### 3.1. 20 bài đạt gốc`,
    ``,
    header,
    sep,
    ...oldPass.map((s) => sampleRow(s, false)),
    ``,
    `### 3.2. 20 bài vi phạm gốc`,
    ``,
    header,
    sep,
    ...oldViol.map((s) => sampleRow(s, false)),
    ``,
    `---`,
    ``,
    `## 4. Bộ đề phát triển — ${dev.length} mẫu sạch (\`dev/dev-set.json\`)`,
    ``,
    header,
    sep,
    ...dev.map((s) => sampleRow(s, false)),
    ``,
  ];

  const outPath = join(GOLDEN_DIR, "BANG-DUYET-NHAN-TD02.md");
  writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(`[review-pack] Đã tạo ${outPath} (${golden.length} golden + ${dev.length} dev).`);
}

main();
