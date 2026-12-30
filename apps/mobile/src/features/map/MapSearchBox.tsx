import { type RetentionStoryInput, VIETNAM_FAMOUS_PLACES_CATALOG } from "@nghe-ke/shared";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  type PlaceSearchKind,
  type PlaceSearchResult,
  QUICK_POPULAR_PLACES,
  searchPlaces,
  type WardSearchEntry,
} from "./place-search";

export type SearchResultFilter = "ALL" | "landmark" | "province" | "story";

const SEARCH_RESULT_FILTERS: readonly {
  readonly key: SearchResultFilter;
  readonly label: string;
}[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "landmark", label: "Địa danh" },
  { key: "province", label: "Tỉnh/TP" },
  { key: "story", label: "Câu chuyện" },
] as const;

function getKindBadgeMeta(kind: PlaceSearchKind): {
  readonly label: string;
  readonly tone: "amber" | "jade" | "crimson";
} {
  switch (kind) {
    case "landmark":
      return { label: "Địa danh", tone: "amber" };
    case "province":
      return { label: "Tỉnh/TP", tone: "amber" };
    case "ward":
      return { label: "Phường/Xã", tone: "jade" };
    case "street":
      return { label: "Đường/Nơi", tone: "jade" };
    case "story":
      return { label: "Câu chuyện", tone: "crimson" };
  }
}

export interface MapSearchResultsDropdownProps {
  readonly results: readonly PlaceSearchResult[];
  readonly mapStyleMode?: "night" | "day";
  readonly showQuickPopular?: boolean;
  readonly isSearchingOnline?: boolean;
  readonly kindFilter?: SearchResultFilter;
  readonly onKindFilterChange?: (filter: SearchResultFilter) => void;
  readonly onSelectPlace: (place: PlaceSearchResult) => void;
}

/**
 * Danh sách gợi ý full địa danh Việt Nam (34 tỉnh/thành, >1.000 danh thắng nổi tiếng,
 * phường/xã, câu chuyện và kết quả đường phố trực tuyến) render `in-flow` trên Android.
 */
export function MapSearchResultsDropdown({
  results,
  mapStyleMode = "night",
  showQuickPopular = false,
  isSearchingOnline = false,
  kindFilter: controlledKindFilter,
  onKindFilterChange,
  onSelectPlace,
}: MapSearchResultsDropdownProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = mapStyleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const [internalKindFilter, setInternalKindFilter] = useState<SearchResultFilter>("ALL");

  const kindFilter = controlledKindFilter ?? internalKindFilter;
  const setKindFilter = (next: SearchResultFilter) => {
    if (controlledKindFilter === undefined) {
      setInternalKindFilter(next);
    }
    onKindFilterChange?.(next);
  };

  const filteredResults = useMemo(() => {
    if (controlledKindFilter !== undefined || kindFilter === "ALL") {
      return results;
    }
    return results.filter((item) => item.kind === kindFilter);
  }, [controlledKindFilter, kindFilter, results]);

  if (showQuickPopular) {
    return (
      <View
        style={[
          styles.dropdown,
          ELEVATION.floating,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.quickHeader}>
          <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: palette.textMuted }]}>
            {VIETNAM_FAMOUS_PLACES_CATALOG.length.toLocaleString("vi-VN")} ĐỊA DANH & 34 TỈNH/THÀNH · GỢI Ý NHANH
          </Text>
        </View>
        <View style={styles.quickChipsWrap}>
          {QUICK_POPULAR_PLACES.map((place) => (
            <TactilePressable
              accessibilityLabel={`Bay tới ${place.name}`}
              accessibilityRole="button"
              hitSlop={4}
              key={`${place.kind}-${place.code}`}
              onPress={() => onSelectPlace(place)}
              style={[
                styles.quickChip,
                { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
              ]}
            >
              <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                {place.name}
              </Text>
            </TactilePressable>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.dropdown,
        ELEVATION.floating,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      {results.length > 0 || kindFilter !== "ALL" ? (
        <View style={[styles.filterBar, { borderBottomColor: layers.hairline }]}>
          <ScrollView
            contentContainerStyle={styles.filterPillsRow}
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
          >
            {SEARCH_RESULT_FILTERS.map((opt) => {
              const active = kindFilter === opt.key;
              return (
                <TactilePressable
                  accessibilityLabel={`Lọc kết quả ${opt.label}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  hitSlop={4}
                  key={opt.key}
                  onPress={() => setKindFilter(opt.key)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? layers.amberTint : palette.background,
                      borderColor: active ? layers.amberBorder : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.caption,
                      { color: active ? palette.primaryAccessible : palette.textMuted },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
          <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: palette.textMuted }]}>
            {filteredResults.length} kết quả
          </Text>
        </View>
      ) : null}

      {filteredResults.length === 0 && !isSearchingOnline ? (
        <View style={styles.emptyRow}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            {results.length > 0
              ? "Không có mục nào thuộc nhóm đang chọn. Chạm Tất cả hoặc thử địa danh gợi ý:"
              : "Không tìm thấy địa danh phù hợp. Thử gõ tên danh thắng, tên phố hoặc 34 tỉnh/thành Việt Nam:"}
          </Text>
          <View style={styles.emptyQuickChips}>
            {QUICK_POPULAR_PLACES.slice(0, 3).map((place) => (
              <TactilePressable
                accessibilityLabel={`Gợi ý nhanh ${place.name}`}
                accessibilityRole="button"
                hitSlop={4}
                key={`fallback-${place.code}`}
                onPress={() => onSelectPlace(place)}
                style={[
                  styles.quickChip,
                  { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
                ]}
              >
                <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  {place.name}
                </Text>
              </TactilePressable>
            ))}
          </View>
        </View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" style={styles.resultsScroll}>
          {filteredResults.map((item) => {
            const badge = getKindBadgeMeta(item.kind);
            const badgeBg =
              badge.tone === "jade"
                ? layers.jadeTint
                : badge.tone === "crimson"
                  ? layers.crimsonTint
                  : layers.amberTint;
            const badgeBorder =
              badge.tone === "jade"
                ? layers.jadeBorder
                : badge.tone === "crimson"
                  ? layers.crimsonBorder
                  : layers.amberBorder;
            const badgeTextColor =
              badge.tone === "jade"
                ? palette.secondaryField
                : badge.tone === "crimson"
                  ? palette.alertMystery
                  : palette.primaryAccessible;

            return (
              <TactilePressable
                accessibilityLabel={`Bay tới ${item.name}, ${item.subtitle}`}
                accessibilityRole="button"
                feedback="tint"
                key={`${item.kind}-${item.code}-${item.provinceCode ?? ""}`}
                onPress={() => onSelectPlace(item)}
                style={[styles.resultRow, { borderBottomColor: layers.hairline }]}
              >
                <View style={styles.resultText}>
                  <Text numberOfLines={1} style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                    {item.name}
                  </Text>
                  <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    {item.subtitle}
                  </Text>
                </View>

                <View
                  style={[
                    styles.kindBadge,
                    { backgroundColor: badgeBg, borderColor: badgeBorder },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: badgeTextColor }]}>
                    {badge.label}
                  </Text>
                </View>
              </TactilePressable>
            );
          })}

          {isSearchingOnline ? (
            <View style={styles.onlineLoaderRow}>
              <ActivityIndicator color={palette.primaryAccessible} size="small" />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Đang tìm thêm đường phố & địa danh toàn quốc...
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

export interface MapSearchBoxProps {
  readonly mapStyleMode?: "night" | "day";
  /** Danh sách phường/xã/đặc khu ngoại tuyến tùy chọn để bổ sung cùng 34 tỉnh/thành & 170+ địa danh. */
  readonly wards?: readonly WardSearchEntry[];
  readonly stories?: readonly RetentionStoryInput[];
  readonly value?: string;
  readonly onChangeText?: (text: string) => void;
  readonly dropdownOpen?: boolean;
  readonly onDropdownOpenChange?: (open: boolean) => void;
  /** Khi `true`, màn hình cha (`MapScreen`) tự render `MapSearchResultsDropdown` trong khung bao riêng. */
  readonly hideInlineDropdown?: boolean;
  readonly onSelectPlace: (place: PlaceSearchResult) => void;
}

/**
 * Viên thuốc tìm full địa danh Việt Nam (34 tỉnh/thành, 170+ danh thắng nổi tiếng,
 * phường/xã, câu chuyện và gợi ý phố trực tuyến).
 */
export function MapSearchBox({
  mapStyleMode = "night",
  wards,
  stories,
  value: controlledValue,
  onChangeText,
  dropdownOpen: controlledDropdownOpen,
  onDropdownOpenChange,
  hideInlineDropdown = false,
  onSelectPlace,
}: MapSearchBoxProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const [internalQuery, setInternalQuery] = useState("");
  const [internalDropdownOpen, setInternalDropdownOpen] = useState(false);
  const [inlineKindFilter, setInlineKindFilter] = useState<SearchResultFilter>("ALL");

  const query = controlledValue ?? internalQuery;
  const dropdownOpen = controlledDropdownOpen ?? internalDropdownOpen;

  const setQuery = (next: string) => {
    if (controlledValue === undefined) {
      setInternalQuery(next);
    }
    if (next.trim().length === 0) {
      setInlineKindFilter("ALL");
    }
    onChangeText?.(next);
  };

  const setDropdownOpen = (next: boolean) => {
    if (controlledDropdownOpen === undefined) {
      setInternalDropdownOpen(next);
    }
    onDropdownOpenChange?.(next);
  };

  const results = useMemo(() => {
    const raw = searchPlaces(query, {
      wards,
      stories,
      limit: inlineKindFilter === "ALL" ? 18 : 200,
    });
    if (inlineKindFilter === "ALL") return raw;
    return raw.filter((item) => item.kind === inlineKindFilter).slice(0, 18);
  }, [inlineKindFilter, query, stories, wards]);
  const hasQuery = query.trim().length > 0;
  const showDropdown = !hideInlineDropdown && dropdownOpen;

  const handleSelect = (place: PlaceSearchResult) => {
    setQuery(place.name);
    setDropdownOpen(false);
    Keyboard?.dismiss?.();
    onSelectPlace(place);
  };

  const handleClear = () => {
    setQuery("");
    setDropdownOpen(false);
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.inputRow,
          ELEVATION.floating,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.loupeIcon} accessible={false}>
          <View style={[styles.loupeRing, { borderColor: palette.primaryAccessible }]} />
          <View style={[styles.loupeHandle, { backgroundColor: palette.primaryAccessible }]} />
        </View>
        <TextInput
          accessibilityLabel="Tìm địa danh, phố cổ, 34 tỉnh thành hoặc phường xã trên bản đồ"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(text) => {
            setQuery(text);
            setDropdownOpen(true);
          }}
          onFocus={() => setDropdownOpen(true)}
          placeholder="Tìm địa danh, phố cổ, 34 tỉnh/thành..."
          placeholderTextColor={palette.textMuted}
          returnKeyType="search"
          style={[TYPOGRAPHY.label, styles.input, { color: palette.textPrimary }]}
          value={query}
        />

        {hasQuery ? (
          <TactilePressable
            accessibilityLabel="Xóa từ khóa tìm địa danh"
            accessibilityRole="button"
            onPress={handleClear}
            style={styles.clearButton}
          >
            <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>✕</Text>
          </TactilePressable>
        ) : null}
      </View>

      {showDropdown ? (
        <MapSearchResultsDropdown
          kindFilter={inlineKindFilter}
          mapStyleMode={mapStyleMode}
          onKindFilterChange={setInlineKindFilter}
          onSelectPlace={handleSelect}
          results={results}
          showQuickPopular={!hasQuery}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
    zIndex: 20,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingLeft: 14,
    paddingRight: 8,
    gap: 8,
  },
  loupeIcon: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  loupeRing: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.6,
    transform: [{ translateX: -1.5 }, { translateY: -1.5 }],
  },
  loupeHandle: {
    position: "absolute",
    width: 5.5,
    height: 1.8,
    borderRadius: 1,
    right: 1,
    bottom: 2.5,
    transform: [{ rotate: "45deg" }],
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
  clearButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADII.full,
  },
  dropdown: {
    marginTop: 6,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    overflow: "hidden",
    maxHeight: 360,
  },
  quickHeader: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  quickChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  quickChip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    justifyContent: "center",
  },
  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  filterPillsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterPill: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  resultsScroll: {
    maxHeight: 312,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: HAIRLINE_WIDTH,
    minHeight: 50,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  kindBadge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  emptyRow: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  emptyQuickChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  onlineLoaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
