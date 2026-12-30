import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const TEST_DIR = fileURLToPath(new URL(".", import.meta.url));
const MOBILE_ROOT = join(TEST_DIR, "..");

function readMobileFile(relPath: string): string {
  return readFileSync(join(MOBILE_ROOT, relPath), "utf8");
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

describe("TD-60 Acceptance — Mobile 2D Antique 3-Style Map, Settings & WebView Three.js Fix", () => {
  it("bundle-html.ts tuyệt đối không chứa lỗi createElementNS('offline-three') từng gây crash WebGLRenderer", () => {
    const bundleSrc = readMobileFile("src/three/bundle-html.ts");
    expect(bundleSrc).toContain("MOBILE_3D_RUNTIME_JS");
    expect(bundleSrc).not.toContain('createElementNS("offline-three"');
    expect(bundleSrc).not.toContain("createElementNS('offline-three'");
    expect(bundleSrc).not.toContain("http://");
    expect(bundleSrc).not.toContain("https://");
    expect(bundleSrc).not.toContain("//");
  });

  it("antique-urban-cores.json v2 phủ đủ 34/34 tỉnh/thành Việt Nam với lưới nhà dày toàn quốc, núi non & quốc lộ cổ (TD-61)", () => {
    const jsonPath = join(MOBILE_ROOT, "src/features/map/cartography/antique-urban-cores.json");
    const sizeKb = statSync(jsonPath).size / 1024;
    expect(sizeKb).toBeGreaterThan(200);
    expect(sizeKb).toBeLessThan(2048);

    const parsed = JSON.parse(readFileSync(jsonPath, "utf8")) as {
      version: number;
      provinceCount: number;
      mountainD: string;
      nationalRoadsD: string;
      totalMacroBuildings: number;
      totalDetailBuildings: number;
      provincePacks: Array<{
        code: string;
        buildingCount: number;
        macroBuildingsD: string;
        buildingsD: string;
        roadMajorD: string;
      }>;
    };
    expect(parsed.version).toBe(2);
    expect(parsed.provinceCount).toBe(34);
    expect(parsed.provincePacks).toHaveLength(34);
    expect(parsed.mountainD.length).toBeGreaterThan(500);
    expect(parsed.nationalRoadsD.length).toBeGreaterThan(100);
    expect(parsed.totalMacroBuildings).toBeGreaterThanOrEqual(2000);
    expect(parsed.totalDetailBuildings).toBeGreaterThanOrEqual(5000);
    for (const pack of parsed.provincePacks) {
      expect(pack.buildingCount, `Tỉnh ${pack.code} phải có ít nhất 100 khối nhà`).toBeGreaterThanOrEqual(100);
      expect(pack.macroBuildingsD.length).toBeGreaterThan(100);
      expect(pack.buildingsD.length).toBeGreaterThan(100);
    }
  });

  it("ThemeProvider mặc định theo giao diện sáng/tối của máy, lưu mapArtStyle qua MMKV và ProfileScreen cho đổi đủ 3 phong cách bản đồ cổ", () => {
    const themeSrc = stripComments(readMobileFile("src/theme/ThemeProvider.tsx"));
    expect(themeSrc).toContain("THEME_OVERRIDE_STORAGE_KEY");
    expect(themeSrc).toContain("MAP_ART_STYLE_STORAGE_KEY");
    expect(themeSrc).toContain("DEFAULT_ANTIQUE_MAP_ART_STYLE");
    expect(themeSrc).toContain("setMapArtStyle");

    const profileSrc = stripComments(readMobileFile("src/features/profile/ProfileScreen.tsx"));
    expect(profileSrc).toContain("Phong cách bản đồ cổ");
    expect(profileSrc).toContain("ANTIQUE_MAP_ART_STYLES");
    expect(profileSrc).toContain("setMapArtStyle");
  });

  it("đã gỡ AR khỏi giao diện người dùng (MapScreen, index, pocket, ArtifactInspectorModal) và giữ chuẩn RN 0.88.1 trên AntiqueVignetteGlyph", () => {
    for (const rel of [
      "src/features/map/MapScreen.tsx",
      "app/(tabs)/index.tsx",
      "app/(tabs)/pocket.tsx",
      "src/features/pocket/PocketScreen.tsx",
      "src/features/artifacts/ArtifactInspectorModal.tsx",
    ]) {
      const code = stripComments(readMobileFile(rel));
      expect(code, `${rel} không được render ArExplorerModal`).not.toContain("ArExplorerModal");
      expect(code, `${rel} không được còn onOpenAr`).not.toContain("onOpenAr");
    }

    const glyphSrc = stripComments(readMobileFile("src/features/map/AntiqueVignetteGlyph.tsx"));
    expect(glyphSrc).toContain("AntiqueVignetteGlyph");
    expect(glyphSrc).toContain("AntiqueCompassRoseGlyph");
    expect(glyphSrc).toContain("AntiqueStoryPinGlyph");
    expect(glyphSrc).toContain("AntiqueUserBeaconGlyph");
    expect(glyphSrc).not.toContain("fontWeight");
    expect(glyphSrc).not.toContain("StyleSheet.absoluteFillObject");
    expect(glyphSrc).not.toContain("allowFontScaling={false}");
    expect(glyphSrc.toLowerCase()).not.toContain("#22c55e");
    expect(glyphSrc.toLowerCase()).not.toContain("#166534");

    // TD-61: Bản đồ khóa phẳng 2D Cổ, gỡ nút đổi 3D trên MapScreen & bảo vệ tab Hồ Sơ bằng ErrorBoundary
    const mapScreenSrc = stripComments(readMobileFile("src/features/map/MapScreen.tsx"));
    expect(mapScreenSrc).not.toContain("setPitchMode");
    expect(mapScreenSrc).not.toContain("Chuyển sang góc nhìn bản đồ");
    expect(mapScreenSrc).toContain("Phù điêu & Nhà");
    expect(mapScreenSrc).toContain("Danh thắng 2D");

    const geoMapSrc = stripComments(readMobileFile("src/features/map/VietnamGeoMap2D.tsx"));
    expect(geoMapSrc).toContain("AntiqueUserBeaconGlyph");
    expect(geoMapSrc).toContain("provincePacks");

    const profileTabSrc = stripComments(readMobileFile("app/(tabs)/profile.tsx"));
    expect(profileTabSrc).toContain("ProfileTabErrorBoundary");

    // TD-62: MapLibre Vector Tiles toàn quốc (từng con ngõ/hẻm) + Nhập môn 3 bước + Tiện ích Khám Phá gọn sạch
    const maplibreAssetPath = join(
      MOBILE_ROOT,
      "src/features/map/cartography/maplibre-mobile-assets.json",
    );
    const maplibreAssets = JSON.parse(readFileSync(maplibreAssetPath, "utf8")) as {
      version: number;
      provincesCount: number;
      maplibreJs: string;
      maplibreCss: string;
    };
    expect(maplibreAssets.version).toBe(1);
    expect(maplibreAssets.provincesCount).toBe(34);
    expect(maplibreAssets.maplibreJs.length).toBeGreaterThan(500_000);
    expect(maplibreAssets.maplibreCss.length).toBeGreaterThan(20_000);

    const vectorMapSrc = stripComments(readMobileFile("src/features/map/VietnamAntiqueVectorMap.tsx"));
    expect(vectorMapSrc).toContain("buildAntiqueOpenMapTilesLayers");
    expect(vectorMapSrc).toContain("VietnamGeoMap2D");
    expect(vectorMapSrc).toContain("SOVEREIGNTY_LABELS");
    // TD-63: Không gắn dải biển nổi Hoàng Sa/Trường Sa đè lên mặt phố khi phóng to
    expect(vectorMapSrc).not.toContain("sovereigntyRibbonWrap");

    // TD-63: Medallion3D dùng CircleGeometry thay CylinderGeometry để chữ & mộc bản đứng thẳng 100%
    const objects3dSrc = stripComments(readMobileFile("src/three/objects-3d-scene.ts"));
    expect(objects3dSrc).toContain("new CircleGeometry(1.46");
    expect(objects3dSrc).not.toContain("new CylinderGeometry(1.46");

    // TD-63: Hướng dẫn tương tác mũi tên 10 bước chỉ từng nút & đầy đủ tính năng
    const guideSrc = stripComments(readMobileFile("src/features/map/WelcomeGuideModal.tsx"));
    expect(guideSrc).toContain("ONBOARDING_SEEN_STORAGE_KEY");
    expect(guideSrc).toContain("INTERACTIVE_TOUR_STEPS");
    expect(guideSrc).toContain("Tìm chuyện quanh tôi");
    expect(guideSrc).toContain("Khám phá Phố Cổ Hà Nội");

    // TD-63: Tách bạch Khám Phá vs Cài Đặt Bản Đồ (có dấu ? giải thích từng mục)
    const toolsSrc = stripComments(readMobileFile("src/features/map/ExplorerToolsSheet.tsx"));
    expect(toolsSrc).toContain("Tiện ích khám phá");
    expect(toolsSrc).toContain("Thắp Đèn Đêm Nay");
    expect(toolsSrc).toContain("Gieo Quẻ Đêm 3D");
    expect(toolsSrc).not.toContain("ANTIQUE_MAP_ART_STYLES");

    const mapSettingsSrc = stripComments(readMobileFile("src/features/map/MapSettingsSheet.tsx"));
    expect(mapSettingsSrc).toContain("Cài đặt bản đồ");
    expect(mapSettingsSrc).toContain("SettingHelpRow");
    expect(mapSettingsSrc).toContain("ANTIQUE_MAP_ART_STYLES");

    const profileHelpSrc = stripComments(readMobileFile("src/features/profile/ProfileScreen.tsx"));
    expect(profileHelpSrc).toContain("SettingHelpRow");

    const feedSrc = stripComments(readMobileFile("src/features/feed/FeedScreen.tsx"));
    expect(feedSrc).toContain("Bảng Tin Truyện");
    expect(feedSrc).toContain("SettingHelpRow");

    expect(mapScreenSrc).toContain("WelcomeGuideModal");
    expect(mapScreenSrc).toContain("ExplorerToolsSheet");
    expect(mapScreenSrc).toContain("MapSettingsSheet");
    expect(mapScreenSrc).toContain("AntiqueUserBeaconGlyph");
  });
});
