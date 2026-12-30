#!/usr/bin/env node
/**
 * Build 100% self-hosted Vietnam Vector Map package for Nghe Kể.
 *
 * Outputs (all served statically from apps/web/public/ — zero runtime external calls):
 *  - apps/web/public/maps/vietnam-34.geojson
 *  - apps/web/public/maps/vietnam-geography.geojson
 *  - apps/web/public/vendor/maplibre/maplibre-gl.js
 *  - apps/web/public/vendor/maplibre/maplibre-gl.css
 *
 * Data sources:
 *  - 34 Vietnam provinces (effective 01/7/2025): thanglequoc/vietnamese-provinces-database (MIT)
 *  - MapLibre GL JS 4.7.1: unpkg.com/maplibre-gl@4.7.1 (BSD-3-Clause)
 *
 * Usage:
 *   node tools/build-selfhosted-map.mjs [--skip-vendor] [--eps=0.0018]
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const MAPS_DIR = path.join(REPO_ROOT, "apps", "web", "public", "maps");
const MAPLIBRE_DIR = path.join(REPO_ROOT, "apps", "web", "public", "vendor", "maplibre");

const PROVINCES_BASE_URL =
  "https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/master/json/geojson";
const MAPLIBRE_VERSION = "4.7.1";
const MAPLIBRE_BASE_URL = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist`;

const DEFAULT_EPSILON = 0.0018; // ~200m tolerance; yields ~315 KB for all 34 provinces & 403 polygons
const COORD_PRECISION = 4; // 4 decimals (~11m)
const COORD_SCALE = 10 ** COORD_PRECISION;

/**
 * Authoritative 34 Vietnam provinces matching packages/shared/src/provinces.ts (effective 01/7/2025).
 */
const PROVINCES_34 = [
  { code: "01", slug: "01_ha_noi", name: "Hà Nội", unitType: "THANH_PHO", centerLat: 21.0285, centerLng: 105.8542, region: "BAC" },
  { code: "04", slug: "04_cao_bang", name: "Cao Bằng", unitType: "TINH", centerLat: 22.6657, centerLng: 106.2579, region: "BAC" },
  { code: "08", slug: "08_tuyen_quang", name: "Tuyên Quang", unitType: "TINH", centerLat: 21.8236, centerLng: 105.2142, region: "BAC" },
  { code: "11", slug: "11_dien_bien", name: "Điện Biên", unitType: "TINH", centerLat: 21.386, centerLng: 103.023, region: "BAC" },
  { code: "12", slug: "12_lai_chau", name: "Lai Châu", unitType: "TINH", centerLat: 22.3964, centerLng: 103.4582, region: "BAC" },
  { code: "14", slug: "14_son_la", name: "Sơn La", unitType: "TINH", centerLat: 21.3256, centerLng: 103.9188, region: "BAC" },
  { code: "15", slug: "15_lao_cai", name: "Lào Cai", unitType: "TINH", centerLat: 22.4856, centerLng: 103.9707, region: "BAC" },
  { code: "19", slug: "19_thai_nguyen", name: "Thái Nguyên", unitType: "TINH", centerLat: 21.5942, centerLng: 105.8482, region: "BAC" },
  { code: "20", slug: "20_lang_son", name: "Lạng Sơn", unitType: "TINH", centerLat: 21.8537, centerLng: 106.7615, region: "BAC" },
  { code: "22", slug: "22_quang_ninh", name: "Quảng Ninh", unitType: "TINH", centerLat: 20.9599, centerLng: 107.0425, region: "BAC" },
  { code: "24", slug: "24_bac_ninh", name: "Bắc Ninh", unitType: "TINH", centerLat: 21.1861, centerLng: 106.0763, region: "BAC" },
  { code: "25", slug: "25_phu_tho", name: "Phú Thọ", unitType: "TINH", centerLat: 21.3227, centerLng: 105.402, region: "BAC" },
  { code: "31", slug: "31_hai_phong", name: "Hải Phòng", unitType: "THANH_PHO", centerLat: 20.8449, centerLng: 106.6881, region: "BAC" },
  { code: "33", slug: "33_hung_yen", name: "Hưng Yên", unitType: "TINH", centerLat: 20.6464, centerLng: 106.0511, region: "BAC" },
  { code: "37", slug: "37_ninh_binh", name: "Ninh Bình", unitType: "TINH", centerLat: 20.2506, centerLng: 105.9745, region: "BAC" },
  { code: "38", slug: "38_thanh_hoa", name: "Thanh Hóa", unitType: "TINH", centerLat: 19.8067, centerLng: 105.7852, region: "TRUNG" },
  { code: "40", slug: "40_nghe_an", name: "Nghệ An", unitType: "TINH", centerLat: 18.6796, centerLng: 105.6813, region: "TRUNG" },
  { code: "42", slug: "42_ha_tinh", name: "Hà Tĩnh", unitType: "TINH", centerLat: 18.3428, centerLng: 105.9057, region: "TRUNG" },
  { code: "44", slug: "44_quang_tri", name: "Quảng Trị", unitType: "TINH", centerLat: 16.8163, centerLng: 107.1003, region: "TRUNG" },
  { code: "46", slug: "46_hue", name: "Huế", unitType: "THANH_PHO", centerLat: 16.4637, centerLng: 107.5909, region: "TRUNG" },
  { code: "48", slug: "48_da_nang", name: "Đà Nẵng", unitType: "THANH_PHO", centerLat: 16.0544, centerLng: 108.2022, region: "TRUNG" },
  { code: "51", slug: "51_quang_ngai", name: "Quảng Ngãi", unitType: "TINH", centerLat: 15.1214, centerLng: 108.8044, region: "TRUNG" },
  { code: "52", slug: "52_gia_lai", name: "Gia Lai", unitType: "TINH", centerLat: 13.9833, centerLng: 108.0, region: "TRUNG" },
  { code: "56", slug: "56_khanh_hoa", name: "Khánh Hòa", unitType: "TINH", centerLat: 12.2388, centerLng: 109.1967, region: "TRUNG" },
  { code: "66", slug: "66_dak_lak", name: "Đắk Lắk", unitType: "TINH", centerLat: 12.6667, centerLng: 108.05, region: "TRUNG" },
  { code: "68", slug: "68_lam_dong", name: "Lâm Đồng", unitType: "TINH", centerLat: 11.9404, centerLng: 108.4583, region: "TRUNG" },
  { code: "75", slug: "75_dong_nai", name: "Đồng Nai", unitType: "TINH", centerLat: 10.9574, centerLng: 106.8427, region: "NAM" },
  { code: "79", slug: "79_ho_chi_minh", name: "Hồ Chí Minh", unitType: "THANH_PHO", centerLat: 10.7769, centerLng: 106.7009, region: "NAM" },
  { code: "80", slug: "80_tay_ninh", name: "Tây Ninh", unitType: "TINH", centerLat: 11.3352, centerLng: 106.1099, region: "NAM" },
  { code: "82", slug: "82_dong_thap", name: "Đồng Tháp", unitType: "TINH", centerLat: 10.455, centerLng: 105.6327, region: "NAM" },
  { code: "86", slug: "86_vinh_long", name: "Vĩnh Long", unitType: "TINH", centerLat: 10.2537, centerLng: 105.9722, region: "NAM" },
  { code: "91", slug: "91_an_giang", name: "An Giang", unitType: "TINH", centerLat: 10.3864, centerLng: 105.4352, region: "NAM" },
  { code: "92", slug: "92_can_tho", name: "Cần Thơ", unitType: "THANH_PHO", centerLat: 10.0452, centerLng: 105.7469, region: "NAM" },
  { code: "96", slug: "96_ca_mau", name: "Cà Mau", unitType: "TINH", centerLat: 9.1768, centerLng: 105.1524, region: "NAM" },
];

// ---------------------------------------------------------------------------
// HTTP helpers with retry & validation
// ---------------------------------------------------------------------------

async function fetchWithRetry(url, { asJson = false, retries = 5 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "nghe-ke-selfhosted-map-builder/1.0" },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const text = await response.text();
      if (asJson) {
        return JSON.parse(text);
      }
      return text;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }
  }
  throw new Error(`Failed to fetch ${url} after ${retries} attempts: ${lastError?.message ?? lastError}`);
}

// ---------------------------------------------------------------------------
// Pure-Node Topology-Preserving Douglas–Peucker Simplifier
// ---------------------------------------------------------------------------

function roundCoord(val) {
  return Math.round(val * COORD_SCALE) / COORD_SCALE;
}

function roundPoint(p) {
  return [roundCoord(p[0]), roundCoord(p[1])];
}

function ptKey(p) {
  return `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
}

function edgeKey(a, b) {
  const ka = ptKey(a);
  const kb = ptKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

function perpDistSq(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) {
    return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
  }
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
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

/**
 * Returns positive if CCW (RFC 7946 exterior ring), negative if CW (hole).
 */
function signedRingArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area / 2;
}

function shouldReverseArcForCanonicalOrder(arc) {
  const n = arc.length;
  for (let i = 0; i < Math.floor(n / 2); i++) {
    const ka = ptKey(arc[i]);
    const kb = ptKey(arc[n - 1 - i]);
    if (ka !== kb) return ka > kb;
  }
  return false;
}

function simplifyCanonicalArc(arc, epsilon) {
  if (shouldReverseArcForCanonicalOrder(arc)) {
    return douglasPeucker(arc.slice().reverse(), epsilon).reverse();
  }
  return douglasPeucker(arc, epsilon);
}

function simplifyClosedRingAdaptive(openRing, baseEpsilon) {
  const n = openRing.length;
  if (n <= 3) {
    return [...openRing, openRing[0]];
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of openRing) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const diag = Math.hypot(maxX - minX, maxY - minY);
  let farIdx = 1;
  let farDistSq = -1;
  for (let i = 1; i < n; i++) {
    const d = (openRing[i][0] - openRing[0][0]) ** 2 + (openRing[i][1] - openRing[0][1]) ** 2;
    if (d > farDistSq) {
      farDistSq = d;
      farIdx = i;
    }
  }

  let localEps = Math.min(baseEpsilon, diag * 0.08);
  for (let attempt = 0; attempt < 5; attempt++) {
    const chainA = douglasPeucker(openRing.slice(0, farIdx + 1), localEps);
    const chainB = douglasPeucker([...openRing.slice(farIdx), openRing[0]], localEps);
    const merged = [...chainA.slice(0, -1), ...chainB];
    const finalized = roundAndCloseRing(merged);
    if (finalized.length >= 4 && Math.abs(signedRingArea(finalized)) > 0) {
      return finalized;
    }
    localEps *= 0.35;
  }
  return roundAndCloseRing([...openRing, openRing[0]]);
}

function roundAndCloseRing(ring) {
  const out = [];
  for (const p of ring) {
    const rp = roundPoint(p);
    if (out.length === 0 || out[out.length - 1][0] !== rp[0] || out[out.length - 1][1] !== rp[1]) {
      out.push(rp);
    }
  }
  if (out.length > 0 && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) {
    out.push([out[0][0], out[0][1]]);
  }
  return out;
}

function extractPolygons(geometry) {
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  throw new Error(`Unsupported geometry type: ${geometry.type}`);
}

function simplifyProvincesTopologically(rawProvinces, epsilon) {
  // 1. Index undirected edges across all 34 provinces to detect shared border segments.
  const edgeOwners = new Map();
  for (let pi = 0; pi < rawProvinces.length; pi++) {
    const polys = extractPolygons(rawProvinces[pi].geometry);
    for (const poly of polys) {
      for (const ring of poly) {
        for (let i = 0; i < ring.length - 1; i++) {
          const ek = edgeKey(ring[i], ring[i + 1]);
          let owners = edgeOwners.get(ek);
          if (!owners) {
            owners = new Set();
            edgeOwners.set(ek, owners);
          }
          owners.add(pi);
        }
      }
    }
  }

  function ownerSignature(a, b) {
    const owners = edgeOwners.get(edgeKey(a, b));
    if (!owners) return "";
    return Array.from(owners).sort((x, y) => x - y).join(",");
  }

  // 2. Simplify every ring, splitting at topological junctions so shared arcs simplify identically.
  return rawProvinces.map(({ meta, geometry }) => {
    const polys = extractPolygons(geometry);
    const simplifiedPolys = polys.map((poly) =>
      poly.map((ring, ringIdx) => {
        // Strip duplicate closing vertex if present
        const isClosed =
          ring.length > 1 &&
          ring[0][0] === ring[ring.length - 1][0] &&
          ring[0][1] === ring[ring.length - 1][1];
        const open = isClosed ? ring.slice(0, -1) : ring.slice();
        const n = open.length;

        const junctions = [];
        for (let i = 0; i < n; i++) {
          const prev = open[(i - 1 + n) % n];
          const curr = open[i];
          const next = open[(i + 1) % n];
          if (ownerSignature(prev, curr) !== ownerSignature(curr, next)) {
            junctions.push(i);
          }
        }

        let finalRing;
        if (junctions.length >= 2) {
          const combined = [];
          for (let j = 0; j < junctions.length; j++) {
            const start = junctions[j];
            const end = junctions[(j + 1) % junctions.length];
            const arc = [];
            let k = start;
            while (true) {
              arc.push(open[k]);
              if (k === end) break;
              k = (k + 1) % n;
            }
            const simplifiedArc = simplifyCanonicalArc(arc, epsilon);
            for (let m = 0; m < simplifiedArc.length - 1; m++) {
              combined.push(simplifiedArc[m]);
            }
          }
          combined.push(combined[0]);
          finalRing = roundAndCloseRing(combined);
          if (finalRing.length < 4 || Math.abs(signedRingArea(finalRing)) === 0) {
            finalRing = simplifyClosedRingAdaptive(open, epsilon);
          }
        } else {
          finalRing = simplifyClosedRingAdaptive(open, epsilon);
        }

        // Enforce RFC 7946 winding order: exterior CCW (> 0), holes CW (< 0).
        const area = signedRingArea(finalRing);
        if (ringIdx === 0 && area < 0) {
          finalRing.reverse();
        } else if (ringIdx > 0 && area > 0) {
          finalRing.reverse();
        }
        return finalRing;
      }),
    );

    const displayName = meta.unitType === "THANH_PHO" ? `TP. ${meta.name}` : `Tỉnh ${meta.name}`;
    return {
      type: "Feature",
      id: Number(meta.code),
      properties: {
        province_code: meta.code,
        name: meta.name,
        display_name: displayName,
        unit_type: meta.unitType,
        center_lat: meta.centerLat,
        center_lng: meta.centerLng,
        region: meta.region,
      },
      geometry:
        simplifiedPolys.length === 1
          ? { type: "Polygon", coordinates: simplifiedPolys[0] }
          : { type: "MultiPolygon", coordinates: simplifiedPolys },
    };
  });
}

// ---------------------------------------------------------------------------
// Geography Layer Builder (vietnam-geography.geojson)
// ---------------------------------------------------------------------------

function makeCirclePolygon(centerLng, centerLat, radiusLng, radiusLat, segments = 72) {
  const ring = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lng = roundCoord(centerLng + radiusLng * Math.cos(theta));
    const lat = roundCoord(centerLat + radiusLat * Math.sin(theta));
    ring.push([lng, lat]);
  }
  ring[ring.length - 1] = [ring[0][0], ring[0][1]];
  return [ring];
}

function buildGeographyFeatureCollection() {
  const features = [];

  // 1. Major Vietnamese rivers (real geographic courses)
  const rivers = [
    {
      name: "Sông Hồng",
      coordinates: [
        [103.855, 22.585], [103.972, 22.488], [104.14, 22.31], [104.355, 22.165],
        [104.595, 21.945], [104.868, 21.705], [105.055, 21.535], [105.235, 21.405],
        [105.408, 21.298], [105.515, 21.148], [105.71, 21.115], [105.858, 21.042],
        [105.915, 20.895], [106.038, 20.645], [106.215, 20.465], [106.395, 20.38],
        [106.585, 20.285],
      ],
    },
    {
      name: "Sông Đà",
      coordinates: [
        [102.515, 22.575], [102.79, 22.385], [103.005, 22.17], [103.155, 22.045],
        [103.575, 21.75], [103.995, 21.495], [104.365, 21.185], [104.645, 21.015],
        [104.935, 20.875], [105.335, 20.815], [105.325, 21.02], [105.375, 21.245],
      ],
    },
    {
      name: "Sông Lô",
      coordinates: [
        [104.885, 22.925], [104.985, 22.823], [104.96, 22.64], [104.875, 22.495],
        [105.03, 22.065], [105.215, 21.823], [105.195, 21.625], [105.315, 21.43],
        [105.418, 21.298],
      ],
    },
    {
      name: "Sông Mã",
      coordinates: [
        [103.22, 21.25], [103.51, 21.145], [103.755, 21.055], [104.06, 20.88],
        [104.48, 20.58], [104.88, 20.435], [105.23, 20.315], [105.465, 20.205],
        [105.655, 20.03], [105.795, 19.835], [105.925, 19.785],
      ],
    },
    {
      name: "Sông Cả (Lam)",
      coordinates: [
        [104.12, 19.425], [104.455, 19.285], [104.675, 19.16], [104.885, 19.04],
        [105.085, 18.93], [105.305, 18.89], [105.415, 18.785], [105.515, 18.698],
        [105.695, 18.65], [105.765, 18.758],
      ],
    },
    {
      name: "Sông Hương",
      coordinates: [
        [107.425, 16.245], [107.5, 16.32], [107.548, 16.392], [107.552, 16.435],
        [107.548, 16.453], [107.588, 16.468], [107.618, 16.505], [107.648, 16.565],
      ],
    },
    {
      name: "Sông Thu Bồn",
      coordinates: [
        [107.99, 15.145], [108.055, 15.365], [108.025, 15.545], [107.995, 15.685],
        [108.065, 15.795], [108.155, 15.845], [108.255, 15.855], [108.33, 15.875],
        [108.388, 15.885],
      ],
    },
    {
      name: "Sông Ba",
      coordinates: [
        [108.455, 14.475], [108.615, 14.185], [108.658, 13.955], [108.585, 13.685],
        [108.45, 13.39], [108.675, 13.215], [108.875, 13.1], [109.005, 13.05],
        [109.185, 13.075], [109.335, 13.075],
      ],
    },
    {
      name: "Sông Đồng Nai",
      coordinates: [
        [108.42, 12.145], [108.13, 12.02], [107.825, 11.835], [107.445, 11.575],
        [107.345, 11.335], [107.185, 11.215], [107.025, 11.115], [106.825, 10.945],
        [106.835, 10.815], [106.785, 10.665], [106.855, 10.425],
      ],
    },
    {
      name: "Sông Tiền",
      coordinates: [
        [105.205, 10.91], [105.35, 10.805], [105.485, 10.625], [105.615, 10.445],
        [105.765, 10.305], [105.97, 10.26], [106.165, 10.335], [106.365, 10.35],
        [106.565, 10.305], [106.765, 10.265],
      ],
    },
    {
      name: "Sông Hậu",
      coordinates: [
        [105.08, 10.95], [105.125, 10.71], [105.28, 10.545], [105.44, 10.388],
        [105.555, 10.268], [105.685, 10.145], [105.792, 10.038], [105.985, 9.81],
        [106.145, 9.615], [106.265, 9.495],
      ],
    },
  ];
  for (const river of rivers) {
    features.push({
      type: "Feature",
      properties: { layer: "river", name: river.name },
      geometry: { type: "LineString", coordinates: river.coordinates.map(roundPoint) },
    });
  }

  // 2. Sovereignty maritime halos (Hoàng Sa & Trường Sa)
  features.push(
    {
      type: "Feature",
      properties: {
        layer: "archipelago_ring",
        id: "hoang-sa-ring",
        group: "hoang-sa",
        name: "Quần đảo Hoàng Sa (Việt Nam)",
        province_code: "48",
      },
      geometry: {
        type: "Polygon",
        coordinates: makeCirclePolygon(111.6167, 16.5333, 1.35, 1.15, 72),
      },
    },
    {
      type: "Feature",
      properties: {
        layer: "archipelago_ring",
        id: "truong-sa-ring",
        group: "truong-sa",
        name: "Quần đảo Trường Sa (Việt Nam)",
        province_code: "56",
      },
      geometry: {
        type: "Polygon",
        coordinates: makeCirclePolygon(114.25, 9.85, 2.95, 2.55, 72),
      },
    },
  );

  // 3. Sovereignty islands (Hoàng Sa & Trường Sa)
  const sovereigntyIslands = [
    // Hoàng Sa (TP. Đà Nẵng — province 48)
    { name: "Đảo Phú Lâm", group: "hoang-sa", provinceCode: "48", lat: 16.835, lng: 112.338 },
    { name: "Đảo Hoàng Sa", group: "hoang-sa", provinceCode: "48", lat: 16.533, lng: 111.617 },
    { name: "Đảo Linh Côn", group: "hoang-sa", provinceCode: "48", lat: 16.667, lng: 112.733 },
    { name: "Đảo Tri Tôn", group: "hoang-sa", provinceCode: "48", lat: 15.783, lng: 111.2 },
    { name: "Đảo Quang Hòa", group: "hoang-sa", provinceCode: "48", lat: 16.447, lng: 111.71 },
    { name: "Đảo Hữu Nhật", group: "hoang-sa", provinceCode: "48", lat: 16.506, lng: 111.585 },
    // Trường Sa (Tỉnh Khánh Hòa — province 56)
    { name: "Đảo Song Tử Tây", group: "truong-sa", provinceCode: "56", lat: 11.429, lng: 114.332 },
    { name: "Đảo Trường Sa Lớn", group: "truong-sa", provinceCode: "56", lat: 8.644, lng: 111.919 },
    { name: "Đảo Nam Yết", group: "truong-sa", provinceCode: "56", lat: 10.179, lng: 114.365 },
    { name: "Đảo Sinh Tồn", group: "truong-sa", provinceCode: "56", lat: 9.885, lng: 114.329 },
    { name: "Đảo Sơn Ca", group: "truong-sa", provinceCode: "56", lat: 10.375, lng: 114.477 },
    { name: "Đảo Phan Vinh", group: "truong-sa", provinceCode: "56", lat: 8.972, lng: 113.702 },
    { name: "Đảo An Bang", group: "truong-sa", provinceCode: "56", lat: 7.889, lng: 112.905 },
  ];
  for (const island of sovereigntyIslands) {
    features.push({
      type: "Feature",
      properties: {
        layer: "sovereignty_island",
        name: island.name,
        group: island.group,
        province_code: island.provinceCode,
      },
      geometry: { type: "Point", coordinates: [roundCoord(island.lng), roundCoord(island.lat)] },
    });
  }

  // 4. Official sovereignty labels matching packages/shared/src/provinces.ts SOVEREIGNTY_LABELS
  const sovereigntyLabels = [
    {
      id: "hoang-sa",
      nameVi: "Quần đảo Hoàng Sa (Việt Nam)",
      provinceCode: "48",
      lat: 16.5333,
      lng: 111.6167,
    },
    {
      id: "truong-sa",
      nameVi: "Quần đảo Trường Sa (Việt Nam)",
      provinceCode: "56",
      lat: 9.65,
      lng: 114.25,
    },
  ];
  for (const label of sovereigntyLabels) {
    features.push({
      type: "Feature",
      properties: {
        layer: "sovereignty_label",
        id: label.id,
        nameVi: label.nameVi,
        name: label.nameVi,
        provinceCode: label.provinceCode,
        province_code: label.provinceCode,
      },
      geometry: { type: "Point", coordinates: [roundCoord(label.lng), roundCoord(label.lat)] },
    });
  }

  // 5. Sea & bay labels
  const seaLabels = [
    { name: "BIỂN ĐÔNG", lat: 14.2, lng: 112.4 },
    { name: "Vịnh Bắc Bộ", lat: 19.8, lng: 107.8 },
    { name: "Vịnh Thái Lan", lat: 9.4, lng: 102.6 },
  ];
  for (const sea of seaLabels) {
    features.push({
      type: "Feature",
      properties: { layer: "sea_label", name: sea.name },
      geometry: { type: "Point", coordinates: [roundCoord(sea.lng), roundCoord(sea.lat)] },
    });
  }

  // 6. Key Vietnamese cities & cultural landmarks (aligned to 34-province codes)
  const cityLabels = [
    // Tier 1: 6 centrally-governed cities
    { name: "Hà Nội", tier: 1, province_code: "01", lat: 21.0285, lng: 105.8542 },
    { name: "Hải Phòng", tier: 1, province_code: "31", lat: 20.8449, lng: 106.6881 },
    { name: "Huế", tier: 1, province_code: "46", lat: 16.4637, lng: 107.5909 },
    { name: "Đà Nẵng", tier: 1, province_code: "48", lat: 16.0544, lng: 108.2022 },
    { name: "TP. Hồ Chí Minh", tier: 1, province_code: "79", lat: 10.7769, lng: 106.7009 },
    { name: "Cần Thơ", tier: 1, province_code: "92", lat: 10.0452, lng: 105.7469 },
    // Tier 2: Iconic cities, heritage spots & islands
    { name: "Sa Pa", tier: 2, province_code: "15", lat: 22.3364, lng: 103.8438 },
    { name: "Điện Biên Phủ", tier: 2, province_code: "11", lat: 21.386, lng: 103.0168 },
    { name: "Hạ Long", tier: 2, province_code: "22", lat: 20.9599, lng: 107.0748 },
    { name: "Cát Bà", tier: 2, province_code: "31", lat: 20.7278, lng: 107.047 },
    { name: "Ninh Bình", tier: 2, province_code: "37", lat: 20.2506, lng: 105.9745 },
    { name: "Vinh", tier: 2, province_code: "40", lat: 18.6796, lng: 105.6813 },
    { name: "Phong Nha", tier: 2, province_code: "44", lat: 17.591, lng: 106.283 },
    { name: "Hội An", tier: 2, province_code: "48", lat: 15.8801, lng: 108.338 },
    { name: "Lý Sơn", tier: 2, province_code: "51", lat: 15.381, lng: 109.118 },
    { name: "Quy Nhơn", tier: 2, province_code: "52", lat: 13.783, lng: 109.2197 },
    { name: "Buôn Ma Thuột", tier: 2, province_code: "66", lat: 12.6667, lng: 108.0378 },
    { name: "Nha Trang", tier: 2, province_code: "56", lat: 12.2388, lng: 109.1967 },
    { name: "Đà Lạt", tier: 2, province_code: "68", lat: 11.9404, lng: 108.4583 },
    { name: "Vũng Tàu", tier: 2, province_code: "79", lat: 10.346, lng: 107.0843 },
    { name: "Côn Đảo", tier: 2, province_code: "79", lat: 8.683, lng: 106.606 },
    { name: "Phú Quốc", tier: 2, province_code: "91", lat: 10.227, lng: 103.984 },
    { name: "Cà Mau", tier: 2, province_code: "96", lat: 9.1768, lng: 105.1524 },
  ];
  for (const city of cityLabels) {
    features.push({
      type: "Feature",
      properties: {
        layer: "city_label",
        name: city.name,
        tier: city.tier,
        province_code: city.province_code,
      },
      geometry: { type: "Point", coordinates: [roundCoord(city.lng), roundCoord(city.lat)] },
    });
  }

  // 7. Subtle 2-degree cartographic graticule covering [100..118, 6..25]
  for (let lng = 100; lng <= 118; lng += 2) {
    const coords = [];
    for (let lat = 6; lat <= 25; lat += 1) {
      coords.push([lng, lat]);
    }
    features.push({
      type: "Feature",
      properties: { layer: "graticule", axis: "lon", degree: lng, label: `${lng}°Đ` },
      geometry: { type: "LineString", coordinates: coords },
    });
  }
  for (let lat = 6; lat <= 24; lat += 2) {
    const coords = [];
    for (let lng = 100; lng <= 118; lng += 1) {
      coords.push([lng, lat]);
    }
    features.push({
      type: "Feature",
      properties: { layer: "graticule", axis: "lat", degree: lat, label: `${lat}°B` },
      geometry: { type: "LineString", coordinates: coords },
    });
  }

  return { type: "FeatureCollection", features };
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const skipVendor = args.includes("--skip-vendor");
  const epsArg = args.find((a) => a.startsWith("--eps="));
  const epsilon = epsArg ? Number(epsArg.split("=")[1]) : DEFAULT_EPSILON;
  if (!Number.isFinite(epsilon) || epsilon <= 0) {
    throw new Error(`Invalid --eps value: ${epsArg}`);
  }

  await mkdir(MAPS_DIR, { recursive: true });
  await mkdir(MAPLIBRE_DIR, { recursive: true });

  console.log(`[1/3] Downloading all ${PROVINCES_34.length} Vietnam province GeoJSON files...`);
  const rawProvinces = [];
  const BATCH_SIZE = 6;
  for (let i = 0; i < PROVINCES_34.length; i += BATCH_SIZE) {
    const batch = PROVINCES_34.slice(i, i + BATCH_SIZE);
    const fetched = await Promise.all(
      batch.map(async (meta) => {
        const url = `${PROVINCES_BASE_URL}/${meta.slug}/${meta.slug}.geojson`;
        const fc = await fetchWithRetry(url, { asJson: true });
        if (!fc || fc.type !== "FeatureCollection" || !Array.isArray(fc.features) || fc.features.length === 0) {
          throw new Error(`Unexpected GeoJSON structure for ${meta.slug}`);
        }
        return { meta, geometry: fc.features[0].geometry };
      }),
    );
    rawProvinces.push(...fetched);
  }

  console.log(`[2/3] Simplifying 34 provinces topologically (eps=${epsilon}, precision=${COORD_PRECISION})...`);
  const simplifiedFeatures = simplifyProvincesTopologically(rawProvinces, epsilon);
  const vietnam34 = {
    type: "FeatureCollection",
    features: simplifiedFeatures,
  };
  const vietnam34Path = path.join(MAPS_DIR, "vietnam-34.geojson");
  const vietnam34Json = JSON.stringify(vietnam34);
  await writeFile(vietnam34Path, vietnam34Json, "utf8");
  console.log(`      Wrote ${path.relative(REPO_ROOT, vietnam34Path)} (${(Buffer.byteLength(vietnam34Json) / 1024).toFixed(1)} KB)`);

  const geography = buildGeographyFeatureCollection();
  const geographyPath = path.join(MAPS_DIR, "vietnam-geography.geojson");
  const geographyJson = JSON.stringify(geography);
  await writeFile(geographyPath, geographyJson, "utf8");
  console.log(`      Wrote ${path.relative(REPO_ROOT, geographyPath)} (${(Buffer.byteLength(geographyJson) / 1024).toFixed(1)} KB)`);

  if (!skipVendor) {
    console.log(`[3/3] Downloading & vendoring MapLibre GL JS ${MAPLIBRE_VERSION}...`);
    const [jsText, cssText] = await Promise.all([
      fetchWithRetry(`${MAPLIBRE_BASE_URL}/maplibre-gl.js`),
      fetchWithRetry(`${MAPLIBRE_BASE_URL}/maplibre-gl.css`),
    ]);
    if (!jsText.includes("MapLibre GL JS") || jsText.length < 100_000) {
      throw new Error("Downloaded maplibre-gl.js failed sanity check");
    }
    if (!cssText.includes(".maplibregl-map") || cssText.length < 10_000) {
      throw new Error("Downloaded maplibre-gl.css failed sanity check");
    }
    const jsPath = path.join(MAPLIBRE_DIR, "maplibre-gl.js");
    const cssPath = path.join(MAPLIBRE_DIR, "maplibre-gl.css");
    await Promise.all([
      writeFile(jsPath, jsText, "utf8"),
      writeFile(cssPath, cssText, "utf8"),
    ]);
    console.log(`      Wrote ${path.relative(REPO_ROOT, jsPath)} (${(Buffer.byteLength(jsText) / 1024).toFixed(1)} KB)`);
    console.log(`      Wrote ${path.relative(REPO_ROOT, cssPath)} (${(Buffer.byteLength(cssText) / 1024).toFixed(1)} KB)`);
  } else {
    console.log("[3/3] Skipped MapLibre GL vendor download (--skip-vendor).");
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});
