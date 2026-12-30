import { SOVEREIGNTY_LABELS } from "@nghe-ke/shared";
import type { GpsFix } from "../features/location/useLocationPermission";
import type { SovereigntyAnchor } from "../features/map/cartography/vietnam-cartography";
import type {
  MapCellCluster,
  MapClustersResponse,
  MapPin,
  MapProvinceCluster,
  MapViewportBbox,
} from "../features/map/useMapFilters";
import { computeViewportBboxFromCamera, DEFAULT_MAP_CAMERA } from "../features/map/useMapViewport";
import { VietnamGeoMap2D } from "../features/map/VietnamGeoMap2D";

export const OVERVIEW_ZOOM_THRESHOLD = 6.5;

export function isOverviewZoom(zoom: number): boolean {
  return !Number.isFinite(zoom) || zoom <= OVERVIEW_ZOOM_THRESHOLD;
}

export function getSovereigntyCompassText(
  nameVi: string,
  zoom: number,
): string {
  return isOverviewZoom(zoom) ? `★ ${nameVi}` : `${nameVi} ↗`;
}

export interface AtmosphericMapStageProps {
  readonly styleMode: "night" | "day";
  readonly bbox: MapViewportBbox;
  readonly zoom: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly topSafeInset?: number;
  readonly bottomSafeInset?: number;
  readonly data: MapClustersResponse | null;
  readonly visiblePins: readonly MapPin[];
  readonly selectedPinId?: string | null;
  readonly userFix?: GpsFix | null;
  readonly isMockGps?: boolean;
  readonly onRegionDidChange?: (
    bbox: MapViewportBbox,
    zoom: number,
    center?: readonly [number, number],
  ) => void;
  readonly onSelectProvinceCluster: (cluster: MapProvinceCluster) => void;
  readonly onSelectCellCluster: (cluster: MapCellCluster) => void;
  readonly onSelectPin: (pin: MapPin) => void;
  readonly onFlyToIsland: (island: (typeof SOVEREIGNTY_LABELS)[number]) => void;
}

/**
 * @deprecated Dùng trực tiếp `VietnamGeoMap2D` (`src/features/map/VietnamGeoMap2D.tsx`).
 * Giữ lại như lớp bọc mỏng tương thích ngược cho các bài kiểm thử cũ.
 */
export function AtmosphericMapStage({
  styleMode,
  bbox,
  zoom,
  canvasWidth,
  canvasHeight,
  topSafeInset,
  bottomSafeInset,
  data,
  visiblePins,
  selectedPinId = null,
  userFix = null,
  isMockGps = false,
  onRegionDidChange,
  onSelectProvinceCluster,
  onSelectCellCluster,
  onSelectPin,
  onFlyToIsland,
}: AtmosphericMapStageProps) {
  const centerLng = (bbox.minLng + bbox.maxLng) / 2;
  const centerLat = (bbox.minLat + bbox.maxLat) / 2;
  const camera = {
    center: [
      Number.isFinite(centerLng) ? centerLng : DEFAULT_MAP_CAMERA.center[0],
      Number.isFinite(centerLat) ? centerLat : DEFAULT_MAP_CAMERA.center[1],
    ] as readonly [number, number],
    zoom,
  };

  return (
    <VietnamGeoMap2D
      bottomSafeInset={bottomSafeInset}
      camera={camera}
      canvasHeight={canvasHeight}
      canvasWidth={canvasWidth}
      data={data}
      isMockGps={isMockGps}
      onFlyToIsland={(anchor: SovereigntyAnchor) => {
        const matched =
          SOVEREIGNTY_LABELS.find((item) => item.id === anchor.id) ?? SOVEREIGNTY_LABELS[0];
        onFlyToIsland(matched);
      }}
      onRegionDidChange={
        onRegionDidChange ??
        ((nextBbox, nextZoom, nextCenter) => {
          void computeViewportBboxFromCamera(nextCenter ?? camera.center, nextZoom);
          void nextBbox;
        })
      }
      onSelectCellCluster={onSelectCellCluster}
      onSelectPin={onSelectPin}
      onSelectProvinceCluster={onSelectProvinceCluster}
      selectedPinId={selectedPinId}
      styleMode={styleMode}
      topSafeInset={topSafeInset}
      userFix={userFix}
      visiblePins={visiblePins}
    />
  );
}
