import { useEffect, useRef } from "react";
import { Animated, type ColorValue, StyleSheet, View } from "react-native";
import { RADII } from "../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../theme/motion";
import { MorphIcon } from "./MorphIcon";

export type MobileTabIconName = "map" | "feed" | "compose" | "pocket" | "profile";

export interface TabGlyphProps {
  readonly name: MobileTabIconName;
  readonly color: ColorValue;
  readonly focused: boolean;
  readonly accentBg?: ColorValue;
}

/**
 * Bộ biểu tượng 5 tab dùng `MorphIcon` 2 lớp (`Regular <-> Solid`, 260ms) kèm vạch chỉ báo đỉnh:
 * - Chuyển màn hình ngang cấp vẫn giữ `animation: "none"` đúng chuẩn `animate-expo`.
 * - Riêng biểu tượng và vạch chỉ báo đỉnh bật nhẹ trên UI thread (`useNativeDriver: true`).
 */
export function TabGlyph({ name, color, focused, accentBg }: TabGlyphProps) {
  const reduceMotion = useReducedMotion();

  const hasAnimated = typeof Animated?.Value === "function";
  const focusScale = useRef(hasAnimated ? new Animated.Value(1) : null);
  const indicatorScale = useRef(hasAnimated ? new Animated.Value(focused ? 1 : 0) : null);
  const prevFocusedRef = useRef(focused);

  useEffect(() => {
    if (!hasAnimated) return;
    const becameFocused = focused && !prevFocusedRef.current;
    prevFocusedRef.current = focused;

    if (indicatorScale.current) {
      if (reduceMotion || typeof Animated?.spring !== "function") {
        indicatorScale.current.setValue(focused ? 1 : 0);
      } else {
        Animated.spring(indicatorScale.current, {
          toValue: focused ? 1 : 0,
          ...SPRING_CONFIGS.vitaSnappy,
          useNativeDriver: true,
        }).start();
      }
    }

    if (becameFocused && focusScale.current && !reduceMotion && typeof Animated?.spring === "function") {
      focusScale.current.setValue(0.88);
      Animated.spring(focusScale.current, {
        toValue: 1,
        ...SPRING_CONFIGS.vitaBouncy,
        useNativeDriver: true,
      }).start();
    }
  }, [focused, hasAnimated, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  if (name === "compose") {
    return (
      <AnimatedView
        accessible={false}
        style={[
          styles.composeWrap,
          hasAnimated && !reduceMotion && focusScale.current
            ? { transform: [{ scale: focusScale.current }] }
            : null,
        ]}
      >
        <View
          style={[
            styles.composeBadge,
            {
              backgroundColor: accentBg ?? color,
              borderColor: focused ? color : "transparent",
            },
          ]}
        >
          <MorphIcon
            accentBg={typeof accentBg === "string" ? accentBg : "#9E3B28"}
            active={focused}
            color="#FFFFFF"
            name="compose"
            size={20}
          />
        </View>
      </AnimatedView>
    );
  }

  return (
    <View accessible={false} style={styles.wrap}>
      <AnimatedView
        pointerEvents="none"
        style={[
          styles.activeDotBar,
          {
            backgroundColor: color,
            opacity: hasAnimated ? (indicatorScale.current ?? (focused ? 1 : 0)) : focused ? 1 : 0,
            transform: [
              {
                scaleX: hasAnimated
                  ? (indicatorScale.current ?? (focused ? 1 : 0))
                  : focused
                    ? 1
                    : 0,
              },
            ],
          },
        ]}
      />
      <AnimatedView
        style={
          hasAnimated && !reduceMotion && focusScale.current
            ? { transform: [{ scale: focusScale.current }] }
            : undefined
        }
      >
        <MorphIcon active={focused} color={color} name={name} size={22} />
      </AnimatedView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 30,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  activeDotBar: {
    position: "absolute",
    top: -4,
    width: 16,
    height: 2.2,
    borderRadius: RADII.full,
  },
  composeWrap: {
    width: 34,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  composeBadge: {
    width: 34,
    height: 28,
    borderRadius: RADII.badge,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
