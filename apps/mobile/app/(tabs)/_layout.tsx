import { Tabs, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabGlyph } from "../../src/components/TabGlyph";
import { MobileAudioMiniDock } from "../../src/features/audio";
import { VI_STRINGS } from "../../src/i18n/vi";
import { HAIRLINE_WIDTH } from "../../src/theme/design-system";
import { useThemeSurfaces } from "../../src/theme/ThemeProvider";
import { THEME_TOKENS } from "../../src/theme/tokens";

/**
 * 5 tab phẳng thanh lịch đồng bộ Giấy Dó (#FDFBF7) / Đêm Phố Cổ (#1D1815) kèm bề mặt kính ấm.
 * MiniDock chỉ gắn trong nhóm `(tabs)`, không xuất hiện trong Trình Đọc (`/story/[id]`).
 */
export default function MainTabsLayout() {
  const { theme, surfaces } = useThemeSurfaces();
  const { colors } = theme;
  const router = useRouter();
  const insets = useSafeAreaInsets?.() ?? { bottom: 0 };
  const bottomInset = Math.max(0, insets?.bottom ?? 0);
  const tabBarHeight = 64 + bottomInset;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: "none",
          tabBarStyle: {
            backgroundColor: surfaces.surfaceGlass,
            borderTopColor: surfaces.specularTop,
            borderTopWidth: HAIRLINE_WIDTH,
            elevation: 0,
            shadowOpacity: 0,
            height: tabBarHeight,
            paddingTop: 6,
            paddingBottom: Math.max(8, bottomInset),
          },
          tabBarItemStyle: {
            minHeight: 48,
          },
          tabBarActiveTintColor: colors.primaryAccessible,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarLabelStyle: {
            fontFamily: THEME_TOKENS.fonts.sansSemiBold,
            fontSize: 11,
            letterSpacing: 0.1,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: VI_STRINGS.tabs.map,
            tabBarIcon: ({ color, focused }) => (
              <TabGlyph color={color} focused={focused} name="map" />
            ),
          }}
        />
        <Tabs.Screen
          name="feed"
          options={{
            title: VI_STRINGS.tabs.feed,
            tabBarIcon: ({ color, focused }) => (
              <TabGlyph color={color} focused={focused} name="feed" />
            ),
          }}
        />
        <Tabs.Screen
          name="compose"
          options={{
            title: VI_STRINGS.tabs.compose,
            tabBarIcon: ({ color, focused }) => (
              <TabGlyph
                accentBg={colors.primaryAccessible}
                color={color}
                focused={focused}
                name="compose"
              />
            ),
          }}
        />
        <Tabs.Screen
          name="pocket"
          options={{
            title: VI_STRINGS.tabs.pocket,
            tabBarIcon: ({ color, focused }) => (
              <TabGlyph color={color} focused={focused} name="pocket" />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: VI_STRINGS.tabs.profile,
            tabBarIcon: ({ color, focused }) => (
              <TabGlyph color={color} focused={focused} name="profile" />
            ),
          }}
        />
      </Tabs>

      <View
        pointerEvents="box-none"
        style={[styles.miniDockHost, { bottom: tabBarHeight }]}
      >
        <MobileAudioMiniDock
          onPressTrack={(target) => {
            router.push({ pathname: "/story/[id]", params: { id: target } });
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: "relative",
  },
  miniDockHost: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 30,
  },
});
