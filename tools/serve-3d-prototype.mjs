#!/usr/bin/env node
/**
 * Minimal zero-dependency static server for the Stylized 3D Map Prototype (Hướng B).
 * Serves docs/ui-v2-zero/stylized-3d-prototype at `/` and apps/web/public/maps at `/maps/`.
 * 100% local, zero GPU, zero external requests.
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const UI_V2_DIR = path.join(REPO_ROOT, "docs", "ui-v2-zero");
const PROTO_DIR = path.join(UI_V2_DIR, "stylized-3d-prototype");
const ANTIQUE_DIR = path.join(UI_V2_DIR, "antique-2d-prototype");
const MAPS_DIR = path.join(REPO_ROOT, "apps", "web", "public", "maps");
const PORT = Number(process.env.PROTO_PORT || 4173);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = new URL(req.url || "/", `http://127.0.0.1:${PORT}`).pathname;
    let filePath;
    if (urlPath.startsWith("/maps/")) {
      const rel = path.normalize(urlPath.slice("/maps/".length)).replace(/^(\.\.(\/|\\|$))+/, "");
      filePath = path.join(MAPS_DIR, rel);
    } else if (urlPath.startsWith("/antique-2d-prototype/") || urlPath.startsWith("/stylized-3d-prototype/")) {
      const clean = urlPath.endsWith("/") ? `${urlPath}index.html` : urlPath;
      const rel = path.normalize(clean.replace(/^\/+/, "")).replace(/^(\.\.(\/|\\|$))+/, "");
      filePath = path.join(UI_V2_DIR, rel);
    } else if (urlPath === "/antique" || urlPath === "/antique/") {
      filePath = path.join(ANTIQUE_DIR, "index.html");
    } else {
      const clean = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const rel = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, "");
      filePath = path.join(PROTO_DIR, rel);
    }

    const st = await stat(filePath);
    if (!st.isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`PROTO_READY http://127.0.0.1:${PORT}`);
});
