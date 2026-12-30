import { StyleSheet, Text, View } from "react-native";
import { EdgeFadeScrollView } from "../../components/EdgeFadeScrollView";
import { TactilePressable } from "../../components/TactilePressable";
import {
  CATEGORY_ACCENTS,
  ELEVATION,
  HAIRLINE_WIDTH,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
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
 * Dải 4 chip thể loại tối giản (`Tất cả`, `Văn hóa`, `Phố phường`, `Bí ẩn`) theo docs/DESIGN_RULES.md:
 * - Không viền sáng 1px, đổ bóng ấm nhẹ, không cắt chữ `...`.
 * - Đồng bộ màu nhấn Giấy Dó (`#9E3B28`) và Đêm Phố Cổ (`#C98A3A`).
 */
export function FilterChips({
  selectedCategory,
  selectedUnlockState,
  statusFilterDisabled,
  mapStyleMode = "day",
  cityPresets,
  activeCityPresetId = null,
  showUnlockStateRow = false,
  onSelectCategory,
  onSelectUnlockState,
  onSelectCityPreset,
}: FilterChipsProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = SURFACE_LAYERS[mapStyleMode];
  const accents = CATEGORY_ACCENTS[mapStyleMode];
  const activeTextColor = mapStyleMode === "night" ? palette.background : "#FDFBF7";

  const getCategoryDotColor = (value: MapCategoryFilter): string | null => {
    if (value === "ALL") return null;
    return accents[value];
  };

  const hasCityPresets =
    cityPresets !== undefined && cityPresets.length > 0 && onSelectCityPreset !== undefined;

  return (
    <View style={styles.container}>
      <EdgeFadeScrollView
        contentContainerStyle={styles.chipRow}
        fadeColor={palette.background}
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
                ELEVATION.low,
                {
                  backgroundColor: selected ? palette.primaryAccessible : layers.surfaceGlass,
                  borderTopWidth: selected ? 0 : HAIRLINE_WIDTH,
                  borderTopColor: layers.specularTop,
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

        {hasCityPresets ? (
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
                    ELEVATION.low,
                    {
                      backgroundColor: isNear ? palette.surfaceSubtle : layers.surfaceGlass,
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
      </EdgeFadeScrollView>

      {showUnlockStateRow ? (
        <View style={styles.statusRow}>
          <EdgeFadeScrollView
            contentContainerStyle={styles.chipRow}
            fadeColor={palette.background}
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
                      backgroundColor: selected ? palette.secondaryField : palette.surfaceSubtle,
                      opacity: statusFilterDisabled ? 0.48 : 1,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.caption,
                      {
                        color: selected
                          ? mapStyleMode === "night"
                            ? palette.background
                            : "#FDFBF7"
                          : palette.textPrimary,
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </EdgeFadeScrollView>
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
    gap: 8,
    paddingVertical: 2,
    paddingRight: 8,
  },
  chip: {
    minHeight: 36,
    flexShrink: 0,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  catDot: {
    width: 6,
    height: 6,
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
