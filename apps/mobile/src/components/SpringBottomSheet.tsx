import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../theme/design-system";
import {
  computeRubberBandOffset,
  computeSheetDetentOffsets,
  DEFAULT_SHEET_DETENT,
  resolveNextDetent,
  type SheetDetent,
  SPRING_CONFIGS,
  triggerGentleTactilePulse,
  useReducedMotion,
} from "../theme/motion";
import { THEME_TOKENS } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";
import { TactilePressable } from "./TactilePressable";

export interface SpringBottomSheetProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly subtitleColor?: string;
  readonly styleMode?: "night" | "day";
  readonly detent?: SheetDetent;
  readonly defaultDetent?: SheetDetent;
  readonly bottomOffset?: number;
  readonly onDetentChange?: (detent: SheetDetent) => void;
  readonly headerRight?: ReactNode;
  readonly children: ReactNode;
}

const useSafeWindowDimensions =
  typeof useWindowDimensions === "function"
    ? useWindowDimensions
    : () => ({ height: 844, width: 390 });

/**
 * Ngăn kéo 3 nấc vật lý lò xo nâng cấp theo `suite.vita.day` + `animate-expo`:
 * - Kéo vượt biên trên/dưới có lực cản dây chun logarit (`computeRubberBandOffset`), không đụng tường cứng.
 * - Truyền vận tốc thả tay (`vy`) trực tiếp vào `Animated.spring` (`SPRING_CONFIGS.vitaSnappy`).
 * - Thanh nắm phồng nhẹ khi kéo, nút chuyển nấc dùng `TactilePressable` + mũi tên SVG xoay `0° ↔ 180°`.
 * - Khi bật Giảm chuyển động: chuyển vị trí tức thời.
 */
export function SpringBottomSheet({
  title,
  subtitle,
  subtitleColor,
  styleMode = "night",
  detent: controlledDetent,
  defaultDetent = DEFAULT_SHEET_DETENT,
  bottomOffset = 0,
  onDetentChange,
  headerRight,
  children,
}: SpringBottomSheetProps) {
  const windowDims = useSafeWindowDimensions();
  const viewportHeight = windowDims?.height ?? 844;
  const reduceMotion = useReducedMotion();

  const offsets = useMemo(() => computeSheetDetentOffsets(viewportHeight), [viewportHeight]);
  const sheetHeight = useMemo(
    () =>
      Math.round(
        (Number.isFinite(viewportHeight) && viewportHeight >= 360 ? viewportHeight : 844) * 0.68,
      ),
    [viewportHeight],
  );

  const [internalDetent, setInternalDetent] = useState<SheetDetent>(defaultDetent);
  const activeDetent = controlledDetent ?? internalDetent;

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const hasAnimated = typeof Animated?.Value === "function";
  const translateY = useRef(hasAnimated ? new Animated.Value(offsets[activeDetent]) : null);
  const handleScaleX = useRef(hasAnimated ? new Animated.Value(1) : null);
  const chevronAnim = useRef(
    hasAnimated ? new Animated.Value(activeDetent === "expanded" ? 1 : 0) : null,
  );
  const activeDetentRef = useRef<SheetDetent>(activeDetent);
  activeDetentRef.current = activeDetent;
  const dragBaseRef = useRef<number>(offsets[activeDetent]);

  const commitDetent = useCallback(
    (next: SheetDetent) => {
      if (next !== activeDetentRef.current) {
        triggerGentleTactilePulse(reduceMotion, 10);
      }
      if (controlledDetent === undefined) {
        setInternalDetent(next);
      }
      onDetentChange?.(next);
    },
    [controlledDetent, onDetentChange, reduceMotion],
  );

  useEffect(() => {
    const target = offsets[activeDetent];
    dragBaseRef.current = target;
    if (!hasAnimated || !translateY.current) return;

    if (reduceMotion || typeof Animated?.spring !== "function") {
      translateY.current.setValue(target);
      chevronAnim.current?.setValue(activeDetent === "expanded" ? 1 : 0);
    } else {
      Animated.spring(translateY.current, {
        toValue: target,
        ...SPRING_CONFIGS.vitaSnappy,
        useNativeDriver: true,
      }).start();
      if (chevronAnim.current) {
        Animated.spring(chevronAnim.current, {
          toValue: activeDetent === "expanded" ? 1 : 0,
          ...SPRING_CONFIGS.vitaSnappy,
          useNativeDriver: true,
        }).start();
      }
    }
  }, [activeDetent, hasAnimated, offsets, reduceMotion]);

  const animateHandleActive = useCallback(
    (dragging: boolean) => {
      if (
        !hasAnimated ||
        !handleScaleX.current ||
        reduceMotion ||
        typeof Animated?.spring !== "function"
      ) {
        return;
      }
      Animated.spring(handleScaleX.current, {
        toValue: dragging ? 1.28 : 1,
        ...SPRING_CONFIGS.vitaSnappy,
        useNativeDriver: true,
      }).start();
    },
    [hasAnimated, reduceMotion],
  );

  const panResponder = useMemo(() => {
    if (typeof PanResponder?.create !== "function") {
      return { panHandlers: {} };
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: () => {
        dragBaseRef.current = offsets[activeDetentRef.current];
        animateHandleActive(true);
      },
      onPanResponderMove: (_evt, gesture) => {
        if (!translateY.current) return;
        const damped = computeRubberBandOffset(
          dragBaseRef.current + gesture.dy,
          offsets.expanded,
          offsets.collapsed,
          0.28,
          42,
        );
        translateY.current.setValue(damped);
      },
      onPanResponderRelease: (_evt, gesture) => {
        animateHandleActive(false);
        const next = resolveNextDetent(activeDetentRef.current, gesture.dy, gesture.vy);
        commitDetent(next);
        const target = offsets[next];
        if (!translateY.current) return;
        if (reduceMotion || typeof Animated?.spring !== "function") {
          translateY.current.setValue(target);
        } else {
          const releaseVelocity = Number.isFinite(gesture.vy)
            ? Math.max(-4, Math.min(4, gesture.vy * 1.4))
            : 0;
          Animated.spring(translateY.current, {
            toValue: target,
            velocity: releaseVelocity,
            ...SPRING_CONFIGS.vitaSnappy,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        animateHandleActive(false);
        const target = offsets[activeDetentRef.current];
        if (!translateY.current) return;
        if (reduceMotion || typeof Animated?.spring !== "function") {
          translateY.current.setValue(target);
        } else {
          Animated.spring(translateY.current, {
            toValue: target,
            ...SPRING_CONFIGS.vitaSnappy,
            useNativeDriver: true,
          }).start();
        }
      },
    });
  }, [animateHandleActive, commitDetent, offsets, reduceMotion]);

  const handleCycleDetent = () => {
    const next: SheetDetent =
      activeDetent === "collapsed"
        ? "peek"
        : activeDetent === "peek"
          ? "expanded"
          : "collapsed";
    commitDetent(next);
  };

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const rimBorderColor =
    styleMode === "night"
      ? SURFACE_LAYERS.night.goldHairline
      : SURFACE_LAYERS.day.brassHairline;

  const chevronRotate =
    hasAnimated && chevronAnim.current
      ? chevronAnim.current.interpolate({
          inputRange: [0, 1],
          outputRange: ["0deg", "180deg"],
        })
      : activeDetent === "expanded"
        ? "180deg"
        : "0deg";

  return (
    <AnimatedView
      pointerEvents="box-none"
      style={[
        styles.sheetContainer,
        ELEVATION.sheet,
        {
          bottom: bottomOffset,
          height: sheetHeight,
          backgroundColor:
            styleMode === "night" ? SURFACE_LAYERS.night.lacquerPlate : palette.surface,
          borderColor: rimBorderColor,
          transform: [{ translateY: translateY.current ?? offsets[activeDetent] }],
        },
      ]}
    >
      {/* Viền sáng sơn mài đỉnh ngăn kéo */}
      <View
        pointerEvents="none"
        style={[
          styles.topSpecularLine,
          {
            backgroundColor:
              styleMode === "night"
                ? SURFACE_LAYERS.night.glassHighlight
                : SURFACE_LAYERS.day.glassHighlight,
          },
        ]}
      />
      {/* Thanh kéo + tiêu đề ngăn kéo */}
      <View {...panResponder.panHandlers} style={styles.dragZone}>
        <Pressable
          accessibilityHint="Chạm để mở rộng hoặc thu gọn danh sách câu chuyện"
          accessibilityLabel={`${title}. Đang ở nấc ${activeDetent === "expanded" ? "mở rộng" : activeDetent === "peek" ? "vừa" : "thu gọn"}`}
          accessibilityRole="button"
          onPress={handleCycleDetent}
          style={styles.pillHitTarget}
        >
          <AnimatedView
            style={[
              styles.bronzePill,
              {
                backgroundColor: palette.primaryAccessible,
                transform: [{ scaleX: handleScaleX.current ?? 1 }],
              },
            ]}
          />
        </Pressable>

        <View style={styles.headerRow}>
          <Pressable
            accessibilityHint="Chạm để mở rộng hoặc thu gọn danh sách câu chuyện"
            accessibilityLabel={title}
            accessibilityRole="button"
            onPress={handleCycleDetent}
            style={styles.titleBlock}
          >
            <Text numberOfLines={1} style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
              {title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                style={[TYPOGRAPHY.caption, { color: subtitleColor ?? palette.textMuted }]}
              >
                {subtitle}
              </Text>
            ) : null}
          </Pressable>

          <View style={styles.headerActions}>
            {headerRight}
            <TactilePressable
              accessibilityLabel={
                activeDetent === "expanded"
                  ? "Thu gọn khay câu chuyện"
                  : "Mở rộng khay câu chuyện"
              }
              accessibilityRole="button"
              haptic="selection"
              hitSlop={6}
              onPress={handleCycleDetent}
              style={[
                styles.detentChip,
                { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                {activeDetent === "expanded"
                  ? "Thu gọn"
                  : activeDetent === "collapsed"
                    ? "Xem"
                    : "Mở rộng"}
              </Text>
              <AnimatedView style={{ transform: [{ rotate: chevronRotate }] }}>
                <Svg fill="none" height={12} viewBox="0 0 16 16" width={12}>
                  <Path
                    d="M3.5 10.2 L8 5.8 L12.5 10.2"
                    stroke={palette.primaryAccessible}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.9}
                  />
                </Svg>
              </AnimatedView>
            </TactilePressable>
          </View>
        </View>
      </View>

      {activeDetent !== "collapsed" ? (
        <View style={[styles.headerDivider, { backgroundColor: palette.border }]} />
      ) : null}

      <View style={styles.bodyContent}>{children}</View>
    </AnimatedView>
  );
}

const styles = StyleSheet.create({
  sheetContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 16,
    paddingBottom: 12,
    zIndex: 18,
  },
  dragZone: {
    paddingTop: 4,
    paddingBottom: 8,
    gap: 4,
  },
  topSpecularLine: {
    height: 1,
    marginHorizontal: 28,
    borderRadius: RADII.full,
    marginTop: 1,
  },
  pillHitTarget: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  bronzePill: {
    width: 40,
    height: 4,
    borderRadius: RADII.full,
    opacity: 0.72,
  },
  headerDivider: {
    height: HAIRLINE_WIDTH,
    opacity: 0.55,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  detentChip: {
    minHeight: 36,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  bodyContent: {
    flex: 1,
    gap: 8,
  },
});
