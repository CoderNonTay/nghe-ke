import {
  haversineDistanceM,
  type ProvinceInfo,
  type RetentionStoryInput,
  type StoryCategory,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { EdgeFadeScrollView } from "../../components/EdgeFadeScrollView";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  MINI_DOCK_CLEARANCE_PX,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { useOptionalAudioPlayer } from "../audio";
import type { NightOracleModalProps } from "../quests/NightOracleModal";
import { BlockConfirmDialog } from "../safety/BlockConfirmDialog";
import { ReportSheet, shouldAutoHideReportedStory } from "../safety/ReportSheet";
import { ShareCardModal } from "../share/ShareCardModal";
import {
  type FeedAuthor,
  type FeedStory,
  getFeedStoryPreviewText,
  StoryFeedCard,
} from "./StoryFeedCard";

export type FeedTab = "nearby" | "following" | "trending";
export type FeedCategoryFilter = "ALL" | StoryCategory;

export interface NearbyWardPoint {
  readonly code: string;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
}

export interface FeedPage {
  readonly items: readonly FeedStory[];
  readonly next_cursor: string | null;
}

const DEFAULT_FEED_LIMIT = 20;
const DEFAULT_PROVINCE_CODE = "01"; // Hà Nội

const PROVINCE_BY_CODE = new Map<string, ProvinceInfo>(
  VIETNAM_PROVINCES.map((p) => [p.code, p]),
);

const FEED_TABS: readonly { readonly key: FeedTab; readonly label: string }[] = [
  { key: "nearby", label: "Quanh bạn" },
  { key: "following", label: "Đang theo dõi" },
  { key: "trending", label: "Thịnh hành" },
] as const;

const FEED_CATEGORY_CHIPS: readonly {
  readonly key: FeedCategoryFilter;
  readonly label: string;
}[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "CULTURE_HISTORY", label: "Văn hóa" },
  { key: "STREET_LIFE", label: "Phố phường" },
  { key: "LEGEND_MYSTERY", label: "Bí ẩn" },
] as const;

function normalizeVietnameseSearch(input: string): string {
  return input
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tự xác định tỉnh/thành gần nhất ngay trên máy (offline 100%, không đọc lịch sử vị trí — docs/15 S5-01).
 */
export function findNearestProvince(
  lat: number,
  lng: number,
  wards?: readonly NearbyWardPoint[],
): ProvinceInfo {
  if (wards !== undefined && wards.length > 0) {
    let bestWard = wards[0];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const ward of wards) {
      const dist = haversineDistanceM(lat, lng, ward.lat, ward.lng);
      if (dist < bestDist) {
        bestDist = dist;
        bestWard = ward;
      }
    }
    const matchedProvince =
      bestWard !== undefined
        ? PROVINCE_BY_CODE.get(bestWard.provinceCode)
        : undefined;
    if (matchedProvince !== undefined) {
      return matchedProvince;
    }
  }

  let nearest = VIETNAM_PROVINCES[0] as ProvinceInfo;
  let minDistance = Number.POSITIVE_INFINITY;

  for (const province of VIETNAM_PROVINCES) {
    const dist = haversineDistanceM(
      lat,
      lng,
      province.centerLat,
      province.centerLng,
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearest = province;
    }
  }

  return nearest;
}

/**
 * Loại trùng truyện theo `story.id` khi nối trang cursor (docs/15 S5-01).
 */
export function dedupeFeedStories<T extends { readonly id: string }>(
  existing: readonly T[],
  incoming: readonly T[],
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of existing) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }

  return result;
}

/** Tạo đường dẫn `GET /feed` chuẩn docs/06 mục 5.3 — chỉ gửi `province_code`, không gửi tọa độ. */
export function buildFeedRequestPath(params: {
  readonly tab: FeedTab;
  readonly provinceCode?: string;
  readonly cursor?: string | null;
  readonly limit?: number;
}): string {
  const limit = Math.min(50, Math.max(1, Math.trunc(params.limit ?? DEFAULT_FEED_LIMIT)));
  const query = new URLSearchParams({
    tab: params.tab,
    limit: String(limit),
  });

  if (params.tab === "nearby") {
    const code =
      params.provinceCode && PROVINCE_BY_CODE.has(params.provinceCode)
        ? params.provinceCode
        : DEFAULT_PROVINCE_CODE;
    query.set("province_code", code);
  }

  if (
    params.cursor !== undefined &&
    params.cursor !== null &&
    params.cursor.trim().length > 0
  ) {
    query.set("cursor", params.cursor.trim());
  }

  return `/feed?${query.toString()}`;
}

/** Lọc danh mục tỉnh/thành trên máy (hỗ trợ cả tên cũ trước sáp nhập). */
export function filterProvincesOffline(query: string): readonly ProvinceInfo[] {
  const normalized = normalizeVietnameseSearch(query);
  if (normalized.length === 0) return VIETNAM_PROVINCES;

  return VIETNAM_PROVINCES.filter((province) => {
    const nameMatch = normalizeVietnameseSearch(province.name).includes(normalized);
    const mergedMatch =
      province.mergedFrom !== null &&
      normalizeVietnameseSearch(province.mergedFrom).includes(normalized);
    return nameMatch || mergedMatch;
  });
}

/**
 * Giữ lại hàm thuần để tương thích kiểm thử hiện có khi chuẩn hóa danh sách truyện đề xuất.
 */
export function buildFeedOracleCandidates(
  feedStories: readonly FeedStory[],
  oracleStories?: readonly RetentionStoryInput[],
): readonly RetentionStoryInput[] {
  if (oracleStories !== undefined && oracleStories.length > 0) {
    return oracleStories;
  }
  return feedStories.map((story) => {
    const province = PROVINCE_BY_CODE.get(story.province_code);
    const lat =
      typeof story.lat === "number" && Number.isFinite(story.lat)
        ? story.lat
        : (province?.centerLat ?? 21.0285);
    const lng =
      typeof story.lng === "number" && Number.isFinite(story.lng)
        ? story.lng
        : (province?.centerLng ?? 105.8542);
    return {
      id: story.id,
      slug: story.slug,
      title: story.title,
      category: story.category,
      origin_declaration: story.origin_declaration,
      location_type: story.location_type,
      province_code: story.province_code,
      province_name: story.province_name,
      ward_display_name: story.ward_display_name,
      ward_or_commune_name: story.ward_or_commune_name,
      place_label: story.place_label,
      lat,
      lng,
      unlock_radius_m: story.unlock_radius_m,
      hook_preview_content: story.hook_preview_content,
      hook_preview: story.hook_preview,
      preview_excerpt: story.preview_excerpt,
      word_count: story.word_count,
      reading_time_sec: story.reading_time_sec,
      trending_score: story.trending_score,
      viewer: story.viewer
        ? {
            unlock_state: story.viewer.unlock_state,
          }
        : undefined,
    };
  });
}

export interface FeedScreenProps {
  readonly isAuthenticated: boolean;
  readonly currentUserId?: string | null;
  readonly initialTab?: FeedTab;
  readonly initialProvinceCode?: string;
  /** Tọa độ lần quét gần nhất giữ tạm trong RAM phiên hiện tại (KHÔNG lưu lịch sử vị trí). */
  readonly sessionScanCoords?: { readonly lat: number; readonly lng: number } | null;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly oracleStories?: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string>;
  readonly dailyStreak?: number;
  readonly dailyCheckinClaimed?: boolean;
  readonly dailyCheckinBusy?: boolean;
  readonly onPressDailyCheckin?: () => void;
  readonly onSelectOracleStory?: (story: RetentionStoryInput) => void;
  readonly renderNightOracleModal?: (props: NightOracleModalProps) => ReactNode;
  readonly onFetchFeed?: (params: {
    readonly tab: FeedTab;
    readonly provinceCode: string;
    readonly cursor: string | null;
  }) => Promise<FeedPage>;
  readonly onOpenStory: (story: FeedStory) => void;
  readonly onOpenAuthor?: (author: FeedAuthor) => void;
  readonly onOpenSignIn?: () => void;
}

/**
 * Màn hình Bảng Tin 3 luồng kiểu tạp chí phẳng (Quanh bạn · Đang theo dõi · Thịnh hành).
 * Đã gỡ bỏ hoàn toàn banner điểm danh, banner Quẻ Đêm và banner audio lặp đầu trang theo DESIGN_RULES.md.
 */
export function FeedScreen({
  isAuthenticated,
  currentUserId = null,
  initialTab = "nearby",
  initialProvinceCode,
  sessionScanCoords = null,
  apiClient,
  onFetchFeed,
  onOpenStory,
  onOpenAuthor,
  onOpenSignIn,
}: FeedScreenProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const audioPlayer = useOptionalAudioPlayer();
  const layers = SURFACE_LAYERS[mode];
  const [activeTab, setActiveTab] = useState<FeedTab>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<FeedCategoryFilter>("ALL");

  const resolvedInitialProvince = useMemo(() => {
    if (
      initialProvinceCode !== undefined &&
      PROVINCE_BY_CODE.has(initialProvinceCode)
    ) {
      return initialProvinceCode;
    }
    if (sessionScanCoords !== null) {
      return findNearestProvince(sessionScanCoords.lat, sessionScanCoords.lng)
        .code;
    }
    return DEFAULT_PROVINCE_CODE;
  }, [initialProvinceCode, sessionScanCoords]);

  const [provinceCode, setProvinceCode] = useState<string>(resolvedInitialProvince);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [provinceQuery, setProvinceQuery] = useState("");

  const [stories, setStories] = useState<readonly FeedStory[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [actionStory, setActionStory] = useState<FeedStory | null>(null);
  const [reportStory, setReportStory] = useState<FeedStory | null>(null);
  const [blockTarget, setBlockTarget] = useState<FeedAuthor | null>(null);
  const [shareStory, setShareStory] = useState<FeedStory | null>(null);

  const currentProvince =
    PROVINCE_BY_CODE.get(provinceCode) ?? (VIETNAM_PROVINCES[0] as ProvinceInfo);
  const filteredProvinces = useMemo(
    () => filterProvincesOffline(provinceQuery),
    [provinceQuery],
  );
  const visibleStories = useMemo(() => {
    if (categoryFilter === "ALL") return stories;
    return stories.filter((story) => story.category === categoryFilter);
  }, [categoryFilter, stories]);

  const primaryButtonTextColor = isDark ? colors.background : "#FDFBF7";
  const hasMiniDock = Boolean(audioPlayer?.activeTrack);

  const loadFeed = useCallback(
    async (options: {
      readonly tab: FeedTab;
      readonly code: string;
      readonly cursor: string | null;
      readonly mode: "initial" | "refresh" | "more";
    }) => {
      if (options.tab === "following" && !isAuthenticated) {
        setStories([]);
        setNextCursor(null);
        setErrorMessage(null);
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
        return;
      }

      if (options.mode === "initial") setLoading(true);
      if (options.mode === "refresh") setRefreshing(true);
      if (options.mode === "more") setLoadingMore(true);
      setErrorMessage(null);

      try {
        let page: FeedPage;
        if (onFetchFeed !== undefined) {
          page = await onFetchFeed({
            tab: options.tab,
            provinceCode: options.code,
            cursor: options.cursor,
          });
        } else if (apiClient !== undefined) {
          page = await apiClient.request<FeedPage>(
            buildFeedRequestPath({
              tab: options.tab,
              provinceCode: options.code,
              cursor: options.cursor,
            }),
            {
              method: "GET",
              auth: isAuthenticated || options.tab === "following",
            },
          );
        } else {
          page = { items: [], next_cursor: null };
        }

        setStories((prev) =>
          options.mode === "more"
            ? dedupeFeedStories(prev, page.items)
            : dedupeFeedStories([], page.items),
        );
        setNextCursor(page.next_cursor);
      } catch (error) {
        setErrorMessage(
          error instanceof ApiClientError
            ? error.userMessage
            : "Chưa tải được bảng tin lúc này. Bạn kéo xuống để thử lại nhé.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [apiClient, isAuthenticated, onFetchFeed],
  );

  useEffect(() => {
    void loadFeed({
      tab: activeTab,
      code: provinceCode,
      cursor: null,
      mode: "initial",
    });
  }, [activeTab, loadFeed, provinceCode]);

  const handleRefresh = () => {
    void loadFeed({
      tab: activeTab,
      code: provinceCode,
      cursor: null,
      mode: "refresh",
    });
  };

  const handleLoadMore = () => {
    if (loading || loadingMore || refreshing || nextCursor === null) return;
    void loadFeed({
      tab: activeTab,
      code: provinceCode,
      cursor: nextCursor,
      mode: "more",
    });
  };

  const handleFollowingSync = (authorId: string, nextFollowing: boolean) => {
    setStories((prev) =>
      prev.map((story) =>
        story.author.id === authorId
          ? {
              ...story,
              viewer: {
                unlock_state: story.viewer?.unlock_state ?? "LOCKED",
                my_reaction: story.viewer?.my_reaction ?? null,
                bookmarked: story.viewer?.bookmarked ?? false,
                following_author: nextFollowing,
              },
            }
          : story,
      ),
    );
  };

  const handleBlockedAuthor = (blockedUserId: string) => {
    setStories((prev) =>
      prev.filter((story) => story.author.id !== blockedUserId),
    );
  };

  const renderEmptyState = () => {
    if (loading) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primaryAccessible} size="large" />
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Đang mở Bảng Tin...
          </Text>
        </View>
      );
    }

    if (activeTab === "following" && !isAuthenticated) {
      return (
        <View style={styles.emptyBlock}>
          <Text style={[typography.subheading, { color: colors.textPrimary }]}>
            Theo dõi những Người Giữ Lửa
          </Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Đăng nhập để lưu danh sách tác giả yêu thích và đón đọc câu chuyện mới nhất của họ.
          </Text>
          {onOpenSignIn !== undefined ? (
            <TactilePressable
              accessibilityLabel="Đăng nhập để xem luồng đang theo dõi"
              accessibilityRole="button"
              onPress={onOpenSignIn}
              style={[
                styles.primaryButton,
                { backgroundColor: colors.primaryAccessible },
              ]}
            >
              <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                Đăng nhập
              </Text>
            </TactilePressable>
          ) : null}
        </View>
      );
    }

    if (errorMessage !== null) {
      return (
        <View style={styles.emptyBlock}>
          <Text
            accessibilityRole="alert"
            style={[typography.body, { color: colors.alertMystery }]}
          >
            {errorMessage}
          </Text>
          <TactilePressable
            accessibilityLabel="Thử tải lại bảng tin"
            accessibilityRole="button"
            onPress={handleRefresh}
            style={[
              styles.secondaryButton,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text style={[typography.button, { color: colors.primaryAccessible }]}>
              Thử lại
            </Text>
          </TactilePressable>
        </View>
      );
    }

    if (stories.length > 0 && visibleStories.length === 0 && categoryFilter !== "ALL") {
      return (
        <View style={styles.emptyBlock}>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Chưa có câu chuyện nào thuộc thể loại đang chọn trong danh sách này.
          </Text>
          <TactilePressable
            accessibilityLabel="Xem tất cả thể loại"
            accessibilityRole="button"
            onPress={() => setCategoryFilter("ALL")}
            style={[
              styles.secondaryButton,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
              Hiện tất cả thể loại
            </Text>
          </TactilePressable>
        </View>
      );
    }

    const emptyCopy =
      activeTab === "nearby"
        ? `Chưa có câu chuyện nào ở ${currentProvince.name} lúc này. Bạn có thể đổi sang tỉnh/thành khác để khám phá thêm.`
        : activeTab === "following"
          ? "Bạn chưa theo dõi tác giả nào hoặc họ chưa đăng câu chuyện mới."
          : "Chưa có câu chuyện thịnh hành nào lúc này. Kéo xuống để làm mới.";

    return (
      <View style={styles.emptyBlock}>
        <Text style={[typography.body, { color: colors.textMuted }]}>
          {emptyCopy}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={[styles.topHeader, { borderBottomColor: colors.border }]}>
        <Text style={[typography.heading, { color: colors.textPrimary }]}>
          Bảng Tin
        </Text>

        <AnimatedSegmentedControl
          accessibilityLabel="Chọn mục Bảng Tin"
          onChange={setActiveTab}
          options={FEED_TABS.map((tab) => ({
            value: tab.key,
            label: tab.label,
            accessibilityLabel: tab.label,
          }))}
          styleMode={mode}
          tone="amber"
          value={activeTab}
        />

        <EdgeFadeScrollView
          contentContainerStyle={styles.filterStrip}
          fadeColor={colors.background}
        >
          {activeTab === "nearby" ? (
            <TactilePressable
              accessibilityLabel={`Đang xem truyện tại ${currentProvince.name}. Chạm để đổi tỉnh hoặc thành phố`}
              accessibilityRole="button"
              onPress={() => setPickerVisible(true)}
              style={[
                styles.filterChip,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[typography.label, { color: colors.primaryAccessible }]}
              >
                {currentProvince.name} · Đổi
              </Text>
            </TactilePressable>
          ) : null}

          {FEED_CATEGORY_CHIPS.map((chip) => {
            const active = categoryFilter === chip.key;
            return (
              <TactilePressable
                accessibilityLabel={`Lọc thể loại ${chip.label}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                key={chip.key}
                onPress={() => setCategoryFilter(chip.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.textPrimary : colors.surfaceSubtle,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    typography.label,
                    { color: active ? colors.background : colors.textPrimary },
                  ]}
                >
                  {chip.label}
                </Text>
              </TactilePressable>
            );
          })}
        </EdgeFadeScrollView>
      </View>

      <FlatList
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 36 + (hasMiniDock ? MINI_DOCK_CLEARANCE_PX : 0) },
        ]}
        data={visibleStories}
        initialNumToRender={6}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={renderEmptyState}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator color={colors.primaryAccessible} size="small" />
            </View>
          ) : undefined
        }
        maxToRenderPerBatch={6}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            onRefresh={handleRefresh}
            refreshing={refreshing}
            tintColor={colors.primaryAccessible}
          />
        }
        renderItem={({ item, index }) => (
          <StoryFeedCard
            apiClient={apiClient}
            currentUserId={currentUserId}
            isHeroSpotlight={index === 0}
            onFollowingChange={handleFollowingSync}
            onPressAuthor={onOpenAuthor}
            onPressMore={(target) => setActionStory(target)}
            onPressShare={(target) => setShareStory(target)}
            onPressStory={onOpenStory}
            story={item}
          />
        )}
        windowSize={7}
      />

      {/* Bộ chọn tỉnh/thành chạy hoàn toàn trên máy */}
      <Modal
        animationType="slide"
        onRequestClose={() => setPickerVisible(false)}
        transparent
        visible={pickerVisible}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityLabel="Đóng chọn tỉnh thành"
            accessibilityRole="button"
            onPress={() => setPickerVisible(false)}
            style={[styles.scrim, { backgroundColor: layers.scrim }]}
          />
          <View
            style={[
              styles.pickerSheet,
              ELEVATION.sheet,
              {
                backgroundColor: colors.surface,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <Text style={[typography.heading, { color: colors.textPrimary }]}>
              Chọn tỉnh/thành
            </Text>
            <TextInput
              accessibilityLabel="Tìm tỉnh hoặc thành phố"
              onChangeText={setProvinceQuery}
              placeholder="Gõ tên tỉnh/thành (Hà Nội, Đà Nẵng, Hội An...)"
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.searchInput,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surfaceSubtle,
                },
              ]}
              value={provinceQuery}
            />

            <FlatList
              data={filteredProvinces}
              keyExtractor={(item) => item.code}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const selected = item.code === provinceCode;
                return (
                  <TactilePressable
                    accessibilityLabel={`Chọn ${item.name}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    feedback="tint"
                    onPress={() => {
                      setProvinceCode(item.code);
                      setPickerVisible(false);
                      setProvinceQuery("");
                    }}
                    style={[
                      styles.provinceRow,
                      {
                        borderBottomColor: colors.border,
                        backgroundColor: selected ? layers.amberTint : "transparent",
                      },
                    ]}
                  >
                    <View style={styles.provinceRowMeta}>
                      <Text
                        style={[
                          typography.bodySemiBold,
                          {
                            color: selected
                              ? colors.primaryAccessible
                              : colors.textPrimary,
                          },
                        ]}
                      >
                        {item.name}
                      </Text>
                      {item.mergedFrom !== null ? (
                        <Text
                          style={[
                            typography.caption,
                            { color: colors.textMuted },
                          ]}
                        >
                          {item.mergedFrom}
                        </Text>
                      ) : null}
                    </View>
                    {selected ? (
                      <Text
                        style={[
                          typography.label,
                          { color: colors.primaryAccessible },
                        ]}
                      >
                        ✓
                      </Text>
                    ) : null}
                  </TactilePressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Menu hành động an toàn (⋯): Báo cáo & Chặn tác giả */}
      <Modal
        animationType="fade"
        onRequestClose={() => setActionStory(null)}
        transparent
        visible={actionStory !== null}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityLabel="Đóng menu tùy chọn"
            accessibilityRole="button"
            onPress={() => setActionStory(null)}
            style={[styles.scrim, { backgroundColor: layers.scrim }]}
          />
          <View
            style={[
              styles.actionSheet,
              ELEVATION.sheet,
              { backgroundColor: colors.surface },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <TactilePressable
              accessibilityLabel="Báo cáo câu chuyện này"
              accessibilityRole="button"
              feedback="tint"
              onPress={() => {
                const target = actionStory;
                setActionStory(null);
                setReportStory(target);
              }}
              style={[styles.actionItem, { borderBottomColor: colors.border }]}
            >
              <Text
                style={[typography.bodySemiBold, { color: colors.alertMystery }]}
              >
                Báo cáo câu chuyện
              </Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Có tùy chọn tạm ẩn ngay nếu nội dung liên quan đến bạn
              </Text>
            </TactilePressable>

            {actionStory !== null &&
            !actionStory.author.is_deleted &&
            actionStory.author.id !== currentUserId ? (
              <TactilePressable
                accessibilityLabel={`Chặn tác giả ${actionStory.author.display_name}`}
                accessibilityRole="button"
                feedback="tint"
                onPress={() => {
                  const author = actionStory.author;
                  setActionStory(null);
                  setBlockTarget(author);
                }}
                style={[styles.actionItem, { borderBottomColor: colors.border }]}
              >
                <Text
                  style={[
                    typography.bodySemiBold,
                    { color: colors.textPrimary },
                  ]}
                >
                  Chặn tác giả {actionStory.author.display_name}
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  Ẩn toàn bộ truyện và bình luận giữa hai bên
                </Text>
              </TactilePressable>
            ) : null}

            <TactilePressable
              accessibilityLabel="Hủy"
              accessibilityRole="button"
              onPress={() => setActionStory(null)}
              style={styles.cancelSheetButton}
            >
              <Text style={[typography.label, { color: colors.textMuted }]}>
                Đóng
              </Text>
            </TactilePressable>
          </View>
        </View>
      </Modal>

      <ReportSheet
        apiClient={apiClient}
        onClose={() => setReportStory(null)}
        onReported={(_reason, result) => {
          if (shouldAutoHideReportedStory(result) && reportStory !== null) {
            const hiddenId = reportStory.id;
            setStories((prev) => prev.filter((item) => item.id !== hiddenId));
          }
        }}
        targetId={reportStory?.id ?? ""}
        targetTitle={reportStory?.title}
        targetType="STORY"
        visible={reportStory !== null}
      />

      <BlockConfirmDialog
        apiClient={apiClient}
        onBlocked={handleBlockedAuthor}
        onClose={() => setBlockTarget(null)}
        targetDisplayName={blockTarget?.display_name ?? ""}
        targetUserId={blockTarget?.id ?? ""}
        visible={blockTarget !== null}
      />

      <ShareCardModal
        apiClient={apiClient}
        onClose={() => setShareStory(null)}
        story={
          shareStory !== null
            ? {
                id: shareStory.id,
                slug: shareStory.slug,
                title: shareStory.title,
                place_label: shareStory.place_label,
                ward_display_name:
                  shareStory.ward_display_name || shareStory.ward_or_commune_name || "",
                province_name: shareStory.province_name,
                hook_preview: getFeedStoryPreviewText(shareStory),
                author_name: shareStory.author.display_name,
              }
            : null
        }
        visible={shareStory !== null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topHeader: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  filterStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 38,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingTop: 0,
  },
  centerState: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 12,
  },
  emptyBlock: {
    paddingHorizontal: 20,
    paddingVertical: 32,
    gap: 12,
  },
  primaryButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  secondaryButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: "center",
  },
  modalOverlay: {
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
  pickerSheet: {
    maxHeight: "82%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: RADII.full,
    alignSelf: "center",
  },
  searchInput: {
    minHeight: 46,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    paddingHorizontal: 14,
  },
  provinceRow: {
    minHeight: 48,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderBottomWidth: HAIRLINE_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  provinceRowMeta: {
    flex: 1,
    gap: 2,
  },
  actionSheet: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 4,
  },
  actionItem: {
    minHeight: 54,
    paddingVertical: 12,
    borderBottomWidth: HAIRLINE_WIDTH,
    gap: 4,
  },
  cancelSheetButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
});
