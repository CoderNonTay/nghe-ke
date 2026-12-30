import type {
  FogLightingState,
  LanternTrail,
  MapLayerVisibility,
  VietnamCanhInfo,
} from "@nghe-ke/shared";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ThreeWebViewHost } from "../../three/ThreeWebViewHost";
import {
  MAP_TRUE_3D_PITCH_DEG,
  type ThreeBridgeEvent,
} from "../../three/three-bridge";
import { CARTOGRAPHY_PALETTE, ELEVATION, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { TYPOGRAPHY } from "../../theme/typography";
import type { GpsFix } from "../location/useLocationPermission";
import {
  GEOGRAPHY_FEATURES,
  NEIGHBOR_PATHS,
  PROVINCE_CARTOGRAPHY,
  type ProvinceCartographyFeature,
  SOVEREIGNTY_ANCHORS,
  type SovereigntyAnchor,
  VIETNAM_CARTOGRAPHY_DATA,
} from "./cartography/vietnam-cartography";
import demGridRaw from "./cartography/vietnam-dem-grid.json";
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

export interface VietnamMap3DCanvasProps {
  readonly styleMode: "night" | "day";
  readonly pitchMode: "3d" | "flat";
  readonly reduceMotion: boolean;
  readonly camera: MapCameraState;
  readonly bearingDeg: number;
  readonly mapLayers: MapLayerVisibility;
  readonly paused: boolean;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly topSafeInset: number;
  readonly bottomSafeInset: number;
  readonly data: MapClustersResponse | null;
  readonly visiblePins: readonly MapPin[];
  readonly selectedPinId: string | null;
  readonly selectedProvinceCode: string | null;
  readonly userFix: GpsFix | null;
  readonly fogState: FogLightingState | null;
  readonly activeTrail: LanternTrail | null;
  readonly canhInfo: VietnamCanhInfo | null;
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
  readonly onFallbackNeeded: () => void;
}

interface SovereigntyProjectedPoint {
  readonly x: number;
  readonly y: number;
  readonly inView: boolean;
}

export function VietnamMap3DCanvas({
  styleMode,
  pitchMode,
  reduceMotion,
  camera,
  bearingDeg,
  mapLayers,
  paused,
  canvasWidth,
  canvasHeight,
  topSafeInset,
  bottomSafeInset,
  data,
  visiblePins,
  selectedPinId,
  selectedProvinceCode,
  userFix,
  fogState,
  activeTrail,
  canhInfo,
  onRegionDidChange,
  onBearingChange,
  onSelectProvince,
  onSelectProvinceCluster,
  onSelectCellCluster,
  onSelectPin,
  onFlyToIsland,
  onFallbackNeeded,
}: VietnamMap3DCanvasProps) {
  const cartography = CARTOGRAPHY_PALETTE[styleMode];
  const layers = SURFACE_LAYERS[styleMode];

  const [sovereigntyScreen, setSovereigntyScreen] = useState<
    Record<string, SovereigntyProjectedPoint>
  >({});
  const lastGestureBearingRef = useRef<number | null>(null);
  const stableBearingRef = useRef<number>(bearingDeg);
  if (
    lastGestureBearingRef.current === null ||
    Math.abs(bearingDeg - lastGestureBearingRef.current) >= 0.01
  ) {
    lastGestureBearingRef.current = null;
    stableBearingRef.current = bearingDeg;
  }
  const payloadBearingDeg = stableBearingRef.current;

  const callbacksRef = useRef({
    onRegionDidChange,
    onBearingChange,
    onSelectProvince,
    onSelectProvinceCluster,
    onSelectCellCluster,
    onSelectPin,
    onFlyToIsland,
    visiblePins,
    bearingDeg,
  });
  callbacksRef.current = {
    onRegionDidChange,
    onBearingChange,
    onSelectProvince,
    onSelectProvinceCluster,
    onSelectCellCluster,
    onSelectPin,
    onFlyToIsland,
    visiblePins,
    bearingDeg,
  };

  const initialAtlas = useMemo<Record<string, unknown>>(
    () => ({
      canvasSize: VIETNAM_CARTOGRAPHY_DATA.canvasSize,
      bounds: VIETNAM_CARTOGRAPHY_DATA.bounds,
      mercator: VIETNAM_CARTOGRAPHY_DATA.mercator,
      demGrid: demGridRaw,
      provinces: PROVINCE_CARTOGRAPHY.map((p) => ({
        code: p.code,
        name: p.name,
        cx: p.cx,
        cy: p.cy,
        d: p.d,
      })),
      neighbors: NEIGHBOR_PATHS.map((n) => ({ iso: n.iso, d: n.d })),
      rivers: GEOGRAPHY_FEATURES.rivers.map((r) => ({ name: r.name, d: r.d })),
      sovereigntyIslands: GEOGRAPHY_FEATURES.sovereigntyIslands,
      sovereigntyAnchors: SOVEREIGNTY_ANCHORS,
    }),
    [],
  );

  const scenePayload = useMemo<Record<string, unknown>>(
    () => ({
      styleMode,
      pitchMode,
      reduceMotion,
      camera: {
        center: camera.center,
        zoom: camera.zoom,
        bearingDeg: payloadBearingDeg,
        pitchDeg: reduceMotion || pitchMode === "flat" ? 0 : MAP_TRUE_3D_PITCH_DEG,
      },
      mapLayers,
      selectedProvinceCode,
      selectedPinId,
      fogState: fogState
        ? {
            fieldStampedProvinces: fogState.fieldStampedProvinces,
            remoteIlluminatedProvinces: fogState.remoteIlluminatedProvinces,
            unlockedPools: fogState.unlockedPools.slice(0, 28),
          }
        : null,
      activeTrail: activeTrail
        ? {
            id: activeTrail.id,
            stops: activeTrail.stops.map((s) => ({
              order: s.order,
              unlocked: s.unlocked,
              story: { id: s.story.id, lat: s.story.lat, lng: s.story.lng },
            })),
          }
        : null,
      dataMode: data?.mode ?? null,
      provinceClusters: data?.mode === "province" ? data.clusters : undefined,
      cellClusters: data?.mode === "cell" ? data.clusters : undefined,
      visiblePins: data?.mode === "pins" ? visiblePins.slice(0, 48) : undefined,
      userFix: userFix ? { lat: userFix.lat, lng: userFix.lng, accuracy_m: userFix.accuracy_m } : null,
      isNightHour: canhInfo?.isNightHour ?? true,
    }),
    [
      activeTrail,
      camera.center,
      camera.zoom,
      canhInfo?.isNightHour,
      data,
      fogState,
      mapLayers,
      payloadBearingDeg,
      pitchMode,
      reduceMotion,
      selectedPinId,
      selectedProvinceCode,
      styleMode,
      userFix,
      visiblePins,
    ],
  );

  const handleBridgeEvent = useCallback((event: ThreeBridgeEvent) => {
    const cb = callbacksRef.current;
    const payload = (event.data ?? {}) as Record<string, unknown>;

    if (event.type === "CAMERA_CHANGED") {
      if (
        payload.sovereigntyScreen &&
        typeof payload.sovereigntyScreen === "object"
      ) {
        setSovereigntyScreen(payload.sovereigntyScreen as Record<string, SovereigntyProjectedPoint>);
      }
      if (
        typeof payload.bearingDeg === "number" &&
        (payload.isGestureEnd || Math.abs(payload.bearingDeg - cb.bearingDeg) > 1.5)
      ) {
        lastGestureBearingRef.current = payload.bearingDeg;
        cb.onBearingChange?.(payload.bearingDeg);
      }
      if (payload.isGestureEnd && Array.isArray(payload.center) && typeof payload.zoom === "number") {
        const clamped = clampCenterToVietnam(Number(payload.center[0]), Number(payload.center[1]));
        const zoom = Number(payload.zoom);
        const bbox = computeViewportBboxFromCamera(clamped, zoom);
        cb.onRegionDidChange(bbox, zoom, clamped);
      }
      return;
    }

    if (event.type === "PIN_TAP" && typeof payload.pinId === "string") {
      const match = cb.visiblePins.find((p) => p.id === payload.pinId);
      if (match) cb.onSelectPin(match);
      return;
    }

    if (event.type === "CLUSTER_TAP") {
      if (payload.kind === "province" && payload.cluster) {
        cb.onSelectProvinceCluster(payload.cluster as MapProvinceCluster);
      } else if (payload.kind === "cell" && payload.cluster) {
        cb.onSelectCellCluster(payload.cluster as MapCellCluster);
      }
      return;
    }

    if (event.type === "ISLAND_TAP") {
      const anchor =
        SOVEREIGNTY_ANCHORS.find((a) => a.id === payload.anchorId) ??
        SOVEREIGNTY_ANCHORS.find((a) => a.provinceCode === payload.provinceCode);
      if (anchor) cb.onFlyToIsland(anchor);
      return;
    }

    if (event.type === "PROVINCE_TAP" && typeof payload.provinceCode === "string") {
      const province = PROVINCE_CARTOGRAPHY.find((p) => p.code === payload.provinceCode);
      if (province) cb.onSelectProvince?.(province);
    }
  }, []);

  const safeWidth = canvasWidth > 0 ? canvasWidth : 390;
  const safeHeight = canvasHeight > 0 ? canvasHeight : 844;
  const safeBottomMax = Math.max(topSafeInset + 64, safeHeight - bottomSafeInset - 40);

  return (
    <View style={[styles.root, { backgroundColor: cartography.sea }]}>
      <ThreeWebViewHost
        backgroundColor={cartography.sea}
        initialAtlas={initialAtlas}
        interactive
        onBridgeEvent={handleBridgeEvent}
        onFallbackNeeded={onFallbackNeeded}
        paused={paused}
        payload={scenePayload}
        sceneKind="map3d"
        style={styles.host}
      />

      {canhInfo ? (
        <View
          pointerEvents="none"
          style={[styles.atmosphericOverlay, { backgroundColor: canhInfo.atmosphericTint }]}
        />
      ) : null}

      {mapLayers.sovereigntyLabels
        ? SOVEREIGNTY_ANCHORS.map((anchor, index) => {
            const proj = sovereigntyScreen[anchor.id];
            const inView =
              Boolean(proj?.inView) &&
              (proj?.x ?? 0) >= 16 &&
              (proj?.x ?? 0) <= safeWidth - 188 &&
              (proj?.y ?? 0) >= topSafeInset + 4 &&
              (proj?.y ?? 0) <= safeBottomMax;
            const left = inView
              ? Math.max(12, Math.min(safeWidth - 208, (proj?.x ?? 0) - 86))
              : undefined;
            const top = inView
              ? Math.max(topSafeInset + 4, Math.min(safeBottomMax, (proj?.y ?? 0) - 16))
              : undefined;
            const dockBottom = bottomSafeInset + (index === 0 ? 46 : 8);

            return (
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
                  },
                  inView && left !== undefined && top !== undefined
                    ? { left, top }
                    : { right: 12, bottom: dockBottom },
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
                  {inView ? "" : " ↗"}
                </Text>
              </Pressable>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  host: {
    flex: 1,
  },
  atmosphericOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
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
});
