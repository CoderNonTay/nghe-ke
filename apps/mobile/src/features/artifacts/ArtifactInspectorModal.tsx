import type { ArtifactUnlockState } from "@nghe-ke/shared";
import { useEffect, useMemo, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { RegionalSealSvg } from "../../components/RegionalSealSvg";
import { TactilePressable } from "../../components/TactilePressable";
import { ThreeWebViewHost } from "../../three/ThreeWebViewHost";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useReducedMotion } from "../../theme/motion";
import { useTheme } from "../../theme/ThemeProvider";
import { TYPOGRAPHY } from "../../theme/typography";
import { resolveArtifactTierTone } from "./ArtifactCabinetView";

export interface ArtifactInspectorModalProps {
  readonly visible: boolean;
  readonly artifactState: ArtifactUnlockState | null;
  readonly styleMode?: "night" | "day";
  readonly onClose: () => void;
}

/**
 * Hộp soi Hiện Vật 3D tương tác 360° (`ThreeWebViewHost` sceneKind="artifact"):
 * - Có fallback RN/SVG tức thì khi bật Giảm chuyển động, lỗi WebGL hoặc chạy dưới môi trường kiểm thử Node.
 * - Trình bày tích cổ và điều kiện khai mở Phase 1A (miễn phí 0đ).
 */
export function ArtifactInspectorModal({
  visible,
  artifactState,
  styleMode,
  onClose,
}: ArtifactInspectorModalProps) {
  const { colors, typography, mode } = useTheme();
  const reduceMotion = useReducedMotion();
  const resolvedMode = styleMode ?? mode;
  const layers = SURFACE_LAYERS[resolvedMode];
  const [threeFallback, setThreeFallback] = useState(false);

  const artifact = artifactState?.artifact ?? null;
  useEffect(() => {
    if (visible && artifact) {
      setThreeFallback(false);
    }
  }, [artifact, visible]);

  const isVitestEnv = typeof process !== "undefined" && Boolean(process.env?.VITEST);
  const useThree = !reduceMotion && !threeFallback && !isVitestEnv && Platform?.OS !== "web";

  const payload = useMemo<Record<string, unknown>>(
    () => ({
      meshKind: artifact?.meshKind ?? "den-long-hoi-an",
      styleMode: resolvedMode,
      reduceMotion,
    }),
    [artifact?.meshKind, reduceMotion, resolvedMode],
  );

  if (!visible || !artifactState || !artifact) {
    return null;
  }

  const tier = resolveArtifactTierTone(artifact.standTier, resolvedMode);
  const pct = `${Math.min(
    100,
    Math.round(
      (artifactState.progressCurrent / Math.max(1, artifactState.progressTarget)) * 100,
    ),
  )}%` as `${number}%`;

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng hộp xem hiện vật 3D"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.scrim, { backgroundColor: layers.scrim }]}
        />

        <View
          accessibilityLabel={`Xem hiện vật 3D ${artifact.title}`}
          style={[
            styles.sheet,
            ELEVATION.sheet,
            { backgroundColor: colors.background, borderColor: layers.hairline },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={[typography.caption, { color: tier.accent }]}>
                {tier.label.toUpperCase()} · {artifact.originRegion.toUpperCase()}
              </Text>
              <Text style={[typography.heading, { color: colors.textPrimary }]}>
                {artifact.title}
              </Text>
            </View>

            <TactilePressable
              accessibilityLabel="Đóng"
              accessibilityRole="button"
              onPress={onClose}
              style={[
                styles.closeButton,
                { backgroundColor: colors.surface, borderColor: layers.hairline },
              ]}
            >
              <Text style={[typography.label, { color: colors.textPrimary }]}>✕</Text>
            </TactilePressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.stageBox,
                {
                  backgroundColor: resolvedMode === "night" ? "#0A0D12" : "#EFE8D6",
                  borderColor: tier.border,
                },
              ]}
            >
              {useThree ? (
                <ThreeWebViewHost
                  interactive
                  onFallbackNeeded={() => setThreeFallback(true)}
                  paused={!visible}
                  payload={payload}
                  sceneKind="artifact"
                  style={styles.threeHost}
                  transparent
                />
              ) : (
                <View style={styles.fallbackStage}>
                  <RegionalSealSvg
                    color={tier.accent}
                    provinceCode={artifact.provinceCode}
                    size={92}
                  />
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                    {reduceMotion
                      ? "Hiển thị tĩnh theo cài đặt Giảm chuyển động"
                      : "Chế độ trưng bày mộc bản 2D"}
                  </Text>
                </View>
              )}

              <View
                pointerEvents="none"
                style={[
                  styles.stageHintPill,
                  {
                    backgroundColor: resolvedMode === "night" ? "rgba(18,20,23,0.85)" : "rgba(252,249,242,0.92)",
                    borderColor: tier.border,
                  },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: tier.accent }]}>
                  {useThree ? "Kéo xoay 360° · Chụm phóng to" : artifact.originRegion}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.infoCard,
                { backgroundColor: colors.surface, borderColor: layers.hairline },
              ]}
            >
              <View style={styles.statusRow}>
                <Text
                  style={[
                    typography.label,
                    { color: artifactState.unlocked ? colors.secondaryField : colors.primaryAccessible },
                  ]}
                >
                  {artifactState.unlocked
                    ? "Đã sưu tầm vào Tủ Hiện Vật"
                    : "Chưa mở khóa hoàn toàn"}
                </Text>
                <Text style={[typography.caption, styles.tabularNums, { color: colors.textMuted }]}>
                  {artifactState.progressCurrent}/{artifactState.progressTarget}
                </Text>
              </View>

              <View style={[styles.progressTrack, { backgroundColor: layers.hairline }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: artifactState.unlocked
                        ? colors.secondaryField
                        : colors.primaryAccessible,
                      width: pct,
                    },
                  ]}
                />
              </View>

              <Text style={[typography.body, { color: colors.textPrimary }]}>
                {artifact.loreSummary}
              </Text>

              <View style={[styles.ruleBox, { backgroundColor: colors.background, borderColor: layers.hairline }]}>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  Điều kiện khai mở: {artifact.unlockRuleLabel}
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    maxHeight: "88%",
    borderRadius: RADII.xl,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 18,
    gap: 12,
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
  scrollContent: {
    gap: 12,
    paddingBottom: 6,
  },
  stageBox: {
    height: 248,
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  threeHost: {
    flex: 1,
  },
  fallbackStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  stageHintPill: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  infoCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 14,
    gap: 10,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  ruleBox: {
    borderRadius: RADII.sm,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
