import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useState } from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { BreathingPulseDot } from "../../components/BreathingPulseDot";
import { PerspectiveCard3D } from "../../components/PerspectiveCard3D";
import { TactilePressable } from "../../components/TactilePressable";
import { WaxSealHoldButton } from "../../components/WaxSealHoldButton";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  buildExternalMapsUrl,
  computeDistanceToStory,
  getPhase1AUnlockOptions,
  READER_THEMES,
  type ReaderThemeSpec,
  type UserCoordinates,
} from "./useReaderPrefs";

export interface UnlockGateProps {
  /** Tọa độ HIỂN THỊ công khai của câu chuyện (không bao giờ dùng tọa độ gốc). */
  readonly displayLat: number;
  readonly displayLng: number;
  readonly placeLabel: string;
  readonly unlockRadiusM: number;
  /** Giá mở khóa bằng Đốm Lửa (mặc định lấy từ `BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA`). */
  readonly domLuaPrice?: number | null;
  /** Số dư Đốm Lửa hiện tại của người dùng nếu đã đăng nhập. */
  readonly userDomLuaBalance?: number | null;
  /** Vị trí thiết bị hiện tại (tùy chọn) để tính khoảng cách hoàn toàn trên máy. */
  readonly userLocation?: UserCoordinates | null;
  readonly themeSpec?: ReaderThemeSpec;
  readonly isBusy?: boolean;
  /** Hành động mở khóa thực địa GPS miễn phí (nối hoàn chỉnh ở S3-02). */
  readonly onUnlockGps?: () => void | Promise<void>;
  /** Hành động mở khóa từ xa bằng Đốm Lửa (nối hoàn chỉnh ở S3-03). */
  readonly onUnlockDomLua?: () => void | Promise<void>;
  /** Ghi đè hành động mở ứng dụng bản đồ ngoài (phục vụ kiểm thử hoặc tùy biến). */
  readonly onOpenDirections?: (url: string) => void;
}

/**
 * Cổng Khai Ấn chuẩn Phase 1A (docs/07 mục 3.2, SPEC §5.3):
 * - Bề mặt lì 2 lớp gọn gàng, kết hợp `WaxSealHoldButton` cho cả 2 lựa chọn:
 *   1) Đến tận nơi mở khóa miễn phí (0đ GPS, kèm nút "Mở chỉ đường" theo tọa độ công khai).
 *   2) Mở khóa từ xa bằng Đốm Lửa tích lũy.
 */
export function UnlockGate({
  displayLat,
  displayLng,
  placeLabel,
  unlockRadiusM,
  domLuaPrice,
  userDomLuaBalance = null,
  userLocation = null,
  themeSpec = READER_THEMES.giay_do,
  isBusy = false,
  onUnlockGps,
  onUnlockDomLua,
  onOpenDirections,
}: UnlockGateProps) {
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const effectiveDomLuaPrice = domLuaPrice ?? BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA;
  const distanceSummary = computeDistanceToStory(
    userLocation,
    { lat: displayLat, lng: displayLng },
    unlockRadiusM,
  );
  const [gpsOption, domLuaOption] = getPhase1AUnlockOptions({
    domLuaPrice: effectiveDomLuaPrice,
    unlockRadiusM,
    isWithinUnlockRadius: distanceSummary?.isWithinUnlockRadius,
  });

  const isWithinRadius = distanceSummary?.isWithinUnlockRadius === true;
  const layers = themeSpec.isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const hasEnoughDomLua =
    userDomLuaBalance === null || userDomLuaBalance >= effectiveDomLuaPrice;

  const handleOpenDirections = () => {
    const platform =
      Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";
    const mapsUrl = buildExternalMapsUrl(displayLat, displayLng, placeLabel, platform);
    if (onOpenDirections !== undefined) {
      onOpenDirections(mapsUrl);
      return;
    }
    void Linking.openURL(mapsUrl).catch(() => {
      setNoticeMessage("Không mở được ứng dụng bản đồ ngoài trên thiết bị này.");
    });
  };

  const handleGpsUnlock = () => {
    setNoticeMessage(null);
    if (onUnlockGps !== undefined) {
      return onUnlockGps();
    }
    setNoticeMessage(
      "Tính năng xác nhận vị trí thực địa sẽ kích hoạt ngay ở bước mở khóa GPS tiếp theo.",
    );
    return undefined;
  };

  const handleDomLuaUnlock = () => {
    setNoticeMessage(null);
    if (onUnlockDomLua !== undefined) {
      return onUnlockDomLua();
    }
    setNoticeMessage(
      `Mở khóa từ xa bằng ${effectiveDomLuaPrice} Đốm Lửa sẽ kích hoạt khi nối Ví Đốm Lửa.`,
    );
    return undefined;
  };

  return (
    <View
      style={[
        styles.wrapper,
        ELEVATION.card,
        {
          backgroundColor: themeSpec.surface,
          borderColor: layers.hairline,
        },
      ]}
    >
      <View style={styles.headerBlock}>
        <Text style={[TYPOGRAPHY.caption, styles.eyebrow, { color: themeSpec.alertMystery }]}>
          NGHI LỄ KHAI ẤN · MỞ PHẦN TIẾP THEO
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: themeSpec.textMuted }]}>
          Bạn đang đọc 20% đoạn mở đầu. Giữ ấn triện để mở trọn vẹn câu chuyện bằng một trong hai cách:
        </Text>
      </View>

      {distanceSummary !== null ? (
        <View
          style={[
            styles.distanceBanner,
            {
              borderColor: isWithinRadius ? layers.jadeBorder : layers.hairline,
              backgroundColor: isWithinRadius ? layers.jadeTint : themeSpec.background,
            },
          ]}
        >
          <BreathingPulseDot
            active={isWithinRadius}
            color={isWithinRadius ? themeSpec.secondaryField : themeSpec.accent}
            size={7}
          />
          <Text
            style={[
              TYPOGRAPHY.label,
              styles.flexText,
              {
                color: isWithinRadius ? themeSpec.secondaryField : themeSpec.textPrimary,
              },
            ]}
          >
            {distanceSummary.label}
          </Text>
        </View>
      ) : null}

      {/* Lựa chọn 1: Đến tận nơi miễn phí (0đ GPS) + Mở chỉ đường */}
      <PerspectiveCard3D
        contentStyle={styles.optionCardInner}
        maxTiltDeg={3}
        style={[
          styles.optionCard,
          {
            backgroundColor: isWithinRadius ? layers.jadeTint : themeSpec.background,
            borderColor: isWithinRadius ? themeSpec.secondaryField : layers.jadeBorder,
          },
        ]}
        styleMode={themeSpec.isDark ? "night" : "day"}
      >
        <View style={styles.optionHeaderRow}>
          <View style={[styles.indicatorDot, { backgroundColor: themeSpec.secondaryField }]} />
          <Text style={[TYPOGRAPHY.bodySemiBold, styles.flexText, { color: themeSpec.secondaryField }]}>
            {gpsOption.title}
          </Text>
          <View
            style={[
              styles.optionBadge,
              { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: themeSpec.secondaryField }]}>
              Mở miễn phí 0đ
            </Text>
          </View>
        </View>

        <WaxSealHoldButton
          doneLabel="Đã xác nhận thực địa"
          holdingLabel="Đang đối chiếu bước chân..."
          isBusy={isBusy}
          label={isWithinRadius ? "Giữ triện mở miễn phí 0đ" : gpsOption.ctaLabel}
          onCommit={handleGpsUnlock}
          sublabel={gpsOption.description}
          themeSpec={themeSpec}
          tone={isWithinRadius ? "jade" : "crimson"}
        />

        <TactilePressable
          accessibilityLabel={`Mở chỉ đường tới ${placeLabel}`}
          accessibilityRole="button"
          onPress={handleOpenDirections}
          style={[
            styles.directionsButton,
            {
              borderColor: layers.jadeBorder,
              backgroundColor: themeSpec.surface,
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.label, { color: themeSpec.secondaryField }]}>
            Mở chỉ đường tới vùng truyện
          </Text>
        </TactilePressable>
      </PerspectiveCard3D>

      {/* Lựa chọn 2: Mở khóa từ xa bằng Đốm Lửa */}
      <PerspectiveCard3D
        contentStyle={styles.optionCardInner}
        maxTiltDeg={3}
        style={[
          styles.optionCard,
          {
            backgroundColor: themeSpec.background,
            borderColor: layers.amberBorder,
          },
        ]}
        styleMode={themeSpec.isDark ? "night" : "day"}
      >
        <View style={styles.optionHeaderRow}>
          <View style={[styles.indicatorDot, { backgroundColor: themeSpec.accent }]} />
          <Text style={[TYPOGRAPHY.bodySemiBold, styles.flexText, { color: themeSpec.accent }]}>
            {domLuaOption.title}
          </Text>
          <View
            style={[
              styles.optionBadge,
              { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: themeSpec.accent }]}>
              Dùng {effectiveDomLuaPrice} Đốm Lửa
            </Text>
          </View>
        </View>

        {userDomLuaBalance !== null ? (
          <Text
            style={[
              TYPOGRAPHY.caption,
              styles.tabularText,
              {
                color: hasEnoughDomLua ? themeSpec.textMuted : themeSpec.alertMystery,
              },
            ]}
          >
            Số dư hiện có: {userDomLuaBalance} Đốm Lửa
            {hasEnoughDomLua ? "" : " · Làm nhiệm vụ hằng ngày để nhận thêm miễn phí"}
          </Text>
        ) : null}

        <WaxSealHoldButton
          doneLabel="Đã khai ấn ký ức"
          holdingLabel="Đang thắp Đốm Lửa..."
          isBusy={isBusy}
          label={`Giữ triện mở bằng ${effectiveDomLuaPrice} Đốm Lửa`}
          onCommit={handleDomLuaUnlock}
          sublabel={domLuaOption.description}
          themeSpec={themeSpec}
          tone="amber"
        />
      </PerspectiveCard3D>

      {noticeMessage !== null ? (
        <Text
          accessibilityRole="alert"
          style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}
        >
          {noticeMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 18,
    gap: 12,
  },
  headerBlock: {
    gap: 4,
  },
  eyebrow: {
    letterSpacing: 0.4,
  },
  distanceBanner: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  optionCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  optionCardInner: {
    padding: 14,
    gap: 10,
  },
  optionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  optionBadge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  indicatorDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.full,
  },
  flexText: {
    flex: 1,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  directionsButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
