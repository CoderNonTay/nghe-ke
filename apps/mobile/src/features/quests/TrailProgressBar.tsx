import {
  ARTIFACT_CATALOG,
  type ArtifactId,
  computeTrailProgress,
  formatTrailStopRoman,
  type LanternTrail,
  type LanternTrailStop,
} from "@nghe-ke/shared";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";

export interface TrailProgressBarProps {
  readonly trails: readonly LanternTrail[];
  readonly activeTrail: LanternTrail | null;
  readonly selectedStoryId?: string | null;
  readonly styleMode?: "night" | "day";
  readonly defaultExpanded?: boolean;
  readonly onSelectTrail: (trailId: string | null) => void;
  readonly onFocusStop: (stop: LanternTrailStop) => void;
  readonly onInspectRewardArtifact?: (artifactId: ArtifactId) => void;
}

export function formatTrailDistanceKmVi(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return "< 0,1 km";
  if (km < 10) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km)} km`;
}

/**
 * Thanh tiến độ 5 Cung Đường Đèn Lồng Đa Chặng (Mobile):
 * - Chuyển giữa 5 tuyến văn hóa (Hà Nội, Huế, Đà Lạt, TP.HCM, Hải trình Biển Đảo).
 * - Hiển thị tiến độ `X/N chặng đã thắp`, các nút chặng La Mã `I..V`, và ngăn mở rộng `Chi tiết chặng`
 *   với manh mối từng chặng (`computeTrailProgress`), chỉ dẫn hướng la bàn, ấn hoàn thành và hiện vật thưởng.
 */
export function TrailProgressBar({
  trails,
  activeTrail,
  selectedStoryId = null,
  styleMode = "night",
  defaultExpanded = false,
  onSelectTrail,
  onFocusStop,
  onInspectRewardArtifact,
}: TrailProgressBarProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (activeTrail === null) return null;

  const isNight = styleMode === "night";
  const palette = isNight ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const progress = computeTrailProgress(activeTrail);
  const rewardArtifact = ARTIFACT_CATALOG.find((a) => a.id === progress.rewardArtifactId);

  const unlockedCount = progress.completedCount;
  const foundIdx = activeTrail.stops.findIndex((s) => s.story.id === selectedStoryId);
  const firstLockedIdx = activeTrail.stops.findIndex((s) => !s.unlocked);
  const activeIdx = foundIdx >= 0 ? foundIdx : Math.max(firstLockedIdx, 0);

  const currentStop = activeTrail.stops[activeIdx] ?? activeTrail.stops[0] ?? null;
  const currentStage = progress.stages[activeIdx] ?? progress.stages[0] ?? null;
  const prevStop =
    activeTrail.stops.length > 0
      ? activeTrail.stops[(activeIdx - 1 + activeTrail.stops.length) % activeTrail.stops.length]
      : null;
  const nextStop =
    activeTrail.stops.length > 0
      ? activeTrail.stops[(activeIdx + 1) % activeTrail.stops.length]
      : null;

  const activeTextColor = isNight ? palette.background : "#FFFFFF";

  return (
    <View
      accessibilityLabel={`Cung đường đèn lồng ${activeTrail.title}`}
      style={[
        styles.container,
        ELEVATION.floating,
        {
          backgroundColor: isNight ? SURFACE_LAYERS.night.lacquerPlate : palette.surface,
          borderColor: isNight
            ? SURFACE_LAYERS.night.goldHairline
            : SURFACE_LAYERS.day.brassHairline,
        },
      ]}
    >
      <View style={styles.headRow}>
        <View style={styles.titleCol}>
          <Text numberOfLines={1} style={[TYPOGRAPHY.caption, styles.tabularNums, { color: palette.primaryAccessible }]}>
            5 Cung Đường · {activeTrail.provinceName} · {formatTrailDistanceKmVi(activeTrail.totalDistanceKm)}
          </Text>
          <Text numberOfLines={1} style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
            {activeTrail.title}
          </Text>
        </View>

        <View style={styles.headActions}>
          <TactilePressable
            accessibilityLabel={expanded ? "Thu gọn manh mối cung đường" : "Mở manh mối đa chặng"}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((prev) => !prev)}
            style={[
              styles.expandPill,
              {
                backgroundColor: expanded ? layers.amberTint : palette.background,
                borderColor: expanded ? layers.amberBorder : palette.border,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
              {expanded ? "Thu gọn" : "Manh mối"}
            </Text>
          </TactilePressable>

          <TactilePressable
            accessibilityLabel="Đóng thanh cung đường đèn lồng"
            accessibilityRole="button"
            onPress={() => onSelectTrail(null)}
            style={[
              styles.closeButton,
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>✕</Text>
          </TactilePressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.switcherRow}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {trails.map((trail, idx) => {
          const isActive = trail.id === activeTrail.id;
          const shortRegion = trail.provinceName.replace(/^(TP\.|Tỉnh)\s+/i, "");
          return (
            <TactilePressable
              accessibilityLabel={`Chọn cung đường ${trail.title}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              key={trail.id}
              onPress={() => onSelectTrail(trail.id)}
              style={[
                styles.switchPill,
                {
                  backgroundColor: isActive ? palette.primaryAccessible : palette.background,
                  borderColor: isActive ? palette.primaryAccessible : palette.border,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  TYPOGRAPHY.caption,
                  { color: isActive ? activeTextColor : palette.textPrimary },
                ]}
              >
                {formatTrailStopRoman(idx + 1)} · {shortRegion}
              </Text>
            </TactilePressable>
          );
        })}
      </ScrollView>

      <View style={styles.progressRow}>
        <Text style={[TYPOGRAPHY.caption, styles.tabularNums, { color: palette.textMuted }]}>
          {unlockedCount}/{progress.totalCount} chặng đã thắp
        </Text>

        <View style={styles.stopsRow}>
          {activeTrail.stops.map((stop) => {
            const roman = formatTrailStopRoman(stop.order);
            const isSelected = stop.story.id === selectedStoryId;
            return (
              <TactilePressable
                accessibilityLabel={`Chặng ${roman}: ${stop.story.title}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                hitSlop={8}
                key={stop.story.id}
                onPress={() => onFocusStop(stop)}
                style={[
                  styles.stopNode,
                  {
                    backgroundColor: isSelected
                      ? palette.primaryAccessible
                      : stop.unlocked
                        ? layers.jadeTint
                        : palette.background,
                    borderColor: isSelected
                      ? palette.primaryAccessible
                      : stop.unlocked
                        ? palette.secondaryField
                        : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    {
                      color: isSelected
                        ? activeTextColor
                        : stop.unlocked
                          ? palette.secondaryField
                          : palette.textPrimary,
                    },
                  ]}
                >
                  {roman}
                </Text>
              </TactilePressable>
            );
          })}
        </View>
      </View>

      {currentStage !== null && !expanded ? (
        <Text numberOfLines={2} style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          {currentStage.cluePrompt}
        </Text>
      ) : null}

      {expanded ? (
        <View style={[styles.stepperBox, { borderTopColor: palette.border }]}>
          <View style={styles.sealRewardRow}>
            <View
              style={[
                styles.sealBadge,
                {
                  backgroundColor: progress.isCompleted ? layers.jadeTint : layers.amberTint,
                  borderColor: progress.isCompleted ? layers.jadeBorder : layers.amberBorder,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  {
                    color: progress.isCompleted
                      ? palette.secondaryField
                      : palette.primaryAccessible,
                  },
                ]}
              >
                {progress.completionSealTitle}
                {progress.isCompleted ? " · Đã đóng ấn ✓" : ""}
              </Text>
            </View>

            {rewardArtifact ? (
              <TactilePressable
                accessibilityLabel={`Xem hiện vật thưởng ${rewardArtifact.title}`}
                accessibilityRole="button"
                disabled={!onInspectRewardArtifact}
                onPress={() => onInspectRewardArtifact?.(rewardArtifact.id)}
                style={[
                  styles.sealBadge,
                  {
                    backgroundColor: palette.background,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                  Thưởng 3D: {rewardArtifact.title}
                </Text>
              </TactilePressable>
            ) : null}
          </View>

          <ScrollView
            contentContainerStyle={styles.stepperList}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            style={styles.stepperScroll}
          >
            {activeTrail.stops.map((stop, idx) => {
              const stage = progress.stages[idx];
              if (!stage) return null;
              const roman = formatTrailStopRoman(stop.order);
              const isSelected = stop.story.id === selectedStoryId;
              return (
                <TactilePressable
                  accessibilityLabel={`${stage.milestoneLabel}: ${stage.cluePrompt}`}
                  accessibilityRole="button"
                  key={`stage-${stop.story.id}`}
                  onPress={() => onFocusStop(stop)}
                  style={[
                    styles.stageRow,
                    {
                      backgroundColor: isSelected ? layers.amberTint : palette.background,
                      borderColor: isSelected
                        ? layers.amberBorder
                        : stop.unlocked
                          ? layers.jadeBorder
                          : palette.border,
                    },
                  ]}
                >
                  <View style={styles.stageRowHead}>
                    <Text
                      style={[
                        TYPOGRAPHY.label,
                        {
                          color: stop.unlocked
                            ? palette.secondaryField
                            : palette.primaryAccessible,
                        },
                      ]}
                    >
                      Chặng {roman} · {stop.unlocked ? "Đã khai ấn ✓" : "Chưa mở"}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {stage.directionalHint}
                    </Text>
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                    {stage.cluePrompt}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {currentStop !== null ? (
        <View style={styles.navRow}>
          <TactilePressable
            accessibilityLabel="Chặng trước"
            accessibilityRole="button"
            disabled={prevStop === null}
            onPress={() => {
              if (prevStop) onFocusStop(prevStop);
            }}
            style={[
              styles.stepBtn,
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>‹</Text>
          </TactilePressable>

          <TactilePressable
            accessibilityLabel={`Đi tới Chặng ${formatTrailStopRoman(currentStop.order)}: ${currentStop.story.title}`}
            accessibilityRole="button"
            onPress={() => onFocusStop(currentStop)}
            style={[
              styles.currentStopBtn,
              { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
              Chặng {formatTrailStopRoman(currentStop.order)}
            </Text>
            <Text
              numberOfLines={1}
              style={[TYPOGRAPHY.label, styles.currentStopTitle, { color: palette.textPrimary }]}
            >
              {currentStop.story.title}
            </Text>
          </TactilePressable>

          <TactilePressable
            accessibilityLabel="Chặng kế tiếp"
            accessibilityRole="button"
            disabled={nextStop === null}
            onPress={() => {
              if (nextStop) onFocusStop(nextStop);
            }}
            style={[
              styles.stepBtn,
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>›</Text>
          </TactilePressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  expandPill: {
    minHeight: 32,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  titleCol: {
    flex: 1,
    gap: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  switcherRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingRight: 8,
  },
  switchPill: {
    minHeight: 30,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  stopsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  stopNode: {
    minWidth: 28,
    height: 28,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBox: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 8,
    gap: 8,
  },
  sealRewardRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  sealBadge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stepperScroll: {
    maxHeight: 168,
  },
  stepperList: {
    gap: 6,
  },
  stageRow: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 8,
    gap: 3,
  },
  stageRowHead: {
    gap: 1,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  currentStopBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  currentStopTitle: {
    flex: 1,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
