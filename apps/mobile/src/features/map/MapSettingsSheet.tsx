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
import { SettingHelpRow } from "../../components/SettingHelpRow";
import { SpringReveal } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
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
  readonly onOpenGuide: () => void;
}

interface LayerSettingSpec {
  readonly key: keyof MapLayerVisibility;
  readonly label: string;
  readonly helpSummary: string;
  readonly helpEffect: string;
}

const LAYER_SETTING_ITEMS: readonly LayerSettingSpec[] = [
  {
    key: "terrain3d",
    label: "Phù điêu & Nhà phố",
    helpSummary: "Bật hoặc ẩn lớp nền kiến trúc nhà phố cổ và đường đồng mức.",
    helpEffect: "Khi bật, bạn nhìn rõ từng khối nhà gạch chéo và độ nổi địa hình; tắt đi giúp mặt bản đồ thoáng tối đa.",
  },
  {
    key: "landmarks3d",
    label: "Tiểu họa địa danh 2D",
    helpSummary: "Bật hoặc ẩn bộ 113 hình vẽ 2D vẽ tay của các địa danh nổi tiếng khắp 34 tỉnh.",
    helpEffect: "Khi bật, Tháp Rùa, Ngọ Môn, Cầu Vàng, Chợ Bến Thành... hiện lên đúng vị trí; tắt đi nếu chỉ muốn xem đường phố thuần.",
  },
  {
    key: "lanternTrails",
    label: "Cung Đường Đèn Lồng",
    helpSummary: "Hiển thị đường nét đứt nối các câu chuyện cùng một lộ trình chủ đề.",
    helpEffect: "Giúp bạn dễ lần theo từng chặng truyện nối tiếp nhau khi đang bật một Cung Đường.",
  },
  {
    key: "fogOfWar",
    label: "Sương mù Dư Địa Chí",
    helpSummary: "Phủ làn sương trầm nhẹ lên các tỉnh bạn chưa đặt chân hay chưa đọc truyện.",
    helpEffect: "Càng mở nhiều câu chuyện, bản đồ Việt Nam càng sáng rõ dần như nhật ký hành trình.",
  },
  {
    key: "sovereigntyLabels",
    label: "Nhãn Hoàng Sa & Trường Sa",
    helpSummary: "Hiển thị nhãn tên đầy đủ của Quần đảo Hoàng Sa và Quần đảo Trường Sa trên Biển Đông.",
    helpEffect: "Chỉ hiện đúng tọa độ trên Biển Đông khi xem toàn cảnh (không bao giờ đè lên đường phố khi bạn phóng to).",
  },
];

const THEME_OPTIONS: readonly {
  readonly key: "system" | "day" | "night";
  readonly label: string;
  readonly value: "day" | "night" | null;
}[] = [
  { key: "system", label: "Theo máy", value: null },
  { key: "day", label: "Giấy Dó", value: "day" },
  { key: "night", label: "Đêm Phố Cổ", value: "night" },
];

/**
 * Ngăn Cài Đặt Bản Đồ tách bạch hoàn toàn khỏi Khám Phá (TD-63):
 * Mọi cài đặt (Giao diện Sáng/Tối, 3 Phong cách Bản đồ cổ, 5 Lớp hiển thị, GPS thử nghiệm, Hướng dẫn)
 * đều có dấu `?` kế bên giải thích rõ chỉnh gì và thay đổi như thế nào.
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
  onOpenGuide,
}: MapSettingsSheetProps) {
  const [openLayerHelp, setOpenLayerHelp] = useState<keyof MapLayerVisibility | null>(null);

  if (!visible) return null;

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const activeStyleMeta =
    ANTIQUE_MAP_ART_STYLES.find((s) => s.id === mapArtStyle) ?? ANTIQUE_MAP_ART_STYLES[2];
  const primaryTextOnFill = styleMode === "night" ? palette.background : "#FFFFFF";

  const activeThemeKey: "system" | "day" | "night" =
    themeOverrideMode === "day" ? "day" : themeOverrideMode === "night" ? "night" : "system";

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng cài đặt bản đồ"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo Cài đặt bản đồ"
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor:
            styleMode === "night" ? SURFACE_LAYERS.night.lacquerPlate : palette.surface,
          borderColor: layers.amberBorder,
        },
      ]}
      styleMode={styleMode}
      visible={visible}
    >
          <View style={styles.handleRow}>
            <View style={[styles.handlePill, { backgroundColor: palette.primaryAccessible }]} />
          </View>

          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
                Cài đặt bản đồ
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Chạm dấu ? bên cạnh từng mục để xem tác dụng cụ thể
              </Text>
            </View>
            <TactilePressable
              accessibilityLabel="Đóng cài đặt bản đồ"
              accessibilityRole="button"
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: palette.background, borderColor: palette.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>Đóng</Text>
            </TactilePressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Mục 1: Giao diện Sáng / Tối với thanh trượt lò xo */}
            <View style={[styles.sectionCard, { backgroundColor: palette.background, borderColor: palette.border }]}>
              <SettingHelpRow
                compact
                helpEffect="Giấy Dó cho nền giấy ấm dễ đọc ngoài trời nắng; Đêm Phố Cổ dịu mắt buổi tối với ánh đèn vàng quỳ; Theo máy tự đổi theo cài đặt Android/iOS."
                helpSummary="Chọn chế độ màu nền sáng hoặc tối cho toàn bộ ứng dụng và bản đồ."
                styleMode={styleMode}
                title="Chất liệu giao diện"
                valueLabel={styleMode === "night" ? "Đêm Phố Cổ" : "Giấy Dó"}
              />
              <AnimatedSegmentedControl
                accessibilityLabel="Chọn chất liệu giao diện Sáng hoặc Tối"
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

            {/* Mục 2: 3 Phong cách Bản Đồ Cổ với thanh trượt lò xo */}
            <View style={[styles.sectionCard, { backgroundColor: palette.background, borderColor: palette.border }]}>
              <SettingHelpRow
                compact
                helpEffect="Khắc Gỗ Cổ vẽ nét hải đồ đồng & gạch chéo nhà sắc nét; Thủy Mặc Âm U phủ sương mực trầm liêu trai; Bích Họa Pha Hợp giữ đường rõ chuẩn GPS kết hợp tiểu họa tô màu sơn mài."
                helpSummary="Đổi chất liệu mỹ thuật vẽ đường phố, tòa nhà, mặt nước và địa danh trên bản đồ 2D."
                styleMode={styleMode}
                title="Phong cách bản đồ cổ"
                valueLabel={activeStyleMeta.shortLabelVi}
                valueTone="jade"
              />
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

            {/* Mục 3: Lớp hiển thị trên bản đồ (công tắc trượt xúc giác thật + dấu ? mở mượt) */}
            <View style={[styles.sectionCard, { backgroundColor: palette.background, borderColor: palette.border }]}>
              <SettingHelpRow
                compact
                helpEffect="Tắt bớt các lớp bạn ít dùng giúp bản đồ gọn gàng hơn khi chỉ muốn soi đường phố và ngõ nhỏ."
                helpSummary="Bật hoặc tắt từng lớp hình ảnh phủ trên bản đồ Việt Nam."
                styleMode={styleMode}
                title="Các lớp hiển thị bản đồ"
              />
              <View style={styles.layerList}>
                {LAYER_SETTING_ITEMS.map((item) => {
                  const active = mapLayers[item.key];
                  const helpOpen = openLayerHelp === item.key;
                  return (
                    <View key={item.key} style={styles.layerItemBlock}>
                      <View style={[styles.layerRow, { borderColor: palette.border, backgroundColor: palette.surface }]}>
                        <View style={styles.layerLabelWrap}>
                          <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                            {item.label}
                          </Text>
                          <TactilePressable
                            accessibilityLabel={`Giải thích lớp ${item.label}`}
                            accessibilityRole="button"
                            haptic="selection"
                            hitSlop={10}
                            onPress={() =>
                              setOpenLayerHelp((prev) => (prev === item.key ? null : item.key))
                            }
                            style={[
                              styles.miniHelpBtn,
                              {
                                backgroundColor: helpOpen ? palette.primaryAccessible : layers.amberTint,
                                borderColor: helpOpen ? palette.primaryAccessible : layers.amberBorder,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                TYPOGRAPHY.caption,
                                {
                                  color: helpOpen ? primaryTextOnFill : palette.primaryAccessible,
                                },
                              ]}
                            >
                              ?
                            </Text>
                          </TactilePressable>
                        </View>

                        <AnimatedToggleSwitch
                          accessibilityLabel={`${active ? "Tắt" : "Bật"} lớp ${item.label}`}
                          checked={active}
                          onToggle={() => onToggleMapLayer(item.key)}
                          styleMode={styleMode}
                        />
                      </View>

                      {helpOpen ? (
                        <SpringReveal offsetY={6}>
                          <View
                            style={[
                              styles.layerHelpBox,
                              {
                                backgroundColor: layers.amberTint,
                                borderColor: layers.amberBorder,
                                borderLeftColor: palette.primaryAccessible,
                              },
                            ]}
                          >
                            <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                              {item.helpSummary} {item.helpEffect}
                            </Text>
                          </View>
                        </SpringReveal>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Mục 4: GPS Thử nghiệm (chỉ hiện ở Preview) */}
            {nonProd ? (
              <View style={[styles.sectionCard, { backgroundColor: palette.background, borderColor: palette.border }]}>
                <SettingHelpRow
                  compact
                  helpEffect="Khi bật, Ngọn Đèn Lữ Khách sẽ đặt tại địa điểm giả lập (Hà Nội, Huế, TP.HCM...) để bạn thử mở khóa miễn phí 0đ mà không cần di chuyển thật. Bản chính thức tự ẩn mục này."
                  helpSummary="Dành riêng cho bản Preview để thử tính năng quét vị trí GPS tại nhiều tỉnh/thành."
                  styleMode={styleMode}
                  title="GPS thử nghiệm (Preview)"
                  valueLabel={isMockGpsActive ? "Đang bật" : "Tắt"}
                  valueTone={isMockGpsActive ? "primary" : "muted"}
                />
                <TactilePressable
                  accessibilityLabel="Mở chọn tọa độ GPS thử nghiệm"
                  accessibilityRole="button"
                  onPress={() => {
                    onClose();
                    onOpenMockGps();
                  }}
                  style={[
                    styles.actionRowBtn,
                    {
                      backgroundColor: isMockGpsActive ? layers.amberTint : palette.surface,
                      borderColor: isMockGpsActive ? palette.primaryAccessible : palette.border,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
                    {isMockGpsActive
                      ? `Đang giả lập tại: ${mockGpsLabel ?? "Điểm đã chọn"}`
                      : "Chọn vị trí giả lập để kiểm thử mở khóa 0đ"}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                    Chọn →
                  </Text>
                </TactilePressable>
              </View>
            ) : null}

            {/* Mục 5: Hướng dẫn tương tác */}
            <TactilePressable
              accessibilityLabel="Xem lại hướng dẫn mũi tên toàn bộ tính năng Nghe Kể"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenGuide();
              }}
              style={[
                styles.guideReplayBtn,
                { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                Xem lại hướng dẫn mũi tên từng nút (11 bước) →
              </Text>
            </TactilePressable>
          </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(6, 9, 13, 0.56)",
    justifyContent: "flex-end",
  },
  backdropTap: {
    flex: 1,
  },
  sheet: {
    maxHeight: "84%",
    borderTopLeftRadius: RADII.lg,
    borderTopRightRadius: RADII.lg,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 22,
  },
  handleRow: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handlePill: {
    width: 38,
    height: 4,
    borderRadius: RADII.full,
    opacity: 0.72,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: HAIRLINE_WIDTH,
    borderBottomColor: "rgba(154, 140, 120, 0.2)",
  },
  headerText: {
    flex: 1,
    gap: 2,
    paddingRight: 10,
  },
  closeBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 10,
    gap: 12,
  },
  sectionCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 12,
    gap: 10,
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    padding: 3,
    gap: 3,
  },
  segmentOption: {
    flex: 1,
    minHeight: 34,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  styleRow: {
    flexDirection: "row",
    gap: 8,
  },
  stylePill: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  layerList: {
    gap: 8,
  },
  layerItemBlock: {
    gap: 5,
  },
  layerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: RADII.sm,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  layerLabelWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  miniHelpBtn: {
    width: 20,
    height: 20,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  togglePill: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  layerHelpBox: {
    borderRadius: RADII.sm,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  actionRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: RADII.sm,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  guideReplayBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
});
