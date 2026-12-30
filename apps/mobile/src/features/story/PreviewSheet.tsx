import {
  BUSINESS_RULES,
  getNarratorVoiceOption,
  resolveStoryAudioMeta,
  resolveStoryVoiceAudioId,
} from "@nghe-ke/shared";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Circle, Defs, RadialGradient, Stop, Svg } from "react-native-svg";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { DoPaperGrainOverlay } from "../../components/DoPaperGrainOverlay";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { buildMobileAudioStreamUrl, useOptionalAudioPlayer } from "../audio";
import { FadeOverlay } from "./FadeOverlay";
import {
  canOpenAuthorProfile,
  computeDistanceToStory,
  formatReadingTime,
  getAuthorDisplayName,
  getCategoryEditorialLabel,
  getOriginEditorialLabel,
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

function formatShortProvinceName(name: string): string {
  return name.replace(/^(Thành phố|Tỉnh)\s+/i, "").trim();
}

/**
 * Ngăn kéo đọc thử 20% gồm đúng 4 khối thẳng hàng (không thẻ lồng thẻ, không monogram, không khối Audio Player):
 * 1. Địa điểm & thể loại (+ khoảng cách ngắn nếu có).
 * 2. Tiêu đề Serif + tác giả & thời gian đọc.
 * 3. 3–4 dòng đọc thử 20% kèm FadeOverlay hòa nền sheet.
 * 4. Thanh hành động đáy (nút chính + hàng phụ mở bằng Đốm Lửa / Nghe thử).
 */
export function PreviewSheet({
  visible,
  preview,
  isLoading = false,
  errorMessage = null,
  userLocation = null,
  onClose,
  onRetry,
  onOpenReader,
  onUnlockGps,
  onUnlockDomLua,
  onPressAuthor,
}: PreviewSheetProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const audioPlayer = useOptionalAudioPlayer();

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
  const isWithinGps = distanceSummary?.isWithinUnlockRadius === true;
  const primaryButtonTextColor = isDark ? colors.background : "#FDFBF7";
  const effectiveDomLuaPrice =
    preview?.unlock_options.dom_lua_price ?? BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA;

  const isAudioCurrent =
    preview !== null && audioPlayer?.activeTrack?.id === preview.id;
  const isAudioPlaying = isAudioCurrent && Boolean(audioPlayer?.isPlaying);

  const handleToggleCompanionAudio = () => {
    if (!preview || !audioPlayer) return;
    if (isAudioCurrent) {
      audioPlayer.togglePlayPause();
      return;
    }
    const meta = resolveStoryAudioMeta({
      storyId: preview.id,
      slug: preview.slug,
      title: preview.title,
      place_label: preview.place_label,
      province_code: preview.province_code,
      unlock_state: preview.viewer.unlock_state,
    });
    const voiceId = meta.defaultVoiceId;
    const voice = getNarratorVoiceOption(voiceId);
    const audioId = meta.episode.voiceStoryKey
      ? resolveStoryVoiceAudioId(meta.episode.voiceStoryKey, voiceId)
      : meta.episode.audioId;
    audioPlayer.playTrack(
      {
        id: preview.id,
        audioId,
        title: preview.title,
        subtitle: `${voice.narratorName} · ${voice.regionTag}`,
        placeLabel: preview.place_label,
        durationHint: meta.episode.durationHint,
        voiceStoryKey: meta.episode.voiceStoryKey,
        defaultVoiceId: voiceId,
        accessMode: meta.accessMode,
        storyId: preview.id,
        provinceCode: preview.province_code,
        streamUrl: buildMobileAudioStreamUrl(audioId),
      },
      voiceId,
    );
  };

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng ngăn kéo đọc thử"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo đọc thử câu chuyện"
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor: colors.surface,
        },
      ]}
      styleMode={mode}
      visible={visible}
    >
      <View style={styles.sheetTopBar}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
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
        <View style={styles.fourBlocks}>
          {/* Khối 1: Địa điểm & thể loại */}
          <View style={styles.block}>
            <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
              {preview.place_label} · {formatShortProvinceName(preview.province_name)} ·{" "}
              {getCategoryEditorialLabel(preview.category)} ·{" "}
              {getOriginEditorialLabel(preview.origin_declaration)}
            </Text>
            {distanceSummary !== null ? (
              <Text
                style={[
                  typography.caption,
                  {
                    color: isWithinGps ? colors.secondaryField : colors.textMuted,
                  },
                ]}
              >
                {distanceSummary.label}
              </Text>
            ) : null}
          </View>

          {/* Khối 2: Tiêu đề Serif + tác giả */}
          <View style={styles.block}>
            <Text style={[typography.storyTitle, { color: colors.textPrimary }]}>
              {preview.title}
            </Text>
            <View style={styles.authorLine}>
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
                {" "}
                · {formatReadingTime(preview.reading_time_sec, preview.word_count)}
              </Text>
            </View>
          </View>

          {/* Khối 3: 3–4 dòng đọc thử 20% với lớp mờ hòa nền sheet & vân giấy dó + ánh đèn lồng quanh dấu sáp */}
          <View style={styles.excerptBlock}>
            {!isUnlocked ? <DoPaperGrainOverlay isDark={isDark} /> : null}
            <Text
              numberOfLines={4}
              style={[typography.storyBody, { color: colors.textPrimary }]}
            >
              {preview.hook_preview}
            </Text>
            {!isUnlocked ? <FadeOverlay backgroundColor={colors.surface} height={52} /> : null}
          </View>

          {/* Khối 4: Thanh hành động đáy */}
          <View style={[styles.actionsBlock, { borderTopColor: colors.border }]}>
            {!isUnlocked ? (
              <View style={styles.previewWaxRow}>
                <View style={styles.previewWaxSealStage}>
                  <Svg height={46} style={styles.previewLanternGlow} viewBox="0 0 46 46" width={46}>
                    <Defs>
                      <RadialGradient cx="50%" cy="50%" id="nk-preview-seal-glow" r="50%">
                        <Stop
                          offset="0%"
                          stopColor={isDark ? "#C98A3A" : "#9E3B28"}
                          stopOpacity={0.28}
                        />
                        <Stop offset="55%" stopColor="#C98A3A" stopOpacity={0.14} />
                        <Stop offset="100%" stopColor="#C98A3A" stopOpacity={0} />
                      </RadialGradient>
                    </Defs>
                    <Circle cx="23" cy="23" fill="url(#nk-preview-seal-glow)" r="22" />
                  </Svg>
                  <View style={styles.previewWaxSealBadge}>
                    <Text style={[typography.caption, styles.previewWaxSealText]}>NGHE KỂ</Text>
                  </View>
                </View>
                <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
                  Đọc thử 20% · Mở trọn vẹn tại thực địa hoặc từ xa
                </Text>
              </View>
            ) : null}
            <TactilePressable
              accessibilityLabel={
                !isUnlocked && isWithinGps
                  ? "Mở miễn phí tại đây"
                  : "Đọc tiếp câu chuyện"
              }
              accessibilityRole="button"
              onPress={() => {
                if (!isUnlocked && isWithinGps && onUnlockGps !== undefined) {
                  void onUnlockGps(preview);
                  return;
                }
                onOpenReader(preview.id);
              }}
              style={[
                styles.primaryActionButton,
                { backgroundColor: colors.primaryAccessible },
              ]}
            >
              <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                {!isUnlocked && isWithinGps ? "Mở miễn phí tại đây" : "Đọc tiếp"}
              </Text>
            </TactilePressable>

            {!isUnlocked ? (
              <View style={styles.secondaryRow}>
                <TactilePressable
                  accessibilityLabel={`Mở bằng ${effectiveDomLuaPrice} Đốm Lửa`}
                  accessibilityRole="button"
                  onPress={() => {
                    if (onUnlockDomLua !== undefined) {
                      void onUnlockDomLua(preview);
                      return;
                    }
                    onOpenReader(preview.id);
                  }}
                  style={[
                    styles.secondaryButton,
                    { backgroundColor: colors.surfaceSubtle },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.textPrimary }]}>
                    Mở bằng {effectiveDomLuaPrice} Đốm Lửa
                  </Text>
                </TactilePressable>

                {LT_AUDIO_ENABLED && audioPlayer !== null ? (
                  <TactilePressable
                    accessibilityLabel={
                      isAudioPlaying
                        ? `Tạm dừng nghe thử ${preview.title}`
                        : `Nghe thử ${preview.title}`
                    }
                    accessibilityRole="button"
                    onPress={handleToggleCompanionAudio}
                    style={styles.listenTextButton}
                  >
                    <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                      {isAudioPlaying ? "Tạm dừng" : "Nghe thử"}
                    </Text>
                  </TactilePressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 28,
  },
  sheetTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 38,
    marginBottom: 8,
  },
  handle: {
    width: 38,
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
  fourBlocks: {
    gap: 14,
  },
  block: {
    gap: 4,
  },
  authorLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  authorPressable: {
    minHeight: 28,
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  excerptBlock: {
    position: "relative",
    overflow: "hidden",
  },
  actionsBlock: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 14,
    gap: 10,
  },
  previewWaxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewWaxSealStage: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  previewLanternGlow: {
    position: "absolute",
  },
  previewWaxSealBadge: {
    backgroundColor: "#9E3B28",
    borderRadius: RADII.badge,
    borderCurve: "continuous",
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  previewWaxSealText: {
    color: "#FDFBF7",
    fontSize: 10,
    letterSpacing: 0.5,
  },
  primaryActionButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  secondaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  listenTextButton: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
