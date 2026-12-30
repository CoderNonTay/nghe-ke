import { STORY_NARRATOR_VOICES } from "@nghe-ke/shared";
import { useState } from "react";
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { TactilePressable } from "../../components/TactilePressable";
import { ELEVATION, HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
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
    <Svg height={14} viewBox="0 0 16 16" width={14}>
      <Path d="M4.5 2.8 L13 8 L4.5 13.2 Z" fill={color} />
    </Svg>
  );
}

function PauseGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={14} viewBox="0 0 16 16" width={14}>
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={3.8} y={3} />
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={9} y={3} />
    </Svg>
  );
}

export interface StoryAudioPlayerThemeSpec {
  readonly background: string;
  readonly surface: string;
  readonly textPrimary: string;
  readonly textMuted: string;
  readonly accent: string;
  readonly border: string;
  readonly isDark: boolean;
}

export interface StoryAudioPlayerCardProps {
  readonly story: ServerAudioStoryInput;
  readonly compact?: boolean;
  readonly themeSpec?: StoryAudioPlayerThemeSpec;
}

function formatCompactVoiceLabel(shortLabel: string): string {
  const lower = shortLabel.toLowerCase();
  if (lower.startsWith("giọng ")) return shortLabel;
  if (lower === "miền tây" || lower === "tây") return "Miền Tây";
  if (lower.startsWith("trung")) return "Giọng Trung";
  if (lower.startsWith("bắc")) return "Giọng Bắc";
  if (lower.startsWith("nam")) return "Giọng Nam";
  return `Giọng ${shortLabel}`;
}

/**
 * Thanh Audio tối giản đúng 1 hàng ngang (`minHeight: 48`, không viền ngoài):
 * - Trái: nút Play/Pause tròn 36×36 nền `accent`.
 * - Giữa: thanh tua tiến trình mảnh 3px + đồng hồ thời lượng.
 * - Phải (khi có 5 giọng): 1 nút chọn giọng mở popover chọn 5 giọng 3 miền.
 * - Đồng bộ 100% `themeSpec` (khi truyền từ Trình Đọc) hoặc theme hiện tại.
 */
export function StoryAudioPlayerCard({
  story,
  compact: _compact = false,
  themeSpec,
}: StoryAudioPlayerCardProps) {
  const { theme } = useThemeSurfaces();
  const audio = useServerAudioPlayer(story);
  const [barWidth, setBarWidth] = useState(0);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  if (!LT_AUDIO_ENABLED) {
    return null;
  }

  const isDark = themeSpec ? themeSpec.isDark : theme.isDark;
  const rowSurface = isDark ? "#1D1815" : "#EFE8DA";
  const popoverSurface = themeSpec ? themeSpec.surface : theme.colors.surface;
  const textPrimary = themeSpec ? themeSpec.textPrimary : theme.colors.textPrimary;
  const textMuted = themeSpec ? themeSpec.textMuted : theme.colors.textMuted;
  const accent = themeSpec ? themeSpec.accent : theme.colors.primaryAccessible;
  const border = themeSpec ? themeSpec.border : theme.colors.border;
  const background = themeSpec ? themeSpec.background : theme.colors.background;
  const glyphColor = isDark ? background : "#FDFBF7";
  const scrimColor = isDark ? "rgba(20, 17, 15, 0.62)" : "rgba(30, 25, 21, 0.32)";

  const totalSec = Math.max(audio.duration, 0);
  const progressRatio =
    totalSec > 0 ? Math.max(0, Math.min(1, audio.currentTime / totalSec)) : 0;
  const progressPct = `${Math.round(progressRatio * 100)}%` as const;
  const hasVoiceSwitcher = Boolean(audio.meta.episode.voiceStoryKey);

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    setBarWidth(event.nativeEvent.layout.width);
  };

  const handleSeekPress = (locationX: number) => {
    if (barWidth <= 0 || totalSec <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / barWidth));
    audio.seekTo(ratio * totalSec);
  };

  return (
    <View style={styles.outerWrap}>
      <View
        accessibilityLabel="Trình phát âm thanh kể chuyện Nghe Kể"
        style={[styles.barRow, { backgroundColor: rowSurface }]}
      >
        <TactilePressable
          accessibilityLabel={
            audio.isPlaying
              ? `Tạm dừng ${story.title}`
              : `Nghe kể ${story.title}`
          }
          accessibilityRole="button"
          accessibilityState={{ busy: audio.isLoading }}
          hitSlop={4}
          onPress={audio.togglePlay}
          style={[styles.playButton, { backgroundColor: accent }]}
        >
          {audio.isLoading ? (
            <ActivityIndicator color={glyphColor} size="small" />
          ) : audio.isPlaying ? (
            <PauseGlyph color={glyphColor} />
          ) : (
            <PlayGlyph color={glyphColor} />
          )}
        </TactilePressable>

        <View style={styles.scrubberCol}>
          <Pressable
            accessibilityLabel="Thanh tua tiến độ âm thanh"
            accessibilityRole="adjustable"
            hitSlop={10}
            onLayout={handleTrackLayout}
            onPress={(e) => handleSeekPress(e.nativeEvent.locationX)}
            style={styles.seekHitArea}
          >
            <View style={[styles.seekTrack, { backgroundColor: border }]}>
              <View
                style={[
                  styles.seekFill,
                  { backgroundColor: accent, width: progressPct },
                ]}
              />
            </View>
          </Pressable>
          <Text
            numberOfLines={1}
            style={[TYPOGRAPHY.caption, styles.clockText, { color: textMuted }]}
          >
            {formatAudioClock(audio.currentTime)} /{" "}
            {totalSec > 0 ? formatAudioClock(totalSec) : audio.meta.episode.durationHint}
          </Text>
        </View>

        {hasVoiceSwitcher ? (
          <TactilePressable
            accessibilityLabel={`Chọn giọng kể. Đang chọn ${audio.activeVoiceOption.label}`}
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => setVoiceMenuOpen(true)}
            style={styles.voiceButton}
          >
            <Text
              numberOfLines={1}
              style={[TYPOGRAPHY.caption, styles.voiceButtonLabel, { color: textPrimary }]}
            >
              {formatCompactVoiceLabel(audio.activeVoiceOption.shortLabel)} ▾
            </Text>
          </TactilePressable>
        ) : null}
      </View>

      {audio.errorMessage !== null ? (
        <Text
          numberOfLines={1}
          style={[
            TYPOGRAPHY.caption,
            styles.inlineError,
            { color: isDark ? "#E07A68" : "#9E3B28" },
          ]}
        >
          Chưa phát được âm thanh lúc này.
        </Text>
      ) : null}

      {hasVoiceSwitcher ? (
        <Modal
          animationType="fade"
          onRequestClose={() => setVoiceMenuOpen(false)}
          transparent
          visible={voiceMenuOpen}
        >
          <Pressable
            accessibilityLabel="Đóng danh sách giọng kể"
            accessibilityRole="button"
            onPress={() => setVoiceMenuOpen(false)}
            style={[styles.modalBackdrop, { backgroundColor: scrimColor }]}
          >
            <Pressable
              onPress={() => undefined}
              style={[
                styles.popoverCard,
                ELEVATION.floating,
                { backgroundColor: popoverSurface },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.label,
                  styles.popoverTitle,
                  { color: textPrimary, borderBottomColor: border },
                ]}
              >
                Chọn giọng kể 3 miền
              </Text>
              {STORY_NARRATOR_VOICES.map((voice, idx) => {
                const active = voice.id === audio.selectedVoiceId;
                return (
                  <TactilePressable
                    accessibilityLabel={`Chọn giọng ${voice.label} (${voice.narratorName})`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    key={voice.id}
                    onPress={() => {
                      audio.selectVoice(voice.id);
                      setVoiceMenuOpen(false);
                    }}
                    style={[
                      styles.voiceOptionRow,
                      idx < STORY_NARRATOR_VOICES.length - 1
                        ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: border }
                        : null,
                    ]}
                  >
                    <View style={styles.voiceOptionCopy}>
                      <Text
                        style={[
                          TYPOGRAPHY.label,
                          { color: active ? accent : textPrimary },
                        ]}
                      >
                        {voice.label} · {voice.narratorName}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[TYPOGRAPHY.caption, { color: textMuted }]}
                      >
                        {voice.regionTag}
                      </Text>
                    </View>
                    {active ? (
                      <Text style={[TYPOGRAPHY.caption, { color: accent }]}>Đang chọn</Text>
                    ) : null}
                  </TactilePressable>
                );
              })}
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    gap: 4,
  },
  barRow: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  scrubberCol: {
    flex: 1,
    justifyContent: "center",
    gap: 2,
  },
  seekHitArea: {
    height: 16,
    justifyContent: "center",
  },
  seekTrack: {
    height: 3,
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  seekFill: {
    height: 3,
    borderRadius: RADII.full,
  },
  clockText: {
    fontSize: 11,
    lineHeight: 13,
    fontVariant: ["tabular-nums"],
  },
  voiceButton: {
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  voiceButtonLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  inlineError: {
    paddingHorizontal: 12,
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  popoverCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  popoverTitle: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  voiceOptionRow: {
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  voiceOptionCopy: {
    flex: 1,
    gap: 1,
  },
});
