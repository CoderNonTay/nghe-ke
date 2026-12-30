import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { analyticsQueue } from "../../lib/analytics-queue";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { RADII } from "../../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../../theme/motion";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";
import { requireAuth } from "../auth/requireAuth";

export type ReactionType = "CAPTIVATING" | "NOSTALGIC" | "CHILLING";

export interface ReactionOption {
  readonly type: ReactionType;
  readonly icon: string;
  readonly label: string;
}

/** Ba biểu cảm chuẩn của Nghe Kể theo docs/07 mục 3.3 & bảng `story_reactions`. */
export const REACTION_OPTIONS: readonly ReactionOption[] = [
  { type: "CAPTIVATING", icon: "flame", label: "Cuốn hút" },
  { type: "NOSTALGIC", icon: "lantern", label: "Hoài niệm" },
  { type: "CHILLING", icon: "candle", label: "Nổi da gà" },
] as const;

export interface OptimisticReactionTransition {
  readonly nextReaction: ReactionType | null;
  readonly nextCount: number;
  readonly method: "PUT" | "DELETE";
}

/**
 * Tính trạng thái lạc quan khi người dùng bấm một biểu cảm (docs/15 S5-02):
 * - Bấm lại biểu cảm đang chọn → gỡ biểu cảm (`DELETE`), giảm 1.
 * - Chưa chọn gì → thêm mới (`PUT`), tăng 1.
 * - Đổi sang biểu cảm khác → giữ nguyên tổng số đếm (`PUT`).
 */
export function computeOptimisticReaction(
  currentReaction: ReactionType | null,
  currentCount: number,
  selectedType: ReactionType,
): OptimisticReactionTransition {
  const safeCount = Math.max(0, Math.trunc(currentCount));
  if (currentReaction === selectedType) {
    return {
      nextReaction: null,
      nextCount: Math.max(0, safeCount - 1),
      method: "DELETE",
    };
  }
  if (currentReaction === null) {
    return {
      nextReaction: selectedType,
      nextCount: safeCount + 1,
      method: "PUT",
    };
  }
  return {
    nextReaction: selectedType,
    nextCount: safeCount,
    method: "PUT",
  };
}

function ReactionLacquerGlyph({
  type,
  color,
  filled,
}: {
  readonly type: ReactionType;
  readonly color: string;
  readonly filled: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";
  const popScale = useRef(hasAnimated ? new Animated.Value(1) : null);
  const prevFilledRef = useRef(filled);

  useEffect(() => {
    const becameFilled = filled && !prevFilledRef.current;
    prevFilledRef.current = filled;
    if (
      becameFilled &&
      hasAnimated &&
      popScale.current &&
      !reduceMotion &&
      typeof Animated?.spring === "function"
    ) {
      popScale.current.setValue(0.72);
      Animated.spring(popScale.current, {
        toValue: 1,
        ...SPRING_CONFIGS.vitaBouncy,
        useNativeDriver: true,
      }).start();
    }
  }, [filled, hasAnimated, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const popStyle =
    hasAnimated && !reduceMotion && popScale.current
      ? { transform: [{ scale: popScale.current }] }
      : null;

  if (type === "CAPTIVATING") {
    return (
      <AnimatedView style={[glyphStyles.box, popStyle]}>
        <View
          style={[
            glyphStyles.flameDiamond,
            {
              borderColor: color,
              backgroundColor: filled ? color : "transparent",
            },
          ]}
        />
      </AnimatedView>
    );
  }
  if (type === "NOSTALGIC") {
    return (
      <AnimatedView style={[glyphStyles.box, popStyle]}>
        <View style={[glyphStyles.lanternCap, { backgroundColor: color }]} />
        <View
          style={[
            glyphStyles.lanternBody,
            {
              borderColor: color,
              backgroundColor: filled ? color : "transparent",
            },
          ]}
        />
      </AnimatedView>
    );
  }
  return (
    <AnimatedView style={[glyphStyles.box, popStyle]}>
      <View
        style={[
          glyphStyles.candleTip,
          {
            borderColor: color,
            backgroundColor: filled ? color : "transparent",
          },
        ]}
      />
      <View
        style={[
          glyphStyles.candleBody,
          {
            borderColor: color,
            backgroundColor: filled ? color : "transparent",
          },
        ]}
      />
    </AnimatedView>
  );
}

const glyphStyles = StyleSheet.create({
  box: {
    width: 14,
    height: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  flameDiamond: {
    width: 8,
    height: 8,
    borderRadius: 2,
    borderWidth: 1.5,
    transform: [{ rotate: "45deg" }],
  },
  lanternCap: {
    width: 6,
    height: 1.5,
    borderRadius: 1,
  },
  lanternBody: {
    width: 9,
    height: 8,
    borderRadius: 3,
    borderWidth: 1.5,
  },
  candleTip: {
    width: 4,
    height: 4,
    borderRadius: 2,
    borderWidth: 1.3,
  },
  candleBody: {
    width: 5,
    height: 7,
    borderRadius: 1.5,
    borderWidth: 1.4,
  },
});

export interface ReactionBarProps {
  readonly storyId: string;
  readonly initialReaction: ReactionType | null;
  readonly initialCount: number;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onMutate?: (
    storyId: string,
    nextReaction: ReactionType | null,
  ) => Promise<void>;
  readonly onRequireAuth?: (action: () => void | Promise<void>) => boolean;
  readonly onReactionChange?: (
    nextReaction: ReactionType | null,
    nextCount: number,
  ) => void;
  readonly disabled?: boolean;
  readonly compact?: boolean;
}

/**
 * Dải 3 biểu cảm một chạm với biểu tượng hình học sơn mài (0 emoji), cập nhật lạc quan và tự hoàn tác khi lỗi mạng (docs/15 S5-02).
 */
export function ReactionBar({
  storyId,
  initialReaction,
  initialCount,
  apiClient,
  onMutate,
  onRequireAuth = requireAuth,
  onReactionChange,
  disabled = false,
  compact = false,
}: ReactionBarProps) {
  const { colors, typography, isDark } = useTheme();
  const [selected, setSelected] = useState<ReactionType | null>(initialReaction);
  const [count, setCount] = useState<number>(Math.max(0, initialCount));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    setSelected(initialReaction);
  }, [initialReaction]);

  useEffect(() => {
    setCount(Math.max(0, initialCount));
  }, [initialCount]);

  const activeTextColor = isDark ? colors.background : "#FFFFFF";

  const executeToggle = async (targetType: ReactionType) => {
    const prevReaction = selected;
    const prevCount = count;
    const transition = computeOptimisticReaction(prevReaction, prevCount, targetType);

    setSelected(transition.nextReaction);
    setCount(transition.nextCount);
    setErrorMessage(null);
    onReactionChange?.(transition.nextReaction, transition.nextCount);

    const reqId = requestSeqRef.current + 1;
    requestSeqRef.current = reqId;

    try {
      if (onMutate !== undefined) {
        await onMutate(storyId, transition.nextReaction);
      } else if (apiClient !== undefined) {
        if (transition.method === "PUT" && transition.nextReaction !== null) {
          await apiClient.request(`/stories/${encodeURIComponent(storyId)}/reaction`, {
            method: "PUT",
            auth: true,
            body: { reaction_type: transition.nextReaction },
          });
        } else {
          await apiClient.request(`/stories/${encodeURIComponent(storyId)}/reaction`, {
            method: "DELETE",
            auth: true,
          });
        }
      }

      if (transition.nextReaction !== null) {
        analyticsQueue.track("reaction_added", {
          story_id: storyId,
          reaction_type: transition.nextReaction,
        });
      }
    } catch (error) {
      if (requestSeqRef.current !== reqId) return;
      setSelected(prevReaction);
      setCount(prevCount);
      onReactionChange?.(prevReaction, prevCount);
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa lưu được biểu cảm lúc này. Bạn thử lại nhé.",
      );
    }
  };

  const handlePress = (targetType: ReactionType) => {
    if (disabled) return;
    onRequireAuth(() => executeToggle(targetType));
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {REACTION_OPTIONS.map((option) => {
          const isSelected = selected === option.type;
          const isMystery = option.type === "CHILLING";
          const activeBg = isMystery ? colors.alertMystery : colors.primaryAccessible;
          const glyphColor = isSelected
            ? activeTextColor
            : isMystery
              ? colors.alertMystery
              : colors.primaryAccessible;

          return (
            <TactilePressable
              accessibilityLabel={`${option.label}${isSelected ? ", đã chọn" : ""}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled }}
              disabled={disabled}
              haptic="selection"
              key={option.type}
              onPress={() => handlePress(option.type)}
              style={[
                styles.chip,
                compact ? styles.chipCompact : null,
                {
                  backgroundColor: isSelected ? activeBg : colors.surfaceSubtle,
                  opacity: disabled ? 0.55 : 1,
                },
              ]}
            >
              <ReactionLacquerGlyph color={glyphColor} filled={isSelected} type={option.type} />
              <Text
                style={[
                  compact ? styles.compactLabel : typography.label,
                  { color: isSelected ? activeTextColor : colors.textPrimary },
                ]}
              >
                {option.label}
              </Text>
            </TactilePressable>
          );
        })}
      </View>

      {!compact ? (
        <View style={styles.metaRow}>
          <Text style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}>
            {count} lượt đồng cảm
          </Text>
        </View>
      ) : null}

      {errorMessage !== null ? (
        <Text
          accessibilityRole="alert"
          style={[typography.caption, { color: colors.alertMystery }]}
        >
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  row: {
    flexDirection: "row",
    flexWrap: "nowrap",
    gap: 6,
  },
  chip: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  chipCompact: {
    minHeight: 38,
    paddingHorizontal: 6,
  },
  compactLabel: {
    fontFamily: THEME_TOKENS.fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
});
