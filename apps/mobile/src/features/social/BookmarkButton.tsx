import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../../theme/motion";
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
 * Vùng chạm tối thiểu 44×44pt, dùng biểu tượng SVG tối giản.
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
  const { colors, typography, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const reduceMotion = useReducedMotion();
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const hasAnimated = typeof Animated?.Value === "function";
  const glyphScale = useRef(hasAnimated ? new Animated.Value(1) : null);

  useEffect(() => {
    setBookmarked(initialBookmarked);
  }, [initialBookmarked]);

  const triggerPop = () => {
    if (
      hasAnimated &&
      glyphScale.current &&
      !reduceMotion &&
      typeof Animated?.spring === "function"
    ) {
      glyphScale.current.setValue(0.72);
      Animated.spring(glyphScale.current, {
        toValue: 1,
        ...SPRING_CONFIGS.vitaBouncy,
        useNativeDriver: true,
      }).start();
    }
  };

  const executeToggle = async () => {
    const prev = bookmarked;
    const transition = computeOptimisticBookmark(prev);

    if (transition.nextBookmarked) {
      triggerPop();
    }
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

  const iconColor = bookmarked ? colors.primaryAccessible : colors.textPrimary;
  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <View style={styles.wrapper}>
      <TactilePressable
        accessibilityLabel={a11yLabel}
        accessibilityRole="button"
        accessibilityState={{ selected: bookmarked, disabled }}
        disabled={disabled}
        haptic="selection"
        hitSlop={4}
        onPress={handlePress}
        style={[
          styles.button,
          {
            backgroundColor: bookmarked ? layers.amberTint : colors.background,
            borderColor: bookmarked ? layers.amberBorder : layers.hairline,
            opacity: disabled ? 0.55 : 1,
          },
        ]}
      >
        <AnimatedView
          style={[
            styles.bookmarkGlyph,
            {
              borderColor: iconColor,
              backgroundColor: bookmarked ? iconColor : "transparent",
            },
            hasAnimated && !reduceMotion && glyphScale.current
              ? { transform: [{ scale: glyphScale.current }] }
              : null,
          ]}
        >
          <View
            style={[
              styles.bookmarkNotch,
              {
                backgroundColor: bookmarked ? layers.amberTint : colors.background,
                borderColor: iconColor,
              },
            ]}
          />
        </AnimatedView>
        {showLabel ? (
          <Text
            style={[
              typography.caption,
              { color: bookmarked ? colors.primaryAccessible : colors.textPrimary },
            ]}
          >
            {bookmarked ? "Đã lưu" : "Lưu"}
          </Text>
        ) : null}
      </TactilePressable>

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
    minHeight: 38,
    minWidth: 40,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  bookmarkGlyph: {
    width: 10,
    height: 13,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 1.5,
    overflow: "hidden",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  bookmarkNotch: {
    width: 6,
    height: 4,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    marginBottom: -1,
  },
});
