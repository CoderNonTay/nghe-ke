import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { FeedStory, StoryFull, StoryPreview } from "@nghe-ke/shared";
import {
  ARTIFACT_CATALOG,
  BUSINESS_RULES,
  DEFAULT_MAP_LAYER_VISIBILITY,
  PROVINCE_GAZETTEER_CATALOG,
  REGIONAL_SEAL_CATALOG,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DemoPage from "../src/app/demo/page";
import { ChronicleComposeView } from "../src/components/chronicle/ChronicleComposeView";
import { ChronicleFeedView } from "../src/components/chronicle/ChronicleFeedView";
import { ChronicleMapStage } from "../src/components/chronicle/ChronicleMapStage";
import { ChronicleProfileView } from "../src/components/chronicle/ChronicleProfileView";
import { ChronicleReaderStage } from "../src/components/chronicle/ChronicleReaderStage";
import { ChronicleTopBar } from "../src/components/chronicle/ChronicleTopBar";
import {
  CHRONICLE_CITY_PRESETS,
  CHRONICLE_FLAT_PITCH,
  CHRONICLE_FOCUS_PITCH,
  CHRONICLE_FOCUS_ZOOM,
  CHRONICLE_OVERVIEW_ZOOM,
  computeChronicleCameraPadding,
  computeChronicleOverviewPadding,
  resolveVnVectorTileStyleUrl,
} from "../src/components/chronicle/data/camera";
import {
  handleCardTiltPointerLeave,
  handleCardTiltPointerMove,
} from "../src/components/chronicle/data/card-tilt";
import { CURATED_CHRONICLE_STORIES } from "../src/components/chronicle/data/curated-fallback";
import {
  applyMapLayerVisibilityPaint,
  buildFocusLanternGeoJson,
  buildLacquerAtlasStyle,
  buildTrailGeoJson,
  buildUnlockedPoolsGeoJson,
  CHRONICLE_DEM_GRID_URL,
  CHRONICLE_LAYER_PROVINCE_PLINTHS,
  CHRONICLE_LAYER_UNLOCKED_POOL_INNER,
  CHRONICLE_LAYER_UNLOCKED_POOL_OUTER,
  CHRONICLE_LAYER_URBAN_LANDMARKS_3D,
  CHRONICLE_UNLOCKED_POOLS_SOURCE_ID,
  CHRONICLE_URBAN_PEDESTALS_SOURCE_ID,
} from "../src/components/chronicle/data/lacquer-map-style";
import {
  buildLanternTrails,
  computeTrailBounds,
  formatTrailStopRoman,
} from "../src/components/chronicle/data/lantern-trails";
import {
  extractBestPostcardQuote,
  formatSealProvinceLabel,
  POSTCARD_HEIGHT,
  POSTCARD_WIDTH,
  resolveVietnamCanhLabel,
} from "../src/components/chronicle/data/postcard-renderer";
import {
  getProvinceSealMotifDescription,
  getProvinceSealMotifId,
  getProvinceSealMotifName,
  RegionalSealGlyph,
} from "../src/components/chronicle/data/RegionalSealGlyphs";
import {
  PROVINCE_ARTWORK_MAP,
  resolveStoryArtwork,
  STORY_ARTWORK_ASSETS,
} from "../src/components/chronicle/data/story-artwork";
import {
  buildUrbanLandmarkPedestalsGeoJson,
  type UrbanManifest,
} from "../src/components/chronicle/data/urban-pack-loader";
import {
  formatMapAwakeSubtitle,
  getVietnamCanhInfo,
} from "../src/components/chronicle/data/vietnam-time";
import { LanternTrailBar } from "../src/components/chronicle/LanternTrailBar";
import { Medallion3DWeb } from "../src/components/chronicle/Medallion3DWeb";
import { MemoryPostcardModal } from "../src/components/chronicle/MemoryPostcardModal";
import {
  MobileImmersiveStage,
  type MobileImmersiveStageProps,
  MobileMapHud,
  MobileTabBar,
} from "../src/components/chronicle/MobileImmersiveStage";
import {
  NightOracleModal,
  pickOracleStories,
} from "../src/components/chronicle/NightOracleModal";
import { Passport34View } from "../src/components/chronicle/Passport34View";
import { ProvinceGazetteerDrawer } from "../src/components/chronicle/ProvinceGazetteerDrawer";
import { StoryDiscoveryDock } from "../src/components/chronicle/StoryDiscoveryDock";
import { RadioMiniDock } from "../src/components/demo/RadioAudioPlayer";
import {
  CHRONICLE_THREE_CUSTOM_LAYER_ID,
  CHRONICLE_THREE_LANDMARKS,
  ChronicleThreeMapLayer,
} from "../src/components/chronicle/three/ChronicleThreeMapLayer";
import { isWebGl2Available } from "../src/components/chronicle/three/ThreeCanvasHost";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  CHRONICLE_TAB_LABELS,
  CHRONICLE_TAB_ORDER,
  VIETNAM_REGIONS,
} from "../src/components/chronicle/types";
import {
  HOLD_TO_UNLOCK_MS,
  WaxSealRitualWeb,
} from "../src/components/chronicle/WaxSealRitualWeb";
import { LT_AUDIO_ENABLED } from "../src/components/demo/motion/lt-motion";

const WEB_ROOT = path.resolve(import.meta.dirname, "..");
const CHRONICLE_CSS_DIR = path.join(WEB_ROOT, "src/app/demo/chronicle");
const CHRONICLE_COMPONENTS_DIR = path.join(WEB_ROOT, "src/components/chronicle");

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

function makePreviewFromFeed(story: FeedStory, unlocked: boolean): StoryPreview {
  return {
    id: story.id,
    slug: story.slug,
    title: story.title,
    category: story.category,
    origin_declaration: story.origin_declaration,
    location_type: story.location_type,
    lat: story.lat,
    lng: story.lng,
    unlock_radius_m: story.unlock_radius_m,
    province_code: story.province_code,
    province_name: story.province_name,
    ward_code: null,
    ward_display_name: story.ward_display_name,
    place_label: story.place_label,
    hook_preview: story.hook_preview_content,
    word_count: story.word_count,
    reading_time_sec: story.reading_time_sec,
    cover_image_url: story.cover_image_url,
    author: story.author,
    reaction_count: story.reaction_count,
    comment_count: story.comment_count,
    published_at: story.published_at,
    viewer: {
      unlock_state: unlocked ? "UNLOCKED" : "LOCKED",
      unlock_method: unlocked ? "DOM_LUA" : null,
      stamp_label: null,
      my_reaction: story.viewer.my_reaction,
      bookmarked: story.viewer.bookmarked,
    },
    unlock_options: {
      dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
    },
  };
}

describe("Web /demo Chronicle Rebuild (Dư Địa Chí Đêm Sương)", () => {
  it("dỡ bỏ hoàn toàn studio-v2, app/demo/v2, CSS cũ và 6 file v1 thừa", () => {
    expect(existsSync(path.join(WEB_ROOT, "src/components/studio-v2"))).toBe(false);
    expect(existsSync(path.join(WEB_ROOT, "src/app/demo/v2"))).toBe(false);
    for (const oldCss of [
      "demo.css",
      "mobile-studio.css",
      "lt-atmosphere.css",
      "lt-map.css",
      "lt-reader.css",
      "lt-shell.css",
      "lt-showcase.css",
      "lt-tabs.css",
      "lt-tokens.css",
    ]) {
      expect(existsSync(path.join(WEB_ROOT, "src/app/demo", oldCss))).toBe(false);
    }
    for (const oldV1 of [
      "NgheKeDemoWorkspace.tsx",
      "StudioShowcaseFrame.tsx",
      "LieuTraiAtmosphere.tsx",
      "MobileTabScreens.tsx",
      "StoryReaderDrawer.tsx",
      "WaxSeal.tsx",
    ]) {
      expect(existsSync(path.join(WEB_ROOT, "src/components/demo", oldV1))).toBe(false);
    }
  });

  it("đủ 6 stylesheet Chronicle và không có transition: all, !important, scale(0) hay ease-in trần", () => {
    const cssFiles = readdirSync(CHRONICLE_CSS_DIR).filter((name) => name.endsWith(".css"));
    expect(cssFiles.sort()).toEqual([
      "chronicle-map.css",
      "chronicle-reader.css",
      "chronicle-rituals.css",
      "chronicle-shell.css",
      "chronicle-tokens.css",
      "chronicle-views.css",
    ]);

    for (const file of cssFiles) {
      const content = readFileSync(path.join(CHRONICLE_CSS_DIR, file), "utf8");
      expect(content).not.toMatch(/transition\s*:\s*all\b/i);
      expect(content).not.toContain("!important");
      expect(content).not.toMatch(/scale\(\s*0\s*\)/i);
      expect(content).not.toMatch(/\bease-in\b(?!-out)/i);
      expect(content).not.toMatch(/#22c55e|#166534|34,\s*197,\s*94|22,\s*101,\s*52/i);
    }

    const tokensCss = readFileSync(path.join(CHRONICLE_CSS_DIR, "chronicle-tokens.css"), "utf8");
    expect(tokensCss).toContain("--text-ink: var(--chr-ink)");
    expect(tokensCss).toContain("--chr-jade: #8cbab2;");

    const mapCss = readFileSync(path.join(CHRONICLE_CSS_DIR, "chronicle-map.css"), "utf8");
    expect(mapCss).toContain(".chr-trail-bar.is-mobile");
    expect(mapCss).toMatch(/\.chr-trail-bar__current-roman\s*\{[^}]*white-space:\s*nowrap/s);

    const passportSource = readFileSync(
      path.join(CHRONICLE_COMPONENTS_DIR, "Passport34View.tsx"),
      "utf8",
    );
    expect(passportSource).toContain("Đã thắp từ xa");
    expect(tokensCss).toContain("--chr-jade: #2a5c55;");
    expect(tokensCss).toMatch(/\.chr-root :where\(h1, h2, h3, h4\)[\s\S]*color:\s*var\(--chr-ink\)/);
    expect(tokensCss).toContain(":where(.chr-root p, .chr-root span, .chr-root label, .chr-root legend)");

    const ritualsCss = readFileSync(path.join(CHRONICLE_CSS_DIR, "chronicle-rituals.css"), "utf8");
    expect(ritualsCss).toMatch(/\.chr-oracle-card__face--front\s*\{[\s\S]*rotateY\(0deg\)/);
    expect(ritualsCss).toMatch(/\.chr-oracle-card__face--back\s*\{[\s\S]*rotateY\(180deg\)/);

    const readerCss = readFileSync(path.join(CHRONICLE_CSS_DIR, "chronicle-reader.css"), "utf8");
    expect(readerCss).toContain("--chr-reader-ink");
    expect(readerCss).toContain("var(--chr-reader-size");

    const viewsCss = readFileSync(path.join(CHRONICLE_CSS_DIR, "chronicle-views.css"), "utf8");
    expect(viewsCss).toMatch(/\.chr-mobile-sheet\s*\{[\s\S]*top:\s*0;/);
    expect(viewsCss).toContain("flex-wrap: wrap;");
    expect(viewsCss).toMatch(/\.chr-medal3d__face--back\s*\{[^}]*padding:\s*28px\s+26px\s+24px/s);
    expect(viewsCss).toContain(".chr-medal3d__back-kicker");
  });

  it("components/chronicle không chứa URL bản đồ ngoài, không lưu lịch sử vị trí, không Phase 1B, không render ảnh /art/*.webp và bật Audio từ máy chủ", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);
    const files = collectFiles(CHRONICLE_COMPONENTS_DIR).filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(src).not.toMatch(/cartocdn|unpkg\.com|protomaps|openstreetmap\.org|mapbox\.com/i);
      expect(src).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
      expect(src).not.toMatch(/Xu Vàng|Ngọc Kể|\bVIP\b/i);
      expect(codeOnly).not.toMatch(/\/art\/[^"'\s]+\.webp/i);
      expect(codeOnly).not.toMatch(/<img\b/i);
    }
    const readerSrc = readFileSync(path.join(CHRONICLE_COMPONENTS_DIR, "ChronicleReaderStage.tsx"), "utf8");
    expect(readerSrc).toContain("StoryRadioPlayerCard");
    const workspaceSrc = readFileSync(path.join(CHRONICLE_COMPONENTS_DIR, "ChronicleWorkspace.tsx"), "utf8");
    expect(workspaceSrc).toContain("RadioMiniDock");
  });

  it("giữ đúng 5 tab điều hướng chính và 34 tỉnh/thành (15 Bắc, 11 Trung, 8 Nam)", () => {
    expect(CHRONICLE_TAB_ORDER).toEqual(["map", "feed", "compose", "passport", "profile"]);
    expect(CHRONICLE_TAB_ORDER.map((id) => CHRONICLE_TAB_LABELS[id])).toEqual([
      "Bản Đồ",
      "Bảng Tin",
      "Kể Chuyện",
      "Túi Ký Ức",
      "Hồ Sơ",
    ]);
    expect(Object.values(CHRONICLE_CANONICAL_CATEGORIES)).toEqual([
      "Văn hóa – Lịch sử",
      "Chuyện phố phường",
      "Truyền thuyết – Bí ẩn",
    ]);

    const totalFromRegions = VIETNAM_REGIONS.reduce((acc, r) => acc + r.provinceCodes.length, 0);
    expect(totalFromRegions).toBe(34);
    expect(VIETNAM_REGIONS.map((r) => r.provinceCodes.length)).toEqual([15, 11, 8]);
    expect(VIETNAM_PROVINCES.length).toBe(34);
  });

  it("ánh xạ đủ 34/34 tỉnh/thành sang triện chữ & tọa độ (không /art/*.webp) cùng 8 mô-típ khắc gỗ SVG", () => {
    const assets = Object.values(STORY_ARTWORK_ASSETS);
    expect(assets.length).toBe(7);
    for (const asset of assets) {
      expect("src" in asset).toBe(false);
      expect(asset.monogram.length).toBeGreaterThan(0);
      expect(asset.regionBadge.length).toBeGreaterThan(0);
      expect(asset.coordLabel).toContain("°");
      expect(asset.accentDay).toMatch(/^#/);
      expect(asset.accentNight).toMatch(/^#/);
      expect(asset.accentDay.toUpperCase()).not.toBe("#166534");
      expect(asset.accentNight.toUpperCase()).not.toBe("#22C55E");
    }
    const artworkSrc = readFileSync(
      path.join(CHRONICLE_COMPONENTS_DIR, "data/story-artwork.ts"),
      "utf8",
    );
    expect(artworkSrc).not.toMatch(/#22c55e|#166534/i);
    expect(artworkSrc).toContain("#2A5C55");
    expect(artworkSrc).toContain("#8CBAB2");
    expect(Object.keys(PROVINCE_ARTWORK_MAP).length).toBe(34);

    for (const province of VIETNAM_PROVINCES) {
      const resolved = resolveStoryArtwork({ province_code: province.code });
      expect("src" in resolved).toBe(false);
      expect(resolved.monogram.length).toBeGreaterThan(0);
      expect(resolved.provinceBadge).toBe(province.name);
      expect(resolved.coordLabel).toContain("°N");
      expect(resolved.coordLabel).toContain("°E");
      const motifId = getProvinceSealMotifId(province.code);
      expect(motifId.length).toBeGreaterThan(0);
      expect(getProvinceSealMotifName(province.code).length).toBeGreaterThan(0);
      expect(getProvinceSealMotifDescription(province.code).length).toBeGreaterThan(0);
      const glyphHtml = renderToStaticMarkup(
        React.createElement(RegionalSealGlyph, { provinceCode: province.code }),
      );
      expect(glyphHtml).toContain("<svg");
      expect(glyphHtml).not.toMatch(/\/art\/|\.webp|<img\b/i);
    }
  });

  it("ChronicleWorkspace mặc định bản đồ 2D cổ phẳng 0° (TD-60, bật nghiêng 3D 40° tùy chọn), camera phố 12.2 và style lacquer/antique tự chủ", () => {
    expect(CHRONICLE_FLAT_PITCH).toBe(0);
    expect(CHRONICLE_FOCUS_ZOOM).toBe(12.2);
    expect(CHRONICLE_OVERVIEW_ZOOM).toBe(5.15);
    expect(CHRONICLE_FOCUS_PITCH).toBe(40);
    const workspaceSrc = readFileSync(
      path.join(CHRONICLE_COMPONENTS_DIR, "ChronicleWorkspace.tsx"),
      "utf8",
    );
    expect(workspaceSrc).toContain("const [pitchEnabled, setPitchEnabled] = useState(false);");
    expect(workspaceSrc).toContain("DEFAULT_ANTIQUE_MAP_ART_STYLE");
    expect(CHRONICLE_CITY_PRESETS.length).toBe(6);
    expect(CHRONICLE_CITY_PRESETS.map((p) => p.buttonLabel)).toEqual([
      "Hà Nội",
      "Huế",
      "Đà Nẵng",
      "Hội An",
      "Đà Lạt",
      "TP.HCM",
    ]);
    expect(resolveVnVectorTileStyleUrl()).toBeNull();

    const pad = computeChronicleCameraPadding({
      dockCollapsed: false,
      isMobileLayout: false,
      viewport: { width: 1440, height: 900 },
    });
    expect(pad.left).toBeGreaterThan(300);

    const overviewPad = computeChronicleOverviewPadding({
      dockCollapsed: true,
      isMobileLayout: false,
      viewport: { width: 1440, height: 900 },
    });
    expect(overviewPad.top).toBeGreaterThan(40);

    const nightStyle = buildLacquerAtlasStyle("night");
    const dayStyle = buildLacquerAtlasStyle("day");
    expect(nightStyle.version).toBe(8);
    expect(dayStyle.version).toBe(8);
    expect(JSON.stringify(nightStyle)).not.toMatch(/cartocdn|unpkg|protomaps|openstreetmap/i);
    expect(CHRONICLE_UNLOCKED_POOLS_SOURCE_ID).toBe("v2-unlocked-pools");
    expect(CHRONICLE_LAYER_UNLOCKED_POOL_OUTER).toBe("v2-unlocked-pool-outer");
    expect(CHRONICLE_LAYER_UNLOCKED_POOL_INNER).toBe("v2-unlocked-pool-inner");
    expect(CHRONICLE_URBAN_PEDESTALS_SOURCE_ID).toBe("chr-urban-pedestals");
    expect(CHRONICLE_LAYER_URBAN_LANDMARKS_3D).toBe("chr-urban-landmarks-3d");
    expect(CHRONICLE_LAYER_PROVINCE_PLINTHS).toBe("chr-province-plinths");

    expect(CHRONICLE_URBAN_PEDESTALS_SOURCE_ID in nightStyle.sources).toBe(true);
    const layerIds = nightStyle.layers.map((l) => l.id);
    const plinthIdx = layerIds.indexOf(CHRONICLE_LAYER_PROVINCE_PLINTHS);
    const riversIdx = layerIds.indexOf("rivers");
    const provincesLineIdx = layerIds.indexOf("provinces-line");
    const sovereigntyIdx = layerIds.indexOf("sovereignty-islands");
    const landmarks3dIdx = layerIds.indexOf(CHRONICLE_LAYER_URBAN_LANDMARKS_3D);
    const parkLayer = nightStyle.layers.find((l) => l.id === "chr-urban-parks");
    const plinthLayer = nightStyle.layers[plinthIdx];
    const landmark3dLayer = nightStyle.layers[landmarks3dIdx];

    expect(plinthIdx).toBeGreaterThanOrEqual(0);
    expect(plinthIdx).toBeLessThan(riversIdx);
    expect(plinthIdx).toBeLessThan(provincesLineIdx);
    expect(plinthIdx).toBeLessThan(sovereigntyIdx);
    expect(plinthLayer?.type).toBe("fill-extrusion");
    expect(landmark3dLayer?.type).toBe("fill-extrusion");
    expect(landmarks3dIdx).toBeLessThan(sovereigntyIdx);
    expect(parkLayer?.type).toBe("fill");

    const manifestRaw = readFileSync(
      path.join(WEB_ROOT, "public/maps/urban/manifest.json"),
      "utf8",
    );
    const manifest = JSON.parse(manifestRaw) as UrbanManifest;
    const pedestals = buildUrbanLandmarkPedestalsGeoJson(manifest, 12.2);
    expect(pedestals.features.length).toBeGreaterThan(10);
    for (const feat of pedestals.features) {
      expect(feat.geometry.type).toBe("Polygon");
      expect(feat.geometry.coordinates[0]?.length).toBeGreaterThanOrEqual(9);
      expect(feat.properties.height).toBeGreaterThanOrEqual(14);
      expect(feat.properties.height).toBeLessThanOrEqual(36);
      expect(["heritage", "bridge", "district"]).toContain(feat.properties.kind);
    }
    expect(buildUrbanLandmarkPedestalsGeoJson(manifest, 5.15).features.length).toBe(0);

    const poolsGeo = buildUnlockedPoolsGeoJson([
      { id: "s1", lat: 21.0285, lng: 105.8542, viewer_unlocked: true },
      { id: "s2", lat: 16.4637, lng: 107.5909, viewer_unlocked: false },
    ]);
    expect(poolsGeo.features.length).toBe(1);

    const focusGeo = buildFocusLanternGeoJson({
      id: "s1",
      category: "CULTURE_HISTORY",
      lat: 21.0285,
      lng: 105.8542,
    });
    expect(focusGeo.features.length).toBe(1);
  });

  it("Signature #1 & #3: Canh Giờ UTC+7 và 5 Cung Đường Đèn Lồng hoạt động chuẩn", () => {
    const midnight = getVietnamCanhInfo(new Date("2026-10-12T17:00:00Z")); // 00:00 UTC+7
    expect(midnight.canhLabel).toContain("Canh");
    expect(midnight.isNightHour).toBe(true);
    expect(formatMapAwakeSubtitle(18, new Date("2026-10-12T17:00:00Z"))).toContain("18");

    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);
    expect(trails.length).toBe(5);
    for (const trail of trails) {
      expect(trail.stops.length).toBeGreaterThanOrEqual(2);
      const geo = buildTrailGeoJson(trail);
      expect(geo.features.length).toBe(1);
      expect(computeTrailBounds(trail)).not.toBeNull();
    }
    expect(formatTrailStopRoman(1)).toBe("I");
    expect(formatTrailStopRoman(5)).toBe("V");

    const firstTrail = trails[0];
    if (!firstTrail) {
      throw new Error("Expected at least one lantern trail");
    }
    const barHtml = renderToStaticMarkup(
      React.createElement(LanternTrailBar, {
        trails,
        activeTrail: firstTrail,
        selectedStoryId: firstTrail.stops[0]?.story.id ?? null,
        onSelectTrail: () => {},
        onFocusStop: () => {},
      }),
    );
    expect(barHtml).toContain(firstTrail.title);
    expect(barHtml).toContain("Chặng trước");
    expect(barHtml).toContain("Chặng kế");

    const mobileBarHtml = renderToStaticMarkup(
      React.createElement(LanternTrailBar, {
        trails,
        activeTrail: firstTrail,
        selectedStoryId: firstTrail.stops[0]?.story.id ?? null,
        isMobileLayout: true,
        onSelectTrail: () => {},
        onFocusStop: () => {},
      }),
    );
    expect(mobileBarHtml).toContain("chr-trail-bar chr-glass is-mobile");
  });

  it("Signature #2 & #4: Quẻ Đêm rút 3 tỉnh khác nhau ưu tiên truyện khóa & Bưu Thiếp 9:16 1080×1920", () => {
    const picks = pickOracleStories(CURATED_CHRONICLE_STORIES, 42);
    expect(picks.length).toBe(3);
    const provinces = new Set(picks.map((s) => s.province_code));
    expect(provinces.size).toBe(3);

    const oracleHtml = renderToStaticMarkup(
      React.createElement(NightOracleModal, {
        open: true,
        theme: "night",
        stories: CURATED_CHRONICLE_STORIES,
        onClose: () => {},
        onFollowStory: () => {},
      }),
    );
    expect(oracleHtml).toContain("Quẻ Đêm");
    expect(oracleHtml).toContain("Quẻ I");
    expect(oracleHtml).toContain("Quẻ II");
    expect(oracleHtml).toContain("Quẻ III");
    expect(oracleHtml).toContain("Xóc lại ống quẻ");

    expect(POSTCARD_WIDTH).toBe(1080);
    expect(POSTCARD_HEIGHT).toBe(1920);
    expect(formatSealProvinceLabel("Thành phố Hà Nội")).toBe("HÀ NỘI");
    expect(resolveVietnamCanhLabel(new Date("2026-10-12T17:00:00Z")).length).toBeGreaterThan(0);
    expect(
      extractBestPostcardQuote("Một câu đầu tiên đủ ngắn để trích dẫn lên bưu thiếp."),
    ).toContain("Một câu đầu tiên");

    const postcardHtml = renderToStaticMarkup(
      React.createElement(MemoryPostcardModal, {
        payload: {
          kind: "story",
          title: "Đèn phố Hàng Bạc",
          quote: "Ánh đèn dầu hắt qua mái ngói rêu phong.",
          placeLabel: "Phố Hàng Bạc · Hà Nội",
          provinceCode: "01",
          provinceName: "Thành phố Hà Nội",
          categoryLabel: "Văn hóa – Lịch sử",
        },
        defaultTheme: "night",
        onClose: () => {},
      }),
    );
    expect(postcardHtml).toContain("In Bưu Thiếp Ký Ức 9:16");
    expect(postcardHtml).toContain("1080×1920");
    expect(postcardHtml).toContain("Tải ảnh PNG (9:16)");
  });

  it("Bí mật DOM 80% khi chưa mở khóa & Nghi thức ấn sáp 950ms + nút Chạm để khai ấn", () => {
    expect(HOLD_TO_UNLOCK_MS).toBe(950);
    const lockedSample =
      CURATED_CHRONICLE_STORIES.find((s) => s.viewer.unlock_state === "LOCKED") ??
      CURATED_CHRONICLE_STORIES[1];
    if (!lockedSample) {
      throw new Error("Expected a curated story fixture");
    }
    const secretMarker = "BI_MAT_80_PHAN_TRAM_KHONG_DUOC_LO_TRONG_DOM";
    const previewLocked = makePreviewFromFeed(lockedSample, false);

    const lockedHtml = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "night",
        isMobileLayout: false,
        reducedMotion: false,
        selectedFeedStory: lockedSample,
        preview: previewLocked,
        fullStory: null,
        nearbyNextStories: [],
        loadingPreview: false,
        loadingFull: false,
        unlockBusy: null,
        unlockFeedback: null,
        domLuaBalance: 45,
        isAuthenticated: true,
        comments: [],
        commentZone: "spoiler",
        loadingComments: false,
        postingComment: false,
        onClose: () => {},
        onChangeCommentZone: () => {},
        onUnlockRemote: () => {},
        onUnlockGps: () => {},
        onReact: () => {},
        onToggleBookmark: () => {},
        onPostComment: async () => true,
        onSelectNextStory: () => {},
        onOpenQuests: () => {},
      }),
    );

    expect(lockedHtml).toContain("Còn 80% câu chuyện phía sau niêm phong");
    expect(lockedHtml).toContain("Chạm để khai ấn");
    expect(lockedHtml).not.toContain(secretMarker);
    expect(lockedHtml).not.toContain("Nghe truyện");

    const unlockedFull: StoryFull = {
      id: lockedSample.id,
      body: `${lockedSample.hook_preview_content}\n\n${secretMarker}`,
      source_note: "Ghi chép điền dã đêm đông.",
    };

    const unlockedHtml = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "night",
        isMobileLayout: false,
        reducedMotion: false,
        selectedFeedStory: {
          ...lockedSample,
          viewer: { ...lockedSample.viewer, unlock_state: "UNLOCKED" },
        },
        preview: makePreviewFromFeed(lockedSample, true),
        fullStory: unlockedFull,
        nearbyNextStories: [],
        candidateStories: CURATED_CHRONICLE_STORIES,
        activeTrail: buildLanternTrails(CURATED_CHRONICLE_STORIES)[0] ?? null,
        illuminatedProvinces: ["01", "48"],
        loadingPreview: false,
        loadingFull: false,
        unlockBusy: null,
        unlockFeedback: null,
        domLuaBalance: 45,
        isAuthenticated: true,
        comments: [],
        commentZone: "spoiler",
        loadingComments: false,
        postingComment: false,
        onClose: () => {},
        onChangeCommentZone: () => {},
        onUnlockRemote: () => {},
        onUnlockGps: () => {},
        onReact: () => {},
        onToggleBookmark: () => {},
        onPostComment: async () => true,
        onSelectNextStory: () => {},
        onOpenQuests: () => {},
        onOpenPostcard: () => {},
      }),
    );
    expect(unlockedHtml).toContain(secretMarker);
    expect(unlockedHtml).toContain("In bưu thiếp");
    expect(unlockedHtml).toContain("Cung Đường &amp; Truyện quanh đây");
    expect(unlockedHtml).toMatch(/Bắc|Đông|Nam|Tây/);

    const sealHtml = renderToStaticMarkup(
      React.createElement(WaxSealRitualWeb, {
        method: "remote",
        onMethodChange: () => {},
        busy: false,
        disabled: false,
        fractured: false,
        balanceDomLua: 45,
        onConfirm: () => {},
      }),
    );
    expect(sealHtml).toContain("Giữ để mở niêm phong…");
    expect(sealHtml).toContain("Chạm để khai ấn");
  });

  it("Signature #5 & #6 + các view Feed, Compose, Profile sạch Phase 1B & giữ Hoàng Sa/Trường Sa", () => {
    const passportBaseProps = {
      theme: "night" as const,
      onChangeSegment: () => {},
      stories: CURATED_CHRONICLE_STORIES,
      wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
      passport: {
        visited: 2,
        total: 34 as const,
        provinces: VIETNAM_PROVINCES.map((p) => ({
          province_code: p.code,
          name: p.name,
          stamped: p.code === "01" || p.code === "48",
          count: p.code === "01" || p.code === "48" ? 1 : 0,
          first_stamped_at: p.code === "01" ? "2026-10-01T12:00:00Z" : null,
        })),
      },
      questsData: {
        date: "2026-10-12",
        streak: {
          current_streak: 3,
          target_streak: 7,
          last_checkin_date: "2026-10-12",
        },
        wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
        quests: [
          {
            code: "DAILY_CHECKIN",
            title: "Thắp đèn mỗi đêm",
            reward_dom_lua: 10,
            daily_limit: 1,
            claimed_today: 0,
            eligible: true,
            completed: false,
          },
          {
            code: "REWARDED_AD",
            title: "Quảng cáo Phase 1B",
            reward_dom_lua: 15,
            daily_limit: 1,
            claimed_today: 0,
            eligible: true,
            completed: false,
          },
        ],
      },
      claimingQuestCode: null,
      onClaimQuest: () => {},
      onSelectStory: () => {},
      onSelectProvince: () => {},
      onGoToMap: () => {},
    };

    const passportHtml = renderToStaticMarkup(
      React.createElement(Passport34View, { ...passportBaseProps, segment: "passport" }),
    );
    expect(passportHtml).toContain("34 Tỉnh/Thành Đóng Triện");
    expect(passportHtml).toContain("Bắc Bộ");
    expect(passportHtml).toContain("Trung Bộ &amp; Tây Nguyên");
    expect(passportHtml).toContain("Nam Bộ");

    const questsHtml = renderToStaticMarkup(
      React.createElement(Passport34View, { ...passportBaseProps, segment: "quests" }),
    );
    expect(questsHtml).toContain("Thắp đèn mỗi đêm");
    expect(questsHtml).not.toContain("REWARDED_AD");
    expect(questsHtml).not.toContain("Quảng cáo Phase 1B");

    const feedHtml = renderToStaticMarkup(
      React.createElement(ChronicleFeedView, {
        theme: "night",
        stories: CURATED_CHRONICLE_STORIES as FeedStory[],
        loading: false,
        selectedStoryId: null,
        activeProvinceCode: "ALL",
        focusCoords: { lat: 21.0285, lng: 105.8542 },
        dailyCheckin: {
          currentStreak: 3,
          targetStreak: 7,
          rewardDomLua: 5,
          eligible: true,
          completedToday: false,
          claiming: false,
        },
        onSelectStory: () => {},
        onSelectProvince: () => {},
        onOpenOracle: () => {},
      }),
    );
    expect(feedHtml).toContain("Bảng Tin Truyện");
    expect(feedHtml).toContain("Văn hóa – Lịch sử");
    expect(feedHtml).not.toContain("Dấu Đêm Hôm Nay");
    expect(feedHtml).not.toContain("Quẻ Đêm 3D");

    const dockHtml = renderToStaticMarkup(
      React.createElement(StoryDiscoveryDock, {
        theme: "night",
        collapsed: false,
        loadingFeed: false,
        focusLabel: "Hà Nội Cổ · Hồ Gươm",
        featuredRow: CURATED_CHRONICLE_STORIES[0]
          ? { story: CURATED_CHRONICLE_STORIES[0], distanceKm: 0.4 }
          : null,
        storyRows: CURATED_CHRONICLE_STORIES.slice(0, 4).map((story, idx) => ({
          story,
          distanceKm: idx + 0.4,
        })),
        totalVisibleCount: 4,
        categoryFilter: "ALL",
        activeProvinceInfo: null,
        selectedStoryId: null,
        hoveredStoryId: null,
        scanning: false,
        trails: buildLanternTrails(CURATED_CHRONICLE_STORIES),
        activeTrailId: null,
        dailyCheckin: {
          currentStreak: 3,
          targetStreak: 7,
          rewardDomLua: 5,
          eligible: true,
          completedToday: false,
          claiming: false,
        },
        illuminatedCount: 3,
        totalProvinces: 34,
        onClaimDailyCheckin: () => {},
        onToggleCollapsed: () => {},
        onChangeCategory: () => {},
        onClearProvinceFilter: () => {},
        onResetOverview: () => {},
        onHoverStory: () => {},
        onOpenStory: () => {},
        onScanNearby: () => {},
        onSelectTrail: () => {},
        onOpenOracle: () => {},
      }),
    );
    expect(dockHtml).not.toContain("Dấu Đêm Hôm Nay");
    expect(dockHtml).not.toContain("Quẻ Đêm 3D");
    expect(dockHtml).toContain("3/34 tỉnh sáng đèn");

    expect(REGIONAL_SEAL_CATALOG).toHaveLength(34);
    const hanoiEntry = REGIONAL_SEAL_CATALOG.find((e) => e.code === "01");
    expect(hanoiEntry).toBeDefined();
    const medalStampedHtml = renderToStaticMarkup(
      React.createElement(Medallion3DWeb, {
        provinceCode: "01",
        provinceName: "TP. Hà Nội",
        stamped: true,
        visitedAtLabel: "Đóng triện 20/12/2026",
        storyCount: 4,
        onOpenPostcard: () => {},
      }),
    );
    expect(medalStampedHtml).toContain("Thực địa · Triện Son Ta");
    expect(medalStampedHtml).not.toContain("0đ");
    expect(medalStampedHtml).toContain("Lật mặt sau");
    expect(medalStampedHtml).toContain("In Bưu Thiếp 9:16");
    if (hanoiEntry) {
      expect(medalStampedHtml).toContain(hanoiEntry.loreSummary);
    }

    const medalRemoteHtml = renderToStaticMarkup(
      React.createElement(Medallion3DWeb, {
        provinceCode: "46",
        provinceName: "TP. Huế",
        stamped: false,
        remoteIlluminated: true,
        visitedAtLabel: "Chưa đặt chân",
        storyCount: 3,
      }),
    );
    expect(medalRemoteHtml).toContain("Đã thắp từ xa · Ánh Vàng Quỳ");

    const medalReducedHtml = renderToStaticMarkup(
      React.createElement(Medallion3DWeb, {
        provinceCode: "01",
        provinceName: "TP. Hà Nội",
        stamped: true,
        visitedAtLabel: "Đóng triện 20/12/2026",
        storyCount: 4,
        reducedMotion: true,
      }),
    );
    expect(medalReducedHtml).toContain("Chạm Lật mặt sau để xem hồ sơ vùng đất");
    expect(medalReducedHtml).toContain('data-back="false"');
    expect(medalReducedHtml).toContain("Lật mặt sau");

    const styleStore = new Map<string, string>();
    const mockTarget = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
      style: {
        setProperty: (key: string, val: string) => styleStore.set(key, val),
        removeProperty: (key: string) => styleStore.delete(key),
      },
    } as unknown as HTMLElement;

    handleCardTiltPointerMove(
      {
        currentTarget: mockTarget,
        clientX: 200,
        clientY: 0,
      } as unknown as React.PointerEvent<HTMLElement>,
      true,
    );
    expect(styleStore.size).toBe(0);

    handleCardTiltPointerMove(
      {
        currentTarget: mockTarget,
        clientX: 200,
        clientY: 0,
      } as unknown as React.PointerEvent<HTMLElement>,
      false,
    );
    expect(styleStore.get("--chr-mx")).toBe("100.0%");
    expect(styleStore.get("--chr-my")).toBe("0.0%");
    expect(styleStore.get("--chr-rx")).toBe("5.50deg");
    expect(styleStore.get("--chr-ry")).toBe("5.50deg");

    handleCardTiltPointerLeave({
      currentTarget: mockTarget,
    } as unknown as React.PointerEvent<HTMLElement>);
    expect(styleStore.size).toBe(0);

    const topBarReducedHtml = renderToStaticMarkup(
      React.createElement(ChronicleTopBar, {
        activeTab: "map",
        theme: "night",
        canhLabel: "Canh Hai",
        pitchEnabled: false,
        reducedMotion: true,
        mobileImmersive: false,
        showMobileToggle: true,
        tabDots: {},
        onSelectTab: () => {},
        onToggleTheme: () => {},
        onTogglePitch: () => {},
        onToggleMobileImmersive: () => {},
        onOpenSearch: () => {},
      }),
    );
    expect(topBarReducedHtml).toContain("Nghe Kể");
    expect(topBarReducedHtml).not.toContain("Bật góc nghiêng 3D");

    const composeHtml = renderToStaticMarkup(
      React.createElement(ChronicleComposeView, {
        isAuthenticated: true,
        defaultProvinceCode: "01",
        onSubmitStory: async () => ({
          id: "new-1",
          job_id: null,
          status: "PENDING_MODERATION",
        }),
        onDoneGoMap: () => {},
      }),
    );
    expect(composeHtml).toContain("Đóng triện gửi duyệt");
    expect(composeHtml).not.toContain("Podcast");

    const profileHtml = renderToStaticMarkup(
      React.createElement(ChronicleProfileView, {
        theme: "night",
        onChangeTheme: () => {},
        reducedMotionPreview: false,
        onToggleReducedMotion: () => {},
        displayName: "Người Thắp Đèn",
        username: "thapden",
        unlockedCount: 3,
        currentStreak: 2,
        wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
        ledger: [],
        passport: null,
        onOpenPassport: () => {},
        onOpenQuests: () => {},
      }),
    );
    expect(profileHtml).toContain("Đốm Lửa");
    expect(profileHtml).toContain("Giảm chuyển động");
    expect(profileHtml).not.toMatch(/Xu Vàng|Ngọc Kể|\bVIP\b/i);

    const MobileStageWrapper = MobileImmersiveStage as React.ComponentType<
      Omit<MobileImmersiveStageProps, "children"> & { readonly children?: React.ReactNode }
    >;
    const mobileImmersiveHtml = renderToStaticMarkup(
      React.createElement(
        MobileStageWrapper,
        {
          theme: "night",
          inDesktopFrame: true,
          onExitMobileImmersive: () => {},
        },
        React.createElement(
          React.Fragment,
          null,
          React.createElement(ChronicleMapStage, {
            theme: "night",
            stories: CURATED_CHRONICLE_STORIES,
            allStories: CURATED_CHRONICLE_STORIES,
            provinceClusters: [],
            selectedProvinceCode: "01",
            selectedStory: null,
            hoveredStoryId: null,
            flyTarget: null,
            dockCollapsed: true,
            isMobileLayout: true,
            pitchEnabled: true,
            lightPoolsEnabled: true,
            reducedMotion: false,
            scanning: false,
            scanResult: null,
            scanAnchorLabel: null,
            mapFocus: { source: "preset", label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
            trails: [],
            activeTrailId: null,
            onFocusChange: () => {},
            onVisibleStoriesChange: () => {},
            onHoverStory: () => {},
            onSelectStory: () => {},
            onOpenStoryReader: () => {},
            onSelectProvince: () => {},
            onSelectSovereignty: () => {},
            onResetOverview: () => {},
            onRequestSoftGps: () => {},
            onDismissScanResult: () => {},
            onSelectNearbyStoryId: () => {},
            onToggleLightPools: () => {},
            onSelectTrail: () => {},
          }),
          React.createElement(MobileMapHud, {
            theme: "night",
            mapFocus: { source: "preset", label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
            reducedMotion: false,
            detent: "peek",
            hidden: false,
            loadingFeed: false,
            storyRows: CURATED_CHRONICLE_STORIES.slice(0, 4).map((story, idx) => ({
              story,
              distanceKm: idx + 0.5,
            })),
            categoryFilter: "ALL",
            selectedStoryId: null,
            scanning: false,
            trails: [],
            activeTrailId: null,
            dailyCheckin: {
              currentStreak: 3,
              targetStreak: 7,
              rewardDomLua: 5,
              eligible: true,
              completedToday: false,
              claiming: false,
            },
            illuminatedCount: 7,
            totalProvinces: 34,
            onClaimDailyCheckin: () => {},
            onToggleTheme: () => {},
            onOpenSearch: () => {},
            onOpenOracle: () => {},
            onResetOverview: () => {},
            onSelectCity: () => {},
            onDetentChange: () => {},
            onChangeCategory: () => {},
            onOpenStory: () => {},
            onScanNearby: () => {},
            onSelectTrail: () => {},
          }),
          React.createElement(MobileTabBar, {
            activeTab: "map",
            tabDots: {},
            onSelectTab: () => {},
          }),
        ),
      ),
    );
    expect(mobileImmersiveHtml).toContain("390×844");
    expect(mobileImmersiveHtml).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    expect(mobileImmersiveHtml).toContain("Quần đảo Trường Sa (Việt Nam)");
    expect(mobileImmersiveHtml).not.toContain("Dấu Đêm Hôm Nay");
    expect(mobileImmersiveHtml).not.toContain("Mở 0đ");
    expect(mobileImmersiveHtml).toContain("Thoát Mobile");
  });

  it("SSR DemoPage xuất đủ điều hướng 5 tab, Quần đảo Hoàng Sa/Trường Sa, Giấy Dó mặc định và sạch chữ cấm", () => {
    const html = renderToStaticMarkup(React.createElement(DemoPage));
    expect(html).toContain('data-theme="day"');
    expect(html).toContain('aria-label="Điều hướng 5 tab chính Nghe Kể"');
    expect(html).toContain("Bản Đồ");
    expect(html).toContain("Bảng Tin");
    expect(html).toContain("Kể Chuyện");
    expect(html).toContain("Túi Ký Ức");
    expect(html).toContain("Hồ Sơ");
    expect(html).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    expect(html).toContain("Quần đảo Trường Sa (Việt Nam)");
    expect(html).toContain("Lớp bản đồ");
    expect(html).toContain("Chế độ Mobile");
    expect(html).not.toContain("Dấu Đêm Hôm Nay");
    expect(html).not.toContain("Quẻ Đêm 3D");
    expect(html).toContain('data-art-style="hybrid"');
    expect(html).not.toContain("Chuyển 3D 40°");
    expect(html).not.toContain("Bật góc nghiêng 3D");

    expect(html).toContain('data-mini-dock="false"');
    expect(html).not.toContain("nk-radio-mini-pill");
    const activeDockHtml = renderToStaticMarkup(
      React.createElement(RadioMiniDock, {
        open: false,
        activeTab: "horror",
        selectedVoiceId: "bac-nam",
        onChangeVoice: () => {},
        onToggleOpen: () => {},
        onChangeTab: () => {},
        onClose: () => {},
        onDismiss: () => {},
      }),
    );
    expect(activeDockHtml).toContain("Đài Nghe Kể");
    expect(activeDockHtml).toContain("5 giọng");
    expect(html).not.toContain("Bản đồ vector nội bộ");
    expect(html).not.toMatch(/\/art\/[^"'\s]+\.webp|<img\b/i);
    expect(html).not.toMatch(/Xu Vàng|Ngọc Kể|63 tỉnh|quận\/huyện|\bVIP\b|FUZZY_ZONE|HTTP 403/i);
  });

  it("M4 Three.js 3D Map Layer: WebGL2 guard an toàn, 0 console.error, style.load re-attach & layer switcher", () => {
    expect(CHRONICLE_DEM_GRID_URL).toBe("/maps/vietnam-dem-grid.json");
    expect(existsSync(path.join(WEB_ROOT, "public/maps/vietnam-dem-grid.json"))).toBe(true);
    expect(CHRONICLE_THREE_CUSTOM_LAYER_ID).toBe("chr-three-3d-layer");
    expect(CHRONICLE_THREE_LANDMARKS.some((l) => l.id === "hai-dang-hoang-sa")).toBe(true);
    expect(CHRONICLE_THREE_LANDMARKS.some((l) => l.id === "hai-dang-truong-sa")).toBe(true);
    expect(CHRONICLE_THREE_LANDMARKS.some((l) => l.id === "thap-rua")).toBe(true);
    expect(CHRONICLE_THREE_LANDMARKS.some((l) => l.id === "ngo-mon")).toBe(true);

    expect(isWebGl2Available()).toBe(false);

    const threeDir = path.join(CHRONICLE_COMPONENTS_DIR, "three");
    const threeFiles = collectFiles(threeDir).filter((f) => /\.(ts|tsx)$/.test(f));
    expect(threeFiles.length).toBe(6);
    for (const file of threeFiles) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toMatch(/console\.error/);
      expect(src).not.toMatch(/#22c55e|#166534/i);
      expect(src).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
    }

    const layer = new ChronicleThreeMapLayer(
      {
        fromLngLat: ([lng, lat], altitude = 0) => ({
          x: (lng + 180) / 360,
          y: (90 - lat) / 180,
          z: altitude,
          meterInMercatorCoordinateUnits: () => 2.5e-8,
        }),
      },
      {
        theme: "night",
        stories: CURATED_CHRONICLE_STORIES,
        activeTrail: buildLanternTrails(CURATED_CHRONICLE_STORIES)[0] ?? null,
        selectedStoryId: null,
        hoveredStoryId: null,
        mapLayers: DEFAULT_MAP_LAYER_VISIBILITY,
        reducedMotion: false,
      },
    );

    const mockMap = {
      getCanvas: () => ({}) as HTMLCanvasElement,
      getZoom: () => 12.2,
      triggerRepaint: () => {},
    };
    // Non-WebGL2 context must fail cleanly without throwing or logging console.error
    layer.onAdd(mockMap, {} as WebGLRenderingContext);
    layer.render({} as WebGLRenderingContext, new Array(16).fill(0));
    layer.onRemove();

    const painted: Array<[string, string, unknown]> = [];
    applyMapLayerVisibilityPaint(
      { setPaintProperty: (l, p, v) => painted.push([l, p, v]) },
      "night",
      { ...DEFAULT_MAP_LAYER_VISIBILITY, terrain3d: false, fogOfWar: false },
      true,
    );
    expect(painted.some(([l, , v]) => l === CHRONICLE_LAYER_PROVINCE_PLINTHS && v === 0)).toBe(true);
    expect(painted.some(([l, , v]) => l === CHRONICLE_LAYER_UNLOCKED_POOL_OUTER && v === 0)).toBe(true);

    const mapStageSrc = readFileSync(
      path.join(CHRONICLE_COMPONENTS_DIR, "ChronicleMapStage.tsx"),
      "utf8",
    );
    expect(mapStageSrc).toContain("CHRONICLE_MAX_PITCH = 58");
    expect(mapStageSrc).toContain("dragRotate: true");
    expect(mapStageSrc).toContain("touchPitch: true");
    expect(mapStageSrc).toContain("attachThreeLayer()");
    expect(mapStageSrc).toMatch(/map\.on\("style\.load"[\s\S]*attachThreeLayer\(\)/);
    expect(mapStageSrc).toContain("Lớp bản đồ");
    expect(mapStageSrc).toContain("buildAntiqueUserBeaconSvg");
    expect(mapStageSrc).toContain("Xem Dư Địa Chí");
  });

  it("M4 Multi-Layer: Gazetteer 34 tỉnh, Tủ Hiện Vật 12 món, Trail Clue Stepper, Journey Notebook & Reader Marginalia", () => {
    expect(PROVINCE_GAZETTEER_CATALOG).toHaveLength(34);
    expect(ARTIFACT_CATALOG).toHaveLength(12);

    const gazetteerDaNang = renderToStaticMarkup(
      React.createElement(ProvinceGazetteerDrawer, {
        open: true,
        provinceCode: "48",
        theme: "night",
        stories: CURATED_CHRONICLE_STORIES,
        passport: null,
        onClose: () => {},
        onSelectProvinceCode: () => {},
        onFlyToLandmark: () => {},
        onSelectStory: () => {},
      }),
    );
    expect(gazetteerDaNang).toContain("Dư Địa Chí 34 Tỉnh/Thành");
    expect(gazetteerDaNang).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    expect(gazetteerDaNang).not.toMatch(/63 tỉnh|quận\/huyện|<img\b|\.webp/i);

    const gazetteerKhanhHoa = renderToStaticMarkup(
      React.createElement(ProvinceGazetteerDrawer, {
        open: true,
        provinceCode: "56",
        theme: "day",
        stories: CURATED_CHRONICLE_STORIES,
        passport: null,
        onClose: () => {},
        onSelectProvinceCode: () => {},
        onFlyToLandmark: () => {},
        onSelectStory: () => {},
      }),
    );
    expect(gazetteerKhanhHoa).toContain("Quần đảo Trường Sa (Việt Nam)");

    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);
    const firstTrail = trails[0];
    if (!firstTrail) throw new Error("Expected lantern trail");
    const trailHtml = renderToStaticMarkup(
      React.createElement(LanternTrailBar, {
        trails,
        activeTrail: firstTrail,
        selectedStoryId: firstTrail.stops[0]?.story.id ?? null,
        onSelectTrail: () => {},
        onFocusStop: () => {},
        onInspectArtifact: () => {},
      }),
    );
    expect(trailHtml).toContain("Lộ trình manh mối");
    expect(trailHtml).toContain("Soi hiện vật 3D");

    const artifactsHtml = renderToStaticMarkup(
      React.createElement(Passport34View, {
        theme: "night",
        segment: "artifacts",
        onChangeSegment: () => {},
        stories: CURATED_CHRONICLE_STORIES,
        wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
        passport: null,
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
    expect(artifactsHtml).toContain("Tủ Hiện Vật 3D");
    for (const art of ARTIFACT_CATALOG) {
      expect(artifactsHtml).toContain(art.title);
    }
    expect(artifactsHtml).not.toMatch(/Xu Vàng|Ngọc Kể|\bVIP\b|REWARDED_AD|\.webp|<img\b/i);

    const profileHtml = renderToStaticMarkup(
      React.createElement(ChronicleProfileView, {
        theme: "night",
        onChangeTheme: () => {},
        reducedMotionPreview: false,
        onToggleReducedMotion: () => {},
        displayName: "Người Thắp Đèn",
        username: "thapden",
        unlockedCount: 3,
        currentStreak: 3,
        wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
        ledger: [],
        passport: null,
        stories: CURATED_CHRONICLE_STORIES,
        trails,
        postcardArchive: [
          {
            id: "pc-1",
            kind: "story",
            title: "Bưu thiếp Thăng Long",
            provinceCode: "01",
            provinceName: "Thành phố Hà Nội",
            quote: "Ánh đèn phố cổ",
            createdAt: "2026-12-26T12:00:00.000Z",
          },
        ],
        onOpenPassport: () => {},
        onOpenArtifacts: () => {},
        onOpenQuests: () => {},
      }),
    );
    expect(profileHtml).toContain("Sổ Tay Hành Trình Lữ Khách");
    expect(profileHtml).toContain("Biển Đảo (Hoàng Sa · Trường Sa)");
    expect(profileHtml).toContain("Bưu thiếp Thăng Long");
    expect(profileHtml).toContain("Tủ Hiện Vật 3D Sưu Tầm");

    const lockedSample =
      CURATED_CHRONICLE_STORIES.find((s) => s.viewer.unlock_state === "LOCKED") ??
      CURATED_CHRONICLE_STORIES[1];
    if (!lockedSample) throw new Error("Expected locked sample");
    const readerWithMarginalia = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "night",
        isMobileLayout: false,
        reducedMotion: false,
        selectedFeedStory: lockedSample,
        preview: makePreviewFromFeed(lockedSample, false),
        fullStory: null,
        nearbyNextStories: [],
        loadingPreview: false,
        loadingFull: false,
        unlockBusy: null,
        unlockFeedback: null,
        domLuaBalance: 45,
        isAuthenticated: true,
        comments: [],
        commentZone: "spoiler",
        loadingComments: false,
        postingComment: false,
        onClose: () => {},
        onChangeCommentZone: () => {},
        onUnlockRemote: () => {},
        onUnlockGps: () => {},
        onReact: () => {},
        onToggleBookmark: () => {},
        onPostComment: async () => true,
        onSelectNextStory: () => {},
        onOpenQuests: () => {},
        onOpenGazetteer: () => {},
      }),
    );
    expect(readerWithMarginalia).toContain("Lề sách Dư Địa Chí");
    expect(readerWithMarginalia).toContain("Dư Địa Chí tỉnh");
    expect(readerWithMarginalia).not.toMatch(/\/art\/[^"'\s]+\.webp|<img\b/i);
  });
});
