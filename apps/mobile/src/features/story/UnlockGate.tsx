import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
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
 * Cổng mở khóa chuẩn Phase 1A (docs/07 mục 3.2, docs/15 S2-04):
 * Chỉ cung cấp đúng hai lựa chọn công bằng:
 * 1) Đến tận nơi mở khóa miễn phí (kèm nút Chỉ đường dùng tọa độ hiển thị).
 * 2) Mở khóa từ xa bằng Đốm Lửa tích lũy từ nhiệm vụ hằng ngày.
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

  const primaryButtonTextColor = themeSpec.isDark ? themeSpec.background : "#FFFFFF";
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
      void onUnlockGps();
      return;
    }
    setNoticeMessage(
      "Tính năng xác nhận vị trí thực địa sẽ kích hoạt ngay ở bước mở khóa GPS tiếp theo.",
    );
  };

  const handleDomLuaUnlock = () => {
    setNoticeMessage(null);
    if (onUnlockDomLua !== undefined) {
      void onUnlockDomLua();
      return;
    }
    setNoticeMessage(
      `Mở khóa từ xa bằng ${effectiveDomLuaPrice} Đốm Lửa sẽ kích hoạt khi nối Ví Đốm Lửa.`,
    );
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: themeSpec.surface,
          borderColor: themeSpec.border,
        },
      ]}
    >
      <Text style={[TYPOGRAPHY.subheading, { color: themeSpec.textPrimary }]}>
        Mở khóa phần tiếp theo của câu chuyện
      </Text>

      <Text style={[TYPOGRAPHY.body, { color: themeSpec.textMuted }]}>
        Bạn đang xem 20% đoạn mở đầu. Chọn một trong hai cách sau để đọc trọn vẹn câu chuyện:
      </Text>

      {distanceSummary !== null ? (
        <View
          style={[
            styles.distanceBanner,
            {
              borderColor: distanceSummary.isWithinUnlockRadius
                ? themeSpec.secondaryField
                : themeSpec.border,
              backgroundColor: themeSpec.background,
            },
          ]}
        >
          <Text
            style={[
              TYPOGRAPHY.label,
              {
                color: distanceSummary.isWithinUnlockRadius
                  ? themeSpec.secondaryField
                  : themeSpec.textPrimary,
              },
            ]}
          >
            📍 {distanceSummary.label}
          </Text>
        </View>
      ) : null}

      {/* Lựa chọn 1: Đến tận nơi miễn phí + Chỉ đường */}
      <View
        style={[
          styles.optionCard,
          {
            backgroundColor: themeSpec.background,
            borderColor: distanceSummary?.isWithinUnlockRadius
              ? themeSpec.secondaryField
              : themeSpec.border,
          },
        ]}
      >
        <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.secondaryField }]}>
          🧭 {gpsOption.title}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
          {gpsOption.description}
        </Text>

        <View style={styles.optionActions}>
          <Pressable
            accessibilityLabel={gpsOption.ctaLabel}
            accessibilityRole="button"
            accessibilityState={{ disabled: isBusy }}
            disabled={isBusy}
            onPress={handleGpsUnlock}
            style={[
              styles.primaryButton,
              styles.flexButton,
              {
                backgroundColor: themeSpec.secondaryField,
                opacity: isBusy ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.button, { color: "#FFFFFF" }]}>{gpsOption.ctaLabel}</Text>
          </Pressable>

          <Pressable
            accessibilityLabel={`Chỉ đường tới ${placeLabel}`}
            accessibilityRole="button"
            onPress={handleOpenDirections}
            style={[
              styles.secondaryButton,
              {
                borderColor: themeSpec.border,
                backgroundColor: themeSpec.surface,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: themeSpec.textPrimary }]}>Chỉ đường</Text>
          </Pressable>
        </View>
      </View>

      {/* Lựa chọn 2: Mở khóa từ xa bằng Đốm Lửa */}
      <View
        style={[
          styles.optionCard,
          {
            backgroundColor: themeSpec.background,
            borderColor: themeSpec.border,
          },
        ]}
      >
        <Text style={[TYPOGRAPHY.bodySemiBold, { color: themeSpec.accent }]}>
          🔥 {domLuaOption.title}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: themeSpec.textMuted }]}>
          {domLuaOption.description}
        </Text>

        {userDomLuaBalance !== null ? (
          <Text
            style={[
              TYPOGRAPHY.caption,
              {
                color: hasEnoughDomLua ? themeSpec.textMuted : themeSpec.alertMystery,
              },
            ]}
          >
            Số dư hiện có: {userDomLuaBalance} Đốm Lửa
            {hasEnoughDomLua ? "" : " · Làm nhiệm vụ hằng ngày để nhận thêm miễn phí"}
          </Text>
        ) : null}

        <Pressable
          accessibilityLabel={domLuaOption.ctaLabel}
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy }}
          disabled={isBusy}
          onPress={handleDomLuaUnlock}
          style={[
            styles.primaryButton,
            {
              backgroundColor: themeSpec.accent,
              opacity: isBusy ? 0.6 : 1,
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.button, { color: primaryButtonTextColor }]}>
            {domLuaOption.ctaLabel}
          </Text>
        </Pressable>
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
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  distanceBanner: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optionCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  optionActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  flexButton: {
    flex: 1,
    minWidth: 160,
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  secondaryButton: {
    minHeight: 46,
    minWidth: 96,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
