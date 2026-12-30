import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { requireAuth } from "../auth/requireAuth";

export interface BlockConfirmDialogProps {
  readonly visible: boolean;
  readonly targetUserId: string;
  readonly targetDisplayName: string;
  readonly onClose: () => void;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onConfirmBlock?: (targetUserId: string) => Promise<void>;
  readonly onBlocked?: (targetUserId: string) => void;
  readonly onRequireAuth?: (action: () => void | Promise<void>) => boolean;
}

/**
 * Hộp thoại xác nhận chặn người dùng hai chiều (docs/07 mục 5.5, docs/15 S5-04).
 * Gọi `PUT /blocks/:userId`, gỡ theo dõi hai chiều và cho phép bỏ chặn lại trong Cài đặt quyền riêng tư.
 */
export function BlockConfirmDialog({
  visible,
  targetUserId,
  targetDisplayName,
  onClose,
  apiClient,
  onConfirmBlock,
  onBlocked,
  onRequireAuth = requireAuth,
}: BlockConfirmDialogProps) {
  const { colors, typography, isDark } = useTheme();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setSubmitting(false);
      setErrorMessage(null);
    }
  }, [visible]);

  const destructiveTextColor = isDark ? colors.background : "#FFFFFF";

  const executeBlock = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      if (onConfirmBlock !== undefined) {
        await onConfirmBlock(targetUserId);
      } else if (apiClient !== undefined) {
        await apiClient.request(
          `/blocks/${encodeURIComponent(targetUserId)}`,
          {
            method: "PUT",
            auth: true,
          },
        );
      }
      onBlocked?.(targetUserId);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa thực hiện chặn được lúc này. Bạn thử lại nhé.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPress = () => {
    if (submitting) return;
    onRequireAuth(() => executeBlock());
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng hộp thoại chặn"
          accessibilityRole="button"
          disabled={submitting}
          onPress={onClose}
          style={styles.scrim}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            Chặn {targetDisplayName}?
          </Text>

          <View style={styles.bullets}>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              • Hai bạn sẽ không còn nhìn thấy truyện, bình luận hay trang cá nhân của nhau trên Bản Đồ và Dòng Chảy.
            </Text>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              • Nếu hai bên đang theo dõi nhau, quan hệ theo dõi sẽ được gỡ tự động.
            </Text>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              • Bạn luôn có thể bỏ chặn trong Cài đặt quyền riêng tư.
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

          <View style={styles.actions}>
            <TactilePressable
              accessibilityLabel="Hủy chặn"
              accessibilityRole="button"
              disabled={submitting}
              onPress={onClose}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>
                Hủy
              </Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel={`Xác nhận chặn ${targetDisplayName}`}
              accessibilityRole="button"
              accessibilityState={{ busy: submitting, disabled: submitting }}
              disabled={submitting}
              onPress={handleConfirmPress}
              style={[
                styles.destructiveButton,
                {
                  backgroundColor: colors.alertMystery,
                  opacity: submitting ? 0.65 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={destructiveTextColor} size="small" />
              ) : (
                <Text
                  style={[typography.button, { color: destructiveTextColor }]}
                >
                  Chặn
                </Text>
              )}
            </TactilePressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: SURFACE_LAYERS.day.scrim,
  },
  dialog: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 20,
    gap: 14,
    ...ELEVATION.sheet,
  },
  bullets: {
    gap: 8,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  destructiveButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
});
