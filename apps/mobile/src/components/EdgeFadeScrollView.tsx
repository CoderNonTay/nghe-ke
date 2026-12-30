import { type ReactNode, useCallback, useState } from "react";
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  type ScrollViewProps,
  StyleSheet,
  View,
} from "react-native";

const FADE_STOP_OPACITIES = [0.94, 0.72, 0.48, 0.24, 0.08] as const;

export interface EdgeFadeScrollViewProps extends ScrollViewProps {
  readonly fadeColor?: string;
  readonly fadeWidth?: number;
  readonly children: ReactNode;
}

/**
 * Thanh cuộn ngang làm mượt 2 mép tự động (TD-69):
 * - Tắt hoàn toàn dải mờ bên trái khi đang ở đầu (`scrollX <= 2`).
 * - Tắt hoàn toàn dải mờ bên phải khi chạm cuối (`scrollX + layoutWidth >= contentWidth - 2`) hoặc nội dung không tràn.
 */
export function EdgeFadeScrollView({
  fadeColor = "#F6F1E7",
  fadeWidth = 20,
  style,
  contentContainerStyle,
  onScroll,
  onLayout,
  onContentSizeChange,
  children,
  ...rest
}: EdgeFadeScrollViewProps) {
  const [scrollX, setScrollX] = useState(0);
  const [layoutWidth, setLayoutWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);

  const hasOverflow = contentWidth > layoutWidth + 2 && layoutWidth > 0;
  const showLeftFade = hasOverflow && scrollX > 2;
  const showRightFade = hasOverflow && scrollX + layoutWidth < contentWidth - 2;

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextX = event?.nativeEvent?.contentOffset?.x ?? 0;
      setScrollX(nextX);
      onScroll?.(event);
    },
    [onScroll],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event?.nativeEvent?.layout?.width ?? 0;
      if (nextWidth > 0) {
        setLayoutWidth(nextWidth);
      }
      onLayout?.(event);
    },
    [onLayout],
  );

  const handleContentSizeChange = useCallback(
    (w: number, h: number) => {
      if (w >= 0) {
        setContentWidth(w);
      }
      onContentSizeChange?.(w, h);
    },
    [onContentSizeChange],
  );

  const stepWidth = Math.max(2, fadeWidth / FADE_STOP_OPACITIES.length);

  return (
    <View style={[styles.root, style]}>
      <ScrollView
        {...rest}
        contentContainerStyle={contentContainerStyle}
        horizontal
        onContentSizeChange={handleContentSizeChange}
        onLayout={handleLayout}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
      >
        {children}
      </ScrollView>

      {showLeftFade ? (
        <View pointerEvents="none" style={[styles.fadeStrip, styles.leftEdge, { width: fadeWidth }]}>
          {FADE_STOP_OPACITIES.map((opacity) => (
            <View
              key={`left-${String(opacity)}`}
              style={{
                width: stepWidth,
                height: "100%",
                backgroundColor: fadeColor,
                opacity,
              }}
            />
          ))}
        </View>
      ) : null}

      {showRightFade ? (
        <View
          pointerEvents="none"
          style={[styles.fadeStrip, styles.rightEdge, { width: fadeWidth }]}
        >
          {[...FADE_STOP_OPACITIES].reverse().map((opacity) => (
            <View
              key={`right-${String(opacity)}`}
              style={{
                width: stepWidth,
                height: "100%",
                backgroundColor: fadeColor,
                opacity,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "relative",
  },
  fadeStrip: {
    position: "absolute",
    top: 0,
    bottom: 0,
    flexDirection: "row",
    zIndex: 4,
  },
  leftEdge: {
    left: 0,
  },
  rightEdge: {
    right: 0,
  },
});
