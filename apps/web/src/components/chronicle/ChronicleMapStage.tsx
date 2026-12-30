"use client";

import {
  ANTIQUE_LANDMARK_VIGNETTES,
  ANTIQUE_MAP_ART_STYLES,
  type AntiqueLandmarkVignetteSpec,
  type AntiqueMapArtStyle,
  type AntiqueVignettePalette,
  BUSINESS_RULES,
  buildAntiqueLandmarkSvg,
  buildAntiqueUserBeaconSvg,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  DEFAULT_MAP_LAYER_VISIBILITY,
  type FeedStory,
  getAntiqueLandmarkDrawing,
  getAntiqueLandmarkDrawingId,
  getAntiqueMapPalette,
  type MapLayerVisibility,
  type MapProvinceCluster,
  selectViewportVignettes,
  SOVEREIGNTY_LABELS,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSealIcon,
  CloseIcon,
  HeadphonesIcon,
  MoonIcon,
  OverviewVietnamIcon,
  SunIcon,
} from "../demo/DemoIcons";
import {
  buildFuzzyCircleGeoJson,
  CATEGORY_META,
  formatProvinceDisplay,
  PROVINCE_BY_CODE,
} from "../demo/demo-data";
import {
  buildLanternGeoJson,
  buildProvinceLanternGeoJson,
  getLanternTargetOpacities,
  LT_LAYER_CLUSTER_CORE,
  LT_LAYER_CLUSTER_HALO,
  LT_LAYER_LANTERN_CORE,
  LT_LAYER_LANTERN_HALO,
  LT_LAYER_PROVINCE_CORE,
  LT_LAYER_PROVINCE_HALO,
  LT_PROVINCES_SOURCE_ID,
  LT_STORIES_SOURCE_ID,
} from "../demo/map/lantern-source";
import { ltEaseOutQuart, ltPrefersReducedMotion } from "../demo/motion/lt-motion";
import {
  type DemoTheme,
  LOCAL_GEOGRAPHY_GEOJSON_URL,
  LOCAL_MAPLIBRE_CSS_URL,
  LOCAL_MAPLIBRE_JS_URL,
} from "../demo/VietnamMapCanvas";
import {
  type CameraPadding,
  CHRONICLE_CITY_PRESETS,
  CHRONICLE_CLUSTER_EXPAND_DURATION_MS,
  CHRONICLE_FLAT_PITCH,
  CHRONICLE_FLY_DURATION_MS,
  CHRONICLE_FOCUS_PITCH,
  CHRONICLE_FOCUS_ZOOM,
  CHRONICLE_LABEL_COLLISION_PX,
  CHRONICLE_LANDMARK_MIN_ZOOM,
  CHRONICLE_OVERVIEW_DURATION_MS,
  CHRONICLE_OVERVIEW_PITCH,
  CHRONICLE_OVERVIEW_ZOOM,
  CHRONICLE_PROVINCE_INTERACT_MAX_ZOOM,
  CHRONICLE_SOV_COLLISION_HALF_H_PX,
  CHRONICLE_SOV_COLLISION_HALF_W_PX,
  computeChronicleCameraPadding,
  computeChronicleFocusZoom,
  computeChronicleOverviewPadding,
  haversineDistanceMeters,
  VIETNAM_OVERVIEW_BOUNDS,
} from "./data/camera";
import {
  type AntiquePatternKind,
  applyMapLayerVisibilityPaint,
  buildFocusLanternGeoJson,
  buildLacquerAtlasStyle,
  buildTrailGeoJson,
  buildUnlockedPoolsGeoJson,
  CHRONICLE_BUILDINGS_SOURCE_ID,
  CHRONICLE_FOCUS_LANTERN_SOURCE_ID,
  CHRONICLE_TRAIL_SOURCE_ID,
  CHRONICLE_UNLOCKED_POOLS_SOURCE_ID,
  CHRONICLE_URBAN_PEDESTALS_SOURCE_ID,
  CHRONICLE_URBAN_SOURCE_ID,
  CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID,
  getCachedHanoiBuildingsGeoJson,
  getCachedVietnamBuildingsGeoJson,
  loadHanoiBuildingsGeoJson,
  loadVietnamBuildingsGeoJson,
  loadVietnamDemGrid,
  registerAntiqueMapPatterns,
} from "./data/lacquer-map-style";
import { computeTrailBounds, formatTrailStopRoman } from "./data/lantern-trails";
import { MapAtmosphereOverlay } from "./data/MapAtmosphereOverlay";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import {
  buildUrbanLandmarkPedestalsGeoJson,
  ensureUrbanPacksForViewport,
  extractUrbanLandmarks,
  getLoadedUrbanManifest,
  getMergedUrbanGeoJson,
  loadUrbanManifest,
  type UrbanLandmarkKind,
  type UrbanLandmarkWithPack,
} from "./data/urban-pack-loader";
import { getVietnamCanhInfo } from "./data/vietnam-time";
import { LanternTrailBar } from "./LanternTrailBar";
import {
  CHRONICLE_THREE_CUSTOM_LAYER_ID,
  ChronicleThreeMapLayer,
  type MercatorCoordinateStaticLike,
} from "./three/ChronicleThreeMapLayer";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  type ChronicleMapStageProps,
  type LanternTrail,
  type LanternTrailStop,
} from "./types";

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
  readonly originalEvent?: Event;
}

interface MapGeoJsonSourceLike {
  setData?: (data: unknown) => void;
  getClusterExpansionZoom?: (clusterId: number) => Promise<number>;
}

interface MapLibreMapInstance {
  on(event: string, listener: (...args: unknown[]) => void): void;
  on(event: string, layerId: string, listener: (e: MapMouseEventLike) => void): void;
  off(event: string, listener: (...args: unknown[]) => void): void;
  remove(): void;
  resize(): void;
  getZoom(): number;
  getBearing?(): number;
  setBearing?(bearing: number): void;
  resetNorth?(options?: { duration?: number; easing?: (t: number) => number }): void;
  triggerRepaint(): void;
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
    padding?: CameraPadding;
  }): void;
  easeTo(options: {
    center?: [number, number];
    zoom?: number;
    pitch?: number;
    bearing?: number;
    padding?: CameraPadding;
    duration?: number;
    easing?: (t: number) => number;
    essential?: boolean;
  }): void;
  flyTo(options: {
    center: [number, number];
    zoom?: number;
    pitch?: number;
    bearing?: number;
    padding?: CameraPadding;
    duration?: number;
    easing?: (t: number) => number;
    essential?: boolean;
  }): void;
  fitBounds(
    bounds: [[number, number], [number, number]],
    options?: {
      padding?: number | CameraPadding;
      pitch?: number;
      duration?: number;
      maxZoom?: number;
      easing?: (t: number) => number;
      essential?: boolean;
    },
  ): void;
  addLayer(layer: unknown, beforeId?: string): void;
  getLayer(id: string): unknown;
  removeLayer(id: string): void;
  setStyle(style: unknown): void;
  hasImage?(id: string): boolean;
  removeImage?(id: string): void;
  addImage?(
    id: string,
    image: { width: number; height: number; data: Uint8Array },
    options?: { pixelRatio?: number },
  ): void;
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
  Marker: new (options: {
    element: HTMLElement;
    anchor?: string;
    offset?: [number, number];
  }) => MapLibreMarkerInstance;
  MercatorCoordinate?: MercatorCoordinateStaticLike;
}

interface GeoPointLabel {
  readonly kind: "sea" | "city";
  readonly name: string;
  readonly lng: number;
  readonly lat: number;
  readonly tier?: number;
}

interface CityMarkerRecord {
  readonly marker: MapLibreMarkerInstance;
  readonly el: HTMLElement;
  readonly lng: number;
  readonly lat: number;
}

interface LandmarkMarkerRecord {
  readonly marker: MapLibreMarkerInstance;
  readonly el: HTMLElement;
  readonly lng: number;
  readonly lat: number;
  readonly kind: UrbanLandmarkKind;
  readonly minZoom: number;
  readonly halfWidthPx: number;
}

interface VignetteMarkerRecord {
  readonly marker: MapLibreMarkerInstance;
  readonly el: HTMLElement;
  readonly svgWrap: HTMLSpanElement;
  readonly spec: AntiqueLandmarkVignetteSpec;
  drawingKey: string;
}

const MAX_RENDERED_VIGNETTES = 60;

interface PreviewCardPlacement {
  readonly left: number;
  readonly top: number;
  readonly placement: "above" | "below";
  readonly originX: number;
}

interface GeoJsonFeatureCollectionLike {
  readonly features?: readonly {
    readonly geometry?: { readonly type?: string; readonly coordinates?: unknown };
    readonly properties?: Record<string, unknown>;
  }[];
}

const OVERVIEW_FALLBACK_CENTER: [number, number] = [108.6, 15.8];
const INTERACTIVE_LANTERN_LAYERS = [
  LT_LAYER_LANTERN_CORE,
  LT_LAYER_LANTERN_HALO,
  LT_LAYER_CLUSTER_CORE,
  LT_LAYER_CLUSTER_HALO,
  LT_LAYER_PROVINCE_CORE,
  LT_LAYER_PROVINCE_HALO,
] as const;

let mapLibreLoaderPromise: Promise<MapLibreGlobal> | null = null;

function loadSelfHostedMapLibre(): Promise<MapLibreGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("SSR"));
  }
  const win = window as unknown as { maplibregl?: MapLibreGlobal };
  if (win.maplibregl) {
    return Promise.resolve(win.maplibregl);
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
        if (win.maplibregl) resolve(win.maplibregl);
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
      if (win.maplibregl) resolve(win.maplibregl);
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

function applyMapSky(map: MapLibreMapInstance, theme: DemoTheme): void {
  if (typeof map.setSky !== "function") return;
  try {
    if (theme === "night") {
      map.setSky({
        "sky-color": "#06090F",
        "horizon-color": "#111722",
        "fog-color": "#070A0F",
        "sky-horizon-blend": 0.55,
        "horizon-fog-blend": 0.72,
        "fog-ground-blend": 0.86,
      });
    } else {
      map.setSky({
        "sky-color": "#E6DFCE",
        "horizon-color": "#DFD7C5",
        "fog-color": "#DFD7C5",
        "sky-horizon-blend": 0.4,
        "horizon-fog-blend": 0.62,
        "fog-ground-blend": 0.85,
      });
    }
  } catch {
    // Safe fallback if WebGL renderer skips sky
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
      // Style may be reloading
    }
  }
}

function renderFallbackVignettePrimitives(
  spec: AntiqueLandmarkVignetteSpec,
  palette: AntiqueVignettePalette,
  style: AntiqueMapArtStyle,
  mode: DemoTheme,
) {
  const drawing = getAntiqueLandmarkDrawing(spec.id);
  const sw = style === "woodblock" ? 1.5 : style === "inkwash" ? 1.25 : 1.6;
  const emberOp = mode === "night" ? 0.95 : 0.44;
  const resolveColor = (key: keyof AntiqueVignettePalette | "none" | undefined) =>
    key === undefined ? undefined : key === "none" ? "none" : palette[key];

  return drawing.primitives.map((prim, idx) => {
    const fill = resolveColor("fill" in prim ? prim.fill : undefined);
    const stroke = resolveColor(prim.stroke);
    const strokeWidth = prim.strokeWidth === "sw" ? sw : prim.strokeWidth;
    const fillOpacity =
      "fillOpacity" in prim
        ? prim.fillOpacity === "ember"
          ? emberOp
          : prim.fillOpacity
        : undefined;
    const key = `${spec.id}-p-${idx}`;

    if (prim.tag === "path") {
      return (
        <path
          key={key}
          d={prim.d}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={prim.strokeDasharray}
          strokeLinecap={prim.strokeLinecap}
          opacity={prim.opacity}
        />
      );
    }
    if (prim.tag === "rect") {
      return (
        <rect
          key={key}
          x={prim.x}
          y={prim.y}
          width={prim.width}
          height={prim.height}
          rx={prim.rx}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={prim.opacity}
        />
      );
    }
    if (prim.tag === "circle") {
      return (
        <circle
          key={key}
          cx={prim.cx}
          cy={prim.cy}
          r={prim.r}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={prim.opacity}
        />
      );
    }
    if (prim.tag === "ellipse") {
      return (
        <ellipse
          key={key}
          cx={prim.cx}
          cy={prim.cy}
          rx={prim.rx}
          ry={prim.ry}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={prim.strokeDasharray}
          opacity={prim.opacity}
        />
      );
    }
    if (prim.tag === "polygon") {
      return (
        <polygon
          key={key}
          points={prim.points}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={prim.opacity}
        />
      );
    }
    return (
      <line
        key={key}
        x1={prim.x1}
        y1={prim.y1}
        x2={prim.x2}
        y2={prim.y2}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap={prim.strokeLinecap}
        opacity={prim.opacity}
      />
    );
  });
}

function projectVietnamSvg(lat: number, lng: number): { x: number; y: number } {
  const minLng = 101.6;
  const maxLng = 116.4;
  const minLat = 7.8;
  const maxLat = 23.8;
  const x = ((lng - minLng) / (maxLng - minLng)) * 420;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 560;
  return { x, y };
}

function formatDistanceLabel(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "";
  if (meters < 1000) {
    return `${Math.max(20, Math.round(meters / 10) * 10)} m`;
  }
  const km = meters / 1000;
  if (km < 10) {
    return `${km.toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(km)} km`;
}

function MyLocationTargetIcon({ size = 17 }: { size?: number }) {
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

function OilLampToggleIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.2c1 2.4 3 4 3 6.3a3 3 0 1 1-6 0c0-2.3 2-3.9 3-6.3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="currentColor"
        fillOpacity="0.2"
      />
      <path
        d="M8.5 14.5h7l1 3.6a1.5 1.5 0 0 1-1.5 1.9H9a1.5 1.5 0 0 1-1.5-1.9l1-3.6Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

const CHRONICLE_MAX_PITCH = 58;
const MAP_LAYER_ITEMS: ReadonlyArray<{
  readonly key: keyof MapLayerVisibility;
  readonly label: string;
}> = [
  { key: "terrain3d", label: "Phù điêu & Nhà" },
  { key: "fogOfWar", label: "Sương mù" },
  { key: "lanternTrails", label: "Cung đường" },
  { key: "landmarks3d", label: "Danh thắng 2D" },
  { key: "sovereigntyLabels", label: "Chủ quyền" },
];

function LayersGlyph({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5 3.5 8l8.5 4.5L20.5 8 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 12.2 12 16.7l8.5-4.5M3.5 16.4 12 20.9l8.5-4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CompassNorthIcon({ size = 16, bearingDeg = 0 }: { size?: number; bearingDeg?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ transform: `rotate(${-bearingDeg}deg)` }}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.35" opacity="0.55" />
      <path d="M12 4.5 15 12h-6l3-7.5Z" fill="#A83429" />
      <path d="M12 19.5 9 12h6l-3 7.5Z" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

function AntiqueCompassRoseWeb({
  artStyle,
  theme,
  bearingDeg = 0,
}: {
  artStyle: AntiqueMapArtStyle;
  theme: DemoTheme;
  bearingDeg?: number;
}) {
  const p = getAntiqueMapPalette(artStyle, theme);
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 72 72"
      aria-hidden="true"
      style={{ transform: `rotate(${-bearingDeg}deg)` }}
    >
      <circle
        cx="36"
        cy="36"
        r="28"
        fill="none"
        stroke={p.stroke}
        strokeWidth="1"
        strokeDasharray="2 3"
        opacity="0.65"
      />
      <circle cx="36" cy="36" r="22" fill="none" stroke={p.stroke} strokeWidth="1.1" opacity="0.8" />
      <polygon points="36,8 40,32 36,36 32,32" fill={p.fillAccent} stroke={p.stroke} strokeWidth="1" />
      <polygon points="36,64 40,40 36,36 32,40" fill={p.fillMain} stroke={p.stroke} strokeWidth="1" />
      <polygon points="64,36 40,40 36,36 40,32" fill={p.fillMain} stroke={p.stroke} strokeWidth="1" />
      <polygon points="8,36 32,40 36,36 32,32" fill={p.fillMain} stroke={p.stroke} strokeWidth="1" />
      <circle cx="36" cy="36" r="3.4" fill={p.ember} stroke={p.stroke} strokeWidth="1" />
    </svg>
  );
}

type ExtendedMapStageProps = ChronicleMapStageProps & {
  onToggleTheme?: () => void;
  onChangeMapArtStyle?: (next: AntiqueMapArtStyle) => void;
  onOpenRadio?: () => void;
  onOpenOracle?: () => void;
  mapHintDismissed?: boolean;
  onDismissMapHint?: () => void;
};

export function ChronicleMapStage({
  theme,
  mapArtStyle = DEFAULT_ANTIQUE_MAP_ART_STYLE,
  stories,
  allStories,
  provinceClusters,
  selectedProvinceCode,
  selectedStory,
  hoveredStoryId,
  flyTarget,
  dockCollapsed,
  isMobileLayout,
  pitchEnabled,
  lightPoolsEnabled,
  reducedMotion,
  scanning,
  scanResult,
  scanAnchorLabel,
  mapFocus,
  onVisibleStoriesChange,
  onHoverStory,
  onSelectStory,
  onOpenStoryReader,
  onSelectProvince,
  onSelectSovereignty,
  onResetOverview,
  onRequestSoftGps,
  onDismissScanResult,
  onSelectNearbyStoryId,
  onToggleLightPools,
  onToggleTheme,
  onChangeMapArtStyle,
  onOpenRadio,
  onOpenOracle,
  trails,
  activeTrailId,
  onSelectTrail,
  mapLayers: mapLayersProp,
  onChangeMapLayers,
  onOpenGazetteer,
  onInspectArtifact,
  mapHintDismissed,
  onDismissMapHint,
}: ExtendedMapStageProps) {
  const [internalMapLayers, setInternalMapLayers] = useState<MapLayerVisibility>(
    DEFAULT_MAP_LAYER_VISIBILITY,
  );
  const mapLayers = mapLayersProp ?? internalMapLayers;
  const updateMapLayers = useCallback(
    (next: MapLayerVisibility) => {
      if (onChangeMapLayers) {
        onChangeMapLayers(next);
      } else {
        setInternalMapLayers(next);
      }
    },
    [onChangeMapLayers],
  );
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [internalHintDismissed, setInternalHintDismissed] = useState(false);
  const showFirstHint = !(mapHintDismissed ?? internalHintDismissed);
  const dismissMapHint = useCallback(() => {
    setInternalHintDismissed(true);
    onDismissMapHint?.();
  }, [onDismissMapHint]);
  const dismissMapHintRef = useRef(dismissMapHint);
  dismissMapHintRef.current = dismissMapHint;
  const [bearingDeg, setBearingDeg] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapInstance | null>(null);
  const threeLayerRef = useRef<ChronicleThreeMapLayer | null>(null);
  const beaconMarkerRef = useRef<MapLibreMarkerInstance | null>(null);
  const mysteryWickMarkerRef = useRef<MapLibreMarkerInstance | null>(null);
  const trailMarkersRef = useRef<MapLibreMarkerInstance[]>([]);
  const sovereigntyMarkersRef = useRef<MapLibreMarkerInstance[]>([]);
  const seaMarkersRef = useRef<MapLibreMarkerInstance[]>([]);
  const cityMarkersRef = useRef<CityMarkerRecord[]>([]);
  const landmarkMarkersRef = useRef<LandmarkMarkerRecord[]>([]);
  const vignetteMarkersRef = useRef<Map<string, VignetteMarkerRecord>>(new Map());
  const vignetteSvgCacheRef = useRef<Map<string, string>>(new Map());
  const zoomVignetteRafRef = useRef<number | null>(null);
  const hoveredFeatureIdRef = useRef<number | null>(null);
  const selectedFeatureIdRef = useRef<number | null>(null);
  const lastFittedTrailIdRef = useRef<string | null>(null);

  const tooltipElRef = useRef<HTMLDivElement | null>(null);
  const tooltipTitleRef = useRef<HTMLElement | null>(null);
  const tooltipCountRef = useRef<HTMLSpanElement | null>(null);
  const hoverRafRef = useRef<number | null>(null);

  const previewLeaveTimerRef = useRef<number | null>(null);
  const previewCardHoveredRef = useRef(false);

  const [mapMode, setMapMode] = useState<"loading" | "maplibre" | "fallback">("loading");
  const [zoomGe6, setZoomGe6] = useState(true);
  const [zoomGe84, setZoomGe84] = useState(true);
  const [zoomGe114, setZoomGe114] = useState(true);
  const [styleReadySeq, setStyleReadySeq] = useState(0);
  const [geoLabels, setGeoLabels] = useState<readonly GeoPointLabel[]>([]);
  const [urbanLandmarks, setUrbanLandmarks] = useState<readonly UrbanLandmarkWithPack[]>([]);

  const [mapHoveredId, setMapHoveredId] = useState<string | null>(null);
  const [pinnedPreviewId, setPinnedPreviewId] = useState<string | null>(null);
  const [previewPlacement, setPreviewPlacement] = useState<PreviewCardPlacement | null>(null);

  const themeRef = useRef<DemoTheme>(theme);
  const initialThemeRef = useRef<DemoTheme>(theme);
  const mapArtStyleRef = useRef<AntiqueMapArtStyle>(mapArtStyle);
  const initialMapArtStyleRef = useRef<AntiqueMapArtStyle>(mapArtStyle);
  const storiesRef = useRef(stories);
  const allStoriesRef = useRef(allStories);
  const selectedStoryRef = useRef(selectedStory);
  const hoveredStoryIdRef = useRef(hoveredStoryId);
  const mapFocusRef = useRef(mapFocus);
  const dockCollapsedRef = useRef(dockCollapsed);
  const isMobileLayoutRef = useRef(isMobileLayout);
  const pitchEnabledRef = useRef(pitchEnabled);
  const lightPoolsEnabledRef = useRef(lightPoolsEnabled);
  const reducedMotionRef = useRef(reducedMotion);
  const mapLayersRef = useRef(mapLayers);
  const lastVisibleKeyRef = useRef<string | null>(null);
  const layoutSyncedOnceRef = useRef(false);
  const activePreviewIdRef = useRef<string | null>(null);
  const pinnedPreviewIdRef = useRef<string | null>(null);

  const onVisibleStoriesChangeRef = useRef(onVisibleStoriesChange);
  const onHoverStoryRef = useRef(onHoverStory);
  const onSelectStoryRef = useRef(onSelectStory);
  const onOpenStoryReaderRef = useRef(onOpenStoryReader);
  const onSelectProvinceRef = useRef(onSelectProvince);
  const onSelectSovereigntyRef = useRef(onSelectSovereignty);

  useEffect(() => {
    themeRef.current = theme;
    mapArtStyleRef.current = mapArtStyle;
    storiesRef.current = stories;
    allStoriesRef.current = allStories;
    selectedStoryRef.current = selectedStory;
    hoveredStoryIdRef.current = hoveredStoryId;
    mapFocusRef.current = mapFocus;
    dockCollapsedRef.current = dockCollapsed;
    isMobileLayoutRef.current = isMobileLayout;
    pitchEnabledRef.current = pitchEnabled;
    lightPoolsEnabledRef.current = lightPoolsEnabled;
    reducedMotionRef.current = reducedMotion;
    mapLayersRef.current = mapLayers;
    pinnedPreviewIdRef.current = pinnedPreviewId;
    onVisibleStoriesChangeRef.current = onVisibleStoriesChange;
    onHoverStoryRef.current = onHoverStory;
    onSelectStoryRef.current = onSelectStory;
    onOpenStoryReaderRef.current = onOpenStoryReader;
    onSelectProvinceRef.current = onSelectProvince;
    onSelectSovereigntyRef.current = onSelectSovereignty;
  }, [
    theme,
    mapArtStyle,
    stories,
    allStories,
    selectedStory,
    hoveredStoryId,
    mapFocus,
    dockCollapsed,
    isMobileLayout,
    pitchEnabled,
    lightPoolsEnabled,
    reducedMotion,
    mapLayers,
    pinnedPreviewId,
    onVisibleStoriesChange,
    onHoverStory,
    onSelectStory,
    onOpenStoryReader,
    onSelectProvince,
    onSelectSovereignty,
  ]);

  const isReducedMotionActive = useCallback(
    () => reducedMotionRef.current || ltPrefersReducedMotion(),
    [],
  );

  const getDesiredPitch = useCallback(
    (zoomLevel?: number) => {
      if (reducedMotion || ltPrefersReducedMotion() || !pitchEnabled) {
        return CHRONICLE_FLAT_PITCH;
      }
      if (typeof zoomLevel === "number" && zoomLevel < 8.5) {
        return CHRONICLE_OVERVIEW_PITCH;
      }
      return CHRONICLE_FOCUS_PITCH;
    },
    [pitchEnabled, reducedMotion],
  );

  const storyById = useMemo(() => {
    const map = new Map<string, FeedStory>();
    for (const s of allStories) map.set(s.id, s);
    for (const s of stories) map.set(s.id, s);
    return map;
  }, [allStories, stories]);

  const storyByIdRef = useRef(storyById);
  useEffect(() => {
    storyByIdRef.current = storyById;
  }, [storyById]);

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
    if (provinceClusters.length > 0 && stories.length === allStories.length) {
      return provinceClusters;
    }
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
  }, [allStories.length, provinceClusters, stories]);

  const effectiveProvinceClustersRef = useRef(effectiveProvinceClusters);
  useEffect(() => {
    effectiveProvinceClustersRef.current = effectiveProvinceClusters;
  }, [effectiveProvinceClusters]);

  const focusRingStory = useMemo<FeedStory | null>(() => {
    const targetId = hoveredStoryId ?? mapHoveredId ?? pinnedPreviewId ?? selectedStory?.id ?? null;
    if (!targetId) return null;
    return storyById.get(targetId) ?? selectedStory ?? null;
  }, [hoveredStoryId, mapHoveredId, pinnedPreviewId, selectedStory, storyById]);

  const focusRingStoryRef = useRef(focusRingStory);
  useEffect(() => {
    focusRingStoryRef.current = focusRingStory;
  }, [focusRingStory]);

  const activeTrail = useMemo<LanternTrail | null>(() => {
    if (!activeTrailId) return null;
    return trails.find((t) => t.id === activeTrailId) ?? null;
  }, [trails, activeTrailId]);

  const activeTrailRef = useRef<LanternTrail | null>(activeTrail);
  activeTrailRef.current = activeTrail;

  const unlockedPoolsGeoJson = useMemo(
    () => buildUnlockedPoolsGeoJson(Array.from(storyById.values())),
    [storyById],
  );
  const trailGeoJson = useMemo(() => buildTrailGeoJson(activeTrail), [activeTrail]);

  const unlockedPoolsGeoJsonRef = useRef(unlockedPoolsGeoJson);
  const trailGeoJsonRef = useRef(trailGeoJson);
  useEffect(() => {
    unlockedPoolsGeoJsonRef.current = unlockedPoolsGeoJson;
    trailGeoJsonRef.current = trailGeoJson;
  }, [unlockedPoolsGeoJson, trailGeoJson]);

  const previewStory = useMemo<FeedStory | null>(() => {
    const activeId = mapHoveredId ?? pinnedPreviewId ?? null;
    if (!activeId) return null;
    return storyById.get(activeId) ?? null;
  }, [mapHoveredId, pinnedPreviewId, storyById]);

  useEffect(() => {
    activePreviewIdRef.current = previewStory?.id ?? null;
  }, [previewStory]);

  const getViewportSize = useCallback(() => {
    const el = containerRef.current;
    return {
      width: el?.clientWidth && el.clientWidth > 0 ? el.clientWidth : 1440,
      height: el?.clientHeight && el.clientHeight > 0 ? el.clientHeight : 900,
    };
  }, []);

  const getCurrentPadding = useCallback((): CameraPadding => {
    return computeChronicleCameraPadding({
      dockCollapsed: dockCollapsedRef.current,
      isMobileLayout: isMobileLayoutRef.current,
      viewport: getViewportSize(),
    });
  }, [getViewportSize]);

  const getTargetFocusZoom = useCallback(
    (center: { lat: number; lng: number }) => {
      const pool = storiesRef.current.length > 0 ? storiesRef.current : allStoriesRef.current;
      if (pool.length === 0) return CHRONICLE_FOCUS_ZOOM;
      return computeChronicleFocusZoom(center, pool, {
        dockCollapsed: dockCollapsedRef.current,
        isMobileLayout: isMobileLayoutRef.current,
        viewport: getViewportSize(),
      });
    },
    [getViewportSize],
  );

  const computePreviewCardPlacement = useCallback(
    (
      map: MapLibreMapInstance,
      story: FeedStory | null,
      layout: { readonly dockCollapsed: boolean; readonly isMobileLayout: boolean } = {
        dockCollapsed: dockCollapsedRef.current,
        isMobileLayout: isMobileLayoutRef.current,
      },
    ): PreviewCardPlacement | null => {
      if (!story || !Number.isFinite(story.lat) || !Number.isFinite(story.lng)) return null;
      try {
        const pt = map.project([story.lng, story.lat]);
        const vp = getViewportSize();
        const mobile = layout.isMobileLayout || vp.width < 768;
        const cardW = mobile ? Math.min(280, vp.width - 24) : 300;
        const cardH = 148;
        const gap = 16;

        const minLeft = mobile
          ? 12
          : layout.dockCollapsed
            ? 16
            : vp.width < 1080
              ? 352
              : 412;
        const maxLeft = Math.max(minLeft, vp.width - cardW - 16);
        const topSafe = mobile ? 96 : 112;
        const bottomSafe = mobile ? vp.height - 196 : vp.height - 24;

        if (pt.x < minLeft - 36 || pt.x > vp.width + 20 || pt.y < topSafe - 24 || pt.y > bottomSafe + 24) {
          return null;
        }

        const rawLeft = pt.x - cardW / 2;
        const clampedLeft = Math.min(maxLeft, Math.max(minLeft, rawLeft));
        const originX = Math.max(20, Math.min(cardW - 20, Math.round(pt.x - clampedLeft)));

        const fitsAbove = pt.y - gap - cardH >= topSafe;
        const placement: "above" | "below" = fitsAbove ? "above" : "below";
        const top =
          placement === "above"
            ? Math.max(topSafe, Math.round(pt.y - gap - cardH))
            : Math.min(Math.max(topSafe, bottomSafe - cardH), Math.round(pt.y + gap));

        return {
          left: Math.round(clampedLeft),
          top,
          placement,
          originX,
        };
      } catch {
        return null;
      }
    },
    [getViewportSize],
  );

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
        onVisibleStoriesChangeRef.current(visibleIds);
      }
    } catch {
      // Map bounds not ready yet
    }
  }, []);

  const syncUrbanPacks = useCallback((map: MapLibreMapInstance) => {
    try {
      const z = map.getZoom();
      const bounds = map.getBounds();
      const bbox: [number, number, number, number] = [
        bounds.getWest(),
        bounds.getSouth(),
        bounds.getEast(),
        bounds.getNorth(),
      ];
      void ensureUrbanPacksForViewport(bbox, z).then((res) => {
        const liveMap = mapRef.current;
        if (!liveMap || liveMap !== map) return;
        if (res.changed || res.data.features.length > 0) {
          const source = liveMap.getSource(CHRONICLE_URBAN_SOURCE_ID);
          if (source && typeof source.setData === "function") {
            source.setData(res.data);
          }
        }
        const pedestalSource = liveMap.getSource(CHRONICLE_URBAN_PEDESTALS_SOURCE_ID);
        if (pedestalSource && typeof pedestalSource.setData === "function") {
          pedestalSource.setData(buildUrbanLandmarkPedestalsGeoJson(getLoadedUrbanManifest(), z));
        }
      });
    } catch {
      // Ignore
    }
  }, []);

  const updateLabelVisibilityAndCollisions = useCallback((map: MapLibreMapInstance) => {
    const z = map.getZoom();
    const cityObstacles: Array<{ x: number; y: number }> = [];
    const storyLabelObstacles: Array<{ x: number; y: number }> = [];
    const sovObstacles: Array<{ x: number; y: number }> = [];
    const trailPts: Array<{ x: number; y: number }> = [];
    const focus = mapFocusRef.current;

    try {
      const beaconPt = map.project([focus.lng, focus.lat]);
      cityObstacles.push(beaconPt);
      const activeStory = focusRingStoryRef.current;
      let activeStoryPt: { x: number; y: number } | null = null;
      if (activeStory) {
        activeStoryPt = map.project([activeStory.lng, activeStory.lat]);
        cityObstacles.push(activeStoryPt);
      }
      if (z < CHRONICLE_LANDMARK_MIN_ZOOM) {
        for (const s of storiesRef.current) {
          if (Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
            storyLabelObstacles.push(map.project([s.lng, s.lat]));
          }
        }
      }
      for (const item of SOVEREIGNTY_LABELS) {
        sovObstacles.push(map.project([item.lng, item.lat]));
      }
      const liveTrail = activeTrailRef.current;
      if (liveTrail) {
        for (const stop of liveTrail.stops) {
          if (Number.isFinite(stop.story.lat) && Number.isFinite(stop.story.lng)) {
            trailPts.push(map.project([stop.story.lng, stop.story.lat]));
          }
        }
      }

      const syncViewportVignettes = (
        targetMap: MapLibreMapInstance,
      ): Array<{ x: number; y: number; isBeacon: boolean }> => {
        const hitboxes: Array<{ x: number; y: number; isBeacon: boolean }> = [];
        const win =
          typeof window !== "undefined"
            ? (window as unknown as { maplibregl?: MapLibreGlobal })
            : null;
        const maplibregl = win?.maplibregl;
        if (!maplibregl) return hitboxes;

        let bounds: ReturnType<MapLibreMapInstance["getBounds"]>;
        try {
          bounds = targetMap.getBounds();
        } catch {
          return hitboxes;
        }

        const currentZoom = targetMap.getZoom();
        const bbox = {
          minLng: bounds.getWest(),
          minLat: bounds.getSouth(),
          maxLng: bounds.getEast(),
          maxLat: bounds.getNorth(),
        };

        const selectedSpecs = mapLayersRef.current.landmarks3d
          ? selectViewportVignettes(ANTIQUE_LANDMARK_VIGNETTES, {
              bbox,
              zoom: currentZoom,
              maxCount: MAX_RENDERED_VIGNETTES,
              minDxPx: 84,
              minDyPx: 64,
              includeSovereignty: mapLayersRef.current.sovereigntyLabels,
              padRatio: 0.16,
              project: (lng, lat) => targetMap.project([lng, lat]),
            })
          : mapLayersRef.current.sovereigntyLabels
            ? ANTIQUE_LANDMARK_VIGNETTES.filter(
                (v) =>
                  v.isSovereigntyBeacon && (v.maxZoom === undefined || currentZoom <= v.maxZoom),
              )
            : [];

        const selectedIds = new Set(selectedSpecs.map((s) => s.id));
        const activeMarkers = vignetteMarkersRef.current;

        for (const [id, rec] of activeMarkers.entries()) {
          if (!selectedIds.has(id)) {
            rec.marker.remove();
            activeMarkers.delete(id);
          }
        }

        const artStyle = mapArtStyleRef.current;
        const mode = themeRef.current;
        const svgCache = vignetteSvgCacheRef.current;

        for (const spec of selectedSpecs) {
          try {
            const proj = targetMap.project([spec.lng, spec.lat]);
            hitboxes.push({
              x: proj.x,
              y: proj.y,
              isBeacon: Boolean(spec.isSovereigntyBeacon),
            });
          } catch {
            // Ignore projection failure
          }

          const drawingId = getAntiqueLandmarkDrawingId(spec.id);
          const drawingKey = `${drawingId}:${artStyle}:${mode}`;
          let svgHtml = svgCache.get(drawingKey);
          if (!svgHtml) {
            svgHtml = buildAntiqueLandmarkSvg(spec.id, artStyle, mode);
            svgCache.set(drawingKey, svgHtml);
          }

          const existing = activeMarkers.get(spec.id);
          if (existing) {
            if (existing.drawingKey !== drawingKey) {
              existing.svgWrap.innerHTML = svgHtml;
              existing.drawingKey = drawingKey;
            }
            existing.el.dataset.visible = "true";
            continue;
          }

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "chr-antique-vignette";
          btn.dataset.vignetteId = spec.id;
          btn.dataset.visible = "true";
          btn.setAttribute("aria-label", `Địa danh tiểu họa: ${spec.nameVi}`);

          const svgWrap = document.createElement("span");
          svgWrap.className = "chr-antique-vignette__svg";
          svgWrap.setAttribute("aria-hidden", "true");
          svgWrap.innerHTML = svgHtml;
          btn.appendChild(svgWrap);

          if (!spec.isSovereigntyBeacon) {
            const label = document.createElement("span");
            label.className = "chr-antique-vignette__label";
            label.textContent = spec.nameVi;
            btn.appendChild(label);
          }

          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            dismissMapHintRef.current();
            if (spec.isSovereigntyBeacon) {
              onSelectSovereigntyRef.current(spec.id, spec.provinceCode, spec.lat, spec.lng);
            } else {
              onSelectProvinceRef.current(spec.provinceCode, {
                lat: spec.lat,
                lng: spec.lng,
                zoom: 14.8,
              });
            }
          });

          const marker = new maplibregl.Marker({
            element: btn,
            anchor: "bottom",
            offset: [0, 8],
          })
            .setLngLat([spec.lng, spec.lat])
            .addTo(targetMap);

          activeMarkers.set(spec.id, {
            marker,
            el: btn,
            svgWrap,
            spec,
            drawingKey,
          });
        }
        return hitboxes;
      };

      const vignetteHitboxes = syncViewportVignettes(map);

      // R2.3: Hạ opacity nhãn bản đồ nền OpenMapTiles (<= 0.22) ở mức zoom hiển thị tiểu họa 2D
      if (typeof map.setPaintProperty === "function") {
        const shouldDimBaseLabels =
          z >= 10 &&
          z <= 15.5 &&
          mapLayersRef.current.landmarks3d &&
          vignetteHitboxes.some((v) => !v.isBeacon);
        const majorOpacity = shouldDimBaseLabels ? 0.22 : 0.88;
        const minorOpacity = shouldDimBaseLabels ? 0.18 : 0.24;
        const majorLayers = [
          "ofm-road-label-major",
          "ofm-waterway-label",
          "ofm-mountain-peak-label",
        ] as const;
        const minorLayers = [
          "ofm-road-label-minor",
          "ofm-park-label",
          "ofm-housenumber-label",
        ] as const;
        for (const layerId of majorLayers) {
          try {
            if (map.getLayer(layerId)) {
              map.setPaintProperty(layerId, "text-opacity", majorOpacity);
            }
          } catch {
            // Style may be reloading
          }
        }
        for (const layerId of minorLayers) {
          try {
            if (map.getLayer(layerId)) {
              map.setPaintProperty(layerId, "text-opacity", minorOpacity);
            }
          } catch {
            // Style may be reloading
          }
        }
      }

      for (const rec of cityMarkersRef.current) {
        try {
          const pt = map.project([rec.lng, rec.lat]);
          const labelPt = { x: pt.x, y: pt.y + 18 };
          let collided = z >= CHRONICLE_LANDMARK_MIN_ZOOM;
          if (!collided) {
            for (const obs of cityObstacles) {
              if (Math.hypot(labelPt.x - obs.x, labelPt.y - obs.y) <= CHRONICLE_LABEL_COLLISION_PX) {
                collided = true;
                break;
              }
            }
          }
          if (!collided && storyLabelObstacles.length > 0) {
            for (const sp of storyLabelObstacles) {
              if (Math.abs(labelPt.x - sp.x) < 46 && Math.abs(labelPt.y - sp.y) < 16) {
                collided = true;
                break;
              }
            }
          }
          if (!collided && trailPts.length > 0) {
            for (const tp of trailPts) {
              if (Math.abs(labelPt.x - tp.x) < 62 && Math.abs(labelPt.y - tp.y) < 28) {
                collided = true;
                break;
              }
            }
          }
          if (!collided) {
            for (const sov of sovObstacles) {
              if (
                Math.abs(labelPt.x - sov.x) <= CHRONICLE_SOV_COLLISION_HALF_W_PX &&
                Math.abs(labelPt.y - sov.y) <= CHRONICLE_SOV_COLLISION_HALF_H_PX
              ) {
                collided = true;
                break;
              }
            }
          }
          if (!collided && vignetteHitboxes.length > 0) {
            for (const vh of vignetteHitboxes) {
              if (
                Math.abs(labelPt.x - vh.x) <= 72 &&
                labelPt.y >= vh.y - 60 &&
                labelPt.y <= vh.y + 26
              ) {
                collided = true;
                break;
              }
            }
          }
          rec.el.dataset.collided = collided ? "true" : "false";
        } catch {
          // Ignore
        }
      }

      const placedLandmarks: Array<{ x: number; y: number }> = [];
      for (const rec of landmarkMarkersRef.current) {
        try {
          const requiredZoom = Math.max(CHRONICLE_LANDMARK_MIN_ZOOM, rec.minZoom);
          if (z < requiredZoom) {
            rec.el.dataset.visible = "false";
            continue;
          }
          const pt = map.project([rec.lng, rec.lat]);
          let hidden = false;

          if (vignetteHitboxes.length > 0) {
            const measuredHalfW =
              rec.el.offsetWidth > 0 ? rec.el.offsetWidth / 2 : rec.halfWidthPx;
            const dxLimit = Math.max(54, Math.ceil(measuredHalfW + 38));
            for (const vh of vignetteHitboxes) {
              if (
                !vh.isBeacon &&
                Math.abs(pt.x - vh.x) <= dxLimit &&
                pt.y >= vh.y - 64 &&
                pt.y <= vh.y + 26
              ) {
                hidden = true;
                break;
              }
            }
          }

          if (!hidden && trailPts.length > 0) {
            const measuredHalfW =
              rec.el.offsetWidth > 0 ? rec.el.offsetWidth / 2 : rec.halfWidthPx;
            const dxLimit = Math.max(58, Math.ceil(measuredHalfW + 22));
            for (const tp of trailPts) {
              if (Math.abs(pt.x - tp.x) < dxLimit && Math.abs(pt.y - tp.y) < 28) {
                hidden = true;
                break;
              }
            }
          }

          if (!hidden && rec.kind !== "water") {
            if (Math.hypot(pt.x - beaconPt.x, pt.y - beaconPt.y) <= 14) {
              hidden = true;
            }
            if (!hidden && activeStoryPt && Math.hypot(pt.x - activeStoryPt.x, pt.y - activeStoryPt.y) <= 22) {
              hidden = true;
            }
          }

          if (!hidden) {
            for (const prev of placedLandmarks) {
              if (Math.abs(pt.x - prev.x) < 100 && Math.abs(pt.y - prev.y) < 24) {
                hidden = true;
                break;
              }
            }
          }
          rec.el.dataset.visible = hidden ? "false" : "true";
          if (!hidden) {
            placedLandmarks.push(pt);
          }
        } catch {
          rec.el.dataset.visible = "false";
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  const fitOverviewCamera = useCallback(
    (animated: boolean) => {
      const map = mapRef.current;
      if (!map) return;
      const duration = animated && !isReducedMotionActive() ? CHRONICLE_OVERVIEW_DURATION_MS : 0;
      const overviewPad = computeChronicleOverviewPadding({
        dockCollapsed: dockCollapsedRef.current,
        isMobileLayout: isMobileLayoutRef.current,
        viewport: getViewportSize(),
      });
      try {
        map.fitBounds(VIETNAM_OVERVIEW_BOUNDS, {
          padding: overviewPad,
          pitch: CHRONICLE_OVERVIEW_PITCH,
          duration,
          easing: ltEaseOutQuart,
          essential: true,
        });
      } catch {
        map.easeTo({
          center: OVERVIEW_FALLBACK_CENTER,
          zoom: CHRONICLE_OVERVIEW_ZOOM,
          pitch: CHRONICLE_OVERVIEW_PITCH,
          duration,
          easing: ltEaseOutQuart,
          essential: true,
        });
      }
    },
    [getViewportSize, isReducedMotionActive],
  );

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
            });
          }
        }
        setGeoLabels(parsed);
      })
      .catch(() => {
        // Ignore in SSR/tests
      });

    void loadVietnamDemGrid();

    void loadHanoiBuildingsGeoJson().then((buildingsData) => {
      if (!active || !buildingsData) return;
      const liveMap = mapRef.current;
      if (liveMap) {
        const src = liveMap.getSource(CHRONICLE_BUILDINGS_SOURCE_ID);
        if (src && typeof src.setData === "function") {
          src.setData(buildingsData);
        }
      }
    });

    void loadVietnamBuildingsGeoJson().then((vnBuildingsData) => {
      if (!active || !vnBuildingsData) return;
      const liveMap = mapRef.current;
      if (liveMap) {
        const src = liveMap.getSource(CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID);
        if (src && typeof src.setData === "function") {
          src.setData(vnBuildingsData);
        }
      }
    });

    void loadUrbanManifest().then((manifest) => {
      if (!active || !manifest) return;
      setUrbanLandmarks(extractUrbanLandmarks(manifest));
      const liveMap = mapRef.current;
      if (liveMap) {
        const pedestalSource = liveMap.getSource(CHRONICLE_URBAN_PEDESTALS_SOURCE_ID);
        if (pedestalSource && typeof pedestalSource.setData === "function") {
          pedestalSource.setData(buildUrbanLandmarkPedestalsGeoJson(manifest, liveMap.getZoom()));
        }
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let disposed = false;

    const hideProvinceTooltip = () => {
      if (hoverRafRef.current !== null) {
        window.cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = null;
      }
      if (tooltipElRef.current) {
        tooltipElRef.current.dataset.visible = "false";
      }
    };

    const clearPreviewLeaveTimer = () => {
      if (previewLeaveTimerRef.current !== null) {
        window.clearTimeout(previewLeaveTimerRef.current);
        previewLeaveTimerRef.current = null;
      }
    };

    const schedulePreviewHoverClear = () => {
      clearPreviewLeaveTimer();
      previewLeaveTimerRef.current = window.setTimeout(() => {
        if (previewCardHoveredRef.current) return;
        setMapHoveredId(null);
        onHoverStoryRef.current(null);
      }, 170);
    };

    const initFocus = mapFocusRef.current;
    const initBbox: [number, number, number, number] = [
      initFocus.lng - 0.12,
      initFocus.lat - 0.08,
      initFocus.lng + 0.12,
      initFocus.lat + 0.08,
    ];
    void ensureUrbanPacksForViewport(initBbox, CHRONICLE_FOCUS_ZOOM).then((res) => {
      if (disposed) return;
      const liveMap = mapRef.current;
      if (liveMap && (res.changed || res.data.features.length > 0)) {
        const source = liveMap.getSource(CHRONICLE_URBAN_SOURCE_ID);
        if (source && typeof source.setData === "function") {
          source.setData(res.data);
        }
      }
    });

    loadSelfHostedMapLibre()
      .then((maplibregl) => {
        if (disposed || !containerRef.current) return;
        try {
          const startFocus = mapFocusRef.current;
          const targetZoom = getTargetFocusZoom(startFocus);
          const padding = getCurrentPadding();
          const startPitch = getDesiredPitch(targetZoom);

          const map = new maplibregl.Map({
            container: containerRef.current,
            style: buildLacquerAtlasStyle(initialThemeRef.current, {
              artStyle: initialMapArtStyleRef.current,
              initialLanternsHidden: false,
              lightPoolsEnabled: lightPoolsEnabledRef.current,
              mapLayers: mapLayersRef.current,
              storiesData: buildLanternGeoJson(storiesRef.current),
              provincesData: buildProvinceLanternGeoJson(effectiveProvinceClustersRef.current),
              urbanData: getMergedUrbanGeoJson(),
              buildingsData: getCachedHanoiBuildingsGeoJson() ?? undefined,
              urbanPedestalsData: buildUrbanLandmarkPedestalsGeoJson(
                getLoadedUrbanManifest(),
                targetZoom,
              ),
              focusLanternData: buildFocusLanternGeoJson(focusRingStoryRef.current),
              unlockedPoolsData: unlockedPoolsGeoJsonRef.current,
              trailData: trailGeoJsonRef.current,
            }),
            center: [startFocus.lng, startFocus.lat],
            zoom: targetZoom,
            pitch: startPitch,
            minZoom: 3.4,
            maxZoom: 16.0,
            maxPitch: CHRONICLE_MAX_PITCH,
            dragRotate: true,
            touchPitch: true,
            maxBounds: [
              [75.0, -18.0],
              [140.0, 42.0],
            ],
            attributionControl: false,
          });

          const attachThreeLayer = () => {
            if (disposed || !maplibregl.MercatorCoordinate) return;
            try {
              if (map.getLayer(CHRONICLE_THREE_CUSTOM_LAYER_ID)) {
                return;
              }
              const threeLayer = new ChronicleThreeMapLayer(maplibregl.MercatorCoordinate, {
                theme: themeRef.current,
                stories: storiesRef.current,
                activeTrail: activeTrailRef.current,
                selectedStoryId: selectedStoryRef.current?.id ?? null,
                hoveredStoryId: hoveredStoryIdRef.current,
                mapLayers: mapLayersRef.current,
                reducedMotion: isReducedMotionActive(),
              });
              threeLayerRef.current = threeLayer;
              map.addLayer(threeLayer);
            } catch {
              threeLayerRef.current = null;
            }
          };

          const refreshPreviewPosition = () => {
            const pid = activePreviewIdRef.current;
            if (!pid) return;
            const story = storyByIdRef.current.get(pid) ?? null;
            setPreviewPlacement(computePreviewCardPlacement(map, story));
          };

          const syncViewport = () => {
            const z = map.getZoom();
            const nextGe6 = z >= 6;
            const nextGe84 = z >= CHRONICLE_PROVINCE_INTERACT_MAX_ZOOM;
            const nextGe114 = z >= CHRONICLE_LANDMARK_MIN_ZOOM;
            setZoomGe6((prev) => (prev === nextGe6 ? prev : nextGe6));
            setZoomGe84((prev) => (prev === nextGe84 ? prev : nextGe84));
            setZoomGe114((prev) => (prev === nextGe114 ? prev : nextGe114));

            if (nextGe84) {
              if (hoveredFeatureIdRef.current !== null) {
                try {
                  map.setFeatureState(
                    { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                    { hover: false },
                  );
                } catch {
                  // Ignore
                }
                hoveredFeatureIdRef.current = null;
                map.getCanvas().style.cursor = "";
              }
              hideProvinceTooltip();
            }

            emitVisibleStories(map);
            syncUrbanPacks(map);
            updateLabelVisibilityAndCollisions(map);
            refreshPreviewPosition();
          };

          map.on("styleimagemissing", (ev) => {
            if (disposed) return;
            const id = (ev as { id?: string } | null)?.id;
            if (id === "pat-building" || id === "pat-water" || id === "pat-park") {
              const kind = id.slice(4) as AntiquePatternKind;
              registerAntiqueMapPatterns(map, mapArtStyleRef.current, themeRef.current, kind);
            }
          });

          map.on("load", () => {
            if (disposed) return;
            registerAntiqueMapPatterns(map, mapArtStyleRef.current, themeRef.current);
            const liveFocus = mapFocusRef.current;
            const liveZoom = getTargetFocusZoom(liveFocus);
            map.jumpTo({
              center: [liveFocus.lng, liveFocus.lat],
              zoom: liveZoom,
              pitch: getDesiredPitch(liveZoom),
              padding,
            });
            applyMapSky(map, themeRef.current);
            const initialUrbanSrc = map.getSource(CHRONICLE_URBAN_SOURCE_ID);
            const mergedUrban = getMergedUrbanGeoJson();
            if (
              initialUrbanSrc &&
              typeof initialUrbanSrc.setData === "function" &&
              mergedUrban.features.length > 0
            ) {
              initialUrbanSrc.setData(mergedUrban);
            }
            const cachedBuildings = getCachedHanoiBuildingsGeoJson();
            if (cachedBuildings) {
              const bldgSrc = map.getSource(CHRONICLE_BUILDINGS_SOURCE_ID);
              if (bldgSrc && typeof bldgSrc.setData === "function") {
                bldgSrc.setData(cachedBuildings);
              }
            }
            const cachedVnBuildings = getCachedVietnamBuildingsGeoJson();
            if (cachedVnBuildings) {
              const vnBldgSrc = map.getSource(CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID);
              if (vnBldgSrc && typeof vnBldgSrc.setData === "function") {
                vnBldgSrc.setData(cachedVnBuildings);
              }
            }
            const initialPedestalSrc = map.getSource(CHRONICLE_URBAN_PEDESTALS_SOURCE_ID);
            if (initialPedestalSrc && typeof initialPedestalSrc.setData === "function") {
              initialPedestalSrc.setData(
                buildUrbanLandmarkPedestalsGeoJson(getLoadedUrbanManifest(), liveZoom),
              );
            }
            attachThreeLayer();
            applyMapLayerVisibilityPaint(
              map,
              themeRef.current,
              mapLayersRef.current,
              lightPoolsEnabledRef.current,
            );
            setMapMode("maplibre");
            setStyleReadySeq((s) => s + 1);
            syncViewport();
            revealWebGlLanterns(map, themeRef.current);
          });

          map.on("style.load", () => {
            if (disposed) return;
            registerAntiqueMapPatterns(map, mapArtStyleRef.current, themeRef.current);
            const cachedBuildings = getCachedHanoiBuildingsGeoJson();
            if (cachedBuildings) {
              const bldgSrc = map.getSource(CHRONICLE_BUILDINGS_SOURCE_ID);
              if (bldgSrc && typeof bldgSrc.setData === "function") {
                bldgSrc.setData(cachedBuildings);
              }
            }
            const cachedVnBuildings = getCachedVietnamBuildingsGeoJson();
            if (cachedVnBuildings) {
              const vnBldgSrc = map.getSource(CHRONICLE_VIETNAM_BUILDINGS_SOURCE_ID);
              if (vnBldgSrc && typeof vnBldgSrc.setData === "function") {
                vnBldgSrc.setData(cachedVnBuildings);
              }
            }
            applyMapSky(map, themeRef.current);
            attachThreeLayer();
            applyMapLayerVisibilityPaint(
              map,
              themeRef.current,
              mapLayersRef.current,
              lightPoolsEnabledRef.current,
            );
            revealWebGlLanterns(map, themeRef.current);
            syncUrbanPacks(map);
            setStyleReadySeq((s) => s + 1);
          });

          map.on("rotate", () => {
            if (disposed || typeof map.getBearing !== "function") return;
            setBearingDeg(Math.round(map.getBearing()));
          });

          map.on("move", () => {
            if (!disposed) refreshPreviewPosition();
          });
          map.on("zoom", () => {
            if (disposed) return;
            if (zoomVignetteRafRef.current !== null) return;
            zoomVignetteRafRef.current = window.requestAnimationFrame(() => {
              zoomVignetteRafRef.current = null;
              if (!disposed) {
                updateLabelVisibilityAndCollisions(map);
              }
            });
          });
          map.on("moveend", syncViewport);

          map.on("click", (ev) => {
            const mouseEv = ev as MapMouseEventLike;
            const origTarget = mouseEv?.originalEvent?.target;
            if (
              origTarget instanceof Element &&
              origTarget.closest(".chr-sovereignty-label, .chr-trail-stop-marker")
            ) {
              return;
            }
            if (mouseEv?.point) {
              try {
                const hit = map.queryRenderedFeatures(mouseEv.point, {
                  layers: INTERACTIVE_LANTERN_LAYERS,
                });
                if (hit.length > 0) return;
              } catch {
                // Continue
              }
            }
            setPinnedPreviewId(null);
            setMapHoveredId(null);
            onHoverStoryRef.current(null);
          });

          const handleLanternHover = (e: MapMouseEventLike) => {
            if (isMobileLayoutRef.current) return;
            const feat = e.features?.[0];
            const storyId = typeof feat?.properties?.id === "string" ? feat.properties.id : "";
            if (!storyId) return;
            const story = storyByIdRef.current.get(storyId);
            if (!story) return;
            clearPreviewLeaveTimer();
            map.getCanvas().style.cursor = "pointer";
            setMapHoveredId(storyId);
            setPreviewPlacement(computePreviewCardPlacement(map, story));
            onHoverStoryRef.current(storyId);
          };

          const handleLanternLeave = () => {
            map.getCanvas().style.cursor = "";
            if (isMobileLayoutRef.current) return;
            schedulePreviewHoverClear();
          };

          map.on("mouseenter", LT_LAYER_LANTERN_CORE, handleLanternHover);
          map.on("mouseenter", LT_LAYER_LANTERN_HALO, handleLanternHover);
          map.on("mouseleave", LT_LAYER_LANTERN_CORE, handleLanternLeave);
          map.on("mouseleave", LT_LAYER_LANTERN_HALO, handleLanternLeave);

          const handleLanternClick = (e: MapMouseEventLike) => {
            const feat = e.features?.[0];
            const storyId = typeof feat?.properties?.id === "string" ? feat.properties.id : "";
            if (!storyId) return;
            const story = storyByIdRef.current.get(storyId);
            if (!story) return;
            hideProvinceTooltip();
            clearPreviewLeaveTimer();
            const alreadySelected = selectedStoryRef.current?.id === story.id;
            onSelectStoryRef.current(story);
            setPinnedPreviewId(story.id);
            setPreviewPlacement(computePreviewCardPlacement(map, story));
            if (alreadySelected) {
              onOpenStoryReaderRef.current(story);
            }
          };
          map.on("click", LT_LAYER_LANTERN_CORE, handleLanternClick);
          map.on("click", LT_LAYER_LANTERN_HALO, handleLanternClick);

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
            hideProvinceTooltip();
            void source
              .getClusterExpansionZoom(clusterId)
              .then((expansionZoom) => {
                if (disposed) return;
                const targetZ = Math.min(Math.max(expansionZoom + 0.5, map.getZoom() + 1.2), 14.5);
                const pad = getCurrentPadding();
                const nextPitch = getDesiredPitch(targetZ);
                if (isReducedMotionActive()) {
                  map.jumpTo({
                    center: [coords[0] as number, coords[1] as number],
                    zoom: targetZ,
                    pitch: nextPitch,
                    padding: pad,
                  });
                } else {
                  map.easeTo({
                    center: [coords[0] as number, coords[1] as number],
                    zoom: targetZ,
                    pitch: nextPitch,
                    padding: pad,
                    duration: CHRONICLE_CLUSTER_EXPAND_DURATION_MS,
                    easing: ltEaseOutQuart,
                    essential: true,
                  });
                }
              })
              .catch(() => {
                // Ignore
              });
          };
          map.on("click", LT_LAYER_CLUSTER_CORE, handleClusterClick);
          map.on("click", LT_LAYER_CLUSTER_HALO, handleClusterClick);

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
            hideProvinceTooltip();
            onSelectProvinceRef.current(
              code,
              lat !== undefined && lng !== undefined
                ? { lat, lng, zoom: CHRONICLE_FOCUS_ZOOM }
                : undefined,
            );
          };
          map.on("click", LT_LAYER_PROVINCE_CORE, handleProvinceLanternClick);
          map.on("click", LT_LAYER_PROVINCE_HALO, handleProvinceLanternClick);

          for (const layerId of [
            LT_LAYER_CLUSTER_CORE,
            LT_LAYER_CLUSTER_HALO,
            LT_LAYER_PROVINCE_CORE,
            LT_LAYER_PROVINCE_HALO,
          ]) {
            map.on("mouseenter", layerId, () => {
              map.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", layerId, () => {
              map.getCanvas().style.cursor = "";
            });
          }

          map.on("mousemove", "provinces-fill", (e) => {
            if (map.getZoom() >= CHRONICLE_PROVINCE_INTERACT_MAX_ZOOM) {
              if (hoveredFeatureIdRef.current !== null) {
                try {
                  map.setFeatureState(
                    { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                    { hover: false },
                  );
                } catch {
                  // Ignore
                }
                hoveredFeatureIdRef.current = null;
                map.getCanvas().style.cursor = "";
              }
              hideProvinceTooltip();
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

            if (hoveredFeatureIdRef.current !== null && hoveredFeatureIdRef.current !== numericId) {
              try {
                map.setFeatureState(
                  { source: "vietnam-provinces", id: hoveredFeatureIdRef.current },
                  { hover: false },
                );
              } catch {
                // Ignore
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
                // Ignore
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
                const hostWidth = containerRef.current?.clientWidth ?? 1440;
                const tx = Math.min(pt.x + 16, Math.max(160, hostWidth - 224));
                const ty = Math.max(pt.y - 44, 72);
                el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
                el.dataset.visible = "true";
                if (tooltipTitleRef.current) {
                  tooltipTitleRef.current.textContent = displayName;
                }
                if (tooltipCountRef.current) {
                  tooltipCountRef.current.textContent =
                    count > 0 ? `${count} câu chuyện` : "Chưa có câu chuyện";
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
                // Ignore
              }
              hoveredFeatureIdRef.current = null;
            }
            map.getCanvas().style.cursor = "";
            hideProvinceTooltip();
          });

          map.on("click", "provinces-fill", (e) => {
            if (map.getZoom() >= CHRONICLE_PROVINCE_INTERACT_MAX_ZOOM) return;
            if (e.point) {
              try {
                const hit = map.queryRenderedFeatures(e.point, {
                  layers: INTERACTIVE_LANTERN_LAYERS,
                });
                if (hit.length > 0) return;
              } catch {
                // Continue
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
            const lat = typeof props.center_lat === "number" ? props.center_lat : prov?.centerLat;
            const lng = typeof props.center_lng === "number" ? props.center_lng : prov?.centerLng;
            hideProvinceTooltip();
            onSelectProvinceRef.current(
              code,
              lat !== undefined && lng !== undefined
                ? { lat, lng, zoom: CHRONICLE_FOCUS_ZOOM }
                : undefined,
            );
          });

          // Persistent WebGL Sovereignty Markers (AGENTS.md #8)
          const sovMarkers: MapLibreMarkerInstance[] = [];
          for (const item of SOVEREIGNTY_LABELS) {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "chr-sovereignty-label";
            el.dataset.sovereigntyId = item.id;
            el.setAttribute("aria-label", item.nameVi);
            const inner = document.createElement("span");
            inner.className = "chr-sovereignty-label__inner";
            inner.textContent = item.nameVi;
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
          if (!disposed) setMapMode("fallback");
        }
      })
      .catch(() => {
        if (!disposed) setMapMode("fallback");
      });

    return () => {
      disposed = true;
      hideProvinceTooltip();
      clearPreviewLeaveTimer();
      beaconMarkerRef.current?.remove();
      beaconMarkerRef.current = null;
      mysteryWickMarkerRef.current?.remove();
      mysteryWickMarkerRef.current = null;
      for (const m of trailMarkersRef.current) m.remove();
      trailMarkersRef.current = [];
      for (const m of sovereigntyMarkersRef.current) m.remove();
      sovereigntyMarkersRef.current = [];
      for (const m of seaMarkersRef.current) m.remove();
      seaMarkersRef.current = [];
      for (const rec of cityMarkersRef.current) rec.marker.remove();
      cityMarkersRef.current = [];
      for (const rec of landmarkMarkersRef.current) rec.marker.remove();
      landmarkMarkersRef.current = [];
      if (zoomVignetteRafRef.current !== null) {
        window.cancelAnimationFrame(zoomVignetteRafRef.current);
        zoomVignetteRafRef.current = null;
      }
      for (const rec of vignetteMarkersRef.current.values()) rec.marker.remove();
      vignetteMarkersRef.current.clear();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [
    computePreviewCardPlacement,
    emitVisibleStories,
    getCurrentPadding,
    getDesiredPitch,
    getTargetFocusZoom,
    isReducedMotionActive,
    syncUrbanPacks,
    updateLabelVisibilityAndCollisions,
  ]);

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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMode !== "maplibre") return;
    if (!layoutSyncedOnceRef.current) {
      layoutSyncedOnceRef.current = true;
      return;
    }
    const pad = computeChronicleCameraPadding({
      dockCollapsed,
      isMobileLayout,
      viewport: getViewportSize(),
    });
    if (isReducedMotionActive()) {
      map.jumpTo({ padding: pad });
    } else {
      map.easeTo({
        padding: pad,
        duration: 260,
        easing: ltEaseOutQuart,
        essential: true,
      });
    }
  }, [dockCollapsed, isMobileLayout, mapMode, getViewportSize, isReducedMotionActive]);

  // Sync pitch toggle & reduced-motion changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMode !== "maplibre") return;
    const nextPitch = getDesiredPitch(map.getZoom());
    if (isReducedMotionActive()) {
      map.jumpTo({ pitch: nextPitch });
    } else {
      map.easeTo({ pitch: nextPitch, duration: 320, easing: ltEaseOutQuart, essential: true });
    }
  }, [mapMode, getDesiredPitch, isReducedMotionActive]);

  // Sync "Thắp đèn dần" & 5 Map Layers visibility + Three.js 3D CustomLayer state
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMode !== "maplibre" || styleReadySeq === 0) return;
    applyMapLayerVisibilityPaint(map, theme, mapLayers, lightPoolsEnabled);
    threeLayerRef.current?.updateState({
      theme,
      stories,
      activeTrail,
      selectedStoryId: selectedStory?.id ?? null,
      hoveredStoryId,
      mapLayers,
      reducedMotion: reducedMotion || ltPrefersReducedMotion(),
    });
  }, [
    theme,
    stories,
    activeTrail,
    selectedStory?.id,
    hoveredStoryId,
    mapLayers,
    lightPoolsEnabled,
    reducedMotion,
    mapMode,
    styleReadySeq,
  ]);

  // Theme or Antique Art Style switch without losing geometry (style.load re-registers patterns)
  useEffect(() => {
    if (initialThemeRef.current === theme && initialMapArtStyleRef.current === mapArtStyle) return;
    initialThemeRef.current = theme;
    initialMapArtStyleRef.current = mapArtStyle;
    const map = mapRef.current;
    if (!map) return;
    const sel = selectedStoryRef.current;
    map.setStyle(
      buildLacquerAtlasStyle(theme, {
        artStyle: mapArtStyle,
        initialLanternsHidden: false,
        lightPoolsEnabled: lightPoolsEnabledRef.current,
        mapLayers: mapLayersRef.current,
        storiesData: buildLanternGeoJson(storiesRef.current),
        provincesData: buildProvinceLanternGeoJson(effectiveProvinceClustersRef.current),
        selectedZoneData: sel
          ? buildFuzzyCircleGeoJson(sel.lat, sel.lng, sel.unlock_radius_m, 36)
          : { type: "FeatureCollection", features: [] },
        urbanData: getMergedUrbanGeoJson(),
        buildingsData: getCachedHanoiBuildingsGeoJson() ?? undefined,
        vietnamBuildingsData: getCachedVietnamBuildingsGeoJson() ?? undefined,
        urbanPedestalsData: buildUrbanLandmarkPedestalsGeoJson(
          getLoadedUrbanManifest(),
          map.getZoom(),
        ),
        focusLanternData: buildFocusLanternGeoJson(focusRingStoryRef.current),
        unlockedPoolsData: unlockedPoolsGeoJsonRef.current,
        trailData: trailGeoJsonRef.current,
      }),
    );
    applyMapSky(map, theme);
  }, [theme, mapArtStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(CHRONICLE_UNLOCKED_POOLS_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(unlockedPoolsGeoJson);
    }
  }, [unlockedPoolsGeoJson, mapMode, styleReadySeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(CHRONICLE_TRAIL_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(trailGeoJson);
    }
  }, [trailGeoJson, mapMode, styleReadySeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (!activeTrail) {
      lastFittedTrailIdRef.current = null;
      return;
    }
    if (!map || mapMode !== "maplibre") return;
    if (lastFittedTrailIdRef.current === activeTrail.id) return;
    lastFittedTrailIdRef.current = activeTrail.id;

    const bounds = computeTrailBounds(activeTrail);
    if (!bounds) return;

    const vp = getViewportSize();
    const basePad = getCurrentPadding();
    const mobile = isMobileLayoutRef.current || vp.width < 768;
    const rawPad = {
      top: basePad.top + (mobile ? 84 : 44),
      bottom: basePad.bottom + (mobile ? 28 : 112),
      left: basePad.left + 32,
      right: basePad.right + 48,
    };
    const maxV = Math.floor(vp.height * 0.62);
    const vSum = rawPad.top + rawPad.bottom;
    const vScale = vSum > maxV && vSum > 0 ? maxV / vSum : 1;
    const safePad: CameraPadding = {
      top: Math.round(rawPad.top * vScale),
      bottom: Math.round(rawPad.bottom * vScale),
      left: Math.min(rawPad.left, Math.floor(vp.width * 0.46)),
      right: Math.min(rawPad.right, Math.floor(vp.width * 0.28)),
    };

    const nextPitch = getDesiredPitch(12.5);
    try {
      map.fitBounds(bounds, {
        padding: safePad,
        pitch: nextPitch,
        maxZoom: 13.8,
        duration: isReducedMotionActive() ? 0 : CHRONICLE_FLY_DURATION_MS,
        easing: ltEaseOutQuart,
        essential: true,
      });
    } catch {
      const firstStop = activeTrail.stops[0]?.story;
      if (firstStop) {
        map.easeTo({
          center: [firstStop.lng, firstStop.lat],
          zoom: 12.6,
          pitch: nextPitch,
          duration: isReducedMotionActive() ? 0 : CHRONICLE_FLY_DURATION_MS,
          easing: ltEaseOutQuart,
          essential: true,
        });
      }
    }
  }, [activeTrail, mapMode, getCurrentPadding, getDesiredPitch, getViewportSize, isReducedMotionActive]);

  useEffect(() => {
    const map = mapRef.current;
    const win =
      typeof window !== "undefined" ? (window as unknown as { maplibregl?: MapLibreGlobal }) : null;
    const maplibregl = win?.maplibregl;

    for (const m of trailMarkersRef.current) m.remove();
    trailMarkersRef.current = [];

    if (!activeTrail || !map || !maplibregl || mapMode !== "maplibre" || styleReadySeq === 0) {
      if (map && mapMode === "maplibre") {
        updateLabelVisibilityAndCollisions(map);
      }
      return;
    }

    const nextLockedOrder = activeTrail.stops.find((s) => !s.unlocked)?.order ?? null;
    const nextMarkers: MapLibreMarkerInstance[] = [];

    for (const stop of activeTrail.stops) {
      const { story } = stop;
      if (!Number.isFinite(story.lat) || !Number.isFinite(story.lng)) continue;
      const roman = formatTrailStopRoman(stop.order);
      const isNext = nextLockedOrder === stop.order;
      const isSelected = selectedStory?.id === story.id;

      const el = document.createElement("button");
      el.type = "button";
      el.className = `chr-trail-stop-marker${stop.unlocked ? " is-unlocked" : ""}${isNext ? " is-next" : ""}${isSelected ? " is-selected" : ""}`;
      el.dataset.stopOrder = String(stop.order);
      el.setAttribute(
        "aria-label",
        `Chặng ${roman}: ${story.title}${stop.unlocked ? " (đã mở khóa)" : ""}`,
      );
      el.title = `Chặng ${roman} · ${story.place_label || story.title}`;

      const inner = document.createElement("span");
      inner.className = "chr-trail-stop-marker__inner";
      if (isNext) {
        const halo = document.createElement("span");
        halo.className = "chr-trail-stop-marker__halo";
        halo.setAttribute("aria-hidden", "true");
        inner.appendChild(halo);
      }
      const numeral = document.createElement("span");
      numeral.className = "chr-trail-stop-marker__numeral";
      numeral.textContent = roman;
      inner.appendChild(numeral);
      el.appendChild(inner);

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectStoryRef.current(story);
        onOpenStoryReaderRef.current(story);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([story.lng, story.lat])
        .addTo(map);
      nextMarkers.push(marker);
    }

    trailMarkersRef.current = nextMarkers;
    updateLabelVisibilityAndCollisions(map);
  }, [activeTrail, selectedStory?.id, mapMode, styleReadySeq, updateLabelVisibilityAndCollisions]);

  useEffect(() => {
    const map = mapRef.current;
    const win =
      typeof window !== "undefined" ? (window as unknown as { maplibregl?: MapLibreGlobal }) : null;
    const maplibregl = win?.maplibregl;

    mysteryWickMarkerRef.current?.remove();
    mysteryWickMarkerRef.current = null;

    if (
      focusRingStory?.category !== "LEGEND_MYSTERY" ||
      !map ||
      !maplibregl ||
      mapMode !== "maplibre" ||
      styleReadySeq === 0 ||
      !Number.isFinite(focusRingStory.lat) ||
      !Number.isFinite(focusRingStory.lng)
    ) {
      return;
    }

    const el = document.createElement("div");
    el.className = "chr-mystery-wick";
    el.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.className = "chr-mystery-wick__inner";
    const glow = document.createElement("span");
    glow.className = "chr-mystery-wick__glow";
    const core = document.createElement("span");
    core.className = "chr-mystery-wick__core";
    inner.appendChild(glow);
    inner.appendChild(core);
    el.appendChild(inner);

    mysteryWickMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
      .setLngLat([focusRingStory.lng, focusRingStory.lat])
      .addTo(map);
  }, [focusRingStory, mapMode, styleReadySeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(LT_STORIES_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(buildLanternGeoJson(stories));
    }
    emitVisibleStories(map);
    updateLabelVisibilityAndCollisions(map);
  }, [stories, mapMode, styleReadySeq, emitVisibleStories, updateLabelVisibilityAndCollisions]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(LT_PROVINCES_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(buildProvinceLanternGeoJson(effectiveProvinceClusters));
    }
  }, [effectiveProvinceClusters, mapMode, styleReadySeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleReadySeq === 0 || !map || mapMode !== "maplibre") return;
    const source = map.getSource(CHRONICLE_FOCUS_LANTERN_SOURCE_ID);
    if (source && typeof source.setData === "function") {
      source.setData(buildFocusLanternGeoJson(focusRingStory));
    }
    updateLabelVisibilityAndCollisions(map);
  }, [focusRingStory, mapMode, styleReadySeq, updateLabelVisibilityAndCollisions]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMode !== "maplibre" || !previewStory) {
      setPreviewPlacement(null);
      return;
    }
    setPreviewPlacement(
      computePreviewCardPlacement(map, previewStory, { dockCollapsed, isMobileLayout }),
    );
  }, [previewStory, mapMode, dockCollapsed, isMobileLayout, computePreviewCardPlacement]);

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
        // Ignore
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
          // Ignore
        }
      }
    }
  }, [selectedProvinceCode, mapMode, styleReadySeq]);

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

  useEffect(() => {
    const map = mapRef.current;
    const win =
      typeof window !== "undefined" ? (window as unknown as { maplibregl?: MapLibreGlobal }) : null;
    const maplibregl = win?.maplibregl;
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
    el.className = `chr-beacon ${isGps ? "is-gps" : "is-preset"}`;
    el.setAttribute("aria-hidden", "true");

    const inner = document.createElement("span");
    inner.className = "chr-beacon__inner";

    if (isGps) {
      const ripple1 = document.createElement("span");
      ripple1.className = "chr-beacon__ripple";
      const ripple2 = document.createElement("span");
      ripple2.className = "chr-beacon__ripple is-delayed";
      inner.appendChild(ripple1);
      inner.appendChild(ripple2);
    }

    const glyph = document.createElement("span");
    glyph.className = "chr-beacon__glyph";
    glyph.innerHTML = buildAntiqueUserBeaconSvg(mapArtStyle, theme);
    inner.appendChild(glyph);
    el.appendChild(inner);

    beaconMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
      .setLngLat([mapFocus.lng, mapFocus.lat])
      .addTo(map);

    updateLabelVisibilityAndCollisions(map);
  }, [mapFocus, mapArtStyle, theme, mapMode, styleReadySeq, updateLabelVisibilityAndCollisions]);

  useEffect(() => {
    const map = mapRef.current;
    const win =
      typeof window !== "undefined" ? (window as unknown as { maplibregl?: MapLibreGlobal }) : null;
    const maplibregl = win?.maplibregl;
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
        el.className = "chr-sea-label";
        const inner = document.createElement("span");
        inner.className = "chr-sea-label__inner";
        inner.textContent = label.name;
        el.appendChild(inner);
        const marker = new maplibregl.Marker({
          element: el,
          anchor: "top",
          offset: [0, 12],
        })
          .setLngLat([label.lng, label.lat])
          .addTo(map);
        nextSea.push(marker);
      } else {
        const tierClass = label.tier && label.tier > 1 ? " is-tier-2" : " is-tier-1";
        el.className = `chr-city-label${tierClass}`;
        el.dataset.collided = "false";
        const inner = document.createElement("span");
        inner.className = "chr-city-label__inner";
        inner.textContent = label.name;
        el.appendChild(inner);
        const marker = new maplibregl.Marker({
          element: el,
          anchor: "top",
          offset: [0, 12],
        })
          .setLngLat([label.lng, label.lat])
          .addTo(map);
        nextCities.push({ marker, el, lng: label.lng, lat: label.lat });
      }
    }

    seaMarkersRef.current = nextSea;
    cityMarkersRef.current = nextCities;
    updateLabelVisibilityAndCollisions(map);
  }, [geoLabels, mapMode, updateLabelVisibilityAndCollisions]);

  useEffect(() => {
    const map = mapRef.current;
    const win =
      typeof window !== "undefined" ? (window as unknown as { maplibregl?: MapLibreGlobal }) : null;
    const maplibregl = win?.maplibregl;
    if (!map || !maplibregl || mapMode !== "maplibre" || urbanLandmarks.length === 0) return;

    for (const rec of landmarkMarkersRef.current) rec.marker.remove();
    landmarkMarkersRef.current = [];

    const nextLandmarks: LandmarkMarkerRecord[] = [];
    for (const lm of urbanLandmarks) {
      const el = document.createElement("div");
      el.className = "chr-landmark-label";
      el.dataset.kind = lm.kind;
      el.dataset.visible = "false";
      el.setAttribute("aria-hidden", "true");
      const inner = document.createElement("span");
      inner.className = "chr-landmark-label__inner";
      inner.textContent = lm.name;
      el.appendChild(inner);
      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([lm.lng, lm.lat])
        .addTo(map);
      nextLandmarks.push({
        marker,
        el,
        lng: lm.lng,
        lat: lm.lat,
        kind: lm.kind,
        minZoom: lm.minZoom,
        halfWidthPx: Math.max(36, Math.round(lm.name.length * 3.8)),
      });
    }

    landmarkMarkersRef.current = nextLandmarks;
    updateLabelVisibilityAndCollisions(map);
  }, [urbanLandmarks, mapMode, updateLabelVisibilityAndCollisions]);

  // Đồng bộ tiểu họa 2D kiến trúc & danh thắng Việt Nam theo vùng nhìn (<= 60 phần tử DOM, 34 tỉnh + Hoàng Sa & Trường Sa)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMode !== "maplibre" || styleReadySeq === 0) return;
    mapArtStyleRef.current = mapArtStyle;
    themeRef.current = theme;
    mapLayersRef.current = mapLayers;
    updateLabelVisibilityAndCollisions(map);
  }, [
    mapArtStyle,
    theme,
    mapMode,
    styleReadySeq,
    mapLayers,
    updateLabelVisibilityAndCollisions,
  ]);

  useEffect(() => {
    if (!flyTarget) return;
    const map = mapRef.current;
    if (!map) return;
    if (flyTarget.overview) {
      setPinnedPreviewId(null);
      fitOverviewCamera(true);
      return;
    }

    const nextPitch = getDesiredPitch(flyTarget.zoom);
    const padding = getCurrentPadding();
    if (isReducedMotionActive()) {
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
        duration: CHRONICLE_FLY_DURATION_MS,
        easing: ltEaseOutQuart,
        essential: true,
      });
    }
  }, [flyTarget, fitOverviewCamera, getCurrentPadding, getDesiredPitch, isReducedMotionActive]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn({ duration: isReducedMotionActive() ? 0 : 240 });
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut({ duration: isReducedMotionActive() ? 0 : 240 });
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    setBearingDeg(0);
    if (isReducedMotionActive()) {
      map.jumpTo({ bearing: 0, pitch: getDesiredPitch(map.getZoom()) });
    } else if (typeof map.resetNorth === "function") {
      map.resetNorth({ duration: 320, easing: ltEaseOutQuart });
    } else {
      map.easeTo({ bearing: 0, duration: 320, easing: ltEaseOutQuart, essential: true });
    }
  };

  const gazetteerTargetCode =
    selectedProvinceCode !== "ALL"
      ? selectedProvinceCode
      : selectedStory?.province_code ?? "01";
  const gazetteerProvinceInfo = PROVINCE_BY_CODE.get(gazetteerTargetCode);
  const gazetteerBtnLabel =
    selectedProvinceCode !== "ALL" && gazetteerProvinceInfo
      ? `Xem Dư Địa Chí · ${gazetteerProvinceInfo.name}`
      : "Xem Dư Địa Chí 34 Tỉnh";

  const handlePreviewCardEnter = () => {
    previewCardHoveredRef.current = true;
    if (previewLeaveTimerRef.current !== null) {
      window.clearTimeout(previewLeaveTimerRef.current);
      previewLeaveTimerRef.current = null;
    }
  };

  const handlePreviewCardLeave = () => {
    previewCardHoveredRef.current = false;
    if (pinnedPreviewId) return;
    setMapHoveredId(null);
    onHoverStory(null);
  };

  const handleFocusTrailStop = useCallback(
    (stop: LanternTrailStop) => {
      const map = mapRef.current;
      const { story } = stop;
      if (map && mapMode === "maplibre" && Number.isFinite(story.lat) && Number.isFinite(story.lng)) {
        const targetZ = Math.max(map.getZoom(), 13.0);
        const pad = getCurrentPadding();
        const nextPitch = getDesiredPitch(targetZ);
        if (isReducedMotionActive()) {
          map.jumpTo({
            center: [story.lng, story.lat],
            zoom: targetZ,
            pitch: nextPitch,
            padding: pad,
          });
        } else {
          map.easeTo({
            center: [story.lng, story.lat],
            zoom: targetZ,
            pitch: nextPitch,
            padding: pad,
            duration: 600,
            easing: ltEaseOutQuart,
            essential: true,
          });
        }
      }
      onSelectStory(story);
      onOpenStoryReader(story);
    },
    [getCurrentPadding, getDesiredPitch, isReducedMotionActive, mapMode, onOpenStoryReader, onSelectStory],
  );

  const previewArtwork = useMemo(
    () => (previewStory ? resolveStoryArtwork(previewStory) : null),
    [previewStory],
  );

  const previewDistanceLabel = useMemo(() => {
    if (!previewStory) return "";
    const meters = haversineDistanceMeters(mapFocus, {
      lat: previewStory.lat,
      lng: previewStory.lng,
    });
    return formatDistanceLabel(meters);
  }, [mapFocus, previewStory]);

  const canhInfo = getVietnamCanhInfo();
  const fallbackPalette = useMemo(
    () => getAntiqueMapPalette(mapArtStyle, theme),
    [mapArtStyle, theme],
  );
  const fallbackVignettes = useMemo(
    () =>
      mapLayers.landmarks3d
        ? selectViewportVignettes(ANTIQUE_LANDMARK_VIGNETTES, {
            zoom: 5.5,
            maxCount: 20,
            minDxPx: 26,
            minDyPx: 22,
            includeSovereignty: mapLayers.sovereigntyLabels,
            project: (lng, lat) => projectVietnamSvg(lat, lng),
          })
        : [],
    [mapLayers.landmarks3d, mapLayers.sovereigntyLabels],
  );

  return (
    <section
      className={`chr-atlas-stage${isMobileLayout ? " is-mobile" : ""}${dockCollapsed ? " is-dock-collapsed" : ""}`}
      data-art-style={mapArtStyle}
      data-zoom-ge-6={zoomGe6 ? "true" : "false"}
      data-zoom-ge-8-4={zoomGe84 ? "true" : "false"}
      data-zoom-ge-11-4={zoomGe114 ? "true" : "false"}
      aria-label="Bản đồ Dư Địa Chí 34 tỉnh/thành Việt Nam"
      onPointerDown={() => {
        if (showFirstHint) dismissMapHint();
      }}
    >
      <div
        ref={containerRef}
        className={`chr-maplibre-host${mapMode === "fallback" ? " is-hidden" : ""}`}
      />

      <div
        className="chr-canh-tint"
        style={{ background: canhInfo.atmosphericTint }}
        aria-hidden="true"
      />

      <MapAtmosphereOverlay
        theme={theme}
        artStyle={mapArtStyle}
        paused={mapMode === "fallback"}
        reducedMotion={reducedMotion}
      />

      <div className="chr-antique-frame" aria-hidden="true" />

      {showFirstHint && !previewStory && !scanResult && (
        <div className="chr-map-hint" role="status" aria-live="polite">
          Chạm vào một địa danh bất kỳ để đọc thử
        </div>
      )}

      {/* Biển Báo Chủ Quyền (Desktop) / Thủy ấn 1 dòng gọn không che Hà Nội (Mobile) */}
      <section
        className={`chr-sovereignty-plaque${isMobileLayout ? " is-mobile" : ""}`}
        aria-label="Chủ quyền Biển Đảo Việt Nam"
      >
        <span className="chr-sovereignty-plaque__compass chr-t-micro" aria-hidden="true">
          Biển Đông
        </span>
        {SOVEREIGNTY_LABELS.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className="chr-sovereignty-plaque__btn chr-t-micro"
            aria-label={item.nameVi}
            onClick={() => {
              dismissMapHint();
              onSelectSovereignty(item.id, item.provinceCode, item.lat, item.lng);
            }}
          >
            {isMobileLayout
              ? idx === 0
                ? "Hoàng Sa ·"
                : "Trường Sa (Việt Nam)"
              : item.nameVi}
          </button>
        ))}
      </section>

      <div
        ref={tooltipElRef}
        className="chr-province-tooltip chr-glass-thin"
        data-visible="false"
        aria-hidden="true"
      >
        <strong ref={tooltipTitleRef} />
        <span ref={tooltipCountRef} className="chr-tabular" />
      </div>

      {/* Bản đồ SVG dự phòng cho SSR & môi trường không WebGL */}
      {mapMode !== "maplibre" && (
        <div className={`chr-svg-fallback${mapMode === "loading" ? " is-loading" : ""}`}>
          <div className="chr-svg-frame">
            <svg
              viewBox="0 0 420 560"
              className="chr-svg-vietnam"
              role="img"
              aria-label="Bản đồ Việt Nam 34 tỉnh/thành cùng Quần đảo Hoàng Sa và Quần đảo Trường Sa"
            >
              <g className="chr-svg-grid">
                {[80, 160, 240, 320].map((x) => (
                  <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={560} />
                ))}
                {[90, 180, 270, 360, 450].map((y) => (
                  <line key={`h-${y}`} x1={0} y1={y} x2={420} y2={y} />
                ))}
              </g>
              <path
                className="chr-svg-landmass"
                d="M115 24 L152 38 L175 70 L166 108 L152 130 L146 168 L172 204 L208 242 L236 286 L246 336 L236 382 L212 418 L184 446 L160 468 L138 492 L124 472 L134 442 L152 412 L166 378 L186 346 L192 308 L172 268 L138 226 L108 182 L94 138 L78 100 L66 64 L88 38 Z"
              />
              {fallbackVignettes.map((v) => {
                if (v.isSovereigntyBeacon) return null;
                const p = projectVietnamSvg(v.lat, v.lng);
                const drawing = getAntiqueLandmarkDrawing(v.id);
                const scale = 0.24;
                const tx = p.x - (drawing.width * scale) / 2;
                const ty = p.y - (drawing.height * scale) / 2;
                return (
                  <g
                    key={v.id}
                    className="chr-svg-vignette"
                    data-vignette-id={v.id}
                    transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale})`}
                  >
                    {renderFallbackVignettePrimitives(v, fallbackPalette, mapArtStyle, theme)}
                  </g>
                );
              })}
              {SOVEREIGNTY_LABELS.map((item) => {
                const p = projectVietnamSvg(item.lat, item.lng);
                return (
                  <g key={item.id} className="chr-svg-sovereignty">
                    <circle cx={p.x} cy={p.y} r={5} fill="currentColor" opacity={0.22} />
                    <circle cx={p.x} cy={p.y} r={2.2} fill="currentColor" />
                    <text x={p.x} y={p.y + 15} textAnchor="middle">
                      {item.nameVi}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {previewStory && previewArtwork && previewPlacement && (
        <article
          className={`chr-map-preview-card is-${previewPlacement.placement}`}
          data-cat={previewStory.category}
          style={{
            left: `${previewPlacement.left}px`,
            top: `${previewPlacement.top}px`,
            transformOrigin: `${previewPlacement.originX}px ${previewPlacement.placement === "above" ? "100%" : "0%"}`,
          }}
          aria-label={`Xem nhanh: ${previewStory.title}`}
          onMouseEnter={handlePreviewCardEnter}
          onMouseLeave={handlePreviewCardLeave}
        >
          {/* Khối 1: Địa điểm & thể loại */}
          <div className="chr-map-preview-card__top">
            <span className="chr-map-preview-card__meta">
              <span
                className="chr-cat-dot"
                style={{
                  backgroundColor:
                    theme === "day"
                      ? CATEGORY_META[previewStory.category].dayColor
                      : CATEGORY_META[previewStory.category].nightColor,
                }}
                aria-hidden="true"
              />
              <span>{previewStory.place_label}</span>
              <span aria-hidden="true">·</span>
              <span>{CHRONICLE_CANONICAL_CATEGORIES[previewStory.category]}</span>
              {previewDistanceLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="chr-tabular">{previewDistanceLabel}</span>
                </>
              )}
            </span>
            {pinnedPreviewId === previewStory.id && (
              <button
                type="button"
                className="chr-map-preview-card__close"
                aria-label="Đóng thẻ xem nhanh"
                onClick={(ev) => {
                  ev.stopPropagation();
                  setPinnedPreviewId(null);
                  setMapHoveredId(null);
                  onHoverStory(null);
                }}
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>

          {/* Khối 2: Tiêu đề + tác giả */}
          <div className="chr-map-preview-card__heading">
            <h3 className="chr-map-preview-card__title">{previewStory.title}</h3>
            <p className="chr-map-preview-card__author">
              {previewStory.author.is_deleted
                ? "Người kể ẩn danh"
                : previewStory.author.display_name.trim() || "Lữ Khách Đất Việt"}
              {" · "}
              {previewStory.province_name}
            </p>
          </div>

          {/* Khối 3: 3–4 dòng đọc thử 20% */}
          <p className="chr-map-preview-card__hook">{previewStory.hook_preview_content}</p>

          {/* Khối 4: Thanh hành động đáy */}
          <div className="chr-map-preview-card__foot">
            <button
              type="button"
              className="chr-map-preview-card__cta"
              onClick={(ev) => {
                ev.stopPropagation();
                onOpenStoryReader(previewStory);
              }}
            >
              {previewStory.viewer.unlock_state !== "LOCKED"
                ? "Đọc tiếp"
                : previewDistanceLabel && previewDistanceLabel.endsWith(" m")
                  ? "Mở miễn phí tại đây"
                  : `Mở bằng ${BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa`}
            </button>
            <button
              type="button"
              className="chr-map-preview-card__secondary"
              onClick={(ev) => {
                ev.stopPropagation();
                if (onOpenRadio) {
                  onOpenRadio();
                } else {
                  onOpenStoryReader(previewStory);
                }
              }}
            >
              <HeadphonesIcon size={13} />
              <span>Nghe thử</span>
            </button>
          </div>
        </article>
      )}

      {scanResult && (
        <section className="chr-scan-popover chr-glass" aria-label="Kết quả quét quanh đây">
          <div className="chr-scan-popover__head">
            <div>
              <span className="chr-t-micro chr-scan-popover__kicker">Thực địa miễn phí</span>
              <h3 className="chr-t-card chr-scan-popover__title">
                {scanAnchorLabel ? `Quanh ${scanAnchorLabel}` : mapFocus.label}
              </h3>
              <p className="chr-scan-popover__sub">
                Còn <strong className="chr-tabular">{scanResult.remaining_today}</strong> lượt bỏ túi hôm nay
              </p>
            </div>
            <button
              type="button"
              className="chr-scan-popover__close"
              onClick={onDismissScanResult}
              aria-label="Đóng bảng quét quanh đây"
            >
              <CloseIcon size={15} />
            </button>
          </div>

          {scanResult.stories.length === 0 ? (
            <p className="chr-scan-popover__empty">
              Vùng đất này đang giữ kín bí mật của riêng mình. Hãy chọn một đốm đèn trên bản đồ hoặc
              trở thành người kể đầu tiên tại đây.
            </p>
          ) : (
            <ul className="chr-scan-popover__list">
              {scanResult.stories.slice(0, 6).map((item) => {
                const matched = storyById.get(item.id);
                const art = resolveStoryArtwork(
                  matched ?? {
                    title: item.title,
                    place_label: item.place_label,
                    category: item.category,
                  },
                );
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="chr-scan-popover__item"
                      onClick={() => onSelectNearbyStoryId(item.id)}
                    >
                      <span className="chr-scan-popover__seal" aria-hidden="true">
                        <RegionalSealGlyph
                          provinceCode={matched?.province_code ?? "01"}
                          size={20}
                        />
                        <span className="chr-t-micro">{art.monogram}</span>
                      </span>
                      <span className="chr-scan-popover__item-copy">
                        <span className="chr-scan-popover__item-title">{item.title}</span>
                        <span className="chr-scan-popover__item-meta chr-tabular">
                          Cách {formatDistanceLabel(item.distance_m)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {scanResult.pioneer_cell_open && (
            <p className="chr-scan-popover__pioneer">
              <CheckSealIcon size={14} />
              <span>Vùng đất mới chưa có chuyện — kể đầu tiên để nhận thưởng Đốm Lửa.</span>
            </p>
          )}
        </section>
      )}

      <LanternTrailBar
        trails={trails}
        activeTrail={activeTrail}
        selectedStoryId={selectedStory?.id ?? null}
        isMobileLayout={isMobileLayout}
        onSelectTrail={onSelectTrail}
        onFocusStop={handleFocusTrailStop}
        onInspectArtifact={onInspectArtifact}
      />

      {layerMenuOpen && (
        <section
          className={`chr-layer-switcher${isMobileLayout ? " is-mobile" : ""}`}
          aria-label="Lớp bản đồ và Cài đặt"
        >
          <div className="chr-layer-switcher__head">
            <span className="chr-t-micro">Lớp bản đồ &amp; Cài đặt</span>
            <button
              type="button"
              className="chr-layer-switcher__close"
              onClick={() => setLayerMenuOpen(false)}
              aria-label="Đóng bảng lớp bản đồ và cài đặt"
            >
              <CloseIcon size={13} />
            </button>
          </div>

          {onToggleTheme && (
            <div className="chr-layer-switcher__group">
              <span className="chr-layer-switcher__sublabel chr-t-micro">Giao diện</span>
              <button
                type="button"
                className="chr-layer-switcher__item chr-t-micro"
                onClick={onToggleTheme}
              >
                <span className="chr-layer-switcher__inline">
                  {theme === "day" ? <SunIcon size={13} /> : <MoonIcon size={13} />}
                  <span>{theme === "day" ? "Giấy Dó (Sáng)" : "Đêm Phố Cổ (Tối)"}</span>
                </span>
                <span className="chr-layer-switcher__state">Đổi</span>
              </button>
            </div>
          )}

          {onChangeMapArtStyle && (
            <div className="chr-layer-switcher__group">
              <span className="chr-layer-switcher__sublabel chr-t-micro">Phong cách bản đồ cổ</span>
              <div className="chr-layer-switcher__style-row">
                {ANTIQUE_MAP_ART_STYLES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="chr-layer-switcher__style-btn chr-t-micro"
                    aria-pressed={mapArtStyle === opt.id}
                    onClick={() => onChangeMapArtStyle(opt.id)}
                  >
                    {opt.shortLabelVi}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="chr-layer-switcher__group">
            <span className="chr-layer-switcher__sublabel chr-t-micro">Các lớp bản đồ</span>
            <div className="chr-layer-switcher__list">
              {MAP_LAYER_ITEMS.map((item) => {
                const active = mapLayers[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    className="chr-layer-switcher__item chr-t-micro"
                    aria-pressed={active}
                    onClick={() =>
                      updateMapLayers({
                        ...mapLayers,
                        [item.key]: !active,
                      })
                    }
                  >
                    <span>{item.label}</span>
                    <span className="chr-layer-switcher__state">{active ? "Bật" : "Tắt"}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="chr-layer-switcher__item chr-t-micro"
                aria-pressed={lightPoolsEnabled}
                onClick={onToggleLightPools}
              >
                <span>Thắp đèn dần</span>
                <span className="chr-layer-switcher__state">{lightPoolsEnabled ? "Bật" : "Tắt"}</span>
              </button>
            </div>
          </div>

          <div className="chr-layer-switcher__group">
            <button
              type="button"
              className="chr-layer-switcher__item chr-t-micro"
              onClick={() => {
                onResetOverview();
                setLayerMenuOpen(false);
              }}
            >
              <span className="chr-layer-switcher__inline">
                <OverviewVietnamIcon size={13} />
                <span>Toàn cảnh Việt Nam</span>
              </span>
            </button>

            {onOpenRadio && (
              <button
                type="button"
                className="chr-layer-switcher__item chr-t-micro"
                onClick={() => {
                  setLayerMenuOpen(false);
                  onOpenRadio();
                }}
              >
                <span className="chr-layer-switcher__inline">
                  <HeadphonesIcon size={13} />
                  <span>Mở Đài Nghe Kể</span>
                </span>
              </button>
            )}

            {onOpenGazetteer && (
              <button
                type="button"
                className="chr-layer-switcher__item chr-t-micro"
                onClick={() => {
                  setLayerMenuOpen(false);
                  onOpenGazetteer(gazetteerTargetCode);
                }}
              >
                <span>{gazetteerBtnLabel}</span>
              </button>
            )}

            {onOpenOracle && (
              <button
                type="button"
                className="chr-layer-switcher__item chr-t-micro"
                onClick={() => {
                  setLayerMenuOpen(false);
                  onOpenOracle();
                }}
              >
                <span>Mở Quẻ Đêm</span>
              </button>
            )}
          </div>
        </section>
      )}

      <fieldset className="chr-map-controls" aria-label="Điều khiển bản đồ">
        <button
          type="button"
          className={`chr-map-ctrl-btn${mapFocus.source === "gps" ? " is-gps-active" : ""}${scanning ? " is-busy" : ""}`}
          onClick={() => {
            if (mapFocus.source === "gps" && selectedProvinceCode === "ALL") {
              onResetOverview();
            } else {
              onRequestSoftGps();
            }
          }}
          aria-label="Định vị của tôi hoặc xem toàn cảnh Việt Nam"
          title="Định vị của tôi / Toàn cảnh VN"
        >
          <MyLocationTargetIcon size={18} />
        </button>
        <button
          type="button"
          className="chr-map-ctrl-btn"
          aria-pressed={layerMenuOpen}
          onClick={() => setLayerMenuOpen((prev) => !prev)}
          aria-label="Lớp bản đồ và Cài đặt"
          title="Lớp bản đồ & Cài đặt"
        >
          <LayersGlyph size={17} />
        </button>
      </fieldset>
    </section>
  );
}
