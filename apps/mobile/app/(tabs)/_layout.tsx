import React from "react";
import { Tabs } from "expo-router";
import { VI_STRINGS } from "../../src/i18n/vi";
import { THEME_TOKENS } from "../../src/theme/tokens";

/** 5 tab theo docs/07 mục 2. Bản đồ mặc định ở chế độ Đêm Phố Cổ. */
export default function MainTabsLayout() {
  const night = THEME_TOKENS.night;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: night.surface, borderTopColor: night.border },
        tabBarActiveTintColor: night.primaryAccent,
        tabBarInactiveTintColor: night.textMuted,
        tabBarLabelStyle: { fontFamily: THEME_TOKENS.fonts.sansSemiBold },
      }}
    >
      <Tabs.Screen name="index" options={{ title: VI_STRINGS.tabs.map }} />
      <Tabs.Screen name="feed" options={{ title: VI_STRINGS.tabs.feed }} />
      <Tabs.Screen name="compose" options={{ title: VI_STRINGS.tabs.compose }} />
      <Tabs.Screen name="pocket" options={{ title: VI_STRINGS.tabs.pocket }} />
      <Tabs.Screen name="profile" options={{ title: VI_STRINGS.tabs.profile }} />
    </Tabs>
  );
}
