import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  MAP_CATEGORY_OPTIONS,
  MAP_UNLOCK_STATE_OPTIONS,
  type MapCategoryFilter,
  type MapUnlockStateFilter,
  STATUS_FILTER_DISABLED_HINT,
} from "./useMapFilters";

export interface FilterChipsProps {
  readonly selectedCategory: MapCategoryFilter;
  readonly selectedUnlockState: MapUnlockStateFilter;
  readonly statusFilterDisabled: boolean;
  readonly mapStyleMode?: "night" | "day";
  readonly onSelectCategory: (category: MapCategoryFilter) => void;
  readonly onSelectUnlockState: (state: MapUnlockStateFilter) => void;
}

/**
 * Hàng chip lọc danh mục (Tất cả · 🏮 Văn hóa – Lịch sử · 🗣️ Chuyện phố phường · 🕯️ Truyền thuyết – Bí ẩn)
 * và chip trạng thái mở khóa (Chưa mở / Đã bỏ túi) theo docs/15 S2-05.
 * Ở zoom < 14, chip trạng thái mờ đi kèm gợi ý "Phóng to để lọc theo trạng thái".
 */
export function FilterChips({
  selectedCategory,
  selectedUnlockState,
  statusFilterDisabled,
  mapStyleMode = "night",
  onSelectCategory,
  onSelectUnlockState,
}: FilterChipsProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const activeTextColor = mapStyleMode === "night" ? palette.background : "#FFFFFF";
  const [hintHighlighted, setHintHighlighted] = useState(false);

  const handlePressUnlockChip = (value: MapUnlockStateFilter) => {
    if (statusFilterDisabled) {
      setHintHighlighted(true);
      return;
    }
    setHintHighlighted(false);
    onSelectUnlockState(value);
  };

  return (
    <View style={styles.container}>
      {/* Hàng 1: Lọc theo danh mục */}
      <ScrollView
        contentContainerStyle={styles.chipRow}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {MAP_CATEGORY_OPTIONS.map((option) => {
          const selected = selectedCategory === option.value;
          return (
            <Pressable
              accessibilityLabel={`Lọc danh mục ${option.label}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option.value}
              onPress={() => onSelectCategory(option.value)}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? palette.primaryAccessible : palette.surface,
                  borderColor: selected ? palette.primaryAccessible : palette.border,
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
      </ScrollView>

      {/* Hàng 2: Lọc theo trạng thái mở khóa (chỉ có tác dụng ở zoom >= 14) */}
      <View style={styles.statusRow}>
        <ScrollView
          contentContainerStyle={styles.chipRow}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {MAP_UNLOCK_STATE_OPTIONS.map((option) => {
            const selected = !statusFilterDisabled && selectedUnlockState === option.value;
            return (
              <Pressable
                accessibilityHint={
                  statusFilterDisabled ? STATUS_FILTER_DISABLED_HINT : undefined
                }
                accessibilityLabel={`Lọc trạng thái ${option.label}`}
                accessibilityRole="button"
                accessibilityState={{
                  selected,
                  disabled: statusFilterDisabled,
                }}
                key={option.value}
                onPress={() => handlePressUnlockChip(option.value)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? palette.secondaryField : palette.surface,
                    borderColor: selected ? palette.secondaryField : palette.border,
                    opacity: statusFilterDisabled ? 0.48 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    { color: selected ? "#FFFFFF" : palette.textPrimary },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {statusFilterDisabled ? (
          <Text
            style={[
              TYPOGRAPHY.caption,
              styles.hintText,
              {
                color: hintHighlighted ? palette.primaryAccessible : palette.textMuted,
              },
            ]}
          >
            {STATUS_FILTER_DISABLED_HINT}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    gap: 4,
  },
  hintText: {
    paddingHorizontal: 4,
  },
});
