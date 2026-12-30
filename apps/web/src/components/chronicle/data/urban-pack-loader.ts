export type UrbanFeatureKind =
  | "water"
  | "park"
  | "waterway"
  | "road_major"
  | "road_minor"
  | "road_historic"
  | "bridge";

export type UrbanLandmarkKind = "water" | "bridge" | "district" | "heritage" | "park";

export interface UrbanLandmark {
  readonly name: string;
  readonly lng: number;
  readonly lat: number;
  readonly kind: UrbanLandmarkKind;
  readonly minZoom: number;
}

export interface UrbanLandmarkWithPack extends UrbanLandmark {
  readonly packId: string;
}

export interface UrbanPackManifestEntry {
  readonly id: string;
  readonly name: string;
  readonly provinceCode: string | null;
  readonly url: string;
  readonly bbox: readonly [number, number, number, number];
  readonly minZoom: number;
  readonly featureCount: number;
  readonly landmarks: readonly UrbanLandmark[];
}

export interface UrbanManifest {
  readonly version: number;
  readonly generatedAt: string;
  readonly attribution: string;
  readonly packs: readonly UrbanPackManifestEntry[];
}

export interface UrbanGeoJsonFeature {
  readonly type: "Feature";
  readonly properties: {
    readonly k: UrbanFeatureKind;
    readonly n?: string;
  };
  readonly geometry: {
    readonly type: "LineString" | "Polygon" | "MultiPolygon";
    readonly coordinates: unknown;
  };
}

export interface UrbanGeoJsonFeatureCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly UrbanGeoJsonFeature[];
}

export interface UrbanPedestalProperties {
  readonly name: string;
  readonly kind: Exclude<UrbanLandmarkKind, "park" | "water">;
  readonly packId: string;
  readonly height: number;
  readonly base: number;
  readonly minZoom: number;
}

export interface UrbanPedestalFeature {
  readonly type: "Feature";
  readonly properties: UrbanPedestalProperties;
  readonly geometry: {
    readonly type: "Polygon";
    readonly coordinates: readonly (readonly [number, number][])[];
  };
}

export interface UrbanPedestalFeatureCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly UrbanPedestalFeature[];
}

export const URBAN_MANIFEST_URL = "/maps/urban/manifest.json";
export const URBAN_PACK_MIN_ZOOM = 9.2;

const PREFETCH_PAD_DEG = 0.015;
const EMPTY_URBAN_FC: UrbanGeoJsonFeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

let manifestPromise: Promise<UrbanManifest | null> | null = null;
let cachedManifest: UrbanManifest | null = null;
const loadedPackFeatures = new Map<string, readonly UrbanGeoJsonFeature[]>();
const inFlightPacks = new Map<string, Promise<boolean>>();
let mergedCache: UrbanGeoJsonFeatureCollection = EMPTY_URBAN_FC;

export function bboxIntersects(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number],
  padDeg = PREFETCH_PAD_DEG,
): boolean {
  return (
    a[2] + padDeg >= b[0] &&
    a[0] - padDeg <= b[2] &&
    a[3] + padDeg >= b[1] &&
    a[1] - padDeg <= b[3]
  );
}

function bboxContainedIn(
  inner: readonly [number, number, number, number],
  outer: readonly [number, number, number, number],
): boolean {
  return (
    inner[0] >= outer[0] &&
    inner[1] >= outer[1] &&
    inner[2] <= outer[2] &&
    inner[3] <= outer[3]
  );
}

function rebuildMergedCache(): UrbanGeoJsonFeatureCollection {
  const combined: UrbanGeoJsonFeature[] = [];
  for (const list of loadedPackFeatures.values()) {
    for (const feat of list) {
      combined.push(feat);
    }
  }
  mergedCache = {
    type: "FeatureCollection",
    features: combined,
  };
  return mergedCache;
}

export function loadUrbanManifest(): Promise<UrbanManifest | null> {
  if (cachedManifest) return Promise.resolve(cachedManifest);
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return Promise.resolve(null);
  }
  if (!manifestPromise) {
    manifestPromise = fetch(URBAN_MANIFEST_URL)
      .then((res) => (res.ok ? (res.json() as Promise<UrbanManifest>) : null))
      .then((parsed) => {
        if (parsed && Array.isArray(parsed.packs)) {
          cachedManifest = parsed;
          return parsed;
        }
        return null;
      })
      .catch(() => null);
  }
  return manifestPromise;
}

export function extractUrbanLandmarks(
  manifest: UrbanManifest | null,
): readonly UrbanLandmarkWithPack[] {
  if (!manifest) return [];
  const out: UrbanLandmarkWithPack[] = [];
  for (const pack of manifest.packs) {
    for (const lm of pack.landmarks) {
      out.push({ ...lm, packId: pack.id });
    }
  }
  return out;
}

export function getLoadedUrbanManifest(): UrbanManifest | null {
  return cachedManifest;
}

function hashLandmarkKey(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildOctagonalFootprint(
  lng: number,
  lat: number,
  radiusMeters: number,
): readonly [number, number][] {
  const latRad = (lat * Math.PI) / 180;
  const dLat = radiusMeters / 111_320;
  const dLng = dLat / Math.max(0.2, Math.cos(latRad));
  const sides = 8;
  const ring: [number, number][] = [];
  for (let i = 0; i <= sides; i += 1) {
    const angle = (i % sides) * ((Math.PI * 2) / sides) + Math.PI / 8;
    const ptLng = lng + dLng * Math.cos(angle);
    const ptLat = lat + dLat * Math.sin(angle);
    ring.push([Number(ptLng.toFixed(6)), Number(ptLat.toFixed(6))]);
  }
  return ring;
}

/**
 * Tạo GeoJSON đa giác đế 3D (chiều cao 14–36 m) cho công trình biểu tượng từ `manifest.json`.
 * Không dựng khối cho `park` hay mặt nước `water`.
 */
export function buildUrbanLandmarkPedestalsGeoJson(
  manifest: UrbanManifest | null,
  zoom?: number,
): UrbanPedestalFeatureCollection {
  if (!manifest) {
    return { type: "FeatureCollection", features: [] };
  }
  const features: UrbanPedestalFeature[] = [];
  const hasZoom = typeof zoom === "number" && Number.isFinite(zoom);

  for (const pack of manifest.packs) {
    for (const lm of pack.landmarks) {
      if (lm.kind === "park" || lm.kind === "water") continue;
      if (!Number.isFinite(lm.lat) || !Number.isFinite(lm.lng)) continue;
      if (hasZoom && zoom < Math.max(9.8, lm.minZoom - 0.8)) continue;

      const h = hashLandmarkKey(`${pack.id}:${lm.name}`);
      const height =
        lm.kind === "heritage"
          ? 26 + (h % 11)
          : lm.kind === "bridge"
            ? 18 + (h % 7)
            : 14 + (h % 7);
      const radiusM =
        lm.kind === "heritage"
          ? 44 + (h % 12)
          : lm.kind === "bridge"
            ? 38 + (h % 10)
            : 48 + (h % 12);

      features.push({
        type: "Feature",
        properties: {
          name: lm.name,
          kind: lm.kind,
          packId: pack.id,
          height,
          base: 0,
          minZoom: lm.minZoom,
        },
        geometry: {
          type: "Polygon",
          coordinates: [buildOctagonalFootprint(lm.lng, lm.lat, radiusM)],
        },
      });
    }
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

export function getMergedUrbanGeoJson(): UrbanGeoJsonFeatureCollection {
  return mergedCache;
}

function fetchPackOnce(pack: UrbanPackManifestEntry): Promise<boolean> {
  if (loadedPackFeatures.has(pack.id)) {
    return Promise.resolve(false);
  }
  const existing = inFlightPacks.get(pack.id);
  if (existing) return existing;

  const task = fetch(pack.url)
    .then((res) => (res.ok ? (res.json() as Promise<UrbanGeoJsonFeatureCollection>) : null))
    .then((fc) => {
      inFlightPacks.delete(pack.id);
      if (!fc || !Array.isArray(fc.features)) return false;
      loadedPackFeatures.set(pack.id, fc.features);
      rebuildMergedCache();
      return true;
    })
    .catch(() => {
      inFlightPacks.delete(pack.id);
      return false;
    });

  inFlightPacks.set(pack.id, task);
  return task;
}

export async function ensureUrbanPacksForViewport(
  viewportBounds: readonly [number, number, number, number],
  zoom: number,
): Promise<{
  readonly changed: boolean;
  readonly data: UrbanGeoJsonFeatureCollection;
  readonly loadedPackIds: readonly string[];
}> {
  if (zoom < URBAN_PACK_MIN_ZOOM) {
    return {
      changed: false,
      data: mergedCache,
      loadedPackIds: Array.from(loadedPackFeatures.keys()),
    };
  }

  const manifest = await loadUrbanManifest();
  if (!manifest) {
    return {
      changed: false,
      data: mergedCache,
      loadedPackIds: Array.from(loadedPackFeatures.keys()),
    };
  }

  const majorPacks = manifest.packs.filter((p) => p.id !== "provincial-cores");
  const coveredByMajorPack = majorPacks.some((pack) =>
    bboxContainedIn(viewportBounds, pack.bbox),
  );

  const packsToFetch: UrbanPackManifestEntry[] = [];
  for (const pack of manifest.packs) {
    if (zoom < pack.minZoom) continue;
    if (pack.id === "provincial-cores" && coveredByMajorPack) continue;
    if (loadedPackFeatures.has(pack.id)) continue;
    if (bboxIntersects(viewportBounds, pack.bbox)) {
      packsToFetch.push(pack);
    }
  }

  if (packsToFetch.length === 0) {
    return {
      changed: false,
      data: mergedCache,
      loadedPackIds: Array.from(loadedPackFeatures.keys()),
    };
  }

  const results = await Promise.all(packsToFetch.map((pack) => fetchPackOnce(pack)));
  const changed = results.some(Boolean);
  return {
    changed,
    data: mergedCache,
    loadedPackIds: Array.from(loadedPackFeatures.keys()),
  };
}

export async function prefetchUrbanPackById(packId: string): Promise<boolean> {
  const manifest = await loadUrbanManifest();
  if (!manifest) return false;
  const pack = manifest.packs.find((p) => p.id === packId);
  if (!pack) return false;
  return fetchPackOnce(pack);
}
