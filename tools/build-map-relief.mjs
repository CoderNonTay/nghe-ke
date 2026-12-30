#!/usr/bin/env node
/**
 * Build bespoke self-hosted topographic relief, bathymetry, neighbor geography,
 * and seamless procedural mist textures for Nghe Kể ("Dư Địa Chí Đêm Sương").
 *
 * Outputs (all statically served from apps/web/public/maps/ — 0 runtime external calls):
 *  - apps/web/public/maps/vietnam-relief-night.webp  (Misty Midnight Emerald & Lacquer)
 *  - apps/web/public/maps/vietnam-relief-day.webp    (Antique Sơn Thủy Giấy Dó & Celadon Sea)
 *  - apps/web/public/maps/mist-veil.png              (512x512 seamless periodic 5-octave fBm mist)
 *  - apps/web/public/maps/vietnam-neighbors.geojson  (Indochina/China neighbors + clean mainland glow outline)
 *
 * Public-domain / Open Data Sources (fetched once at build time only):
 *  - AWS Open Data Terrarium elevation + bathymetry tiles (SRTM + ETOPO1, public domain)
 *  - Natural Earth 10m Admin-0 Countries (public domain)
 */

import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const MAPS_DIR = path.join(REPO_ROOT, "apps", "web", "public", "maps");

// Exact Web Mercator z=7 tile window covering [95.625°E..123.75°E, 2.811°N..29.535°N]
const TILE_Z = 7;
const TILE_X_MIN = 98;
const TILE_X_MAX = 107; // 10 tiles
const TILE_Y_MIN = 53;
const TILE_Y_MAX = 62; // 10 tiles
const TILE_SIZE = 256;
const RAW_W = (TILE_X_MAX - TILE_X_MIN + 1) * TILE_SIZE; // 2560
const RAW_H = (TILE_Y_MAX - TILE_Y_MIN + 1) * TILE_SIZE; // 2560
const OUT_W = 1792;
const OUT_H = 1792;

const TERRARIUM_URL = (z, x, y) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const NE_COUNTRIES_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson";

function tile2lon(x, z) {
  return (x / 2 ** z) * 360 - 180;
}

function tile2lat(y, z) {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** z;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export const RELIEF_BOUNDS = {
  west: tile2lon(TILE_X_MIN, TILE_Z),
  east: tile2lon(TILE_X_MAX + 1, TILE_Z),
  north: tile2lat(TILE_Y_MIN, TILE_Z),
  south: tile2lat(TILE_Y_MAX + 1, TILE_Z),
};

// ---------------------------------------------------------------------------
// Minimal Pure-Node PNG Decoder & Encoder (0 npm dependencies)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.concat([typeBytes, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, typeBytes, data, crc]);
}

function encodePng(width, height, pixels, channels = 4) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = channels === 4 ? 6 : 2; // RGBA or RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 0; // filter None
    const rowIn = y * stride;
    for (let i = 0; i < stride; i += 1) {
      raw[rowOut + 1 + i] = pixels[rowIn + i];
    }
  }

  const compressed = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(buf) {
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 2;
  const idats = [];

  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (type === "IHDR") {
      width = buf.readUInt32BE(dataStart);
      height = buf.readUInt32BE(dataStart + 4);
      const bitDepth = buf[dataStart + 8];
      colorType = buf[dataStart + 9];
      if (bitDepth !== 8) {
        throw new Error(`Unsupported PNG bitDepth=${bitDepth}`);
      }
    } else if (type === "IDAT") {
      idats.push(buf.subarray(dataStart, dataEnd));
    } else if (type === "IEND") {
      break;
    }
    offset = dataEnd + 4;
  }

  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = width * bpp;
  const inflated = inflateSync(Buffer.concat(idats));
  const out = new Uint8Array(width * height * bpp);

  for (let y = 0; y < height; y += 1) {
    const filter = inflated[y * (stride + 1)];
    const inRow = y * (stride + 1) + 1;
    const outRow = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const rawVal = inflated[inRow + x];
      const a = x >= bpp ? out[outRow + x - bpp] : 0;
      const b = y > 0 ? out[prevRow + x] : 0;
      const c = x >= bpp && y > 0 ? out[prevRow + x - bpp] : 0;
      let val = rawVal;
      if (filter === 1) val = (rawVal + a) & 0xff;
      else if (filter === 2) val = (rawVal + b) & 0xff;
      else if (filter === 3) val = (rawVal + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (rawVal + paethPredictor(a, b, c)) & 0xff;
      out[outRow + x] = val;
    }
  }

  return { width, height, bpp, data: out };
}

// ---------------------------------------------------------------------------
// Fetch & Stitch Terrarium DEM + Bathymetry Grid (2560 x 2560 meters)
// ---------------------------------------------------------------------------

async function fetchBufferWithRetry(url, retries = 4) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "nghe-ke-cartography-builder/2.0" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }
  }
  throw new Error(`Fetch failed for ${url}: ${lastErr?.message ?? lastErr}`);
}

async function buildElevationGrid() {
  const grid = new Float32Array(RAW_W * RAW_H);
  const jobs = [];
  for (let ty = TILE_Y_MIN; ty <= TILE_Y_MAX; ty += 1) {
    for (let tx = TILE_X_MIN; tx <= TILE_X_MAX; tx += 1) {
      jobs.push({ tx, ty });
    }
  }

  console.log(`[relief] Downloading ${jobs.length} Terrarium z=${TILE_Z} DEM+bathymetry tiles...`);
  const concurrency = 12;
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < jobs.length) {
      const job = jobs[nextIdx++];
      const buf = await fetchBufferWithRetry(TERRARIUM_URL(TILE_Z, job.tx, job.ty));
      const { width, height, bpp, data } = decodePng(buf);
      const ox = (job.tx - TILE_X_MIN) * TILE_SIZE;
      const oy = (job.ty - TILE_Y_MIN) * TILE_SIZE;
      for (let py = 0; py < height; py += 1) {
        const gRow = (oy + py) * RAW_W + ox;
        const pRow = py * width * bpp;
        for (let px = 0; px < width; px += 1) {
          const idx = pRow + px * bpp;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          grid[gRow + px] = r * 256 + g + b / 256 - 32768;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return grid;
}

// ---------------------------------------------------------------------------
// Swiss Multi-Directional Hillshade + Hypsometric & Bathymetric Color Grading
// ---------------------------------------------------------------------------

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function sampleRamp(stops, value) {
  if (value <= stops[0][0]) return stops[0][1];
  const last = stops[stops.length - 1];
  if (value >= last[0]) return last[1];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [v0, c0] = stops[i];
    const [v1, c1] = stops[i + 1];
    if (value <= v1) {
      const t = (value - v0) / Math.max(1e-6, v1 - v0);
      return [
        lerp(c0[0], c1[0], t),
        lerp(c0[1], c1[1], t),
        lerp(c0[2], c1[2], t),
      ];
    }
  }
  return last[1];
}

// 1) Đêm Phố Cổ — Midnight Emerald-Indigo Bathymetry & Moonlit Sculpted Mountain Relief
const NIGHT_OCEAN_STOPS = [
  [-4600, [5, 13, 22]],    // Deep Biển Đông abyss
  [-2600, [7, 21, 33]],    // Deep basin
  [-1200, [10, 31, 46]],   // Continental slope
  [-320, [14, 43, 59]],    // Outer shelf
  [-90, [20, 58, 72]],     // Continental shelf (Vịnh Bắc Bộ, Vịnh Thái Lan, Hoàng Sa/Trường Sa banks)
  [-24, [28, 76, 88]],     // Shallow turquoise-jade shoal
  [-1, [36, 94, 102]],     // Luminous coastal water rim
];

const NIGHT_LAND_STOPS = [
  [0, [17, 36, 39]],       // Deltas (Sông Hồng, Cửu Long) — deep pine-emerald
  [45, [21, 43, 44]],      // Lowland plains
  [220, [27, 52, 49]],     // Foothills & midlands
  [650, [38, 63, 55]],     // Trường Sơn & Tây Nguyên plateaus
  [1250, [58, 79, 66]],    // High ridges (Đà Lạt, Kon Tum)
  [1950, [86, 101, 84]],   // Hoàng Liên Sơn peaks
  [3100, [126, 134, 114]], // Fansipan moonlit crest
];

// 2) Giấy Dó Cổ — Hand-Tinted Antique Celadon Sea & Sơn Thủy Ink-Wash Mountain Relief
const DAY_OCEAN_STOPS = [
  [-4600, [146, 174, 181]], // Deep muted antique Prussian-celadon
  [-2400, [160, 187, 192]], // Mid sea
  [-900, [176, 200, 201]],  // Slope
  [-200, [193, 214, 210]],  // Continental shelf
  [-50, [207, 224, 218]],   // Shallow coastal shelf & archipelago banks
  [-1, [220, 234, 226]],    // Soft water edge
];

const DAY_LAND_STOPS = [
  [0, [238, 231, 212]],     // Warm handmade dó paper delta
  [45, [232, 224, 201]],    // Lowlands
  [220, [223, 213, 186]],   // Tea-washed foothills
  [650, [210, 198, 166]],   // Trường Sơn & Tây Nguyên
  [1250, [193, 179, 146]],  // High ink-wash mountain slopes
  [1950, [173, 158, 127]],  // Upper ridges
  [3100, [154, 140, 114]],  // Highest peaks
];

/** Mild 3x3 separable Gaussian blur on elevation to eliminate SRTM stair-stepping before shading */
function smoothElevation(src, w, h) {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      tmp[row + x] = 0.25 * src[row + xm] + 0.5 * src[row + x] + 0.25 * src[row + xp];
    }
  }
  for (let y = 0; y < h; y += 1) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x += 1) {
      dst[y * w + x] = 0.25 * tmp[ym * w + x] + 0.5 * tmp[y * w + x] + 0.25 * tmp[yp * w + x];
    }
  }
  return dst;
}

/** Deterministic subtle paper/film hash for micro-texture */
function fastHash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function renderShadedRelief(elevRaw, elevSmooth, mode) {
  const isNight = mode === "night";
  const oceanStops = isNight ? NIGHT_OCEAN_STOPS : DAY_OCEAN_STOPS;
  const landStops = isNight ? NIGHT_LAND_STOPS : DAY_LAND_STOPS;
  const rawRgb = new Uint8Array(RAW_W * RAW_H * 3);

  // Horizontal pixel spacing at ~16°N for z=7 is ~1175m
  const cellM = 1175;
  const zExagLand = isNight ? 3.8 : 3.2;
  const zExagSea = isNight ? 2.2 : 1.7;

  // Dual-light Swiss oblique illumination (NW primary 315° alt 42° + NNE fill 25° alt 55°)
  const az1 = (315 * Math.PI) / 180;
  const alt1 = (40 * Math.PI) / 180;
  const lx1 = Math.sin(az1) * Math.cos(alt1);
  const ly1 = -Math.cos(az1) * Math.cos(alt1);
  const lz1 = Math.sin(alt1);

  const az2 = (25 * Math.PI) / 180;
  const alt2 = (52 * Math.PI) / 180;
  const lx2 = Math.sin(az2) * Math.cos(alt2);
  const ly2 = -Math.cos(az2) * Math.cos(alt2);
  const lz2 = Math.sin(alt2);

  for (let y = 0; y < RAW_H; y += 1) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < RAW_H - 1 ? y + 1 : RAW_H - 1;
    const row = y * RAW_W;

    for (let x = 0; x < RAW_W; x += 1) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < RAW_W - 1 ? x + 1 : RAW_W - 1;

      const h = elevRaw[row + x];
      const hs = elevSmooth[row + x];
      const isSea = h < -0.5;

      // Central-difference gradient on smoothed DEM for silky mountain shading
      const exag = isSea ? zExagSea : zExagLand;
      const dzdx = ((elevSmooth[row + xp] - elevSmooth[row + xm]) / (2 * cellM)) * exag;
      const dzdy = ((elevSmooth[yp * RAW_W + x] - elevSmooth[ym * RAW_W + x]) / (2 * cellM)) * exag;

      const invLen = 1 / Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1);
      const nx = -dzdx * invLen;
      const ny = -dzdy * invLen;
      const nz = invLen;

      const dot1 = clamp(nx * lx1 + ny * ly1 + nz * lz1, 0, 1);
      const dot2 = clamp(nx * lx2 + ny * ly2 + nz * lz2, 0, 1);
      const shade = 0.74 * dot1 + 0.26 * dot2; // neutral flat ≈ 0.67
      const slope = Math.sqrt(dzdx * dzdx + dzdy * dzdy);

      const base = sampleRamp(isSea ? oceanStops : landStops, h);
      let r = base[0];
      let g = base[1];
      let b = base[2];

      if (isSea) {
        // Gentle underwater bathymetry trench shading + subtle depth contours
        const delta = (shade - 0.67) * (isNight ? 1.05 : 0.65);
        r *= 1 + delta * 0.55;
        g *= 1 + delta * 0.65;
        b *= 1 + delta * 0.7;

        // Subtle bathymetric depth rings at -100m, -500m, -1500m, -3000m
        const depthLevels = [-120, -600, -1800, -3200];
        for (const dl of depthLevels) {
          const dist = Math.abs(hs - dl);
          const tol = Math.max(12, Math.abs(dl) * 0.025);
          if (dist < tol) {
            const k = (1 - dist / tol) * (isNight ? 0.14 : 0.12);
            if (isNight) {
              r += 48 * k;
              g += 118 * k;
              b += 130 * k;
            } else {
              r -= 24 * k;
              g -= 18 * k;
              b -= 14 * k;
            }
          }
        }
      } else {
        // Sculpted mountain illumination + warm moonlight / sunlight highlight + deep valley shadow
        const rel = shade - 0.67;
        if (isNight) {
          if (rel > 0) {
            // Moonlit silver-amber highlight on sunlit mountain faces
            const hi = Math.min(1, rel * 2.55);
            r = lerp(r, Math.min(255, r * 1.48 + 46), hi * 0.76);
            g = lerp(g, Math.min(255, g * 1.42 + 40), hi * 0.74);
            b = lerp(b, Math.min(255, b * 1.28 + 26), hi * 0.68);
          } else {
            // Deep indigo-slate shadow in mountain troughs
            const sh = Math.min(1, -rel * 2.4);
            r = lerp(r, 7, sh * 0.72);
            g = lerp(g, 14, sh * 0.68);
            b = lerp(b, 21, sh * 0.62);
          }
          // Subtle topographic contour rings every 450m in highlands
          if (hs > 180) {
            const mod = hs % 450;
            const cDist = Math.min(mod, 450 - mod);
            if (cDist < 12) {
              const ck = (1 - cDist / 12) * 0.16;
              r += 72 * ck;
              g += 62 * ck;
              b += 38 * ck;
            }
          }
        } else {
          // Antique Sơn Thủy ink-wash shading on warm Giấy Dó paper
          if (rel > 0) {
            const hi = Math.min(1, rel * 2.1);
            r = lerp(r, 250, hi * 0.42);
            g = lerp(g, 245, hi * 0.4);
            b = lerp(b, 232, hi * 0.34);
          } else {
            const sh = Math.min(1, -rel * 2.25);
            r = lerp(r, 118, sh * 0.56);
            g = lerp(g, 108, sh * 0.54);
            b = lerp(b, 92, sh * 0.52);
          }
          // Delicate topographic ink contours every 450m
          if (hs > 180) {
            const mod = hs % 450;
            const cDist = Math.min(mod, 450 - mod);
            if (cDist < 11) {
              const ck = (1 - cDist / 11) * 0.14;
              r -= 38 * ck;
              g -= 36 * ck;
              b -= 32 * ck;
            }
          }
        }

        // Gentle ridge ambient occlusion boost so mountain spines feel tactile
        const ridgeLift = clamp(slope * 0.12, 0, 0.12);
        if (isNight) {
          r += ridgeLift * 24;
          g += ridgeLift * 20;
          b += ridgeLift * 12;
        }
      }

      // Very subtle organic grain for tactile lacquer / paper texture
      const grain = (fastHash(x, y) - 0.5) * (isNight ? 2.4 : 3.2);
      const outIdx = (row + x) * 3;
      rawRgb[outIdx] = clamp(Math.round(r + grain), 0, 255);
      rawRgb[outIdx + 1] = clamp(Math.round(g + grain), 0, 255);
      rawRgb[outIdx + 2] = clamp(Math.round(b + grain), 0, 255);
    }
  }

  // Bilinear supersampled downsample 2560 -> 1792 for ultra-clean anti-aliased ridges
  const outRgb = new Uint8Array(OUT_W * OUT_H * 3);
  const scaleX = RAW_W / OUT_W;
  const scaleY = RAW_H / OUT_H;

  for (let y = 0; y < OUT_H; y += 1) {
    const sy = (y + 0.5) * scaleY - 0.5;
    const y0 = clamp(Math.floor(sy), 0, RAW_H - 1);
    const y1 = clamp(y0 + 1, 0, RAW_H - 1);
    const fy = clamp(sy - y0, 0, 1);

    for (let x = 0; x < OUT_W; x += 1) {
      const sx = (x + 0.5) * scaleX - 0.5;
      const x0 = clamp(Math.floor(sx), 0, RAW_W - 1);
      const x1 = clamp(x0 + 1, 0, RAW_W - 1);
      const fx = clamp(sx - x0, 0, 1);

      const i00 = (y0 * RAW_W + x0) * 3;
      const i10 = (y0 * RAW_W + x1) * 3;
      const i01 = (y1 * RAW_W + x0) * 3;
      const i11 = (y1 * RAW_W + x1) * 3;
      const dst = (y * OUT_W + x) * 3;

      for (let c = 0; c < 3; c += 1) {
        const top = lerp(rawRgb[i00 + c], rawRgb[i10 + c], fx);
        const bot = lerp(rawRgb[i01 + c], rawRgb[i11 + c], fx);
        outRgb[dst + c] = Math.round(lerp(top, bot, fy));
      }
    }
  }

  return outRgb;
}

// ---------------------------------------------------------------------------
// Seamless Periodic 5-Octave fBm Organic Mist Tile (512 x 512 RGBA PNG)
// ---------------------------------------------------------------------------

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(x, y, period, seed) {
  const gx = x * period;
  const gy = y * period;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = smoothstep(gx - ix);
  const fy = smoothstep(gy - iy);

  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const v00 = fastHash(x0 + seed * 97, y0 + seed * 193);
  const v10 = fastHash(x1 + seed * 97, y0 + seed * 193);
  const v01 = fastHash(x0 + seed * 97, y1 + seed * 193);
  const v11 = fastHash(x1 + seed * 97, y1 + seed * 193);

  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function generateSeamlessMistPng(size = 512) {
  const pixels = new Uint8Array(size * size * 4);
  const octaves = [
    { period: 3, weight: 0.44, seed: 11 },
    { period: 6, weight: 0.27, seed: 23 },
    { period: 12, weight: 0.16, seed: 37 },
    { period: 24, weight: 0.09, seed: 53 },
    { period: 48, weight: 0.04, seed: 71 },
  ];

  for (let y = 0; y < size; y += 1) {
    const ny = y / size;
    for (let x = 0; x < size; x += 1) {
      const nx = x / size;
      // Domain-warped periodic fBm for genuinely wispy, billowing sơn thủy mountain clouds
      const warpX = (tileableValueNoise(nx, ny, 4, 101) - 0.5) * 0.14;
      const warpY = (tileableValueNoise(nx, ny, 4, 211) - 0.5) * 0.14;

      let fbm = 0;
      for (const oct of octaves) {
        fbm += tileableValueNoise(nx + warpX, ny + warpY, oct.period, oct.seed) * oct.weight;
      }

      // Soft S-curve cloud shaping: clear openings between misty wisps
      const cloud = clamp((fbm - 0.34) / 0.52, 0, 1);
      const silky = cloud * cloud * (3 - 2 * cloud);

      const idx = (y * size + x) * 4;
      pixels[idx] = 246;
      pixels[idx + 1] = 249;
      pixels[idx + 2] = 248;
      pixels[idx + 3] = Math.round(silky * 230);
    }
  }

  return encodePng(size, size, pixels, 4);
}

// ---------------------------------------------------------------------------
// Neighboring Countries GeoJSON + Clean Mainland Coastline Outline (0 reef blur!)
// ---------------------------------------------------------------------------

function roundCoord(v) {
  return Math.round(v * 1000) / 1000;
}

function simplifyRing(ring, eps = 0.015) {
  if (ring.length <= 4) return ring.map(([x, y]) => [roundCoord(x), roundCoord(y)]);
  const epsSq = eps * eps;
  const keep = new Uint8Array(ring.length);
  keep[0] = 1;
  keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];

  while (stack.length > 0) {
    const [s, e] = stack.pop();
    const a = ring[s];
    const b = ring[e];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    let maxD = -1;
    let maxI = -1;
    for (let i = s + 1; i < e; i += 1) {
      const p = ring[i];
      let d;
      if (lenSq === 0) {
        d = (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
      } else {
        const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq, 0, 1);
        d = (p[0] - (a[0] + t * dx)) ** 2 + (p[1] - (a[1] + t * dy)) ** 2;
      }
      if (d > maxD) {
        maxD = d;
        maxI = i;
      }
    }
    if (maxD > epsSq && maxI !== -1) {
      keep[maxI] = 1;
      stack.push([s, maxI], [maxI, e]);
    }
  }

  const out = [];
  for (let i = 0; i < ring.length; i += 1) {
    if (keep[i]) out.push([roundCoord(ring[i][0]), roundCoord(ring[i][1])]);
  }
  if (out.length < 4) return null;
  if (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1]) {
    out.push([out[0][0], out[0][1]]);
  }
  return out;
}

function polyIntersectsBbox(rings, minLng, minLat, maxLng, maxLat) {
  let bMinX = Infinity;
  let bMaxX = -Infinity;
  let bMinY = Infinity;
  let bMaxY = -Infinity;
  for (const pt of rings[0]) {
    if (pt[0] < bMinX) bMinX = pt[0];
    if (pt[0] > bMaxX) bMaxX = pt[0];
    if (pt[1] < bMinY) bMinY = pt[1];
    if (pt[1] > bMaxY) bMaxY = pt[1];
  }
  return !(bMaxX < minLng || bMinX > maxLng || bMaxY < minLat || bMinY > maxLat);
}

async function buildNeighborsAndCoastGeoJson() {
  console.log("[neighbors] Fetching Natural Earth 10m neighboring countries...");
  const neBuf = await fetchBufferWithRetry(NE_COUNTRIES_URL);
  const neData = JSON.parse(neBuf.toString("utf8"));

  const TARGET_ISOS = new Set([
    "LAO",
    "KHM",
    "THA",
    "CHN",
    "MMR",
    "MYS",
    "PHL",
    "BRN",
    "TWN",
    "HKG",
    "MAC",
    "IDN",
  ]);
  const features = [];

  for (const feat of neData.features ?? []) {
    const props = feat.properties ?? {};
    const iso = String(props.ADM0_A3 ?? props.ISO_A3 ?? "");
    if (!TARGET_ISOS.has(iso)) continue;

    const geom = feat.geometry;
    const rawPolys =
      geom?.type === "Polygon"
        ? [geom.coordinates]
        : geom?.type === "MultiPolygon"
          ? geom.coordinates
          : [];

    const keptPolys = [];
    for (const poly of rawPolys) {
      if (!poly?.[0] || !polyIntersectsBbox(poly, 90, 0, 126, 33)) continue;
      const outer = simplifyRing(poly[0], 0.018);
      if (!outer) continue;
      keptPolys.push([outer]);
    }
    if (keptPolys.length === 0) continue;

    features.push({
      type: "Feature",
      properties: {
        layer: "neighbor_land",
        iso,
        name: String(props.NAME ?? iso),
      },
      geometry: {
        type: "MultiPolygon",
        coordinates: keptPolys,
      },
    });
  }

  // Extract clean Vietnam mainland + nearshore islands outline (lng <= 110.2)
  // so coastal glow frames Vietnam cleanly WITHOUT creating yellow smudges on 139 tiny Trường Sa reef polygons!
  const vnRaw = JSON.parse(await readFile(path.join(MAPS_DIR, "vietnam-34.geojson"), "utf8"));
  const mainlandPolys = [];
  for (const feat of vnRaw.features ?? []) {
    const geom = feat.geometry;
    const polys =
      geom?.type === "Polygon"
        ? [geom.coordinates]
        : geom?.type === "MultiPolygon"
          ? geom.coordinates
          : [];
    for (const poly of polys) {
      const firstPt = poly?.[0]?.[0];
      if (!firstPt) continue;
      // Keep mainland + Phú Quốc + Côn Đảo + Cát Bà + Lý Sơn; exclude distant Spratly/Paracel reef dots
      if (firstPt[0] <= 110.2) {
        mainlandPolys.push(poly);
      }
    }
  }

  features.push({
    type: "Feature",
    properties: {
      layer: "vietnam_mainland_glow",
      name: "Vietnam Mainland & Coastal Islands",
    },
    geometry: {
      type: "MultiPolygon",
      coordinates: mainlandPolys,
    },
  });

  return { type: "FeatureCollection", features };
}

async function encodeWebpViaFfmpeg(pngBytes, outWebpPath) {
  const tmpPng = `${outWebpPath}.tmp.png`;
  await writeFile(tmpPng, pngBytes);
  try {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-i",
        tmpPng,
        "-c:v",
        "libwebp",
        "-quality",
        "88",
        "-compression_level",
        "6",
        outWebpPath,
      ],
      { stdio: "inherit" },
    );
  } finally {
    await rm(tmpPng, { force: true });
  }
}

async function main() {
  await mkdir(MAPS_DIR, { recursive: true });
  console.log("[relief] Exact Mercator bounds:", JSON.stringify(RELIEF_BOUNDS));

  const [elevRaw, neighborsGeo] = await Promise.all([
    buildElevationGrid(),
    buildNeighborsAndCoastGeoJson(),
  ]);

  console.log("[relief] Smoothing DEM & shading Night/Day Swiss cartographic relief...");
  const elevSmooth = smoothElevation(elevRaw, RAW_W, RAW_H);

  const nightRgb = renderShadedRelief(elevRaw, elevSmooth, "night");
  const dayRgb = renderShadedRelief(elevRaw, elevSmooth, "day");

  console.log("[relief] Encoding WebP basemaps + seamless mist texture...");
  const nightWebpPath = path.join(MAPS_DIR, "vietnam-relief-night.webp");
  const dayWebpPath = path.join(MAPS_DIR, "vietnam-relief-day.webp");
  const mistPngPath = path.join(MAPS_DIR, "mist-veil.png");
  const neighborsPath = path.join(MAPS_DIR, "vietnam-neighbors.geojson");

  await encodeWebpViaFfmpeg(encodePng(OUT_W, OUT_H, nightRgb, 3), nightWebpPath);
  await encodeWebpViaFfmpeg(encodePng(OUT_W, OUT_H, dayRgb, 3), dayWebpPath);
  await writeFile(mistPngPath, generateSeamlessMistPng(512));
  await writeFile(neighborsPath, JSON.stringify(neighborsGeo));

  console.log("[relief] DONE! Generated self-hosted cartographic assets:");
  console.log(`  - ${nightWebpPath}`);
  console.log(`  - ${dayWebpPath}`);
  console.log(`  - ${mistPngPath}`);
  console.log(`  - ${neighborsPath}`);
}

main().catch((err) => {
  console.error("[relief] ERROR:", err);
  process.exit(1);
});
