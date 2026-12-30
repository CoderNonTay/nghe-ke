import { useEffect, useRef } from "react";
import { Animated, type ColorValue, StyleSheet, View } from "react-native";
import { Circle, Path, Polygon, Rect, Svg } from "react-native-svg";
import { useReducedMotion } from "../theme/motion";

export type MorphIconName =
  | "map"
  | "feed"
  | "compose"
  | "pocket"
  | "profile"
  | "play"
  | "pause"
  | "flame"
  | "lantern"
  | "candle";

export const MORPH_ICON_DURATION_MS = 260;

export interface MorphIconProps {
  readonly name: MorphIconName;
  readonly inactiveName?: MorphIconName;
  readonly active: boolean;
  readonly color: ColorValue;
  readonly inactiveColor?: ColorValue;
  readonly accentBg?: ColorValue;
  readonly size?: number;
}

function renderLayerGlyph(
  glyph: MorphIconName,
  variant: "regular" | "solid",
  strokeColor: string,
  size: number,
  cutoutColor: string,
) {
  const sw = variant === "solid" ? 1.8 : 1.6;
  const fill = variant === "solid" ? strokeColor : "none";

  switch (glyph) {
    case "map":
      return (
        <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
          <Circle cx="12" cy="12" fill={fill} r="8.5" stroke={strokeColor} strokeWidth={sw} />
          {variant === "solid" ? (
            <>
              <Path d="M12 6.5 L15.2 12 L12 17.5 L8.8 12 Z" fill={cutoutColor} />
              <Circle cx="12" cy="12" fill={strokeColor} r="1.4" />
            </>
          ) : (
            <>
              <Path
                d="M12 7 L14.8 12 L12 17 L9.2 12 Z"
                stroke={strokeColor}
                strokeLinejoin="round"
                strokeWidth={1.5}
              />
              <Circle cx="12" cy="12" fill={strokeColor} r="1.2" />
            </>
          )}
        </Svg>
      );

    case "feed":
      return (
        <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
          <Rect
            fill={fill}
            height="16"
            rx="3.5"
            stroke={strokeColor}
            strokeWidth={sw}
            width="16"
            x="4"
            y="4"
          />
          <Path
            d="M8 8.5 H16 M8 12 H14 M8 15.5 H15"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeLinecap="round"
            strokeWidth={1.6}
          />
        </Svg>
      );

    case "compose":
      return (
        <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
          <Rect
            fill={fill}
            height="16"
            rx="5"
            stroke={strokeColor}
            strokeWidth={sw}
            width="18"
            x="3"
            y="4"
          />
          <Path
            d="M12 8 V16 M8 12 H16"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeLinecap="round"
            strokeWidth={2}
          />
        </Svg>
      );

    case "pocket":
      return (
        <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
          <Rect
            fill={fill}
            height="17"
            rx="3"
            stroke={strokeColor}
            strokeWidth={sw}
            width="15"
            x="4.5"
            y="3.5"
          />
          <Path
            d="M8.5 5.5 V18.5"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeLinecap="round"
            strokeWidth={1.5}
          />
          <Circle
            cx="14"
            cy="12"
            fill={variant === "solid" ? cutoutColor : "none"}
            r="2.4"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeWidth={1.5}
          />
        </Svg>
      );

    case "profile":
      return (
        <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
          <Rect
            fill={fill}
            height="16.5"
            rx="4.5"
            stroke={strokeColor}
            strokeWidth={sw}
            width="16.5"
            x="3.75"
            y="3.75"
          />
          <Circle
            cx="12"
            cy="9.8"
            fill={variant === "solid" ? cutoutColor : "none"}
            r="2.6"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeWidth={1.5}
          />
          <Path
            d="M7.8 17.2 C8.8 14.8 15.2 14.8 16.2 17.2"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeLinecap="round"
            strokeWidth={1.5}
          />
        </Svg>
      );

    case "play":
      return (
        <Svg fill="none" height={size} viewBox="0 0 16 16" width={size}>
          <Path
            d="M4.5 2.8 L13 8 L4.5 13.2 Z"
            fill={variant === "solid" ? strokeColor : strokeColor}
            stroke={strokeColor}
            strokeLinejoin="round"
            strokeWidth={1.2}
          />
        </Svg>
      );

    case "pause":
      return (
        <Svg fill="none" height={size} viewBox="0 0 16 16" width={size}>
          <Rect fill={strokeColor} height={10.2} rx={1.3} width={3.3} x={3.7} y={2.9} />
          <Rect fill={strokeColor} height={10.2} rx={1.3} width={3.3} x={9} y={2.9} />
        </Svg>
      );

    case "flame":
      return (
        <Svg fill="none" height={size} viewBox="0 0 16 16" width={size}>
          <Polygon
            fill={fill}
            points="8,2 13,8 8,14 3,8"
            stroke={strokeColor}
            strokeLinejoin="round"
            strokeWidth={1.5}
          />
          {variant === "solid" ? (
            <Circle cx="8" cy="8" fill={cutoutColor} r="1.6" />
          ) : (
            <Circle cx="8" cy="8" fill={strokeColor} r="1.2" />
          )}
        </Svg>
      );

    case "lantern":
      return (
        <Svg fill="none" height={size} viewBox="0 0 16 16" width={size}>
          <Path d="M5.2 3.2 H10.8" stroke={strokeColor} strokeLinecap="round" strokeWidth={1.5} />
          <Rect
            fill={fill}
            height="8.5"
            rx="3.2"
            stroke={strokeColor}
            strokeWidth={1.5}
            width="9"
            x="3.5"
            y="4.6"
          />
          <Path
            d="M8 6.8 V10.8"
            stroke={variant === "solid" ? cutoutColor : strokeColor}
            strokeLinecap="round"
            strokeWidth={1.3}
          />
        </Svg>
      );

    case "candle":
      return (
        <Svg fill="none" height={size} viewBox="0 0 16 16" width={size}>
          <Path
            d="M8 2.2 C9.3 3.7 9.6 4.9 8 6.2 C6.4 4.9 6.7 3.7 8 2.2 Z"
            fill={fill}
            stroke={strokeColor}
            strokeLinejoin="round"
            strokeWidth={1.35}
          />
          <Rect
            fill={fill}
            height="6.4"
            rx="1.5"
            stroke={strokeColor}
            strokeWidth={1.45}
            width="5.4"
            x="5.3"
            y="7.4"
          />
        </Svg>
      );
  }
}

/**
 * Biểu tượng biến hình 2 lớp (`Regular <-> Solid`) chuẩn TD-69 (`260ms` spring):
 * - Lớp cũ thu nhỏ (`scale: 0.35`) và mờ đi (`opacity: 0`).
 * - Lớp mới bung nảy (`scale: 1`) và hiện rõ (`opacity: 1`).
 * - Tự động chuyển tức thì khi bật `useReducedMotion()` (`AccessibilityInfo.isReduceMotionEnabled`).
 */
export function MorphIcon({
  name,
  inactiveName,
  active,
  color,
  inactiveColor,
  accentBg,
  size = 22,
}: MorphIconProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";
  const progress = useRef(hasAnimated ? new Animated.Value(active ? 1 : 0) : null);

  useEffect(() => {
    if (!hasAnimated || !progress.current) return;
    const target = active ? 1 : 0;

    if (reduceMotion || typeof Animated?.spring !== "function") {
      progress.current.setValue(target);
      return;
    }

    Animated.spring(progress.current, {
      toValue: target,
      tension: 250,
      friction: 17,
      useNativeDriver: true,
    }).start();
  }, [active, hasAnimated, reduceMotion]);

  const regularGlyphName = inactiveName ?? name;
  const activeColorStr = typeof color === "string" ? color : "#9E3B28";
  const inactiveColorStr =
    typeof (inactiveColor ?? color) === "string" ? ((inactiveColor ?? color) as string) : activeColorStr;
  const cutoutColor = typeof accentBg === "string" ? accentBg : "#FDFBF7";

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  const regularOpacity =
    hasAnimated && !reduceMotion && progress.current
      ? progress.current.interpolate({
          inputRange: [0, 0.55, 1],
          outputRange: [1, 0.25, 0],
        })
      : active
        ? 0
        : 1;

  const regularScale =
    hasAnimated && !reduceMotion && progress.current
      ? progress.current.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0.35],
        })
      : active
        ? 0.35
        : 1;

  const solidOpacity =
    hasAnimated && !reduceMotion && progress.current
      ? progress.current.interpolate({
          inputRange: [0, 0.45, 1],
          outputRange: [0, 0.35, 1],
        })
      : active
        ? 1
        : 0;

  const solidScale =
    hasAnimated && !reduceMotion && progress.current
      ? progress.current.interpolate({
          inputRange: [0, 0.72, 1],
          outputRange: [0.35, 1.08, 1],
        })
      : active
        ? 1
        : 0.35;

  return (
    <View accessible={false} style={[styles.container, { width: size, height: size }]}>
      <AnimatedView
        pointerEvents="none"
        style={[
          styles.layer,
          {
            opacity: regularOpacity,
            transform: [{ scale: regularScale }],
          },
        ]}
      >
        {renderLayerGlyph(regularGlyphName, "regular", inactiveColorStr, size, cutoutColor)}
      </AnimatedView>

      <AnimatedView
        pointerEvents="none"
        style={[
          styles.layer,
          {
            opacity: solidOpacity,
            transform: [{ scale: solidScale }],
          },
        ]}
      >
        {renderLayerGlyph(name, "solid", activeColorStr, size, cutoutColor)}
      </AnimatedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
