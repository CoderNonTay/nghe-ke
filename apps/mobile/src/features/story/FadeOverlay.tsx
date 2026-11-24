import { StyleSheet, View } from "react-native";

export interface FadeOverlayProps {
  /** Màu nền đích của bề mặt chứa đoạn đọc thử (khớp nền Giấy Dó / Sáng / Đêm Khuya). */
  readonly backgroundColor: string;
  /** Chiều cao vùng mờ dần (mặc định phủ 3 dòng cuối của đoạn đọc thử 20%). */
  readonly height?: number;
}

const FADE_STOP_OPACITIES = [0.06, 0.2, 0.42, 0.66, 0.88, 1] as const;

/**
 * Lớp sương mờ chuyển sắc phủ 3 dòng cuối đoạn đọc thử 20% trước khung mở khóa (docs/07 mục 3.3, docs/15 S2-04).
 * Không cần thêm gói gradient ngoài; tương thích hoàn toàn React Native 0.88.1.
 */
export function FadeOverlay({ backgroundColor, height = 96 }: FadeOverlayProps) {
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
