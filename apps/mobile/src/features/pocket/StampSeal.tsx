import type { UnlockMethod } from "@nghe-ke/shared";
import { StyleSheet, Text, View } from "react-native";
import { RADII, SURFACE_LAYERS } from "../../theme/design-system";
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
 * Con dấu mộc typographic kết hợp Son Ta (ấn triện) & Chàm (tín hiệu thực địa 0đ GPS)
 * cho truyện mở khóa thực địa (`docs/07` mục 1.1 & 4).
 */
export function StampSeal({ unlockMethod, stampLabel, compact = false }: StampSealProps) {
  const { colors, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];

  if (!isFieldUnlockMethod(unlockMethod)) {
    return null;
  }

  const sonTaColor = isDark ? "#E69486" : "#9A2D22";
  const sonTaBorder = isDark ? "#A83429" : "#9A2D22";
  const chamColor = colors.secondaryField;
  const captionText =
    stampLabel && stampLabel.trim().length > 0 ? stampLabel.trim() : "Thực địa chứng kiến";

  return (
    <View
      accessibilityLabel={`Con dấu thực địa: ${captionText}`}
      accessibilityRole="image"
      style={[
        styles.seal,
        compact ? styles.sealCompact : styles.sealRegular,
        {
          borderColor: sonTaBorder,
          backgroundColor: layers.crimsonTint,
        },
      ]}
    >
      <View style={styles.sealHeaderRow}>
        <View style={[styles.chamDot, { backgroundColor: chamColor }]} />
        <Text
          numberOfLines={1}
          style={[
            compact ? styles.titleCompact : styles.titleRegular,
            {
              color: chamColor,
              fontFamily: THEME_TOKENS.fonts.sansSemiBold,
            },
          ]}
        >
          0đ GPS
        </Text>
        <Text
          numberOfLines={1}
          style={[
            compact ? styles.titleCompact : styles.titleRegular,
            {
              color: sonTaColor,
              fontFamily: THEME_TOKENS.fonts.serifBold,
            },
          ]}
        >
          · THỰC ĐỊA
        </Text>
      </View>
      {!compact ? (
        <Text
          numberOfLines={2}
          style={[
            styles.subtitle,
            {
              color: sonTaColor,
              fontFamily: THEME_TOKENS.fonts.sansSemiBold,
            },
          ]}
        >
          {captionText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seal: {
    borderWidth: 1,
    borderRadius: RADII.xs,
    borderCurve: "continuous",
    alignSelf: "flex-start",
    alignItems: "center",
    justifyContent: "center",
  },
  sealHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  chamDot: {
    width: 6,
    height: 6,
    borderRadius: RADII.full,
  },
  sealRegular: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
    maxWidth: 240,
  },
  sealCompact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  titleRegular: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.6,
    textAlign: "center",
  },
  titleCompact: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.5,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
});
