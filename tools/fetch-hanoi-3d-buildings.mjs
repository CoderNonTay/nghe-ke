#!/usr/bin/env node
/**
 * Build-time extractor for real OpenStreetMap 3D building footprints in Hoan Kiem & Hanoi Old Quarter.
 * Zero runtime network calls; sovereignty-clamped to mainland Hanoi core [105.840, 21.018] -> [105.866, 21.042].
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(REPO_ROOT, "apps", "web", "public", "maps", "urban", "hanoi-buildings-core.geojson");

// Hoan Kiem Lake + 36 Old Quarter streets + French Quarter rim
const BBOX = [21.0195, 105.8435, 21.0395, 105.8625]; // [south, west, north, east]
const QUERY = `[out:json][timeout:40];
(
  way["building"](${BBOX.join(",")});
);
out body;
>;
out skel qt;`;

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

function round5(n) {
  return Math.round(n * 100000) / 100000;
}

function estimateHeight(tags, idNum) {
  const rawH = tags?.height ? Number.parseFloat(String(tags.height).replace(/[^\d.]/g, "")) : Number.NaN;
  if (Number.isFinite(rawH) && rawH >= 3 && rawH <= 140) {
    return Math.round(rawH);
  }
  const levels = tags?.["building:levels"]
    ? Number.parseFloat(String(tags["building:levels"]).replace(/[^\d.]/g, ""))
    : Number.NaN;
  if (Number.isFinite(levels) && levels >= 1 && levels <= 40) {
    return Math.round(levels * 3.4 + 1.5);
  }
  const btype = String(tags?.building || "yes").toLowerCase();
  if (btype === "temple" || btype === "church" || btype === "cathedral" || btype === "civic") return 16;
  if (btype === "hotel" || btype === "commercial" || btype === "office") return 18 + (idNum % 4) * 4;
  if (btype === "apartments") return 22 + (idNum % 3) * 4;
  // Deterministic Old Quarter shophouse variety (2-4 floors = 8m..15m)
  return 8 + (idNum % 4) * 2.5;
}

function classifyPaletteBucket(tags, height, lat) {
  const btype = String(tags?.building || "").toLowerCase();
  if (
    tags?.historic ||
    btype === "temple" ||
    btype === "church" ||
    btype === "cathedral" ||
    btype === "civic" ||
    btype === "public" ||
    btype === "museum"
  ) {
    return "heritage";
  }
  if (height >= 22) return "tall";
  // North of Hoan Kiem Lake (~21.0315+) = Old Quarter warm tube houses; South = French Quarter civic blocks
  return lat >= 21.0315 ? "old_quarter" : "french_quarter";
}

async function fetchOverpass() {
  let lastErr = null;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "NgheKe-MapBuilder/2.0",
        },
        body: `data=${encodeURIComponent(QUERY)}`,
        signal: AbortSignal.timeout(42_000),
      });
      if (!res.ok) {
        lastErr = new Error(`${url} HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (Array.isArray(data?.elements) && data.elements.length > 0) {
        console.log(`Fetched ${data.elements.length} OSM elements from ${url}`);
        return data;
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error("All Overpass endpoints failed");
}

async function main() {
  const data = await fetchOverpass();
  const nodeMap = new Map();
  for (const el of data.elements) {
    if (el.type === "node") {
      nodeMap.set(el.id, [round5(el.lon), round5(el.lat)]);
    }
  }

  const features = [];
  for (const el of data.elements) {
    if (el.type !== "way" || !Array.isArray(el.nodes) || el.nodes.length < 4) continue;
    const ring = [];
    let sumLat = 0;
    let valid = true;
    for (const nid of el.nodes) {
      const pt = nodeMap.get(nid);
      if (!pt) {
        valid = false;
        break;
      }
      // Exclude Turtle Tower / Ngoc Son tiny footprints so custom 3D Blender models sit cleanly without Z-fighting
      if (pt[0] > 105.8515 && pt[0] < 105.8535 && pt[1] > 21.0272 && pt[1] < 21.0313) {
        valid = false;
        break;
      }
      ring.push(pt);
      sumLat += pt[1];
    }
    if (!valid || ring.length < 4) continue;
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push(first);
    }
    const avgLat = sumLat / ring.length;
    const h = estimateHeight(el.tags, el.id);
    const t = classifyPaletteBucket(el.tags, h, avgLat);
    const props = { h, t };
    if (el.tags?.name) props.n = String(el.tags.name).slice(0, 48);
    features.push({
      type: "Feature",
      properties: props,
      geometry: { type: "Polygon", coordinates: [ring] },
    });
  }

  const fc = {
    type: "FeatureCollection",
    features,
  };

  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  const json = JSON.stringify(fc);
  await writeFile(OUT_FILE, json, "utf8");
  console.log(`Wrote ${features.length} real 3D OSM buildings (${(json.length / 1024).toFixed(1)} KB) -> ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
