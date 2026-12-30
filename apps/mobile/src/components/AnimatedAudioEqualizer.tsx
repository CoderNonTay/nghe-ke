import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { RADII } from "../theme/design-system";
import { useReducedMotion } from "../theme/motion";

export interface AnimatedAudioEqualizerProps {
  readonly active: boolean;
  readonly color: string;
  readonly height?: number;
  readonly barCount?: 4 | 5;
}

const BAR_PRESETS = [
  { id: "bar-1", min: 0.28, max: 0.88, duration: 420 },
  { id: "bar-2", min: 0.42, max: 1.0, duration: 340 },
  { id: "bar-3", min: 0.24, max: 0.78, duration: 490 },
  { id: "bar-4", min: 0.36, max: 0.96, duration: 370 },
  { id: "bar-5", min: 0.26, max: 0.82, duration: 450 },
] as const;

/**
 * Sóng âm 5 thanh hữu cơ chạy hoàn toàn trên UI thread (`scaleY`, `useNativeDriver: true`):
 * - Nhấp nhô mượt khi đang phát âm thanh, hạ dịu về trạng thái nghỉ khi tạm dừng.
 * - Tự đứng yên cân đối khi bật Giảm chuyển động (`useReducedMotion`).
 */
export function AnimatedAudioEqualizer({
  active,
  color,
  height = 16,
  barCount = 5,
}: AnimatedAudioEqualizerProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated =
    typeof Animated?.Value === "function" &&
    typeof Animated?.loop === "function" &&
    typeof Animated?.sequence === "function" &&
    typeof Animated?.timing === "function";

  const barsRef = useRef<Array<Animated.Value | null>>(
    BAR_PRESETS.slice(0, barCount).map((p) => (hasAnimated ? new Animated.Value(p.min) : null)),
  );

  useEffect(() => {
    if (!hasAnimated) return;
    const activeLoops: Array<{ stop?: () => void }> = [];

    barsRef.current.forEach((animVal, idx) => {
      if (!animVal) return;
      const preset = BAR_PRESETS[idx] ?? BAR_PRESETS[0];

      if (!active || reduceMotion) {
        Animated.timing(animVal, {
          toValue: active ? (preset.min + preset.max) * 0.52 : preset.min,
          duration: 180,
          useNativeDriver: true,
        }).start();
        return;
      }

      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(animVal, {
            toValue: preset.max,
            duration: preset.duration,
            useNativeDriver: true,
          }),
          Animated.timing(animVal, {
            toValue: preset.min,
            duration: Math.round(preset.duration * 0.92),
            useNativeDriver: true,
          }),
        ]),
      );
      activeLoops.push(loop);
      loop.start();
    });

    return () => {
      for (const loop of activeLoops) {
        loop.stop?.();
      }
    };
  }, [active, hasAnimated, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <View accessible={false} style={[styles.row, { height }]}>
      {BAR_PRESETS.slice(0, barCount).map((preset, idx) => {
        const animVal = barsRef.current[idx];
        return (
          <AnimatedView
            key={preset.id}
            style={[
              styles.bar,
              {
                height,
                backgroundColor: color,
                transform: [
                  {
                    scaleY:
                      hasAnimated && animVal !== null
                        ? animVal
                        : active
                          ? (preset.min + preset.max) * 0.5
                          : preset.min,
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2.5,
  },
  bar: {
    width: 2.6,
    borderRadius: RADII.full,
  },
});
