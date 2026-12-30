import {
  ANTIQUE_MAP_ART_STYLES,
  type AntiqueMapArtStyle,
  type MapLayerVisibility,
} from "@nghe-ke/shared";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { AnimatedToggleSwitch } from "../../components/AnimatedToggleSwitch";
import { SpringReveal } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";

export interface MapSettingsSheetProps {
  readonly visible: boolean;
  readonly styleMode: "night" | "day";
  readonly themeOverrideMode: "day" | "night" | null;
  readonly mapArtStyle: AntiqueMapArtStyle;
  readonly mapLayers: MapLayerVisibility;
  readonly nonProd: boolean;
  readonly isMockGpsActive: boolean;
  readonly mockGpsLabel: string | null;
  readonly onClose: () => void;
  readonly onSelectThemeOverride: (mode: "day" | "night" | null) => void;
  readonly onSelectMapArtStyle: (style: AntiqueMapArtStyle) => void;
  readonly onToggleMapLayer: (key: keyof MapLayerVisibility) => void;
  readonly onOpenMockGps: () => void;
  readonly onResetOverview?: () => void;
  readonly onOpenRadio?: () => void;
}

interface LayerSettingSpec {
  readonly key: keyof MapLayerVisibility;
  readonly label: string;
  readonly description: string;
}

const LAYER_SETTING_ITEMS: readonly LayerSettingSpec[] = [
  {
    key: "terrain3d",
    label: "Phù điêu & Nhà phố",
    description: "Hiện khối kiến trúc nhà phố cổ và đường đồng mức.",
  },
  {
    key: "landmarks3d",
    label: "Tiểu họa địa danh 2D",
    description: "Hiện các hình vẽ tay địa danh khắp 34 tỉnh/thành.",
  },
  {
    key: "lanternTrails",
    label: "Cung Đường Đèn Lồng",
    description: "Nối các câu chuyện cùng một lộ trình chủ đề.",
  },
  {
    key: "fogOfWar",
    label: "Sương mù Dư Địa Chí",
    description: "Làm mờ nhẹ các tỉnh bạn chưa đặt chân hay chưa đọc truyện.",
  },
  {
    key: "sovereigntyLabels",
    label: "Nhãn Hoàng Sa & Trường Sa",
    description: "Hiện tên đầy đủ hai quần đảo trên Biển Đông khi xem toàn cảnh.",
  },
];

const THEME_OPTIONS: readonly {
  readonly key: "day" | "night" | "system";
  readonly label: string;
  readonly value: "day" | "night" | null;
}[] = [
  { key: "day", label: "Giấy Dó", value: "day" },
  { key: "night", label: "Đêm Phố Cổ", value: "night" },
  { key: "system", label: "Theo máy", value: null },
];

/**
 * Ngăn Lớp bản đồ & Cài đặt phẳng theo docs/DESIGN_RULES.md:
 * - Không thẻ lồng thẻ, phân tách các nhóm bằng khoảng trắng 16–20px và kẻ ngang mảnh 1px.
 * - Giữ đủ Giao diện, 3 Phong cách bản đồ cổ, Các lớp hiển thị, Toàn cảnh VN, Đài Nghe Kể và Mock GPS preview.
 */
export function MapSettingsSheet({
  visible,
  styleMode,
  themeOverrideMode,
  mapArtStyle,
  mapLayers,
  nonProd,
  isMockGpsActive,
  mockGpsLabel,
  onClose,
  onSelectThemeOverride,
  onSelectMapArtStyle,
  onToggleMapLayer,
  onOpenMockGps,
  onResetOverview,
  onOpenRadio,
}: MapSettingsSheetProps) {
  const [openLayerHelp, setOpenLayerHelp] = useState<keyof MapLayerVisibility | null>(null);

  if (!visible) return null;

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const activeStyleMeta =
    ANTIQUE_MAP_ART_STYLES.find((s) => s.id === mapArtStyle) ?? ANTIQUE_MAP_ART_STYLES[2];

  const activeThemeKey: "system" | "day" | "night" =
    themeOverrideMode === "day" ? "day" : themeOverrideMode === "night" ? "night" : "system";

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng lớp bản đồ và cài đặt"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo Lớp bản đồ và Cài đặt"
      sheetStyle={[styles.sheet, { backgroundColor: palette.surface }]}
      styleMode={styleMode}
      visible={visible}
    >
      <View style={styles.handleRow}>
        <View style={[styles.handlePill, { backgroundColor: palette.border }]} />
      </View>

      <View style={[styles.headerRow, { borderBottomColor: palette.border }]}>
        <Text style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
          Lớp bản đồ & Cài đặt
        </Text>
        <TactilePressable
          accessibilityLabel="Đóng cài đặt bản đồ"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.closeBtn, { backgroundColor: palette.surfaceSubtle }]}
        >
          <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>Đóng</Text>
        </TactilePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Nhóm 1: Giao diện */}
        <View style={[styles.sectionBlock, { borderBottomColor: palette.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
            Giao diện
          </Text>
          <AnimatedSegmentedControl
            accessibilityLabel="Chọn giao diện Giấy Dó, Đêm Phố Cổ hoặc Theo máy"
            onChange={(nextKey) => {
              const matched = THEME_OPTIONS.find((opt) => opt.key === nextKey);
              onSelectThemeOverride(matched ? matched.value : null);
            }}
            options={THEME_OPTIONS.map((opt) => ({
              value: opt.key,
              label: opt.label,
              accessibilityLabel: `Chọn giao diện ${opt.label}`,
            }))}
            styleMode={styleMode}
            tone="amber"
            value={activeThemeKey}
          />
        </View>

        {/* Nhóm 2: 3 Phong cách bản đồ cổ */}
        <View style={[styles.sectionBlock, { borderBottomColor: palette.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
            Phong cách bản đồ cổ
          </Text>
          <AnimatedSegmentedControl
            accessibilityLabel="Chọn phong cách bản đồ cổ 2D"
            onChange={onSelectMapArtStyle}
            options={ANTIQUE_MAP_ART_STYLES.map((item) => ({
              value: item.id,
              label: item.shortLabelVi,
              accessibilityLabel: `Chọn bản đồ ${item.labelVi}`,
            }))}
            styleMode={styleMode}
            tone="jade"
            value={mapArtStyle}
          />
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            {activeStyleMeta.labelVi}: {activeStyleMeta.subtitleVi}.
          </Text>
        </View>

        {/* Nhóm 3: Các lớp hiển thị bản đồ */}
        <View style={[styles.sectionBlock, { borderBottomColor: palette.border }]}>
          <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
            Các lớp hiển thị bản đồ
          </Text>
          <View>
            {LAYER_SETTING_ITEMS.map((item, idx) => {
              const active = mapLayers[item.key];
              const helpOpen = openLayerHelp === item.key;
              return (
                <View
                  key={item.key}
                  style={
                    idx < LAYER_SETTING_ITEMS.length - 1
                      ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
                      : null
                  }
                >
                  <View style={styles.layerRow}>
                    <TactilePressable
                      accessibilityLabel={`Xem mô tả lớp ${item.label}`}
                      accessibilityRole="button"
                      haptic="selection"
                      onPress={() =>
                        setOpenLayerHelp((prev) => (prev === item.key ? null : item.key))
                      }
                      style={styles.layerLabelWrap}
                    >
                      <Text
                        numberOfLines={1}
                        style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}
                      >
                        {item.label}
                      </Text>
                    </TactilePressable>

                    <AnimatedToggleSwitch
                      accessibilityLabel={`${active ? "Tắt" : "Bật"} lớp ${item.label}`}
                      checked={active}
                      onToggle={() => onToggleMapLayer(item.key)}
                      styleMode={styleMode}
                    />
                  </View>

                  {helpOpen ? (
                    <SpringReveal offsetY={4}>
                      <View
                        style={[
                          styles.layerHelpNote,
                          { backgroundColor: palette.surfaceSubtle },
                        ]}
                      >
                        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                          {item.description}
                        </Text>
                      </View>
                    </SpringReveal>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>

        {/* Nhóm 4: Điều hướng nhanh */}
        <View
          style={[
            styles.sectionBlock,
            nonProd ? { borderBottomColor: palette.border } : styles.lastSection,
          ]}
        >
          <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
            Đi nhanh
          </Text>
          {onResetOverview ? (
            <TactilePressable
              accessibilityLabel="Toàn cảnh Việt Nam gồm 34 tỉnh thành và Biển Đông"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onResetOverview();
              }}
              style={[
                styles.quickLinkRow,
                LT_AUDIO_ENABLED && onOpenRadio
                  ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
                  : null,
              ]}
            >
              <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                Toàn cảnh Việt Nam (34 tỉnh & Biển Đông)
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Xem →
              </Text>
            </TactilePressable>
          ) : null}

          {LT_AUDIO_ENABLED && onOpenRadio ? (
            <TactilePressable
              accessibilityLabel="Mở Đài Nghe Kể"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenRadio();
              }}
              style={styles.quickLinkRow}
            >
              <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                Mở Đài Nghe Kể
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Nghe →
              </Text>
            </TactilePressable>
          ) : null}
        </View>

        {/* Nhóm 5: GPS thử nghiệm (chỉ hiện ở bản thử nghiệm nội bộ) */}
        {nonProd ? (
          <View style={[styles.sectionBlock, styles.lastSection]}>
            <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
              GPS thử nghiệm
            </Text>
            <TactilePressable
              accessibilityLabel="Mở chọn tọa độ GPS thử nghiệm"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenMockGps();
              }}
              style={styles.quickLinkRow}
            >
              <Text style={[TYPOGRAPHY.caption, styles.mockLabelText, { color: palette.textMuted }]}>
                {isMockGpsActive
                  ? `Đang giả lập tại: ${mockGpsLabel ?? "Điểm đã chọn"}`
                  : "Chọn vị trí giả lập để kiểm thử mở khóa miễn phí"}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Chọn →
              </Text>
            </TactilePressable>
          </View>
        ) : null}
      </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: "84%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  handleRow: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handlePill: {
    width: 36,
    height: 4,
    borderRadius: RADII.full,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  closeBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingTop: 4,
    paddingBottom: 16,
  },
  sectionBlock: {
    paddingVertical: 18,
    gap: 12,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  lastSection: {
    borderBottomWidth: 0,
    paddingBottom: 8,
  },
  layerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 48,
    paddingVertical: 8,
  },
  layerLabelWrap: {
    flex: 1,
    justifyContent: "center",
    minHeight: 36,
  },
  layerHelpNote: {
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  quickLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 48,
    paddingVertical: 8,
  },
  mockLabelText: {
    flex: 1,
  },
});
