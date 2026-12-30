import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSvgSubpaths } from "../src/three/three-bridge";

const TEST_DIR = fileURLToPath(new URL(".", import.meta.url));
const MOBILE_ROOT = join(TEST_DIR, "..");

interface CartographyData {
  readonly canvasSize: number;
  readonly bounds: {
    readonly minLng: number;
    readonly maxLng: number;
    readonly minLat: number;
    readonly maxLat: number;
  };
  readonly mercator: {
    readonly originX: number;
    readonly originY: number;
    readonly span: number;
  };
  readonly provinces: readonly {
    readonly code: string;
    readonly name: string;
    readonly cx: number;
    readonly cy: number;
    readonly d: string;
  }[];
  readonly sovereigntyIslands: readonly {
    readonly name: string;
    readonly group: string;
    readonly provinceCode: string;
    readonly lat: number;
    readonly lng: number;
  }[];
  readonly sovereigntyAnchors: readonly {
    readonly id: "hoang-sa" | "truong-sa";
    readonly nameVi: string;
    readonly provinceCode: string;
    readonly lat: number;
    readonly lng: number;
  }[];
}

interface DemGridData {
  readonly version: number;
  readonly projection: string;
  readonly rowOrder: string;
  readonly cols: number;
  readonly rows: number;
  readonly bounds: {
    readonly minLng: number;
    readonly maxLng: number;
    readonly minLat: number;
    readonly maxLat: number;
  };
  readonly mercator: {
    readonly originX: number;
    readonly originY: number;
    readonly span: number;
  };
  readonly minElevationM: number;
  readonly maxElevationM: number;
  readonly elevations: readonly number[];
}

function loadCartography(): CartographyData {
  return JSON.parse(
    readFileSync(join(MOBILE_ROOT, "src/features/map/cartography/vietnam-cartography.json"), "utf8"),
  ) as CartographyData;
}

function loadDemGrid(): DemGridData {
  return JSON.parse(
    readFileSync(join(MOBILE_ROOT, "src/features/map/cartography/vietnam-dem-grid.json"), "utf8"),
  ) as DemGridData;
}

const MAX_MERCATOR_LAT = 85.05112878;
const WORLD_SPAN = 100;

function lngLatToWorldXZ(lng: number, lat: number, carto: CartographyData) {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const mx = (lng + 180) / 360;
  const my = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
  const cx = ((mx - carto.mercator.originX) / carto.mercator.span) * carto.canvasSize;
  const cy = ((my - carto.mercator.originY) / carto.mercator.span) * carto.canvasSize;
  return {
    x: (cx / carto.canvasSize - 0.5) * WORLD_SPAN,
    z: (cy / carto.canvasSize - 0.5) * WORLD_SPAN,
  };
}

function sampleDemAsTerrainMesh(wx: number, wz: number, dem: DemGridData): number {
  const u = Math.max(0, Math.min(1, wx / WORLD_SPAN + 0.5));
  const v = Math.max(0, Math.min(1, wz / WORLD_SPAN + 0.5));
  const gx = u * (dem.cols - 1);
  const gz = v * (dem.rows - 1);
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const x1 = Math.min(dem.cols - 1, x0 + 1);
  const z1 = Math.min(dem.rows - 1, z0 + 1);
  const fx = gx - x0;
  const fz = gz - z0;
  const h00 = dem.elevations[z0 * dem.cols + x0] ?? 0;
  const h10 = dem.elevations[z0 * dem.cols + x1] ?? 0;
  const h01 = dem.elevations[z1 * dem.cols + x0] ?? 0;
  const h11 = dem.elevations[z1 * dem.cols + x1] ?? 0;
  const top = h00 * (1 - fx) + h10 * fx;
  const bot = h01 * (1 - fx) + h11 * fx;
  return top * (1 - fz) + bot * fz;
}

describe("TD-59 Regression — Geometry, DEM Alignment, WebGL Disposal & AR Props", () => {
  it("parseSvgSubpaths + THREE.ExtrudeGeometry dựng đủ 34 tỉnh/thành (gồm các tỉnh nhiều đảo 22, 31, 48, 56, 91) không NaN hay lỗi tam giác hóa", () => {
    const carto = loadCartography();
    expect(carto.provinces).toHaveLength(34);

    let totalMeshes = 0;
    for (const prov of carto.provinces) {
      const rings = parseSvgSubpaths(prov.d);
      expect(rings.length, `Tỉnh ${prov.code} (${prov.name}) không có vòng hợp lệ`).toBeGreaterThan(0);

      for (const ring of rings) {
        const shape = new THREE.Shape();
        for (let i = 0; i < ring.points.length; i += 1) {
          const pt = ring.points[i];
          if (!pt) continue;
          const wx = (pt[0] / carto.canvasSize - 0.5) * WORLD_SPAN;
          const wz = (pt[1] / carto.canvasSize - 0.5) * WORLD_SPAN;
          if (i === 0) shape.moveTo(wx, -wz);
          else shape.lineTo(wx, -wz);
        }
        const geom = new THREE.ExtrudeGeometry(shape, {
          depth: 0.34,
          bevelEnabled: false,
          curveSegments: 2,
        });
        const pos = geom.attributes.position;
        expect(pos.count).toBeGreaterThan(0);
        for (let v = 0; v < pos.count; v += 1) {
          expect(Number.isFinite(pos.getX(v))).toBe(true);
          expect(Number.isFinite(pos.getY(v))).toBe(true);
          expect(Number.isFinite(pos.getZ(v))).toBe(true);
        }
        geom.dispose();
        totalMeshes += 1;
      }
    }
    expect(totalMeshes).toBeGreaterThan(300);
  }, 15_000);

  it("BUG-1: vietnam-dem-grid.json (projection='web-mercator-aligned') phải khớp tọa độ Mercator của PlaneGeometry tại Hoàng Sa, Huế và Đà Nẵng", () => {
    const carto = loadCartography();
    const dem = loadDemGrid();
    expect(dem.projection).toBe("web-mercator-aligned");

    // Tại Hoàng Sa (111.6167, 16.5333), build-mobile-3d-data.mjs snap đỉnh đảo >= 12m,
    // nhưng vì lưới bị lấy mẫu tuyến tính (equirectangular) thay vì Web Mercator,
    // vị trí Mercator của Hoàng Sa rơi vào ô biển sâu (-128m).
    const hoangSaXZ = lngLatToWorldXZ(111.6167, 16.5333, carto);
    const hoangSaMeshElev = sampleDemAsTerrainMesh(hoangSaXZ.x, hoangSaXZ.z, dem);
    expect(hoangSaMeshElev).toBeGreaterThanOrEqual(0);

    // Tại Huế (107.5789, 16.4673) và Đà Nẵng (108.2275, 16.0611),
    // độ lệch vĩ độ ~0.215° (~24 km) làm cao độ lưới sai lệch hàng trăm mét so với cao độ thực tại tọa độ đó.
    const hueXZ = lngLatToWorldXZ(107.5789, 16.4673, carto);
    const hueMeshElev = sampleDemAsTerrainMesh(hueXZ.x, hueXZ.z, dem);
    expect(hueMeshElev).toBeLessThan(380);

    const daNangXZ = lngLatToWorldXZ(108.2275, 16.0611, carto);
    const daNangMeshElev = sampleDemAsTerrainMesh(daNangXZ.x, daNangXZ.z, dem);
    expect(daNangMeshElev).toBeLessThan(280);
  });

  describe("BUG-2: mountAr3DScene & mountMap3DScene phải dọn tài nguyên GPU (CanvasTexture, BufferGeometry, Material) khi cập nhật và dispose", () => {
    const noop = () => {};
    let origWindow: unknown;
    let origDocument: unknown;

    beforeEach(() => {
      origWindow = (globalThis as Record<string, unknown>).window;
      origDocument = (globalThis as Record<string, unknown>).document;

      const mockCtx2d = {
        clearRect: noop,
        beginPath: noop,
        arc: noop,
        fill: noop,
        stroke: noop,
        fillText: noop,
        fillRect: noop,
        strokeRect: noop,
        roundRect: noop,
        save: noop,
        restore: noop,
        translate: noop,
        scale: noop,
        measureText: (t: string) => ({ width: t.length * 10 }),
      };

      const makeElement = (tag: string): Record<string, unknown> => ({
        tagName: tag.toUpperCase(),
        width: 320,
        height: 112,
        clientWidth: 390,
        clientHeight: 844,
        style: {},
        getContext: () => mockCtx2d,
        appendChild: noop,
        remove: noop,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
        addEventListener: noop,
        removeEventListener: noop,
      });

      (globalThis as Record<string, unknown>).window = {
        devicePixelRatio: 1,
        innerWidth: 390,
        innerHeight: 844,
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: noop,
        addEventListener: noop,
        removeEventListener: noop,
      };
      (globalThis as Record<string, unknown>).document = {
        createElement: (tag: string) => makeElement(tag),
      };
    });

    afterEach(() => {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).document = origDocument;
      vi.resetModules();
      vi.restoreAllMocks();
    });

    function createHeadlessThreeStub() {
      const domEl = (globalThis as { document: { createElement: (t: string) => Record<string, unknown> } })
        .document.createElement("canvas");
      class FakeWebGLRenderer {
        domElement = domEl;
        outputColorSpace = "";
        setPixelRatio = noop;
        setSize = noop;
        setClearColor = noop;
        render = noop;
        dispose = noop;
      }
      return FakeWebGLRenderer;
    }

    it("mountAr3DScene không được rò rỉ CanvasTexture/BufferGeometry qua các lần cập nhật cảm biến và dispose()", async () => {
      const FakeRenderer = createHeadlessThreeStub();
      vi.doMock("three", async () => {
        const actual = await vi.importActual<typeof import("three")>("three");
        return {
          ...actual,
          WebGLRenderer: FakeRenderer,
        };
      });

      const threeMod = await import("three");
      const texDisposeSpy = vi.spyOn(threeMod.Texture.prototype, "dispose");
      const geoDisposeSpy = vi.spyOn(threeMod.BufferGeometry.prototype, "dispose");
      const { mountAr3DScene } = await import("../src/three/ar-3d-scene");

      const container = (globalThis as { document: { createElement: (t: string) => HTMLElement } })
        .document.createElement("div");

      const controller = mountAr3DScene({
        container,
        emitEvent: noop,
      });

      const beacons = Array.from({ length: 4 }, (_, idx) => ({
        storyId: `s-${idx}`,
        title: `Truyện ${idx}`,
        category: "CULTURE_HISTORY" as const,
        bearingDeg: idx * 90,
        distanceM: 120 + idx * 50,
        distanceLabel: `${120 + idx * 50} m`,
        unlocked: false,
      }));

      // 5 lần cập nhật cảm biến (120ms/lần) + dispose
      for (let i = 0; i < 5; i += 1) {
        controller.setState({
          mode: "radar",
          headingDeg: i * 15,
          pitchDeg: 5,
          styleMode: "night",
          reduceMotion: false,
          beacons,
        });
      }
      controller.dispose();

      // Tối thiểu các texture & geometry cũ bị thay thế/gỡ bỏ phải được dispose
      expect(texDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(4);
      expect(geoDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(4);
    });

    it("mountMap3DScene không được rò rỉ CanvasTexture/BufferGeometry qua các lần setState() ở chế độ province và dispose()", async () => {
      const FakeRenderer = createHeadlessThreeStub();
      vi.doMock("three", async () => {
        const actual = await vi.importActual<typeof import("three")>("three");
        return {
          ...actual,
          WebGLRenderer: FakeRenderer,
        };
      });

      const threeMod = await import("three");
      const texDisposeSpy = vi.spyOn(threeMod.Texture.prototype, "dispose");
      const geoDisposeSpy = vi.spyOn(threeMod.BufferGeometry.prototype, "dispose");
      const { mountMap3DScene } = await import("../src/three/map-3d-scene");

      const carto = loadCartography();
      const dem = loadDemGrid();
      const container = (globalThis as { document: { createElement: (t: string) => HTMLElement } })
        .document.createElement("div");

      const controller = mountMap3DScene({
        container,
        emitEvent: noop,
      });
      controller.setAtlas({
        canvasSize: carto.canvasSize,
        bounds: carto.bounds,
        mercator: carto.mercator,
        demGrid: dem,
        provinces: carto.provinces.slice(0, 3),
        neighbors: [],
        rivers: [],
        sovereigntyIslands: carto.sovereigntyIslands,
        sovereigntyAnchors: carto.sovereigntyAnchors,
      });

      const clusters = [
        { province_code: "01", name: "TP. Hà Nội", lat: 21.0285, lng: 105.8542, story_count: 5 },
        { province_code: "48", name: "TP. Đà Nẵng", lat: 16.0544, lng: 108.2022, story_count: 3 },
      ];

      for (let i = 0; i < 3; i += 1) {
        controller.setState({
          styleMode: i % 2 === 0 ? "night" : "day",
          pitchMode: "3d",
          reduceMotion: false,
          camera: { center: [105.8542, 21.0285], zoom: 6 + i, bearingDeg: 0, pitchDeg: 42 },
          mapLayers: {
            terrain3d: true,
            fogOfWar: true,
            lanternTrails: true,
            landmarks3d: true,
            sovereigntyLabels: true,
          },
          selectedProvinceCode: null,
          selectedPinId: null,
          dataMode: "province",
          provinceClusters: clusters,
        });
      }
      controller.dispose();

      // 3 lần setState() tạo ít nhất 6 CanvasTexture (2 cluster x 3 lần) & hàng chục geometries; tất cả phải được dọn khi thay thế/dispose.
      expect(texDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(4);
      expect(geoDisposeSpy.mock.calls.length).toBeGreaterThanOrEqual(10);
    });
  });

  it("BUG-3: ArExplorerModal phải ưu tiên chọn hiện vật theo initialProvinceCode khi không truyền initialArtifactId", () => {
    const src = readFileSync(join(MOBILE_ROOT, "src/features/ar/ArExplorerModal.tsx"), "utf8");
    // Default parameter `initialArtifactId = "den-long-hoi-an"` làm nhánh `else if (initialProvinceCode)` không bao giờ chạy được.
    const hasDeadBranchPattern =
      /initialArtifactId\s*=\s*"den-long-hoi-an"[\s\S]*?if\s*\(initialArtifactId\)\s*\{\s*setArtifactId\(initialArtifactId\);\s*\}\s*else if\s*\(initialProvinceCode\)/.test(
        src,
      );
    expect(
      hasDeadBranchPattern,
      "ArExplorerModal.tsx đặt default initialArtifactId='den-long-hoi-an' khiến nhánh else if (initialProvinceCode) bị che khuất hoàn toàn khi mở AR từ tỉnh khác (ví dụ Hà Nội mã '01')",
    ).toBe(false);
  });
});
