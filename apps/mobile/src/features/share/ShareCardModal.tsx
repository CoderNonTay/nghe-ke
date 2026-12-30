import { BUSINESS_RULES, type PostcardArchiveItem, VIETNAM_PROVINCES } from "@nghe-ke/shared";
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
import { TactilePressable } from "../../components/TactilePressable";
import { analyticsQueue } from "../../lib/analytics-queue";
import type { ApiClient } from "../../lib/api-client";
import type { AppStorage } from "../../lib/key-value-storage";
import { storage as defaultAppStorage } from "../../lib/storage";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";
import { recordPostcardArchiveItem } from "../notebook/JourneyNotebookView";
import { SealAvatar } from "../profile/SealAvatar";

export const DEFAULT_WEB_ORIGIN = "https://ngheke.vn";

export interface ShareableStory {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly place_label: string;
  readonly ward_display_name: string;
  readonly province_code?: string;
  readonly province_name: string;
  readonly hook_preview: string;
  readonly author_name?: string;
}

export function buildPostcardArchiveItemFromStory(
  story: ShareableStory,
  createdAt: string = new Date().toISOString(),
): PostcardArchiveItem {
  const matchedProvince =
    story.province_code !== undefined
      ? VIETNAM_PROVINCES.find((p) => p.code === story.province_code)
      : VIETNAM_PROVINCES.find(
          (p) =>
            p.name.toLowerCase() === story.province_name.trim().toLowerCase() ||
            story.province_name.toLowerCase().includes(p.name.toLowerCase()),
        );
  const resolvedCode = story.province_code ?? matchedProvince?.code ?? "01";
  const resolvedProvinceName = matchedProvince?.name ?? story.province_name;
  const cleanQuote = story.hook_preview.replace(/\s+/g, " ").trim().slice(0, 180);

  return {
    id: `postcard-${story.id}`,
    kind: "story",
    title: story.title,
    provinceCode: resolvedCode,
    provinceName: resolvedProvinceName,
    quote: cleanQuote.length > 0 ? cleanQuote : `${story.place_label} · ${story.ward_display_name}`,
    createdAt,
  };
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
  readonly storage?: AppStorage;
  readonly onShareEventRecorded?: (storyId: string) => void;
  readonly onPostcardGenerated?: (item: PostcardArchiveItem) => void;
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
  storage = defaultAppStorage,
  onShareEventRecorded,
  onPostcardGenerated,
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
      const postcardItem = buildPostcardArchiveItemFromStory(story);
      recordPostcardArchiveItem(postcardItem, storage);
      onPostcardGenerated?.(postcardItem);
      setStatusMessage(
        `Đã mở bảng chia sẻ & lưu vào Sổ Tay! Bạn có thể ghé Trạm Đốm Lửa để nhận +${BUSINESS_RULES.QUEST_SHARE_CARD_REWARD} Đốm Lửa (tối đa 1 lần/ngày).`,
      );
    } catch {
      setStatusMessage("Không mở được bảng chia sẻ của thiết bị lúc này.");
    } finally {
      setSharing(false);
    }
  };

  const handleArchiveOnly = () => {
    const postcardItem = buildPostcardArchiveItemFromStory(story);
    recordPostcardArchiveItem(postcardItem, storage);
    onPostcardGenerated?.(postcardItem);
    setStatusMessage("Đã lưu bưu thiếp Giấy Dó vào Sổ Tay Hành Trình.");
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
            ELEVATION.sheet,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHeaderRow}>
            <Text style={[typography.heading, { color: colors.textPrimary }]}>
              Chia sẻ thẻ truyện
            </Text>
            <TactilePressable
              accessibilityLabel="Đóng cửa sổ chia sẻ"
              accessibilityRole="button"
              onPress={onClose}
              style={[
                styles.closeCircleBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[typography.label, { color: colors.textPrimary }]}>✕</Text>
            </TactilePressable>
          </View>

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
                {story.place_label} · {story.ward_display_name},{" "}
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
            <TactilePressable
              accessibilityLabel="Lưu bưu thiếp vào Sổ Tay"
              accessibilityRole="button"
              onPress={handleArchiveOnly}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.secondaryField,
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.secondaryField }]}>
                Lưu Sổ Tay
              </Text>
            </TactilePressable>

            <TactilePressable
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
            </TactilePressable>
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
    backgroundColor: SURFACE_LAYERS.day.scrim,
  },
  sheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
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
  sheetHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  closeCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  quoteCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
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
