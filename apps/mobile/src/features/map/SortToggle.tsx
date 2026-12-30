import { StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { RADII } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { MAP_SORT_OPTIONS, type MapQuerySort } from "./useMapFilters";

export interface SortToggleProps {
  readonly value: MapQuerySort;
  readonly mapStyleMode?: "night" | "day";
  readonly onChange: (sort: MapQuerySort) => void;
}

/**
 * Nút chuyển sắp xếp truyện trên bản đồ: "Hot nhất" / "Mới nhất" (Cartographic Editorial Monograph).
 */
export function SortToggle({ value, mapStyleMode = "night", onChange }: SortToggleProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const activeTextColor = mapStyleMode === "night" ? palette.background : "#FFFFFF";

  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        styles.wrapper,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      {MAP_SORT_OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <TactilePressable
            accessibilityLabel={`Sắp xếp theo ${option.label}`}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              {
                backgroundColor: selected ? palette.primaryAccessible : "transparent",
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.caption,
                { color: selected ? activeTextColor : palette.textPrimary },
              ]}
            >
              {option.label}
            </Text>
          </TactilePressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 3,
    gap: 4,
    alignSelf: "flex-start",
  },
  option: {
    minHeight: 34,
    minWidth: 74,
    flexShrink: 0,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
