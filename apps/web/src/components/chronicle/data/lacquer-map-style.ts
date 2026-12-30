import {
  ANTIQUE_VECTOR_SOURCE_ID,
  type AntiqueMapArtStyle,
  buildAntiqueOpenMapTilesLayers,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  DEFAULT_MAP_LAYER_VISIBILITY,
  type FeedStory,
  getAntiqueMapPalette,
  type MapLayerVisibility,
  OPENFREEMAP_GLYPHS_URL,
  OPENFREEMAP_VECTOR_SOURCE_URL,
} from "@nghe-ke/shared";
import { CATEGORY_META } from "../../demo/demo-data";
import {
  buildLanternLayers,
  LT_CLUSTER_MAX_ZOOM,
  LT_CLUSTER_RADIUS_PX,
  LT_PROVINCES_SOURCE_ID,
  LT_STORIES_SOURCE_ID,
} from "../../demo/map/lantern-source";
import {
  type DemoTheme,
  LOCAL_GEOGRAPHY_GEOJSON_URL,
  LOCAL_NEIGHBORS_GEOJSON_URL,
  LOCAL_PROVINCES_GEOJSON_URL,
  LOCAL_RELIEF_DAY_URL,
  LOCAL_RELIEF_NIGHT_URL,
} from "../../demo/VietnamMapCanvas";
import { resolveVnVectorTileStyleUrl } from "./camera";

export const CHRONICLE_URBAN_SOURCE_ID = "chr-urban";
export const CHRONICLE_BUILDINGS_SOURCE_ID = "chr-urban-buildings";
export const CHRONICLE_HANOI_BUILDINGS_URL = "/maps/urban/hanoi-buildings-core.geojson";
export const CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID = "chr-vietnam-buildings-34";
export const CHRONICLE_VIETNAM_BUILDINGS_URL = "/maps/urban/vietnam-buildings-34.geojson";
export const CHRONICLE_URBAN_PEDESTALS_SOURCE_ID = "chr-urban-pedestals";
export const CHRONICLE_LAYER_URBAN_LANDMARKS_3D = "chr-urban-landmarks-3d";
export const CHRONICLE_LAYER_PROVINCE_PLINTHS = "chr-province-plinths";
export const CHRONICLE_UNLOCKED_POOLS_SOURCE_ID = "v2-unlocked-pools";
export const CHRONICLE_LAYER_UNLOCKED_POOL_OUTER = "v2-unlocked-pool-outer";
export const CHRONICLE_LAYER_UNLOCKED_POOL_INNER = "v2-unlocked-pool-inner";
export const CHRONICLE_TRAIL_SOURCE_ID = "chr-trail";
export const CHRONICLE_LAYER_TRAIL_GLOW = "chr-trail-glow";
export const CHRONICLE_LAYER_TRAIL_LINE = "chr-trail-line";
export const CHRONICLE_FOCUS_LANTERN_SOURCE_ID = "chr-focus-lantern";
export const CHRONICLE_LAYER_LANTERN_FOCUS_HALO = "chr-lantern-focus-halo";
export const CHRONICLE_LAYER_LANTERN_FOCUS_RING = "chr-lantern-focus-ring";
export const CHRONICLE_DEM_GRID_URL = "/maps/vietnam-dem-grid.json";

export interface VietnamDemGrid {
  readonly version: number;
  readonly cols: number;
  readonly rows: number;
  readonly bounds: {
    readonly minLng: number;
    readonly maxLng: number;
    readonly minLat: number;
    readonly maxLat: number;
  };
  readonly minElevationM: number;
  readonly maxElevationM: number;
  readonly elevations: readonly number[];
}

let demGridPromise: Promise<VietnamDemGrid | null> | null = null;
let cachedDemGrid: VietnamDemGrid | null = null;

export function loadVietnamDemGrid(): Promise<VietnamDemGrid | null> {
  if (cachedDemGrid) return Promise.resolve(cachedDemGrid);
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return Promise.resolve(null);
  }
  if (!demGridPromise) {
    demGridPromise = fetch(CHRONICLE_DEM_GRID_URL)
      .then((res) => (res.ok ? (res.json() as Promise<VietnamDemGrid>) : null))
      .then((parsed) => {
        if (parsed && Array.isArray(parsed.elevations)) {
          cachedDemGrid = parsed;
          return parsed;
        }
        return null;
      })
      .catch(() => null);
  }
  return demGridPromise;
}

const LOCAL_RELIEF_COORDINATES: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [95.625, 29.535229562948455],
  [123.75, 29.535229562948455],
  [123.75, 2.811371193331118],
  [95.625, 2.811371193331118],
];

const EMPTY_FC = { type: "FeatureCollection", features: [] } as const;

let hanoiBuildingsPromise: Promise<unknown | null> | null = null;
let cachedHanoiBuildings: unknown | null = null;

export function loadHanoiBuildingsGeoJson(): Promise<unknown | null> {
  if (cachedHanoiBuildings) return Promise.resolve(cachedHanoiBuildings);
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return Promise.resolve(null);
  }
  if (!hanoiBuildingsPromise) {
    hanoiBuildingsPromise = fetch(CHRONICLE_HANOI_BUILDINGS_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((parsed) => {
        if (parsed && typeof parsed === "object") {
          cachedHanoiBuildings = parsed;
          return parsed;
        }
        return null;
      })
      .catch(() => null);
  }
  return hanoiBuildingsPromise;
}

export function getCachedHanoiBuildingsGeoJson(): unknown | null {
  return cachedHanoiBuildings;
}

let vietnamBuildingsPromise: Promise<unknown | null> | null = null;
let cachedVietnamBuildings: unknown | null = null;

export function loadVietnamBuildingsGeoJson(): Promise<unknown | null> {
  if (cachedVietnamBuildings) return Promise.resolve(cachedVietnamBuildings);
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return Promise.resolve(null);
  }
  if (!vietnamBuildingsPromise) {
    vietnamBuildingsPromise = fetch(CHRONICLE_VIETNAM_BUILDINGS_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((parsed) => {
        if (parsed && typeof parsed === "object") {
          cachedVietnamBuildings = parsed;
          return parsed;
        }
        return null;
      })
      .catch(() => null);
  }
  return vietnamBuildingsPromise;
}

export function getCachedVietnamBuildingsGeoJson(): unknown | null {
  return cachedVietnamBuildings;
}

export type AntiquePatternKind = "building" | "water" | "park";

/**
 * Sinh họa tiết 64×64 cho MapLibre 2D Cổ (`pat-building`, `pat-water`, `pat-park`) hoàn toàn bằng Canvas 2D,
 * không tải ảnh ngoài: gạch chéo kiến trúc 45°, vân sóng Biển Đông & chấm điểm công viên khắc gỗ.
 */
export function createAntiqueMapPatternImageData(
  kind: AntiquePatternKind,
  artStyle: AntiqueMapArtStyle,
  theme: DemoTheme,
): { width: number; height: number; data: Uint8Array } | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const dark = theme === "night";
  const palette = getAntiqueMapPalette(artStyle, theme);

  if (kind === "building") {
    ctx.fillStyle = palette.buildingFill;
    ctx.fillRect(0, 0, size, size);
    if (artStyle === "inkwash") {
      for (let i = 0; i < 42; i += 1) {
        const x = (i * 37) % size;
        const y = (i * 53) % size;
        ctx.fillStyle = dark ? "rgba(6, 9, 13, 0.3)" : "rgba(42, 48, 54, 0.14)";
        ctx.beginPath();
        ctx.arc(x, y, 3 + (i % 5), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = palette.buildingHatch;
      ctx.lineWidth = artStyle === "woodblock" ? 1.1 : 0.95;
      const step = artStyle === "woodblock" ? 6 : 8;
      for (let i = -size; i < size * 2; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
      }
    }
  } else if (kind === "water") {
    ctx.fillStyle = palette.fillWater;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = dark ? "rgba(148, 194, 186, 0.22)" : "rgba(244, 238, 224, 0.28)";
    ctx.lineWidth = artStyle === "woodblock" ? 1.2 : 1.0;
    for (let y = 6; y < size; y += 10) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const wy =
          y + Math.sin((x / size) * Math.PI * 2 + y) * (artStyle === "woodblock" ? 1.6 : 1.2);
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = palette.parkFill;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = dark ? "rgba(140, 186, 178, 0.22)" : "rgba(42, 92, 85, 0.25)";
    for (let i = 0; i < 24; i += 1) {
      const x = (i * 29 + 7) % size;
      const y = (i * 41 + 11) % size;
      ctx.beginPath();
      ctx.arc(x, y, artStyle === "woodblock" ? 1.3 : 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const img = ctx.getImageData(0, 0, size, size);
  return { width: size, height: size, data: new Uint8Array(img.data.buffer) };
}

export function registerAntiqueMapPatterns(
  map: {
    hasImage?: (id: string) => boolean;
    removeImage?: (id: string) => void;
    addImage?: (
      id: string,
      image: { width: number; height: number; data: Uint8Array },
      options?: { pixelRatio?: number },
    ) => void;
  },
  artStyle: AntiqueMapArtStyle,
  theme: DemoTheme,
  onlyKind?: AntiquePatternKind,
): void {
  if (typeof map.addImage !== "function") return;
  const kinds: readonly AntiquePatternKind[] = onlyKind ? [onlyKind] : ["building", "water", "park"];
  for (const kind of kinds) {
    const id = `pat-${kind}`;
    const imgData = createAntiqueMapPatternImageData(kind, artStyle, theme);
    if (!imgData) continue;
    try {
      if (typeof map.hasImage === "function" && map.hasImage(id)) {
        map.removeImage?.(id);
      }
      map.addImage(id, imgData, { pixelRatio: 2 });
    } catch {
      // Bỏ qua khi style đang đổi
    }
  }
}

export interface LacquerStyleOptions {
  readonly artStyle?: AntiqueMapArtStyle;
  readonly initialLanternsHidden?: boolean;
  readonly lightPoolsEnabled?: boolean;
  readonly mapLayers?: MapLayerVisibility;
  readonly storiesData?: unknown;
  readonly provincesData?: unknown;
  readonly selectedZoneData?: unknown;
  readonly urbanData?: unknown;
  readonly buildingsData?: unknown;
  readonly vietnamBuildingsData?: unknown;
  readonly urbanPedestalsData?: unknown;
  readonly focusLanternData?: unknown;
  readonly unlockedPoolsData?: unknown;
  readonly trailData?: unknown;
}

type UnlockablePoolStory = Pick<FeedStory, "id" | "lat" | "lng"> & {
  readonly viewer?: Pick<FeedStory["viewer"], "unlock_state">;
  readonly viewer_unlocked?: boolean;
};

interface TrailGeoInput {
  readonly stops: readonly {
    readonly story: Pick<FeedStory, "lat" | "lng">;
  }[];
}

function isUnlockedForLightPool(story: UnlockablePoolStory): boolean {
  if (typeof story.viewer_unlocked === "boolean") {
    return story.viewer_unlocked;
  }
  return story.viewer ? story.viewer.unlock_state !== "LOCKED" : false;
}

export function buildUnlockedPoolsGeoJson(stories: readonly UnlockablePoolStory[]) {
  const features = [];
  for (const story of stories) {
    if (!isUnlockedForLightPool(story)) continue;
    if (!Number.isFinite(story.lat) || !Number.isFinite(story.lng)) continue;
    features.push({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [story.lng, story.lat] as [number, number],
      },
      properties: {
        id: story.id,
      },
    });
  }
  return {
    type: "FeatureCollection" as const,
    features,
  };
}

export function buildTrailGeoJson(trail: TrailGeoInput | null) {
  if (!trail || trail.stops.length < 2) {
    return EMPTY_FC;
  }
  const coordinates: [number, number][] = [];
  for (const stop of trail.stops) {
    const { lat, lng } = stop.story;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    coordinates.push([lng, lat]);
  }
  if (coordinates.length < 2) {
    return EMPTY_FC;
  }
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        geometry: {
          type: "LineString" as const,
          coordinates,
        },
        properties: {},
      },
    ],
  };
}

export function buildFocusLanternGeoJson(
  story: Pick<FeedStory, "id" | "lat" | "lng" | "category"> | null,
) {
  if (!story || !Number.isFinite(story.lat) || !Number.isFinite(story.lng)) {
    return EMPTY_FC;
  }
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [story.lng, story.lat],
        },
        properties: {
          id: story.id,
          cat: story.category,
        },
      },
    ],
  };
}

export function buildLacquerAtlasStyle(theme: DemoTheme, options: LacquerStyleOptions = {}) {
  const isNight = theme === "night";
  const artStyle: AntiqueMapArtStyle = options.artStyle ?? DEFAULT_ANTIQUE_MAP_ART_STYLE;
  const antique = getAntiqueMapPalette(artStyle, theme);
  const layersConfig = options.mapLayers ?? DEFAULT_MAP_LAYER_VISIBILITY;
  const poolsVisible = options.lightPoolsEnabled !== false && layersConfig.fogOfWar;
  const vnVectorTileStyleUrl = resolveVnVectorTileStyleUrl();

  const mysteryColor = isNight
    ? CATEGORY_META.LEGEND_MYSTERY.nightColor
    : CATEGORY_META.LEGEND_MYSTERY.dayColor;
  const historyColor = isNight
    ? CATEGORY_META.CULTURE_HISTORY.nightColor
    : CATEGORY_META.CULTURE_HISTORY.dayColor;
  const lifeColor = isNight
    ? CATEGORY_META.STREET_LIFE.nightColor
    : CATEGORY_META.STREET_LIFE.dayColor;

  const focusColorExpr = [
    "match",
    ["get", "cat"],
    "LEGEND_MYSTERY",
    mysteryColor,
    "CULTURE_HISTORY",
    historyColor,
    "STREET_LIFE",
    lifeColor,
    isNight ? "#DFBA7B" : "#8F5D1E",
  ];

  const openMapTilesLayers = buildAntiqueOpenMapTilesLayers(artStyle, theme, {
    usePatterns: true,
    includeWaterAndLandcover: true,
    includeLabels: true,
  });

  return {
    version: 8,
    glyphs: OPENFREEMAP_GLYPHS_URL,
    metadata: {
      "nghe-ke:atlas": "chronicle-dual-scale-lacquer",
      "nghe-ke:vn-tile-adapter": vnVectorTileStyleUrl ?? "openfreemap-antique",
    },
    sources: {
      [ANTIQUE_VECTOR_SOURCE_ID]: {
        type: "vector",
        url: OPENFREEMAP_VECTOR_SOURCE_URL,
      },
      "vietnam-relief": {
        type: "image",
        url: isNight ? LOCAL_RELIEF_NIGHT_URL : LOCAL_RELIEF_DAY_URL,
        coordinates: LOCAL_RELIEF_COORDINATES,
      },
      "vietnam-neighbors": {
        type: "geojson",
        data: LOCAL_NEIGHBORS_GEOJSON_URL,
      },
      "vietnam-provinces": {
        type: "geojson",
        data: LOCAL_PROVINCES_GEOJSON_URL,
      },
      "vietnam-geo": {
        type: "geojson",
        data: LOCAL_GEOGRAPHY_GEOJSON_URL,
      },
      [CHRONICLE_URBAN_SOURCE_ID]: {
        type: "geojson",
        data: options.urbanData ?? EMPTY_FC,
      },
      [CHRONICLE_BUILDINGS_SOURCE_ID]: {
        type: "geojson",
        data: options.buildingsData ?? CHRONICLE_HANOI_BUILDINGS_URL,
      },
      [CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID]: {
        type: "geojson",
        data: options.vietnamBuildingsData ?? CHRONICLE_VIETNAM_BUILDINGS_URL,
      },
      [CHRONICLE_URBAN_PEDESTALS_SOURCE_ID]: {
        type: "geojson",
        data: options.urbanPedestalsData ?? EMPTY_FC,
      },
      [CHRONICLE_UNLOCKED_POOLS_SOURCE_ID]: {
        type: "geojson",
        data: options.unlockedPoolsData ?? EMPTY_FC,
      },
      [CHRONICLE_TRAIL_SOURCE_ID]: {
        type: "geojson",
        data: options.trailData ?? EMPTY_FC,
      },
      "selected-zone": {
        type: "geojson",
        data: options.selectedZoneData ?? EMPTY_FC,
      },
      [LT_PROVINCES_SOURCE_ID]: {
        type: "geojson",
        data: options.provincesData ?? EMPTY_FC,
      },
      [LT_STORIES_SOURCE_ID]: {
        type: "geojson",
        data: options.storiesData ?? EMPTY_FC,
        cluster: true,
        clusterRadius: LT_CLUSTER_RADIUS_PX,
        clusterMaxZoom: LT_CLUSTER_MAX_ZOOM,
      },
      [CHRONICLE_FOCUS_LANTERN_SOURCE_ID]: {
        type: "geojson",
        data: options.focusLanternData ?? EMPTY_FC,
      },
    },
    layers: [
      {
        id: "ocean-bg",
        type: "background",
        paint: {
          "background-color": antique.sea,
        },
      },
      {
        id: "relief-raster",
        type: "raster",
        source: "vietnam-relief",
        paint: {
          "raster-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            7.2,
            artStyle === "woodblock" ? 0.34 : artStyle === "inkwash" ? 0.52 : 0.42,
            9.2,
            0.08,
            9.8,
            0,
          ],
          "raster-saturation": -0.45,
          "raster-brightness-max": isNight ? 0.64 : 0.96,
          "raster-contrast": isNight ? 0.28 : 0.1,
          "raster-resampling": "linear",
          "raster-fade-duration": 260,
        },
      },
      {
        id: "neighbors-veil",
        type: "fill",
        source: "vietnam-neighbors",
        filter: ["==", ["get", "layer"], "neighbor_land"],
        paint: {
          "fill-color": antique.neighbor,
          "fill-opacity": isNight ? 0.86 : 0.78,
        },
      },
      {
        id: "neighbors-border",
        type: "line",
        source: "vietnam-neighbors",
        filter: ["==", ["get", "layer"], "neighbor_land"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.1)" : "rgba(110, 80, 40, 0.16)",
          "line-width": 0.6,
          "line-dasharray": [4, 3],
        },
      },
      {
        id: "graticule-lines",
        type: "line",
        source: "vietnam-geo",
        maxzoom: 8,
        filter: ["==", ["get", "layer"], "graticule"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.04)" : "rgba(110, 80, 40, 0.08)",
          "line-width": 0.6,
        },
      },
      {
        id: "archipelago-ring-fill",
        type: "fill",
        source: "vietnam-geo",
        filter: [
          "all",
          ["==", ["get", "layer"], "archipelago_ring"],
          ["==", ["geometry-type"], "Polygon"],
        ],
        paint: {
          "fill-color": isNight ? "rgba(201, 155, 86, 0.045)" : "rgba(143, 93, 30, 0.06)",
        },
      },
      {
        id: "archipelago-ring-line",
        type: "line",
        source: "vietnam-geo",
        filter: ["==", ["get", "layer"], "archipelago_ring"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.36)" : "rgba(143, 93, 30, 0.32)",
          "line-width": 0.9,
          "line-dasharray": [4, 4],
        },
      },
      {
        id: "vietnam-coast-glow",
        type: "line",
        source: "vietnam-neighbors",
        filter: ["==", ["get", "layer"], "vietnam_mainland_glow"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.15)" : "rgba(143, 93, 30, 0.14)",
          "line-width": 6,
          "line-blur": 6,
        },
      },
      {
        id: "provinces-fill",
        type: "fill",
        source: "vietnam-provinces",
        paint: {
          "fill-color": antique.land,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 4.5, 0.82, 8.8, 0.96],
        },
      },
      {
        id: "provinces-highlight-fill",
        type: "fill",
        source: "vietnam-provinces",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            isNight ? "rgba(201, 155, 86, 0.09)" : "rgba(143, 93, 30, 0.09)",
            ["boolean", ["feature-state", "hover"], false],
            isNight ? "rgba(201, 155, 86, 0.06)" : "rgba(143, 93, 30, 0.06)",
            "transparent",
          ],
          "fill-opacity": 1,
        },
      },
      // Toàn bộ 7 tầng đường sá, con ngõ, hẻm, cầu, sông suối, tòa nhà & tên phố tiếng Việt (OpenFreeMap + Antique 3-Style)
      ...openMapTilesLayers,
      {
        id: CHRONICLE_LAYER_PROVINCE_PLINTHS,
        type: "fill-extrusion",
        source: "vietnam-provinces",
        maxzoom: 11.2,
        paint: {
          "fill-extrusion-color": isNight ? "#161C26" : "#EAE2D0",
          "fill-extrusion-height": layersConfig.terrain3d
            ? ["interpolate", ["linear"], ["zoom"], 4.5, 1600, 8.5, 160, 11.0, 0]
            : 0,
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": layersConfig.terrain3d
            ? ["interpolate", ["linear"], ["zoom"], 4.5, 0.28, 9.2, 0.14, 11.0, 0]
            : 0,
        },
      },
      {
        id: "rivers",
        type: "line",
        source: "vietnam-geo",
        filter: ["==", ["get", "layer"], "river"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isNight ? "rgba(136, 186, 198, 0.48)" : "rgba(70, 104, 112, 0.42)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.7, 10, 1.7],
          "line-blur": 0.4,
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 10.2, 1, 12.2, 0.3],
        },
      },
      {
        id: "chr-urban-parks",
        type: "fill",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 10.0,
        filter: ["==", ["get", "k"], "park"],
        paint: {
          "fill-color": antique.parkFill,
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10.0,
            0,
            10.8,
            isNight ? 0.9 : 0.82,
          ],
        },
      },
      {
        id: "chr-antique-park-pattern",
        type: "fill",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 10.6,
        filter: ["==", ["get", "k"], "park"],
        paint: {
          "fill-pattern": "pat-park",
          "fill-opacity": artStyle === "inkwash" ? 0.74 : 0.88,
        },
      },
      {
        id: "chr-urban-water-fill",
        type: "fill",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 9.2,
        filter: ["==", ["get", "k"], "water"],
        paint: {
          "fill-color": antique.fillWater,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9.2, 0, 10.0, 1],
        },
      },
      {
        id: "chr-antique-water-pattern",
        type: "fill",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 10.2,
        filter: ["==", ["get", "k"], "water"],
        paint: {
          "fill-pattern": "pat-water",
          "fill-opacity": 0.94,
        },
      },
      {
        id: "chr-urban-water-rim",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 9.5,
        filter: ["==", ["get", "k"], "water"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isNight ? "rgba(140, 186, 178, 0.58)" : "rgba(42, 35, 28, 0.58)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 9.5, 0.85, 13.5, 1.5],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 9.5, 0, 10.2, 1],
        },
      },
      {
        id: "chr-antique-water-contour",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 12.6,
        filter: ["==", ["get", "k"], "water"],
        paint: {
          "line-color": isNight ? "rgba(140, 186, 178, 0.36)" : "rgba(244, 238, 224, 0.45)",
          "line-width": 1.0,
          "line-offset": 4.5,
          "line-dasharray": [4, 3],
        },
      },
      {
        id: "chr-urban-waterway",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 10.2,
        filter: ["==", ["get", "k"], "waterway"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isNight ? "rgba(116, 174, 190, 0.52)" : "rgba(66, 108, 114, 0.42)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10.2, 1.1, 14.0, 2.5],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 10.2, 0, 11.0, 1],
        },
      },
      {
        id: "chr-urban-road-historic",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 12.0,
        filter: ["==", ["get", "k"], "road_historic"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": antique.roadLine,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12.0, 0.7, 15.0, 2.2],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 12.0, 0, 12.5, artStyle === "inkwash" ? 0.5 : 0.72],
        },
      },
      {
        id: "chr-urban-road-minor",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 11.0,
        filter: ["==", ["get", "k"], "road_minor"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": antique.roadMinor,
          "line-width": ["interpolate", ["linear"], ["zoom"], 11.0, 0.85, 15.0, 3.4],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 11.0, 0, 11.7, 0.92],
        },
      },
      {
        id: "chr-urban-road-major-casing",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 10.0,
        filter: ["==", ["get", "k"], "road_major"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": antique.roadLine,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10.0, 1.8, 15.5, 7.6],
          "line-opacity": artStyle === "inkwash" ? 0.48 : 0.78,
        },
      },
      {
        id: "chr-urban-road-major",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 9.6,
        filter: ["==", ["get", "k"], "road_major"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": antique.roadMajor,
          "line-width": ["interpolate", ["linear"], ["zoom"], 9.6, 1.1, 15.5, 5.6],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 9.6, 0, 10.4, 0.96],
        },
      },
      {
        id: "chr-antique-vn34-buildings-hatch",
        type: "fill",
        source: CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID,
        minzoom: 9.0,
        paint: {
          "fill-pattern": "pat-building",
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9.0,
            0.22,
            10.8,
            artStyle === "inkwash" ? 0.78 : 0.92,
          ],
        },
      },
      {
        id: "chr-antique-vn34-buildings-mural",
        type: "fill",
        source: CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID,
        minzoom: 9.8,
        filter: ["==", ["get", "t"], "heritage"],
        paint: {
          "fill-color": artStyle === "hybrid"
            ? isNight
              ? "#A84434"
              : "#C86D42"
            : isNight
              ? "#3A322B"
              : "#D8C39E",
          "fill-opacity": artStyle === "hybrid" ? (isNight ? 0.5 : 0.42) : 0.22,
        },
      },
      {
        id: "chr-antique-vn34-buildings-ink",
        type: "line",
        source: CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID,
        minzoom: 9.8,
        paint: {
          "line-color": antique.buildingInk,
          "line-width": artStyle === "woodblock" ? 0.8 : 0.6,
          "line-opacity": artStyle === "inkwash" ? 0.42 : 0.68,
        },
      },
      {
        id: "chr-antique-buildings-hatch",
        type: "fill",
        source: CHRONICLE_BUILDINGS_SOURCE_ID,
        minzoom: 10.6,
        paint: {
          "fill-pattern": "pat-building",
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10.6,
            0.35,
            12.0,
            artStyle === "inkwash" ? 0.82 : 0.94,
          ],
        },
      },
      {
        id: "chr-antique-buildings-mural",
        type: "fill",
        source: CHRONICLE_BUILDINGS_SOURCE_ID,
        minzoom: 11.4,
        filter: ["==", ["get", "t"], "heritage"],
        paint: {
          "fill-color": artStyle === "hybrid"
            ? isNight
              ? "#A84434"
              : "#C86D42"
            : isNight
              ? "#3A322B"
              : "#D8C39E",
          "fill-opacity": artStyle === "hybrid" ? (isNight ? 0.52 : 0.44) : 0.24,
        },
      },
      {
        id: "chr-antique-buildings-ink",
        type: "line",
        source: CHRONICLE_BUILDINGS_SOURCE_ID,
        minzoom: 11.6,
        paint: {
          "line-color": antique.buildingInk,
          "line-width": artStyle === "woodblock" ? 0.85 : 0.65,
          "line-opacity": artStyle === "inkwash" ? 0.45 : 0.72,
        },
      },
      {
        id: "chr-urban-bridges",
        type: "line",
        source: CHRONICLE_URBAN_SOURCE_ID,
        minzoom: 10.8,
        filter: ["==", ["get", "k"], "bridge"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isNight ? "rgba(236, 200, 134, 0.78)" : "rgba(143, 93, 30, 0.62)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10.8, 1.6, 14.5, 3.1],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 10.8, 0, 11.4, 1],
        },
      },
      {
        id: CHRONICLE_LAYER_URBAN_LANDMARKS_3D,
        type: "fill-extrusion",
        source: CHRONICLE_URBAN_PEDESTALS_SOURCE_ID,
        minzoom: 10.6,
        paint: {
          "fill-extrusion-color": [
            "match",
            ["get", "kind"],
            "heritage",
            isNight ? "#B88644" : "#9A4F12",
            "bridge",
            isNight ? "#8F7042" : "#7B5B32",
            "district",
            isNight ? "#2E3644" : "#C9BEAA",
            isNight ? "#C99B56" : "#8F5D1E",
          ],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-base": ["get", "base"],
          "fill-extrusion-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10.6,
            0,
            11.4,
            isNight ? 0.82 : 0.74,
          ],
        },
      },
      {
        id: CHRONICLE_LAYER_UNLOCKED_POOL_OUTER,
        type: "circle",
        source: CHRONICLE_UNLOCKED_POOLS_SOURCE_ID,
        minzoom: 7.2,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 24, 12.5, 68, 15, 118],
          "circle-color": isNight ? "rgba(201, 155, 86, 0.18)" : "rgba(143, 93, 30, 0.14)",
          "circle-blur": 1,
          "circle-opacity": poolsVisible
            ? ["interpolate", ["linear"], ["zoom"], 7.2, 0, 8.6, 1]
            : 0,
        },
      },
      {
        id: CHRONICLE_LAYER_UNLOCKED_POOL_INNER,
        type: "circle",
        source: CHRONICLE_UNLOCKED_POOLS_SOURCE_ID,
        minzoom: 7.2,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 12, 12.5, 34, 15, 58],
          "circle-color": isNight ? "rgba(245, 158, 11, 0.24)" : "rgba(166, 114, 48, 0.18)",
          "circle-blur": 0.85,
          "circle-opacity": poolsVisible
            ? ["interpolate", ["linear"], ["zoom"], 7.2, 0, 8.6, 1]
            : 0,
        },
      },
      {
        id: "provinces-line",
        type: "line",
        source: "vietnam-provinces",
        paint: {
          "line-color": isNight ? "rgba(214, 170, 102, 0.36)" : "rgba(110, 80, 40, 0.32)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 10, 0.9],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 10.5, 1, 12.2, 0.35],
        },
      },
      {
        id: "vietnam-national-rim",
        type: "line",
        source: "vietnam-neighbors",
        filter: ["==", ["get", "layer"], "vietnam_mainland_glow"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.36)" : "rgba(143, 93, 30, 0.38)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.85, 10, 1.2],
        },
      },
      {
        id: "provinces-highlight-border",
        type: "line",
        source: "vietnam-provinces",
        paint: {
          "line-color": isNight ? "#C99B56" : "#8F5D1E",
          "line-width": 1.2,
          "line-opacity": [
            "case",
            [
              "any",
              ["boolean", ["feature-state", "selected"], false],
              ["boolean", ["feature-state", "hover"], false],
            ],
            0.9,
            0,
          ],
        },
      },
      {
        id: "sovereignty-islands-glow",
        type: "circle",
        source: "vietnam-geo",
        filter: ["==", ["get", "layer"], "sovereignty_island"],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 5.5, 8, 9],
          "circle-color": isNight ? "rgba(201, 155, 86, 0.24)" : "rgba(143, 93, 30, 0.18)",
          "circle-blur": 0.9,
        },
      },
      {
        id: "sovereignty-islands",
        type: "circle",
        source: "vietnam-geo",
        filter: ["==", ["get", "layer"], "sovereignty_island"],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2, 8, 3.6],
          "circle-color": isNight ? "#DFBA7B" : "#8F5D1E",
          "circle-stroke-color": isNight ? "#070A0F" : "#F2ECE0",
          "circle-stroke-width": 0.9,
        },
      },
      {
        id: "selected-zone-fill",
        type: "fill",
        source: "selected-zone",
        paint: {
          "fill-color": isNight ? "#C99B56" : "#8F5D1E",
          "fill-opacity": isNight ? 0.12 : 0.1,
        },
      },
      {
        id: "selected-zone-ring",
        type: "line",
        source: "selected-zone",
        paint: {
          "line-color": isNight ? "#DFBA7B" : "#8F5D1E",
          "line-width": 1.35,
          "line-dasharray": [3, 3],
          "line-opacity": 0.88,
        },
      },
      {
        id: CHRONICLE_LAYER_TRAIL_GLOW,
        type: "line",
        source: CHRONICLE_TRAIL_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isNight ? "#E2BE7F" : "#8F5D1E",
          "line-width": 6.5,
          "line-blur": 4,
          "line-opacity": isNight ? 0.34 : 0.24,
        },
      },
      {
        id: CHRONICLE_LAYER_TRAIL_LINE,
        type: "line",
        source: CHRONICLE_TRAIL_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": isNight ? "#E2BE7F" : "#8F5D1E",
          "line-width": 2.4,
          "line-dasharray": [2.2, 2],
          "line-opacity": isNight ? 0.95 : 0.9,
        },
      },
      ...buildLanternLayers(theme, { initialHidden: options.initialLanternsHidden }),
      {
        id: CHRONICLE_LAYER_LANTERN_FOCUS_HALO,
        type: "circle",
        source: CHRONICLE_FOCUS_LANTERN_SOURCE_ID,
        minzoom: 7,
        paint: {
          "circle-radius": 24,
          "circle-color": focusColorExpr,
          "circle-blur": 0.85,
          "circle-opacity": isNight ? 0.42 : 0.3,
          "circle-opacity-transition": { duration: 160, delay: 0 },
        },
      },
      {
        id: CHRONICLE_LAYER_LANTERN_FOCUS_RING,
        type: "circle",
        source: CHRONICLE_FOCUS_LANTERN_SOURCE_ID,
        minzoom: 7,
        paint: {
          "circle-radius": 14,
          "circle-color": "transparent",
          "circle-stroke-width": 1.6,
          "circle-stroke-color": isNight ? "#E2BE7F" : "#8F5D1E",
          "circle-stroke-opacity": 0.95,
          "circle-radius-transition": { duration: 160, delay: 0 },
          "circle-stroke-opacity-transition": { duration: 160, delay: 0 },
        },
      },
    ],
  };
}

export function applyMapLayerVisibilityPaint(
  map: { setPaintProperty?: (layerId: string, name: string, value: unknown) => void },
  theme: DemoTheme,
  mapLayers: MapLayerVisibility,
  lightPoolsEnabled: boolean,
): void {
  if (typeof map.setPaintProperty !== "function") return;
  const isNight = theme === "night";
  const poolsOn = lightPoolsEnabled && mapLayers.fogOfWar;
  const updates: ReadonlyArray<readonly [string, string, unknown]> = [
    [
      CHRONICLE_LAYER_PROVINCE_PLINTHS,
      "fill-extrusion-opacity",
      mapLayers.terrain3d ? ["interpolate", ["linear"], ["zoom"], 4.5, 0.28, 9.2, 0.14, 11.0, 0] : 0,
    ],
    [
      CHRONICLE_LAYER_URBAN_LANDMARKS_3D,
      "fill-extrusion-opacity",
      mapLayers.landmarks3d ? ["interpolate", ["linear"], ["zoom"], 10.6, 0, 11.4, isNight ? 0.82 : 0.74] : 0,
    ],
    [
      CHRONICLE_LAYER_UNLOCKED_POOL_OUTER,
      "circle-opacity",
      poolsOn ? ["interpolate", ["linear"], ["zoom"], 7.2, 0, 8.6, 1] : 0,
    ],
    [
      CHRONICLE_LAYER_UNLOCKED_POOL_INNER,
      "circle-opacity",
      poolsOn ? ["interpolate", ["linear"], ["zoom"], 7.2, 0, 8.6, 1] : 0,
    ],
    [
      CHRONICLE_LAYER_TRAIL_GLOW,
      "line-opacity",
      mapLayers.lanternTrails ? (isNight ? 0.34 : 0.24) : 0,
    ],
    [
      CHRONICLE_LAYER_TRAIL_LINE,
      "line-opacity",
      mapLayers.lanternTrails ? (isNight ? 0.95 : 0.9) : 0,
    ],
    ["sovereignty-islands", "circle-opacity", mapLayers.sovereigntyLabels ? 1 : 0],
    ["sovereignty-islands", "circle-stroke-opacity", mapLayers.sovereigntyLabels ? 1 : 0],
    ["sovereignty-islands-glow", "circle-opacity", mapLayers.sovereigntyLabels ? 1 : 0],
    ["archipelago-ring-line", "line-opacity", mapLayers.sovereigntyLabels ? 1 : 0],
    ["archipelago-ring-fill", "fill-opacity", mapLayers.sovereigntyLabels ? 1 : 0],
  ];
  for (const [layerId, prop, value] of updates) {
    try {
      map.setPaintProperty(layerId, prop, value);
    } catch {
      // Layer may not be mounted yet
    }
  }
}
