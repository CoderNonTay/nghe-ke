import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useState } from "react";
import {
  ActivityIndicator,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { useTheme } from "../../theme/ThemeProvider";

/** Khớp cột DB `users.referral_code varchar(12)` & `ApplyReferralBodySchema`. */
export const REFERRAL_CODE_MAX_LENGTH = 12;

export interface ReferralCodeValidation {
  readonly normalizedCode: string;
  readonly isValid: boolean;
  readonly error: string | null;
}

/** Kiểm tra sơ bộ mã mời trước khi gửi `POST /me/referral/apply` (docs/15 S5-06). */
export function validateReferralCodeInput(
  rawInput: string,
  ownReferralCode?: string | null,
): ReferralCodeValidation {
  const normalizedCode = rawInput.trim().toUpperCase();
  if (normalizedCode.length === 0) {
    return {
      normalizedCode,
      isValid: false,
      error: null,
    };
  }
  if (normalizedCode.length < 4 || normalizedCode.length > REFERRAL_CODE_MAX_LENGTH) {
    return {
      normalizedCode,
      isValid: false,
      error: `Mã mời thường gồm từ 4 đến ${REFERRAL_CODE_MAX_LENGTH} ký tự chữ và số.`,
    };
  }
  if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
    return {
      normalizedCode,
      isValid: false,
      error: "Mã mời chỉ gồm chữ cái không dấu, chữ số hoặc gạch ngang.",
    };
  }
  if (
    ownReferralCode !== undefined &&
    ownReferralCode !== null &&
    normalizedCode === ownReferralCode.trim().toUpperCase()
  ) {
    return {
      normalizedCode,
      isValid: false,
      error: "Bạn không thể tự nhập mã mời của chính mình.",
    };
  }

  return {
    normalizedCode,
    isValid: true,
    error: null,
  };
}

export interface ReferralInviteCardProps {
  readonly referralCode: string;
  readonly canApplyReferralCode?: boolean;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onApplyCode?: (referralCode: string) => Promise<void>;
  readonly onAppliedSuccess?: (referralCode: string) => void;
}

/**
 * Thẻ mời bạn bè & nhập mã mời (docs/15 S5-06):
 * - Cả hai nhận +40 Đốm Lửa khi người được mời xác thực SĐT và mở khóa truyện đầu tiên.
 * - Giới hạn 10 lượt thưởng/tháng; nhập mã trong 7 ngày đầu kể từ khi tạo tài khoản.
 */
export function ReferralInviteCard({
  referralCode,
  canApplyReferralCode = true,
  apiClient,
  onApplyCode,
  onAppliedSuccess,
}: ReferralInviteCardProps) {
  const { colors, typography, isDark } = useTheme();
  const [inputCode, setInputCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const validation = validateReferralCodeInput(inputCode, referralCode);
  const canSubmit = validation.isValid && !applying && !applied;

  const handleShareInvite = async () => {
    const message = `Cùng mình khám phá chuyện kể quanh bước chân trên Nghe Kể!\nNhập mã mời ${referralCode} trong ${BUSINESS_RULES.REFERRAL_CODE_WINDOW_DAYS} ngày đầu để cả hai cùng nhận +${BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA} Đốm Lửa khi bạn mở khóa câu chuyện đầu tiên.\nhttps://ngheke.vn`;
    try {
      await Share.share({
        title: "Mời bạn cùng nghe chuyện trên Nghe Kể",
        message,
      });
    } catch {
      // Người dùng đóng bảng chia sẻ hoặc thiết bị không hỗ trợ
    }
  };

  const handleApply = async () => {
    if (!canSubmit) return;
    setApplying(true);
    setFeedbackError(null);

    try {
      if (onApplyCode !== undefined) {
        await onApplyCode(validation.normalizedCode);
      } else if (apiClient !== undefined) {
        await apiClient.request("/me/referral/apply", {
          method: "POST",
          auth: true,
          body: { referral_code: validation.normalizedCode },
        });
      }
      setApplied(true);
      onAppliedSuccess?.(validation.normalizedCode);
    } catch (error) {
      setFeedbackError(
        error instanceof ApiClientError
          ? error.userMessage
          : "Không áp dụng được mã mời lúc này. Bạn kiểm tra lại mã rồi thử lại nhé.",
      );
    } finally {
      setApplying(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[typography.subheading, { color: colors.textPrimary }]}>
        Mời bạn cùng nghe chuyện
      </Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>
        Tặng nhau +{BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA} Đốm Lửa khi bạn bè xác thực số điện thoại và mở khóa câu chuyện đầu tiên (tối đa{" "}
        {BUSINESS_RULES.REFERRAL_MONTHLY_INVITE_LIMIT} lượt/tháng).
      </Text>

      <View
        style={[
          styles.codeBox,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.codeMeta}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Mã mời của bạn
          </Text>
          <Text style={[typography.heading, { color: colors.primaryAccessible }]}>
            {referralCode}
          </Text>
        </View>

        <TactilePressable
          accessibilityLabel={`Chia sẻ mã mời ${referralCode}`}
          accessibilityRole="button"
          onPress={() => {
            void handleShareInvite();
          }}
          style={[
            styles.shareButton,
            { backgroundColor: colors.primaryAccessible },
          ]}
        >
          <Text style={[typography.label, { color: primaryButtonTextColor }]}>
            Chia sẻ mã
          </Text>
        </TactilePressable>
      </View>

      {canApplyReferralCode ? (
        <View style={[styles.applySection, { borderTopColor: colors.border }]}>
          <Text style={[typography.label, { color: colors.textPrimary }]}>
            Bạn có mã mời từ người quen?
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Áp dụng trong vòng {BUSINESS_RULES.REFERRAL_CODE_WINDOW_DAYS} ngày kể từ khi tạo tài khoản.
          </Text>

          {applied ? (
            <Text style={[typography.bodySemiBold, { color: colors.secondaryField }]}>
              Đã gắn mã mời thành công! Xác thực số điện thoại và mở khóa truyện đầu tiên để cả hai nhận +{BUSINESS_RULES.REFERRAL_REWARD_DOM_LUA} Đốm Lửa nhé.
            </Text>
          ) : (
            <>
              <View style={styles.applyRow}>
                <TextInput
                  accessibilityLabel="Nhập mã mời từ bạn bè"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!applying}
                  maxLength={12}
                  onChangeText={(next) => {
                    setInputCode(next);
                    if (feedbackError !== null) setFeedbackError(null);
                  }}
                  placeholder="Ví dụ: NGHEKE42"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.body,
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.background,
                      borderColor:
                        validation.error !== null || feedbackError !== null
                          ? colors.alertMystery
                          : colors.border,
                    },
                  ]}
                  value={inputCode}
                />

                <TactilePressable
                  accessibilityLabel="Áp dụng mã mời"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canSubmit, busy: applying }}
                  disabled={!canSubmit}
                  onPress={() => {
                    void handleApply();
                  }}
                  style={[
                    styles.applyButton,
                    {
                      backgroundColor: colors.primaryAccessible,
                      opacity: canSubmit ? 1 : 0.45,
                    },
                  ]}
                >
                  {applying ? (
                    <ActivityIndicator
                      color={primaryButtonTextColor}
                      size="small"
                    />
                  ) : (
                    <Text
                      style={[
                        typography.label,
                        { color: primaryButtonTextColor },
                      ]}
                    >
                      Áp dụng
                    </Text>
                  )}
                </TactilePressable>
              </View>

              {validation.error !== null ? (
                <Text
                  accessibilityRole="alert"
                  style={[typography.caption, { color: colors.alertMystery }]}
                >
                  {validation.error}
                </Text>
              ) : null}

              {feedbackError !== null ? (
                <Text
                  accessibilityRole="alert"
                  style={[typography.caption, { color: colors.alertMystery }]}
                >
                  {feedbackError}
                </Text>
              ) : null}
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  codeBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  codeMeta: {
    flex: 1,
    gap: 2,
  },
  shareButton: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  applySection: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 8,
  },
  applyRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  input: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  applyButton: {
    minHeight: 46,
    minWidth: 88,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
