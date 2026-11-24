import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { VI_STRINGS } from "../../i18n/vi";
import { useTheme } from "../../theme/ThemeProvider";

export interface LocationRationaleSheetProps {
  readonly visible: boolean;
  readonly onConfirm: () => void | Promise<void>;
  readonly onDismiss: () => void;
  readonly busy?: boolean;
}

/**
 * Bước 1 của luồng xin quyền vị trí 2 bước (docs/07 mục 3.1, docs/15 S3-01).
 * Chỉ hiện sau khi người dùng chủ động bấm "Quét quanh đây"; giải thích rõ trước khi bật hộp thoại hệ điều hành.
 */
export function LocationRationaleSheet({
  visible,
  onConfirm,
  onDismiss,
  busy = false,
}: LocationRationaleSheetProps) {
  const { colors, typography, isDark } = useTheme();
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  return (
    <Modal
      animationType="slide"
      onRequestClose={onDismiss}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng thẻ giải thích quyền vị trí"
          accessibilityRole="button"
          disabled={busy}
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

          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            {VI_STRINGS.locationPrompt.title}
          </Text>

          <Text style={[typography.body, { color: colors.textMuted }]}>
            {VI_STRINGS.locationPrompt.body}
          </Text>

          <View
            style={[
              styles.privacyCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[typography.label, { color: colors.secondaryField }]}>
              Cam kết riêng tư của Nghe Kể
            </Text>
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              • Chỉ dùng vị trí khi bạn chủ động bấm quét, không theo dõi chạy nền.
            </Text>
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              • Không lưu lịch sử di chuyển và không hiển thị vị trí của bạn công khai.
            </Text>
          </View>

          <Pressable
            accessibilityLabel={VI_STRINGS.locationPrompt.acceptButton}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={() => {
              void onConfirm();
            }}
            style={[
              styles.primaryButton,
              {
                backgroundColor: colors.primaryAccessible,
                opacity: busy ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[typography.button, { color: primaryButtonTextColor }]}>
              {VI_STRINGS.locationPrompt.acceptButton}
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel="Để sau, không bật vị trí lúc này"
            accessibilityRole="button"
            disabled={busy}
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
  privacyCard: {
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
  dismissButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
});
