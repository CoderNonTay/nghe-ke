import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { authStore } from "../../lib/auth-store";
import { useTheme } from "../../theme/ThemeProvider";

export type DeleteStoriesMode = "remove" | "anonymize";

export interface DeleteAccountPayload {
  readonly stories: DeleteStoriesMode;
  readonly confirm_username: string;
}

/**
 * Kiểm tra điều kiện bật nút Xóa tài khoản (docs/15 S6-03 & account-deletion.service.ts):
 * - Đã chọn 1 trong 2 phương án xử lý truyện (`remove` hoặc `anonymize`).
 * - Ô nhập `confirm_username` khớp chính xác tên tài khoản (không phân biệt chữ hoa/thường).
 */
export function canConfirmAccountDeletion(params: {
  readonly username: string;
  readonly confirmInput: string;
  readonly storiesMode: DeleteStoriesMode | null;
  readonly isSubmitting?: boolean;
}): boolean {
  if (params.isSubmitting) return false;
  if (params.storiesMode !== "remove" && params.storiesMode !== "anonymize") {
    return false;
  }
  const expected = params.username.trim().toLowerCase();
  const actual = params.confirmInput.trim().toLowerCase();
  return expected.length > 0 && actual === expected;
}

export interface DeleteAccountScreenProps {
  readonly username: string;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onDeleteAccount?: (payload: DeleteAccountPayload) => Promise<void>;
  readonly onCancel: () => void;
  readonly onDeleted: () => void;
}

/**
 * Màn hình Xóa tài khoản hai pha (docs/07 mục 5.6, docs/15 S6-03).
 * - Nêu rõ dữ liệu xóa ngay (Pha 1) và dữ liệu đóng băng pháp lý 24 tháng (Pha 2).
 * - Chọn 1 trong 2 chế độ truyện: gỡ bỏ (`remove`) hoặc giữ ẩn danh (`anonymize`).
 * - Chỉ bật nút Xóa khi người dùng nhập khớp `confirm_username` (không phân biệt hoa thường).
 */
export function DeleteAccountScreen({
  username,
  apiClient,
  onDeleteAccount,
  onCancel,
  onDeleted,
}: DeleteAccountScreenProps) {
  const { colors, typography, isDark } = useTheme();
  const [storiesMode, setStoriesMode] = useState<DeleteStoriesMode | null>(null);
  const [confirmInput, setConfirmInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canDelete = canConfirmAccountDeletion({
    username,
    confirmInput,
    storiesMode,
    isSubmitting: submitting,
  });
  const destructiveTextColor = isDark ? colors.background : "#FFFFFF";

  const handleConfirmDelete = async () => {
    if (!canDelete || storiesMode === null) return;
    setSubmitting(true);
    setErrorMessage(null);

    const payload: DeleteAccountPayload = {
      stories: storiesMode,
      confirm_username: confirmInput.trim(),
    };

    try {
      if (onDeleteAccount !== undefined) {
        await onDeleteAccount(payload);
      } else if (apiClient !== undefined) {
        await apiClient.request("/me", {
          method: "DELETE",
          auth: true,
          body: payload,
        });
        await authStore.logout();
      }
      onDeleted();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa thực hiện xóa tài khoản được lúc này. Bạn thử lại nhé.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <TactilePressable
              accessibilityLabel="Quay lại cài đặt quyền riêng tư"
              accessibilityRole="button"
              disabled={submitting}
              onPress={onCancel}
              style={styles.backButton}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                ← Quay lại
              </Text>
            </TactilePressable>
            <Text style={[typography.heading, { color: colors.alertMystery }]}>
              Xóa tài khoản vĩnh viễn
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              Điều gì sẽ xảy ra khi bạn xóa tài khoản?
            </Text>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              • Xóa ngay lập tức: hồ sơ cá nhân, phiên đăng nhập, số dư Đốm Lửa còn lại, Túi Ký Ức, Hộ chiếu Vùng Đất, danh sách theo dõi, chặn, biểu cảm và bình luận của bạn.
            </Text>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              • Lưu trữ pháp lý đóng băng: theo quy định quản lý mạng xã hội tại Việt Nam, hồ sơ định danh tối thiểu được mã hóa và tự động xóa cứng hoàn toàn sau{" "}
              {BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS} tháng. Số điện thoại đã xác thực có thời gian chờ{" "}
              {BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS} ngày trước khi gắn lại cho tài khoản mới.
            </Text>
            <Text style={[typography.bodySemiBold, { color: colors.alertMystery }]}>
              Thao tác này không thể hoàn tác sau khi xác nhận.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              1. Chọn cách xử lý câu chuyện bạn đã đăng
            </Text>

            <TactilePressable
              accessibilityLabel="Gỡ bỏ truyện của tôi"
              accessibilityRole="radio"
              accessibilityState={{
                selected: storiesMode === "remove",
                disabled: submitting,
              }}
              disabled={submitting}
              onPress={() => setStoriesMode("remove")}
              style={[
                styles.optionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    storiesMode === "remove"
                      ? colors.primaryAccessible
                      : colors.border,
                  borderWidth: storiesMode === "remove" ? 1.5 : 1,
                },
              ]}
            >
              <View style={styles.optionHeader}>
                <Text
                  style={[
                    typography.bodySemiBold,
                    { color: colors.textPrimary, flex: 1 },
                  ]}
                >
                  Gỡ bỏ truyện của tôi
                </Text>
                <View
                  style={[
                    styles.radioOuter,
                    {
                      borderColor:
                        storiesMode === "remove"
                          ? colors.primaryAccessible
                          : colors.textMuted,
                    },
                  ]}
                >
                  {storiesMode === "remove" ? (
                    <View
                      style={[
                        styles.radioInner,
                        { backgroundColor: colors.primaryAccessible },
                      ]}
                    />
                  ) : null}
                </View>
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Gỡ sạch bản nháp, bài chờ duyệt và các truyện đã đăng chưa có độc giả mở khóa trả điểm. Riêng truyện đã có người khác mở khóa bằng Đốm Lửa sẽ tự động giữ lại dưới tên “Người kể ẩn danh” để đảm bảo quyền đọc của họ.
              </Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel="Giữ lại truyện dưới tên Người kể ẩn danh"
              accessibilityRole="radio"
              accessibilityState={{
                selected: storiesMode === "anonymize",
                disabled: submitting,
              }}
              disabled={submitting}
              onPress={() => setStoriesMode("anonymize")}
              style={[
                styles.optionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    storiesMode === "anonymize"
                      ? colors.primaryAccessible
                      : colors.border,
                  borderWidth: storiesMode === "anonymize" ? 1.5 : 1,
                },
              ]}
            >
              <View style={styles.optionHeader}>
                <Text
                  style={[
                    typography.bodySemiBold,
                    { color: colors.textPrimary, flex: 1 },
                  ]}
                >
                  Ẩn danh truyện đã xuất bản
                </Text>
                <View
                  style={[
                    styles.radioOuter,
                    {
                      borderColor:
                        storiesMode === "anonymize"
                          ? colors.primaryAccessible
                          : colors.textMuted,
                    },
                  ]}
                >
                  {storiesMode === "anonymize" ? (
                    <View
                      style={[
                        styles.radioInner,
                        { backgroundColor: colors.primaryAccessible },
                      ]}
                    />
                  ) : null}
                </View>
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Truyện đã xuất bản (kể cả truyện đã có người mở khóa trả điểm) tiếp tục ở lại bản đồ dưới tên “Người kể ẩn danh”, hoàn toàn tách khỏi tài khoản của bạn. Bản nháp và bài chưa xuất bản vẫn bị gỡ sạch.
              </Text>
            </TactilePressable>
          </View>

          <View style={styles.section}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              2. Xác nhận tên tài khoản
            </Text>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              Gõ chính xác tên tài khoản{" "}
              <Text
                style={[typography.bodySemiBold, { color: colors.textPrimary }]}
              >
                {username}
              </Text>{" "}
              (không phân biệt chữ hoa hay chữ thường) để bật nút xóa.
            </Text>

            <TextInput
              accessibilityLabel="Nhập lại tên tài khoản để xác nhận xóa"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitting}
              onChangeText={(next) => {
                setConfirmInput(next);
                if (errorMessage !== null) setErrorMessage(null);
              }}
              placeholder={username}
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.input,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surface,
                  borderColor:
                    confirmInput.length > 0 &&
                    confirmInput.trim().toLowerCase() !==
                      username.trim().toLowerCase()
                      ? colors.alertMystery
                      : colors.border,
                },
              ]}
              value={confirmInput}
            />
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
              accessibilityLabel="Giữ lại tài khoản"
              accessibilityRole="button"
              disabled={submitting}
              onPress={onCancel}
              style={[
                styles.secondaryButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>
                Hủy
              </Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel="Xác nhận xóa tài khoản vĩnh viễn"
              accessibilityRole="button"
              accessibilityState={{ disabled: !canDelete, busy: submitting }}
              disabled={!canDelete}
              onPress={() => {
                void handleConfirmDelete();
              }}
              style={[
                styles.deleteButton,
                {
                  backgroundColor: colors.alertMystery,
                  opacity: canDelete ? 1 : 0.4,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={destructiveTextColor} size="small" />
              ) : (
                <Text
                  style={[typography.button, { color: destructiveTextColor }]}
                >
                  Xóa tài khoản
                </Text>
              )}
            </TactilePressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 18,
  },
  header: {
    gap: 6,
  },
  backButton: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "flex-start",
    paddingRight: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  section: {
    gap: 10,
  },
  optionCard: {
    minHeight: 64,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  optionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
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
  },
  deleteButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
