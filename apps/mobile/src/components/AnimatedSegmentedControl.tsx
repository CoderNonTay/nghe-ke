import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  type LayoutChangeEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../theme/design-system";
import {
  SPRING_CONFIGS,
  triggerGentleTactilePulse,
  useReducedMotion,
} from "../theme/motion";
import { THEME_TOKENS } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly accessibilityLabel?: string;
}

export interface AnimatedSegmentedControlProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly styleMode: "night" | "day";
  /** Tông màu viên thuốc đang chọn (bảo toàn 100% bảng màu Giấy Dó / Đêm Phố Cổ). */
  readonly tone?: "amber" | "jade" | "surface";
  readonly size?: "sm" | "md";
  readonly style?: StyleProp<ViewStyle>;
  readonly accessibilityLabel?: string;
}

export interface SegmentThumbMetrics {
  readonly itemWidth: number;
  readonly translateX: number;
}

/**
 * Tính kích thước & vị trí trượt `translateX` của viên thuốc lò xo cho `AnimatedSegmentedControl`.
 */
export function computeSegmentThumbLayout(
  trackWidth: number,
  count: number,
  activeIndex: number,
  inset = 3,
): SegmentThumbMetrics {
  if (!Number.isFinite(trackWidth) || trackWidth <= inset * 2 || count <= 0) {
    return { itemWidth: 0, translateX: 0 };
  }
  const innerWidth = Math.max(0, trackWidth - inset * 2);
  const itemWidth = innerWidth / count;
  const clampedIndex = Math.max(0, Math.min(count - 1, Math.floor(activeIndex)));
  return {
    itemWidth,
    translateX: clampedIndex * itemWidth,
  };
}

/**
 * Thanh phân đoạn có viên thuốc trượt lò xo mượt theo kỹ nghệ `suite.vita.day`:
 * - Chạy hoàn toàn trên UI thread (`translateX`, `useNativeDriver: true`) với `SPRING_CONFIGS.vitaSnappy`.
 * - Bảo đảm vùng chạm >= 44pt cho cỡ `md` (hoặc hitSlop cho cỡ `sm`), tôn trọng `useReducedMotion`.
 */
export function AnimatedSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  styleMode,
  tone = "amber",
  size = "md",
  style,
  accessibilityLabel,
}: AnimatedSegmentedControlProps<T>) {
  const reduceMotion = useReducedMotion();
  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const [trackWidth, setTrackWidth] = useState(0);
  const hasAnimated = typeof Animated?.Value === "function";
  const thumbX = useRef(hasAnimated ? new Animated.Value(0) : null);
  const hasInitializedRef = useRef(false);

  const inset = 3;
  const thumbMetrics = useMemo(
    () => computeSegmentThumbLayout(trackWidth, options.length, activeIndex, inset),
    [activeIndex, options.length, trackWidth],
  );

  useEffect(() => {
    if (!hasAnimated || !thumbX.current || thumbMetrics.itemWidth <= 0) return;

    if (!hasInitializedRef.current || reduceMotion || typeof Animated?.spring !== "function") {
      hasInitializedRef.current = true;
      thumbX.current.setValue(thumbMetrics.translateX);
      return;
    }

    Animated.spring(thumbX.current, {
      toValue: thumbMetrics.translateX,
      ...SPRING_CONFIGS.vitaSnappy,
      useNativeDriver: true,
    }).start();
  }, [hasAnimated, reduceMotion, thumbMetrics.itemWidth, thumbMetrics.translateX]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0) {
      setTrackWidth(nextWidth);
    }
  }, []);

  const activeFillBg =
    tone === "jade"
      ? palette.secondaryField
      : tone === "surface"
        ? palette.surface
        : palette.primaryAccessible;

  const activeBorderColor =
    tone === "surface"
      ? layers.amberBorder
      : tone === "jade"
        ? palette.secondaryField
        : palette.primaryAccessible;

  const activeTextColor =
    tone === "surface"
      ? palette.primaryAccessible
      : styleMode === "night"
        ? palette.background
        : "#FFFFFF";

  const minRowHeight = size === "sm" ? 36 : 42;
  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={[
        styles.track,
        {
          backgroundColor: palette.background,
          borderColor: layers.hairline,
          padding: inset,
        },
        style,
      ]}
    >
      {thumbMetrics.itemWidth > 0 ? (
        <AnimatedView
          pointerEvents="none"
          style={[
            styles.thumb,
            ELEVATION.card,
            {
              top: inset,
              bottom: inset,
              left: inset,
              width: thumbMetrics.itemWidth,
              backgroundColor: activeFillBg,
              borderColor: activeBorderColor,
              transform: [{ translateX: thumbX.current ?? thumbMetrics.translateX }],
            },
          ]}
        />
      ) : null}

      {options.map((opt, idx) => {
        const selected = idx === activeIndex;
        const showStaticActive = selected && thumbMetrics.itemWidth <= 0;
        return (
          <Pressable
            accessibilityLabel={opt.accessibilityLabel ?? opt.label}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            hitSlop={size === "sm" ? 4 : 2}
            key={opt.value}
            onPress={() => {
              if (opt.value !== value) {
                triggerGentleTactilePulse(reduceMotion, 10);
                onChange(opt.value);
              }
            }}
            style={[
              styles.optionBtn,
              { minHeight: minRowHeight },
              showStaticActive
                ? {
                    backgroundColor: activeFillBg,
                    borderRadius: RADII.sm,
                  }
                : null,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.caption,
                {
                  color: selected ? activeTextColor : palette.textMuted,
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    position: "relative",
    overflow: "hidden",
  },
  thumb: {
    position: "absolute",
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
  },
  optionBtn: {
    flex: 1,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
});
