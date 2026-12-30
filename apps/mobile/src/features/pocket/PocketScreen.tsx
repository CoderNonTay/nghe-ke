import {
  type ArtifactUnlockState,
  buildJourneyNotebook,
  buildLanternTrails,
  BUSINESS_RULES,
  cutStoryPreview,
  type LanternTrail,
  type PostcardArchiveItem,
  type RetentionStoryInput,
  type StoryCategory,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { PerspectiveCard3D } from "../../components/PerspectiveCard3D";
import { TactilePressable } from "../../components/TactilePressable";
import {
  resolveCategoryAccent,
  resolveRegionCodeMonogram,
} from "../../lib/story-artwork";
import type { PocketStoryRecord } from "../../offline/pocket-repo";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  MONOGRAPH_METRICS,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { ArtifactCabinetView } from "../artifacts/ArtifactCabinetView";
import { ArtifactInspectorModal } from "../artifacts/ArtifactInspectorModal";
import { StoryAudioPlayerCard } from "../audio";
import { JourneyNotebookModal, loadPostcardArchive } from "../notebook/JourneyNotebookView";
import {
  type PassportCellItem,
  PassportGrid,
  type PassportProvinceEntry,
} from "../quests/PassportGrid";
import {
  formatOilLampStreakTitle,
  type Phase1AQuestCode,
  type QuestItemState,
  QuestStation,
} from "../quests/QuestStation";
import type { ShareableStory } from "../share/ShareCardModal";
import { OfflineBanner } from "./OfflineBanner";
import { isFieldUnlockMethod, StampSeal } from "./StampSeal";

export type PocketTabSection = "pocket" | "passport" | "artifacts" | "quests";

const PROVINCE_NAME_BY_CODE = new Map<string, string>(
  VIETNAM_PROVINCES.map((p) => [p.code, p.name]),
);

/** Chuyển `PocketStoryRecord` thành `ShareableStory` cho `ShareCardModal` (chỉ trích dẫn trong giới hạn đọc thử 20%). */
export function buildPocketShareableStory(
  story: PocketStoryRecord,
  nationalStories: readonly RetentionStoryInput[] = [],
): ShareableStory {
  const matched = nationalStories.find((item) => item.id === story.storyId);
  const rawHook =
    matched?.hook_preview_content ??
    matched?.hook_preview ??
    matched?.preview_excerpt ??
    (story.body ? cutStoryPreview(story.body).previewText : "");
  const cleanHook = rawHook.replace(/\s+/g, " ").trim();
  const hookPreview =
    cleanHook.length > 0 ? cleanHook : `${story.title} · ${story.placeLabel}`;

  return {
    id: story.storyId,
    slug: story.slug && story.slug.trim().length > 0 ? story.slug : story.storyId,
    title: story.title,
    place_label: story.placeLabel,
    ward_display_name: story.ward,
    province_name:
      matched?.province_name ??
      PROVINCE_NAME_BY_CODE.get(story.provinceCode) ??
      "Việt Nam",
    hook_preview: hookPreview,
    author_name: story.authorName,
  };
}

const CATEGORY_LABELS: Readonly<Record<StoryCategory, string>> = {
  CULTURE_HISTORY: "Văn hóa · Lịch sử",
  STREET_LIFE: "Chuyện phố phường",
  LEGEND_MYSTERY: "Truyền thuyết · Bí ẩn",
};

export interface PocketScreenProps {
  readonly isAuthenticated: boolean;
  readonly stories: readonly PocketStoryRecord[];
  readonly isOffline: boolean;
  readonly isDataSaver?: boolean;
  readonly isSyncing?: boolean;
  readonly downloadingStoryId?: string | null;
  readonly domLuaBalance: number;
  readonly domLuaCap?: number;
  readonly currentStreak: number;
  readonly targetStreak?: number;
  readonly quests: readonly QuestItemState[];
  readonly claimingQuestCode?: string | null;
  readonly questStatusMessage?: string | null;
  readonly passportEntries?: readonly PassportProvinceEntry[];
  readonly nationalStories?: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string> | readonly string[];
  readonly trails?: readonly LanternTrail[];
  readonly postcards?: readonly PostcardArchiveItem[];
  readonly initialSection?: PocketTabSection;
  readonly onSync: () => void | Promise<void>;
  readonly onDownloadStory: (storyId: string) => void | Promise<void>;
  readonly onUpdateScrollPct?: (storyId: string, scrollPct: number) => void;
  readonly onClaimQuest: (questCode: Phase1AQuestCode) => void | Promise<void>;
  readonly onOpenProvinceOnMap?: (cell: PassportCellItem) => void;
  readonly onOpenProvinceGazetteer?: (cell: PassportCellItem) => void;
  readonly onOpenNotebook?: () => void;
  readonly onShareStory?: (story: PocketStoryRecord) => void;
  readonly onOpenSignIn: () => void;
}

/**
 * Màn hình Tab 4: Túi Ký Ức ngoại tuyến, Hộ chiếu 34 tỉnh & Trạm Nhiệm Vụ (0 ảnh AI `.webp`):
 * - Bộ chuyển đoạn kiểu Apple (`Đã mở khóa` | `Hộ chiếu 34 tỉnh` | `Trạm Nhiệm Vụ`).
 * - Thẻ truyện Editorial Monograph 2 lớp với vạch nhấn 3px và dấu mộc `0đ GPS` vs `20đ Đốm Lửa`.
 */
export function PocketScreen({
  isAuthenticated,
  stories,
  isOffline,
  isDataSaver = false,
  isSyncing = false,
  downloadingStoryId = null,
  domLuaBalance,
  domLuaCap = BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  currentStreak,
  targetStreak = BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
  quests,
  claimingQuestCode = null,
  questStatusMessage = null,
  passportEntries = [],
  nationalStories = [],
  unlockedStoryIds,
  trails,
  postcards,
  initialSection = "pocket",
  onSync,
  onDownloadStory,
  onUpdateScrollPct,
  onClaimQuest,
  onOpenProvinceOnMap,
  onOpenProvinceGazetteer,
  onOpenNotebook,
  onShareStory,
  onOpenSignIn,
}: PocketScreenProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const [section, setSection] = useState<PocketTabSection>(initialSection);
  const [readingStory, setReadingStory] = useState<PocketStoryRecord | null>(null);
  const [selectedProvinceFilter, setSelectedProvinceFilter] = useState<string | null>(null);
  const [inspectedArtifact, setInspectedArtifact] = useState<ArtifactUnlockState | null>(null);
  const [internalNotebookOpen, setInternalNotebookOpen] = useState(false);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const unlockedSet = useMemo(
    () => (unlockedStoryIds instanceof Set ? unlockedStoryIds : new Set(unlockedStoryIds ?? [])),
    [unlockedStoryIds],
  );
  const resolvedTrails = useMemo(
    () => trails ?? buildLanternTrails(nationalStories, unlockedSet),
    [nationalStories, trails, unlockedSet],
  );
  const resolvedPostcards = useMemo(
    () => postcards ?? loadPostcardArchive(),
    [postcards],
  );
  const notebookEntry = useMemo(
    () =>
      buildJourneyNotebook({
        stories: nationalStories,
        unlockedStoryIds: unlockedSet,
        passportEntries,
        trails: resolvedTrails,
        streakDays: currentStreak,
        postcards: resolvedPostcards,
      }),
    [currentStreak, nationalStories, passportEntries, resolvedPostcards, resolvedTrails, unlockedSet],
  );

  const filteredStories =
    selectedProvinceFilter !== null
      ? stories.filter((story) => story.provinceCode === selectedProvinceFilter)
      : stories;

  const handleSelectProvince = (cell: PassportCellItem) => {
    setSelectedProvinceFilter(cell.provinceCode);
    setSection("pocket");
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            {section === "pocket"
              ? "Túi Ký Ức"
              : section === "passport"
                ? "Hộ Chiếu 34 Tỉnh"
                : section === "artifacts"
                  ? "Tủ Hiện Vật 3D"
                  : "Trạm Nhiệm Vụ"}
          </Text>

          <View style={styles.headerActions}>
            <TactilePressable
              accessibilityLabel="Mở Sổ tay hành trình lữ khách"
              accessibilityRole="button"
              onPress={() => {
                if (onOpenNotebook) {
                  onOpenNotebook();
                } else {
                  setInternalNotebookOpen(true);
                }
              }}
              style={[
                styles.notebookChip,
                {
                  borderColor: layers.jadeBorder,
                  backgroundColor: layers.jadeTint,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.secondaryField }]}>
                Sổ tay
              </Text>
            </TactilePressable>

            {section === "pocket" && isAuthenticated ? (
              <TactilePressable
                accessibilityLabel="Đồng bộ Túi Ký Ức"
                accessibilityRole="button"
                accessibilityState={{ busy: isSyncing, disabled: isSyncing }}
                disabled={isSyncing}
                onPress={() => {
                  void onSync();
                }}
                style={[
                  styles.syncButton,
                  {
                    borderColor: layers.hairline,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                {isSyncing ? (
                  <ActivityIndicator color={colors.primaryAccessible} size="small" />
                ) : (
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>Đồng bộ</Text>
                )}
              </TactilePressable>
            ) : null}
          </View>
        </View>

        {/* Tóm tắt Ví Đốm Lửa & chuỗi điểm danh */}
        <View
          style={[
            styles.summaryStrip,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
            },
          ]}
        >
          <View style={styles.summaryStripMeta}>
            <Text style={[typography.label, styles.tabularText, { color: colors.textPrimary }]}>
              {formatOilLampStreakTitle(currentStreak)} · {domLuaBalance}/{domLuaCap} Đốm Lửa
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Giữ nhịp {targetStreak} đêm liên tiếp · Tự động thưởng +{BUSINESS_RULES.QUEST_STREAK_7_REWARD} Đốm Lửa
            </Text>
          </View>
        </View>

        <AnimatedSegmentedControl
          accessibilityLabel="Chọn ngăn trong Túi Ký Ức"
          onChange={setSection}
          options={[
            { value: "pocket", label: "Đã mở" },
            { value: "passport", label: "Hộ chiếu" },
            { value: "artifacts", label: "Hiện vật 3D" },
            { value: "quests", label: "Nhiệm vụ" },
          ]}
          styleMode={mode}
          tone="amber"
          value={section}
        />

        <OfflineBanner
          isDataSaver={isDataSaver}
          isOffline={isOffline}
          onRetrySync={() => {
            void onSync();
          }}
        />

        {section === "quests" ? (
          <QuestStation
            balance={domLuaBalance}
            cap={domLuaCap}
            claimingCode={claimingQuestCode}
            currentStreak={currentStreak}
            isAuthenticated={isAuthenticated}
            onClaimQuest={onClaimQuest}
            onOpenPassport={() => setSection("passport")}
            onOpenSignIn={onOpenSignIn}
            quests={quests}
            statusMessage={questStatusMessage}
            targetStreak={targetStreak}
          />
        ) : section === "passport" ? (
          <PassportGrid
            entries={passportEntries}
            onOpenProvinceGazetteer={onOpenProvinceGazetteer}
            onOpenProvinceOnMap={onOpenProvinceOnMap}
            onSelectProvince={handleSelectProvince}
            stories={nationalStories}
            unlockedStoryIds={unlockedStoryIds}
          />
        ) : section === "artifacts" ? (
          <ArtifactCabinetView
            onInspectArtifact={(state) => setInspectedArtifact(state)}
            passportEntries={passportEntries}
            stories={nationalStories}
            streakDays={currentStreak}
            styleMode={mode}
            trails={resolvedTrails}
            unlockedStoryIds={unlockedSet}
          />
        ) : (
          <View style={styles.pocketBody}>
            {selectedProvinceFilter !== null ? (
              <View
                style={[
                  styles.filterChipRow,
                  { backgroundColor: colors.surface, borderColor: layers.hairline },
                ]}
              >
                <Text numberOfLines={1} style={[typography.caption, styles.filterLabel, { color: colors.textPrimary }]}>
                  Đang lọc: {PROVINCE_NAME_BY_CODE.get(selectedProvinceFilter) ?? selectedProvinceFilter}
                </Text>
                <TactilePressable
                  accessibilityLabel="Bỏ lọc tỉnh thành"
                  accessibilityRole="button"
                  onPress={() => setSelectedProvinceFilter(null)}
                  style={styles.clearFilterBtn}
                >
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    Xem tất cả
                  </Text>
                </TactilePressable>
              </View>
            ) : null}

            {!isAuthenticated ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: layers.hairline,
                  },
                ]}
              >
                <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                  Giữ lại những câu chuyện đã mở khóa
                </Text>
                <Text style={[typography.body, styles.centerText, { color: colors.textMuted }]}>
                  Đăng nhập để lưu truyện đã mở khóa vào Túi Ký Ức, đọc ngoại tuyến không cần mạng và nhận Đốm Lửa mỗi ngày.
                </Text>
                <TactilePressable
                  accessibilityLabel="Đăng nhập vào Túi Ký Ức"
                  accessibilityRole="button"
                  onPress={onOpenSignIn}
                  style={[styles.primaryButton, { backgroundColor: colors.primaryAccessible }]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Đăng nhập
                  </Text>
                </TactilePressable>
              </View>
            ) : filteredStories.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: layers.hairline,
                  },
                ]}
              >
                <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                  Túi Ký Ức chưa có câu chuyện nào
                </Text>
                <Text style={[typography.body, styles.centerText, { color: colors.textMuted }]}>
                  Khi bạn mở khóa thực địa trên Bản Đồ hoặc mở khóa bằng Đốm Lửa, toàn văn câu chuyện sẽ được giữ lại tại đây để đọc cả khi ngoại tuyến.
                </Text>
                <TactilePressable
                  accessibilityLabel="Mở Trạm Nhiệm Vụ để nhận thêm Đốm Lửa"
                  accessibilityRole="button"
                  onPress={() => setSection("quests")}
                  style={[styles.primaryButton, { backgroundColor: colors.primaryAccessible }]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Ghé Trạm Nhiệm Vụ
                  </Text>
                </TactilePressable>
              </View>
            ) : (
              filteredStories.map((story) => {
                const isReadyOffline = story.body !== null;
                const isDownloading = downloadingStoryId === story.storyId;
                const categoryColor = resolveCategoryAccent(story.category, mode);
                const monogram = resolveRegionCodeMonogram(story.provinceCode, story.ward);
                const isField = isFieldUnlockMethod(story.unlockMethod);

                return (
                  <PerspectiveCard3D
                    contentStyle={styles.storyCardInner}
                    key={story.storyId}
                    maxTiltDeg={4}
                    style={[
                      styles.storyCard,
                      ELEVATION.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isField ? layers.jadeBorder : layers.hairline,
                      },
                    ]}
                    styleMode={mode}
                  >
                    <View
                      pointerEvents="none"
                      style={[
                        styles.categoryStripe,
                        { backgroundColor: isField ? colors.secondaryField : categoryColor },
                      ]}
                    />

                    <View style={styles.storyTopRow}>
                      <View style={styles.storyMetaLeft}>
                        <View
                          style={[
                            styles.monogramBadge,
                            { backgroundColor: colors.background, borderColor: layers.hairline },
                          ]}
                        >
                          <Text style={[typography.caption, { color: categoryColor }]}>
                            {monogram}
                          </Text>
                        </View>
                        <Text style={[typography.caption, { color: categoryColor }]}>
                          {CATEGORY_LABELS[story.category]}
                        </Text>
                      </View>

                      {isField ? (
                        <StampSeal
                          compact
                          stampLabel={story.stampLabel}
                          unlockMethod={story.unlockMethod}
                        />
                      ) : (
                        <View
                          style={[
                            styles.domLuaBadge,
                            {
                              backgroundColor: layers.amberTint,
                              borderColor: layers.amberBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.caption,
                              styles.tabularText,
                              { color: colors.primaryAccessible },
                            ]}
                          >
                            {BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA}đ Đốm Lửa
                          </Text>
                        </View>
                      )}
                    </View>

                    <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                      {story.title}
                    </Text>

                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {story.placeLabel} · {story.ward} · Tác giả: {story.authorName}
                    </Text>

                    <View style={styles.storyFooter}>
                      <Text
                        style={[
                          typography.caption,
                          styles.tabularText,
                          {
                            color: isReadyOffline ? colors.secondaryField : colors.textMuted,
                          },
                        ]}
                      >
                        {isReadyOffline
                          ? `Sẵn sàng đọc ngoại tuyến · Đã đọc ${story.scrollPct}%`
                          : "Chưa tải toàn văn về máy"}
                      </Text>

                      <View style={styles.cardActionsRow}>
                        {isReadyOffline ? (
                          <TactilePressable
                            accessibilityLabel={`Đọc truyện ${story.title}`}
                            accessibilityRole="button"
                            onPress={() => setReadingStory(story)}
                            style={[
                              styles.cardActionButton,
                              { backgroundColor: colors.primaryAccessible },
                            ]}
                          >
                            <Text style={[typography.label, { color: primaryButtonTextColor }]}>
                              Đọc ngay
                            </Text>
                          </TactilePressable>
                        ) : (
                          <TactilePressable
                            accessibilityLabel={`Tải truyện ${story.title} để đọc ngoại tuyến`}
                            accessibilityRole="button"
                            accessibilityState={{ busy: isDownloading, disabled: isDownloading || isOffline }}
                            disabled={isDownloading || isOffline}
                            onPress={() => {
                              void onDownloadStory(story.storyId);
                            }}
                            style={[
                              styles.cardActionButton,
                              {
                                backgroundColor: colors.background,
                                borderColor: colors.primaryAccessible,
                                borderWidth: 1,
                                opacity: isOffline ? 0.5 : 1,
                              },
                            ]}
                          >
                            {isDownloading ? (
                              <ActivityIndicator color={colors.primaryAccessible} size="small" />
                            ) : (
                              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                                Tải để đọc ngoại tuyến
                              </Text>
                            )}
                          </TactilePressable>
                        )}

                        {onShareStory !== undefined ? (
                          <TactilePressable
                            accessibilityLabel={`Thẻ chia sẻ bưu thiếp ${story.title}`}
                            accessibilityRole="button"
                            onPress={() => onShareStory(story)}
                            style={[
                              styles.cardShareButton,
                              {
                                backgroundColor: layers.amberTint,
                                borderColor: layers.amberBorder,
                              },
                            ]}
                          >
                            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                              Thẻ chia sẻ
                            </Text>
                          </TactilePressable>
                        ) : null}
                      </View>
                    </View>
                  </PerspectiveCard3D>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setReadingStory(null)}
        visible={readingStory !== null}
      >
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
          <View style={[styles.readerHeader, { borderBottomColor: layers.hairline }]}>
            <TactilePressable
              accessibilityLabel="Quay lại Túi Ký Ức"
              accessibilityRole="button"
              onPress={() => setReadingStory(null)}
              style={styles.backButton}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                ← Túi Ký Ức
              </Text>
            </TactilePressable>
            <View style={styles.readerHeaderRight}>
              <Text style={[typography.caption, { color: colors.secondaryField }]}>
                Đọc ngoại tuyến
              </Text>
              {onShareStory !== undefined && readingStory !== null ? (
                <TactilePressable
                  accessibilityLabel={`In bưu thiếp và chia sẻ ${readingStory.title}`}
                  accessibilityRole="button"
                  onPress={() => {
                    const target = readingStory;
                    setReadingStory(null);
                    onShareStory(target);
                  }}
                  style={[
                    styles.readerShareButton,
                    {
                      backgroundColor: layers.amberTint,
                      borderColor: layers.amberBorder,
                    },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    Bưu thiếp
                  </Text>
                </TactilePressable>
              ) : null}
            </View>
          </View>

          {readingStory !== null ? (
            <ScrollView
              contentContainerStyle={styles.readerContent}
              onScroll={(event) => {
                const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
                const scrollable = Math.max(1, contentSize.height - layoutMeasurement.height);
                const pct = Math.min(100, Math.round((contentOffset.y / scrollable) * 100));
                onUpdateScrollPct?.(readingStory.storyId, pct);
              }}
              scrollEventThrottle={400}
            >
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {readingStory.placeLabel} · {readingStory.ward}
              </Text>

              <Text style={[typography.storyTitle, { color: colors.textPrimary }]}>
                {readingStory.title}
              </Text>

              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Tác giả: {readingStory.authorName}
              </Text>

              <StampSeal
                stampLabel={readingStory.stampLabel}
                unlockMethod={readingStory.unlockMethod}
              />

              {LT_AUDIO_ENABLED ? (
                isOffline ? (
                  <View
                    style={[
                      styles.offlineAudioNote,
                      { backgroundColor: colors.surface, borderColor: layers.hairline },
                    ]}
                  >
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      Đang ngoại tuyến · chỉ đọc văn bản đã lưu, kết nối mạng để phát âm thanh kể chuyện từ máy chủ.
                    </Text>
                  </View>
                ) : (
                  <StoryAudioPlayerCard
                    compact
                    story={{
                      id: readingStory.storyId,
                      slug: readingStory.slug ?? readingStory.storyId,
                      title: readingStory.title,
                      place_label: readingStory.placeLabel,
                      province_code: readingStory.provinceCode,
                      unlock_state: "UNLOCKED",
                    }}
                  />
                )
              ) : null}

              <Text style={[typography.storyBody, { color: colors.textPrimary }]}>
                {readingStory.body ?? ""}
              </Text>

              {readingStory.sourceNote ? (
                <View
                  style={[
                    styles.sourceNoteCard,
                    { backgroundColor: colors.surface, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    NGUỒN THAM KHẢO
                  </Text>
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>
                    {readingStory.sourceNote}
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>
      <ArtifactInspectorModal
        artifactState={inspectedArtifact}
        onClose={() => setInspectedArtifact(null)}
        styleMode={mode}
        visible={inspectedArtifact !== null}
      />

      {onOpenNotebook === undefined ? (
        <JourneyNotebookModal
          notebook={notebookEntry}
          onClose={() => setInternalNotebookOpen(false)}
          styleMode={mode}
          visible={internalNotebookOpen}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 96,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  notebookChip: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  summaryStrip: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  summaryStripMeta: {
    gap: 2,
  },
  syncButton: {
    minHeight: 44,
    minWidth: 84,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  pocketBody: {
    gap: 12,
  },
  filterChipRow: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  filterLabel: {
    flex: 1,
  },
  offlineAudioNote: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  clearFilterBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  emptyCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  centerText: {
    textAlign: "center",
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  storyCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
  },
  storyCardInner: {
    position: "relative",
    paddingLeft: 18,
    paddingRight: 16,
    paddingVertical: 16,
    gap: 10,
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
  storyTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  storyMetaLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  monogramBadge: {
    minWidth: 26,
    height: 22,
    borderRadius: 6,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  domLuaBadge: {
    borderRadius: RADII.xs,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  storyFooter: {
    gap: 10,
    marginTop: 2,
  },
  cardActionButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  cardActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  cardShareButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  readerHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  readerShareButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  readerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  backButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingRight: 12,
  },
  readerContent: {
    padding: 20,
    gap: 16,
  },
  sourceNoteCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 14,
    gap: 6,
  },
});
