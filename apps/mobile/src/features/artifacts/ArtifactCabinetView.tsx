import {
  ARTIFACT_CATALOG,
  type ArtifactCatalogEntry,
  type ArtifactUnlockState,
  buildLanternTrails,
  computeArtifactUnlockStates,
  type LanternTrail,
  type RetentionPassportEntry,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Circle, Path, Svg } from "react-native-svg";
import { TactilePressable } from "../../components/TactilePressable";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { TYPOGRAPHY } from "../../theme/typography";

export interface ArtifactTierTone {
  readonly label: string;
  readonly accent: string;
  readonly bg: string;
  readonly border: string;
}

export function resolveArtifactTierTone(
  tier: ArtifactCatalogEntry["standTier"],
  styleMode: "night" | "day",
): ArtifactTierTone {
  const isNight = styleMode === "night";
  const layers = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  if (tier === "lacquer") {
    return {
      label: "Sơn Mài",
      accent: isNight ? "#E69486" : "#9A2D22",
      bg: layers.crimsonTint,
      border: layers.crimsonBorder,
    };
  }
  if (tier === "bronze") {
    return {
      label: "Đồng Hun",
      accent: isNight ? "#F59E0B" : "#9A4F12",
      bg: layers.amberTint,
      border: layers.amberBorder,
    };
  }
  return {
    label: "Ngọc Chàm",
    accent: isNight ? "#8CBAB2" : "#2A5C55",
    bg: layers.jadeTint,
    border: layers.jadeBorder,
  };
}

export interface ArtifactCabinetViewProps {
  readonly unlockedStoryIds?: ReadonlySet<string> | readonly string[];
  readonly passportEntries?: readonly RetentionPassportEntry[];
  readonly stories?: readonly RetentionStoryInput[];
  readonly trails?: readonly LanternTrail[];
  readonly streakDays?: number;
  readonly styleMode?: "night" | "day";
  readonly onInspectArtifact: (state: ArtifactUnlockState) => void;
}

function ArtifactMiniGlyph({
  kind,
  color,
  size = 28,
}: {
  readonly kind: ArtifactCatalogEntry["meshKind"];
  readonly color: string;
  readonly size?: number;
}) {
  return (
    <Svg fill="none" height={size} viewBox="0 0 32 32" width={size}>
      {kind === "khue-van-cac" ? (
        <>
          <Path d="M6 12L16 5L26 12H6Z" stroke={color} strokeWidth={1.6} />
          <Path d="M9 12V24M23 12V24M6 24H26" stroke={color} strokeWidth={1.6} />
          <Circle cx="16" cy="17" r="3" stroke={color} strokeWidth={1.5} />
        </>
      ) : kind === "den-long-hoi-an" ? (
        <>
          <Path d="M16 4V7M16 25V29" stroke={color} strokeWidth={1.6} />
          <Circle cx="16" cy="16" r="7.5" stroke={color} strokeWidth={1.6} />
          <Path d="M11 9.5H21M11 22.5H21" stroke={color} strokeWidth={1.5} />
        </>
      ) : kind === "hai-dang-bien-dao" ? (
        <>
          <Path d="M13 8H19L21 25H11L13 8Z" stroke={color} strokeWidth={1.6} />
          <Path d="M16 4V6M8 10L11 11M24 10L21 11" stroke={color} strokeWidth={1.5} />
          <Path d="M6 27Q16 24 26 27" stroke={color} strokeWidth={1.6} />
        </>
      ) : kind === "trong-dong-co" ? (
        <>
          <Circle cx="16" cy="16" r="10" stroke={color} strokeWidth={1.6} />
          <Circle cx="16" cy="16" r="5.5" stroke={color} strokeWidth={1.3} />
          <Path d="M16 6V10M16 22V26M6 16H10M22 16H26" stroke={color} strokeWidth={1.4} />
        </>
      ) : (
        <>
          <Path d="M8 24H24V17H8V24Z" stroke={color} strokeWidth={1.6} />
          <Path d="M12 17V11A4 4 0 0 1 20 11V17" stroke={color} strokeWidth={1.6} />
          <Circle cx="16" cy="11" r="1.5" fill={color} />
        </>
      )}
    </Svg>
  );
}

/**
 * Tủ Hiện Vật 3D Sưu Tầm Phase 1A (12 hiện vật văn hóa & địa danh Việt Nam, 0 tiền thật, 0 `.webp`):
 * - Tính tiến độ từ `computeArtifactUnlockStates`.
 * - Phân bậc Sơn Mài / Đồng Hun / Ngọc Chàm chuẩn Đêm Sơn Mài / Giấy Dó + Chàm.
 * - Chạm từng hiện vật mở `ArtifactInspectorModal` xoay 360° bằng Three.js và đặt vào không gian AR.
 */
export function ArtifactCabinetView({
  unlockedStoryIds = [],
  passportEntries = [],
  stories = [],
  trails,
  streakDays = 0,
  styleMode,
  onInspectArtifact,
}: ArtifactCabinetViewProps) {
  const { colors, typography, mode } = useTheme();
  const resolvedMode = styleMode ?? mode;
  const layers = SURFACE_LAYERS[resolvedMode];

  const unlockedSet = useMemo(
    () => (unlockedStoryIds instanceof Set ? unlockedStoryIds : new Set(unlockedStoryIds)),
    [unlockedStoryIds],
  );

  const resolvedTrails = useMemo(
    () => trails ?? buildLanternTrails(stories, unlockedSet),
    [stories, trails, unlockedSet],
  );

  const states = useMemo(
    () =>
      computeArtifactUnlockStates({
        stories,
        unlockedStoryIds: unlockedSet,
        passportEntries,
        trails: resolvedTrails,
        streakDays,
      }),
    [passportEntries, resolvedTrails, stories, streakDays, unlockedSet],
  );

  const unlockedCount = states.filter((s) => s.unlocked).length;
  const totalCount = ARTIFACT_CATALOG.length;
  const pct = `${Math.round((unlockedCount / Math.max(1, totalCount)) * 100)}%` as `${number}%`;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.summaryCard,
          ELEVATION.card,
          { backgroundColor: colors.surface, borderColor: layers.hairline },
        ]}
      >
        <View style={styles.summaryTopRow}>
          <View style={styles.summaryCopy}>
            <Text style={[typography.heading, { color: colors.textPrimary }]}>
              Tủ Hiện Vật 3D
            </Text>
            <Text style={[typography.subheading, styles.tabularNums, { color: colors.primaryAccessible }]}>
              {unlockedCount}/{totalCount} hiện vật đã khai mở
            </Text>
          </View>
          <View
            style={[
              styles.countBadge,
              { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
            ]}
          >
            <Text style={[typography.label, styles.tabularNums, { color: colors.secondaryField }]}>
              12 MẪU 3D
            </Text>
          </View>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: layers.hairline }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.primaryAccessible, width: pct },
            ]}
          />
        </View>

        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Mở khóa hoàn toàn qua hành trình khám phá tỉnh/thành, giữ chuỗi đêm và đi trọn cung đường. Chạm vào hiện vật để soi mô hình 3D 360° hoặc đặt vào AR.
        </Text>
      </View>

      <View style={styles.grid}>
        {states.map((item) => {
          const { artifact, unlocked, progressCurrent, progressTarget } = item;
          const tier = resolveArtifactTierTone(artifact.standTier, resolvedMode);
          const itemPct = `${Math.min(
            100,
            Math.round((progressCurrent / Math.max(1, progressTarget)) * 100),
          )}%` as `${number}%`;

          return (
            <TactilePressable
              accessibilityLabel={`${artifact.title}, ${unlocked ? "đã sưu tầm" : `${progressCurrent} trên ${progressTarget}`}`}
              accessibilityRole="button"
              key={artifact.id}
              onPress={() => onInspectArtifact(item)}
              style={[
                styles.card,
                ELEVATION.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: unlocked ? tier.border : layers.hairline,
                },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View
                  style={[
                    styles.tierBadge,
                    { backgroundColor: tier.bg, borderColor: tier.border },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: tier.accent }]}>{tier.label}</Text>
                </View>
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    { color: unlocked ? colors.secondaryField : colors.textMuted },
                  ]}
                >
                  {unlocked ? "Đã mở ✓" : "Chưa mở"}
                </Text>
              </View>

              <View
                style={[
                  styles.glyphStage,
                  {
                    backgroundColor: colors.background,
                    borderColor: unlocked ? tier.border : layers.hairline,
                  },
                ]}
              >
                <ArtifactMiniGlyph
                  color={unlocked ? tier.accent : colors.textMuted}
                  kind={artifact.meshKind}
                  size={34}
                />
              </View>

              <Text numberOfLines={2} style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                {artifact.title}
              </Text>
              <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
                {artifact.originRegion}
              </Text>

              <View style={styles.itemProgressWrap}>
                <View style={[styles.itemProgressTrack, { backgroundColor: layers.hairline }]}>
                  <View
                    style={[
                      styles.itemProgressFill,
                      {
                        backgroundColor: unlocked ? colors.secondaryField : colors.primaryAccessible,
                        width: itemPct,
                      },
                    ]}
                  />
                </View>
                <Text style={[typography.caption, styles.tabularNums, { color: colors.textMuted }]}>
                  {progressCurrent}/{progressTarget}
                </Text>
              </View>

              <Text numberOfLines={2} style={[typography.caption, { color: colors.textMuted }]}>
                {artifact.unlockRuleLabel}
              </Text>
            </TactilePressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  summaryCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    gap: 10,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  summaryCopy: {
    flex: 1,
    gap: 2,
  },
  countBadge: {
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  card: {
    width: "48%",
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 12,
    gap: 8,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  tierBadge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  glyphStage: {
    height: 58,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  itemProgressWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  itemProgressTrack: {
    flex: 1,
    height: 5,
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  itemProgressFill: {
    height: 5,
    borderRadius: RADII.full,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
