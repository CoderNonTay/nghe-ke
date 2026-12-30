/**
 * Nghe Kể — Hand-Inked 2D Architectural Vignettes & Antique Cartography Ornaments
 * Pure vector SVG art (5–15 KB total, instant Light/Dark theme sync, ZERO AI raster stickers).
 * Supports 3 distinct art styles:
 *   1. "woodblock" — Crisp copperplate/woodblock engraving (Pentiment / Hồng Đức Bản Đồ)
 *   2. "inkwash"   — Somber East Asian sumi-e ink-wash silhouettes + warm oil-lamp ember
 *   3. "hybrid"    — Crisp inked linework + tactile lacquer/ochre/Cham painted mural fills
 */
(function (global) {
  "use strict";

  function paletteFor(style, mode) {
    const dark = mode === "night";
    if (style === "woodblock") {
      return dark
        ? { ink: "#dcd4c4", inkMuted: "#8c877c", fillMain: "#1d2228", fillRoof: "#2a2321", fillAccent: "#c8513f", fillWater: "#1d4540", fillMoss: "#25453f", ember: "#e8a849", paper: "#15191f" }
        : { ink: "#2a231c", inkMuted: "#6c6052", fillMain: "#f5efe0", fillRoof: "#e3d6bc", fillAccent: "#a83429", fillWater: "#2a5c55", fillMoss: "#b7c8b5", ember: "#c86d1f", paper: "#f6f0e1" };
    }
    if (style === "inkwash") {
      return dark
        ? { ink: "#0b0e12", inkMuted: "#5e6a74", fillMain: "#1d242c", fillRoof: "#12171d", fillAccent: "#9e372b", fillWater: "#173433", fillMoss: "#1b302e", ember: "#f2ae44", paper: "#0d1116" }
        : { ink: "#24292e", inkMuted: "#6f777d", fillMain: "#525b61", fillRoof: "#2f363b", fillAccent: "#9e372b", fillWater: "#2d5753", fillMoss: "#7f968b", ember: "#c86d1f", paper: "#ede7da" };
    }
    // hybrid: crisp engraved ink lines + painted mural colors (ochre stone, vermilion lacquer roof, Cham moss)
    return dark
      ? { ink: "#e3dac8", inkMuted: "#9aa4ae", fillMain: "#8d7c63", fillRoof: "#a83a2d", fillAccent: "#cf4a3a", fillWater: "#1a423e", fillMoss: "#2d5950", ember: "#f5b64c", paper: "#12171d" }
      : { ink: "#231d17", inkMuted: "#675c4f", fillMain: "#e6d4b3", fillRoof: "#a83429", fillAccent: "#b83a2d", fillWater: "#2a5c55", fillMoss: "#6f9482", ember: "#e29834", paper: "#f5efe0" };
  }

  function svgThapRua(style, mode) {
    const p = paletteFor(style, mode);
    const isInk = style === "inkwash";
    const sw = style === "woodblock" ? 1.55 : isInk ? 1.3 : 1.65;
    const stroke = isInk ? (mode === "night" ? "#9aa9b2" : "#24292e") : p.ink;
    return `<svg viewBox="0 0 112 108" width="84" height="81" xmlns="http://www.w3.org/2000/svg">
      <!-- Concentric engraved water ripples -->
      <ellipse cx="56" cy="84" rx="48" ry="15" fill="none" stroke="${p.inkMuted}" stroke-width="1" stroke-dasharray="${style === "woodblock" ? "5 4" : "10 5"}" opacity="0.65"/>
      <ellipse cx="56" cy="84" rx="38" ry="11" fill="none" stroke="${stroke}" stroke-width="0.9" opacity="0.5"/>
      <!-- Mossy Turtle Islet -->
      <path d="M22 83 C26 73, 40 70, 56 70 C72 70, 86 73, 90 83 C84 91, 70 94, 56 94 C42 94, 28 91, 22 83 Z" fill="${p.fillMoss}" stroke="${stroke}" stroke-width="${sw}"/>
      <!-- Woodblock hatching on islet -->
      <path d="M30 82 L36 86 M40 84 L46 88 M64 84 L70 88 M76 81 L82 85" stroke="${stroke}" stroke-width="0.9" opacity="0.55"/>
      <!-- Tier 1 Masonry Body -->
      <rect x="33" y="53" width="46" height="23" fill="${p.fillMain}" stroke="${stroke}" stroke-width="${sw}"/>
      <!-- 3 Arched Openings Tier 1 -->
      <path d="M39 76 V64 A4 4 0 0 1 47 64 V76 Z" fill="${p.ember}" fill-opacity="${mode === "night" ? "0.9" : "0.35"}" stroke="${stroke}" stroke-width="1.15"/>
      <path d="M51.5 76 V62 A4.5 4.5 0 0 1 60.5 62 V76 Z" fill="${p.ember}" fill-opacity="${mode === "night" ? "1" : "0.5"}" stroke="${stroke}" stroke-width="1.2"/>
      <path d="M65 76 V64 A4 4 0 0 1 73 64 V76 Z" fill="${p.ember}" fill-opacity="${mode === "night" ? "0.9" : "0.35"}" stroke="${stroke}" stroke-width="1.15"/>
      <!-- Swept Vietnamese Curved Eaves Roof 1 -->
      <path d="M25 53 Q40 50 56 46 Q72 50 87 53 L81 56 H31 Z" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <!-- Tier 2 Body -->
      <rect x="39" y="34" width="34" height="16" fill="${p.fillMain}" stroke="${stroke}" stroke-width="${sw}"/>
      <path d="M44 50 V41 A3 3 0 0 1 50 41 V50 Z" fill="${p.ember}" fill-opacity="${mode === "night" ? "0.8" : "0.3"}" stroke="${stroke}" stroke-width="1.05"/>
      <path d="M53 50 V40 A3 3 0 0 1 59 40 V50 Z" fill="${p.ember}" fill-opacity="${mode === "night" ? "0.95" : "0.42"}" stroke="${stroke}" stroke-width="1.05"/>
      <path d="M62 50 V41 A3 3 0 0 1 68 41 V50 Z" fill="${p.ember}" fill-opacity="${mode === "night" ? "0.8" : "0.3"}" stroke="${stroke}" stroke-width="1.05"/>
      <!-- Curved Roof 2 -->
      <path d="M32 34 Q44 31 56 27 Q68 31 80 34 L75 37 H37 Z" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <!-- Tier 3 Pavilion + Pinnacle -->
      <rect x="46" y="20" width="20" height="10" fill="${p.fillMain}" stroke="${stroke}" stroke-width="${sw}"/>
      <path d="M53.5 30 V24 A2.5 2.5 0 0 1 58.5 24 V30 Z" fill="${p.ember}" stroke="${stroke}" stroke-width="1"/>
      <path d="M40 20 Q49 16 56 9 Q63 16 72 20 Z" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <line x1="56" y1="9" x2="56" y2="4" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="56" cy="4" r="2" fill="${p.ember}" stroke="${stroke}" stroke-width="1"/>
    </svg>`;
  }

  function svgCauTheHucNgocSon(style, mode) {
    const p = paletteFor(style, mode);
    const stroke = style === "inkwash" ? (mode === "night" ? "#9aa9b2" : "#24292e") : p.ink;
    return `<svg viewBox="0 0 156 88" width="118" height="66" xmlns="http://www.w3.org/2000/svg">
      <!-- Jade Islet + Willow Brush Silhouette -->
      <ellipse cx="48" cy="64" rx="38" ry="14" fill="${p.fillMoss}" stroke="${stroke}" stroke-width="1.5"/>
      <path d="M20 56 C14 42, 22 30, 32 34 C36 24, 48 26, 48 36" fill="${p.fillMoss}" stroke="${stroke}" stroke-width="1.3"/>
      <!-- Ngoc Son Temple Double Roof -->
      <rect x="30" y="45" width="34" height="16" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.5"/>
      <path d="M22 45 Q47 36 72 45 L67 48 H27 Z" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="1.5"/>
      <rect x="37" y="32" width="20" height="9" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.4"/>
      <path d="M31 32 Q47 23 63 32 Z" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="1.5"/>
      <!-- Curved Vermilion The Huc Bridge -->
      <path d="M72 60 Q106 38 138 62" fill="none" stroke="${p.fillAccent}" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M72 60 Q106 38 138 62" fill="none" stroke="${stroke}" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M72 55 Q106 33 138 57" fill="none" stroke="${p.fillAccent}" stroke-width="2" stroke-linecap="round"/>
      <!-- Timber piers -->
      <path d="M84 54 V66 M95 49 V64 M106 47 V63 M117 49 V64 M128 54 V66" stroke="${stroke}" stroke-width="1.4"/>
      <!-- Pen Tower (Thap But) on right shore -->
      <path d="M138 64 L141 36 L144 26 L147 36 L150 64 Z" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.4"/>
    </svg>`;
  }

  function svgNhaThoLon(style, mode) {
    const p = paletteFor(style, mode);
    const stroke = style === "inkwash" ? (mode === "night" ? "#9aa9b2" : "#24292e") : p.ink;
    return `<svg viewBox="0 0 96 96" width="68" height="68" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="48" cy="82" rx="34" ry="8" fill="${p.inkMuted}" opacity="0.22"/>
      <!-- Twin Gothic Towers -->
      <rect x="20" y="24" width="16" height="54" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.5"/>
      <rect x="60" y="24" width="16" height="54" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.5"/>
      <polygon points="18,24 28,10 38,24" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="1.4"/>
      <polygon points="58,24 68,10 78,24" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="1.4"/>
      <!-- Center Nave & Pediment -->
      <rect x="36" y="42" width="24" height="36" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.5"/>
      <polygon points="35,42 48,28 61,42" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="1.4"/>
      <!-- Rose Window & Gothic Lancet Arches -->
      <circle cx="48" cy="52" r="5.5" fill="${p.ember}" fill-opacity="${mode === "night" ? "0.85" : "0.35"}" stroke="${stroke}" stroke-width="1.2"/>
      <path d="M43 78 V66 Q48 60 53 66 V78 Z" fill="${p.ember}" fill-opacity="0.45" stroke="${stroke}" stroke-width="1.2"/>
      <line x1="28" y1="32" x2="28" y2="44" stroke="${stroke}" stroke-width="1.6"/>
      <line x1="68" y1="32" x2="68" y2="44" stroke="${stroke}" stroke-width="1.6"/>
    </svg>`;
  }

  function svgOQuanChuong(style, mode) {
    const p = paletteFor(style, mode);
    const stroke = style === "inkwash" ? (mode === "night" ? "#9aa9b2" : "#24292e") : p.ink;
    return `<svg viewBox="0 0 104 88" width="72" height="61" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="52" cy="74" rx="40" ry="8" fill="${p.inkMuted}" opacity="0.22"/>
      <!-- Rampart Wall -->
      <rect x="16" y="40" width="72" height="32" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.5"/>
      <!-- Battlements -->
      <path d="M16 40 V35 H22 V40 H28 V35 H34 V40 H70 V35 H76 V40 H82 V35 H88 V40" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.3"/>
      <!-- 1 Grand Arch + 2 Side Arches -->
      <path d="M22 72 V58 A5 5 0 0 1 32 58 V72 Z" fill="${p.paper}" stroke="${stroke}" stroke-width="1.3"/>
      <path d="M43 72 V54 A9 9 0 0 1 61 54 V72 Z" fill="${p.paper}" stroke="${stroke}" stroke-width="1.4"/>
      <path d="M72 72 V58 A5 5 0 0 1 82 58 V72 Z" fill="${p.paper}" stroke="${stroke}" stroke-width="1.3"/>
      <!-- Upper Watch Pavilion -->
      <rect x="34" y="24" width="36" height="16" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.5"/>
      <path d="M27 24 Q52 12 77 24 L72 27 H32 Z" fill="${p.fillRoof}" stroke="${stroke}" stroke-width="1.5"/>
    </svg>`;
  }

  function svgStorySealPin(style, mode, unlocked, category) {
    const p = paletteFor(style, mode);
    const stroke = style === "inkwash" ? (mode === "night" ? "#d6cfc2" : "#23282e") : p.ink;
    if (style === "woodblock" || (style === "hybrid" && unlocked)) {
      // Antique Vietnamese Square Vermilion Seal (Ấn Triện Son Ta)
      const fill = unlocked ? p.fillAccent : p.fillMain;
      const glyphColor = unlocked ? "#faf5eb" : p.fillAccent;
      return `<svg viewBox="0 0 36 42" width="30" height="35" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="28" height="28" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        <rect x="7.5" y="7.5" width="21" height="21" rx="2" fill="none" stroke="${glyphColor}" stroke-width="1" stroke-dasharray="${unlocked ? "none" : "2 2"}"/>
        <path d="M13 14 H23 M18 14 V24 M14 21 H22" stroke="${glyphColor}" stroke-width="1.8" stroke-linecap="round"/>
        <polygon points="14,32 22,32 18,39" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
      </svg>`;
    }
    // Somber Ink-Wash / Hybrid Locked Oil-Lantern Pin
    const core = category === "LEGEND_MYSTERY" ? "#c94a3a" : p.ember;
    return `<svg viewBox="0 0 38 46" width="32" height="39" xmlns="http://www.w3.org/2000/svg">
      <circle cx="19" cy="18" r="15" fill="${core}" opacity="${mode === "night" ? "0.24" : "0.14"}"/>
      <polygon points="19,5 27,11 26,23 19,28 12,23 11,11" fill="${core}" stroke="${stroke}" stroke-width="1.4"/>
      <circle cx="19" cy="16.5" r="3.2" fill="#fff7e0" opacity="0.92"/>
      <line x1="19" y1="28" x2="19" y2="41" stroke="${stroke}" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="19" cy="42" r="2.2" fill="${stroke}"/>
    </svg>`;
  }

  function svgCompassRose(style, mode) {
    const p = paletteFor(style, mode);
    const stroke = style === "inkwash" ? (mode === "night" ? "#9aa9b2" : "#30363c") : p.ink;
    return `<svg viewBox="0 0 72 72" width="54" height="54" xmlns="http://www.w3.org/2000/svg">
      <circle cx="36" cy="36" r="28" fill="none" stroke="${stroke}" stroke-width="1" stroke-dasharray="2 3" opacity="0.7"/>
      <circle cx="36" cy="36" r="22" fill="none" stroke="${stroke}" stroke-width="1.2" opacity="0.8"/>
      <polygon points="36,8 40,32 36,36 32,32" fill="${p.fillAccent}" stroke="${stroke}" stroke-width="1"/>
      <polygon points="36,64 40,40 36,36 32,40" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1"/>
      <polygon points="64,36 40,40 36,36 40,32" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1"/>
      <polygon points="8,36 32,40 36,36 32,32" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1"/>
      <circle cx="36" cy="36" r="3.5" fill="${p.ember}" stroke="${stroke}" stroke-width="1"/>
      <text x="36" y="7" text-anchor="middle" fill="${stroke}" font-family="Georgia,serif" font-size="8" font-weight="700">B</text>
    </svg>`;
  }

  function svgEastSeaLighthouse(style, mode) {
    const p = paletteFor(style, mode);
    const stroke = style === "inkwash" ? (mode === "night" ? "#d6cfc2" : "#24292e") : p.ink;
    return `<svg viewBox="0 0 44 52" width="32" height="38" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="22" cy="44" rx="16" ry="5" fill="${p.fillMoss}" stroke="${stroke}" stroke-width="1.2"/>
      <polygon points="16,42 18,18 26,18 28,42" fill="${p.fillMain}" stroke="${stroke}" stroke-width="1.4"/>
      <rect x="17" y="25" width="10" height="6" fill="${p.fillAccent}"/>
      <rect x="18.5" y="12" width="7" height="6" fill="${p.ember}" stroke="${stroke}" stroke-width="1.2"/>
      <polygon points="16,12 22,5 28,12" fill="${p.fillAccent}" stroke="${stroke}" stroke-width="1.3"/>
    </svg>`;
  }

  global.NgheKeVignettes2D = {
    svgThapRua,
    svgCauTheHucNgocSon,
    svgNhaThoLon,
    svgOQuanChuong,
    svgStorySealPin,
    svgCompassRose,
    svgEastSeaLighthouse,
  };
})(window);
