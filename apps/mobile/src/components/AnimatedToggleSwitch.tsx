import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../theme/design-system";
import {
  SPRING_CONFIGS,
  triggerGentleTactilePulse,
  useReducedMotion,
} from "../theme/motion";
import { THEME_TOKENS } from "../theme/tokens";

export interface AnimatedToggleSwitchProps {
  readonly checked: boolean;
  readonly onToggle: () => void;
  readonly styleMode: "night" | "day";
  readonly accessibilityLabel: string;
  readonly disabled?: boolean;
}

const TRACK_WIDTH = 48;
const TRACK_HEIGHT = 28;
const THUMB_SIZE = 22;
const THUMB_TRAVEL_X = TRACK_WIDTH - THUMB_SIZE - 6;

/**
 * Công tắc trượt xúc giác thật cho màn hình Cài đặt (thay nút chữ "Đang bật/tắt"):
 * - Nút tròn trượt bằng `SPRING_CONFIGS.vitaSnappy` trên UI thread (`useNativeDriver: true`).
 * - Giữ vùng chạm >= 44pt qua `hitSlop`, rung xúc giác nhẹ và tôn trọng `useReducedMotion`.
 */
export function AnimatedToggleSwitch({
  checked,
  onToggle,
  styleMode,
  accessibilityLabel,
  disabled = false,
}: AnimatedToggleSwitchProps) {
  const reduceMotion = useReducedMotion();
  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const hasAnimated = typeof Animated?.Value === "function";
  const slideAnim = useRef(hasAnimated ? new Animated.Value(checked ? THUMB_TRAVEL_X : 0) : null);
  const scaleAnim = useRef(hasAnimated ? new Animated.Value(1) : null);

  useEffect(() => {
    if (!hasAnimated || !slideAnim.current) return;
    const target = checked ? THUMB_TRAVEL_X : 0;
    if (reduceMotion || typeof Animated?.spring !== "function") {
      slideAnim.current.setValue(target);
      return;
    }
    Animated.spring(slideAnim.current, {
      toValue: target,
      ...SPRING_CONFIGS.vitaSnappy,
      useNativeDriver: true,
    }).start();
  }, [checked, hasAnimated, reduceMotion]);

  const animatePress = (toScale: number) => {
    if (!hasAnimated || !scaleAnim.current || reduceMotion || typeof Animated?.spring !== "function") {
      return;
    }
    Animated.spring(scaleAnim.current, {
      toValue: toScale,
      ...SPRING_CONFIGS.vitaSnappy,
      useNativeDriver: true,
    }).start();
  };

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const activeTrackBg = styleMode === "night" ? layers.jadeSignal : palette.secondaryField;
  const inactiveTrackBg = styleMode === "night" ? palette.background : layers.hairline;
  const thumbBg = styleMode === "night" ? palette.textPrimary : "#FFFFFF";

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={() => {
        triggerGentleTactilePulse(reduceMotion, 10);
        onToggle();
      }}
      onPressIn={() => animatePress(0.92)}
      onPressOut={() => animatePress(1)}
      style={[
        styles.track,
        {
          backgroundColor: checked ? activeTrackBg : inactiveTrackBg,
          borderColor: checked ? activeTrackBg : palette.border,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <AnimatedView
        style={[
          styles.thumb,
          ELEVATION.card,
          {
            backgroundColor: thumbBg,
            transform: [
              { translateX: slideAnim.current ?? (checked ? THUMB_TRAVEL_X : 0) },
              { scale: scaleAnim.current ?? 1 },
            ],
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    padding: 2,
    justifyContent: "center",
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: RADII.full,
  },
});
