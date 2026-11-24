import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { FadeOverlay } from "./FadeOverlay";
import { UnlockGate } from "./UnlockGate";
import {
  canOpenAuthorProfile,
  computeDistanceToStory,
  formatReadingTime,
  getAuthorDisplayName,
  getCategoryBadgeLabel,
  getOriginBadgeLabel,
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
 * Ngăn kéo đọc thử 20% trượt lên khi chạm vào ghim trên bản đồ (docs/07 mục 3.2, docs/15 S2-04).
 * - Chỉ nhận dữ liệu từ `/preview`, tuyệt đối không gọi `/full` trước khi mở khóa.
 * - Hiện tiêu đề, vùng đất, nhãn nguồn gốc, khoảng cách tính trên máy, đoạn đọc thử có lớp mờ 3 dòng cuối và cổng mở khóa Phase 1A.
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
  const { colors, typography, isDark } = useTheme();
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

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng ngăn kéo đọc thử"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.scrim}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.sheetTopBar}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <Pressable
              accessibilityLabel="Đóng"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={[typography.label, { color: colors.textMuted }]}>Đóng</Text>
            </Pressable>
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
                <Pressable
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
                </Pressable>
              ) : null}
            </View>
          ) : preview !== null ? (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Nhãn danh mục & nguồn gốc */}
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>
                    {getCategoryBadgeLabel(preview.category)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                    {getOriginBadgeLabel(preview.origin_declaration)}
                  </Text>
                </View>

                {preview.viewer.stamp_label !== null ? (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.alertMystery,
                      },
                    ]}
                  >
                    <Text style={[typography.caption, { color: colors.alertMystery }]}>
                      印 {preview.viewer.stamp_label}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Địa danh & bán kính */}
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                📍 {preview.place_label}, {preview.ward_display_name}, {preview.province_name} ·
                Vùng bán kính {preview.unlock_radius_m} m
              </Text>

              {distanceSummary !== null ? (
                <Text
                  style={[
                    typography.label,
                    {
                      color: distanceSummary.isWithinUnlockRadius
                        ? colors.secondaryField
                        : colors.textMuted,
                    },
                  ]}
                >
                  {distanceSummary.label}
                </Text>
              ) : null}

              {/* Tiêu đề truyện */}
              <Text style={[typography.storyTitle, { color: colors.textPrimary }]}>
                {preview.title}
              </Text>

              {/* Tác giả & thời gian đọc */}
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

                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  · {formatReadingTime(preview.reading_time_sec, preview.word_count)} ·{" "}
                  {preview.word_count} từ
                </Text>
              </View>

              {/* Đoạn đọc thử 20% kèm lớp mờ dần 3 dòng cuối nếu chưa mở khóa */}
              <View
                style={[
                  styles.previewBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[typography.storyBody, { color: colors.textPrimary }]}>
                  {preview.hook_preview}
                </Text>
                {!isUnlocked ? <FadeOverlay backgroundColor={colors.surface} height={88} /> : null}
              </View>

              {isUnlocked ? (
                <Pressable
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
                </Pressable>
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

                  <Pressable
                    accessibilityLabel="Mở màn hình đọc toàn trang"
                    accessibilityRole="button"
                    onPress={() => onOpenReader(preview.id)}
                    style={[
                      styles.secondaryActionButton,
                      { borderColor: colors.border, backgroundColor: colors.surface },
                    ]}
                  >
                    <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                      Mở trình đọc toàn màn hình
                    </Text>
                  </Pressable>
                </>
              )}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(18, 20, 23, 0.56)",
  },
  sheet: {
    maxHeight: "86%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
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
    borderRadius: 2,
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
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  authorPressable: {
    minHeight: 44,
    justifyContent: "center",
  },
  previewBox: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  primaryActionButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  secondaryActionButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
