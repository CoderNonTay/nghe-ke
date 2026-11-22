import { describe, expect, it } from "vitest";
import {
  createMemoryKeyValueStore,
  createStorage,
  readJson,
  writeJson,
} from "../src/lib/key-value-storage";

interface SamplePrefs {
  readonly fontSize: number;
  readonly theme: "paper" | "light" | "night";
  readonly note: string;
}

function isSamplePrefs(value: unknown): value is SamplePrefs {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.fontSize === "number" &&
    (record.theme === "paper" || record.theme === "light" || record.theme === "night") &&
    typeof record.note === "string"
  );
}

describe("@nghe-ke/mobile — Lớp lưu trữ thuần key-value-storage.ts (TD-28)", () => {
  it("đọc/ghi chuỗi, số, boolean và giữ nguyên các giá trị falsy", () => {
    const store = createStorage(createMemoryKeyValueStore());

    expect(store.contains("missing")).toBe(false);
    expect(store.getString("missing")).toBeUndefined();
    expect(store.getNumber("missing")).toBeUndefined();
    expect(store.getBoolean("missing")).toBeUndefined();

    store.setString("greeting", "Giấy Dó — Đêm Phố Cổ");
    store.setString("empty", "");
    store.setNumber("fontSize", 18);
    store.setNumber("zero", 0);
    store.setNumber("negative", -3.5);
    store.setBoolean("enabled", true);
    store.setBoolean("disabled", false);

    expect(store.contains("greeting")).toBe(true);
    expect(store.getString("greeting")).toBe("Giấy Dó — Đêm Phố Cổ");
    expect(store.getString("empty")).toBe("");
    expect(store.getNumber("fontSize")).toBe(18);
    expect(store.getNumber("zero")).toBe(0);
    expect(store.getNumber("negative")).toBe(-3.5);
    expect(store.getBoolean("enabled")).toBe(true);
    expect(store.getBoolean("disabled")).toBe(false);
  });

  it("ghi đè khóa sang kiểu khác trả undefined khi đọc nhầm kiểu", () => {
    const store = createStorage(createMemoryKeyValueStore());

    store.setString("k", "123");
    expect(store.getString("k")).toBe("123");
    expect(store.getNumber("k")).toBeUndefined();
    expect(store.getBoolean("k")).toBeUndefined();

    store.setNumber("k", 123);
    expect(store.getNumber("k")).toBe(123);
    expect(store.getString("k")).toBeUndefined();
  });

  it("xóa khóa đúng và không ảnh hưởng khóa khác", () => {
    const store = createStorage(createMemoryKeyValueStore());

    store.setString("a", "giữ");
    store.setString("b", "xóa");

    expect(store.remove("b")).toBe(true);
    expect(store.remove("b")).toBe(false);
    expect(store.contains("b")).toBe(false);
    expect(store.getString("b")).toBeUndefined();
    expect(store.getString("a")).toBe("giữ");
  });

  it("đọc/ghi JSON có kiểu và giữ trọn vẹn tiếng Việt có dấu", () => {
    const store = createStorage(createMemoryKeyValueStore());
    const fallback: SamplePrefs = { fontSize: 18, theme: "paper", note: "mặc định" };
    const saved: SamplePrefs = { fontSize: 22, theme: "night", note: "Chuyện phố cổ Hội An" };

    expect(store.getJson("prefs", fallback)).toEqual(fallback);

    store.setJson("prefs", saved);
    expect(store.getJson("prefs", fallback)).toEqual(saved);
    expect(store.getJson("prefs", fallback, isSamplePrefs)).toEqual(saved);
  });

  it("JSON hỏng hoặc sai kiểu luôn trả giá trị mặc định, không ném lỗi", () => {
    const backend = createMemoryKeyValueStore();
    const store = createStorage(backend);
    const fallback: SamplePrefs = { fontSize: 18, theme: "paper", note: "mặc định" };

    for (const corrupted of ["", "{broken", "[1, 2,", "undefined", "NaN"]) {
      backend.set("prefs", corrupted);
      expect(store.getJson("prefs", fallback)).toEqual(fallback);
      expect(store.getJson("prefs", fallback, isSamplePrefs)).toEqual(fallback);
    }

    // Khóa đang lưu kiểu số thay vì chuỗi JSON
    backend.set("prefs", 42);
    expect(store.getJson("prefs", fallback)).toEqual(fallback);

    // JSON hợp lệ cú pháp nhưng sai hình dạng dữ liệu
    for (const wrongShape of ["null", '"chỉ là chuỗi"', '{"fontSize":"18","theme":"paper","note":""}']) {
      backend.set("prefs", wrongShape);
      expect(store.getJson("prefs", fallback, isSamplePrefs)).toEqual(fallback);
    }

    // Hỗ trợ fallback khác kiểu (ví dụ null khi chưa có nháp)
    backend.set("draft", '{"fontSize":20,"theme":"light","note":"bản nháp"}');
    expect(store.getJson("draft", null, isSamplePrefs)).toEqual({
      fontSize: 20,
      theme: "light",
      note: "bản nháp",
    });
    backend.set("draft", "{hỏng");
    expect(store.getJson("draft", null, isSamplePrefs)).toBeNull();

    // Kể cả khi hàm kiểm tra kiểu lỡ ném lỗi cũng không làm sập app
    backend.set("draft", '{"fontSize":20,"theme":"light","note":"ok"}');
    const throwingGuard = (_value: unknown): _value is SamplePrefs => {
      throw new Error("guard failed");
    };
    expect(store.getJson("draft", fallback, throwingGuard)).toEqual(fallback);
  });

  it("writeJson từ chối giá trị không tuần tự hóa được thành JSON", () => {
    const backend = createMemoryKeyValueStore();
    const store = createStorage(backend);

    expect(() => store.setJson("bad-undef", undefined)).toThrow(TypeError);
    expect(backend.contains("bad-undef")).toBe(false);

    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(() => store.setJson("bad-circular", circular)).toThrow(TypeError);
    expect(backend.contains("bad-circular")).toBe(false);
  });

  it("hàm thuần readJson / writeJson dùng trực tiếp được trên KeyValueStore", () => {
    const backend = createMemoryKeyValueStore();

    writeJson(backend, "tags", ["văn hóa", "lịch sử"]);
    expect(readJson<string[]>(backend, "tags", [])).toEqual(["văn hóa", "lịch sử"]);
    expect(readJson<string[]>(backend, "absent", ["mặc định"])).toEqual(["mặc định"]);
  });
});
