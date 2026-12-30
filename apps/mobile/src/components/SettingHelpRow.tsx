import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../theme/design-system";
import { THEME_TOKENS } from "../theme/tokens";
import { TYPOGRAPHY } from "../theme/typography";
import { SpringReveal } from "./SpringReveal";
import { TactilePressable } from "./TactilePressable";

export interface SettingHelpRowProps {
  readonly title: string;
  readonly valueLabel?: string;
  readonly valueTone?: "muted" | "primary" | "jade";
  readonly helpSummary: string;
  readonly helpEffect: string;
  readonly styleMode: "night" | "day";
  readonly compact?: boolean;
}

/**
 * Tiêu đề một mục Cài đặt kèm nút tròn `?` xúc giác (TD-63/TD-67):
 * Chạm vào `?` mở hộp giải thích mượt bằng `SpringReveal`: mục này chỉnh gì & thay đổi ra sao.
 */
export function SettingHelpRow({
  title,
  valueLabel,
  valueTone = "muted",
  helpSummary,
  helpEffect,
  styleMode,
  compact = false,
}: SettingHelpRowProps) {
  const [open, setOpen] = useState(false);
  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  const valueColor =
    valueTone === "jade"
      ? palette.secondaryField
      : valueTone === "primary"
        ? palette.primaryAccessible
        : palette.textMuted;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={styles.titleCluster}>
          <Text
            style={[
              compact ? TYPOGRAPHY.label : TYPOGRAPHY.subheading,
              styles.titleText,
              { color: palette.textPrimary },
            ]}
          >
            {title}
          </Text>
          <TactilePressable
            accessibilityLabel={`Giải thích cài đặt ${title}`}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            haptic="selection"
            hitSlop={10}
            onPress={() => setOpen((prev) => !prev)}
            style={[
              styles.helpCircle,
              {
                backgroundColor: open ? palette.primaryAccessible : layers.amberTint,
                borderColor: open ? palette.primaryAccessible : layers.amberBorder,
              },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.caption,
                {
                  color: open
                    ? styleMode === "night"
                      ? palette.background
                      : "#FFFFFF"
                    : palette.primaryAccessible,
                },
              ]}
            >
              ?
            </Text>
          </TactilePressable>
        </View>

        {valueLabel ? (
          <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: valueColor }]}>
            {valueLabel}
          </Text>
        ) : null}
      </View>

      {open ? (
        <SpringReveal offsetY={6}>
          <View
            style={[
              styles.helpCard,
              {
                backgroundColor: layers.amberTint,
                borderColor: layers.amberBorder,
                borderLeftColor: palette.primaryAccessible,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Chỉnh gì:{" "}
              </Text>
              {helpSummary}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
              <Text style={[TYPOGRAPHY.caption, { color: palette.secondaryField }]}>
                Thay đổi ra sao:{" "}
              </Text>
              {helpEffect}
            </Text>
          </View>
        </SpringReveal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleCluster: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  titleText: {
    flexShrink: 1,
  },
  helpCircle: {
    width: 24,
    height: 24,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  helpCard: {
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    borderLeftWidth: 3,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 4,
  },
});
