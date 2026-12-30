import { STORY_NARRATOR_VOICES } from "@nghe-ke/shared";
import { useState } from "react";
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
import { useThemeSurfaces } from "../../theme/ThemeProvider";
import { TYPOGRAPHY } from "../../theme/typography";
import { type ServerAudioStoryInput, useServerAudioPlayer } from "./useServerAudioPlayer";

export function formatAudioClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function PlayGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={16} viewBox="0 0 16 16" width={16}>
      <Path d="M4.5 2.8 L13 8 L4.5 13.2 Z" fill={color} />
    </Svg>
  );
}

function PauseGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={16} viewBox="0 0 16 16" width={16}>
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={3.8} y={3} />
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={9} y={3} />
    </Svg>
  );
}

export interface StoryAudioPlayerCardProps {
  readonly story: ServerAudioStoryInput;
  readonly compact?: boolean;
}

export function StoryAudioPlayerCard({
  story,
  compact = false,
}: StoryAudioPlayerCardProps) {
  const { theme, surfaces } = useThemeSurfaces();
  const audio = useServerAudioPlayer(story);
  const [barWidth, setBarWidth] = useState(0);

  if (!LT_AUDIO_ENABLED) {
    return null;
  }

  const totalSec = Math.max(audio.duration, 0);
  const progressRatio =
    totalSec > 0 ? Math.max(0, Math.min(1, audio.currentTime / totalSec)) : 0;
  const isCompanionOnly = audio.meta.accessMode === "companion_preview";

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    setBarWidth(event.nativeEvent.layout.width);
  };

  const handleSeekPress = (locationX: number) => {
    if (barWidth <= 0 || totalSec <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / barWidth));
    audio.seekTo(ratio * totalSec);
  };

  return (
    <View
      accessibilityLabel="Trình phát âm thanh kể chuyện Nghe Kể"
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: audio.isPlaying ? surfaces.amberBorder : theme.colors.border,
          padding: compact ? 12 : 14,
        },
      ]}
    >
      <View style={styles.topRow}>
        <TactilePressable
          accessibilityLabel={
            audio.isPlaying
              ? `Tạm dừng ${story.title}`
              : `Nghe kể ${story.title}`
          }
          accessibilityRole="button"
          accessibilityState={{ busy: audio.isLoading }}
          onPress={audio.togglePlay}
          style={[
            styles.playButton,
            {
              backgroundColor: theme.colors.primaryAccessible,
            },
          ]}
        >
          {audio.isLoading ? (
            <ActivityIndicator
              color={theme.isDark ? theme.colors.background : "#FFFFFF"}
              size="small"
            />
          ) : audio.isPlaying ? (
            <PauseGlyph color={theme.isDark ? theme.colors.background : "#FFFFFF"} />
          ) : (
            <PlayGlyph color={theme.isDark ? theme.colors.background : "#FFFFFF"} />
          )}
        </TactilePressable>

        <View style={styles.metaCol}>
          <View style={styles.labelRow}>
            <Text
              numberOfLines={1}
              style={[TYPOGRAPHY.label, styles.headerText, { color: theme.colors.primaryAccessible }]}
            >
              {isCompanionOnly
                ? `Nghe đồng hành vùng miền · ${audio.meta.episode.numberLabel}`
                : `Nghe kể · ${audio.meta.episode.numberLabel}`}
            </Text>
            {audio.isPlaying ? (
              <AnimatedAudioEqualizer
                active
                barCount={4}
                color={theme.colors.primaryAccessible}
                height={12}
              />
            ) : null}
            <Text
              style={[
                TYPOGRAPHY.caption,
                styles.tabularText,
                { color: theme.colors.textMuted },
              ]}
            >
              {formatAudioClock(audio.currentTime)} /{" "}
              {totalSec > 0 ? formatAudioClock(totalSec) : audio.meta.episode.durationHint}
            </Text>
          </View>

          <Text
            numberOfLines={1}
            style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}
          >
            {audio.activeVoiceOption.narratorName} · {audio.activeVoiceOption.regionTag}
            {isCompanionOnly ? " · Mở khóa để đọc trọn 80%" : ""}
          </Text>

          <Pressable
            accessibilityLabel="Thanh tua tiến độ âm thanh"
            accessibilityRole="adjustable"
            hitSlop={10}
            onLayout={handleTrackLayout}
            onPress={(e) => handleSeekPress(e.nativeEvent.locationX)}
            style={styles.seekHitArea}
          >
            <AnimatedProgressBar
              fillColor={theme.colors.primaryAccessible}
              height={5}
              progress={progressRatio}
              trackColor={theme.colors.border}
            />
          </Pressable>
        </View>
      </View>

      {audio.meta.episode.voiceStoryKey ? (
        <View style={[styles.voiceSection, { borderTopColor: theme.colors.border }]}>
          <View style={styles.voiceHeader}>
            <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}>
              Đổi giọng kể 3 miền
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textPrimary }]}>
              {audio.activeVoiceOption.label}
            </Text>
          </View>

          <View style={styles.voicePills}>
            {STORY_NARRATOR_VOICES.map((voice) => {
              const active = voice.id === audio.selectedVoiceId;
              return (
                <TactilePressable
                  accessibilityLabel={`Chọn giọng ${voice.label} (${voice.narratorName})`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  key={voice.id}
                  onPress={() => audio.selectVoice(voice.id)}
                  style={[
                    styles.voicePill,
                    {
                      backgroundColor: active ? surfaces.amberTint : theme.colors.background,
                      borderColor: active ? surfaces.amberBorder : theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.caption,
                      {
                        color: active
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
        </View>
      ) : null}

      {audio.errorMessage !== null ? (
        <View
          style={[
            styles.noticeBox,
            {
              backgroundColor: surfaces.crimsonTint,
              borderColor: surfaces.crimsonBorder,
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.caption, { color: theme.colors.alertMystery }]}>
            {audio.errorMessage}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    gap: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  playButton: {
    width: 46,
    height: 46,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  metaCol: {
    flex: 1,
    gap: 4,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerText: {
    flex: 1,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  seekHitArea: {
    minHeight: 36,
    justifyContent: "center",
  },
  seekTrack: {
    height: 5,
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  seekFill: {
    height: 5,
    borderRadius: RADII.full,
  },
  voiceSection: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    gap: 8,
  },
  voiceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  voicePills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  voicePill: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  noticeBox: {
    borderRadius: RADII.xs,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
