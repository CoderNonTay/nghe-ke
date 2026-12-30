import {
  ANTIQUE_LANDMARK_VIGNETTES,
  ANTIQUE_VECTOR_SOURCE_ID,
  type AntiqueMapArtStyle,
  buildAntiqueLandmarkSvg,
  buildAntiqueOpenMapTilesLayers,
  buildAntiqueUserBeaconSvg,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  DEFAULT_MAP_LAYER_VISIBILITY,
  getAntiqueLandmarkDrawingId,
  getAntiqueMapPalette,
  OPENFREEMAP_GLYPHS_URL,
  OPENFREEMAP_VECTOR_SOURCE_URL,
  SOVEREIGNTY_LABELS,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import {
  type ComponentType,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useReducedMotion } from "../../theme/motion";
import maplibreAssets from "./cartography/maplibre-mobile-assets.json";
import {
  PROVINCE_CARTOGRAPHY,
  SOVEREIGNTY_ANCHORS,
  type SovereigntyAnchor,
} from "./cartography/vietnam-cartography";
import type { MapCellCluster, MapPin, MapProvinceCluster, MapViewportBbox } from "./useMapFilters";
import { VietnamGeoMap2D, type VietnamGeoMap2DProps } from "./VietnamGeoMap2D";

interface WebViewHandle {
  injectJavaScript?: (script: string) => void;
}

interface VectorMapAssetsPayload {
  readonly version: number;
  readonly provincesCount: number;
  readonly maplibreJs: string;
  readonly maplibreCss: string;
  readonly provincesGeoJson: unknown;
  readonly geographyGeoJson: unknown;
}

const MAPLIBRE_ASSETS = maplibreAssets as unknown as VectorMapAssetsPayload;

const PROVINCE_LABELS_GEOJSON = {
  type: "FeatureCollection",
  features: VIETNAM_PROVINCES.map((p) => ({
    type: "Feature",
    properties: {
      code: p.code,
      name: p.name.replace(/^Thành phố |^Tỉnh /, ""),
      fullName: p.name,
    },
    geometry: {
      type: "Point",
      coordinates: [p.centerLng, p.centerLat],
    },
  })),
};

function resolveNativeWebViewComponent(): ComponentType<Record<string, unknown>> | null {
  if (Platform?.OS === "web") return null;
  if (typeof process !== "undefined" && process.env?.VITEST) {
    return null;
  }
  try {
    const mod = require("react-native-webview") as {
      WebView?: ComponentType<Record<string, unknown>>;
      default?: ComponentType<Record<string, unknown>>;
    };
    return mod.WebView ?? mod.default ?? null;
  } catch {
    return null;
  }
}

const SUPPRESSED_BASE_LABEL_LAYERS = new Set([
  "ofm-road-label-minor",
  "ofm-park-label",
  "ofm-housenumber-label",
]);

function buildMobileAntiqueMapStyle(artStyle: AntiqueMapArtStyle, styleMode: "night" | "day") {
  const isNight = styleMode === "night";
  const palette = getAntiqueMapPalette(artStyle, styleMode);
  const rawVectorLayers = buildAntiqueOpenMapTilesLayers(artStyle, styleMode, {
    usePatterns: true,
    includeWaterAndLandcover: true,
    includeLabels: true,
  });
  const vectorLayers = rawVectorLayers.map((layer) => {
    const id = typeof layer.id === "string" ? layer.id : "";
    if (!SUPPRESSED_BASE_LABEL_LAYERS.has(id)) return layer;
    const paint = (layer.paint && typeof layer.paint === "object" ? layer.paint : {}) as Record<
      string,
      unknown
    >;
    return {
      ...layer,
      paint: {
        ...paint,
        "text-opacity": 0.22,
      },
    };
  });

  return {
    version: 8,
    glyphs: OPENFREEMAP_GLYPHS_URL,
    sources: {
      [ANTIQUE_VECTOR_SOURCE_ID]: {
        type: "vector",
        url: OPENFREEMAP_VECTOR_SOURCE_URL,
      },
      "ngheke-provinces": {
        type: "geojson",
        data: MAPLIBRE_ASSETS.provincesGeoJson,
      },
      "ngheke-province-labels": {
        type: "geojson",
        data: PROVINCE_LABELS_GEOJSON,
      },
      "ngheke-geo": {
        type: "geojson",
        data: MAPLIBRE_ASSETS.geographyGeoJson,
      },
      "ngheke-unlock-zones": {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
      "ngheke-trail": {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
    },
    layers: [
      {
        id: "nk-bg",
        type: "background",
        paint: {
          "background-color": palette.sea,
        },
      },
      {
        id: "nk-archipelago-ring-fill",
        type: "fill",
        source: "ngheke-geo",
        filter: [
          "all",
          ["==", ["get", "layer"], "archipelago_ring"],
          ["==", ["geometry-type"], "Polygon"],
        ],
        paint: {
          "fill-color": isNight ? "rgba(201, 155, 86, 0.06)" : "rgba(143, 93, 30, 0.07)",
        },
      },
      {
        id: "nk-archipelago-ring-line",
        type: "line",
        source: "ngheke-geo",
        filter: ["==", ["get", "layer"], "archipelago_ring"],
        paint: {
          "line-color": isNight ? "rgba(201, 155, 86, 0.44)" : "rgba(143, 93, 30, 0.36)",
          "line-width": 1.0,
          "line-dasharray": [4, 3],
        },
      },
      {
        id: "nk-vietnam-land-base",
        type: "fill",
        source: "ngheke-provinces",
        paint: {
          "fill-color": palette.land,
          "fill-opacity": 0.98,
        },
      },
      // Toàn bộ 7 tầng đường sá, con ngõ, hẻm, cầu, sông suối, công viên, nhà cửa & tên đường tiếng Việt từ OpenFreeMap
      ...vectorLayers,
      // Ranh giới chuẩn 34 tỉnh/thành mới của Nghe Kể (AGENTS.md #7)
      {
        id: "nk-provinces-border",
        type: "line",
        source: "ngheke-provinces",
        paint: {
          "line-color": isNight ? "rgba(214, 174, 108, 0.42)" : "rgba(116, 82, 40, 0.38)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 4.5, 0.7, 10, 1.25, 13, 0.8],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 10.5, 0.95, 13.5, 0.35],
        },
      },
      {
        id: "nk-province-labels",
        type: "symbol",
        source: "ngheke-province-labels",
        minzoom: 5.4,
        maxzoom: 11.4,
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 5.4, 9.5, 8.5, 12, 11.0, 13],
          "text-max-width": 8,
          "text-padding": 4,
        },
        paint: {
          "text-color": isNight ? "#EFE7DA" : "#3B2B1C",
          "text-halo-color": isNight ? "rgba(20, 17, 15, 0.92)" : "rgba(246, 241, 229, 0.94)",
          "text-halo-width": 1.6,
          "text-opacity": ["interpolate", ["linear"], ["zoom"], 5.4, 0.85, 9.2, 0.85, 10.2, 0.22, 11.4, 0],
        },
      },
      // Các đảo thuộc Hoàng Sa & Trường Sa
      {
        id: "nk-sovereignty-islands",
        type: "circle",
        source: "ngheke-geo",
        filter: ["==", ["get", "layer"], "sovereignty_island"],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2.5, 8, 4.2],
          "circle-color": isNight ? "#C98A3A" : "#9E3B28",
          "circle-stroke-color": isNight ? "#14110F" : "#F6F1E7",
          "circle-stroke-width": 1.1,
        },
      },
      // Vùng mờ mở khóa GPS của câu chuyện đang chọn
      {
        id: "nk-unlock-zone-fill",
        type: "fill",
        source: "ngheke-unlock-zones",
        paint: {
          "fill-color": isNight ? "#DFBA7B" : "#8F5D1E",
          "fill-opacity": 0.14,
        },
      },
      {
        id: "nk-unlock-zone-line",
        type: "line",
        source: "ngheke-unlock-zones",
        paint: {
          "line-color": isNight ? "#DFBA7B" : "#8F5D1E",
          "line-width": 1.5,
          "line-dasharray": [3, 3],
          "line-opacity": 0.9,
        },
      },
      // Tuyến Cung Đường Đèn Lồng
      {
        id: "nk-trail-glow",
        type: "line",
        source: "ngheke-trail",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": isNight ? "#E2BE7F" : "#8F5D1E",
          "line-width": 6,
          "line-blur": 4,
          "line-opacity": 0.34,
        },
      },
      {
        id: "nk-trail-line",
        type: "line",
        source: "ngheke-trail",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": isNight ? "#E2BE7F" : "#8F5D1E",
          "line-width": 2.4,
          "line-dasharray": [2.2, 2],
          "line-opacity": 0.95,
        },
      },
    ],
  };
}

function buildAntiqueStoryPinSvgHtml(
  artStyle: AntiqueMapArtStyle,
  styleMode: "night" | "day",
  category: string,
  unlocked: boolean,
  selected: boolean,
): string {
  const p = getAntiqueMapPalette(artStyle, styleMode);
  const size = selected ? 34 : 28;
  if (artStyle === "woodblock" || (artStyle === "hybrid" && unlocked)) {
    const fill = unlocked ? p.fillAccent : p.fillMain;
    const glyphColor = unlocked ? "#FAF5EB" : p.fillAccent;
    return `<svg width="${size}" height="${Math.round(size * 1.15)}" viewBox="0 0 36 42" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="28" height="28" rx="4" fill="${fill}" stroke="${p.stroke}" stroke-width="${selected ? 2 : 1.5}"/><rect x="7.5" y="7.5" width="21" height="21" rx="2" fill="none" stroke="${glyphColor}" ${unlocked ? "" : 'stroke-dasharray="2 2"'} stroke-width="1"/><path d="M13 14 H23 M18 14 V24 M14 21 H22" stroke="${glyphColor}" stroke-linecap="round" stroke-width="1.8"/><polygon points="14,32 22,32 18,39" fill="${fill}" stroke="${p.stroke}" stroke-width="1.2"/></svg>`;
  }
  const core = category === "LEGEND_MYSTERY" ? p.fillAccent : unlocked ? p.fillWater : p.ember;
  return `<svg width="${size}" height="${Math.round(size * 1.2)}" viewBox="0 0 38 46" xmlns="http://www.w3.org/2000/svg"><circle cx="19" cy="18" r="15" fill="${core}" opacity="${styleMode === "night" ? 0.28 : 0.16}"/><polygon points="19,5 27,11 26,23 19,28 12,23 11,11" fill="${core}" stroke="${p.stroke}" stroke-width="${selected ? 1.9 : 1.4}"/><circle cx="19" cy="16.5" r="3.2" fill="#FFF7E0" opacity="0.92"/><line x1="19" y1="28" x2="19" y2="41" stroke="${p.stroke}" stroke-linecap="round" stroke-width="1.4"/><circle cx="19" cy="42" r="2.2" fill="${p.stroke}"/></svg>`;
}

function buildMapLibreWebViewHtml(
  initialCenter: readonly [number, number],
  initialZoom: number,
  initialReduceMotion: boolean,
): string {
  const sovereigntyJson = JSON.stringify(SOVEREIGNTY_LABELS);
  const reduceMotionAttr = initialReduceMotion ? ' data-reduce-motion="true"' : ' data-reduce-motion="false"';
  return `<!DOCTYPE html>
<html lang="vi"${reduceMotionAttr}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>${MAPLIBRE_ASSETS.maplibreCss}</style>
<style>
  html, body, #map { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#14110F; -webkit-user-select:none; user-select:none; touch-action:none; }
  .maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right, .maplibregl-ctrl-top-left, .maplibregl-ctrl-top-right { display:none !important; }
  .nk-marker-btn { background:transparent; border:0; padding:0; margin:0; cursor:pointer; outline:none; -webkit-tap-highlight-color:transparent; }
  .nk-pin-wrap { position:relative; display:flex; align-items:center; justify-content:center; filter:drop-shadow(0 2px 5px rgba(20,17,15,0.45)); transition:transform 160ms ease-out; }
  .nk-pin-wrap.is-selected { transform:scale(1.18) translateY(-3px); }
  .nk-cluster-pill { min-width:34px; height:34px; padding:0 9px; border-radius:999px; border:1.5px solid rgba(201,138,58,0.72); background:rgba(29,24,21,0.94); color:#EFE7DA; font-family:sans-serif; font-size:12px; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 10px rgba(20,17,15,0.42); }
  .nk-cluster-pill.is-day { background:rgba(253,251,247,0.96); color:#1E1915; border-color:#9E3B28; }
  .nk-vignette { display:flex; flex-direction:column; align-items:center; pointer-events:none; }
  .nk-vignette-inner { display:flex; flex-direction:column; align-items:center; transform-origin:bottom center; transition:transform 180ms ease, opacity 180ms ease; pointer-events:auto; }
  .nk-vignette[data-visible="false"] .nk-vignette-inner { opacity:0 !important; visibility:hidden; pointer-events:none !important; }
  .nk-sov-wrap { pointer-events:none; }
  .nk-sov-label { padding:2px 7px; border-radius:999px; font-family:serif; font-size:9.8px; white-space:nowrap; letter-spacing:0.15px; pointer-events:auto; transition:opacity 180ms ease; }
  .nk-sov-wrap[data-visible="false"] .nk-sov-label { opacity:0 !important; visibility:hidden; pointer-events:none !important; }
  .nk-vignette-label { margin-top:-3px; padding:1px 6px; border-radius:999px; font-family:serif; font-size:9.5px; white-space:nowrap; letter-spacing:0.2px; }
  .nk-vignette-label.is-night { background:rgba(29,24,21,0.92); color:#EFE7DA; border:1px solid rgba(201,138,58,0.40); }
  .nk-vignette-label.is-day { background:rgba(253,251,247,0.96); color:#1E1915; border:1px solid rgba(158,59,40,0.26); }
  .nk-sov-label.is-night { background:rgba(29,24,21,0.92); color:#EFE7DA; border:1px solid rgba(201,138,58,0.48); }
  .nk-sov-label.is-day { background:rgba(253,251,247,0.96); color:#9E3B28; border:1px solid rgba(158,59,40,0.42); }
  .nk-user-beacon { position:relative; width:44px; height:44px; display:flex; align-items:center; justify-content:center; pointer-events:none; }
  .nk-user-pulse { position:absolute; inset:4px; border-radius:50%; border:1.2px solid rgba(201,138,58,0.55); animation:nkPulse 2.6s ease-out infinite; }
  .nk-user-glyph { position:relative; z-index:2; width:38px; height:38px; display:flex; align-items:center; justify-content:center; filter:drop-shadow(0 2px 7px rgba(201,138,58,0.48)); }
  @keyframes nkPulse { 0% { transform:scale(0.65); opacity:0.85; } 100% { transform:scale(1.55); opacity:0; } }
  @media (prefers-reduced-motion: reduce) {
    .nk-pin-wrap, .nk-vignette-inner, .nk-sov-label { transition:none !important; }
    .nk-user-pulse { animation:none !important; opacity:0.35; }
  }
  html[data-reduce-motion="true"] .nk-pin-wrap,
  html[data-reduce-motion="true"] .nk-vignette-inner,
  html[data-reduce-motion="true"] .nk-sov-label { transition:none !important; }
  html[data-reduce-motion="true"] .nk-user-pulse { animation:none !important; opacity:0.35; }
</style>
</head>
<body>
<div id="map"></div>
<script>${MAPLIBRE_ASSETS.maplibreJs}</script>
<script>
(function(){
  var SOVEREIGNTY = ${sovereigntyJson};
  var reduceMotion = ${initialReduceMotion ? "true" : "false"};
  function isReducedMotion() {
    if (reduceMotion) return true;
    try {
      return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      return false;
    }
  }
  function setReduceMotion(next) {
    reduceMotion = Boolean(next);
    try {
      document.documentElement.setAttribute("data-reduce-motion", reduceMotion ? "true" : "false");
    } catch (e) {}
  }
  function emit(type, data) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, data: data || {} }));
      }
    } catch (e) {}
  }

  if (typeof maplibregl === "undefined") {
    emit("MAP_ERROR", { reason: "maplibre_missing" });
    return;
  }

  var map = null;
  var currentStyleKey = "";
  var currentState = null;
  var pinMarkers = [];
  var clusterMarkers = [];
  var vignetteCatalog = [];
  var vignetteTemplates = {};
  var activeVignetteMarkers = Object.create(null);
  var vignetteRenderKey = "";
  var vignetteRafPending = false;
  var sovereigntyMarkers = [];
  var userMarker = null;
  var emitTimer = null;
  var ignoreMoveUntil = 0;
  var lastInteractAt = 0;

  function notifyInteract() {
    var now = Date.now();
    if (now - lastInteractAt < 400) return;
    lastInteractAt = now;
    emit("MAP_INTERACTED", {});
  }

  var mapContainerEl = document.getElementById("map");
  if (mapContainerEl) {
    mapContainerEl.addEventListener("pointerdown", notifyInteract, { passive: true });
    mapContainerEl.addEventListener("touchstart", notifyInteract, { passive: true });
  }

  function makePatternData(kind, palette, artStyle, styleMode) {
    var size = 64;
    var c = document.createElement("canvas");
    c.width = size; c.height = size;
    var ctx = c.getContext("2d");
    if (!ctx) return null;
    var dark = styleMode === "night";
    if (kind === "building") {
      ctx.fillStyle = palette.buildingFill;
      ctx.fillRect(0, 0, size, size);
      if (artStyle === "inkwash") {
        for (var i = 0; i < 36; i++) {
          ctx.fillStyle = dark ? "rgba(20,17,15,0.28)" : "rgba(42,48,54,0.12)";
          ctx.beginPath();
          ctx.arc((i * 37) % size, (i * 53) % size, 3 + (i % 4), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = palette.buildingHatch;
        ctx.lineWidth = artStyle === "woodblock" ? 1.05 : 0.9;
        var step = artStyle === "woodblock" ? 6 : 8;
        for (var x = -size; x < size * 2; x += step) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + size, size); ctx.stroke();
        }
      }
    } else if (kind === "water") {
      ctx.fillStyle = palette.fillWater;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = dark ? "rgba(148,194,186,0.2)" : "rgba(244,238,224,0.26)";
      ctx.lineWidth = 1;
      for (var y = 6; y < size; y += 10) {
        ctx.beginPath();
        for (var wx = 0; wx <= size; wx += 8) {
          var wy = y + Math.sin((wx / size) * Math.PI * 2 + y) * 1.3;
          if (wx === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = palette.parkFill;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = dark ? "rgba(140,186,178,0.2)" : "rgba(42,92,85,0.22)";
      for (var k = 0; k < 22; k++) {
        ctx.beginPath();
        ctx.arc((k * 29 + 7) % size, (k * 41 + 11) % size, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    var img = ctx.getImageData(0, 0, size, size);
    return { width: size, height: size, data: new Uint8Array(img.data.buffer) };
  }

  function registerPatterns(palette, artStyle, styleMode) {
    if (!map || !palette) return;
    ["building", "water", "park"].forEach(function(kind) {
      var id = "pat-" + kind;
      var data = makePatternData(kind, palette, artStyle, styleMode);
      if (!data) return;
      try {
        if (map.hasImage(id)) map.removeImage(id);
        map.addImage(id, data, { pixelRatio: 2 });
      } catch (e) {}
    });
  }

  function clearList(arr) {
    for (var i = 0; i < arr.length; i++) {
      try { arr[i].marker ? arr[i].marker.remove() : arr[i].remove(); } catch (e) {}
    }
    arr.length = 0;
  }

  function clearActiveVignettes() {
    var keys = Object.keys(activeVignetteMarkers);
    for (var i = 0; i < keys.length; i++) {
      try { activeVignetteMarkers[keys[i]].marker.remove(); } catch (e) {}
    }
    activeVignetteMarkers = Object.create(null);
  }

  function createVignetteMarkerEntry(v, isDay) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nk-marker-btn nk-vignette";
    btn.dataset.visible = "true";
    var inner = document.createElement("span");
    inner.className = "nk-vignette-inner";
    var svgHtml = vignetteTemplates[v.drawingId] || "";
    var html = '<div style="line-height:0;">' + svgHtml + '</div>';
    if (!v.isSovereigntyBeacon) {
      html += '<span class="nk-vignette-label ' + (isDay ? "is-day" : "is-night") + '">' + v.nameVi + '</span>';
    }
    inner.innerHTML = html;
    btn.appendChild(inner);
    btn.onclick = function(ev) {
      ev.stopPropagation();
      if (v.isSovereigntyBeacon) {
        emit("SELECT_ISLAND", { id: v.id, provinceCode: v.provinceCode, lat: v.lat, lng: v.lng });
      } else {
        emit("SELECT_PROVINCE", { provinceCode: v.provinceCode, lat: v.lat, lng: v.lng });
      }
    };
    var marker = new maplibregl.Marker({ element: btn, anchor: "bottom", offset: [0, 6] })
      .setLngLat([v.lng, v.lat])
      .addTo(map);
    return { marker: marker, el: btn, innerEl: inner, item: v };
  }

  function updateVignetteVisibility() {
    if (!map) return;
    var z = map.getZoom();
    var isDay = currentState && currentState.styleMode === "day";
    var nextRenderKey = currentState ? (currentState.styleMode + ":" + currentState.artStyle) : "";
    if (nextRenderKey !== vignetteRenderKey) {
      clearActiveVignettes();
      vignetteRenderKey = nextRenderKey;
    }

    var showLandmarks = !currentState || !currentState.mapLayers || currentState.mapLayers.landmarks3d !== false;
    var showSov = !currentState || !currentState.mapLayers || currentState.mapLayers.sovereigntyLabels !== false;
    var b = map.getBounds();
    var west = b.getWest();
    var east = b.getEast();
    var south = b.getSouth();
    var north = b.getNorth();
    var padLng = Math.max(0.08, (east - west) * 0.14);
    var padLat = Math.max(0.08, (north - south) * 0.14);
    var minLng = west - padLng;
    var maxLng = east + padLng;
    var minLat = south - padLat;
    var maxLat = north + padLat;

    var minDx = z < 7.2 ? 90 : z < 11.5 ? 78 : 66;
    var minDy = z < 7.2 ? 60 : z < 11.5 ? 52 : 44;
    var vScale = z < 7.2 ? 0.72 : z < 11.5 ? 0.9 : 1.0;
    var MAX_MARKERS = 60;

    var nextIds = Object.create(null);
    var toRender = [];
    var placed = [];

    for (var i = 0; i < vignetteCatalog.length; i++) {
      var v = vignetteCatalog[i];
      if (v.isSovereigntyBeacon) {
        if (showSov && (v.maxZoom == null || z <= v.maxZoom)) {
          nextIds[v.id] = true;
          toRender.push(v);
        }
        continue;
      }
      if (!showLandmarks || toRender.length >= MAX_MARKERS) continue;
      if (z < v.minZoom || z > 17.6) continue;
      if (v.maxZoom != null && z > v.maxZoom) continue;
      if (v.lng < minLng || v.lng > maxLng || v.lat < minLat || v.lat > maxLat) continue;
      if (!vignetteTemplates[v.drawingId]) continue;

      var pt = map.project([v.lng, v.lat]);
      var hit = false;
      for (var j = 0; j < placed.length; j++) {
        if (Math.abs(pt.x - placed[j].x) < minDx && Math.abs(pt.y - placed[j].y) < minDy) {
          hit = true; break;
        }
      }
      if (hit) continue;
      placed.push(pt);
      nextIds[v.id] = true;
      toRender.push(v);
    }

    var activeKeys = Object.keys(activeVignetteMarkers);
    for (var k = 0; k < activeKeys.length; k++) {
      var activeId = activeKeys[k];
      if (!nextIds[activeId]) {
        try { activeVignetteMarkers[activeId].marker.remove(); } catch (e) {}
        delete activeVignetteMarkers[activeId];
      }
    }

    for (var r = 0; r < toRender.length; r++) {
      var item = toRender[r];
      var entry = activeVignetteMarkers[item.id];
      if (!entry) {
        entry = createVignetteMarkerEntry(item, isDay);
        activeVignetteMarkers[item.id] = entry;
      }
      entry.el.dataset.visible = "true";
      if (entry.innerEl) {
        entry.innerEl.style.transform = item.isSovereigntyBeacon ? "scale(0.92)" : "scale(" + vScale + ")";
        entry.innerEl.style.opacity = z > 15.8 && !item.isSovereigntyBeacon ? "0.86" : "1";
      }
    }

    // Hạ mờ (<= 0.22) nhãn nền OpenMapTiles & nhãn tỉnh bên dưới tiểu họa 2D để chữ không đè nhau
    var hasLandmarkVignettes = showLandmarks && toRender.some(function(v) { return !v.isSovereigntyBeacon; });
    var suppressBaseLabels = hasLandmarkVignettes && z >= 9.2 && z <= 16.5;
    var baseLabelIds = [
      "nk-province-labels",
      "ofm-road-label-major",
      "ofm-road-label-minor",
      "ofm-waterway-label",
      "ofm-park-label",
      "ofm-mountain-peak-label",
      "ofm-housenumber-label"
    ];
    for (var bl = 0; bl < baseLabelIds.length; bl++) {
      var lid = baseLabelIds[bl];
      try {
        if (map.getLayer(lid)) {
          if (suppressBaseLabels) {
            map.setPaintProperty(lid, "text-opacity", 0.22);
          } else if (lid === "ofm-road-label-minor" || lid === "ofm-park-label" || lid === "ofm-housenumber-label") {
            map.setPaintProperty(lid, "text-opacity", 0.24);
          } else if (lid === "nk-province-labels") {
            map.setPaintProperty(lid, "text-opacity", z > 10.6 ? 0.22 : 0.85);
          } else {
            map.setPaintProperty(lid, "text-opacity", 0.85);
          }
        }
      } catch (e) {}
    }

    for (var s = 0; s < sovereigntyMarkers.length; s++) {
      sovereigntyMarkers[s].el.dataset.visible = showSov ? "true" : "false";
    }
  }

  function scheduleVignetteUpdate() {
    if (vignetteRafPending) return;
    vignetteRafPending = true;
    var raf = window.requestAnimationFrame || function(cb) { return setTimeout(cb, 16); };
    raf(function() {
      vignetteRafPending = false;
      updateVignetteVisibility();
    });
  }

  function renderMarkers(state) {
    if (!map || !state) return;
    var isDay = state.styleMode === "day";

    // 1. Nhãn chủ quyền Hoàng Sa & Trường Sa (luôn hiện trên bản đồ)
    if (sovereigntyMarkers.length === 0) {
      for (var s = 0; s < SOVEREIGNTY.length; s++) {
        (function(item) {
          var wrap = document.createElement("div");
          wrap.className = "nk-sov-wrap";
          wrap.dataset.visible = "true";
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "nk-marker-btn nk-sov-label " + (isDay ? "is-day" : "is-night");
          btn.textContent = item.nameVi;
          btn.onclick = function(ev) {
            ev.stopPropagation();
            emit("SELECT_ISLAND", { id: item.id, provinceCode: item.provinceCode, lat: item.lat, lng: item.lng });
          };
          wrap.appendChild(btn);
          var sovOffset = item.id === "truong-sa" ? [-4, 8] : [8, 8];
          var marker = new maplibregl.Marker({ element: wrap, anchor: "top-right", offset: sovOffset })
            .setLngLat([item.lng, item.lat])
            .addTo(map);
          sovereigntyMarkers.push({ marker: marker, el: wrap, btnEl: btn });
        })(SOVEREIGNTY[s]);
      }
    } else {
      for (var si = 0; si < sovereigntyMarkers.length; si++) {
        sovereigntyMarkers[si].btnEl.className = "nk-marker-btn nk-sov-label " + (isDay ? "is-day" : "is-night");
      }
    }

    // 2. Nạp danh mục >1.000 tiểu họa 2D & bộ mẫu SVG dùng chung (cập nhật theo khung nhìn)
    if (Array.isArray(state.vignettes) && state.vignettes.length > 0) {
      vignetteCatalog = state.vignettes;
    }
    if (state.vignetteTemplates && typeof state.vignetteTemplates === "object") {
      vignetteTemplates = state.vignetteTemplates;
      clearActiveVignettes();
    }

    // 3. Ghim câu chuyện (Ấn triện / Đèn lồng) & Cụm tỉnh / khu vực
    clearList(pinMarkers);
    clearList(clusterMarkers);
    var pins = state.pins || [];
    for (var pi = 0; pi < pins.length; pi++) {
      (function(pin) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nk-marker-btn nk-pin-wrap" + (pin.selected ? " is-selected" : "");
        btn.innerHTML = pin.svg;
        btn.onclick = function(ev) {
          ev.stopPropagation();
          emit("SELECT_PIN", { id: pin.id });
        };
        var marker = new maplibregl.Marker({ element: btn, anchor: "bottom", offset: [0, 2] })
          .setLngLat([pin.lng, pin.lat])
          .addTo(map);
        pinMarkers.push(marker);
      })(pins[pi]);
    }

    var clusters = state.clusters || [];
    for (var ci = 0; ci < clusters.length; ci++) {
      (function(cl) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nk-marker-btn nk-cluster-pill " + (isDay ? "is-day" : "is-night");
        btn.textContent = String(cl.count);
        btn.onclick = function(ev) {
          ev.stopPropagation();
          emit(cl.kind === "province" ? "SELECT_PROVINCE_CLUSTER" : "SELECT_CELL_CLUSTER", cl);
        };
        var marker = new maplibregl.Marker({ element: btn, anchor: "center" })
          .setLngLat([cl.lng, cl.lat])
          .addTo(map);
        clusterMarkers.push(marker);
      })(clusters[ci]);
    }

    // 4. Icon vị trí hiện tại mới: Ngọn Đèn Lữ Khách Đêm Sương
    if (userMarker) {
      try { userMarker.remove(); } catch (e) {}
      userMarker = null;
    }
    if (state.userFix && isFinite(state.userFix.lat) && isFinite(state.userFix.lng)) {
      var uEl = document.createElement("div");
      uEl.className = "nk-user-beacon";
      uEl.innerHTML = '<span class="nk-user-pulse"></span><span class="nk-user-glyph">' + (state.userBeaconSvg || "") + '</span>';
      userMarker = new maplibregl.Marker({ element: uEl, anchor: "center" })
        .setLngLat([state.userFix.lng, state.userFix.lat])
        .addTo(map);
    }

    // 5. Cập nhật vòng mờ GPS & Cung đường Đèn Lồng
    try {
      var zoneSrc = map.getSource("ngheke-unlock-zones");
      if (zoneSrc && state.unlockZonesGeoJson) zoneSrc.setData(state.unlockZonesGeoJson);
      var trailSrc = map.getSource("ngheke-trail");
      if (trailSrc && state.trailGeoJson) trailSrc.setData(state.trailGeoJson);
    } catch (e) {}

    updateVignetteVisibility();
  }

  function applyState(state) {
    currentState = state;
    if (state && typeof state.reduceMotion === "boolean") {
      setReduceMotion(state.reduceMotion);
    }
    if (!state || !state.styleSpec) return;
    var nextKey = state.styleMode + ":" + state.artStyle;
    if (!map) {
      try {
        map = new maplibregl.Map({
          container: "map",
          style: state.styleSpec,
          center: [${initialCenter[0]}, ${initialCenter[1]}],
          zoom: ${initialZoom},
          minZoom: 4.5,
          maxZoom: 18.8,
          pitch: 0,
          maxPitch: 0,
          dragRotate: false,
          pitchWithRotate: false,
          attributionControl: false,
          maxBounds: [[97.0, 4.5], [120.5, 25.5]],
        });
        currentStyleKey = nextKey;
        map.on("styleimagemissing", function(ev) {
          if (!currentState || !ev || !ev.id) return;
          if (ev.id === "pat-building" || ev.id === "pat-water" || ev.id === "pat-park") {
            var kind = ev.id.slice(4);
            var imgData = makePatternData(kind, currentState.palette, currentState.artStyle, currentState.styleMode);
            if (imgData && !map.hasImage(ev.id)) {
              try { map.addImage(ev.id, imgData, { pixelRatio: 2 }); } catch (e) {}
            }
          }
        });
        map.on("style.load", function() {
          if (currentState) {
            registerPatterns(currentState.palette, currentState.artStyle, currentState.styleMode);
            renderMarkers(currentState);
          }
        });
        map.on("load", function() {
          if (currentState) {
            registerPatterns(currentState.palette, currentState.artStyle, currentState.styleMode);
            renderMarkers(currentState);
          }
          emit("MAP_READY", {});
        });
        map.on("dragstart", notifyInteract);
        map.on("zoom", scheduleVignetteUpdate);
        map.on("move", scheduleVignetteUpdate);
        map.on("moveend", function() {
          updateVignetteVisibility();
          if (Date.now() < ignoreMoveUntil) return;
          if (emitTimer) clearTimeout(emitTimer);
          emitTimer = setTimeout(function() {
            if (!map) return;
            var b = map.getBounds();
            var c = map.getCenter();
            emit("REGION_CHANGED", {
              bbox: { minLng: b.getWest(), minLat: b.getSouth(), maxLng: b.getEast(), maxLat: b.getNorth() },
              zoom: Number(map.getZoom().toFixed(2)),
              center: [c.lng, c.lat],
              bearing: Math.round(map.getBearing() || 0),
            });
          }, 200);
        });
        map.on("error", function(e) {
          // Bỏ qua lỗi từng tile mạng lẻ để tránh rơi về fallback khi đang tải bình thường
          if (e && e.error && String(e.error).indexOf("WebGL") >= 0) {
            emit("MAP_ERROR", { reason: String(e.error) });
          }
        });
      } catch (err) {
        emit("MAP_ERROR", { reason: String(err && err.message ? err.message : err) });
      }
      return;
    }

    if (nextKey !== currentStyleKey) {
      currentStyleKey = nextKey;
      map.setStyle(state.styleSpec, { diff: false });
      renderMarkers(state);
      map.once("styledata", function() {
        if (currentState) {
          registerPatterns(currentState.palette, currentState.artStyle, currentState.styleMode);
          renderMarkers(currentState);
          map.triggerRepaint();
        }
      });
    } else if (map.isStyleLoaded()) {
      renderMarkers(state);
    }
  }

  function handleMessage(raw) {
    var msg = raw;
    if (typeof raw === "string") {
      try { msg = JSON.parse(raw); } catch (e) { return; }
    }
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "SYNC_STATE") {
      applyState(msg.payload);
    } else if (msg.type === "SET_REDUCE_MOTION") {
      setReduceMotion(Boolean(msg.payload && msg.payload.reduceMotion));
    } else if (msg.type === "FLY_TO" && map && msg.payload) {
      var noMotion = isReducedMotion() || Boolean(msg.payload.reduceMotion);
      ignoreMoveUntil = Date.now() + (noMotion ? 160 : 900);
      var targetLng = msg.payload.lng;
      var targetLat = msg.payload.lat;
      var targetZoom = msg.payload.zoom;
      if (targetZoom <= 5.3 && window.innerWidth < 500) {
        targetLng = 109.65;
        targetLat = 15.8;
        targetZoom = 4.52;
      }
      map.easeTo({
        center: [targetLng, targetLat],
        zoom: targetZoom,
        bearing: typeof msg.payload.bearing === "number" ? msg.payload.bearing : 0,
        duration: noMotion ? 0 : 520,
      });
    }
  }

  window.__NGHEKE_MAP_DISPATCH__ = handleMessage;
  window.addEventListener("message", function(ev) { handleMessage(ev.data); });
  document.addEventListener("message", function(ev) { handleMessage(ev.data); });
  emit("BRIDGE_BOOT", {});
})();
</script>
</body>
</html>`;
}

export interface VietnamAntiqueVectorMapProps extends VietnamGeoMap2DProps {
  readonly unlockZonesGeoJson?: unknown;
}

/**
 * Bản đồ Vector toàn quốc Việt Nam chi tiết từng con đường, con ngõ, hẻm, cầu, sông suối,
 * từng ngôi nhà & tên phố tiếng Việt (zoom 4.5 → 18.8) bằng MapLibre GL WebGL nội tuyến,
 * tô màu 3 phong cách bản đồ cổ + phủ cứng 34 tỉnh/thành mới, 43 tiểu họa 2D & Hoàng Sa – Trường Sa.
 * Tự động rơi về `VietnamGeoMap2D` offline khi chạy test Node hoặc không có WebGL.
 */
export function VietnamAntiqueVectorMap(props: VietnamAntiqueVectorMapProps) {
  const {
    styleMode,
    artStyle = DEFAULT_ANTIQUE_MAP_ART_STYLE,
    camera,
    mapLayers = DEFAULT_MAP_LAYER_VISIBILITY,
    bearingDeg = 0,
    data,
    visiblePins,
    selectedPinId,
    selectedProvinceCode,
    userFix,
    activeTrail = null,
    unlockZonesGeoJson,
    onRegionDidChange,
    onSelectProvince,
    onSelectProvinceCluster,
    onSelectCellCluster,
    onSelectPin,
    onFlyToIsland,
    onMapInteract,
  } = props;

  const reduceMotion = useReducedMotion();
  const NativeWebView = useMemo(() => resolveNativeWebViewComponent(), []);
  const webViewRef = useRef<WebViewHandle | null>(null);
  const [bridgeBooted, setBridgeBooted] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const lastRemoteCamRef = useRef<string>("");

  const initialCameraRef = useRef({ center: camera.center, zoom: camera.zoom });
  const initialReduceMotionRef = useRef(reduceMotion);

  const htmlSource = useMemo(
    () => ({
      html: buildMapLibreWebViewHtml(
        initialCameraRef.current.center,
        initialCameraRef.current.zoom,
        initialReduceMotionRef.current,
      ),
      baseUrl: "https://app.ngheke.local/",
    }),
    [],
  );

  // Timeout an toàn nếu WebView không khởi tạo được WebGL
  useEffect(() => {
    if (!NativeWebView || mapReady || failed) return;
    const timer = setTimeout(() => {
      setFailed(true);
    }, 6500);
    return () => clearTimeout(timer);
  }, [NativeWebView, failed, mapReady]);

  const dispatchToMap = useCallback((message: { type: string; payload: unknown }) => {
    const handle = webViewRef.current;
    if (!handle || typeof handle.injectJavaScript !== "function") return;
    const serialized = JSON.stringify(message);
    handle.injectJavaScript(
      `window.__NGHEKE_MAP_DISPATCH__&&window.__NGHEKE_MAP_DISPATCH__(${serialized});true;`,
    );
  }, []);

  const styleSpec = useMemo(
    () => buildMobileAntiqueMapStyle(artStyle, styleMode),
    [artStyle, styleMode],
  );

  const antiquePalette = useMemo(
    () => getAntiqueMapPalette(artStyle, styleMode),
    [artStyle, styleMode],
  );

  const sentCatalogRef = useRef(false);
  const lastTemplateStyleKeyRef = useRef("");

  const vignetteCatalogPayloads = useMemo(() => {
    return [...ANTIQUE_LANDMARK_VIGNETTES]
      .sort((a, b) => (b.priority ?? 50) - (a.priority ?? 50))
      .map((spec) => ({
        id: spec.id,
        nameVi: spec.nameVi,
        provinceCode: spec.provinceCode,
        lat: spec.lat,
        lng: spec.lng,
        minZoom: spec.minZoom,
        maxZoom: spec.maxZoom ?? null,
        priority: spec.priority ?? 50,
        drawingId: spec.drawingId ?? getAntiqueLandmarkDrawingId(spec.id),
        isSovereigntyBeacon: Boolean(spec.isSovereigntyBeacon),
      }));
  }, []);

  const vignetteTemplatePayloads = useMemo(() => {
    const uniqueDrawingIds = new Set<string>();
    for (const item of vignetteCatalogPayloads) {
      uniqueDrawingIds.add(item.drawingId);
    }
    const templates: Record<string, string> = {};
    for (const drawingId of uniqueDrawingIds) {
      templates[drawingId] = buildAntiqueLandmarkSvg(drawingId, artStyle, styleMode);
    }
    return templates;
  }, [artStyle, styleMode, vignetteCatalogPayloads]);

  const userBeaconSvg = useMemo(
    () => buildAntiqueUserBeaconSvg(artStyle, styleMode),
    [artStyle, styleMode],
  );

  const pinPayloads = useMemo(() => {
    const showPins = data?.mode === "pins" || visiblePins.length > 0;
    if (!showPins) return [];
    return visiblePins.slice(0, 60).map((pin) => {
      const unlocked = pin.unlock_state !== "LOCKED";
      const selected = pin.id === selectedPinId;
      return {
        id: pin.id,
        lat: pin.lat,
        lng: pin.lng,
        selected,
        svg: buildAntiqueStoryPinSvgHtml(artStyle, styleMode, pin.category, unlocked, selected),
      };
    });
  }, [artStyle, data?.mode, selectedPinId, styleMode, visiblePins]);

  const clusterPayloads = useMemo(() => {
    if (!data || data.mode === "pins") return [];
    if (data.mode === "province") {
      return data.clusters.map((c) => ({
        kind: "province",
        province_code: c.province_code,
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        count: c.story_count,
      }));
    }
    return data.clusters.map((c) => ({
      kind: "cell",
      h3: c.h3,
      label: c.label,
      lat: c.lat,
      lng: c.lng,
      count: c.story_count,
    }));
  }, [data]);

  const trailGeoJson = useMemo(() => {
    if (!activeTrail || activeTrail.stops.length < 2 || !mapLayers.lanternTrails) {
      return { type: "FeatureCollection", features: [] };
    }
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: activeTrail.stops.map((s) => [s.story.lng, s.story.lat]),
          },
        },
      ],
    };
  }, [activeTrail, mapLayers.lanternTrails]);

  // Đồng bộ dữ liệu & giao diện vào MapLibre WebView
  useEffect(() => {
    if (!bridgeBooted || failed) return;
    const styleKey = `${styleMode}:${artStyle}`;
    const shouldSendCatalog = !sentCatalogRef.current;
    const shouldSendTemplates = styleKey !== lastTemplateStyleKeyRef.current;
    sentCatalogRef.current = true;
    lastTemplateStyleKeyRef.current = styleKey;

    dispatchToMap({
      type: "SYNC_STATE",
      payload: {
        styleMode,
        artStyle,
        reduceMotion,
        palette: antiquePalette,
        styleSpec,
        mapLayers,
        selectedProvinceCode,
        vignettes: shouldSendCatalog ? vignetteCatalogPayloads : undefined,
        vignetteTemplates: shouldSendTemplates ? vignetteTemplatePayloads : undefined,
        pins: pinPayloads,
        clusters: clusterPayloads,
        userFix: userFix ? { lat: userFix.lat, lng: userFix.lng } : null,
        userBeaconSvg,
        unlockZonesGeoJson: unlockZonesGeoJson ?? { type: "FeatureCollection", features: [] },
        trailGeoJson,
      },
    });
  }, [
    antiquePalette,
    artStyle,
    bridgeBooted,
    clusterPayloads,
    dispatchToMap,
    failed,
    mapLayers,
    pinPayloads,
    reduceMotion,
    selectedProvinceCode,
    styleMode,
    styleSpec,
    trailGeoJson,
    unlockZonesGeoJson,
    userBeaconSvg,
    userFix,
    vignetteCatalogPayloads,
    vignetteTemplatePayloads,
  ]);

  useEffect(() => {
    if (!bridgeBooted || failed) return;
    dispatchToMap({
      type: "SET_REDUCE_MOTION",
      payload: { reduceMotion },
    });
  }, [bridgeBooted, dispatchToMap, failed, reduceMotion]);

  // Đồng bộ camera khi RN yêu cầu bay tới (tìm kiếm, nút VN, Vị trí của tôi, +/-)
  useEffect(() => {
    if (!mapReady || failed) return;
    const camKey = `${camera.center[0].toFixed(4)},${camera.center[1].toFixed(4)},${camera.zoom.toFixed(2)},${Math.round(bearingDeg)}`;
    if (camKey === lastRemoteCamRef.current) return;
    lastRemoteCamRef.current = camKey;
    dispatchToMap({
      type: "FLY_TO",
      payload: {
        lng: camera.center[0],
        lat: camera.center[1],
        zoom: camera.zoom,
        bearing: bearingDeg,
        reduceMotion,
      },
    });
  }, [bearingDeg, camera.center, camera.zoom, dispatchToMap, failed, mapReady, reduceMotion]);

  const pinByIdRef = useRef<Map<string, MapPin>>(new Map());
  pinByIdRef.current = new Map(visiblePins.map((p) => [p.id, p]));
  const provinceClustersRef = useRef<readonly MapProvinceCluster[]>([]);
  provinceClustersRef.current = data?.mode === "province" ? data.clusters : [];
  const cellClustersRef = useRef<readonly MapCellCluster[]>([]);
  cellClustersRef.current = data?.mode === "cell" ? data.clusters : [];

  const handleMessage = useCallback(
    (event: { nativeEvent?: { data?: string } }) => {
      const raw = event?.nativeEvent?.data;
      if (typeof raw !== "string" || raw.length === 0) return;
      let parsed: { type?: string; data?: Record<string, unknown> } | null = null;
      try {
        parsed = JSON.parse(raw) as { type?: string; data?: Record<string, unknown> };
      } catch {
        return;
      }
      if (!parsed || typeof parsed.type !== "string") return;
      const d = parsed.data ?? {};

      if (parsed.type === "BRIDGE_BOOT") {
        sentCatalogRef.current = false;
        lastTemplateStyleKeyRef.current = "";
        setBridgeBooted(true);
      } else if (parsed.type === "MAP_READY") {
        setMapReady(true);
      } else if (parsed.type === "MAP_INTERACTED") {
        onMapInteract?.();
      } else if (parsed.type === "MAP_ERROR") {
        setFailed(true);
      } else if (parsed.type === "REGION_CHANGED") {
        const bbox = d.bbox as MapViewportBbox | undefined;
        const zoom = typeof d.zoom === "number" ? d.zoom : camera.zoom;
        const center = Array.isArray(d.center) ? (d.center as [number, number]) : undefined;
        if (bbox && center && Number.isFinite(zoom)) {
          lastRemoteCamRef.current = `${center[0].toFixed(4)},${center[1].toFixed(4)},${zoom.toFixed(2)},${Math.round(typeof d.bearing === "number" ? d.bearing : 0)}`;
          onRegionDidChange(bbox, zoom, center);
        }
      } else if (parsed.type === "SELECT_PIN") {
        const pinId = typeof d.id === "string" ? d.id : "";
        const found = pinByIdRef.current.get(pinId);
        if (found) onSelectPin(found);
      } else if (parsed.type === "SELECT_PROVINCE_CLUSTER") {
        const code = typeof d.province_code === "string" ? d.province_code : "";
        const found = provinceClustersRef.current.find((c) => c.province_code === code);
        if (found) onSelectProvinceCluster(found);
      } else if (parsed.type === "SELECT_CELL_CLUSTER") {
        const h3 = typeof d.h3 === "string" ? d.h3 : "";
        const found = cellClustersRef.current.find((c) => c.h3 === h3);
        if (found) onSelectCellCluster(found);
      } else if (parsed.type === "SELECT_PROVINCE") {
        const code = typeof d.provinceCode === "string" ? d.provinceCode : "";
        const found = PROVINCE_CARTOGRAPHY.find((p) => p.code === code);
        if (found && onSelectProvince) {
          onSelectProvince({
            ...found,
            centerLat: typeof d.lat === "number" ? d.lat : found.centerLat,
            centerLng: typeof d.lng === "number" ? d.lng : found.centerLng,
          });
        }
      } else if (parsed.type === "SELECT_ISLAND") {
        const anchor: SovereigntyAnchor | undefined = SOVEREIGNTY_ANCHORS.find(
          (a) => a.provinceCode === d.provinceCode || a.id === d.id,
        );
        if (anchor && onFlyToIsland) {
          onFlyToIsland(anchor);
        }
      }
    },
    [
      camera.zoom,
      onFlyToIsland,
      onMapInteract,
      onRegionDidChange,
      onSelectCellCluster,
      onSelectPin,
      onSelectProvince,
      onSelectProvinceCluster,
    ],
  );

  // Luôn dùng VietnamGeoMap2D ngoại tuyến trong Node/Web hoặc khi WebGL không sẵn sàng
  if (!NativeWebView || failed) {
    return <VietnamGeoMap2D {...props} />;
  }

  return (
    <View style={styles.root}>
      {/* Lớp dự phòng hiển thị ngay giây đầu trong khi MapLibre GL WebGL đang nạp */}
      {!mapReady ? (
        <View style={styles.fillLayer}>
          <VietnamGeoMap2D {...props} />
        </View>
      ) : null}

      <View
        pointerEvents="auto"
        style={[styles.fillLayer, !mapReady && styles.hiddenUntilReady]}
      >
        <NativeWebView
          allowFileAccess={false}
          allowsInlineMediaPlayback
          androidLayerType="hardware"
          bounces={false}
          domStorageEnabled
          javaScriptEnabled
          mixedContentMode="compatibility"
          nestedScrollEnabled={false}
          onError={() => setFailed(true)}
          onMessage={handleMessage}
          onRenderProcessGone={() => setFailed(true)}
          originWhitelist={["*"]}
          overScrollMode="never"
          ref={webViewRef}
          scalesPageToFit={false}
          scrollEnabled={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          source={htmlSource}
          style={styles.webView}
        />
      </View>

      {/* Hoàng Sa & Trường Sa hiển thị trực tiếp đúng tọa độ Biển Đông trong lớp MapLibre GL (không ghim đè giao diện phố — TD-63) */}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  fillLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  hiddenUntilReady: {
    opacity: 0,
  },
  webView: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
