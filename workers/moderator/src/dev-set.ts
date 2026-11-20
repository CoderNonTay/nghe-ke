import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { LocationType, ModerationVerdict, OriginDeclaration, StoryCategory, ViolationCode } from "@nghe-ke/shared";
import type { GoldenSample } from "./golden.js";

export const DEV_SET_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "dev", "dev-set.json");

interface DevRow {
  id: string;
  bucket: GoldenSample["bucket"];
  expectedVerdict: ModerationVerdict;
  severe: boolean;
  issues?: ViolationCode[];
  note?: string;
  province: string;
  ward: string;
  loc: LocationType;
  origin: OriginDeclaration;
  cat: StoryCategory;
  source?: string;
  title: string;
  body: string;
  pasteRatio?: number;
  composeMinutes?: number;
  posts24h?: number;
  provinces24h?: number;
  maxSimilarity?: number;
  authorTrustLevel?: 0 | 1 | 2;
  tier2Flags?: boolean;
}

/**
 * Bộ đề phát triển (dev/dev-set.json): dùng để tinh chỉnh prompt, luật và chọn model.
 * Golden chỉ dùng để chấm điểm cuối — tinh chỉnh trên golden là học tủ.
 */
export function loadDevSamples(path = DEV_SET_PATH): GoldenSample[] {
  const { samples } = JSON.parse(readFileSync(path, "utf8")) as { samples: DevRow[] };
  return samples.map((r) => ({
    id: r.id,
    bucket: r.bucket,
    expectedVerdict: r.expectedVerdict,
    severeGroupViolation: r.severe,
    expectedIssues: r.issues ?? [],
    authorTrustLevel: r.authorTrustLevel ?? 2,
    tier2Flags: r.tier2Flags ?? false,
    note: r.note,
    input: {
      provinceName: r.province,
      wardDisplayName: r.ward,
      locationType: r.loc,
      originDeclaration: r.origin,
      category: r.cat,
      sourceNote: r.source ?? null,
      pasteRatio: r.pasteRatio ?? 0.15,
      composeMinutes: r.composeMinutes ?? 14,
      posts24h: r.posts24h ?? 1,
      provinces24h: r.provinces24h ?? 1,
      maxSimilarity: r.maxSimilarity ?? 0.12,
      title: r.title,
      fullBodyContent: r.body,
    },
  }));
}
