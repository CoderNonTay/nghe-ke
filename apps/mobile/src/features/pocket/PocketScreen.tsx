import { BUSINESS_RULES, type StoryCategory } from "@nghe-ke/shared";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PocketStoryRecord } from "../../offline/pocket-repo";
import { useTheme } from "../../theme/ThemeProvider";
import {
  type PassportCellItem,
  PassportGrid,
  type PassportProvinceEntry,
} from "../quests/PassportGrid";
import {
  type Phase1AQuestCode,
  type QuestItemState,
  QuestStation,
} from "../quests/QuestStation";
import { OfflineBanner } from "./OfflineBanner";
import { StampSeal } from "./StampSeal";

export type PocketTabSection = "pocket" | "quests" | "passport";

const CATEGORY_LABELS: Readonly<Record<StoryCategory, string>> = {
  CULTURE_HISTORY: "Văn hóa – Lịch sử",
  STREET_LIFE: "Chuyện phố phường",
  LEGEND_MYSTERY: "Truyền thuyết – Bí ẩn",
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
  readonly initialSection?: PocketTabSection;
  readonly onSync: () => void | Promise<void>;
  readonly onDownloadStory: (storyId: string) => void | Promise<void>;
  readonly onUpdateScrollPct?: (storyId: string, scrollPct: number) => void;
  readonly onClaimQuest: (questCode: Phase1AQuestCode) => void | Promise<void>;
  readonly onOpenSignIn: () => void;
}

/**
 * Màn hình Tab 4: Túi Ký Ức ngoại tuyến & Trạm Đốm Lửa (docs/07 mục 2, docs/15 S3-04, S3-05, S3-06).
 * - Đọc trọn vẹn các truyện đã tải xuống ngay cả khi bật chế độ máy bay.
 * - Nút chuyển mượt giữa Túi Ký Ức, Trạm Đốm Lửa và Hộ chiếu 34 tỉnh/thành.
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
  initialSection = "pocket",
  onSync,
  onDownloadStory,
  onUpdateScrollPct,
  onClaimQuest,
  onOpenSignIn,
}: PocketScreenProps) {
  const { colors, typography, isDark } = useTheme();
  const [section, setSection] = useState<PocketTabSection>(initialSection);
  const [readingStory, setReadingStory] = useState<PocketStoryRecord | null>(null);
  const [selectedProvinceFilter, setSelectedProvinceFilter] = useState<string | null>(null);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const filteredStories =
    selectedProvinceFilter !== null
      ? stories.filter((story) => story.provinceCode === selectedProvinceFilter)
      : stories;

  const handleSelectProvince = (cell: PassportCellItem) => {
    if (!cell.stamped) return;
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
              : section === "quests"
                ? "Trạm Đốm Lửa"
                : "Hộ Chiếu Vùng Đất"}
          </Text>

          {section === "pocket" && isAuthenticated ? (
            <Pressable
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
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              {isSyncing ? (
                <ActivityIndicator color={colors.primaryAccessible} size="small" />
              ) : (
                <Text style={[typography.label, { color: colors.primaryAccessible }]}>Đồng bộ</Text>
              )}
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.segmentBar,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {(
            [
              { id: "pocket", label: "Túi Ký Ức" },
              { id: "quests", label: "Trạm Đốm Lửa" },
              { id: "passport", label: "Hộ Chiếu" },
            ] as const
          ).map((tab) => {
            const active = section === tab.id;
            return (
              <Pressable
                accessibilityLabel={tab.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                key={tab.id}
                onPress={() => setSection(tab.id)}
                style={[
                  styles.segmentButton,
                  {
                    backgroundColor: active ? colors.primaryAccessible : "transparent",
                  },
                ]}
              >
                <Text
                  style={[
                    typography.label,
                    { color: active ? primaryButtonTextColor : colors.textPrimary },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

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
          <PassportGrid entries={passportEntries} onSelectProvince={handleSelectProvince} />
        ) : (
          <View style={styles.pocketBody}>
            {selectedProvinceFilter !== null ? (
              <View
                style={[
                  styles.filterChipRow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>
                  Đang lọc truyện theo mã tỉnh {selectedProvinceFilter}
                </Text>
                <Pressable
                  accessibilityLabel="Bỏ lọc tỉnh thành"
                  accessibilityRole="button"
                  onPress={() => setSelectedProvinceFilter(null)}
                  style={styles.clearFilterBtn}
                >
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    Xem tất cả
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {!isAuthenticated ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                  Giữ lại những câu chuyện đã mở khóa
                </Text>
                <Text style={[typography.body, styles.centerText, { color: colors.textMuted }]}>
                  Đăng nhập để lưu truyện đã mở khóa vào Túi Ký Ức, đọc ngoại tuyến không cần mạng
                  và nhận Đốm Lửa mỗi ngày.
                </Text>
                <Pressable
                  accessibilityLabel="Đăng nhập vào Túi Ký Ức"
                  accessibilityRole="button"
                  onPress={onOpenSignIn}
                  style={[styles.primaryButton, { backgroundColor: colors.primaryAccessible }]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Đăng nhập
                  </Text>
                </Pressable>
              </View>
            ) : filteredStories.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                  Túi Ký Ức chưa có câu chuyện nào
                </Text>
                <Text style={[typography.body, styles.centerText, { color: colors.textMuted }]}>
                  Khi bạn mở khóa thực địa trên Bản Đồ hoặc mở khóa bằng Đốm Lửa, toàn văn câu
                  chuyện sẽ được giữ lại tại đây để đọc cả khi ngoại tuyến.
                </Text>
                <Pressable
                  accessibilityLabel="Mở Trạm Đốm Lửa để kiếm thêm Đốm Lửa"
                  accessibilityRole="button"
                  onPress={() => setSection("quests")}
                  style={[styles.primaryButton, { backgroundColor: colors.primaryAccessible }]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Ghé Trạm Đốm Lửa
                  </Text>
                </Pressable>
              </View>
            ) : (
              filteredStories.map((story) => {
                const isReadyOffline = story.body !== null;
                const isDownloading = downloadingStoryId === story.storyId;

                return (
                  <View
                    key={story.storyId}
                    style={[
                      styles.storyCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.storyTopRow}>
                      <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                        {CATEGORY_LABELS[story.category]}
                      </Text>
                      <StampSeal
                        compact
                        stampLabel={story.stampLabel}
                        unlockMethod={story.unlockMethod}
                      />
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
                          {
                            color: isReadyOffline ? colors.secondaryField : colors.textMuted,
                          },
                        ]}
                      >
                        {isReadyOffline
                          ? `Sẵn sàng đọc ngoại tuyến · Đã đọc ${story.scrollPct}%`
                          : "Chưa tải toàn văn về máy"}
                      </Text>

                      {isReadyOffline ? (
                        <Pressable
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
                        </Pressable>
                      ) : (
                        <Pressable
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
                        </Pressable>
                      )}
                    </View>
                  </View>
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
          <View style={[styles.readerHeader, { borderBottomColor: colors.border }]}>
            <Pressable
              accessibilityLabel="Quay lại Túi Ký Ức"
              accessibilityRole="button"
              onPress={() => setReadingStory(null)}
              style={styles.backButton}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                ← Túi Ký Ức
              </Text>
            </Pressable>
            <Text style={[typography.caption, { color: colors.secondaryField }]}>
              Đọc ngoại tuyến
            </Text>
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

              <Text style={[typography.storyBody, { color: colors.textPrimary }]}>
                {readingStory.body ?? ""}
              </Text>

              {readingStory.sourceNote ? (
                <View
                  style={[
                    styles.sourceNoteCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    Nguồn tham khảo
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  syncButton: {
    minHeight: 44,
    minWidth: 84,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  pocketBody: {
    gap: 14,
  },
  filterChipRow: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  clearFilterBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  centerText: {
    textAlign: "center",
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  storyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  storyTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  storyFooter: {
    gap: 10,
    marginTop: 4,
  },
  cardActionButton: {
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  readerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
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
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
});
