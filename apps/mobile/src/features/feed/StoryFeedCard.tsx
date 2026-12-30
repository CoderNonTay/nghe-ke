import {
  getNarratorVoiceOption,
  type LocationType,
  type OriginDeclaration,
  resolveStoryAudioMeta,
  resolveStoryVoiceAudioId,
  type StoryCategory,
} from "@nghe-ke/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { PerspectiveCard3D } from "../../components/PerspectiveCard3D";
import { TactilePressable } from "../../components/TactilePressable";
import type { ApiClient } from "../../lib/api-client";
import {
  resolveCategoryAccent,
  resolveRegionCodeMonogram,
} from "../../lib/story-artwork";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  MONOGRAPH_METRICS,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { buildMobileAudioStreamUrl, useOptionalAudioPlayer } from "../audio";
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
  CULTURE_HISTORY: "Văn hóa · Lịch sử",
  STREET_LIFE: "Chuyện phố phường",
  LEGEND_MYSTERY: "Truyền thuyết · Bí ẩn",
};

const ORIGIN_LABELS: Readonly<Record<OriginDeclaration, string>> = {
  REAL_HISTORICAL: "Tư liệu",
  ORAL_FOLKLORE: "Lời đồn truyền miệng",
  INSPIRED_FICTION: "Sáng tác",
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
 * Thẻ truyện Editorial Monograph thuần chữ trên bảng tin Dòng Chảy (0 ảnh AI `.webp`, 0 emoji):
 * - Bề mặt lì 2 lớp (`surface` + viền `1px` `border`) kèm vạch nhấn danh mục `3px` bên trái.
 * - Dòng eyebrow `PROVINCE · WARD` + trạng thái mở khóa, tiêu đề `Lora-Bold`, 2 dòng mở đầu và chân thẻ gọn.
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
  const { colors, typography, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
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
  const isOwnStory =
    currentUserId !== null && story.author.id === currentUserId;
  const displayAuthorName = story.author.is_deleted
    ? "Người kể ẩn danh"
    : story.author.display_name;
  const unlockState = story.viewer?.unlock_state ?? "LOCKED";
  const categoryColor = resolveCategoryAccent(story.category, mode);
  const monogram = resolveRegionCodeMonogram(
    story.province_code,
    story.province_name,
  );
  const statusLabel =
    unlockState === "OWN"
      ? "Truyện của bạn"
      : unlockState === "UNLOCKED"
        ? "Đã mở khóa"
        : "Đọc thử 20%";
  const statusColor =
    unlockState === "OWN" || unlockState === "UNLOCKED"
      ? colors.secondaryField
      : colors.primaryAccessible;

  const wardLabel = story.ward_display_name || story.ward_or_commune_name || "";

  return (
    <PerspectiveCard3D
      contentStyle={styles.cardInner}
      maxTiltDeg={4}
      style={[
        styles.card,
        ELEVATION.card,
        {
          backgroundColor: colors.surface,
          borderColor: layers.hairline,
          borderRadius: RADII.lg,
          borderCurve: "continuous",
        },
      ]}
      styleMode={mode}
    >
      {/* Vạch nhấn danh mục 3px bên trái theo quy chuẩn Editorial Monograph */}
      <View
        pointerEvents="none"
        style={[
          styles.categoryStripe,
          {
            backgroundColor: isHeroSpotlight ? colors.alertMystery : categoryColor,
          },
        ]}
      />

      {/* Dòng eyebrow vùng đất & trạng thái mở khóa */}
      <View style={styles.eyebrowRow}>
        <View style={styles.eyebrowLeft}>
          <View
            style={[
              styles.monogramBadge,
              {
                backgroundColor: colors.background,
                borderColor: layers.hairline,
              },
            ]}
          >
            <Text style={[typography.caption, { color: categoryColor }]}>
              {monogram}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={[typography.caption, styles.eyebrowPlace, { color: colors.textMuted }]}
          >
            {story.province_name.toLocaleUpperCase("vi-VN")}
            {wardLabel.length > 0 ? ` · ${wardLabel.toLocaleUpperCase("vi-VN")}` : ""}
          </Text>
        </View>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: colors.background,
              borderColor: layers.hairline,
            },
          ]}
        >
          {isHeroSpotlight ? (
            <Text style={[typography.caption, { color: colors.alertMystery }]}>
              TIÊU ĐIỂM
            </Text>
          ) : (
            <Text style={[typography.caption, { color: statusColor }]}>
              {statusLabel}
            </Text>
          )}
        </View>
      </View>

      {/* Thân thẻ: Danh mục, Tiêu đề Lora-Bold & 2 dòng đọc thử */}
      <Pressable
        accessibilityLabel={`Đọc thử truyện ${story.title}`}
        accessibilityRole="button"
        onPress={() => onPressStory(story)}
        style={styles.storyBodyArea}
      >
        <View style={styles.metaStrip}>
          <Text style={[typography.caption, { color: categoryColor }]}>
            {CATEGORY_LABELS[story.category]}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            · {ORIGIN_LABELS[story.origin_declaration]} · {story.place_label}
          </Text>
        </View>

        <Text
          style={[
            isHeroSpotlight ? typography.storyTitle : typography.subheading,
            { color: colors.textPrimary },
          ]}
        >
          {story.title}
        </Text>

        <Text
          numberOfLines={2}
          style={[typography.body, { color: colors.textMuted }]}
        >
          {getFeedStoryPreviewText(story)}
        </Text>
      </Pressable>

      {/* Hàng tác giả & thao tác theo dõi / tùy chọn */}
      <View
        style={[
          styles.authorBar,
          { borderTopColor: layers.hairline, borderTopWidth: HAIRLINE_WIDTH },
        ]}
      >
        <Pressable
          accessibilityLabel={`Hồ sơ tác giả ${displayAuthorName}`}
          accessibilityRole="button"
          disabled={story.author.is_deleted || onPressAuthor === undefined}
          onPress={() => onPressAuthor?.(story.author)}
          style={styles.authorTrigger}
        >
          <SealAvatar displayName={displayAuthorName} size={32} variant="paper" />
          <View style={styles.authorMeta}>
            <Text
              numberOfLines={1}
              style={[typography.label, { color: colors.textPrimary }]}
            >
              {displayAuthorName}
              {story.author.is_founding_creator ? " · Khai mở" : ""}
            </Text>
            <Text
              numberOfLines={1}
              style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}
            >
              {formatReadingMinutes(story.reading_time_sec)} · {story.reaction_count} đồng cảm ·{" "}
              {story.comment_count} bình luận · {formatPublishedDate(story.published_at)}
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
            <TactilePressable
              accessibilityLabel={`Tùy chọn báo cáo hoặc chặn cho truyện ${story.title}`}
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

      {/* Dải biểu cảm & tiện ích gọn */}
      <View
        style={[
          styles.footerDivider,
          { borderTopColor: layers.hairline, borderTopWidth: HAIRLINE_WIDTH },
        ]}
      >
        <ReactionBar
          apiClient={apiClient}
          compact
          initialCount={story.reaction_count}
          initialReaction={story.viewer?.my_reaction ?? null}
          storyId={story.id}
        />

        <View style={styles.utilityRow}>
          {LT_AUDIO_ENABLED && audioPlayer !== null ? (
            <TactilePressable
              accessibilityLabel={
                isAudioPlaying
                  ? `Tạm dừng nghe kể ${story.title}`
                  : `Nghe kể truyện ${story.title}`
              }
              accessibilityRole="button"
              haptic="light"
              hitSlop={4}
              onPress={handleToggleStoryAudio}
              style={[
                styles.utilityButton,
                styles.listenButton,
                {
                  backgroundColor: isAudioPlaying ? layers.amberTint : layers.jadeTint,
                  borderColor: isAudioPlaying ? layers.amberBorder : layers.jadeBorder,
                },
              ]}
            >
              {isAudioPlaying ? (
                <AnimatedAudioEqualizer
                  active
                  barCount={4}
                  color={colors.primaryAccessible}
                  height={12}
                />
              ) : (
                <Svg fill="none" height={13} viewBox="0 0 24 24" width={13}>
                  <Path
                    d="M4 13V12a8 8 0 0 1 16 0v1"
                    stroke={colors.secondaryField}
                    strokeLinecap="round"
                    strokeWidth={2.1}
                  />
                  <Rect
                    fill={colors.secondaryField}
                    height={7.5}
                    rx={2}
                    width={3.8}
                    x={3.1}
                    y={12}
                  />
                  <Rect
                    fill={colors.secondaryField}
                    height={7.5}
                    rx={2}
                    width={3.8}
                    x={17.1}
                    y={12}
                  />
                </Svg>
              )}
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
                {isAudioPlaying ? "Đang phát" : "Nghe"}
              </Text>
            </TactilePressable>
          ) : null}

          <TactilePressable
            accessibilityLabel={`Xem ${story.comment_count} bình luận`}
            accessibilityRole="button"
            hitSlop={4}
            onPress={() => onPressStory(story)}
            style={[
              styles.utilityButton,
              { backgroundColor: colors.background, borderColor: layers.hairline },
            ]}
          >
            <Text style={[typography.caption, styles.tabularText, { color: colors.textPrimary }]}>
              {story.comment_count} bình luận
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
              hitSlop={4}
              onPress={() => onPressShare(story)}
              style={[
                styles.utilityButton,
                {
                  backgroundColor: colors.background,
                  borderColor: layers.hairline,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                Chia sẻ
              </Text>
            </TactilePressable>
          ) : null}
        </View>
      </View>
    </PerspectiveCard3D>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  cardInner: {
    position: "relative",
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 16,
    gap: 12,
  },
  categoryStripe: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: MONOGRAPH_METRICS.categoryStripeWidth,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  eyebrowLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  monogramBadge: {
    minWidth: 28,
    height: 24,
    borderRadius: 6,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrowPlace: {
    flex: 1,
    letterSpacing: 0.3,
  },
  statusPill: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  storyBodyArea: {
    gap: 6,
  },
  metaStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
  },
  authorBar: {
    paddingTop: 10,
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
  tabularText: {
    fontVariant: ["tabular-nums"],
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
  footerDivider: {
    paddingTop: 10,
    gap: 10,
  },
  utilityRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  utilityButton: {
    minHeight: 38,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  listenButton: {
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 11,
  },
});
