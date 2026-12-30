import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeCanonicalPassportSummary, VIETNAM_PROVINCES } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChronicleProfileView } from "../src/components/chronicle/ChronicleProfileView";
import { ChronicleWorkspace } from "../src/components/chronicle/ChronicleWorkspace";
import { CURATED_CHRONICLE_STORIES } from "../src/components/chronicle/data/curated-fallback";
import { buildLanternTrails } from "../src/components/chronicle/data/lantern-trails";
import { Passport34View } from "../src/components/chronicle/Passport34View";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "..");

const SCAN_DIRS = [
  path.join(WEB_ROOT, "src/components/chronicle"),
  path.join(WEB_ROOT, "src/components/demo"),
  path.join(WEB_ROOT, "src/app/demo/chronicle"),
  path.join(WEB_ROOT, "src/app/demo"),
];

const BANNED_HEX_REGEX =
  /#(?:0f141b|111827|121417|0a0d12|161a22|1c2026|f59e0b|fbbf24)\b|0x(?:0a0d12|161a22|f59e0b|fbbf24)\b/i;

const BANNED_UI_STRINGS = [
  "20đ Đốm Lửa",
  "Mở miễn phí 0đ",
  "Máy chủ sẵn sàng",
  "phát luồng từ máy chủ",
  "Đổi IP",
  "34 đơn vị hành chính",
  "BIÊN TẬP THỰC ĐỊA",
  "Tự động lưu nháp mỗi 5 giây",
  "TÌM FULL ĐỊA DANH",
  "Dấu Đêm Hôm Nay",
  "Quẻ Đêm 3D",
];

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function collectFiles(dir: string, out: Set<string>): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const st = statSync(fullPath);
    if (st.isDirectory()) {
      collectFiles(fullPath, out);
    } else if (/\.(ts|tsx|css)$/.test(entry)) {
      out.add(fullPath);
    }
  }
}

describe("docs/DESIGN_RULES.md Guard — @nghe-ke/web (/demo Chronicle)", () => {
  it("không chứa màu slate/navy/neon cấm và không lộ chuỗi dev/AI-slop ngoài sanitizer phòng vệ", () => {
    const files = new Set<string>();
    for (const dir of SCAN_DIRS) {
      collectFiles(dir, files);
    }
    expect(files.size).toBeGreaterThan(10);

    for (const file of files) {
      const rel = path.relative(WEB_ROOT, file).replace(/\\/g, "/");
      const raw = readFileSync(file, "utf8");
      const code = stripComments(raw);

      expect(code, `${rel} chứa mã màu cấm theo docs/DESIGN_RULES.md`).not.toMatch(BANNED_HEX_REGEX);

      for (const banned of BANNED_UI_STRINGS) {
        if (rel === "src/components/chronicle/ChronicleWorkspace.tsx") {
          // Loại trừ regex lọc lỗi phòng vệ trên 1 dòng sanitizer nếu có
          const linesWithoutSanitizer = code
            .split(/\r?\n/)
            .filter((line) => !/\.test\(/.test(line))
            .join("\n");
          expect(
            linesWithoutSanitizer.toLowerCase(),
            `${rel} chứa chuỗi cấm "${banned}"`,
          ).not.toContain(banned.toLowerCase());
        } else {
          expect(code.toLowerCase(), `${rel} chứa chuỗi cấm "${banned}"`).not.toContain(
            banned.toLowerCase(),
          );
        }
      }
    }
  });

  it("ChronicleWorkspace mặc định mở Giấy Dó (data-theme='day') và chỉ render RadioMiniDock khi !readerOpen && !radioOpen", () => {
    const html = renderToStaticMarkup(React.createElement(ChronicleWorkspace));
    expect(html).toContain('data-theme="day"');

    const workspaceSrc = stripComments(
      readFileSync(path.join(WEB_ROOT, "src/components/chronicle/ChronicleWorkspace.tsx"), "utf8"),
    );
    expect(workspaceSrc).toContain("useState<DemoTheme>(\"day\")");
    expect(workspaceSrc).toContain("!readerOpen && !radioOpen");
    expect(workspaceSrc).toContain("<RadioMiniDock");
  });

  it("Passport34View và ChronicleProfileView hiển thị chính xác cùng 1 số X/34 từ computeCanonicalPassportSummary", () => {
    const unlockedIds = new Set(CURATED_CHRONICLE_STORIES.slice(0, 4).map((s) => s.id));
    const passport = {
      visited: 2,
      total: 34 as const,
      provinces: VIETNAM_PROVINCES.map((p) => ({
        province_code: p.code,
        name: p.name,
        stamped: p.code === "01" || p.code === "48",
        count: p.code === "01" || p.code === "48" ? 1 : 0,
        first_stamped_at: p.code === "01" ? "2026-12-20T12:00:00Z" : null,
      })),
    };
    const canonicalSummary = computeCanonicalPassportSummary({
      stories: CURATED_CHRONICLE_STORIES,
      unlockedStoryIds: unlockedIds,
      passportEntries: passport.provinces,
    });
    const expectedRatio = `${canonicalSummary.illuminatedCount}/34`;
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);

    const passportHtml = renderToStaticMarkup(
      React.createElement(Passport34View, {
        theme: "day",
        segment: "passport",
        onChangeSegment: () => {},
        stories: CURATED_CHRONICLE_STORIES,
        wallet: { dom_lua_balance: 40, dom_lua_cap: 300 },
        passport,
        passportSummary: canonicalSummary,
        trails,
        streakDays: 3,
        questsData: null,
        claimingQuestCode: null,
        onClaimQuest: () => {},
        onSelectStory: () => {},
        onSelectProvince: () => {},
        onGoToMap: () => {},
      }),
    );

    const profileHtml = renderToStaticMarkup(
      React.createElement(ChronicleProfileView, {
        theme: "day",
        onChangeTheme: () => {},
        reducedMotionPreview: false,
        onToggleReducedMotion: () => {},
        displayName: "Lữ Khách Việt",
        username: "lu_khach",
        unlockedCount: unlockedIds.size,
        currentStreak: 3,
        wallet: { dom_lua_balance: 40, dom_lua_cap: 300 },
        ledger: [],
        passport,
        passportSummary: canonicalSummary,
        stories: CURATED_CHRONICLE_STORIES,
        trails,
        onOpenPassport: () => {},
        onOpenArtifacts: () => {},
        onOpenQuests: () => {},
      }),
    );

    expect(passportHtml).toContain(expectedRatio);
    expect(profileHtml).toContain(expectedRatio);
    expect(passportHtml).not.toContain("20đ Đốm Lửa");
    expect(profileHtml).not.toContain("20đ Đốm Lửa");
  });
});
