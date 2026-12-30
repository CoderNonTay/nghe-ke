import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const MOBILE_ROOT = join(__dirname, "..");

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx|json)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

describe("@nghe-ke/mobile — DESIGN_RULES.md anti-regression guard (TD-68)", () => {
  const files = [
    ...collectTsFiles(join(MOBILE_ROOT, "src")),
    ...collectTsFiles(join(MOBILE_ROOT, "app")),
  ].filter((f) => !f.endsWith("bundle-html.ts") && !f.endsWith("maplibre-mobile-assets.json"));

  it("không còn màu slate/navy bị cấm hoặc vàng neon #F59E0B", () => {
    const bannedHexes = ["#0F141B", "#111827", "#121417", "#0A0D12", "#161A22", "#1C2026", "#F59E0B", "#FBBF24"];
    for (const file of files) {
      const content = readFileSync(file, "utf8").toUpperCase();
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      for (const hex of bannedHexes) {
        expect(content, `${rel} không được chứa màu cấm ${hex}`).not.toContain(hex);
      }
    }
  });

  it("không còn chuỗi kỹ thuật/nhãn gây nhiễu hoặc WelcomeGuideModal", () => {
    const bannedStrings = [
      "WelcomeGuideModal",
      "Máy chủ sẵn sàng",
      "phát luồng từ máy chủ",
      "34 đơn vị hành chính",
      "BIÊN TẬP THỰC ĐỊA",
      "Tự động lưu nháp mỗi 5 giây trên thiết bị của bạn",
      "TÌM FULL ĐỊA DANH",
      "20đ Đốm Lửa",
      "Đủ điều kiện mở miễn phí · Mở miễn phí 0đ",
    ];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      const rel = relative(MOBILE_ROOT, file).replace(/\\/g, "/");
      for (const str of bannedStrings) {
        expect(content, `${rel} không được chứa chuỗi cấm "${str}"`).not.toContain(str);
      }
    }

    const radioSrc = readFileSync(join(MOBILE_ROOT, "src/features/audio/NightRadioSheet.tsx"), "utf8");
    expect(radioSrc).not.toContain("Đổi IP");
    expect(radioSrc).not.toContain("Ẩn IP");
  });

  it("cả Pocket và Profile đều dùng chung computeCanonicalPassportSummary để đồng bộ X/34", () => {
    const pocketTab = readFileSync(join(MOBILE_ROOT, "app/(tabs)/pocket.tsx"), "utf8");
    const profileTab = readFileSync(join(MOBILE_ROOT, "app/(tabs)/profile.tsx"), "utf8");
    expect(pocketTab).toContain("computeCanonicalPassportSummary");
    expect(profileTab).toContain("computeCanonicalPassportSummary");
    expect(profileTab).toContain("appPocketRepo.listStories");
  });

  it("ThemeProvider mặc định Giấy Dó ('day') khi mở app lần đầu", () => {
    const providerSrc = readFileSync(join(MOBILE_ROOT, "src/theme/ThemeProvider.tsx"), "utf8");
    expect(providerSrc).toContain('return "day";');
  });
});
