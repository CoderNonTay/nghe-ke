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
 * Ngăn kéo 3 nấc vật lý lò xo sạch sẽ theo docs/DESIGN_RULES.md:
 * - Phân lớp bằng màu bề mặt (`#FDFBF7` / `#1D1815`) và đổ bóng mềm, không viền sáng 1px, không vạch specular.
 * - Khi `collapsed`: hiển thị đúng 1 hàng gọn (`title` + mũi tên mở rộng), không phụ đề, không `headerRight`.
 */
export function SpringBottomSheet({
  title,
  subtitle,
  subtitleColor,
  styleMode = "day",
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
  const isCollapsed = activeDetent === "collapsed";

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = SURFACE_LAYERS[styleMode];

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
        toValue: dragging ? 1.24 : 1,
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
        ELEVATION.high,
        {
          bottom: bottomOffset,
          height: sheetHeight,
          backgroundColor: layers.surfaceGlass,
          borderTopWidth: HAIRLINE_WIDTH,
          borderTopColor: layers.specularTop,
          transform: [{ translateY: translateY.current ?? offsets[activeDetent] }],
        },
      ]}
    >
      <View {...panResponder.panHandlers} style={styles.dragZone}>
        <Pressable
          accessibilityHint="Chạm để mở rộng hoặc thu gọn danh sách câu chuyện"
          accessibilityLabel={`${title}. Đang ở nấc ${activeDetent === "expanded" ? "mở rộng" : activeDetent === "peek" ? "vừa" : "thu gọn"}`}
          accessibilityRole="button"
          hitSlop={{ top: 10, bottom: 8, left: 48, right: 48 }}
          onPress={handleCycleDetent}
          style={styles.pillHitTarget}
        >
          <AnimatedView
            style={[
              styles.handlePill,
              {
                backgroundColor: palette.border,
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
            <Text style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
              {title}
            </Text>
            {!isCollapsed && subtitle ? (
              <Text
                numberOfLines={1}
                style={[TYPOGRAPHY.caption, { color: subtitleColor ?? palette.textMuted }]}
              >
                {subtitle}
              </Text>
            ) : null}
          </Pressable>

          <View style={styles.headerActions}>
            {!isCollapsed ? headerRight : null}
            <TactilePressable
              accessibilityLabel={
                activeDetent === "expanded"
                  ? "Thu gọn khay câu chuyện"
                  : "Mở rộng khay câu chuyện"
              }
              accessibilityRole="button"
              haptic="selection"
              hitSlop={4}
              onPress={handleCycleDetent}
              style={[styles.chevronButton, { backgroundColor: palette.surfaceSubtle }]}
            >
              <AnimatedView style={{ transform: [{ rotate: chevronRotate }] }}>
                <Svg fill="none" height={16} viewBox="0 0 16 16" width={16}>
                  <Path
                    d="M3.5 10 L8 5.6 L12.5 10"
                    stroke={palette.textPrimary}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                  />
                </Svg>
              </AnimatedView>
            </TactilePressable>
          </View>
        </View>
      </View>

      {!isCollapsed ? (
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
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 18,
  },
  dragZone: {
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  pillHitTarget: {
    minHeight: 44,
    marginVertical: -15,
    alignItems: "center",
    justifyContent: "center",
  },
  handlePill: {
    width: 36,
    height: 4,
    borderRadius: RADII.full,
  },
  headerDivider: {
    height: HAIRLINE_WIDTH,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 44,
  },
  titleBlock: {
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    gap: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chevronButton: {
    width: 36,
    height: 36,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  bodyContent: {
    flex: 1,
    gap: 10,
  },
});
