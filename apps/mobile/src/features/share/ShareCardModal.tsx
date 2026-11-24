import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { analyticsQueue } from "../../lib/analytics-queue";
import type { ApiClient } from "../../lib/api-client";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";
import { SealAvatar } from "../profile/SealAvatar";

export const DEFAULT_WEB_ORIGIN = "https://ngheke.vn";

export interface ShareableStory {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly place_label: string;
  readonly ward_display_name: string;
  readonly province_name: string;
  readonly hook_preview: string;
  readonly author_name?: string;
}

/** Tạo liên kết chia sẻ công khai `/truyen/[slug]` tương thích Universal Links / App Links (S6-02). */
export function buildStoryShareUrl(
  slug: string,
  webOrigin: string = DEFAULT_WEB_ORIGIN,
): string {
  const normalizedOrigin = webOrigin.replace(/\/+$/, "");
  return `${normalizedOrigin}/truyen/${encodeURIComponent(slug.trim())}`;
}

/** Dựng nội dung văn bản trích dẫn đẹp khi chia sẻ qua Zalo / Facebook / Tin nhắn. */
export function buildStoryShareMessage(
  story: ShareableStory,
  webOrigin: string = DEFAULT_WEB_ORIGIN,
): string {
  const url = buildStoryShareUrl(story.slug, webOrigin);
  const excerpt = story.hook_preview.trim().slice(0, 180);
  return `“${story.title}”\n📍 ${story.place_label}, ${story.ward_display_name}, ${story.province_name}\n\n${excerpt}${story.hook_preview.trim().length > 180 ? "…" : ""}\n\nĐọc tiếp trên Nghe Kể: ${url}`;
}

export interface ShareCardModalProps {
  readonly visible: boolean;
  readonly story: ShareableStory | null;
  readonly onClose: () => void;
  readonly webOrigin?: string;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onShareEventRecorded?: (storyId: string) => void;
}

/**
 * Thẻ trích dẫn chia sẻ truyện phong cách Giấy Dó (docs/15 S5-06 & S6-02).
 * - Hiển thị thẻ trích dẫn 3 dòng mở đầu + địa danh + mã liên kết `/truyen/[slug]`.
 * - Mở bảng chia sẻ gốc của hệ điều hành và gọi `POST /stories/:id/share-event`
 *   để mở điều kiện nhiệm vụ `SHARE_CARD` (+5 Đốm Lửa, tối đa 1 lần/ngày).
 */
export function ShareCardModal({
  visible,
  story,
  onClose,
  webOrigin = DEFAULT_WEB_ORIGIN,
  apiClient,
  onShareEventRecorded,
}: ShareCardModalProps) {
  const { colors, typography, isDark } = useTheme();
  const [sharing, setSharing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (story === null) return null;

  const shareUrl = buildStoryShareUrl(story.slug, webOrigin);
  const shareMessage = buildStoryShareMessage(story, webOrigin);
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  // Thẻ trích dẫn luôn giữ chất giấy dó truyền thống (Giấy Dó #F7F3E8 & chữ mực #1F2328)
  const paperBg = THEME_TOKENS.day.background;
  const paperInk = THEME_TOKENS.day.textPrimary;
  const paperMuted = THEME_TOKENS.day.textMuted;
  const paperAccent = THEME_TOKENS.day.primaryAccessible;
  const paperBorder = THEME_TOKENS.day.border;

  const handleShareNow = async () => {
    if (sharing) return;
    setSharing(true);
    setStatusMessage(null);

    try {
      const result = await Share.share({
        title: story.title,
        message: shareMessage,
        url: shareUrl,
      });

      if (result.action === Share.dismissedAction) {
        return;
      }

      analyticsQueue.track("share_card_created", {
        story_id: story.id,
        channel: "native_share",
      });

      if (apiClient !== undefined) {
        await apiClient
          .request(`/stories/${encodeURIComponent(story.id)}/share-event`, {
            method: "POST",
            auth: true,
          })
          .catch(() => undefined);
      }

      onShareEventRecorded?.(story.id);
      setStatusMessage(
        `Đã mở bảng chia sẻ! Bạn có thể ghé Trạm Đốm Lửa để nhận +${BUSINESS_RULES.QUEST_SHARE_CARD_REWARD} Đốm Lửa (tối đa 1 lần/ngày).`,
      );
    } catch {
      setStatusMessage("Không mở được bảng chia sẻ của thiết bị lúc này.");
    } finally {
      setSharing(false);
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng thẻ chia sẻ"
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
          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            Chia sẻ thẻ truyện
          </Text>

          <View
            style={[
              styles.quoteCard,
              {
                backgroundColor: paperBg,
                borderColor: paperBorder,
              },
            ]}
          >
            <View style={styles.quoteTopRow}>
              <Text
                numberOfLines={2}
                style={[typography.label, { color: paperAccent, flex: 1 }]}
              >
                📍 {story.place_label} · {story.ward_display_name},{" "}
                {story.province_name}
              </Text>
              <SealAvatar displayName="Nghe Kể" size={38} variant="crimson" />
            </View>

            <Text
              numberOfLines={3}
              style={[typography.heading, { color: paperInk }]}
            >
              {story.title}
            </Text>

            <Text
              numberOfLines={3}
              style={[typography.storyBody, { color: paperInk }]}
            >
              “{story.hook_preview}”
            </Text>

            <View style={[styles.quoteFooter, { borderTopColor: paperBorder }]}>
              <View style={styles.qrInfo}>
                <Text style={[typography.caption, { color: paperMuted }]}>
                  Mở trên Nghe Kể để đọc trọn câu chuyện
                </Text>
                <Text
                  numberOfLines={1}
                  style={[typography.label, { color: paperAccent }]}
                >
                  {shareUrl}
                </Text>
              </View>
              <View
                style={[
                  styles.qrBadge,
                  { borderColor: paperInk, backgroundColor: "#FFFDF9" },
                ]}
              >
                <Text style={[typography.caption, { color: paperInk }]}>
                  QR
                </Text>
              </View>
            </View>
          </View>

          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Mỗi ngày chia sẻ thẻ truyện lần đầu giúp bạn hoàn thành nhiệm vụ +
            {BUSINESS_RULES.QUEST_SHARE_CARD_REWARD} Đốm Lửa.
          </Text>

          {statusMessage !== null ? (
            <Text style={[typography.caption, { color: colors.secondaryField }]}>
              {statusMessage}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityLabel="Đóng cửa sổ chia sẻ"
              accessibilityRole="button"
              onPress={onClose}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>
                Đóng
              </Text>
            </Pressable>

            <Pressable
              accessibilityLabel="Chia sẻ truyện qua ứng dụng khác"
              accessibilityRole="button"
              accessibilityState={{ busy: sharing, disabled: sharing }}
              disabled={sharing}
              onPress={() => {
                void handleShareNow();
              }}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primaryAccessible,
                  opacity: sharing ? 0.6 : 1,
                },
              ]}
            >
              {sharing ? (
                <ActivityIndicator color={primaryButtonTextColor} size="small" />
              ) : (
                <Text
                  style={[typography.button, { color: primaryButtonTextColor }]}
                >
                  Chia sẻ ngay
                </Text>
              )}
            </Pressable>
          </View>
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
  },
  quoteCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 18,
    gap: 12,
  },
  quoteTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  quoteFooter: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  qrInfo: {
    flex: 1,
    gap: 2,
  },
  qrBadge: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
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
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
