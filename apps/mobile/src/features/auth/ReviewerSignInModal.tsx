import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { ApiClientError } from "../../lib/api-client";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";

export interface ReviewerSignInCredentials {
  readonly email: string;
  readonly code: string;
}

export interface ReviewerSignInModalProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (credentials: ReviewerSignInCredentials) => Promise<void>;
}

const DEFAULT_REVIEWER_EMAIL = "reviewer@ngheke.vn";

/**
 * Hộp thoại đăng nhập dành riêng cho nhân viên thẩm định App Store / Google Play (docs/15 S6-07).
 * Chỉ mở từ liên kết công khai, rõ ràng trên SignInSheet khi máy chủ bật `GET /config -> review_login: true`.
 */
export function ReviewerSignInModal({ visible, onClose, onSubmit }: ReviewerSignInModalProps) {
  const { colors, typography, isDark } = useTheme();
  const layers = isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const [email, setEmail] = useState(DEFAULT_REVIEWER_EMAIL);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setCode("");
      setErrorMessage(null);
      setSubmitting(false);
    }
  }, [visible]);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const canSubmit = !submitting && email.trim().length > 0 && code.trim().length > 0;

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    const trimmedCode = code.trim();
    if (trimmedEmail.length === 0 || trimmedCode.length === 0) {
      setErrorMessage("Vui lòng nhập đầy đủ email và mã thẩm định.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await onSubmit({ email: trimmedEmail, code: trimmedCode });
      setCode("");
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.userMessage);
      } else {
        setErrorMessage("Không thể đăng nhập tài khoản thẩm định lúc này. Bạn thử lại nhé.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[styles.backdrop, { backgroundColor: layers.scrim }]}
      >
        <Pressable
          accessibilityLabel="Đóng hộp thoại thẩm định"
          accessibilityRole="button"
          disabled={submitting}
          onPress={onClose}
          style={styles.backdropDismiss}
        />

        <View
          style={[
            styles.card,
            ELEVATION.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
            },
          ]}
        >
          <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
            APP REVIEW ACCESS
          </Text>
          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            Đăng nhập tài khoản thẩm định
          </Text>
          <Text style={[typography.body, styles.subtitle, { color: colors.textMuted }]}>
            Dành riêng cho nhân viên thẩm định App Store và Google Play theo thông tin trong ghi
            chú thẩm định (App Review Notes).
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>Email thẩm định</Text>
            <TextInput
              accessibilityLabel="Email tài khoản thẩm định"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!submitting}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder={DEFAULT_REVIEWER_EMAIL}
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.input,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.background,
                  borderColor: layers.hairline,
                },
              ]}
              value={email}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>Mã thẩm định</Text>
            <TextInput
              accessibilityLabel="Mã thẩm định"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitting}
              onChangeText={setCode}
              onSubmitEditing={() => {
                void handleSubmit();
              }}
              placeholder="Nhập mã thẩm định"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              secureTextEntry
              style={[
                typography.body,
                styles.input,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.background,
                  borderColor: layers.hairline,
                },
              ]}
              value={code}
            />
          </View>

          {errorMessage !== null ? (
            <Text
              accessibilityRole="alert"
              style={[typography.caption, styles.errorText, { color: colors.alertMystery }]}
            >
              {errorMessage}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <TactilePressable
              accessibilityLabel="Đóng hộp thoại đăng nhập thẩm định"
              accessibilityRole="button"
              disabled={submitting}
              onPress={onClose}
              style={[
                styles.secondaryButton,
                {
                  borderColor: layers.hairline,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>Đóng</Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel="Đăng nhập tài khoản thẩm định"
              accessibilityRole="button"
              accessibilityState={{ busy: submitting, disabled: !canSubmit }}
              disabled={!canSubmit}
              onPress={() => {
                void handleSubmit();
              }}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primaryAccessible,
                  opacity: canSubmit ? 1 : 0.45,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={primaryButtonTextColor} size="small" />
              ) : (
                <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                  Đăng nhập
                </Text>
              )}
            </TactilePressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  backdropDismiss: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 20,
    gap: 12,
  },
  subtitle: {
    marginTop: -2,
  },
  fieldGroup: {
    gap: 6,
  },
  input: {
    minHeight: 46,
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: {
    marginTop: -2,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
