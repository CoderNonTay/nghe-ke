import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { POLICY_VERSIONS } from "../../lib/auth-store";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";

export const LEGAL_URLS = {
  terms: "https://ngheke.vn/phap-ly/dieu-khoan-su-dung",
  privacy: "https://ngheke.vn/phap-ly/chinh-sach-quyen-rieng-tu",
} as const;

export interface ConsentCheckboxProps {
  readonly checked: boolean;
  readonly onChange: (nextChecked: boolean) => void;
  readonly disabled?: boolean;
  readonly onOpenTerms?: () => void;
  readonly onOpenPrivacy?: () => void;
}

/**
 * Ô đánh dấu đồng ý Điều khoản sử dụng & Chính sách quyền riêng tư (docs/15 S1-06).
 * - Vùng chạm tối thiểu 44pt.
 * - Màu liên kết dùng `colors.primaryAccessible` đạt tương phản WCAG AA ≥ 4,5:1 trên nền sáng lẫn tối.
 */
export function ConsentCheckbox({
  checked,
  onChange,
  disabled = false,
  onOpenTerms,
  onOpenPrivacy,
}: ConsentCheckboxProps) {
  const { colors, typography, isDark } = useTheme();
  const layers = isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const checkGlyphColor = isDark ? colors.background : "#FFFFFF";

  const handleOpenTerms = () => {
    if (onOpenTerms !== undefined) {
      onOpenTerms();
      return;
    }
    void Linking.openURL(LEGAL_URLS.terms).catch(() => undefined);
  };

  const handleOpenPrivacy = () => {
    if (onOpenPrivacy !== undefined) {
      onOpenPrivacy();
      return;
    }
    void Linking.openURL(LEGAL_URLS.privacy).catch(() => undefined);
  };

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.row,
          {
            borderColor: checked ? colors.primaryAccessible : layers.hairline,
            backgroundColor: colors.surface,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        {/* Nút checkbox tách biệt anh em với phần văn bản chứa liên kết để tránh xung đột sự kiện chạm */}
        <Pressable
          accessibilityLabel="Đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư"
          accessibilityRole="checkbox"
          accessibilityState={{ checked, disabled }}
          disabled={disabled}
          onPress={() => onChange(!checked)}
          style={styles.checkboxHitArea}
        >
          <View
            style={[
              styles.checkboxBox,
              {
                borderColor: checked ? colors.primaryAccessible : colors.textMuted,
                backgroundColor: checked ? colors.primaryAccessible : "transparent",
              },
            ]}
          >
            {checked ? (
              <Text style={[typography.label, styles.checkGlyph, { color: checkGlyphColor }]}>
                ✓
              </Text>
            ) : null}
          </View>
        </Pressable>

        <View style={styles.textColumn}>
          <Text style={[typography.body, { color: colors.textPrimary }]}>
            Tôi đã đọc và đồng ý với{" "}
            <Text
              accessibilityRole="link"
              onPress={handleOpenTerms}
              style={[
                typography.bodySemiBold,
                styles.linkText,
                { color: colors.primaryAccessible },
              ]}
            >
              Điều khoản sử dụng
            </Text>{" "}
            và{" "}
            <Text
              accessibilityRole="link"
              onPress={handleOpenPrivacy}
              style={[
                typography.bodySemiBold,
                styles.linkText,
                { color: colors.primaryAccessible },
              ]}
            >
              Chính sách quyền riêng tư
            </Text>{" "}
            của Nghe Kể.
          </Text>
          <Text style={[typography.caption, styles.versionNote, { color: colors.textMuted }]}>
            Điều khoản {POLICY_VERSIONS.TERMS} · Quyền riêng tư {POLICY_VERSIONS.PRIVACY}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
  },
  checkboxHitArea: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: RADII.xs,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  checkGlyph: {
    lineHeight: 18,
  },
  textColumn: {
    flex: 1,
    gap: 4,
    paddingTop: 8,
    paddingRight: 4,
  },
  linkText: {
    textDecorationLine: "underline",
  },
  versionNote: {
    marginTop: 2,
  },
});
