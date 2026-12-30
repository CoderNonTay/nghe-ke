import { type ReactNode, useCallback, useMemo, useRef } from "react";
import {
  Animated,
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import { MOTION } from "../theme/design-system";
import {
  getVitaStandardEasing,
  MOTION_DURATIONS,
  SPRING_CONFIGS,
  triggerGentleTactilePulse,
  useReducedMotion,
} from "../theme/motion";

export type TactileHapticTone = "none" | "selection" | "light";

export interface TactilePressableProps extends Omit<PressableProps, "style" | "children"> {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  /** Nút bấm & thẻ nhỏ dùng scale vật lý toàn khối; hàng danh sách rộng dùng tint nhẹ. */
  readonly feedback?: "scale" | "tint";
  /** Tỷ lệ nhấn lún tùy chỉnh (mặc định 0.965 tạo cảm giác nút chắc tay). */
  readonly pressScale?: number;
  /** Rung xúc giác siêu nhẹ khi chốt hành động quan trọng (mặc định tắt để tránh spam). */
  readonly haptic?: TactileHapticTone;
}

const OUTER_LAYOUT_KEYS = new Set<string>([
  "flex",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "position",
  "top",
  "right",
  "bottom",
  "left",
  "start",
  "end",
  "zIndex",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "marginHorizontal",
  "marginVertical",
  "marginStart",
  "marginEnd",
  "width",
  "minWidth",
  "maxWidth",
  "height",
  "minHeight",
  "maxHeight",
]);

function flattenStyleProp(style: StyleProp<ViewStyle>): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  const visit = (item: unknown) => {
    if (!item || typeof item !== "object") return;
    if (Array.isArray(item)) {
      for (const child of item) {
        visit(child);
      }
      return;
    }
    for (const [key, val] of Object.entries(item as Record<string, unknown>)) {
      if (val !== undefined) {
        merged[key] = val;
      }
    }
  };
  visit(style);
  return merged;
}

/**
 * Tách sạch style định vị ngoài (gắn lên `Pressable` để không vỡ `flex: 1` / `margin` / `position`)
 * khỏi style bề mặt & bố cục con (gắn lên `Animated.View` bên trong để **toàn thân nút**
 * gồm nền, viền, đổ bóng, icon và nhãn cùng nhấn lún `scale` và giữ nguyên `flexDirection: "row"`, `gap`).
 */
export function splitTactileStyles(style: StyleProp<ViewStyle>): {
  readonly outerStyle: ViewStyle;
  readonly surfaceStyle: ViewStyle;
} {
  const flat = flattenStyleProp(style);
  const outer: Record<string, unknown> = {};
  const surface: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(flat)) {
    if (OUTER_LAYOUT_KEYS.has(key)) {
      outer[key] = val;
    } else {
      surface[key] = val;
    }
  }

  // Chuyển chiều cao tối thiểu / kích thước cố định vào bề mặt bên trong để nút fill đầy khung bấm
  if (outer.width !== undefined || outer.flex !== undefined || outer.flexGrow !== undefined) {
    surface.width = "100%";
  }
  if (outer.height !== undefined) {
    surface.height = outer.height;
  }
  if (outer.minHeight !== undefined) {
    surface.minHeight = outer.minHeight;
  }
  if (outer.minWidth !== undefined) {
    surface.minWidth = outer.minWidth;
  }
  if (outer.flex !== undefined || outer.flexGrow !== undefined) {
    surface.flexGrow = 1;
  }

  return {
    outerStyle: outer as ViewStyle,
    surfaceStyle: surface as ViewStyle,
  };
}

/**
 * Nút chạm vật lý chuẩn `suite.vita.day` + `emil-design-eng` + `animate-expo`:
 * - Nhấn lún **toàn khối bề mặt** (`scale(0.965)` trong `95ms` ease-out mạnh),
 *   nhả tay bật nảy bằng lò xo `SPRING_CONFIGS.vitaSnappy` trên UI thread (`useNativeDriver: true`).
 * - Giữ nguyên 100% `flexDirection: "row"`, `justifyContent`, `alignItems` và `gap` cho nút nhiều con.
 * - Vùng chạm tối thiểu 44pt qua `hitSlop` + `pressRetentionOffset`; tôn trọng `useReducedMotion`.
 */
export function TactilePressable({
  children,
  style,
  feedback = "scale",
  pressScale = MOTION.pressScale,
  haptic = "none",
  disabled,
  hitSlop = 6,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: TactilePressableProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";
  const scaleRef = useRef(hasAnimated ? new Animated.Value(1) : null);

  const { outerStyle, surfaceStyle } = useMemo(() => splitTactileStyles(style), [style]);

  const animatePressIn = useCallback(() => {
    if (
      !hasAnimated ||
      scaleRef.current === null ||
      reduceMotion ||
      feedback !== "scale" ||
      typeof Animated?.timing !== "function"
    ) {
      return;
    }
    Animated.timing(scaleRef.current, {
      toValue: pressScale,
      duration: MOTION_DURATIONS.pressInMs,
      easing: getVitaStandardEasing(),
      useNativeDriver: true,
    }).start();
  }, [feedback, hasAnimated, pressScale, reduceMotion]);

  const animatePressOut = useCallback(() => {
    if (!hasAnimated || scaleRef.current === null || reduceMotion || feedback !== "scale") {
      return;
    }
    if (typeof Animated?.spring === "function") {
      Animated.spring(scaleRef.current, {
        toValue: 1,
        ...SPRING_CONFIGS.vitaSnappy,
        useNativeDriver: true,
      }).start();
      return;
    }
    if (typeof Animated?.timing === "function") {
      Animated.timing(scaleRef.current, {
        toValue: 1,
        duration: MOTION_DURATIONS.fastMs,
        easing: getVitaStandardEasing(),
        useNativeDriver: true,
      }).start();
    }
  }, [feedback, hasAnimated, reduceMotion]);

  const handlePressIn = useCallback(
    (event: GestureResponderEvent) => {
      if (!disabled) {
        animatePressIn();
      }
      onPressIn?.(event);
    },
    [animatePressIn, disabled, onPressIn],
  );

  const handlePressOut = useCallback(
    (event: GestureResponderEvent) => {
      animatePressOut();
      onPressOut?.(event);
    },
    [animatePressOut, onPressOut],
  );

  const handlePress = useCallback(
    (event: GestureResponderEvent) => {
      if (!disabled && haptic !== "none") {
        triggerGentleTactilePulse(reduceMotion, haptic === "selection" ? 10 : 18);
      }
      onPress?.(event);
    },
    [disabled, haptic, onPress, reduceMotion],
  );

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const shouldScale =
    hasAnimated && scaleRef.current !== null && feedback === "scale" && !reduceMotion;

  return (
    <Pressable
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress !== undefined ? handlePress : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      pressRetentionOffset={{ top: 12, bottom: 12, left: 12, right: 12 }}
      style={[outerStyle, disabled ? { opacity: 0.48 } : null]}
      {...rest}
    >
      {({ pressed }) =>
        shouldScale ? (
          <AnimatedView
            style={[
              surfaceStyle,
              { transform: [{ scale: scaleRef.current as Animated.Value }] },
              pressed && !disabled ? { opacity: 0.93 } : null,
            ]}
          >
            {children}
          </AnimatedView>
        ) : (
          <View
            style={[
              surfaceStyle,
              pressed && !disabled ? { opacity: 0.8 } : null,
            ]}
          >
            {children}
          </View>
        )
      }
    </Pressable>
  );
}
