import { StyleSheet, Text, View } from "react-native";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  READER_FONT_SIZES,
  READER_LINE_HEIGHT_MULTIPLIERS,
  READER_THEME_LIST,
  READER_THEMES,
  type ReaderLineHeightMultiplier,
  type ReaderPrefs,
  type ReaderThemeId,
} from "./useReaderPrefs";

export interface ReaderSettingsSheetProps {
  readonly visible: boolean;
  readonly prefs: ReaderPrefs;
  readonly onClose: () => void;
  readonly onSelectTheme: (theme: ReaderThemeId) => void;
  readonly onSelectFontSize: (size: number) => void;
  readonly onIncreaseFontSize: () => void;
  readonly onDecreaseFontSize: () => void;
  readonly onSelectLineHeight: (multiplier: ReaderLineHeightMultiplier) => void;
  readonly onReset: () => void;
}

const LINE_HEIGHT_LABELS: Readonly<Record<ReaderLineHeightMultiplier, string>> = {
  1.5: "Gọn (1,5×)",
  1.65: "Vừa (1,65×)",
  1.85: "Thoáng (1,85×)",
};

/**
 * Tấm chỉnh nền đọc (Giấy Dó / Sáng / Đêm Khuya), 5 cỡ chữ (16-24 pt) và giãn dòng (docs/15 S2-04).
 */
export function ReaderSettingsSheet({
  visible,
  prefs,
  onClose,
  onSelectTheme,
  onSelectFontSize,
  onIncreaseFontSize,
  onDecreaseFontSize,
  onSelectLineHeight,
  onReset,
}: ReaderSettingsSheetProps) {
  const activeTheme = READER_THEMES[prefs.theme];
  const layers = activeTheme.isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const minFontSize = READER_FONT_SIZES[0];
  const maxFontSize = READER_FONT_SIZES[READER_FONT_SIZES.length - 1];
  const sampleLineHeight = Math.round(prefs.fontSize * prefs.lineHeightMultiplier);

  const styleMode = activeTheme.isDark ? "night" : "day";

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng cài đặt trình đọc"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo Tùy chỉnh trang đọc"
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor: activeTheme.surface,
          borderColor: layers.hairline,
        },
      ]}
      styleMode={styleMode}
      visible={visible}
    >
          <View style={[styles.handle, { backgroundColor: layers.hairline }]} />

          <View style={styles.headerRow}>
            <Text style={[TYPOGRAPHY.subheading, { color: activeTheme.textPrimary }]}>
              Tùy chỉnh trang đọc
            </Text>

            <TactilePressable
              accessibilityLabel="Đặt lại cài đặt trình đọc mặc định"
              accessibilityRole="button"
              onPress={onReset}
              style={styles.headerAction}
            >
              <Text style={[TYPOGRAPHY.label, { color: activeTheme.accent }]}>Mặc định</Text>
            </TactilePressable>
          </View>

          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: activeTheme.background,
                borderColor: layers.hairline,
              },
            ]}
          >
            <Text
              style={{
                fontFamily: THEME_TOKENS.fonts.serif,
                fontSize: prefs.fontSize,
                lineHeight: sampleLineHeight,
                color: activeTheme.textPrimary,
              }}
            >
              Bên hiên phố cổ, câu chuyện xưa chậm rãi hiện lên dưới ánh đèn vàng.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={[TYPOGRAPHY.label, { color: activeTheme.textMuted }]}>Màu nền đọc</Text>
            <View style={styles.themeRow}>
              {READER_THEME_LIST.map((themeItem) => {
                const selected = prefs.theme === themeItem.id;
                return (
                  <TactilePressable
                    accessibilityLabel={`Chọn nền ${themeItem.label}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={themeItem.id}
                    onPress={() => onSelectTheme(themeItem.id)}
                    style={[
                      styles.themeOption,
                      {
                        backgroundColor: themeItem.background,
                        borderColor: selected ? activeTheme.accent : themeItem.border,
                        borderWidth: selected ? 2 : 1,
                      },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.label, { color: themeItem.textPrimary }]}>
                      {selected ? `✓ ${themeItem.label}` : themeItem.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text
                style={[TYPOGRAPHY.label, styles.tabularText, { color: activeTheme.textMuted }]}
              >
                Cỡ chữ ({prefs.fontSize} pt)
              </Text>
              <View style={styles.stepperRow}>
                <TactilePressable
                  accessibilityLabel="Giảm cỡ chữ"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: prefs.fontSize <= minFontSize }}
                  disabled={prefs.fontSize <= minFontSize}
                  onPress={onDecreaseFontSize}
                  style={[
                    styles.stepperButton,
                    {
                      borderColor: layers.hairline,
                      backgroundColor: activeTheme.background,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.button, { color: activeTheme.textPrimary }]}>A-</Text>
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel="Tăng cỡ chữ"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: prefs.fontSize >= maxFontSize }}
                  disabled={prefs.fontSize >= maxFontSize}
                  onPress={onIncreaseFontSize}
                  style={[
                    styles.stepperButton,
                    {
                      borderColor: layers.hairline,
                      backgroundColor: activeTheme.background,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.button, { color: activeTheme.textPrimary }]}>A+</Text>
                </TactilePressable>
              </View>
            </View>

            <View style={styles.sizeRow}>
              {READER_FONT_SIZES.map((size) => {
                const selected = prefs.fontSize === size;
                return (
                  <TactilePressable
                    accessibilityLabel={`Cỡ chữ ${size} điểm`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={size}
                    onPress={() => onSelectFontSize(size)}
                    style={[
                      styles.sizeChip,
                      {
                        backgroundColor: selected ? activeTheme.accent : activeTheme.background,
                        borderColor: selected ? activeTheme.accent : layers.hairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.label,
                        styles.tabularText,
                        {
                          color: selected
                            ? activeTheme.isDark
                              ? activeTheme.background
                              : "#FFFFFF"
                            : activeTheme.textPrimary,
                        },
                      ]}
                    >
                      {size}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={[TYPOGRAPHY.label, { color: activeTheme.textMuted }]}>Giãn dòng</Text>
            <AnimatedSegmentedControl
              accessibilityLabel="Chọn độ giãn dòng trang đọc"
              onChange={(raw) => {
                const parsed = Number(raw) as ReaderLineHeightMultiplier;
                onSelectLineHeight(parsed);
              }}
              options={READER_LINE_HEIGHT_MULTIPLIERS.map((multiplier) => ({
                value: String(multiplier),
                label: LINE_HEIGHT_LABELS[multiplier],
                accessibilityLabel: `Giãn dòng ${LINE_HEIGHT_LABELS[multiplier]}`,
              }))}
              styleMode={styleMode}
              tone="amber"
              value={String(prefs.lineHeightMultiplier)}
            />
          </View>

          <TactilePressable
            accessibilityLabel="Xong tùy chỉnh trang đọc"
            accessibilityRole="button"
            haptic="light"
            onPress={onClose}
            style={[styles.doneButton, { backgroundColor: activeTheme.accent }]}
          >
            <Text
              style={[
                TYPOGRAPHY.button,
                { color: activeTheme.isDark ? activeTheme.background : "#FFFFFF" },
              ]}
            >
              Xong
            </Text>
          </TactilePressable>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  sheet: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: RADII.full,
    alignSelf: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerAction: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  previewCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  themeRow: {
    flexDirection: "row",
    gap: 10,
  },
  themeOption: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  stepperRow: {
    flexDirection: "row",
    gap: 8,
  },
  stepperButton: {
    minHeight: 44,
    minWidth: 54,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  sizeRow: {
    flexDirection: "row",
    gap: 8,
  },
  sizeChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  lineHeightRow: {
    flexDirection: "row",
    gap: 8,
  },
  lineHeightChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  doneButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
});
