import type {
  LocationType,
  OriginDeclaration,
  StoryCategory,
} from "@nghe-ke/shared";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { ApiClient } from "../../lib/api-client";
import { useTheme } from "../../theme/ThemeProvider";
import { SealAvatar } from "../profile/SealAvatar";
import { BookmarkButton } from "../social/BookmarkButton";
import { FollowButton } from "../social/FollowButton";
import { ReactionBar, type ReactionType } from "../social/ReactionBar";

export interface FeedAuthor {
  readonly id: string;
  readonly username: string;
  readonly display_name: string;
  readonly avatar_url: string | null;
  readonly is_system_account: boolean;
  readonly is_founding_creator: boolean;
  readonly is_deleted: boolean;
}

export interface FeedStory {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly origin_declaration: OriginDeclaration;
  readonly location_type: LocationType;
  readonly province_code: string;
  readonly province_name: string;
  readonly ward_display_name: string;
  readonly place_label: string;
  /** Trường chuẩn API `GET /feed` (`FeedStorySchema`). */
  readonly hook_preview_content?: string;
  /** Trường dự phòng tương thích ngược với dữ liệu đọc thử cục bộ. */
  readonly hook_preview?: string;
  readonly word_count: number;
  readonly reading_time_sec: number;
  readonly cover_image_url: string | null;
  readonly author: FeedAuthor;
  readonly reaction_count: number;
  readonly comment_count: number;
  readonly published_at: string;
  readonly viewer?: {
    readonly unlock_state: "LOCKED" | "UNLOCKED" | "OWN";
    readonly my_reaction: ReactionType | null;
    readonly bookmarked: boolean;
    readonly following_author?: boolean;
  };
}

/** Đọc đoạn đọc thử ưu tiên `hook_preview_content` chuẩn `GET /feed`, rơi về `hook_preview`. */
export function getFeedStoryPreviewText(
  story: Pick<FeedStory, "hook_preview_content" | "hook_preview">,
): string {
  return story.hook_preview_content ?? story.hook_preview ?? "";
}

const CATEGORY_LABELS: Readonly<Record<StoryCategory, string>> = {
  CULTURE_HISTORY: "🏮 Văn hóa – Lịch sử",
  STREET_LIFE: "🗣️ Chuyện phố phường",
  LEGEND_MYSTERY: "🕯️ Truyền thuyết – Bí ẩn",
};

const ORIGIN_LABELS: Readonly<Record<OriginDeclaration, string>> = {
  REAL_HISTORICAL: "📜 Tư liệu",
  ORAL_FOLKLORE: "🗣️ Lời đồn truyền miệng",
  INSPIRED_FICTION: "✍️ Sáng tác",
};

function formatPublishedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatReadingMinutes(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} phút đọc`;
}

export interface StoryFeedCardProps {
  readonly story: FeedStory;
  readonly currentUserId?: string | null;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onPressStory: (story: FeedStory) => void;
  readonly onPressAuthor?: (author: FeedAuthor) => void;
  readonly onPressMore?: (story: FeedStory) => void;
  readonly onPressShare?: (story: FeedStory) => void;
  readonly onFollowingChange?: (authorId: string, nextFollowing: boolean) => void;
}

/**
 * Thẻ truyện trên bảng tin Dòng Chảy (docs/07 mục 2, docs/15 S5-01).
 * Hiển thị tác giả + nút Theo dõi, địa điểm, nhãn nguồn gốc, ảnh bìa (nếu có),
 * trích dẫn 4 dòng đầu, biểu cảm lạc quan, lưu truyện và nút menu an toàn `⋯`.
 */
export function StoryFeedCard({
  story,
  currentUserId = null,
  apiClient,
  onPressStory,
  onPressAuthor,
  onPressMore,
  onPressShare,
  onFollowingChange,
}: StoryFeedCardProps) {
  const { colors, typography } = useTheme();
  const isOwnStory =
    currentUserId !== null && story.author.id === currentUserId;
  const displayAuthorName = story.author.is_deleted
    ? "Người kể ẩn danh"
    : story.author.display_name;
  const unlockState = story.viewer?.unlock_state ?? "LOCKED";
  const categoryColor =
    story.category === "LEGEND_MYSTERY"
      ? colors.alertMystery
      : colors.primaryAccessible;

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
      <View style={styles.headerRow}>
        <Pressable
          accessibilityLabel={`Hồ sơ tác giả ${displayAuthorName}`}
          accessibilityRole="button"
          disabled={story.author.is_deleted || onPressAuthor === undefined}
          onPress={() => onPressAuthor?.(story.author)}
          style={styles.authorTrigger}
        >
          <SealAvatar displayName={displayAuthorName} size={40} />
          <View style={styles.authorMeta}>
            <Text
              numberOfLines={1}
              style={[typography.bodySemiBold, { color: colors.textPrimary }]}
            >
              {displayAuthorName}
            </Text>
            <Text
              numberOfLines={1}
              style={[typography.caption, { color: colors.textMuted }]}
            >
              {story.author.is_founding_creator
                ? "Người Giữ Lửa sáng lập · "
                : ""}
              {formatPublishedDate(story.published_at)} ·{" "}
              {formatReadingMinutes(story.reading_time_sec)}
            </Text>
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <FollowButton
            apiClient={apiClient}
            authorName={displayAuthorName}
            compact
            initialFollowing={Boolean(story.viewer?.following_author)}
            isDeletedAuthor={story.author.is_deleted}
            isOwnProfile={isOwnStory}
            onFollowingChange={(next) =>
              onFollowingChange?.(story.author.id, next)
            }
            userId={story.author.id}
          />

          {onPressMore !== undefined ? (
            <Pressable
              accessibilityLabel={`Tùy chọn báo cáo hoặc chặn cho truyện ${story.title}`}
              accessibilityRole="button"
              onPress={() => onPressMore(story)}
              style={styles.moreButton}
            >
              <Text style={[typography.heading, { color: colors.textMuted }]}>
                ⋯
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Pressable
        accessibilityLabel={`Đọc thử truyện ${story.title}`}
        accessibilityRole="button"
        onPress={() => onPressStory(story)}
        style={styles.storyBodyArea}
      >
        <View style={styles.badgeRow}>
          <Text
            style={[
              typography.caption,
              styles.locationPill,
              {
                color: colors.textPrimary,
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            📍 {story.place_label}, {story.ward_display_name},{" "}
            {story.province_name}
          </Text>
        </View>

        <View style={styles.tagRow}>
          <Text style={[typography.label, { color: categoryColor }]}>
            {CATEGORY_LABELS[story.category]}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            · {ORIGIN_LABELS[story.origin_declaration]}
          </Text>
          {unlockState === "UNLOCKED" || unlockState === "OWN" ? (
            <Text style={[typography.caption, { color: colors.secondaryField }]}>
              · {unlockState === "OWN" ? "Truyện của bạn" : "Đã mở khóa"}
            </Text>
          ) : null}
        </View>

        {story.cover_image_url !== null &&
        story.cover_image_url.trim().length > 0 ? (
          <Image
            accessibilityLabel={`Ảnh bìa truyện ${story.title}`}
            resizeMode="cover"
            source={{ uri: story.cover_image_url }}
            style={[styles.coverImage, { borderColor: colors.border }]}
          />
        ) : null}

        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          {story.title}
        </Text>

        <Text
          numberOfLines={4}
          style={[typography.body, { color: colors.textMuted }]}
        >
          {getFeedStoryPreviewText(story)}
        </Text>
      </Pressable>

      <View style={[styles.footerDivider, { borderTopColor: colors.border }]}>
        <ReactionBar
          apiClient={apiClient}
          compact
          initialCount={story.reaction_count}
          initialReaction={story.viewer?.my_reaction ?? null}
          storyId={story.id}
        />

        <View style={styles.utilityRow}>
          <Pressable
            accessibilityLabel={`Xem ${story.comment_count} bình luận`}
            accessibilityRole="button"
            onPress={() => onPressStory(story)}
            style={[
              styles.utilityButton,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.label, { color: colors.textPrimary }]}>
              💬 {story.comment_count}
            </Text>
          </Pressable>

          <BookmarkButton
            apiClient={apiClient}
            initialBookmarked={Boolean(story.viewer?.bookmarked)}
            storyId={story.id}
            storyTitle={story.title}
          />

          {onPressShare !== undefined ? (
            <Pressable
              accessibilityLabel={`Chia sẻ truyện ${story.title}`}
              accessibilityRole="button"
              onPress={() => onPressShare(story)}
              style={[
                styles.utilityButton,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[typography.label, { color: colors.textPrimary }]}>
                Chia sẻ
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  authorTrigger: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  authorMeta: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  moreButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  storyBodyArea: {
    gap: 8,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  locationPill: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  coverImage: {
    width: "100%",
    height: 176,
    borderRadius: 12,
    borderWidth: 1,
  },
  footerDivider: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  utilityRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  utilityButton: {
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
