import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const VENDOR_DIR = join(ROOT, "apps/web/public/vendor/maplibre");
const MAPS_DIR = join(ROOT, "apps/web/public/maps");
const OUT_FILE = join(ROOT, "apps/mobile/src/features/map/cartography/maplibre-mobile-assets.json");

function roundCoords(value) {
  if (typeof value === "number") {
    return Math.round(value * 10000) / 10000;
  }
  if (Array.isArray(value)) {
    return value.map(roundCoords);
  }
  return value;
}

function compactGeoJson(raw) {
  const features = Array.isArray(raw.features)
    ? raw.features.map((feat) => ({
        type: "Feature",
        ...(feat.id !== undefined ? { id: feat.id } : {}),
        properties: feat.properties ?? {},
        geometry: feat.geometry
          ? {
              type: feat.geometry.type,
              coordinates: roundCoords(feat.geometry.coordinates),
            }
          : null,
      }))
    : [];
  return { type: "FeatureCollection", features };
}

function main() {
  const maplibreJs = readFileSync(join(VENDOR_DIR, "maplibre-gl.js"), "utf8").replace(
    /<\/script/gi,
    "<\\/script",
  );
  const maplibreCss = readFileSync(join(VENDOR_DIR, "maplibre-gl.css"), "utf8").replace(
    /<\/style/gi,
    "<\\/style",
  );
  const provincesRaw = JSON.parse(readFileSync(join(MAPS_DIR, "vietnam-34.geojson"), "utf8"));
  const geographyRaw = JSON.parse(readFileSync(join(MAPS_DIR, "vietnam-geography.geojson"), "utf8"));

  const payload = {
    version: 1,
    provincesCount: Array.isArray(provincesRaw.features) ? provincesRaw.features.length : 0,
    maplibreJs,
    maplibreCss,
    provincesGeoJson: compactGeoJson(provincesRaw),
    geographyGeoJson: compactGeoJson(geographyRaw),
  };

  mkdirSync(dirname(OUT_FILE), { recursive: true });
  const serialized = JSON.stringify(payload);
  writeFileSync(OUT_FILE, serialized, "utf8");
  console.log(
    `[build-mobile-maplibre-bundle] Đã xuất ${OUT_FILE} (${(serialized.length / 1024).toFixed(1)} KB, ${payload.provincesCount} tỉnh/thành)`,
  );
}

main();
