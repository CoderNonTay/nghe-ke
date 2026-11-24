import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  type PlaceSearchResult,
  searchPlaces,
  type WardSearchEntry,
} from "./place-search";

export interface MapSearchBoxProps {
  readonly mapStyleMode?: "night" | "day";
  /** Danh sách phường/xã/đặc khu ngoại tuyến tùy chọn để bổ sung cùng 34 tỉnh/thành. */
  readonly wards?: readonly WardSearchEntry[];
  readonly onSelectPlace: (place: PlaceSearchResult) => void;
}

/**
 * Ô tìm địa danh chạy 100% trên máy (offline) trên danh mục 34 tỉnh/thành & phường/xã (docs/15 S2-05).
 * Không gọi bất kỳ dịch vụ tìm kiếm bên ngoài nào; hỗ trợ gõ không dấu (kể cả đ/Đ) và tên tỉnh trước sáp nhập.
 */
export function MapSearchBox({
  mapStyleMode = "night",
  wards,
  onSelectPlace,
}: MapSearchBoxProps) {
  const palette = mapStyleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const results = useMemo(() => searchPlaces(query, { wards, limit: 8 }), [query, wards]);
  const hasQuery = query.trim().length > 0;
  const showDropdown = dropdownOpen && hasQuery;

  const handleSelect = (place: PlaceSearchResult) => {
    setQuery(place.name);
    setDropdownOpen(false);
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
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>🔎</Text>
        <TextInput
          accessibilityLabel="Tìm tỉnh, thành phố hoặc phường xã trên bản đồ"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(text) => {
            setQuery(text);
            setDropdownOpen(true);
          }}
          onFocus={() => setDropdownOpen(true)}
          placeholder="Tìm tỉnh, thành phố, phường/xã..."
          placeholderTextColor={palette.textMuted}
          returnKeyType="search"
          style={[TYPOGRAPHY.body, styles.input, { color: palette.textPrimary }]}
          value={query}
        />

        {hasQuery ? (
          <Pressable
            accessibilityLabel="Xóa từ khóa tìm địa danh"
            accessibilityRole="button"
            onPress={handleClear}
            style={styles.clearButton}
          >
            <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {showDropdown ? (
        <View
          style={[
            styles.dropdown,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          {results.length === 0 ? (
            <View style={styles.emptyRow}>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Không tìm thấy địa danh phù hợp trong 34 tỉnh/thành Việt Nam.
              </Text>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.resultsScroll}>
              {results.map((item) => (
                <Pressable
                  accessibilityLabel={`Bay tới ${item.name}, ${item.subtitle}`}
                  accessibilityRole="button"
                  key={`${item.kind}-${item.code}`}
                  onPress={() => handleSelect(item)}
                  style={[styles.resultRow, { borderBottomColor: palette.border }]}
                >
                  <View style={styles.resultText}>
                    <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                      {item.name}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {item.subtitle}
                    </Text>
                  </View>

                  <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                    {item.kind === "province" ? "Tỉnh/TP" : "Phường/Xã"}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    zIndex: 20,
  },
  inputRow: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
  clearButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  dropdown: {
    marginTop: 6,
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
    maxHeight: 260,
  },
  resultsScroll: {
    maxHeight: 260,
  },
  resultRow: {
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  emptyRow: {
    padding: 14,
  },
});
