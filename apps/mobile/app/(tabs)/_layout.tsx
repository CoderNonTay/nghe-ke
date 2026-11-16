import React from "react";
import { Tabs } from "expo-router";
import { VI_STRINGS } from "../../src/i18n/vi";
import { THEME_TOKENS } from "../../src/theme/tokens";

export default function MainTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: THEME_TOKENS.night.surface,
          borderTopColor: "#2C313A",
        },
        tabBarActiveTintColor: THEME_TOKENS.night.primaryAccent,
        tabBarInactiveTintColor: "#9CA3AF",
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
