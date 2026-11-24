import { Pressable, StyleSheet, Text, View } from "react-native";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { MAP_SORT_OPTIONS, type MapQuerySort } from "./useMapFilters";

export interface SortToggleProps {
  readonly value: MapQuerySort;
  readonly mapStyleMode?: "night" | "day";
  readonly onChange: (sort: MapQuerySort) => void;
}

/**
 * Nút chuyển sắp xếp truyện trên bản đồ: "Hot nhất" / "Mới nhất" (docs/15 S2-05).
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
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      {MAP_SORT_OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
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
              style={[
                TYPOGRAPHY.label,
                { color: selected ? activeTextColor : palette.textPrimary },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    alignSelf: "flex-start",
  },
  option: {
    minHeight: 44,
    minWidth: 92,
    borderRadius: 9,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
