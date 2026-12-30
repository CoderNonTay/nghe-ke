import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { BreathingPulseDot } from "../../components/BreathingPulseDot";
import { PerspectiveCard3D } from "../../components/PerspectiveCard3D";
import { TactilePressable } from "../../components/TactilePressable";
import {
  resolveCategoryAccent,
  resolveRegionCodeMonogram,
} from "../../lib/story-artwork";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  MONOGRAPH_METRICS,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { StoryAudioPlayerCard } from "../audio";
import { FadeOverlay } from "./FadeOverlay";
import { UnlockGate } from "./UnlockGate";
import {
  canOpenAuthorProfile,
  computeDistanceToStory,
  formatReadingTime,
  getAuthorDisplayName,
  getCategoryEditorialLabel,
  getOriginEditorialLabel,
  READER_THEMES,
  type StoryPreview,
  shouldFetchFullStory,
  type UserCoordinates,
} from "./useReaderPrefs";

export interface PreviewSheetProps {
  readonly visible: boolean;
  readonly preview: StoryPreview | null;
  readonly isLoading?: boolean;
  readonly errorMessage?: string | null;
  readonly userLocation?: UserCoordinates | null;
  readonly userDomLuaBalance?: number | null;
  readonly onClose: () => void;
  readonly onRetry?: () => void;
  readonly onOpenReader: (storyId: string) => void;
  readonly onUnlockGps?: (story: StoryPreview) => void | Promise<void>;
  readonly onUnlockDomLua?: (story: StoryPreview) => void | Promise<void>;
  readonly onPressAuthor?: (authorId: string) => void;
}

/**
 * Ngăn kéo đọc thử 20% Editorial Monograph (0 ảnh AI `.webp`, 0 emoji):
 * - Chỉ nhận dữ liệu từ `/preview`, tuyệt đối không gọi `/full` trước khi mở khóa.
 * - Hiện monogram vùng đất, danh mục, nhãn nguồn gốc, khoảng cách tính trên máy, đoạn đọc thử có lớp mờ và cổng mở khóa Phase 1A.
 */
export function PreviewSheet({
  visible,
  preview,
  isLoading = false,
  errorMessage = null,
  userLocation = null,
  userDomLuaBalance = null,
  onClose,
  onRetry,
  onOpenReader,
  onUnlockGps,
  onUnlockDomLua,
  onPressAuthor,
}: PreviewSheetProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const readerThemeSpec = isDark ? READER_THEMES.dem_khuya : READER_THEMES.giay_do;
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const isUnlocked =
    preview !== null && shouldFetchFullStory(preview.viewer.unlock_state);
  const distanceSummary =
    preview !== null
      ? computeDistanceToStory(
          userLocation,
          { lat: preview.lat, lng: preview.lng },
          preview.unlock_radius_m,
        )
      : null;
  const categoryAccent =
    preview !== null ? resolveCategoryAccent(preview.category, mode) : colors.primaryAccessible;
  const regionMonogram =
    preview !== null
      ? resolveRegionCodeMonogram(preview.province_code, preview.province_name)
      : "VN";

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng ngăn kéo đọc thử"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo đọc thử câu chuyện"
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor: colors.background,
          borderColor: layers.hairline,
        },
      ]}
      styleMode={mode}
      visible={visible}
    >
          <View style={styles.sheetTopBar}>
            <View style={[styles.handle, { backgroundColor: layers.hairline }]} />
            <TactilePressable
              accessibilityLabel="Đóng"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={[typography.label, { color: colors.textMuted }]}>Đóng</Text>
            </TactilePressable>
          </View>

          {isLoading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={colors.primaryAccessible} size="large" />
              <Text style={[typography.body, { color: colors.textMuted }]}>
                Đang mở đoạn trích câu chuyện...
              </Text>
            </View>
          ) : errorMessage !== null ? (
            <View style={styles.stateBox}>
              <Text
                accessibilityRole="alert"
                style={[typography.body, styles.centerText, { color: colors.alertMystery }]}
              >
                {errorMessage}
              </Text>
              {onRetry !== undefined ? (
                <TactilePressable
                  accessibilityLabel="Thử tải lại đoạn đọc thử"
                  accessibilityRole="button"
                  onPress={onRetry}
                  style={[
                    styles.primaryActionButton,
                    { backgroundColor: colors.primaryAccessible },
                  ]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Thử lại
                  </Text>
                </TactilePressable>
              ) : null}
            </View>
          ) : preview !== null ? (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Đầu thẻ biên tập thuần chữ thay thế ảnh AI, nâng chiều sâu 3D thụ động */}
              <PerspectiveCard3D
                contentStyle={styles.editorialHeaderInner}
                maxTiltDeg={4}
                style={[
                  styles.editorialHeaderCard,
                  ELEVATION.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      distanceSummary?.isWithinUnlockRadius === true || isUnlocked
                        ? layers.jadeBorder
                        : layers.hairline,
                  },
                ]}
                styleMode={mode}
              >
                <View
                  pointerEvents="none"
                  style={[styles.categoryStripe, { backgroundColor: categoryAccent }]}
                />
                <View style={styles.editorialTopRow}>
                  <View
                    style={[
                      styles.monogramBox,
                      {
                        backgroundColor: colors.background,
                        borderColor: layers.hairline,
                      },
                    ]}
                  >
                    <Text style={[typography.label, { color: categoryAccent }]}>
                      {regionMonogram}
                    </Text>
                  </View>
                  <View style={styles.editorialMetaCol}>
                    <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
                      {preview.province_name.toLocaleUpperCase("vi-VN")} ·{" "}
                      {preview.ward_display_name.toLocaleUpperCase("vi-VN")}
                    </Text>
                    <Text numberOfLines={1} style={[typography.label, { color: colors.textPrimary }]}>
                      {preview.place_label} · Bán kính {preview.unlock_radius_m} m
                    </Text>
                  </View>
                </View>

                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.background, borderColor: layers.hairline },
                    ]}
                  >
                    <Text style={[typography.caption, { color: categoryAccent }]}>
                      {getCategoryEditorialLabel(preview.category)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.background, borderColor: layers.hairline },
                    ]}
                  >
                    <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                      {getOriginEditorialLabel(preview.origin_declaration)}
                    </Text>
                  </View>

                  {preview.viewer.stamp_label !== null ? (
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: layers.jadeTint,
                          borderColor: layers.jadeBorder,
                        },
                      ]}
                    >
                      <Text style={[typography.caption, { color: colors.secondaryField }]}>
                        THỰC ĐỊA · {preview.viewer.stamp_label}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </PerspectiveCard3D>

              {distanceSummary !== null ? (
                <View
                  style={[
                    styles.distanceHighlightPill,
                    {
                      backgroundColor: distanceSummary.isWithinUnlockRadius
                        ? layers.jadeTint
                        : colors.surface,
                      borderColor: distanceSummary.isWithinUnlockRadius
                        ? layers.jadeBorder
                        : layers.hairline,
                    },
                  ]}
                >
                  <BreathingPulseDot
                    active={distanceSummary.isWithinUnlockRadius}
                    color={
                      distanceSummary.isWithinUnlockRadius
                        ? colors.secondaryField
                        : colors.primaryAccessible
                    }
                    size={7}
                  />
                  <Text
                    style={[
                      typography.label,
                      styles.distanceText,
                      {
                        color: distanceSummary.isWithinUnlockRadius
                          ? colors.secondaryField
                          : colors.textMuted,
                      },
                    ]}
                  >
                    {distanceSummary.isWithinUnlockRadius
                      ? `${distanceSummary.label} · Mở miễn phí 0đ`
                      : distanceSummary.label}
                  </Text>
                </View>
              ) : null}

              <Text style={[typography.storyTitle, { color: colors.textPrimary }]}>
                {preview.title}
              </Text>

              <View style={styles.metaRow}>
                {canOpenAuthorProfile(preview.author) && onPressAuthor !== undefined ? (
                  <Pressable
                    accessibilityLabel={`Xem hồ sơ tác giả ${getAuthorDisplayName(preview.author)}`}
                    accessibilityRole="button"
                    onPress={() => onPressAuthor(preview.author.id)}
                    style={styles.authorPressable}
                  >
                    <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                      {getAuthorDisplayName(preview.author)}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[typography.label, { color: colors.textMuted }]}>
                    {getAuthorDisplayName(preview.author)}
                  </Text>
                )}

                <Text style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}>
                  · {formatReadingTime(preview.reading_time_sec, preview.word_count)} ·{" "}
                  {preview.word_count} từ
                </Text>
              </View>

              {LT_AUDIO_ENABLED ? (
                <StoryAudioPlayerCard
                  compact
                  story={{
                    id: preview.id,
                    slug: preview.slug,
                    title: preview.title,
                    place_label: preview.place_label,
                    province_code: preview.province_code,
                    unlock_state: preview.viewer.unlock_state,
                  }}
                />
              ) : null}

              <View
                style={[
                  styles.previewBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: layers.hairline,
                  },
                ]}
              >
                <Text style={[typography.storyBody, { color: colors.textPrimary }]}>
                  {preview.hook_preview}
                </Text>
                {!isUnlocked ? <FadeOverlay backgroundColor={colors.surface} height={88} /> : null}
              </View>

              {isUnlocked ? (
                <TactilePressable
                  accessibilityLabel="Đọc trọn vẹn câu chuyện"
                  accessibilityRole="button"
                  onPress={() => onOpenReader(preview.id)}
                  style={[
                    styles.primaryActionButton,
                    { backgroundColor: colors.primaryAccessible },
                  ]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Đọc trọn vẹn câu chuyện
                  </Text>
                </TactilePressable>
              ) : (
                <>
                  <UnlockGate
                    displayLat={preview.lat}
                    displayLng={preview.lng}
                    domLuaPrice={preview.unlock_options.dom_lua_price}
                    onUnlockDomLua={
                      onUnlockDomLua !== undefined ? () => onUnlockDomLua(preview) : undefined
                    }
                    onUnlockGps={onUnlockGps !== undefined ? () => onUnlockGps(preview) : undefined}
                    placeLabel={preview.place_label}
                    themeSpec={readerThemeSpec}
                    unlockRadiusM={preview.unlock_radius_m}
                    userDomLuaBalance={userDomLuaBalance}
                    userLocation={userLocation}
                  />

                  <TactilePressable
                    accessibilityLabel="Mở màn hình đọc toàn trang"
                    accessibilityRole="button"
                    onPress={() => onOpenReader(preview.id)}
                    style={[
                      styles.secondaryActionButton,
                      { borderColor: layers.hairline, backgroundColor: colors.surface },
                    ]}
                  >
                    <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                      Mở trình đọc toàn màn hình
                    </Text>
                  </TactilePressable>
                </>
              )}
            </ScrollView>
          ) : null}
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  sheetTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    marginBottom: 4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: RADII.full,
  },
  closeButton: {
    position: "absolute",
    right: 0,
    minHeight: 44,
    minWidth: 44,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  stateBox: {
    paddingVertical: 32,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  centerText: {
    textAlign: "center",
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 12,
  },
  editorialHeaderCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
  },
  editorialHeaderInner: {
    position: "relative",
    paddingLeft: 16,
    paddingRight: 14,
    paddingVertical: 12,
    gap: 10,
  },
  distanceHighlightPill: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  distanceDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.full,
  },
  distanceText: {
    flex: 1,
  },
  categoryStripe: {
    position: "absolute",
    left: 0,
    top: 10,
    bottom: 10,
    width: MONOGRAPH_METRICS.categoryStripeWidth,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  editorialTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  monogramBox: {
    minWidth: 36,
    height: 36,
    borderRadius: RADII.xs,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  editorialMetaCol: {
    flex: 1,
    gap: 2,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  badge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  authorPressable: {
    minHeight: 44,
    justifyContent: "center",
  },
  previewBox: {
    position: "relative",
    overflow: "hidden",
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
  },
  primaryActionButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  secondaryActionButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
