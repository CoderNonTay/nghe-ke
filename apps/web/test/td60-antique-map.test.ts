import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ANTIQUE_MAP_ART_STYLES,
  ANTIQUE_VECTOR_SOURCE_ID,
  DEFAULT_MAP_LAYER_VISIBILITY,
} from "@nghe-ke/shared";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChronicleMapStage } from "../src/components/chronicle/ChronicleMapStage";
import { ChronicleProfileView } from "../src/components/chronicle/ChronicleProfileView";
import { CURATED_CHRONICLE_STORIES } from "../src/components/chronicle/data/curated-fallback";
import {
  buildLacquerAtlasStyle,
  CHRONICLE_BUILDINGS_SOURCE_ID,
  CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID,
} from "../src/components/chronicle/data/lacquer-map-style";
import { buildLanternTrails } from "../src/components/chronicle/data/lantern-trails";

const WEB_ROOT = path.resolve(import.meta.dirname, "..");

describe("TD-60 Acceptance — Web /demo 3-Style 2D Antique Cartography & Settings Switcher", () => {
  it("hanoi-buildings-core.geojson & vietnam-buildings-34.geojson tồn tại cục bộ, phủ kiến trúc công trình toàn quốc 34 tỉnh/thành (TD-61)", () => {
    const hanoiPath = path.join(WEB_ROOT, "public/maps/urban/hanoi-buildings-core.geojson");
    expect(existsSync(hanoiPath)).toBe(true);
    const hanoiParsed = JSON.parse(readFileSync(hanoiPath, "utf8")) as {
      type: string;
      features: unknown[];
    };
    expect(hanoiParsed.type).toBe("FeatureCollection");
    expect(hanoiParsed.features.length).toBeGreaterThan(10_000);

    const vn34Path = path.join(WEB_ROOT, "public/maps/urban/vietnam-buildings-34.geojson");
    expect(existsSync(vn34Path)).toBe(true);
    const vn34Parsed = JSON.parse(readFileSync(vn34Path, "utf8")) as {
      type: string;
      features: Array<{ properties?: { p?: string } }>;
    };
    expect(vn34Parsed.type).toBe("FeatureCollection");
    expect(vn34Parsed.features.length).toBeGreaterThan(5_000);
    const provincesCovered = new Set(vn34Parsed.features.map((f) => f.properties?.p).filter(Boolean));
    expect(provincesCovered.size).toBeGreaterThanOrEqual(33);
  });

  it("buildLacquerAtlasStyle dựng đủ 3 phong cách bản đồ cổ (woodblock, inkwash, hybrid) kèm lớp nhà toàn quốc 34 tỉnh & họa tiết nước/công viên", () => {
    const wb = buildLacquerAtlasStyle("day", { artStyle: "woodblock" });
    const iw = buildLacquerAtlasStyle("day", { artStyle: "inkwash" });
    const hy = buildLacquerAtlasStyle("night", { artStyle: "hybrid" });

    for (const style of [wb, iw, hy]) {
      expect(ANTIQUE_VECTOR_SOURCE_ID in style.sources).toBe(true);
      expect(CHRONICLE_BUILDINGS_SOURCE_ID in style.sources).toBe(true);
      expect(CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID in style.sources).toBe(true);
      const ids = style.layers.map((l) => l.id);
      expect(ids).toContain("ofm-road-alley");
      expect(ids).toContain("ofm-road-label-minor");
      expect(ids).toContain("ofm-buildings-fill");
      expect(ids).toContain("chr-antique-water-pattern");
      expect(ids).toContain("chr-antique-park-pattern");
      expect(ids).toContain("chr-antique-vn34-buildings-hatch");
      expect(ids).toContain("chr-antique-vn34-buildings-ink");
      expect(ids).toContain("chr-antique-buildings-hatch");
      expect(ids).toContain("chr-antique-buildings-ink");
    }

    const wbLand = wb.layers.find((l) => l.id === "provinces-fill")?.paint;
    const iwLand = iw.layers.find((l) => l.id === "provinces-fill")?.paint;
    expect(JSON.stringify(wbLand)).not.toBe(JSON.stringify(iwLand));
  });

  it("ChronicleProfileView hiển thị mục Cài đặt Phong cách bản đồ cổ với đủ 3 nút Khắc Gỗ / Thủy Mặc / Bích Họa", () => {
    for (const styleMeta of ANTIQUE_MAP_ART_STYLES) {
      const html = renderToStaticMarkup(
        React.createElement(ChronicleProfileView, {
          theme: "day",
          onChangeTheme: () => {},
          mapArtStyle: styleMeta.id,
          onChangeMapArtStyle: () => {},
          reducedMotionPreview: false,
          onToggleReducedMotion: () => {},
          displayName: "Lữ Khách Phố Cổ",
          username: "lu_khach_viet",
          unlockedCount: 4,
          currentStreak: 3,
          wallet: { dom_lua_balance: 180, dom_lua_cap: 500 },
          ledger: [],
          passport: null,
          stories: CURATED_CHRONICLE_STORIES,
          trails: buildLanternTrails(CURATED_CHRONICLE_STORIES),
          onOpenPassport: () => {},
          onOpenQuests: () => {},
        }),
      );
      expect(html).toContain("Phong cách bản đồ cổ");
      expect(html).toContain("Khắc Gỗ");
      expect(html).toContain("Thủy Mặc");
      expect(html).toContain("Bích Họa");
      expect(html).toContain(styleMeta.labelVi);
      expect(html).toContain(styleMeta.subtitleVi.replace(/&/g, "&amp;"));
    }
  });

  it("ChronicleMapStage SSR gắn đúng data-art-style, khung viền bản đồ cổ, hoa gió la bàn và nhãn Hoàng Sa / Trường Sa", () => {
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);
    for (const style of ["woodblock", "inkwash", "hybrid"] as const) {
      const html = renderToStaticMarkup(
        React.createElement(ChronicleMapStage, {
          theme: style === "inkwash" ? "night" : "day",
          mapArtStyle: style,
          stories: CURATED_CHRONICLE_STORIES,
          allStories: CURATED_CHRONICLE_STORIES,
          provinceClusters: [],
          selectedProvinceCode: "01",
          selectedStory: null,
          hoveredStoryId: null,
          flyTarget: null,
          dockCollapsed: false,
          isMobileLayout: false,
          pitchEnabled: false,
          lightPoolsEnabled: true,
          reducedMotion: false,
          scanning: false,
          scanResult: null,
          scanAnchorLabel: null,
          mapFocus: { source: "preset", label: "Hoàn Kiếm, Hà Nội", lat: 21.0285, lng: 105.8542 },
          trails,
          activeTrailId: null,
          mapLayers: DEFAULT_MAP_LAYER_VISIBILITY,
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
      );
      expect(html).toContain(`data-art-style="${style}"`);
      expect(html).toContain("chr-antique-frame");
      expect(html).toContain("chr-map-controls");
      expect(html).toContain("Lớp bản đồ");
      expect(html).toContain("Quần đảo Hoàng Sa (Việt Nam)");
      expect(html).toContain("Quần đảo Trường Sa (Việt Nam)");
      expect(html).not.toContain("Chuyển 3D 40°");
    }
  });
});
