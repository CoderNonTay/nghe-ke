import type { ConfigContext } from "expo/config";
import { describe, expect, it } from "vitest";
import createAppConfig from "../app.config";
import { THEME_TOKENS } from "../src/theme/tokens";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const MINIMAL_CONTEXT = { config: {} } as unknown as ConfigContext;

describe("@nghe-ke/mobile — Cấu hình màn hình chờ theo sáng/tối trong app.config.ts (TD-29)", () => {
  it("màn hình chờ có đủ bản sáng (Giấy Dó) và tối (Đêm Phố Cổ) khớp THEME_TOKENS", () => {
    const appConfig = createAppConfig(MINIMAL_CONTEXT);

    expect(appConfig.userInterfaceStyle).toBe("automatic");
    expect(appConfig.backgroundColor).toBe(THEME_TOKENS.day.background);

    const plugins: readonly unknown[] = appConfig.plugins ?? [];
    const splashEntry = plugins.find(
      (plugin): plugin is readonly unknown[] =>
        Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
    );

    expect(splashEntry).toBeDefined();
    const splashOptions = splashEntry?.[1];
    expect(isRecord(splashOptions)).toBe(true);
    if (!isRecord(splashOptions)) return;

    expect(splashOptions.backgroundColor).toBe(THEME_TOKENS.day.background);
    expect(isRecord(splashOptions.dark)).toBe(true);
    if (!isRecord(splashOptions.dark)) return;

    expect(splashOptions.dark.backgroundColor).toBe(THEME_TOKENS.night.background);
  });
});
