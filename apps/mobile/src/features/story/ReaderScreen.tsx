import { type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { AppStorage } from "../../lib/key-value-storage";
import { storage as defaultAppStorage } from "../../lib/storage";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { FadeOverlay } from "./FadeOverlay";
import { ReaderSettingsSheet } from "./ReaderSettingsSheet";
import { UnlockGate } from "./UnlockGate";
import {
  canOpenAuthorProfile,
  computeDistanceToStory,
  formatReadingTime,
  getAuthorDisplayName,
  getCategoryBadgeLabel,
  getOriginBadgeLabel,
  resolveDisplayedStoryBody,
  type StoryFull,
  type StoryPreview,
  shouldFetchFullStory,
  type UserCoordinates,
  useReaderPrefs,
} from "./useReaderPrefs";

export interface ReaderScreenProps {
  readonly preview: StoryPreview;
  /** Chỉ có giá trị sau khi truyện đã mở khóa (`UNLOCKED` hoặc `OWN`). */
  readonly fullStory: StoryFull | null;
  readonly isLoadingFull?: boolean;
  readonly fullErrorMessage?: string | null;
  readonly isUnlocking?: boolean;
  readonly unlockErrorMessage?: string | null;
  readonly userLocation?: UserCoordinates | null;
  readonly userDomLuaBalance?: number | null;
  /** Cho phép truyền kho lưu trữ khác trong kiểm thử; mặc định dùng MMKV `storage.ts`. */
  readonly storage?: AppStorage;
  readonly onBack: () => void;
  readonly onRetryFull?: () => void;
  readonly onUnlockGps?: () => void | Promise<void>;
  readonly onUnlockDomLua?: () => void | Promise<void>;
  readonly onPressAuthor?: (authorId: string) => void;
  readonly onScrollProgressChange?: (scrollPct: number) => void;
  /** Khu vực tương tác xã hội cuối trang (biểu cảm, lưu truyện, chia sẻ, báo cáo, bình luận 2 tầng). */
  readonly footerSlot?: ReactNode;
}

/**
 * Màn hình Trình đọc ba nền (Giấy Dó / Sáng / Đêm Khuya) chuẩn docs/07 mục 3.3 & docs/15 S2-04:
 * - Thanh tiến độ đọc mảnh ở mép trên, nút `Aa` mở bảng chỉnh nền/cỡ chữ/giãn dòng lưu bền vững qua MMKV.
 * - Đầu bài hiện địa danh, danh mục, nhãn nguồn gốc (📜 Tư liệu / 🗣️ Lời đồn / ✍️ Sáng tác), thời gian đọc và tác giả.
 * - Khi chưa mở khóa: chỉ hiện 20% đọc thử + lớp sương mờ + `UnlockGate` (2 lựa chọn Phase 1A).
 * - Khi mở khóa xong: thay toàn bộ bằng `fullStory.body` (không ghép trùng khi đọc thử kết thúc bằng "…") và giữ vị trí cuộn.
 * - Cuối bài nhãn `REAL_HISTORICAL` luôn hiện mục "Nguồn tham khảo".
 */
export function ReaderScreen({
  preview,
  fullStory,
  isLoadingFull = false,
  fullErrorMessage = null,
  isUnlocking = false,
  unlockErrorMessage = null,
  userLocation = null,
  userDomLuaBalance = null,
  storage = defaultAppStorage,
  onBack,
  onRetryFull,
  onUnlockGps,
  onUnlockDomLua,
  onPressAuthor,
  onScrollProgressChange,
  footerSlot,
}: ReaderScreenProps) {
  const {
    prefs,
    themeSpec,
    setTheme,
    setFontSize,
    increaseFontSize,
    decreaseFontSize,
    setLineHeightMultiplier,
    resetPrefs,
  } = useReaderPrefs(storage);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const lastScrollYRef = useRef<number>(0);
  const previousFullDisplayedRef = useRef<boolean>(false);

  const isUnlocked = shouldFetchFullStory(preview.viewer.unlock_state);
  const { text: displayedText, isFullBody } = resolveDisplayedStoryBody({
    hookPreview: preview.hook_preview,
    fullBody: fullStory?.body ?? null,
    unlockState: preview.viewer.unlock_state,
  });

  // Giữ vị trí cuộn khi văn bản chuyển mượt từ đoạn đọc thử 20% sang toàn văn sau khi mở khóa (docs/15 S2-04).
  useEffect(() => {
    if (isFullBody && !previousFullDisplayedRef.current && lastScrollYRef.current > 0) {
      const targetY = lastScrollYRef.current;
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollTo({ y: targetY, animated: false });
      });
    }
    previousFullDisplayedRef.current = isFullBody;
  }, [isFullBody]);

  const paragraphs = useMemo(() => {
    const normalized = displayedText.replace(/\r\n/g, "\n");
    const items: Array<{ readonly key: string; readonly text: string }> = [];
    let cursor = 0;
    for (const part of normalized.split(/\n{2,}|\n/)) {
      const trimmed = part.trim();
      if (trimmed.length > 0) {
        items.push({
          key: `${isFullBody ? "full" : "preview"}-${cursor}-${trimmed.slice(0, 16)}`,
          text: trimmed,
        });
      }
      cursor += part.length + 1;
    }
    return items;
  }, [displayedText, isFullBody]);

  const distanceSummary = useMemo(
    () =>
      computeDistanceToStory(
        userLocation,
        { lat: preview.lat, lng: preview.lng },
        preview.unlock_radius_m,
      ),
    [userLocation, preview.lat, preview.lng, preview.unlock_radius_m],
  );

  const authorName = getAuthorDisplayName(preview.author);
  const allowProfileTap = canOpenAuthorProfile(preview.author) && onPressAuthor !== undefined;
  const readingLineHeight = Math.round(prefs.fontSize * prefs.lineHeightMultiplier);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    lastScrollYRef.current = Math.max(0, contentOffset.y);
    const maxScrollable = contentSize.height - layoutMeasurement.height;
    if (maxScrollable <= 0) {
      const nextRatio = isFullBody ? 1 : 0;
      setScrollProgress(nextRatio);
      if (isFullBody) {
        onScrollProgressChange?.(100);
      }
      return;
    }
    const nextRatio = Math.max(0, Math.min(1, contentOffset.y / maxScrollable));
    setScrollProgress(nextRatio);
    onScrollProgressChange?.(Math.round(nextRatio * 100));
  };

  const progressPercent = `${Math.round(scrollProgress * 100)}%` as `${number}%`;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeSpec.background }]}>
      {/* Thanh tiến độ đọc mảnh ở sát mép trên */}
      <View style={[styles.progressTrack, { backgroundColor: themeSpec.border }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: themeSpec.accent, width: progressPercent },
          ]}
        />
      </View>

      {/* Thanh công cụ đầu trang */}
      <View style={[styles.toolbar, { borderBottomColor: themeSpec.border }]}>
        <Pressable
          accessibilityLabel="Quay lại"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.toolbarButton}
        >
          <Text style={[TYPOGRAPHY.label, { color: themeSpec.textPrimary }]}>← Quay lại</Text>
        </Pressable>

        <Text
          ellipsizeMode="tail"
          numberOfLines={1}
          style={[TYPOGRAPHY.label, styles.toolbarTitle, { color: themeSpec.textMuted }]}
        >
          {preview.place_label}
        </Text>

        <Pressable
          accessibilityLabel="Tùy chỉnh nền đọc và cỡ chữ"
          accessibilityRole="button"
          onPress={() => setSettingsOpen(true)}
          style={[
            styles.settingsButton,
            {
              backgroundColor: themeSpec.surface,
              borderColor: themeSpec.border,
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.label, { color: themeSpec.accent }]}>Aa</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        ref={scrollViewRef}
        scrollEventThrottle={32}
      >
        {/* Đầu bài: vùng đất, danh mục, nhãn nguồn gốc, thời gian đọc */}
        <View style={styles.headerBlock}>
          <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
            📍 {preview.place_label}, {preview.ward_display_name}, {preview.province_name} • Vùng
            bán kính {preview.unlock_radius_m} m
          </Text>

          {distanceSummary !== null ? (
            <Text
              style={[
                TYPOGRAPHY.caption,
                {
                  color: distanceSummary.isWithinUnlockRadius
                    ? themeSpec.secondaryField
                    : themeSpec.textMuted,
                },
              ]}
            >
              {distanceSummary.label}
            </Text>
          ) : null}

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textPrimary }]}>
                {getCategoryBadgeLabel(preview.category)}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.accent }]}>
                {getOriginBadgeLabel(preview.origin_declaration)}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                {formatReadingTime(preview.reading_time_sec, preview.word_count)}
              </Text>
            </View>
          </View>

          <Text style={[TYPOGRAPHY.storyTitle, { color: themeSpec.textPrimary }]}>
            {preview.title}
          </Text>

          {/* Thẻ tác giả: vô hiệu hóa bấm vào hồ sơ nếu đã xóa ẩn danh */}
          <View style={styles.authorRow}>
            {allowProfileTap ? (
              <Pressable
                accessibilityLabel={`Xem hồ sơ tác giả ${authorName}`}
                accessibilityRole="button"
                onPress={() => onPressAuthor?.(preview.author.id)}
                style={styles.authorTapTarget}
              >
                <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.accent }]}>
                  {authorName}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                  @{preview.author.username}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.authorStatic}>
                <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.textMuted }]}>
                  {authorName}
                </Text>
                {preview.author.is_deleted ? (
                  <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                    Tài khoản đã ẩn danh
                  </Text>
                ) : null}
              </View>
            )}

            {preview.viewer.stamp_label !== null ? (
              <View
                style={[
                  styles.stampBadge,
                  {
                    borderColor: themeSpec.alertMystery,
                    backgroundColor: themeSpec.surface,
                  },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: themeSpec.alertMystery }]}>
                  印 {preview.viewer.stamp_label}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: themeSpec.border }]} />

        {/* Phần văn bản câu chuyện */}
        <View style={styles.bodyWrapper}>
          {paragraphs.map((paragraph) => (
            <Text
              key={paragraph.key}
              style={{
                fontFamily: THEME_TOKENS.fonts.serif,
                fontSize: prefs.fontSize,
                lineHeight: readingLineHeight,
                color: themeSpec.textPrimary,
              }}
            >
              {paragraph.text}
            </Text>
          ))}

          {!isUnlocked ? <FadeOverlay backgroundColor={themeSpec.background} height={96} /> : null}
        </View>

        {/* Đang tải toàn văn sau khi đã mở khóa */}
        {isUnlocked && isLoadingFull ? (
          <View style={styles.loadingFullBox}>
            <ActivityIndicator color={themeSpec.accent} size="small" />
            <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
              Đang tải toàn văn câu chuyện...
            </Text>
          </View>
        ) : null}

        {isUnlocked && fullErrorMessage !== null ? (
          <View
            style={[
              styles.errorCard,
              { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
            ]}
          >
            <Text
              accessibilityRole="alert"
              style={[TYPOGRAPHY.body, { color: themeSpec.alertMystery }]}
            >
              {fullErrorMessage}
            </Text>
            {onRetryFull !== undefined ? (
              <Pressable
                accessibilityLabel="Thử tải lại toàn văn câu chuyện"
                accessibilityRole="button"
                onPress={onRetryFull}
                style={[styles.retryButton, { backgroundColor: themeSpec.accent }]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.button,
                    { color: themeSpec.isDark ? themeSpec.background : "#FFFFFF" },
                  ]}
                >
                  Thử lại
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Cổng mở khóa khi chưa mở */}
        {!isUnlocked ? (
          <View style={styles.unlockSection}>
            <UnlockGate
              displayLat={preview.lat}
              displayLng={preview.lng}
              domLuaPrice={preview.unlock_options.dom_lua_price}
              isBusy={isUnlocking}
              onUnlockDomLua={onUnlockDomLua}
              onUnlockGps={onUnlockGps}
              placeLabel={preview.place_label}
              themeSpec={themeSpec}
              unlockRadiusM={preview.unlock_radius_m}
              userDomLuaBalance={userDomLuaBalance}
              userLocation={userLocation}
            />
            {unlockErrorMessage !== null ? (
              <Text
                accessibilityRole="alert"
                style={[TYPOGRAPHY.caption, { color: themeSpec.alertMystery }]}
              >
                {unlockErrorMessage}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Cuối bài nhãn Tư liệu (REAL_HISTORICAL): luôn hiển thị mục Nguồn tham khảo */}
        {isUnlocked && preview.origin_declaration === "REAL_HISTORICAL" ? (
          <View
            style={[
              styles.sourceNoteCard,
              {
                backgroundColor: themeSpec.surface,
                borderColor: themeSpec.border,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: themeSpec.accent }]}>
              📜 Nguồn tham khảo
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: themeSpec.textPrimary }]}>
              {fullStory?.source_note !== null &&
              fullStory?.source_note !== undefined &&
              fullStory.source_note.trim().length > 0
                ? fullStory.source_note
                : "Đang cập nhật ghi chú nguồn tư liệu từ tác giả."}
            </Text>
          </View>
        ) : null}

        {/* Thống kê tương tác gọn cuối bài */}
        <View style={[styles.footerStats, { borderTopColor: themeSpec.border }]}>
          <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
            {preview.reaction_count} cảm xúc · {preview.comment_count} bình luận ·{" "}
            {preview.word_count} từ
          </Text>
        </View>

        {/* Tương tác xã hội & Bình luận 2 tầng gắn từ màn hình đọc */}
        {footerSlot !== undefined ? <View style={styles.footerSlot}>{footerSlot}</View> : null}
      </ScrollView>

      <ReaderSettingsSheet
        onClose={() => setSettingsOpen(false)}
        onDecreaseFontSize={decreaseFontSize}
        onIncreaseFontSize={increaseFontSize}
        onReset={resetPrefs}
        onSelectFontSize={setFontSize}
        onSelectLineHeight={setLineHeightMultiplier}
        onSelectTheme={setTheme}
        prefs={prefs}
        visible={settingsOpen}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  progressTrack: {
    height: 3,
    width: "100%",
  },
  progressFill: {
    height: 3,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    gap: 10,
  },
  toolbarButton: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: "center",
  },
  toolbarTitle: {
    flex: 1,
    textAlign: "center",
  },
  settingsButton: {
    minHeight: 44,
    minWidth: 48,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
    gap: 18,
  },
  headerBlock: {
    gap: 10,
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
  authorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 4,
  },
  authorTapTarget: {
    minHeight: 44,
    justifyContent: "center",
  },
  authorStatic: {
    justifyContent: "center",
    gap: 2,
  },
  stampBadge: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    width: "100%",
  },
  bodyWrapper: {
    position: "relative",
    gap: 16,
  },
  loadingFullBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  errorCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  retryButton: {
    minHeight: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  unlockSection: {
    gap: 10,
  },
  sourceNoteCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  footerStats: {
    borderTopWidth: 1,
    paddingTop: 14,
  },
  footerSlot: {
    gap: 16,
  },
});
