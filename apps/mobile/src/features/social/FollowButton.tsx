import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { analyticsQueue } from "../../lib/analytics-queue";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { requireAuth } from "../auth/requireAuth";

export interface OptimisticFollowTransition {
  readonly nextFollowing: boolean;
  readonly method: "PUT" | "DELETE";
}

/** Tính trạng thái lạc quan khi theo dõi / bỏ theo dõi tác giả (docs/15 S5-02). */
export function computeOptimisticFollow(
  isFollowing: boolean,
): OptimisticFollowTransition {
  const nextFollowing = !isFollowing;
  return {
    nextFollowing,
    method: nextFollowing ? "PUT" : "DELETE",
  };
}

export interface FollowButtonProps {
  readonly userId: string;
  readonly authorName?: string;
  readonly initialFollowing: boolean;
  readonly isOwnProfile?: boolean;
  readonly isDeletedAuthor?: boolean;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onToggle?: (userId: string, nextFollowing: boolean) => Promise<void>;
  readonly onRequireAuth?: (action: () => void | Promise<void>) => boolean;
  readonly onFollowingChange?: (nextFollowing: boolean) => void;
  readonly compact?: boolean;
  readonly disabled?: boolean;
}

/**
 * Nút theo dõi / đang theo dõi một chạm với cập nhật lạc quan (docs/15 S5-02).
 * Ẩn khi là chính tác giả hoặc tài khoản đã xóa.
 */
export function FollowButton({
  userId,
  authorName,
  initialFollowing,
  isOwnProfile = false,
  isDeletedAuthor = false,
  apiClient,
  onToggle,
  onRequireAuth = requireAuth,
  onFollowingChange,
  compact = false,
  disabled = false,
}: FollowButtonProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const [following, setFollowing] = useState(initialFollowing);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    setFollowing(initialFollowing);
  }, [initialFollowing]);

  if (isOwnProfile || isDeletedAuthor) {
    return null;
  }

  const activeTextColor = isDark ? colors.background : "#FFFFFF";

  const executeToggle = async () => {
    const prev = following;
    const transition = computeOptimisticFollow(prev);

    setFollowing(transition.nextFollowing);
    setErrorMessage(null);
    onFollowingChange?.(transition.nextFollowing);

    const reqId = requestSeqRef.current + 1;
    requestSeqRef.current = reqId;

    try {
      if (onToggle !== undefined) {
        await onToggle(userId, transition.nextFollowing);
      } else if (apiClient !== undefined) {
        await apiClient.request(`/social/follow/${encodeURIComponent(userId)}`, {
          method: transition.method,
          auth: true,
        });
      }

      if (transition.nextFollowing) {
        analyticsQueue.track("follow_added", { target_user_id: userId });
      }
    } catch (error) {
      if (requestSeqRef.current !== reqId) return;
      setFollowing(prev);
      onFollowingChange?.(prev);
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa cập nhật theo dõi được lúc này. Bạn thử lại nhé.",
      );
    }
  };

  const handlePress = () => {
    if (disabled) return;
    onRequireAuth(() => executeToggle());
  };

  const label = following ? "Đang theo dõi" : "+ Theo dõi";
  const a11yLabel = authorName
    ? following
      ? `Bỏ theo dõi ${authorName}`
      : `Theo dõi ${authorName}`
    : label;

  return (
    <View style={styles.wrapper}>
      <TactilePressable
        accessibilityLabel={a11yLabel}
        accessibilityRole="button"
        accessibilityState={{ selected: following, disabled }}
        disabled={disabled}
        haptic="selection"
        onPress={handlePress}
        style={[
          styles.button,
          compact ? styles.buttonCompact : null,
          {
            backgroundColor: following ? colors.background : colors.primaryAccessible,
            borderColor: following ? layers.hairline : colors.primaryAccessible,
            opacity: disabled ? 0.55 : 1,
          },
        ]}
      >
        <Text
          style={[
            typography.label,
            { color: following ? colors.textPrimary : activeTextColor },
          ]}
        >
          {label}
        </Text>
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
    alignItems: "flex-end",
  },
  button: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonCompact: {
    paddingHorizontal: 12,
  },
});
