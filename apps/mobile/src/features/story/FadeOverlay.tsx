import { StyleSheet, View } from "react-native";

export interface FadeOverlayProps {
  /** Màu nền đích của bề mặt chứa đoạn đọc thử (khớp nền Giấy Dó / Sáng / Đêm Khuya). */
  readonly backgroundColor: string;
  /** Chiều cao vùng sương mờ 8 tầng phủ cuối đoạn đọc thử 20%. */
  readonly height?: number;
}

const FADE_STOP_OPACITIES = [0.04, 0.12, 0.24, 0.4, 0.58, 0.76, 0.91, 1] as const;

/**
 * Lớp sương mờ 8 tầng chuyển sắc phủ cuối đoạn đọc thử 20% trước nghi lễ Khai Ấn (SPEC §5.3).
 * Tuyệt đối không gắn 80% nội dung chưa mở khóa vào cây render.
 */
export function FadeOverlay({ backgroundColor, height = 108 }: FadeOverlayProps) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.container, { height }]}
    >
      {FADE_STOP_OPACITIES.map((opacity) => (
        <View
          key={String(opacity)}
          style={[styles.band, { backgroundColor, opacity }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "column",
  },
  band: {
    flex: 1,
  },
});
