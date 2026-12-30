import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Circle, Defs, G, Path, RadialGradient, Stop, Svg } from "react-native-svg";
import type { ReaderThemeSpec } from "../features/story/useReaderPrefs";
import { ThreeWebViewHost } from "../three/ThreeWebViewHost";
import { SURFACE_LAYERS } from "../theme/design-system";
import {
  HOLD_REWIND_DURATION_MS,
  HOLD_TO_UNLOCK_DURATION_MS,
  SPRING_CONFIGS,
  triggerGentleTactilePulse,
  useReducedMotion,
} from "../theme/motion";
import { TYPOGRAPHY } from "../theme/typography";

export type WaxSealTone = "crimson" | "amber" | "jade";
export type WaxSealPhase = "idle" | "holding" | "committed";

export interface WaxSealHoldButtonProps {
  readonly label: string;
  readonly holdingLabel?: string;
  readonly doneLabel?: string;
  readonly sublabel?: string;
  readonly tone: WaxSealTone;
  readonly disabled?: boolean;
  readonly isBusy?: boolean;
  readonly themeSpec: ReaderThemeSpec;
  readonly onCommit: () => void | Promise<void>;
  readonly accessibilityHint?: string;
}

export function computeDualRingAngles(progress: number): {
  readonly rightDeg: number;
  readonly leftDeg: number;
} {
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const rightProgress = Math.min(1, clamped * 2);
  const leftProgress = Math.max(0, (clamped - 0.5) * 2);
  return {
    rightDeg: -135 + rightProgress * 180,
    leftDeg: -135 + leftProgress * 180,
  };
}

export function resolveWaxSealLabel(params: {
  readonly phase: WaxSealPhase;
  readonly label: string;
  readonly holdingLabel: string;
  readonly doneLabel: string;
  readonly reduceMotion: boolean;
}): string {
  if (params.phase === "committed") return params.doneLabel;
  if (params.phase === "holding") return params.holdingLabel;
  if (params.reduceMotion) return `Chạm để khai ấn · ${params.label}`;
  return params.label;
}

export interface WaxSealHoldControllerOptions {
  readonly durationMs?: number;
  readonly resetDelayMs?: number;
  readonly onPhaseChange: (phase: WaxSealPhase) => void;
  readonly onProgressChange: (fraction: number) => void;
  readonly onStartVisualHold?: () => void;
  readonly onCancelVisualHold?: () => void;
  readonly onCommitVisualBurst?: () => void;
  readonly onResetVisual?: () => void;
  readonly onCommit: () => void | Promise<void>;
}

export interface WaxSealHoldController {
  startHold: (flags: {
    readonly reduceMotion: boolean;
    readonly disabled: boolean;
    readonly isBusy: boolean;
  }) => void;
  cancelHold: (flags: { readonly reduceMotion: boolean }) => void;
  tapQuickConfirm: (flags: { readonly disabled: boolean; readonly isBusy: boolean }) => void;
  dispose: () => void;
}

/**
 * Bộ điều khiển trạng thái thuần + bộ đếm thời gian cho nghi lễ Khai Ấn (950ms giữ / hủy sớm / 1-chạm giảm chuyển động).
 * Dọn sạch toàn bộ timer (kể cả timer đặt lại sau 650ms) khi unmount qua `dispose()`.
 */
export function createWaxSealHoldController(
  options: WaxSealHoldControllerOptions,
): WaxSealHoldController {
  const durationMs = options.durationMs ?? HOLD_TO_UNLOCK_DURATION_MS;
  const resetDelayMs = options.resetDelayMs ?? 650;

  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let tickInterval: ReturnType<typeof setInterval> | null = null;
  let resetTimer: ReturnType<typeof setTimeout> | null = null;
  let holdStartMs: number | null = null;
  let committed = false;
  let disposed = false;

  const clearHoldTimers = () => {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (tickInterval !== null) {
      clearInterval(tickInterval);
      tickInterval = null;
    }
  };

  const clearResetTimer = () => {
    if (resetTimer !== null) {
      clearTimeout(resetTimer);
      resetTimer = null;
    }
  };

  const executeCommit = () => {
    if (disposed || committed) return;
    committed = true;
    clearHoldTimers();
    clearResetTimer();
    options.onPhaseChange("committed");
    options.onProgressChange(1);
    options.onCommitVisualBurst?.();

    void Promise.resolve(options.onCommit()).finally(() => {
      if (disposed) return;
      clearResetTimer();
      resetTimer = setTimeout(() => {
        resetTimer = null;
        if (disposed) return;
        committed = false;
        options.onPhaseChange("idle");
        options.onProgressChange(0);
        options.onResetVisual?.();
      }, resetDelayMs);
    });
  };

  return {
    startHold({ reduceMotion, disabled, isBusy }) {
      if (disposed || disabled || isBusy || committed || reduceMotion) return;
      clearHoldTimers();
      holdStartMs = Date.now();
      options.onPhaseChange("holding");
      options.onStartVisualHold?.();

      tickInterval = setInterval(() => {
        if (holdStartMs === null || disposed) return;
        const elapsed = Date.now() - holdStartMs;
        options.onProgressChange(Math.min(0.98, elapsed / durationMs));
      }, 60);

      holdTimer = setTimeout(() => {
        executeCommit();
      }, durationMs);
    },

    cancelHold({ reduceMotion }) {
      if (disposed || committed || reduceMotion) return;
      clearHoldTimers();
      holdStartMs = null;
      options.onPhaseChange("idle");
      options.onProgressChange(0);
      options.onCancelVisualHold?.();
    },

    tapQuickConfirm({ disabled, isBusy }) {
      if (disposed || disabled || isBusy || committed) return;
      executeCommit();
    },

    dispose() {
      disposed = true;
      clearHoldTimers();
      clearResetTimer();
    },
  };
}

const SEAL_DIAMETER = 76;
const RING_DIAMETER = 90;
const HALF_RING = RING_DIAMETER / 2;

/**
 * Nghi lễ Khai Ấn (Hold-to-Break Wax Seal, open-ui 1590015945 & 1380146659):
 * - Nhấn giữ 950ms để nạp vòng đồng kép quanh ấn triện sáp son/hổ phách/ngọc sơn mài.
 * - Thả tay sớm trước ngưỡng sẽ thu hồi mượt trong 220ms và không kích hoạt mở khóa.
 * - Khi đạt 950ms: bùng quầng tàn lửa nhẹ và gọi `onCommit()`.
 * - Khi bật Giảm chuyển động (`useReducedMotion`) hoặc qua nút phụ trợ năng: hỗ trợ chạm 1 lần.
 */
export function WaxSealHoldButton({
  label,
  holdingLabel = "Đang phá triện...",
  doneLabel = "Đã khai ấn",
  sublabel,
  tone,
  disabled = false,
  isBusy = false,
  themeSpec,
  onCommit,
  accessibilityHint = "Nhấn giữ trong gần một giây để phá triện niêm phong",
}: WaxSealHoldButtonProps) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<WaxSealPhase>("idle");
  const [holdFraction, setHoldFraction] = useState(0);
  const [threeFallback, setThreeFallback] = useState(false);

  const hasAnimated = typeof Animated?.Value === "function";
  const progressAnim = useRef(hasAnimated ? new Animated.Value(0) : null);
  const scaleAnim = useRef(hasAnimated ? new Animated.Value(1) : null);
  const tiltAnim = useRef(hasAnimated ? new Animated.Value(0) : null);
  const burstAnim = useRef(hasAnimated ? new Animated.Value(0) : null);

  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  const layers = themeSpec.isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const palette = useMemo(() => {
    if (tone === "jade") {
      return {
        sealBg: "#2A5C55",
        sealRing: themeSpec.isDark ? "#8CBAB2" : "#4B7F78",
        glowBg: layers.jadeTint,
        borderColor: layers.jadeBorder,
        textOnSeal: "#F7F3E8",
      };
    }
    if (tone === "amber") {
      return {
        sealBg: themeSpec.accent,
        sealRing: themeSpec.isDark ? "#C98A3A" : "#9E3B28",
        glowBg: layers.amberTint,
        borderColor: layers.amberBorder,
        textOnSeal: themeSpec.isDark ? themeSpec.background : "#FDFBF7",
      };
    }
    return {
      sealBg: "#9E3B28",
      sealRing: themeSpec.isDark ? "#C98A3A" : "#9E3B28",
      glowBg: layers.crimsonTint,
      borderColor: layers.crimsonBorder,
      textOnSeal: "#F6F1E7",
    };
  }, [layers, themeSpec, tone]);

  const controller = useMemo(
    () =>
      createWaxSealHoldController({
        onPhaseChange: setPhase,
        onProgressChange: setHoldFraction,
        onStartVisualHold: () => {
          if (hasAnimated && progressAnim.current && scaleAnim.current) {
            progressAnim.current.setValue(0);
            Animated.timing(progressAnim.current, {
              toValue: 1,
              duration: HOLD_TO_UNLOCK_DURATION_MS,
              useNativeDriver: true,
            }).start();
            Animated.spring(scaleAnim.current, {
              toValue: 0.93,
              ...SPRING_CONFIGS.sealPress,
              useNativeDriver: true,
            }).start();
            if (tiltAnim.current) {
              Animated.spring(tiltAnim.current, {
                toValue: 8,
                ...SPRING_CONFIGS.sealPress,
                useNativeDriver: true,
              }).start();
            }
          }
        },
        onCancelVisualHold: () => {
          if (hasAnimated && progressAnim.current && scaleAnim.current) {
            Animated.timing(progressAnim.current, {
              toValue: 0,
              duration: HOLD_REWIND_DURATION_MS,
              useNativeDriver: true,
            }).start();
            Animated.spring(scaleAnim.current, {
              toValue: 1,
              ...SPRING_CONFIGS.sealPress,
              useNativeDriver: true,
            }).start();
            if (tiltAnim.current) {
              Animated.spring(tiltAnim.current, {
                toValue: 0,
                ...SPRING_CONFIGS.sealPress,
                useNativeDriver: true,
              }).start();
            }
          }
        },
        onCommitVisualBurst: () => {
          triggerGentleTactilePulse(reduceMotionRef.current);
          if (hasAnimated && burstAnim.current && scaleAnim.current && !reduceMotionRef.current) {
            burstAnim.current.setValue(0.05);
            const seq: Animated.CompositeAnimation[] = [
              Animated.spring(scaleAnim.current, {
                toValue: 1.05,
                ...SPRING_CONFIGS.sealPress,
                useNativeDriver: true,
              }),
              Animated.timing(burstAnim.current, {
                toValue: 1,
                duration: 420,
                useNativeDriver: true,
              }),
            ];
            if (tiltAnim.current) {
              seq.push(
                Animated.spring(tiltAnim.current, {
                  toValue: 0,
                  ...SPRING_CONFIGS.sealPress,
                  useNativeDriver: true,
                }),
              );
            }
            Animated.parallel(seq).start(() => {
              if (scaleAnim.current) {
                Animated.spring(scaleAnim.current, {
                  toValue: 1,
                  ...SPRING_CONFIGS.sealPress,
                  useNativeDriver: true,
                }).start();
              }
            });
          }
        },
        onResetVisual: () => {
          progressAnim.current?.setValue(0);
          burstAnim.current?.setValue(0);
          tiltAnim.current?.setValue(0);
        },
        onCommit: () => onCommitRef.current(),
      }),
    [hasAnimated],
  );

  useEffect(() => {
    return () => {
      controller.dispose();
    };
  }, [controller]);

  const handlePressIn = useCallback(() => {
    controller.startHold({ reduceMotion, disabled, isBusy });
  }, [controller, disabled, isBusy, reduceMotion]);

  const handlePressOut = useCallback(() => {
    controller.cancelHold({ reduceMotion });
  }, [controller, reduceMotion]);

  const handleDirectPress = useCallback(() => {
    if (reduceMotion) {
      controller.tapQuickConfirm({ disabled, isBusy });
    }
  }, [controller, disabled, isBusy, reduceMotion]);

  const handleQuickConfirm = useCallback(() => {
    controller.tapQuickConfirm({ disabled, isBusy });
  }, [controller, disabled, isBusy]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  const rightRotate = progressAnim.current
    ? progressAnim.current.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: ["-135deg", "45deg", "45deg"],
      })
    : `${computeDualRingAngles(holdFraction).rightDeg}deg`;

  const leftRotate = progressAnim.current
    ? progressAnim.current.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: ["-135deg", "-135deg", "45deg"],
      })
    : `${computeDualRingAngles(holdFraction).leftDeg}deg`;

  const burstScale = burstAnim.current
    ? burstAnim.current.interpolate({
        inputRange: [0, 1],
        outputRange: [0.85, 1.55],
      })
    : 1;

  const burstOpacity = burstAnim.current
    ? burstAnim.current.interpolate({
        inputRange: [0, 0.25, 1],
        outputRange: [0, 0.78, 0],
      })
    : 0;

  const pressTiltDeg = tiltAnim.current
    ? tiltAnim.current.interpolate({
        inputRange: [0, 12],
        outputRange: ["0deg", "12deg"],
      })
    : "0deg";

  const shardTranslatePos = burstAnim.current
    ? burstAnim.current.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 34],
      })
    : 0;

  const shardTranslateNeg = burstAnim.current
    ? burstAnim.current.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -34],
      })
    : 0;

  const shardRotate = burstAnim.current
    ? burstAnim.current.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "64deg"],
      })
    : "0deg";

  const shardOpacity = burstAnim.current
    ? burstAnim.current.interpolate({
        inputRange: [0, 0.15, 0.7, 1],
        outputRange: [0, 0.95, 0.65, 0],
      })
    : 0;

  const displayLabel = resolveWaxSealLabel({
    phase,
    label,
    holdingLabel,
    doneLabel,
    reduceMotion,
  });

  const pctDisplay = Math.round(holdFraction * 100);
  const isVitestEnv = typeof process !== "undefined" && Boolean(process.env?.VITEST);
  const showActiveThreeWaxSeal =
    (phase === "holding" || phase === "committed") &&
    !reduceMotion &&
    !threeFallback &&
    !isVitestEnv &&
    Platform?.OS !== "web";

  const waxSealPayload = useMemo<Record<string, unknown>>(
    () => ({
      phase,
      tone,
      holdFraction,
    }),
    [holdFraction, phase, tone],
  );

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityHint={accessibilityHint}
        accessibilityLabel={displayLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled || isBusy, busy: isBusy }}
        disabled={disabled || isBusy}
        onPress={handleDirectPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.ritualCard,
          {
            backgroundColor: phase === "holding" ? palette.glowBg : "transparent",
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <View style={styles.sealStage}>
          {/* Ánh đèn lồng cực mờ tỏa tròn phía sau con dấu sáp đỏ */}
          <View pointerEvents="none" style={styles.lanternGlowWrap}>
            <Svg height={118} viewBox="0 0 118 118" width={118}>
              <Defs>
                <RadialGradient cx="50%" cy="50%" id={`nk-seal-glow-${tone}`} r="50%">
                  <Stop
                    offset="0%"
                    stopColor={themeSpec.isDark ? "#C98A3A" : "#9E3B28"}
                    stopOpacity={themeSpec.isDark ? 0.24 : 0.22}
                  />
                  <Stop
                    offset="46%"
                    stopColor="#C98A3A"
                    stopOpacity={themeSpec.isDark ? 0.12 : 0.14}
                  />
                  <Stop offset="100%" stopColor="#C98A3A" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx="59" cy="59" fill={`url(#nk-seal-glow-${tone})`} r="58" />
            </Svg>
          </View>

          {/* Quầng nổ tàn lửa khi hoàn tất phá triện */}
          <AnimatedView
            pointerEvents="none"
            style={[
              styles.burstRing,
              {
                borderColor: palette.sealRing,
                opacity: burstOpacity,
                transform: [{ scale: burstScale }],
              },
            ]}
          />

          {/* Vòng nền mờ của tiến trình */}
          <View
            pointerEvents="none"
            style={[styles.ringTrack, { borderColor: layers.hairline }]}
          />

          {/* Bán nguyệt phải (0 -> 50%) */}
          <View pointerEvents="none" style={styles.rightClip}>
            <AnimatedView
              style={[
                styles.halfCircleRight,
                {
                  borderTopColor: palette.sealRing,
                  borderRightColor: palette.sealRing,
                  transform: [{ rotate: rightRotate }],
                },
              ]}
            />
          </View>

          {/* Bán nguyệt trái (50 -> 100%) */}
          <View pointerEvents="none" style={styles.leftClip}>
            <AnimatedView
              style={[
                styles.halfCircleLeft,
                {
                  borderBottomColor: palette.sealRing,
                  borderLeftColor: palette.sealRing,
                  transform: [{ rotate: leftRotate }],
                },
              ]}
            />
          </View>

          {/* 4 mảnh sáp vỡ 3D tỏa tròn khi khai ấn */}
          {!reduceMotion
            ? (
                [
                  { key: "nw", tx: shardTranslateNeg, ty: shardTranslateNeg },
                  { key: "ne", tx: shardTranslatePos, ty: shardTranslateNeg },
                  { key: "sw", tx: shardTranslateNeg, ty: shardTranslatePos },
                  { key: "se", tx: shardTranslatePos, ty: shardTranslatePos },
                ] as const
              ).map((shard) => (
                <AnimatedView
                  key={shard.key}
                  pointerEvents="none"
                  style={[
                    styles.waxShard,
                    {
                      backgroundColor: palette.sealBg,
                      borderColor: palette.sealRing,
                      opacity: shardOpacity,
                      transform: [
                        { perspective: 500 },
                        { translateX: shard.tx },
                        { translateY: shard.ty },
                        { rotateX: shardRotate },
                        { rotateZ: shardRotate },
                      ],
                    },
                  ]}
                />
              ))
            : null}

          {/* Lớp Three.js WaxSeal3D (interactive={false}) chỉ nạp khi nhấn giữ / khai ấn */}
          {showActiveThreeWaxSeal ? (
            <View pointerEvents="none" style={styles.threeWaxOverlay}>
              <ThreeWebViewHost
                interactive={false}
                onFallbackNeeded={() => setThreeFallback(true)}
                payload={waxSealPayload}
                sceneKind="wax-seal"
                style={styles.threeWaxHost}
                transparent
              />
            </View>
          ) : null}

          {/* Con dấu sáp khắc viền kép & nghiêng 3D khi nhấn giữ */}
          <AnimatedView
            style={[
              styles.sealButton,
              {
                backgroundColor: palette.sealBg,
                borderColor: palette.sealRing,
                transform: [
                  { perspective: 700 },
                  { rotateX: pressTiltDeg },
                  { scale: scaleAnim.current ?? 1 },
                ],
              },
            ]}
          >
            <View style={[styles.sealInnerRim, { borderColor: "rgba(247, 243, 232, 0.48)" }]}>
              <Svg fill="none" height={24} viewBox="0 0 24 24" width={24}>
                {phase === "committed" ? (
                  <Path
                    d="M5.5 12.5L10 17L18.5 7.5"
                    stroke={palette.textOnSeal}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.1}
                  />
                ) : (
                  <G
                    stroke={palette.textOnSeal}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.35}
                  >
                    <Circle cx="12" cy="12" r="8.5" strokeDasharray="2.4 2.2" />
                    <Path d="M12 6.2V17.8M7.5 10.5H16.5M8.8 14.5H15.2" />
                    <Circle cx="12" cy="12" fill={palette.textOnSeal} r="1.4" stroke="none" />
                  </G>
                )}
              </Svg>
              <Text style={[TYPOGRAPHY.caption, styles.sealPctText, { color: palette.textOnSeal }]}>
                {phase === "holding" ? `${pctDisplay}%` : phase === "committed" ? "Xong" : "Giữ"}
              </Text>
            </View>
          </AnimatedView>
        </View>

        <View style={styles.copyCol}>
          <Text style={[TYPOGRAPHY.button, { color: themeSpec.textPrimary }]}>{displayLabel}</Text>
          {sublabel ? (
            <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>{sublabel}</Text>
          ) : null}
          <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
            {reduceMotion
              ? "Chạm 1 lần để mở"
              : phase === "holding"
                ? "Giữ nguyên tay..."
                : "Nhấn giữ gần 1 giây để mở"}
          </Text>
        </View>
      </Pressable>

      {/* Lối vào trợ năng 1 chạm cho bàn phím / Screen Reader */}
      {!reduceMotion ? (
        <Pressable
          accessibilityLabel={`Chạm nhanh: ${label}`}
          accessibilityRole="button"
          accessibilityState={{ disabled: disabled || isBusy }}
          disabled={disabled || isBusy}
          onPress={handleQuickConfirm}
          style={styles.accessibleQuickLink}
        >
          <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
            Chạm 1 lần nếu hạn chế chuyển động
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  ritualCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 0,
    paddingVertical: 10,
    minHeight: 92,
    borderRadius: 12,
  },
  sealStage: {
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  lanternGlowWrap: {
    position: "absolute",
    width: 118,
    height: 118,
    alignItems: "center",
    justifyContent: "center",
  },
  threeWaxOverlay: {
    position: "absolute",
    top: -12,
    right: -12,
    bottom: -12,
    left: -12,
    zIndex: 6,
  },
  threeWaxHost: {
    flex: 1,
  },
  burstRing: {
    position: "absolute",
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    borderRadius: HALF_RING,
    borderWidth: 2,
  },
  ringTrack: {
    position: "absolute",
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    borderRadius: HALF_RING,
    borderWidth: 3,
  },
  rightClip: {
    position: "absolute",
    right: 0,
    top: 0,
    width: HALF_RING,
    height: RING_DIAMETER,
    overflow: "hidden",
  },
  halfCircleRight: {
    position: "absolute",
    left: -HALF_RING,
    top: 0,
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    borderRadius: HALF_RING,
    borderWidth: 3.5,
    borderColor: "transparent",
  },
  leftClip: {
    position: "absolute",
    left: 0,
    top: 0,
    width: HALF_RING,
    height: RING_DIAMETER,
    overflow: "hidden",
  },
  halfCircleLeft: {
    position: "absolute",
    left: 0,
    top: 0,
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    borderRadius: HALF_RING,
    borderWidth: 3.5,
    borderColor: "transparent",
  },
  sealButton: {
    width: SEAL_DIAMETER,
    height: SEAL_DIAMETER,
    borderRadius: SEAL_DIAMETER / 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    padding: 5,
  },
  sealInnerRim: {
    flex: 1,
    width: "100%",
    borderRadius: SEAL_DIAMETER / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  waxShard: {
    position: "absolute",
    width: 12,
    height: 10,
    borderRadius: 3,
    borderWidth: 1,
  },
  sealPctText: {
    fontVariant: ["tabular-nums"],
    marginTop: -2,
  },
  copyCol: {
    flex: 1,
    gap: 3,
  },
  accessibleQuickLink: {
    alignSelf: "flex-start",
    minHeight: 36,
    paddingVertical: 4,
    justifyContent: "center",
  },
});
