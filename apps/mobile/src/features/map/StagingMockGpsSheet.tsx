import { useSyncExternalStore } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { isNonProdRuntime } from "../../lib/runtime-api-config";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import type { GpsFix } from "../location/useLocationPermission";

export interface StagingMockGpsPreset {
  readonly id: string;
  readonly label: string;
  readonly subtitle: string;
  readonly lat: number;
  readonly lng: number;
  readonly targetZoom: number;
}

/**
 * Các điểm tọa độ mẫu dùng riêng trên môi trường thử nghiệm (`__DEV__` / `preview`)
 * khớp chính xác với dữ liệu truyện trong `staging-sandbox.ts`.
 */
export const STAGING_MOCK_GPS_PRESETS: readonly StagingMockGpsPreset[] = Object.freeze([
  {
    id: "o-quan-chuong-in",
    label: "Ô Quan Chưởng - Hà Nội (trong 100m)",
    subtitle: "Đứng ngay dưới vòm cửa ô · đủ điều kiện mở khóa 0đ",
    lat: 21.0365,
    lng: 105.8529,
    targetZoom: 15.2,
  },
  {
    id: "o-quan-chuong-out",
    label: "Lệch 140m (ngoài vùng mở khóa)",
    subtitle: "Cách Ô Quan Chưởng ~140m · kiểm thử thông báo Chưa đủ gần",
    lat: 21.03776,
    lng: 105.8529,
    targetZoom: 15.2,
  },
  {
    id: "cau-truong-tien",
    label: "Cầu Trường Tiền - Huế",
    subtitle: "Bến sông Hương · phường Phú Hội (bán kính 300m)",
    lat: 16.469,
    lng: 107.5892,
    targetZoom: 14.8,
  },
  {
    id: "pho-co-hoi-an",
    label: "Phố Cổ Hội An",
    subtitle: "Chùa Cầu · phường Hội An, TP. Đà Nẵng (bán kính 100m)",
    lat: 15.8774,
    lng: 108.3261,
    targetZoom: 15.2,
  },
  {
    id: "ho-xuan-huong",
    label: "Hồ Xuân Hương - Đà Lạt",
    subtitle: "Phường Xuân Hương - Đà Lạt, Lâm Đồng (bán kính 300m)",
    lat: 11.9404,
    lng: 108.442,
    targetZoom: 14.8,
  },
  {
    id: "cau-mong",
    label: "Cầu Mống - TP.HCM",
    subtitle: "Phường Bến Nghé · Bến Chương Dương (bán kính 300m)",
    lat: 10.7681,
    lng: 106.7038,
    targetZoom: 14.8,
  },
  {
    id: "cai-rang",
    label: "Chợ nổi Cái Răng - Cần Thơ",
    subtitle: "Phường Cái Răng · sông Cần Thơ (bán kính 300m)",
    lat: 10.0046,
    lng: 105.7478,
    targetZoom: 14.8,
  },
]);

export interface StagingMockGpsState {
  readonly enabled: boolean;
  readonly activePresetId: string | null;
  readonly label: string | null;
  readonly baseLat: number | null;
  readonly baseLng: number | null;
  readonly offsetMeters: number;
}

const INITIAL_MOCK_STATE: StagingMockGpsState = Object.freeze({
  enabled: false,
  activePresetId: null,
  label: null,
  baseLat: null,
  baseLng: null,
  offsetMeters: 0,
});

const METERS_PER_DEGREE_LAT = 111_195;

let mockState: StagingMockGpsState = INITIAL_MOCK_STATE;
const listeners = new Set<() => void>();

function emitMockState(next: StagingMockGpsState): void {
  mockState = Object.freeze(next);
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeStagingMockGps(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStagingMockGpsState(): StagingMockGpsState {
  if (!isNonProdRuntime()) {
    return INITIAL_MOCK_STATE;
  }
  return mockState;
}

/**
 * Chuyển đổi từ `StagingMockGpsState` sang `GpsFix` tức thời duy nhất.
 */
export function buildStagingMockFixFromState(
  state: StagingMockGpsState,
  nowMs: number = Date.now(),
): GpsFix | null {
  if (!isNonProdRuntime() || !state.enabled) {
    return null;
  }
  if (state.baseLat === null || state.baseLng === null) {
    return null;
  }
  const latOffset = state.offsetMeters / METERS_PER_DEGREE_LAT;
  return {
    lat: Number((state.baseLat + latOffset).toFixed(6)),
    lng: state.baseLng,
    accuracy_m: 15,
    is_mock: false,
    timestampMs: nowMs,
  };
}

/**
 * Trả về 1 `GpsFix` tức thời duy nhất khi chế độ giả lập staging đang bật
 * (`accuracy_m: 15`, `is_mock: false` để sandbox và API staging chấp nhận sạch; bản production luôn trả `null`).
 */
export function getActiveStagingMockFix(nowMs: number = Date.now()): GpsFix | null {
  return buildStagingMockFixFromState(mockState, nowMs);
}

export function selectStagingMockPreset(preset: StagingMockGpsPreset): GpsFix | null {
  if (!isNonProdRuntime()) return null;
  emitMockState({
    enabled: true,
    activePresetId: preset.id,
    label: preset.label,
    baseLat: preset.lat,
    baseLng: preset.lng,
    offsetMeters: 0,
  });
  return getActiveStagingMockFix();
}

export function nudgeStagingMockOffset(deltaMeters: number): GpsFix | null {
  if (!isNonProdRuntime() || !mockState.enabled) return null;
  emitMockState({
    ...mockState,
    offsetMeters: Math.max(-1200, Math.min(1200, mockState.offsetMeters + deltaMeters)),
  });
  return getActiveStagingMockFix();
}

export function resetStagingMockOffset(): GpsFix | null {
  if (!isNonProdRuntime() || !mockState.enabled) return null;
  emitMockState({
    ...mockState,
    offsetMeters: 0,
  });
  return getActiveStagingMockFix();
}

export function clearStagingMockGps(): void {
  emitMockState(INITIAL_MOCK_STATE);
}

export function useStagingMockGps(): StagingMockGpsState {
  return useSyncExternalStore(
    subscribeStagingMockGps,
    getStagingMockGpsState,
    () => INITIAL_MOCK_STATE,
  );
}

export interface StagingMockGpsSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly onLocationChanged?: (coords: {
    readonly lat: number;
    readonly lng: number;
    readonly zoom?: number;
  } | null) => void;
}

/**
 * Tấm chọn tọa độ giả lập chỉ xuất hiện ở bản thử nghiệm (`__DEV__ || appEnv !== "production"`).
 * Giúp QA kiểm tra nhanh trạng thái "Chưa đủ gần" (lệch 140m / +120m) và "Mở khóa miễn phí 0đ" (trong vùng).
 */
export function StagingMockGpsSheet({
  visible,
  onClose,
  onLocationChanged,
}: StagingMockGpsSheetProps) {
  const nonProd = isNonProdRuntime();
  const mock = useStagingMockGps();
  const { colors, typography, isDark } = useTheme();
  const layers = isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  if (!nonProd) {
    return null;
  }

  const activeFix = getActiveStagingMockFix();

  const handleUseRealGps = () => {
    clearStagingMockGps();
    onLocationChanged?.(null);
    onClose();
  };

  const handleSelectPreset = (preset: StagingMockGpsPreset) => {
    const fix = selectStagingMockPreset(preset);
    if (fix !== null) {
      onLocationChanged?.({ lat: fix.lat, lng: fix.lng, zoom: preset.targetZoom });
    }
    onClose();
  };

  const handleNudge = (deltaMeters: number) => {
    const fix = nudgeStagingMockOffset(deltaMeters);
    if (fix !== null) {
      onLocationChanged?.({ lat: fix.lat, lng: fix.lng });
    }
  };

  const handleResetOffset = () => {
    const fix = resetStagingMockOffset();
    if (fix !== null) {
      onLocationChanged?.({ lat: fix.lat, lng: fix.lng });
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng chọn tọa độ GPS thử nghiệm"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.scrim, { backgroundColor: layers.scrim }]}
        />

        <View
          style={[
            styles.sheet,
            ELEVATION.sheet,
            {
              backgroundColor: colors.background,
              borderColor: layers.hairline,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: layers.hairline }]} />

          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                CHẾ ĐỘ THỬ NGHIỆM (STAGING)
              </Text>
              <Text style={[typography.heading, { color: colors.textPrimary }]}>
                Giả lập tọa độ GPS thực địa
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Đóng"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Text style={[typography.label, { color: colors.textMuted }]}>Đóng</Text>
            </Pressable>
          </View>

          {mock.enabled && activeFix !== null ? (
            <View
              style={[
                styles.nudgeCard,
                { backgroundColor: colors.surface, borderColor: layers.amberBorder },
              ]}
            >
              <View style={styles.nudgeTop}>
                <Text numberOfLines={1} style={[typography.label, { color: colors.primaryAccessible }]}>
                  Đang giả lập: {mock.label}
                </Text>
                <Text style={[typography.caption, styles.tabularNums, { color: colors.textMuted }]}>
                  {activeFix.lat.toFixed(5)}, {activeFix.lng.toFixed(5)} · Dịch {mock.offsetMeters >= 0 ? "+" : ""}
                  {mock.offsetMeters}m
                </Text>
              </View>

              <View style={styles.nudgeActions}>
                <TactilePressable
                  accessibilityLabel="Dịch ra xa 120 mét"
                  accessibilityRole="button"
                  onPress={() => handleNudge(120)}
                  style={[
                    styles.nudgeBtn,
                    { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                    +120m (Ra ngoài)
                  </Text>
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel="Dịch lại gần 120 mét"
                  accessibilityRole="button"
                  onPress={() => handleNudge(-120)}
                  style={[
                    styles.nudgeBtn,
                    { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.secondaryField }]}>
                    -120m (Vào gần)
                  </Text>
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel="Đưa về tâm điểm ban đầu"
                  accessibilityRole="button"
                  onPress={handleResetOffset}
                  style={[
                    styles.nudgeBtn,
                    { backgroundColor: colors.background, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>Về tâm</Text>
                </TactilePressable>
              </View>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            <TactilePressable
              accessibilityLabel="Dùng GPS thật của máy"
              accessibilityRole="button"
              accessibilityState={{ selected: !mock.enabled }}
              onPress={handleUseRealGps}
              style={[
                styles.presetRow,
                {
                  backgroundColor: !mock.enabled ? layers.jadeTint : colors.surface,
                  borderColor: !mock.enabled ? colors.secondaryField : layers.hairline,
                },
              ]}
            >
              <View style={styles.presetCopy}>
                <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                  GPS thật của máy
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  Tắt giả lập, đọc tọa độ trực tiếp từ cảm biến định vị của thiết bị
                </Text>
              </View>
              {!mock.enabled ? (
                <Text style={[typography.label, { color: colors.secondaryField }]}>Đang bật</Text>
              ) : null}
            </TactilePressable>

            {STAGING_MOCK_GPS_PRESETS.map((preset) => {
              const selected = mock.enabled && mock.activePresetId === preset.id;
              return (
                <TactilePressable
                  accessibilityLabel={preset.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={preset.id}
                  onPress={() => handleSelectPreset(preset)}
                  style={[
                    styles.presetRow,
                    {
                      backgroundColor: selected ? layers.amberTint : colors.surface,
                      borderColor: selected ? colors.primaryAccessible : layers.hairline,
                    },
                  ]}
                >
                  <View style={styles.presetCopy}>
                    <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                      {preset.label}
                    </Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {preset.subtitle}
                    </Text>
                  </View>
                  {selected ? (
                    <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                      Đang chọn
                    </Text>
                  ) : null}
                </TactilePressable>
              );
            })}
          </ScrollView>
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
  },
  sheet: {
    maxHeight: "82%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    borderTopWidth: HAIRLINE_WIDTH,
    borderLeftWidth: HAIRLINE_WIDTH,
    borderRightWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: RADII.full,
    alignSelf: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  nudgeCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  nudgeTop: {
    gap: 2,
  },
  nudgeActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  nudgeBtn: {
    minHeight: 36,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    gap: 8,
    paddingBottom: 12,
  },
  presetRow: {
    minHeight: 56,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  presetCopy: {
    flex: 1,
    gap: 2,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
