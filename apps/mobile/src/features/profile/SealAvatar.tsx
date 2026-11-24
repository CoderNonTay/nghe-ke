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
export function extractVietnameseInitials(displayName: string): string {
  const normalized = displayName.normalize("NFC").trim();
  if (normalized.length === 0) return "NK";

  const words = normalized.split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) return "NK";

  if (words.length === 1) {
    const chars = Array.from(words[0] ?? "");
    return (chars[0] ?? "N").toLocaleUpperCase("vi-VN");
  }

  const firstChars = Array.from(words[0] ?? "");
  const lastChars = Array.from(words[words.length - 1] ?? "");
  const firstInitial = firstChars[0] ?? "";
  const lastInitial = lastChars[0] ?? "";
  const combined = `${firstInitial}${lastInitial}`.toLocaleUpperCase("vi-VN");
  return combined.length > 0 ? combined : "NK";
}

/**
 * Ảnh đại diện kiểu con dấu triện đỏ son / giấy dó sinh tại chỗ từ chữ cái đầu (docs/15 S1-06).
 * Cặp màu Đỏ Sơn Mài (#991B1B) & Giấy Dó (#F7F3E8) đạt tương phản 7,5:1 ở cả hai chế độ sáng và tối.
 */
export function SealAvatar({
  displayName,
  size = 64,
  variant = "crimson",
  accessibilityLabel,
}: SealAvatarProps) {
  const initials = extractVietnameseInitials(displayName);
  const crimson = THEME_TOKENS.day.alertMystery; // #991B1B — Đỏ Sơn Mài
  const paper = THEME_TOKENS.day.background; // #F7F3E8 — Giấy Dó

  const backgroundColor = variant === "crimson" ? crimson : paper;
  const inkColor = variant === "crimson" ? paper : crimson;
  const outerRadius = Math.round(size * 0.22);
  const innerInset = Math.max(3, Math.round(size * 0.08));
  const innerRadius = Math.max(4, outerRadius - innerInset);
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
          backgroundColor,
          borderColor: crimson,
          padding: innerInset,
        },
      ]}
    >
      <View
        style={[
          styles.innerFrame,
          {
            borderRadius: innerRadius,
            borderColor: inkColor,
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
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  innerFrame: {
    flex: 1,
    width: "100%",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    letterSpacing: 1,
    textAlign: "center",
  },
});
