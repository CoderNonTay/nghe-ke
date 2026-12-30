import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { VI_STRINGS } from "../../i18n/vi";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";

export interface LocationRationaleSheetProps {
  readonly visible: boolean;
  readonly onConfirm: () => void | Promise<void>;
  readonly onDismiss: () => void;
  readonly busy?: boolean;
}

/**
 * Thẻ giải thích quyền vị trí theo phong cách Editorial Field Monograph (docs/07 mục 3.1, docs/15 S3-01).
 * Giải thích rõ trước khi bật hộp thoại hệ điều hành và cam kết không lưu lịch sử di chuyển.
 */
export function LocationRationaleSheet({
  visible,
  onConfirm,
  onDismiss,
  busy = false,
}: LocationRationaleSheetProps) {
  const { colors, typography, isDark } = useTheme();
  const layers = isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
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
          style={[styles.scrim, { backgroundColor: layers.scrim }]}
        />

        <View
          style={[
            styles.sheet,
            ELEVATION.sheet,
            {
              backgroundColor: colors.background,
              borderColor: layers.hairline,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: layers.hairline }]} />

          <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
            ĐỊNH VỊ THỰC ĐỊA
          </Text>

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
                borderColor: layers.hairline,
              },
            ]}
          >
            <View style={[styles.privacyAccentBar, { backgroundColor: colors.secondaryField }]} />
            <View style={styles.privacyCopy}>
              <Text style={[typography.label, { color: colors.secondaryField }]}>
                Cam kết riêng tư của Nghe Kể
              </Text>
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                • Chỉ dùng vị trí khi đang mở ứng dụng, không theo dõi chạy nền.
              </Text>
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                • Không lưu lịch sử di chuyển và không hiển thị vị trí của bạn công khai.
              </Text>
            </View>
          </View>

          <TactilePressable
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
          </TactilePressable>

          <TactilePressable
            accessibilityLabel="Để sau, không bật vị trí lúc này"
            accessibilityRole="button"
            disabled={busy}
            onPress={onDismiss}
            style={styles.dismissButton}
          >
            <Text style={[typography.label, { color: colors.textMuted }]}>Để sau</Text>
          </TactilePressable>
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
  },
  sheet: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: RADII.full,
    alignSelf: "center",
    marginBottom: 4,
  },
  privacyCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    flexDirection: "row",
    overflow: "hidden",
  },
  privacyAccentBar: {
    width: 3,
  },
  privacyCopy: {
    flex: 1,
    padding: 14,
    gap: 6,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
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
