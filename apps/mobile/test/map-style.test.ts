import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SOVEREIGNTY_LABELS } from "@nghe-ke/shared";
import { THEME_TOKENS } from "../src/theme/tokens";

/**
 * Canh giữ lớp nhãn chủ quyền (docs/10a mục 2, docs/15 S0-03). Test này ở lại mãi
 * để không ai vô tình xóa, đổi thứ tự hay làm ẩn lớp Hoàng Sa, Trường Sa.
 */
const STYLE_DIR = join(__dirname, "..", "src", "features", "map", "style");
const read = (file: string) => JSON.parse(readFileSync(join(STYLE_DIR, file), "utf8"));

interface Layer {
  id: string;
  type: string;
  source?: string;
  minzoom?: number;
  maxzoom?: number;
  filter?: unknown;
  layout?: Record<string, unknown>;
  paint?: Record<string, unknown>;
}

const geojson = read("sovereignty-labels.geojson");
const styles = [
  ["ngheke-night.json", THEME_TOKENS.night.background],
  ["ngheke-day.json", THEME_TOKENS.day.background],
] as const;

// Vùng biển Việt Nam quanh hai quần đảo (đủ rộng để bắt lỗi gõ nhầm tọa độ, như đảo vĩ độ/kinh độ).
const VN_SEA = { minLng: 109, maxLng: 118, minLat: 6, maxLat: 18 };

describe("Tệp sovereignty-labels.geojson", () => {
  it("đúng hai điểm neo, tên và tọa độ khớp SOVEREIGNTY_LABELS của @nghe-ke/shared", () => {
    expect(geojson.features).toHaveLength(2);
    for (const label of SOVEREIGNTY_LABELS) {
      const f = geojson.features.find((x: { properties: { id: string } }) => x.properties.id === label.id);
      expect(f, label.id).toBeDefined();
      expect(f.properties.name_vi).toBe(label.nameVi);
      expect(f.geometry.coordinates).toEqual([label.lng, label.lat]);
    }
  });
});

describe.each(styles)("Style %s", (file, background) => {
  const style = read(file);
  const layers: Layer[] = style.layers;
  const last = layers.at(-1)!;

  it("lớp sovereignty-labels nằm CUỐI danh sách lớp, đọc từ nguồn nội tuyến", () => {
    expect(last.id).toBe("sovereignty-labels");
    expect(last.type).toBe("symbol");
    expect(last.source).toBe("sovereignty-labels");
    expect(layers.filter((l) => l.source === "sovereignty-labels")).toHaveLength(1);
  });

  it("hiện từ zoom ≤ 4 tới ≥ 16, không bao giờ bị ẩn do va chạm nhãn", () => {
    expect(last.minzoom ?? 0).toBeLessThanOrEqual(4);
    expect(last.maxzoom ?? 24).toBeGreaterThanOrEqual(16);
    expect(last.layout?.["text-allow-overlap"]).toBe(true);
    expect(last.layout?.["text-ignore-placement"]).toBe(true);
    expect(last.layout?.["text-field"]).toEqual(["get", "name_vi"]);
    expect(last.layout?.visibility ?? "visible").toBe("visible");
  });

  it("nguồn GeoJSON nhúng trong style trùng khớp tệp sovereignty-labels.geojson và nằm trong vùng biển Việt Nam", () => {
    const source = style.sources["sovereignty-labels"];
    expect(source.type).toBe("geojson");
    expect(source.data).toEqual(geojson);
    for (const f of source.data.features) {
      const [lng, lat] = f.geometry.coordinates;
      expect(lng).toBeGreaterThan(VN_SEA.minLng);
      expect(lng).toBeLessThan(VN_SEA.maxLng);
      expect(lat).toBeGreaterThan(VN_SEA.minLat);
      expect(lat).toBeLessThan(VN_SEA.maxLat);
    }
  });

  it("nhãn của bản đồ nền bị ẩn quanh hai quần đảo, chỉ lớp chủ quyền của Nghe Kể hiển thị ở đó", () => {
    const baseLabels = layers.filter((l) => l.type === "symbol" && l.source !== "sovereignty-labels");
    expect(baseLabels.length).toBeGreaterThan(0);
    for (const l of baseLabels) expect(JSON.stringify(l.filter), l.id).toContain('["!",["within"');
  });

  it("không vẽ ranh giới biển hay đường tranh chấp; giữ ghi công OpenStreetMap", () => {
    const boundaries = layers.filter((l) => JSON.stringify(l).includes('"source-layer":"boundaries"'));
    for (const l of boundaries) {
      const f = JSON.stringify(l.filter);
      expect(f, l.id).toContain('["!=",["get","disputed"],true]');
      expect(f, l.id).toContain('["!=",["get","maritime"],true]');
    }
    expect(style.sources.basemap.attribution).toContain("© OpenStreetMap contributors");
  });

  it("nền khớp token của chế độ", () => {
    expect(layers[0]).toMatchObject({ type: "background", paint: { "background-color": background } });
  });
});
