# Attribution & Licenses — Nghe Kể Self-Hosted Vietnam Vector Map

This directory (`apps/web/public/maps/`) together with the vendored renderer (`apps/web/public/vendor/maplibre/`) provides a **100% self-hosted, zero-external-API, zero-CDN** interactive vector map of Vietnam (34 provinces/cities effective 01/7/2025, prominently representing **Quần đảo Hoàng Sa (Việt Nam)** and **Quần đảo Trường Sa (Việt Nam)**).

All generated assets can be reproduced deterministically with:

```bash
node tools/build-selfhosted-map.mjs
node tools/build-map-relief.mjs
node tools/build-urban-layers.mjs
```

---

## 0. Topographic Shaded Relief, Bathymetry, Neighboring Geography & Mist (`vietnam-relief-{night,day}.webp`, `vietnam-neighbors.geojson`, `mist-veil.png`)

- **Elevation & Bathymetry Source:** AWS Open Data Terrain Tiles (Terrarium — NASA SRTM / ETOPO1 / GEBCO public domain), processed locally at build time via `tools/build-map-relief.mjs` into static WebP images (`0` runtime external calls).
- **Neighboring Land Silhouettes:** Natural Earth 10m Admin-0 Countries (Public Domain), simplified and clipped to Indochina & East Sea surroundings.
- **Atmospheric Mist Tile (`mist-veil.png`):** Procedurally generated seamless periodic 5-octave fBm texture authored inside `tools/build-map-relief.mjs`.

---

## 1. Vietnam 34-Province Administrative Boundaries (`vietnam-34.geojson`)

- **Source:** [thanglequoc/vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database) (`json/geojson/` 34-province export)
- **Processing:** Topology-preserving Douglas–Peucker simplification (`eps = 0.0018°`, 4-decimal coordinate precision, all 403 land & island polygons preserved) via `tools/build-selfhosted-map.mjs`, standardized against `packages/shared/src/provinces.ts`.
- **License:** MIT License

```text
MIT License

Copyright (c) 2021 Thang Le Quoc

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Vietnamese Geographic & Sovereignty Overlay (`vietnam-geography.geojson`)

- **Source:** Authored for Nghe Kể inside `tools/build-selfhosted-map.mjs`.
- **Contents:** Major Vietnamese rivers, maritime sovereignty halos and island coordinates for **Quần đảo Hoàng Sa (Việt Nam)** (`provinceCode: "48"`, TP. Đà Nẵng) and **Quần đảo Trường Sa (Việt Nam)** (`provinceCode: "56"`, Tỉnh Khánh Hòa), sea/bay labels (`BIỂN ĐÔNG`, `Vịnh Bắc Bộ`, `Vịnh Thái Lan`), key city/landmark labels, and a 2-degree cartographic graticule.

---

## 3. Urban Cartography Packs (`urban/manifest.json`, `urban/*.geojson`)

- **Source:** [OpenStreetMap](https://www.openstreetmap.org/copyright) (`© OpenStreetMap contributors`), extracted at build time via `tools/build-urban-layers.mjs` for 6 primary Vietnamese urban centers (`hanoi`, `hue`, `danang-hoian`, `dalat`, `hcm`, `cantho`) and 28 remaining provincial capitals (`provincial-cores.geojson`).
- **Scope & Sovereignty Hygiene:** Strictly limited to mainland urban water bodies (including stitched multipolygon outer/inner island rings), parks, canals/rivers, road networks, and bridges within `[102.1, 8.3] → [109.6, 23.4]`. All `boundary` and `place=sea|ocean` records are excluded at build time; zero runtime external requests.
- **License:** Open Database License (ODbL) 1.0 (`https://opendatacommons.org/licenses/odbl/1-0/`).

---

## 4. MapLibre GL JS v4.7.1 (`apps/web/public/vendor/maplibre/`)

- **Source:** [maplibre/maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js) (`v4.7.1`, `dist/maplibre-gl.js` & `dist/maplibre-gl.css`)
- **License:** 3-Clause BSD License

```text
Copyright (c) 2023, MapLibre contributors

All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

    * Redistributions of source code must retain the above copyright notice,
      this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above copyright notice,
      this list of conditions and the following disclaimer in the documentation
      and/or other materials provided with the distribution.
    * Neither the name of MapLibre GL JS nor the names of its contributors
      may be used to endorse or promote products derived from this software
      without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR
CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
