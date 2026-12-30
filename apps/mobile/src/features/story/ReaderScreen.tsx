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
import { HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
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

function formatShortProvinceName(name: string): string {
  return name.replace(/^(Thành phố|Tỉnh)\s+/i, "").trim();
}

/**
 * Màn hình Trình đọc chuẩn Dư Địa Chí thanh lịch (Substack / Readwise):
 * - Thanh trên cùng gọn: ← · Địa danh · Tỉnh · Aa (không viền pill).
 * - Đầu bài phẳng, không hộp thẻ, không monogram, không dãy pill.
 * - Audio bar đồng bộ theme ngay dưới tiêu đề, nội dung truyện mở đầu ngay nửa trên màn hình.
 * - Toàn bộ metadata phụ (Nguồn tham khảo, Lề sách, Dư Địa Chí, Cung Đường, Đọc tiếp) xếp phẳng bên dưới bằng đường kẻ mảnh.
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
  const shortProvince = formatShortProvinceName(preview.province_name);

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
  const metadataLine = `${getCategoryEditorialLabel(preview.category)} · ${getOriginEditorialLabel(preview.origin_declaration)} · ${formatReadingTime(preview.reading_time_sec, preview.word_count)}`;
  const contextLine = distanceSummary !== null ? distanceSummary.label : preview.ward_display_name;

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

      {/* Thanh trên cùng gọn kiểu sách: ← · Địa danh · Tỉnh · Aa */}
      <View style={[styles.toolbar, { borderBottomColor: themeSpec.border }]}>
        <TactilePressable
          accessibilityLabel="Quay lại"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.toolbarIconButton}
        >
          <Text style={[TYPOGRAPHY.heading, { color: themeSpec.textPrimary }]}>←</Text>
        </TactilePressable>

        <Text
          numberOfLines={1}
          style={[TYPOGRAPHY.label, styles.toolbarTitle, { color: themeSpec.textMuted }]}
        >
          {preview.place_label} · {shortProvince}
        </Text>

        <TactilePressable
          accessibilityLabel="Tùy chỉnh nền đọc và cỡ chữ"
          accessibilityRole="button"
          onPress={() => setSettingsOpen(true)}
          style={styles.toolbarIconButton}
        >
          <Text style={[TYPOGRAPHY.button, { color: themeSpec.accent }]}>Aa</Text>
        </TactilePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        ref={scrollViewRef}
        scrollEventThrottle={32}
      >
        {/* Header phẳng: 1 dòng metadata -> tiêu đề Serif lớn -> 1 dòng tác giả & khoảng cách */}
        <View style={styles.headerBlock}>
          <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
            {metadataLine}
          </Text>

          <Text style={[TYPOGRAPHY.storyTitle, { color: themeSpec.textPrimary }]}>
            {preview.title}
          </Text>

          <View style={styles.bylineRow}>
            {allowProfileTap ? (
              <Pressable
                accessibilityLabel={`Xem hồ sơ tác giả ${authorName}`}
                accessibilityRole="button"
                onPress={() => onPressAuthor?.(preview.author.id)}
                style={styles.authorTapTarget}
              >
                <Text style={[TYPOGRAPHY.caption, { color: themeSpec.accent }]}>
                  {authorName}
                </Text>
              </Pressable>
            ) : (
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                {authorName}
              </Text>
            )}

            <Text
              style={[
                TYPOGRAPHY.caption,
                styles.bylineContext,
                {
                  color:
                    distanceSummary?.isWithinUnlockRadius === true
                      ? themeSpec.secondaryField
                      : themeSpec.textMuted,
                },
              ]}
            >
              {" "}
              · {contextLine}
              {preview.viewer.stamp_label !== null
                ? ` · Thực địa · ${preview.viewer.stamp_label}`
                : ""}
            </Text>
          </View>
        </View>

        {/* Thanh nghe kể 1 hàng ngang đồng bộ theme ngay dưới header */}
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
            themeSpec={themeSpec}
          />
        ) : null}

        <View style={[styles.divider, { backgroundColor: themeSpec.border }]} />

        {/* Nội dung truyện trực tiếp, sạch chữ kiểu sách, không hộp drop-cap */}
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

        {isUnlocked && isLoadingFull ? (
          <View style={styles.loadingFullBox}>
            <ActivityIndicator color={themeSpec.accent} size="small" />
            <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
              Đang tải toàn văn câu chuyện...
            </Text>
          </View>
        ) : null}

        {isUnlocked && fullErrorMessage !== null ? (
          <View style={[styles.errorSection, { borderTopColor: themeSpec.border }]}>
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
                    { color: themeSpec.isDark ? themeSpec.background : "#FDFBF7" },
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

        {/* Metadata phụ xếp phẳng bên dưới nội dung & cổng mở khóa */}
        <View style={styles.bottomMetaList}>
          {isUnlocked && preview.origin_declaration === "REAL_HISTORICAL" ? (
            <View style={[styles.metaRowSection, { borderTopColor: themeSpec.border }]}>
              <Text style={[TYPOGRAPHY.label, { color: themeSpec.accent }]}>
                Nguồn tham khảo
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

          {marginaliaNotes.length > 0 ? (
            <View style={[styles.flatRowWrapper, { borderTopColor: themeSpec.border }]}>
              <TactilePressable
                accessibilityLabel={
                  marginaliaOpen ? "Ẩn Lề sách Dư Địa Chí" : "Mở Lề sách Dư Địa Chí"
                }
                accessibilityRole="button"
                accessibilityState={{ expanded: marginaliaOpen }}
                onPress={() => setMarginaliaOpen((prev) => !prev)}
                style={styles.flatLinkRow}
              >
                <Text style={[TYPOGRAPHY.label, styles.flexText, { color: themeSpec.textPrimary }]}>
                  Lề sách Dư Địa Chí ({marginaliaNotes.length})
                </Text>
                <Text style={[TYPOGRAPHY.label, { color: themeSpec.textMuted }]}>
                  {marginaliaOpen ? "▾" : "▸"}
                </Text>
              </TactilePressable>

              {marginaliaOpen ? (
                <View style={styles.marginaliaList}>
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
            </View>
          ) : null}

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
            style={[styles.flatLinkRow, styles.flatRowTopBorder, { borderTopColor: themeSpec.border }]}
          >
            <Text style={[TYPOGRAPHY.label, styles.flexText, { color: themeSpec.secondaryField }]}>
              Dư Địa Chí · {preview.province_name}
            </Text>
            <Text style={[TYPOGRAPHY.label, { color: themeSpec.textMuted }]}>→</Text>
          </TactilePressable>

          {trailStopContext !== null ? (
            <View
              style={[
                styles.flatLinkRow,
                styles.flatRowTopBorder,
                { borderTopColor: themeSpec.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, styles.flexText, { color: themeSpec.textPrimary }]}>
                Cung Đường Đèn Lồng
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
                {trailStopContext.trailTitle} · Chặng {trailStopContext.romanOrder}/
                {trailStopContext.totalStops}
              </Text>
            </View>
          ) : null}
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
    height: 2,
    width: "100%",
  },
  progressFill: {
    height: 2,
  },
  toolbar: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    borderBottomWidth: HAIRLINE_WIDTH,
    gap: 8,
  },
  toolbarIconButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  toolbarTitle: {
    flex: 1,
    textAlign: "center",
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 96,
    gap: 14,
  },
  headerBlock: {
    gap: 6,
  },
  bylineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  authorTapTarget: {
    minHeight: 28,
    justifyContent: "center",
  },
  bylineContext: {
    flexShrink: 1,
  },
  divider: {
    height: HAIRLINE_WIDTH,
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
  errorSection: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 16,
    gap: 12,
  },
  retryButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  unlockSection: {
    gap: 10,
    marginTop: 4,
  },
  bottomMetaList: {
    marginTop: 8,
  },
  metaRowSection: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingVertical: 14,
    gap: 6,
  },
  footerStats: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingVertical: 14,
  },
  flatRowWrapper: {
    borderTopWidth: HAIRLINE_WIDTH,
  },
  flatRowTopBorder: {
    borderTopWidth: HAIRLINE_WIDTH,
  },
  flatLinkRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  flexText: {
    flex: 1,
  },
  marginaliaList: {
    paddingBottom: 12,
    gap: 10,
  },
  marginaliaItem: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    gap: 2,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  footerSlot: {
    gap: 16,
  },
});
