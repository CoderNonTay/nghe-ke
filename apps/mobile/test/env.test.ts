import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/lib/parse-env";

describe("@nghe-ke/mobile — Cấu hình môi trường env.ts (TD-13)", () => {
  it("đọc đúng 3 biến thể development / preview / production từ extra của app.config.ts", () => {
    const dev = parseEnv({
      extra: { appEnv: "development", apiUrl: "http://localhost:4000/api/v1" },
    });
    expect(dev).toEqual({
      appEnv: "development",
      apiUrl: "http://localhost:4000/api/v1",
      isDevelopment: true,
      isPreview: false,
      isProduction: false,
    });
    expect(Object.isFrozen(dev)).toBe(true);

    const preview = parseEnv({
      extra: { appEnv: "preview", apiUrl: "https://api.staging.ngheke.vn/api/v1" },
    });
    expect(preview.appEnv).toBe("preview");
    expect(preview.isPreview).toBe(true);
    expect(preview.isProduction).toBe(false);

    const prod = parseEnv({
      extra: { appEnv: "production", apiUrl: "https://api.ngheke.vn/api/v1/" },
    });
    expect(prod.appEnv).toBe("production");
    expect(prod.apiUrl).toBe("https://api.ngheke.vn/api/v1"); // bỏ dấu / thừa ở cuối
    expect(prod.isProduction).toBe(true);
  });

  it("hỗ trợ EXPO_PUBLIC_* khi không có extra và ưu tiên EXPO_PUBLIC_* nếu khác rỗng", () => {
    const fromPublicOnly = parseEnv({
      publicEnv: {
        EXPO_PUBLIC_APP_ENV: "development",
        EXPO_PUBLIC_API_URL: "http://192.168.1.10:4000/api/v1",
      },
    });
    expect(fromPublicOnly.appEnv).toBe("development");
    expect(fromPublicOnly.apiUrl).toBe("http://192.168.1.10:4000/api/v1");

    const overridden = parseEnv({
      extra: { appEnv: "development", apiUrl: "http://localhost:4000/api/v1" },
      publicEnv: {
        EXPO_PUBLIC_APP_ENV: "   ",
        EXPO_PUBLIC_API_URL: "http://192.168.1.10:4000/api/v1/",
      },
    });
    expect(overridden.appEnv).toBe("development");
    expect(overridden.apiUrl).toBe("http://192.168.1.10:4000/api/v1");
  });

  it("ném lỗi rõ ràng khi thiếu biến bắt buộc", () => {
    expect(() => parseEnv({})).toThrow(/APP_ENV.*API_URL/);
    expect(() =>
      parseEnv({ extra: { appEnv: "development" } }),
    ).toThrow(/missing API_URL/);
    expect(() =>
      parseEnv({ extra: { apiUrl: "http://localhost:4000/api/v1" } }),
    ).toThrow(/missing APP_ENV/);
    expect(() =>
      parseEnv({ extra: { appEnv: "development", apiUrl: "   " } }),
    ).toThrow(/missing API_URL/);
  });

  it("ném lỗi khi APP_ENV hoặc API_URL sai định dạng", () => {
    expect(() =>
      parseEnv({ extra: { appEnv: "staging", apiUrl: "https://api.ngheke.vn/api/v1" } }),
    ).toThrow(/invalid APP_ENV/);
    expect(() =>
      parseEnv({ extra: { appEnv: 123, apiUrl: "https://api.ngheke.vn/api/v1" } }),
    ).toThrow(/invalid APP_ENV/);
    expect(() =>
      parseEnv({ extra: { appEnv: "development", apiUrl: "api.ngheke.vn/api/v1" } }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ extra: { appEnv: "development", apiUrl: "ftp://api.ngheke.vn" } }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ extra: { appEnv: "development", apiUrl: "http://" } }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ extra: { appEnv: "development", apiUrl: 4000 } }),
    ).toThrow(/invalid API_URL/);
  });

  it("bắt buộc https:// ở môi trường preview và production", () => {
    expect(() =>
      parseEnv({ extra: { appEnv: "preview", apiUrl: "http://api.staging.ngheke.vn/api/v1" } }),
    ).toThrow(/must use https:\/\//);
    expect(() =>
      parseEnv({ extra: { appEnv: "production", apiUrl: "http://api.ngheke.vn/api/v1" } }),
    ).toThrow(/must use https:\/\//);
  });
});
