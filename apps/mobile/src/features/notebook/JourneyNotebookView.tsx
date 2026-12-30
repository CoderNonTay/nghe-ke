import {
  getVietnamCanhInfo,
  type JourneyNotebookEntry,
  type PostcardArchiveItem,
  type VietnamCanhInfo,
} from "@nghe-ke/shared";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import type { AppStorage } from "../../lib/key-value-storage";
import { storage as defaultAppStorage } from "../../lib/storage";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";

export const POSTCARD_ARCHIVE_STORAGE_KEY = "ngheke.postcard_archive.v1";
export const MAX_POSTCARD_ARCHIVE_ITEMS = 48;

export function isValidPostcardArchiveArray(value: unknown): value is PostcardArchiveItem[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    if (typeof item !== "object" || item === null) return false;
    const record = item as Record<string, unknown>;
    return (
      typeof record.id === "string" &&
      (record.kind === "story" || record.kind === "province") &&
      typeof record.title === "string" &&
      typeof record.provinceCode === "string" &&
      typeof record.provinceName === "string" &&
      typeof record.quote === "string" &&
      typeof record.createdAt === "string"
    );
  });
}

export function loadPostcardArchive(
  store: AppStorage = defaultAppStorage,
): readonly PostcardArchiveItem[] {
  return store.getJson<PostcardArchiveItem[], PostcardArchiveItem[]>(
    POSTCARD_ARCHIVE_STORAGE_KEY,
    [],
    isValidPostcardArchiveArray,
  );
}

export function recordPostcardArchiveItem(
  item: PostcardArchiveItem,
  store: AppStorage = defaultAppStorage,
): readonly PostcardArchiveItem[] {
  const existing = loadPostcardArchive(store);
  const deduped = existing.filter(
    (entry) =>
      entry.id !== item.id &&
      !(entry.kind === item.kind && entry.title === item.title && entry.provinceCode === item.provinceCode),
  );
  const next = [item, ...deduped].slice(0, MAX_POSTCARD_ARCHIVE_ITEMS);
  store.setJson(POSTCARD_ARCHIVE_STORAGE_KEY, next);
  return next;
}

function formatShortDateVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

export interface JourneyNotebookViewProps {
  readonly notebook: JourneyNotebookEntry;
  readonly canhInfo?: VietnamCanhInfo;
  readonly styleMode?: "night" | "day";
  readonly onClose?: () => void;
}

/**
 * Sổ Tay Hành Trình Lữ Khách (`buildJourneyNotebook`):
 * - Trình bày Danh hiệu lữ khách, Canh Giờ, 4 dấu ấn vùng miền (`BAC`, `TRUNG`, `NAM`, `BIEN_DAO`),
 *   các cột mốc hành trình, nhật ký manh mối đã mở và tập bưu thiếp 9:16 lưu trong MMKV.
 */
export function JourneyNotebookView({
  notebook,
  canhInfo,
  styleMode,
  onClose,
}: JourneyNotebookViewProps) {
  const { colors, typography, mode } = useTheme();
  const resolvedMode = styleMode ?? mode;
  const layers = SURFACE_LAYERS[resolvedMode];
  const resolvedCanh = canhInfo ?? getVietnamCanhInfo();

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
            SỔ TAY HÀNH TRÌNH LỮ KHÁCH
          </Text>
          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            {notebook.travelerRankTitle}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {resolvedCanh.canhLabel} · {resolvedCanh.periodLabel} · Chuỗi {notebook.streakDays} đêm
          </Text>
        </View>

        {onClose ? (
          <TactilePressable
            accessibilityLabel="Đóng Sổ Tay Hành Trình"
            accessibilityRole="button"
            onPress={onClose}
            style={[
              styles.closeButton,
              { backgroundColor: colors.surface, borderColor: layers.hairline },
            ]}
          >
            <Text style={[typography.label, { color: colors.textPrimary }]}>✕</Text>
          </TactilePressable>
        ) : null}
      </View>

      {/* 4 chỉ số tổng quan */}
      <View style={styles.metricsGrid}>
        {(
          [
            {
              label: "Tỉnh sáng đèn",
              value: `${notebook.illuminatedProvincesCount}/34`,
              tone: colors.primaryAccessible,
            },
            {
              label: "Thực địa",
              value: `${notebook.fieldStampedProvincesCount}`,
              tone: colors.secondaryField,
            },
            {
              label: "Hiện vật 3D",
              value: `${notebook.unlockedArtifactsCount}/12`,
              tone: colors.primaryAccessible,
            },
            {
              label: "Cung đường trọn",
              value: `${notebook.completedTrailsCount}/5`,
              tone: colors.secondaryField,
            },
          ] as const
        ).map((metric) => (
          <View
            key={metric.label}
            style={[
              styles.metricTile,
              ELEVATION.card,
              { backgroundColor: colors.surface, borderColor: layers.hairline },
            ]}
          >
            <Text style={[typography.heading, styles.tabularNums, { color: metric.tone }]}>
              {metric.value}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {metric.label}
            </Text>
          </View>
        ))}
      </View>

      {/* 4 Dấu ấn vùng miền (Bắc · Trung · Nam · Biển Đảo) */}
      <View
        style={[
          styles.sectionCard,
          ELEVATION.card,
          { backgroundColor: colors.surface, borderColor: layers.hairline },
        ]}
      >
        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          Dấu ấn bốn phương
        </Text>
        <View style={styles.stampsGrid}>
          {notebook.regionalStamps.map((stamp, idx) => {
            const pct = `${Math.min(
              100,
              Math.round((stamp.stampedCount / Math.max(1, stamp.totalCount)) * 100),
            )}%` as `${number}%`;
            const isIsland = stamp.region === "BIEN_DAO";
            const isLast = idx === notebook.regionalStamps.length - 1;
            return (
              <View
                key={stamp.region}
                style={[
                  styles.stampBox,
                  !isLast && {
                    borderBottomWidth: HAIRLINE_WIDTH,
                    borderBottomColor: layers.hairline,
                  },
                ]}
              >
                <View style={styles.stampRow}>
                  <Text numberOfLines={1} style={[typography.label, styles.flex1, { color: colors.textPrimary }]}>
                    {stamp.label}
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      styles.tabularNums,
                      { color: isIsland ? colors.secondaryField : colors.primaryAccessible },
                    ]}
                  >
                    {stamp.stampedCount}/{stamp.totalCount}
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: layers.hairline }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: isIsland ? colors.secondaryField : colors.primaryAccessible,
                        width: pct,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Cột mốc hành trình */}
      <View
        style={[
          styles.sectionCard,
          ELEVATION.card,
          { backgroundColor: colors.surface, borderColor: layers.hairline },
        ]}
      >
        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          Cột mốc hành trình ({notebook.milestones.filter((m) => m.completed).length}/{notebook.milestones.length})
        </Text>
        <View style={styles.listStack}>
          {notebook.milestones.map((milestone, idx) => {
            const pct = `${Math.min(
              100,
              Math.round((milestone.current / Math.max(1, milestone.target)) * 100),
            )}%` as `${number}%`;
            const isLast = idx === notebook.milestones.length - 1;
            return (
              <View
                key={milestone.id}
                style={[
                  styles.milestoneRow,
                  !isLast && {
                    borderBottomWidth: HAIRLINE_WIDTH,
                    borderBottomColor: layers.hairline,
                  },
                ]}
              >
                <View style={styles.milestoneHead}>
                  <Text style={[typography.bodySemiBold, styles.flex1, { color: colors.textPrimary }]}>
                    {milestone.title}
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      styles.tabularNums,
                      { color: milestone.completed ? colors.secondaryField : colors.primaryAccessible },
                    ]}
                  >
                    {milestone.completed ? "Đạt ✓" : `${milestone.current}/${milestone.target}`}
                  </Text>
                </View>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {milestone.description}
                </Text>
                <View style={[styles.progressTrack, { backgroundColor: layers.hairline }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: milestone.completed
                          ? colors.secondaryField
                          : colors.primaryAccessible,
                        width: pct,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Nhật ký manh mối cung đường */}
      <View
        style={[
          styles.sectionCard,
          ELEVATION.card,
          { backgroundColor: colors.surface, borderColor: layers.hairline },
        ]}
      >
        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          Nhật ký manh mối đã hé lộ ({notebook.unlockedClueLog.length})
        </Text>
        {notebook.unlockedClueLog.length === 0 ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Hãy bật một cung đường đèn lồng trên Bản Đồ để ghi lại những manh mối đầu tiên.
          </Text>
        ) : (
          <View style={styles.listStack}>
            {notebook.unlockedClueLog.slice(0, 12).map((clue, idx, arr) => (
              <View
                key={`${clue.trailId}-${clue.order}-${clue.storyTitle}`}
                style={[
                  styles.clueItem,
                  idx < arr.length - 1 && {
                    borderBottomWidth: HAIRLINE_WIDTH,
                    borderBottomColor: layers.hairline,
                  },
                ]}
              >
                <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                  {clue.trailTitle} · Chặng {clue.order}
                </Text>
                <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                  {clue.storyTitle}
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {clue.cluePrompt}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Tập bưu thiếp 9:16 lưu trữ MMKV */}
      <View
        style={[
          styles.sectionCard,
          ELEVATION.card,
          { backgroundColor: colors.surface, borderColor: layers.hairline },
        ]}
      >
        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          Tập Bưu Thiếp Ký Ức ({notebook.postcardArchive.length})
        </Text>
        {notebook.postcardArchive.length === 0 ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Chưa có bưu thiếp nào được lưu. Mở Thẻ chia sẻ từ Túi Ký Ức hoặc màn đọc truyện để lưu bưu thiếp Giấy Dó vào sổ tay.
          </Text>
        ) : (
          <View style={styles.listStack}>
            {notebook.postcardArchive.map((card, idx) => (
              <View
                key={card.id}
                style={[
                  styles.postcardItem,
                  idx < notebook.postcardArchive.length - 1 && {
                    borderBottomWidth: HAIRLINE_WIDTH,
                    borderBottomColor: layers.hairline,
                  },
                ]}
              >
                <View style={styles.stampRow}>
                  <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                    {card.provinceName}
                  </Text>
                  <Text style={[typography.caption, styles.tabularNums, { color: colors.textMuted }]}>
                    {formatShortDateVi(card.createdAt)}
                  </Text>
                </View>
                <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                  {card.title}
                </Text>
                <Text numberOfLines={3} style={[typography.caption, { color: colors.textMuted }]}>
                  “{card.quote}”
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

export interface JourneyNotebookModalProps {
  readonly visible: boolean;
  readonly notebook: JourneyNotebookEntry;
  readonly canhInfo?: VietnamCanhInfo;
  readonly styleMode?: "night" | "day";
  readonly onClose: () => void;
}

export function JourneyNotebookModal({
  visible,
  notebook,
  canhInfo,
  styleMode,
  onClose,
}: JourneyNotebookModalProps) {
  const { colors, mode } = useTheme();
  const resolvedMode = styleMode ?? mode;
  const layers = SURFACE_LAYERS[resolvedMode];

  if (!visible) return null;

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.modalOverlay}>
        <Pressable
          accessibilityLabel="Đóng Sổ Tay Hành Trình"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.scrim, { backgroundColor: layers.scrim }]}
        />
        <View
          style={[
            styles.modalSheet,
            ELEVATION.sheet,
            { backgroundColor: colors.background, borderColor: layers.hairline },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: layers.hairline }]} />
          <JourneyNotebookView
            canhInfo={canhInfo}
            notebook={notebook}
            onClose={onClose}
            styleMode={resolvedMode}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: 12,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  metricTile: {
    width: "48%",
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 12,
    gap: 2,
  },
  sectionCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 14,
    gap: 10,
  },
  stampsGrid: {
    gap: 8,
  },
  stampBox: {
    paddingVertical: 10,
    gap: 6,
  },
  stampRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  progressTrack: {
    height: 6,
    width: "100%",
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    borderRadius: RADII.full,
  },
  listStack: {
    gap: 2,
  },
  milestoneRow: {
    paddingVertical: 10,
    gap: 4,
  },
  milestoneHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  clueItem: {
    paddingVertical: 10,
    gap: 2,
  },
  postcardItem: {
    paddingVertical: 10,
    gap: 4,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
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
  modalSheet: {
    maxHeight: "90%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
  },
});
