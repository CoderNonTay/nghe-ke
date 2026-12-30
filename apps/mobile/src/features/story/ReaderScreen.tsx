import {
  buildReaderMarginalia,
  formatTrailStopRoman,
  getProvinceGazetteer,
  type LanternTrail,
  type ReaderMarginaliaNote,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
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
import { TactilePressable } from "../../components/TactilePressable";
import type { AppStorage } from "../../lib/key-value-storage";
import { storage as defaultAppStorage } from "../../lib/storage";
import {
  resolveCategoryAccent,
  resolveRegionCodeMonogram,
} from "../../lib/story-artwork";
import {
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { StoryAudioPlayerCard } from "../audio";
import { ProvinceGazetteerSheet } from "../gazetteer/ProvinceGazetteerSheet";
import { FadeOverlay } from "./FadeOverlay";
import { NextStoryBreadcrumbs } from "./NextStoryBreadcrumbs";
import { ReaderSettingsSheet } from "./ReaderSettingsSheet";
import { UnlockGate } from "./UnlockGate";
import {
  canOpenAuthorProfile,
  computeDistanceToStory,
  formatReadingTime,
  getAuthorDisplayName,
  getCategoryEditorialLabel,
  getOriginEditorialLabel,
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
  /** Ứng viên manh mối tiếp theo dùng cho `NextStoryBreadcrumbs` (chỉ hiện sau khi mở khóa). */
  readonly nextStoryCandidates?: readonly RetentionStoryInput[];
  readonly activeTrail?: LanternTrail<RetentionStoryInput> | null;
  readonly illuminatedProvinces?: ReadonlySet<string> | readonly string[];
  readonly defaultMarginaliaOpen?: boolean;
  readonly onOpenProvinceGazetteer?: (provinceCode: string) => void;
  readonly onSelectNextStory?: (story: RetentionStoryInput) => void;
  /** Khu vực tương tác xã hội cuối trang (biểu cảm, lưu truyện, chia sẻ, báo cáo, bình luận 2 tầng). */
  readonly footerSlot?: ReactNode;
}

/**
 * Màn hình Trình đọc Editorial Monograph (Giấy Dó / Sáng / Đêm Khuya, lấy cảm hứng Apple Books & Bear):
 * - Hoàn toàn không dùng ảnh AI `.webp` hay hộp trang trí nặng; ưu tiên chữ Lora thoáng đãng.
 * - Khi chưa mở khóa: chỉ hiện 20% đọc thử + `FadeOverlay` + `UnlockGate` (2 lựa chọn Phase 1A).
 * - Khi mở khóa xong: thay toàn bộ bằng `fullStory.body` và giữ vị trí cuộn.
 * - Cuối bài nhãn `REAL_HISTORICAL` luôn hiện mục "NGUỒN THAM KHẢO".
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
  nextStoryCandidates = [],
  activeTrail = null,
  illuminatedProvinces,
  defaultMarginaliaOpen = false,
  onOpenProvinceGazetteer,
  onSelectNextStory,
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
  const [marginaliaOpen, setMarginaliaOpen] = useState(defaultMarginaliaOpen);
  const [internalGazetteerOpen, setInternalGazetteerOpen] = useState(false);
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
  const layers = themeSpec.isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const categoryAccent = resolveCategoryAccent(
    preview.category,
    themeSpec.isDark ? "night" : "day",
  );
  const regionMonogram = resolveRegionCodeMonogram(
    preview.province_code,
    preview.province_name,
  );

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

  const anchorStory = useMemo<RetentionStoryInput>(
    () => ({
      id: preview.id,
      slug: preview.slug,
      title: preview.title,
      category: preview.category,
      origin_declaration: preview.origin_declaration,
      location_type: preview.location_type,
      province_code: preview.province_code,
      province_name: preview.province_name,
      ward_display_name: preview.ward_display_name,
      place_label: preview.place_label,
      lat: preview.lat,
      lng: preview.lng,
      unlock_radius_m: preview.unlock_radius_m,
      hook_preview: preview.hook_preview,
      word_count: preview.word_count,
      reading_time_sec: preview.reading_time_sec,
      viewer: {
        unlock_state: preview.viewer.unlock_state,
      },
    }),
    [preview],
  );

  const gazetteerEntry = useMemo(
    () => getProvinceGazetteer(preview.province_code),
    [preview.province_code],
  );

  const marginaliaNotes = useMemo<readonly ReaderMarginaliaNote[]>(
    () =>
      buildReaderMarginalia({
        story: anchorStory,
        gazetteer: gazetteerEntry,
        trails: activeTrail ? [activeTrail] : undefined,
      }),
    [activeTrail, anchorStory, gazetteerEntry],
  );

  const trailStopContext = useMemo(() => {
    if (!activeTrail) return null;
    const stop = activeTrail.stops.find((s) => s.story.id === preview.id);
    if (!stop) return null;
    return {
      trailTitle: activeTrail.title,
      romanOrder: formatTrailStopRoman(stop.order),
      totalStops: activeTrail.stops.length,
    };
  }, [activeTrail, preview.id]);

  const progressPercent = `${Math.round(scrollProgress * 100)}%` as `${number}%`;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeSpec.background }]}>
      <View style={[styles.progressTrack, { backgroundColor: themeSpec.border }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: themeSpec.accent, width: progressPercent },
          ]}
        />
      </View>

      <View style={[styles.toolbar, { borderBottomColor: themeSpec.border }]}>
        <TactilePressable
          accessibilityLabel="Quay lại"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.toolbarButton}
        >
          <Text style={[TYPOGRAPHY.label, { color: themeSpec.textPrimary }]}>← Quay lại</Text>
        </TactilePressable>

        <Text
          ellipsizeMode="tail"
          numberOfLines={1}
          style={[TYPOGRAPHY.label, styles.toolbarTitle, { color: themeSpec.textMuted }]}
        >
          {preview.province_name} · {preview.ward_display_name}
        </Text>

        <TactilePressable
          accessibilityLabel="Tùy chỉnh nền đọc và cỡ chữ"
          accessibilityRole="button"
          onPress={() => setSettingsOpen(true)}
          style={[
            styles.settingsButton,
            {
              backgroundColor: themeSpec.surface,
              borderColor: themeSpec.border,
              borderRadius: RADII.full,
              borderCurve: "continuous",
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.label, { color: themeSpec.accent }]}>Aa</Text>
        </TactilePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        ref={scrollViewRef}
        scrollEventThrottle={32}
      >
        {/* Đầu bài Editorial Monograph thuần chữ */}
        <View style={styles.headerBlock}>
          <View style={styles.eyebrowLine}>
            <View
              style={[
                styles.monogramBadge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: categoryAccent }]}>
                {regionMonogram}
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.caption, styles.placeLineText, { color: themeSpec.textMuted }]}>
              {preview.place_label} · {preview.ward_display_name}, {preview.province_name} · Bán kính{" "}
              {preview.unlock_radius_m} m
            </Text>
          </View>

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

          <Text style={[TYPOGRAPHY.storyTitle, { color: themeSpec.textPrimary }]}>
            {preview.title}
          </Text>

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: categoryAccent }]}>
                {getCategoryEditorialLabel(preview.category)}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.accent }]}>
                {getOriginEditorialLabel(preview.origin_declaration)}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: themeSpec.textMuted }]}>
                {formatReadingTime(preview.reading_time_sec, preview.word_count)}
              </Text>
            </View>
          </View>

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
                    backgroundColor: layers.crimsonTint,
                  },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: themeSpec.alertMystery }]}>
                  THỰC ĐỊA · {preview.viewer.stamp_label}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Thanh lớp khám phá Dư Địa Chí & Cung đường (thuần dữ liệu công khai) */}
          <View style={styles.layerControlsRow}>
            <TactilePressable
              accessibilityLabel={
                marginaliaOpen ? "Ẩn Lề sách Dư Địa Chí" : "Mở Lề sách Dư Địa Chí"
              }
              accessibilityRole="button"
              accessibilityState={{ expanded: marginaliaOpen }}
              onPress={() => setMarginaliaOpen((prev) => !prev)}
              style={[
                styles.layerToggleChip,
                {
                  backgroundColor: marginaliaOpen ? layers.amberTint : themeSpec.surface,
                  borderColor: marginaliaOpen ? layers.amberBorder : themeSpec.border,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.accent }]}>
                Lề sách Dư Địa Chí ({marginaliaNotes.length})
              </Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel={`Mở hồ sơ Dư Địa Chí ${preview.province_name}`}
              accessibilityRole="button"
              onPress={() => {
                if (onOpenProvinceGazetteer) {
                  onOpenProvinceGazetteer(preview.province_code);
                } else {
                  setInternalGazetteerOpen(true);
                }
              }}
              style={[
                styles.layerToggleChip,
                {
                  backgroundColor: layers.jadeTint,
                  borderColor: layers.jadeBorder,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.secondaryField }]}>
                Dư Địa Chí · {preview.province_name}
              </Text>
            </TactilePressable>

            {trailStopContext !== null ? (
              <View
                style={[
                  styles.layerToggleChip,
                  { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
                ]}
              >
                <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                  {trailStopContext.trailTitle} · Chặng {trailStopContext.romanOrder}/{trailStopContext.totalStops}
                </Text>
              </View>
            ) : null}
          </View>

          {marginaliaOpen && marginaliaNotes.length > 0 ? (
            <View
              accessibilityLabel="Lề sách Dư Địa Chí"
              style={[
                styles.marginaliaPanel,
                { backgroundColor: themeSpec.surface, borderColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: themeSpec.accent }]}>
                LỀ SÁCH DƯ ĐỊA CHÍ · GHI CHÚ BỐI CẢNH
              </Text>
              {marginaliaNotes.map((note) => (
                <View
                  key={note.id}
                  style={[styles.marginaliaItem, { borderTopColor: themeSpec.border }]}
                >
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.textPrimary }]}>
                    {note.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                    {note.body}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {LT_AUDIO_ENABLED ? (
            <StoryAudioPlayerCard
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
        </View>

        <View style={[styles.divider, { backgroundColor: themeSpec.border }]} />

        {/* Phần văn bản câu chuyện với Drop-Cap mở đầu chương */}
        <View style={styles.bodyWrapper}>
          {paragraphs.map((paragraph, idx) => {
            if (idx === 0 && paragraph.text.length > 1) {
              const chars = Array.from(paragraph.text);
              const firstChar = chars[0] ?? "";
              const restText = chars.slice(1).join("");
              return (
                <View key={paragraph.key} style={styles.dropCapRow}>
                  <View
                    style={[
                      styles.dropCapBox,
                      {
                        borderColor: themeSpec.border,
                        backgroundColor: themeSpec.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dropCapChar,
                        {
                          fontFamily: THEME_TOKENS.fonts.serifBold,
                          color: themeSpec.alertMystery,
                        },
                      ]}
                    >
                      {firstChar}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.dropCapBody,
                      {
                        fontFamily: THEME_TOKENS.fonts.serif,
                        fontSize: prefs.fontSize,
                        lineHeight: readingLineHeight,
                        color: themeSpec.textPrimary,
                      },
                    ]}
                  >
                    {restText}
                  </Text>
                </View>
              );
            }
            return (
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
            );
          })}

          {!isUnlocked ? <FadeOverlay backgroundColor={themeSpec.background} height={108} /> : null}
        </View>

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
              <TactilePressable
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
              </TactilePressable>
            ) : null}
          </View>
        ) : null}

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
              NGUỒN THAM KHẢO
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

        <View style={[styles.footerStats, { borderTopColor: themeSpec.border }]}>
          <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: themeSpec.textMuted }]}>
            {preview.reaction_count} đồng cảm · {preview.comment_count} bình luận ·{" "}
            {preview.word_count} từ
          </Text>
        </View>

        {isUnlocked && onSelectNextStory !== undefined && nextStoryCandidates.length > 0 ? (
          <NextStoryBreadcrumbs
            activeTrail={activeTrail}
            anchorStory={anchorStory}
            candidates={nextStoryCandidates}
            illuminatedProvinces={illuminatedProvinces}
            onSelectStory={onSelectNextStory}
            themeSpec={themeSpec}
          />
        ) : null}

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

      {onOpenProvinceGazetteer === undefined ? (
        <ProvinceGazetteerSheet
          onClose={() => setInternalGazetteerOpen(false)}
          provinceCode={preview.province_code}
          status={isUnlocked ? "remote_unlocked" : "unexplored"}
          styleMode={themeSpec.isDark ? "night" : "day"}
          visible={internalGazetteerOpen}
        />
      ) : null}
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
    borderBottomWidth: HAIRLINE_WIDTH,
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
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 44,
    gap: 18,
  },
  headerBlock: {
    gap: 12,
  },
  eyebrowLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  monogramBadge: {
    minWidth: 30,
    height: 24,
    borderRadius: 6,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  placeLineText: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  authorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 2,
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
    borderRadius: RADII.xs,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  layerControlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  layerToggleChip: {
    minHeight: 36,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  marginaliaPanel: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 12,
    gap: 8,
  },
  marginaliaItem: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 8,
    gap: 2,
  },
  divider: {
    height: HAIRLINE_WIDTH,
    width: "100%",
  },
  bodyWrapper: {
    position: "relative",
    gap: 16,
  },
  dropCapRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  dropCapBox: {
    width: 48,
    height: 52,
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  dropCapChar: {
    fontSize: 32,
    lineHeight: 38,
  },
  dropCapBody: {
    flex: 1,
  },
  loadingFullBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  errorCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    gap: 12,
  },
  retryButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  unlockSection: {
    gap: 10,
  },
  sourceNoteCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    gap: 8,
  },
  footerStats: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 14,
  },
  footerSlot: {
    gap: 16,
  },
});
