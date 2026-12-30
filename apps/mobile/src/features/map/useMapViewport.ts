import type { LocationType, OriginDeclaration, StoryCategory } from "@nghe-ke/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError } from "../../lib/api-client";
import {
  buildMapClustersQuery,
  type MapCellCluster,
  type MapClustersResponse,
  type MapFiltersState,
  type MapPin,
  type MapProvinceCluster,
  type MapUnlockState,
  type MapViewportBbox,
} from "./useMapFilters";

/** Khung camera toàn cảnh ôm trọn đất liền + hai quần đảo Hoàng Sa & Trường Sa (docs/15 S2-01). */
export const DEFAULT_MAP_CAMERA = Object.freeze({
  center: [108.2, 16.0] as readonly [number, number],
  zoom: 5.2,
  minZoom: 4,
  maxZoom: 18,
  maxBounds: [
    [100.0, 5.5] as readonly [number, number],
    [119.5, 24.5] as readonly [number, number],
  ] as readonly [readonly [number, number], readonly [number, number]],
});

/** Góc nhìn khởi tạo tập trung vừa phải ở Hà Nội Cổ (zoom 12.2 — SPEC §5.3). */
export const INITIAL_FOCUS_CAMERA = Object.freeze({
  center: [105.8542, 21.0285] as readonly [number, number],
  zoom: 12.2,
  minZoom: DEFAULT_MAP_CAMERA.minZoom,
  maxZoom: DEFAULT_MAP_CAMERA.maxZoom,
  maxBounds: DEFAULT_MAP_CAMERA.maxBounds,
});

export interface MapCameraPreset {
  readonly id: string;
  readonly label: string;
  readonly lat: number;
  readonly lng: number;
  readonly zoom: number;
  readonly isOverview?: boolean;
}

export const CITY_CAMERA_PRESETS: readonly MapCameraPreset[] = Object.freeze([
  { id: "hanoi", label: "Hà Nội", lat: 21.0285, lng: 105.8542, zoom: 12.2 },
  { id: "hue", label: "Huế", lat: 16.4637, lng: 107.5909, zoom: 12.4 },
  { id: "danang", label: "Đà Nẵng", lat: 16.0544, lng: 108.2022, zoom: 12.2 },
  { id: "hoian", label: "Hội An", lat: 15.8801, lng: 108.338, zoom: 13.4 },
  { id: "dalat", label: "Đà Lạt", lat: 11.9404, lng: 108.4583, zoom: 12.4 },
  { id: "hcm", label: "TP.HCM", lat: 10.7769, lng: 106.7009, zoom: 12.2 },
  { id: "hoang-sa", label: "Hoàng Sa", lat: 16.5333, lng: 111.6167, zoom: 8.5 },
  { id: "truong-sa", label: "Trường Sa", lat: 9.65, lng: 114.25, zoom: 8.5 },
  {
    id: "overview",
    label: "Toàn cảnh VN",
    lat: DEFAULT_MAP_CAMERA.center[1],
    lng: DEFAULT_MAP_CAMERA.center[0],
    zoom: DEFAULT_MAP_CAMERA.zoom,
    isOverview: true,
  },
]);

export const VIEWPORT_DEBOUNCE_MS = 250;

export interface MapCameraState {
  readonly center: readonly [number, number];
  readonly zoom: number;
}

export interface MapViewportState {
  readonly bbox: MapViewportBbox;
  readonly zoom: number;
}

export function clampMapZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return DEFAULT_MAP_CAMERA.zoom;
  return Math.max(DEFAULT_MAP_CAMERA.minZoom, Math.min(DEFAULT_MAP_CAMERA.maxZoom, zoom));
}

export function clampCenterToVietnam(lng: number, lat: number): readonly [number, number] {
  const [[minLng, minLat], [maxLng, maxLat]] = DEFAULT_MAP_CAMERA.maxBounds;
  const clampedLng = Number.isFinite(lng) ? Math.max(minLng, Math.min(maxLng, lng)) : DEFAULT_MAP_CAMERA.center[0];
  const clampedLat = Number.isFinite(lat) ? Math.max(minLat, Math.min(maxLat, lat)) : DEFAULT_MAP_CAMERA.center[1];
  return [clampedLng, clampedLat];
}

/** Ước lượng khung bbox địa lý từ tâm camera và mức zoom, luôn kẹp trong phạm vi Việt Nam. */
export function computeViewportBboxFromCamera(
  center: readonly [number, number],
  zoom: number,
): MapViewportBbox {
  const [[boundMinLng, boundMinLat], [boundMaxLng, boundMaxLat]] = DEFAULT_MAP_CAMERA.maxBounds;
  const clampedZoom = clampMapZoom(zoom);
  const [lng, lat] = clampCenterToVietnam(center[0], center[1]);

  if (clampedZoom <= 5.5) {
    return {
      minLng: boundMinLng,
      minLat: boundMinLat,
      maxLng: boundMaxLng,
      maxLat: boundMaxLat,
    };
  }

  const halfLngSpan = Math.min((boundMaxLng - boundMinLng) / 2, 180 / 2 ** clampedZoom);
  const halfLatSpan = Math.min((boundMaxLat - boundMinLat) / 2, 140 / 2 ** clampedZoom);

  const minLng = Math.max(boundMinLng, lng - halfLngSpan);
  const maxLng = Math.min(boundMaxLng, lng + halfLngSpan);
  const minLat = Math.max(boundMinLat, lat - halfLatSpan);
  const maxLat = Math.min(boundMaxLat, lat + halfLatSpan);

  return {
    minLng: Number(minLng.toFixed(6)),
    minLat: Number(minLat.toFixed(6)),
    maxLng: Number(Math.max(minLng + 0.001, maxLng).toFixed(6)),
    maxLat: Number(Math.max(minLat + 0.001, maxLat).toFixed(6)),
  };
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoryCategory(value: unknown): value is StoryCategory {
  return value === "CULTURE_HISTORY" || value === "STREET_LIFE" || value === "LEGEND_MYSTERY";
}

function isOriginDeclaration(value: unknown): value is OriginDeclaration {
  return (
    value === "REAL_HISTORICAL" ||
    value === "ORAL_FOLKLORE" ||
    value === "INSPIRED_FICTION"
  );
}

function isLocationType(value: unknown): value is LocationType {
  return value === "PUBLIC_LANDMARK" || value === "FUZZY_ZONE";
}

function isUnlockState(value: unknown): value is MapUnlockState {
  return value === "LOCKED" || value === "UNLOCKED" || value === "OWN";
}

function parseProvinceCluster(item: unknown): MapProvinceCluster {
  if (!isObjectRecord(item)) {
    throw new TypeError("Invalid province cluster item");
  }
  if (
    typeof item.province_code !== "string" ||
    typeof item.name !== "string" ||
    typeof item.story_count !== "number" ||
    typeof item.lat !== "number" ||
    typeof item.lng !== "number"
  ) {
    throw new TypeError("Invalid province cluster shape");
  }
  return {
    province_code: item.province_code,
    name: item.name,
    story_count: item.story_count,
    lat: item.lat,
    lng: item.lng,
  };
}

function parseCellCluster(item: unknown): MapCellCluster {
  if (!isObjectRecord(item)) {
    throw new TypeError("Invalid cell cluster item");
  }
  if (
    typeof item.h3 !== "string" ||
    typeof item.story_count !== "number" ||
    typeof item.lat !== "number" ||
    typeof item.lng !== "number" ||
    typeof item.label !== "string"
  ) {
    throw new TypeError("Invalid cell cluster shape");
  }
  return {
    h3: item.h3,
    story_count: item.story_count,
    lat: item.lat,
    lng: item.lng,
    label: item.label,
  };
}

function parseMapPin(item: unknown): MapPin {
  if (!isObjectRecord(item)) {
    throw new TypeError("Invalid map pin item");
  }
  if (
    typeof item.id !== "string" ||
    typeof item.slug !== "string" ||
    typeof item.title !== "string" ||
    !isStoryCategory(item.category) ||
    !isOriginDeclaration(item.origin_declaration) ||
    !isLocationType(item.location_type) ||
    typeof item.lat !== "number" ||
    typeof item.lng !== "number" ||
    typeof item.unlock_radius_m !== "number" ||
    typeof item.place_label !== "string" ||
    typeof item.ward_display_name !== "string" ||
    typeof item.province_code !== "string" ||
    !isUnlockState(item.unlock_state)
  ) {
    throw new TypeError("Invalid map pin shape");
  }
  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    category: item.category,
    origin_declaration: item.origin_declaration,
    location_type: item.location_type,
    lat: item.lat,
    lng: item.lng,
    unlock_radius_m: item.unlock_radius_m,
    place_label: item.place_label,
    ward_display_name: item.ward_display_name,
    province_code: item.province_code,
    unlock_state: item.unlock_state,
  };
}

/** Kiểm tra kiểu phản hồi `GET /map/clusters` cho cả 3 chế độ `province`, `cell`, `pins`. */
export function parseMapClustersResponse(data: unknown): MapClustersResponse {
  if (!isObjectRecord(data) || typeof data.mode !== "string") {
    throw new TypeError("Invalid /map/clusters response");
  }
  if (data.mode === "province" && Array.isArray(data.clusters)) {
    return {
      mode: "province",
      clusters: data.clusters.map(parseProvinceCluster),
    };
  }
  if (data.mode === "cell" && Array.isArray(data.clusters)) {
    return {
      mode: "cell",
      clusters: data.clusters.map(parseCellCluster),
    };
  }
  if (
    data.mode === "pins" &&
    Array.isArray(data.pins) &&
    typeof data.truncated === "boolean"
  ) {
    return {
      mode: "pins",
      pins: data.pins.map(parseMapPin),
      truncated: data.truncated,
    };
  }
  throw new TypeError("Unsupported /map/clusters response mode");
}

export type MapClustersFetcher = (
  queryString: string,
  signal: AbortSignal,
) => Promise<MapClustersResponse>;

export interface DebouncedViewportController {
  schedule(
    viewport: MapViewportState,
    filters: Pick<MapFiltersState, "category" | "sort">,
    callbacks: {
      readonly onStart?: () => void;
      readonly onSuccess: (data: MapClustersResponse) => void;
      readonly onError: (error: unknown) => void;
    },
    immediate?: boolean,
  ): void;
  cancel(): void;
}

/**
 * Bộ điều phối debounce 250ms + hủy yêu cầu đang bay qua `AbortController` (docs/15 S2-01 & S2-05).
 * Tách thành hàm thuần để kiểm thử đơn vị bằng Vitest mà không cần môi trường React Native.
 */
export function createDebouncedViewportFetcher(
  fetcher: MapClustersFetcher,
  debounceMs: number = VIEWPORT_DEBOUNCE_MS,
): DebouncedViewportController {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;
  let requestSequence = 0;

  function cancel(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (activeController !== null) {
      activeController.abort();
      activeController = null;
    }
  }

  function schedule(
    viewport: MapViewportState,
    filters: Pick<MapFiltersState, "category" | "sort">,
    callbacks: {
      readonly onStart?: () => void;
      readonly onSuccess: (data: MapClustersResponse) => void;
      readonly onError: (error: unknown) => void;
    },
    immediate = false,
  ): void {
    cancel();

    const seq = requestSequence + 1;
    requestSequence = seq;
    const queryString = buildMapClustersQuery(viewport, filters);

    const runFetch = () => {
      timer = null;
      const controller = new AbortController();
      activeController = controller;
      callbacks.onStart?.();

      void fetcher(queryString, controller.signal)
        .then((response) => {
          if (controller.signal.aborted || seq !== requestSequence) return;
          activeController = null;
          callbacks.onSuccess(response);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted || seq !== requestSequence) return;
          activeController = null;
          callbacks.onError(error);
        });
    };

    if (immediate || debounceMs <= 0) {
      runFetch();
    } else {
      timer = setTimeout(runFetch, debounceMs);
    }
  }

  return { schedule, cancel };
}

export interface UseMapViewportOptions {
  readonly filters: Pick<MapFiltersState, "category" | "sort">;
  readonly fetchClusters: MapClustersFetcher;
  readonly debounceMs?: number;
  readonly initialCamera?: MapCameraState;
}

export interface FlyToTarget {
  readonly lat: number;
  readonly lng: number;
  readonly zoom?: number;
}

export interface UseMapViewportResult {
  readonly camera: MapCameraState;
  readonly viewport: MapViewportState;
  readonly data: MapClustersResponse | null;
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly onRegionDidChange: (
    bbox: MapViewportBbox,
    zoom: number,
    center?: readonly [number, number],
  ) => void;
  readonly flyTo: (target: FlyToTarget) => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly resetCamera: () => void;
  readonly refetch: () => void;
}

function extractViewportErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.userMessage;
  }
  return "Chưa tải được dữ liệu bản đồ lúc này. Bạn thử kéo lại hoặc bấm Tải lại nhé.";
}

/**
 * Hook quản lý khung nhìn bản đồ (camera + bbox + zoom), debounce 250ms và hủy yêu cầu cũ
 * mỗi khi người dùng kéo bản đồ hoặc đổi bộ lọc danh mục/sắp xếp.
 */
export function useMapViewport(options: UseMapViewportOptions): UseMapViewportResult {
  const {
    filters,
    fetchClusters,
    debounceMs = VIEWPORT_DEBOUNCE_MS,
    initialCamera = { center: DEFAULT_MAP_CAMERA.center, zoom: DEFAULT_MAP_CAMERA.zoom },
  } = options;

  const [camera, setCamera] = useState<MapCameraState>(() => ({
    center: clampCenterToVietnam(initialCamera.center[0], initialCamera.center[1]),
    zoom: clampMapZoom(initialCamera.zoom),
  }));

  const [viewport, setViewport] = useState<MapViewportState>(() => ({
    bbox: computeViewportBboxFromCamera(initialCamera.center, initialCamera.zoom),
    zoom: clampMapZoom(initialCamera.zoom),
  }));

  const [data, setData] = useState<MapClustersResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { category, sort } = filters;

  const fetcherRef = useRef<MapClustersFetcher>(fetchClusters);
  fetcherRef.current = fetchClusters;

  const controllerRef = useRef<DebouncedViewportController | null>(null);
  const hasLoadedOnceRef = useRef<boolean>(false);

  const runSchedule = useCallback(
    (
      nextViewport: MapViewportState,
      nextCategory: MapFiltersState["category"],
      nextSort: MapFiltersState["sort"],
      immediate: boolean,
    ) => {
      const controller = controllerRef.current;
      if (controller === null) return;

      controller.schedule(
        nextViewport,
        { category: nextCategory, sort: nextSort },
        {
          onStart: () => {
            setIsLoading(true);
            setErrorMessage(null);
          },
          onSuccess: (nextData) => {
            setData(nextData);
            setIsLoading(false);
            setErrorMessage(null);
          },
          onError: (error) => {
            setIsLoading(false);
            setErrorMessage(extractViewportErrorMessage(error));
          },
        },
        immediate,
      );
    },
    [],
  );

  useEffect(() => {
    const controller = createDebouncedViewportFetcher(
      (query, signal) => fetcherRef.current(query, signal),
      debounceMs,
    );
    controllerRef.current = controller;
    return () => {
      controller.cancel();
      controllerRef.current = null;
    };
  }, [debounceMs]);

  useEffect(() => {
    const isFirstLoad = !hasLoadedOnceRef.current;
    hasLoadedOnceRef.current = true;
    runSchedule(viewport, category, sort, isFirstLoad);
  }, [viewport, category, sort, runSchedule]);

  const onRegionDidChange = useCallback(
    (bbox: MapViewportBbox, zoom: number, center?: readonly [number, number]) => {
      const clampedZoom = clampMapZoom(zoom);
      const nextCenter =
        center !== undefined
          ? clampCenterToVietnam(center[0], center[1])
          : clampCenterToVietnam((bbox.minLng + bbox.maxLng) / 2, (bbox.minLat + bbox.maxLat) / 2);

      setCamera({ center: nextCenter, zoom: clampedZoom });
      setViewport({ bbox, zoom: clampedZoom });
    },
    [],
  );

  const flyTo = useCallback((target: FlyToTarget) => {
    setCamera((prev) => {
      const nextZoom = clampMapZoom(target.zoom ?? prev.zoom);
      const nextCenter = clampCenterToVietnam(target.lng, target.lat);
      setViewport({
        bbox: computeViewportBboxFromCamera(nextCenter, nextZoom),
        zoom: nextZoom,
      });
      return { center: nextCenter, zoom: nextZoom };
    });
  }, []);

  const zoomIn = useCallback(() => {
    setCamera((prev) => {
      const nextZoom = clampMapZoom(prev.zoom + 2);
      setViewport({
        bbox: computeViewportBboxFromCamera(prev.center, nextZoom),
        zoom: nextZoom,
      });
      return { ...prev, zoom: nextZoom };
    });
  }, []);

  const zoomOut = useCallback(() => {
    setCamera((prev) => {
      const nextZoom = clampMapZoom(prev.zoom - 2);
      setViewport({
        bbox: computeViewportBboxFromCamera(prev.center, nextZoom),
        zoom: nextZoom,
      });
      return { ...prev, zoom: nextZoom };
    });
  }, []);

  const resetCamera = useCallback(() => {
    const nextCamera: MapCameraState = {
      center: DEFAULT_MAP_CAMERA.center,
      zoom: DEFAULT_MAP_CAMERA.zoom,
    };
    setCamera(nextCamera);
    setViewport({
      bbox: computeViewportBboxFromCamera(nextCamera.center, nextCamera.zoom),
      zoom: nextCamera.zoom,
    });
  }, []);

  const refetch = useCallback(() => {
    runSchedule(viewport, category, sort, true);
  }, [viewport, category, sort, runSchedule]);

  return {
    camera,
    viewport,
    data,
    isLoading,
    errorMessage,
    onRegionDidChange,
    flyTo,
    zoomIn,
    zoomOut,
    resetCamera,
    refetch,
  };
}
