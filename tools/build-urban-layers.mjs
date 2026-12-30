#!/usr/bin/env node
/**
 * Build-time extractor for Nghe Kể Studio V2 Self-Hosted Dual-Scale Lacquer Atlas.
 *
 * Fetches real urban cartography from OpenStreetMap Overpass API at build time
 * (ZERO runtime external requests) and writes compact, sovereignty-checked GeoJSON packs:
 *  - apps/web/public/maps/urban/hanoi.geojson
 *  - apps/web/public/maps/urban/hue.geojson
 *  - apps/web/public/maps/urban/danang-hoian.geojson
 *  - apps/web/public/maps/urban/dalat.geojson
 *  - apps/web/public/maps/urban/hcm.geojson
 *  - apps/web/public/maps/urban/cantho.geojson
 *  - apps/web/public/maps/urban/provincial-cores.geojson (28 remaining provincial capitals)
 *  - apps/web/public/maps/urban/manifest.json
 *
 * Key guarantees:
 *  - Full OSM Multipolygon ring-stitcher (`stitchRelationRings`) for outer/inner rings
 *    (Hồ Hoàn Kiếm + Đảo Ngọc Sơn/Tháp Rùa, Hồ Tây, Sông Hồng, Sông Hương + Cồn Hến,
 *     Hồ Xuân Hương, Sông Sài Gòn, Sông Hậu).
 *  - Sovereignty & Hygiene Gate: strictly rejects any feature with `tags.boundary`,
 *    `place=sea|ocean`, or any coordinate outside mainland Vietnam [102.1, 8.3] -> [109.6, 23.4].
 *
 * Usage:
 *   node tools/build-urban-layers.mjs [--only=hanoi,hue] [--skip-provincial]
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const URBAN_DIR = path.join(REPO_ROOT, "apps", "web", "public", "maps", "urban");

const OVERPASS_ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/** Sovereignty mainland land-bounds gate (AGENTS.md #8 & Blueprint §3.2) */
const MAINLAND_BOUNDS = {
  minLng: 102.1,
  minLat: 8.3,
  maxLng: 109.6,
  maxLat: 23.4,
};

const COORD_PRECISION = 5;
const COORD_SCALE = 10 ** COORD_PRECISION;
const MAJOR_CITY_EPS = 0.00008; // ~8m
const PARK_EPS = 0.0001; // ~11m
const PROVINCIAL_EPS = 0.00012; // ~13m
const REQUEST_GAP_MS = 1400;
const REQUEST_TIMEOUT_MS = 45_000;

/** 6 primary urban packs with historic cores & curated urban landmarks (Blueprint §3.2) */
const URBAN_PACK_SPECS = [
  {
    id: "hanoi",
    name: "Hà Nội",
    provinceCode: "01",
    minZoom: 9.2,
    bbox: [105.775, 20.975, 105.915, 21.085],
    coreBbox: [105.843, 21.022, 105.862, 21.042],
    landmarks: [
      { name: "Hồ Hoàn Kiếm", lng: 105.8516, lat: 21.0264, kind: "water", minZoom: 11.4 },
      { name: "36 Phố Phường", lng: 105.851, lat: 21.0342, kind: "district", minZoom: 11.8 },
      { name: "Ô Quan Chưởng", lng: 105.8548, lat: 21.0365, kind: "heritage", minZoom: 12.2 },
      { name: "Cầu Long Biên", lng: 105.8588, lat: 21.0432, kind: "bridge", minZoom: 11.4 },
      { name: "Hồ Tây", lng: 105.8195, lat: 21.0545, kind: "water", minZoom: 11.0 },
      { name: "Sông Hồng", lng: 105.8705, lat: 21.0368, kind: "water", minZoom: 11.0 },
      { name: "Văn Miếu", lng: 105.8355, lat: 21.0276, kind: "heritage", minZoom: 12.0 },
      { name: "Hồ Trúc Bạch", lng: 105.8398, lat: 21.0468, kind: "water", minZoom: 12.0 },
      { name: "Công viên Thống Nhất", lng: 105.8458, lat: 21.0155, kind: "park", minZoom: 12.0 },
    ],
  },
  {
    id: "hue",
    name: "TP. Huế",
    provinceCode: "46",
    minZoom: 9.2,
    bbox: [107.535, 16.415, 107.635, 16.505],
    coreBbox: [107.568, 16.458, 107.595, 16.48],
    landmarks: [
      { name: "Sông Hương", lng: 107.5815, lat: 16.4648, kind: "water", minZoom: 11.0 },
      { name: "Đại Nội Huế", lng: 107.5784, lat: 16.4698, kind: "heritage", minZoom: 11.4 },
      { name: "Cầu Trường Tiền", lng: 107.5887, lat: 16.469, kind: "bridge", minZoom: 11.6 },
      { name: "Chợ Đông Ba", lng: 107.588, lat: 16.473, kind: "heritage", minZoom: 12.2 },
      { name: "Cồn Hến", lng: 107.5968, lat: 16.481, kind: "water", minZoom: 11.8 },
      { name: "Chùa Thiên Mụ", lng: 107.545, lat: 16.4533, kind: "heritage", minZoom: 11.6 },
      { name: "Cầu Phú Xuân", lng: 107.5844, lat: 16.4658, kind: "bridge", minZoom: 12.2 },
      { name: "Núi Ngự Bình", lng: 107.5833, lat: 16.4368, kind: "park", minZoom: 11.8 },
    ],
  },
  {
    id: "danang-hoian",
    name: "Đà Nẵng – Hội An",
    provinceCode: "48",
    minZoom: 9.2,
    bbox: [108.16, 15.86, 108.37, 16.105],
    coreBbox: [108.32, 15.872, 108.338, 15.884],
    landmarks: [
      { name: "Sông Hàn", lng: 108.226, lat: 16.0715, kind: "water", minZoom: 11.2 },
      { name: "Cầu Rồng", lng: 108.2275, lat: 16.0611, kind: "bridge", minZoom: 11.6 },
      { name: "Cầu Sông Hàn", lng: 108.2269, lat: 16.0722, kind: "bridge", minZoom: 12.0 },
      { name: "Cầu Trần Thị Lý", lng: 108.2292, lat: 16.05, kind: "bridge", minZoom: 12.0 },
      { name: "Ngũ Hành Sơn", lng: 108.263, lat: 16.0025, kind: "heritage", minZoom: 11.6 },
      { name: "Phố Cổ Hội An", lng: 108.3282, lat: 15.8774, kind: "district", minZoom: 11.4 },
      { name: "Chùa Cầu", lng: 108.3261, lat: 15.8771, kind: "heritage", minZoom: 12.2 },
      { name: "Sông Thu Bồn", lng: 108.338, lat: 15.8705, kind: "water", minZoom: 11.4 },
    ],
  },
  {
    id: "dalat",
    name: "Đà Lạt",
    provinceCode: "68",
    minZoom: 9.2,
    bbox: [108.4, 11.885, 108.495, 11.985],
    coreBbox: [108.43, 11.93, 108.462, 11.955],
    landmarks: [
      { name: "Hồ Xuân Hương", lng: 108.4455, lat: 11.9412, kind: "water", minZoom: 11.4 },
      { name: "Đồi Cù", lng: 108.4452, lat: 11.9482, kind: "park", minZoom: 11.8 },
      { name: "Ga Đà Lạt", lng: 108.4552, lat: 11.9418, kind: "heritage", minZoom: 12.0 },
      { name: "Chợ Đà Lạt", lng: 108.4368, lat: 11.9425, kind: "district", minZoom: 12.0 },
      { name: "Hồ Tuyền Lâm", lng: 108.4355, lat: 11.901, kind: "water", minZoom: 11.4 },
      { name: "Vườn Hoa Thành Phố", lng: 108.4488, lat: 11.9485, kind: "park", minZoom: 12.2 },
      { name: "Dinh Bảo Đại", lng: 108.4297, lat: 11.9303, kind: "heritage", minZoom: 12.0 },
    ],
  },
  {
    id: "hcm",
    name: "TP. Hồ Chí Minh",
    provinceCode: "79",
    minZoom: 9.2,
    bbox: [106.64, 10.735, 106.745, 10.825],
    coreBbox: [106.688, 10.762, 106.712, 10.785],
    landmarks: [
      { name: "Sông Sài Gòn", lng: 106.7092, lat: 10.7785, kind: "water", minZoom: 11.0 },
      { name: "Cầu Móng", lng: 106.7037, lat: 10.7681, kind: "bridge", minZoom: 12.0 },
      { name: "Chợ Bến Thành", lng: 106.698, lat: 10.7725, kind: "heritage", minZoom: 11.6 },
      { name: "Bến Nhà Rồng", lng: 106.7068, lat: 10.7683, kind: "heritage", minZoom: 12.0 },
      { name: "Kênh Nhiêu Lộc", lng: 106.687, lat: 10.7905, kind: "water", minZoom: 11.8 },
      { name: "Thảo Cầm Viên", lng: 106.7052, lat: 10.7875, kind: "park", minZoom: 11.8 },
      { name: "Công viên Tao Đàn", lng: 106.6924, lat: 10.7745, kind: "park", minZoom: 12.0 },
      { name: "Chợ Lớn", lng: 106.654, lat: 10.7512, kind: "district", minZoom: 11.6 },
      { name: "Cầu Ba Son", lng: 106.7082, lat: 10.7808, kind: "bridge", minZoom: 11.8 },
    ],
  },
  {
    id: "cantho",
    name: "Cần Thơ",
    provinceCode: "92",
    minZoom: 9.2,
    bbox: [105.71, 9.995, 105.795, 10.085],
    coreBbox: [105.775, 10.025, 105.792, 10.042],
    landmarks: [
      { name: "Sông Hậu", lng: 105.792, lat: 10.043, kind: "water", minZoom: 11.0 },
      { name: "Bến Ninh Kiều", lng: 105.7885, lat: 10.032, kind: "heritage", minZoom: 11.4 },
      { name: "Sông Cần Thơ", lng: 105.7745, lat: 10.0255, kind: "water", minZoom: 11.6 },
      { name: "Chợ Nổi Cái Răng", lng: 105.7445, lat: 10.0022, kind: "heritage", minZoom: 11.6 },
      { name: "Nhà cổ Bình Thủy", lng: 105.7438, lat: 10.0722, kind: "heritage", minZoom: 11.8 },
      { name: "Cầu Quang Trung", lng: 105.7842, lat: 10.0218, kind: "bridge", minZoom: 12.0 },
    ],
  },
];

/** 28 remaining provinces from packages/shared/src/provinces.ts (34 - 6 major urban packs = 28) */
const REMAINING_28_PROVINCES = [
  { code: "04", name: "Cao Bằng", centerLat: 22.6657, centerLng: 106.2579 },
  { code: "08", name: "Tuyên Quang", centerLat: 21.8236, centerLng: 105.2142 },
  { code: "11", name: "Điện Biên", centerLat: 21.386, centerLng: 103.023 },
  { code: "12", name: "Lai Châu", centerLat: 22.3964, centerLng: 103.4582 },
  { code: "14", name: "Sơn La", centerLat: 21.3256, centerLng: 103.9188 },
  { code: "15", name: "Lào Cai", centerLat: 22.4856, centerLng: 103.9707 },
  { code: "19", name: "Thái Nguyên", centerLat: 21.5942, centerLng: 105.8482 },
  { code: "20", name: "Lạng Sơn", centerLat: 21.8537, centerLng: 106.7615 },
  { code: "22", name: "Quảng Ninh", centerLat: 20.9599, centerLng: 107.0425 },
  { code: "24", name: "Bắc Ninh", centerLat: 21.1861, centerLng: 106.0763 },
  { code: "25", name: "Phú Thọ", centerLat: 21.3227, centerLng: 105.402 },
  { code: "31", name: "Hải Phòng", centerLat: 20.8449, centerLng: 106.6881 },
  { code: "33", name: "Hưng Yên", centerLat: 20.6464, centerLng: 106.0511 },
  { code: "37", name: "Ninh Bình", centerLat: 20.2506, centerLng: 105.9745 },
  { code: "38", name: "Thanh Hóa", centerLat: 19.8067, centerLng: 105.7852 },
  { code: "40", name: "Nghệ An", centerLat: 18.6796, centerLng: 105.6813 },
  { code: "42", name: "Hà Tĩnh", centerLat: 18.3428, centerLng: 105.9057 },
  { code: "44", name: "Quảng Trị", centerLat: 16.8163, centerLng: 107.1003 },
  { code: "51", name: "Quảng Ngãi", centerLat: 15.1214, centerLng: 108.8044 },
  { code: "52", name: "Gia Lai", centerLat: 13.9833, centerLng: 108.0 },
  { code: "56", name: "Khánh Hòa", centerLat: 12.2388, centerLng: 109.1967 },
  { code: "66", name: "Đắk Lắk", centerLat: 12.6667, centerLng: 108.05 },
  { code: "75", name: "Đồng Nai", centerLat: 10.9574, centerLng: 106.8427 },
  { code: "80", name: "Tây Ninh", centerLat: 11.3352, centerLng: 106.1099 },
  { code: "82", name: "Đồng Tháp", centerLat: 10.455, centerLng: 105.6327 },
  { code: "86", name: "Vĩnh Long", centerLat: 10.2537, centerLng: 105.9722 },
  { code: "91", name: "An Giang", centerLat: 10.3864, centerLng: 105.4352 },
  { code: "96", name: "Cà Mau", centerLat: 9.1768, centerLng: 105.1524 },
];

// ---------------------------------------------------------------------------
// Utility & Geometry Helpers
// ---------------------------------------------------------------------------

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function roundCoord(val) {
  return Math.round(val * COORD_SCALE) / COORD_SCALE;
}

function roundPoint(pt) {
  return [roundCoord(pt[0]), roundCoord(pt[1])];
}

function coordKey(pt) {
  return `${pt[0].toFixed(6)},${pt[1].toFixed(6)}`;
}

function isWithinMainland(lng, lat) {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= MAINLAND_BOUNDS.minLng &&
    lng <= MAINLAND_BOUNDS.maxLng &&
    lat >= MAINLAND_BOUNDS.minLat &&
    lat <= MAINLAND_BOUNDS.maxLat
  );
}

/** Sovereignty & Hygiene tag filter (AGENTS.md #8 & Blueprint §3.2) */
function isForbiddenOsmTags(tags) {
  if (!tags || typeof tags !== "object") return false;
  if (tags.boundary) return true;
  if (tags.place === "sea" || tags.place === "ocean") return true;
  if (tags.water === "sea" || tags.water === "ocean") return true;
  return false;
}

function perpDistSq(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) {
    return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
  }
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  const px = a[0] + t * dx;
  const py = a[1] + t * dy;
  return (p[0] - px) ** 2 + (p[1] - py) ** 2;
}

function douglasPeucker(pts, epsilon) {
  if (pts.length <= 2 || epsilon <= 0) return pts.slice();
  const epsSq = epsilon * epsilon;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;

  const stack = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop();
    let maxDistSq = -1;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpDistSq(pts[i], pts[start], pts[end]);
      if (d > maxDistSq) {
        maxDistSq = d;
        maxIdx = i;
      }
    }
    if (maxDistSq > epsSq && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }

  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

/** Positive => CCW (RFC 7946 exterior), Negative => CW (hole) */
function signedRingArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area / 2;
}

function dedupeAndRoundLine(coords) {
  const out = [];
  for (const pt of coords) {
    const rp = roundPoint(pt);
    if (
      out.length === 0 ||
      out[out.length - 1][0] !== rp[0] ||
      out[out.length - 1][1] !== rp[1]
    ) {
      out.push(rp);
    }
  }
  return out;
}

function roundAndCloseRing(coords) {
  const out = dedupeAndRoundLine(coords);
  if (
    out.length > 0 &&
    (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])
  ) {
    out.push([out[0][0], out[0][1]]);
  }
  return out;
}

function simplifyClosedRing(ring, epsilon) {
  const isClosed =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const open = isClosed ? ring.slice(0, -1) : ring.slice();
  if (open.length <= 3) return roundAndCloseRing(open);

  let farIdx = 1;
  let farDistSq = -1;
  for (let i = 1; i < open.length; i++) {
    const d = (open[i][0] - open[0][0]) ** 2 + (open[i][1] - open[0][1]) ** 2;
    if (d > farDistSq) {
      farDistSq = d;
      farIdx = i;
    }
  }

  const chainA = douglasPeucker(open.slice(0, farIdx + 1), epsilon);
  const chainB = douglasPeucker([...open.slice(farIdx), open[0]], epsilon);
  const merged = [...chainA.slice(0, -1), ...chainB];
  const simplified = roundAndCloseRing(merged);
  if (simplified.length >= 4 && Math.abs(signedRingArea(simplified)) > 0) {
    return simplified;
  }
  return roundAndCloseRing(open);
}

function pointInRing(pt, ring) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function ringBbox(ring) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function ringFitsInsideBox(ring, box) {
  const [minX, minY, maxX, maxY] = ringBbox(ring);
  return minX >= box[0] && minY >= box[1] && maxX <= box[2] && maxY <= box[3];
}

function ringIntersectsBox(ring, box) {
  const [minX, minY, maxX, maxY] = ringBbox(ring);
  return maxX >= box[0] && minX <= box[2] && maxY >= box[1] && minY <= box[3];
}

/** Sutherland–Hodgman polygon ring clipping against axis-aligned clipBox [minX, minY, maxX, maxY] */
function clipRingToBox(ring, box) {
  if (ring.length < 4) return [];
  if (ringFitsInsideBox(ring, box)) return ring;
  if (!ringIntersectsBox(ring, box)) return [];

  const [minX, minY, maxX, maxY] = box;
  const isClosed =
    ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
  let pts = isClosed ? ring.slice(0, -1) : ring.slice();

  const clipEdge = (input, insideFn, intersectFn) => {
    if (input.length === 0) return [];
    const output = [];
    let s = input[input.length - 1];
    let sIn = insideFn(s);
    for (const e of input) {
      const eIn = insideFn(e);
      if (eIn) {
        if (!sIn) output.push(intersectFn(s, e));
        output.push(e);
      } else if (sIn) {
        output.push(intersectFn(s, e));
      }
      s = e;
      sIn = eIn;
    }
    return output;
  };

  pts = clipEdge(
    pts,
    (p) => p[0] >= minX,
    (a, b) => [minX, a[1] + ((b[1] - a[1]) * (minX - a[0])) / (b[0] - a[0])],
  );
  pts = clipEdge(
    pts,
    (p) => p[0] <= maxX,
    (a, b) => [maxX, a[1] + ((b[1] - a[1]) * (maxX - a[0])) / (b[0] - a[0])],
  );
  pts = clipEdge(
    pts,
    (p) => p[1] >= minY,
    (a, b) => [a[0] + ((b[0] - a[0]) * (minY - a[1])) / (b[1] - a[1]), minY],
  );
  pts = clipEdge(
    pts,
    (p) => p[1] <= maxY,
    (a, b) => [a[0] + ((b[0] - a[0]) * (maxY - a[1])) / (b[1] - a[1]), maxY],
  );

  if (pts.length < 3) return [];
  const closed = roundAndCloseRing(pts);
  if (closed.length < 4 || Math.abs(signedRingArea(closed)) <= 1e-12) return [];
  return closed;
}

/** Liang–Barsky segment clipping against [minX, minY, maxX, maxY] */
function clipSegmentToBox(a, b, box) {
  const [minX, minY, maxX, maxY] = box;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, a[0] - minX],
    [dx, maxX - a[0]],
    [-dy, a[1] - minY],
    [dy, maxY - a[1]],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return [
    [a[0] + t0 * dx, a[1] + t0 * dy],
    [a[0] + t1 * dx, a[1] + t1 * dy],
  ];
}

/** Clips a LineString into one or more sub-LineStrings strictly inside clipBox */
function clipLineStringToBox(coords, box) {
  if (coords.length < 2) return [];
  const lines = [];
  let current = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const seg = clipSegmentToBox(coords[i], coords[i + 1], box);
    if (!seg) {
      if (current.length >= 2) lines.push(current);
      current = [];
      continue;
    }
    const [p0, p1] = seg;
    if (current.length === 0) {
      current.push(p0, p1);
    } else {
      const last = current[current.length - 1];
      if (Math.hypot(last[0] - p0[0], last[1] - p0[1]) < 1e-7) {
        current.push(p1);
      } else {
        if (current.length >= 2) lines.push(current);
        current = [p0, p1];
      }
    }
  }
  if (current.length >= 2) lines.push(current);
  return lines;
}

function lineLengthDeg(coords) {
  let len = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    len += Math.hypot(coords[i + 1][0] - coords[i][0], coords[i + 1][1] - coords[i][1]);
  }
  return len;
}

function geomToCoords(geometry) {
  if (!Array.isArray(geometry)) return [];
  const coords = [];
  for (const pt of geometry) {
    if (pt && Number.isFinite(pt.lon) && Number.isFinite(pt.lat)) {
      coords.push([pt.lon, pt.lat]);
    }
  }
  return coords;
}

// ---------------------------------------------------------------------------
// OSM Multipolygon Ring-Stitcher (BẮT BUỘC — Blueprint §3.2)
// ---------------------------------------------------------------------------

/**
 * Stitches an array of coordinate chains (from Overpass `out geom;` relation members)
 * into closed rings by matching endpoints.
 */
function stitchCoordChains(rawChains) {
  const closedRings = [];
  const openChains = [];

  for (const chain of rawChains) {
    if (chain.length < 2) continue;
    if (chain.length >= 4 && coordKey(chain[0]) === coordKey(chain[chain.length - 1])) {
      closedRings.push(chain);
    } else {
      openChains.push(chain.slice());
    }
  }

  const used = new Uint8Array(openChains.length);
  for (let i = 0; i < openChains.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    let chain = openChains[i].slice();

    let extended = true;
    while (extended) {
      extended = false;
      const headKey = coordKey(chain[0]);
      const tailKey = coordKey(chain[chain.length - 1]);
      if (chain.length >= 4 && headKey === tailKey) break;

      for (let j = 0; j < openChains.length; j++) {
        if (used[j]) continue;
        const cand = openChains[j];
        const cHeadKey = coordKey(cand[0]);
        const cTailKey = coordKey(cand[cand.length - 1]);

        if (tailKey === cHeadKey) {
          chain.push(...cand.slice(1));
          used[j] = 1;
          extended = true;
          break;
        }
        if (tailKey === cTailKey) {
          const rev = cand.slice().reverse();
          chain.push(...rev.slice(1));
          used[j] = 1;
          extended = true;
          break;
        }
        if (headKey === cTailKey) {
          chain = [...cand.slice(0, -1), ...chain];
          used[j] = 1;
          extended = true;
          break;
        }
        if (headKey === cHeadKey) {
          const rev = cand.slice().reverse();
          chain = [...rev.slice(0, -1), ...chain];
          used[j] = 1;
          extended = true;
          break;
        }
      }
    }

    const first = chain[0];
    const last = chain[chain.length - 1];
    if (chain.length >= 4 && coordKey(first) === coordKey(last)) {
      closedRings.push(chain);
    } else if (
      chain.length >= 4 &&
      Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.00035
    ) {
      chain.push([first[0], first[1]]);
      closedRings.push(chain);
    }
  }

  return closedRings;
}

/**
 * Stitches an OSM multipolygon relation (`out geom;`) into valid RFC 7946 Polygon / MultiPolygon
 * with proper outer (CCW) and inner hole (CW) rings, clipped to `clipBox` and simplified.
 */
function stitchRelationRings(relation, clipBox, epsilon) {
  const outerChains = [];
  const innerChains = [];
  const consumedWayIds = [];

  for (const member of relation.members ?? []) {
    if (member.type !== "way") continue;
    const coords = geomToCoords(member.geometry);
    if (coords.length < 2) continue;
    if (member.role === "inner") {
      innerChains.push(coords);
    } else if (member.role === "outer" || member.role === "") {
      outerChains.push(coords);
      if (typeof member.ref === "number") consumedWayIds.push(member.ref);
    }
  }

  const rawOuters = stitchCoordChains(outerChains);
  if (rawOuters.length === 0) return { geometry: null, consumedWayIds };
  const rawInners = stitchCoordChains(innerChains);

  // Pair inner holes with their smallest enclosing outer BEFORE clipping
  const outerEntries = rawOuters
    .map((ring) => ({
      ring,
      area: Math.abs(signedRingArea(ring)),
      inners: [],
    }))
    .filter((entry) => entry.area > 1e-11)
    .sort((a, b) => a.area - b.area);

  for (const inner of rawInners) {
    if (Math.abs(signedRingArea(inner)) <= 1e-11) continue;
    const probe = inner[0];
    for (const entry of outerEntries) {
      if (pointInRing(probe, entry.ring)) {
        entry.inners.push(inner);
        break;
      }
    }
  }

  const innerClipBox = [
    clipBox[0] + 1e-5,
    clipBox[1] + 1e-5,
    clipBox[2] - 1e-5,
    clipBox[3] - 1e-5,
  ];

  const polygons = [];
  for (const entry of outerEntries) {
    const clippedOuter = clipRingToBox(entry.ring, clipBox);
    if (clippedOuter.length < 4) continue;
    const simplifiedOuter = simplifyClosedRing(clippedOuter, epsilon);
    if (simplifiedOuter.length < 4) continue;
    const outerArea = signedRingArea(simplifiedOuter);
    if (Math.abs(outerArea) <= 1e-10) continue;
    if (outerArea < 0) simplifiedOuter.reverse(); // CCW exterior

    const rings = [simplifiedOuter];
    for (const inner of entry.inners) {
      const clippedInner = clipRingToBox(inner, innerClipBox);
      if (clippedInner.length < 4) continue;
      const simplifiedInner = simplifyClosedRing(clippedInner, epsilon * 0.75);
      if (simplifiedInner.length < 4) continue;
      const innerArea = signedRingArea(simplifiedInner);
      if (Math.abs(innerArea) <= 1e-11) continue;
      if (innerArea > 0) simplifiedInner.reverse(); // CW hole
      rings.push(simplifiedInner);
    }
    polygons.push(rings);
  }

  if (polygons.length === 0) return { geometry: null, consumedWayIds };
  const geometry =
    polygons.length === 1
      ? { type: "Polygon", coordinates: polygons[0] }
      : { type: "MultiPolygon", coordinates: polygons };
  return { geometry, consumedWayIds };
}

// ---------------------------------------------------------------------------
// Overpass Query Builders (`out geom;` split for high speed & reliability)
// ---------------------------------------------------------------------------

function fmtBbox(bbox) {
  // GeoJSON [west, south, east, north] -> Overpass (south,west,north,east)
  return `${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]}`;
}

function buildUrbanWaterParkQuery(spec) {
  const b = fmtBbox(spec.bbox);
  return `[out:json][timeout:40];
(
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["waterway"="riverbank"](${b});
  relation["waterway"="riverbank"](${b});
  way["landuse"="reservoir"](${b});
  way["leisure"~"^(park|garden)$"](${b});
  relation["leisure"~"^(park|garden)$"](${b});
  way["waterway"~"^(river|canal)$"](${b});
);
out geom;`;
}

function buildUrbanRoadBridgeQuery(spec) {
  const b = fmtBbox(spec.bbox);
  const c = fmtBbox(spec.coreBbox);
  return `[out:json][timeout:40];
(
  way["highway"~"^(motorway|trunk|primary|motorway_link|trunk_link|primary_link|secondary|tertiary|secondary_link|tertiary_link)$"](${b});
  way["bridge"="yes"]["highway"](${b});
  way["bridge"="yes"]["railway"="rail"](${b});
  way["highway"~"^(residential|unclassified|pedestrian|living_street)$"](${c});
);
out geom;`;
}

function buildProvincialBatchQuery(provinces) {
  const clauses = [];
  for (const prov of provinces) {
    const dLat = 0.054; // ~6 km
    const dLng = Number((0.054 / Math.cos((prov.centerLat * Math.PI) / 180)).toFixed(4));
    const south = Math.max(MAINLAND_BOUNDS.minLat, Number((prov.centerLat - dLat).toFixed(4)));
    const north = Math.min(MAINLAND_BOUNDS.maxLat, Number((prov.centerLat + dLat).toFixed(4)));
    const west = Math.max(MAINLAND_BOUNDS.minLng, Number((prov.centerLng - dLng).toFixed(4)));
    const east = Math.min(MAINLAND_BOUNDS.maxLng, Number((prov.centerLng + dLng).toFixed(4)));
    const b = `${south},${west},${north},${east}`;
    clauses.push(`  way["natural"="water"](${b});`);
    clauses.push(`  relation["natural"="water"](${b});`);
    clauses.push(`  way["waterway"="riverbank"](${b});`);
    clauses.push(`  way["waterway"="river"](${b});`);
    clauses.push(`  way["highway"~"^(motorway|trunk|primary|secondary)$"](${b});`);
  }
  return `[out:json][timeout:40];
(
${clauses.join("\n")}
);
out geom;`;
}

async function fetchOverpass(query, label) {
  let lastError;
  for (let round = 0; round < 3; round++) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      const t0 = Date.now();
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "User-Agent": "nghe-ke-urban-atlas-builder/2.0",
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText}`);
        }
        const text = await res.text();
        const data = JSON.parse(text);
        if (!data || !Array.isArray(data.elements)) {
          throw new Error("Invalid Overpass JSON payload (missing elements array)");
        }
        console.log(
          `    ok ${label} via ${new URL(endpoint).host} (${data.elements.length} els, ${((Date.now() - t0) / 1000).toFixed(1)}s)`,
        );
        return data;
      } catch (err) {
        clearTimeout(timeout);
        lastError = err;
        console.warn(
          `    [warn] ${label} via ${new URL(endpoint).host} failed: ${err?.message ?? err}`,
        );
        await sleep(1500 + round * 1000);
      }
    }
  }
  throw new Error(`Overpass failed for ${label}: ${lastError?.message ?? lastError}`);
}

// ---------------------------------------------------------------------------
// OSM Element Classification & Conversion
// ---------------------------------------------------------------------------

function pickCleanName(tags) {
  if (!tags) return undefined;
  const raw = tags["name:vi"] || tags.name;
  if (typeof raw !== "string") return undefined;
  // Loại bỏ hậu tố song ngữ ngoại lai (VD: "Sông Hồng - 红河" ở biên giới Lào Cai)
  const stripped = raw
    .replace(/\s*[-–/|(]\s*[^\p{Script=Latin}\d\s.,'"&]+.*$/u, "")
    .replace(/[^\p{Script=Latin}\d\s.,'"()&\-–/]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length > 0 && stripped.length <= 64 ? stripped : undefined;
}

function classifyWaterOrPark(tags) {
  if (!tags) return null;
  if (
    tags.natural === "water" ||
    tags.waterway === "riverbank" ||
    tags.landuse === "reservoir"
  ) {
    return "water";
  }
  if (tags.leisure === "park" || tags.leisure === "garden") {
    return "park";
  }
  return null;
}

function classifyLinearWay(tags, inCore) {
  if (!tags) return null;
  const isBridge =
    typeof tags.bridge === "string" && tags.bridge !== "no" && tags.bridge !== "false";

  if (isBridge && (tags.highway || tags.railway === "rail")) {
    return "bridge";
  }
  if (tags.waterway === "river" || tags.waterway === "canal") {
    return "waterway";
  }
  const hw = tags.highway;
  if (!hw) return null;
  if (
    hw === "motorway" ||
    hw === "trunk" ||
    hw === "primary" ||
    hw === "motorway_link" ||
    hw === "trunk_link" ||
    hw === "primary_link"
  ) {
    return "road_major";
  }
  if (
    hw === "secondary" ||
    hw === "tertiary" ||
    hw === "secondary_link" ||
    hw === "tertiary_link"
  ) {
    return "road_minor";
  }
  if (
    inCore &&
    (hw === "residential" ||
      hw === "unclassified" ||
      hw === "pedestrian" ||
      hw === "living_street")
  ) {
    return "road_historic";
  }
  return null;
}

function isCoordsInCore(coords, coreBbox) {
  if (!coreBbox) return false;
  for (const [lng, lat] of coords) {
    if (
      lng >= coreBbox[0] &&
      lng <= coreBbox[2] &&
      lat >= coreBbox[1] &&
      lat <= coreBbox[3]
    ) {
      return true;
    }
  }
  return false;
}

/** Validates every single coordinate of a GeoJSON geometry against MAINLAND_BOUNDS */
function validateGeometryMainland(geometry) {
  const checkRing = (ring) => {
    for (const pt of ring) {
      if (!isWithinMainland(pt[0], pt[1])) return false;
    }
    return true;
  };
  if (geometry.type === "LineString") {
    return geometry.coordinates.length >= 2 && checkRing(geometry.coordinates);
  }
  if (geometry.type === "Polygon") {
    return geometry.coordinates.length >= 1 && geometry.coordinates.every(checkRing);
  }
  if (geometry.type === "MultiPolygon") {
    return (
      geometry.coordinates.length >= 1 &&
      geometry.coordinates.every((poly) => poly.length >= 1 && poly.every(checkRing))
    );
  }
  return false;
}

function clampBoxToMainland(box) {
  return [
    Math.max(MAINLAND_BOUNDS.minLng, box[0]),
    Math.max(MAINLAND_BOUNDS.minLat, box[1]),
    Math.min(MAINLAND_BOUNDS.maxLng, box[2]),
    Math.min(MAINLAND_BOUNDS.maxLat, box[3]),
  ];
}

function convertElementsToFeatures(elements, options) {
  const { clipBox, coreBbox = null, epsilon = MAJOR_CITY_EPS, minAreaDegSq = 2e-9 } = options;
  const safeClipBox = clampBoxToMainland(clipBox);

  const seenWayIds = new Set();
  const seenRelIds = new Set();
  const ways = [];
  const relations = [];

  for (const el of elements) {
    if (el.type === "way" && !seenWayIds.has(el.id)) {
      seenWayIds.add(el.id);
      ways.push(el);
    } else if (el.type === "relation" && !seenRelIds.has(el.id)) {
      seenRelIds.add(el.id);
      relations.push(el);
    }
  }

  const features = [];
  const consumedRelationWayIds = new Set();
  const stats = {
    water: 0,
    waterRelations: 0,
    waterWithHoles: 0,
    park: 0,
    waterway: 0,
    road_major: 0,
    road_minor: 0,
    road_historic: 0,
    bridge: 0,
    rejectedSovereignty: 0,
    namedWaterSample: [],
  };

  // 1. Relations first (water & park multipolygons — Hồ Hoàn Kiếm, Sông Hồng, Hồ Tây, Sông Hương, Sông Sài Gòn...)
  for (const rel of relations) {
    if (isForbiddenOsmTags(rel.tags)) {
      stats.rejectedSovereignty += 1;
      continue;
    }
    if (rel.tags?.type !== "multipolygon" && rel.tags?.type !== "waterway") continue;
    const kind = classifyWaterOrPark(rel.tags);
    if (!kind) continue;

    const polyEps = kind === "park" ? Math.max(epsilon, PARK_EPS) : epsilon;
    const { geometry, consumedWayIds } = stitchRelationRings(rel, safeClipBox, polyEps);
    for (const wid of consumedWayIds) consumedRelationWayIds.add(wid);
    if (!geometry) continue;
    if (!validateGeometryMainland(geometry)) {
      stats.rejectedSovereignty += 1;
      continue;
    }

    const name = pickCleanName(rel.tags);
    const props = name ? { k: kind, n: name } : { k: kind };
    features.push({ type: "Feature", properties: props, geometry });
    stats[kind] += 1;
    if (kind === "water") {
      stats.waterRelations += 1;
      const holeCount =
        geometry.type === "Polygon"
          ? geometry.coordinates.length - 1
          : geometry.coordinates.reduce((sum, poly) => sum + Math.max(0, poly.length - 1), 0);
      if (holeCount > 0) stats.waterWithHoles += 1;
      if (name && stats.namedWaterSample.length < 24) {
        stats.namedWaterSample.push(holeCount > 0 ? `${name} (${holeCount} inner)` : name);
      }
    }
  }

  // 2. Standalone Ways (closed water/park polygons + waterways + roads + bridges)
  for (const way of ways) {
    if (!way.tags || Object.keys(way.tags).length === 0) continue;
    if (isForbiddenOsmTags(way.tags)) {
      stats.rejectedSovereignty += 1;
      continue;
    }

    const rawCoords = geomToCoords(way.geometry);
    if (rawCoords.length < 2) continue;

    const isClosed =
      rawCoords.length >= 4 &&
      coordKey(rawCoords[0]) === coordKey(rawCoords[rawCoords.length - 1]);
    const polyKind = isClosed ? classifyWaterOrPark(way.tags) : null;

    if (polyKind && !consumedRelationWayIds.has(way.id)) {
      const clipped = clipRingToBox(rawCoords, safeClipBox);
      if (clipped.length >= 4) {
        const polyEps = polyKind === "park" ? Math.max(epsilon, PARK_EPS) : epsilon;
        const simplified = simplifyClosedRing(clipped, polyEps);
        const area = signedRingArea(simplified);
        if (simplified.length >= 4 && Math.abs(area) >= minAreaDegSq) {
          if (area < 0) simplified.reverse();
          const geometry = { type: "Polygon", coordinates: [simplified] };
          if (validateGeometryMainland(geometry)) {
            const name = pickCleanName(way.tags);
            const props = name ? { k: polyKind, n: name } : { k: polyKind };
            features.push({ type: "Feature", properties: props, geometry });
            stats[polyKind] += 1;
            if (polyKind === "water" && name && stats.namedWaterSample.length < 24) {
              stats.namedWaterSample.push(name);
            }
          } else {
            stats.rejectedSovereignty += 1;
          }
        }
      }
      continue;
    }

    const inCore = isCoordsInCore(rawCoords, coreBbox);
    const lineKind = classifyLinearWay(way.tags, inCore);
    if (!lineKind) continue;

    // Skip micro unnamed footway bridges (< ~35m) outside historic core to reduce clutter
    if (lineKind === "bridge") {
      const isMinorPath =
        way.tags.highway === "footway" ||
        way.tags.highway === "cycleway" ||
        way.tags.highway === "service" ||
        way.tags.highway === "path";
      const hasName = Boolean(pickCleanName(way.tags));
      if (isMinorPath && !hasName && !inCore && lineLengthDeg(rawCoords) < 0.0004) {
        continue;
      }
    }

    const clippedLines = clipLineStringToBox(rawCoords, safeClipBox);
    for (const line of clippedLines) {
      const simplified = dedupeAndRoundLine(douglasPeucker(line, epsilon));
      if (simplified.length < 2) continue;
      if (lineKind === "road_historic" && lineLengthDeg(simplified) < 0.00018) continue;

      const geometry = { type: "LineString", coordinates: simplified };
      if (!validateGeometryMainland(geometry)) {
        stats.rejectedSovereignty += 1;
        continue;
      }
      const name =
        lineKind === "bridge" || lineKind === "waterway" ? pickCleanName(way.tags) : undefined;
      const props = name ? { k: lineKind, n: name } : { k: lineKind };
      features.push({ type: "Feature", properties: props, geometry });
      stats[lineKind] += 1;
    }
  }

  return { features, stats };
}

function summarizePack(id, fc, stats) {
  const json = JSON.stringify(fc);
  const rawKb = (Buffer.byteLength(json) / 1024).toFixed(1);
  const gzKb = (gzipSync(json).length / 1024).toFixed(1);
  console.log(
    `  -> ${id}.geojson: ${fc.features.length} features | raw ${rawKb} KB | gzip ${gzKb} KB`,
  );
  console.log(
    `     water=${stats.water} (rels=${stats.waterRelations}, withHoles=${stats.waterWithHoles}), park=${stats.park}, waterway=${stats.waterway}, major=${stats.road_major}, minor=${stats.road_minor}, historic=${stats.road_historic}, bridge=${stats.bridge}, rejected=${stats.rejectedSovereignty}`,
  );
  if (stats.namedWaterSample.length > 0) {
    console.log(`     water sample: ${stats.namedWaterSample.slice(0, 12).join(" · ")}`);
  }
  return json;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const onlyArg = args.find((a) => a.startsWith("--only="));
  const onlySet = onlyArg
    ? new Set(
        onlyArg
          .slice("--only=".length)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      )
    : null;
  const skipProvincial = args.includes("--skip-provincial");

  await mkdir(URBAN_DIR, { recursive: true });

  const existingCounts = new Map();
  try {
    const prevRaw = await readFile(path.join(URBAN_DIR, "manifest.json"), "utf8");
    const prev = JSON.parse(prevRaw);
    for (const p of prev.packs ?? []) {
      existingCounts.set(p.id, p.featureCount ?? 0);
    }
  } catch {
    // Fresh build
  }

  const featureCountByPack = new Map(existingCounts);

  // 1. Build 6 primary urban packs (2 crisp `out geom;` requests per city)
  for (const spec of URBAN_PACK_SPECS) {
    if (onlySet && !onlySet.has(spec.id)) {
      console.log(`[skip] ${spec.id}`);
      continue;
    }
    console.log(`[urban] Fetching ${spec.id} (${spec.name})...`);
    const waterParkData = await fetchOverpass(
      buildUrbanWaterParkQuery(spec),
      `${spec.id}:water-park`,
    );
    await sleep(REQUEST_GAP_MS);
    const roadBridgeData = await fetchOverpass(
      buildUrbanRoadBridgeQuery(spec),
      `${spec.id}:roads-bridges`,
    );

    const pad = 0.012;
    const clipBox = [
      spec.bbox[0] - pad,
      spec.bbox[1] - pad,
      spec.bbox[2] + pad,
      spec.bbox[3] + pad,
    ];
    const combinedElements = [
      ...(waterParkData.elements ?? []),
      ...(roadBridgeData.elements ?? []),
    ];
    const { features, stats } = convertElementsToFeatures(combinedElements, {
      clipBox,
      coreBbox: spec.coreBbox,
      epsilon: MAJOR_CITY_EPS,
      minAreaDegSq: 1.5e-9,
    });

    if (features.length === 0 || stats.water === 0) {
      throw new Error(
        `Sanity check failed for ${spec.id}: features=${features.length}, water=${stats.water}`,
      );
    }

    const fc = { type: "FeatureCollection", features };
    const json = summarizePack(spec.id, fc, stats);
    await writeFile(path.join(URBAN_DIR, `${spec.id}.geojson`), json, "utf8");
    featureCountByPack.set(spec.id, features.length);
    await sleep(REQUEST_GAP_MS);
  }

  // 2. Build provincial-cores.geojson (28 remaining provincial capitals)
  if (!skipProvincial && (!onlySet || onlySet.has("provincial-cores"))) {
    console.log(
      `[provincial-cores] Fetching ${REMAINING_28_PROVINCES.length} remaining provincial capitals in batches...`,
    );
    const allProvincialFeatures = [];
    const totalStats = {
      water: 0,
      waterRelations: 0,
      waterWithHoles: 0,
      park: 0,
      waterway: 0,
      road_major: 0,
      road_minor: 0,
      road_historic: 0,
      bridge: 0,
      rejectedSovereignty: 0,
      namedWaterSample: [],
    };

    const BATCH_SIZE = 4;
    for (let i = 0; i < REMAINING_28_PROVINCES.length; i += BATCH_SIZE) {
      const batch = REMAINING_28_PROVINCES.slice(i, i + BATCH_SIZE);
      const label = batch.map((p) => p.name).join(", ");
      console.log(
        `  [batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(REMAINING_28_PROVINCES.length / BATCH_SIZE)}] ${label}...`,
      );
      const data = await fetchOverpass(
        buildProvincialBatchQuery(batch),
        `provincial-batch-${Math.floor(i / BATCH_SIZE) + 1}`,
      );
      let minLng = Infinity;
      let minLat = Infinity;
      let maxLng = -Infinity;
      let maxLat = -Infinity;
      for (const prov of batch) {
        minLng = Math.min(minLng, prov.centerLng - 0.08);
        maxLng = Math.max(maxLng, prov.centerLng + 0.08);
        minLat = Math.min(minLat, prov.centerLat - 0.08);
        maxLat = Math.max(maxLat, prov.centerLat + 0.08);
      }
      const { features, stats } = convertElementsToFeatures(data.elements ?? [], {
        clipBox: [minLng, minLat, maxLng, maxLat],
        coreBbox: null,
        epsilon: PROVINCIAL_EPS,
        minAreaDegSq: 4e-9,
      });
      allProvincialFeatures.push(...features);
      totalStats.water += stats.water;
      totalStats.waterRelations += stats.waterRelations;
      totalStats.waterWithHoles += stats.waterWithHoles;
      totalStats.park += stats.park;
      totalStats.waterway += stats.waterway;
      totalStats.road_major += stats.road_major;
      totalStats.road_minor += stats.road_minor;
      totalStats.road_historic += stats.road_historic;
      totalStats.bridge += stats.bridge;
      totalStats.rejectedSovereignty += stats.rejectedSovereignty;
      if (totalStats.namedWaterSample.length < 24) {
        totalStats.namedWaterSample.push(...stats.namedWaterSample);
      }
      await sleep(REQUEST_GAP_MS);
    }

    if (allProvincialFeatures.length === 0) {
      throw new Error("Sanity check failed for provincial-cores.geojson: 0 features");
    }

    const provincialFc = { type: "FeatureCollection", features: allProvincialFeatures };
    const provincialJson = summarizePack("provincial-cores", provincialFc, totalStats);
    await writeFile(path.join(URBAN_DIR, "provincial-cores.geojson"), provincialJson, "utf8");
    featureCountByPack.set("provincial-cores", allProvincialFeatures.length);
  }

  // 3. Write manifest.json
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: "© OpenStreetMap contributors (ODbL 1.0)",
    packs: [
      ...URBAN_PACK_SPECS.map((spec) => ({
        id: spec.id,
        name: spec.name,
        provinceCode: spec.provinceCode,
        url: `/maps/urban/${spec.id}.geojson`,
        bbox: spec.bbox,
        minZoom: spec.minZoom,
        featureCount: featureCountByPack.get(spec.id) ?? 0,
        landmarks: spec.landmarks,
      })),
      {
        id: "provincial-cores",
        name: "28 Tỉnh Lỵ Việt Nam",
        provinceCode: null,
        url: "/maps/urban/provincial-cores.geojson",
        bbox: [
          MAINLAND_BOUNDS.minLng,
          MAINLAND_BOUNDS.minLat,
          MAINLAND_BOUNDS.maxLng,
          MAINLAND_BOUNDS.maxLat,
        ],
        minZoom: 9.5,
        featureCount: featureCountByPack.get("provincial-cores") ?? 0,
        landmarks: [],
      },
    ],
  };

  const manifestPath = path.join(URBAN_DIR, "manifest.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[done] Wrote ${path.relative(REPO_ROOT, manifestPath)}`);
}

main().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});
