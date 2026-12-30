import {
  computeCanonicalPassportSummary,
  getRegionalSealEntry,
  type PassportProgressSummary,
  type RetentionStoryInput,
  SOVEREIGNTY_LABELS,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { EdgeFadeScrollView } from "../../components/EdgeFadeScrollView";
import { Medallion3D, type MedallionStatus } from "../../components/Medallion3D";
import { RegionalSealGlyph, RegionalSealSvg } from "../../components/RegionalSealSvg";
import { TactilePressable } from "../../components/TactilePressable";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  MINI_DOCK_CLEARANCE_PX,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { useOptionalAudioPlayer } from "../audio";
import { ProvinceGazetteerSheet } from "../gazetteer/ProvinceGazetteerSheet";

/** Tổng số tỉnh/thành hợp lệ tại Việt Nam (34 tỉnh/thành, không còn cấp huyện — AGENTS.md Quy tắc 7). */
export const PASSPORT_TOTAL_PROVINCES = VIETNAM_PROVINCES.length;

/** Thông báo quyền riêng tư bắt buộc hiển thị trên Hộ chiếu Vùng Đất (docs/15 S3-06). */
export const PASSPORT_PRIVACY_NOTE =
  "Chỉ riêng bạn xem được danh sách tỉnh đã đặt chân.";

export type PassportRegionFilter = "all" | "north" | "central" | "south" | "islands";

export interface PassportRegionOption {
  readonly id: PassportRegionFilter;
  readonly label: string;
}

export const PASSPORT_REGION_FILTERS: readonly PassportRegionOption[] = [
  { id: "all", label: "Tất cả (34)" },
  { id: "north", label: "Bắc Bộ (15)" },
  { id: "central", label: "Trung Bộ (11)" },
  { id: "south", label: "Nam Bộ (8)" },
  { id: "islands", label: "Biển Đảo" },
] as const;

const ISLAND_PROVINCE_CODES = new Set(["22", "48", "56", "91"]);

export function getProvinceRegion(provinceCode: string): "north" | "central" | "south" {
  const num = Number.parseInt(provinceCode, 10);
  if (Number.isFinite(num) && num <= 37) return "north";
  if (Number.isFinite(num) && num <= 68) return "central";
  return "south";
}

/** Bản ghi tỉnh/thành khớp phản hồi `GET /me/passport` (docs/15 S3-06). */
export interface PassportProvinceEntry {
  readonly province_code: string;
  readonly name: string;
  readonly stamped: boolean;
  readonly count: number;
  readonly first_stamped_at: string | null;
}

export interface PassportCellItem {
  readonly provinceCode: string;
  readonly name: string;
  readonly unitType: "TINH" | "THANH_PHO";
  readonly mergedFrom: string | null;
  readonly stamped: boolean;
  readonly count: number;
  readonly firstStampedAt: string | null;
}

export interface PassportGridData {
  readonly visited: number;
  readonly total: number;
  readonly cells: readonly PassportCellItem[];
}

export function resolvePassportCellStatus(
  provinceCode: string,
  stamped: boolean,
  remoteIlluminatedProvinces: ReadonlySet<string>,
): MedallionStatus {
  if (stamped) return "field_stamped";
  if (remoteIlluminatedProvinces.has(provinceCode)) return "remote_unlocked";
  return "unexplored";
}

export function filterPassportCellsByRegion(
  cells: readonly PassportCellItem[],
  region: PassportRegionFilter,
): readonly PassportCellItem[] {
  if (region === "all") return cells;
  if (region === "islands") {
    return cells.filter((cell) => ISLAND_PROVINCE_CODES.has(cell.provinceCode));
  }
  return cells.filter((cell) => getProvinceRegion(cell.provinceCode) === region);
}

/**
 * Dựng dữ liệu lưới đúng 34 tỉnh/thành từ `VIETNAM_PROVINCES` kết hợp dấu mộc thực địa từ `GET /me/passport`.
 */
export function buildPassportGridData(
  entries: readonly PassportProvinceEntry[] = [],
): PassportGridData {
  const byCode = new Map<string, PassportProvinceEntry>();
  for (const entry of entries) {
    byCode.set(entry.province_code, entry);
  }

  const cells: PassportCellItem[] = VIETNAM_PROVINCES.map((province) => {
    const match = byCode.get(province.code);
    const count = match && Number.isFinite(match.count) ? Math.max(0, Math.floor(match.count)) : 0;
    const stamped = Boolean(match?.stamped && count > 0);
    return {
      provinceCode: province.code,
      name: province.name,
      unitType: province.unitType,
      mergedFrom: province.mergedFrom,
      stamped,
      count: stamped ? count : 0,
      firstStampedAt: stamped ? (match?.first_stamped_at ?? null) : null,
    };
  });

  const visited = cells.filter((cell) => cell.stamped).length;
  return {
    visited,
    total: VIETNAM_PROVINCES.length,
    cells,
  };
}

export interface PassportGridProps {
  readonly entries?: readonly PassportProvinceEntry[];
  readonly passportSummary?: PassportProgressSummary;
  readonly stories?: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string> | readonly string[];
  readonly onSelectProvince?: (cell: PassportCellItem) => void;
  readonly onOpenProvinceOnMap?: (cell: PassportCellItem) => void;
  readonly onOpenProvinceGazetteer?: (cell: PassportCellItem) => void;
}

const REGION_GROUPS: ReadonlyArray<{
  readonly key: "north" | "central" | "south";
  readonly title: string;
}> = [
  { key: "north", title: "Miền Bắc" },
  { key: "central", title: "Miền Trung" },
  { key: "south", title: "Miền Nam" },
];

/**
 * Lưới Hộ chiếu Vùng Đất gồm đúng 34 tỉnh/thành Việt Nam (0 ảnh AI `.webp`, phân nhóm 15 Bắc · 11 Trung · 8 Nam + Hoàng Sa, Trường Sa):
 * - Mỗi ô tỉnh hiển thị mộc bản `RegionalSealSvg` với 3 trạng thái: Thực địa (Son Ta), Đọc từ xa (Vàng Quỳ qua `computeFogLightingState`) & Chưa khai ấn.
 * - Chạm vào bất kỳ tỉnh nào mở Modal tương tác xoay `Medallion3D` 360° kèm nút `"Mở bản đồ tỉnh"`.
 */
export function PassportGrid({
  entries = [],
  passportSummary,
  stories = [],
  unlockedStoryIds,
  onSelectProvince,
  onOpenProvinceOnMap,
  onOpenProvinceGazetteer,
}: PassportGridProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const audioPlayer = useOptionalAudioPlayer();
  const hasMiniAudioDock = Boolean(audioPlayer?.activeTrack);
  const [regionFilter, setRegionFilter] = useState<PassportRegionFilter>("all");
  const [inspectedCell, setInspectedCell] = useState<PassportCellItem | null>(null);
  const [internalGazetteerCell, setInternalGazetteerCell] = useState<PassportCellItem | null>(null);

  const grid = useMemo(() => buildPassportGridData(entries), [entries]);
  const resolvedSummary = useMemo(
    () =>
      passportSummary ??
      computeCanonicalPassportSummary({
        stories,
        unlockedStoryIds,
        passportEntries: entries,
      }),
    [entries, passportSummary, stories, unlockedStoryIds],
  );
  const remoteProvinceSet = useMemo(
    () => new Set(resolvedSummary.remoteIlluminatedProvinces),
    [resolvedSummary.remoteIlluminatedProvinces],
  );
  const visibleCells = useMemo(
    () => filterPassportCellsByRegion(grid.cells, regionFilter),
    [grid.cells, regionFilter],
  );

  const sealColor = isDark ? "#E07A68" : "#9E3B28";
  const stampedBg = layers.crimsonTint;
  const remoteBg = layers.amberTint;
  const progressPct = `${Math.round(
    (resolvedSummary.illuminatedCount / Math.max(1, grid.total)) * 100,
  )}%` as `${number}%`;
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const sovereigntyNote =
    inspectedCell !== null
      ? SOVEREIGNTY_LABELS.find((s) => s.provinceCode === inspectedCell.provinceCode)?.nameVi ?? null
      : null;

  const inspectedStatus: MedallionStatus =
    inspectedCell !== null
      ? resolvePassportCellStatus(
          inspectedCell.provinceCode,
          inspectedCell.stamped,
          remoteProvinceSet,
        )
      : "unexplored";

  const inspectedCatalog =
    inspectedCell !== null ? getRegionalSealEntry(inspectedCell.provinceCode) : undefined;

  const renderCell = (cell: PassportCellItem) => {
    const unitPrefix = cell.unitType === "THANH_PHO" ? "TP." : "Tỉnh";
    const status = resolvePassportCellStatus(cell.provinceCode, cell.stamped, remoteProvinceSet);
    const isField = status === "field_stamped";
    const isRemote = status === "remote_unlocked";

    const cellBg = isField ? stampedBg : isRemote ? remoteBg : colors.surface;
    const crestColor = isField
      ? sealColor
      : isRemote
        ? colors.primaryAccessible
        : colors.textMuted;

    return (
      <TactilePressable
        accessibilityLabel={`${unitPrefix} ${cell.name}: ${
          isField
            ? `thực địa với ${cell.count} truyện`
            : isRemote
              ? "đã mở từ xa"
              : "chưa mở"
        }`}
        accessibilityRole="button"
        key={cell.provinceCode}
        onPress={() => setInspectedCell(cell)}
        style={[
          styles.cell,
          {
            backgroundColor: cellBg,
            borderRadius: RADII.md,
            borderCurve: "continuous",
          },
        ]}
      >
        <View style={styles.cellTopRow}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {cell.provinceCode}
          </Text>
          <Text
            style={[
              typography.caption,
              {
                color: isField
                  ? sealColor
                  : isRemote
                    ? colors.primaryAccessible
                    : colors.textMuted,
              },
            ]}
          >
            {isField ? "Thực địa" : isRemote ? "Từ xa" : "Chưa mở"}
          </Text>
        </View>

        <View style={styles.cellBodyRow}>
          <RegionalSealSvg color={crestColor} provinceCode={cell.provinceCode} size={26} />
          <Text
            numberOfLines={2}
            style={[
              typography.bodySemiBold,
              styles.cellTitle,
              {
                color: isField
                  ? sealColor
                  : isRemote
                    ? colors.primaryAccessible
                    : colors.textPrimary,
              },
            ]}
          >
            {cell.name}
          </Text>
        </View>

        <Text
          style={[
            typography.caption,
            styles.tabularText,
            { color: isField || isRemote ? colors.textPrimary : colors.textMuted },
          ]}
        >
          {isField ? `${cell.count} truyện` : isRemote ? "Chạm xoay 3D" : "Chạm xem"}
        </Text>
      </TactilePressable>
    );
  };

  const fanOutSeals = useMemo(() => {
    const illuminatedCodes = resolvedSummary.illuminatedProvinces;
    const defaults = ["01", "46", "79"];
    const picked: Array<{ readonly code: string; readonly lit: boolean }> = [];
    for (const code of illuminatedCodes) {
      if (picked.length < 3 && !picked.some((p) => p.code === code)) {
        picked.push({ code, lit: true });
      }
    }
    for (const code of defaults) {
      if (picked.length < 3 && !picked.some((p) => p.code === code)) {
        picked.push({ code, lit: illuminatedCodes.includes(code) });
      }
    }
    // Đặt ấn nổi bật ở vị trí giữa (index 1)
    if (picked.length === 3) {
      return [picked[1], picked[0], picked[2]] as const;
    }
    return picked;
  }, [resolvedSummary.illuminatedProvinces]);

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: hasMiniAudioDock ? MINI_DOCK_CLEARANCE_PX : 0 },
      ]}
    >
      <View style={[styles.headerBlock, { borderBottomColor: layers.hairline }]}>
        <View style={styles.headerTopWithFan}>
          <View style={styles.headerTitleCol}>
            <Text
              style={[
                typography.heading,
                styles.tabularText,
                { color: colors.textPrimary },
              ]}
            >
              {resolvedSummary.illuminatedCount}/{grid.total} tỉnh sáng đèn ·{" "}
              {resolvedSummary.fieldStampedCount} thực địa
            </Text>
            <Text style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}>
              15 Bắc · 11 Trung · 8 Nam
            </Text>
          </View>

          {/* Cụm 3 Ấn Triện xòe quạt (fan-out) đại diện 3 miền */}
          <View accessibilityLabel="Cụm 3 ấn triện hộ chiếu 3 miền" style={styles.fanOutStage}>
            {fanOutSeals.map((item, idx) => {
              const isCenter = idx === 1;
              const isLeft = idx === 0;
              const sealTone = item.lit
                ? resolvedSummary.fieldStampedProvinces.includes(item.code)
                  ? sealColor
                  : colors.primaryAccessible
                : colors.textMuted;
              return (
                <View
                  key={`fan-seal-${item.code}`}
                  style={[
                    styles.fanSealCard,
                    isCenter ? ELEVATION.med : ELEVATION.low,
                    {
                      backgroundColor: colors.surface,
                      opacity: item.lit ? 1 : 0.6,
                      zIndex: isCenter ? 3 : 1,
                      transform: [
                        { translateX: isLeft ? -14 : isCenter ? 0 : 14 },
                        { translateY: isCenter ? -3 : 3 },
                        { rotate: isLeft ? "-11deg" : isCenter ? "0deg" : "11deg" },
                        { scale: isCenter ? 1.06 : 0.94 },
                      ],
                    },
                  ]}
                >
                  <RegionalSealGlyph color={sealTone} provinceCode={item.code} size={24} />
                </View>
              );
            })}
          </View>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: layers.hairline }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.primaryAccessible, width: progressPct },
            ]}
          />
        </View>

        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {PASSPORT_PRIVACY_NOTE}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Bao gồm quần đảo Hoàng Sa (Đà Nẵng · 48) và Trường Sa (Khánh Hòa · 56).
        </Text>
      </View>

      <EdgeFadeScrollView
        contentContainerStyle={styles.regionRow}
        fadeColor={colors.background}
      >
        {PASSPORT_REGION_FILTERS.map((opt) => {
          const active = regionFilter === opt.id;
          return (
            <TactilePressable
              accessibilityLabel={`Lọc hộ chiếu ${opt.label}`}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              key={opt.id}
              onPress={() => setRegionFilter(opt.id)}
              style={[
                styles.regionChip,
                {
                  backgroundColor: active ? colors.primaryAccessible : colors.surface,
                  borderColor: active ? colors.primaryAccessible : layers.hairline,
                },
              ]}
            >
              <Text
                style={[
                  typography.label,
                  { color: active ? primaryButtonTextColor : colors.textPrimary },
                ]}
              >
                {opt.label}
              </Text>
            </TactilePressable>
          );
        })}
      </EdgeFadeScrollView>

      {regionFilter === "all" ? (
        <View style={styles.groupedSections}>
          {REGION_GROUPS.map((group) => {
            const groupCells = visibleCells.filter(
              (cell) => getProvinceRegion(cell.provinceCode) === group.key,
            );
            const groupIlluminated = groupCells.filter(
              (c) =>
                resolvePassportCellStatus(c.provinceCode, c.stamped, remoteProvinceSet) !==
                "unexplored",
            ).length;
            return (
              <View key={group.key} style={styles.regionGroupBlock}>
                <View style={styles.regionGroupHeader}>
                  <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                    {group.title}
                  </Text>
                  <Text style={[typography.caption, styles.tabularText, { color: colors.textMuted }]}>
                    {groupIlluminated}/{groupCells.length} tỉnh/thành
                  </Text>
                </View>
                <View style={styles.grid}>{groupCells.map(renderCell)}</View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.grid}>{visibleCells.map(renderCell)}</View>
      )}

      {/* Modal Ấn Triện 3D xoay 360° cho từng tỉnh/thành (0 ảnh AI .webp) */}
      <Modal
        animationType="fade"
        onRequestClose={() => setInspectedCell(null)}
        transparent
        visible={inspectedCell !== null}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityLabel="Đóng chi tiết ấn triện"
            accessibilityRole="button"
            onPress={() => setInspectedCell(null)}
            style={[styles.scrim, { backgroundColor: layers.scrim }]}
          />
          {inspectedCell !== null ? (
            <View
              style={[
                styles.detailSheet,
                ELEVATION.sheet,
                {
                  backgroundColor: colors.background,
                  borderColor: layers.hairline,
                },
              ]}
            >
              <View style={styles.detailHeader}>
                <View style={styles.summaryCopy}>
                  <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                    {inspectedCell.unitType === "THANH_PHO" ? "Thành phố" : "Tỉnh"} · Mã{" "}
                    {inspectedCell.provinceCode}
                  </Text>
                  <Text style={[typography.heading, { color: colors.textPrimary }]}>
                    {inspectedCell.name}
                  </Text>
                </View>
                <TactilePressable
                  accessibilityLabel="Đóng hộp chi tiết tỉnh thành"
                  accessibilityRole="button"
                  onPress={() => setInspectedCell(null)}
                  style={[
                    styles.closeCircleBtn,
                    { backgroundColor: colors.surface, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.textPrimary }]}>✕</Text>
                </TactilePressable>
              </View>

              <Medallion3D
                firstStampedAt={inspectedCell.firstStampedAt}
                loreSummary={inspectedCatalog?.loreSummary}
                provinceCode={inspectedCell.provinceCode}
                provinceName={inspectedCell.name}
                sealTitle={inspectedCatalog?.sealTitle}
                size={164}
                status={inspectedStatus}
                storyCount={inspectedCell.count}
                styleMode={mode}
              />

              {inspectedCell.mergedFrom !== null ? (
                <Text style={[typography.caption, styles.centerText, { color: colors.textMuted }]}>
                  Địa giới hiện hành (gồm {inspectedCell.mergedFrom})
                </Text>
              ) : null}

              {sovereigntyNote !== null ? (
                <Text
                  style={[
                    typography.caption,
                    styles.centerText,
                    { color: colors.primaryAccessible },
                  ]}
                >
                  Gắn liền chủ quyền {sovereigntyNote}
                </Text>
              ) : null}

              <View style={styles.detailActions}>
                <TactilePressable
                  accessibilityLabel={`Mở Dư Địa Chí ${inspectedCell.name}`}
                  accessibilityRole="button"
                  onPress={() => {
                    const target = inspectedCell;
                    setInspectedCell(null);
                    if (onOpenProvinceGazetteer) {
                      onOpenProvinceGazetteer(target);
                    } else {
                      setInternalGazetteerCell(target);
                    }
                  }}
                  style={[
                    styles.detailSecondaryBtn,
                    { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.secondaryField }]}>
                    Mở Dư Địa Chí
                  </Text>
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel={`Mở bản đồ tỉnh ${inspectedCell.name}`}
                  accessibilityRole="button"
                  onPress={() => {
                    const target = inspectedCell;
                    setInspectedCell(null);
                    onOpenProvinceOnMap?.(target);
                  }}
                  style={[styles.detailPrimaryBtn, { backgroundColor: colors.primaryAccessible }]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Mở bản đồ tỉnh
                  </Text>
                </TactilePressable>
              </View>

              {inspectedStatus !== "unexplored" && onSelectProvince !== undefined ? (
                <TactilePressable
                  accessibilityLabel={`Xem truyện đã lưu ở ${inspectedCell.name}`}
                  accessibilityRole="button"
                  onPress={() => {
                    const target = inspectedCell;
                    setInspectedCell(null);
                    onSelectProvince(target);
                  }}
                  style={[
                    styles.detailFullSecondaryBtn,
                    { backgroundColor: colors.surface, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    Truyện đã lưu
                  </Text>
                </TactilePressable>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>

      <ProvinceGazetteerSheet
        firstStampedAt={internalGazetteerCell?.firstStampedAt ?? null}
        onClose={() => setInternalGazetteerCell(null)}
        onOpenOnMap={
          onOpenProvinceOnMap && internalGazetteerCell
            ? () => {
                const target = internalGazetteerCell;
                setInternalGazetteerCell(null);
                onOpenProvinceOnMap(target);
              }
            : undefined
        }
        provinceCode={internalGazetteerCell?.provinceCode ?? null}
        status={
          internalGazetteerCell
            ? resolvePassportCellStatus(
                internalGazetteerCell.provinceCode,
                internalGazetteerCell.stamped,
                remoteProvinceSet,
              )
            : "unexplored"
        }
        storyCount={internalGazetteerCell?.count ?? 0}
        styleMode={mode}
        visible={internalGazetteerCell !== null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  centerText: {
    textAlign: "center",
  },
  headerBlock: {
    borderBottomWidth: HAIRLINE_WIDTH,
    paddingBottom: 14,
    gap: 6,
  },
  headerTopWithFan: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerTitleCol: {
    flex: 1,
    gap: 3,
  },
  fanOutStage: {
    width: 82,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  fanSealCard: {
    position: "absolute",
    width: 38,
    height: 38,
    borderRadius: RADII.badge,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryCopy: {
    flex: 1,
    gap: 2,
  },
  progressTrack: {
    height: 5,
    width: "100%",
    borderRadius: RADII.full,
    overflow: "hidden",
    marginVertical: 4,
  },
  progressFill: {
    height: 5,
    borderRadius: RADII.full,
  },
  regionRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  regionChip: {
    minHeight: 40,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  groupedSections: {
    gap: 18,
  },
  regionGroupBlock: {
    gap: 10,
  },
  regionGroupHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  cell: {
    width: "48%",
    minHeight: 102,
    borderRadius: RADII.md,
    padding: 12,
    justifyContent: "space-between",
    gap: 6,
  },
  cellTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  cellBodyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cellTitle: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  detailSheet: {
    borderRadius: RADII.xl,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 20,
    gap: 12,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  closeCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  detailActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  detailPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  detailSecondaryBtn: {
    minHeight: 46,
    minWidth: 118,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  detailFullSecondaryBtn: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
});
