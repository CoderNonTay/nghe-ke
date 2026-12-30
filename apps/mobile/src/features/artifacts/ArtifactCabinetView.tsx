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
import { PerspectiveCard3D } from "../../components/PerspectiveCard3D";
import { TactilePressable } from "../../components/TactilePressable";
import {
  ELEVATION,
  MINI_DOCK_CLEARANCE_PX,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { useOptionalAudioPlayer } from "../audio";

export type HeritageMaterialKey =
  | "son-mai"
  | "dong-hun"
  | "gom-men-ngoc"
  | "giay-do-nga";

export interface HeritageBentoMaterialTone {
  readonly key: HeritageMaterialKey;
  readonly label: string;
  readonly accent: string;
  readonly surfaceBg: string;
  readonly badgeBg: string;
}

export function resolveArtifactBentoMaterial(
  artifact: ArtifactCatalogEntry,
  index: number,
  styleMode: "night" | "day",
): HeritageBentoMaterialTone {
  const isNight = styleMode === "night";
  const layers = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const materialOrder: readonly HeritageMaterialKey[] =
    artifact.standTier === "lacquer"
      ? ["son-mai", "giay-do-nga"]
      : artifact.standTier === "bronze"
        ? ["dong-hun", "giay-do-nga"]
        : ["gom-men-ngoc", "giay-do-nga"];

  const chosen: HeritageMaterialKey =
    index === 0
      ? "son-mai"
      : index % 4 === 3
        ? "giay-do-nga"
        : materialOrder[index % materialOrder.length] ?? "dong-hun";

  switch (chosen) {
    case "son-mai":
      return {
        key: "son-mai",
        label: "Sơn mài son trầm",
        accent: isNight ? "#E07A68" : "#9E3B28",
        surfaceBg: isNight ? "rgba(158, 59, 40, 0.22)" : "rgba(158, 59, 40, 0.11)",
        badgeBg: layers.crimsonTint,
      };
    case "dong-hun":
      return {
        key: "dong-hun",
        label: "Đồng hun",
        accent: isNight ? "#C98A3A" : "#8F5D1E",
        surfaceBg: isNight ? "rgba(201, 138, 58, 0.18)" : "rgba(184, 134, 62, 0.13)",
        badgeBg: layers.amberTint,
      };
    case "gom-men-ngoc":
      return {
        key: "gom-men-ngoc",
        label: "Gốm men ngọc",
        accent: isNight ? "#8CBAB2" : "#2A5C55",
        surfaceBg: isNight ? "rgba(42, 92, 85, 0.22)" : "rgba(42, 92, 85, 0.11)",
        badgeBg: layers.jadeTint,
      };
    case "giay-do-nga":
      return {
        key: "giay-do-nga",
        label: "Giấy Dó ngà",
        accent: isNight ? "#D6C8B4" : "#6B6056",
        surfaceBg: isNight ? "rgba(38, 32, 28, 0.92)" : "rgba(239, 232, 218, 0.88)",
        badgeBg: isNight ? "rgba(239, 231, 218, 0.08)" : "rgba(30, 25, 21, 0.06)",
      };
  }
}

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
      accent: isNight ? "#E07A68" : "#9E3B28",
      bg: layers.crimsonTint,
      border: layers.crimsonBorder,
    };
  }
  if (tier === "bronze") {
    return {
      label: "Đồng Hun",
      accent: isNight ? "#C98A3A" : "#9E3B28",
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
 * - Lưới Bento bất đối xứng (mục tiêu điểm đầu tiên `span 2`) với 4 chất liệu Di sản Việt:
 *   Sơn mài son trầm · Đồng hun · Gốm men ngọc · Giấy Dó ngà.
 * - Hiện vật đã mở có hiệu ứng nghiêng 3D xúc giác (`PerspectiveCard3D`); chạm mở mô hình 360°.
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
  const audioPlayer = useOptionalAudioPlayer();
  const hasMiniAudioDock = Boolean(audioPlayer?.activeTrack);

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

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: hasMiniAudioDock ? MINI_DOCK_CLEARANCE_PX : 0 },
      ]}
    >
      <View style={styles.headerBlock}>
        <Text
          style={[
            typography.subheading,
            styles.tabularNums,
            { color: colors.textPrimary },
          ]}
        >
          {unlockedCount}/{totalCount} hiện vật đã mở
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Chạm vào hiện vật để xem mô hình 3D 360°.
        </Text>
      </View>

      <View style={styles.grid}>
        {states.map((item, idx) => {
          const { artifact, unlocked, progressCurrent, progressTarget } = item;
          const isFeatured = idx === 0;
          const material = resolveArtifactBentoMaterial(artifact, idx, resolvedMode);

          const cardInner = (
            <View style={isFeatured ? styles.featuredInner : styles.compactInner}>
              <View style={isFeatured ? styles.featuredGlyphWrap : styles.glyphWrap}>
                <ArtifactMiniGlyph
                  color={unlocked ? material.accent : colors.textMuted}
                  kind={artifact.meshKind}
                  size={isFeatured ? 62 : 50}
                />
              </View>

              <View style={isFeatured ? styles.featuredCopyCol : styles.compactCopyCol}>
                <View style={[styles.materialBadge, { backgroundColor: material.badgeBg }]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      typography.caption,
                      { color: unlocked ? material.accent : colors.textMuted },
                    ]}
                  >
                    {material.label}
                  </Text>
                </View>

                <Text
                  numberOfLines={2}
                  style={[
                    isFeatured ? typography.subheading : typography.bodySemiBold,
                    isFeatured ? null : styles.centeredText,
                    { color: colors.textPrimary },
                  ]}
                >
                  {artifact.title}
                </Text>

                <Text
                  numberOfLines={2}
                  style={[
                    typography.caption,
                    isFeatured ? null : styles.centeredText,
                    styles.tabularNums,
                    { color: colors.textMuted },
                  ]}
                >
                  {artifact.unlockRuleLabel} · {progressCurrent}/{progressTarget}
                </Text>
              </View>
            </View>
          );

          if (unlocked) {
            return (
              <PerspectiveCard3D
                accessibilityLabel={`${artifact.title}, ${material.label}, đã mở`}
                accessibilityRole="button"
                key={artifact.id}
                maxTiltDeg={5}
                onPress={() => onInspectArtifact(item)}
                style={[
                  isFeatured ? styles.featuredCard : styles.card,
                  ELEVATION.med,
                  { backgroundColor: material.surfaceBg },
                ]}
                styleMode={resolvedMode}
              >
                {cardInner}
              </PerspectiveCard3D>
            );
          }

          return (
            <TactilePressable
              accessibilityLabel={`${artifact.title}, ${progressCurrent} trên ${progressTarget}`}
              accessibilityRole="button"
              key={artifact.id}
              onPress={() => onInspectArtifact(item)}
              style={[
                isFeatured ? styles.featuredCard : styles.card,
                ELEVATION.low,
                {
                  backgroundColor: material.surfaceBg,
                  opacity: 0.88,
                },
              ]}
            >
              {cardInner}
            </TactilePressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  headerBlock: {
    gap: 4,
    paddingHorizontal: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  featuredCard: {
    width: "100%",
    borderRadius: RADII.outer,
    borderCurve: "continuous",
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  card: {
    width: "48%",
    borderRadius: RADII.card,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  featuredInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  compactInner: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  featuredGlyphWrap: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
  },
  glyphWrap: {
    height: 58,
    alignItems: "center",
    justifyContent: "center",
  },
  featuredCopyCol: {
    flex: 1,
    alignItems: "flex-start",
    gap: 5,
  },
  compactCopyCol: {
    alignItems: "center",
    gap: 6,
  },
  materialBadge: {
    borderRadius: RADII.badge,
    borderCurve: "continuous",
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  centeredText: {
    textAlign: "center",
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
