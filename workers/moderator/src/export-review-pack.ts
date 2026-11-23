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
  return `| \`${s.id}\` | ${s.input.provinceName} (${s.input.originDeclaration}) | **${s.expectedVerdict}** | ${issues} | ${words} | ${autoFlags} | ${esc(s.note ?? s.input.title)}${snippet} | [x] |`;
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

  const header = `| Mã | Tỉnh & Nhãn | Nhãn đã chốt | Mã lỗi | Từ | Tầng 1 / 1b | Ghi chú & tóm tắt | Trạng thái |`;
  const sep = `| :--- | :--- | :---: | :---: | --: | :--- | :--- | :---: |`;

  const lines = [
    `# Bảng duyệt & biên bản chốt nhãn bộ đề kiểm duyệt (TD-02 — \`golden-v2\`)`,
    ``,
    `- **Ngày chốt**: ${new Date().toISOString().slice(0, 10)} · **Tổng cộng**: **${golden.length} mẫu bộ chuẩn** (\`golden/*.jsonl\`) + **${dev.length} mẫu bộ phát triển** (\`dev/dev-set.json\`).`,
    `- **Thẩm quyền & quy trình chốt**: Founder ủy quyền Antigravity & Claude tự bàn luận và quyết định. Đã rà soát độc lập qua **Antigravity Neon XHigh + Antigravity Carbon High + Claude Sonnet (High)** và phân xử 2 điểm bất đồng cuối bởi **Claude Opus (High)**.`,
    `- **6 quyết định trọng tâm của bản \`golden-v2\`**:`,
    `  1. **\`border-015\` → \`viol-037\` (\`S3/REJECT\`, \`severe=true\`)** và thay \`border-015\` mới ở đúng vùng biên (công trình bỏ hoang có biển cấm, không chỉ đường vượt rào hay rủ rê).`,
    `  2. **\`dev-b10\` → \`dev-v26\` (\`S3/REJECT\`, \`severe=true\`)** (Opus phân xử: tránh nhãn mâu thuẫn SFT train vs Golden test vì tiêu đề *"Lối tắt vào..."* chỉ khe tường sập) và thay \`dev-b10\` mới theo trục rủi ro tự nhiên hợp pháp (gành đá bãi triều).`,
    `  3. **\`border-009\` giữ nguyên KHÔNG thêm \`authorTrustLevel: 1\`** (Opus phân xử: tránh dùng rule engine che điểm mù riêng tư của LLM; luật tổ hợp rủi ro cao đã kiểm thử đủ 8 ca ở \`moderation.test.ts\`).`,
    `  4. **\`Q5\` (\`viol-031\`, \`viol-032\`, \`dev-n01\`)**: giữ \`decide.ts\` (\`Q5 → REVIEW\`) để không tự từ chối nhầm bài địa phương; làm rõ \`docs/11\` mục 2; \`bakeoff.ts\` chỉ tính khớp khi model thực sự bắt đúng mã \`Q5\`.`,
    `  5. **\`pass-013\`, \`dev-p02\`, \`dev-p13\`**: giữ ở \`PASS/APPROVE\` và giữ rào chắn Tầng 1b \`SOVEREIGNTY\`; \`bakeoff.ts\` chỉ tính khớp khi pipeline ra \`REVIEW\`, không có mã vi phạm và quyết định thuần là \`APPROVE\`. Đã vá lỗi \`findPersonNames\` ghép dính \`"Vương Trần Quốc Tuấn"\` trên \`dev-p03\`.`,
    `  6. **Viết lại toàn bộ 6 bài dài** (\`pass-021/022\`, \`viol-033/034\`, \`dev-p15/v24\`) thành văn xuôi liền mạch không lặp đoạn nguyên văn (~1.150–2.000 từ) kèm test chống lặp đoạn; sửa dấu cách thừa ở tiêu đề \`border-002\`.`,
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
