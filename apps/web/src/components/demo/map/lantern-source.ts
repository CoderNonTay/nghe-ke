import type { FeedStory, MapProvinceCluster, StoryCategory } from "@nghe-ke/shared";
import { CATEGORY_META } from "../demo-data";

export type LanternTheme = "night" | "day";

export const LT_STORIES_SOURCE_ID = "lt-stories";
export const LT_PROVINCES_SOURCE_ID = "lt-provinces";

export const LT_LAYER_PROVINCE_HALO = "lt-province-halo";
export const LT_LAYER_PROVINCE_CORE = "lt-province-core";
export const LT_LAYER_LANTERN_HALO = "lt-lantern-halo";
export const LT_LAYER_LANTERN_CORE = "lt-lantern-core";
export const LT_LAYER_CLUSTER_HALO = "lt-cluster-halo";
export const LT_LAYER_CLUSTER_CORE = "lt-cluster-core";

export const LT_LANTERN_MIN_ZOOM = 7;
export const LT_CLUSTER_RADIUS_PX = 44;
export const LT_CLUSTER_MAX_ZOOM = 13;

export interface LanternFeatureProperties {
  readonly id: string;
  readonly cat: StoryCategory;
  readonly unlocked: boolean;
}

export interface LanternFeature {
  readonly type: "Feature";
  readonly geometry: {
    readonly type: "Point";
    readonly coordinates: [number, number];
  };
  readonly properties: LanternFeatureProperties;
}

export interface LanternFeatureCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly LanternFeature[];
}

export interface ProvinceLanternProperties {
  readonly province_code: string;
  readonly name: string;
  readonly story_count: number;
}

export interface ProvinceLanternFeature {
  readonly type: "Feature";
  readonly geometry: {
    readonly type: "Point";
    readonly coordinates: [number, number];
  };
  readonly properties: ProvinceLanternProperties;
}

export interface ProvinceLanternFeatureCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly ProvinceLanternFeature[];
}

/**
 * Xây GeoJSON đèn lồng WebGL CHỈ từ tọa độ công khai của `FeedStory` (AGENTS.md #2).
 * Tuyệt đối không đưa toàn văn, tác giả hay trường riêng tư vào thuộc tính WebGL.
 */
export function buildLanternGeoJson(
  stories: readonly Pick<FeedStory, "id" | "lat" | "lng" | "category" | "viewer">[],
): LanternFeatureCollection {
  const features: LanternFeature[] = [];
  for (const story of stories) {
    if (!Number.isFinite(story.lat) || !Number.isFinite(story.lng)) continue;
    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [story.lng, story.lat],
      },
      properties: {
        id: story.id,
        cat: story.category,
        unlocked: story.viewer.unlock_state !== "LOCKED",
      },
    });
  }
  return {
    type: "FeatureCollection",
    features,
  };
}

/** Xây GeoJSON đèn tỉnh cho chế độ toàn cảnh (`zoom < 7`), không mang chữ số hiển thị */
export function buildProvinceLanternGeoJson(
  clusters: readonly MapProvinceCluster[],
): ProvinceLanternFeatureCollection {
  const features: ProvinceLanternFeature[] = [];
  for (const cluster of clusters) {
    if (cluster.story_count <= 0) continue;
    if (!Number.isFinite(cluster.lat) || !Number.isFinite(cluster.lng)) continue;
    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [cluster.lng, cluster.lat],
      },
      properties: {
        province_code: cluster.province_code,
        name: cluster.name,
        story_count: cluster.story_count,
      },
    });
  }
  return {
    type: "FeatureCollection",
    features,
  };
}

export interface LanternTargetOpacities {
  readonly provinceHalo: number;
  readonly provinceCore: number;
  readonly provinceStroke: number;
  readonly lanternHalo: number;
  readonly lanternCore: number;
  readonly lanternStroke: number;
  readonly clusterHalo: number;
  readonly clusterCore: number;
  readonly clusterStroke: number;
}

export function getLanternTargetOpacities(theme: LanternTheme): LanternTargetOpacities {
  const isNight = theme === "night";
  return {
    provinceHalo: isNight ? 0.3 : 0.24,
    provinceCore: 0.94,
    provinceStroke: 0.85,
    lanternHalo: isNight ? 0.32 : 0.26,
    lanternCore: 0.96,
    lanternStroke: 0.9,
    clusterHalo: isNight ? 0.32 : 0.26,
    clusterCore: 0.94,
    clusterStroke: 0.86,
  };
}

/**
 * Các lớp đèn lồng WebGL (0 chữ số trên bản đồ, §4.4):
 * - `z < 7`: đèn tỉnh (`lt-province-halo`, `lt-province-core`)
 * - `z >= 7`: đèn truyện + cụm WebGL (`lt-lantern-halo`, `lt-lantern-core`, `lt-cluster-halo`, `lt-cluster-core`)
 */
export function buildLanternLayers(
  theme: LanternTheme,
  options: { readonly initialHidden?: boolean } = {},
) {
  const isNight = theme === "night";
  const hidden = options.initialHidden === true;
  const target = getLanternTargetOpacities(theme);

  const mysteryColor = isNight
    ? CATEGORY_META.LEGEND_MYSTERY.nightColor
    : CATEGORY_META.LEGEND_MYSTERY.dayColor;
  const historyColor = isNight
    ? CATEGORY_META.CULTURE_HISTORY.nightColor
    : CATEGORY_META.CULTURE_HISTORY.dayColor;
  const lifeColor = isNight
    ? CATEGORY_META.STREET_LIFE.nightColor
    : CATEGORY_META.STREET_LIFE.dayColor;

  const accentHalo = isNight ? "#C99B56" : "#8F5D1E";
  const accentCore = isNight ? "#DFBA7B" : "#8F5D1E";
  const unlockedStroke = isNight ? "#8FB8B0" : "#2A5C55";
  const lockedStroke = isNight ? "rgba(237, 229, 213, 0.55)" : "rgba(29, 25, 21, 0.45)";
  const fadeTransition = { duration: 420, delay: 0 };

  const categoryColorExpr = [
    "match",
    ["get", "cat"],
    "LEGEND_MYSTERY",
    mysteryColor,
    "CULTURE_HISTORY",
    historyColor,
    "STREET_LIFE",
    lifeColor,
    historyColor,
  ];

  return [
    {
      id: LT_LAYER_PROVINCE_HALO,
      type: "circle",
      source: LT_PROVINCES_SOURCE_ID,
      maxzoom: LT_LANTERN_MIN_ZOOM,
      paint: {
        "circle-radius": ["step", ["get", "story_count"], 12.8, 5, 17.6, 15, 22.4],
        "circle-color": accentHalo,
        "circle-blur": 1,
        "circle-opacity": hidden ? 0 : target.provinceHalo,
        "circle-opacity-transition": fadeTransition,
      },
    },
    {
      id: LT_LAYER_PROVINCE_CORE,
      type: "circle",
      source: LT_PROVINCES_SOURCE_ID,
      maxzoom: LT_LANTERN_MIN_ZOOM,
      paint: {
        "circle-radius": ["step", ["get", "story_count"], 4, 5, 5.5, 15, 7],
        "circle-color": accentCore,
        "circle-opacity": hidden ? 0 : target.provinceCore,
        "circle-opacity-transition": fadeTransition,
        "circle-stroke-width": 0.75,
        "circle-stroke-color": lockedStroke,
        "circle-stroke-opacity": hidden ? 0 : target.provinceStroke,
        "circle-stroke-opacity-transition": fadeTransition,
      },
    },
    {
      id: LT_LAYER_LANTERN_HALO,
      type: "circle",
      source: LT_STORIES_SOURCE_ID,
      minzoom: LT_LANTERN_MIN_ZOOM,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 11, 10, 18, 14, 24],
        "circle-color": categoryColorExpr,
        "circle-blur": 1,
        "circle-opacity": hidden ? 0 : target.lanternHalo,
        "circle-opacity-transition": fadeTransition,
      },
    },
    {
      id: LT_LAYER_LANTERN_CORE,
      type: "circle",
      source: LT_STORIES_SOURCE_ID,
      minzoom: LT_LANTERN_MIN_ZOOM,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 3.5, 11, 4.5, 14, 5.5],
        "circle-color": categoryColorExpr,
        "circle-opacity": hidden ? 0 : target.lanternCore,
        "circle-opacity-transition": fadeTransition,
        "circle-stroke-width": ["case", ["==", ["get", "unlocked"], true], 1, 0.75],
        "circle-stroke-color": [
          "case",
          ["==", ["get", "unlocked"], true],
          unlockedStroke,
          lockedStroke,
        ],
        "circle-stroke-opacity": hidden ? 0 : target.lanternStroke,
        "circle-stroke-opacity-transition": fadeTransition,
      },
    },
    {
      id: LT_LAYER_CLUSTER_HALO,
      type: "circle",
      source: LT_STORIES_SOURCE_ID,
      minzoom: LT_LANTERN_MIN_ZOOM,
      filter: ["has", "point_count"],
      paint: {
        "circle-radius": ["step", ["get", "point_count"], 19.2, 5, 25.6, 10, 32],
        "circle-color": accentHalo,
        "circle-blur": 1,
        "circle-opacity": hidden ? 0 : target.clusterHalo,
        "circle-opacity-transition": fadeTransition,
      },
    },
    {
      id: LT_LAYER_CLUSTER_CORE,
      type: "circle",
      source: LT_STORIES_SOURCE_ID,
      minzoom: LT_LANTERN_MIN_ZOOM,
      filter: ["has", "point_count"],
      paint: {
        "circle-radius": ["step", ["get", "point_count"], 6, 5, 8, 10, 10],
        "circle-color": accentCore,
        "circle-opacity": hidden ? 0 : target.clusterCore,
        "circle-opacity-transition": fadeTransition,
        "circle-stroke-width": 0.9,
        "circle-stroke-color": lockedStroke,
        "circle-stroke-opacity": hidden ? 0 : target.clusterStroke,
        "circle-stroke-opacity-transition": fadeTransition,
      },
    },
  ] as const;
}
