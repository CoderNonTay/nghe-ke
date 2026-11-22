import { BeVietnamPro_400Regular, BeVietnamPro_600SemiBold } from "@expo-google-fonts/be-vietnam-pro";
import { Lora_400Regular, Lora_700Bold } from "@expo-google-fonts/lora";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { ThemeProvider, useTheme } from "../src/theme/ThemeProvider";
import { THEME_TOKENS } from "../src/theme/tokens";

// Giữ màn hình chờ tới khi phông sẵn sàng, tránh chữ nhảy phông lúc mở app (docs/15 S0-05)
SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { colors, statusBarStyle } = useTheme();

  return (
    <>
      <StatusBar style={statusBarStyle} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [THEME_TOKENS.fonts.serif]: Lora_400Regular,
    [THEME_TOKENS.fonts.serifBold]: Lora_700Bold,
    [THEME_TOKENS.fonts.sans]: BeVietnamPro_400Regular,
    [THEME_TOKENS.fonts.sansSemiBold]: BeVietnamPro_600SemiBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, error]);

  // Lỗi nạp phông không được chặn app: dùng phông hệ thống thay thế
  if (!loaded && !error) return null;

  return (
    <ThemeProvider>
      <RootNavigator />
    </ThemeProvider>
  );
}
