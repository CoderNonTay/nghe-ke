import { Linking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";

export type LocationBlockedSheetMode = "blocked" | "approximate";

export interface LocationBlockedSheetProps {
  readonly visible: boolean;
  readonly mode?: LocationBlockedSheetMode;
  readonly onDismiss: () => void;
  readonly onOpenSettings?: () => void | Promise<void>;
  readonly onUseDomLua?: () => void;
}

/**
 * Tấm hướng dẫn mở Cài đặt khi quyền vị trí bị từ chối vĩnh viễn (`blocked`)
 * hoặc thiết bị đang chỉ cấp vị trí gần đúng (`approximate`, sai số > 100 m) — docs/15 S3-01.
 * Luôn nhắc người dùng vẫn mở được truyện bằng Đốm Lửa (giọng điệu ấm áp, không ép buộc).
 */
export function LocationBlockedSheet({
  visible,
  mode = "blocked",
  onDismiss,
  onOpenSettings,
  onUseDomLua,
}: LocationBlockedSheetProps) {
  const { colors, typography, isDark } = useTheme();
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const isApproximate = mode === "approximate";
  const title = isApproximate
    ? "Bật Vị trí chính xác để mở khóa thực địa"
    : "Cấp lại quyền vị trí trong Cài đặt";
  const description = isApproximate
    ? "Thiết bị đang chia sẻ vị trí gần đúng (sai số trên 100 m) nên Nghe Kể chưa xác nhận được bạn đang đứng trong vùng kể chuyện. Bạn hãy bật tùy chọn Vị trí chính xác trong Cài đặt ứng dụng."
    : "Bạn đã từ chối quyền vị trí trước đó nên hệ thống không thể hiện lại hộp thoại xin quyền. Bạn có thể bật lại quyền Khi dùng ứng dụng trong Cài đặt bất cứ lúc nào.";

  const handleOpenSettings = async () => {
    if (onOpenSettings !== undefined) {
      await onOpenSettings();
      return;
    }
    try {
      await Linking.openSettings();
    } catch {
      // Không làm sập giao diện nếu môi trường thử nghiệm không hỗ trợ mở Cài đặt
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onDismiss}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng hướng dẫn quyền vị trí"
          accessibilityRole="button"
          onPress={onDismiss}
          style={styles.scrim}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <Text style={[typography.heading, { color: colors.textPrimary }]}>{title}</Text>

          <Text style={[typography.body, { color: colors.textMuted }]}>{description}</Text>

          <View
            style={[
              styles.fallbackCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
              Vẫn mở khóa được không cần GPS
            </Text>
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              Bạn vẫn có thể đọc thử 20% mọi câu chuyện và mở khóa từ xa bằng Đốm Lửa tích lũy tại
              Trạm Đốm Lửa.
            </Text>
          </View>

          <Pressable
            accessibilityLabel="Mở Cài đặt thiết bị"
            accessibilityRole="button"
            onPress={() => {
              void handleOpenSettings();
            }}
            style={[
              styles.primaryButton,
              {
                backgroundColor: colors.primaryAccessible,
              },
            ]}
          >
            <Text style={[typography.button, { color: primaryButtonTextColor }]}>Mở Cài đặt</Text>
          </Pressable>

          {onUseDomLua !== undefined ? (
            <Pressable
              accessibilityLabel="Mở truyện bằng Đốm Lửa"
              accessibilityRole="button"
              onPress={() => {
                onDismiss();
                onUseDomLua();
              }}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.primaryAccessible }]}>
                Dùng Đốm Lửa thay thế
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityLabel="Đóng hướng dẫn"
            accessibilityRole="button"
            onPress={onDismiss}
            style={styles.dismissButton}
          >
            <Text style={[typography.label, { color: colors.textMuted }]}>Để sau</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(18, 20, 23, 0.55)",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 4,
  },
  fallbackCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    marginTop: 4,
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  dismissButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
});
