import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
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
 * Tấm chỉnh nền đọc (Giấy Dó / Sáng / Đêm Khuya), 5 cỡ chữ (16–24 pt) và giãn dòng (docs/15 S2-04).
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
  const minFontSize = READER_FONT_SIZES[0];
  const maxFontSize = READER_FONT_SIZES[READER_FONT_SIZES.length - 1];
  const sampleLineHeight = Math.round(prefs.fontSize * prefs.lineHeightMultiplier);

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng cài đặt trình đọc"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.scrim}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: activeTheme.surface,
              borderColor: activeTheme.border,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: activeTheme.border }]} />

          <View style={styles.headerRow}>
            <Text style={[TYPOGRAPHY.subheading, { color: activeTheme.textPrimary }]}>
              Tùy chỉnh trang đọc
            </Text>

            <Pressable
              accessibilityLabel="Đặt lại cài đặt trình đọc mặc định"
              accessibilityRole="button"
              onPress={onReset}
              style={styles.headerAction}
            >
              <Text style={[TYPOGRAPHY.label, { color: activeTheme.accent }]}>Mặc định</Text>
            </Pressable>
          </View>

          {/* Xem trước trực tiếp với dấu tiếng Việt */}
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: activeTheme.background,
                borderColor: activeTheme.border,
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

          {/* 3 nền đọc */}
          <View style={styles.section}>
            <Text style={[TYPOGRAPHY.label, { color: activeTheme.textMuted }]}>Màu nền đọc</Text>
            <View style={styles.themeRow}>
              {READER_THEME_LIST.map((themeItem) => {
                const selected = prefs.theme === themeItem.id;
                return (
                  <Pressable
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
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 5 cỡ chữ 16..24 */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[TYPOGRAPHY.label, { color: activeTheme.textMuted }]}>
                Cỡ chữ ({prefs.fontSize} pt)
              </Text>
              <View style={styles.stepperRow}>
                <Pressable
                  accessibilityLabel="Giảm cỡ chữ"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: prefs.fontSize <= minFontSize }}
                  disabled={prefs.fontSize <= minFontSize}
                  onPress={onDecreaseFontSize}
                  style={[
                    styles.stepperButton,
                    {
                      borderColor: activeTheme.border,
                      backgroundColor: activeTheme.background,
                      opacity: prefs.fontSize <= minFontSize ? 0.4 : 1,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.button, { color: activeTheme.textPrimary }]}>A−</Text>
                </Pressable>

                <Pressable
                  accessibilityLabel="Tăng cỡ chữ"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: prefs.fontSize >= maxFontSize }}
                  disabled={prefs.fontSize >= maxFontSize}
                  onPress={onIncreaseFontSize}
                  style={[
                    styles.stepperButton,
                    {
                      borderColor: activeTheme.border,
                      backgroundColor: activeTheme.background,
                      opacity: prefs.fontSize >= maxFontSize ? 0.4 : 1,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.button, { color: activeTheme.textPrimary }]}>A+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.sizeRow}>
              {READER_FONT_SIZES.map((size) => {
                const selected = prefs.fontSize === size;
                return (
                  <Pressable
                    accessibilityLabel={`Cỡ chữ ${size} điểm`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={size}
                    onPress={() => onSelectFontSize(size)}
                    style={[
                      styles.sizeChip,
                      {
                        backgroundColor: selected ? activeTheme.accent : activeTheme.background,
                        borderColor: selected ? activeTheme.accent : activeTheme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.label,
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
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Giãn dòng */}
          <View style={styles.section}>
            <Text style={[TYPOGRAPHY.label, { color: activeTheme.textMuted }]}>Giãn dòng</Text>
            <View style={styles.lineHeightRow}>
              {READER_LINE_HEIGHT_MULTIPLIERS.map((multiplier) => {
                const selected = prefs.lineHeightMultiplier === multiplier;
                return (
                  <Pressable
                    accessibilityLabel={`Giãn dòng ${LINE_HEIGHT_LABELS[multiplier]}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={String(multiplier)}
                    onPress={() => onSelectLineHeight(multiplier)}
                    style={[
                      styles.lineHeightChip,
                      {
                        backgroundColor: selected ? activeTheme.accent : activeTheme.background,
                        borderColor: selected ? activeTheme.accent : activeTheme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.caption,
                        {
                          color: selected
                            ? activeTheme.isDark
                              ? activeTheme.background
                              : "#FFFFFF"
                            : activeTheme.textPrimary,
                        },
                      ]}
                    >
                      {LINE_HEIGHT_LABELS[multiplier]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            accessibilityLabel="Xong tùy chỉnh trang đọc"
            accessibilityRole="button"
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
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(18, 20, 23, 0.52)",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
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
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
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
    borderRadius: 12,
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
    borderRadius: 10,
    borderWidth: 1,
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
    borderRadius: 10,
    borderWidth: 1,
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
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  doneButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
});
