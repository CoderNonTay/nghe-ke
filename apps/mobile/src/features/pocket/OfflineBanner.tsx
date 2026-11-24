import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";

export interface OfflineBannerProps {
  readonly isOffline: boolean;
  readonly isDataSaver?: boolean;
  readonly onRetrySync?: () => void;
}

/**
 * Thanh thông báo khi thiết bị mất mạng (hoặc đang tiết kiệm dữ liệu) trên màn hình Túi Ký Ức (docs/15 S3-05).
 */
export function OfflineBanner({
  isOffline,
  isDataSaver = false,
  onRetrySync,
}: OfflineBannerProps) {
  const { colors, typography } = useTheme();

  if (!isOffline && !isDataSaver) {
    return null;
  }

  const title = isOffline
    ? "Đang ở chế độ ngoại tuyến"
    : "Đang bật tiết kiệm dữ liệu di động";
  const body = isOffline
    ? "Bạn vẫn có thể đọc trọn vẹn những câu chuyện đã tải sẵn trong Túi Ký Ức. Truyện sẽ tự đồng bộ lại khi có mạng."
    : "Nghe Kể tạm dừng tự tải toàn văn để tiết kiệm dung lượng. Bạn vẫn có thể bấm tải lẻ từng câu chuyện.";

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colors.surface,
          borderColor: colors.primaryAccessible,
        },
      ]}
    >
      <View style={styles.textColumn}>
        <Text style={[typography.label, { color: colors.primaryAccessible }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors.textPrimary }]}>{body}</Text>
      </View>

      {isOffline && onRetrySync !== undefined ? (
        <Pressable
          accessibilityLabel="Thử đồng bộ lại Túi Ký Ức"
          accessibilityRole="button"
          onPress={onRetrySync}
          style={[
            styles.retryButton,
            {
              borderColor: colors.primaryAccessible,
              backgroundColor: colors.background,
            },
          ]}
        >
          <Text style={[typography.label, { color: colors.primaryAccessible }]}>Thử lại</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  textColumn: {
    flex: 1,
    gap: 4,
  },
  retryButton: {
    minHeight: 44,
    minWidth: 72,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
