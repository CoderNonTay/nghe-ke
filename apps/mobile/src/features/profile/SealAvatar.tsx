import { StyleSheet, Text, View } from "react-native";
import { THEME_TOKENS } from "../../theme/tokens";

export type SealAvatarVariant = "crimson" | "paper";

export interface SealAvatarProps {
  readonly displayName: string;
  readonly size?: number;
  readonly variant?: SealAvatarVariant;
  readonly accessibilityLabel?: string;
}

/**
 * Tách chữ cái đầu tiếng Việt cho con dấu đại diện (VD: "Minh Anh" → "MA", "Nguyễn Văn Đạt" → "NĐ").
 * Chuẩn hóa Unicode NFC và chuyển hoa theo bảng chữ cái tiếng Việt (`vi-VN`).
 */
function safeNormalizeNfc(value: string): string {
  try {
    return typeof value.normalize === "function" ? value.normalize("NFC") : value;
  } catch {
    return value;
  }
}

function safeUpperVi(value: string): string {
  try {
    return value.toLocaleUpperCase("vi-VN");
  } catch {
    return value.toUpperCase();
  }
}

export function extractVietnameseInitials(displayName: string): string {
  const normalized = safeNormalizeNfc(displayName ?? "").trim();
  if (normalized.length === 0) return "NK";

  const words = normalized.split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) return "NK";

  if (words.length === 1) {
    const chars = Array.from(words[0] ?? "");
    return safeUpperVi(chars[0] ?? "N");
  }

  const firstChars = Array.from(words[0] ?? "");
  const lastChars = Array.from(words[words.length - 1] ?? "");
  const firstInitial = firstChars[0] ?? "";
  const lastInitial = lastChars[0] ?? "";
  const combined = safeUpperVi(`${firstInitial}${lastInitial}`);
  return combined.length > 0 ? combined : "NK";
}

/**
 * Ảnh đại diện kiểu con dấu triện đỏ son / giấy dó đơn sắc gọn gàng.
 * Cặp màu Đỏ Sơn Mài (#991B1B) & Giấy Dó (#F7F3E8) đạt tương phản 7,5:1 ở cả hai chế độ sáng và tối.
 */
export function SealAvatar({
  displayName,
  size = 64,
  variant = "crimson",
  accessibilityLabel,
}: SealAvatarProps) {
  const initials = extractVietnameseInitials(displayName);
  const crimson = THEME_TOKENS.day.alertMystery;
  const paper = THEME_TOKENS.day.background;
  const brass = THEME_TOKENS.day.primaryAccent;

  const backgroundColor = variant === "crimson" ? crimson : paper;
  const inkColor = variant === "crimson" ? paper : crimson;
  const borderColor = variant === "crimson" ? brass : crimson;
  const outerRadius = Math.round(size * 0.22);
  const fontSize = Math.max(14, Math.round(size * 0.36));

  return (
    <View
      accessibilityLabel={accessibilityLabel ?? `Con dấu đại diện của ${displayName || "Nghe Kể"}`}
      accessibilityRole="image"
      style={[
        styles.outer,
        {
          width: size,
          height: size,
          borderRadius: outerRadius,
          borderCurve: "continuous",
          backgroundColor,
          borderColor,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.initials,
          {
            fontFamily: THEME_TOKENS.fonts.serifBold,
            fontSize,
            lineHeight: Math.round(fontSize * 1.25),
            color: inkColor,
          },
        ]}
      >
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    letterSpacing: 1,
    textAlign: "center",
  },
});
