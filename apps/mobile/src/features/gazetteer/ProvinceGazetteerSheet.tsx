import {
  type ElevationBand,
  type GazetteerLandmark,
  getProvinceGazetteer,
  getRegionalSealEntry,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { EdgeFadeScrollView } from "../../components/EdgeFadeScrollView";
import { Medallion3D, type MedallionStatus } from "../../components/Medallion3D";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";

export interface ProvinceGazetteerSheetProps {
  readonly visible: boolean;
  readonly provinceCode: string | null;
  readonly status?: MedallionStatus;
  readonly storyCount?: number;
  readonly firstStampedAt?: string | null;
  readonly unlockedStoryCountInProvince?: number;
  readonly totalStoriesInProvince?: number;
  readonly styleMode?: "night" | "day";
  readonly onSelectProvinceCode?: (provinceCode: string) => void;
  readonly onFocusLandmark?: (landmark: GazetteerLandmark, provinceCode: string) => void;
  readonly onOpenOnMap?: (provinceCode: string) => void;
  readonly onClose: () => void;
}

export function formatElevationBandLabel(band: ElevationBand): string {
  switch (band) {
    case "coastal":
      return "Duyên hải & Biển đảo";
    case "delta":
      return "Đồng bằng châu thổ";
    case "midland":
      return "Trung du & Thung lũng";
    case "highland":
      return "Cao nguyên & Miền núi";
  }
}

/**
 * Hồ sơ Dư Địa Chí chi tiết cho đủ 34 tỉnh/thành Việt Nam (Phase 1A):
 * - Trình bày địa hình & khí hậu, di sản văn hóa, truyền thuyết dân gian, làng nghề & phương ngữ.
 * - Hiển thị ghi chú chủ quyền thiêng liêng đối với Hoàng Sa (mã 48) và Trường Sa (mã 56).
 * - Tích hợp Ấn Triện 3D (`Medallion3D`) và danh sách địa danh công khai cho phép chạm bay tới bản đồ.
 */
export function ProvinceGazetteerSheet({
  visible,
  provinceCode,
  status = "unexplored",
  storyCount = 0,
  firstStampedAt = null,
  unlockedStoryCountInProvince = 0,
  totalStoriesInProvince = 0,
  styleMode,
  onSelectProvinceCode,
  onFocusLandmark,
  onOpenOnMap,
  onClose,
}: ProvinceGazetteerSheetProps) {
  const { mode } = useTheme();
  const [selectedCode, setSelectedCode] = useState<string | null>(provinceCode);

  useEffect(() => {
    setSelectedCode(provinceCode);
  }, [provinceCode]);

  const activeProvinceCode = selectedCode ?? provinceCode;
  const resolvedMode = styleMode ?? mode;
  const isNight = resolvedMode === "night";
  const palette = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const themeTokens = isNight ? THEME_TOKENS.night : THEME_TOKENS.day;
  const colors = {
    bg: themeTokens.background,
    surface: themeTokens.surface,
    surfaceSubtle: themeTokens.surfaceSubtle,
    textPrimary: themeTokens.textPrimary,
    textMuted: themeTokens.textMuted,
    primaryAccessible: themeTokens.primaryAccessible,
    secondaryField: themeTokens.secondaryField,
    border: themeTokens.border,
  };

  const entry = activeProvinceCode ? getProvinceGazetteer(activeProvinceCode) : undefined;
  const sealEntry = activeProvinceCode ? getRegionalSealEntry(activeProvinceCode) : undefined;

  if (!visible || !entry) {
    return null;
  }

  const unitLabel = entry.unitType === "THANH_PHO" ? "Thành phố" : "Tỉnh";
  const safeTotal = Math.max(unlockedStoryCountInProvince, totalStoriesInProvince);
  const progressRatio =
    safeTotal > 0 ? Math.max(0, Math.min(1, unlockedStoryCountInProvince / safeTotal)) : 0;
  const primaryBtnText = isNight ? themeTokens.background : "#FFFFFF";

  const sections: ReadonlyArray<{
    readonly key: string;
    readonly title: string;
    readonly body: string;
  }> = [
    { key: "terrain", title: "Địa hình & Khí hậu", body: entry.terrainClimate },
    { key: "heritage", title: "Di sản & Lịch sử", body: entry.culturalHeritage },
    { key: "folklore", title: "Truyền thuyết & Dân gian", body: entry.folkloreNotes },
    { key: "craft", title: "Làng nghề & Phương ngữ", body: entry.craftAndDialect },
  ];

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng hồ sơ Dư Địa Chí"
      onClose={onClose}
      sheetAccessibilityLabel={`Dư Địa Chí ${entry.name}`}
      sheetStyle={[
        styles.sheet,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
      styleMode={resolvedMode}
      visible={visible}
    >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <View style={styles.headerRow}>
            <View style={styles.headerMeta}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.primaryAccessible }]}>
                DƯ ĐỊA CHÍ · {unitLabel.toUpperCase()} MÃ {entry.code} · {entry.regionLabel.toUpperCase()}
              </Text>
              <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary }]}>
                {entry.name}
              </Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.infoBadge,
                    { backgroundColor: palette.jadeTint, borderColor: palette.jadeBorder },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: colors.secondaryField }]}>
                    {formatElevationBandLabel(entry.elevationBand)}
                  </Text>
                </View>
                {entry.mergedFrom ? (
                  <View
                    style={[
                      styles.infoBadge,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                      Gồm {entry.mergedFrom}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <TactilePressable
              accessibilityLabel="Đóng Dư Địa Chí"
              accessibilityRole="button"
              onPress={onClose}
              style={[
                styles.closeButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>✕</Text>
            </TactilePressable>
          </View>

          <EdgeFadeScrollView
            contentContainerStyle={styles.provinceStrip}
            fadeColor={colors.bg}
            style={styles.provinceStripWrap}
          >
            {VIETNAM_PROVINCES.map((prov) => {
              const selected = prov.code === entry.code;
              const shortName = prov.name.replace(/^(Thành phố|Tỉnh)\s+/i, "");
              return (
                <TactilePressable
                  accessibilityLabel={`Chuyển Dư Địa Chí sang ${prov.name}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={prov.code}
                  onPress={() => {
                    setSelectedCode(prov.code);
                    onSelectProvinceCode?.(prov.code);
                  }}
                  style={[
                    styles.provinceChip,
                    {
                      backgroundColor: selected
                        ? colors.primaryAccessible
                        : colors.surfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.caption,
                      { color: selected ? primaryBtnText : colors.textPrimary },
                    ]}
                  >
                    {prov.code} · {shortName}
                  </Text>
                </TactilePressable>
              );
            })}
          </EdgeFadeScrollView>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.medallionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Medallion3D
                firstStampedAt={firstStampedAt}
                loreSummary={sealEntry?.loreSummary}
                provinceCode={entry.code}
                provinceName={entry.name}
                sealTitle={sealEntry?.sealTitle}
                size={148}
                status={status}
                storyCount={storyCount}
                styleMode={resolvedMode}
              />

              {safeTotal > 0 ? (
                <View style={styles.progressWrap}>
                  <View style={styles.progressLabelRow}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                      Tiến độ khai mở truyện tại {entry.name}
                    </Text>
                    <Text
                      style={[
                        TYPOGRAPHY.caption,
                        styles.tabularNums,
                        { color: colors.secondaryField },
                      ]}
                    >
                      {unlockedStoryCountInProvince}/{safeTotal}
                    </Text>
                  </View>
                  <AnimatedProgressBar
                    fillColor={colors.secondaryField}
                    height={6}
                    progress={progressRatio}
                    trackColor={colors.border}
                  />
                </View>
              ) : null}
            </View>

            {entry.archipelagoNote ? (
              <View
                style={[
                  styles.archipelagoCard,
                  {
                    backgroundColor: palette.amberTint,
                    borderColor: palette.amberBorder,
                  },
                ]}
              >
                <Text style={[TYPOGRAPHY.label, { color: colors.primaryAccessible }]}>
                  Chủ quyền Biển Đảo Việt Nam
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                  {entry.archipelagoNote}
                </Text>
              </View>
            ) : null}

            {sections.map((section) => (
              <View
                key={section.key}
                style={[
                  styles.dossierCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[TYPOGRAPHY.label, { color: colors.primaryAccessible }]}>
                  {section.title}
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                  {section.body}
                </Text>
              </View>
            ))}

            <View
              style={[
                styles.dossierCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: colors.secondaryField }]}>
                Địa danh tiêu biểu ({entry.landmarks.length})
              </Text>
              <View style={styles.landmarksList}>
                {entry.landmarks.map((landmark) => (
                  <View
                    key={landmark.name}
                    style={[styles.landmarkRow, { borderTopColor: colors.border }]}
                  >
                    <View style={styles.landmarkCopy}>
                      <Text style={[TYPOGRAPHY.bodySemiBold, { color: colors.textPrimary }]}>
                        {landmark.name}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                        {landmark.summary}
                      </Text>
                    </View>

                    {onFocusLandmark ? (
                      <TactilePressable
                        accessibilityLabel={`Bay tới địa danh ${landmark.name}`}
                        accessibilityRole="button"
                        onPress={() => onFocusLandmark(landmark, entry.code)}
                        style={[
                          styles.landmarkAction,
                          {
                            backgroundColor: palette.amberTint,
                            borderColor: palette.amberBorder,
                          },
                        ]}
                      >
                        <Text style={[TYPOGRAPHY.caption, { color: colors.primaryAccessible }]}>
                          Trên bản đồ
                        </Text>
                      </TactilePressable>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>

            {onOpenOnMap ? (
              <TactilePressable
                accessibilityLabel={`Mở bản đồ ${entry.name}`}
                accessibilityRole="button"
                onPress={() => onOpenOnMap(entry.code)}
                style={[styles.primaryBtn, { backgroundColor: colors.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.button, { color: primaryBtnText }]}>
                  Khám phá {entry.name} trên bản đồ
                </Text>
              </TactilePressable>
            ) : null}
          </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  headerMeta: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  infoBadge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 3,
    maxWidth: "100%",
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  provinceStripWrap: {
    flexShrink: 0,
  },
  provinceStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    paddingRight: 12,
  },
  provinceChip: {
    minHeight: 34,
    flexShrink: 0,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 16,
  },
  medallionCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    alignItems: "center",
    gap: 12,
  },
  progressWrap: {
    width: "100%",
    gap: 6,
  },
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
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
  archipelagoCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  dossierCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 14,
    gap: 6,
  },
  landmarksList: {
    gap: 8,
    marginTop: 2,
  },
  landmarkRow: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  landmarkCopy: {
    flex: 1,
    gap: 2,
  },
  landmarkAction: {
    minHeight: 38,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    marginTop: 4,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
