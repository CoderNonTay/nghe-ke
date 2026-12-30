import { type ReactNode, useCallback, useMemo, useRef } from "react";
import {
  type AccessibilityRole,
  type AccessibilityState,
  Animated,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { MOTION, SURFACE_LAYERS } from "../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../theme/motion";

export interface PerspectiveCard3DProps {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly contentStyle?: StyleProp<ViewStyle>;
  readonly styleMode?: "night" | "day";
  readonly maxTiltDeg?: number;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly accessibilityRole?: AccessibilityRole;
  readonly accessibilityState?: AccessibilityState;
}

export interface CardTiltResult {
  readonly rotateXDeg: number;
  readonly rotateYDeg: number;
  readonly sheenTranslateX: number;
}

/**
 * Tính góc nghiêng 3D (`±maxTiltDeg`) và độ dịch vệt sáng phản chiếu từ tọa độ chạm cục bộ.
 */
export function computeCardTiltFromTouch(params: {
  readonly locationX: number;
  readonly locationY: number;
  readonly width: number;
  readonly height: number;
  readonly maxTiltDeg?: number;
}): CardTiltResult {
  const maxTilt = params.maxTiltDeg ?? 5;
  const w = params.width > 1 ? params.width : 300;
  const h = params.height > 1 ? params.height : 160;
  const nx = Math.max(-1, Math.min(1, (params.locationX / w) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, (params.locationY / h) * 2 - 1));
  return {
    rotateXDeg: Number((-ny * maxTilt).toFixed(2)),
    rotateYDeg: Number((nx * maxTilt).toFixed(2)),
    sheenTranslateX: Number((-nx * 28).toFixed(2)),
  };
}

/**
 * Thẻ 3D phản hồi chạm thụ động (không cướp responder của `FlatList` / `ScrollView` / `SpringBottomSheet`):
 * - `onStartShouldSetPanResponder` / `onMoveShouldSetPanResponder` không bao giờ được gắn chiếm quyền cuộn;
 *   theo dõi qua sự kiện chạm thụ động `onTouchStart` / `onTouchMove` / `onTouchEnd`.
 * - `{ perspective: 900 }` luôn đứng đầu mảng `transform`.
 * - Tự hạ về chạm phẳng tức thì khi bật `useReducedMotion()`.
 */
export function PerspectiveCard3D({
  children,
  style,
  contentStyle,
  styleMode = "night",
  maxTiltDeg = 5,
  disabled = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = "button",
  accessibilityState,
}: PerspectiveCard3DProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";

  const tiltX = useRef(hasAnimated ? new Animated.Value(0) : null);
  const tiltY = useRef(hasAnimated ? new Animated.Value(0) : null);
  const scaleAnim = useRef(hasAnimated ? new Animated.Value(1) : null);
  const sheenAnim = useRef(hasAnimated ? new Animated.Value(0) : null);
  const sizeRef = useRef<{ width: number; height: number }>({ width: 300, height: 160 });

  const updateTiltFromEvent = useCallback(
    (evt: GestureResponderEvent) => {
      if (reduceMotion || disabled || !hasAnimated) return;
      const locX = evt?.nativeEvent?.locationX;
      const locY = evt?.nativeEvent?.locationY;
      if (typeof locX !== "number" || typeof locY !== "number") return;

      const { rotateXDeg, rotateYDeg, sheenTranslateX } = computeCardTiltFromTouch({
        locationX: locX,
        locationY: locY,
        width: sizeRef.current.width,
        height: sizeRef.current.height,
        maxTiltDeg,
      });

      if (tiltX.current && tiltY.current && sheenAnim.current) {
        Animated.parallel([
          Animated.spring(tiltX.current, {
            toValue: rotateXDeg,
            ...SPRING_CONFIGS.cardTilt,
            useNativeDriver: true,
          }),
          Animated.spring(tiltY.current, {
            toValue: rotateYDeg,
            ...SPRING_CONFIGS.cardTilt,
            useNativeDriver: true,
          }),
          Animated.spring(sheenAnim.current, {
            toValue: sheenTranslateX,
            ...SPRING_CONFIGS.cardTilt,
            useNativeDriver: true,
          }),
        ]).start();
      }
    },
    [disabled, hasAnimated, maxTiltDeg, reduceMotion],
  );

  const resetTilt = useCallback(() => {
    if (!hasAnimated) return;
    const animations: Animated.CompositeAnimation[] = [];
    if (tiltX.current) {
      animations.push(
        Animated.spring(tiltX.current, {
          toValue: 0,
          ...SPRING_CONFIGS.cardTilt,
          useNativeDriver: true,
        }),
      );
    }
    if (tiltY.current) {
      animations.push(
        Animated.spring(tiltY.current, {
          toValue: 0,
          ...SPRING_CONFIGS.cardTilt,
          useNativeDriver: true,
        }),
      );
    }
    if (scaleAnim.current) {
      animations.push(
        Animated.spring(scaleAnim.current, {
          toValue: 1,
          ...SPRING_CONFIGS.cardTilt,
          useNativeDriver: true,
        }),
      );
    }
    if (sheenAnim.current) {
      animations.push(
        Animated.spring(sheenAnim.current, {
          toValue: 0,
          ...SPRING_CONFIGS.cardTilt,
          useNativeDriver: true,
        }),
      );
    }
    if (animations.length > 0) {
      Animated.parallel(animations).start();
    }
  }, [hasAnimated]);

  const handleTouchStart = useCallback(
    (evt: GestureResponderEvent) => {
      if (reduceMotion || disabled || !hasAnimated) return;
      if (scaleAnim.current) {
        Animated.spring(scaleAnim.current, {
          toValue: MOTION.pressScale,
          ...SPRING_CONFIGS.cardTilt,
          useNativeDriver: true,
        }).start();
      }
      updateTiltFromEvent(evt);
    },
    [disabled, hasAnimated, reduceMotion, updateTiltFromEvent],
  );

  const handleLayout = useCallback((evt: LayoutChangeEvent) => {
    const { width, height } = evt.nativeEvent.layout;
    if (width > 0 && height > 0) {
      sizeRef.current = { width, height };
    }
  }, []);

  const rotateX = useMemo(
    () =>
      !reduceMotion && tiltX.current
        ? tiltX.current.interpolate({
            inputRange: [-12, 12],
            outputRange: ["-12deg", "12deg"],
          })
        : "0deg",
    [reduceMotion],
  );

  const rotateY = useMemo(
    () =>
      !reduceMotion && tiltY.current
        ? tiltY.current.interpolate({
            inputRange: [-12, 12],
            outputRange: ["-12deg", "12deg"],
          })
        : "0deg",
    [reduceMotion],
  );

  const sheenOpacity = useMemo(
    () =>
      !reduceMotion && sheenAnim.current
        ? sheenAnim.current.interpolate({
            inputRange: [-30, 0, 30],
            outputRange: [0.38, 0.08, 0.38],
          })
        : 0,
    [reduceMotion],
  );

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const sheenColor =
    styleMode === "night"
      ? SURFACE_LAYERS.night.glassHighlight
      : SURFACE_LAYERS.day.glassHighlight;

  const body = (
    <>
      {!reduceMotion ? (
        <AnimatedView
          pointerEvents="none"
          style={[
            styles.sheenStrip,
            {
              backgroundColor: sheenColor,
              opacity: sheenOpacity,
              transform: [{ translateX: sheenAnim.current ?? 0 }, { rotateZ: "-18deg" }],
            },
          ]}
        />
      ) : null}
      <View style={contentStyle}>{children}</View>
    </>
  );

  return (
    <AnimatedView
      onLayout={handleLayout}
      onTouchCancel={resetTilt}
      onTouchEnd={resetTilt}
      onTouchMove={updateTiltFromEvent}
      onTouchStart={handleTouchStart}
      style={[
        styles.wrapper,
        style,
        reduceMotion
          ? undefined
          : {
              transform: [
                { perspective: 900 },
                { rotateX },
                { rotateY },
                { scale: scaleAnim.current ?? 1 },
              ],
            },
      ]}
    >
      {onPress !== undefined ? (
        <Pressable
          accessibilityHint={accessibilityHint}
          accessibilityLabel={accessibilityLabel}
          accessibilityRole={accessibilityRole}
          accessibilityState={accessibilityState}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [
            styles.pressableFill,
            pressed && reduceMotion ? { opacity: 0.82 } : null,
          ]}
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
    </AnimatedView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: "hidden",
    position: "relative",
  },
  pressableFill: {
    width: "100%",
  },
  sheenStrip: {
    position: "absolute",
    top: -32,
    bottom: -32,
    left: "30%",
    width: 72,
    zIndex: 1,
  },
});
