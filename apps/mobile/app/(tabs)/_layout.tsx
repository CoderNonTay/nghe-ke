import { Tabs, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabGlyph } from "../../src/components/TabGlyph";
import { MobileAudioMiniDock } from "../../src/features/audio";
import { VI_STRINGS } from "../../src/i18n/vi";
import { HAIRLINE_WIDTH } from "../../src/theme/design-system";
import { useTheme } from "../../src/theme/ThemeProvider";
import { THEME_TOKENS } from "../../src/theme/tokens";

/**
 * 5 tab chuẩn Cartographic Editorial Monograph (Apple / Corner matte bar, zero glow):
 * - Thứ tự cố định: Bản Đồ · Bảng Tin · Kể Chuyện · Túi Ký Ức · Hồ Sơ
 * - Tự thích ứng Giấy Dó / Đêm Phố Cổ theo ThemeProvider.
 * - Tab switch dùng `animation: "none"` (các tab ngang cấp không trượt ngang).
 * - Gắn `MobileAudioMiniDock` gọn ngay phía trên thanh tab, không che vùng chạm >= 44pt.
 */
export default function MainTabsLayout() {
  const { colors } = useTheme();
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
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: HAIRLINE_WIDTH,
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
