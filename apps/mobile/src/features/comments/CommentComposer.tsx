import {
  BUSINESS_RULES,
  checkCommentHardRules,
  type HardRuleIssue,
} from "@nghe-ke/shared";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { analyticsQueue } from "../../lib/analytics-queue";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { generateUuidV4 } from "../../lib/uuid";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { requireAuth } from "../auth/requireAuth";

export type CommentZone = "public" | "spoiler";

export interface CommentValidationResult {
  readonly canSubmit: boolean;
  readonly trimmedBody: string;
  readonly issues: readonly HardRuleIssue[];
  readonly lockedReason: string | null;
  readonly lengthError: string | null;
}

/**
 * Kiểm tra bình luận ngay trên máy trước khi gửi lên server (docs/15 S5-03):
 * - Chặn gửi vào tầng `spoiler` khi truyện chưa được mở khóa.
 * - Kiểm tra giới hạn ký tự từ `BUSINESS_RULES.COMMENT_MAX_CHARS`.
 * - Chạy `checkCommentHardRules` từ `@nghe-ke/shared` để báo ngay SĐT, liên kết ngoài, chửi thề, địa chỉ bôi nhọ.
 */
export function validateCommentDraft(params: {
  readonly body: string;
  readonly zone: CommentZone;
  readonly isUnlocked: boolean;
}): CommentValidationResult {
  const trimmedBody = params.body.normalize("NFC").trim();

  if (params.zone === "spoiler" && !params.isUnlocked) {
    return {
      canSubmit: false,
      trimmedBody,
      issues: [],
      lockedReason:
        "Hãy mở khóa câu chuyện này để tham gia bàn luận sau khi đọc nhé.",
      lengthError: null,
    };
  }

  if (trimmedBody.length === 0) {
    return {
      canSubmit: false,
      trimmedBody,
      issues: [],
      lockedReason: null,
      lengthError: null,
    };
  }

  if (trimmedBody.length > BUSINESS_RULES.COMMENT_MAX_CHARS) {
    return {
      canSubmit: false,
      trimmedBody,
      issues: [],
      lockedReason: null,
      lengthError: `Bình luận tối đa ${BUSINESS_RULES.COMMENT_MAX_CHARS} ký tự.`,
    };
  }

  const issues = checkCommentHardRules(trimmedBody);
  return {
    canSubmit: issues.length === 0,
    trimmedBody,
    issues,
    lockedReason: null,
    lengthError: null,
  };
}

export interface CommentSubmitPayload {
  readonly body: string;
  readonly is_spoiler_zone: boolean;
  readonly parent_id: string | null;
}

export interface CommentComposerProps {
  readonly storyId: string;
  readonly zone: CommentZone;
  readonly isUnlocked: boolean;
  readonly replyTo?: {
    readonly id: string;
    readonly authorName: string;
  } | null;
  readonly onCancelReply?: () => void;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onSubmitComment?: (
    payload: CommentSubmitPayload,
    idempotencyKey: string,
  ) => Promise<unknown>;
  readonly onSubmitted?: (created: unknown) => void;
  readonly onRequireAuth?: (action: () => void | Promise<void>) => boolean;
  readonly onRequirePhoneVerification?: () => void;
}

export interface PendingIdempotencyEntry {
  readonly fingerprint: string;
  readonly key: string;
}

/** Sinh UUID v4 chuẩn RFC 4122 cho header `Idempotency-Key` của `POST /stories/:id/comments`. */
export function makeCommentIdempotencyKey(): string {
  return generateUuidV4();
}

/**
 * Giữ nguyên cùng một UUID v4 khi retry gửi lại cùng một bình luận (cùng truyện, tầng, cha và nội dung);
 * chỉ sinh UUID mới khi nội dung/ngữ cảnh thay đổi hoặc sau khi gửi thành công.
 */
export function resolveCommentIdempotencyKey(
  current: PendingIdempotencyEntry | null,
  params: {
    readonly storyId: string;
    readonly zone: CommentZone;
    readonly parentId: string | null;
    readonly trimmedBody: string;
  },
): PendingIdempotencyEntry {
  const fingerprint = JSON.stringify([
    params.storyId,
    params.zone,
    params.parentId ?? "",
    params.trimmedBody,
  ]);
  if (current !== null && current.fingerprint === fingerprint) {
    return current;
  }
  return {
    fingerprint,
    key: makeCommentIdempotencyKey(),
  };
}

/**
 * Ô soạn bình luận tích hợp kiểm tra luật cứng tức thì `checkCommentHardRules` (docs/15 S5-03).
 */
export function CommentComposer({
  storyId,
  zone,
  isUnlocked,
  replyTo = null,
  onCancelReply,
  apiClient,
  onSubmitComment,
  onSubmitted,
  onRequireAuth = requireAuth,
  onRequirePhoneVerification,
}: CommentComposerProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const pendingIdempotencyRef = useRef<PendingIdempotencyEntry | null>(null);

  const validation = validateCommentDraft({ body, zone, isUnlocked });
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const canSend = validation.canSubmit && !submitting;

  if (zone === "spoiler" && !isUnlocked) {
    return null;
  }

  const executeSend = async () => {
    const latest = validateCommentDraft({ body, zone, isUnlocked });
    if (!latest.canSubmit || submitting) return;

    setSubmitting(true);
    setServerError(null);

    const payload: CommentSubmitPayload = {
      body: latest.trimmedBody,
      is_spoiler_zone: zone === "spoiler",
      parent_id: replyTo?.id ?? null,
    };
    const nextEntry = resolveCommentIdempotencyKey(pendingIdempotencyRef.current, {
      storyId,
      zone,
      parentId: payload.parent_id,
      trimmedBody: payload.body,
    });
    pendingIdempotencyRef.current = nextEntry;
    const idempotencyKey = nextEntry.key;

    try {
      let created: unknown = null;
      if (onSubmitComment !== undefined) {
        created = await onSubmitComment(payload, idempotencyKey);
      } else if (apiClient !== undefined) {
        created = await apiClient.request(
          `/stories/${encodeURIComponent(storyId)}/comments`,
          {
            method: "POST",
            auth: true,
            idempotencyKey,
            body: payload,
          },
        );
      }

      analyticsQueue.track("comment_posted", {
        story_id: storyId,
        zone,
      });

      pendingIdempotencyRef.current = null;
      setBody("");
      onCancelReply?.();
      onSubmitted?.(created);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.userMessage);
        if (error.code === "PHONE_VERIFICATION_REQUIRED") {
          onRequirePhoneVerification?.();
        }
      } else {
        setServerError("Chưa gửi được bình luận lúc này. Bạn thử lại nhé.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePressSend = () => {
    if (!canSend) return;
    onRequireAuth(() => executeSend());
  };

  const placeholder =
    zone === "spoiler"
      ? "Chia sẻ suy ngẫm sâu sau khi đọc trọn câu chuyện..."
      : "Chia sẻ cảm nhận chung (vui lòng không tiết lộ kết truyện)...";

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: layers.hairline,
        },
      ]}
    >
      {replyTo !== null ? (
        <View style={styles.replyBanner}>
          <Text
            numberOfLines={1}
            style={[typography.caption, { color: colors.textMuted, flex: 1 }]}
          >
            Đang trả lời {replyTo.authorName}
          </Text>
          <TactilePressable
            accessibilityLabel="Hủy trả lời bình luận"
            accessibilityRole="button"
            feedback="tint"
            onPress={onCancelReply}
            style={styles.cancelReplyButton}
          >
            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
              Hủy
            </Text>
          </TactilePressable>
        </View>
      ) : null}

      <TextInput
        accessibilityLabel={
          zone === "spoiler"
            ? "Nhập bình luận sau khi đọc"
            : "Nhập cảm nhận chung"
        }
        editable={!submitting}
        maxLength={BUSINESS_RULES.COMMENT_MAX_CHARS + 50}
        multiline
        numberOfLines={3}
        onChangeText={(next) => {
          setBody(next);
          if (serverError !== null) setServerError(null);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={[
          typography.body,
          styles.input,
          {
            color: colors.textPrimary,
            backgroundColor: colors.background,
            borderColor:
              validation.issues.length > 0 || validation.lengthError !== null
                ? colors.alertMystery
                : layers.hairline,
          },
        ]}
        textAlignVertical="top"
        value={body}
      />

      {validation.lengthError !== null ? (
        <Text
          accessibilityRole="alert"
          style={[typography.caption, { color: colors.alertMystery }]}
        >
          {validation.lengthError}
        </Text>
      ) : null}

      {validation.issues.length > 0 ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.issueBox,
            {
              backgroundColor: layers.crimsonTint,
              borderColor: layers.crimsonBorder,
            },
          ]}
        >
          {validation.issues.map((issue) => (
            <View
              key={`${issue.code}:${issue.rule}:${issue.excerpt}:${issue.suggestionVi}`}
              style={styles.issueRow}
            >
              <Text
                style={[typography.caption, { color: colors.alertMystery }]}
              >
                • {issue.suggestionVi}
              </Text>
              {issue.excerpt ? (
                <Text
                  style={[typography.caption, { color: colors.textMuted }]}
                >
                  Đoạn cần chỉnh: “{issue.excerpt}”
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {serverError !== null ? (
        <Text
          accessibilityRole="alert"
          style={[typography.caption, { color: colors.alertMystery }]}
        >
          {serverError}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <Text style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}>
          {validation.trimmedBody.length}/{BUSINESS_RULES.COMMENT_MAX_CHARS} · Tối đa{" "}
          {BUSINESS_RULES.HOURLY_COMMENT_LIMIT} bình luận/giờ
        </Text>

        <TactilePressable
          accessibilityLabel="Gửi bình luận"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend, busy: submitting }}
          disabled={!canSend}
          onPress={handlePressSend}
          style={[
            styles.sendButton,
            {
              backgroundColor: colors.primaryAccessible,
              opacity: canSend ? 1 : 0.45,
            },
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={primaryButtonTextColor} size="small" />
          ) : (
            <Text style={[typography.label, { color: primaryButtonTextColor }]}>
              Gửi
            </Text>
          )}
        </TactilePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    gap: 10,
  },
  replyBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cancelReplyButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  input: {
    minHeight: 84,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  issueBox: {
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 10,
    gap: 6,
  },
  issueRow: {
    gap: 2,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  sendButton: {
    minHeight: 44,
    minWidth: 76,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
