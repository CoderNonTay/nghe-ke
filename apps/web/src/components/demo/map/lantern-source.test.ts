import type { FeedStory, MapProvinceCluster } from "@nghe-ke/shared";
import { describe, expect, it } from "vitest";
import { CATEGORY_META } from "../demo-data";
import { buildSelfHostedVietnamStyle } from "../VietnamMapCanvas";
import {
  buildLanternGeoJson,
  buildLanternLayers,
  buildProvinceLanternGeoJson,
  LT_LAYER_CLUSTER_CORE,
  LT_LAYER_CLUSTER_HALO,
  LT_LAYER_LANTERN_CORE,
  LT_LAYER_LANTERN_HALO,
  LT_LAYER_PROVINCE_CORE,
  LT_LAYER_PROVINCE_HALO,
} from "./lantern-source";

function makeFeedStory(overrides: Partial<FeedStory> = {}): FeedStory {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "o-quan-chuong",
    title: "Ô Quan Chưởng đêm mưa",
    category: "LEGEND_MYSTERY",
    origin_declaration: "ORAL_FOLKLORE",
    location_type: "PUBLIC_LANDMARK",
    lat: 21.0357,
    lng: 105.8532,
    unlock_radius_m: 300,
    province_code: "01",
    province_name: "Hà Nội",
    ward_display_name: "Phường Hoàn Kiếm",
    place_label: "Ô Quan Chưởng",
    hook_preview_content: "Đoạn mở đầu 20% công khai.",
    word_count: 640,
    reading_time_sec: 180,
    cover_image_url: null,
    author: {
      id: "22222222-2222-4222-8222-222222222222",
      username: "nguoike",
      display_name: "Người Kể",
      avatar_url: null,
      is_system_account: false,
      is_founding_creator: false,
      is_deleted: false,
    },
    reaction_count: 12,
    comment_count: 3,
    trending_score: 9.5,
    published_at: "2026-01-01T00:00:00.000Z",
    viewer: {
      unlock_state: "LOCKED",
      my_reaction: null,
      bookmarked: false,
      following_author: false,
    },
    ...overrides,
  };
}

describe("map/lantern-source — WebGL Spectral Lanterns (§4.4, AGENTS #2)", () => {
  it("xây GeoJSON chỉ dùng lat/lng công khai và đúng 3 thuộc tính { id, cat, unlocked }", () => {
    const locked = makeFeedStory({
      id: "11111111-1111-4111-8111-111111111111",
      category: "LEGEND_MYSTERY",
      lat: 21.0357,
      lng: 105.8532,
      viewer: { unlock_state: "LOCKED", my_reaction: null, bookmarked: false, following_author: false },
    });
    const unlocked = makeFeedStory({
      id: "33333333-3333-4333-8333-333333333333",
      category: "CULTURE_HISTORY",
      lat: 16.4637,
      lng: 107.5909,
      viewer: { unlock_state: "UNLOCKED", my_reaction: null, bookmarked: true, following_author: false },
    });
    const own = makeFeedStory({
      id: "44444444-4444-4444-8444-444444444444",
      category: "STREET_LIFE",
      lat: 10.7769,
      lng: 106.7009,
      viewer: { unlock_state: "OWN", my_reaction: null, bookmarked: false, following_author: false },
    });
    const invalidCoord = makeFeedStory({
      id: "55555555-5555-4555-8555-555555555555",
      lat: Number.NaN,
      lng: 106.7,
    });

    const geo = buildLanternGeoJson([locked, unlocked, own, invalidCoord]);
    expect(geo.type).toBe("FeatureCollection");
    expect(geo.features).toHaveLength(3);

    expect(geo.features[0]).toEqual({
      type: "Feature",
      geometry: { type: "Point", coordinates: [105.8532, 21.0357] },
      properties: { id: locked.id, cat: "LEGEND_MYSTERY", unlocked: false },
    });
    expect(geo.features[1]?.properties).toEqual({
      id: unlocked.id,
      cat: "CULTURE_HISTORY",
      unlocked: true,
    });
    expect(geo.features[2]?.properties).toEqual({
      id: own.id,
      cat: "STREET_LIFE",
      unlocked: true,
    });

    // Không bao giờ mang theo nội dung riêng tư hay thừa trường vào GeoJSON WebGL
    for (const feature of geo.features) {
      expect(Object.keys(feature.properties).sort()).toEqual(["cat", "id", "unlocked"]);
    }
  });

  it("xây GeoJSON đèn tỉnh bỏ qua tỉnh có 0 truyện", () => {
    const clusters: MapProvinceCluster[] = [
      { province_code: "01", name: "Hà Nội", story_count: 9, lat: 21.0285, lng: 105.8542 },
      { province_code: "04", name: "Cao Bằng", story_count: 0, lat: 22.6657, lng: 106.2579 },
    ];
    const geo = buildProvinceLanternGeoJson(clusters);
    expect(geo.features).toHaveLength(1);
    expect(geo.features[0]?.properties).toEqual({
      province_code: "01",
      name: "Hà Nội",
      story_count: 9,
    });
  });

  it("tạo đủ 6 lớp circle WebGL (0 lớp chữ số symbol) dùng đúng bảng màu CATEGORY_META Liêu Trai", () => {
    expect(CATEGORY_META.LEGEND_MYSTERY.nightColor).toBe("#D46A58");
    expect(CATEGORY_META.CULTURE_HISTORY.nightColor).toBe("#DFBA7B");
    expect(CATEGORY_META.STREET_LIFE.nightColor).toBe("#E9DFCB");
    expect(CATEGORY_META.LEGEND_MYSTERY.dayColor).toBe("#9A2D22");
    expect(CATEGORY_META.CULTURE_HISTORY.dayColor).toBe("#8F5D1E");
    expect(CATEGORY_META.STREET_LIFE.dayColor).toBe("#52493F");

    for (const theme of ["night", "day"] as const) {
      const layers = buildLanternLayers(theme);
      expect(layers.map((l) => l.id)).toEqual([
        LT_LAYER_PROVINCE_HALO,
        LT_LAYER_PROVINCE_CORE,
        LT_LAYER_LANTERN_HALO,
        LT_LAYER_LANTERN_CORE,
        LT_LAYER_CLUSTER_HALO,
        LT_LAYER_CLUSTER_CORE,
      ]);
      // 0 lớp symbol chữ số đè trên bản đồ (D4)
      for (const layer of layers) {
        expect(layer.type).toBe("circle");
      }
    }

    const hiddenLayers = buildLanternLayers("night", { initialHidden: true });
    for (const layer of hiddenLayers) {
      expect(layer.paint["circle-opacity"]).toBe(0);
    }
  });

  it("style bản đồ Sơn Mài vá D18 (relief tắt ở z>=9.5, đất sơn mài bật 0.94), xóa D14 (cyan halo) và 0 lớp symbol số", () => {
    for (const theme of ["night", "day"] as const) {
      const style = buildSelfHostedVietnamStyle(theme);
      const layerById = new Map(style.layers.map((l) => [l.id, l]));

      // Vá D14: không còn quầng cyan neon
      expect(layerById.has("vietnam-coast-halo-outer")).toBe(false);

      // Vá D18 + chiều sâu địa hình: ảnh địa hình z=7 dịu xuống 0.22 tạo khói núi sông mờ ảo dưới lớp sơn mài
      const relief = layerById.get("relief-raster");
      expect(relief).toBeDefined();
      if (!relief) throw new Error("Thiếu layer relief-raster");
      expect((relief.paint as Record<string, unknown>)["raster-opacity"]).toEqual([
        "interpolate",
        ["linear"],
        ["zoom"],
        7.5,
        0.85,
        9.5,
        0.22,
      ]);

      // Vá D18 + chiều sâu sơn mài: lớp đất sơn mài hòa lên 0 → 0.78
      const provFill = layerById.get("provinces-fill");
      expect(provFill).toBeDefined();
      if (!provFill) throw new Error("Thiếu layer provinces-fill");
      expect((provFill.paint as Record<string, unknown>)["fill-opacity"]).toEqual([
        "interpolate",
        ["linear"],
        ["zoom"],
        7.5,
        0,
        9.5,
        0.78,
      ]);

      // Cluster WebGL gốc MapLibre & 0 lớp symbol chữ số
      expect(style.sources["lt-stories"].cluster).toBe(true);
      expect(style.sources["lt-stories"].clusterRadius).toBe(44);
      expect(style.sources["lt-stories"].clusterMaxZoom).toBe(13);
      for (const layer of style.layers) {
        expect(layer.type).not.toBe("symbol");
      }
    }

    // Bảo toàn dữ liệu đèn khi đổi theme (MapLibre _diffStyle)
    const customStories = buildLanternGeoJson([makeFeedStory()]);
    const dayStyleWithData = buildSelfHostedVietnamStyle("day", { storiesData: customStories });
    expect(dayStyleWithData.sources["lt-stories"].data).toEqual(customStories);
  });
});
