#!/usr/bin/env node
/**
 * NGHE KỂ — Bộ sinh dữ liệu địa hình & thềm lục địa 3D ngoại tuyến (100% deterministic, 0 network calls).
 *
 * Đầu vào nội bộ repo:
 *  - apps/web/public/maps/vietnam-34.geojson
 *  - apps/web/public/maps/vietnam-geography.geojson
 *  - apps/mobile/src/features/map/cartography/vietnam-cartography.json
 *
 * Đầu ra tĩnh:
 *  - apps/mobile/src/features/map/cartography/vietnam-dem-grid.json
 *  - apps/web/public/maps/vietnam-dem-grid.json
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const GEOJSON_34_PATH = path.join(REPO_ROOT, "apps/web/public/maps/vietnam-34.geojson");
const GEOGRAPHY_PATH = path.join(REPO_ROOT, "apps/web/public/maps/vietnam-geography.geojson");
const CARTOGRAPHY_PATH = path.join(
  REPO_ROOT,
  "apps/mobile/src/features/map/cartography/vietnam-cartography.json",
);

const MOBILE_OUT_PATH = path.join(
  REPO_ROOT,
  "apps/mobile/src/features/map/cartography/vietnam-dem-grid.json",
);
const WEB_OUT_PATH = path.join(REPO_ROOT, "apps/web/public/maps/vietnam-dem-grid.json");

const COLS = 80;
const ROWS = 108;
const MAX_MERCATOR_LAT = 85.05112878;

function mercatorToLngLat(mx, my) {
  const lng = mx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * my;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lng, lat };
}

function lngLatToMercator(lng, lat) {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const mx = (lng + 180) / 360;
  const my = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
  return { mx, my };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygonRings(lng, lat, rings) {
  if (!rings || rings.length === 0) return false;
  if (!pointInRing(lng, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i += 1) {
    if (pointInRing(lng, lat, rings[i])) return false;
  }
  return true;
}

function computeBbox(rings) {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const ring of rings) {
    for (const pt of ring) {
      if (pt[0] < minLng) minLng = pt[0];
      if (pt[0] > maxLng) maxLng = pt[0];
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
  }
  return { minLng, maxLng, minLat, maxLat };
}

function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-14) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const ex = px - projX;
  const ey = py - projY;
  return ex * ex + ey * ey;
}

function minDistanceToPolylinesDeg(lng, lat, polylines) {
  let minDistSq = Infinity;
  for (const line of polylines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const a = line[i];
      const b = line[i + 1];
      const dSq = pointToSegmentDistSq(lng, lat, a[0], a[1], b[0], b[1]);
      if (dSq < minDistSq) minDistSq = dSq;
    }
  }
  return Math.sqrt(minDistSq);
}

/**
 * Nhiễu địa hình tất định đa tầng (không dùng ngẫu nhiên).
 */
function deterministicFbm(lng, lat) {
  const x = lng * 1.37 + 0.41;
  const y = lat * 1.53 - 0.29;
  const n1 = Math.sin(x * 2.1 + Math.cos(y * 1.9)) * Math.cos(y * 2.3 - Math.sin(x * 1.7));
  const n2 = 0.5 * Math.sin(x * 4.7 - y * 3.9 + 1.1) * Math.cos(y * 5.1 + x * 3.3);
  const n3 = 0.25 * Math.sin(x * 9.3 + y * 8.1 - 0.7);
  return (n1 + n2 + n3) / 1.75;
}

function ellipticalGaussian(lng, lat, centerLng, centerLat, sigmaLng, sigmaLat, angleDeg = 0) {
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const dx = lng - centerLng;
  const dy = lat - centerLat;
  const rx = dx * cosA + dy * sinA;
  const ry = -dx * sinA + dy * cosA;
  const distSq = (rx * rx) / (sigmaLng * sigmaLng) + (ry * ry) / (sigmaLat * sigmaLat);
  return Math.exp(-0.5 * distSq);
}

// Các dãy núi, cao nguyên và đồng bằng đặc trưng của Việt Nam (tất định)
const MOUNTAIN_GAUSSIANS = [
  // Hoàng Liên Sơn / Phan Xi Păng (lên tới 3.143 m)
  { lng: 103.775, lat: 22.3033, amp: 2780, sLng: 0.42, sLat: 0.78, angle: -34 },
  // Khối núi Tây Bắc (Điện Biên – Lai Châu – Sơn La)
  { lng: 103.12, lat: 22.15, amp: 1450, sLng: 0.65, sLat: 0.75, angle: -28 },
  { lng: 104.25, lat: 21.45, amp: 1180, sLng: 0.62, sLat: 0.55, angle: -35 },
  // Đông Bắc / Cao nguyên đá Hà Giang – Cao Bằng – Mẫu Sơn
  { lng: 105.32, lat: 23.08, amp: 1520, sLng: 0.65, sLat: 0.52, angle: 12 },
  { lng: 106.25, lat: 22.66, amp: 1050, sLng: 0.68, sLat: 0.48, angle: 18 },
  { lng: 106.95, lat: 21.85, amp: 1120, sLng: 0.45, sLat: 0.36, angle: 24 },
  // Bắc Trường Sơn (Thanh Hóa – Nghệ An – Hà Tĩnh – Quảng Trị)
  { lng: 104.58, lat: 19.35, amp: 1620, sLng: 0.52, sLat: 0.92, angle: -32 },
  { lng: 105.45, lat: 18.25, amp: 1260, sLng: 0.48, sLat: 0.76, angle: -28 },
  { lng: 106.58, lat: 17.28, amp: 1080, sLng: 0.44, sLat: 0.68, angle: -30 },
  // Bạch Mã / Hải Vân
  { lng: 107.75, lat: 16.18, amp: 1150, sLng: 0.38, sLat: 0.38, angle: -20 },
  // Khối Ngọc Linh & Bắc Tây Nguyên
  { lng: 107.98, lat: 15.07, amp: 2260, sLng: 0.48, sLat: 0.62, angle: -12 },
  { lng: 108.02, lat: 13.98, amp: 860, sLng: 0.64, sLat: 0.65, angle: 0 },
  // Đắk Lắk – Chư Yang Sin
  { lng: 108.35, lat: 12.48, amp: 880, sLng: 0.52, sLat: 0.48, angle: 8 },
  // Cao nguyên Lâm Viên – Đà Lạt / Lang Biang
  { lng: 108.458, lat: 11.98, amp: 1420, sLng: 0.54, sLat: 0.52, angle: 22 },
  // Núi Bà Đen & Thất Sơn
  { lng: 106.174, lat: 11.374, amp: 760, sLng: 0.19, sLat: 0.19, angle: 0 },
  { lng: 105.02, lat: 10.48, amp: 460, sLng: 0.18, sLat: 0.18, angle: 0 },
];

const DELTA_SUPPRESSIONS = [
  // Đồng bằng Sông Hồng (20.1..21.25, 105.5..106.8)
  { lng: 106.08, lat: 20.68, sLng: 0.78, sLat: 0.62, strength: 0.96 },
  // Đồng bằng Sông Cửu Long (8.6..10.9, 104.7..106.7)
  { lng: 105.62, lat: 9.85, sLng: 1.05, sLat: 0.95, strength: 0.95 },
  // Dải đồng bằng duyên hải Trung Bộ (Đà Nẵng – Hội An & Huế)
  { lng: 108.25, lat: 16.02, sLng: 0.34, sLat: 0.38, strength: 0.86 },
  { lng: 107.59, lat: 16.48, sLng: 0.32, sLat: 0.34, strength: 0.86 },
];

function computeMainlandSpineLongitude(lat) {
  // Đường kinh độ bờ biển Đông ước lượng từ Bắc vào Nam để phân biệt đất liền lân bang (Tây) vs biển (Đông)
  if (lat >= 21.5) return 108.05;
  if (lat >= 19.5) return 106.0 + (lat - 19.5) * 0.65;
  if (lat >= 16.0) return 108.35 - (lat - 16.0) * 0.65;
  if (lat >= 12.0) return 109.25 - (lat - 12.0) * 0.22;
  if (lat >= 9.0) return 105.0 + (lat - 9.0) * 1.4;
  return 104.7;
}

function buildDemDataset() {
  const geo34 = JSON.parse(readFileSync(GEOJSON_34_PATH, "utf8"));
  const geography = JSON.parse(readFileSync(GEOGRAPHY_PATH, "utf8"));
  const cartography = JSON.parse(readFileSync(CARTOGRAPHY_PATH, "utf8"));

  const provincePolys = geo34.features.map((feat) => {
    const code = feat.properties.province_code;
    const polys =
      feat.geometry.type === "Polygon" ? [feat.geometry.coordinates] : feat.geometry.coordinates;
    const allRings = polys.flat();
    return {
      code,
      polys,
      bbox: computeBbox(allRings),
    };
  });

  // Gom các đường bờ đa giác (lấy mẫu thưa 1/3 đỉnh để tính khoảng cách nhanh & tất định)
  const landOutlineSegments = [];
  for (const p of provincePolys) {
    for (const poly of p.polys) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      const sampled = [];
      for (let i = 0; i < outer.length; i += 3) {
        sampled.push(outer[i]);
      }
      sampled.push(outer[outer.length - 1]);
      landOutlineSegments.push(sampled);
    }
  }

  const rivers = geography.features
    .filter((f) => f.properties.layer === "river")
    .map((f) => f.geometry.coordinates);

  const archipelagoRings = geography.features
    .filter((f) => f.properties.layer === "archipelago_ring")
    .map((f) => ({
      id: f.properties.id,
      ring: f.geometry.coordinates[0],
    }));

  const islands = geography.features
    .filter((f) => f.properties.layer === "sovereignty_island")
    .map((f) => ({
      name: f.properties.name,
      group: f.properties.group,
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
    }));

  const bounds = cartography.bounds; // { minLng: 100, maxLng: 119.5, minLat: 5.5, maxLat: 24.5 }
  const { originX, originY, span } = cartography.mercator;
  const elevations = new Array(COLS * ROWS);

  const findProvinceAt = (lng, lat) => {
    for (const p of provincePolys) {
      if (
        lng < p.bbox.minLng ||
        lng > p.bbox.maxLng ||
        lat < p.bbox.minLat ||
        lat > p.bbox.maxLat
      ) {
        continue;
      }
      for (const poly of p.polys) {
        if (pointInPolygonRings(lng, lat, poly)) {
          return p.code;
        }
      }
    }
    return null;
  };

  for (let row = 0; row < ROWS; row += 1) {
    // Web-Mercator aligned: row 0 = north (originY), row ROWS-1 = south (originY + span)
    const vFrac = row / (ROWS - 1);
    const my = originY + vFrac * span;

    for (let col = 0; col < COLS; col += 1) {
      const uFrac = col / (COLS - 1);
      const mx = originX + uFrac * span;
      const { lng, lat } = mercatorToLngLat(mx, my);

      const provinceCode = findProvinceAt(lng, lat);
      const distToVietnamDeg = provinceCode
        ? 0
        : minDistanceToPolylinesDeg(lng, lat, landOutlineSegments);

      const coastLng = computeMainlandSpineLongitude(lat);
      const isGulfOfThailand = lat < 10.75 && lng < 104.55 && !provinceCode;
      const isSouthSea = lat < 8.45 && !provinceCode;
      const isNeighborMainland =
        !provinceCode &&
        !isGulfOfThailand &&
        !isSouthSea &&
        lng < coastLng - 0.12 &&
        (lat > 10.6 || lng > 104.6);

      const inHoangSaRing = archipelagoRings[0]
        ? pointInRing(lng, lat, archipelagoRings[0].ring)
        : false;
      const inTruongSaRing = archipelagoRings[1]
        ? pointInRing(lng, lat, archipelagoRings[1].ring)
        : false;

      // Khoảng cách gần nhất tới đảo chủ quyền
      let minIslandDistDeg = Infinity;
      for (const isl of islands) {
        const d = Math.hypot(lng - isl.lng, lat - isl.lat);
        if (d < minIslandDistDeg) minIslandDistDeg = d;
      }

      const fbm = deterministicFbm(lng, lat);

      if (provinceCode || isNeighborMainland) {
        // Đất liền Việt Nam hoặc lục địa lân bang
        let elev = 95 + fbm * 48;

        for (const g of MOUNTAIN_GAUSSIANS) {
          elev += g.amp * ellipticalGaussian(lng, lat, g.lng, g.lat, g.sLng, g.sLat, g.angle);
        }

        // Độ cao nền vùng núi Trung Bộ & Tây Bắc ngoài rìa biên giới
        if (isNeighborMainland) {
          elev +=
            320 * ellipticalGaussian(lng, lat, 102.2, 20.4, 1.5, 2.2, -25) +
            260 * ellipticalGaussian(lng, lat, 106.2, 16.5, 1.2, 1.8, -20);
          // Vùng đồng bằng Campuchia thấp
          const cambodiaLow = ellipticalGaussian(lng, lat, 104.2, 12.2, 1.8, 1.6, 0);
          elev *= 1 - 0.78 * cambodiaLow;
        }

        // Hạ thấp hai đồng bằng châu thổ và dải ven biển
        let deltaFactor = 0;
        for (const d of DELTA_SUPPRESSIONS) {
          const w = d.strength * ellipticalGaussian(lng, lat, d.lng, d.lat, d.sLng, d.sLat, 0);
          if (w > deltaFactor) deltaFactor = w;
        }
        elev = elev * (1 - deltaFactor) + (4 + Math.abs(fbm) * 14) * deltaFactor;

        // Khắc nhẹ thung lũng sông lớn
        const riverDist = minDistanceToPolylinesDeg(lng, lat, rivers);
        if (riverDist < 0.28) {
          const riverCut = 1 - smoothstep(0, 0.28, riverDist);
          elev -= riverCut * Math.min(elev * 0.35, 180);
        }

        // Giảm nhẹ độ cao ở rìa sát biển (không tạo vách đứng trừ núi ven biển)
        if (provinceCode && distToVietnamDeg === 0) {
          elev = Math.max(2, elev);
        } else {
          elev = Math.max(1, elev);
        }

        // Khớp chính xác cao độ đỉnh Phan Xi Păng nếu thuộc ô gần nhất
        if (Math.hypot(lng - 103.775, lat - 22.3033) < 0.16) {
          elev = Math.max(elev, 3143);
        }

        elevations[row * COLS + col] = clamp(Math.round(elev), 1, 3143);
      } else {
        // Biển Đông & Thềm lục địa
        const shelfDepth = -18 - smoothstep(0.05, 1.35, distToVietnamDeg) * 95;
        const gulfDepth = isGulfOfThailand ? -36 - Math.abs(fbm) * 28 : 0;

        // Sườn lục địa đổ ra bồn trũng sâu Biển Đông ở phía đông kinh tuyến 109.5°Đ
        const abyssProgress = smoothstep(109.3, 113.5, lng) * smoothstep(8.2, 19.8, lat);
        let seaDepth = shelfDepth - abyssProgress * 3450 + fbm * 110;
        if (isGulfOfThailand) {
          seaDepth = Math.max(seaDepth, gulfDepth);
        }

        // Bãi cạn & thềm san hô Quần đảo Hoàng Sa (Việt Nam)
        const hoangSaBank = ellipticalGaussian(lng, lat, 111.6167, 16.5333, 1.15, 0.95, 15);
        if (inHoangSaRing || hoangSaBank > 0.08) {
          const shoal = -45 + fbm * 18;
          seaDepth = seaDepth * (1 - hoangSaBank * 0.92) + shoal * (hoangSaBank * 0.92);
        }

        // Bãi cạn & thềm san hô Quần đảo Trường Sa (Việt Nam)
        const truongSaBank = ellipticalGaussian(lng, lat, 114.25, 9.65, 2.35, 2.05, 22);
        if (inTruongSaRing || truongSaBank > 0.08) {
          const shoal = -68 + fbm * 24;
          seaDepth = seaDepth * (1 - truongSaBank * 0.9) + shoal * (truongSaBank * 0.9);
        }

        // Các đảo nổi Hoàng Sa & Trường Sa
        if (minIslandDistDeg < 0.19) {
          seaDepth = Math.max(seaDepth, 6 + Math.round((0.19 - minIslandDistDeg) * 60));
        }

        elevations[row * COLS + col] = clamp(Math.round(seaDepth), -4200, 24);
      }
    }
  }

  // Bảo đảm luôn có đỉnh cao 3.143m tại ô gần Phan Xi Păng nhất và các đảo Hoàng Sa/Trường Sa nổi rõ
  const lngLatToGrid = (lng, lat) => {
    const { mx, my } = lngLatToMercator(lng, lat);
    const u = clamp((mx - originX) / span, 0, 1);
    const v = clamp((my - originY) / span, 0, 1);
    return {
      gx: u * (COLS - 1),
      gz: v * (ROWS - 1),
    };
  };

  const snapPeak = (lng, lat, targetElevation) => {
    const { gx, gz } = lngLatToGrid(lng, lat);
    const col = clamp(Math.round(gx), 0, COLS - 1);
    const row = clamp(Math.round(gz), 0, ROWS - 1);
    const idx = row * COLS + col;
    if (elevations[idx] < targetElevation) {
      elevations[idx] = targetElevation;
    }
  };

  const snapIsland = (lng, lat, peakElevation = 12, bracketFloor = 2) => {
    const { gx, gz } = lngLatToGrid(lng, lat);
    const x0 = Math.floor(gx);
    const z0 = Math.floor(gz);
    const x1 = Math.min(COLS - 1, x0 + 1);
    const z1 = Math.min(ROWS - 1, z0 + 1);
    for (const [cx, cz] of [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ]) {
      const idx = cz * COLS + cx;
      if (elevations[idx] < bracketFloor) {
        elevations[idx] = bracketFloor;
      }
    }
    snapPeak(lng, lat, peakElevation);
  };

  snapPeak(103.775, 22.3033, 3143); // Fansipan
  snapPeak(107.98, 15.07, 2598); // Ngọc Linh
  snapPeak(108.438, 12.047, 2167); // Lang Biang
  for (const isl of islands) {
    snapIsland(isl.lng, isl.lat, 12, 2);
  }
  for (const anchor of cartography.sovereigntyAnchors ?? []) {
    snapIsland(anchor.lng, anchor.lat, 14, 2);
  }

  let minElevationM = Infinity;
  let maxElevationM = -Infinity;
  for (const v of elevations) {
    if (v < minElevationM) minElevationM = v;
    if (v > maxElevationM) maxElevationM = v;
  }

  return {
    version: 1,
    projection: "web-mercator-aligned",
    rowOrder: "north-to-south",
    cols: COLS,
    rows: ROWS,
    canvasSize: cartography.canvasSize,
    bounds,
    mercator: cartography.mercator,
    minElevationM,
    maxElevationM,
    elevations,
  };
}

const dataset = buildDemDataset();
const serialized = `${JSON.stringify(dataset)}\n`;

mkdirSync(path.dirname(MOBILE_OUT_PATH), { recursive: true });
mkdirSync(path.dirname(WEB_OUT_PATH), { recursive: true });
writeFileSync(MOBILE_OUT_PATH, serialized, "utf8");
writeFileSync(WEB_OUT_PATH, serialized, "utf8");

console.log(
  `✓ build-mobile-3d-data: ${dataset.cols}x${dataset.rows} (${dataset.elevations.length} samples), range [${dataset.minElevationM}m..${dataset.maxElevationM}m], size=${Buffer.byteLength(serialized, "utf8")} bytes`,
);
