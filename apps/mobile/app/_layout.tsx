import { BeVietnamPro_400Regular, BeVietnamPro_600SemiBold } from "@expo-google-fonts/be-vietnam-pro";
import { Lora_400Regular, Lora_700Bold } from "@expo-google-fonts/lora";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { AudioPlayerProvider } from "../src/features/audio/AudioPlayerProvider";
import { analyticsQueue, createApiAnalyticsTransport } from "../src/lib/analytics-queue";
import { getSharedApiClient } from "../src/lib/api-client";
import { authStore } from "../src/lib/auth-store";
import { getEnv } from "../src/lib/env";
import { bindRuntimeApiConfigStorage, isNonProdRuntime } from "../src/lib/runtime-api-config";
import { initMobileSentry, type SentryClientLike } from "../src/lib/sentry";
import { type AppStorage, storage } from "../src/lib/storage";
import { generateUuidV4 } from "../src/lib/uuid";
import { ThemeProvider, useTheme } from "../src/theme/ThemeProvider";
import { THEME_TOKENS } from "../src/theme/tokens";

export const ANON_ID_STORAGE_KEY = "nk_anon_id";

/**
 * Đọc mã định danh ẩn danh bền vững cho khách từ kho lưu trữ thiết bị;
 * nếu chưa tồn tại sẽ sinh mới bằng UUID v4 và lưu lại để phục vụ đo lường DAU/MAU nội bộ.
 */
export function resolvePersistentAnonId(
  store: Pick<AppStorage, "getString" | "setString"> = storage,
  generateId: () => string = generateUuidV4,
): string {
  try {
    const existing = store.getString(ANON_ID_STORAGE_KEY)?.trim();
    if (existing !== undefined && existing.length > 0) {
      return existing;
    }
    const created = generateId();
    store.setString(ANON_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateId();
  }
}

// Giữ màn hình chờ tới khi phông sẵn sàng, tránh chữ nhảy phông lúc mở app (docs/15 S0-05)
SplashScreen.preventAutoHideAsync().catch(() => undefined);

function resolveRuntimeSentryClient(): SentryClientLike | null {
  const globalRecord = globalThis as Record<string, unknown>;
  const candidate = globalRecord.__NGHEKE_SENTRY_CLIENT__;
  if (
    typeof candidate === "object" &&
    candidate !== null &&
    typeof (candidate as Record<string, unknown>).init === "function"
  ) {
    return candidate as SentryClientLike;
  }
  return null;
}

function resolveOptionalSentryDsn(): string | null {
  const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined;
  return typeof extra?.sentryDsn === "string" && extra.sentryDsn.trim().length > 0
    ? extra.sentryDsn.trim()
    : null;
}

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

  // Gắn MMKV cho authStore & runtime API config ngay khi khởi động, khôi phục phiên sandbox/API và khởi tạo đo lường
  useEffect(() => {
    let active = true;

    authStore.bindPersistenceStorage(storage);
    bindRuntimeApiConfigStorage(storage);

    const apiClient = getSharedApiClient();

    try {
      const env = getEnv();
      initMobileSentry({
        dsn: resolveOptionalSentryDsn(),
        environment: env.appEnv,
        release: Constants.expoConfig?.version ?? undefined,
        client: resolveRuntimeSentryClient(),
      });
    } catch {
      // Bỏ qua êm nếu chưa cấu hình Sentry ở bản phát triển
    }

    const anonId = resolvePersistentAnonId();
    analyticsQueue.setAnonId(anonId);
    analyticsQueue.setTransport(createApiAnalyticsTransport(apiClient));
    analyticsQueue.track("app_open", {});
    void analyticsQueue.flush().catch(() => undefined);

    void apiClient
      .getConfig()
      .then((config) => {
        if (active) {
          authStore.setReviewLoginEnabled(config.review_login);
        }
      })
      .catch(() => undefined);

    void (async () => {
      if (authStore.getState().status === "guest" && authStore.getAccessToken() === null) {
        if (isNonProdRuntime()) {
          const restored = await authStore.restoreSandboxSession().catch(() => null);
          if (restored !== null || !active) {
            return;
          }
        }
        await apiClient.hydrateSession().catch(() => undefined);
      }
    })();

    const appStateSub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState !== "active") {
        void analyticsQueue.flush().catch(() => undefined);
      }
    });

    return () => {
      active = false;
      appStateSub.remove();
    };
  }, []);

  // Lỗi nạp phông không được chặn app: dùng phông hệ thống thay thế
  if (!loaded && !error) return null;

  return (
    <ThemeProvider>
      <AudioPlayerProvider>
        <RootNavigator />
      </AudioPlayerProvider>
    </ThemeProvider>
  );
}
