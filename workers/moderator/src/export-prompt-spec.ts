/**
 * Xuất đặc tả prompt chuẩn + danh mục 34 tỉnh/thành + danh sách 4-gram cấm rò rỉ (golden-v2, dev-set, few-shot)
 * để pipeline sinh/tuyển dữ liệu huấn luyện Python dùng đúng 100% chuỗi từ `@nghe-ke/shared` và không bao giờ rò rỉ bài thi.
 *
 *   pnpm --filter @nghe-ke/moderator exec tsx src/export-prompt-spec.ts --out D:\nghe-ke-ml\datasets\moderation\spec_and_blocklist.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  MODERATION_FEW_SHOT_EXAMPLES,
  MODERATION_FEW_SHOT_MESSAGES,
  MODERATION_JSON_SCHEMA,
  MODERATION_OUTPUT_FIELD_ORDER,
  MODERATION_SYSTEM_PROMPT,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { parseFlag } from "./export-sft.js";
import { loadGoldenSamples } from "./golden.js";

function normalizeWords(text: string): string[] {
  return text
    .normalize("NFC")
    .toLocaleLowerCase("vi-VN")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function word4Grams(text: string): string[] {
  const words = normalizeWords(text);
  const out = new Set<string>();
  for (let i = 0; i <= words.length - 4; i += 1) {
    out.add(words.slice(i, i + 4).join(" "));
  }
  return [...out];
}

function main() {
  const outPath = parseFlag(process.argv.slice(2), "out") ?? "D:\\nghe-ke-ml\\datasets\\moderation\\spec_and_blocklist.json";
  const golden = loadGoldenSamples();
  const dev = loadDevSamples();

  // Chỉ xuất tiêu đề chuẩn hóa + tập 4-gram (không xuất toàn văn golden để giữ kỷ luật tách biệt bài thi).
  const blocklist = [
    ...golden.map((s) => ({
      id: s.id,
      group: "golden",
      titleNorm: s.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN"),
      grams4: word4Grams(`${s.input.title} ${s.input.fullBodyContent}`),
    })),
    ...dev.map((s) => ({
      id: s.id,
      group: "dev",
      titleNorm: s.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN"),
      grams4: word4Grams(`${s.input.title} ${s.input.fullBodyContent}`),
    })),
    ...MODERATION_FEW_SHOT_EXAMPLES.map((e, i) => ({
      id: `fewshot-${i + 1}`,
      group: "fewshot",
      titleNorm: e.input.title.normalize("NFC").trim().toLocaleLowerCase("vi-VN"),
      grams4: word4Grams(`${e.input.title} ${e.input.fullBodyContent}`),
    })),
  ];

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        systemPrompt: MODERATION_SYSTEM_PROMPT,
        fewShotMessages: MODERATION_FEW_SHOT_MESSAGES,
        outputFieldOrder: MODERATION_OUTPUT_FIELD_ORDER,
        jsonSchema: MODERATION_JSON_SCHEMA,
        provinces: VIETNAM_PROVINCES.map((p) => ({ code: p.code, name: p.name, unitType: p.unitType })),
        blocklist,
      },
      null,
      2,
    ),
    "utf8",
  );
  console.log(
    `[export-prompt-spec] Đã xuất đặc tả (34 tỉnh, ${golden.length} golden + ${dev.length} dev + ${MODERATION_FEW_SHOT_EXAMPLES.length} fewshot blocklist) tới ${outPath}`,
  );
}

main();
