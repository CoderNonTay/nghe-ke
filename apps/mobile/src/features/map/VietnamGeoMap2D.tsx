import {
  ANTIQUE_LANDMARK_VIGNETTES,
  type AntiqueMapArtStyle,
  BUSINESS_RULES,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  DEFAULT_MAP_LAYER_VISIBILITY,
  type FogLightingState,
  getAntiqueMapPalette,
  type LanternTrail,
  type MapLayerVisibility,
  selectViewportVignettes,
  type StoryCategory,
  type VietnamCanhInfo,
} from "@nghe-ke/shared";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import {
  Circle,
  Defs,
  Ellipse,
  G,
  Path,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
  Svg,
} from "react-native-svg";
import { TactilePressable } from "../../components/TactilePressable";
import { MAP_TRUE_3D_PITCH_DEG } from "../../three/three-bridge";
import {
  CARTOGRAPHY_PALETTE,
  CATEGORY_ACCENTS,
  ELEVATION,
  HAIRLINE_WIDTH,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import {
  MAP_3D_PITCH_DEG,
  MAP_FLAT_PITCH_DEG,
  SPRING_CONFIGS,
  useReducedMotion,
} from "../../theme/motion";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import type { GpsFix } from "../location/useLocationPermission";
import {
  AntiqueCompassRoseGlyph,
  AntiqueStoryPinGlyph,
  AntiqueUserBeaconGlyph,
  AntiqueVignetteGlyph,
} from "./AntiqueVignetteGlyph";
import rawAntiqueUrbanCores from "./cartography/antique-urban-cores.json";
import {
  CARTOGRAPHY_CANVAS_SIZE,
  computeMapViewportTransform,
  GEOGRAPHY_FEATURES,
  lngLatToCanvas,
  NEIGHBOR_PATHS,
  PROVINCE_CARTOGRAPHY,
  type ProvinceCartographyFeature,
  SOVEREIGNTY_ANCHORS,
  type SovereigntyAnchor,
} from "./cartography/vietnam-cartography";
import { buildCirclePolygon, UNLOCK_CIRCLE_FILL_OPACITY } from "./circle-polygon";
import type {
  MapCellCluster,
  MapClustersResponse,
  MapPin,
  MapProvinceCluster,
  MapViewportBbox,
} from "./useMapFilters";
import {
  clampCenterToVietnam,
  computeViewportBboxFromCamera,
  type MapCameraState,
} from "./useMapViewport";

interface AntiqueProvinceUrbanPack {
  readonly code: string;
  readonly bbox: readonly [number, number, number, number];
  readonly macroBuildingsD: string;
  readonly waterD: string;
  readonly parkD: string;
  readonly roadMajorD: string;
  readonly roadHistoricD: string;
  readonly buildingsD: string;
  readonly buildingCount: number;
}

interface AntiqueUrbanCoresData {
  readonly version: number;
  readonly provinceCount: number;
  readonly totalMacroBuildings: number;
  readonly totalDetailBuildings: number;
  readonly mountainD: string;
  readonly nationalRoadsD: string;
  readonly provincePacks: readonly AntiqueProvinceUrbanPack[];
}

const ANTIQUE_URBAN_CORES = rawAntiqueUrbanCores as unknown as AntiqueUrbanCoresData;

interface CanvasViewBoxBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

function bboxIntersectsView(
  bbox: readonly [number, number, number, number],
  view: CanvasViewBoxBounds,
): boolean {
  return (
    bbox[2] >= view.minX &&
    bbox[0] <= view.maxX &&
    bbox[3] >= view.minY &&
    bbox[1] <= view.maxY
  );
}

export { MAP_TRUE_3D_PITCH_DEG };
export const MAP_2D_MIN_ZOOM = 4.6;
export const MAP_2D_MAX_ZOOM = 16;
export const MAP_STAGE_PERSPECTIVE = 1050;
export const MAP_STAGE_3D_SCALE = 1.06;

export type MapPitchMode = "3d" | "flat";

export function clamp2DMapZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 5.2;
  return Math.max(MAP_2D_MIN_ZOOM, Math.min(MAP_2D_MAX_ZOOM, zoom));
}

export function resolveEffectivePitchDeg(
  pitchMode: MapPitchMode,
  reduceMotion: boolean,
): number {
  if (reduceMotion || pitchMode === "flat") return MAP_FLAT_PITCH_DEG;
  return MAP_3D_PITCH_DEG;
}

export function resolveEffectiveTrue3DPitchDeg(
  pitchMode: MapPitchMode,
  reduceMotion: boolean,
): number {
  if (reduceMotion || pitchMode === "flat") return MAP_FLAT_PITCH_DEG;
  return MAP_TRUE_3D_PITCH_DEG;
}

/**
 * Chiếu điểm màn hình phẳng `(x, y)` qua phép nghiêng 2.5D/3D quanh tâm khung hình
 * để các ghim đứng thẳng, nhãn chủ quyền và điểm GPS khớp khít địa hình khi bật `pitchMode="3d"`.
 */
export function projectStagePoint(params: {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly pitchDeg: number;
  readonly perspective?: number;
  readonly scale?: number;
}): { readonly x: number; readonly y: number } {
  const {
    x,
    y,
    width,
    height,
    pitchDeg,
    perspective = MAP_STAGE_PERSPECTIVE,
    scale = pitchDeg > 0 ? MAP_STAGE_3D_SCALE : 1,
  } = params;
  if (!Number.isFinite(pitchDeg) || Math.abs(pitchDeg) < 0.01) {
    return { x, y };
  }
  const cx = width / 2;
  const cy = height / 2;
  const dx = (x - cx) * scale;
  const dy = (y - cy) * scale;
  const rad = (pitchDeg * Math.PI) / 180;
  const yRot = dy * Math.cos(rad);
  const zRot = dy * Math.sin(rad);
  const denom = Math.max(120, perspective - zRot);
  const factor = perspective / denom;
  return {
    x: cx + dx * factor,
    y: cy + yRot * factor,
  };
}

export interface VietnamGeoMap2DProps {
  readonly styleMode: "night" | "day";
  readonly artStyle?: AntiqueMapArtStyle;
  readonly pitchMode?: MapPitchMode;
  readonly camera: MapCameraState;
  readonly mapLayers?: MapLayerVisibility;
  readonly bearingDeg?: number;
  readonly paused?: boolean;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly topSafeInset?: number;
  readonly bottomSafeInset?: number;
  readonly data: MapClustersResponse | null;
  readonly visiblePins: readonly MapPin[];
  readonly selectedPinId?: string | null;
  readonly selectedProvinceCode?: string | null;
  readonly userFix?: GpsFix | null;
  readonly isMockGps?: boolean;
  readonly fogState?: FogLightingState | null;
  readonly activeTrail?: LanternTrail | null;
  readonly canhInfo?: VietnamCanhInfo | null;
  readonly onRegionDidChange: (
    bbox: MapViewportBbox,
    zoom: number,
    center?: readonly [number, number],
  ) => void;
  readonly onBearingChange?: (bearingDeg: number) => void;
  readonly onSelectProvince?: (province: ProvinceCartographyFeature) => void;
  readonly onSelectProvinceCluster: (cluster: MapProvinceCluster) => void;
  readonly onSelectCellCluster: (cluster: MapCellCluster) => void;
  readonly onSelectPin: (pin: MapPin) => void;
  readonly onFlyToIsland: (anchor: SovereigntyAnchor) => void;
  readonly onMapInteract?: () => void;
}

interface StaticCartographyLayerProps {
  readonly styleMode: "night" | "day";
  readonly artStyle: AntiqueMapArtStyle;
  readonly invScale: number;
  readonly showGraticules: boolean;
  readonly showRivers: boolean;
  readonly is3dRelief: boolean;
  readonly selectedProvinceCode: string | null;
  readonly fieldStampedProvinces: ReadonlySet<string>;
  readonly remoteIlluminatedProvinces: ReadonlySet<string>;
  readonly onSelectProvince?: (province: ProvinceCartographyFeature) => void;
}

/**
 * Lớp SVG nền tĩnh đã tiền biên dịch toàn bộ chuỗi `<Path d="...">` trong không gian `[0..1000]`.
 * Thích ứng tự động theo 3 phong cách Bản đồ 2D Cổ (`Khắc Gỗ Cổ`, `Thủy Mặc Âm U`, `Bích Họa Pha Hợp`)
 * và Vùng Sương Mù Dư Địa Chí cho 34 tỉnh/thành + 2 quần đảo Hoàng Sa & Trường Sa.
 */
const StaticVietnamCartographyLayer = React.memo(function StaticVietnamCartographyLayer({
  styleMode,
  artStyle,
  invScale,
  showGraticules,
  showRivers,
  is3dRelief,
  selectedProvinceCode,
  fieldStampedProvinces,
  remoteIlluminatedProvinces,
  onSelectProvince,
}: StaticCartographyLayerProps) {
  const cartography = CARTOGRAPHY_PALETTE[styleMode];
  const antique = getAntiqueMapPalette(artStyle, styleMode);
  const activeProvinceFill =
    styleMode === "night" ? "rgba(217, 147, 59, 0.2)" : "rgba(168, 52, 41, 0.12)";
  const slabOffsetX = (is3dRelief ? 3.2 : 1.5) * invScale;
  const slabOffsetY = (is3dRelief ? 5.6 : 2.3) * invScale;
  const coastStroke = styleMode === "night" ? "#6B5E52" : antique.stroke;

  return (
    <>
      {showGraticules
        ? GEOGRAPHY_FEATURES.graticules.map((line) => (
            <Path
              d={line.d}
              fill="none"
              key={`${line.axis}-${line.degree}`}
              stroke={antique.inkMuted}
              strokeOpacity={artStyle === "woodblock" ? 0.3 : 0.16}
              strokeWidth={0.7 * invScale}
            />
          ))
        : null}

      {NEIGHBOR_PATHS.map((neighbor) => (
        <Path
          d={neighbor.d}
          fill={antique.neighbor}
          key={neighbor.iso}
          stroke={antique.roadLine}
          strokeLinejoin="round"
          strokeOpacity={0.45}
          strokeWidth={0.8 * invScale}
        />
      ))}

      {/* Lớp bóng đổ lục địa khắc gỗ dưới 34 tỉnh & vòng quần đảo */}
      <G transform={`translate(${slabOffsetX.toFixed(2)}, ${slabOffsetY.toFixed(2)})`}>
        {PROVINCE_CARTOGRAPHY.map((province) => (
          <Path
            d={province.d}
            fill={styleMode === "night" ? "#0F0C0A" : "#1F4742"}
            fillOpacity={0.38}
            key={`slab-${province.code}`}
            stroke={styleMode === "night" ? "#0F0C0A" : "#1F4742"}
            strokeLinejoin="round"
            strokeOpacity={0.38}
            strokeWidth={1.1 * invScale}
          />
        ))}
        {GEOGRAPHY_FEATURES.archipelagoRings.map((ring) => (
          <Path
            d={ring.d}
            fill="none"
            key={`slab-ring-${ring.id}`}
            stroke={styleMode === "night" ? "#0F0C0A" : "#1F4742"}
            strokeOpacity={0.28}
            strokeWidth={1.5 * invScale}
          />
        ))}
      </G>

      {PROVINCE_CARTOGRAPHY.map((province) => {
        const isSelected = selectedProvinceCode === province.code;
        const isFieldStamped = fieldStampedProvinces.has(province.code);
        const isRemoteIlluminated = remoteIlluminatedProvinces.has(province.code);

        const fill = isSelected
          ? activeProvinceFill
          : isFieldStamped
            ? cartography.fogFieldFill
            : isRemoteIlluminated
              ? cartography.fogRemoteFill
              : antique.land;

        const stroke = isSelected
          ? antique.fillAccent
          : isFieldStamped
            ? antique.fillWater
            : coastStroke;

        return (
          <Path
            d={province.d}
            fill={fill}
            key={province.code}
            onPress={onSelectProvince ? () => onSelectProvince(province) : undefined}
            stroke={stroke}
            strokeLinejoin="round"
            strokeOpacity={isSelected ? 0.95 : artStyle === "woodblock" ? 0.62 : 0.44}
            strokeWidth={(isSelected ? 1.6 : isFieldStamped ? 1.15 : 0.85) * invScale}
          />
        );
      })}

      {showRivers
        ? GEOGRAPHY_FEATURES.rivers.map((river) => (
            <Path
              d={river.d}
              fill="none"
              key={river.name}
              stroke={antique.fillWater}
              strokeLinecap="round"
              strokeOpacity={styleMode === "night" ? 0.72 : 0.56}
              strokeWidth={1.25 * invScale}
            />
          ))
        : null}

      {GEOGRAPHY_FEATURES.archipelagoRings.map((ring) => (
        <Path
          d={ring.d}
          fill="none"
          key={ring.id}
          stroke={antique.ember}
          strokeDasharray={`${4 * invScale},${3 * invScale}`}
          strokeOpacity={0.78}
          strokeWidth={1.15 * invScale}
        />
      ))}

      {GEOGRAPHY_FEATURES.sovereigntyIslands.map((island) => (
        <Circle
          cx={island.cx}
          cy={island.cy}
          fill={antique.fillAccent}
          key={`${island.group}-${island.name}`}
          r={2.5 * invScale}
          stroke={antique.paper}
          strokeWidth={0.8 * invScale}
        />
      ))}
    </>
  );
});

/**
 * Lớp kiến trúc đô thị, nhà phố, đường xá & địa hình núi cổ phủ kín 34/34 tỉnh/thành Việt Nam (`TD-61`):
 * - Toàn cảnh (`zoom >= 4.6`): dãy núi khắc gỗ, đường thiên lý nối 34 tỉnh và cụm nhà kiến trúc phủ đều đất liền.
 * - Cận cảnh (`zoom >= 7.2`): cắt khung nhìn theo `bbox` từng tỉnh, vẽ hồ/công viên/đường OSM thật và
 *   hơn 6.800 khối nhà kiến trúc phủ vân gạch chéo 45° / mực chì mà chỉ dùng vài chục nút `<Path>` giữ 60fps.
 */
const StaticAntiqueUrbanLayer = React.memo(function StaticAntiqueUrbanLayer({
  artStyle,
  styleMode,
  invScale,
  zoom,
  viewBounds,
  showReliefFabric,
}: {
  readonly artStyle: AntiqueMapArtStyle;
  readonly styleMode: "night" | "day";
  readonly invScale: number;
  readonly zoom: number;
  readonly viewBounds: CanvasViewBoxBounds;
  readonly showReliefFabric: boolean;
}) {
  const antique = getAntiqueMapPalette(artStyle, styleMode);
  const showMountains = showReliefFabric && zoom <= 11.4;
  const showNationalRoads = zoom <= 12.2;
  const showMacroBuildings = showReliefFabric && zoom <= 10.6;
  const showDetailUrban = zoom >= 7.2;
  const showHistoricRoads = zoom >= 9.6;
  const showDetailBuildings = showReliefFabric && zoom >= 7.6;

  const visiblePacks = useMemo(
    () =>
      ANTIQUE_URBAN_CORES.provincePacks.filter((pack) =>
        bboxIntersectsView(pack.bbox, viewBounds),
      ),
    [viewBounds],
  );

  return (
    <G>
      {/* Phác họa dãy núi Hoàng Liên Sơn, Đông Bắc, Trường Sơn, Tây Nguyên */}
      {showMountains && ANTIQUE_URBAN_CORES.mountainD.length > 0 ? (
        <Path
          d={ANTIQUE_URBAN_CORES.mountainD}
          fill="none"
          stroke={antique.inkMuted}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={artStyle === "woodblock" ? 0.52 : artStyle === "inkwash" ? 0.44 : 0.46}
          strokeWidth={1.05 * invScale}
        />
      ) : null}

      {/* Mạng lưới đường thiên lý cổ nối 34 tỉnh/thành */}
      {showNationalRoads && ANTIQUE_URBAN_CORES.nationalRoadsD.length > 0 ? (
        <Path
          d={ANTIQUE_URBAN_CORES.nationalRoadsD}
          fill="none"
          stroke={antique.roadLine}
          strokeDasharray={artStyle === "woodblock" ? `${3.5 * invScale},${2.2 * invScale}` : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={artStyle === "inkwash" ? 0.36 : 0.56}
          strokeWidth={1.15 * invScale}
        />
      ) : null}

      {/* Khối kiến trúc & cụm thị trấn phủ đều 34/34 tỉnh/thành ngay từ góc nhìn toàn cảnh */}
      {showMacroBuildings
        ? visiblePacks.map((pack) =>
            pack.macroBuildingsD.length > 0 ? (
              <Path
                d={pack.macroBuildingsD}
                fill="url(#nk-hatch-bldg)"
                fillOpacity={zoom >= 9.2 ? 0.42 : artStyle === "inkwash" ? 0.72 : 0.88}
                key={`macro-${pack.code}`}
                stroke={antique.buildingInk}
                strokeOpacity={zoom >= 9.2 ? 0.35 : artStyle === "inkwash" ? 0.46 : 0.72}
                strokeWidth={(artStyle === "woodblock" ? 0.75 : 0.6) * invScale}
              />
            ) : null,
          )
        : null}

      {/* Lớp đô thị chi tiết cắt khung nhìn theo tỉnh (hồ, công viên, phố cổ, đại lộ & khối nhà) */}
      {showDetailUrban
        ? visiblePacks.map((pack) => (
            <G key={`urban-${pack.code}`}>
              {pack.parkD.length > 0 ? (
                <Path
                  d={pack.parkD}
                  fill={antique.parkFill}
                  fillOpacity={artStyle === "inkwash" ? 0.72 : 0.88}
                  stroke={antique.fillMoss}
                  strokeOpacity={0.55}
                  strokeWidth={0.7 * invScale}
                />
              ) : null}

              {pack.waterD.length > 0 ? (
                <Path
                  d={pack.waterD}
                  fill={antique.fillWater}
                  stroke={styleMode === "night" ? "#8CBAB2" : antique.stroke}
                  strokeOpacity={0.72}
                  strokeWidth={1.15 * invScale}
                />
              ) : null}

              {showHistoricRoads && pack.roadHistoricD.length > 0 ? (
                <Path
                  d={pack.roadHistoricD}
                  fill="none"
                  stroke={antique.roadLine}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={artStyle === "inkwash" ? 0.42 : 0.65}
                  strokeWidth={1.35 * invScale}
                />
              ) : null}

              {pack.roadMajorD.length > 0 ? (
                <G>
                  <Path
                    d={pack.roadMajorD}
                    fill="none"
                    stroke={antique.stroke}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={artStyle === "inkwash" ? 0.45 : 0.66}
                    strokeWidth={2.7 * invScale}
                  />
                  <Path
                    d={pack.roadMajorD}
                    fill="none"
                    stroke={antique.roadMajor}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.65 * invScale}
                  />
                </G>
              ) : null}

              {showDetailBuildings && pack.buildingsD.length > 0 ? (
                <Path
                  d={pack.buildingsD}
                  fill="url(#nk-hatch-bldg)"
                  fillOpacity={artStyle === "inkwash" ? 0.84 : 0.95}
                  stroke={antique.buildingInk}
                  strokeOpacity={artStyle === "inkwash" ? 0.5 : 0.76}
                  strokeWidth={(artStyle === "woodblock" ? 0.8 : 0.62) * invScale}
                />
              ) : null}
            </G>
          ))
        : null}
    </G>
  );
});

function circlePolygonToCanvasPath(lat: number, lng: number, radiusM: number): string {
  const polygon = buildCirclePolygon({ lat, lng }, radiusM, 64);
  const ring = polygon.coordinates[0];
  if (ring.length === 0) return "";
  const parts: string[] = [];
  for (let i = 0; i < ring.length; i += 1) {
    const point = ring[i];
    if (!point) continue;
    const canvasPt = lngLatToCanvas(point[0], point[1]);
    const cmd = i === 0 ? "M" : "L";
    parts.push(`${cmd}${canvasPt.x.toFixed(2)} ${canvasPt.y.toFixed(2)}`);
  }
  return `${parts.join("")}Z`;
}

function getCategoryPinCode(category: StoryCategory): string {
  switch (category) {
    case "CULTURE_HISTORY":
      return "Sử";
    case "STREET_LIFE":
      return "Phố";
    case "LEGEND_MYSTERY":
      return "Ẩn";
  }
}

interface UnlockCircleSvgEntry {
  readonly id: string;
  readonly category: StoryCategory;
  readonly isFuzzy: boolean;
  readonly isSelected: boolean;
  readonly unlockPathD: string;
  readonly safetyRingPathD: string | null;
}

/**
 * Sân khấu Bản đồ 2D Cổ / Bích Họa (`TD-60`) bằng SVG Web Mercator thuần native (`react-native-svg`):
 * - Hỗ trợ đổi tức thì 3 phong cách từ Cài đặt: Khắc Gỗ Cổ (`woodblock`), Thủy Mặc Âm U (`inkwash`), Bích Họa Pha Hợp (`hybrid`).
 * - Hiển thị 34 tỉnh/thành, 6 lõi đô thị cổ + 360 khối kiến trúc Hoàn Kiếm, 12 tiểu họa địa danh vẽ tay, sương mực âm u & hoa gió la bàn cổ.
 * - Luôn giữ 2 nhãn chủ quyền `Quần đảo Hoàng Sa (Việt Nam)` và `Quần đảo Trường Sa (Việt Nam)` thẳng đứng & rõ nét.
 */
export function VietnamGeoMap2D({
  styleMode,
  artStyle = DEFAULT_ANTIQUE_MAP_ART_STYLE,
  pitchMode = "flat",
  camera,
  mapLayers = DEFAULT_MAP_LAYER_VISIBILITY,
  canvasWidth,
  canvasHeight,
  topSafeInset = 112,
  bottomSafeInset = 108,
  data,
  visiblePins,
  selectedPinId = null,
  selectedProvinceCode = null,
  userFix = null,
  isMockGps = false,
  fogState = null,
  activeTrail = null,
  canhInfo = null,
  onRegionDidChange,
  onSelectProvince,
  onSelectProvinceCluster,
  onSelectCellCluster,
  onSelectPin,
  onFlyToIsland,
  onMapInteract,
}: VietnamGeoMap2DProps) {
  const reduceMotion = useReducedMotion();
  const effectivePitchDeg = resolveEffectivePitchDeg(pitchMode, reduceMotion);
  const is3dRelief = effectivePitchDeg > 0 && mapLayers.terrain3d;

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = SURFACE_LAYERS[styleMode];
  const cartography = CARTOGRAPHY_PALETTE[styleMode];
  const antiquePalette = getAntiqueMapPalette(artStyle, styleMode);
  const categoryAccents = CATEGORY_ACCENTS[styleMode];

  const [localCamera, setLocalCamera] = useState<MapCameraState>(() => ({
    center: clampCenterToVietnam(camera.center[0], camera.center[1]),
    zoom: clamp2DMapZoom(camera.zoom),
  }));
  const localCameraRef = useRef<MapCameraState>(localCamera);
  localCameraRef.current = localCamera;

  const isGesturingRef = useRef(false);
  const startCameraRef = useRef<MapCameraState>(localCamera);
  const panOriginOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startCenter: readonly [number, number];
    startMidPageX: number;
    startMidPageY: number;
  } | null>(null);

  const dimsRef = useRef({ width: canvasWidth, height: canvasHeight });
  dimsRef.current = { width: canvasWidth, height: canvasHeight };

  const onRegionDidChangeRef = useRef(onRegionDidChange);
  onRegionDidChangeRef.current = onRegionDidChange;

  const onMapInteractRef = useRef(onMapInteract);
  onMapInteractRef.current = onMapInteract;

  useEffect(() => {
    if (!isGesturingRef.current) {
      const next: MapCameraState = {
        center: clampCenterToVietnam(camera.center[0], camera.center[1]),
        zoom: clamp2DMapZoom(camera.zoom),
      };
      localCameraRef.current = next;
      setLocalCamera(next);
    }
  }, [camera.center, camera.zoom]);

  const hasAnimatedValue = typeof Animated?.Value === "function";
  const hasAnimatedLoop = hasAnimatedValue && typeof Animated?.loop === "function";
  const pulseAnim = useRef(hasAnimatedLoop ? new Animated.Value(0) : null);
  const pitchAnim = useRef(hasAnimatedValue ? new Animated.Value(effectivePitchDeg) : null);
  const stageScaleAnim = useRef(
    hasAnimatedValue ? new Animated.Value(is3dRelief ? MAP_STAGE_3D_SCALE : 1) : null,
  );

  useEffect(() => {
    if (!hasAnimatedValue || !pitchAnim.current || !stageScaleAnim.current) return;
    const targetScale = is3dRelief ? MAP_STAGE_3D_SCALE : 1;
    if (reduceMotion) {
      pitchAnim.current.setValue(effectivePitchDeg);
      stageScaleAnim.current.setValue(targetScale);
      return;
    }
    Animated.parallel([
      Animated.spring(pitchAnim.current, {
        toValue: effectivePitchDeg,
        ...SPRING_CONFIGS.cardTilt,
        useNativeDriver: true,
      }),
      Animated.spring(stageScaleAnim.current, {
        toValue: targetScale,
        ...SPRING_CONFIGS.cardTilt,
        useNativeDriver: true,
      }),
    ]).start();
  }, [effectivePitchDeg, hasAnimatedValue, is3dRelief, reduceMotion]);

  const panResponder = useMemo(() => {
    if (typeof PanResponder?.create !== "function") {
      return { panHandlers: {} };
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: () => {
        onMapInteractRef.current?.();
        return false;
      },
      onMoveShouldSetPanResponder: (evt, gesture) => {
        const touchCount = evt?.nativeEvent?.touches?.length ?? 1;
        return touchCount >= 2 || Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5;
      },
      onPanResponderGrant: () => {
        onMapInteractRef.current?.();
        isGesturingRef.current = true;
        startCameraRef.current = localCameraRef.current;
        panOriginOffsetRef.current = { dx: 0, dy: 0 };
        pinchRef.current = null;
      },
      onPanResponderMove: (evt, gesture) => {
        const { width, height } = dimsRef.current;
        const safeW = width > 0 ? width : 390;
        const safeH = height > 0 ? height : 844;
        const touches = evt?.nativeEvent?.touches ?? [];

        if (touches.length >= 2) {
          const t1 = touches[0];
          const t2 = touches[1];
          if (!t1 || !t2) return;
          const dist = Math.max(10, Math.hypot(t1.pageX - t2.pageX, t1.pageY - t2.pageY));
          const midX = (t1.pageX + t2.pageX) / 2;
          const midY = (t1.pageY + t2.pageY) / 2;

          if (pinchRef.current === null) {
            pinchRef.current = {
              startDist: dist,
              startZoom: localCameraRef.current.zoom,
              startCenter: localCameraRef.current.center,
              startMidPageX: midX,
              startMidPageY: midY,
            };
            return;
          }

          const pinch = pinchRef.current;
          const zoomDelta = Math.log2(dist / pinch.startDist);
          const nextZoom = clamp2DMapZoom(pinch.startZoom + zoomDelta);
          const panX = midX - pinch.startMidPageX;
          const panY = midY - pinch.startMidPageY;

          const startTransform = computeMapViewportTransform({
            centerLng: pinch.startCenter[0],
            centerLat: pinch.startCenter[1],
            zoom: pinch.startZoom,
            width: safeW,
            height: safeH,
          });
          const pannedGeo = startTransform.screenToLngLat(safeW / 2 - panX, safeH / 2 - panY);
          const clamped = clampCenterToVietnam(pannedGeo.lng, pannedGeo.lat);
          const nextCam: MapCameraState = { center: clamped, zoom: nextZoom };
          localCameraRef.current = nextCam;
          setLocalCamera(nextCam);
          return;
        }

        if (pinchRef.current !== null) {
          pinchRef.current = null;
          startCameraRef.current = localCameraRef.current;
          panOriginOffsetRef.current = { dx: gesture.dx, dy: gesture.dy };
          return;
        }

        const effDx = gesture.dx - panOriginOffsetRef.current.dx;
        const effDy = gesture.dy - panOriginOffsetRef.current.dy;
        const startCam = startCameraRef.current;
        const startTransform = computeMapViewportTransform({
          centerLng: startCam.center[0],
          centerLat: startCam.center[1],
          zoom: startCam.zoom,
          width: safeW,
          height: safeH,
        });
        const nextGeo = startTransform.screenToLngLat(safeW / 2 - effDx, safeH / 2 - effDy);
        const clampedCenter = clampCenterToVietnam(nextGeo.lng, nextGeo.lat);
        const nextCam: MapCameraState = { center: clampedCenter, zoom: startCam.zoom };
        localCameraRef.current = nextCam;
        setLocalCamera(nextCam);
      },
      onPanResponderRelease: () => {
        isGesturingRef.current = false;
        pinchRef.current = null;
        panOriginOffsetRef.current = { dx: 0, dy: 0 };
        const finalCam = localCameraRef.current;
        const bbox = computeViewportBboxFromCamera(finalCam.center, finalCam.zoom);
        onRegionDidChangeRef.current(bbox, finalCam.zoom, finalCam.center);
      },
      onPanResponderTerminate: () => {
        isGesturingRef.current = false;
        pinchRef.current = null;
        panOriginOffsetRef.current = { dx: 0, dy: 0 };
        const finalCam = localCameraRef.current;
        const bbox = computeViewportBboxFromCamera(finalCam.center, finalCam.zoom);
        onRegionDidChangeRef.current(bbox, finalCam.zoom, finalCam.center);
      },
    });
  }, []);

  useEffect(() => {
    if (!hasAnimatedLoop || !pulseAnim.current || reduceMotion) {
      pulseAnim.current?.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim.current, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim.current, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [hasAnimatedLoop, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const gpsPulseScale = pulseAnim.current
    ? pulseAnim.current.interpolate({
        inputRange: [0, 1],
        outputRange: [0.95, 1.35],
      })
    : 1;
  const gpsPulseOpacity = pulseAnim.current
    ? pulseAnim.current.interpolate({
        inputRange: [0, 1],
        outputRange: [0.55, 0.12],
      })
    : 0.35;

  const pitchRotateX = pitchAnim.current
    ? pitchAnim.current.interpolate({
        inputRange: [0, 35],
        outputRange: ["0deg", "35deg"],
      })
    : `${effectivePitchDeg}deg`;

  const safeWidth = canvasWidth > 0 ? canvasWidth : 390;
  const safeHeight = canvasHeight > 0 ? canvasHeight : 844;

  const transform = useMemo(
    () =>
      computeMapViewportTransform({
        centerLng: localCamera.center[0],
        centerLat: localCamera.center[1],
        zoom: localCamera.zoom,
        width: safeWidth,
        height: safeHeight,
      }),
    [localCamera.center, localCamera.zoom, safeWidth, safeHeight],
  );

  const invScale = 1 / Math.max(0.2, transform.scale);

  const projectToStage = useMemo(() => {
    return (lng: number, lat: number) => {
      const flat = transform.lngLatToScreen(lng, lat);
      return projectStagePoint({
        x: flat.x,
        y: flat.y,
        width: safeWidth,
        height: safeHeight,
        pitchDeg: effectivePitchDeg,
      });
    };
  }, [effectivePitchDeg, safeHeight, safeWidth, transform]);

  const fieldStampedSet = useMemo(
    () => new Set<string>(fogState?.fieldStampedProvinces ?? []),
    [fogState?.fieldStampedProvinces],
  );
  const remoteIlluminatedSet = useMemo(
    () => new Set<string>(fogState?.remoteIlluminatedProvinces ?? []),
    [fogState?.remoteIlluminatedProvinces],
  );

  const fogPoolPaths = useMemo(() => {
    if (!fogState || fogState.unlockedPools.length === 0) return [];
    return fogState.unlockedPools.slice(0, 32).map((pool) => ({
      id: pool.storyId,
      d: circlePolygonToCanvasPath(pool.lat, pool.lng, Math.max(420, pool.radiusM)),
    }));
  }, [fogState]);

  const trailCanvasStops = useMemo(() => {
    if (!activeTrail || activeTrail.stops.length === 0) return [];
    return activeTrail.stops.map((stop) => ({
      id: stop.story.id,
      order: stop.order,
      unlocked: stop.unlocked,
      pt: lngLatToCanvas(stop.story.lng, stop.story.lat),
    }));
  }, [activeTrail]);

  const trailPathD = useMemo(() => {
    if (trailCanvasStops.length < 2) return null;
    return trailCanvasStops
      .map((item, idx) => `${idx === 0 ? "M" : "L"}${item.pt.x.toFixed(2)} ${item.pt.y.toFixed(2)}`)
      .join(" ");
  }, [trailCanvasStops]);

  const unlockCirclePaths = useMemo<readonly UnlockCircleSvgEntry[]>(() => {
    if (visiblePins.length === 0) return [];
    return visiblePins.slice(0, 36).map((pin) => {
      const isSelected = selectedPinId === pin.id;
      const isFuzzy = pin.location_type === "FUZZY_ZONE";
      return {
        id: pin.id,
        category: pin.category,
        isFuzzy,
        isSelected,
        unlockPathD: circlePolygonToCanvasPath(pin.lat, pin.lng, pin.unlock_radius_m),
        safetyRingPathD:
          isSelected || isFuzzy
            ? circlePolygonToCanvasPath(pin.lat, pin.lng, BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M)
            : null,
      };
    });
  }, [visiblePins, selectedPinId]);

  const userAccuracyPathD = useMemo(() => {
    if (userFix === null || userFix === undefined) return null;
    const radiusM = Math.max(15, Math.min(250, userFix.accuracy_m));
    return circlePolygonToCanvasPath(userFix.lat, userFix.lng, radiusM);
  }, [userFix]);

  const userScreenPos = useMemo(() => {
    if (userFix === null || userFix === undefined) return null;
    return projectToStage(userFix.lng, userFix.lat);
  }, [projectToStage, userFix]);

  const visibleCities = useMemo(() => {
    return GEOGRAPHY_FEATURES.cities.filter((city) =>
      localCamera.zoom >= 7.5 ? city.tier <= 2 : city.tier === 1,
    );
  }, [localCamera.zoom]);

  const visibleProvincesOnOverview = useMemo(() => {
    if (data?.mode !== "province") return [];
    return data.clusters;
  }, [data]);

  const visibleCellClusters = useMemo(() => {
    if (data?.mode !== "cell") return [];
    return data.clusters;
  }, [data]);

  const isInsideScreen = (x: number, y: number, marginX = 48, marginY = 36): boolean =>
    x >= -marginX &&
    x <= safeWidth + marginX &&
    y >= topSafeInset - 12 &&
    y <= safeHeight - bottomSafeInset + marginY;

  const sovereigntyBadges = useMemo(() => {
    const safeBottomMax = Math.max(topSafeInset + 64, safeHeight - bottomSafeInset - 40);
    return SOVEREIGNTY_ANCHORS.map((anchor, index) => {
      const projected = projectToStage(anchor.lng, anchor.lat);
      const inView =
        projected.x >= 16 &&
        projected.x <= safeWidth - 188 &&
        projected.y >= topSafeInset + 4 &&
        projected.y <= safeBottomMax;

      return {
        anchor,
        inView,
        left: inView ? Math.max(12, Math.min(safeWidth - 208, projected.x - 86)) : undefined,
        top: inView ? Math.max(topSafeInset + 4, Math.min(safeBottomMax, projected.y - 16)) : undefined,
        dockBottom: bottomSafeInset + (index === 0 ? 46 : 8),
      };
    });
  }, [bottomSafeInset, projectToStage, safeHeight, safeWidth, topSafeInset]);

  const visibleGeoBounds = useMemo(() => {
    const tlGeo = transform.screenToLngLat(0, 0);
    const brGeo = transform.screenToLngLat(safeWidth, safeHeight);
    return {
      minLng: Math.min(tlGeo.lng, brGeo.lng),
      minLat: Math.min(tlGeo.lat, brGeo.lat),
      maxLng: Math.max(tlGeo.lng, brGeo.lng),
      maxLat: Math.max(tlGeo.lat, brGeo.lat),
    };
  }, [safeHeight, safeWidth, transform]);

  const visibleVignettes = useMemo(() => {
    const selected = selectViewportVignettes(ANTIQUE_LANDMARK_VIGNETTES, {
      bbox: visibleGeoBounds,
      zoom: localCamera.zoom,
      maxCount: 40,
      minDxPx: 76,
      minDyPx: 62,
      includeSovereignty: mapLayers.sovereigntyLabels,
      project: (lng, lat) => projectToStage(lng, lat),
    });
    if (!mapLayers.landmarks3d) {
      return selected.filter((v) => v.isSovereigntyBeacon);
    }
    return selected;
  }, [
    localCamera.zoom,
    mapLayers.landmarks3d,
    mapLayers.sovereigntyLabels,
    projectToStage,
    visibleGeoBounds,
  ]);

  const vignetteHitboxes = useMemo(() => {
    const boxes: Array<readonly [number, number, number, number]> = [];
    for (const vig of visibleVignettes) {
      const pos = projectToStage(vig.lng, vig.lat);
      if (pos.x >= -44 && pos.x <= safeWidth + 44 && pos.y >= topSafeInset - 12 && pos.y <= safeHeight - bottomSafeInset + 44) {
        boxes.push([pos.x - 46, pos.y - 50, pos.x + 46, pos.y + 18]);
      }
    }
    return boxes;
  }, [bottomSafeInset, projectToStage, safeHeight, safeWidth, topSafeInset, visibleVignettes]);

  const viewCanvasBounds = useMemo<CanvasViewBoxBounds>(() => {
    const tlGeo = transform.screenToLngLat(0, 0);
    const brGeo = transform.screenToLngLat(safeWidth, safeHeight);
    const tl = lngLatToCanvas(tlGeo.lng, tlGeo.lat);
    const br = lngLatToCanvas(brGeo.lng, brGeo.lat);
    const pad = 28;
    return {
      minX: Math.min(tl.x, br.x) - pad,
      minY: Math.min(tl.y, br.y) - pad,
      maxX: Math.max(tl.x, br.x) + pad,
      maxY: Math.max(tl.y, br.y) + pad,
    };
  }, [safeHeight, safeWidth, transform]);

  const showInkMist = mapLayers.fogOfWar && (artStyle === "inkwash" || artStyle === "hybrid");
  const showDoubleFrame = artStyle === "woodblock" || artStyle === "hybrid";

  return (
    <View
      {...panResponder.panHandlers}
      accessibilityLabel="Bản đồ cổ Dư Địa Chí Việt Nam gồm 34 tỉnh thành, Hoàng Sa và Trường Sa"
      style={[styles.stage, { backgroundColor: antiquePalette.sea }]}
    >
      {/* Sân khấu SVG 2D Cổ / Bích Họa */}
      <AnimatedView
        style={[
          styles.svgStageWrap,
          {
            transform: [
              { perspective: MAP_STAGE_PERSPECTIVE },
              { rotateX: pitchRotateX },
              { scale: stageScaleAnim.current ?? (is3dRelief ? MAP_STAGE_3D_SCALE : 1) },
            ],
          },
        ]}
      >
        <Svg
          height={safeHeight}
          viewBox={`0 0 ${safeWidth} ${safeHeight}`}
          width={safeWidth}
        >
          <Defs>
            {/* Vân sóng Biển Đông khắc gỗ cổ */}
            <Pattern height={20} id="nk-sea-waves" patternUnits="userSpaceOnUse" width={36}>
              <Rect fill={antiquePalette.sea} height={20} width={36} x={0} y={0} />
              <Path
                d="M0 10 Q9 6 18 10 T36 10"
                fill="none"
                stroke={styleMode === "night" ? "rgba(140,186,178,0.16)" : "rgba(245,239,224,0.22)"}
                strokeWidth={artStyle === "woodblock" ? 1.15 : 0.9}
              />
            </Pattern>

            {/* Vân gạch chéo kiến trúc 45° (Khắc Gỗ / Bích Họa) hoặc mực loang (Thủy Mặc) */}
            <Pattern height={6} id="nk-hatch-bldg" patternUnits="userSpaceOnUse" width={6}>
              <Rect fill={antiquePalette.buildingFill} height={6} width={6} x={0} y={0} />
              {artStyle === "inkwash" ? (
                <Circle cx={3} cy={3} fill={antiquePalette.buildingHatch} r={1.6} />
              ) : (
                <Path
                  d="M-1 7 L7 -1 M-1 1 L1 -1 M5 7 L7 5"
                  stroke={antiquePalette.buildingHatch}
                  strokeWidth={0.9}
                />
              )}
            </Pattern>

            {/* Vầng sương mực âm u (Thủy Mặc & Bích Họa Pha Hợp) */}
            <RadialGradient cx="50%" cy="50%" id="nk-ink-mist" r="50%">
              <Stop
                offset="0%"
                stopColor={styleMode === "night" ? "#14110F" : "#DDD4C0"}
                stopOpacity={artStyle === "inkwash" ? 0.62 : 0.42}
              />
              <Stop
                offset="65%"
                stopColor={styleMode === "night" ? "#1D1815" : "#EAE2D0"}
                stopOpacity={artStyle === "inkwash" ? 0.3 : 0.16}
              />
              <Stop
                offset="100%"
                stopColor={styleMode === "night" ? "#14110F" : "#F6F1E7"}
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>

          <Rect fill="url(#nk-sea-waves)" height={safeHeight} width={safeWidth} x={0} y={0} />

          <G transform={transform.svgTransform}>
            <StaticVietnamCartographyLayer
              artStyle={artStyle}
              fieldStampedProvinces={mapLayers.fogOfWar ? fieldStampedSet : new Set<string>()}
              invScale={invScale}
              is3dRelief={is3dRelief}
              onSelectProvince={onSelectProvince}
              remoteIlluminatedProvinces={
                mapLayers.fogOfWar ? remoteIlluminatedSet : new Set<string>()
              }
              selectedProvinceCode={selectedProvinceCode}
              showGraticules={localCamera.zoom <= 8.5}
              showRivers={localCamera.zoom >= 5.5}
              styleMode={styleMode}
            />

            <StaticAntiqueUrbanLayer
              artStyle={artStyle}
              invScale={invScale}
              showReliefFabric={mapLayers.terrain3d}
              styleMode={styleMode}
              viewBounds={viewCanvasBounds}
              zoom={localCamera.zoom}
            />

            {/* Vùng sáng đèn quanh câu chuyện đã mở (Vùng Sương Mù Dư Địa Chí) */}
            {mapLayers.fogOfWar
              ? fogPoolPaths.map((pool) => (
                  <Path
                    d={pool.d}
                    fill={cartography.fogPoolFill}
                    key={`fog-pool-${pool.id}`}
                    stroke={antiquePalette.ember}
                    strokeOpacity={0.52}
                    strokeWidth={0.9 * invScale}
                  />
                ))
              : null}

            {/* Sợi chỉ đỏ son / vàng nối 5 Cung Đường Đèn Lồng */}
            {mapLayers.lanternTrails && trailPathD !== null ? (
              <G>
                <Path
                  d={trailPathD}
                  fill="none"
                  stroke={cartography.trailGlow}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={5.2 * invScale}
                />
                <Path
                  d={trailPathD}
                  fill="none"
                  stroke={antiquePalette.trail}
                  strokeDasharray={`${5 * invScale},${3.2 * invScale}`}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2 * invScale}
                />
                {trailCanvasStops.map((stop) => (
                  <Circle
                    cx={stop.pt.x}
                    cy={stop.pt.y}
                    fill={stop.unlocked ? antiquePalette.fillWater : antiquePalette.trail}
                    key={`trail-node-${stop.id}`}
                    r={3.2 * invScale}
                    stroke={antiquePalette.paper}
                    strokeWidth={0.9 * invScale}
                  />
                ))}
              </G>
            ) : null}

            {/* Vòng đa giác 65 đỉnh (buildCirclePolygon) & vòng an toàn 50m */}
            {unlockCirclePaths.map((circle) => {
              const accent = categoryAccents[circle.category];
              return (
                <G key={`circle-${circle.id}`}>
                  <Path
                    d={circle.unlockPathD}
                    fill={accent}
                    fillOpacity={circle.isSelected ? 0.22 : UNLOCK_CIRCLE_FILL_OPACITY}
                    stroke={accent}
                    strokeDasharray={circle.isFuzzy ? `${5 * invScale},${3 * invScale}` : undefined}
                    strokeWidth={(circle.isSelected ? 1.8 : 1.1) * invScale}
                  />
                  {circle.safetyRingPathD !== null ? (
                    <Path
                      d={circle.safetyRingPathD}
                      fill="none"
                      stroke={palette.secondaryField}
                      strokeDasharray={`${3 * invScale},${2 * invScale}`}
                      strokeWidth={1.1 * invScale}
                    />
                  ) : null}
                </G>
              );
            })}

            {userAccuracyPathD !== null ? (
              <Path
                d={userAccuracyPathD}
                fill={antiquePalette.ember}
                fillOpacity={styleMode === "night" ? 0.14 : 0.12}
                stroke={antiquePalette.ember}
                strokeDasharray={`${4 * invScale},${3 * invScale}`}
                strokeWidth={1.2 * invScale}
              />
            ) : null}
          </G>

          {/* Mây sương mực âm u viền quanh khung bản đồ (Thủy Mặc & Bích Họa Pha Hợp) */}
          {showInkMist ? (
            <G>
              <Ellipse cx={safeWidth * 0.08} cy={safeHeight * 0.16} fill="url(#nk-ink-mist)" rx={safeWidth * 0.36} ry={safeHeight * 0.18} />
              <Ellipse cx={safeWidth * 0.94} cy={safeHeight * 0.2} fill="url(#nk-ink-mist)" rx={safeWidth * 0.34} ry={safeHeight * 0.17} />
              <Ellipse cx={safeWidth * 0.1} cy={safeHeight * 0.84} fill="url(#nk-ink-mist)" rx={safeWidth * 0.38} ry={safeHeight * 0.18} />
              <Ellipse cx={safeWidth * 0.9} cy={safeHeight * 0.86} fill="url(#nk-ink-mist)" rx={safeWidth * 0.36} ry={safeHeight * 0.18} />
            </G>
          ) : null}
        </Svg>
      </AnimatedView>

      {/* Khung viền đôi bản đồ cổ (Khắc Gỗ Cổ & Bích Họa Pha Hợp) */}
      {showDoubleFrame ? (
        <View
          pointerEvents="none"
          style={[
            styles.antiqueOuterFrame,
            {
              borderColor:
                styleMode === "night"
                  ? "rgba(218, 206, 184, 0.22)"
                  : "rgba(92, 74, 52, 0.32)",
            },
          ]}
        >
          <View
            style={[
              styles.antiqueInnerFrame,
              {
                borderColor:
                  styleMode === "night"
                    ? "rgba(218, 206, 184, 0.12)"
                    : "rgba(92, 74, 52, 0.18)",
              },
            ]}
          />
        </View>
      ) : null}

      {/* Lớp phủ sắc độ Canh Giờ Việt Nam nhẹ nhàng */}
      {canhInfo ? (
        <View
          pointerEvents="none"
          style={[styles.overlayLayer, { backgroundColor: canhInfo.atmosphericTint }]}
        />
      ) : null}

      {/* Tiểu họa 2D kiến trúc Việt Nam vẽ tay theo khung nhìn (tối đa 40 biểu tượng, chống đè nhãn) */}
      <View pointerEvents="none" style={styles.overlayLayer}>
        {visibleVignettes.map((vig) => {
          const pos = projectToStage(vig.lng, vig.lat);
          if (!isInsideScreen(pos.x, pos.y, 44, 44)) return null;
          return (
            <View
              key={vig.id}
              style={[styles.vignetteAnchor, { left: pos.x - 42, top: pos.y - 46 }]}
            >
              <AntiqueVignetteGlyph
                artStyle={artStyle}
                id={vig.id}
                scale={vig.isSovereigntyBeacon ? 0.92 : 0.84}
                styleMode={styleMode}
              />
              {!vig.isSovereigntyBeacon ? (
                <View
                  style={[
                    styles.vignetteLabelPill,
                    {
                      backgroundColor: palette.surface,
                      borderColor: layers.hairline,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.caption,
                      styles.vignetteLabelText,
                      { color: palette.textPrimary },
                    ]}
                  >
                    {vig.nameVi}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Hoa gió la bàn cổ */}
      <View
        pointerEvents="none"
        style={[styles.compassRoseWrap, { bottom: bottomSafeInset + 92 }]}
      >
        <AntiqueCompassRoseGlyph artStyle={artStyle} size={42} styleMode={styleMode} />
      </View>

      {/* Lớp tên thành phố nhẹ nhàng — tự ẩn/mờ dưới các tiểu họa 2D để tránh đè chữ */}
      <View pointerEvents="none" style={styles.overlayLayer}>
        {visibleCities.map((city) => {
          const pos = projectToStage(city.lng, city.lat);
          if (!isInsideScreen(pos.x, pos.y, 16, 16)) return null;
          const labelX1 = pos.x + 6;
          const labelY1 = pos.y - 8;
          const labelX2 = labelX1 + Math.max(48, city.name.length * 7);
          const labelY2 = labelY1 + 16;
          const collidesVignette = vignetteHitboxes.some(
            ([vx1, vy1, vx2, vy2]) =>
              labelX1 <= vx2 && labelX2 >= vx1 && labelY1 <= vy2 && labelY2 >= vy1,
          );
          if (collidesVignette) return null;
          return (
            <View
              key={`${city.provinceCode}-${city.name}`}
              style={[styles.cityLabelWrap, { left: labelX1, top: labelY1 }]}
            >
              <Text
                numberOfLines={1}
                style={[
                  TYPOGRAPHY.caption,
                  styles.cityLabelText,
                  { color: cartography.cityLabel },
                ]}
              >
                {city.name}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Cụm tỉnh/thành (zoom toàn cảnh) */}
      {visibleProvincesOnOverview.map((cluster) => {
        const pos = projectToStage(cluster.lng, cluster.lat);
        if (!isInsideScreen(pos.x, pos.y)) return null;
        return (
          <TactilePressable
            accessibilityLabel={`${cluster.name}, ${cluster.story_count} câu chuyện`}
            accessibilityRole="button"
            key={cluster.province_code}
            onPress={() => onSelectProvinceCluster(cluster)}
            style={[
              styles.provinceBadge,
              ELEVATION.card,
              {
                left: pos.x - 22,
                top: pos.y - 26,
                backgroundColor: palette.primaryAccessible,
                borderColor: palette.surface,
              },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.label,
                styles.tabularNums,
                { color: styleMode === "night" ? palette.background : "#FFFFFF" },
              ]}
            >
              {cluster.story_count}
            </Text>
          </TactilePressable>
        );
      })}

      {/* Cụm ô khu vực (zoom trung bình 9..13.9) */}
      {visibleCellClusters.map((cluster) => {
        const pos = projectToStage(cluster.lng, cluster.lat);
        if (!isInsideScreen(pos.x, pos.y)) return null;
        return (
          <TactilePressable
            accessibilityLabel={`Khu vực ${cluster.label}, ${cluster.story_count} câu chuyện`}
            accessibilityRole="button"
            key={cluster.h3}
            onPress={() => onSelectCellCluster(cluster)}
            style={[
              styles.cellBadge,
              ELEVATION.card,
              {
                left: pos.x - 24,
                top: pos.y - 26,
                backgroundColor: palette.surface,
                borderColor: palette.primaryAccessible,
              },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.label,
                styles.tabularNums,
                { color: palette.primaryAccessible },
              ]}
            >
              {cluster.story_count}
            </Text>
          </TactilePressable>
        );
      })}

      {/* Ghim câu chuyện cổ điển: Ấn Triện vuông Son Ta / Đèn Lồng ánh dầu tùy phong cách */}
      {data?.mode === "pins"
        ? visiblePins.map((pin) => {
            const pos = projectToStage(pin.lng, pin.lat);
            if (!isInsideScreen(pos.x, pos.y)) return null;
            const isSelected = selectedPinId === pin.id;
            const isUnlocked = pin.unlock_state !== "LOCKED";
            const accentColor = isUnlocked
              ? palette.secondaryField
              : categoryAccents[pin.category];

            return (
              <View
                key={pin.id}
                pointerEvents="box-none"
                style={[styles.beaconAnchor, { left: pos.x - 28, top: pos.y - 46 }]}
              >
                <TactilePressable
                  accessibilityLabel={`Mở đọc thử ${pin.title}`}
                  accessibilityRole="button"
                  onPress={() => onSelectPin(pin)}
                  style={styles.antiquePinHitTarget}
                >
                  <AntiqueStoryPinGlyph
                    artStyle={artStyle}
                    category={pin.category}
                    selected={isSelected}
                    styleMode={styleMode}
                    unlocked={isUnlocked}
                  />
                  <View
                    style={[
                      styles.antiquePinCaption,
                      {
                        backgroundColor: isSelected ? accentColor : palette.surface,
                        borderColor: accentColor,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        TYPOGRAPHY.caption,
                        styles.antiquePinCaptionText,
                        {
                          color: isSelected
                            ? styleMode === "night"
                              ? palette.background
                              : "#FFFFFF"
                            : palette.textPrimary,
                        },
                      ]}
                    >
                      {getCategoryPinCode(pin.category)}
                      {isUnlocked ? " ✓" : ""}
                    </Text>
                  </View>
                </TactilePressable>
              </View>
            );
          })
        : null}

      {/* Điểm vị trí hiện tại GPS: La Bàn Dẫn Lối bát hướng & Ngọn Đèn Lữ Khách (thay dấu tròn xanh cơ bản) */}
      {userScreenPos !== null && isInsideScreen(userScreenPos.x, userScreenPos.y, 32, 32) ? (
        <View
          pointerEvents="none"
          style={[
            styles.userGpsWrap,
            { left: userScreenPos.x - 26, top: userScreenPos.y - 26 },
          ]}
        >
          <AnimatedView
            style={[
              styles.userGpsPulse,
              {
                backgroundColor:
                  styleMode === "night"
                    ? "rgba(201, 138, 58, 0.22)"
                    : "rgba(158, 59, 40, 0.18)",
                borderColor: antiquePalette.ember,
                opacity: gpsPulseOpacity,
                transform: [{ scale: gpsPulseScale }],
              },
            ]}
          />
          <AntiqueUserBeaconGlyph artStyle={artStyle} size={46} styleMode={styleMode} />
          {isMockGps ? (
            <View
              style={[
                styles.mockTag,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.primaryAccessible,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  styles.mockTagText,
                  { color: palette.primaryAccessible },
                ]}
              >
                GPS Thử
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Nhãn chủ quyền hiển thị tại đúng tọa độ Biển Đông (không ghim đè lên phố khi phóng to — TD-63) */}
      {sovereigntyBadges
        .filter(({ inView, left, top }) => inView && left !== undefined && top !== undefined)
        .map(({ anchor, left, top }) => (
          <Pressable
            accessibilityLabel={`Bay tới ${anchor.nameVi}`}
            accessibilityRole="button"
            hitSlop={8}
            key={anchor.id}
            onPress={() => onFlyToIsland(anchor)}
            style={[
              styles.sovereigntyPlaque,
              ELEVATION.card,
              {
                backgroundColor: cartography.sovereigntyBg,
                borderColor: layers.amberBorder,
                left,
                top,
              },
            ]}
          >
            <View style={[styles.sovereigntyDot, { backgroundColor: cartography.islandDot }]} />
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.caption,
                styles.sovereigntyText,
                { color: cartography.sovereigntyText },
              ]}
            >
              {anchor.nameVi}
            </Text>
          </Pressable>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: "relative",
    width: "100%",
    height: "100%",
    overflow: "hidden",
  },
  svgStageWrap: {
    width: "100%",
    height: "100%",
  },
  antiqueOuterFrame: {
    position: "absolute",
    top: 6,
    right: 6,
    bottom: 6,
    left: 6,
    borderWidth: 1,
    padding: 3,
    zIndex: 4,
  },
  antiqueInnerFrame: {
    flex: 1,
    borderWidth: HAIRLINE_WIDTH,
  },
  vignetteAnchor: {
    position: "absolute",
    width: 84,
    alignItems: "center",
    zIndex: 6,
  },
  vignetteLabelPill: {
    marginTop: -4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.xs,
    borderWidth: HAIRLINE_WIDTH,
  },
  vignetteLabelText: {
    fontSize: 10,
    lineHeight: 13,
  },
  compassRoseWrap: {
    position: "absolute",
    right: 12,
    opacity: 0.86,
    zIndex: 7,
  },
  overlayLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  cityLabelWrap: {
    position: "absolute",
  },
  cityLabelText: {
    fontSize: 11,
    lineHeight: 14,
  },
  provinceBadge: {
    position: "absolute",
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    zIndex: 8,
  },
  cellBadge: {
    position: "absolute",
    minWidth: 46,
    minHeight: 44,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    zIndex: 8,
  },
  beaconAnchor: {
    position: "absolute",
    width: 56,
    alignItems: "center",
    zIndex: 9,
  },
  antiquePinHitTarget: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  antiquePinCaption: {
    marginTop: -2,
    borderRadius: RADII.xs,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  antiquePinCaptionText: {
    fontSize: 10,
    lineHeight: 12,
  },
  userGpsWrap: {
    position: "absolute",
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  userGpsPulse: {
    position: "absolute",
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.2,
  },
  mockTag: {
    position: "absolute",
    top: -15,
    borderRadius: RADII.xs,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  mockTagText: {
    fontSize: 10,
    lineHeight: 12,
  },
  sovereigntyPlaque: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 30,
    maxWidth: 224,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    zIndex: 11,
  },
  sovereigntyDot: {
    width: 6,
    height: 6,
    borderRadius: RADII.full,
  },
  sovereigntyText: {
    fontSize: 11,
    lineHeight: 15,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});

export { CARTOGRAPHY_CANVAS_SIZE };
