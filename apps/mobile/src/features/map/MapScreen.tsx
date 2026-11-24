import {
  SOVEREIGNTY_LABELS,
  type StoryCategory,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { PreviewSheet } from "../story/PreviewSheet";
import type { StoryPreview, UserCoordinates } from "../story/useReaderPrefs";
import {
  buildUnlockCirclesFeatureCollection,
  type GeoJsonFeatureCollection,
  type GeoJsonPolygon,
  type UnlockCircleFeatureProperties,
} from "./circle-polygon";
import { FilterChips } from "./FilterChips";
import { MapSearchBox } from "./MapSearchBox";
import type { PlaceSearchResult, WardSearchEntry } from "./place-search";
import { SortToggle } from "./SortToggle";
import nghekeDayStyle from "./style/ngheke-day.json";
import nghekeNightStyle from "./style/ngheke-night.json";
import {
  filterPinsByUnlockState,
  type MapCellCluster,
  type MapClustersResponse,
  type MapPin,
  type MapProvinceCluster,
  type MapViewportBbox,
  useMapFilters,
} from "./useMapFilters";
import {
  DEFAULT_MAP_CAMERA,
  type MapCameraState,
  type MapClustersFetcher,
  useMapViewport,
} from "./useMapViewport";

export type MapStyleMode = "night" | "day";

export const MAP_STYLES: Readonly<Record<MapStyleMode, unknown>> = Object.freeze({
  night: nghekeNightStyle,
  day: nghekeDayStyle,
});

export const OSM_ATTRIBUTION_TEXT = "© OpenStreetMap contributors";

export interface NativeMapRenderProps {
  readonly styleJson: unknown;
  readonly styleMode: MapStyleMode;
  readonly camera: MapCameraState;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly maxBounds: typeof DEFAULT_MAP_CAMERA.maxBounds;
  readonly data: MapClustersResponse | null;
  readonly visiblePins: readonly MapPin[];
  readonly unlockCirclesGeoJson: GeoJsonFeatureCollection<
    GeoJsonPolygon,
    UnlockCircleFeatureProperties
  >;
  readonly onRegionDidChange: (
    bbox: MapViewportBbox,
    zoom: number,
    center?: readonly [number, number],
  ) => void;
  readonly onSelectProvinceCluster: (cluster: MapProvinceCluster) => void;
  readonly onSelectCellCluster: (cluster: MapCellCluster) => void;
  readonly onSelectPin: (pin: MapPin) => void;
}

export interface MapScreenProps {
  readonly fetchClusters: MapClustersFetcher;
  readonly fetchStoryPreview: (storyId: string, signal: AbortSignal) => Promise<StoryPreview>;
  readonly userLocation?: UserCoordinates | null;
  readonly userDomLuaBalance?: number | null;
  readonly wards?: readonly WardSearchEntry[];
  readonly onRequireAuth?: (onSignedIn: () => void) => boolean;
  readonly onOpenReader: (storyId: string) => void;
  readonly onUnlockGps?: (story: StoryPreview) => void | Promise<void>;
  readonly onUnlockDomLua?: (story: StoryPreview) => void | Promise<void>;
  readonly onPressAuthor?: (authorId: string) => void;
  /** Cổng gắn renderer MapLibre native khi đóng gói dev-client / production build. */
  readonly renderNativeMap?: (props: NativeMapRenderProps) => ReactNode;
}

function getCategoryPinIcon(category: StoryCategory): string {
  switch (category) {
    case "CULTURE_HISTORY":
      return "🏮";
    case "STREET_LIFE":
      return "🗣️";
    case "LEGEND_MYSTERY":
      return "🕯️";
  }
}

function projectToCanvas(
  lat: number,
  lng: number,
  bbox: MapViewportBbox,
  width: number,
  height: number,
): { readonly left: number; readonly top: number } | null {
  if (width <= 0 || height <= 0) return null;
  const lngSpan = Math.max(0.001, bbox.maxLng - bbox.minLng);
  const latSpan = Math.max(0.001, bbox.maxLat - bbox.minLat);

  const xRatio = (lng - bbox.minLng) / lngSpan;
  const yRatio = (bbox.maxLat - lat) / latSpan;

  if (xRatio < -0.05 || xRatio > 1.05 || yRatio < -0.05 || yRatio > 1.05) {
    return null;
  }

  return {
    left: Math.max(12, Math.min(width - 12, xRatio * width)),
    top: Math.max(12, Math.min(height - 12, yRatio * height)),
  };
}

/**
 * Màn hình Bản Đồ trung tâm của Nghe Kể (docs/07 mục 2, docs/15 S2-01, S2-04, S2-05):
 * - Mặc định chế độ *Đêm Phố Cổ* (`ngheke-night.json`), hỗ trợ chuyển sang *Giấy Dó* (`ngheke-day.json`).
 * - Luôn giữ nhãn chủ quyền Quần đảo Hoàng Sa (Việt Nam) & Quần đảo Trường Sa (Việt Nam) và ghi công OpenStreetMap.
 * - Hỗ trợ tìm địa danh offline, lọc danh mục, lọc trạng thái mở khóa (zoom ≥ 14), sắp xếp Hot/Mới.
 * - Chạm ghim mở `PreviewSheet` (đọc thử 20% + cổng mở khóa 2 lựa chọn Phase 1A).
 */
export function MapScreen({
  fetchClusters,
  fetchStoryPreview,
  userLocation = null,
  userDomLuaBalance = null,
  wards,
  onRequireAuth,
  onOpenReader,
  onUnlockGps,
  onUnlockDomLua,
  onPressAuthor,
  renderNativeMap,
}: MapScreenProps) {
  const [styleMode, setStyleMode] = useState<MapStyleMode>("night");
  const [canvasSize, setCanvasSize] = useState<{ readonly width: number; readonly height: number }>({
    width: 0,
    height: 0,
  });

  // Trạng thái ngăn kéo đọc thử
  const [selectedPin, setSelectedPin] = useState<MapPin | null>(null);
  const [previewData, setPreviewData] = useState<StoryPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewAbort, setPreviewAbort] = useState<AbortController | null>(null);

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
    zoomIn,
    zoomOut,
    resetCamera,
    refetch,
  } = useMapViewport({
    filters,
    fetchClusters,
  });

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const seaBackground = styleMode === "night" ? "#0B2230" : "#CFE3EB";
  const landTint = styleMode === "night" ? "#1A1D22" : "#EDE7D5";

  const rawPins = useMemo<readonly MapPin[]>(() => {
    return data !== null && data.mode === "pins" ? data.pins : [];
  }, [data]);

  const { pins: visiblePins, statusFilterDisabled } = useMemo(
    () => filterPinsByUnlockState(rawPins, filters.unlockState, viewport.zoom),
    [rawPins, filters.unlockState, viewport.zoom],
  );

  // Giữ tham chiếu GeoJSON ổn định bằng useMemo để MapLibre không nháy khung hình (docs/15 S2-01)
  const unlockCirclesGeoJson = useMemo(
    () => buildUnlockCirclesFeatureCollection(visiblePins),
    [visiblePins],
  );

  const handleOpenPinPreview = useCallback(
    (pin: MapPin) => {
      previewAbort?.abort();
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
          setPreviewLoading(false);
          setPreviewError("Chưa tải được đoạn đọc thử của câu chuyện này. Bạn thử lại nhé.");
        });
    },
    [fetchStoryPreview, previewAbort],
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
      flyTo({ lat: place.lat, lng: place.lng, zoom: place.targetZoom });
    },
    [flyTo],
  );

  const handleSelectProvinceCluster = useCallback(
    (cluster: MapProvinceCluster) => {
      flyTo({ lat: cluster.lat, lng: cluster.lng, zoom: 11 });
    },
    [flyTo],
  );

  const handleSelectCellCluster = useCallback(
    (cluster: MapCellCluster) => {
      flyTo({ lat: cluster.lat, lng: cluster.lng, zoom: 15 });
    },
    [flyTo],
  );

  const handleCanvasLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setCanvasSize({ width, height });
  }, []);

  const modeLabel =
    data?.mode === "pins"
      ? `Đang hiện ${visiblePins.length} câu chuyện`
      : data?.mode === "cell"
        ? `Cụm khu vực (${data.clusters.length})`
        : data?.mode === "province"
          ? `Toàn quốc ${VIETNAM_PROVINCES.length} tỉnh/thành (${data.clusters.length} tỉnh có chuyện)`
          : `Bản đồ ${VIETNAM_PROVINCES.length} tỉnh/thành Việt Nam`;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.root}>
        {/* Lớp nền bản đồ: dùng MapLibre native nếu đã gắn, ngược lại dùng khung bản đồ dự phòng giàu tương tác */}
        <View
          onLayout={handleCanvasLayout}
          style={[styles.mapCanvas, { backgroundColor: seaBackground }]}
        >
          {renderNativeMap !== undefined ? (
            renderNativeMap({
              styleJson: MAP_STYLES[styleMode],
              styleMode,
              camera,
              minZoom: DEFAULT_MAP_CAMERA.minZoom,
              maxZoom: DEFAULT_MAP_CAMERA.maxZoom,
              maxBounds: DEFAULT_MAP_CAMERA.maxBounds,
              data,
              visiblePins,
              unlockCirclesGeoJson,
              onRegionDidChange,
              onSelectProvinceCluster: handleSelectProvinceCluster,
              onSelectCellCluster: handleSelectCellCluster,
              onSelectPin: handleOpenPinPreview,
            })
          ) : (
            <View style={[styles.fallbackSurface, { backgroundColor: seaBackground }]}>
              {/* Vùng đất liền ước lượng cho nền dự phòng */}
              <View
                style={[
                  styles.landBackdrop,
                  {
                    backgroundColor: landTint,
                    borderColor: palette.border,
                  },
                ]}
              />

              {/* Nhãn chủ quyền bắt buộc luôn hiển thị (Quy tắc 8 AGENTS.md) */}
              {SOVEREIGNTY_LABELS.map((island) => {
                const projected = projectToCanvas(
                  island.lat,
                  island.lng,
                  viewport.bbox,
                  canvasSize.width,
                  canvasSize.height,
                );
                return (
                  <View
                    key={island.id}
                    pointerEvents="none"
                    style={[
                      styles.sovereigntyBadge,
                      projected !== null
                        ? { left: Math.max(8, projected.left - 86), top: projected.top }
                        : island.id === "hoang-sa"
                          ? styles.sovereigntyHoangSaFallback
                          : styles.sovereigntyTruongSaFallback,
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.caption,
                        styles.sovereigntyText,
                        { color: palette.primaryAccent },
                      ]}
                    >
                      ★ {island.nameVi}
                    </Text>
                  </View>
                );
              })}

              {/* Lớp dữ liệu cụm tỉnh (zoom < 9) */}
              {data?.mode === "province"
                ? data.clusters.map((cluster) => {
                    const pos = projectToCanvas(
                      cluster.lat,
                      cluster.lng,
                      viewport.bbox,
                      canvasSize.width,
                      canvasSize.height,
                    );
                    if (pos === null) return null;
                    return (
                      <Pressable
                        accessibilityLabel={`${cluster.name}, ${cluster.story_count} câu chuyện`}
                        accessibilityRole="button"
                        key={cluster.province_code}
                        onPress={() => handleSelectProvinceCluster(cluster)}
                        style={[
                          styles.clusterMarker,
                          {
                            left: pos.left - 24,
                            top: pos.top - 24,
                            backgroundColor: palette.primaryAccessible,
                            borderColor: palette.surface,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.label,
                            { color: styleMode === "night" ? palette.background : "#FFFFFF" },
                          ]}
                        >
                          {cluster.story_count}
                        </Text>
                      </Pressable>
                    );
                  })
                : null}

              {/* Lớp dữ liệu cụm ô H3 (zoom 9–13) */}
              {data?.mode === "cell"
                ? data.clusters.map((cluster) => {
                    const pos = projectToCanvas(
                      cluster.lat,
                      cluster.lng,
                      viewport.bbox,
                      canvasSize.width,
                      canvasSize.height,
                    );
                    if (pos === null) return null;
                    return (
                      <Pressable
                        accessibilityLabel={`Khu vực ${cluster.label}, ${cluster.story_count} câu chuyện`}
                        accessibilityRole="button"
                        key={cluster.h3}
                        onPress={() => handleSelectCellCluster(cluster)}
                        style={[
                          styles.cellMarker,
                          {
                            left: pos.left - 26,
                            top: pos.top - 22,
                            backgroundColor: palette.surface,
                            borderColor: palette.primaryAccent,
                          },
                        ]}
                      >
                        <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                          {cluster.story_count}
                        </Text>
                      </Pressable>
                    );
                  })
                : null}

              {/* Lớp ghim & vòng tròn vùng mở khóa (zoom >= 14) */}
              {data?.mode === "pins"
                ? visiblePins.map((pin) => {
                    const pos = projectToCanvas(
                      pin.lat,
                      pin.lng,
                      viewport.bbox,
                      canvasSize.width,
                      canvasSize.height,
                    );
                    if (pos === null) return null;
                    const isUnlocked = pin.unlock_state !== "LOCKED";
                    const ringBorderColor =
                      pin.location_type === "FUZZY_ZONE"
                        ? palette.primaryAccent
                        : palette.secondaryField;

                    return (
                      <View
                        key={pin.id}
                        style={[
                          styles.pinContainer,
                          { left: pos.left - 34, top: pos.top - 34 },
                        ]}
                      >
                        <View
                          pointerEvents="none"
                          style={[
                            styles.unlockRingPreview,
                            {
                              borderColor: ringBorderColor,
                              backgroundColor:
                                pin.location_type === "FUZZY_ZONE"
                                  ? "rgba(245, 158, 11, 0.14)"
                                  : "rgba(34, 197, 94, 0.14)",
                            },
                          ]}
                        />
                        <Pressable
                          accessibilityLabel={`Mở đọc thử ${pin.title}`}
                          accessibilityRole="button"
                          onPress={() => handleOpenPinPreview(pin)}
                          style={[
                            styles.pinButton,
                            {
                              backgroundColor: palette.surface,
                              borderColor: isUnlocked
                                ? palette.secondaryField
                                : palette.primaryAccent,
                            },
                          ]}
                        >
                          <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                            {getCategoryPinIcon(pin.category)}
                            {isUnlocked ? " ✓" : ""}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })
                : null}
            </View>
          )}
        </View>

        {/* Thanh tìm kiếm & bộ lọc nổi phía trên */}
        <View style={styles.topOverlay}>
          <MapSearchBox
            mapStyleMode={styleMode}
            onSelectPlace={handleSelectPlace}
            wards={wards}
          />

          <FilterChips
            mapStyleMode={styleMode}
            onSelectCategory={setCategory}
            onSelectUnlockState={setUnlockState}
            selectedCategory={filters.category}
            selectedUnlockState={filters.unlockState}
            statusFilterDisabled={statusFilterDisabled}
          />

          <View style={styles.toolbarStrip}>
            <SortToggle mapStyleMode={styleMode} onChange={setSort} value={filters.sort} />

            <Pressable
              accessibilityLabel={
                styleMode === "night"
                  ? "Chuyển bản đồ sang nền Giấy Dó ban ngày"
                  : "Chuyển bản đồ sang nền Đêm Phố Cổ"
              }
              accessibilityRole="button"
              onPress={() => setStyleMode((prev) => (prev === "night" ? "day" : "night"))}
              style={[
                styles.styleSwitchButton,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                {styleMode === "night" ? "🌙 Đêm Phố Cổ" : "📜 Giấy Dó"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Bộ nút phóng to / thu nhỏ / về toàn quốc */}
        <View style={styles.rightControls}>
          <Pressable
            accessibilityLabel="Phóng to bản đồ"
            accessibilityRole="button"
            onPress={zoomIn}
            style={[
              styles.controlButton,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.button, { color: palette.textPrimary }]}>+</Text>
          </Pressable>

          <Pressable
            accessibilityLabel="Thu nhỏ bản đồ"
            accessibilityRole="button"
            onPress={zoomOut}
            style={[
              styles.controlButton,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.button, { color: palette.textPrimary }]}>−</Text>
          </Pressable>

          <Pressable
            accessibilityLabel="Xem toàn cảnh Việt Nam"
            accessibilityRole="button"
            onPress={resetCamera}
            style={[
              styles.controlButton,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>VN</Text>
          </Pressable>
        </View>

        {/* Thanh thông tin & danh sách chạm nhanh phía dưới + ghi công OSM bắt buộc */}
        <View
          style={[
            styles.bottomPanel,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.border,
            },
          ]}
        >
          <View style={styles.bottomHeaderRow}>
            <View style={styles.statusTextGroup}>
              <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                {modeLabel} · Zoom {camera.zoom.toFixed(1)}
              </Text>
              {data?.mode === "pins" && data.truncated ? (
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Đang hiện 300 câu chuyện nổi bật nhất · Phóng to để xem thêm
                </Text>
              ) : null}
            </View>

            {isLoading ? (
              <ActivityIndicator color={palette.primaryAccessible} size="small" />
            ) : null}
          </View>

          {errorMessage !== null ? (
            <View style={styles.errorRow}>
              <Text
                accessibilityRole="alert"
                style={[TYPOGRAPHY.caption, styles.errorText, { color: palette.alertMystery }]}
              >
                {errorMessage}
              </Text>
              <Pressable
                accessibilityLabel="Tải lại bản đồ"
                accessibilityRole="button"
                onPress={refetch}
                style={[styles.retryChip, { borderColor: palette.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Tải lại
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Dải thẻ chọn nhanh cụm/ghim trong khung nhìn */}
          {data?.mode === "pins" && visiblePins.length > 0 ? (
            <ScrollView
              contentContainerStyle={styles.quickCardsRow}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {visiblePins.slice(0, 12).map((pin) => (
                <Pressable
                  accessibilityLabel={`Đọc thử ${pin.title}`}
                  accessibilityRole="button"
                  key={pin.id}
                  onPress={() => handleOpenPinPreview(pin)}
                  style={[
                    styles.quickCard,
                    {
                      backgroundColor: palette.background,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}
                  >
                    {getCategoryPinIcon(pin.category)} {pin.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
                  >
                    {pin.place_label} · {pin.unlock_radius_m} m
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : data?.mode === "province" && data.clusters.length > 0 ? (
            <ScrollView
              contentContainerStyle={styles.quickCardsRow}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {data.clusters.slice(0, 12).map((cluster) => (
                <Pressable
                  accessibilityLabel={`Phóng tới ${cluster.name}`}
                  accessibilityRole="button"
                  key={cluster.province_code}
                  onPress={() => handleSelectProvinceCluster(cluster)}
                  style={[
                    styles.quickCard,
                    {
                      backgroundColor: palette.background,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                    {cluster.name}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                    {cluster.story_count} câu chuyện
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {/* Ghi công nguồn dữ liệu bản đồ bắt buộc luôn hiển thị (docs/15 S2-01) */}
          <View style={styles.attributionRow}>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              {SOVEREIGNTY_LABELS.map((item) => item.nameVi).join(" · ")}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              {OSM_ATTRIBUTION_TEXT}
            </Text>
          </View>
        </View>
      </View>

      <PreviewSheet
        errorMessage={previewError}
        isLoading={previewLoading}
        onClose={handleClosePreview}
        onOpenReader={(storyId) => {
          handleClosePreview();
          onOpenReader(storyId);
        }}
        onPressAuthor={onPressAuthor}
        onRetry={selectedPin !== null ? () => handleOpenPinPreview(selectedPin) : undefined}
        onUnlockDomLua={onUnlockDomLua}
        onUnlockGps={onUnlockGps}
        preview={previewData}
        userDomLuaBalance={userDomLuaBalance}
        userLocation={userLocation}
        visible={selectedPin !== null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  root: {
    flex: 1,
    position: "relative",
  },
  mapCanvas: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  fallbackSurface: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  landBackdrop: {
    position: "absolute",
    top: "10%",
    left: "8%",
    width: "46%",
    height: "78%",
    borderRadius: 48,
    borderWidth: 1,
    opacity: 0.45,
  },
  sovereigntyBadge: {
    position: "absolute",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(18, 20, 23, 0.72)",
  },
  sovereigntyHoangSaFallback: {
    right: 16,
    top: "42%",
  },
  sovereigntyTruongSaFallback: {
    right: 12,
    bottom: "18%",
  },
  sovereigntyText: {
    letterSpacing: 0.2,
  },
  clusterMarker: {
    position: "absolute",
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  cellMarker: {
    position: "absolute",
    minWidth: 48,
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  pinContainer: {
    position: "absolute",
    width: 68,
    height: 68,
    alignItems: "center",
    justifyContent: "center",
  },
  unlockRingPreview: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 34,
    borderWidth: 1.5,
  },
  pinButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  topOverlay: {
    position: "absolute",
    top: 10,
    left: 12,
    right: 12,
    gap: 8,
    zIndex: 10,
  },
  toolbarStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  styleSwitchButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rightControls: {
    position: "absolute",
    right: 12,
    bottom: 176,
    gap: 8,
    zIndex: 10,
  },
  controlButton: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomPanel: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  bottomHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statusTextGroup: {
    flex: 1,
    gap: 2,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  errorText: {
    flex: 1,
  },
  retryChip: {
    minHeight: 44,
    minWidth: 72,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  quickCardsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  quickCard: {
    width: 184,
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: "center",
    gap: 2,
  },
  attributionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
});
