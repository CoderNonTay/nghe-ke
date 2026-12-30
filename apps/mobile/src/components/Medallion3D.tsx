import { getProvinceSealMotifId, getRegionalSealEntry } from "@nghe-ke/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Circle, Path, Svg } from "react-native-svg";
import { ThreeWebViewHost } from "../three/ThreeWebViewHost";
import type { ThreeBridgeEvent } from "../three/three-bridge";
import { ELEVATION, RADII, SURFACE_LAYERS } from "../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../theme/motion";
import { THEME_TOKENS } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";
import { RegionalSealSvg } from "./RegionalSealSvg";

export type MedallionStatus = "field_stamped" | "remote_unlocked" | "unexplored";

export interface Medallion3DProps {
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly sealTitle?: string;
  readonly loreSummary?: string;
  readonly status: MedallionStatus;
  readonly storyCount?: number;
  readonly firstStampedAt?: string | null;
  readonly size?: number;
  readonly styleMode?: "night" | "day";
  readonly initialFace?: "front" | "back";
  readonly onFlipFaceChange?: (face: "front" | "back") => void;
}

export interface MedallionToneSpec {
  readonly statusLabel: string;
  readonly rimColor: string;
  readonly faceBg: string;
  readonly innerRingColor: string;
  readonly crestColor: string;
  readonly badgeBg: string;
  readonly badgeText: string;
}

/**
 * Chuẩn hóa bảng vật liệu 3 bậc cho Ấn Triện 3D (Sơn Mài / Giấy Dó + Chàm / Son Ta / Vàng Quỳ):
 * - `field_stamped`: Triện Son Ta đỏ thắm + vành đồng vàng
 * - `remote_unlocked`: Ánh Vàng Quỳ ấm áp (đọc từ xa, không cướp danh hiệu thực địa)
 * - `unexplored`: Đá sương mờ trung tính
 */
export function resolveMedallionTone(
  status: MedallionStatus,
  styleMode: "night" | "day",
): MedallionToneSpec {
  const isNight = styleMode === "night";
  const palette = isNight ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  if (status === "field_stamped") {
    return {
      statusLabel: "Thực địa 0đ (Triện Son Ta)",
      rimColor: isNight ? "#D97706" : "#9A2D22",
      faceBg: isNight ? "#271415" : "#FDF5F3",
      innerRingColor: isNight ? "rgba(245, 158, 11, 0.55)" : "rgba(154, 45, 34, 0.42)",
      crestColor: isNight ? "#F5C26B" : "#9A2D22",
      badgeBg: layers.crimsonTint,
      badgeText: isNight ? "#E69486" : "#9A2D22",
    };
  }

  if (status === "remote_unlocked") {
    return {
      statusLabel: "Đã đọc từ xa (Ánh Vàng Quỳ)",
      rimColor: palette.primaryAccessible,
      faceBg: isNight ? "#231E15" : "#FCF8EE",
      innerRingColor: isNight ? "rgba(201, 155, 86, 0.48)" : "rgba(154, 79, 18, 0.36)",
      crestColor: palette.primaryAccessible,
      badgeBg: layers.amberTint,
      badgeText: palette.primaryAccessible,
    };
  }

  return {
    statusLabel: "Chưa khai ấn · Sương mờ",
    rimColor: palette.border,
    faceBg: isNight ? "#161A22" : "#F3EFE5",
    innerRingColor: isNight ? "rgba(156, 163, 175, 0.24)" : "rgba(91, 95, 102, 0.24)",
    crestColor: palette.textMuted,
    badgeBg: palette.surface,
    badgeText: palette.textMuted,
  };
}

/**
 * Chuẩn hóa góc xoay liên tục quanh vòng `[-180..+180]` để kéo sang trái/phải từ mọi mặt
 * (kể cả `initialFace="back"` tại `180°`) luôn mượt mà không bị kẹt biên.
 */
export function wrapMedallionAngleDeg(rawDeg: number): number {
  if (!Number.isFinite(rawDeg)) return 0;
  return ((((rawDeg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Chuẩn hóa góc xoay về `[-180..+180]` và quyết định mặt dừng (`0°` mặt trước | `180°` mặt sau)
 * theo góc hiện tại và vận tốc vẩy ngang `vx`.
 */
export function snapMedallionAngle(angleDeg: number, velocityX: number): {
  readonly targetDeg: 0 | 180 | -180;
  readonly face: "front" | "back";
} {
  const safeAngle = Number.isFinite(angleDeg) ? angleDeg : 0;
  const safeVx = Number.isFinite(velocityX) ? velocityX : 0;
  const projected = safeAngle + safeVx * 65;
  const normalized = ((((projected + 180) % 360) + 360) % 360) - 180;
  if (Math.abs(normalized) >= 90) {
    return {
      targetDeg: normalized >= 0 ? 180 : -180,
      face: "back",
    };
  }
  return { targetDeg: 0, face: "front" };
}

function formatStampDateVi(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

/**
 * Ấn Triện 3D tương tác (164×164pt mặc định, cảm hứng Any Distance):
 * - Kéo / vẩy bằng `PanResponder` để xoay 360° (`rotateY -180°..+180°`, `rotateX ±18°`) có quán tính & lò xo dừng mặt.
 * - Hoán đổi mặt trước (khắc mộc bản `RegionalSealSvg`) / mặt sau (dư địa chí & dấu mộc) qua `opacity` cross-gate tại `±90°`
 *   cùng `{ perspective: 900 }` đứng đầu mảng `transform` (an toàn Android RN 0.88.1).
 * - Có nút trợ năng `"Lật mặt sau"` / `"Lật mặt trước"` và hỗ trợ `useReducedMotion()`.
 */
export function Medallion3D({
  provinceCode,
  provinceName,
  sealTitle,
  loreSummary,
  status,
  storyCount = 0,
  firstStampedAt = null,
  size = 164,
  styleMode = "night",
  initialFace = "front",
  onFlipFaceChange,
}: Medallion3DProps) {
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";
  const [face, setFace] = useState<"front" | "back">(initialFace);
  const [threeFallback, setThreeFallback] = useState(false);

  const catalogEntry = useMemo(() => getRegionalSealEntry(provinceCode), [provinceCode]);
  const resolvedTitle = sealTitle ?? catalogEntry?.sealTitle ?? `Ấn ${provinceName}`;
  const resolvedLore =
    loreSummary ??
    catalogEntry?.loreSummary ??
    `${provinceName} — miền ký ức địa chí Việt Nam.`;
  const tone = useMemo(() => resolveMedallionTone(status, styleMode), [status, styleMode]);
  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;

  const initialAngle = initialFace === "back" ? 180 : 0;
  const rotateYAnim = useRef(hasAnimated ? new Animated.Value(initialAngle) : null);
  const rotateXAnim = useRef(hasAnimated ? new Animated.Value(0) : null);
  const angleRef = useRef<number>(initialAngle);
  const startAngleRef = useRef<number>(initialAngle);

  const onFlipChangeRef = useRef(onFlipFaceChange);
  onFlipChangeRef.current = onFlipFaceChange;

  const settleToAngle = useCallback(
    (targetDeg: 0 | 180 | -180, nextFace: "front" | "back") => {
      angleRef.current = targetDeg === -180 ? 180 : targetDeg;
      setFace(nextFace);
      onFlipChangeRef.current?.(nextFace);

      if (!hasAnimated || !rotateYAnim.current || !rotateXAnim.current) return;
      if (reduceMotion) {
        rotateYAnim.current.setValue(angleRef.current);
        rotateXAnim.current.setValue(0);
        return;
      }

      Animated.parallel([
        Animated.spring(rotateYAnim.current, {
          toValue: targetDeg,
          ...SPRING_CONFIGS.medallion,
          useNativeDriver: true,
        }),
        Animated.spring(rotateXAnim.current, {
          toValue: 0,
          ...SPRING_CONFIGS.medallion,
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (targetDeg === -180 && rotateYAnim.current) {
          rotateYAnim.current.setValue(180);
        }
      });
    },
    [hasAnimated, reduceMotion],
  );

  useEffect(() => {
    if (!provinceCode) return;
    const nextAngle = initialFace === "back" ? 180 : 0;
    settleToAngle(nextAngle, initialFace);
  }, [initialFace, provinceCode, settleToAngle]);

  const panResponder = useMemo(() => {
    if (typeof PanResponder?.create !== "function") {
      return { panHandlers: {} };
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !reduceMotion,
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        !reduceMotion && (Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3),
      onPanResponderGrant: () => {
        startAngleRef.current = angleRef.current;
      },
      onPanResponderMove: (_evt, gesture) => {
        if (reduceMotion || !hasAnimated || !rotateYAnim.current || !rotateXAnim.current) return;
        const rawY = startAngleRef.current + (gesture.dx / Math.max(96, size)) * 180;
        const wrappedY = wrapMedallionAngleDeg(rawY);
        const clampedX = Math.max(-18, Math.min(18, (-gesture.dy / Math.max(96, size)) * 28));
        angleRef.current = wrappedY;
        rotateYAnim.current.setValue(wrappedY);
        rotateXAnim.current.setValue(clampedX);
      },
      onPanResponderRelease: (_evt, gesture) => {
        const snapped = snapMedallionAngle(angleRef.current, gesture.vx);
        settleToAngle(snapped.targetDeg, snapped.face);
      },
      onPanResponderTerminate: () => {
        const snapped = snapMedallionAngle(angleRef.current, 0);
        settleToAngle(snapped.targetDeg, snapped.face);
      },
    });
  }, [hasAnimated, reduceMotion, settleToAngle, size]);

  const handleToggleFlip = useCallback(() => {
    const nextFace = face === "front" ? "back" : "front";
    settleToAngle(nextFace === "back" ? 180 : 0, nextFace);
  }, [face, settleToAngle]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  const frontRotateY =
    !reduceMotion && rotateYAnim.current
      ? rotateYAnim.current.interpolate({
          inputRange: [-180, 0, 180],
          outputRange: ["-180deg", "0deg", "180deg"],
        })
      : face === "back"
        ? "180deg"
        : "0deg";

  const backRotateY =
    !reduceMotion && rotateYAnim.current
      ? rotateYAnim.current.interpolate({
          inputRange: [-180, 0, 180],
          outputRange: ["0deg", "180deg", "360deg"],
        })
      : face === "back"
        ? "0deg"
        : "180deg";

  const tiltX =
    !reduceMotion && rotateXAnim.current
      ? rotateXAnim.current.interpolate({
          inputRange: [-18, 18],
          outputRange: ["-18deg", "18deg"],
        })
      : "0deg";

  const frontOpacity =
    !reduceMotion && rotateYAnim.current
      ? rotateYAnim.current.interpolate({
          inputRange: [-180, -91, -90, -89, 0, 89, 90, 91, 180],
          outputRange: [0, 0, 0, 1, 1, 1, 0, 0, 0],
        })
      : face === "front"
        ? 1
        : 0;

  const backOpacity =
    !reduceMotion && rotateYAnim.current
      ? rotateYAnim.current.interpolate({
          inputRange: [-180, -91, -90, -89, 0, 89, 90, 91, 180],
          outputRange: [1, 1, 0, 0, 0, 0, 0, 1, 1],
        })
      : face === "back"
        ? 1
        : 0;

  const sheenTranslateX =
    !reduceMotion && rotateYAnim.current
      ? rotateYAnim.current.interpolate({
          inputRange: [-180, 0, 180],
          outputRange: [-size * 0.45, 0, size * 0.45],
        })
      : 0;

  const radius = size / 2;
  const motifSize = Math.round(size * 0.42);
  const stampDateLabel = formatStampDateVi(firstStampedAt);

  const isVitestEnv = typeof process !== "undefined" && Boolean(process.env?.VITEST);
  const useThree = !reduceMotion && !threeFallback && !isVitestEnv && Platform?.OS !== "web";

  const medallionPayload = useMemo<Record<string, unknown>>(
    () => ({
      provinceCode,
      provinceName,
      sealTitle: resolvedTitle,
      loreSummary: resolvedLore,
      regionLabel: catalogEntry?.regionLabel ?? "Việt Nam",
      status,
      statusLabel: tone.statusLabel,
      styleMode,
      face,
      motif: getProvinceSealMotifId(provinceCode),
      reduceMotion,
    }),
    [
      catalogEntry?.regionLabel,
      face,
      provinceCode,
      provinceName,
      reduceMotion,
      resolvedLore,
      resolvedTitle,
      status,
      styleMode,
      tone.statusLabel,
    ],
  );

  const handleThreeEvent = useCallback((event: ThreeBridgeEvent) => {
    if (event.type === "MEDALLION_FLIP") {
      const nextFace = (event.data as { face?: "front" | "back" } | undefined)?.face;
      if (nextFace === "front" || nextFace === "back") {
        setFace(nextFace);
        onFlipChangeRef.current?.(nextFace);
      }
    }
  }, []);

  return (
    <View style={styles.root}>
      {useThree ? (
        <View
          accessibilityHint="Kéo ngang để xoay 360 độ hoặc chạm nút lật bên dưới"
          accessibilityLabel={`Ấn triện 3D ${provinceName}, ${tone.statusLabel}`}
          style={[styles.stage, { width: size, height: size }]}
        >
          <ThreeWebViewHost
            interactive
            onBridgeEvent={handleThreeEvent}
            onFallbackNeeded={() => setThreeFallback(true)}
            payload={medallionPayload}
            sceneKind="medallion"
            style={{ width: size, height: size }}
            transparent
          />
        </View>
      ) : (
      <View
        {...panResponder.panHandlers}
        accessibilityHint="Kéo ngang để xoay 360 độ hoặc chạm nút lật bên dưới"
        accessibilityLabel={`Ấn triện 3D ${provinceName}, ${tone.statusLabel}`}
        style={[styles.stage, { width: size, height: size }]}
      >
        {/* Mặt trước: Mộc bản khắc chìm & danh hiệu tỉnh/thành */}
        <AnimatedView
          pointerEvents={face === "front" ? "auto" : "none"}
          style={[
            styles.coinFace,
            ELEVATION.floating,
            {
              width: size,
              height: size,
              borderRadius: radius,
              backgroundColor: tone.faceBg,
              borderColor: tone.rimColor,
              opacity: frontOpacity,
              transform: [{ perspective: 900 }, { rotateX: tiltX }, { rotateY: frontRotateY }],
            },
          ]}
        >
          <View style={styles.bevelRingSvg} pointerEvents="none">
            <Svg fill="none" height={size - 12} viewBox="0 0 152 152" width={size - 12}>
              <Circle
                cx="76"
                cy="76"
                r="71"
                stroke={tone.innerRingColor}
                strokeWidth={1.3}
              />
              <Circle
                cx="76"
                cy="76"
                r="63"
                stroke={tone.innerRingColor}
                strokeDasharray="3 4"
                strokeWidth={1}
              />
              <Path
                d="M76 5 L78.5 10 L76 15 L73.5 10 Z M76 137 L78.5 142 L76 147 L73.5 142 Z"
                fill={tone.innerRingColor}
              />
            </Svg>
          </View>

          {!reduceMotion ? (
            <AnimatedView
              pointerEvents="none"
              style={[
                styles.sheenBeam,
                {
                  transform: [{ translateX: sheenTranslateX }, { rotateZ: "-22deg" }],
                },
              ]}
            />
          ) : null}

          <View style={styles.frontContent}>
            <Text style={[TYPOGRAPHY.caption, styles.tabularNums, { color: tone.crestColor }]}>
              MÃ {provinceCode}
            </Text>
            <RegionalSealSvg color={tone.crestColor} provinceCode={provinceCode} size={motifSize} />
            <Text
              numberOfLines={1}
              style={[TYPOGRAPHY.label, styles.frontTitle, { color: palette.textPrimary }]}
            >
              {provinceName}
            </Text>
            <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: tone.crestColor }]}>
              {resolvedTitle}
            </Text>
          </View>
        </AnimatedView>

        {/* Mặt sau: Dư địa chí & hồ sơ dấu mộc */}
        <AnimatedView
          pointerEvents={face === "back" ? "auto" : "none"}
          style={[
            styles.coinFace,
            ELEVATION.floating,
            {
              width: size,
              height: size,
              borderRadius: radius,
              backgroundColor: tone.faceBg,
              borderColor: tone.rimColor,
              opacity: backOpacity,
              transform: [{ perspective: 900 }, { rotateX: tiltX }, { rotateY: backRotateY }],
            },
          ]}
        >
          <View style={[styles.backInnerRing, { borderColor: tone.innerRingColor }]}>
            <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: tone.crestColor }]}>
              {catalogEntry?.regionLabel ?? "Việt Nam"}
            </Text>
            <Text
              numberOfLines={4}
              style={[TYPOGRAPHY.caption, styles.loreText, { color: palette.textPrimary }]}
            >
              {resolvedLore}
            </Text>
            <View style={[styles.statusPill, { backgroundColor: tone.badgeBg, borderColor: tone.rimColor }]}>
              <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: tone.badgeText }]}>
                {status === "field_stamped" && storyCount > 0
                  ? `${storyCount} thực địa${stampDateLabel ? ` · ${stampDateLabel}` : ""}`
                  : tone.statusLabel}
              </Text>
            </View>
          </View>
        </AnimatedView>
      </View>
      )}

      <View style={styles.controlsRow}>
        <View style={[styles.statusChip, { backgroundColor: tone.badgeBg, borderColor: tone.rimColor }]}>
          <Text style={[TYPOGRAPHY.caption, { color: tone.badgeText }]}>{tone.statusLabel}</Text>
        </View>

        <Pressable
          accessibilityLabel={face === "front" ? "Lật mặt sau" : "Lật mặt trước"}
          accessibilityRole="button"
          onPress={handleToggleFlip}
          style={({ pressed }) => [
            styles.flipButton,
            {
              backgroundColor: palette.surface,
              borderColor: tone.rimColor,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
            {face === "front" ? "Lật mặt sau" : "Lật mặt trước"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: "center",
    gap: 12,
  },
  stage: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  coinFace: {
    position: "absolute",
    top: 0,
    left: 0,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    padding: 10,
  },
  bevelRingSvg: {
    position: "absolute",
    top: 6,
    left: 6,
    right: 6,
    bottom: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  sheenBeam: {
    position: "absolute",
    top: -24,
    bottom: -24,
    width: 34,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  frontContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 10,
  },
  frontTitle: {
    textAlign: "center",
  },
  backInnerRing: {
    flex: 1,
    width: "100%",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  loreText: {
    textAlign: "center",
  },
  statusPill: {
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: "96%",
  },
  controlsRow: {
    alignItems: "center",
    gap: 8,
  },
  statusChip: {
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  flipButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
