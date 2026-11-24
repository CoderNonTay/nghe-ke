import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { useTheme } from "../../theme/ThemeProvider";
import { requireAuth } from "../auth/requireAuth";

export interface OptimisticBookmarkTransition {
  readonly nextBookmarked: boolean;
  readonly method: "PUT" | "DELETE";
}

/** Tính trạng thái lạc quan khi lưu / bỏ lưu truyện (docs/15 S5-02). */
export function computeOptimisticBookmark(
  isBookmarked: boolean,
): OptimisticBookmarkTransition {
  const nextBookmarked = !isBookmarked;
  return {
    nextBookmarked,
    method: nextBookmarked ? "PUT" : "DELETE",
  };
}

export interface BookmarkButtonProps {
  readonly storyId: string;
  readonly storyTitle?: string;
  readonly initialBookmarked: boolean;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onToggle?: (storyId: string, nextBookmarked: boolean) => Promise<void>;
  readonly onRequireAuth?: (action: () => void | Promise<void>) => boolean;
  readonly onBookmarkedChange?: (nextBookmarked: boolean) => void;
  readonly showLabel?: boolean;
  readonly disabled?: boolean;
}

/**
 * Nút lưu truyện (Bookmark) cập nhật lạc quan và tự hoàn tác khi gặp lỗi (docs/15 S5-02).
 * Vùng chạm tối thiểu 44×44pt.
 */
export function BookmarkButton({
  storyId,
  storyTitle,
  initialBookmarked,
  apiClient,
  onToggle,
  onRequireAuth = requireAuth,
  onBookmarkedChange,
  showLabel = true,
  disabled = false,
}: BookmarkButtonProps) {
  const { colors, typography } = useTheme();
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    setBookmarked(initialBookmarked);
  }, [initialBookmarked]);

  const executeToggle = async () => {
    const prev = bookmarked;
    const transition = computeOptimisticBookmark(prev);

    setBookmarked(transition.nextBookmarked);
    setErrorMessage(null);
    onBookmarkedChange?.(transition.nextBookmarked);

    const reqId = requestSeqRef.current + 1;
    requestSeqRef.current = reqId;

    try {
      if (onToggle !== undefined) {
        await onToggle(storyId, transition.nextBookmarked);
      } else if (apiClient !== undefined) {
        await apiClient.request(
          `/stories/${encodeURIComponent(storyId)}/bookmark`,
          {
            method: transition.method,
            auth: true,
          },
        );
      }
    } catch (error) {
      if (requestSeqRef.current !== reqId) return;
      setBookmarked(prev);
      onBookmarkedChange?.(prev);
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa lưu được truyện lúc này. Bạn thử lại nhé.",
      );
    }
  };

  const handlePress = () => {
    if (disabled) return;
    onRequireAuth(() => executeToggle());
  };

  const a11yLabel = storyTitle
    ? bookmarked
      ? `Bỏ lưu truyện ${storyTitle}`
      : `Lưu truyện ${storyTitle}`
    : bookmarked
      ? "Bỏ lưu truyện"
      : "Lưu truyện";

  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityLabel={a11yLabel}
        accessibilityRole="button"
        accessibilityState={{ selected: bookmarked, disabled }}
        disabled={disabled}
        onPress={handlePress}
        style={[
          styles.button,
          {
            backgroundColor: colors.surface,
            borderColor: bookmarked ? colors.primaryAccessible : colors.border,
            opacity: disabled ? 0.55 : 1,
          },
        ]}
      >
        <Text
          style={[
            typography.label,
            { color: bookmarked ? colors.primaryAccessible : colors.textPrimary },
          ]}
        >
          {bookmarked ? "🔖" : "📑"}
          {showLabel ? (bookmarked ? " Đã lưu" : " Lưu") : ""}
        </Text>
      </Pressable>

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
  wrapper: {
    gap: 4,
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
