import { ErrorBodySchema } from "@nghe-ke/shared";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { getErrorMessage, isKnownErrorCode } from "../../i18n/error-messages";
import { ApiClientError } from "../../lib/api-client";
import { authStore, POLICY_VERSIONS, parseMeProfile } from "../../lib/auth-store";
import { getEnv } from "../../lib/env";
import {
  bindRuntimeApiConfigStorage,
  clearRuntimeApiUrl,
  getEffectiveApiBaseUrl,
  isNonProdRuntime,
  setRuntimeApiUrl,
  validateRuntimeApiUrl,
} from "../../lib/runtime-api-config";
import { storage as appStorage } from "../../lib/storage";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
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

const DEFAULT_STAGING_REVIEWER_EMAIL = "reviewer@ngheke.vn";
const DEFAULT_STAGING_REVIEWER_CODE = "NGHEKE-DEMO-2026";
const STAGING_LOGIN_TIMEOUT_MS = 2_500;

try {
  bindRuntimeApiConfigStorage(appStorage);
  authStore.bindPersistenceStorage(appStorage);
} catch {
  // Bỏ qua trong môi trường test Node không có MMKV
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
 * Tấm trượt đăng nhập Editorial Field Monograph của Nghe Kể (docs/07 mục 5.1, docs/15 S1-06 & S6-07):
 * - Ở môi trường non-prod (`__DEV__` / `preview`): tự đủ tính năng ngay trên cả 6 màn hình:
 *   + Nhập địa chỉ máy chủ API LAN (`http://192.168.x.x:4000/api/v1`) và lưu vào runtime config.
 *   + Đăng nhập bản thử nghiệm qua `POST /auth/reviewer-login` (timeout 2,5 giây).
 *   + Nếu không kết nối được PC, người dùng vẫn vào ngay chế độ cục bộ (`sandbox`) chỉ bằng 1 chạm.
 * - Khi có OAuth callback (`onGoogleSignIn` / `onAppleSignIn`), bắt buộc đánh dấu đồng ý điều khoản trước.
 */
export function SignInSheet({
  visible,
  onClose,
  reviewLoginEnabled = false,
  title = "Đăng nhập để tiếp tục",
  subtitle = "Bạn luôn có thể xem bản đồ và đọc thử mà không cần tài khoản. Đăng nhập để giữ Đốm Lửa, Túi Ký Ức và Hộ chiếu 34 tỉnh/thành của riêng mình.",
  onGoogleSignIn,
  onAppleSignIn,
  onReviewerSignIn,
}: SignInSheetProps) {
  const { colors, typography, isDark } = useTheme();
  const layers = isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const nonProd = isNonProdRuntime();

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [busyMode, setBusyMode] = useState<"google" | "apple" | "staging" | "sandbox" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lanFailedOfferSandbox, setLanFailedOfferSandbox] = useState(false);
  const [reviewerModalVisible, setReviewerModalVisible] = useState(false);

  const [lanUrlInput, setLanUrlInput] = useState(() =>
    nonProd ? getEffectiveApiBaseUrl() : "",
  );
  const [stagingCode, setStagingCode] = useState(DEFAULT_STAGING_REVIEWER_CODE);

  useEffect(() => {
    if (visible) {
      if (nonProd) {
        setLanUrlInput(getEffectiveApiBaseUrl());
      }
      setLanFailedOfferSandbox(false);
    } else {
      setBusyMode(null);
      setErrorMessage(null);
      setLanFailedOfferSandbox(false);
      setReviewerModalVisible(false);
    }
  }, [visible, nonProd]);

  const isBusy = busyMode !== null;
  const buttonsEnabled = consentAccepted && !isBusy;
  const showAppleButton = Platform.OS === "ios" && onAppleSignIn !== undefined;
  const showGoogleButton = onGoogleSignIn !== undefined;
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const consentPayload: PolicyConsentPayload = {
    accepted_terms_version: POLICY_VERSIONS.TERMS,
    accepted_privacy_version: POLICY_VERSIONS.PRIVACY,
  };

  const runProviderSignIn = async (
    provider: "google" | "apple",
    handler?: (consent: PolicyConsentPayload) => Promise<OAuthSignInOutcome>,
  ) => {
    if (!consentAccepted || isBusy || handler === undefined) return;

    setBusyMode(provider);
    setErrorMessage(null);
    setLanFailedOfferSandbox(false);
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
      setBusyMode(null);
    }
  };

  const handleStagingApiLogin = async () => {
    if (isBusy) return;
    setErrorMessage(null);
    setLanFailedOfferSandbox(false);

    const trimmedUrl = lanUrlInput.trim();
    const validation = validateRuntimeApiUrl(trimmedUrl);
    if (!validation.ok) {
      setErrorMessage(validation.errorMessage);
      return;
    }

    const trimmedCode = stagingCode.trim();
    if (trimmedCode.length === 0) {
      setErrorMessage("Vui lòng nhập mã thử nghiệm (mặc định: NGHEKE-DEMO-2026).");
      return;
    }

    try {
      const defaultUrl = getEnv().apiUrl;
      if (validation.url === defaultUrl) {
        clearRuntimeApiUrl();
      } else {
        setRuntimeApiUrl(validation.url);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Không lưu được địa chỉ máy chủ API.");
      return;
    }

    setBusyMode("staging");
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, STAGING_LOGIN_TIMEOUT_MS);

    try {
      const response = await fetch(`${validation.url}/auth/reviewer-login`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: DEFAULT_STAGING_REVIEWER_EMAIL,
          code: trimmedCode,
        }),
        signal: controller.signal,
      });

      const rawText = await response.text();
      let json: unknown;
      try {
        json = rawText.trim().length > 0 ? JSON.parse(rawText) : undefined;
      } catch {
        json = undefined;
      }

      if (!response.ok) {
        const parsedErr = ErrorBodySchema.safeParse(json);
        if (parsedErr.success && isKnownErrorCode(parsedErr.data.error.code)) {
          setErrorMessage(getErrorMessage(parsedErr.data.error.code));
        } else {
          setErrorMessage("Máy chủ chưa chấp nhận mã thử nghiệm này. Bạn kiểm tra lại nhé.");
        }
        return;
      }

      const data = json as Record<string, unknown> | undefined;
      if (
        !data ||
        typeof data.access_token !== "string" ||
        typeof data.refresh_token !== "string"
      ) {
        setErrorMessage("Phản hồi đăng nhập từ máy chủ chưa hợp lệ.");
        return;
      }

      const user = parseMeProfile(data.user);
      setConsentAccepted(true);
      await authStore.setSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        user,
        sessionMode: "api",
      });
      onClose();
    } catch {
      setLanFailedOfferSandbox(true);
      setErrorMessage(
        "Không kết nối được tới máy chủ API LAN trong 2,5 giây. Bạn có thể kiểm tra lại IP hoặc chạm nút bên dưới để vào ngay chế độ cục bộ.",
      );
    } finally {
      clearTimeout(timer);
      setBusyMode(null);
    }
  };

  const handleEnterLocalSandbox = async () => {
    if (isBusy) return;
    setBusyMode("sandbox");
    setErrorMessage(null);
    setLanFailedOfferSandbox(false);
    try {
      setConsentAccepted(true);
      await authStore.setSandboxSession();
      onClose();
    } finally {
      setBusyMode(null);
    }
  };

  const handleResetLanUrl = () => {
    clearRuntimeApiUrl();
    setLanUrlInput(getEffectiveApiBaseUrl());
    setErrorMessage(null);
    setLanFailedOfferSandbox(false);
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
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.overlay}
      >
        <Pressable
          accessibilityLabel="Đóng tấm đăng nhập"
          accessibilityRole="button"
          onPress={onClose}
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

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
              TÀI KHOẢN NGHE KỂ
            </Text>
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

            {errorMessage !== null ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: layers.crimsonTint,
                    borderColor: layers.crimsonBorder,
                  },
                ]}
              >
                <Text style={[typography.caption, { color: colors.alertMystery }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {nonProd ? (
              <View
                style={[
                  styles.stagingCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: lanFailedOfferSandbox ? layers.amberBorder : layers.hairline,
                  },
                ]}
              >
                <View style={styles.stagingHeader}>
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    Kiểm thử bản Staging / LAN
                  </Text>
                  <Pressable
                    accessibilityLabel="Khôi phục địa chỉ máy chủ mặc định"
                    accessibilityRole="button"
                    disabled={isBusy}
                    onPress={handleResetLanUrl}
                    style={styles.resetChip}
                  >
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      Mặc định
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>
                    Máy chủ API thử nghiệm (LAN)
                  </Text>
                  <TextInput
                    accessibilityLabel="Máy chủ API thử nghiệm LAN"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isBusy}
                    keyboardType="url"
                    onChangeText={(text) => {
                      setLanUrlInput(text);
                      if (errorMessage !== null) setErrorMessage(null);
                    }}
                    placeholder="http://192.168.1.25:4000/api/v1"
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
                    value={lanUrlInput}
                  />
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    Gợi ý: http://192.168.x.x:4000/api/v1 (khi chạy demo API trên PC cùng Wi-Fi)
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>
                    Mã thẩm định thử nghiệm
                  </Text>
                  <TextInput
                    accessibilityLabel="Mã thẩm định thử nghiệm"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isBusy}
                    onChangeText={setStagingCode}
                    placeholder={DEFAULT_STAGING_REVIEWER_CODE}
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
                    value={stagingCode}
                  />
                </View>

                <TactilePressable
                  accessibilityLabel="Đăng nhập bản thử nghiệm"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isBusy, busy: busyMode === "staging" }}
                  disabled={isBusy}
                  onPress={() => {
                    void handleStagingApiLogin();
                  }}
                  style={[
                    styles.primaryAction,
                    {
                      backgroundColor: colors.primaryAccessible,
                      opacity: isBusy && busyMode !== "staging" ? 0.55 : 1,
                    },
                  ]}
                >
                  {busyMode === "staging" ? (
                    <ActivityIndicator color={primaryButtonTextColor} size="small" />
                  ) : (
                    <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                      Đăng nhập bản thử nghiệm
                    </Text>
                  )}
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel="Vào ngay chế độ cục bộ không cần mạng"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isBusy, busy: busyMode === "sandbox" }}
                  disabled={isBusy}
                  onPress={() => {
                    void handleEnterLocalSandbox();
                  }}
                  style={[
                    styles.sandboxAction,
                    {
                      backgroundColor: lanFailedOfferSandbox
                        ? layers.amberTint
                        : colors.background,
                      borderColor: lanFailedOfferSandbox
                        ? colors.primaryAccessible
                        : layers.amberBorder,
                    },
                  ]}
                >
                  {busyMode === "sandbox" ? (
                    <ActivityIndicator color={colors.primaryAccessible} size="small" />
                  ) : (
                    <Text style={[typography.button, { color: colors.primaryAccessible }]}>
                      Vào ngay chế độ cục bộ (Không cần mạng)
                    </Text>
                  )}
                </TactilePressable>
              </View>
            ) : null}

            {showAppleButton || showGoogleButton ? (
              <View style={styles.buttons}>
                {!consentAccepted ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    Hãy đánh dấu đồng ý điều khoản ở trên để bật nút đăng nhập.
                  </Text>
                ) : null}

                {showAppleButton ? (
                  <TactilePressable
                    accessibilityLabel="Tiếp tục với Apple"
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: !buttonsEnabled,
                      busy: busyMode === "apple",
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
                    {busyMode === "apple" ? (
                      <ActivityIndicator color={appleFg} size="small" />
                    ) : (
                      <Text style={[typography.button, { color: appleFg }]}>
                        Tiếp tục với Apple
                      </Text>
                    )}
                  </TactilePressable>
                ) : null}

                {showGoogleButton ? (
                  <TactilePressable
                    accessibilityLabel="Tiếp tục với Google"
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: !buttonsEnabled,
                      busy: busyMode === "google",
                    }}
                    disabled={!buttonsEnabled}
                    onPress={() => {
                      void runProviderSignIn("google", onGoogleSignIn);
                    }}
                    style={[
                      styles.providerButton,
                      {
                        backgroundColor: colors.surface,
                        borderColor: layers.hairline,
                        opacity: buttonsEnabled ? 1 : 0.45,
                      },
                    ]}
                  >
                    {busyMode === "google" ? (
                      <ActivityIndicator color={colors.primaryAccessible} size="small" />
                    ) : (
                      <Text style={[typography.button, { color: colors.textPrimary }]}>
                        Tiếp tục với Google
                      </Text>
                    )}
                  </TactilePressable>
                ) : null}
              </View>
            ) : !nonProd ? (
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Đăng nhập Google / Apple đang chờ gắn cấu hình khóa xác thực.
              </Text>
            ) : null}

            {reviewLoginEnabled && onReviewerSignIn !== undefined ? (
              <TactilePressable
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
              </TactilePressable>
            ) : null}

            <TactilePressable
              accessibilityLabel="Để sau, quay lại khám phá"
              accessibilityRole="button"
              disabled={isBusy}
              onPress={onClose}
              style={styles.dismissButton}
            >
              <Text style={[typography.label, { color: colors.textMuted }]}>Để sau</Text>
            </TactilePressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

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
  },
  sheet: {
    maxHeight: "90%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: RADII.full,
    alignSelf: "center",
    marginBottom: 10,
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 8,
  },
  errorBanner: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
  },
  stagingCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  stagingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  resetChip: {
    minHeight: 32,
    paddingHorizontal: 8,
    justifyContent: "center",
  },
  fieldGroup: {
    gap: 6,
  },
  input: {
    minHeight: 46,
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  primaryAction: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  sandboxAction: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  buttons: {
    gap: 10,
    marginTop: 2,
  },
  providerButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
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
