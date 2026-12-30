import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  RADII,
} from "../../theme/design-system";
import {
  getVitaStandardEasing,
  MOTION_DURATIONS,
  SPRING_CONFIGS,
  useReducedMotion,
} from "../../theme/motion";
import { useThemeSurfaces } from "../../theme/ThemeProvider";
import { TYPOGRAPHY } from "../../theme/typography";
import { useOptionalAudioPlayer } from "./AudioPlayerProvider";
import { formatAudioClock } from "./StoryAudioPlayerCard";

function MiniPlayIcon({ color }: { readonly color: string }) {
  return (
    <Svg height={14} viewBox="0 0 16 16" width={14}>
      <Path d="M4.5 2.8 L13 8 L4.5 13.2 Z" fill={color} />
    </Svg>
  );
}

function MiniPauseIcon({ color }: { readonly color: string }) {
  return (
    <Svg height={14} viewBox="0 0 16 16" width={14}>
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={3.8} y={3} />
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={9} y={3} />
    </Svg>
  );
}

function MiniCloseIcon({ color }: { readonly color: string }) {
  return (
    <Svg height={14} viewBox="0 0 16 16" width={14}>
      <Path
        d="M4 4 L12 12 M12 4 L4 12"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={1.8}
      />
    </Svg>
  );
}

export interface MobileAudioMiniDockProps {
  readonly onPressTrack?: (storyIdOrSlug: string) => void;
}

/**
 * Thanh phát âm thanh thu gọn gắn trên thanh 5 tab (TD-65/TD-67):
 * - Xuất hiện bằng lò xo `SPRING_CONFIGS.vitaSnappy` (`translateY: 20 -> 0`, `scale: 0.96 -> 1`).
 * - Tích hợp sóng âm 5 thanh `AnimatedAudioEqualizer` khi đang phát và thanh tiến độ trượt mượt.
 */
export function MobileAudioMiniDock({ onPressTrack }: MobileAudioMiniDockProps) {
  const { theme, surfaces } = useThemeSurfaces();
  const player = useOptionalAudioPlayer();
  const reduceMotion = useReducedMotion();

  const activeTrackId = player?.activeTrack?.id ?? null;
  const hasAnimated = typeof Animated?.Value === "function";
  const enterY = useRef(hasAnimated ? new Animated.Value(20) : null);
  const enterScale = useRef(hasAnimated ? new Animated.Value(0.96) : null);
  const enterOpacity = useRef(hasAnimated ? new Animated.Value(0) : null);

  useEffect(() => {
    if (!activeTrackId || !hasAnimated) return;
    if (
      reduceMotion ||
      typeof Animated?.spring !== "function" ||
      typeof Animated?.timing !== "function"
    ) {
      enterY.current?.setValue(0);
      enterScale.current?.setValue(1);
      enterOpacity.current?.setValue(1);
      return;
    }

    enterY.current?.setValue(20);
    enterScale.current?.setValue(0.96);
    enterOpacity.current?.setValue(0);

    const anims: Animated.CompositeAnimation[] = [];
    if (enterY.current) {
      anims.push(
        Animated.spring(enterY.current, {
          toValue: 0,
          ...SPRING_CONFIGS.vitaSnappy,
          useNativeDriver: true,
        }),
      );
    }
    if (enterScale.current) {
      anims.push(
        Animated.spring(enterScale.current, {
          toValue: 1,
          ...SPRING_CONFIGS.vitaSnappy,
          useNativeDriver: true,
        }),
      );
    }
    if (enterOpacity.current) {
      anims.push(
        Animated.timing(enterOpacity.current, {
          toValue: 1,
          duration: MOTION_DURATIONS.fastMs,
          easing: getVitaStandardEasing(),
          useNativeDriver: true,
        }),
      );
    }
    if (anims.length > 0 && typeof Animated?.parallel === "function") {
      Animated.parallel(anims).start();
    } else {
      for (const a of anims) {
        a.start();
      }
    }
  }, [activeTrackId, hasAnimated, reduceMotion]);

  if (!LT_AUDIO_ENABLED || !player?.activeTrack) {
    return null;
  }

  const track = player.activeTrack;
  const totalSec = Math.max(player.duration, 0);
  const progressRatio =
    totalSec > 0 ? Math.max(0, Math.min(1, player.currentTime / totalSec)) : 0;

  const handleOpenTrack = () => {
    const isRadioTrack = !track.storyId || track.id.startsWith("radio:");
    if (isRadioTrack || player.errorMessage !== null) {
      player.openRadioSheet(track.voiceStoryKey ? "horror" : "radio");
      return;
    }
    if (onPressTrack && track.storyId) {
      onPressTrack(track.storyId);
    }
  };

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <AnimatedView
      accessibilityLabel="Thanh phát âm thanh thu gọn"
      style={[
        styles.dockContainer,
        ELEVATION.floating,
        {
          backgroundColor: theme.colors.surface,
          borderColor:
            player.errorMessage !== null
              ? surfaces.crimsonBorder
              : player.isPlaying
                ? surfaces.amberBorder
                : theme.colors.border,
        },
        hasAnimated && !reduceMotion
          ? {
              opacity: enterOpacity.current ?? 1,
              transform: [
                { translateY: enterY.current ?? 0 },
                { scale: enterScale.current ?? 1 },
              ],
            }
          : null,
      ]}
    >
      <AnimatedProgressBar
        fillColor={
          player.errorMessage !== null
            ? theme.colors.alertMystery
            : theme.colors.primaryAccessible
        }
        height={3}
        progress={progressRatio}
        style={styles.progressBar}
        trackColor={theme.colors.border}
      />

      <View style={styles.row}>
        <TactilePressable
          accessibilityLabel={
            player.isPlaying
              ? `Tạm dừng ${track.title}`
              : player.errorMessage !== null
                ? `Thử phát lại ${track.title}`
                : `Tiếp tục phát ${track.title}`
          }
          accessibilityRole="button"
          haptic="light"
          onPress={player.togglePlayPause}
          style={[
            styles.controlBtn,
            {
              backgroundColor:
                player.errorMessage !== null
                  ? theme.colors.alertMystery
                  : theme.colors.primaryAccessible,
            },
          ]}
        >
          {player.isLoading ? (
            <ActivityIndicator
              color={theme.isDark ? theme.colors.background : "#FFFFFF"}
              size="small"
            />
          ) : player.isPlaying ? (
            <MiniPauseIcon color={theme.isDark ? theme.colors.background : "#FFFFFF"} />
          ) : (
            <MiniPlayIcon color={theme.isDark ? theme.colors.background : "#FFFFFF"} />
          )}
        </TactilePressable>

        <TactilePressable
          accessibilityLabel={`Mở Đài Nghe Kể cho ${track.title}`}
          accessibilityRole="button"
          feedback="tint"
          onPress={handleOpenTrack}
          style={styles.copyWrap}
        >
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={[TYPOGRAPHY.label, styles.titleText, { color: theme.colors.textPrimary }]}
            >
              {track.title}
            </Text>
            {player.isPlaying && player.errorMessage === null ? (
              <AnimatedAudioEqualizer
                active
                barCount={4}
                color={theme.colors.primaryAccessible}
                height={13}
              />
            ) : null}
          </View>
          <Text
            numberOfLines={1}
            style={[
              TYPOGRAPHY.caption,
              styles.tabularText,
              {
                color:
                  player.errorMessage !== null
                    ? theme.colors.alertMystery
                    : theme.colors.textMuted,
              },
            ]}
          >
            {player.errorMessage !== null
              ? "Chưa nối máy chủ LAN · Chạm để kiểm tra Đài"
              : `${track.subtitle} · ${formatAudioClock(player.currentTime)}${
                  totalSec > 0
                    ? ` / ${formatAudioClock(totalSec)}`
                    : track.durationHint
                      ? ` / ${track.durationHint}`
                      : ""
                }`}
          </Text>
        </TactilePressable>

        <TactilePressable
          accessibilityLabel="Đóng trình phát âm thanh"
          accessibilityRole="button"
          onPress={player.dismiss}
          style={[
            styles.dismissBtn,
            {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <MiniCloseIcon color={theme.colors.textMuted} />
        </TactilePressable>
      </View>
    </AnimatedView>
  );
}

const styles = StyleSheet.create({
  dockContainer: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  progressBar: {
    borderRadius: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  controlBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  copyWrap: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titleText: {
    flex: 1,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  dismissBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
});
