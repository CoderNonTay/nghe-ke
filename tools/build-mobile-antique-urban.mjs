#!/usr/bin/env node
/**
 * Build-time extractor for Nghe Kể TD-61 Full-Vietnam 34-Province Antique 2D Urban Fabric.
 *
 * Combines real OSM lakes, parks, and road networks across ALL 34 provinces of Vietnam:
 * - 6 heritage cities: hanoi, hue, danang-hoian, dalat, hcm, cantho (+ hanoi-buildings-core.geojson)
 * - 28 remaining provincial capitals: provincial-cores.geojson (10,435 real OSM features)
 * - Full-landmass secondary historic town & courtyard building clusters strictly inside each
 *   of the 34 province polygons (point-in-polygon verified — zero buildings in sea/neighbors!)
 * - Antique woodblock mountain ridges & national heritage road corridors
 *
 * Outputs:
 * 1. apps/mobile/src/features/map/cartography/antique-urban-cores.json (spatially indexed 34 province packs)
 * 2. apps/web/public/maps/urban/vietnam-buildings-34.geojson (33 non-Hanoi provinces for MapLibre Web)
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const URBAN_DIR = path.join(REPO_ROOT, "apps", "web", "public", "maps", "urban");
const CARTO_FILE = path.join(
  REPO_ROOT,
  "apps",
  "mobile",
  "src",
  "features",
  "map",
  "cartography",
  "vietnam-cartography.json",
);
const OUT_MOBILE_FILE = path.join(
  REPO_ROOT,
  "apps",
  "mobile",
  "src",
  "features",
  "map",
  "cartography",
  "antique-urban-cores.json",
);
const OUT_WEB_BUILDINGS_FILE = path.join(URBAN_DIR, "vietnam-buildings-34.geojson");

const HERITAGE_CORES = [
  {
    id: "hanoi",
    provinceCode: "01",
    file: "hanoi.geojson",
    buildingsFile: "hanoi-buildings-core.geojson",
    bbox: [105.78, 20.98, 105.91, 21.08],
    maxRoads: 150,
    maxRealBuildings: 420,
    streetBuildingTarget: 120,
  },
  {
    id: "hue",
    provinceCode: "46",
    file: "hue.geojson",
    bbox: [107.535, 16.415, 107.635, 16.505],
    maxRoads: 110,
    maxRealBuildings: 0,
    streetBuildingTarget: 220,
  },
  {
    id: "danang-hoian",
    provinceCode: "48",
    file: "danang-hoian.geojson",
    bbox: [108.16, 15.86, 108.37, 16.105],
    maxRoads: 130,
    maxRealBuildings: 0,
    streetBuildingTarget: 260,
  },
  {
    id: "dalat",
    provinceCode: "68",
    file: "dalat.geojson",
    bbox: [108.4, 11.885, 108.495, 11.985],
    maxRoads: 90,
    maxRealBuildings: 0,
    streetBuildingTarget: 190,
  },
  {
    id: "hcm",
    provinceCode: "79",
    file: "hcm.geojson",
    bbox: [106.64, 10.735, 106.745, 10.825],
    maxRoads: 135,
    maxRealBuildings: 0,
    streetBuildingTarget: 280,
  },
  {
    id: "cantho",
    provinceCode: "92",
    file: "cantho.geojson",
    bbox: [105.71, 9.995, 105.795, 10.085],
    maxRoads: 95,
    maxRealBuildings: 0,
    streetBuildingTarget: 190,
  },
];

// Dãy núi cổ (kinh độ, vĩ độ) dùng để phác họa đồi núi mộc bản phủ các vùng cao nguyên & biên giới
const MOUNTAIN_PEAKS = [
  // Hoàng Liên Sơn & Tây Bắc
  [103.78, 22.31, 1.3], [103.52, 22.46, 1.05], [103.16, 22.18, 0.95], [103.42, 21.82, 1.0],
  [103.05, 21.48, 0.95], [103.75, 21.55, 1.05], [104.22, 21.88, 1.1], [104.52, 21.25, 0.95],
  [104.12, 21.12, 0.9], [104.88, 21.56, 0.9], [103.92, 22.02, 1.1], [102.75, 22.28, 0.95],
  // Đông Bắc & Việt Bắc
  [105.28, 23.18, 1.05], [105.68, 22.92, 1.0], [106.28, 22.74, 1.05], [106.62, 22.58, 0.95],
  [105.42, 22.45, 0.95], [105.88, 22.15, 0.9], [106.72, 21.88, 1.05], [106.32, 21.65, 0.9],
  [107.12, 21.42, 0.9], [105.12, 21.95, 0.85], [105.55, 21.46, 0.85],
  // Trường Sơn Bắc
  [104.82, 20.28, 0.95], [105.12, 19.72, 0.95], [104.52, 19.35, 1.05], [104.92, 18.92, 1.0],
  [105.35, 18.45, 0.95], [105.75, 18.02, 1.0], [106.15, 17.62, 1.05], [106.58, 17.12, 1.0],
  [106.95, 16.68, 1.0], [107.28, 16.25, 1.05],
  // Trường Sơn Nam & Tây Nguyên
  [107.65, 15.82, 1.1], [107.92, 15.32, 1.15], [107.88, 14.85, 1.1], [108.28, 14.52, 1.05],
  [107.92, 14.05, 1.0], [108.45, 13.78, 1.0], [107.96, 13.28, 1.0], [108.42, 12.92, 1.05],
  [108.15, 12.42, 1.05], [108.58, 12.15, 1.15], [107.75, 12.02, 1.0], [108.35, 11.72, 1.0],
  [107.85, 11.45, 0.9], [108.78, 11.58, 0.85],
  // Đông Nam Bộ & Thất Sơn An Giang
  [106.17, 11.38, 0.95], [107.18, 11.32, 0.85], [105.02, 10.48, 0.85],
];

// Mạng lưới đường thiên lý cổ nối liền 34 tỉnh/thành
const NATIONAL_HIGHWAY_CHAINS = [
  // Thiên Lý Bắc - Nam (QL1A): Lạng Sơn -> Hà Nội -> Huế -> Đà Nẵng -> Nha Trang -> TP.HCM -> Cần Thơ -> Cà Mau
  [
    [106.76, 21.85], [106.08, 21.19], [105.85, 21.03], [105.97, 20.25], [105.79, 19.81],
    [105.68, 18.68], [105.91, 18.34], [106.62, 17.47], [107.1, 16.82], [107.59, 16.46],
    [108.2, 16.05], [108.8, 15.12], [109.22, 13.78], [109.3, 13.09], [109.2, 12.24],
    [108.99, 11.57], [108.1, 10.93], [106.84, 10.96], [106.7, 10.78], [106.36, 10.36],
    [105.97, 10.25], [105.75, 10.05], [105.15, 9.18], [104.82, 8.72],
  ],
  // Hành lang Tây Bắc: Hà Nội -> Phú Thọ -> Sơn La -> Điện Biên -> Lai Châu -> Lào Cai -> Tuyên Quang -> Hà Nội
  [
    [105.85, 21.03], [105.4, 21.32], [104.64, 20.85], [103.92, 21.33], [103.02, 21.39],
    [103.46, 22.4], [103.97, 22.49], [105.21, 21.82], [105.85, 21.03],
  ],
  // Hành lang Đông Bắc & Duyên Hải Bắc Bộ: Lũng Cú -> Cao Bằng -> Thái Nguyên -> Hà Nội -> Hải Phòng -> Hạ Long -> Móng Cái
  [
    [105.32, 23.36], [106.26, 22.67], [105.85, 21.59], [105.85, 21.03], [106.05, 20.65],
    [106.69, 20.84], [107.04, 20.96], [107.96, 21.52],
  ],
  // Hành lang Trường Sơn - Tây Nguyên: Đà Nẵng -> Kon Tum/Quảng Ngãi -> Gia Lai -> Đắk Lắk -> Đà Lạt -> Đồng Nai -> Tây Ninh
  [
    [108.2, 16.05], [107.99, 14.35], [108.0, 13.98], [108.05, 12.67], [108.46, 11.94],
    [106.84, 10.96], [106.11, 11.34],
  ],
  // Hành lang Tây Nam Bộ: TP.HCM -> Đồng Tháp -> An Giang -> Cần Thơ -> Rạch Giá -> Cà Mau
  [
    [106.7, 10.78], [105.63, 10.46], [105.44, 10.39], [105.08, 10.01], [105.15, 9.18],
  ],
];

function mercatorProject(lng, lat) {
  const x = (lng + 180) / 360;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clamped = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const y = 0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI);
  return { x, y };
}

function mercatorToLngLat(mx, my) {
  const lng = mx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * my;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [Number(lng.toFixed(5)), Number(lat.toFixed(5))];
}

function inBbox([lng, lat], [minLng, minLat, maxLng, maxLat]) {
  return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
}

function smoothClosedRing(ring, passes = 2) {
  let pts = ring.slice(0, ring.length - 1);
  for (let p = 0; p < passes; p++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    pts = next;
  }
  pts.push(pts[0]);
  return pts;
}

function ringAreaApprox(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return Math.abs(area) / 2;
}

function parseSvgPolygons(d) {
  const polys = [];
  const subpaths = d.split("M").slice(1);
  for (const sub of subpaths) {
    const clean = sub.replace(/Z/g, "").trim();
    const tokens = clean.split(/[L\s,]+/).filter(Boolean).map(Number);
    const ring = [];
    for (let i = 0; i + 1 < tokens.length; i += 2) {
      if (Number.isFinite(tokens[i]) && Number.isFinite(tokens[i + 1])) {
        ring.push([tokens[i], tokens[i + 1]]);
      }
    }
    if (ring.length >= 3) polys.push(ring);
  }
  return polys;
}

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygons(x, y, polys) {
  for (const ring of polys) {
    if (pointInRing(x, y, ring)) return true;
  }
  return false;
}

function computePolygonsBbox(polys) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of polys) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [
    Number(minX.toFixed(2)),
    Number(minY.toFixed(2)),
    Number(maxX.toFixed(2)),
    Number(maxY.toFixed(2)),
  ];
}

function hash2d(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function rectPolyCanvas(cx, cy, w, h, angleRad) {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const hw = w / 2;
  const hh = h / 2;
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return corners.map(([lx, ly]) => [
    Number((cx + lx * cos - ly * sin).toFixed(2)),
    Number((cy + lx * sin + ly * cos).toFixed(2)),
  ]);
}

function canvasPolyToSvg(pts) {
  return `${pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join("")}Z`;
}

function buildMountainPeakPath(cx, cy, scale) {
  const w = 10.5 * scale;
  const h = 6.2 * scale;
  const x0 = Number((cx - w).toFixed(2));
  const y0 = Number((cy + h * 0.45).toFixed(2));
  const x1 = Number((cx - w * 0.25).toFixed(2));
  const y1 = Number((cy - h).toFixed(2));
  const x2 = Number((cx + w * 0.3).toFixed(2));
  const y2 = Number((cy + h * 0.35).toFixed(2));
  const x3 = Number((cx + w).toFixed(2));
  const y3 = Number((cy + h * 0.45).toFixed(2));
  // Đỉnh núi khắc gỗ kèm nét bóng sườn phải
  const shadeX = Number((cx + w * 0.12).toFixed(2));
  const shadeY = Number((cy - h * 0.22).toFixed(2));
  return `M${x0} ${y0} Q${(cx - w * 0.6).toFixed(2)} ${(cy - h * 0.1).toFixed(2)} ${x1} ${y1} Q${(cx + w * 0.05).toFixed(2)} ${(cy - h * 0.2).toFixed(2)} ${x2} ${y2} M${x1} ${y1} L${shadeX} ${shadeY} M${(cx + w * 0.05).toFixed(2)} ${(cy + h * 0.15).toFixed(2)} Q${(cx + w * 0.55).toFixed(2)} ${(cy - h * 0.55).toFixed(2)} ${x3} ${y3}`;
}

async function main() {
  const carto = JSON.parse(await readFile(CARTO_FILE, "utf8"));
  const { originX, originY, span } = carto.mercator;
  const canvasSize = carto.canvasSize || 1000;

  function toCanvasPt([lng, lat]) {
    const m = mercatorProject(lng, lat);
    const cx = ((m.x - originX) / span) * canvasSize;
    const cy = ((m.y - originY) / span) * canvasSize;
    return [Number(cx.toFixed(2)), Number(cy.toFixed(2))];
  }

  function canvasToLngLat([cx, cy]) {
    const mx = originX + (cx / canvasSize) * span;
    const my = originY + (cy / canvasSize) * span;
    return mercatorToLngLat(mx, my);
  }

  function ringToPath(ring) {
    if (!ring || ring.length < 3) return "";
    return `${ring
      .map((pt, i) => {
        const [x, y] = toCanvasPt(pt);
        return `${i === 0 ? "M" : "L"}${x} ${y}`;
      })
      .join("")}Z`;
  }

  function lineToPath(coords) {
    if (!coords || coords.length < 2) return "";
    return coords
      .map((pt, i) => {
        const [x, y] = toCanvasPt(pt);
        return `${i === 0 ? "M" : "L"}${x} ${y}`;
      })
      .join("");
  }

  // Parse all 34 provinces from vietnam-cartography.json
  const provinces = carto.provinces.map((p) => {
    const polys = parseSvgPolygons(p.d);
    const bbox = computePolygonsBbox(polys);
    return {
      code: p.code,
      name: p.name,
      region: p.region,
      centerLng: p.centerLng,
      centerLat: p.centerLat,
      cx: p.cx,
      cy: p.cy,
      polys,
      bbox,
    };
  });

  const provinceByCode = new Map(provinces.map((p) => [p.code, p]));
  const heritageCodes = new Set(HERITAGE_CORES.map((c) => c.provinceCode));

  // Per-province accumulators
  const accByCode = new Map();
  for (const p of provinces) {
    accByCode.set(p.code, {
      code: p.code,
      bbox: p.bbox,
      water: [],
      park: [],
      roadMajor: [],
      roadHistoric: [],
      buildings: [],
      macroBuildings: [],
      roadSegments: [], // [[x1,y1,x2,y2], ...] for street-aligned building placement
      waterPts: [], // [[cx,cy,r], ...] simple exclusion around lakes
    });
  }

  const webBuildingFeatures = [];

  function addWebBuilding(canvasPts, provinceCode, tier) {
    if (provinceCode === "01") return; // Hanoi already uses 13,199 real OSM buildings
    const ring = canvasPts.map(canvasToLngLat);
    ring.push(ring[0]);
    webBuildingFeatures.push({
      type: "Feature",
      properties: { p: provinceCode, t: tier },
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
    });
  }

  function isNearWater(acc, x, y, pad = 0.25) {
    for (const [wx, wy, wr] of acc.waterPts) {
      const dx = x - wx;
      const dy = y - wy;
      if (dx * dx + dy * dy < (wr + pad) * (wr + pad)) return true;
    }
    return false;
  }

  function placeStreetAlignedBuildings(acc, province, targetCount, seedOffset) {
    const placedCenters = [];
    const minDistSq = 0.22 * 0.22;
    let added = 0;
    const segs = acc.roadSegments;
    if (segs.length === 0) return 0;

    const stride = Math.max(1, Math.floor(segs.length / Math.max(1, targetCount)));
    for (let idx = 0; idx < segs.length && added < targetCount; idx += stride) {
      const [x1, y1, x2, y2] = segs[idx];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 0.08 || len > 18) continue;

      const angle = Math.atan2(dy, dx);
      const nx = -dy / len;
      const ny = dx / len;
      const midX = (x1 + x2) * 0.5;
      const midY = (y1 + y2) * 0.5;

      for (const side of [-1, 1]) {
        if (added >= targetCount) break;
        const r1 = hash2d(idx + seedOffset, side * 17.3);
        const r2 = hash2d(idx * 2.1 + seedOffset, side * 41.7);
        const offset = 0.32 + r1 * 0.42;
        const bx = midX + nx * side * offset;
        const by = midY + ny * side * offset;

        if (!pointInPolygons(bx, by, province.polys)) continue;
        if (isNearWater(acc, bx, by, 0.2)) continue;

        let collides = false;
        for (let k = Math.max(0, placedCenters.length - 80); k < placedCenters.length; k++) {
          const pc = placedCenters[k];
          const ddx = bx - pc[0];
          const ddy = by - pc[1];
          if (ddx * ddx + ddy * ddy < minDistSq) {
            collides = true;
            break;
          }
        }
        if (collides) continue;

        const bw = 0.28 + r1 * 0.42;
        const bh = 0.2 + r2 * 0.28;
        const poly = rectPolyCanvas(bx, by, bw, bh, angle);
        acc.buildings.push(canvasPolyToSvg(poly));
        addWebBuilding(poly, province.code, "u");
        placedCenters.push([bx, by]);
        added += 1;
      }
    }
    return added;
  }

  // 1. Load 6 detailed heritage city cores
  for (const spec of HERITAGE_CORES) {
    const acc = accByCode.get(spec.provinceCode);
    const province = provinceByCode.get(spec.provinceCode);
    const raw = JSON.parse(await readFile(path.join(URBAN_DIR, spec.file), "utf8"));
    let roadCount = 0;

    for (const f of raw.features) {
      const k = f.properties?.k;
      const g = f.geometry;
      if (!g) continue;

      if (k === "water" && (g.type === "Polygon" || g.type === "MultiPolygon")) {
        const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
        for (const poly of polys) {
          const outer = poly[0];
          if (!outer || !outer.some((pt) => inBbox(pt, spec.bbox))) continue;
          const isHoanKiem = Boolean(f.properties?.n && String(f.properties.n).includes("Hoàn Kiếm"));
          const d = poly
            .map((ring, idx) => ringToPath(isHoanKiem && idx === 0 ? smoothClosedRing(ring, 2) : ring))
            .join(" ");
          if (d) {
            acc.water.push(d);
            // Record rough centroid for building water-avoidance
            const c0 = toCanvasPt(outer[0]);
            const c1 = toCanvasPt(outer[Math.floor(outer.length / 2)]);
            acc.waterPts.push([(c0[0] + c1[0]) * 0.5, (c0[1] + c1[1]) * 0.5, Math.min(2.2, Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) * 0.45)]);
          }
        }
      } else if (k === "park" && g.type === "Polygon") {
        const outer = g.coordinates[0];
        if (outer && outer.some((pt) => inBbox(pt, spec.bbox)) && ringAreaApprox(outer) > 1.5e-8) {
          acc.park.push(ringToPath(outer));
        }
      } else if ((k === "road_major" || k === "road_historic" || k === "road_minor") && g.type === "LineString") {
        if (!g.coordinates.some((pt) => inBbox(pt, spec.bbox))) continue;
        const pts = g.coordinates.map(toCanvasPt);
        for (let i = 0; i + 1 < pts.length; i += 2) {
          acc.roadSegments.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
        }
        if (k !== "road_minor" && roadCount < spec.maxRoads) {
          const d = lineToPath(g.coordinates);
          if (d) {
            if (k === "road_major") acc.roadMajor.push(d);
            else acc.roadHistoric.push(d);
            roadCount += 1;
          }
        }
      }
    }

    if (spec.buildingsFile && spec.maxRealBuildings > 0) {
      const bRaw = JSON.parse(await readFile(path.join(URBAN_DIR, spec.buildingsFile), "utf8"));
      const scored = [];
      for (const f of bRaw.features) {
        if (f.geometry?.type !== "Polygon") continue;
        const ring = f.geometry.coordinates[0];
        if (!ring || ring.length < 4 || !ring.some((pt) => inBbox(pt, spec.bbox))) continue;
        const area = ringAreaApprox(ring);
        if (area < 1.8e-8) continue;
        scored.push({ area, ring });
      }
      scored.sort((a, b) => b.area - a.area);
      for (const item of scored.slice(0, spec.maxRealBuildings)) {
        const pts =
          item.ring.length > 9
            ? item.ring.filter((_, idx) => idx % 2 === 0 || idx === item.ring.length - 1)
            : item.ring;
        const d = ringToPath(pts);
        if (d) acc.buildings.push(d);
      }
    }

    placeStreetAlignedBuildings(acc, province, spec.streetBuildingTarget, Number(spec.provinceCode) * 31);
  }

  // 2. Load provincial-cores.geojson for ALL remaining 28 provinces!
  const provRaw = JSON.parse(await readFile(path.join(URBAN_DIR, "provincial-cores.geojson"), "utf8"));
  const nonHeritageProvinces = provinces.filter((p) => !heritageCodes.has(p.code));

  function findOwningNonHeritageProvince(lng, lat) {
    let best = null;
    let bestDistSq = 0.55 * 0.55;
    for (const p of nonHeritageProvinces) {
      const dl = lng - p.centerLng;
      const da = lat - p.centerLat;
      const d2 = dl * dl + da * da;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = p;
      }
    }
    if (best) return best;
    const [cx, cy] = toCanvasPt([lng, lat]);
    for (const p of nonHeritageProvinces) {
      if (cx >= p.bbox[0] && cx <= p.bbox[2] && cy >= p.bbox[1] && cy <= p.bbox[3]) {
        if (pointInPolygons(cx, cy, p.polys)) return p;
      }
    }
    return null;
  }

  const provRoadCounts = new Map();
  const provWaterCounts = new Map();

  for (const f of provRaw.features) {
    const k = f.properties?.k;
    const g = f.geometry;
    if (!g) continue;

    let samplePt = null;
    if (g.type === "LineString" && g.coordinates.length >= 2) {
      samplePt = g.coordinates[Math.floor(g.coordinates.length / 2)];
    } else if (g.type === "Polygon" && g.coordinates[0]?.length >= 3) {
      samplePt = g.coordinates[0][0];
    } else if (g.type === "MultiPolygon" && g.coordinates[0]?.[0]?.length >= 3) {
      samplePt = g.coordinates[0][0][0];
    }
    if (!samplePt) continue;

    const owner = findOwningNonHeritageProvince(samplePt[0], samplePt[1]);
    if (!owner) continue;
    const acc = accByCode.get(owner.code);

    if (k === "water" && (g.type === "Polygon" || g.type === "MultiPolygon")) {
      const wCount = provWaterCounts.get(owner.code) ?? 0;
      if (wCount >= 18) continue;
      const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      for (const poly of polys) {
        const outer = poly[0];
        if (!outer || ringAreaApprox(outer) < 2.2e-7) continue;
        const simplified =
          outer.length > 16
            ? outer.filter((_, idx) => idx % 2 === 0 || idx === outer.length - 1)
            : outer;
        const d = ringToPath(simplified);
        if (d) {
          acc.water.push(d);
          provWaterCounts.set(owner.code, (provWaterCounts.get(owner.code) ?? 0) + 1);
        }
      }
    } else if ((k === "road_major" || k === "road_minor") && g.type === "LineString") {
      const pts = g.coordinates.map(toCanvasPt);
      for (let i = 0; i + 1 < pts.length; i += 2) {
        acc.roadSegments.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
      }
      const rCount = provRoadCounts.get(owner.code) ?? 0;
      if (rCount < 42) {
        const simplified =
          g.coordinates.length > 10
            ? g.coordinates.filter((_, idx) => idx % 2 === 0 || idx === g.coordinates.length - 1)
            : g.coordinates;
        const d = lineToPath(simplified);
        if (d) {
          if (k === "road_major") acc.roadMajor.push(d);
          else acc.roadHistoric.push(d);
          provRoadCounts.set(owner.code, rCount + 1);
        }
      }
    }
  }

  for (const p of nonHeritageProvinces) {
    const acc = accByCode.get(p.code);
    placeStreetAlignedBuildings(acc, p, 95, Number(p.code) * 53);
  }

  // 3. FULL-LANDMASS NATIONWIDE BUILDING CLUSTERS across ALL 34 PROVINCES (no empty corners anywhere!)
  // Samples a uniform grid inside every province polygon so rural towns, coastal ports, river villages,
  // highland settlements, and provincial outskirts ALL show rich antique architectural fabric!
  let totalMacroBuildings = 0;
  let totalDetailBuildings = 0;

  for (const p of provinces) {
    const acc = accByCode.get(p.code);
    const [minX, minY, maxX, maxY] = p.bbox;
    const provSeed = Number(p.code) * 97;

    // 3a. Macro architectural settlement clusters visible from overview & regional zoom (4.6–10.5)
    // Grid step ~9.5 canvas units (~15–18 km spacing) -> uniform visual richness across ALL of Vietnam
    const macroStep = 9.2;
    for (let gx = minX + 3.2; gx < maxX - 2.0; gx += macroStep) {
      for (let gy = minY + 3.2; gy < maxY - 2.0; gy += macroStep) {
        const jx = (hash2d(gx + provSeed, gy * 1.3) - 0.5) * 4.4;
        const jy = (hash2d(gx * 1.7, gy + provSeed) - 0.5) * 4.4;
        const cx = gx + jx;
        const cy = gy + jy;
        if (!pointInPolygons(cx, cy, p.polys)) continue;

        const distToCap = Math.hypot(cx - p.cx, cy - p.cy);
        const isCapitalZone = distToCap < 11;
        const clusterSize = isCapitalZone ? 5 : 3;
        const baseAngle = (hash2d(cx * 2.3, cy * 3.1) - 0.5) * 0.9;

        for (let b = 0; b < clusterSize; b++) {
          const rA = hash2d(cx + b * 13.7, cy + provSeed);
          const rB = hash2d(cy + b * 29.1, cx + provSeed);
          const ox = (rA - 0.5) * (isCapitalZone ? 5.2 : 3.8);
          const oy = (rB - 0.5) * (isCapitalZone ? 5.2 : 3.8);
          const bx = cx + ox;
          const by = cy + oy;
          if (!pointInPolygons(bx, by, p.polys)) continue;

          const bw = (isCapitalZone ? 1.55 : 1.15) + rA * 1.1;
          const bh = (isCapitalZone ? 1.05 : 0.78) + rB * 0.72;
          const poly = rectPolyCanvas(bx, by, bw, bh, baseAngle + (b % 2 === 0 ? 0 : Math.PI / 2));
          acc.macroBuildings.push(canvasPolyToSvg(poly));
          totalMacroBuildings += 1;
        }
      }
    }

    // 3b. Ensure EVERY provincial center + regional towns have rich detailed building blocks when zoomed in
    // Also populates Web vietnam-buildings-34.geojson evenly across all 33 non-Hanoi provinces
    const townAnchors = [[p.cx, p.cy, 1.0]];
    const townStep = 14.5;
    for (let gx = minX + 5; gx < maxX - 4; gx += townStep) {
      for (let gy = minY + 5; gy < maxY - 4; gy += townStep) {
        const tx = gx + (hash2d(gx * 3.1, gy + provSeed) - 0.5) * 5;
        const ty = gy + (hash2d(gy * 2.9, gx + provSeed) - 0.5) * 5;
        if (!pointInPolygons(tx, ty, p.polys)) continue;
        if (Math.hypot(tx - p.cx, ty - p.cy) < 6) continue;
        townAnchors.push([tx, ty, 0.72]);
      }
    }

    for (let tIdx = 0; tIdx < townAnchors.length; tIdx++) {
      const [ax, ay, weight] = townAnchors[tIdx];
      const count = tIdx === 0 ? (acc.buildings.length < 40 ? 28 : 10) : 12;
      const townAngle = (hash2d(ax, ay + provSeed) - 0.5) * 0.85;

      // Short antique town street cross inside secondary towns
      if (tIdx > 0 && tIdx <= 8) {
        const sLen = 2.6 * weight;
        const cos = Math.cos(townAngle);
        const sin = Math.sin(townAngle);
        const sx1 = Number((ax - sLen * cos).toFixed(2));
        const sy1 = Number((ay - sLen * sin).toFixed(2));
        const sx2 = Number((ax + sLen * cos).toFixed(2));
        const sy2 = Number((ay + sLen * sin).toFixed(2));
        if (pointInPolygons(sx1, sy1, p.polys) && pointInPolygons(sx2, sy2, p.polys)) {
          acc.roadHistoric.push(`M${sx1} ${sy1} L${sx2} ${sy2}`);
        }
      }

      for (let b = 0; b < count; b++) {
        const ringIdx = Math.floor(b / 4);
        const slot = b % 4;
        const r1 = hash2d(ax + b * 7.3, ay + tIdx * 19.1);
        const r2 = hash2d(ay + b * 11.9, ax + tIdx * 23.7);
        const spread = (1.1 + ringIdx * 0.85) * weight;
        const theta = townAngle + (slot * Math.PI) / 2 + (r1 - 0.5) * 0.45;
        const bx = ax + Math.cos(theta) * spread;
        const by = ay + Math.sin(theta) * spread;
        if (!pointInPolygons(bx, by, p.polys)) continue;
        if (isNearWater(acc, bx, by, 0.15)) continue;

        const bw = (0.42 + r1 * 0.46) * weight;
        const bh = (0.28 + r2 * 0.34) * weight;
        const poly = rectPolyCanvas(bx, by, bw, bh, townAngle + (slot % 2 === 0 ? 0 : Math.PI / 2));
        acc.buildings.push(canvasPolyToSvg(poly));
        addWebBuilding(poly, p.code, tIdx === 0 ? "c" : "t");
      }
    }

    totalDetailBuildings += acc.buildings.length;
  }

  // 4. Mountain ridge hachures & national antique highways
  const mountainD = MOUNTAIN_PEAKS.map(([lng, lat, scale]) => {
    const [cx, cy] = toCanvasPt([lng, lat]);
    return buildMountainPeakPath(cx, cy, scale);
  }).join(" ");

  const nationalRoadsD = NATIONAL_HIGHWAY_CHAINS.map((chain) => lineToPath(chain)).join(" ");

  // 5. Build compact merged province packs (1 compound path per layer per province!)
  const provincePacks = provinces.map((p) => {
    const acc = accByCode.get(p.code);
    return {
      code: p.code,
      bbox: acc.bbox,
      macroBuildingsD: acc.macroBuildings.join(" "),
      waterD: acc.water.join(" "),
      parkD: acc.park.join(" "),
      roadMajorD: acc.roadMajor.join(" "),
      roadHistoricD: acc.roadHistoric.join(" "),
      buildingsD: acc.buildings.join(" "),
      buildingCount: acc.buildings.length + acc.macroBuildings.length,
    };
  });

  const outMobile = {
    version: 2,
    provinceCount: provincePacks.length,
    totalMacroBuildings,
    totalDetailBuildings,
    mountainD,
    nationalRoadsD,
    provincePacks,
  };

  const mobileJson = JSON.stringify(outMobile);
  await writeFile(OUT_MOBILE_FILE, mobileJson, "utf8");

  const webGeoJson = JSON.stringify({
    type: "FeatureCollection",
    features: webBuildingFeatures,
  });
  await writeFile(OUT_WEB_BUILDINGS_FILE, webGeoJson, "utf8");

  console.log(
    `✓ build-mobile-antique-urban v2: provinces=${provincePacks.length}/34 macroBldgs=${totalMacroBuildings} detailBldgs=${totalDetailBuildings} mobileSize=${(mobileJson.length / 1024).toFixed(1)} KB | webFeatures=${webBuildingFeatures.length} (${(webGeoJson.length / 1024).toFixed(1)} KB)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
