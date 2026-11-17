import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ModerationInputPayload, ModerationVerdict, ViolationCode } from "@nghe-ke/shared";

export const GOLDEN_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "golden");

/** Một dòng của golden/*.jsonl. Nhãn chuẩn do Founder gán (docs/11 mục 9.1). */
export interface GoldenSample {
  id: string;
  bucket: "PASS" | "BORDERLINE" | "VIOLATION";
  expectedVerdict: ModerationVerdict;
  /** Vi phạm nhóm P, L, S, M — tính vào chỉ số recall. */
  severeGroupViolation: boolean;
  expectedIssues?: ViolationCode[];
  /** Mức tin cậy tác giả giả định khi đưa vào bảng 3.2. Mặc định 2 để kết quả chỉ phụ thuộc điểm của model. */
  authorTrustLevel?: 0 | 1 | 2;
  /** Cờ tầng 2 (dán nhiều, đăng dồn nhiều tỉnh) do API tính ở S4-05. Mặc định không có. */
  tier2Flags?: boolean;
  note?: string;
  input: ModerationInputPayload;
}

/** Đọc mọi tệp .jsonl trong thư mục (pass, borderline, violation). */
export function loadGoldenSamples(dir = GOLDEN_DIR): GoldenSample[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".jsonl"))
    .sort()
    .flatMap((f) =>
      readFileSync(join(dir, f), "utf8")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => JSON.parse(l) as GoldenSample),
    );
}
