"use client";

import type {
  FeedStory,
  MapProvinceCluster,
  ScanNearbyResponse,
} from "@nghe-ke/shared";
import { SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSealIcon,
  CloseIcon,
  MapPinIcon,
  MinusIcon,
  OverviewVietnamIcon,
  PlusIcon,
} from "./DemoIcons";
import {
  buildFuzzyCircleGeoJson,
  CATEGORY_META,
  formatProvinceDisplay,
  PROVINCE_BY_CODE,
} from "./demo-data";
import type { SheetDetent } from "./LieuTraiSheet";
import {
  clampCameraPadding,
  computeFocusZoom,
  computeOverviewPadding,
  haversineDistanceMeters,
  isWithinVietnam,
  type LocationPreset,
  LT_CAMERA_PADDING,
  LT_CLUSTER_EXPAND_DURATION_MS,
  LT_DEFAULT_PRESET,
  LT_FOCUS_ZOOM,
  LT_GPS_FLY_DURATION_MS,
  LT_GPS_MIN_SHIFT_M,
  LT_LABEL_COLLISION_PX,
  LT_OVERVIEW_BOUNDS,
  LT_OVERVIEW_DURATION_MS,
  LT_OVERVIEW_PITCH,
  LT_PRESETS,
  LT_PROVINCE_INTERACT_MAX_ZOOM,
  LT_SOV_COLLISION_HALF_H_PX,
  LT_SOV_COLLISION_HALF_W_PX,
  resolveNearestPlaceLabel,
} from "./map/camera";
import {
  buildLanternGeoJson,
  buildLanternLayers,
  buildProvinceLanternGeoJson,
  getLanternTargetOpacities,
  LT_CLUSTER_MAX_ZOOM,
  LT_CLUSTER_RADIUS_PX,
  LT_LAYER_CLUSTER_CORE,
  LT_LAYER_CLUSTER_HALO,
  LT_LAYER_LANTERN_CORE,
  LT_LAYER_LANTERN_HALO,
  LT_LAYER_PROVINCE_CORE,
  LT_LAYER_PROVINCE_HALO,
  LT_PROVINCES_SOURCE_ID,
  LT_STORIES_SOURCE_ID,
} from "./map/lantern-source";
import { LT_INTRO, ltEaseOutQuart, ltPrefersReducedMotion } from "./motion/lt-motion";

export type DemoTheme = "night" | "day";

export interface MapFlyTarget {
  readonly lat: number;
  readonly lng: number;
  readonly zoom: number;
  readonly seq: number;
  readonly overview?: boolean;
}

export interface MapFocus {
  source: "gps" | "preset" | "fallback";
  label: string;
  notice?: string;
  lat: number;
  lng: number;
}

interface MapFeatureLike {
  readonly id?: string | number;
  readonly properties?: Record<string, unknown>;
  readonly geometry?: {
    readonly type?: string;
    readonly coordinates?: unknown;
  };
}

interface MapMouseEventLike {
  readonly point?: { x: number; y: number };
  readonly features?: readonly MapFeatureLike[];
}

interface MapGeoJsonSourceLike {
  setData?: (data: unknown) => void;
  getClusterExpansionZoom?: (clusterId: number) => Promise<number>;
}

interface MapCameraPadding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface MapLibreMapInstance {
  on(event: string, listener: (...args: unknown[]) => void): void;
  on(event: string, layerId: string, listener: (e: MapMouseEventLike) => void): void;
  off(event: string, listener: (...args: unknown[]) => void): void;
  remove(): void;
  resize(): void;
  getZoom(): number;
  zoomIn(options?: { duration?: number }): void;
  zoomOut(options?: { duration?: number }): void;
  getCenter(): { lng: number; lat: number };
  getCanvas(): HTMLCanvasElement;
  getBounds(): {
    getWest(): number;
    getSouth(): number;
    getEast(): number;
    getNorth(): number;
  };
  project(lngLat: [number, number]): { x: number; y: number };
  queryRenderedFeatures(
    point: { x: number; y: number },
    options?: { layers?: readonly string[] },
  ): readonly MapFeatureLike[];
  jumpTo(options: {
    center?: [number, number];
    zoom?: number;
    pitch?: number;
    bearing?: number;
    padding?: MapCameraPadding;
  }): void;
  easeTo(options: {
    center?: [number, number];
    zoom?: number;
    pitch?: number;
    padding?: MapCameraPadding;
    duration?: number;
    easing?: (t: number) => number;
    essential?: boolean;
  }): void;
  flyTo(options: {
    center: [number, number];
    zoom?: number;
    pitch?: number;
    padding?: MapCameraPadding;
    duration?: number;
    easing?: (t: number) => number;
    essential?: boolean;
  }): void;
  fitBounds(
    bounds: [[number, number], [number, number]],
    options?: {
      padding?: number | MapCameraPadding;
      pitch?: number;
      duration?: number;
      maxZoom?: number;
      easing?: (t: number) => number;
      essential?: boolean;
    },
  ): void;
  setStyle(style: unknown): void;
  setSky?: (sky: Record<string, unknown>) => void;
  setPaintProperty?: (layerId: string, name: string, value: unknown) => void;
  isStyleLoaded(): boolean;
  getSource(id: string): MapGeoJsonSourceLike | undefined;
  setFeatureState(
    target: { source: string; id: string | number },
    state: Record<string, unknown>,
  ): void;
}

interface MapLibreMarkerInstance {
  setLngLat(lngLat: [number, number]): MapLibreMarkerInstance;
  addTo(map: MapLibreMapInstance): MapLibreMarkerInstance;
  remove(): void;
}

interface MapLibreGlobal {
  Map: new (options: Record<string, unknown>) => MapLibreMapInstance;
  Marker: new (options: { element: HTMLElement; anchor?: string }) => MapLibreMarkerInstance;
}

declare global {
  interface Window {
    maplibregl?: MapLibreGlobal;
  }
}

/** 100% tài nguyên bản đồ vector & địa hình tự phục vụ nội bộ — không gọi API bản đồ bên ngoài */
export const LOCAL_MAPLIBRE_CSS_URL = "/vendor/maplibre/maplibre-gl.css";
export const LOCAL_MAPLIBRE_JS_URL = "/vendor/maplibre/maplibre-gl.js";
export const LOCAL_PROVINCES_GEOJSON_URL = "/maps/vietnam-34.geojson";
export const LOCAL_GEOGRAPHY_GEOJSON_URL = "/maps/vietnam-geography.geojson";
export const LOCAL_NEIGHBORS_GEOJSON_URL = "/maps/vietnam-neighbors.geojson";
export const LOCAL_RELIEF_NIGHT_URL = "/maps/vietnam-relief-night.webp";
export const LOCAL_RELIEF_DAY_URL = "/maps/vietnam-relief-day.webp";

/** Khung tọa độ Web Mercator khớp pixel với `vietnam-relief-{night,day}.webp` (z=7, x=98..107, y=53..62) */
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

const OVERVIEW_FALLBACK_CENTER: [number, number] = [108.6, 15.8];
const INTERACTIVE_LANTERN_LAYERS = [
  LT_LAYER_LANTERN_CORE,
  LT_LAYER_LANTERN_HALO,
  LT_LAYER_CLUSTER_CORE,
  LT_LAYER_CLUSTER_HALO,
  LT_LAYER_PROVINCE_CORE,
  LT_LAYER_PROVINCE_HALO,
] as const;

interface GeoPointLabel {
  readonly kind: "sea" | "city";
  readonly name: string;
  readonly lng: number;
  readonly lat: number;
  readonly tier?: number;
  readonly provinceCode?: string;
}

interface CityMarkerRecord {
  readonly marker: MapLibreMarkerInstance;
  readonly el: HTMLElement;
  readonly lng: number;
  readonly lat: number;
}

interface GeoJsonFeatureCollectionLike {
  readonly features?: readonly {
    readonly geometry?: { readonly type?: string; readonly coordinates?: unknown };
    readonly properties?: Record<string, unknown>;
  }[];
}

let mapLibreLoaderPromise: Promise<MapLibreGlobal> | null = null;

function loadSelfHostedMapLibre(): Promise<MapLibreGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("SSR"));
  }
  if (window.maplibregl) {
    return Promise.resolve(window.maplibregl);
  }
  if (mapLibreLoaderPromise) {
    return mapLibreLoaderPromise;
  }

  mapLibreLoaderPromise = new Promise<MapLibreGlobal>((resolve, reject) => {
    if (!document.querySelector(`link[href="${LOCAL_MAPLIBRE_CSS_URL}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = LOCAL_MAPLIBRE_CSS_URL;
      document.head.appendChild(link);
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${LOCAL_MAPLIBRE_JS_URL}"]`,
    );
    if (existingScript) {
      existingScript.addEventListener("load", () => {
        if (window.maplibregl) resolve(window.maplibregl);
        else reject(new Error("MapLibre nội bộ chưa sẵn sàng"));
      });
      existingScript.addEventListener("error", () =>
        reject(new Error("Không tải được thư viện bản đồ nội bộ")),
      );
      return;
    }

    const script = document.createElement("script");
    script.src = LOCAL_MAPLIBRE_JS_URL;
    script.async = true;
    const timeoutId = window.setTimeout(() => {
      reject(new Error("Quá thời gian khởi tạo bản đồ nội bộ"));
    }, 8000);

    script.onload = () => {
      window.clearTimeout(timeoutId);
      if (window.maplibregl) resolve(window.maplibregl);
      else reject(new Error("MapLibre nội bộ không khả dụng"));
    };
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      reject(new Error("Không tìm thấy tệp bản đồ nội bộ"));
    };
    document.head.appendChild(script);
  });

  return mapLibreLoaderPromise;
}

function safeHasSeenIntro(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return Boolean(window.sessionStorage.getItem(LT_INTRO.storageKey));
  } catch {
    return false;
  }
}

function applyMapSky(map: MapLibreMapInstance, theme: DemoTheme): void {
  if (typeof map.setSky !== "function") return;
  try {
    if (theme === "night") {
      map.setSky({
        "sky-color": "#05080D",
        "horizon-color": "#11171F",
        "fog-color": "#070A0E",
        "sky-horizon-blend": 0.55,
        "horizon-fog-blend": 0.7,
        "fog-ground-blend": 0.85,
      });
    } else {
      map.setSky({
        "sky-color": "#E5DEC9",
        "horizon-color": "#DDD5C3",
        "fog-color": "#DDD5C3",
        "sky-horizon-blend": 0.4,
        "horizon-fog-blend": 0.6,
        "fog-ground-blend": 0.85,
      });
    }
  } catch {
    // Bỏ qua an toàn nếu trình kết xuất WebGL không hỗ trợ bầu trời
  }
}

function revealWebGlLanterns(map: MapLibreMapInstance, theme: DemoTheme): void {
  if (typeof map.setPaintProperty !== "function") return;
  const target = getLanternTargetOpacities(theme);
  const updates: ReadonlyArray<readonly [string, string, number]> = [
    [LT_LAYER_PROVINCE_HALO, "circle-opacity", target.provinceHalo],
    [LT_LAYER_PROVINCE_CORE, "circle-opacity", target.provinceCore],
    [LT_LAYER_PROVINCE_CORE, "circle-stroke-opacity", target.provinceStroke],
    [LT_LAYER_LANTERN_HALO, "circle-opacity", target.lanternHalo],
    [LT_LAYER_LANTERN_CORE, "circle-opacity", target.lanternCore],
    [LT_LAYER_LANTERN_CORE, "circle-stroke-opacity", target.lanternStroke],
    [LT_LAYER_CLUSTER_HALO, "circle-opacity", target.clusterHalo],
    [LT_LAYER_CLUSTER_CORE, "circle-opacity", target.clusterCore],
    [LT_LAYER_CLUSTER_CORE, "circle-stroke-opacity", target.clusterStroke],
  ];
  for (const [layerId, prop, value] of updates) {
    try {
      map.setPaintProperty(layerId, prop, value);
    } catch {
      // Bỏ qua nếu style đang nạp lại
    }
  }
}

/**
 * Xây dựng MapLibre Style "Đêm Sơn Mài / Giấy Dó Cổ" 100% nội bộ (§4.3 & §4.4):
 * - Vá D18: `relief-raster` tắt hẳn từ z 7.5 → 9.5, đồng thời `provinces-fill` sơn mài bật 0 → 0.94.
 * - Vá D14: xóa hoàn toàn quầng cyan neon `vietnam-coast-halo-outer`.
 * - Đèn Lồng Tụ Khí WebGL (`lt-stories`, `lt-provinces`) — 0 chữ số trên bản đồ.
 */
export function buildSelfHostedVietnamStyle(
  theme: DemoTheme,
  options: {
    readonly initialLanternsHidden?: boolean;
    readonly storiesData?: unknown;
    readonly provincesData?: unknown;
    readonly selectedZoneData?: unknown;
  } = {},
) {
  const isNight = theme === "night";
  const emptyFc = { type: "FeatureCollection", features: [] };

  return {
    version: 8,
    sources: {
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
      "selected-zone": {
        type: "geojson",
        data: options.selectedZoneData ?? emptyFc,
      },
      [LT_PROVINCES_SOURCE_ID]: {
        type: "geojson",
        data: options.provincesData ?? emptyFc,
      },
      [LT_STORIES_SOURCE_ID]: {
        type: "geojson",
        data: options.storiesData ?? emptyFc,
        cluster: true,
        clusterRadius: LT_CLUSTER_RADIUS_PX,
        clusterMaxZoom: LT_CLUSTER_MAX_ZOOM,
      },
    },
    layers: [
      {
        id: "ocean-bg",
        type: "background",
        paint: {
          "background-color": isNight ? "#070A0E" : "#DDD5C3",
        },
      },
      {
        id: "relief-raster",
        type: "raster",
        source: "vietnam-relief",
        paint: {
          "raster-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, 0.85, 9.5, 0.22],
          "raster-saturation": isNight ? -0.55 : -0.35,
          "raster-brightness-max": isNight ? 0.42 : 0.96,
          "raster-contrast": isNight ? 0.25 : 0.08,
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
          "fill-color": isNight ? "#080B0E" : "#E6DFCF",
          "fill-opacity": isNight ? 0.78 : 0.6,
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
          "fill-color": isNight ? "rgba(201, 155, 86, 0.04)" : "rgba(143, 93, 30, 0.06)",
        },
      },
      {
        id: "archipelago-ring-line",
        type: "line",
        source: "vietnam-geo",
        filter: ["==", ["get", "layer"], "archipelago_ring"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.35)" : "rgba(143, 93, 30, 0.32)",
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
          "line-color": isNight ? "rgba(201, 155, 86, 0.16)" : "rgba(143, 93, 30, 0.14)",
          "line-width": 6,
          "line-blur": 6,
        },
      },
      {
        id: "provinces-fill",
        type: "fill",
        source: "vietnam-provinces",
        paint: {
          "fill-color": isNight ? "#10151A" : "#F3EDE0",
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, 0, 9.5, 0.78],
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
            isNight ? "rgba(201, 155, 86, 0.1)" : "rgba(143, 93, 30, 0.1)",
            ["boolean", ["feature-state", "hover"], false],
            isNight ? "rgba(201, 155, 86, 0.06)" : "rgba(143, 93, 30, 0.06)",
            "transparent",
          ],
          "fill-opacity": 1,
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
          "line-color": isNight ? "rgba(150, 176, 172, 0.3)" : "rgba(70, 104, 112, 0.42)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.6, 11, 1.6],
          "line-blur": 0.6,
        },
      },
      {
        id: "provinces-line",
        type: "line",
        source: "vietnam-provinces",
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.26)" : "rgba(110, 80, 40, 0.34)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 10, 0.9],
        },
      },
      {
        id: "vietnam-national-rim",
        type: "line",
        source: "vietnam-neighbors",
        filter: ["==", ["get", "layer"], "vietnam_mainland_glow"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.38)" : "rgba(143, 93, 30, 0.38)",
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
            0.92,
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
          "circle-color": isNight ? "rgba(201, 155, 86, 0.22)" : "rgba(143, 93, 30, 0.16)",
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
          "circle-stroke-color": isNight ? "#070A0E" : "#F3EDE0",
          "circle-stroke-width": 0.9,
        },
      },
      {
        id: "selected-zone-fill",
        type: "fill",
        source: "selected-zone",
        paint: {
          "fill-color": isNight ? "#C99B56" : "#8F5D1E",
          "fill-opacity": isNight ? 0.11 : 0.1,
        },
      },
      {
        id: "selected-zone-ring",
        type: "line",
        source: "selected-zone",
        paint: {
          "line-color": isNight ? "#DFBA7B" : "#8F5D1E",
          "line-width": 1.2,
          "line-dasharray": [3, 3],
          "line-opacity": 0.85,
        },
      },
      ...buildLanternLayers(theme, { initialHidden: options.initialLanternsHidden }),
    ],
  };
}

/** Chuyển tọa độ (lat, lng) sang vị trí SVG trong bản đồ dự phòng khi WebGL chưa sẵn sàng. */
function projectVietnamSvg(lat: number, lng: number): { x: number; y: number } {
  const minLng = 101.6;
  const maxLng = 116.4;
  const minLat = 7.8;
  const maxLat = 23.8;
  const x = ((lng - minLng) / (maxLng - minLng)) * 420;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 560;
  return { x, y };
}

/** Biểu tượng vị trí của tôi ◎ nét 1.5px */
function MyLocationTargetIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <path
        d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export interface VietnamMapCanvasProps {
  theme: DemoTheme;
  stories: readonly FeedStory[];
  allStories: readonly FeedStory[];
  provinceClusters: readonly MapProvinceCluster[];
  hasActiveFilter?: boolean;
  selectedProvinceCode: string;
  selectedStory: FeedStory | null;
  flyTarget: MapFlyTarget | null;
  scanning?: boolean;
  scanResult?: ScanNearbyResponse | null;
  scanAnchorLabel?: string | null;
  /** @deprecated Scrim khi mở reader nay do workspace quản lý (§6.4) */
  drawerOpen?: boolean;
  mapCenterRef?: React.MutableRefObject<{ lat: number; lng: number }>;
  // ===== Contract mới (§6.4) =====
  introRun?: boolean;
  onReady?: (info: { beaconPx: { x: number; y: number } }) => void;
  sheetDetent?: SheetDetent;
  locationPickerOpen?: boolean;
  onLocationPickerOpenChange?: (open: boolean) => void;
  onFocusChange?: (focus: MapFocus) => void;
  onVisibleStoriesChange?: (storyIds: readonly string[]) => void;
  // ===== Callbacks hiện có =====
  onSelectStory: (story: FeedStory) => void;
  onSelectProvince: (
    provinceCode: string,
    coords?: { lat: number; lng: number; zoom?: number },
  ) => void;
  onSelectSovereignty: (id: string, provinceCode: string, lat: number, lng: number) => void;
  onResetOverview: () => void;
  onScanNearby?: (coords: { lat: number; lng: number; label: string }) => void;
  onDismissScanResult?: () => void;
  onSelectNearbyStoryId?: (storyId: string) => void;
}

export function VietnamMapCanvas({
  theme,
  stories,
  allStories,
  provinceClusters,
  hasActiveFilter = false,
  selectedProvinceCode,
  selectedStory,
  flyTarget,
  scanResult = null,
  scanAnchorLabel = null,
  mapCenterRef,
  introRun = false,
  onReady,
  sheetDetent = "peek",
  locationPickerOpen,
  onLocationPickerOpenChange,
  onFocusChange,
  onVisibleStoriesChange,
  onSelectStory,
  onSelectProvince,
  onSelectSovereignty,
  onResetOverview,
  onDismissScanResult,
  onSelectNearbyStoryId,
}: VietnamMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapInstance | null>(null);
  const beaconMarkerRef = useRef<MapLibreMarkerInstance | null>(null);
  const selectedMarkerRef = useRef<MapLibreMarkerInstance | null>(null);
  const selectedMarkerElRef = useRef<HTMLElement | null>(null);
  const lastNudgedStoryIdRef = useRef<string | null>(null);
  const lastFlySeqRef = useRef<number | null>(null);
  const sovereigntyMarkersRef = useRef<MapLibreMarkerInstance[]>([]);
  const seaMarkersRef = useRef<MapLibreMarkerInstance[]>([]);
  const cityMarkersRef = useRef<CityMarkerRecord[]>([]);
  const hoveredFeatureIdRef = useRef<number | null>(null);
  const selectedFeatureIdRef = useRef<number | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLFieldSetElement | null>(null);

  // Tooltip tỉnh theo con trỏ dùng trực tiếp DOM ref để đạt 60fps, 0 React re-render
  const tooltipElRef = useRef<HTMLDivElement | null>(null);
  const tooltipTitleRef = useRef<HTMLElement | null>(null);
  const tooltipCountRef = useRef<HTMLSpanElement | null>(null);
  const hoverRafRef = useRef<number | null>(null);

  const [mapMode, setMapMode] = useState<"loading" | "maplibre" | "fallback">("loading");
  const [zoomGe6, setZoomGe6] = useState(true);
  const [zoomGe78, setZoomGe78] = useState(true);
  const [zoomGe8, setZoomGe8] = useState(true);
  const [styleReadySeq, setStyleReadySeq] = useState(0);
  const [geoLabels, setGeoLabels] = useState<readonly GeoPointLabel[]>([]);
  const [gpsPending, setGpsPending] = useState(false);
  const [beaconIntroActive, setBeaconIntroActive] = useState(false);

  // Vị trí hiện tại chỉ giữ trong bộ nhớ React (không localStorage, không lịch sử — AGENTS #5)
  const [mapFocus, setMapFocus] = useState<MapFocus>(() => ({
    source: "preset",
    label: LT_DEFAULT_PRESET.focusLabel,
    lat: LT_DEFAULT_PRESET.lat,
    lng: LT_DEFAULT_PRESET.lng,
  }));

  // Hỗ trợ cả controlled (`locationPickerOpen`) lẫn uncontrolled fallback
  const [internalPickerOpen, setInternalPickerOpen] = useState(false);
  const isPickerOpen = locationPickerOpen ?? internalPickerOpen;
  const setPickerOpen = useCallback(
    (next: boolean) => {
      setInternalPickerOpen(next);
      onLocationPickerOpenChange?.(next);
    },
    [onLocationPickerOpenChange],
  );

  // Các ref ổn định cho listeners MapLibre
  const themeRef = useRef<DemoTheme>(theme);
  const initialThemeRef = useRef<DemoTheme>(theme);
  const storiesRef = useRef(stories);
  const allStoriesRef = useRef(allStories);
  const selectedStoryRef = useRef(selectedStory);
  const focusRef = useRef<MapFocus>(mapFocus);
  const expectIntroRef = useRef(false);
  const introExecutedRef = useRef(false);
  const introFallbackTimerRef = useRef<number | null>(null);
  const lastVisibleKeyRef = useRef<string | null>(null);

  const onReadyRef = useRef(onReady);
  const onSelectStoryRef = useRef(onSelectStory);
  const onSelectProvinceRef = useRef(onSelectProvince);
  const onSelectSovereigntyRef = useRef(onSelectSovereignty);
  const onFocusChangeRef = useRef(onFocusChange);
  const onVisibleStoriesChangeRef = useRef(onVisibleStoriesChange);

  useEffect(() => {
    themeRef.current = theme;
    storiesRef.current = stories;
    allStoriesRef.current = allStories;
    selectedStoryRef.current = selectedStory;
    focusRef.current = mapFocus;
    onReadyRef.current = onReady;
    onSelectStoryRef.current = onSelectStory;
    onSelectProvinceRef.current = onSelectProvince;
    onSelectSovereigntyRef.current = onSelectSovereignty;
    onFocusChangeRef.current = onFocusChange;
    onVisibleStoriesChangeRef.current = onVisibleStoriesChange;
  }, [
    theme,
    stories,
    allStories,
    selectedStory,
    mapFocus,
    onReady,
    onSelectStory,
    onSelectProvince,
    onSelectSovereignty,
    onFocusChange,
    onVisibleStoriesChange,
  ]);

  const getViewportSize = useCallback(() => {
    const el = containerRef.current;
    return {
      width: el?.clientWidth && el.clientWidth > 0 ? el.clientWidth : 402,
      height: el?.clientHeight && el.clientHeight > 0 ? el.clientHeight : 874,
    };
  }, []);

  const getSafePadding = useCallback((): MapCameraPadding => {
    const pad = clampCameraPadding(LT_CAMERA_PADDING, getViewportSize());
    return { top: pad.top, bottom: pad.bottom, left: pad.left, right: pad.right };
  }, [getViewportSize]);

  const getTargetFocusZoom = useCallback(
    (center: { lat: number; lng: number }) => {
      const pool = storiesRef.current.length > 0 ? storiesRef.current : allStoriesRef.current;
      if (pool.length === 0) return LT_FOCUS_ZOOM;
      return computeFocusZoom(center, pool, getViewportSize());
    },
    [getViewportSize],
  );

  // Phát vị trí focus hiện tại cho Peek sheet mỗi khi thay đổi
  useEffect(() => {
    onFocusChangeRef.current?.(mapFocus);
  }, [mapFocus]);

  // Đếm truyện theo từng tỉnh/thành cho tooltip hover 34 tỉnh
  const storyCountByProvince = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of allStories) {
      counts.set(s.province_code, (counts.get(s.province_code) ?? 0) + 1);
    }
    for (const c of provinceClusters) {
      if (!counts.has(c.province_code)) {
        counts.set(c.province_code, c.story_count);
      }
    }
    return counts;
  }, [allStories, provinceClusters]);

  const storyCountByProvinceRef = useRef(storyCountByProvince);
  useEffect(() => {
    storyCountByProvinceRef.current = storyCountByProvince;
  }, [storyCountByProvince]);

  const effectiveProvinceClusters = useMemo<readonly MapProvinceCluster[]>(() => {
    if (!hasActiveFilter && provinceClusters.length > 0) return provinceClusters;
    const countMap = new Map<string, number>();
    for (const story of stories) {
      countMap.set(story.province_code, (countMap.get(story.province_code) ?? 0) + 1);
    }
    return VIETNAM_PROVINCES.filter((p) => (countMap.get(p.code) ?? 0) > 0).map((p) => ({
      province_code: p.code,
      name: p.name,
      story_count: countMap.get(p.code) ?? 0,
      lat: p.centerLat,
      lng: p.centerLng,
    }));
  }, [hasActiveFilter, provinceClusters, stories]);

  const effectiveProvinceClustersRef = useRef(effectiveProvinceClusters);
  useEffect(() => {
    effectiveProvinceClustersRef.current = effectiveProvinceClusters;
  }, [effectiveProvinceClusters]);

  /** Phát danh sách ID truyện đang nằm trong khung nhìn bản đồ (không phát trùng) */
  const emitVisibleStories = useCallback((map: MapLibreMapInstance) => {
    try {
      const bounds = map.getBounds();
      const west = bounds.getWest();
      const south = bounds.getSouth();
      const east = bounds.getEast();
      const north = bounds.getNorth();
      const visibleIds: string[] = [];
      for (const story of storiesRef.current) {
        if (
          story.lng >= west &&
          story.lng <= east &&
          story.lat >= south &&
          story.lat <= north
        ) {
          visibleIds.push(story.id);
        }
      }
      const key = visibleIds.join(",");
      if (key !== lastVisibleKeyRef.current) {
        lastVisibleKeyRef.current = key;
        onVisibleStoriesChangeRef.current?.(visibleIds);
      }
    } catch {
      // Bỏ qua khi map chưa hoàn tất layout
    }
  }, []);

  /**
   * Cập nhật vị trí thẻ tên đèn đang chọn để KHÔNG BAO GIỜ bị dải tìm kiếm trên đỉnh
   * hay mép khung máy che khuất (lật `.is-below` khi y < 168px, ẩn khi lọt dưới dải tìm kiếm).
   */
  const updateSelectedTagPlacement = useCallback(
    (map: MapLibreMapInstance) => {
      const el = selectedMarkerElRef.current;
      const sel = selectedStoryRef.current;
      if (!el || !sel) return;
      try {
        const pt = map.project([sel.lng, sel.lat]);
        const vp = getViewportSize();
        let placement: "above" | "below" | "hidden" = "above";
        if (pt.y < 118 || pt.y > vp.height - 86 || pt.x < 12 || pt.x > vp.width - 12) {
          placement = "hidden";
        } else if (pt.y < 168) {
          placement = "below";
        }
        el.dataset.tagPlacement = placement;
        el.classList.toggle("is-below", placement === "below");

        // Giữ thẻ kính (max 220px) luôn gọn trong lề trái/phải khung máy
        const halfTag = 114;
        const margin = 12;
        let shiftX = 0;
        if (pt.x - halfTag < margin) {
          shiftX = Math.round(margin - (pt.x - halfTag));
        } else if (pt.x + halfTag > vp.width - margin) {
          shiftX = Math.round(vp.width - margin - (pt.x + halfTag));
        }
        el.style.setProperty("--lt-tag-shift-x", `${shiftX}px`);
      } catch {
        // Bỏ qua nếu map chưa chiếu xong
      }
    },
    [getViewportSize],
  );

  /** Ẩn nhãn đô thị va chạm quanh beacon, đèn đang chọn hoặc vùng chữ 2 nhãn chủ quyền (§4.4, PS-02) */
  const updateCityLabelCollisions = useCallback((map: MapLibreMapInstance) => {
    const records = cityMarkersRef.current;
    if (records.length === 0) return;

    const pointObstacles: Array<{ x: number; y: number }> = [];
    const sovObstacles: Array<{ x: number; y: number }> = [];
    try {
      const focus = focusRef.current;
      pointObstacles.push(map.project([focus.lng, focus.lat]));
      const sel = selectedStoryRef.current;
      if (sel) {
        pointObstacles.push(map.project([sel.lng, sel.lat]));
      }
      for (const item of SOVEREIGNTY_LABELS) {
        sovObstacles.push(map.project([item.lng, item.lat]));
      }
    } catch {
      return;
    }

    for (const rec of records) {
      try {
        const pt = map.project([rec.lng, rec.lat]);
        let collided = false;
        for (const obs of pointObstacles) {
          if (Math.hypot(pt.x - obs.x, pt.y - obs.y) <= LT_LABEL_COLLISION_PX) {
            collided = true;
            break;
          }
        }
        if (!collided) {
          for (const sov of sovObstacles) {
            if (
              Math.abs(pt.x - sov.x) <= LT_SOV_COLLISION_HALF_W_PX &&
              Math.abs(pt.y - sov.y) <= LT_SOV_COLLISION_HALF_H_PX
            ) {
              collided = true;
              break;
            }
          }
        }
        rec.el.dataset.collided = collided ? "true" : "false";
      } catch {
        // Bỏ qua nếu tọa độ ngoài vùng chiếu
      }
    }
  }, []);

  const fitOverviewCamera = useCallback(
    (animated: boolean) => {
      const map = mapRef.current;
      if (!map) return;
      const reduced = ltPrefersReducedMotion();
      const duration = animated && !reduced ? LT_OVERVIEW_DURATION_MS : 0;
      const overviewPad = computeOverviewPadding(getViewportSize());
      try {
        map.fitBounds(LT_OVERVIEW_BOUNDS, {
          padding: {
            top: overviewPad.top,
            bottom: overviewPad.bottom,
            left: overviewPad.left,
            right: overviewPad.right,
          },
          pitch: LT_OVERVIEW_PITCH,
          duration,
          easing: ltEaseOutQuart,
          essential: true,
        });
      } catch {
        map.easeTo({
          center: OVERVIEW_FALLBACK_CENTER,
          zoom: 4.8,
          pitch: LT_OVERVIEW_PITCH,
          duration,
          easing: ltEaseOutQuart,
          essential: true,
        });
      }
    },
    [getViewportSize],
  );

  /** Gọi Geolocation một lần duy nhất (không watchPosition, không lưu lịch sử — AGENTS #5) */
  const requestUserLocation = useCallback(
    (manual: boolean) => {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        const fallback: MapFocus = {
          source: "fallback",
          label: LT_DEFAULT_PRESET.focusLabel,
          notice: "Chưa lấy được vị trí · Đang xem quanh Hồ Gươm",
          lat: LT_DEFAULT_PRESET.lat,
          lng: LT_DEFAULT_PRESET.lng,
        };
        focusRef.current = fallback;
        setMapFocus(fallback);
        return;
      }

      setGpsPending(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsPending(false);
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;

          if (!isWithinVietnam(lat, lng)) {
            const outsideFallback: MapFocus = {
              source: "fallback",
              label: LT_DEFAULT_PRESET.focusLabel,
              notice: "Bạn đang ở ngoài Việt Nam · Đang xem quanh Hồ Gươm",
              lat: LT_DEFAULT_PRESET.lat,
              lng: LT_DEFAULT_PRESET.lng,
            };
            focusRef.current = outsideFallback;
            setMapFocus(outsideFallback);
            return;
          }

          const prev = focusRef.current;
          const nextFocus: MapFocus = {
            source: "gps",
            label: resolveNearestPlaceLabel(lat, lng),
            lat,
            lng,
          };
          focusRef.current = nextFocus;
          setMapFocus(nextFocus);
          if (mapCenterRef) {
            mapCenterRef.current = { lat, lng };
          }

          const map = mapRef.current;
          if (!map) return;

          const targetZoom = getTargetFocusZoom(nextFocus);
          const padding = getSafePadding();
          const reduced = ltPrefersReducedMotion();

          // Nếu intro chưa chạy: nhảy trước tới vị trí thật để intro bay thẳng vào bạn
          if (expectIntroRef.current && !introExecutedRef.current) {
            map.jumpTo({
              center: [lng, lat],
              zoom: targetZoom + LT_INTRO.cameraZoomFrom,
              pitch: LT_INTRO.cameraPitchFrom,
              padding,
            });
            return;
          }

          const shiftM = haversineDistanceMeters(prev, nextFocus);
          if (!manual && shiftM < LT_GPS_MIN_SHIFT_M) return;

          if (reduced) {
            map.jumpTo({
              center: [lng, lat],
              zoom: targetZoom,
              pitch: LT_OVERVIEW_PITCH,
              padding,
            });
          } else {
            map.flyTo({
              center: [lng, lat],
              zoom: targetZoom,
              pitch: LT_OVERVIEW_PITCH,
              padding,
              duration: LT_GPS_FLY_DURATION_MS,
              easing: ltEaseOutQuart,
              essential: true,
            });
          }
        },
        () => {
          setGpsPending(false);
          // Nếu trước đó chưa có GPS thật thì gắn thông báo rơi về preset Hà Nội
          setMapFocus((prev) => {
            if (prev.source === "gps") return prev;
            const next: MapFocus = {
              source: "fallback",
              label: LT_DEFAULT_PRESET.focusLabel,
              notice: "Chưa lấy được vị trí · Đang xem quanh Hồ Gươm",
              lat: LT_DEFAULT_PRESET.lat,
              lng: LT_DEFAULT_PRESET.lng,
            };
            focusRef.current = next;
            return next;
          });
        },
        {
          enableHighAccuracy: false,
          timeout: 4000,
          maximumAge: 60000,
        },
      );
    },
    [getSafePadding, getTargetFocusZoom, mapCenterRef],
  );

  // Xin vị trí thật 1 lần ngay khi vào trang (song song với khởi tạo bản đồ tại preset Hà Nội)
  useEffect(() => {
    requestUserLocation(false);
  }, [requestUserLocation]);

  // Nạp nhãn biển và đô thị từ GeoJSON nội bộ 1 lần duy nhất
  useEffect(() => {
    let active = true;
    fetch(LOCAL_GEOGRAPHY_GEOJSON_URL)
      .then((res) => (res.ok ? (res.json() as Promise<GeoJsonFeatureCollectionLike>) : null))
      .then((data) => {
        if (!active || !data?.features) return;
        const parsed: GeoPointLabel[] = [];
        for (const feat of data.features) {
          const props = feat.properties ?? {};
          const layer = typeof props.layer === "string" ? props.layer : "";
          const coords = feat.geometry?.coordinates;
          if (
            feat.geometry?.type !== "Point" ||
            !Array.isArray(coords) ||
            coords.length < 2 ||
            typeof coords[0] !== "number" ||
            typeof coords[1] !== "number"
          ) {
            continue;
          }
          const name = typeof props.name === "string" ? props.name : "";
          if (!name) continue;
          if (layer === "sea_label") {
            parsed.push({ kind: "sea", name, lng: coords[0], lat: coords[1] });
          } else if (layer === "city_label") {
            parsed.push({
              kind: "city",
              name,
              lng: coords[0],
              lat: coords[1],
              tier: typeof props.tier === "number" ? props.tier : 2,
              provinceCode:
                typeof props.province_code === "string" ? props.province_code : undefined,
            });
          }
        }
        setGeoLabels(parsed);
      })
      .catch(() => {
        // Bỏ qua nếu tệp địa lý chưa sẵn sàng
      });
    return () => {
      active = false;
    };
  }, []);

  // Khởi tạo MapLibre GL JS nội bộ 1 lần duy nhất
  useEffect(() => {
    let disposed = false;

    const hideHoverTooltip = () => {
      if (hoverRafRef.current !== null) {
        window.cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = null;
      }
      if (tooltipElRef.current) {
        tooltipElRef.current.dataset.visible = "false";
      }
    };

    const willRunIntro = !ltPrefersReducedMotion() && !safeHasSeenIntro();
    expectIntroRef.current = willRunIntro;

    loadSelfHostedMapLibre()
      .then((maplibregl) => {
        if (disposed || !containerRef.current) return;
        try {
          const startFocus = focusRef.current;
          const targetZoom = getTargetFocusZoom(startFocus);
          const startZoom = willRunIntro ? targetZoom + LT_INTRO.cameraZoomFrom : targetZoom;
          const startPitch = LT_OVERVIEW_PITCH;

          const map = new maplibregl.Map({
            container: containerRef.current,
            style: buildSelfHostedVietnamStyle(initialThemeRef.current, {
              initialLanternsHidden: willRunIntro,
            }),
            center: [startFocus.lng, startFocus.lat],
            zoom: startZoom,
            pitch: startPitch,
            minZoom: 3.0,
            maxZoom: 15.5,
            maxPitch: 45,
            maxBounds: [
              [75.0, -18.0],
              [140.0, 42.0],
            ],
            attributionControl: false,
          });

          const syncViewport = () => {
            const z = map.getZoom();
            const c = map.getCenter();
            const nextCenter = {
              lat: Number(c.lat.toFixed(4)),
              lng: Number(c.lng.toFixed(4)),
            };
            if (mapCenterRef) {
              mapCenterRef.current = nextCenter;
            }
            const nextGe6 = z >= 6;
            const nextGe78 = z >= LT_PROVINCE_INTERACT_MAX_ZOOM;
            const nextGe8 = z >= 8;
            setZoomGe6((prev) => (prev === nextGe6 ? prev : nextGe6));
            setZoomGe78((prev) => (prev === nextGe78 ? prev : nextGe78));
            setZoomGe8((prev) => (prev === nextGe8 ? prev : nextGe8));
            if (nextGe78) {
              if (hoveredFeatureIdRef.current !== null) {
                try {
                  map.setFeatureState(
                    { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                    { hover: false },
                  );
                } catch {
                  // Bỏ qua khi đang đổi giao diện
                }
                hoveredFeatureIdRef.current = null;
                map.getCanvas().style.cursor = "";
              }
              hideHoverTooltip();
            }
            emitVisibleStories(map);
            updateCityLabelCollisions(map);
            updateSelectedTagPlacement(map);
          };

          map.on("load", () => {
            if (disposed) return;
            const liveFocus = focusRef.current;
            const liveTargetZoom = getTargetFocusZoom(liveFocus);
            const liveStartZoom = willRunIntro
              ? liveTargetZoom + LT_INTRO.cameraZoomFrom
              : liveTargetZoom;
            const padding = getSafePadding();

            map.jumpTo({
              center: [liveFocus.lng, liveFocus.lat],
              zoom: liveStartZoom,
              pitch: LT_OVERVIEW_PITCH,
              padding,
            });

            applyMapSky(map, themeRef.current);
            setMapMode("maplibre");
            setStyleReadySeq((s) => s + 1);
            syncViewport();

            // Phát tọa độ pixel của beacon để lỗ sương intro mở rộng đúng tâm vị trí bạn (§5.1)
            const vp = getViewportSize();
            let beaconPx = { x: Math.round(vp.width / 2), y: Math.round(vp.height * 0.42) };
            try {
              const projected = map.project([liveFocus.lng, liveFocus.lat]);
              if (Number.isFinite(projected.x) && Number.isFinite(projected.y)) {
                beaconPx = { x: Math.round(projected.x), y: Math.round(projected.y) };
              }
            } catch {
              // Giữ tâm mặc định nếu phép chiếu chưa sẵn sàng
            }
            onReadyRef.current?.({ beaconPx });

            // Dự phòng an toàn: nếu cha không bật `introRun`, tự đưa camera & đèn về trạng thái hiển thị
            if (willRunIntro) {
              introFallbackTimerRef.current = window.setTimeout(() => {
                if (disposed || introExecutedRef.current) return;
                introExecutedRef.current = true;
                const f = focusRef.current;
                map.easeTo({
                  center: [f.lng, f.lat],
                  zoom: getTargetFocusZoom(f),
                  pitch: LT_OVERVIEW_PITCH,
                  padding: getSafePadding(),
                  duration: LT_INTRO.cameraMs,
                  easing: ltEaseOutQuart,
                  essential: true,
                });
                revealWebGlLanterns(map, themeRef.current);
              }, 360);
            }
          });

          map.on("style.load", () => {
            if (disposed) return;
            applyMapSky(map, themeRef.current);
            setStyleReadySeq((s) => s + 1);
          });

          map.on("move", () => {
            if (!disposed) updateSelectedTagPlacement(map);
          });
          map.on("moveend", syncViewport);

          // Tương tác bấm đèn truyện WebGL (z >= 7)
          const handleLanternClick = (e: MapMouseEventLike) => {
            const feat = e.features?.[0];
            const storyId = typeof feat?.properties?.id === "string" ? feat.properties.id : "";
            if (!storyId) return;
            const story =
              storiesRef.current.find((s) => s.id === storyId) ??
              allStoriesRef.current.find((s) => s.id === storyId);
            if (!story) return;
            hideHoverTooltip();
            onSelectStoryRef.current(story);
          };
          map.on("click", LT_LAYER_LANTERN_CORE, handleLanternClick);
          map.on("click", LT_LAYER_LANTERN_HALO, handleLanternClick);

          // Tương tác bấm cụm đèn WebGL → mở cụm mượt (MapLibre v4 trả Promise<number>)
          const handleClusterClick = (e: MapMouseEventLike) => {
            const feat = e.features?.[0];
            const rawClusterId = feat?.properties?.cluster_id;
            const clusterId = typeof rawClusterId === "number" ? rawClusterId : Number.NaN;
            const coords = feat?.geometry?.coordinates;
            if (
              !Number.isFinite(clusterId) ||
              !Array.isArray(coords) ||
              coords.length < 2 ||
              typeof coords[0] !== "number" ||
              typeof coords[1] !== "number"
            ) {
              return;
            }
            const source = map.getSource(LT_STORIES_SOURCE_ID);
            if (!source || typeof source.getClusterExpansionZoom !== "function") return;
            hideHoverTooltip();
            void source
              .getClusterExpansionZoom(clusterId)
              .then((expansionZoom) => {
                if (disposed) return;
                const reduced = ltPrefersReducedMotion();
                const targetZ = Math.min(Math.max(expansionZoom + 0.4, map.getZoom() + 1), 14.5);
                if (reduced) {
                  map.jumpTo({
                    center: [coords[0] as number, coords[1] as number],
                    zoom: targetZ,
                    pitch: LT_OVERVIEW_PITCH,
                    padding: getSafePadding(),
                  });
                } else {
                  map.easeTo({
                    center: [coords[0] as number, coords[1] as number],
                    zoom: targetZ,
                    pitch: LT_OVERVIEW_PITCH,
                    padding: getSafePadding(),
                    duration: LT_CLUSTER_EXPAND_DURATION_MS,
                    easing: ltEaseOutQuart,
                    essential: true,
                  });
                }
              })
              .catch(() => {
                // Bỏ qua nếu nguồn đang cập nhật
              });
          };
          map.on("click", LT_LAYER_CLUSTER_CORE, handleClusterClick);
          map.on("click", LT_LAYER_CLUSTER_HALO, handleClusterClick);

          // Tương tác bấm đèn tỉnh (z < 7)
          const handleProvinceLanternClick = (e: MapMouseEventLike) => {
            const feat = e.features?.[0];
            const code =
              typeof feat?.properties?.province_code === "string"
                ? feat.properties.province_code
                : "";
            if (!code) return;
            const coords = feat?.geometry?.coordinates;
            const prov = PROVINCE_BY_CODE.get(code);
            const lng =
              Array.isArray(coords) && typeof coords[0] === "number" ? coords[0] : prov?.centerLng;
            const lat =
              Array.isArray(coords) && typeof coords[1] === "number" ? coords[1] : prov?.centerLat;
            hideHoverTooltip();
            onSelectProvinceRef.current(
              code,
              lat !== undefined && lng !== undefined ? { lat, lng, zoom: 9.6 } : undefined,
            );
          };
          map.on("click", LT_LAYER_PROVINCE_CORE, handleProvinceLanternClick);
          map.on("click", LT_LAYER_PROVINCE_HALO, handleProvinceLanternClick);

          // Con trỏ chuột khi di qua đèn/cụm WebGL
          for (const layerId of INTERACTIVE_LANTERN_LAYERS) {
            map.on("mouseenter", layerId, () => {
              map.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", layerId, () => {
              map.getCanvas().style.cursor = "";
            });
          }

          // Di chuột qua 34 tỉnh/thành trên desktop — chỉ kích hoạt ở zoom toàn cảnh/vùng (< 7.8, PS-03b)
          map.on("mousemove", "provinces-fill", (e) => {
            if (map.getZoom() >= LT_PROVINCE_INTERACT_MAX_ZOOM) {
              if (hoveredFeatureIdRef.current !== null) {
                try {
                  map.setFeatureState(
                    { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                    { hover: false },
                  );
                } catch {
                  // Bỏ qua khi đang đổi giao diện
                }
                hoveredFeatureIdRef.current = null;
                map.getCanvas().style.cursor = "";
              }
              hideHoverTooltip();
              return;
            }
            const feat = e.features?.[0];
            if (!feat) return;
            const props = feat.properties ?? {};
            const rawCode =
              typeof props.province_code === "string"
                ? props.province_code
                : typeof feat.id === "number"
                  ? String(feat.id).padStart(2, "0")
                  : "";
            const numericId =
              typeof feat.id === "number"
                ? feat.id
                : rawCode
                  ? Number.parseInt(rawCode, 10)
                  : Number.NaN;

            if (
              hoveredFeatureIdRef.current !== null &&
              hoveredFeatureIdRef.current !== numericId
            ) {
              try {
                map.setFeatureState(
                  { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                  { hover: false },
                );
              } catch {
                // Bỏ qua khi đang đổi giao diện
              }
            }

            if (Number.isFinite(numericId) && hoveredFeatureIdRef.current !== numericId) {
              hoveredFeatureIdRef.current = numericId;
              try {
                map.setFeatureState(
                  { source: "vietnam-provinces", id: numericId },
                  { hover: true },
                );
              } catch {
                // Bỏ qua khi đang đổi giao diện
              }
            }

            map.getCanvas().style.cursor = "pointer";

            const provInfo = rawCode ? PROVINCE_BY_CODE.get(rawCode) : undefined;
            const displayName =
              typeof props.display_name === "string" && props.display_name.trim()
                ? props.display_name
                : provInfo
                  ? formatProvinceDisplay(provInfo)
                  : typeof props.name === "string"
                    ? props.name
                    : "";

            const pt = e.point;
            if (displayName && pt && tooltipElRef.current) {
              const count = storyCountByProvinceRef.current.get(rawCode) ?? 0;
              if (hoverRafRef.current !== null) {
                window.cancelAnimationFrame(hoverRafRef.current);
              }
              hoverRafRef.current = window.requestAnimationFrame(() => {
                const el = tooltipElRef.current;
                if (!el) return;
                const hostWidth = containerRef.current?.clientWidth ?? 1200;
                const tx = Math.min(pt.x + 16, Math.max(160, hostWidth - 220));
                const ty = Math.max(pt.y - 44, 118);
                el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
                el.dataset.visible = "true";
                if (tooltipTitleRef.current) {
                  tooltipTitleRef.current.textContent = displayName;
                }
                if (tooltipCountRef.current) {
                  tooltipCountRef.current.textContent =
                    count > 0 ? `${count} câu chuyện` : "Chưa có truyện";
                }
              });
            }
          });

          map.on("mouseleave", "provinces-fill", () => {
            if (hoveredFeatureIdRef.current !== null) {
              try {
                map.setFeatureState(
                  { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                  { hover: false },
                );
              } catch {
                // Bỏ qua khi đang đổi giao diện
              }
              hoveredFeatureIdRef.current = null;
            }
            map.getCanvas().style.cursor = "";
            hideHoverTooltip();
          });

          // Bấm vào nền tỉnh (chỉ ở zoom < 7.8 và khi không bấm trúng đèn/cụm bên trên — PS-03b)
          map.on("click", "provinces-fill", (e) => {
            if (map.getZoom() >= LT_PROVINCE_INTERACT_MAX_ZOOM) return;
            if (e.point) {
              try {
                const hitLanterns = map.queryRenderedFeatures(e.point, {
                  layers: INTERACTIVE_LANTERN_LAYERS,
                });
                if (hitLanterns.length > 0) return;
              } catch {
                // Tiếp tục nếu layer chưa sẵn sàng
              }
            }
            const feat = e.features?.[0];
            if (!feat) return;
            const props = feat.properties ?? {};
            const code =
              typeof props.province_code === "string"
                ? props.province_code
                : typeof feat.id === "number"
                  ? String(feat.id).padStart(2, "0")
                  : "";
            if (!code) return;
            const prov = PROVINCE_BY_CODE.get(code);
            const lat =
              typeof props.center_lat === "number" ? props.center_lat : prov?.centerLat;
            const lng =
              typeof props.center_lng === "number" ? props.center_lng : prov?.centerLng;
            hideHoverTooltip();
            onSelectProvinceRef.current(
              code,
              lat !== undefined && lng !== undefined ? { lat, lng, zoom: 9.6 } : undefined,
            );
          });

          // Nhãn chủ quyền trang trọng cho Quần đảo Hoàng Sa & Trường Sa (không khung viền, luôn trên mọi ghim — AGENTS #8, D6)
          const sovMarkers: MapLibreMarkerInstance[] = [];
          for (const item of SOVEREIGNTY_LABELS) {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "lt-sovereignty-label lt-t-map-sov";
            el.dataset.sovereigntyId = item.id;
            el.setAttribute("aria-label", item.nameVi);
            const inner = document.createElement("span");
            inner.className = "lt-sovereignty-label__inner";
            const parenIdx = item.nameVi.indexOf(" (");
            if (parenIdx > 0) {
              const nameSpan = document.createElement("span");
              nameSpan.className = "lt-sovereignty-label__name";
              nameSpan.textContent = item.nameVi.slice(0, parenIdx);
              const parenSpan = document.createElement("span");
              parenSpan.className = "lt-sovereignty-label__paren";
              parenSpan.textContent = item.nameVi.slice(parenIdx);
              inner.appendChild(nameSpan);
              inner.appendChild(parenSpan);
            } else {
              inner.textContent = item.nameVi;
            }
            el.appendChild(inner);
            el.addEventListener("click", (ev) => {
              ev.stopPropagation();
              onSelectSovereigntyRef.current(item.id, item.provinceCode, item.lat, item.lng);
            });
            const marker = new maplibregl.Marker({ element: el, anchor: "center" })
              .setLngLat([item.lng, item.lat])
              .addTo(map);
            sovMarkers.push(marker);
          }

          sovereigntyMarkersRef.current = sovMarkers;
          mapRef.current = map;
        } catch {
          if (!disposed) {
            setMapMode("fallback");
            const vp = getViewportSize();
            onReadyRef.current?.({
              beaconPx: { x: Math.round(vp.width / 2), y: Math.round(vp.height * 0.42) },
            });
          }
        }
      })
      .catch(() => {
        if (!disposed) {
          setMapMode("fallback");
          const vp = getViewportSize();
          onReadyRef.current?.({
            beaconPx: { x: Math.round(vp.width / 2), y: Math.round(vp.height * 0.42) },
          });
        }
      });

    return () => {
      disposed = true;
      hideHoverTooltip();
      if (introFallbackTimerRef.current !== null) {
        window.clearTimeout(introFallbackTimerRef.current);
        introFallbackTimerRef.current = null;
      }
      beaconMarkerRef.current?.remove();
      beaconMarkerRef.current = null;
      selectedMarkerRef.current?.remove();
      selectedMarkerRef.current = null;
      selectedMarkerElRef.current = null;
      for (const m of sovereigntyMarkersRef.current) m.remove();
      sovereigntyMarkersRef.current = [];
      for (const m of seaMarkersRef.current) m.remove();
      seaMarkersRef.current = [];
      for (const rec of cityMarkersRef.current) rec.marker.remove();
      cityMarkersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [
    emitVisibleStories,
    getSafePadding,
    getTargetFocusZoom,
    getViewportSize,
    mapCenterRef,
    updateCityLabelCollisions,
    updateSelectedTagPlacement,
  ]);

  // Biên đạo Intro "Rẽ Sương" (§5.1): camera settle zoom-1 → đích, pitch 0 → 20; đèn WebGL sáng ở t=180ms
  useEffect(() => {
    if (!introRun || mapMode !== "maplibre" || introExecutedRef.current) return;
    const map = mapRef.current;
    if (!map) return;

    introExecutedRef.current = true;
    if (introFallbackTimerRef.current !== null) {
      window.clearTimeout(introFallbackTimerRef.current);
      introFallbackTimerRef.current = null;
    }

    const focus = focusRef.current;
    const targetZoom = getTargetFocusZoom(focus);
    const padding = getSafePadding();

    if (ltPrefersReducedMotion()) {
      map.jumpTo({
        center: [focus.lng, focus.lat],
        zoom: targetZoom,
        pitch: LT_OVERVIEW_PITCH,
        padding,
      });
      revealWebGlLanterns(map, themeRef.current);
      return;
    }

    setBeaconIntroActive(true);
    map.easeTo({
      center: [focus.lng, focus.lat],
      zoom: targetZoom,
      pitch: LT_OVERVIEW_PITCH,
      padding,
      duration: LT_INTRO.cameraMs,
      easing: ltEaseOutQuart,
      essential: true,
    });

    const lanternTimer = window.setTimeout(() => {
      if (mapRef.current) {
        revealWebGlLanterns(mapRef.current, themeRef.current);
      }
    }, LT_INTRO.lanternsDelayMs);

    const beaconDoneTimer = window.setTimeout(() => {
      setBeaconIntroActive(false);
    }, 480);

    return () => {
      window.clearTimeout(lanternTimer);
      window.clearTimeout(beaconDoneTimer);
    };
  }, [introRun, mapMode, getSafePadding, getTargetFocusZoom]);

  // Co giãn WebGL canvas tự động khi đổi khung iPhone ↔ Toàn màn hình
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let rafId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        mapRef.current?.resize();
      });
    });
    observer.observe(el);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Chuyển đổi trực tiếp bản đồ Đêm Sơn Mài <-> Giấy Dó Cổ (giữ nguyên dữ liệu đèn khi _diffStyle)
  useEffect(() => {
    if (initialThemeRef.current === theme) return;
    initialThemeRef.current = theme;
    const map = mapRef.current;
    if (!map) return;
    const sel = selectedStoryRef.current;
    map.setStyle(
      buildSelfHostedVietnamStyle(theme, {
        initialLanternsHidden: false,
        storiesData: buildLanternGeoJson(storiesRef.current),
        provincesData: buildProvinceLanternGeoJson(effectiveProvinceClustersRef.current),
        selectedZoneData: sel
          ? buildFuzzyCircleGeoJson(sel.lat, sel.lng, sel.unlock_radius_m, 36)
          : { type: "FeatureCollection", features: [] },
      }),
    );
    applyMapSky(map, theme);
    setStyleReadySeq((s) => s + 1);
  }, [theme]);

  // Cập nhật nguồn WebGL Đèn Lồng Tụ Khí (`lt-stories`) và phát danh sách truyện trong khung nhìn
  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(LT_STORIES_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(buildLanternGeoJson(stories));
    }
    emitVisibleStories(map);
  }, [stories, mapMode, styleReadySeq, emitVisibleStories]);

  // Cập nhật nguồn đèn tỉnh (`lt-provinces`, hiện ở zoom < 7)
  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(LT_PROVINCES_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(buildProvinceLanternGeoJson(effectiveProvinceClusters));
    }
  }, [effectiveProvinceClusters, mapMode, styleReadySeq]);

  // Đồng bộ trạng thái tỉnh đang chọn trên lớp polygon 34 tỉnh
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMode !== "maplibre" || styleReadySeq === 0) return;

    if (selectedFeatureIdRef.current !== null) {
      try {
        map.setFeatureState(
          { source: "vietnam-provinces", id: selectedFeatureIdRef.current },
          { selected: false },
        );
      } catch {
        // Bỏ qua nếu nguồn đang nạp lại
      }
      selectedFeatureIdRef.current = null;
    }

    if (selectedProvinceCode !== "ALL") {
      const nextId = Number.parseInt(selectedProvinceCode, 10);
      if (Number.isFinite(nextId)) {
        try {
          map.setFeatureState(
            { source: "vietnam-provinces", id: nextId },
            { selected: true },
          );
          selectedFeatureIdRef.current = nextId;
        } catch {
          // Bỏ qua khi nguồn đang nạp lại
        }
      }
    }
  }, [selectedProvinceCode, mapMode, styleReadySeq]);

  // Cập nhật vùng tròn mờ quanh câu chuyện đang chọn
  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource("selected-zone");
    if (!source || typeof source.setData !== "function") return;

    if (!selectedStory) {
      source.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    source.setData(
      buildFuzzyCircleGeoJson(selectedStory.lat, selectedStory.lng, selectedStory.unlock_radius_m, 36),
    );
  }, [selectedStory, mapMode, styleReadySeq]);

  // DOM Marker #1: La bàn định vị User Presence Beacon (§4.5)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = typeof window !== "undefined" ? window.maplibregl : undefined;
    if (
      !map ||
      !maplibregl ||
      mapMode !== "maplibre" ||
      styleReadySeq === 0 ||
      !Number.isFinite(mapFocus.lat) ||
      !Number.isFinite(mapFocus.lng)
    ) {
      return;
    }

    beaconMarkerRef.current?.remove();
    beaconMarkerRef.current = null;

    const isGps = mapFocus.source === "gps";
    const el = document.createElement("div");
    el.className = `lt-beacon ${isGps ? "is-gps" : "is-preset"}${beaconIntroActive ? " is-intro-entering" : ""}`;
    el.setAttribute("aria-hidden", "true");

    const inner = document.createElement("span");
    inner.className = "lt-beacon__inner";

    // Hai vòng tròn la bàn cổ mảnh (96px & 188px) quanh điểm đứng tạo khí chất Dư Địa Chí
    const compassInner = document.createElement("span");
    compassInner.className = "lt-beacon__compass-ring is-inner";
    const compassOuter = document.createElement("span");
    compassOuter.className = "lt-beacon__compass-ring is-outer";
    inner.appendChild(compassOuter);
    inner.appendChild(compassInner);

    if (isGps) {
      const ripple1 = document.createElement("span");
      ripple1.className = "lt-beacon__ripple";
      const ripple2 = document.createElement("span");
      ripple2.className = "lt-beacon__ripple is-delayed";
      inner.appendChild(ripple1);
      inner.appendChild(ripple2);
    }

    const dot = document.createElement("span");
    dot.className = "lt-beacon__dot";
    inner.appendChild(dot);
    el.appendChild(inner);

    beaconMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
      .setLngLat([mapFocus.lng, mapFocus.lat])
      .addTo(map);

    updateCityLabelCollisions(map);
  }, [mapFocus, mapMode, styleReadySeq, beaconIntroActive, updateCityLabelCollisions]);

  // DOM Marker #2: Đèn đang chọn + thẻ tên kính mỏng (§4.4)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = typeof window !== "undefined" ? window.maplibregl : undefined;
    if (!map || !maplibregl || mapMode !== "maplibre" || styleReadySeq === 0) return;

    selectedMarkerRef.current?.remove();
    selectedMarkerRef.current = null;
    selectedMarkerElRef.current = null;

    if (!selectedStory || !Number.isFinite(selectedStory.lat) || !Number.isFinite(selectedStory.lng)) {
      lastNudgedStoryIdRef.current = null;
      updateCityLabelCollisions(map);
      return;
    }

    const meta = CATEGORY_META[selectedStory.category];
    const pinColor = theme === "day" ? meta.dayColor : meta.nightColor;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lt-lantern-selected";
    btn.style.setProperty("--lt-selected-color", pinColor);
    btn.setAttribute("aria-label", `${selectedStory.title}, ${selectedStory.province_name}`);

    const inner = document.createElement("span");
    inner.className = "lt-lantern-selected__inner";

    const tag = document.createElement("span");
    tag.className = "lt-lantern-selected__tag lt-glass-thin";
    tag.textContent = selectedStory.title;

    const anchor = document.createElement("span");
    anchor.className = "lt-lantern-selected__anchor";
    anchor.setAttribute("aria-hidden", "true");

    const halo = document.createElement("span");
    halo.className = "lt-lantern-selected__halo";
    const ring = document.createElement("span");
    ring.className = "lt-lantern-selected__ring";
    const core = document.createElement("span");
    core.className = "lt-lantern-selected__core";

    anchor.appendChild(halo);
    anchor.appendChild(ring);
    anchor.appendChild(core);
    inner.appendChild(tag);
    inner.appendChild(anchor);
    btn.appendChild(inner);

    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      onSelectStoryRef.current(selectedStory);
    });

    selectedMarkerElRef.current = btn;
    selectedMarkerRef.current = new maplibregl.Marker({ element: btn, anchor: "center" })
      .setLngLat([selectedStory.lng, selectedStory.lat])
      .addTo(map);

    updateSelectedTagPlacement(map);
    updateCityLabelCollisions(map);

    // Nếu người dùng vừa chọn đèn nằm sát dải tìm kiếm trên đỉnh hoặc bị sheet nửa màn che → đẩy nhẹ vào khoảng thoáng
    const flyJustTriggered = flyTarget?.seq !== undefined && flyTarget.seq !== lastFlySeqRef.current;
    const isNewSelection = lastNudgedStoryIdRef.current !== selectedStory.id;
    lastNudgedStoryIdRef.current = selectedStory.id;
    if (isNewSelection && !flyJustTriggered) {
      try {
        const pt = map.project([selectedStory.lng, selectedStory.lat]);
        const vp = getViewportSize();
        const topSafe = 172;
        const bottomSafe = Math.max(220, Math.round(vp.height * 0.44));
        const outsideSweetSpot =
          pt.y < topSafe || pt.y > bottomSafe || pt.x < 48 || pt.x > vp.width - 48;
        if (outsideSweetSpot) {
          const halfPad = clampCameraPadding(
            {
              top: 136,
              bottom: Math.round(vp.height * 0.5),
              left: 24,
              right: 24,
            },
            vp,
          );
          if (ltPrefersReducedMotion()) {
            map.jumpTo({
              center: [selectedStory.lng, selectedStory.lat],
              padding: halfPad,
            });
          } else {
            map.easeTo({
              center: [selectedStory.lng, selectedStory.lat],
              padding: halfPad,
              duration: 420,
              easing: ltEaseOutQuart,
              essential: true,
            });
          }
        }
      } catch {
        // Bỏ qua nếu map chưa sẵn sàng chiếu
      }
    }
  }, [
    selectedStory,
    theme,
    mapMode,
    styleReadySeq,
    flyTarget,
    getViewportSize,
    updateCityLabelCollisions,
    updateSelectedTagPlacement,
  ]);

  // Gắn nhãn biển & đô thị 1 lần duy nhất (ẩn/hiện theo zoom và va chạm 28px)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = typeof window !== "undefined" ? window.maplibregl : undefined;
    if (!map || !maplibregl || mapMode !== "maplibre" || geoLabels.length === 0) return;

    for (const m of seaMarkersRef.current) m.remove();
    seaMarkersRef.current = [];
    for (const rec of cityMarkersRef.current) rec.marker.remove();
    cityMarkersRef.current = [];

    const nextSea: MapLibreMarkerInstance[] = [];
    const nextCities: CityMarkerRecord[] = [];

    for (const label of geoLabels) {
      const el = document.createElement("div");
      el.setAttribute("aria-hidden", "true");
      if (label.kind === "sea") {
        el.className = "lt-sea-label lt-t-map-sea";
        const inner = document.createElement("span");
        inner.className = "lt-sea-label__inner";
        inner.textContent = label.name;
        el.appendChild(inner);
        const marker = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([label.lng, label.lat])
          .addTo(map);
        nextSea.push(marker);
      } else {
        const tierClass = label.tier && label.tier > 1 ? " is-tier-2" : " is-tier-1";
        el.className = `lt-city-label lt-t-map-city${tierClass}`;
        el.dataset.collided = "false";
        const inner = document.createElement("span");
        inner.className = "lt-city-label__inner";
        inner.textContent = label.name;
        el.appendChild(inner);
        const marker = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([label.lng, label.lat])
          .addTo(map);
        nextCities.push({ marker, el, lng: label.lng, lat: label.lat });
      }
    }

    seaMarkersRef.current = nextSea;
    cityMarkersRef.current = nextCities;
    updateCityLabelCollisions(map);
  }, [geoLabels, mapMode, updateCityLabelCollisions]);

  // Bay bản đồ theo `flyTarget` từ tìm kiếm / chọn tỉnh / toàn cảnh
  useEffect(() => {
    if (!flyTarget) return;
    lastFlySeqRef.current = flyTarget.seq;
    const map = mapRef.current;
    if (flyTarget.overview) {
      fitOverviewCamera(true);
      return;
    }

    const nextCenter = {
      lat: Number(flyTarget.lat.toFixed(4)),
      lng: Number(flyTarget.lng.toFixed(4)),
    };
    if (mapCenterRef) {
      mapCenterRef.current = nextCenter;
    }
    if (!map) return;
    const reduced = ltPrefersReducedMotion();
    const nextPitch = LT_OVERVIEW_PITCH;
    const padding = getSafePadding();
    if (reduced) {
      map.jumpTo({
        center: [flyTarget.lng, flyTarget.lat],
        zoom: flyTarget.zoom,
        pitch: nextPitch,
        padding,
      });
    } else {
      map.flyTo({
        center: [flyTarget.lng, flyTarget.lat],
        zoom: flyTarget.zoom,
        pitch: nextPitch,
        padding,
        duration: 850,
        easing: ltEaseOutQuart,
        essential: true,
      });
    }
  }, [flyTarget, fitOverviewCamera, getSafePadding, mapCenterRef]);

  // Đóng popover chọn vị trí khi chạm ra ngoài hoặc nhấn Escape
  useEffect(() => {
    if (!isPickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (pickerRef.current?.contains(target)) return;
      if (railRef.current?.contains(target)) return;
      setPickerOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPickerOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isPickerOpen, setPickerOpen]);

  const handleSelectPreset = useCallback(
    (preset: LocationPreset) => {
      const nextFocus: MapFocus = {
        source: "preset",
        label: preset.focusLabel,
        lat: preset.lat,
        lng: preset.lng,
      };
      focusRef.current = nextFocus;
      setMapFocus(nextFocus);
      if (mapCenterRef) {
        mapCenterRef.current = { lat: preset.lat, lng: preset.lng };
      }
      setPickerOpen(false);

      const map = mapRef.current;
      if (!map) return;
      const zoom = getTargetFocusZoom(nextFocus);
      const padding = getSafePadding();
      if (ltPrefersReducedMotion()) {
        map.jumpTo({
          center: [preset.lng, preset.lat],
          zoom,
          pitch: LT_OVERVIEW_PITCH,
          padding,
        });
      } else {
        map.flyTo({
          center: [preset.lng, preset.lat],
          zoom,
          pitch: LT_OVERVIEW_PITCH,
          padding,
          duration: 920,
          easing: ltEaseOutQuart,
          essential: true,
        });
      }
    },
    [getSafePadding, getTargetFocusZoom, mapCenterRef, setPickerOpen],
  );

  const handleUseRealGps = useCallback(() => {
    setPickerOpen(false);
    requestUserLocation(true);
  }, [requestUserLocation, setPickerOpen]);

  const handleOverviewClick = useCallback(() => {
    setPickerOpen(false);
    onResetOverview();
  }, [onResetOverview, setPickerOpen]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn({ duration: ltPrefersReducedMotion() ? 0 : 260 });
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut({ duration: ltPrefersReducedMotion() ? 0 : 260 });
  };

  const railHidden = sheetDetent !== "peek";
  const showPicker = isPickerOpen && !railHidden;

  return (
    <section
      className="lt-atlas-stage"
      data-zoom-ge-6={zoomGe6 ? "true" : "false"}
      data-zoom-ge-7-8={zoomGe78 ? "true" : "false"}
      data-zoom-ge-8={zoomGe8 ? "true" : "false"}
      aria-label="Bản đồ kể chuyện Việt Nam 34 tỉnh thành"
    >
      {/* Khung MapLibre Vector & Đèn Lồng WebGL Nội Bộ */}
      <div
        ref={containerRef}
        className={`lt-maplibre-host${mapMode === "fallback" ? " is-hidden" : ""}`}
      />

      {/* Tooltip hover 34 tỉnh/thành trên desktop (cập nhật trực tiếp qua DOM ref, 0 re-render) */}
      <div
        ref={tooltipElRef}
        className="lt-province-tooltip lt-glass-thin"
        data-visible="false"
        aria-hidden="true"
      >
        <strong ref={tooltipTitleRef} />
        <span ref={tooltipCountRef} className="lt-tabular" />
      </div>

      {/* Bản đồ SVG nội bộ dự phòng khi SSR hoặc trình duyệt không có WebGL */}
      {mapMode !== "maplibre" && (
        <div className={`lt-svg-fallback${mapMode === "loading" ? " is-loading" : ""}`}>
          <div className="lt-svg-frame">
            <svg
              viewBox="0 0 420 560"
              className="lt-svg-vietnam"
              role="img"
              aria-label="Bản đồ Việt Nam 34 tỉnh/thành cùng Quần đảo Hoàng Sa và Quần đảo Trường Sa"
            >
              <g className="lt-svg-grid">
                {[80, 160, 240, 320].map((x) => (
                  <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={560} />
                ))}
                {[90, 180, 270, 360, 450].map((y) => (
                  <line key={`h-${y}`} x1={0} y1={y} x2={420} y2={y} />
                ))}
              </g>

              <path
                className="lt-svg-landmass"
                d="M115 24 L152 38 L175 70 L166 108 L152 130 L146 168 L172 204 L208 242 L236 286 L246 336 L236 382 L212 418 L184 446 L160 468 L138 492 L124 472 L134 442 L152 412 L166 378 L186 346 L192 308 L172 268 L138 226 L108 182 L94 138 L78 100 L66 64 L88 38 Z"
              />

              {selectedStory &&
                (() => {
                  const p = projectVietnamSvg(selectedStory.lat, selectedStory.lng);
                  return (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={18}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeDasharray="4 3"
                      opacity={0.7}
                    />
                  );
                })()}

              {SOVEREIGNTY_LABELS.map((item) => {
                const p = projectVietnamSvg(item.lat, item.lng);
                return (
                  <g key={item.id} className="lt-svg-sovereignty">
                    <circle cx={p.x} cy={p.y} r={4.5} fill="currentColor" opacity={0.22} />
                    <circle cx={p.x} cy={p.y} r={2} fill="currentColor" />
                    <text x={p.x} y={p.y + 15} textAnchor="middle">
                      {item.nameVi}
                    </text>
                  </g>
                );
              })}
            </svg>

            {stories.map((story) => {
              const p = projectVietnamSvg(story.lat, story.lng);
              const meta = CATEGORY_META[story.category];
              const isSelected = selectedStory?.id === story.id;
              return (
                <button
                  key={story.id}
                  type="button"
                  className={`lt-svg-pin-btn${isSelected ? " is-selected" : ""}`}
                  style={{
                    left: `${(p.x / 420) * 100}%`,
                    top: `${(p.y / 560) * 100}%`,
                    background: theme === "day" ? meta.dayColor : meta.nightColor,
                  }}
                  title={`${story.title} — ${story.province_name}`}
                  aria-label={`${story.title}, ${story.province_name}`}
                  onClick={() => onSelectStory(story)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Bảng kết quả Quét quanh đây (kính dày, mở khi người dùng kích hoạt từ Peek sheet) */}
      {scanResult && (
        <section className="lt-scan-popover lt-glass-thick" aria-label="Kết quả quét quanh đây">
          <div className="lt-scan-popover__head">
            <div>
              <strong>Câu chuyện quanh bạn</strong>
              <p className="lt-scan-popover__sub">
                {scanAnchorLabel ? `Quanh ${scanAnchorLabel}` : mapFocus.label} · Còn{" "}
                <span className="lt-tabular">{scanResult.remaining_today}</span> lượt bỏ túi hôm nay
              </p>
            </div>
            {onDismissScanResult && (
              <button
                type="button"
                className="lt-scan-popover__close"
                onClick={onDismissScanResult}
                aria-label="Đóng bảng quét quanh đây"
              >
                <CloseIcon size={15} />
              </button>
            )}
          </div>

          {scanResult.stories.length === 0 ? (
            <p className="lt-scan-popover__empty">
              Vùng đất này đang giữ kín bí mật của riêng mình. Hãy chọn một đốm đèn trên bản đồ để
              khám phá, hoặc trở thành người kể đầu tiên tại đây.
            </p>
          ) : (
            <ul className="lt-scan-popover__list">
              {scanResult.stories.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="lt-scan-popover__item"
                    onClick={() => onSelectNearbyStoryId?.(item.id)}
                  >
                    <span className="lt-scan-popover__item-main">
                      <MapPinIcon size={14} />
                      <span className="lt-scan-popover__item-title">{item.title}</span>
                    </span>
                    <span className="lt-scan-popover__item-dist lt-tabular">
                      Cách {Math.round(item.distance_m)} m
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {scanResult.pioneer_cell_open && (
            <p className="lt-scan-popover__pioneer">
              <CheckSealIcon size={14} />
              <span>Vùng mới chưa có câu chuyện — kể chuyện đầu tiên để nhận thêm Đốm Lửa.</span>
            </p>
          )}
        </section>
      )}

      {/* Popover kính dày chọn nhanh vị trí (§4.2) */}
      <div
        ref={pickerRef}
        className={`lt-loc-picker lt-glass-thick${showPicker ? " is-open" : ""}`}
        role="dialog"
        aria-label="Chọn vị trí trên bản đồ"
        aria-hidden={!showPicker}
      >
        <div className="lt-loc-picker__head">
          <span className="lt-loc-picker__title">Vị trí khám phá</span>
          <span className="lt-loc-picker__privacy">Vị trí chỉ dùng trên máy bạn, không lưu</span>
        </div>

        <button
          type="button"
          className={`lt-loc-picker__item is-gps${mapFocus.source === "gps" ? " is-selected" : ""}`}
          onClick={handleUseRealGps}
          disabled={gpsPending}
          tabIndex={showPicker ? 0 : -1}
        >
          <span className="lt-loc-picker__item-copy">
            <span className="lt-loc-picker__item-name">
              {gpsPending ? "Đang định vị…" : "Dùng vị trí thật"}
            </span>
            <span className="lt-loc-picker__item-sub">
              {mapFocus.source === "gps"
                ? mapFocus.label
                : "Đặt tâm bản đồ quanh nơi bạn đang đứng"}
            </span>
          </span>
          {mapFocus.source === "gps" && <span className="lt-loc-picker__dot is-gps" aria-hidden="true" />}
        </button>

        <div className="lt-loc-picker__divider" aria-hidden="true" />

        <ul className="lt-loc-picker__list">
          {LT_PRESETS.map((preset) => {
            const isSelected =
              mapFocus.source !== "gps" && mapFocus.label === preset.focusLabel;
            return (
              <li key={preset.id}>
                <button
                  type="button"
                  className={`lt-loc-picker__item${isSelected ? " is-selected" : ""}`}
                  onClick={() => handleSelectPreset(preset)}
                  tabIndex={showPicker ? 0 : -1}
                >
                  <span className="lt-loc-picker__item-copy">
                    <span className="lt-loc-picker__item-name">{preset.buttonLabel}</span>
                    <span className="lt-loc-picker__item-sub">{preset.subtitle}</span>
                  </span>
                  {isSelected && <span className="lt-loc-picker__dot" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Rail điều khiển kính mỏng gọn ở góc phải: 2 nút trên mobile (+/− thêm ở desktop rộng) */}
      <fieldset
        ref={railRef}
        className={`lt-map-rail lt-glass-thin${railHidden ? " is-hidden" : ""}`}
        aria-label="Điều khiển bản đồ"
        aria-hidden={railHidden}
      >
        <div className="lt-map-rail__zoom-group">
          <button
            type="button"
            className="lt-map-rail__btn"
            onClick={handleZoomIn}
            aria-label="Phóng to bản đồ"
            title="Phóng to"
            tabIndex={railHidden ? -1 : 0}
          >
            <PlusIcon size={18} />
          </button>
          <button
            type="button"
            className="lt-map-rail__btn"
            onClick={handleZoomOut}
            aria-label="Thu nhỏ bản đồ"
            title="Thu nhỏ"
            tabIndex={railHidden ? -1 : 0}
          >
            <MinusIcon size={18} />
          </button>
        </div>

        <button
          type="button"
          className={`lt-map-rail__btn${mapFocus.source === "gps" ? " is-gps" : ""}${isPickerOpen ? " is-active" : ""}`}
          onClick={() => setPickerOpen(!isPickerOpen)}
          aria-label="Vị trí của tôi và bộ chọn địa điểm"
          aria-expanded={isPickerOpen}
          title="Vị trí của tôi"
          tabIndex={railHidden ? -1 : 0}
        >
          <MyLocationTargetIcon size={20} />
        </button>

        <button
          type="button"
          className="lt-map-rail__btn"
          onClick={handleOverviewClick}
          aria-label="Toàn cảnh Việt Nam 34 tỉnh/thành cùng Hoàng Sa và Trường Sa"
          title="Toàn cảnh Việt Nam"
          tabIndex={railHidden ? -1 : 0}
        >
          <OverviewVietnamIcon size={20} />
        </button>
      </fieldset>
    </section>
  );
}
