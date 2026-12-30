import {
  getNarratorVoiceOption,
  type LocationType,
  type OriginDeclaration,
  resolveStoryAudioMeta,
  resolveStoryVoiceAudioId,
  type StoryCategory,
} from "@nghe-ke/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RegionalSealGlyph } from "../../components/RegionalSealSvg";
import { TactilePressable } from "../../components/TactilePressable";
import type { ApiClient } from "../../lib/api-client";
import { ELEVATION, HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";
import { buildMobileAudioStreamUrl, useOptionalAudioPlayer } from "../audio";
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
  readonly ward_or_commune_name?: string;
  readonly place_label: string;
  /** Tọa độ hiển thị công khai (khớp `@nghe-ke/shared` `FeedStory` & `RetentionStoryInput`). */
  readonly lat?: number;
  readonly lng?: number;
  readonly unlock_radius_m?: number;
  readonly trending_score?: number;
  /** Trường chuẩn API `GET /feed` (`FeedStorySchema`). */
  readonly hook_preview_content?: string;
  /** Trường dự phòng tương thích ngược với dữ liệu đọc thử cục bộ. */
  readonly hook_preview?: string;
  readonly preview_excerpt?: string;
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

/** Đọc đoạn đọc thử ưu tiên `hook_preview_content` chuẩn `GET /feed`, rơi về `hook_preview` / `preview_excerpt`. */
export function getFeedStoryPreviewText(
  story: Pick<FeedStory, "hook_preview_content" | "hook_preview" | "preview_excerpt">,
): string {
  return story.hook_preview_content ?? story.hook_preview ?? story.preview_excerpt ?? "";
}

const CATEGORY_LABELS: Readonly<Record<StoryCategory, string>> = {
  CULTURE_HISTORY: "Văn hóa",
  STREET_LIFE: "Phố phường",
  LEGEND_MYSTERY: "Bí ẩn",
};

function formatShortProvinceName(name: string): string {
  return name.replace(/^(Thành phố|Tỉnh)\s+/i, "").trim();
}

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
  readonly isHeroSpotlight?: boolean;
  readonly currentUserId?: string | null;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onPressStory: (story: FeedStory) => void;
  readonly onPressAuthor?: (author: FeedAuthor) => void;
  readonly onPressMore?: (story: FeedStory) => void;
  readonly onPressShare?: (story: FeedStory) => void;
  readonly onFollowingChange?: (authorId: string, nextFollowing: boolean) => void;
}

/**
 * Mục truyện kiểu tạp chí phẳng trên Bảng Tin:
 * - Không khung viền ngoài, không bóng thẻ, không vạch màu dọc, không monogram.
 * - Ngăn cách bằng đường kẻ ngang mảnh `1px`.
 * - Tối đa 1 pill trạng thái (`Đã mở` / `Của bạn` / `20%`).
 */
export function StoryFeedCard({
  story,
  isHeroSpotlight = false,
  currentUserId = null,
  apiClient,
  onPressStory,
  onPressAuthor,
  onPressMore,
  onPressShare,
  onFollowingChange,
}: StoryFeedCardProps) {
  const { colors, typography } = useTheme();
  const audioPlayer = useOptionalAudioPlayer();
  const isAudioCurrent = audioPlayer?.activeTrack?.id === story.id;
  const isAudioPlaying = isAudioCurrent && Boolean(audioPlayer?.isPlaying);

  const handleToggleStoryAudio = () => {
    if (!audioPlayer) return;
    if (isAudioCurrent) {
      audioPlayer.togglePlayPause();
      return;
    }
    const meta = resolveStoryAudioMeta({
      storyId: story.id,
      slug: story.slug,
      title: story.title,
      place_label: story.place_label,
      province_code: story.province_code,
      unlock_state: unlockState,
    });
    const voiceId = meta.defaultVoiceId;
    const voice = getNarratorVoiceOption(voiceId);
    const audioId = meta.episode.voiceStoryKey
      ? resolveStoryVoiceAudioId(meta.episode.voiceStoryKey, voiceId)
      : meta.episode.audioId;
    audioPlayer.playTrack(
      {
        id: story.id,
        audioId,
        title: story.title,
        subtitle: `${voice.narratorName} · ${voice.regionTag}`,
        placeLabel: story.place_label,
        durationHint: meta.episode.durationHint,
        voiceStoryKey: meta.episode.voiceStoryKey,
        defaultVoiceId: voiceId,
        accessMode: meta.accessMode,
        storyId: story.id,
        provinceCode: story.province_code,
        streamUrl: buildMobileAudioStreamUrl(audioId),
      },
      voiceId,
    );
  };

  const isOwnStory = currentUserId !== null && story.author.id === currentUserId;
  const displayAuthorName = story.author.is_deleted
    ? "Người kể ẩn danh"
    : story.author.display_name;
  const unlockState = story.viewer?.unlock_state ?? "LOCKED";
  const shortProvince = formatShortProvinceName(story.province_name);

  const statusLabel =
    unlockState === "OWN"
      ? "Của bạn"
      : unlockState === "UNLOCKED"
        ? "Đã mở"
        : "20%";
  const statusColor =
    unlockState === "OWN" || unlockState === "UNLOCKED"
      ? colors.secondaryField
      : colors.primaryAccessible;

  const dateText = formatPublishedDate(story.published_at);
  const authorMetaLine = [
    displayAuthorName,
    formatReadingMinutes(story.reading_time_sec),
    dateText,
  ]
    .filter((part) => part.length > 0)
    .join(" · ");

  return (
    <View
      style={[
        isHeroSpotlight
          ? [
              styles.heroCoverCard,
              ELEVATION.med,
              { backgroundColor: colors.surface },
            ]
          : [styles.entry, { borderBottomColor: colors.border }],
      ]}
    >
      {isHeroSpotlight ? (
        <View pointerEvents="none" style={styles.heroWoodblockMotif}>
          <RegionalSealGlyph
            color={colors.primaryAccessible}
            provinceCode={story.province_code}
            size={120}
          />
        </View>
      ) : null}

      {/* Dòng 1: metadata nối dấu · + tối đa 1 pill trạng thái */}
      <View style={styles.topLine}>
        <Text
          numberOfLines={1}
          style={[typography.caption, styles.metaText, { color: colors.textMuted }]}
        >
          {story.place_label} · {shortProvince} · {CATEGORY_LABELS[story.category]}
        </Text>

        <View
          style={[styles.statusPill, { backgroundColor: colors.surfaceSubtle }]}
        >
          <Text style={[typography.caption, { color: statusColor }]}>
            {statusLabel}
          </Text>
        </View>
      </View>

      {/* Thân bài: tiêu đề Serif lớn (28px trên Cover Card) + trích dẫn thoáng */}
      <Pressable
        accessibilityLabel={`Đọc thử truyện ${story.title}`}
        accessibilityRole="button"
        onPress={() => onPressStory(story)}
        style={styles.bodyArea}
      >
        <Text
          style={[
            isHeroSpotlight
              ? [styles.heroCoverTitle, { color: colors.textPrimary }]
              : [typography.heading, { color: colors.textPrimary }],
          ]}
        >
          {story.title}
        </Text>

        <Text
          numberOfLines={isHeroSpotlight ? 3 : 2}
          style={[
            typography.body,
            isHeroSpotlight ? styles.heroExcerpt : null,
            { color: colors.textMuted },
          ]}
        >
          {getFeedStoryPreviewText(story)}
        </Text>
      </Pressable>

      {/* 1 dòng tác giả / ngày + nút theo dõi gọn */}
      <View style={styles.authorLine}>
        <Pressable
          accessibilityLabel={`Hồ sơ tác giả ${displayAuthorName}`}
          accessibilityRole="button"
          disabled={story.author.is_deleted || onPressAuthor === undefined}
          onPress={() => onPressAuthor?.(story.author)}
          style={styles.authorTrigger}
        >
          <Text
            numberOfLines={1}
            style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}
          >
            {authorMetaLine}
          </Text>
        </Pressable>

        <View style={styles.authorActions}>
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
            <TactilePressable
              accessibilityLabel={`Tùy chọn cho truyện ${story.title}`}
              accessibilityRole="button"
              feedback="tint"
              onPress={() => onPressMore(story)}
              style={styles.moreButton}
            >
              <Text style={[typography.subheading, { color: colors.textMuted }]}>
                ⋯
              </Text>
            </TactilePressable>
          ) : null}
        </View>
      </View>

      {/* 1 hàng ngang biểu cảm */}
      <ReactionBar
        apiClient={apiClient}
        compact
        initialCount={story.reaction_count}
        initialReaction={story.viewer?.my_reaction ?? null}
        storyId={story.id}
      />

      {/* Các liên kết thao tác nhẹ không viền pill */}
      <View style={styles.inlineActions}>
        {LT_AUDIO_ENABLED && audioPlayer !== null ? (
          <TactilePressable
            accessibilityLabel={
              isAudioPlaying
                ? `Tạm dừng nghe kể ${story.title}`
                : `Nghe kể truyện ${story.title}`
            }
            accessibilityRole="button"
            haptic="light"
            onPress={handleToggleStoryAudio}
            style={styles.inlineLink}
          >
            <Text
              style={[
                typography.caption,
                {
                  color: isAudioPlaying
                    ? colors.primaryAccessible
                    : colors.secondaryField,
                },
              ]}
            >
              {isAudioPlaying ? "Tạm dừng" : "Nghe"}
            </Text>
          </TactilePressable>
        ) : null}

        <TactilePressable
          accessibilityLabel={`Xem ${story.comment_count} bình luận`}
          accessibilityRole="button"
          onPress={() => onPressStory(story)}
          style={styles.inlineLink}
        >
          <Text style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}>
            Bình luận ({story.comment_count})
          </Text>
        </TactilePressable>

        <BookmarkButton
          apiClient={apiClient}
          initialBookmarked={Boolean(story.viewer?.bookmarked)}
          storyId={story.id}
          storyTitle={story.title}
        />

        {onPressShare !== undefined ? (
          <TactilePressable
            accessibilityLabel={`Chia sẻ truyện ${story.title}`}
            accessibilityRole="button"
            onPress={() => onPressShare(story)}
            style={styles.inlineLink}
          >
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Chia sẻ
            </Text>
          </TactilePressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: HAIRLINE_WIDTH,
    gap: 10,
  },
  heroCoverCard: {
    position: "relative",
    overflow: "hidden",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: RADII.outer,
    borderCurve: "continuous",
    paddingHorizontal: 22,
    paddingVertical: 22,
    gap: 12,
  },
  heroWoodblockMotif: {
    position: "absolute",
    right: -12,
    bottom: -10,
    opacity: 0.08,
  },
  heroCoverTitle: {
    fontFamily: THEME_TOKENS.fonts.serifBold,
    fontSize: 28,
    lineHeight: 36,
  },
  heroExcerpt: {
    lineHeight: 24,
  },
  topLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  metaText: {
    flex: 1,
  },
  statusPill: {
    borderRadius: RADII.full,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  bodyArea: {
    gap: 6,
  },
  authorLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  authorTrigger: {
    flex: 1,
    minHeight: 32,
    justifyContent: "center",
  },
  authorActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  moreButton: {
    minWidth: 36,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  inlineActions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 14,
  },
  inlineLink: {
    minHeight: 34,
    justifyContent: "center",
  },
});
