import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { RADII } from "../theme/design-system";
import {
  computeStaggerDelayMs,
  getVitaStandardEasing,
  MOTION_DURATIONS,
  SPRING_CONFIGS,
  useReducedMotion,
} from "../theme/motion";

export interface SpringRevealProps {
  readonly children: ReactNode;
  readonly index?: number;
  readonly offsetY?: number;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Hiệu ứng xuất hiện có trọng lượng chuẩn `emil-design-eng` & `suite.vita.day`:
 * - Không bao giờ đi từ `scale(0)`; luôn đi từ `scale(0.97)` + `translateY(10)` + `opacity(0)`.
 * - Tự giới hạn độ trễ tối đa 6 mục và tắt chuyển động vị trí khi bật `useReducedMotion`.
 */
export function SpringReveal({
  children,
  index = 0,
  offsetY = 10,
  style,
}: SpringRevealProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";

  const opacityAnim = useRef(hasAnimated ? new Animated.Value(reduceMotion ? 1 : 0) : null);
  const translateAnim = useRef(hasAnimated ? new Animated.Value(reduceMotion ? 0 : offsetY) : null);
  const scaleAnim = useRef(hasAnimated ? new Animated.Value(reduceMotion ? 1 : 0.97) : null);

  useEffect(() => {
    if (!hasAnimated) return;
    if (
      reduceMotion ||
      typeof Animated?.timing !== "function" ||
      typeof Animated?.spring !== "function"
    ) {
      opacityAnim.current?.setValue(1);
      translateAnim.current?.setValue(0);
      scaleAnim.current?.setValue(1);
      return;
    }

    const delayMs = computeStaggerDelayMs(index);
    const run = () => {
      const anims: Animated.CompositeAnimation[] = [];
      if (opacityAnim.current) {
        anims.push(
          Animated.timing(opacityAnim.current, {
            toValue: 1,
            duration: MOTION_DURATIONS.standardMs,
            easing: getVitaStandardEasing(),
            useNativeDriver: true,
          }),
        );
      }
      if (translateAnim.current) {
        anims.push(
          Animated.spring(translateAnim.current, {
            toValue: 0,
            ...SPRING_CONFIGS.vitaSmooth,
            useNativeDriver: true,
          }),
        );
      }
      if (scaleAnim.current) {
        anims.push(
          Animated.spring(scaleAnim.current, {
            toValue: 1,
            ...SPRING_CONFIGS.vitaSmooth,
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
    };

    if (delayMs > 0) {
      const timer = setTimeout(run, delayMs);
      return () => clearTimeout(timer);
    }
    run();
    return undefined;
  }, [hasAnimated, index, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <AnimatedView
      style={[
        style,
        hasAnimated && !reduceMotion
          ? {
              opacity: opacityAnim.current ?? 1,
              transform: [
                { translateY: translateAnim.current ?? 0 },
                { scale: scaleAnim.current ?? 1 },
              ],
            }
          : null,
      ]}
    >
      {children}
    </AnimatedView>
  );
}

export interface AnimatedProgressBarProps {
  /** Tỷ lệ tiến độ trong đoạn [0, 1]. */
  readonly progress: number;
  readonly trackColor: string;
  readonly fillColor: string;
  readonly height?: number;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Thanh tiến độ trượt lò xo trên UI thread (`translateX` trong khung `overflow: "hidden"`),
 * giữ trọn góc bo tròn không bị kéo méo như `scaleX` và không re-layout Yoga từng khung hình.
 */
export function AnimatedProgressBar({
  progress,
  trackColor,
  fillColor,
  height = 6,
  style,
}: AnimatedProgressBarProps) {
  const reduceMotion = useReducedMotion();
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const [trackWidth, setTrackWidth] = useState(0);

  const hasAnimated = typeof Animated?.Value === "function";
  const shiftAnim = useRef(hasAnimated ? new Animated.Value(-1000) : null);
  const initializedRef = useRef(false);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    if (w > 0) {
      setTrackWidth(w);
    }
  }, []);

  useEffect(() => {
    if (!hasAnimated || !shiftAnim.current || trackWidth <= 0) return;
    const targetTranslateX = -(1 - clamped) * trackWidth;

    if (!initializedRef.current || reduceMotion || typeof Animated?.spring !== "function") {
      initializedRef.current = true;
      shiftAnim.current.setValue(targetTranslateX);
      return;
    }

    Animated.spring(shiftAnim.current, {
      toValue: targetTranslateX,
      ...SPRING_CONFIGS.vitaGentle,
      useNativeDriver: true,
    }).start();
  }, [clamped, hasAnimated, reduceMotion, trackWidth]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const fallbackPct = `${Math.round(clamped * 100)}%` as `${number}%`;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.progressTrack,
        {
          height,
          backgroundColor: trackColor,
        },
        style,
      ]}
    >
      {trackWidth > 0 && hasAnimated && shiftAnim.current !== null ? (
        <AnimatedView
          style={[
            styles.progressFill,
            {
              width: trackWidth,
              height,
              backgroundColor: fillColor,
              transform: [{ translateX: shiftAnim.current }],
            },
          ]}
        />
      ) : (
        <View
          style={[
            styles.progressFill,
            {
              width: fallbackPct,
              height,
              backgroundColor: fillColor,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  progressTrack: {
    width: "100%",
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  progressFill: {
    borderRadius: RADII.full,
  },
});
