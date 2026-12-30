import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUSINESS_RULES, haversineDistanceM, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-constants", () => ({
  default: {
    expoConfig: {
      extra: {
        appEnv: "development",
        apiUrl: "http://localhost:4000/api/v1",
      },
    },
  },
}));

import {
  buildCirclePolygon,
  buildUnlockCirclesFeatureCollection,
  UNLOCK_CIRCLE_FILL_OPACITY,
} from "../src/features/map/circle-polygon";
import {
  searchPlaces,
  stripVietnameseDiacritics,
  type WardSearchEntry,
} from "../src/features/map/place-search";
import {
  buildMapClustersQuery,
  DEFAULT_MAP_FILTERS,
  filterPinsByUnlockState,
  type MapPin,
  mapFiltersReducer,
  STATUS_FILTER_DISABLED_HINT,
} from "../src/features/map/useMapFilters";
import {
  createDebouncedViewportFetcher,
  DEFAULT_MAP_CAMERA,
  parseMapClustersResponse,
} from "../src/features/map/useMapViewport";
import {
  ANONYMOUS_AUTHOR_NAME,
  buildExternalMapsUrl,
  canOpenAuthorProfile,
  clampReaderFontSize,
  computeDistanceToStory,
  DEFAULT_READER_PREFS,
  getAuthorDisplayName,
  getOriginBadgeLabel,
  getPhase1AUnlockOptions,
  loadReaderPrefs,
  READER_FONT_SIZES,
  READER_LINE_HEIGHT_MULTIPLIERS,
  READER_PREFS_STORAGE_KEY,
  READER_THEMES,
  resolveDisplayedStoryBody,
  saveReaderPrefs,
  shouldFetchFullStory,
} from "../src/features/story/useReaderPrefs";
import { createMemoryKeyValueStore, createStorage } from "../src/lib/key-value-storage";

afterEach(() => {
  vi.useRealTimers();
});

// ============================================================================
// S2-01 · Hình học vòng tròn vùng mở khóa (circle-polygon.ts)
// ============================================================================
describe("S2-01 — buildCirclePolygon", () => {
  it("sinh đa giác GeoJSON Polygon khép kín 65 đỉnh (64 cạnh), điểm cuối trùng điểm đầu", () => {
    const center = { lat: 16.0544, lng: 108.2022 };
    const polygon = buildCirclePolygon(center, 300);

    expect(polygon.type).toBe("Polygon");
    expect(polygon.coordinates).toHaveLength(1);

    const ring = polygon.coordinates[0];
    expect(ring).toHaveLength(65);
    expect(ring[ring.length - 1]).toEqual(ring[0]);
  });

  it("mọi đỉnh cách tâm đúng bán kính (sai số < 1%) ở các vĩ độ Việt Nam 8°, 16°, 23°", () => {
    const latitudes = [8, 16, 23];
    const radii = [100, 300, 500];

    for (const lat of latitudes) {
      for (const radiusM of radii) {
        const center = { lat, lng: 106.7 };
        const polygon = buildCirclePolygon(center, radiusM, 64);
        const ring = polygon.coordinates[0];

        expect(ring).toHaveLength(65);
        for (const [lngVertex, latVertex] of ring) {
          const dist = haversineDistanceM(center.lat, center.lng, latVertex, lngVertex);
          const relError = Math.abs(dist - radiusM) / radiusM;
          expect(relError, `lat=${lat}, radius=${radiusM}, dist=${dist}`).toBeLessThan(0.01);
        }
      }
    }
  });

  it("xây dựng FeatureCollection ổn định giữ đủ metadata cho từng ghim", () => {
    const fc = buildUnlockCirclesFeatureCollection([
      {
        id: "11111111-1111-4111-8111-111111111111",
        lat: 21.0285,
        lng: 105.8542,
        unlock_radius_m: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
        location_type: "FUZZY_ZONE",
      },
    ]);

    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0]?.properties.fill_opacity).toBe(UNLOCK_CIRCLE_FILL_OPACITY);
    expect(fc.features[0]?.geometry.coordinates[0]).toHaveLength(65);
  });

  it("khung camera mặc định ôm trọn đất liền và cả hai quần đảo Hoàng Sa, Trường Sa", () => {
    const [[minLng, minLat], [maxLng, maxLat]] = DEFAULT_MAP_CAMERA.maxBounds;
    expect(DEFAULT_MAP_CAMERA.center).toEqual([108.2, 16.0]);
    expect(DEFAULT_MAP_CAMERA.zoom).toBe(5.2);
    // Hoàng Sa (111.6167, 16.5333) & Trường Sa (114.25, 9.65)
    expect(111.6167).toBeGreaterThan(minLng);
    expect(111.6167).toBeLessThan(maxLng);
    expect(16.5333).toBeGreaterThan(minLat);
    expect(16.5333).toBeLessThan(maxLat);
    expect(114.25).toBeGreaterThan(minLng);
    expect(114.25).toBeLessThan(maxLng);
    expect(9.65).toBeGreaterThan(minLat);
    expect(9.65).toBeLessThan(maxLat);
  });
});

// ============================================================================
// S2-05 · Tìm kiếm địa danh offline không dấu (place-search.ts)
// ============================================================================
describe("S2-05 — place-search & stripVietnameseDiacritics", () => {
  it("bỏ dấu tiếng Việt xử lý riêng chữ đ/Đ đúng chuẩn", () => {
    expect(stripVietnameseDiacritics("Đà Nẵng")).toBe("da nang");
    expect(stripVietnameseDiacritics("đắk lắk")).toBe("dak lak");
    expect(stripVietnameseDiacritics("Huế")).toBe("hue");
    expect(stripVietnameseDiacritics("Phường Hội An")).toBe("phuong hoi an");
  });

  it("tìm offline đúng trên 34 tỉnh/thành gồm cả tên tỉnh trước sáp nhập", () => {
    expect(VIETNAM_PROVINCES).toHaveLength(34);

    const daNang = searchPlaces("da nang");
    expect(daNang[0]?.name).toBe("Đà Nẵng");
    expect(daNang[0]?.code).toBe("48");

    const hue = searchPlaces("hue");
    expect(hue[0]?.name).toBe("Huế");
    expect(hue[0]?.code).toBe("46");

    // Sáp nhập Quảng Nam vào TP. Đà Nẵng theo địa giới 34 tỉnh/thành
    const quangNam = searchPlaces("quang nam");
    expect(quangNam.some((item) => item.name === "Đà Nẵng")).toBe(true);
    expect(quangNam[0]?.name).toBe("Đà Nẵng");

    const hcm = searchPlaces("ho chi minh");
    expect(hcm[0]?.name).toBe("Hồ Chí Minh");
    expect(hcm[0]?.code).toBe("79");
  });

  it("tìm kèm danh sách phường/xã mở rộng (ví dụ 'hoi an' khớp 'Phường Hội An')", () => {
    const sampleWards: WardSearchEntry[] = [
      {
        code: "20201",
        name: "Phường Hội An",
        provinceCode: "48",
        provinceName: "Đà Nẵng",
        lat: 15.8801,
        lng: 108.338,
      },
      {
        code: "00001",
        name: "Phường Hoàn Kiếm",
        provinceCode: "01",
        provinceName: "Hà Nội",
        lat: 21.0288,
        lng: 105.8522,
      },
    ];

    const matches = searchPlaces("hoi an", { wards: sampleWards });
    expect(matches[0]?.name).toBe("Phường Hội An");
    expect(matches[0]?.kind).toBe("ward");
    expect(matches[0]?.targetZoom).toBeGreaterThanOrEqual(14);
  });

  it("chuỗi rỗng trả mảng rỗng và không chứa đơn vị cấp huyện đã bãi bỏ", () => {
    expect(searchPlaces("   ")).toEqual([]);
    const allResults = searchPlaces("tinh", { limit: 34 });
    for (const r of allResults) {
      expect(r.subtitle.toLowerCase()).not.toContain("quận");
      expect(r.subtitle.toLowerCase()).not.toContain("huyện");
    }
  });

  it("tìm mở rộng full địa danh Việt Nam gồm 170+ danh thắng nổi tiếng & Hoàng Sa, Trường Sa (TD-63)", () => {
    const chuaMotCot = searchPlaces("chua mot cot");
    expect(chuaMotCot[0]?.name).toBe("Chùa Một Cột");
    expect(chuaMotCot[0]?.kind).toBe("landmark");

    const cauVang = searchPlaces("ba na");
    expect(cauVang.some((item) => item.name === "Cầu Vàng Bà Nà")).toBe(true);

    const phuQuoc = searchPlaces("phu quoc");
    expect(phuQuoc.some((item) => item.name === "Dinh Cậu Phú Quốc")).toBe(true);

    const hoangSa = searchPlaces("hoang sa");
    expect(hoangSa.some((item) => item.name === "Quần đảo Hoàng Sa (Việt Nam)")).toBe(true);
  });
});

// ============================================================================
// S2-05 & S2-01 · Bộ lọc bản đồ, truy vấn & debounce + AbortController
// ============================================================================
describe("S2-05 — useMapFilters, buildMapClustersQuery & filterPinsByUnlockState", () => {
  const samplePins: readonly MapPin[] = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "pho-co-1",
      title: "Tiếng rao đêm phố cổ",
      category: "STREET_LIFE",
      origin_declaration: "ORAL_FOLKLORE",
      location_type: "FUZZY_ZONE",
      lat: 21.033,
      lng: 105.85,
      unlock_radius_m: 300,
      place_label: "Khu phố cổ Hà Nội",
      ward_display_name: "Phường Hoàn Kiếm",
      province_code: "01",
      unlock_state: "LOCKED",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      slug: "pho-co-2",
      title: "Ký ức cầu Long Biên",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 21.043,
      lng: 105.859,
      unlock_radius_m: 100,
      place_label: "Cầu Long Biên",
      ward_display_name: "Phường Phúc Xá",
      province_code: "01",
      unlock_state: "UNLOCKED",
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      slug: "pho-co-3",
      title: "Chuyện tự viết bên hồ",
      category: "LEGEND_MYSTERY",
      origin_declaration: "INSPIRED_FICTION",
      location_type: "FUZZY_ZONE",
      lat: 21.028,
      lng: 105.852,
      unlock_radius_m: 300,
      place_label: "Hồ Gươm",
      ward_display_name: "Phường Hoàn Kiếm",
      province_code: "01",
      unlock_state: "OWN",
    },
  ];

  it("sinh query chuẩn bbox, zoom (làm tròn xuống), category và sort", () => {
    const viewport = {
      bbox: { minLng: 105.7, minLat: 20.9, maxLng: 106.0, maxLat: 21.1 },
      zoom: 14.7,
    };

    expect(buildMapClustersQuery(viewport, DEFAULT_MAP_FILTERS)).toBe(
      "bbox=105.7,20.9,106,21.1&zoom=14&sort=hot",
    );

    const updated = mapFiltersReducer(
      mapFiltersReducer(DEFAULT_MAP_FILTERS, {
        type: "SET_CATEGORY",
        category: "CULTURE_HISTORY",
      }),
      { type: "SET_SORT", sort: "new" },
    );

    expect(buildMapClustersQuery(viewport, updated)).toBe(
      "bbox=105.7,20.9,106,21.1&zoom=14&category=CULTURE_HISTORY&sort=new",
    );
  });

  it("khóa bộ lọc trạng thái khi zoom < 14 và mở lọc chính xác khi zoom >= 14", () => {
    const atLowZoom = filterPinsByUnlockState(samplePins, "LOCKED", 13.5);
    expect(atLowZoom.statusFilterDisabled).toBe(true);
    expect(atLowZoom.disabledHint).toBe(STATUS_FILTER_DISABLED_HINT);
    expect(atLowZoom.pins).toHaveLength(3);

    const lockedOnly = filterPinsByUnlockState(samplePins, "LOCKED", 14);
    expect(lockedOnly.statusFilterDisabled).toBe(false);
    expect(lockedOnly.disabledHint).toBeNull();
    expect(lockedOnly.pins.map((p) => p.id)).toEqual([samplePins[0]?.id]);

    const unlockedAndOwn = filterPinsByUnlockState(samplePins, "UNLOCKED", 15.2);
    expect(unlockedAndOwn.statusFilterDisabled).toBe(false);
    expect(unlockedAndOwn.pins.map((p) => p.unlock_state)).toEqual(["UNLOCKED", "OWN"]);

    const allAtHighZoom = filterPinsByUnlockState(samplePins, "ALL", 16);
    expect(allAtHighZoom.pins).toHaveLength(3);
  });

  it("debounce 250ms và hủy request cũ qua AbortController khi khung nhìn/bộ lọc đổi liên tục", async () => {
    vi.useFakeTimers();

    const signals: AbortSignal[] = [];
    const queries: string[] = [];

    const controller = createDebouncedViewportFetcher(async (query, signal) => {
      queries.push(query);
      signals.push(signal);
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => {
          resolve({ mode: "province", clusters: [] });
        }, 100);
      });
    }, 250);

    const viewportA = {
      bbox: { minLng: 100, minLat: 6, maxLng: 118, maxLat: 24 },
      zoom: 5.2,
    };
    const viewportB = {
      bbox: { minLng: 105, minLat: 20, maxLng: 106, maxLat: 21 },
      zoom: 11,
    };

    const onSuccess = vi.fn();
    const onError = vi.fn();

    // Kéo nhanh hai lần trong 100ms → chỉ gửi 1 yêu cầu cho khung sau
    controller.schedule(viewportA, DEFAULT_MAP_FILTERS, { onSuccess, onError });
    vi.advanceTimersByTime(100);
    controller.schedule(viewportB, DEFAULT_MAP_FILTERS, { onSuccess, onError });
    vi.advanceTimersByTime(250);

    expect(queries).toHaveLength(1);
    expect(queries[0]).toContain("zoom=11");
    expect(signals[0]?.aborted).toBe(false);

    // Đổi bộ lọc khi request trước vẫn đang bay → phải hủy request cũ ngay
    controller.schedule(
      viewportB,
      { category: "LEGEND_MYSTERY", sort: "new" },
      { onSuccess, onError },
      true,
    );
    expect(signals[0]?.aborted).toBe(true);
    expect(queries).toHaveLength(2);
    expect(queries[1]).toContain("category=LEGEND_MYSTERY&sort=new");

    await vi.advanceTimersByTimeAsync(120);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();

    const parsed = parseMapClustersResponse({ mode: "pins", pins: samplePins, truncated: false });
    expect(parsed.mode).toBe("pins");
  });
});

// ============================================================================
// S2-04 · Cài đặt trình đọc 3 nền, 5 cỡ chữ, giãn dòng & nối nội dung
// ============================================================================
describe("S2-04 — useReaderPrefs, thay nội dung mở khóa & tuân thủ Phase 1A", () => {
  it("lưu/đọc bền vững đủ 3 nền (Giấy Dó / Sáng / Đêm Phố Cổ), 5 cỡ chữ và giãn dòng", () => {
    expect(READER_THEMES.giay_do.background).toBe("#F6F1E7");
    expect(READER_THEMES.sang.background).toBe("#FDFBF7");
    expect(READER_THEMES.dem_khuya.background).toBe("#14110F");
    expect(READER_FONT_SIZES).toEqual([16, 18, 20, 22, 24]);
    expect(READER_LINE_HEIGHT_MULTIPLIERS).toEqual([1.5, 1.65, 1.85]);

    const store = createStorage(createMemoryKeyValueStore());
    expect(loadReaderPrefs(store)).toEqual(DEFAULT_READER_PREFS);

    for (const theme of ["giay_do", "sang", "dem_khuya"] as const) {
      for (const fontSize of READER_FONT_SIZES) {
        const saved = saveReaderPrefs(store, {
          theme,
          fontSize,
          lineHeightMultiplier: 1.85,
        });
        expect(saved).toEqual({ theme, fontSize, lineHeightMultiplier: 1.85 });
        expect(loadReaderPrefs(store)).toEqual(saved);
      }
    }
  });

  it("kẹp cỡ chữ ngoài khoảng [16, 24] và không ném lỗi khi JSON trong bộ nhớ bị hỏng", () => {
    expect(clampReaderFontSize(10)).toBe(16);
    expect(clampReaderFontSize(15.9)).toBe(16);
    expect(clampReaderFontSize(32)).toBe(24);
    expect(clampReaderFontSize(Number.NaN)).toBe(18);

    const backend = createMemoryKeyValueStore();
    const store = createStorage(backend);

    for (const broken of ["{broken", "", "null", '{"theme":"invalid","fontSize":99}']) {
      backend.set(READER_PREFS_STORAGE_KEY, broken);
      const loaded = loadReaderPrefs(store);
      expect(loaded.theme).toBe("giay_do");
      if (broken.includes("99")) {
        expect(loaded.fontSize).toBe(24);
      } else {
        expect(loaded.fontSize).toBe(DEFAULT_READER_PREFS.fontSize);
      }
    }
  });

  it("không gọi /full khi LOCKED và thay nguyên bằng fullBody khi đọc thử kết thúc bằng '…'", () => {
    expect(shouldFetchFullStory("LOCKED")).toBe(false);
    expect(shouldFetchFullStory("UNLOCKED")).toBe(true);
    expect(shouldFetchFullStory("OWN")).toBe(true);

    const hookPreview = "Đêm thu năm ấy, ngọn đèn dầu trước cổng làng chợt tắt…";
    const fullBody =
      "Đêm thu năm ấy, ngọn đèn dầu trước cổng làng chợt tắt ngấm giữa cơn gió bấc tràn về qua mái đình cổ.";

    const whileLocked = resolveDisplayedStoryBody({
      hookPreview,
      fullBody,
      unlockState: "LOCKED",
    });
    expect(whileLocked.isFullBody).toBe(false);
    expect(whileLocked.text).toBe(hookPreview);

    const afterUnlock = resolveDisplayedStoryBody({
      hookPreview,
      fullBody,
      unlockState: "UNLOCKED",
    });
    expect(afterUnlock.isFullBody).toBe(true);
    expect(afterUnlock.text).toBe(fullBody);
    // Không ghép trùng đoạn mở đầu hay để sót dấu "…" giữa câu
    expect(afterUnlock.text.indexOf("Đêm thu năm ấy")).toBe(
      afterUnlock.text.lastIndexOf("Đêm thu năm ấy"),
    );
    expect(afterUnlock.text).not.toContain("tắt…");
  });

  it("ẩn danh tác giả đã xóa tài khoản, nhãn nguồn gốc đúng và tính khoảng cách trên máy", () => {
    expect(getAuthorDisplayName({ display_name: "Nguyễn Văn A", is_deleted: true })).toBe(
      ANONYMOUS_AUTHOR_NAME,
    );
    expect(canOpenAuthorProfile({ is_deleted: true })).toBe(false);
    expect(canOpenAuthorProfile({ is_deleted: false })).toBe(true);

    expect(getOriginBadgeLabel("REAL_HISTORICAL")).toBe("📜 Tư liệu");
    expect(getOriginBadgeLabel("ORAL_FOLKLORE")).toBe("🗣️ Lời đồn");
    expect(getOriginBadgeLabel("INSPIRED_FICTION")).toBe("✍️ Sáng tác");

    const near = computeDistanceToStory(
      { lat: 16.0544, lng: 108.2022 },
      { lat: 16.055, lng: 108.2022 },
      300,
    );
    expect(near?.isWithinUnlockRadius).toBe(true);
    expect(near?.label).toBe("Bạn đang ở ngay đây · Mở miễn phí");

    const far = computeDistanceToStory(
      { lat: 21.0285, lng: 105.8542 },
      { lat: 16.0544, lng: 108.2022 },
      300,
    );
    expect(far?.isWithinUnlockRadius).toBe(false);
    expect(far?.label).toContain("km");

    const mapsUrl = buildExternalMapsUrl(16.0544, 108.2022, "Cầu Rồng", "ios");
    expect(mapsUrl).toContain("16.0544,108.2022");
  });

  it("UnlockGate tuân thủ tuyệt đối Quy tắc 6 Phase 1A: chỉ 2 lựa chọn, không chứa chuỗi cấm", () => {
    const options = getPhase1AUnlockOptions({ unlockRadiusM: 300 });
    expect(options).toHaveLength(2);
    expect(options[0].id).toBe("gps_free");
    expect(options[1].id).toBe("dom_lua");
    expect(options[1].ctaLabel).toContain(`${BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa`);

    const unlockGateSource = readFileSync(
      join(__dirname, "..", "src", "features", "story", "UnlockGate.tsx"),
      "utf8",
    );
    const forbiddenPhase1BTerms = [
      "Xu Vàng",
      "xu vàng",
      "xu_vang",
      "VIP",
      "vip_pass",
      "Ngọc Kể",
      "ngọc kể",
      "ngoc_ke",
      "quảng cáo",
    ];
    for (const term of forbiddenPhase1BTerms) {
      expect(unlockGateSource, `UnlockGate.tsx chứa chuỗi cấm Phase 1A: ${term}`).not.toContain(
        term,
      );
    }
  });

  it("màn hình đọc app/story/[id].tsx nối đủ mở khóa /unlocks/remote, /unlocks/gps, tiến độ đọc và tương tác xã hội", () => {
    const storyRouteSource = readFileSync(
      join(__dirname, "..", "app", "story", "[id].tsx"),
      "utf8",
    );
    for (const requiredSymbol of [
      "/unlocks/remote",
      "/unlocks/gps",
      "/progress",
      "appPocketRepo",
      "getSharedApiClient",
      "ReactionBar",
      "BookmarkButton",
      "TwoTierComments",
      "ReportSheet",
      "ShareCardModal",
      "LocationRationaleSheet",
      "LocationBlockedSheet",
    ]) {
      expect(storyRouteSource, `app/story/[id].tsx thiếu ${requiredSymbol}`).toContain(
        requiredSymbol,
      );
    }
    expect(storyRouteSource).not.toContain("createApiClient");
    expect(storyRouteSource).not.toContain("StyleSheet.absoluteFillObject");
    expect(storyRouteSource).not.toContain("fontWeight");
  });
});
