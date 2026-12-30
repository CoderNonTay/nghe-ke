import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { CATEGORY_ACCENTS, ELEVATION, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  MAP_CATEGORY_OPTIONS,
  MAP_UNLOCK_STATE_OPTIONS,
  type MapCategoryFilter,
  type MapUnlockStateFilter,
  STATUS_FILTER_DISABLED_HINT,
} from "./useMapFilters";
import type { MapCameraPreset } from "./useMapViewport";

export interface FilterChipsProps {
  readonly selectedCategory: MapCategoryFilter;
  readonly selectedUnlockState: MapUnlockStateFilter;
  readonly statusFilterDisabled: boolean;
  readonly mapStyleMode?: "night" | "day";
  readonly cityPresets?: readonly MapCameraPreset[];
  readonly activeCityPresetId?: string | null;
  readonly showUnlockStateRow?: boolean;
  readonly onSelectCategory: (category: MapCategoryFilter) => void;
  readonly onSelectUnlockState: (state: MapUnlockStateFilter) => void;
  readonly onSelectCityPreset?: (preset: MapCameraPreset) => void;
}

/**
 * Dải chip ngang 36px gọn nhẹ phong cách AllTrails / Apple Maps:
 * - Kết hợp bộ lọc danh mục (`Tất cả`, `Văn hóa`, `Phố phường`, `Bí ẩn`) với các điểm đến nhanh
 *   (`Hà Nội`, `Huế`, `Đà Nẵng`, `Hội An`, `Đà Lạt`, `TP.HCM`) trong cùng một thanh cuộn ngang duy nhất.
 * - Khi `showUnlockStateRow` bật (ví dụ trong ngăn kéo đáy), hiển thị thêm bộ lọc trạng thái mở khóa.
 */
export function FilterChips({
  selectedCategory,
  selectedUnlockState,
  statusFilterDisabled,
  mapStyleMode = "night",
  cityPresets,
  activeCityPresetId = null,
  showUnlockStateRow = false,
  onSelectCategory,
  onSelectUnlockState,
  onSelectCityPreset,
}: FilterChipsProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = mapStyleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const accents = CATEGORY_ACCENTS[mapStyleMode];
  const activeTextColor = mapStyleMode === "night" ? palette.background : "#FFFFFF";

  const getCategoryDotColor = (value: MapCategoryFilter): string | null => {
    if (value === "ALL") return null;
    return accents[value];
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.chipRow}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {MAP_CATEGORY_OPTIONS.map((option) => {
          const selected = selectedCategory === option.value;
          const dotColor = getCategoryDotColor(option.value);
          return (
            <TactilePressable
              accessibilityLabel={`Lọc danh mục ${option.shortLabel}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={4}
              key={option.value}
              onPress={() => onSelectCategory(option.value)}
              style={[
                styles.chip,
                ELEVATION.card,
                {
                  backgroundColor: selected ? palette.primaryAccessible : palette.surface,
                  borderColor: selected ? palette.primaryAccessible : palette.border,
                },
              ]}
            >
              {dotColor !== null ? (
                <View
                  style={[
                    styles.catDot,
                    { backgroundColor: selected ? activeTextColor : dotColor },
                  ]}
                />
              ) : null}
              <Text
                numberOfLines={1}
                style={[
                  TYPOGRAPHY.caption,
                  { color: selected ? activeTextColor : palette.textPrimary },
                ]}
              >
                {option.shortLabel}
              </Text>
            </TactilePressable>
          );
        })}

        {cityPresets !== undefined && cityPresets.length > 0 && onSelectCityPreset !== undefined ? (
          <>
            <View style={[styles.dividerDot, { backgroundColor: palette.border }]} />
            {cityPresets.map((preset) => {
              const isNear = activeCityPresetId === preset.id;
              return (
                <TactilePressable
                  accessibilityLabel={`Chuyển bản đồ tới ${preset.label}`}
                  accessibilityRole="button"
                  hitSlop={4}
                  key={preset.id}
                  onPress={() => onSelectCityPreset(preset)}
                  style={[
                    styles.chip,
                    ELEVATION.card,
                    {
                      backgroundColor: isNear ? layers.amberTint : palette.surface,
                      borderColor: isNear ? layers.amberBorder : palette.border,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.caption,
                      { color: isNear ? palette.primaryAccessible : palette.textPrimary },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </>
        ) : null}
      </ScrollView>

      {showUnlockStateRow ? (
        <View style={styles.statusRow}>
          <ScrollView
            contentContainerStyle={styles.chipRow}
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            {MAP_UNLOCK_STATE_OPTIONS.map((option) => {
              const selected = !statusFilterDisabled && selectedUnlockState === option.value;
              return (
                <TactilePressable
                  accessibilityHint={
                    statusFilterDisabled ? STATUS_FILTER_DISABLED_HINT : undefined
                  }
                  accessibilityLabel={`Lọc trạng thái ${option.label}`}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected,
                    disabled: statusFilterDisabled,
                  }}
                  disabled={statusFilterDisabled}
                  key={option.value}
                  onPress={() => onSelectUnlockState(option.value)}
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
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.caption,
                      { color: selected ? "#FFFFFF" : palette.textPrimary },
                    ]}
                  >
                    {option.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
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
    gap: 6,
    paddingRight: 16,
  },
  chip: {
    height: 36,
    flexShrink: 0,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  catDot: {
    width: 7,
    height: 7,
    borderRadius: RADII.full,
  },
  dividerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginHorizontal: 2,
  },
  statusRow: {
    gap: 4,
  },
});
