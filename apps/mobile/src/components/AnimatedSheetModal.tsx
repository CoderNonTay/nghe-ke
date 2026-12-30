import { type ReactNode, useEffect, useRef } from "react";
import {
  Animated,
  Modal,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { ELEVATION, RADII, SURFACE_LAYERS } from "../theme/design-system";
import {
  getVitaStandardEasing,
  MOTION_DURATIONS,
  SPRING_CONFIGS,
  useReducedMotion,
} from "../theme/motion";

export interface AnimatedSheetModalProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly styleMode: "night" | "day";
  readonly closeAccessibilityLabel?: string;
  readonly sheetAccessibilityLabel?: string;
  readonly sheetStyle?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
}

/**
 * Khung ngăn kéo Modal chuẩn vật lý lò xo `suite.vita.day`:
 * - Màn nền mờ (`scrim`) hiện êm trong `200ms`; thân ngăn kéo bật lên bằng `SPRING_CONFIGS.vitaSmooth`
 *   (`translateY: 42 -> 0`, `scale: 0.985 -> 1`, `opacity: 0.6 -> 1`, `useNativeDriver: true`).
 * - Gắn viền ánh sáng đỉnh mỏng tinh tế và tự hạ về tức thời khi bật `useReducedMotion`.
 */
export function AnimatedSheetModal({
  visible,
  onClose,
  styleMode,
  closeAccessibilityLabel = "Đóng ngăn kéo",
  sheetAccessibilityLabel,
  sheetStyle,
  children,
}: AnimatedSheetModalProps) {
  const reduceMotion = useReducedMotion();
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const hasAnimated = typeof Animated?.Value === "function";
  const scrimOpacity = useRef(hasAnimated ? new Animated.Value(0) : null);
  const sheetY = useRef(hasAnimated ? new Animated.Value(42) : null);
  const sheetScale = useRef(hasAnimated ? new Animated.Value(0.985) : null);
  const sheetOpacity = useRef(hasAnimated ? new Animated.Value(0.6) : null);

  useEffect(() => {
    if (!visible || !hasAnimated) return;

    if (
      reduceMotion ||
      typeof Animated?.timing !== "function" ||
      typeof Animated?.spring !== "function"
    ) {
      scrimOpacity.current?.setValue(1);
      sheetY.current?.setValue(0);
      sheetScale.current?.setValue(1);
      sheetOpacity.current?.setValue(1);
      return;
    }

    scrimOpacity.current?.setValue(0);
    sheetY.current?.setValue(42);
    sheetScale.current?.setValue(0.985);
    sheetOpacity.current?.setValue(0.6);

    const anims: Animated.CompositeAnimation[] = [];
    if (scrimOpacity.current) {
      anims.push(
        Animated.timing(scrimOpacity.current, {
          toValue: 1,
          duration: MOTION_DURATIONS.sheetScrimMs,
          easing: getVitaStandardEasing(),
          useNativeDriver: true,
        }),
      );
    }
    if (sheetY.current) {
      anims.push(
        Animated.spring(sheetY.current, {
          toValue: 0,
          ...SPRING_CONFIGS.vitaSmooth,
          useNativeDriver: true,
        }),
      );
    }
    if (sheetScale.current) {
      anims.push(
        Animated.spring(sheetScale.current, {
          toValue: 1,
          ...SPRING_CONFIGS.vitaSmooth,
          useNativeDriver: true,
        }),
      );
    }
    if (sheetOpacity.current) {
      anims.push(
        Animated.timing(sheetOpacity.current, {
          toValue: 1,
          duration: MOTION_DURATIONS.fastMs,
          easing: getVitaStandardEasing(),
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
  }, [hasAnimated, reduceMotion, visible]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <Modal animationType="none" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.root}>
        <AnimatedView
          style={[
            styles.scrimLayer,
            {
              backgroundColor: layers.scrim,
              opacity: hasAnimated && !reduceMotion ? (scrimOpacity.current ?? 1) : 1,
            },
          ]}
        >
          <Pressable
            accessibilityLabel={closeAccessibilityLabel}
            accessibilityRole="button"
            onPress={onClose}
            style={styles.scrimTap}
          />
        </AnimatedView>

        <AnimatedView
          accessibilityLabel={sheetAccessibilityLabel}
          style={[
            styles.sheetBase,
            ELEVATION.sheet,
            sheetStyle,
            hasAnimated && !reduceMotion
              ? {
                  opacity: sheetOpacity.current ?? 1,
                  transform: [
                    { translateY: sheetY.current ?? 0 },
                    { scale: sheetScale.current ?? 1 },
                  ],
                }
              : null,
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.specularHairline, { backgroundColor: layers.glassHighlight }]}
          />
          {children}
        </AnimatedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
    position: "relative",
  },
  scrimLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scrimTap: {
    flex: 1,
  },
  sheetBase: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  specularHairline: {
    height: 1,
    marginHorizontal: 28,
    marginTop: 1,
    borderRadius: RADII.full,
  },
});
