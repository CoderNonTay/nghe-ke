import {
  AUDIO_HORROR_EPISODES,
  AUDIO_RADIO_EPISODES,
  type AudioEpisodeItem,
  type HorrorAudioEpisodeItem,
  STORY_NARRATOR_VOICES,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
import { useThemeSurfaces } from "../../theme/ThemeProvider";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  buildMobileAudioStreamUrl,
  resolveMobileAudioBaseUrl,
  useOptionalAudioPlayer,
} from "./AudioPlayerProvider";
import { formatAudioClock } from "./StoryAudioPlayerCard";

export type NightRadioTabKey = "radio" | "horror";

interface RemoteAudioCatalogPayload {
  readonly episodes?: readonly AudioEpisodeItem[];
  readonly horrorEpisodes?: readonly HorrorAudioEpisodeItem[];
}

function RadioPlayGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={15} viewBox="0 0 16 16" width={15}>
      <Path d="M4.5 2.8 L13 8 L4.5 13.2 Z" fill={color} />
    </Svg>
  );
}

function RadioPauseGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={15} viewBox="0 0 16 16" width={15}>
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={3.8} y={3} />
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={9} y={3} />
    </Svg>
  );
}

export interface NightRadioSheetProps {
  readonly visible: boolean;
  readonly initialTab?: NightRadioTabKey;
  readonly onClose: () => void;
}

/**
 * Ngăn kéo "Đài Nghe Kể" phẳng, sạch theo docs/DESIGN_RULES.md:
 * - Không hiện thanh trạng thái kỹ thuật hay cấu hình mạng.
 * - Các tập ngăn cách bằng đường kẻ ngang mảnh 1px, đồng bộ Giấy Dó / Đêm Phố Cổ.
 */
export function NightRadioSheet({
  visible,
  initialTab = "radio",
  onClose,
}: NightRadioSheetProps) {
  const { theme, surfaces } = useThemeSurfaces();
  const player = useOptionalAudioPlayer();

  const [activeTab, setActiveTab] = useState<NightRadioTabKey>(initialTab);
  const [episodes, setEpisodes] = useState<readonly AudioEpisodeItem[]>(AUDIO_RADIO_EPISODES);
  const [horrorEpisodes, setHorrorEpisodes] =
    useState<readonly HorrorAudioEpisodeItem[]>(AUDIO_HORROR_EPISODES);
  const [probeCount, setProbeCount] = useState<number>(
    AUDIO_RADIO_EPISODES.length + AUDIO_HORROR_EPISODES.length,
  );
  const [seekBarWidth, setSeekBarWidth] = useState(0);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
    }
  }, [initialTab, visible]);

  const refreshCatalog = useCallback(async (signal?: AbortSignal) => {
    const baseUrl = resolveMobileAudioBaseUrl();
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), 3500);
    const onOuterAbort = () => timeoutController.abort();
    signal?.addEventListener("abort", onOuterAbort);

    try {
      const response = await fetch(`${baseUrl}/audio/catalog`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: timeoutController.signal,
      });
      if (!response.ok) return;
      const payload = (await response.json()) as RemoteAudioCatalogPayload;
      const nextEpisodes =
        Array.isArray(payload?.episodes) && payload.episodes.length > 0
          ? payload.episodes
          : AUDIO_RADIO_EPISODES;
      const nextHorror =
        Array.isArray(payload?.horrorEpisodes) && payload.horrorEpisodes.length > 0
          ? payload.horrorEpisodes
          : AUDIO_HORROR_EPISODES;
      setEpisodes(nextEpisodes);
      setHorrorEpisodes(nextHorror);
      setProbeCount(nextEpisodes.length + nextHorror.length);
    } catch {
      // Giữ danh mục mặc định nếu chưa tải được lúc này
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onOuterAbort);
    }
  }, []);

  useEffect(() => {
    if (!visible || !LT_AUDIO_ENABLED) return undefined;
    if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) {
      return undefined;
    }
    const controller = new AbortController();
    void refreshCatalog(controller.signal);
    return () => controller.abort();
  }, [refreshCatalog, visible]);

  if (!visible || !LT_AUDIO_ENABLED) {
    return null;
  }

  const activeTrack = player?.activeTrack ?? null;
  const totalSec = Math.max(player?.duration ?? 0, 0);
  const currentSec = Math.max(player?.currentTime ?? 0, 0);
  const progressRatio = totalSec > 0 ? Math.max(0, Math.min(1, currentSec / totalSec)) : 0;
  const playGlyphColor = theme.isDark ? theme.colors.background : "#FDFBF7";

  const visibleList: readonly AudioEpisodeItem[] =
    activeTab === "radio" ? episodes : horrorEpisodes;

  const handlePlayEpisode = (episode: AudioEpisodeItem) => {
    if (!player) return;
    const trackId = `radio:${episode.id}`;
    player.playTrack(
      {
        id: trackId,
        audioId: episode.audioId,
        title: episode.title,
        subtitle: `${episode.numberLabel} · ${episode.placeLabel}`,
        placeLabel: episode.placeLabel,
        durationHint: episode.durationHint,
        voiceStoryKey: episode.voiceStoryKey,
        defaultVoiceId: episode.defaultVoiceId,
        accessMode: "full",
        provinceCode: episode.provinceCode,
        streamUrl: buildMobileAudioStreamUrl(episode.audioId),
      },
      episode.defaultVoiceId,
    );
  };

  const handleSeekBarLayout = (event: LayoutChangeEvent) => {
    setSeekBarWidth(event.nativeEvent.layout.width);
  };

  const handleSeekPress = (locationX: number) => {
    if (!player || seekBarWidth <= 0 || totalSec <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / seekBarWidth));
    player.seekTo(ratio * totalSec);
  };

  const handleSkipSeconds = (deltaSec: number) => {
    if (!player) return;
    const nextSec = Math.max(
      0,
      totalSec > 0 ? Math.min(totalSec, currentSec + deltaSec) : currentSec + deltaSec,
    );
    player.seekTo(nextSec);
  };

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng Đài Nghe Kể"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo Đài Nghe Kể"
      sheetStyle={[styles.sheet, { backgroundColor: theme.colors.surface }]}
      styleMode={theme.mode}
      visible={visible}
    >
      <View style={styles.handleRow}>
        <View style={[styles.handlePill, { backgroundColor: theme.colors.border }]} />
      </View>

      <View style={[styles.headerRow, { borderBottomColor: theme.colors.border }]}>
        <View style={styles.headerCopy}>
          <Text style={[TYPOGRAPHY.subheading, { color: theme.colors.textPrimary }]}>
            Đài Nghe Kể
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}>
            {probeCount} câu chuyện · 5 giọng 3 miền
          </Text>
        </View>

        <TactilePressable
          accessibilityLabel="Đóng Đài Nghe Kể"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.closeBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
        >
          <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textPrimary }]}>Đóng</Text>
        </TactilePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Khu điều khiển tập đang phát (phẳng, không khung lồng khung) */}
        {activeTrack !== null && player !== null ? (
          <View style={[styles.nowPlayingBlock, { borderBottomColor: theme.colors.border }]}>
            <View style={styles.nowPlayingRow}>
              <TactilePressable
                accessibilityLabel="Tua lùi 15 giây"
                accessibilityRole="button"
                haptic="selection"
                hitSlop={6}
                onPress={() => handleSkipSeconds(-15)}
                style={[styles.skipBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    styles.tabularText,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  -15s
                </Text>
              </TactilePressable>

              <TactilePressable
                accessibilityLabel={
                  player.isPlaying
                    ? `Tạm dừng ${activeTrack.title}`
                    : `Phát ${activeTrack.title}`
                }
                accessibilityRole="button"
                haptic="light"
                onPress={player.togglePlayPause}
                style={[
                  styles.playButton,
                  { backgroundColor: theme.colors.primaryAccessible },
                ]}
              >
                {player.isLoading ? (
                  <ActivityIndicator color={playGlyphColor} size="small" />
                ) : player.isPlaying ? (
                  <RadioPauseGlyph color={playGlyphColor} />
                ) : (
                  <RadioPlayGlyph color={playGlyphColor} />
                )}
              </TactilePressable>

              <TactilePressable
                accessibilityLabel="Tua tới 15 giây"
                accessibilityRole="button"
                haptic="selection"
                hitSlop={6}
                onPress={() => handleSkipSeconds(15)}
                style={[styles.skipBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    styles.tabularText,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  +15s
                </Text>
              </TactilePressable>

              <View style={styles.nowPlayingMeta}>
                <View style={styles.nowPlayingTitleRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.label,
                      styles.nowPlayingTitle,
                      { color: theme.colors.textPrimary },
                    ]}
                  >
                    {activeTrack.title}
                  </Text>
                  <AnimatedAudioEqualizer
                    active={player.isPlaying}
                    barCount={4}
                    color={theme.colors.primaryAccessible}
                    height={13}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    TYPOGRAPHY.caption,
                    styles.tabularText,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {formatAudioClock(currentSec)} /{" "}
                  {totalSec > 0
                    ? formatAudioClock(totalSec)
                    : (activeTrack.durationHint ?? "0:00")}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityLabel="Thanh tua tiến độ Đài Nghe Kể"
              accessibilityRole="adjustable"
              hitSlop={10}
              onLayout={handleSeekBarLayout}
              onPress={(e) => handleSeekPress(e.nativeEvent.locationX)}
              style={styles.seekHitArea}
            >
              <AnimatedProgressBar
                fillColor={theme.colors.primaryAccessible}
                height={3.5}
                progress={progressRatio}
                trackColor={theme.colors.border}
              />
            </Pressable>

            {activeTrack.voiceStoryKey ? (
              <View style={styles.voiceRowWrap}>
                {STORY_NARRATOR_VOICES.map((voice) => {
                  const selected = voice.id === player.selectedVoiceId;
                  return (
                    <TactilePressable
                      accessibilityLabel={`Chọn giọng ${voice.label} (${voice.narratorName})`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={voice.id}
                      onPress={() => player.switchVoice(voice.id)}
                      style={[
                        styles.voicePill,
                        {
                          backgroundColor: selected
                            ? surfaces.amberTint
                            : theme.colors.surfaceSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.caption,
                          {
                            color: selected
                              ? theme.colors.primaryAccessible
                              : theme.colors.textPrimary,
                          },
                        ]}
                      >
                        {voice.shortLabel}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>
            ) : null}

            {player.errorMessage !== null ? (
              <View style={styles.errorRow}>
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    styles.errorText,
                    { color: theme.colors.alertMystery },
                  ]}
                >
                  Chưa phát được âm thanh lúc này.
                </Text>
                <TactilePressable
                  accessibilityLabel="Phát lại tập âm thanh"
                  accessibilityRole="button"
                  onPress={player.reloadCurrentTrack}
                  style={[styles.replayBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textPrimary }]}>
                    Phát lại
                  </Text>
                </TactilePressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Hai kênh phát */}
        <View style={styles.segmentWrap}>
          <AnimatedSegmentedControl
            accessibilityLabel="Chọn kênh phát Đài Nghe Kể"
            onChange={setActiveTab}
            options={[
              {
                value: "radio",
                label: `Đài Kể Chuyện (${episodes.length})`,
                accessibilityLabel: `Đài Kể Chuyện (${episodes.length} tập)`,
              },
              {
                value: "horror",
                label: `Đêm Khuya (${horrorEpisodes.length})`,
                accessibilityLabel: `Truyện Đêm Khuya (${horrorEpisodes.length} tập)`,
              },
            ]}
            styleMode={theme.mode}
            tone="surface"
            value={activeTab}
          />
        </View>

        {/* Danh sách tập phẳng ngăn cách bằng đường kẻ ngang mảnh */}
        <View>
          {visibleList.map((episode, idx) => {
            const trackId = `radio:${episode.id}`;
            const isCurrent = activeTrack?.id === trackId;
            const isPlaying = isCurrent && Boolean(player?.isPlaying);
            const isLoading = isCurrent && Boolean(player?.isLoading);

            return (
              <TactilePressable
                accessibilityLabel={
                  isPlaying ? `Tạm dừng ${episode.title}` : `Nghe ${episode.title}`
                }
                accessibilityRole="button"
                accessibilityState={{ selected: isCurrent }}
                key={episode.id}
                onPress={() => handlePlayEpisode(episode)}
                style={[
                  styles.episodeRow,
                  idx < visibleList.length - 1
                    ? {
                        borderBottomWidth: HAIRLINE_WIDTH,
                        borderBottomColor: theme.colors.border,
                      }
                    : null,
                ]}
              >
                <View style={styles.episodeTextCol}>
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.caption,
                      styles.tabularText,
                      {
                        color: isCurrent
                          ? theme.colors.primaryAccessible
                          : theme.colors.textMuted,
                      },
                    ]}
                  >
                    {episode.numberLabel} · {episode.durationHint}
                    {episode.voiceStoryKey ? " · 5 giọng" : ""}
                  </Text>

                  <Text
                    numberOfLines={2}
                    style={[
                      TYPOGRAPHY.label,
                      {
                        color: isCurrent
                          ? theme.colors.primaryAccessible
                          : theme.colors.textPrimary,
                      },
                    ]}
                  >
                    {episode.title}
                  </Text>

                  <Text
                    numberOfLines={1}
                    style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}
                  >
                    {episode.placeLabel} · {episode.description}
                  </Text>
                </View>

                <View
                  style={[
                    styles.episodePlayPill,
                    {
                      backgroundColor: isPlaying
                        ? theme.colors.primaryAccessible
                        : theme.colors.surfaceSubtle,
                    },
                  ]}
                >
                  {isLoading ? (
                    <ActivityIndicator
                      color={isPlaying ? playGlyphColor : theme.colors.textPrimary}
                      size="small"
                    />
                  ) : isPlaying ? (
                    <AnimatedAudioEqualizer
                      active
                      barCount={4}
                      color={playGlyphColor}
                      height={13}
                    />
                  ) : (
                    <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textPrimary }]}>
                      {isCurrent ? "Tiếp" : "Nghe"}
                    </Text>
                  )}
                </View>
              </TactilePressable>
            );
          })}
        </View>
      </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: "84%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  handleRow: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handlePill: {
    width: 36,
    height: 4,
    borderRadius: RADII.full,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: HAIRLINE_WIDTH,
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 32,
  },
  nowPlayingBlock: {
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  nowPlayingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  skipBtn: {
    minWidth: 38,
    minHeight: 36,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  nowPlayingMeta: {
    flex: 1,
    gap: 2,
  },
  nowPlayingTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nowPlayingTitle: {
    flex: 1,
  },
  seekHitArea: {
    minHeight: 24,
    justifyContent: "center",
  },
  voiceRowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  voicePill: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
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
  replayBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentWrap: {
    paddingVertical: 14,
  },
  episodeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
  },
  episodeTextCol: {
    flex: 1,
    gap: 3,
  },
  episodePlayPill: {
    minHeight: 36,
    minWidth: 56,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
});
