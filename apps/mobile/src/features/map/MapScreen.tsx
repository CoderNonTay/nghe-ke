import {
  type AntiqueMapArtStyle,
  buildLanternTrails,
  computeCanonicalPassportSummary,
  computeFogLightingState,
  DEFAULT_MAP_LAYER_VISIBILITY,
  type FogLightingState,
  getVietnamCanhInfo,
  type LanternTrail,
  type LanternTrailStop,
  type MapLayerVisibility,
  type RetentionPassportEntry,
  type RetentionStoryInput,
  SOVEREIGNTY_LABELS,
  type StoryCategory,
  VIETNAM_PROVINCES,
  type VietnamCanhInfo,
} from "@nghe-ke/shared";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Line } from "react-native-svg";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { EdgeFadeScrollView } from "../../components/EdgeFadeScrollView";
import { SpringBottomSheet } from "../../components/SpringBottomSheet";
import { SpringReveal } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { getSharedApiClient } from "../../lib/api-client";
import { authStore, POLICY_VERSIONS } from "../../lib/auth-store";
import { isNonProdRuntime } from "../../lib/runtime-api-config";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  MINI_DOCK_CLEARANCE_PX,
  MONOGRAPH_METRICS,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import {
  DEFAULT_SHEET_DETENT,
  type SheetDetent,
} from "../../theme/motion";
import { useThemeControl } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { useOptionalAudioPlayer } from "../audio";
import { LocationBlockedSheet } from "../location/LocationBlockedSheet";
import { LocationRationaleSheet } from "../location/LocationRationaleSheet";
import {
  createRuntimeLocationAdapter,
  type GpsFix,
  useLocationPermission,
} from "../location/useLocationPermission";
import { NightOracleModal } from "../quests/NightOracleModal";
import { TrailProgressBar } from "../quests/TrailProgressBar";
import { PreviewSheet } from "../story/PreviewSheet";
import {
  computeDistanceToStory,
  type StoryPreview,
  type UserCoordinates,
} from "../story/useReaderPrefs";
import { AntiqueUserBeaconGlyph } from "./AntiqueVignetteGlyph";
import {
  PROVINCE_CARTOGRAPHY,
  type ProvinceCartographyFeature,
  type SovereigntyAnchor,
} from "./cartography/vietnam-cartography";
import {
  buildUnlockCirclesFeatureCollection,
  type GeoJsonFeatureCollection,
  type GeoJsonPolygon,
  type UnlockCircleFeatureProperties,
} from "./circle-polygon";
import {
  CURATED_SHOWCASE_STORIES,
  type CuratedShowcaseStory,
  filterShowcaseStories,
  findCuratedHookForPin,
  resolveShowcaseStoryTarget,
} from "./curated-showcase";
import { ExplorerToolsSheet } from "./ExplorerToolsSheet";
import { FilterChips } from "./FilterChips";
import {
  MapSearchBox,
  MapSearchResultsDropdown,
  type SearchResultFilter,
} from "./MapSearchBox";
import {
  hasDismissedFirstStepHint,
  markFirstStepHintDismissed,
} from "./map-hint";
import { MapSettingsSheet } from "./MapSettingsSheet";
import {
  type PlaceSearchResult,
  searchPlaces,
  searchVietnamOnlinePlaces,
  type WardSearchEntry,
} from "./place-search";
import {
  buildStagingMockFixFromState,
  getStagingMockGpsState,
  StagingMockGpsSheet,
  useStagingMockGps,
} from "./StagingMockGpsSheet";
import nghekeDayStyle from "./style/ngheke-day.json";
import nghekeNightStyle from "./style/ngheke-night.json";
import {
  filterPinsByUnlockState,
  type MapCellCluster,
  type MapClustersResponse,
  type MapPin,
  type MapProvinceCluster,
  type MapQuerySort,
  type MapViewportBbox,
  useMapFilters,
} from "./useMapFilters";
import {
  DEFAULT_MAP_CAMERA,
  INITIAL_FOCUS_CAMERA,
  type MapCameraState,
  type MapClustersFetcher,
  useMapViewport,
} from "./useMapViewport";
import { type MapPitchMode, VietnamGeoMap2D } from "./VietnamGeoMap2D";

export type MapStyleMode = "night" | "day";

export const MAP_STYLES: Readonly<Record<MapStyleMode, unknown>> = Object.freeze({
  night: nghekeNightStyle,
  day: nghekeDayStyle,
});

export const OSM_ATTRIBUTION_TEXT = "© OpenStreetMap contributors";
export const ZOOM_TO_PINS_LEVEL = 14.5;

export interface NativeMapRenderPropsAdditions {
  readonly artStyle: AntiqueMapArtStyle;
  readonly mapLayers: MapLayerVisibility;
  readonly bearingDeg: number;
  readonly paused: boolean;
  readonly onChangeMapLayers: (next: MapLayerVisibility) => void;
  readonly onBearingChange: (bearingDeg: number) => void;
}

export interface MapScreenPropsAdditions {
  readonly onOpenProvinceGazetteer?: (provinceCode: string) => void;
  readonly requestedLandmarkFocus?: {
    readonly lat: number;
    readonly lng: number;
    readonly name: string;
    readonly summary?: string;
    readonly provinceCode: string;
  } | null;
}

export interface NativeMapRenderProps extends NativeMapRenderPropsAdditions {
  readonly styleJson: unknown;
  readonly styleMode: MapStyleMode;
  readonly pitchMode: MapPitchMode;
  readonly camera: MapCameraState;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly maxBounds: typeof DEFAULT_MAP_CAMERA.maxBounds;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly topSafeInset: number;
  readonly bottomSafeInset: number;
  readonly data: MapClustersResponse | null;
  readonly visiblePins: readonly MapPin[];
  readonly selectedPinId: string | null;
  readonly selectedProvinceCode: string | null;
  readonly userFix: GpsFix | null;
  readonly isMockGps: boolean;
  readonly fogState: FogLightingState;
  readonly activeTrail: LanternTrail | null;
  readonly canhInfo: VietnamCanhInfo;
  readonly unlockCirclesGeoJson: GeoJsonFeatureCollection<
    GeoJsonPolygon,
    UnlockCircleFeatureProperties
  >;
  readonly onRegionDidChange: (
    bbox: MapViewportBbox,
    zoom: number,
    center?: readonly [number, number],
  ) => void;
  readonly onSelectProvince?: (province: ProvinceCartographyFeature) => void;
  readonly onSelectProvinceCluster: (cluster: MapProvinceCluster) => void;
  readonly onSelectCellCluster: (cluster: MapCellCluster) => void;
  readonly onSelectPin: (pin: MapPin) => void;
  readonly onFlyToIsland: (anchor: SovereigntyAnchor) => void;
  readonly onMapInteract?: () => void;
}

export interface MapScreenProps extends MapScreenPropsAdditions {
  readonly fetchClusters: MapClustersFetcher;
  readonly fetchStoryPreview: (storyId: string, signal: AbortSignal) => Promise<StoryPreview>;
  readonly userLocation?: UserCoordinates | null;
  readonly userDomLuaBalance?: number | null;
  readonly wards?: readonly WardSearchEntry[];
  readonly nationalStories?: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string>;
  readonly passportEntries?: readonly RetentionPassportEntry[];
  readonly extraUnlockedProvinceCodes?: ReadonlySet<string> | readonly string[];
  readonly dailyStreak?: number;
  readonly dailyCheckinClaimed?: boolean;
  readonly dailyCheckinBusy?: boolean;
  readonly initialPitchMode?: MapPitchMode;
  readonly requestedProvinceCode?: string | null;
  readonly paused?: boolean;
  readonly onPressDailyCheckin?: () => void;
  readonly onRequireAuth?: (onSignedIn: () => void) => boolean;
  readonly onOpenReader: (storyId: string) => void;
  readonly onUnlockGps?: (story: StoryPreview) => void | Promise<void>;
  readonly onUnlockDomLua?: (story: StoryPreview) => void | Promise<void>;
  readonly onPressAuthor?: (authorId: string) => void;
  readonly onUserFixChange?: (fix: GpsFix | null) => void;
  /** Cổng gắn renderer bản đồ 2.5D/3D (`VietnamGeoMap2D`); nếu bỏ trống vẫn dùng trực tiếp `VietnamGeoMap2D`. */
  readonly renderNativeMap?: (props: NativeMapRenderProps) => ReactNode;
}

const MAP_SORT_SEGMENTS: readonly { readonly value: MapQuerySort; readonly label: string }[] = [
  { value: "hot", label: "Nổi bật" },
  { value: "new", label: "Mới nhất" },
];

const PROVINCE_NAME_BY_CODE = new Map<string, string>(
  VIETNAM_PROVINCES.map((province) => [province.code, province.name]),
);

function retentionStoryToMapPin(
  story: RetentionStoryInput,
  unlockedIds?: ReadonlySet<string>,
): MapPin {
  const isUnlocked =
    unlockedIds?.has(story.id) ||
    (story.unlock_state !== undefined && story.unlock_state !== "LOCKED") ||
    (story.viewer !== undefined && story.viewer.unlock_state !== "LOCKED");
  return {
    id: story.id,
    slug: story.slug,
    title: story.title,
    category: story.category,
    origin_declaration: story.origin_declaration ?? "ORAL_FOLKLORE",
    location_type: story.location_type ?? "FUZZY_ZONE",
    lat: story.lat,
    lng: story.lng,
    unlock_radius_m: story.unlock_radius_m ?? 300,
    place_label: story.place_label ?? story.province_name ?? "Việt Nam",
    ward_display_name: story.ward_display_name ?? story.ward_or_commune_name ?? "Phường trung tâm",
    province_code: story.province_code,
    unlock_state: isUnlocked ? "UNLOCKED" : "LOCKED",
  };
}

function getCategoryLabelVi(category: StoryCategory): string {
  switch (category) {
    case "CULTURE_HISTORY":
      return "Văn hóa";
    case "STREET_LIFE":
      return "Phố phường";
    case "LEGEND_MYSTERY":
      return "Bí ẩn";
  }
}

/**
 * Màn hình Bản Đồ trung tâm của Nghe Kể (Cartographic Editorial Monograph):
 * - Bản đồ địa lý 2D phẳng (`VietnamGeoMap2D`, `pitch = 0°`), 34 tỉnh/thành + Hoàng Sa & Trường Sa luôn hiển thị.
 * - Thanh nổi trên cùng gọn <= 104px (OpenUI 2771494592 / 2988137717), ngăn kéo 3 nấc mặc định `collapsed` (>= 72% bản đồ thoáng).
 * - Chủ động xin quyền vị trí OS 1 lần mỗi phiên khi mở Bản Đồ và nạp sẵn tọa độ GPS duy nhất lên bản đồ.
 */
export function MapScreen({
  fetchClusters,
  fetchStoryPreview,
  userLocation = null,
  userDomLuaBalance = null,
  wards,
  nationalStories,
  unlockedStoryIds,
  passportEntries = [],
  extraUnlockedProvinceCodes,
  dailyStreak = 0,
  dailyCheckinClaimed = false,
  dailyCheckinBusy = false,
  requestedProvinceCode = null,
  requestedLandmarkFocus = null,
  paused: pausedProp = false,
  onPressDailyCheckin,
  onRequireAuth,
  onOpenReader,
  onUnlockGps,
  onUnlockDomLua,
  onPressAuthor,
  onUserFixChange,
  onOpenProvinceGazetteer,
  renderNativeMap,
}: MapScreenProps) {
  const systemScheme = useColorScheme();
  const themeControl = useThemeControl();
  const [styleMode, setStyleMode] = useState<MapStyleMode>(() =>
    themeControl.overrideMode ?? (systemScheme === "dark" ? "night" : "day"),
  );
  const [mapLayers, setMapLayers] = useState<MapLayerVisibility>(DEFAULT_MAP_LAYER_VISIBILITY);
  const [explorerToolsOpen, setExplorerToolsOpen] = useState<boolean>(false);
  const [mapSettingsOpen, setMapSettingsOpen] = useState<boolean>(false);
  const [hintDismissed, setHintDismissed] = useState<boolean>(() => hasDismissedFirstStepHint());
  const [bearingDeg, setBearingDeg] = useState<number>(0);
  const [sheetDetent, setSheetDetent] = useState<SheetDetent>(DEFAULT_SHEET_DETENT);
  const [topOverlayHeight, setTopOverlayHeight] = useState<number>(92);
  const [canvasSize, setCanvasSize] = useState<{ readonly width: number; readonly height: number }>({
    width: 390,
    height: 844,
  });
  const [selectedProvinceCode, setSelectedProvinceCode] = useState<string | null>(null);
  const [selectedLandmarkPlace, setSelectedLandmarkPlace] = useState<PlaceSearchResult | null>(null);
  const [mockGpsSheetVisible, setMockGpsSheetVisible] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState<boolean>(false);
  const [searchKindFilter, setSearchKindFilter] = useState<SearchResultFilter>("ALL");
  const [onlineSearchResults, setOnlineSearchResults] = useState<readonly PlaceSearchResult[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState<boolean>(false);
  const [oracleOpen, setOracleOpen] = useState<boolean>(false);
  const [activeTrailId, setActiveTrailId] = useState<string | null>(null);

  const hasUserMovedMapRef = useRef<boolean>(false);
  const lastLocateToggleRef = useRef<"gps" | "vn">("vn");

  // Trạng thái ngăn kéo đọc thử
  const [selectedPin, setSelectedPin] = useState<MapPin | null>(null);
  const [previewData, setPreviewData] = useState<StoryPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewAbort, setPreviewAbort] = useState<AbortController | null>(null);

  const nonProd = isNonProdRuntime();
  const stagingMock = useStagingMockGps();
  const audioPlayer = useOptionalAudioPlayer();
  const hasMiniAudioDock = LT_AUDIO_ENABLED && Boolean(audioPlayer?.activeTrack);
  const miniDockOffset = hasMiniAudioDock ? MINI_DOCK_CLEARANCE_PX : 0;

  const locationAdapter = useMemo(() => createRuntimeLocationAdapter(), []);
  const locationPermission = useLocationPermission({
    adapter: locationAdapter,
    isAuthenticated: () => authStore.getState().status === "authenticated",
    onConsentGranted: async (consentType) => {
      await getSharedApiClient().request("/me/consents", {
        method: "POST",
        auth: true,
        body: {
          consent_type: consentType,
          policy_version: POLICY_VERSIONS[consentType],
          granted: true,
        },
      });
    },
  });

  const { filters, setCategory, setSort, setUnlockState } = useMapFilters({
    onRequireAuth,
  });

  const {
    camera,
    viewport,
    data,
    isLoading,
    errorMessage,
    onRegionDidChange,
    flyTo,
    resetCamera,
    refetch,
  } = useMapViewport({
    filters,
    fetchClusters,
    initialCamera: {
      center: INITIAL_FOCUS_CAMERA.center,
      zoom: INITIAL_FOCUS_CAMERA.zoom,
    },
  });

  // Đồng bộ nếu ThemeProvider đổi mode từ Hồ Sơ hoặc Cài đặt bản đồ
  useEffect(() => {
    if (themeControl.overrideMode !== null) {
      setStyleMode(themeControl.overrideMode);
    } else {
      setStyleMode(systemScheme === "dark" ? "night" : "day");
    }
  }, [systemScheme, themeControl.overrideMode]);

  // Xin quyền vị trí OS 1 lần mỗi phiên khi mở Bản Đồ & tải sẵn GPS lên bản đồ 2D
  const initLocationRef = useRef(locationPermission.initializeOnMapMount);
  initLocationRef.current = locationPermission.initializeOnMapMount;
  const flyToRef = useRef(flyTo);
  flyToRef.current = flyTo;

  useEffect(() => {
    let active = true;
    void initLocationRef.current({ autoRequest: true }).then((locState) => {
      if (!active) return;
      if (
        locState.phase === "granted" &&
        locState.fix !== null &&
        !hasUserMovedMapRef.current &&
        !getStagingMockGpsState().enabled
      ) {
        flyToRef.current({
          lat: locState.fix.lat,
          lng: locState.fix.lng,
          zoom: Math.max(15.2, INITIAL_FOCUS_CAMERA.zoom),
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!requestedProvinceCode) return;
    const cartographyMatch = PROVINCE_CARTOGRAPHY.find(
      (p) => p.code === requestedProvinceCode,
    );
    const sharedMatch = VIETNAM_PROVINCES.find((p) => p.code === requestedProvinceCode);
    const target = cartographyMatch ?? sharedMatch;
    if (!target) return;

    hasUserMovedMapRef.current = true;
    setSelectedLandmarkPlace(null);
    setSelectedProvinceCode(target.code);
    flyToRef.current({
      lat: target.centerLat,
      lng: target.centerLng,
      zoom: 8.6,
    });
  }, [requestedProvinceCode]);

  useEffect(() => {
    if (!requestedLandmarkFocus) return;
    hasUserMovedMapRef.current = true;
    const provName =
      PROVINCE_NAME_BY_CODE.get(requestedLandmarkFocus.provinceCode) ?? "Việt Nam";
    setSelectedProvinceCode(requestedLandmarkFocus.provinceCode);
    setSelectedLandmarkPlace({
      code: `gaz-${requestedLandmarkFocus.provinceCode}-${requestedLandmarkFocus.name}`,
      name: requestedLandmarkFocus.name,
      lat: requestedLandmarkFocus.lat,
      lng: requestedLandmarkFocus.lng,
      subtitle: `${provName} · ${requestedLandmarkFocus.summary ?? "Danh thắng"}`,
      targetZoom: 14.5,
      kind: "landmark",
      provinceCode: requestedLandmarkFocus.provinceCode,
    });
    flyToRef.current({
      lat: requestedLandmarkFocus.lat,
      lng: requestedLandmarkFocus.lng,
      zoom: 14.5,
    });
  }, [requestedLandmarkFocus]);

  // Chỉ giữ duy nhất 1 tọa độ hiện tại trong RAM (Quy tắc 5)
  const effectiveFix = useMemo<GpsFix | null>(() => {
    if (nonProd && stagingMock.enabled) {
      const mockFix = buildStagingMockFixFromState(stagingMock);
      if (mockFix !== null) return mockFix;
    }
    if (locationPermission.state.fix !== null) {
      return locationPermission.state.fix;
    }
    if (userLocation !== null) {
      return {
        lat: userLocation.lat,
        lng: userLocation.lng,
        accuracy_m: 15,
        is_mock: false,
        timestampMs: Date.now(),
      };
    }
    return null;
  }, [nonProd, stagingMock, locationPermission.state.fix, userLocation]);

  useEffect(() => {
    onUserFixChange?.(effectiveFix);
  }, [effectiveFix, onUserFixChange]);

  const effectiveUserLocation = useMemo<UserCoordinates | null>(
    () =>
      effectiveFix !== null
        ? { lat: effectiveFix.lat, lng: effectiveFix.lng }
        : null,
    [effectiveFix],
  );

  const isMockGpsActive = nonProd && stagingMock.enabled;

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = SURFACE_LAYERS[styleMode];
  const seaBackground = styleMode === "night" ? "#14110F" : "#E4DDD0";

  const rawPins = useMemo<readonly MapPin[]>(() => {
    return data !== null && data.mode === "pins" ? data.pins : [];
  }, [data]);

  const { pins: visiblePins, statusFilterDisabled } = useMemo(
    () => filterPinsByUnlockState(rawPins, filters.unlockState, viewport.zoom),
    [rawPins, filters.unlockState, viewport.zoom],
  );

  const unlockCirclesGeoJson = useMemo(
    () => buildUnlockCirclesFeatureCollection(visiblePins),
    [visiblePins],
  );

  const showcaseItems = useMemo(
    () => filterShowcaseStories(filters.category),
    [filters.category],
  );

  const handleMapInteract = useCallback(() => {
    if (!hintDismissed) {
      markFirstStepHintDismissed();
      setHintDismissed(true);
    }
  }, [hintDismissed]);

  const handleSelectThemeOverride = useCallback(
    (nextMode: "day" | "night" | null) => {
      themeControl.setOverrideMode(nextMode);
      setStyleMode(nextMode ?? (systemScheme === "dark" ? "night" : "day"));
    },
    [systemScheme, themeControl],
  );

  const handleRegionDidChange = useCallback(
    (bbox: MapViewportBbox, zoom: number, center?: readonly [number, number]) => {
      hasUserMovedMapRef.current = true;
      handleMapInteract();
      onRegionDidChange(bbox, zoom, center);
    },
    [handleMapInteract, onRegionDidChange],
  );

  const handleOpenPinPreview = useCallback(
    (pin: MapPin, fallbackPreview?: StoryPreview) => {
      previewAbort?.abort();
      markFirstStepHintDismissed();
      setHintDismissed(true);

      if (fallbackPreview !== undefined && pin.id.startsWith("showcase-")) {
        setPreviewAbort(null);
        setSelectedPin(pin);
        setPreviewData(fallbackPreview);
        setPreviewError(null);
        setPreviewLoading(false);
        return;
      }

      const controller = new AbortController();
      setPreviewAbort(controller);
      setSelectedPin(pin);
      setPreviewData(null);
      setPreviewError(null);
      setPreviewLoading(true);

      void fetchStoryPreview(pin.id, controller.signal)
        .then((loaded) => {
          if (controller.signal.aborted) return;
          setPreviewData(loaded);
          setPreviewLoading(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          if (fallbackPreview !== undefined) {
            setPreviewData(fallbackPreview);
            setPreviewLoading(false);
            setPreviewError(null);
            return;
          }
          setPreviewLoading(false);
          setPreviewError("Chưa tải được đoạn đọc thử của câu chuyện này. Bạn thử lại nhé.");
        });
    },
    [fetchStoryPreview, previewAbort],
  );

  const handleOpenShowcaseCard = useCallback(
    (item: CuratedShowcaseStory) => {
      hasUserMovedMapRef.current = true;
      flyTo({ lat: item.pin.lat, lng: item.pin.lng, zoom: Math.max(camera.zoom, 13.5) });
      handleOpenPinPreview(item.pin, item.preview);
    },
    [camera.zoom, flyTo, handleOpenPinPreview],
  );

  const handleClosePreview = useCallback(() => {
    previewAbort?.abort();
    setPreviewAbort(null);
    setSelectedPin(null);
    setPreviewData(null);
    setPreviewError(null);
    setPreviewLoading(false);
  }, [previewAbort]);

  const handleSelectPlace = useCallback(
    (place: PlaceSearchResult) => {
      hasUserMovedMapRef.current = true;
      setSearchQuery(place.name);
      setSearchDropdownOpen(false);
      Keyboard?.dismiss?.();
      setSelectedProvinceCode(
        place.provinceCode ?? (place.kind === "province" ? place.code : null),
      );
      if (place.kind === "landmark") {
        setSelectedLandmarkPlace(place);
        flyTo({ lat: place.lat, lng: place.lng, zoom: Math.max(place.targetZoom, 14.2) });
      } else {
        setSelectedLandmarkPlace(null);
        flyTo({ lat: place.lat, lng: place.lng, zoom: place.targetZoom });
      }
    },
    [flyTo],
  );

  const handleSelectProvince = useCallback(
    (province: ProvinceCartographyFeature) => {
      hasUserMovedMapRef.current = true;
      handleMapInteract();
      setSelectedProvinceCode(province.code);
      flyTo({
        lat: province.centerLat,
        lng: province.centerLng,
        zoom: Math.max(camera.zoom, 9.5),
      });
    },
    [camera.zoom, flyTo, handleMapInteract],
  );

  const handleSelectProvinceCluster = useCallback(
    (cluster: MapProvinceCluster) => {
      hasUserMovedMapRef.current = true;
      handleMapInteract();
      setSelectedProvinceCode(cluster.province_code);
      flyTo({ lat: cluster.lat, lng: cluster.lng, zoom: 12.2 });
    },
    [flyTo, handleMapInteract],
  );

  const handleSelectCellCluster = useCallback(
    (cluster: MapCellCluster) => {
      hasUserMovedMapRef.current = true;
      handleMapInteract();
      flyTo({ lat: cluster.lat, lng: cluster.lng, zoom: ZOOM_TO_PINS_LEVEL });
    },
    [flyTo, handleMapInteract],
  );

  const handleZoomToPins = useCallback(() => {
    hasUserMovedMapRef.current = true;
    handleMapInteract();
    flyTo({
      lat: camera.center[1],
      lng: camera.center[0],
      zoom: ZOOM_TO_PINS_LEVEL,
    });
  }, [camera.center, flyTo, handleMapInteract]);

  const handleFlyToIsland = useCallback(
    (anchor: SovereigntyAnchor) => {
      hasUserMovedMapRef.current = true;
      handleMapInteract();
      setSelectedProvinceCode(anchor.provinceCode);
      flyTo({ lat: anchor.lat, lng: anchor.lng, zoom: 8.5 });
    },
    [flyTo, handleMapInteract],
  );

  const handleLocateOrOverviewPress = useCallback(() => {
    hasUserMovedMapRef.current = true;
    handleMapInteract();
    if (effectiveFix !== null) {
      const isNearUser =
        Math.abs(camera.center[0] - effectiveFix.lng) < 0.03 &&
        Math.abs(camera.center[1] - effectiveFix.lat) < 0.03 &&
        camera.zoom >= 11.5;
      if (isNearUser) {
        lastLocateToggleRef.current = "vn";
        setSelectedProvinceCode(null);
        setSelectedLandmarkPlace(null);
        resetCamera();
        return;
      }
      lastLocateToggleRef.current = "gps";
      flyTo({
        lat: effectiveFix.lat,
        lng: effectiveFix.lng,
        zoom: Math.max(camera.zoom, 14.5),
      });
      if (!isMockGpsActive) {
        void locationPermission.refreshPermissionStatus();
      }
      return;
    }
    if (lastLocateToggleRef.current === "gps" && camera.zoom > 6.5) {
      lastLocateToggleRef.current = "vn";
      setSelectedProvinceCode(null);
      setSelectedLandmarkPlace(null);
      resetCamera();
      return;
    }
    lastLocateToggleRef.current = "gps";
    void locationPermission.startScanIntent().then((next) => {
      if (next.phase === "granted" && next.fix !== null) {
        flyTo({ lat: next.fix.lat, lng: next.fix.lng, zoom: Math.max(camera.zoom, 14.5) });
      }
    });
  }, [
    camera.center,
    camera.zoom,
    effectiveFix,
    flyTo,
    handleMapInteract,
    isMockGpsActive,
    locationPermission,
    resetCamera,
  ]);

  const handleOpenLocationAction = useCallback(() => {
    if (
      locationPermission.state.phase === "blocked" ||
      locationPermission.state.phase === "approximate"
    ) {
      locationPermission.openBlockedSheet();
      return;
    }
    void locationPermission.startScanIntent().then((next) => {
      if (next.phase === "granted" && next.fix !== null) {
        flyTo({ lat: next.fix.lat, lng: next.fix.lng, zoom: Math.max(camera.zoom, 14.5) });
      }
    });
  }, [camera.zoom, flyTo, locationPermission]);

  const handleCanvasLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setCanvasSize({ width, height });
    }
  }, []);

  const showSearchDropdown = searchDropdownOpen;
  const trimmedSearchQuery = searchQuery.trim();
  const offlineSearchResults = useMemo(() => {
    if (!showSearchDropdown || trimmedSearchQuery.length === 0) return [];
    const raw = searchPlaces(trimmedSearchQuery, {
      wards,
      stories: nationalStories,
      limit: searchKindFilter === "ALL" ? 18 : 200,
    });
    if (searchKindFilter === "ALL") return raw;
    return raw.filter((item) => item.kind === searchKindFilter);
  }, [nationalStories, searchKindFilter, showSearchDropdown, trimmedSearchQuery, wards]);

  // Bổ sung tìm kiếm địa chỉ / con phố trực tuyến phạm vi Việt Nam khi đang mở khung tìm kiếm (TD-63)
  useEffect(() => {
    if (!showSearchDropdown || trimmedSearchQuery.length < 2) {
      setOnlineSearchResults([]);
      setIsSearchingOnline(false);
      return;
    }
    if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) {
      return;
    }
    const controller = new AbortController();
    setIsSearchingOnline(true);
    const timer = setTimeout(() => {
      void searchVietnamOnlinePlaces(trimmedSearchQuery, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) {
            setOnlineSearchResults(hits);
            setIsSearchingOnline(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setOnlineSearchResults([]);
            setIsSearchingOnline(false);
          }
        });
    }, 320);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [showSearchDropdown, trimmedSearchQuery]);

  const searchResults = useMemo(() => {
    const filteredOnline =
      searchKindFilter === "ALL"
        ? onlineSearchResults
        : onlineSearchResults.filter((hit) => hit.kind === searchKindFilter);
    if (filteredOnline.length === 0) return offlineSearchResults.slice(0, 18);
    const seen = new Set(offlineSearchResults.map((item) => item.name.toLowerCase()));
    const merged = [...offlineSearchResults];
    for (const hit of filteredOnline) {
      if (!seen.has(hit.name.toLowerCase())) {
        seen.add(hit.name.toLowerCase());
        merged.push(hit);
      }
    }
    return merged.slice(0, 18);
  }, [offlineSearchResults, onlineSearchResults, searchKindFilter]);

  const handleTopOverlayLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (showSearchDropdown) return;
      const nextHeight = Math.ceil(event.nativeEvent.layout.height);
      if (nextHeight > 0) {
        setTopOverlayHeight(Math.min(nextHeight, MONOGRAPH_METRICS.mapTopBarMaxHeight));
      }
    },
    [showSearchDropdown],
  );

  const selectedProvinceName =
    selectedProvinceCode !== null ? (PROVINCE_NAME_BY_CODE.get(selectedProvinceCode) ?? null) : null;

  const storyCount =
    data?.mode === "pins"
      ? visiblePins.length
      : data?.mode === "cell" || data?.mode === "province"
        ? data.clusters.reduce((sum, item) => sum + item.story_count, 0)
        : showcaseItems.length;

  const freeNearbyCount = useMemo(() => {
    if (!effectiveUserLocation) return 0;
    const pool = data?.mode === "pins" && visiblePins.length > 0 ? visiblePins : showcaseItems.map((s) => s.pin);
    return pool.filter((pin) => {
      if (pin.unlock_state !== "LOCKED") return false;
      const dist = computeDistanceToStory(
        effectiveUserLocation,
        { lat: pin.lat, lng: pin.lng },
        pin.unlock_radius_m,
      );
      return dist?.isWithinUnlockRadius === true;
    }).length;
  }, [data?.mode, effectiveUserLocation, showcaseItems, visiblePins]);

  const sheetTitle = selectedProvinceName
    ? `${selectedProvinceName.replace(/^Thành phố |^Tỉnh /, "")} · ${storyCount} truyện`
    : `${storyCount} câu chuyện quanh đây`;

  const sheetSubtitle =
    freeNearbyCount > 0
      ? `${freeNearbyCount} truyện gần bạn · Mở miễn phí`
      : isMockGpsActive
        ? `Đang xem quanh ${stagingMock.label ?? "vị trí thử"}`
        : locationPermission.state.fix !== null
          ? "Chọn một câu chuyện để đọc thử 20%"
          : locationPermission.state.phase === "blocked"
            ? "GPS đang tắt · Đọc thử 20% hoặc dùng 20 Đốm Lửa"
            : "Đọc thử 20% · Mở miễn phí tại nơi hoặc 20 Đốm Lửa";

  const showLocationPromptChip =
    !isMockGpsActive &&
    (locationPermission.state.phase === "denied" ||
      locationPermission.state.phase === "blocked" ||
      locationPermission.state.phase === "approximate");

  // Bản đồ chính khóa phẳng 2D Cổ (0°), không bật chế độ nghiêng 3D (TD-61)
  const effectivePitchMode: MapPitchMode = "flat";

  const candidateStories = useMemo<readonly RetentionStoryInput[]>(() => {
    const map = new Map<string, RetentionStoryInput>();
    for (const story of nationalStories ?? []) {
      map.set(story.id, story);
    }
    for (const pin of visiblePins) {
      if (!map.has(pin.id)) {
        map.set(pin.id, pin);
      }
    }
    if (map.size === 0) {
      for (const item of CURATED_SHOWCASE_STORIES) {
        map.set(item.pin.id, {
          ...item.pin,
          hook_preview: item.preview.hook_preview,
          province_name: item.preview.province_name,
        });
      }
    }
    return Array.from(map.values());
  }, [nationalStories, visiblePins]);

  const effectiveUnlockedIds = useMemo<ReadonlySet<string>>(() => {
    const ids = new Set<string>(unlockedStoryIds ?? []);
    for (const pin of visiblePins) {
      if (pin.unlock_state !== "LOCKED") {
        ids.add(pin.id);
      }
    }
    return ids;
  }, [unlockedStoryIds, visiblePins]);

  const canhInfo = useMemo(() => getVietnamCanhInfo(), []);

  const canonicalPassport = useMemo(
    () =>
      computeCanonicalPassportSummary({
        stories: candidateStories,
        unlockedStoryIds: effectiveUnlockedIds,
        passportEntries,
        extraUnlockedProvinceCodes,
      }),
    [candidateStories, effectiveUnlockedIds, extraUnlockedProvinceCodes, passportEntries],
  );

  const fogState = useMemo<FogLightingState>(() => {
    const pools = computeFogLightingState(
      candidateStories,
      effectiveUnlockedIds,
      passportEntries,
    ).unlockedPools;
    return {
      totalProvinces: canonicalPassport.totalProvinces,
      fieldStampedProvinces: canonicalPassport.fieldStampedProvinces,
      remoteIlluminatedProvinces: canonicalPassport.remoteIlluminatedProvinces,
      illuminatedProvinces: canonicalPassport.illuminatedProvinces,
      illuminatedCount: canonicalPassport.illuminatedCount,
      unlockedPools: pools,
    };
  }, [canonicalPassport, candidateStories, effectiveUnlockedIds, passportEntries]);

  const trails = useMemo(
    () => buildLanternTrails(candidateStories, effectiveUnlockedIds),
    [candidateStories, effectiveUnlockedIds],
  );

  const activeTrail = useMemo(
    () => (activeTrailId !== null ? trails.find((t) => t.id === activeTrailId) ?? null : null),
    [activeTrailId, trails],
  );

  const bottomSafeInset =
    (activeTrail !== null
      ? sheetDetent === "collapsed"
        ? 276
        : 360
      : sheetDetent === "collapsed"
        ? 108
        : 248) + miniDockOffset;
  const topSafeInset = Math.min(132, Math.max(102, topOverlayHeight + 12));

  const handleQuickAudioPress = useCallback(() => {
    if (!audioPlayer) {
      setExplorerToolsOpen(true);
      return;
    }
    audioPlayer.openRadioSheet("radio");
  }, [audioPlayer]);

  const effectivePaused =
    pausedProp ||
    selectedPin !== null ||
    oracleOpen ||
    mockGpsSheetVisible ||
    explorerToolsOpen ||
    mapSettingsOpen ||
    Boolean(audioPlayer?.isRadioSheetOpen);

  const mapRenderProps: NativeMapRenderProps = {
    styleJson: MAP_STYLES[styleMode],
    styleMode,
    artStyle: themeControl.mapArtStyle,
    pitchMode: effectivePitchMode,
    camera,
    mapLayers,
    bearingDeg,
    paused: effectivePaused,
    onChangeMapLayers: setMapLayers,
    onBearingChange: setBearingDeg,
    minZoom: DEFAULT_MAP_CAMERA.minZoom,
    maxZoom: DEFAULT_MAP_CAMERA.maxZoom,
    maxBounds: DEFAULT_MAP_CAMERA.maxBounds,
    canvasWidth: canvasSize.width,
    canvasHeight: canvasSize.height,
    topSafeInset,
    bottomSafeInset,
    data,
    visiblePins,
    selectedPinId: selectedPin?.id ?? null,
    selectedProvinceCode,
    userFix: effectiveFix,
    isMockGps: isMockGpsActive,
    fogState,
    activeTrail,
    canhInfo,
    unlockCirclesGeoJson,
    onRegionDidChange: handleRegionDidChange,
    onSelectProvince: handleSelectProvince,
    onSelectProvinceCluster: handleSelectProvinceCluster,
    onSelectCellCluster: handleSelectCellCluster,
    onSelectPin: (pin) => handleOpenPinPreview(pin),
    onFlyToIsland: handleFlyToIsland,
    onMapInteract: handleMapInteract,
  };

  const handleFocusRetentionStory = useCallback(
    (story: RetentionStoryInput) => {
      hasUserMovedMapRef.current = true;
      setSelectedProvinceCode(story.province_code);
      flyTo({ lat: story.lat, lng: story.lng, zoom: Math.max(camera.zoom, 14.5) });
      const pin = retentionStoryToMapPin(story, effectiveUnlockedIds);
      const fallbackHook = story.hook_preview_content ?? story.hook_preview ?? story.preview_excerpt;
      handleOpenPinPreview(
        pin,
        fallbackHook
          ? {
              id: pin.id,
              slug: pin.slug,
              title: pin.title,
              category: pin.category,
              origin_declaration: pin.origin_declaration,
              location_type: pin.location_type,
              lat: pin.lat,
              lng: pin.lng,
              unlock_radius_m: pin.unlock_radius_m,
              province_code: pin.province_code,
              province_name:
                story.province_name ?? PROVINCE_NAME_BY_CODE.get(pin.province_code) ?? "Việt Nam",
              ward_display_name: pin.ward_display_name,
              place_label: pin.place_label,
              hook_preview: fallbackHook,
              word_count: story.word_count ?? 450,
              reading_time_sec: story.reading_time_sec ?? 140,
              cover_image_url: null,
              author: {
                id: "author-retention",
                username: "nguoi_ke",
                display_name: "Người kể Nghe Kể",
                avatar_url: null,
                is_system_account: false,
                is_founding_creator: true,
                is_deleted: false,
              },
              reaction_count: 0,
              comment_count: 0,
              published_at: null,
              viewer: {
                unlock_state: pin.unlock_state,
                unlock_method: null,
                stamp_label: null,
                my_reaction: null,
                bookmarked: false,
              },
              unlock_options: { dom_lua_price: 20 },
            }
          : undefined,
      );
    },
    [camera.zoom, effectiveUnlockedIds, flyTo, handleOpenPinPreview],
  );

  const handleToggleTrailBar = useCallback(() => {
    if (activeTrailId !== null) {
      setActiveTrailId(null);
      return;
    }
    const firstTrail = trails[0];
    if (firstTrail) {
      setActiveTrailId(firstTrail.id);
      const targetStop = firstTrail.stops.find((s) => !s.unlocked) ?? firstTrail.stops[0];
      if (targetStop) {
        hasUserMovedMapRef.current = true;
        flyTo({
          lat: targetStop.story.lat,
          lng: targetStop.story.lng,
          zoom: Math.max(12.2, camera.zoom),
        });
      }
    }
  }, [activeTrailId, camera.zoom, flyTo, trails]);

  const handleSelectTrailById = useCallback(
    (trailId: string | null) => {
      setActiveTrailId(trailId);
      if (trailId !== null) {
        const chosen = trails.find((t) => t.id === trailId);
        const targetStop = chosen?.stops[0];
        if (targetStop) {
          hasUserMovedMapRef.current = true;
          flyTo({
            lat: targetStop.story.lat,
            lng: targetStop.story.lng,
            zoom: chosen?.id === "hai-trinh-bien-dao" ? 5.6 : 12.6,
          });
        }
      }
    },
    [flyTo, trails],
  );

  const renderEditorialDeckCard = (
    pin: MapPin,
    onPress: () => void,
    fallbackHook?: string,
    explicitProvinceName?: string,
    isLast?: boolean,
  ) => {
    const isUnlocked = pin.unlock_state !== "LOCKED";
    const provinceName = (
      explicitProvinceName ??
      PROVINCE_NAME_BY_CODE.get(pin.province_code) ??
      "Việt Nam"
    ).replace(/^Thành phố |^Tỉnh /, "");
    const distance = computeDistanceToStory(
      effectiveUserLocation,
      { lat: pin.lat, lng: pin.lng },
      pin.unlock_radius_m,
    );
    const isFreeReady = !isUnlocked && distance?.isWithinUnlockRadius === true;
    const hookText = fallbackHook ?? findCuratedHookForPin(pin) ?? pin.place_label;
    const distanceLabel =
      distance !== null
        ? distance.isWithinUnlockRadius
          ? `${Math.max(1, Math.round(distance.distanceM))} m`
          : distance.distanceM < 1000
            ? `${Math.round(distance.distanceM)} m`
            : `${(distance.distanceM / 1000).toFixed(1).replace(".", ",")} km`
        : null;

    const statusBadgeLabel = isUnlocked
      ? "Đã mở"
      : isFreeReady
        ? "Mở miễn phí"
        : "Đọc thử 20%";

    const metaParts = [getCategoryLabelVi(pin.category), provinceName];
    if (distanceLabel) metaParts.push(distanceLabel);

    const unlockHint = isUnlocked
      ? "Đã lưu trong túi"
      : isFreeReady
        ? "Bạn đang ở ngay đây"
        : "20 Đốm Lửa";

    return (
      <TactilePressable
        accessibilityLabel={`${statusBadgeLabel}: ${pin.title}`}
        accessibilityRole="button"
        feedback="tint"
        key={pin.id}
        onPress={onPress}
        style={[
          styles.storyListRow,
          !isLast
            ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
            : null,
        ]}
      >
        <View style={styles.storyRowTop}>
          <Text
            numberOfLines={1}
            style={[TYPOGRAPHY.caption, styles.storyMetaLine, { color: palette.textMuted }]}
          >
            {metaParts.join(" · ")}
          </Text>
          <View
            style={[
              styles.storyStatusTag,
              {
                backgroundColor:
                  isUnlocked || isFreeReady ? layers.jadeTint : palette.surfaceSubtle,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.caption,
                {
                  color:
                    isUnlocked || isFreeReady
                      ? palette.secondaryField
                      : palette.primaryAccessible,
                },
              ]}
            >
              {statusBadgeLabel}
            </Text>
          </View>
        </View>

        <Text numberOfLines={2} style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
          {pin.title}
        </Text>

        <Text numberOfLines={2} style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          {hookText}
        </Text>

        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          {unlockHint}
        </Text>
      </TactilePressable>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.root}>
        {/* Sân khấu bản đồ 2D full-bleed */}
        <View
          onLayout={handleCanvasLayout}
          onTouchStart={handleMapInteract}
          style={[styles.mapCanvas, { backgroundColor: seaBackground }]}
        >
          {renderNativeMap !== undefined ? (
            renderNativeMap(mapRenderProps)
          ) : (
            <VietnamGeoMap2D
              activeTrail={activeTrail}
              artStyle={themeControl.mapArtStyle}
              bearingDeg={bearingDeg}
              bottomSafeInset={bottomSafeInset}
              camera={camera}
              canhInfo={canhInfo}
              canvasHeight={canvasSize.height}
              canvasWidth={canvasSize.width}
              data={data}
              fogState={fogState}
              isMockGps={isMockGpsActive}
              mapLayers={mapLayers}
              onBearingChange={setBearingDeg}
              onFlyToIsland={handleFlyToIsland}
              onMapInteract={handleMapInteract}
              onRegionDidChange={handleRegionDidChange}
              onSelectCellCluster={handleSelectCellCluster}
              onSelectPin={(pin) => handleOpenPinPreview(pin)}
              onSelectProvince={handleSelectProvince}
              onSelectProvinceCluster={handleSelectProvinceCluster}
              paused={effectivePaused}
              pitchMode={effectivePitchMode}
              selectedPinId={selectedPin?.id ?? null}
              selectedProvinceCode={selectedProvinceCode}
              styleMode={styleMode}
              topSafeInset={topSafeInset}
              userFix={effectiveFix}
              visiblePins={visiblePins}
            />
          )}
        </View>

        {/* Thanh nổi gọn trên cùng: 1 thanh tìm kiếm sạch + 4 chip thể loại không cắt chữ */}
        <View
          onLayout={handleTopOverlayLayout}
          style={[
            styles.topOverlay,
            !showSearchDropdown && styles.topOverlayCollapsedMax,
          ]}
        >
          <View style={styles.topRowPrimary}>
            <MapSearchBox
              dropdownOpen={searchDropdownOpen}
              hideInlineDropdown
              mapStyleMode={styleMode}
              onChangeText={(text) => {
                setSearchQuery(text);
                if (text.trim().length === 0) {
                  setSearchKindFilter("ALL");
                }
              }}
              onDropdownOpenChange={(open) => {
                setSearchDropdownOpen(open);
                if (!open) {
                  setSearchKindFilter("ALL");
                }
              }}
              onSelectPlace={handleSelectPlace}
              stories={candidateStories}
              value={searchQuery}
              wards={wards}
            />
          </View>

          {showSearchDropdown ? (
            <MapSearchResultsDropdown
              isSearchingOnline={isSearchingOnline}
              kindFilter={searchKindFilter}
              mapStyleMode={styleMode}
              onKindFilterChange={setSearchKindFilter}
              onSelectPlace={(place) => {
                handleSelectPlace(place);
                if (place.kind === "story" && place.storyId) {
                  const matched = candidateStories.find((s) => s.id === place.storyId);
                  if (matched) handleFocusRetentionStory(matched);
                }
              }}
              results={searchResults}
              showQuickPopular={trimmedSearchQuery.length === 0}
            />
          ) : null}

          <FilterChips
            mapStyleMode={styleMode}
            onSelectCategory={setCategory}
            onSelectUnlockState={setUnlockState}
            selectedCategory={filters.category}
            selectedUnlockState={filters.unlockState}
            statusFilterDisabled={statusFilterDisabled}
          />
        </View>

        {/* Đúng 2 nút tròn 44×44 bên cạnh phải: (1) Định vị / Toàn cảnh VN, (2) Lớp bản đồ & Cài đặt */}
        <View style={[styles.rightControls, { top: Math.max(114, topOverlayHeight + 16) }]}>
          <TactilePressable
            accessibilityLabel="Định vị của tôi hoặc chuyển toàn cảnh Việt Nam"
            accessibilityRole="button"
            onPress={handleLocateOrOverviewPress}
            style={[
              styles.circleControlBtn,
              ELEVATION.med,
              {
                backgroundColor: layers.surfaceGlass,
                borderTopWidth: HAIRLINE_WIDTH,
                borderTopColor: layers.specularTop,
              },
            ]}
          >
            <AntiqueUserBeaconGlyph
              artStyle={themeControl.mapArtStyle}
              size={24}
              styleMode={styleMode}
            />
          </TactilePressable>

          <TactilePressable
            accessibilityLabel="Lớp bản đồ và Cài đặt"
            accessibilityRole="button"
            onPress={() => setMapSettingsOpen(true)}
            style={[
              styles.circleControlBtn,
              ELEVATION.med,
              {
                backgroundColor: layers.surfaceGlass,
                borderTopWidth: HAIRLINE_WIDTH,
                borderTopColor: layers.specularTop,
              },
            ]}
          >
            <Svg fill="none" height={19} viewBox="0 0 24 24" width={19}>
              <Line stroke={palette.textPrimary} strokeLinecap="round" strokeWidth={1.8} x1={4} x2={20} y1={7} y2={7} />
              <Line stroke={palette.textPrimary} strokeLinecap="round" strokeWidth={1.8} x1={4} x2={20} y1={17} y2={17} />
              <Circle cx={9} cy={7} fill={palette.surface} r={2.6} stroke={palette.primaryAccessible} strokeWidth={1.8} />
              <Circle cx={15} cy={17} fill={palette.surface} r={2.6} stroke={palette.primaryAccessible} strokeWidth={1.8} />
            </Svg>
          </TactilePressable>
        </View>

        {/* Thủy ấn chủ quyền mảnh ở góc dưới trái, không che Hà Nội ở phần trên bản đồ */}
        {sheetDetent === "collapsed" && activeTrail === null ? (
          <View
            pointerEvents="none"
            style={[styles.sovereigntyCornerWatermark, { bottom: 102 + miniDockOffset }]}
          >
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.caption,
                styles.sovereigntyCornerText,
                { color: palette.textMuted },
              ]}
            >
              Hoàng Sa · Trường Sa (Việt Nam)
            </Text>
          </View>
        ) : null}

        {/* 1 dòng gợi ý mảnh duy nhất, đồng bộ màu theme, tự ẩn khi chạm bản đồ */}
        {!hintDismissed && sheetDetent === "collapsed" && activeTrail === null && selectedLandmarkPlace === null ? (
          <View style={[styles.firstStepHintWrap, { bottom: 128 + miniDockOffset }]}>
            <SpringReveal offsetY={10} style={styles.hintRevealFill}>
              <View
                style={[
                  styles.firstStepHintPill,
                  ELEVATION.med,
                  {
                    backgroundColor: layers.surfaceGlass,
                    borderTopWidth: HAIRLINE_WIDTH,
                    borderTopColor: layers.specularTop,
                  },
                ]}
              >
                <Text
                  numberOfLines={2}
                  style={[TYPOGRAPHY.caption, styles.firstStepHintText, { color: palette.textPrimary }]}
                >
                  Chạm vào một địa danh bất kỳ để đọc thử
                </Text>
                <Pressable
                  accessibilityLabel="Ẩn gợi ý bước đầu"
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    markFirstStepHintDismissed();
                    setHintDismissed(true);
                  }}
                  style={styles.firstStepCloseBtn}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>✕</Text>
                </Pressable>
              </View>
            </SpringReveal>
          </View>
        ) : null}

        {/* Thanh nổi địa danh vừa chọn từ tìm kiếm */}
        {selectedLandmarkPlace !== null && sheetDetent === "collapsed" && activeTrail === null ? (
          <View style={[styles.firstStepHintWrap, { bottom: 108 + miniDockOffset }]}>
            <SpringReveal offsetY={10} style={styles.hintRevealFill}>
              <View
                style={[
                  styles.landmarkFocusPill,
                  ELEVATION.floating,
                  { backgroundColor: palette.surface },
                ]}
              >
                <View style={styles.landmarkFocusCopy}>
                  <Text numberOfLines={1} style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                    {selectedLandmarkPlace.name}
                  </Text>
                  <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.secondaryField }]}>
                    {selectedLandmarkPlace.subtitle}
                  </Text>
                </View>
                {onOpenProvinceGazetteer && selectedLandmarkPlace.provinceCode ? (
                  <TactilePressable
                    accessibilityLabel={`Xem Dư Địa Chí cho ${selectedLandmarkPlace.name}`}
                    accessibilityRole="button"
                    onPress={() => {
                      if (selectedLandmarkPlace.provinceCode) {
                        onOpenProvinceGazetteer(selectedLandmarkPlace.provinceCode);
                      }
                    }}
                    style={[
                      styles.landmarkFocusAction,
                      { backgroundColor: palette.surfaceSubtle },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                      Dư Địa Chí
                    </Text>
                  </TactilePressable>
                ) : null}
                <Pressable
                  accessibilityLabel="Đóng thẻ địa danh"
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => setSelectedLandmarkPlace(null)}
                  style={styles.firstStepCloseBtn}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>✕</Text>
                </Pressable>
              </View>
            </SpringReveal>
          </View>
        ) : null}

        {/* Thanh ngữ cảnh chỉ hiện khi người dùng đã chọn 1 tỉnh cụ thể */}
        {selectedLandmarkPlace === null && selectedProvinceName && onOpenProvinceGazetteer && sheetDetent === "collapsed" && activeTrail === null && hintDismissed ? (
          <View style={[styles.firstStepHintWrap, { bottom: 108 + miniDockOffset }]}>
            <TactilePressable
              accessibilityLabel={`Xem Dư Địa Chí ${selectedProvinceName}`}
              accessibilityRole="button"
              onPress={() => {
                if (selectedProvinceCode) onOpenProvinceGazetteer(selectedProvinceCode);
              }}
              style={[
                styles.gazetteerContextPill,
                ELEVATION.floating,
                { backgroundColor: palette.surface },
              ]}
            >
              <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Xem Dư Địa Chí {selectedProvinceName} →
              </Text>
            </TactilePressable>
          </View>
        ) : null}

        {/* Thanh điều hướng 5 Cung Đường Đèn Lồng khi đang bật tuyến */}
        {activeTrail !== null ? (
          <View
            pointerEvents="box-none"
            style={[
              styles.trailBarDock,
              { bottom: (sheetDetent === "collapsed" ? 104 : 244) + miniDockOffset },
            ]}
          >
            <TrailProgressBar
              activeTrail={activeTrail}
              onFocusStop={(stop: LanternTrailStop) => handleFocusRetentionStory(stop.story)}
              onSelectTrail={handleSelectTrailById}
              selectedStoryId={selectedPin?.id ?? null}
              styleMode={styleMode}
              trails={trails}
            />
          </View>
        ) : null}

        {/* Khay kéo đáy tối giản: khi thu gọn chỉ cao 1 hàng gọn, khi mở là danh sách tạp chí phẳng */}
        <SpringBottomSheet
          bottomOffset={miniDockOffset}
          defaultDetent={DEFAULT_SHEET_DETENT}
          detent={sheetDetent}
          headerRight={
            isLoading ? (
              <ActivityIndicator color={palette.primaryAccessible} size="small" />
            ) : undefined
          }
          onDetentChange={setSheetDetent}
          styleMode={styleMode}
          subtitle={sheetSubtitle}
          subtitleColor={freeNearbyCount > 0 ? palette.secondaryField : undefined}
          title={sheetTitle}
        >
          {/* Thanh phân đoạn sắp xếp 1 hàng có viên thuốc trượt lò xo */}
          <View style={styles.sheetControlsRow}>
            <AnimatedSegmentedControl
              accessibilityLabel="Sắp xếp câu chuyện quanh bạn"
              onChange={setSort}
              options={MAP_SORT_SEGMENTS.map((seg) => ({
                value: seg.value,
                label: seg.label,
                accessibilityLabel: `Sắp xếp ${seg.label}`,
              }))}
              size="sm"
              style={styles.sortSegmentControl}
              styleMode={styleMode}
              tone="surface"
              value={filters.sort}
            />

            {showLocationPromptChip ? (
              <TactilePressable
                accessibilityLabel="Cấp quyền vị trí để mở khóa miễn phí"
                accessibilityRole="button"
                onPress={handleOpenLocationAction}
                style={[
                  styles.locationPromptPill,
                  { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.secondaryField }]}>
                  {locationPermission.state.phase === "blocked" ? "Mở GPS" : "Bật GPS"}
                </Text>
              </TactilePressable>
            ) : data?.mode === "cell" ? (
              <TactilePressable
                accessibilityLabel="Phóng to xem ghim (14.5×)"
                accessibilityRole="button"
                onPress={handleZoomToPins}
                style={[
                  styles.locationPromptPill,
                  { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Phóng to xem ghim (14.5×)
                </Text>
              </TactilePressable>
            ) : null}
          </View>

          {errorMessage !== null ? (
            <View style={styles.errorRow}>
              <Text
                accessibilityRole="alert"
                numberOfLines={1}
                style={[TYPOGRAPHY.caption, styles.errorText, { color: palette.textMuted }]}
              >
                Đang hiển thị kho truyện mẫu địa phương
              </Text>
              <Pressable
                accessibilityLabel="Tải lại bản đồ"
                accessibilityRole="button"
                onPress={refetch}
                style={[styles.retryChip, { borderColor: palette.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Thử lại
                </Text>
              </Pressable>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={[
              styles.verticalListContent,
              { paddingBottom: miniDockOffset + 36 },
            ]}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {data?.mode === "pins" && visiblePins.length > 0 ? (
              visiblePins.slice(0, 20).map((pin, idx, arr) =>
                renderEditorialDeckCard(
                  pin,
                  () => handleOpenPinPreview(pin),
                  undefined,
                  undefined,
                  idx === arr.length - 1,
                ),
              )
            ) : data?.mode === "cell" ? (
              <View style={styles.cellSection}>
                <EdgeFadeScrollView
                  contentContainerStyle={styles.unlockChipsRow}
                  fadeColor={palette.surface}
                >
                  {data.clusters.slice(0, 6).map((cluster) => (
                    <TactilePressable
                      accessibilityLabel={`Mở cụm ${cluster.label}`}
                      accessibilityRole="button"
                      key={cluster.h3}
                      onPress={() => handleSelectCellCluster(cluster)}
                      style={[
                        styles.unlockChip,
                        { backgroundColor: palette.surfaceSubtle },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                        {cluster.label} ({cluster.story_count})
                      </Text>
                    </TactilePressable>
                  ))}
                </EdgeFadeScrollView>
                {showcaseItems.map((item, idx, arr) =>
                  renderEditorialDeckCard(
                    item.pin,
                    () => handleOpenShowcaseCard(item),
                    item.preview.hook_preview,
                    item.preview.province_name,
                    idx === arr.length - 1,
                  ),
                )}
              </View>
            ) : data?.mode === "province" && data.clusters.length > 0 ? (
              <View style={styles.provinceList}>
                {data.clusters.slice(0, 20).map((cluster, idx, arr) => (
                  <TactilePressable
                    accessibilityLabel={`Phóng tới ${cluster.name}`}
                    accessibilityRole="button"
                    key={cluster.province_code}
                    onPress={() => handleSelectProvinceCluster(cluster)}
                    style={[
                      styles.provinceListRow,
                      idx < arr.length - 1
                        ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
                        : null,
                    ]}
                  >
                    <Text numberOfLines={1} style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                      {cluster.name.replace(/^Thành phố |^Tỉnh /, "")}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, styles.tabularNums, { color: palette.primaryAccessible }]}>
                      {cluster.story_count} câu chuyện →
                    </Text>
                  </TactilePressable>
                ))}
              </View>
            ) : (
              showcaseItems.map((item, idx, arr) =>
                renderEditorialDeckCard(
                  item.pin,
                  () => handleOpenShowcaseCard(item),
                  item.preview.hook_preview,
                  item.preview.province_name,
                  idx === arr.length - 1,
                ),
              )
            )}

            {/* Ghi công nguồn bản đồ & nhãn chủ quyền bắt buộc đặt gọn ở chân danh sách */}
            <View style={[styles.attributionRow, { borderTopColor: palette.border }]}>
              <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                {SOVEREIGNTY_LABELS.map((item) => item.nameVi).join(" · ")}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                {OSM_ATTRIBUTION_TEXT}
              </Text>
            </View>
          </ScrollView>
        </SpringBottomSheet>
      </View>

      <ExplorerToolsSheet
        activeTrailEnabled={activeTrail !== null}
        canhLabel={canhInfo.canhLabel}
        dailyCheckinBusy={dailyCheckinBusy}
        dailyCheckinClaimed={dailyCheckinClaimed}
        dailyStreak={dailyStreak}
        illuminatedCount={canonicalPassport.illuminatedCount}
        onClose={() => setExplorerToolsOpen(false)}
        onOpenGazetteer={
          onOpenProvinceGazetteer
            ? () => onOpenProvinceGazetteer(selectedProvinceCode ?? "01")
            : undefined
        }
        onOpenMapSettings={() => setMapSettingsOpen(true)}
        onOpenOracle={() => setOracleOpen(true)}
        onPressDailyCheckin={() => {
          if (onPressDailyCheckin) {
            onPressDailyCheckin();
          } else if (onRequireAuth) {
            onRequireAuth(() => undefined);
          }
        }}
        onResetOverview={() => {
          hasUserMovedMapRef.current = true;
          setSelectedProvinceCode(null);
          resetCamera();
        }}
        onToggleTrails={handleToggleTrailBar}
        selectedProvinceName={selectedProvinceName}
        styleMode={styleMode}
        trailsCount={trails.length}
        visible={explorerToolsOpen}
      />

      <MapSettingsSheet
        isMockGpsActive={isMockGpsActive}
        mapArtStyle={themeControl.mapArtStyle}
        mapLayers={mapLayers}
        mockGpsLabel={stagingMock.label}
        nonProd={nonProd}
        onClose={() => setMapSettingsOpen(false)}
        onOpenMockGps={() => setMockGpsSheetVisible(true)}
        onOpenRadio={handleQuickAudioPress}
        onResetOverview={() => {
          hasUserMovedMapRef.current = true;
          setSelectedProvinceCode(null);
          setSelectedLandmarkPlace(null);
          resetCamera();
        }}
        onSelectMapArtStyle={(nextStyle) => themeControl.setMapArtStyle(nextStyle)}
        onSelectThemeOverride={handleSelectThemeOverride}
        onToggleMapLayer={(key) =>
          setMapLayers((prev) => ({
            ...prev,
            [key]: !prev[key],
          }))
        }
        styleMode={styleMode}
        themeOverrideMode={themeControl.overrideMode}
        visible={mapSettingsOpen}
      />

      <PreviewSheet
        errorMessage={previewError}
        isLoading={previewLoading}
        onClose={handleClosePreview}
        onOpenReader={(storyId) => {
          const targetId =
            previewData !== null && previewData.id === storyId
              ? resolveShowcaseStoryTarget(previewData)
              : storyId;
          handleClosePreview();
          onOpenReader(targetId);
        }}
        onPressAuthor={onPressAuthor}
        onRetry={selectedPin !== null ? () => handleOpenPinPreview(selectedPin) : undefined}
        onUnlockDomLua={
          onUnlockDomLua !== undefined
            ? async (story) => {
                await onUnlockDomLua({
                  ...story,
                  id: resolveShowcaseStoryTarget(story),
                });
                handleClosePreview();
                refetch();
              }
            : undefined
        }
        onUnlockGps={
          onUnlockGps !== undefined
            ? async (story) => {
                await onUnlockGps({
                  ...story,
                  id: resolveShowcaseStoryTarget(story),
                });
                handleClosePreview();
                refetch();
              }
            : undefined
        }
        preview={previewData}
        userDomLuaBalance={userDomLuaBalance}
        userLocation={effectiveUserLocation}
        visible={selectedPin !== null}
      />

      <LocationRationaleSheet
        busy={locationPermission.state.phase === "requesting"}
        onConfirm={() => {
          void locationPermission.confirmRationale().then((next) => {
            if (next.phase === "granted" && next.fix !== null) {
              flyTo({ lat: next.fix.lat, lng: next.fix.lng, zoom: Math.max(camera.zoom, 14.5) });
            }
          });
        }}
        onDismiss={locationPermission.dismissRationale}
        visible={locationPermission.state.rationaleVisible}
      />

      <LocationBlockedSheet
        mode={locationPermission.state.phase === "approximate" ? "approximate" : "blocked"}
        onDismiss={locationPermission.dismissBlocked}
        visible={locationPermission.state.blockedVisible}
      />

      <NightOracleModal
        onClose={() => setOracleOpen(false)}
        onSelectStory={(story) => {
          setOracleOpen(false);
          handleFocusRetentionStory(story);
        }}
        stories={candidateStories}
        styleMode={styleMode}
        unlockedStoryIds={effectiveUnlockedIds}
        visible={oracleOpen}
      />

      {nonProd ? (
        <StagingMockGpsSheet
          onClose={() => setMockGpsSheetVisible(false)}
          onLocationChanged={(coords) => {
            if (coords !== null) {
              hasUserMovedMapRef.current = true;
              flyTo({
                lat: coords.lat,
                lng: coords.lng,
                zoom: coords.zoom ?? Math.max(camera.zoom, 15),
              });
            }
          }}
          visible={mockGpsSheetVisible}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    overflow: "hidden",
  },
  root: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  mapCanvas: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  topOverlay: {
    position: "absolute",
    top: 6,
    left: 14,
    right: 14,
    gap: 8,
    zIndex: 20,
  },
  topOverlayCollapsedMax: {
    maxHeight: MONOGRAPH_METRICS.mapTopBarMaxHeight,
  },
  topRowPrimary: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    zIndex: 25,
  },
  rightControls: {
    position: "absolute",
    right: 14,
    gap: 10,
    zIndex: 14,
    alignItems: "center",
  },
  circleControlBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  trailBarDock: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 17,
  },
  hintRevealFill: {
    width: "100%",
    alignItems: "center",
  },
  firstStepHintWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 128,
    zIndex: 16,
    alignItems: "center",
  },
  sovereigntyCornerWatermark: {
    position: "absolute",
    left: 14,
    zIndex: 12,
    opacity: 0.72,
  },
  sovereigntyCornerText: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.2,
  },
  firstStepHintPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingVertical: 6,
    paddingLeft: 16,
    paddingRight: 6,
    maxWidth: "100%",
  },
  firstStepHintText: {
    flexShrink: 1,
  },
  firstStepCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  gazetteerContextPill: {
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  landmarkFocusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    paddingVertical: 8,
    paddingHorizontal: 14,
    width: "100%",
  },
  landmarkFocusCopy: {
    flex: 1,
    gap: 1,
  },
  landmarkFocusAction: {
    minHeight: 36,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sortSegmentControl: {
    flex: 1,
  },
  locationPromptPill: {
    minHeight: 40,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  unlockChipsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingRight: 12,
  },
  unlockChip: {
    minHeight: 32,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  errorText: {
    flex: 1,
  },
  retryChip: {
    minHeight: 36,
    minWidth: 68,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  cellSection: {
    gap: 10,
  },
  verticalListContent: {
    paddingBottom: 36,
  },
  storyListRow: {
    paddingVertical: 14,
    gap: 5,
  },
  storyRowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  storyMetaLine: {
    flex: 1,
  },
  storyStatusTag: {
    borderRadius: RADII.full,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  provinceList: {
    gap: 0,
  },
  provinceListRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 50,
    paddingVertical: 12,
    gap: 10,
  },
  attributionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingTop: 14,
    marginTop: 8,
    borderTopWidth: HAIRLINE_WIDTH,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
