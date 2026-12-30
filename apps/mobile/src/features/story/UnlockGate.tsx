import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useState } from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { BreathingPulseDot } from "../../components/BreathingPulseDot";
import { DoPaperGrainOverlay } from "../../components/DoPaperGrainOverlay";
import { TactilePressable } from "../../components/TactilePressable";
import { WaxSealHoldButton } from "../../components/WaxSealHoldButton";
import { HAIRLINE_WIDTH, RADII } from "../../theme/design-system";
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
 * Cổng Khai Ấn phẳng chuẩn Dư Địa Chí (Phase 1A):
 * - Đường kẻ ngang mảnh + tiêu đề gọn + 2 hàng phẳng (không thẻ lồng thẻ).
 *   1) Đến tận nơi mở miễn phí (GPS + liên kết "Mở chỉ đường" theo tọa độ công khai).
 *   2) Mở bằng Đốm Lửa tích lũy.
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
    setNoticeMessage("Tính năng xác nhận vị trí thực địa sẽ kích hoạt sau.");
    return undefined;
  };

  const handleDomLuaUnlock = () => {
    setNoticeMessage(null);
    if (onUnlockDomLua !== undefined) {
      return onUnlockDomLua();
    }
    setNoticeMessage(
      `Mở bằng ${effectiveDomLuaPrice} Đốm Lửa sẽ kích hoạt khi nối Ví Đốm Lửa.`,
    );
    return undefined;
  };

  return (
    <View style={[styles.wrapper, { borderTopColor: themeSpec.border }]}>
      <DoPaperGrainOverlay isDark={themeSpec.isDark} />
      <View style={styles.headerBlock}>
        <View style={styles.sealCrestRow}>
          <View style={styles.waxBadge}>
            <Text style={[TYPOGRAPHY.caption, styles.waxBadgeText]}>NGHE KỂ</Text>
          </View>
          <Text style={[TYPOGRAPHY.subheading, styles.flexText, { color: themeSpec.textPrimary }]}>
            Đọc tiếp câu chuyện
          </Text>
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
          Bạn đang đọc 20% mở đầu. Chọn một trong hai cách để mở trọn vẹn:
        </Text>
      </View>

      {distanceSummary !== null ? (
        <View style={styles.distanceRow}>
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
                color: isWithinRadius ? themeSpec.secondaryField : themeSpec.textMuted,
              },
            ]}
          >
            {distanceSummary.label}
          </Text>
        </View>
      ) : null}

      {/* Hàng 1: Mở miễn phí thực địa GPS */}
      <View style={[styles.optionRow, { borderTopColor: themeSpec.border }]}>
        <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.secondaryField }]}>
          {gpsOption.title}
        </Text>

        <WaxSealHoldButton
          doneLabel="Đã xác nhận thực địa"
          holdingLabel="Đang đối chiếu vị trí..."
          isBusy={isBusy}
          label={gpsOption.ctaLabel}
          onCommit={handleGpsUnlock}
          sublabel={gpsOption.description}
          themeSpec={themeSpec}
          tone={isWithinRadius ? "jade" : "crimson"}
        />

        <TactilePressable
          accessibilityLabel={`Mở chỉ đường tới ${placeLabel}`}
          accessibilityRole="button"
          onPress={handleOpenDirections}
          style={styles.directionsLink}
        >
          <Text style={[TYPOGRAPHY.label, { color: themeSpec.secondaryField }]}>
            Mở chỉ đường
          </Text>
        </TactilePressable>
      </View>

      {/* Hàng 2: Mở từ xa bằng Đốm Lửa */}
      <View style={[styles.optionRow, { borderTopColor: themeSpec.border }]}>
        <View style={styles.optionTitleLine}>
          <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.accent }]}>
            {domLuaOption.title}
          </Text>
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
              Số dư: {userDomLuaBalance} Đốm Lửa
              {hasEnoughDomLua ? "" : " · Cần thêm"}
            </Text>
          ) : null}
        </View>

        <WaxSealHoldButton
          doneLabel="Đã mở câu chuyện"
          holdingLabel="Đang dùng Đốm Lửa..."
          isBusy={isBusy}
          label={domLuaOption.ctaLabel}
          onCommit={handleDomLuaUnlock}
          sublabel={domLuaOption.description}
          themeSpec={themeSpec}
          tone="amber"
        />
      </View>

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
    position: "relative",
    overflow: "hidden",
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 20,
    gap: 14,
  },
  headerBlock: {
    gap: 4,
  },
  sealCrestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  waxBadge: {
    backgroundColor: "#9E3B28",
    borderRadius: RADII.badge,
    borderCurve: "continuous",
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  waxBadgeText: {
    color: "#FDFBF7",
    letterSpacing: 0.6,
    fontSize: 10,
  },
  distanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  optionRow: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 14,
    gap: 8,
  },
  optionTitleLine: {
    gap: 2,
  },
  flexText: {
    flex: 1,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  directionsLink: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
});
