import { useEffect, useRef } from "react";
import { Animated, type ColorValue, StyleSheet, View } from "react-native";
import { RADII } from "../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../theme/motion";

export type MobileTabIconName = "map" | "feed" | "compose" | "pocket" | "profile";

export interface TabGlyphProps {
  readonly name: MobileTabIconName;
  readonly color: ColorValue;
  readonly focused: boolean;
  readonly accentBg?: ColorValue;
}

/**
 * Bộ biểu tượng hình học phẳng sắc nét kèm phản hồi lò xo `vitaBouncy` tinh tế khi chọn tab:
 * - Chuyển màn hình ngang cấp vẫn giữ `animation: "none"` đúng chuẩn `animate-expo`.
 * - Riêng biểu tượng và vạch chỉ báo đỉnh bật nhẹ trên UI thread (`useNativeDriver: true`) để người dùng cảm nhận độ nhạy.
 */
export function TabGlyph({ name, color, focused, accentBg }: TabGlyphProps) {
  const reduceMotion = useReducedMotion();
  const strokeWidth = focused ? 2 : 1.5;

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
          <View style={[styles.plusH, { backgroundColor: "#FFFFFF" }]} />
          <View style={[styles.plusV, { backgroundColor: "#FFFFFF" }]} />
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
        {name === "map" ? (
          <View style={styles.box}>
            <View style={[styles.mapOuter, { borderColor: color, borderWidth: strokeWidth }]}>
              <View
                style={[
                  styles.mapCore,
                  {
                    backgroundColor: focused ? color : "transparent",
                    borderColor: color,
                  },
                ]}
              />
            </View>
          </View>
        ) : name === "feed" ? (
          <View
            style={[styles.box, styles.scrollFrame, { borderColor: color, borderWidth: strokeWidth }]}
          >
            <View style={[styles.feedLine, { width: 11, backgroundColor: color }]} />
            <View style={[styles.feedLine, { width: 8, backgroundColor: color, opacity: 0.78 }]} />
            <View style={[styles.feedLine, { width: 10, backgroundColor: color, opacity: 0.56 }]} />
          </View>
        ) : name === "pocket" ? (
          <View style={styles.box}>
            <View
              style={[
                styles.bookFrame,
                {
                  borderColor: color,
                  borderWidth: strokeWidth,
                },
              ]}
            >
              <View style={[styles.bookSpine, { backgroundColor: color }]} />
              <View
                style={[
                  styles.bookSeal,
                  {
                    backgroundColor: focused ? color : "transparent",
                    borderColor: color,
                  },
                ]}
              />
            </View>
          </View>
        ) : (
          <View style={styles.box}>
            <View style={[styles.crestFrame, { borderColor: color, borderWidth: strokeWidth }]}>
              <View style={[styles.avatarHead, { borderColor: color, borderWidth: strokeWidth }]} />
              <View style={[styles.avatarBody, { borderColor: color, borderWidth: strokeWidth }]} />
            </View>
          </View>
        )}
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
  box: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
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
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  plusH: {
    position: "absolute",
    width: 12,
    height: 2,
    borderRadius: 1,
  },
  plusV: {
    position: "absolute",
    width: 2,
    height: 12,
    borderRadius: 1,
  },
  mapOuter: {
    width: 19,
    height: 19,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  mapCore: {
    width: 6,
    height: 6,
    borderRadius: RADII.full,
    borderWidth: 1.5,
  },
  scrollFrame: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    gap: 2.5,
  },
  feedLine: {
    height: 1.75,
    borderRadius: 1,
  },
  bookFrame: {
    width: 17,
    height: 19,
    borderRadius: 4,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bookSpine: {
    position: "absolute",
    left: 2.5,
    top: 2,
    bottom: 2,
    width: 1.5,
    opacity: 0.7,
  },
  bookSeal: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.5,
    marginLeft: 2,
  },
  crestFrame: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 2,
  },
  avatarHead: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    marginBottom: 1.5,
  },
  avatarBody: {
    width: 11,
    height: 4.5,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomWidth: 0,
  },
});
