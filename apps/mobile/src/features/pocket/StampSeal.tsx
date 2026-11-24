import type { UnlockMethod } from "@nghe-ke/shared";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";

export interface StampSealProps {
  readonly unlockMethod: UnlockMethod | null | undefined;
  readonly stampLabel?: string | null;
  readonly compact?: boolean;
}

/**
 * Chỉ hai phương thức mở khóa thực địa mới được đóng dấu mộc triện đỏ (docs/15 S3-05, S3-06).
 * Mở khóa từ xa bằng Đốm Lửa không đóng dấu thực địa.
 */
export function isFieldUnlockMethod(method: UnlockMethod | null | undefined): boolean {
  return method === "GPS_DIRECT" || method === "WALK_BY_POCKET";
}

/**
 * Con dấu mộc đỏ kiểu triện xưa nghiêng -8deg cho truyện mở khóa thực địa (docs/07 mục 4, docs/15 S3-05).
 */
export function StampSeal({ unlockMethod, stampLabel, compact = false }: StampSealProps) {
  const { colors, isDark } = useTheme();

  if (!isFieldUnlockMethod(unlockMethod)) {
    return null;
  }

  const sealColor = isDark ? colors.alertMystery : THEME_TOKENS.day.alertMystery;
  const sealBg = isDark ? "rgba(239, 68, 68, 0.1)" : "rgba(153, 27, 27, 0.06)";
  const captionText =
    stampLabel && stampLabel.trim().length > 0 ? stampLabel.trim() : "Thực địa chứng kiến";

  return (
    <View
      accessibilityLabel={`Con dấu thực địa: ${captionText}`}
      accessibilityRole="image"
      style={[
        styles.outerSeal,
        compact ? styles.outerCompact : styles.outerRegular,
        {
          borderColor: sealColor,
          backgroundColor: sealBg,
        },
      ]}
    >
      <View
        style={[
          styles.innerSeal,
          compact ? styles.innerCompact : styles.innerRegular,
          { borderColor: sealColor },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            compact ? styles.titleCompact : styles.titleRegular,
            {
              color: sealColor,
              fontFamily: THEME_TOKENS.fonts.serifBold,
            },
          ]}
        >
          THỰC ĐỊA
        </Text>
        {!compact ? (
          <Text
            numberOfLines={2}
            style={[
              styles.subtitle,
              {
                color: sealColor,
                fontFamily: THEME_TOKENS.fonts.sansSemiBold,
              },
            ]}
          >
            {captionText}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerSeal: {
    borderWidth: 1.5,
    borderRadius: 6,
    alignSelf: "flex-start",
    transform: [{ rotate: "-8deg" }],
  },
  outerRegular: {
    padding: 3,
    maxWidth: 210,
  },
  outerCompact: {
    padding: 2,
  },
  innerSeal: {
    borderWidth: 1,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  innerRegular: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 2,
  },
  innerCompact: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  titleRegular: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.2,
    textAlign: "center",
  },
  titleCompact: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 1,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 10,
    lineHeight: 14,
    textAlign: "center",
  },
});
