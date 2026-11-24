import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ApiClientError } from "../../lib/api-client";
import { POLICY_VERSIONS } from "../../lib/auth-store";
import { useTheme } from "../../theme/ThemeProvider";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { type ReviewerSignInCredentials, ReviewerSignInModal } from "./ReviewerSignInModal";

export interface PolicyConsentPayload {
  readonly accepted_terms_version: string;
  readonly accepted_privacy_version: string;
}

/** Kết quả gọi hộp thoại OAuth gốc: `"cancelled"` sẽ đóng tấm trượt êm mà không báo lỗi. */
export type OAuthSignInOutcome = "signed_in" | "cancelled";

export interface SignInSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** Cờ từ `GET /config` (`review_login`). Khi `true`, hiện liên kết công khai mở hộp thoại thẩm định (Guideline 2.3.1). */
  readonly reviewLoginEnabled?: boolean;
  readonly title?: string;
  readonly subtitle?: string;
  readonly onGoogleSignIn?: (consent: PolicyConsentPayload) => Promise<OAuthSignInOutcome>;
  readonly onAppleSignIn?: (consent: PolicyConsentPayload) => Promise<OAuthSignInOutcome>;
  readonly onReviewerSignIn?: (credentials: ReviewerSignInCredentials) => Promise<void>;
}

function isCancelledError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const record = error as Record<string, unknown>;
  return (
    record.cancelled === true ||
    record.code === "ERR_REQUEST_CANCELED" ||
    record.code === "SIGN_IN_CANCELLED" ||
    record.code === "CANCELLED"
  );
}

/**
 * Tấm trượt đăng nhập của Nghe Kể (docs/07 mục 5.1, docs/15 S1-06 & S6-07).
 * - Chỉ hiện khi người dùng thực hiện hành động cần tài khoản (mở khóa, bỏ túi, xem hồ sơ...).
 * - Phải đánh dấu đồng ý điều khoản thì nút đăng nhập Google / Apple mới sáng và bấm được.
 * - Nút Apple chỉ hiện trên iOS theo đúng quy cách hiển thị của Apple.
 * - Hủy giữa chừng hộp thoại Google / Apple: đóng tấm trượt êm, không hiện thông báo lỗi.
 */
export function SignInSheet({
  visible,
  onClose,
  reviewLoginEnabled = false,
  title = "Đăng nhập để tiếp tục",
  subtitle = "Bạn luôn có thể xem bản đồ và đọc thử mà không cần tài khoản. Đăng nhập để giữ Đốm Lửa, Túi Ký Ức và Hộ chiếu Vùng Đất của riêng mình.",
  onGoogleSignIn,
  onAppleSignIn,
  onReviewerSignIn,
}: SignInSheetProps) {
  const { colors, typography, isDark } = useTheme();
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [busyProvider, setBusyProvider] = useState<"google" | "apple" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reviewerModalVisible, setReviewerModalVisible] = useState(false);

  useEffect(() => {
    if (!visible) {
      setBusyProvider(null);
      setErrorMessage(null);
      setReviewerModalVisible(false);
    }
  }, [visible]);

  const isBusy = busyProvider !== null;
  const buttonsEnabled = consentAccepted && !isBusy;
  const showAppleButton = Platform.OS === "ios";

  const consentPayload: PolicyConsentPayload = {
    accepted_terms_version: POLICY_VERSIONS.TERMS,
    accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
  };

  const runProviderSignIn = async (
    provider: "google" | "apple",
    handler?: (consent: PolicyConsentPayload) => Promise<OAuthSignInOutcome>,
  ) => {
    if (!consentAccepted || isBusy) return;
    if (handler === undefined) {
      setErrorMessage(
        "Tính năng đăng nhập này đang chờ cấu hình khóa xác thực trên bản dựng thử nghiệm.",
      );
      return;
    }

    setBusyProvider(provider);
    setErrorMessage(null);
    try {
      const outcome = await handler(consentPayload);
      if (outcome === "cancelled") {
        onClose();
      }
    } catch (error) {
      if (isCancelledError(error)) {
        onClose();
        return;
      }
      if (error instanceof ApiClientError) {
        setErrorMessage(error.userMessage);
      } else {
        setErrorMessage("Chưa đăng nhập được lúc này. Bạn vui lòng thử lại sau ít phút nhé.");
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleReviewerSubmit = async (credentials: ReviewerSignInCredentials) => {
    if (onReviewerSignIn === undefined) {
      throw new Error("Reviewer sign-in handler is not configured");
    }
    await onReviewerSignIn(credentials);
  };

  const appleBg = isDark ? "#FFFFFF" : "#000000";
  const appleFg = isDark ? "#000000" : "#FFFFFF";

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng tấm đăng nhập"
          accessibilityRole="button"
          onPress={onClose}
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
          <Text style={[typography.body, { color: colors.textMuted }]}>{subtitle}</Text>

          <ConsentCheckbox
            checked={consentAccepted}
            disabled={isBusy}
            onChange={(next) => {
              setConsentAccepted(next);
              if (next) setErrorMessage(null);
            }}
          />

          {!consentAccepted ? (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Hãy đánh dấu đồng ý điều khoản ở trên để bật nút đăng nhập.
            </Text>
          ) : null}

          {errorMessage !== null ? (
            <Text
              accessibilityRole="alert"
              style={[typography.caption, { color: colors.alertMystery }]}
            >
              {errorMessage}
            </Text>
          ) : null}

          <View style={styles.buttons}>
            {showAppleButton ? (
              <Pressable
                accessibilityLabel="Tiếp tục với Apple"
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !buttonsEnabled,
                  busy: busyProvider === "apple",
                }}
                disabled={!buttonsEnabled}
                onPress={() => {
                  void runProviderSignIn("apple", onAppleSignIn);
                }}
                style={[
                  styles.providerButton,
                  {
                    backgroundColor: appleBg,
                    borderColor: appleBg,
                    opacity: buttonsEnabled ? 1 : 0.45,
                  },
                ]}
              >
                {busyProvider === "apple" ? (
                  <ActivityIndicator color={appleFg} size="small" />
                ) : (
                  <Text style={[typography.button, { color: appleFg }]}>
                    Tiếp tục với Apple
                  </Text>
                )}
              </Pressable>
            ) : null}

            <Pressable
              accessibilityLabel="Tiếp tục với Google"
              accessibilityRole="button"
              accessibilityState={{
                disabled: !buttonsEnabled,
                busy: busyProvider === "google",
              }}
              disabled={!buttonsEnabled}
              onPress={() => {
                void runProviderSignIn("google", onGoogleSignIn);
              }}
              style={[
                styles.providerButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: buttonsEnabled ? 1 : 0.45,
                },
              ]}
            >
              {busyProvider === "google" ? (
                <ActivityIndicator color={colors.primaryAccessible} size="small" />
              ) : (
                <Text style={[typography.button, { color: colors.textPrimary }]}>
                  Tiếp tục với Google
                </Text>
              )}
            </Pressable>
          </View>

          {reviewLoginEnabled ? (
            <Pressable
              accessibilityLabel="Đăng nhập tài khoản thẩm định (App Review)"
              accessibilityRole="link"
              disabled={isBusy}
              onPress={() => setReviewerModalVisible(true)}
              style={styles.reviewLinkButton}
            >
              <Text
                style={[
                  typography.label,
                  styles.reviewLinkText,
                  { color: colors.primaryAccessible },
                ]}
              >
                Đăng nhập tài khoản thẩm định (App Review)
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityLabel="Để sau, quay lại khám phá"
            accessibilityRole="button"
            disabled={isBusy}
            onPress={onClose}
            style={styles.dismissButton}
          >
            <Text style={[typography.label, { color: colors.textMuted }]}>Để sau</Text>
          </Pressable>
        </View>
      </View>

      <ReviewerSignInModal
        onClose={() => setReviewerModalVisible(false)}
        onSubmit={handleReviewerSubmit}
        visible={reviewerModalVisible}
      />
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
  buttons: {
    gap: 12,
    marginTop: 4,
  },
  providerButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  reviewLinkButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  reviewLinkText: {
    textDecorationLine: "underline",
    textAlign: "center",
  },
  dismissButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
