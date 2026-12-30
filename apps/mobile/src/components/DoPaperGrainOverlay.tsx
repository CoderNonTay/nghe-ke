import { StyleSheet, View } from "react-native";
import { Circle, Defs, Path, Pattern, Rect, Svg } from "react-native-svg";
import { PAPER_GRAIN_OPACITY } from "../theme/design-system";

export interface DoPaperGrainOverlayProps {
  readonly isDark?: boolean;
  readonly opacity?: number;
}

/**
 * Vân hạt Giấy Dó tĩnh siêu mịn (`opacity: 0.03`, `pointerEvents="none"`),
 * không animation để giữ bề mặt đọc & tấm niêm phong 20% ấm tự nhiên.
 */
export function DoPaperGrainOverlay({
  isDark = false,
  opacity = PAPER_GRAIN_OPACITY,
}: DoPaperGrainOverlayProps) {
  const fiberColor = isDark ? "#EFE7DA" : "#1E1915";

  return (
    <View pointerEvents="none" style={[styles.overlay, { opacity }]}>
      <Svg height="100%" width="100%">
        <Defs>
          <Pattern height={28} id="nk-do-paper-grain" patternUnits="userSpaceOnUse" width={28}>
            <Circle cx={4} cy={6} fill={fiberColor} r={0.9} />
            <Circle cx={17} cy={12} fill={fiberColor} r={0.75} />
            <Circle cx={24} cy={22} fill={fiberColor} r={0.85} />
            <Circle cx={9} cy={23} fill={fiberColor} r={0.65} />
            <Path
              d="M12 4 Q14 5.5 16 4.5 M3 16 Q5 17 7 15.5 M19 18 Q21 19.5 23 18"
              fill="none"
              stroke={fiberColor}
              strokeWidth={0.6}
            />
          </Pattern>
        </Defs>
        <Rect fill="url(#nk-do-paper-grain)" height="100%" width="100%" x={0} y={0} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
