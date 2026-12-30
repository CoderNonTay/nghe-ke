import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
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
import { analyticsQueue } from "../../lib/analytics-queue";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { requireAuth } from "../auth/requireAuth";

export type ReportTargetType = "STORY" | "COMMENT" | "USER";

export type ReportReasonCode =
  | "ABOUT_ME_OR_MY_PLACE"
  | "DEFAMATION"
  | "ILLEGAL"
  | "PLAGIARISM"
  | "AI_SLOP"
  | "WRONG_LOCATION"
  | "FACT_CORRECTION"
  | "SPAM"
  | "OTHER";

export interface ReportReasonOption {
  readonly code: ReportReasonCode;
  readonly label: string;
  readonly description: string;
  readonly isUrgent?: boolean;
  readonly targets: readonly ReportTargetType[];
}

export const URGENT_CONTACT_URL = "https://ngheke.vn/lien-he-khan";
const REPORT_NOTE_MAX_CHARS = 1000;

/**
 * Danh sách lý do báo cáo khớp bảng `reports` (docs/06a & docs/07 mục 5.5, docs/15 S5-04).
 * Lý do khẩn `ABOUT_ME_OR_MY_PLACE` luôn nằm đầu danh sách cho truyện.
 */
export const REPORT_REASONS: readonly ReportReasonOption[] = [
  {
    code: "ABOUT_ME_OR_MY_PLACE",
    label: "Liên quan đến tôi / nơi ở của tôi",
    description:
      "Nội dung sẽ được tạm ẩn ngay lập tức khỏi bản đồ trong lúc Ban quản trị xem xét.",
    isUrgent: true,
    targets: ["STORY", "COMMENT", "USER"],
  },
  {
    code: "DEFAMATION",
    label: "Bôi nhọ, xâm phạm đời tư cá nhân",
    description: "Nêu thông tin cá nhân, số nhà, tên người kèm điều tiếng tiêu cực.",
    targets: ["STORY", "COMMENT", "USER"],
  },
  {
    code: "ILLEGAL",
    label: "Vi phạm pháp luật hoặc chủ quyền",
    description: "Nội dung kích động, mê tín trục lợi hoặc thông tin sai lệch chủ quyền.",
    targets: ["STORY", "COMMENT", "USER"],
  },
  {
    code: "WRONG_LOCATION",
    label: "Gắn nhầm địa điểm thực tế",
    description: "Câu chuyện không đúng với phường/xã hoặc vị trí được ghim.",
    targets: ["STORY"],
  },
  {
    code: "FACT_CORRECTION",
    label: "Góp ý đính chính tư liệu",
    description: "Chi tiết lịch sử, mốc thời gian hoặc tên địa danh cần hiệu đính.",
    targets: ["STORY"],
  },
  {
    code: "PLAGIARISM",
    label: "Sao chép từ nguồn khác",
    description: "Nội dung trùng lặp hoặc lấy nguyên văn tác phẩm của người khác.",
    targets: ["STORY", "COMMENT"],
  },
  {
    code: "AI_SLOP",
    label: "Nội dung sinh máy móc, sáo rỗng",
    description: "Bài viết thiếu tính chân thực hoặc lặp công thức.",
    targets: ["STORY"],
  },
  {
    code: "SPAM",
    label: "Tin rác, đường dẫn ngoài không phù hợp",
    description: "Chèn số điện thoại, liên kết lạ hoặc nội dung lặp lại gây phiền.",
    targets: ["STORY", "COMMENT", "USER"],
  },
  {
    code: "OTHER",
    label: "Lý do khác",
    description: "Mô tả ngắn gọn vấn đề bạn gặp phải ở ô bên dưới.",
    targets: ["STORY", "COMMENT", "USER"],
  },
] as const;

export function isUrgentReportReason(code: ReportReasonCode): boolean {
  return code === "ABOUT_ME_OR_MY_PLACE";
}

export function getReasonsForTarget(
  targetType: ReportTargetType,
): readonly ReportReasonOption[] {
  return REPORT_REASONS.filter((item) => item.targets.includes(targetType));
}

export interface ReportSubmissionPayload {
  readonly target_type: ReportTargetType;
  readonly target_id: string;
  readonly reason_code: ReportReasonCode;
  readonly note: string | null;
}

export interface ReportSubmissionResult {
  readonly story_auto_hidden?: boolean;
  readonly comment_auto_hidden?: boolean;
}

/** Chỉ xóa thẻ truyện khỏi feed / báo "đã tự tạm ẩn" khi API thực sự trả `story_auto_hidden === true`. */
export function shouldAutoHideReportedStory(
  result?: ReportSubmissionResult | null,
): boolean {
  return result?.story_auto_hidden === true;
}

export interface ReportSheetProps {
  readonly visible: boolean;
  readonly targetType: ReportTargetType;
  readonly targetId: string;
  readonly targetTitle?: string;
  readonly onClose: () => void;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onSubmitReport?: (
    payload: ReportSubmissionPayload,
  ) => Promise<ReportSubmissionResult | undefined>;
  readonly onReported?: (
    reasonCode: ReportReasonCode,
    result?: ReportSubmissionResult,
  ) => void;
  readonly onRequireAuth?: (action: () => void | Promise<void>) => boolean;
}

/**
 * Tấm trượt báo cáo nội dung (docs/07 mục 5.5, docs/15 S5-04).
 * Đặt lý do khẩn `ABOUT_ME_OR_MY_PLACE` ngay đầu danh sách với chú thích tạm ẩn ngay.
 */
export function ReportSheet({
  visible,
  targetType,
  targetId,
  targetTitle,
  onClose,
  apiClient,
  onSubmitReport,
  onReported,
  onRequireAuth = requireAuth,
}: ReportSheetProps) {
  const { colors, typography, isDark } = useTheme();
  const reasons = getReasonsForTarget(targetType);
  const [selectedReason, setSelectedReason] = useState<ReportReasonCode | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedReason, setSubmittedReason] = useState<ReportReasonCode | null>(null);
  const [storyAutoHidden, setStoryAutoHidden] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setSelectedReason(null);
      setNote("");
      setSubmitting(false);
      setSubmittedReason(null);
      setStoryAutoHidden(false);
      setErrorMessage(null);
    }
  }, [visible]);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const canSubmit = selectedReason !== null && !submitting;

  const performSubmit = async () => {
    if (selectedReason === null || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    const payload: ReportSubmissionPayload = {
      target_type: targetType,
      target_id: targetId,
      reason_code: selectedReason,
      note: note.trim().length > 0 ? note.trim().slice(0, REPORT_NOTE_MAX_CHARS) : null,
    };

    try {
      let apiResult: ReportSubmissionResult | undefined;
      if (onSubmitReport !== undefined) {
        const res = await onSubmitReport(payload);
        if (res !== undefined && res !== null && typeof res === "object") {
          apiResult = res;
        }
      } else if (apiClient !== undefined) {
        apiResult = await apiClient.request<ReportSubmissionResult>("/reports", {
          method: "POST",
          auth: true,
          body: payload,
        });
      }

      analyticsQueue.track("report_submitted", {
        target_type: targetType,
        reason_code: selectedReason,
      });

      const autoHidden = shouldAutoHideReportedStory(apiResult);
      setStoryAutoHidden(autoHidden);
      setSubmittedReason(selectedReason);
      onReported?.(selectedReason, {
        story_auto_hidden: autoHidden,
        comment_auto_hidden: apiResult?.comment_auto_hidden === true,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa gửi được báo cáo lúc này. Bạn thử lại sau ít phút nhé.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePressSubmit = () => {
    if (!canSubmit) return;
    onRequireAuth(() => performSubmit());
  };

  const handleOpenUrgentWeb = () => {
    void Linking.openURL(URGENT_CONTACT_URL).catch(() => undefined);
  };

  const targetLabel =
    targetType === "STORY"
      ? "câu chuyện"
      : targetType === "COMMENT"
        ? "bình luận"
        : "tài khoản";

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
          accessibilityLabel="Đóng tấm báo cáo"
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
            ELEVATION.sheet,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          {submittedReason !== null ? (
            <View style={styles.doneBox}>
              <Text style={[typography.heading, { color: colors.textPrimary }]}>
                Đã ghi nhận phản ánh của bạn
              </Text>
              <Text style={[typography.body, { color: colors.textMuted }]}>
                {storyAutoHidden
                  ? "Câu chuyện đã được tự tạm ẩn khỏi bản đồ và bảng tin. Ban quản trị sẽ xem xét trong vòng 24 giờ."
                  : "Cảm ơn bạn. Chúng tôi sẽ xem xét trong vòng 24 giờ."}
              </Text>
              <TactilePressable
                accessibilityLabel="Đóng thông báo báo cáo"
                accessibilityRole="button"
                onPress={onClose}
                style={[
                  styles.primaryButton,
                  { backgroundColor: colors.primaryAccessible },
                ]}
              >
                <Text
                  style={[typography.button, { color: primaryButtonTextColor }]}
                >
                  Đóng
                </Text>
              </TactilePressable>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[typography.heading, { color: colors.textPrimary }]}>
                Báo cáo {targetLabel}
              </Text>
              {targetTitle ? (
                <Text
                  numberOfLines={2}
                  style={[typography.caption, { color: colors.textMuted }]}
                >
                  Đang phản ánh: {targetTitle}
                </Text>
              ) : null}

              <View style={styles.reasonList}>
                {reasons.map((item) => {
                  const isSelected = selectedReason === item.code;
                  const urgentBorder = item.isUrgent
                    ? colors.alertMystery
                    : colors.border;

                  return (
                    <TactilePressable
                      accessibilityLabel={`${item.label}. ${item.description}`}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected, disabled: submitting }}
                      disabled={submitting}
                      key={item.code}
                      onPress={() => {
                        setSelectedReason(item.code);
                        setErrorMessage(null);
                      }}
                      style={[
                        styles.reasonItem,
                        {
                          backgroundColor: colors.surface,
                          borderColor: isSelected
                            ? item.isUrgent
                              ? colors.alertMystery
                              : colors.primaryAccessible
                            : urgentBorder,
                          borderWidth: isSelected || item.isUrgent ? 1.5 : 1,
                        },
                      ]}
                    >
                      <View style={styles.reasonHeader}>
                        <Text
                          style={[
                            typography.bodySemiBold,
                            {
                              color: item.isUrgent
                                ? colors.alertMystery
                                : colors.textPrimary,
                              flex: 1,
                            },
                          ]}
                        >
                          {item.isUrgent ? "KHẨN · " : ""}
                          {item.label}
                        </Text>
                        <View
                          style={[
                            styles.radioOuter,
                            {
                              borderColor: isSelected
                                ? item.isUrgent
                                  ? colors.alertMystery
                                  : colors.primaryAccessible
                                : colors.textMuted,
                            },
                          ]}
                        >
                          {isSelected ? (
                            <View
                              style={[
                                styles.radioInner,
                                {
                                  backgroundColor: item.isUrgent
                                    ? colors.alertMystery
                                    : colors.primaryAccessible,
                                },
                              ]}
                            />
                          ) : null}
                        </View>
                      </View>
                      <Text
                        style={[typography.caption, { color: colors.textMuted }]}
                      >
                        {item.description}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>

              <View style={styles.noteGroup}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  Ghi chú thêm (không bắt buộc)
                </Text>
                <TextInput
                  accessibilityLabel="Ghi chú thêm cho báo cáo"
                  editable={!submitting}
                  maxLength={REPORT_NOTE_MAX_CHARS}
                  multiline
                  numberOfLines={3}
                  onChangeText={setNote}
                  placeholder="Bạn có thể chia sẻ thêm chi tiết để Ban quản trị xử lý nhanh hơn..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.body,
                    styles.noteInput,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  textAlignVertical="top"
                  value={note}
                />
              </View>

              <TactilePressable
                accessibilityLabel="Mở trang liên hệ khẩn khi chưa có tài khoản xác thực"
                accessibilityRole="link"
                onPress={handleOpenUrgentWeb}
                style={styles.urgentLinkButton}
              >
                <Text
                  style={[
                    typography.caption,
                    styles.underlineText,
                    { color: colors.primaryAccessible },
                  ]}
                >
                  Chưa xác thực số điện thoại nhưng cần gỡ khẩn chuyện về nhà bạn? Mở trang Liên hệ khẩn
                </Text>
              </TactilePressable>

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
                  accessibilityLabel="Hủy báo cáo"
                  accessibilityRole="button"
                  disabled={submitting}
                  onPress={onClose}
                  style={[
                    styles.secondaryButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[typography.button, { color: colors.textPrimary }]}
                  >
                    Hủy
                  </Text>
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel="Gửi báo cáo"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canSubmit, busy: submitting }}
                  disabled={!canSubmit}
                  onPress={handlePressSubmit}
                  style={[
                    styles.primaryButton,
                    {
                      backgroundColor:
                        selectedReason === "ABOUT_ME_OR_MY_PLACE"
                          ? colors.alertMystery
                          : colors.primaryAccessible,
                      opacity: canSubmit ? 1 : 0.45,
                    },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator
                      color={primaryButtonTextColor}
                      size="small"
                    />
                  ) : (
                    <Text
                      style={[
                        typography.button,
                        { color: primaryButtonTextColor },
                      ]}
                    >
                      Gửi báo cáo
                    </Text>
                  )}
                </TactilePressable>
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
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
    backgroundColor: SURFACE_LAYERS.day.scrim,
  },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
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
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 12,
  },
  doneBox: {
    gap: 14,
    paddingVertical: 12,
  },
  reasonList: {
    gap: 10,
  },
  reasonItem: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  reasonHeader: {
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
  noteGroup: {
    gap: 6,
  },
  noteInput: {
    minHeight: 84,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  urgentLinkButton: {
    minHeight: 44,
    justifyContent: "center",
  },
  underlineText: {
    textDecorationLine: "underline",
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
    paddingHorizontal: 14,
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
});
