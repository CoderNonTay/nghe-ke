import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/lib/parse-env";

describe("@nghe-ke/mobile — Cấu hình môi trường env.ts (TD-13)", () => {
  it("đọc đúng 3 biến thể development / preview / production từ extra của app.config.ts", () => {
    const dev = parseEnv({
      appEnv: "development",
      apiUrl: "http://localhost:4000/api/v1",
    });
    expect(dev).toEqual({
      appEnv: "development",
      apiUrl: "http://localhost:4000/api/v1",
    });
    expect(Object.isFrozen(dev)).toBe(true);

    const preview = parseEnv({
      appEnv: "preview",
      apiUrl: "https://api.staging.ngheke.vn/api/v1",
    });
    expect(preview).toEqual({
      appEnv: "preview",
      apiUrl: "https://api.staging.ngheke.vn/api/v1",
    });

    const prod = parseEnv({
      appEnv: "production",
      apiUrl: "https://api.ngheke.vn/api/v1/",
    });
    expect(prod).toEqual({
      appEnv: "production",
      apiUrl: "https://api.ngheke.vn/api/v1", // bỏ dấu / thừa ở cuối
    });

    const trimmed = parseEnv({
      appEnv: " development ",
      apiUrl: "  http://192.168.1.10:4000/api/v1///  ",
    });
    expect(trimmed).toEqual({
      appEnv: "development",
      apiUrl: "http://192.168.1.10:4000/api/v1",
    });
  });

  it("ném lỗi rõ ràng khi thiếu biến bắt buộc", () => {
    expect(() => parseEnv(undefined)).toThrow(/APP_ENV.*API_URL/);
    expect(() => parseEnv(null)).toThrow(/APP_ENV.*API_URL/);
    expect(() => parseEnv({})).toThrow(/APP_ENV.*API_URL/);
    expect(() => parseEnv({ appEnv: "development" })).toThrow(/missing API_URL/);
    expect(() => parseEnv({ apiUrl: "http://localhost:4000/api/v1" })).toThrow(/missing APP_ENV/);
    expect(() => parseEnv({ appEnv: "   ", apiUrl: "http://localhost:4000/api/v1" })).toThrow(
      /missing APP_ENV/,
    );
    expect(() => parseEnv({ appEnv: "development", apiUrl: "   " })).toThrow(/missing API_URL/);
  });

  it("ném lỗi khi APP_ENV hoặc API_URL sai định dạng", () => {
    expect(() =>
      parseEnv({ appEnv: "staging", apiUrl: "https://api.ngheke.vn/api/v1" }),
    ).toThrow(/invalid APP_ENV/);
    expect(() =>
      parseEnv({ appEnv: 123, apiUrl: "https://api.ngheke.vn/api/v1" }),
    ).toThrow(/invalid APP_ENV/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: "api.ngheke.vn/api/v1" }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: "ftp://api.ngheke.vn" }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: "http://" }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: "https:api.ngheke.vn/api/v1" }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: "http://localhost:99999/api/v1" }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: "https://api.ngheke.vn/api v1" }),
    ).toThrow(/invalid API_URL/);
    expect(() =>
      parseEnv({ appEnv: "development", apiUrl: 4000 }),
    ).toThrow(/invalid API_URL/);
  });

  it("bắt buộc https:// cho host công khai ở preview và mọi URL ở production; cho phép LAN http:// trong preview thử nghiệm nội bộ (TD-61)", () => {
    expect(() =>
      parseEnv({ appEnv: "preview", apiUrl: "http://api.staging.ngheke.vn/api/v1" }),
    ).toThrow(/must use https:\/\//);
    expect(() =>
      parseEnv({ appEnv: "production", apiUrl: "http://api.ngheke.vn/api/v1" }),
    ).toThrow(/must use https:\/\//);
    expect(() =>
      parseEnv({ appEnv: "production", apiUrl: "http://192.168.1.192:4000/api/v1" }),
    ).toThrow(/must use https:\/\//);

    // Preview nội bộ qua Wi-Fi LAN & loopback được phép dùng http://
    expect(
      parseEnv({ appEnv: "preview", apiUrl: "http://192.168.1.192:4000/api/v1/" }),
    ).toEqual({
      appEnv: "preview",
      apiUrl: "http://192.168.1.192:4000/api/v1",
    });
    expect(
      parseEnv({ appEnv: "preview", apiUrl: "http://10.0.2.2:4000/api/v1" }),
    ).toEqual({
      appEnv: "preview",
      apiUrl: "http://10.0.2.2:4000/api/v1",
    });
    expect(
      parseEnv({ appEnv: "preview", apiUrl: "http://172.16.0.5:4000/api/v1" }),
    ).toEqual({
      appEnv: "preview",
      apiUrl: "http://172.16.0.5:4000/api/v1",
    });
    expect(
      parseEnv({ appEnv: "preview", apiUrl: "http://localhost:4000/api/v1" }),
    ).toEqual({
      appEnv: "preview",
      apiUrl: "http://localhost:4000/api/v1",
    });

    expect(
      parseEnv({ appEnv: "production", apiUrl: "HTTPS://api.ngheke.vn/api/v1/" }),
    ).toEqual({
      appEnv: "production",
      apiUrl: "https://api.ngheke.vn/api/v1",
    });
  });
});
