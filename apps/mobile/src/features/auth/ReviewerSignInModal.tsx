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
import { ApiClientError } from "../../lib/api-client";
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
        style={styles.backdrop}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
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
                  borderColor: colors.border,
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
                  borderColor: colors.border,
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
            <Pressable
              accessibilityLabel="Đóng hộp thoại đăng nhập thẩm định"
              accessibilityRole="button"
              disabled={submitting}
              onPress={onClose}
              style={[
                styles.secondaryButton,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>Đóng</Text>
            </Pressable>

            <Pressable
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
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18, 20, 23, 0.65)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  subtitle: {
    marginTop: -4,
  },
  fieldGroup: {
    gap: 6,
  },
  input: {
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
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
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
