export const MAP_TRUE_3D_PITCH_DEG = 42;
export const MAP_TRUE_3D_MAX_PITCH_DEG = 58;

export type ThreeSceneKind =
  | "map3d"
  | "medallion"
  | "oracle"
  | "wax-seal"
  | "artifact"
  | "ar";

export interface ThreeBridgeEvent {
  readonly type: string;
  readonly data?: unknown;
}

export interface ThreeOutboundMessage {
  readonly type: "INIT_MAP_ATLAS" | "SET_SCENE_STATE" | "SET_PAUSED";
  readonly payload?: unknown;
}

export interface SvgRing2D {
  readonly points: readonly (readonly [number, number])[];
  readonly area: number;
}

export function computeSignedRingArea(points: readonly (readonly [number, number])[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum * 0.5;
}

/**
 * Tách chuỗi SVG path đa đảo (`M...Z M...Z`) thành danh sách các vòng đa giác khép kín hợp lệ,
 * loại bỏ đỉnh trùng lặp liên tiếp và lọc bỏ vòng suy biến (< 3 đỉnh hoặc diện tích < 1e-4)
 * để `THREE.ExtrudeGeometry` không lỗi tam giác hóa trên các tỉnh nhiều đảo như Quảng Ninh (22), Hải Phòng (31).
 */
export function parseSvgSubpaths(d: string): readonly SvgRing2D[] {
  if (typeof d !== "string" || d.trim().length === 0) return [];

  const tokens = d.match(/[MLHVZmlhvz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) return [];

  const rawRings: Array<Array<readonly [number, number]>> = [];
  let current: Array<readonly [number, number]> = [];
  let cmd = "";
  let idx = 0;
  let curX = 0;
  let curY = 0;

  const pushPoint = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const prev = current[current.length - 1];
    if (prev && Math.hypot(x - prev[0], y - prev[1]) < 1e-4) {
      return;
    }
    current.push([x, y]);
  };

  const commitCurrent = () => {
    if (current.length >= 2) {
      const first = current[0];
      const last = current[current.length - 1];
      if (first && last && Math.hypot(last[0] - first[0], last[1] - first[1]) < 1e-4) {
        current.pop();
      }
    }
    if (current.length >= 3) {
      rawRings.push(current);
    }
    current = [];
  };

  while (idx < tokens.length) {
    const token = tokens[idx];
    if (!token) {
      idx += 1;
      continue;
    }

    if (/^[MLHVZmlhvz]$/.test(token)) {
      cmd = token;
      idx += 1;
      if (cmd === "Z" || cmd === "z") {
        commitCurrent();
      }
      continue;
    }

    const num = Number(token);
    if (!Number.isFinite(num)) {
      idx += 1;
      continue;
    }

    if (cmd === "M" || cmd === "L" || cmd === "m" || cmd === "l") {
      const yToken = tokens[idx + 1];
      const yNum = yToken !== undefined ? Number(yToken) : Number.NaN;
      if (!Number.isFinite(yNum)) {
        idx += 1;
        continue;
      }
      idx += 2;
      const isRel = cmd === "m" || cmd === "l";
      const nextX = isRel ? curX + num : num;
      const nextY = isRel ? curY + yNum : yNum;
      if (cmd === "M" || cmd === "m") {
        commitCurrent();
        cmd = cmd === "m" ? "l" : "L";
      }
      curX = nextX;
      curY = nextY;
      pushPoint(curX, curY);
    } else if (cmd === "H" || cmd === "h") {
      idx += 1;
      curX = cmd === "h" ? curX + num : num;
      pushPoint(curX, curY);
    } else if (cmd === "V" || cmd === "v") {
      idx += 1;
      curY = cmd === "v" ? curY + num : num;
      pushPoint(curX, curY);
    } else {
      idx += 1;
    }
  }

  commitCurrent();

  const valid: SvgRing2D[] = [];
  for (const ring of rawRings) {
    const signed = computeSignedRingArea(ring);
    if (Math.abs(signed) < 1e-4) continue;
    const oriented = signed >= 0 ? ring : [...ring].reverse();
    valid.push({
      points: oriented,
      area: Math.abs(signed),
    });
  }
  return valid;
}

export interface DisposableTextureLike {
  dispose?: () => void;
}

export interface DisposableMaterialLike {
  dispose?: () => void;
  map?: DisposableTextureLike | null;
  bumpMap?: DisposableTextureLike | null;
  roughnessMap?: DisposableTextureLike | null;
  normalMap?: DisposableTextureLike | null;
  alphaMap?: DisposableTextureLike | null;
  emissiveMap?: DisposableTextureLike | null;
  metalnessMap?: DisposableTextureLike | null;
  aoMap?: DisposableTextureLike | null;
  envMap?: DisposableTextureLike | null;
}

export interface DisposableObject3DLike {
  geometry?: { dispose?: () => void } | null;
  material?: DisposableMaterialLike | readonly DisposableMaterialLike[] | null;
  traverse?: (cb: (obj: DisposableObject3DLike) => void) => void;
  clear?: () => void;
}

function disposeMaterialResources(mat: DisposableMaterialLike | null | undefined): void {
  if (!mat) return;
  mat.map?.dispose?.();
  mat.bumpMap?.dispose?.();
  mat.roughnessMap?.dispose?.();
  mat.normalMap?.dispose?.();
  mat.alphaMap?.dispose?.();
  mat.emissiveMap?.dispose?.();
  mat.metalnessMap?.dispose?.();
  mat.aoMap?.dispose?.();
  mat.envMap?.dispose?.();
  mat.dispose?.();
}

/** Giải phóng đệ quy toàn bộ geometry, material và texture trong cây Three.js để tránh rò rỉ GPU/WebGL2. */
export function disposeThreeHierarchy(root: DisposableObject3DLike | null | undefined): void {
  if (!root || typeof root.traverse !== "function") return;
  root.traverse((obj) => {
    obj.geometry?.dispose?.();
    const mat = obj.material;
    if (Array.isArray(mat)) {
      for (const item of mat) {
        disposeMaterialResources(item as DisposableMaterialLike);
      }
    } else if (mat) {
      disposeMaterialResources(mat as DisposableMaterialLike);
    }
  });
}

export function buildThreeWebViewHtml(options: {
  readonly sceneKind: ThreeSceneKind;
  readonly runtimeScript: string;
  readonly transparent?: boolean;
  readonly backgroundColor?: string;
}): string {
  const bg = options.transparent ? "transparent" : (options.backgroundColor ?? "#0D1117");
  const safeKind = JSON.stringify(options.sceneKind);
  const safeTransparent = options.transparent ? "true" : "false";
  const safeScript = options.runtimeScript.replace(/<\/script/gi, "<\\x2fscript");

  return [
    "<!doctype html>",
    '<html lang="vi">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">',
    `<style>html,body,#stage{margin:0;padding:0;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:${bg};}</style>`,
    "</head>",
    "<body>",
    '<div id="stage"></div>',
    `<script>window.__NGHEKE_SCENE_KIND__=${safeKind};window.__NGHEKE_TRANSPARENT__=${safeTransparent};</script>`,
    `<script>${safeScript}</script>`,
    "</body>",
    "</html>",
  ].join("");
}
