import { type AntiqueMapThemeMode, getAntiqueMapPalette } from "./antique-vignettes.js";
import type { AntiqueMapArtStyle } from "./types.js";

/**
 * Nguồn Vector Tile chuẩn OpenMapTiles toàn cầu miễn phí (không cần API key, cập nhật hàng tuần từ OSM).
 * Phủ chi tiết 100% đường sá, từng con ngõ/hẻm, lối đi bộ, cầu, sông suối, công viên, tòa nhà & tên đường
 * khắp 34/34 tỉnh/thành Việt Nam từ zoom 4 tới zoom 19 (overzoom vector sắc nét).
 *
 * Lưu ý chủ quyền (AGENTS.md #7 & #8, docs/10a):
 * - TUYỆT ĐỐI KHÔNG render nhãn hành chính ngoại lai hay ranh giới biển/tranh chấp từ nguồn này.
 * - Mọi ranh giới 34 tỉnh/thành mới và nhãn Quần đảo Hoàng Sa / Trường Sa (Việt Nam) luôn được phủ cứng
 *   từ dữ liệu nội bộ của Nghe Kể ở tầng trên cùng.
 */
export const ANTIQUE_VECTOR_SOURCE_ID = "openmaptiles";
export const OPENFREEMAP_VECTOR_SOURCE_URL = "https://tiles.openfreemap.org/planet";
export const OPENFREEMAP_GLYPHS_URL = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";

export interface AntiqueVectorLayersOptions {
  /** Nếu có họa tiết Canvas `pat-building` / `pat-park` / `pat-water`, bật vẽ pattern cổ điển. */
  readonly usePatterns?: boolean;
  /** Có vẽ lớp đất/biển cơ sở hay không (Web có thể dùng lớp provinces-fill bên dưới nên tùy chọn). */
  readonly includeWaterAndLandcover?: boolean;
  /** Có vẽ nhãn tên đường/ngõ/sông/đỉnh núi/số nhà tiếng Việt hay không. */
  readonly includeLabels?: boolean;
  /** Khi bật, hạ độ đậm nhãn bản đồ nền OpenMapTiles (<= 0.22) để không đè chữ dưới tiểu họa 2D. */
  readonly dimBaseLabels?: boolean;
}

const VI_NAME_EXPR = ["coalesce", ["get", "name:vi"], ["get", "name"]];

/**
 * Sinh danh sách đầy đủ các lớp MapLibre Vector (OpenMapTiles schema) cho bản đồ Việt Nam chi tiết từng con ngõ,
 * tô màu 100% theo 3 phong cách bản đồ cổ (`woodblock` · `inkwash` · `hybrid`) × 2 chế độ (`day` · `night`).
 */
export function buildAntiqueOpenMapTilesLayers(
  artStyle: AntiqueMapArtStyle,
  mode: AntiqueMapThemeMode,
  options: AntiqueVectorLayersOptions = {},
): readonly Record<string, unknown>[] {
  const isNight = mode === "night";
  const p = getAntiqueMapPalette(artStyle, mode);
  const usePatterns = options.usePatterns ?? false;
  const includeWaterAndLandcover = options.includeWaterAndLandcover ?? true;
  const includeLabels = options.includeLabels ?? true;
  const dimBaseLabels = options.dimBaseLabels ?? false;
  const majorLabelOpacity = dimBaseLabels ? 0.22 : 0.88;
  const minorLabelOpacity = dimBaseLabels ? 0.18 : 0.24;

  const casingColor = isNight ? "rgba(20, 17, 15, 0.84)" : p.roadLine;
  const alleyCasing = isNight ? "rgba(20, 17, 15, 0.72)" : "rgba(30, 25, 21, 0.30)";
  const alleyFill = isNight
    ? artStyle === "inkwash"
      ? "#241E1A"
      : "#2B241F"
    : artStyle === "woodblock"
      ? "#EFE8DA"
      : "#F6F1E7";
  const residentialWash = isNight
    ? artStyle === "inkwash"
      ? "rgba(38, 32, 28, 0.36)"
      : "rgba(42, 34, 29, 0.34)"
    : artStyle === "inkwash"
      ? "rgba(222, 214, 201, 0.42)"
      : "rgba(235, 226, 210, 0.46)";
  const woodFill = isNight
    ? artStyle === "inkwash"
      ? "rgba(30, 40, 35, 0.56)"
      : "rgba(34, 44, 38, 0.52)"
    : artStyle === "woodblock"
      ? "rgba(188, 198, 174, 0.42)"
      : "rgba(176, 196, 180, 0.44)";
  const roadLabelColor = isNight ? "#EFE7DA" : "#1E1915";
  const roadLabelHalo = isNight ? "rgba(20, 17, 15, 0.92)" : "rgba(246, 241, 231, 0.94)";
  const alleyLabelColor = isNight ? "#A39688" : "#6B6056";
  const waterLabelColor = isNight ? "#8CBAB2" : "#2A5C55";
  const peakLabelColor = isNight ? "#C98A3A" : "#9E3B28";
  const bridgeColor = isNight ? "#C98A3A" : "#9E3B28";
  const railColor = isNight ? "rgba(201, 138, 58, 0.48)" : "rgba(30, 25, 21, 0.42)";

  const layers: Record<string, unknown>[] = [];

  if (includeWaterAndLandcover) {
    layers.push(
      {
        id: "ofm-landcover-wood",
        type: "fill",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "landcover",
        minzoom: 5,
        filter: ["in", ["get", "class"], ["literal", ["wood", "forest", "grass", "wetland"]]],
        paint: {
          "fill-color": woodFill,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.25, 10, 0.65, 14, 0.8],
        },
      },
      {
        id: "ofm-landuse-residential",
        type: "fill",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "landuse",
        minzoom: 9,
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["residential", "suburb", "neighbourhood", "commercial", "retail", "school", "hospital"]],
        ],
        paint: {
          "fill-color": residentialWash,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0, 11.5, 0.72, 15, 0.45],
        },
      },
      {
        id: "ofm-park-fill",
        type: "fill",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "park",
        minzoom: 6,
        paint: {
          "fill-color": p.parkFill,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.3, 11, 0.78],
        },
      },
      ...(usePatterns
        ? [
            {
              id: "ofm-park-pattern",
              type: "fill",
              source: ANTIQUE_VECTOR_SOURCE_ID,
              "source-layer": "park",
              minzoom: 11,
              paint: {
                "fill-pattern": "pat-park",
                "fill-opacity": artStyle === "inkwash" ? 0.62 : 0.76,
              },
            },
          ]
        : []),
      {
        id: "ofm-water-fill",
        type: "fill",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "water",
        minzoom: 8,
        paint: {
          "fill-color": p.fillWater,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0, 9.6, 0.96],
        },
      },
      ...(usePatterns
        ? [
            {
              id: "ofm-water-pattern",
              type: "fill",
              source: ANTIQUE_VECTOR_SOURCE_ID,
              "source-layer": "water",
              minzoom: 10.5,
              paint: {
                "fill-pattern": "pat-water",
                "fill-opacity": 0.88,
              },
            },
          ]
        : []),
      {
        id: "ofm-water-outline",
        type: "line",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "water",
        minzoom: 9.5,
        paint: {
          "line-color": isNight ? "rgba(140, 186, 178, 0.5)" : "rgba(42, 35, 28, 0.48)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 9.5, 0.6, 14, 1.3],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 9.5, 0, 10.5, 0.9],
        },
      },
      {
        id: "ofm-waterway-river",
        type: "line",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "waterway",
        minzoom: 6,
        filter: ["in", ["get", "class"], ["literal", ["river", "canal"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.fillWater,
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.7, 11, 2.2, 15, 5.4],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.65, 11, 0.95],
        },
      },
      {
        id: "ofm-waterway-stream",
        type: "line",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "waterway",
        minzoom: 11.8,
        filter: ["!", ["in", ["get", "class"], ["literal", ["river", "canal"]]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": p.fillWater,
          "line-width": ["interpolate", ["linear"], ["zoom"], 11.8, 0.55, 15.5, 2.1],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 11.8, 0, 13, 0.82],
        },
      },
    );
  }

  // Từng ngôi nhà thực tế toàn quốc Việt Nam (34/34 tỉnh) từ zoom 12.6 → 19
  layers.push(
    {
      id: "ofm-buildings-fill",
      type: "fill",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "building",
      minzoom: 12.6,
      paint: usePatterns
        ? {
            "fill-pattern": "pat-building",
            "fill-opacity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              12.6,
              0,
              13.8,
              artStyle === "inkwash" ? 0.76 : 0.9,
            ],
          }
        : {
            "fill-color": p.buildingFill,
            "fill-opacity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              12.6,
              0,
              13.8,
              artStyle === "inkwash" ? 0.72 : 0.88,
            ],
          },
    },
    {
      id: "ofm-buildings-outline",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "building",
      minzoom: 13.4,
      paint: {
        "line-color": p.buildingInk,
        "line-width": artStyle === "woodblock" ? 0.8 : 0.6,
        "line-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          13.4,
          0,
          14.5,
          artStyle === "inkwash" ? 0.44 : 0.72,
        ],
      },
    },
  );

  // Hệ thống 7 tầng đường sá & từng con ngõ, hẻm, lối đi bộ, đường sắt, cầu trên toàn Việt Nam
  layers.push(
    {
      id: "ofm-road-tunnel",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 11,
      filter: ["==", ["get", "brunnel"], "tunnel"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadMinor,
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.2, 16, 4.5],
        "line-dasharray": [3, 2.5],
        "line-opacity": 0.55,
      },
    },
    // Lối đi bộ, hẻm nhỏ đi bộ, đường mòn (zoom 13.8 → 19)
    {
      id: "ofm-road-path",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 13.8,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["in", ["get", "class"], ["literal", ["path", "track"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadLine,
        "line-width": ["interpolate", ["linear"], ["zoom"], 13.8, 0.7, 17, 1.8],
        "line-dasharray": [2.2, 2.2],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 13.8, 0, 14.8, 0.7],
      },
    },
    // Con ngõ, con ngách, hẻm, phố đi bộ (service + pedestrian — zoom 13.0 → 19!)
    {
      id: "ofm-road-alley-casing",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 13.0,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["service", "pedestrian"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": alleyCasing,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 13.0, 1.2, 15.5, 3.6, 18, 7.6],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 13.0, 0, 14.0, 0.85],
      },
    },
    {
      id: "ofm-road-alley",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 13.0,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["service", "pedestrian"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": alleyFill,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 13.0, 0.75, 15.5, 2.5, 18, 6.0],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 13.0, 0, 13.8, 0.94],
      },
    },
    // Đường phố khu dân cư & đường nhánh (minor — zoom 11.4 → 19)
    {
      id: "ofm-road-minor-casing",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 11.4,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["==", ["get", "class"], "minor"],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": casingColor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11.4, 1.3, 14.5, 4.4, 18, 11.5],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 11.4, 0, 12.6, 0.82],
      },
    },
    {
      id: "ofm-road-minor",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 11.4,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["==", ["get", "class"], "minor"],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadMinor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11.4, 0.8, 14.5, 3.1, 18, 9.6],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 11.4, 0, 12.2, 0.96],
      },
    },
    // Tỉnh lộ, đường phố lớn & đường trục liên phường/xã (secondary, tertiary — zoom 9.0 → 19)
    {
      id: "ofm-road-secondary-casing",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 9.0,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": casingColor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 9.0, 1.5, 13.5, 5.2, 18, 15.0],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 9.0, 0.2, 11.0, 0.86],
      },
    },
    {
      id: "ofm-road-secondary",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 9.0,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadMinor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 9.0, 0.9, 13.5, 3.8, 18, 12.6],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 9.0, 0.35, 10.6, 0.98],
      },
    },
    // Quốc lộ & đại lộ huyết mạch (primary, trunk — zoom 6.2 → 19)
    {
      id: "ofm-road-primary-casing",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 6.2,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["primary", "trunk"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": casingColor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 6.2, 1.4, 12.5, 6.2, 18, 18.0],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 6.2, 0.35, 9.5, 0.9],
      },
    },
    {
      id: "ofm-road-primary",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 6.2,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["primary", "trunk"]]],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadMajor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 6.2, 0.9, 12.5, 4.6, 18, 15.2],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 6.2, 0.55, 8.8, 0.98],
      },
    },
    // Cao tốc Bắc–Nam & đường vành đai (motorway — zoom 5.4 → 19)
    {
      id: "ofm-road-motorway-casing",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 5.4,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["==", ["get", "class"], "motorway"],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.fillAccent,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 5.4, 1.8, 12.5, 7.0, 18, 20.0],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 5.4, 0.45, 9.0, 0.85],
      },
    },
    {
      id: "ofm-road-motorway",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 5.4,
      filter: [
        "all",
        ["!=", ["get", "brunnel"], "tunnel"],
        ["!=", ["get", "brunnel"], "bridge"],
        ["==", ["get", "class"], "motorway"],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadMajor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 5.4, 1.0, 12.5, 5.2, 18, 17.0],
        "line-opacity": 0.96,
      },
    },
    // Đường sắt Bắc–Nam khắc nét gạch cổ
    {
      id: "ofm-rail-line",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 9.5,
      filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]],
      paint: {
        "line-color": railColor,
        "line-width": ["interpolate", ["linear"], ["zoom"], 9.5, 0.9, 15, 1.8],
      },
    },
    {
      id: "ofm-rail-ties",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]],
      paint: {
        "line-color": railColor,
        "line-width": 4.2,
        "line-dasharray": [0.4, 3.2],
      },
    },
    // Cầu bắc qua sông hồ
    {
      id: "ofm-bridge-casing",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 10.5,
      filter: ["==", ["get", "brunnel"], "bridge"],
      layout: { "line-cap": "butt", "line-join": "round" },
      paint: {
        "line-color": bridgeColor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 10.5, 2.4, 15.5, 7.6],
        "line-opacity": 0.88,
      },
    },
    {
      id: "ofm-bridge-fill",
      type: "line",
      source: ANTIQUE_VECTOR_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 10.5,
      filter: ["==", ["get", "brunnel"], "bridge"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.roadMajor,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 10.5, 1.4, 15.5, 5.4],
      },
    },
  );

  // Nhãn tên tiếng Việt: sông suối, công viên, đỉnh núi, tên đường lớn, tên phố/ngõ/hẻm và số nhà
  if (includeLabels) {
    layers.push(
      {
        id: "ofm-waterway-label",
        type: "symbol",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "waterway",
        minzoom: 10.5,
        layout: {
          "symbol-placement": "line",
          "text-field": VI_NAME_EXPR,
          "text-font": ["Noto Sans Italic"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 10.5, 10, 15, 13],
          "text-letter-spacing": 0.08,
          "text-max-angle": 35,
          "text-optional": true,
        },
        paint: {
          "text-color": waterLabelColor,
          "text-halo-color": roadLabelHalo,
          "text-halo-width": 1.3,
          "text-opacity": majorLabelOpacity,
        },
      },
      {
        id: "ofm-park-label",
        type: "symbol",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "park",
        minzoom: 12.2,
        layout: {
          "text-field": VI_NAME_EXPR,
          "text-font": ["Noto Sans Italic"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 12.2, 10, 16, 12.5],
          "text-max-width": 9,
          "text-optional": true,
        },
        paint: {
          "text-color": waterLabelColor,
          "text-halo-color": roadLabelHalo,
          "text-halo-width": 1.3,
          "text-opacity": minorLabelOpacity,
        },
      },
      {
        id: "ofm-mountain-peak-label",
        type: "symbol",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "mountain_peak",
        minzoom: 9.5,
        layout: {
          "text-field": [
            "case",
            ["has", "ele"],
            ["concat", "▲ ", VI_NAME_EXPR, "\n", ["to-string", ["get", "ele"]], " m"],
            ["concat", "▲ ", VI_NAME_EXPR],
          ],
          "text-font": ["Noto Sans Italic"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 9.5, 9.5, 14, 11.5],
          "text-max-width": 10,
          "text-optional": true,
        },
        paint: {
          "text-color": peakLabelColor,
          "text-halo-color": roadLabelHalo,
          "text-halo-width": 1.4,
          "text-opacity": majorLabelOpacity,
        },
      },
      {
        id: "ofm-road-label-major",
        type: "symbol",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "transportation_name",
        minzoom: 11.2,
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary"]],
        ],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 260,
          "text-field": VI_NAME_EXPR,
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 11.2, 10, 15, 12.5, 18, 14],
          "text-max-angle": 30,
          "text-padding": 3,
          "text-optional": true,
        },
        paint: {
          "text-color": roadLabelColor,
          "text-halo-color": roadLabelHalo,
          "text-halo-width": 1.8,
          "text-opacity": majorLabelOpacity,
        },
      },
      // Tên từng con phố nhỏ, con ngõ, con hẻm trên toàn quốc (zoom 13.5 → 19!)
      {
        id: "ofm-road-label-minor",
        type: "symbol",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "transportation_name",
        minzoom: 15.2,
        filter: ["in", ["get", "class"], ["literal", ["minor", "service", "pedestrian", "path", "track"]]],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 200,
          "text-field": VI_NAME_EXPR,
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 15.2, 9.5, 16.5, 11, 18, 12.5],
          "text-max-angle": 32,
          "text-padding": 2,
          "text-optional": true,
        },
        paint: {
          "text-color": alleyLabelColor,
          "text-halo-color": roadLabelHalo,
          "text-halo-width": 1.6,
          "text-opacity": minorLabelOpacity,
        },
      },
      {
        id: "ofm-housenumber-label",
        type: "symbol",
        source: ANTIQUE_VECTOR_SOURCE_ID,
        "source-layer": "housenumber",
        minzoom: 17.2,
        layout: {
          "text-field": ["get", "housenumber"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 9.5,
          "text-padding": 2,
          "text-optional": true,
        },
        paint: {
          "text-color": alleyLabelColor,
          "text-halo-color": roadLabelHalo,
          "text-halo-width": 1.1,
          "text-opacity": minorLabelOpacity,
        },
      },
    );
  }

  return layers;
}
