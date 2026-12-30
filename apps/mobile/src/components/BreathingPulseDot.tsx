import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { RADII } from "../theme/design-system";
import { MOTION_DURATIONS, useReducedMotion } from "../theme/motion";

export interface BreathingPulseDotProps {
  readonly color: string;
  readonly size?: number;
  readonly active?: boolean;
}

/**
 * Chấm trạng thái sống có quầng thở 2 giây học từ `--status-dot-pulse-duration: 2s` của `suite.vita.day`:
 * - Chạy trên UI thread (`scale` + `opacity`, `useNativeDriver: true`).
 * - Chỉ dùng cho tín hiệu sống có nghĩa (Đài đang phát, máy chủ sẵn sàng, vùng mở khóa 0đ, Dấu Đêm chờ thắp).
 */
export function BreathingPulseDot({
  color,
  size = 8,
  active = true,
}: BreathingPulseDotProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated =
    typeof Animated?.Value === "function" &&
    typeof Animated?.loop === "function" &&
    typeof Animated?.timing === "function";

  const pulseAnim = useRef(hasAnimated ? new Animated.Value(0) : null);

  useEffect(() => {
    if (!hasAnimated || !pulseAnim.current) return;
    if (!active || reduceMotion) {
      pulseAnim.current.setValue(0);
      return;
    }

    pulseAnim.current.setValue(0);
    const loop = Animated.loop(
      Animated.timing(pulseAnim.current, {
        toValue: 1,
        duration: MOTION_DURATIONS.pulseLoopMs,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop?.();
    };
  }, [active, hasAnimated, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const haloScale =
    hasAnimated && pulseAnim.current
      ? pulseAnim.current.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 2.3],
        })
      : 1;
  const haloOpacity =
    hasAnimated && pulseAnim.current
      ? pulseAnim.current.interpolate({
          inputRange: [0, 0.2, 1],
          outputRange: [0.55, 0.42, 0],
        })
      : 0;

  return (
    <View
      accessible={false}
      style={[
        styles.wrap,
        {
          width: size * 2,
          height: size * 2,
        },
      ]}
    >
      {active && !reduceMotion && hasAnimated ? (
        <AnimatedView
          pointerEvents="none"
          style={[
            styles.halo,
            {
              width: size,
              height: size,
              borderRadius: RADII.full,
              backgroundColor: color,
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            },
          ]}
        />
      ) : null}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: RADII.full,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  halo: {
    position: "absolute",
  },
});
