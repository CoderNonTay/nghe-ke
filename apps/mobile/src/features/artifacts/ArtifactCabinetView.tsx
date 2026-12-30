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
import { RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";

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

  return (
    <View style={styles.container}>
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
        {states.map((item) => {
          const { artifact, unlocked, progressCurrent, progressTarget } = item;
          const tier = resolveArtifactTierTone(artifact.standTier, resolvedMode);

          return (
            <TactilePressable
              accessibilityLabel={`${artifact.title}, ${unlocked ? "đã mở" : `${progressCurrent} trên ${progressTarget}`}`}
              accessibilityRole="button"
              key={artifact.id}
              onPress={() => onInspectArtifact(item)}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <View style={styles.glyphWrap}>
                <ArtifactMiniGlyph
                  color={unlocked ? tier.accent : colors.textMuted}
                  kind={artifact.meshKind}
                  size={54}
                />
              </View>

              <Text
                numberOfLines={2}
                style={[
                  typography.bodySemiBold,
                  styles.centeredText,
                  { color: colors.textPrimary },
                ]}
              >
                {artifact.title}
              </Text>

              <Text
                numberOfLines={2}
                style={[
                  typography.caption,
                  styles.centeredText,
                  styles.tabularNums,
                  { color: colors.textMuted },
                ]}
              >
                {artifact.unlockRuleLabel} · {progressCurrent}/{progressTarget}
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
  card: {
    width: "48%",
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  glyphWrap: {
    height: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  centeredText: {
    textAlign: "center",
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
