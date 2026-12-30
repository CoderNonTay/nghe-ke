import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ANTIQUE_LANDMARK_VIGNETTES,
  ANTIQUE_MAP_ART_STYLES,
  ANTIQUE_VECTOR_SOURCE_ID,
  type AntiqueMapArtStyle,
  buildAntiqueCompassRoseSvg,
  buildAntiqueLandmarkSvg,
  buildAntiqueOpenMapTilesLayers,
  buildAntiqueUserBeaconSvg,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  getAntiqueLandmarkDrawing,
  getAntiqueLandmarkDrawingId,
  getAntiqueMapPalette,
  isAntiqueMapArtStyle,
  OPENFREEMAP_GLYPHS_URL,
  OPENFREEMAP_VECTOR_SOURCE_URL,
  searchVietnamFamousPlaces,
  selectViewportVignettes,
  VIETNAM_FAMOUS_PLACES_CATALOG,
  VIETNAM_PROVINCES,
} from "../src/index.js";

describe("TD-60 Antique 2D Cartography Tokens & Vignettes (@nghe-ke/shared)", () => {
  it("hỗ trợ đủ 3 phong cách bản đồ cổ (Khắc Gỗ Cổ, Thủy Mặc Âm U, Bích Họa Pha Hợp) với mặc định hybrid", () => {
    expect(DEFAULT_ANTIQUE_MAP_ART_STYLE).toBe("hybrid");
    expect(ANTIQUE_MAP_ART_STYLES.map((s) => s.id)).toEqual(["woodblock", "inkwash", "hybrid"]);
    expect(isAntiqueMapArtStyle("woodblock")).toBe(true);
    expect(isAntiqueMapArtStyle("inkwash")).toBe(true);
    expect(isAntiqueMapArtStyle("hybrid")).toBe(true);
    expect(isAntiqueMapArtStyle("3d")).toBe(false);
    expect(isAntiqueMapArtStyle(null)).toBe(false);
  });

  it("bảng màu 3 phong cách × 2 chế độ Sáng/Tối khóa chuẩn hệ Chàm + Son Ta và tuyệt đối không dùng #22C55E/#166534", () => {
    const styles: readonly AntiqueMapArtStyle[] = ["woodblock", "inkwash", "hybrid"];
    const modes = ["day", "night"] as const;

    for (const style of styles) {
      for (const mode of modes) {
        const palette = getAntiqueMapPalette(style, mode);
        const dump = JSON.stringify(palette).toLowerCase();
        expect(dump).not.toContain("#22c55e");
        expect(dump).not.toContain("#166534");
        expect(palette.fillWater).toMatch(/^#/);
        expect(palette.land).toMatch(/^#/);
        expect(palette.sea).toMatch(/^#/);
      }
    }

    // 3 phong cách có bản sắc màu rõ rệt khác nhau ở cùng chế độ
    const wbDay = getAntiqueMapPalette("woodblock", "day");
    const iwDay = getAntiqueMapPalette("inkwash", "day");
    const hyDay = getAntiqueMapPalette("hybrid", "day");
    expect(wbDay.fillRoof).not.toBe(hyDay.fillRoof);
    expect(iwDay.land).not.toBe(wbDay.land);
    expect(iwDay.fogBase).not.toBe(wbDay.fogBase);
  });

  it("đủ >1.000 tiểu họa 2D & địa danh phủ 100% 34/34 tỉnh/thành (>= 20 điểm/tỉnh) + Hoàng Sa & Trường Sa, 100% SVG hợp lệ và sạch quy tắc (R2)", () => {
    expect(ANTIQUE_LANDMARK_VIGNETTES.length).toBeGreaterThan(1000);
    expect(VIETNAM_FAMOUS_PLACES_CATALOG.length).toBeGreaterThan(1000);

    const uniqueIds = new Set(ANTIQUE_LANDMARK_VIGNETTES.map((v) => v.id));
    expect(uniqueIds.size).toBe(ANTIQUE_LANDMARK_VIGNETTES.length);

    const validProvinceCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
    const placeCountsByProvince = new Map<string, number>();
    const vignetteCountsByProvince = new Map<string, number>();

    const bannedGeoAndPhase1B =
      /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)|63\s*tỉnh|xu\s*vàng|\bvip\b|ngọc\s*kể|rewarded_ad/iu;

    for (const v of ANTIQUE_LANDMARK_VIGNETTES) {
      expect(validProvinceCodes.has(v.provinceCode), `Mã tỉnh không hợp lệ: ${v.id}`).toBe(true);
      expect(v.lat, `${v.id} lat ngoài lãnh thổ VN`).toBeGreaterThanOrEqual(8.1);
      expect(v.lat, `${v.id} lat ngoài lãnh thổ VN`).toBeLessThanOrEqual(23.5);
      expect(v.lng, `${v.id} lng ngoài lãnh thổ VN`).toBeGreaterThanOrEqual(102.1);
      expect(v.lng, `${v.id} lng ngoài lãnh thổ VN`).toBeLessThanOrEqual(117.5);
      expect(
        bannedGeoAndPhase1B.test(`${v.nameVi} ${v.summary ?? ""} ${(v.aliases ?? []).join(" ")}`),
        `${v.id} chứa từ cấm`,
      ).toBe(false);
      vignetteCountsByProvince.set(
        v.provinceCode,
        (vignetteCountsByProvince.get(v.provinceCode) ?? 0) + 1,
      );
    }

    for (const place of VIETNAM_FAMOUS_PLACES_CATALOG) {
      expect(validProvinceCodes.has(place.provinceCode), `Địa danh ${place.id} sai mã tỉnh`).toBe(
        true,
      );
      expect(place.hasVignette, `Địa danh ${place.id} phải có tiểu họa 2D`).toBe(true);
      expect(place.lat, `${place.id} lat`).toBeGreaterThanOrEqual(8.1);
      expect(place.lat, `${place.id} lat`).toBeLessThanOrEqual(23.5);
      expect(place.lng, `${place.id} lng`).toBeGreaterThanOrEqual(102.1);
      expect(place.lng, `${place.id} lng`).toBeLessThanOrEqual(117.5);
      expect(
        bannedGeoAndPhase1B.test(`${place.nameVi} ${place.summary} ${place.aliases.join(" ")}`),
        `${place.id} chứa từ cấm`,
      ).toBe(false);
      placeCountsByProvince.set(
        place.provinceCode,
        (placeCountsByProvince.get(place.provinceCode) ?? 0) + 1,
      );

      // Mỗi địa danh đều sinh được SVG vector hợp lệ không .webp và không #22c55e/#166534
      const svg = buildAntiqueLandmarkSvg(place.id, "hybrid", "day");
      expect(svg.startsWith("<svg ")).toBe(true);
      expect(svg.endsWith("</svg>")).toBe(true);
      expect(svg.toLowerCase()).not.toContain(".webp");
      expect(svg.toLowerCase()).not.toContain("#22c55e");
      expect(svg.toLowerCase()).not.toContain("#166534");
    }

    for (const province of VIETNAM_PROVINCES) {
      expect(
        (vignetteCountsByProvince.get(province.code) ?? 0) >= 1,
        `Thiếu tiểu họa 2D cho tỉnh ${province.code} (${province.name})`,
      ).toBe(true);
      expect(
        placeCountsByProvince.get(province.code) ?? 0,
        `Tỉnh ${province.code} (${province.name}) phải có >= 20 địa danh`,
      ).toBeGreaterThanOrEqual(20);
    }

    const hoangSa = ANTIQUE_LANDMARK_VIGNETTES.find((v) => v.id === "hai-dang-hs");
    const truongSa = ANTIQUE_LANDMARK_VIGNETTES.find((v) => v.id === "hai-dang-ts");
    expect(hoangSa?.nameVi).toBe("Quần đảo Hoàng Sa (Việt Nam)");
    expect(truongSa?.nameVi).toBe("Quần đảo Trường Sa (Việt Nam)");
    expect(hoangSa?.isSovereigntyBeacon).toBe(true);
    expect(truongSa?.isSovereigntyBeacon).toBe(true);

    // Kiểm tra chuẩn 5 cửa vòm của Ngọ Môn Huế (5 cung A trong path cửa vòm)
    const ngoMonSvg = buildAntiqueLandmarkSvg("ngo-mon", "hybrid", "day");
    const archMatches = ngoMonSvg.match(/A\d+(?:\.\d+)? \d+(?:\.\d+)? 0 0 1/g) ?? [];
    expect(archMatches).toHaveLength(5);

    const uniqueDrawingIds = new Set<string>();
    for (const v of ANTIQUE_LANDMARK_VIGNETTES) {
      const drawing = getAntiqueLandmarkDrawing(v.id);
      expect(drawing.primitives.length, `${v.id} phải có hình vector`).toBeGreaterThanOrEqual(4);
      uniqueDrawingIds.add(getAntiqueLandmarkDrawingId(v.id));
    }

    for (const style of ["woodblock", "inkwash", "hybrid"] as const) {
      for (const mode of ["day", "night"] as const) {
        for (const v of ANTIQUE_LANDMARK_VIGNETTES) {
          const svg = buildAntiqueLandmarkSvg(v.id, style, mode);
          expect(svg.startsWith("<svg ")).toBe(true);
          expect(svg.endsWith("</svg>")).toBe(true);
          expect(svg.toLowerCase()).not.toContain("#22c55e");
          expect(svg.toLowerCase()).not.toContain("#166534");
        }
        const compass = buildAntiqueCompassRoseSvg(style, mode);
        expect(compass.startsWith("<svg ")).toBe(true);
        expect(compass.endsWith("</svg>")).toBe(true);

        const beacon = buildAntiqueUserBeaconSvg(style, mode);
        expect(beacon.startsWith("<svg ")).toBe(true);
        expect(beacon.endsWith("</svg>")).toBe(true);
        expect(beacon).toContain('viewBox="0 0 48 48"');
        expect(beacon.toLowerCase()).not.toContain("#22c55e");
        expect(beacon.toLowerCase()).not.toContain("#166534");
      }
    }
    expect(uniqueDrawingIds.size).toBeGreaterThanOrEqual(36);
  });

  it("searchVietnamFamousPlaces tìm không dấu (cả đ/Đ), phân biệt địa danh trùng tên khác tỉnh & selectViewportVignettes giới hạn maxCount + giữ Hoàng Sa/Trường Sa không chồng lấn", () => {
    const daLatResults = searchVietnamFamousPlaces("ga da lat");
    expect(daLatResults.some((p) => p.id === "ga-da-lat")).toBe(true);

    const dienBienResults = searchVietnamFamousPlaces("doi a1 dien bien");
    expect(dienBienResults.some((p) => p.provinceCode === "11")).toBe(true);

    const chuaMatches = searchVietnamFamousPlaces("Chùa", { limit: 60 });
    const distinctProvinces = new Set(chuaMatches.map((p) => p.provinceCode));
    expect(distinctProvinces.size).toBeGreaterThanOrEqual(5);

    const sameNameTest = searchVietnamFamousPlaces("Cửa Biển", {
      places: [
        {
          id: "cb-01",
          nameVi: "Đền Trình",
          provinceCode: "22",
          lat: 20.95,
          lng: 106.75,
          summary: "Quảng Ninh",
          targetZoom: 14,
          aliases: ["cua bien"],
          hasVignette: true,
        },
        {
          id: "cb-02",
          nameVi: "Đền Trình",
          provinceCode: "48",
          lat: 16.05,
          lng: 108.25,
          summary: "Đà Nẵng",
          targetZoom: 14,
          aliases: ["cua bien"],
          hasVignette: true,
        },
      ],
      limit: 10,
    });
    expect(sameNameTest.map((p) => p.provinceCode).sort()).toEqual(["22", "48"]);

    const overviewSelected = selectViewportVignettes(ANTIQUE_LANDMARK_VIGNETTES, {
      zoom: 5.5,
      maxCount: 25,
      minDxPx: 48,
      minDyPx: 36,
      includeSovereignty: true,
      project: (lng, lat) => ({
        x: (lng - 102) * 40,
        y: (24 - lat) * 40,
      }),
    });
    expect(overviewSelected.length).toBeLessThanOrEqual(25);
    const overviewIds = new Set(overviewSelected.map((v) => v.id));
    expect(overviewIds.has("hai-dang-hs")).toBe(true);
    expect(overviewIds.has("hai-dang-ts")).toBe(true);

    const nonBeaconPoints = overviewSelected
      .filter((v) => !v.isSovereigntyBeacon)
      .map((v) => ({
        id: v.id,
        x: (v.lng - 102) * 40,
        y: (24 - v.lat) * 40,
      }));
    for (let i = 0; i < nonBeaconPoints.length; i += 1) {
      for (let j = i + 1; j < nonBeaconPoints.length; j += 1) {
        const a = nonBeaconPoints[i];
        const b = nonBeaconPoints[j];
        if (!a || !b) continue;
        const overlapped = Math.abs(a.x - b.x) < 48 && Math.abs(a.y - b.y) < 36;
        expect(overlapped, `${a.id} và ${b.id} bị chồng lấn`).toBe(false);
      }
    }
  });

  it("buildAntiqueOpenMapTilesLayers phủ đủ 7 tầng đường sá, con ngõ/hẻm, cầu, sông suối, tòa nhà & tên phố tiếng Việt, và KHÔNG vẽ boundary/place ngoại lai (TD-62)", () => {
    expect(ANTIQUE_VECTOR_SOURCE_ID).toBe("openmaptiles");
    expect(OPENFREEMAP_VECTOR_SOURCE_URL).toContain("tiles.openfreemap.org");
    expect(OPENFREEMAP_GLYPHS_URL).toContain("{fontstack}/{range}.pbf");

    for (const style of ["woodblock", "inkwash", "hybrid"] as const) {
      for (const mode of ["day", "night"] as const) {
        const layers = buildAntiqueOpenMapTilesLayers(style, mode, {
          usePatterns: true,
          includeWaterAndLandcover: true,
          includeLabels: true,
        });
        const ids = layers.map((l) => String(l.id));
        expect(ids).toContain("ofm-buildings-fill");
        expect(ids).toContain("ofm-buildings-outline");
        expect(ids).toContain("ofm-road-alley");
        expect(ids).toContain("ofm-road-alley-casing");
        expect(ids).toContain("ofm-road-minor");
        expect(ids).toContain("ofm-road-primary");
        expect(ids).toContain("ofm-road-motorway");
        expect(ids).toContain("ofm-bridge-fill");
        expect(ids).toContain("ofm-road-label-major");
        expect(ids).toContain("ofm-road-label-minor");
        expect(ids).toContain("ofm-housenumber-label");

        // Bắt buộc chủ quyền & 34 tỉnh mới: tuyệt đối không vẽ boundary hay place từ OSM
        const sourceLayers = layers.map((l) => String(l["source-layer"] ?? ""));
        expect(sourceLayers).not.toContain("boundary");
        expect(sourceLayers).not.toContain("place");
        expect(sourceLayers).not.toContain("water_name");

        const dump = JSON.stringify(layers).toLowerCase();
        expect(dump).not.toContain("#22c55e");
        expect(dump).not.toContain("#166534");
      }
    }
  });

  it("buildAntiqueOpenMapTilesLayers({ dimBaseLabels: true }) hạ opacity nhãn nền <= 0.25 và giữ nguyên mặc định khi bỏ qua (TD-69 R2.3)", () => {
    const labelLayerIds = [
      "ofm-waterway-label",
      "ofm-park-label",
      "ofm-mountain-peak-label",
      "ofm-road-label-major",
      "ofm-road-label-minor",
      "ofm-housenumber-label",
    ] as const;

    const getOpacity = (layers: readonly Record<string, unknown>[], id: string): number => {
      const layer = layers.find((l) => l.id === id);
      const paint = (layer?.paint ?? {}) as Record<string, unknown>;
      return Number(paint["text-opacity"]);
    };

    for (const style of ["woodblock", "inkwash", "hybrid"] as const) {
      for (const mode of ["day", "night"] as const) {
        const defaultLayers = buildAntiqueOpenMapTilesLayers(style, mode, {
          includeLabels: true,
        });
        expect(getOpacity(defaultLayers, "ofm-road-label-major")).toBe(0.88);
        expect(getOpacity(defaultLayers, "ofm-road-label-minor")).toBeLessThanOrEqual(0.25);
        expect(getOpacity(defaultLayers, "ofm-park-label")).toBeLessThanOrEqual(0.25);
        expect(getOpacity(defaultLayers, "ofm-housenumber-label")).toBeLessThanOrEqual(0.25);

        const dimmedLayers = buildAntiqueOpenMapTilesLayers(style, mode, {
          includeLabels: true,
          dimBaseLabels: true,
        });
        for (const id of labelLayerIds) {
          const op = getOpacity(dimmedLayers, id);
          expect(op, `${style}/${mode} ${id} text-opacity`).toBeGreaterThan(0);
          expect(op, `${style}/${mode} ${id} text-opacity`).toBeLessThanOrEqual(0.25);
        }
      }
    }
  });

  it("packages/shared/src/retention/places/** không còn chuỗi 'thị xã' hay địa giới cũ sau cải cách 34 tỉnh", () => {
    const placesDir = fileURLToPath(new URL("../src/retention/places", import.meta.url));
    const files = readdirSync(placesDir).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThanOrEqual(4);

    for (const file of files) {
      const content = readFileSync(join(placesDir, file), "utf8");
      expect(content, `${file} không được còn chuỗi 'thị xã'`).not.toMatch(/thị\s*xã/iu);
      expect(content, `${file} không được còn '63 tỉnh'`).not.toMatch(/63\s*tỉnh/iu);
      expect(content, `${file} không được còn 'quận'/'huyện'`).not.toMatch(
        /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)/iu,
      );
    }
  });
});
