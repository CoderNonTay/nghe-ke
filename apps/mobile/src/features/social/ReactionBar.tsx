import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { analyticsQueue } from "../../lib/analytics-queue";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { useTheme } from "../../theme/ThemeProvider";
import { requireAuth } from "../auth/requireAuth";

export type ReactionType = "CAPTIVATING" | "NOSTALGIC" | "CHILLING";

export interface ReactionOption {
  readonly type: ReactionType;
  readonly icon: string;
  readonly label: string;
}

/** Ba biểu cảm chuẩn của Nghe Kể theo docs/07 mục 3.3 & bảng `story_reactions`. */
export const REACTION_OPTIONS: readonly ReactionOption[] = [
  { type: "CAPTIVATING", icon: "🔥", label: "Cuốn hút" },
  { type: "NOSTALGIC", icon: "🏮", label: "Hoài niệm" },
  { type: "CHILLING", icon: "🕯️", label: "Nổi da gà" },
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
 * Dải 3 biểu cảm một chạm với cập nhật lạc quan và tự hoàn tác khi lỗi mạng (docs/15 S5-02).
 * Vùng chạm tối thiểu 44pt, tôn trọng cỡ chữ hệ thống và tương phản WCAG AA.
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
      // Hoàn tác trạng thái lạc quan khi máy chủ hoặc mạng báo lỗi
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

          return (
            <Pressable
              accessibilityLabel={`${option.label}${isSelected ? ", đã chọn" : ""}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled }}
              disabled={disabled}
              key={option.type}
              onPress={() => handlePress(option.type)}
              style={[
                styles.chip,
                compact ? styles.chipCompact : null,
                {
                  backgroundColor: isSelected ? activeBg : colors.surface,
                  borderColor: isSelected ? activeBg : colors.border,
                  opacity: disabled ? 0.55 : 1,
                },
              ]}
            >
              <Text style={typography.label}>
                {option.icon}{" "}
                <Text
                  style={[
                    typography.label,
                    { color: isSelected ? activeTextColor : colors.textPrimary },
                  ]}
                >
                  {option.label}
                </Text>
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.metaRow}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {count} lượt đồng cảm
        </Text>
      </View>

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
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  chipCompact: {
    paddingHorizontal: 12,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
});
