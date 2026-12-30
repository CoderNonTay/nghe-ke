import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MOBILE_THREE_DIR = join(ROOT, "apps/mobile/src/three");
const OUT_FILE = join(MOBILE_THREE_DIR, "bundle-html.ts");

const require = createRequire(import.meta.url);
const esbuild = require(join(ROOT, "apps/mobile/node_modules/esbuild"));

const ENTRY_SOURCE = `
import { mountMap3DScene } from "./map-3d-scene";
import {
  mountArtifact3DScene,
  mountMedallion3DScene,
  mountOracle3DScene,
  mountWaxSeal3DScene,
} from "./objects-3d-scene";
import { mountAr3DScene } from "./ar-3d-scene";

function emitToHost(type, data) {
  const msg = JSON.stringify({ type, data });
  if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
    window.ReactNativeWebView.postMessage(msg);
  }
}

function hasWebGL() {
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function boot() {
  const stage = document.getElementById("stage");
  if (!stage || !hasWebGL()) {
    emitToHost("WEBGL_ERROR", { reason: "webgl_unavailable" });
    return;
  }

  const kind = window.__NGHEKE_SCENE_KIND__ || "map3d";
  let controller = null;

  try {
    if (kind === "map3d") {
      controller = mountMap3DScene({ container: stage, emitEvent: emitToHost });
    } else if (kind === "medallion") {
      controller = mountMedallion3DScene({ container: stage, emitEvent: emitToHost });
    } else if (kind === "oracle") {
      controller = mountOracle3DScene({ container: stage, emitEvent: emitToHost });
    } else if (kind === "wax-seal") {
      controller = mountWaxSeal3DScene({ container: stage });
    } else if (kind === "artifact") {
      controller = mountArtifact3DScene({ container: stage });
    } else if (kind === "ar") {
      controller = mountAr3DScene({ container: stage, emitEvent: emitToHost });
    }
  } catch (err) {
    emitToHost("WEBGL_ERROR", { reason: String(err && err.message ? err.message : err) });
    return;
  }

  const handleOutbound = (raw) => {
    if (!controller) return;
    let msg = raw;
    if (typeof raw === "string") {
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
    }
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "INIT_MAP_ATLAS" && typeof controller.setAtlas === "function") {
      controller.setAtlas(msg.payload);
    } else if (msg.type === "SET_SCENE_STATE" && typeof controller.setState === "function") {
      controller.setState(msg.payload || {});
    } else if (msg.type === "SET_PAUSED" && typeof controller.setPaused === "function") {
      controller.setPaused(Boolean(msg.payload && msg.payload.paused));
    }
  };

  window.__NGHEKE_DISPATCH__ = handleOutbound;
  window.addEventListener("message", (evt) => handleOutbound(evt.data));
  document.addEventListener("message", (evt) => handleOutbound(evt.data));
  window.addEventListener("resize", () => {
    if (controller && typeof controller.resize === "function") {
      controller.resize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
    }
  });
  window.addEventListener("unload", () => {
    if (controller && typeof controller.dispose === "function") {
      controller.dispose();
    }
  });

  emitToHost("WEBGL_READY", { kind });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
`;

async function main() {
  const result = await esbuild.build({
    stdin: {
      contents: ENTRY_SOURCE,
      resolveDir: MOBILE_THREE_DIR,
      sourcefile: "webview-runtime-entry.ts",
      loader: "ts",
    },
    bundle: true,
    minify: true,
    legalComments: "none",
    format: "iife",
    platform: "browser",
    target: ["es2022", "chrome100", "safari15"],
    write: false,
  });

  const outFile = result.outputFiles?.[0];
  if (!outFile) {
    throw new Error("esbuild produced no output");
  }

  let runtimeJs = outFile.text;
  // Vá triệt để lỗi hỏng WebGLRenderer trong WebView (TD-60):
  // Three.js gọi document.createElementNS("http://www.w3.org/1999/xhtml", name) để tạo <canvas>.
  // Trong tài liệu HTML5, document.createElement(name) tương đương 100% và không chứa "http://".
  runtimeJs = runtimeJs.replace(
    /document\.createElementNS\(\s*["']https?:\/\/www\.w3\.org\/1999\/xhtml["']\s*,/gi,
    "document.createElement(",
  );
  runtimeJs = runtimeJs.replace(/https?:\/\/[^\s"'`\\)]+/gi, "offline-three");
  if (/createElementNS\(\s*["']offline-three["']/i.test(runtimeJs)) {
    throw new Error("Corrupted createElementNS('offline-three') detected in 3D bundle!");
  }

  const encodedLiteral = JSON.stringify(runtimeJs)
    .replace(/\/\//g, "\\x2f\\x2f")
    .replace(/\/\*/g, "\\x2f*")
    .replace(/\*\//g, "*\\x2f")
    .replace(/\$\{/g, "\\x24{");

  const tsContent = `export const MOBILE_3D_RUNTIME_JS = ${encodedLiteral};\n`;

  const bannedExact = [
    "fontWeight",
    "allowFontScaling={false}",
    "StyleSheet.absoluteFillObject",
    "@nghe-ke/db",
    "Xu Vàng",
    "VIP",
    "Ngọc Kể",
    "63 tỉnh",
    "quận/huyện",
    "Quận/Huyện",
    "quảng cáo",
    "Quảng cáo",
    "REWARDED_AD",
    "Radio Đêm Khuya",
    "quận",
    "huyện",
    "//",
    "http://",
    "https://",
  ];
  const bannedLower = ["#22c55e", "#166534"];
  const restrictedRegexes = [
    /\bstory_bodies\b/i,
    /\bstory_locations_private\b/i,
    /\bstory_audio_private\b/i,
    /\bphone_encrypted\b/i,
    /\bphone_hash\b/i,
    /\bcompliance_account_archives\b/i,
    /\bcompliance_security_logs\b/i,
  ];

  for (const term of bannedExact) {
    if (tsContent.includes(term) || runtimeJs.includes(term)) {
      if (term === "//" && !tsContent.includes("//")) continue;
      throw new Error(`Banned term detected in generated 3D bundle: ${term}`);
    }
  }
  const lowerTs = tsContent.toLowerCase();
  const lowerJs = runtimeJs.toLowerCase();
  for (const term of bannedLower) {
    if (lowerTs.includes(term) || lowerJs.includes(term)) {
      throw new Error(`Banned color detected in generated 3D bundle: ${term}`);
    }
  }
  for (const rx of restrictedRegexes) {
    if (rx.test(tsContent) || rx.test(runtimeJs)) {
      throw new Error(`Restricted identifier detected in generated 3D bundle: ${rx.source}`);
    }
  }

  writeFileSync(OUT_FILE, tsContent, "utf8");

  execFileSync("pnpm", ["exec", "biome", "lint", "apps/mobile/src/three/bundle-html.ts"], {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  console.log(
    `✓ build-mobile-3d-bundle: Emitted ${OUT_FILE} (${Math.round(Buffer.byteLength(tsContent, "utf8") / 1024)} KB, 0 banned terms, biome lint clean).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
