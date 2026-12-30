import { describe, expect, it } from "vitest";
import { DEMO_HOTSPOTS } from "../demo-data";
import {
  clampCameraPadding,
  computeFocusZoom,
  computeOverviewPadding,
  estimateViewportRadiusMeters,
  haversineDistanceMeters,
  isWithinVietnam,
  LT_CAMERA_PADDING,
  LT_DEFAULT_PRESET,
  LT_FOCUS_PITCH,
  LT_FOCUS_ZOOM,
  LT_FOCUS_ZOOM_MAX,
  LT_FOCUS_ZOOM_MIN,
  LT_OVERVIEW_BOUNDS,
  LT_OVERVIEW_PITCH,
  LT_PRESETS,
  LT_PROVINCE_INTERACT_MAX_ZOOM,
  resolveNearestPlaceLabel,
} from "./camera";

const HANOI = { lat: 21.0285, lng: 105.8542 };

function makeStoryRing(
  center: { lat: number; lng: number },
  count: number,
  offsetDeg: number,
): Array<{ lat: number; lng: number }> {
  const result: Array<{ lat: number; lng: number }> = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2;
    result.push({
      lat: center.lat + Math.sin(angle) * offsetDeg,
      lng: center.lng + Math.cos(angle) * offsetDeg,
    });
  }
  return result;
}

describe("map/camera — Focus zoom & presets Liêu Trai (§4.2)", () => {
  it("khai báo đúng hằng số camera và lấy tọa độ LT_PRESETS trực tiếp từ DEMO_HOTSPOTS", () => {
    expect(LT_FOCUS_ZOOM).toBe(11.2);
    expect(LT_FOCUS_ZOOM_MIN).toBe(10.2);
    expect(LT_FOCUS_ZOOM_MAX).toBe(11.8);
    expect(LT_FOCUS_PITCH).toBe(20);
    expect(LT_OVERVIEW_PITCH).toBe(0);
    expect(LT_CAMERA_PADDING).toEqual({ top: 122, bottom: 184, left: 24, right: 24 });
    expect(LT_OVERVIEW_BOUNDS).toEqual([
      [101.8, 6.4],
      [117.6, 23.6],
    ]);

    expect(LT_PRESETS.map((p) => p.id)).toEqual(["ha-noi", "hue", "da-lat", "tp-hcm"]);
    expect(LT_DEFAULT_PRESET.id).toBe("ha-noi");
    for (const preset of LT_PRESETS) {
      const spot = DEMO_HOTSPOTS.find((h) => h.id === preset.id);
      expect(spot).toBeDefined();
      expect(preset.lat).toBe(spot?.lat);
      expect(preset.lng).toBe(spot?.lng);
      expect(preset.provinceCode).toBe(spot?.provinceCode);
    }
  });

  it("giữ nguyên LT_FOCUS_ZOOM (11.2) khi mật độ truyện trong khung nhìn vừa đẹp (3..14)", () => {
    const stories = makeStoryRing(HANOI, 7, 0.015);
    const zoom = computeFocusZoom(HANOI, stories);
    expect(zoom).toBe(LT_FOCUS_ZOOM);
  });

  it("lùi zoom từng bước 0.5 tới LT_FOCUS_ZOOM_MIN (10.2) khi mật độ thấp (< 3 truyện)", () => {
    // 0 truyện → kẹp ở biên dưới 10.2
    expect(computeFocusZoom(HANOI, [])).toBe(LT_FOCUS_ZOOM_MIN);

    // 2 truyện gần tâm, không có truyện nào thêm → vẫn lùi hết về 10.2
    expect(computeFocusZoom(HANOI, makeStoryRing(HANOI, 2, 0.01))).toBe(LT_FOCUS_ZOOM_MIN);

    // 4 truyện nằm ở khoảng cách chỉ lọt vào sau 1 bước lùi (11.2 → 10.7)
    const r112 = estimateViewportRadiusMeters(HANOI.lat, 11.2);
    const r107 = estimateViewportRadiusMeters(HANOI.lat, 10.7);
    const midMeters = (r112 + r107) / 2;
    const midDeg = midMeters / 111_320;
    const storiesAtRing = makeStoryRing(HANOI, 4, midDeg);
    expect(computeFocusZoom(HANOI, storiesAtRing)).toBe(10.7);
  });

  it("tăng zoom từng bước 0.3 tới LT_FOCUS_ZOOM_MAX (11.8) khi mật độ dày (> 14 truyện)", () => {
    // 20 truyện dày đặc ngay sát tâm → tăng hết cỡ nhưng không vượt 11.8
    const denseStories = makeStoryRing(HANOI, 20, 0.005);
    expect(computeFocusZoom(HANOI, denseStories)).toBe(LT_FOCUS_ZOOM_MAX);

    // 10 truyện sát tâm + 8 truyện ở rìa giữa z=11.2 và z=11.5 → tăng đúng 1 bước lên 11.5
    const r115 = estimateViewportRadiusMeters(HANOI.lat, 11.5);
    const r112 = estimateViewportRadiusMeters(HANOI.lat, 11.2);
    const outerDeg = ((r115 + r112) / 2) / 111_320;
    const mixedStories = [
      ...makeStoryRing(HANOI, 10, 0.005),
      ...makeStoryRing(HANOI, 8, outerDeg),
    ];
    expect(computeFocusZoom(HANOI, mixedStories)).toBe(11.5);
  });

  it("kiểm tra lãnh thổ Việt Nam (gồm Hoàng Sa, Trường Sa) và nhãn tỉnh gần nhất trong 34 tỉnh", () => {
    expect(isWithinVietnam(21.0285, 105.8542)).toBe(true); // Hà Nội
    expect(isWithinVietnam(16.5333, 111.6167)).toBe(true); // Quần đảo Hoàng Sa
    expect(isWithinVietnam(9.65, 114.25)).toBe(true); // Quần đảo Trường Sa
    expect(isWithinVietnam(35.6762, 139.6503)).toBe(false); // Tokyo
    expect(isWithinVietnam(Number.NaN, 105.8)).toBe(false);

    expect(resolveNearestPlaceLabel(21.03, 105.85)).toBe("Hồ Gươm, Hà Nội");
    expect(resolveNearestPlaceLabel(16.0544, 108.2022)).toBe("TP. Đà Nẵng");
    expect(haversineDistanceMeters(HANOI, HANOI)).toBe(0);
    expect(haversineDistanceMeters(HANOI, { lat: 21.0385, lng: 105.8542 })).toBeGreaterThan(1000);

    const safePad = clampCameraPadding(LT_CAMERA_PADDING, { width: 320, height: 320 });
    expect(safePad.top + safePad.bottom).toBeLessThanOrEqual(Math.floor(320 * 0.52) + 1);

    // Toàn cảnh khung dọc hẹp gọn lề ngang hơn để Hoàng Sa / Trường Sa tách bạch bờ biển (PS-03)
    const mobileOverviewPad = computeOverviewPadding({ width: 402, height: 874 });
    expect(mobileOverviewPad.left).toBe(10);
    expect(mobileOverviewPad.right).toBe(10);
    expect(LT_PROVINCE_INTERACT_MAX_ZOOM).toBe(7.8);
  });
});
