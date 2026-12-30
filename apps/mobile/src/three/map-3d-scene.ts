import {
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineLoop,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { disposeThreeHierarchy, parseSvgSubpaths } from "./three-bridge";

export interface Map3DAtlasPayload {
  readonly canvasSize: number;
  readonly bounds: {
    readonly minLng: number;
    readonly maxLng: number;
    readonly minLat: number;
    readonly maxLat: number;
  };
  readonly mercator: {
    readonly originX: number;
    readonly originY: number;
    readonly span: number;
  };
  readonly demGrid: {
    readonly cols: number;
    readonly rows: number;
    readonly minElevationM: number;
    readonly maxElevationM: number;
    readonly elevations: readonly number[];
  };
  readonly provinces: readonly {
    readonly code: string;
    readonly name: string;
    readonly cx: number;
    readonly cy: number;
    readonly d: string;
  }[];
  readonly neighbors: readonly {
    readonly iso: string;
    readonly d: string;
  }[];
  readonly rivers: readonly {
    readonly name: string;
    readonly d: string;
  }[];
  readonly sovereigntyIslands: readonly {
    readonly name: string;
    readonly group: string;
    readonly provinceCode: string;
    readonly lat: number;
    readonly lng: number;
  }[];
  readonly sovereigntyAnchors: readonly {
    readonly id: "hoang-sa" | "truong-sa";
    readonly nameVi: string;
    readonly provinceCode: string;
    readonly lat: number;
    readonly lng: number;
  }[];
}

export interface Map3DSceneState {
  readonly styleMode: "night" | "day";
  readonly pitchMode: "3d" | "flat";
  readonly reduceMotion: boolean;
  readonly camera: {
    readonly center: readonly [number, number];
    readonly zoom: number;
    readonly bearingDeg?: number;
    readonly pitchDeg?: number;
  };
  readonly mapLayers: {
    readonly terrain3d: boolean;
    readonly fogOfWar: boolean;
    readonly lanternTrails: boolean;
    readonly landmarks3d: boolean;
    readonly sovereigntyLabels: boolean;
  };
  readonly selectedProvinceCode: string | null;
  readonly selectedPinId: string | null;
  readonly fogState?: {
    readonly fieldStampedProvinces: readonly string[];
    readonly remoteIlluminatedProvinces: readonly string[];
    readonly unlockedPools: readonly {
      readonly storyId: string;
      readonly lat: number;
      readonly lng: number;
      readonly radiusM: number;
    }[];
  } | null;
  readonly activeTrail?: {
    readonly id: string;
    readonly stops: readonly {
      readonly order: number;
      readonly unlocked: boolean;
      readonly story: {
        readonly id: string;
        readonly lat: number;
        readonly lng: number;
      };
    }[];
  } | null;
  readonly dataMode?: "province" | "cell" | "pins" | null;
  readonly provinceClusters?: readonly {
    readonly province_code: string;
    readonly name: string;
    readonly lat: number;
    readonly lng: number;
    readonly story_count: number;
  }[];
  readonly cellClusters?: readonly {
    readonly h3: string;
    readonly label: string;
    readonly lat: number;
    readonly lng: number;
    readonly story_count: number;
  }[];
  readonly visiblePins?: readonly {
    readonly id: string;
    readonly title: string;
    readonly category: "CULTURE_HISTORY" | "STREET_LIFE" | "LEGEND_MYSTERY";
    readonly location_type: string;
    readonly lat: number;
    readonly lng: number;
    readonly unlock_radius_m: number;
    readonly unlock_state: string;
  }[];
  readonly userFix?: {
    readonly lat: number;
    readonly lng: number;
    readonly accuracy_m: number;
  } | null;
  readonly isNightHour?: boolean;
}

export interface Map3DController {
  setAtlas: (atlas: Map3DAtlasPayload) => void;
  setState: (state: Map3DSceneState) => void;
  setPaused: (paused: boolean) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

interface LandmarkDef {
  readonly id: string;
  readonly provinceCode: string;
  readonly lng: number;
  readonly lat: number;
  readonly kind:
    | "thap-rua"
    | "ngo-mon"
    | "cau-rong"
    | "ga-da-lat"
    | "ben-nha-rong"
    | "cho-noi"
    | "lighthouse";
}

const LANDMARK_DEFS: readonly LandmarkDef[] = [
  { id: "thap-rua", provinceCode: "01", lng: 105.8523, lat: 21.0287, kind: "thap-rua" },
  { id: "ngo-mon", provinceCode: "46", lng: 107.5789, lat: 16.4673, kind: "ngo-mon" },
  { id: "cau-rong", provinceCode: "48", lng: 108.2275, lat: 16.0611, kind: "cau-rong" },
  { id: "ga-da-lat", provinceCode: "68", lng: 108.4547, lat: 11.9417, kind: "ga-da-lat" },
  { id: "ben-nha-rong", provinceCode: "79", lng: 106.7068, lat: 10.7683, kind: "ben-nha-rong" },
  { id: "cho-noi", provinceCode: "92", lng: 105.7873, lat: 10.0326, kind: "cho-noi" },
  { id: "hai-dang-hs", provinceCode: "48", lng: 111.6167, lat: 16.5333, kind: "lighthouse" },
  { id: "hai-dang-ts", provinceCode: "56", lng: 114.25, lat: 9.65, kind: "lighthouse" },
];

const MAX_MERCATOR_LAT = 85.05112878;
const WORLD_SPAN = 100;

function lngLatToWorldXZ(
  lng: number,
  lat: number,
  atlas: Map3DAtlasPayload,
): { readonly x: number; readonly z: number } {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const mx = (lng + 180) / 360;
  const my = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
  const cx = ((mx - atlas.mercator.originX) / atlas.mercator.span) * atlas.canvasSize;
  const cy = ((my - atlas.mercator.originY) / atlas.mercator.span) * atlas.canvasSize;
  return {
    x: (cx / atlas.canvasSize - 0.5) * WORLD_SPAN,
    z: (cy / atlas.canvasSize - 0.5) * WORLD_SPAN,
  };
}

function worldXZToLngLat(
  wx: number,
  wz: number,
  atlas: Map3DAtlasPayload,
): { readonly lng: number; readonly lat: number } {
  const cx = (wx / WORLD_SPAN + 0.5) * atlas.canvasSize;
  const cy = (wz / WORLD_SPAN + 0.5) * atlas.canvasSize;
  const mx = atlas.mercator.originX + (cx / atlas.canvasSize) * atlas.mercator.span;
  const my = atlas.mercator.originY + (cy / atlas.canvasSize) * atlas.mercator.span;
  const lng = mx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * my;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lng, lat };
}

function elevationMetersToWorldY(elevM: number): number {
  if (elevM >= 0) {
    return 0.08 + Math.pow(Math.min(3143, elevM) / 3143, 0.72) * 3.6;
  }
  return Math.max(-1.25, (elevM / 3665) * 1.25);
}

function createCountBadgeTexture(label: string, bgHex: string, textHex: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#F5E2BA";
    ctx.stroke();

    ctx.fillStyle = textHex;
    ctx.font = "700 44px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 64, 66);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function buildLandmarkMesh(kind: LandmarkDef["kind"], isNight: boolean): Group {
  const g = new Group();
  const goldMat = new MeshStandardMaterial({
    color: isNight ? 0xf59e0b : 0xc86d1f,
    metalness: 0.55,
    roughness: 0.35,
    emissive: isNight ? 0x6b3a05 : 0x2b1502,
  });
  const lacquerMat = new MeshStandardMaterial({
    color: isNight ? 0xa83429 : 0x9a2d22,
    metalness: 0.15,
    roughness: 0.45,
  });
  const stoneMat = new MeshStandardMaterial({
    color: isNight ? 0xcbd5e1 : 0xf2ead9,
    roughness: 0.65,
    metalness: 0.1,
  });

  if (kind === "lighthouse") {
    const base = new Mesh(new CylinderGeometry(0.28, 0.38, 0.25, 8), stoneMat);
    base.position.y = 0.125;
    const tower = new Mesh(new CylinderGeometry(0.16, 0.26, 1.05, 8), stoneMat);
    tower.position.y = 0.77;
    const band = new Mesh(new CylinderGeometry(0.2, 0.22, 0.24, 8), lacquerMat);
    band.position.y = 0.75;
    const lantern = new Mesh(
      new CylinderGeometry(0.17, 0.17, 0.22, 8),
      new MeshBasicMaterial({ color: 0xfef08a }),
    );
    lantern.position.y = 1.4;
    const cap = new Mesh(new ConeGeometry(0.22, 0.24, 8), lacquerMat);
    cap.position.y = 1.62;
    const beamRing = new Mesh(
      new RingGeometry(0.32, 0.52, 24),
      new MeshBasicMaterial({
        color: 0xf59e0b,
        side: DoubleSide,
        transparent: true,
        opacity: 0.65,
      }),
    );
    beamRing.rotation.x = -Math.PI / 2;
    beamRing.position.y = 0.06;
    g.add(base, tower, band, lantern, cap, beamRing);
    return g;
  }

  if (kind === "thap-rua") {
    const base = new Mesh(new CylinderGeometry(0.42, 0.48, 0.18, 12), stoneMat);
    base.position.y = 0.09;
    const tier1 = new Mesh(new CylinderGeometry(0.28, 0.32, 0.42, 4), stoneMat);
    tier1.position.y = 0.39;
    const roof1 = new Mesh(new ConeGeometry(0.38, 0.22, 4), lacquerMat);
    roof1.position.y = 0.7;
    const tier2 = new Mesh(new CylinderGeometry(0.18, 0.22, 0.32, 4), stoneMat);
    tier2.position.y = 0.9;
    const roof2 = new Mesh(new ConeGeometry(0.28, 0.22, 4), goldMat);
    roof2.position.y = 1.16;
    g.add(base, tier1, roof1, tier2, roof2);
    return g;
  }

  if (kind === "ngo-mon") {
    const wall = new Mesh(new CylinderGeometry(0.48, 0.54, 0.32, 4), stoneMat);
    wall.rotation.y = Math.PI / 4;
    wall.scale.set(1.4, 1, 0.65);
    wall.position.y = 0.16;
    const pavilion = new Mesh(new CylinderGeometry(0.26, 0.3, 0.34, 4), lacquerMat);
    pavilion.rotation.y = Math.PI / 4;
    pavilion.scale.set(1.3, 1, 0.65);
    pavilion.position.y = 0.49;
    const roof = new Mesh(new ConeGeometry(0.45, 0.26, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.3, 1, 0.7);
    roof.position.y = 0.78;
    g.add(wall, pavilion, roof);
    return g;
  }

  if (kind === "cau-rong") {
    const arch = new Mesh(new TorusGeometry(0.45, 0.08, 8, 20, Math.PI), goldMat);
    arch.position.y = 0.16;
    const deck = new Mesh(new CylinderGeometry(0.12, 0.12, 1.1, 6), stoneMat);
    deck.rotation.z = Math.PI / 2;
    deck.scale.set(0.35, 1, 1.2);
    deck.position.y = 0.12;
    g.add(arch, deck);
    return g;
  }

  if (kind === "ga-da-lat") {
    const base = new Mesh(new CylinderGeometry(0.44, 0.48, 0.26, 4), stoneMat);
    base.rotation.y = Math.PI / 4;
    base.scale.set(1.4, 1, 0.7);
    base.position.y = 0.13;
    for (let i = -1; i <= 1; i += 1) {
      const peak = new Mesh(new ConeGeometry(0.19, 0.52, 4), lacquerMat);
      peak.position.set(i * 0.26, 0.52, 0);
      g.add(peak);
    }
    g.add(base);
    return g;
  }

  if (kind === "ben-nha-rong") {
    const body = new Mesh(new CylinderGeometry(0.42, 0.45, 0.44, 4), stoneMat);
    body.rotation.y = Math.PI / 4;
    body.scale.set(1.2, 1, 0.85);
    body.position.y = 0.22;
    const roof = new Mesh(new ConeGeometry(0.44, 0.3, 4), lacquerMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.2, 1, 0.85);
    roof.position.y = 0.59;
    const crest = new Mesh(new SphereGeometry(0.09, 10, 10), goldMat);
    crest.position.y = 0.78;
    g.add(body, roof, crest);
    return g;
  }

  // cho-noi
  const hull = new Mesh(new CylinderGeometry(0.14, 0.08, 0.9, 8), lacquerMat);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(0.65, 1, 1.4);
  hull.position.y = 0.12;
  const mast = new Mesh(new CylinderGeometry(0.03, 0.03, 0.58, 6), stoneMat);
  mast.position.set(0.14, 0.42, 0);
  const lamp = new Mesh(new SphereGeometry(0.11, 10, 10), goldMat);
  lamp.position.set(0.14, 0.74, 0);
  g.add(hull, mast, lamp);
  return g;
}

export function mountMap3DScene(params: {
  readonly container: HTMLElement;
  readonly emitEvent: (type: string, data?: unknown) => void;
}): Map3DController {
  const { container, emitEvent } = params;
  const width = Math.max(1, container.clientWidth || 390);
  const height = Math.max(1, container.clientHeight || 844);

  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x0d1117);
  scene.fog = new FogExp2(0x0a0d12, 0.0042);

  const camera = new PerspectiveCamera(42, width / height, 0.5, 420);

  const hemiLight = new HemisphereLight(0xdbeafe, 0x161a22, 0.9);
  scene.add(hemiLight);

  const ambLight = new AmbientLight(0xffffff, 0.35);
  scene.add(ambLight);

  const dirLight = new DirectionalLight(0xfde68a, 1.25);
  dirLight.position.set(28, 52, 34);
  scene.add(dirLight);

  const rimLight = new DirectionalLight(0x4b7f78, 0.55);
  rimLight.position.set(-36, 22, -28);
  scene.add(rimLight);

  const terrainGroup = new Group();
  const provincesGroup = new Group();
  const landmarksGroup = new Group();
  const fogPoolsGroup = new Group();
  const trailsGroup = new Group();
  const pinsGroup = new Group();
  const clustersGroup = new Group();
  const userGroup = new Group();
  const islandsGroup = new Group();
  scene.add(
    terrainGroup,
    provincesGroup,
    islandsGroup,
    fogPoolsGroup,
    trailsGroup,
    landmarksGroup,
    clustersGroup,
    pinsGroup,
    userGroup,
  );

  let atlas: Map3DAtlasPayload | null = null;
  let sceneState: Map3DSceneState = {
    styleMode: "night",
    pitchMode: "3d",
    reduceMotion: false,
    camera: { center: [105.8542, 21.0285], zoom: 12.2, bearingDeg: 0, pitchDeg: 42 },
    mapLayers: {
      terrain3d: true,
      fogOfWar: true,
      lanternTrails: true,
      landmarks3d: true,
      sovereigntyLabels: true,
    },
    selectedProvinceCode: null,
    selectedPinId: null,
  };

  let camCenterLng = 105.8542;
  let camCenterLat = 21.0285;
  let camZoom = 12.2;
  let camBearingDeg = 0;
  let camPitchDeg = 42;
  let lastExternalCenterLng = Number.NaN;
  let lastExternalCenterLat = Number.NaN;
  let lastExternalZoom = Number.NaN;
  let lastExternalBearingDeg = Number.NaN;
  let lastPitchMode: "3d" | "flat" | null = null;
  let lastReduceMotion: boolean | null = null;
  let lastThemeSig = "";
  let lastLandmarksSig = "";
  let lastFogPoolsSig = "";
  let lastTrailsSig = "";
  let lastPinsClustersSig = "";
  let paused = false;
  let disposed = false;
  let rafId = 0;
  let lastCameraEmitMs = 0;

  let terrainMesh: Mesh | null = null;
  let terrainElevations: Float32Array | null = null;
  let terrainCols = 80;
  let terrainRows = 108;
  const provinceEntries: Array<{
    code: string;
    name: string;
    group: Group;
    material: MeshStandardMaterial;
  }> = [];
  const interactiveMeshes: Object3D[] = [];
  let fireflyPoints: Points | null = null;
  let userPulseRing: Mesh | null = null;
  const lighthouseRings: Mesh[] = [];

  function sampleTerrainWorldY(wx: number, wz: number): number {
    if (!terrainElevations || !sceneState.mapLayers.terrain3d) return 0.08;
    const u = Math.max(0, Math.min(1, wx / WORLD_SPAN + 0.5));
    const v = Math.max(0, Math.min(1, wz / WORLD_SPAN + 0.5));
    const gx = u * (terrainCols - 1);
    const gz = v * (terrainRows - 1);
    const x0 = Math.floor(gx);
    const z0 = Math.floor(gz);
    const x1 = Math.min(terrainCols - 1, x0 + 1);
    const z1 = Math.min(terrainRows - 1, z0 + 1);
    const fx = gx - x0;
    const fz = gz - z0;
    const h00 = terrainElevations[z0 * terrainCols + x0] ?? 0;
    const h10 = terrainElevations[z0 * terrainCols + x1] ?? 0;
    const h01 = terrainElevations[z1 * terrainCols + x0] ?? 0;
    const h11 = terrainElevations[z1 * terrainCols + x1] ?? 0;
    const top = h00 * (1 - fx) + h10 * fx;
    const bot = h01 * (1 - fx) + h11 * fx;
    return top * (1 - fz) + bot * fz;
  }

  function applyTerrainColors(isNight: boolean) {
    if (!terrainMesh || !atlas) return;
    const geom = terrainMesh.geometry;
    const pos = geom.attributes.position;
    const count = pos.count;
    const colors = new Float32Array(count * 3);
    const elevs = atlas.demGrid.elevations;

    const cDeepSea = new Color(isNight ? 0x090d14 : 0xd6ccb6);
    const cShelf = new Color(isNight ? 0x152b30 : 0xc5d2cb);
    const cDelta = new Color(isNight ? 0x1b232d : 0xeee6d4);
    const cMid = new Color(isNight ? 0x29323d : 0xddd1b8);
    const cPeak = new Color(isNight ? 0x453b31 : 0xc4b193);
    const tmp = new Color();

    for (let i = 0; i < count; i += 1) {
      const elev = elevs[i] ?? 0;
      if (elev < -400) {
        const t = Math.min(1, (-elev - 400) / 3000);
        tmp.copy(cShelf).lerp(cDeepSea, t);
      } else if (elev < 0) {
        const t = Math.min(1, -elev / 400);
        tmp.copy(cShelf).lerp(cDeepSea, t * 0.25);
      } else if (elev < 350) {
        const t = elev / 350;
        tmp.copy(cDelta).lerp(cMid, t * 0.5);
      } else if (elev < 1400) {
        const t = (elev - 350) / 1050;
        tmp.copy(cMid).lerp(cPeak, t * 0.6);
      } else {
        const t = Math.min(1, (elev - 1400) / 1743);
        tmp.copy(cMid).lerp(cPeak, 0.6 + t * 0.4);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geom.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geom.computeVertexNormals();
  }

  function rebuildAtlasGeometry() {
    if (!atlas) return;
    disposeThreeHierarchy(terrainGroup);
    disposeThreeHierarchy(provincesGroup);
    disposeThreeHierarchy(islandsGroup);
    terrainGroup.clear();
    provincesGroup.clear();
    islandsGroup.clear();
    provinceEntries.length = 0;
    lastThemeSig = "";
    lastLandmarksSig = "";
    lastFogPoolsSig = "";
    lastTrailsSig = "";
    lastPinsClustersSig = "";

    terrainCols = atlas.demGrid.cols;
    terrainRows = atlas.demGrid.rows;
    terrainElevations = new Float32Array(atlas.demGrid.elevations.length);
    for (let i = 0; i < atlas.demGrid.elevations.length; i += 1) {
      terrainElevations[i] = elevationMetersToWorldY(atlas.demGrid.elevations[i] ?? 0);
    }

    const plane = new PlaneGeometry(WORLD_SPAN, WORLD_SPAN, terrainCols - 1, terrainRows - 1);
    plane.rotateX(-Math.PI / 2);
    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      pos.setY(i, terrainElevations[i] ?? 0);
    }
    const terrainMat = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.06,
    });
    terrainMesh = new Mesh(plane, terrainMat);
    terrainGroup.add(terrainMesh);
    applyTerrainColors(sceneState.styleMode === "night");

    for (const prov of atlas.provinces) {
      const rings = parseSvgSubpaths(prov.d);
      if (rings.length === 0) continue;

      const mat = new MeshStandardMaterial({
        color: 0x1c232d,
        roughness: 0.58,
        metalness: 0.14,
      });
      const provGroup = new Group();
      provGroup.userData = { tapKind: "province", provinceCode: prov.code, provinceName: prov.name };

      for (const ring of rings) {
        try {
          const shape = new Shape();
          for (let i = 0; i < ring.points.length; i += 1) {
            const pt = ring.points[i];
            if (!pt) continue;
            const wx = (pt[0] / atlas.canvasSize - 0.5) * WORLD_SPAN;
            const wz = (pt[1] / atlas.canvasSize - 0.5) * WORLD_SPAN;
            if (i === 0) {
              shape.moveTo(wx, -wz);
            } else {
              shape.lineTo(wx, -wz);
            }
          }
          const extrude = new ExtrudeGeometry(shape, {
            depth: 0.34,
            bevelEnabled: false,
            curveSegments: 2,
          });
          extrude.rotateX(-Math.PI / 2);
          const pAttr = extrude.attributes.position;
          for (let v = 0; v < pAttr.count; v += 1) {
            const vx = pAttr.getX(v);
            const vy = pAttr.getY(v);
            const vz = pAttr.getZ(v);
            const groundY = Math.max(0.06, sampleTerrainWorldY(vx, vz));
            if (vy > 0.15) {
              pAttr.setY(v, groundY + 0.18);
            } else {
              pAttr.setY(v, Math.max(0, groundY - 0.25));
            }
          }
          extrude.computeVertexNormals();
          const mesh = new Mesh(extrude, mat);
          mesh.userData = { tapKind: "province", provinceCode: prov.code, provinceName: prov.name };
          provGroup.add(mesh);
        } catch {
          // Bỏ qua đảo suy biến nếu tam giác hóa không hội tụ
        }
      }

      provincesGroup.add(provGroup);
      provinceEntries.push({
        code: prov.code,
        name: prov.name,
        group: provGroup,
        material: mat,
      });
    }

    // Quần đảo Hoàng Sa & Trường Sa (luôn hiển thị)
    const islandMat = new MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x7c4a03,
      roughness: 0.35,
      metalness: 0.4,
    });
    for (const isl of atlas.sovereigntyIslands) {
      const wz = lngLatToWorldXZ(isl.lng, isl.lat, atlas);
      const dot = new Mesh(new CylinderGeometry(0.22, 0.28, 0.22, 8), islandMat);
      dot.position.set(wz.x, 0.14, wz.z);
      dot.userData = { tapKind: "island", provinceCode: isl.provinceCode, group: isl.group };
      islandsGroup.add(dot);
    }

    for (const anchor of atlas.sovereigntyAnchors) {
      const wz = lngLatToWorldXZ(anchor.lng, anchor.lat, atlas);
      const ring = new Mesh(
        new RingGeometry(1.1, 1.32, 32),
        new MeshBasicMaterial({
          color: 0xf59e0b,
          side: DoubleSide,
          transparent: true,
          opacity: 0.55,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wz.x, 0.16, wz.z);
      ring.userData = { tapKind: "island", anchorId: anchor.id };
      islandsGroup.add(ring);
    }
  }

  function rebuildDynamicOverlays() {
    if (!atlas) return;
    const isNight = sceneState.styleMode === "night";
    const layers = sceneState.mapLayers;

    const themeSig = `${sceneState.styleMode}|${layers.terrain3d ? 1 : 0}|${layers.fogOfWar ? 1 : 0}`;
    if (themeSig !== lastThemeSig) {
      lastThemeSig = themeSig;
      scene.background = new Color(isNight ? 0x0a0d12 : 0xdfd7c5);
      scene.fog = new FogExp2(
        isNight ? 0x0a0d12 : 0xdfd7c5,
        layers.fogOfWar ? (isNight ? 0.0044 : 0.0032) : 0.0018,
      );
      hemiLight.color.setHex(isNight ? 0xcbd5e1 : 0xfffdf9);
      hemiLight.groundColor.setHex(isNight ? 0x0a0d12 : 0xcbc0aa);
      hemiLight.intensity = isNight ? 0.88 : 1.05;
      dirLight.intensity = isNight ? 1.15 : 1.35;
      applyTerrainColors(isNight);

      if (terrainMesh) {
        terrainMesh.scale.y = layers.terrain3d ? 1 : 0.04;
      }
    }

    // Province materials & heights (cheap uniform updates, zero allocation)
    const fieldSet = new Set(sceneState.fogState?.fieldStampedProvinces ?? []);
    const remoteSet = new Set(sceneState.fogState?.remoteIlluminatedProvinces ?? []);

    for (const entry of provinceEntries) {
      const isSelected = sceneState.selectedProvinceCode === entry.code;
      const isField = layers.fogOfWar && fieldSet.has(entry.code);
      const isRemote = layers.fogOfWar && remoteSet.has(entry.code);

      if (isSelected) {
        entry.material.color.setHex(isNight ? 0xc99b56 : 0xc86d1f);
        entry.material.emissive.setHex(isNight ? 0x4b330c : 0x3b1f06);
        entry.group.position.y = layers.terrain3d ? 0.24 : 0.05;
      } else if (isField) {
        entry.material.color.setHex(isNight ? 0xa83429 : 0x9a2d22);
        entry.material.emissive.setHex(isNight ? 0x3d110d : 0x260906);
        entry.group.position.y = layers.terrain3d ? 0.14 : 0.03;
      } else if (isRemote) {
        entry.material.color.setHex(isNight ? 0x5c4727 : 0xdcb97b);
        entry.material.emissive.setHex(isNight ? 0x291e0e : 0x1e1305);
        entry.group.position.y = layers.terrain3d ? 0.07 : 0.02;
      } else {
        entry.material.color.setHex(isNight ? 0x1c232d : 0xf4eee0);
        entry.material.emissive.setHex(0x000000);
        entry.group.position.y = 0;
      }
      entry.group.scale.y = layers.terrain3d ? 1 : 0.25;
    }

    // Rebuild landmarks only when style/layer visibility changes
    const landmarksSig = `${sceneState.styleMode}|${layers.landmarks3d ? 1 : 0}|${layers.terrain3d ? 1 : 0}`;
    if (landmarksSig !== lastLandmarksSig) {
      lastLandmarksSig = landmarksSig;
      disposeThreeHierarchy(landmarksGroup);
      landmarksGroup.clear();
      lighthouseRings.length = 0;
      if (layers.landmarks3d) {
        for (const lm of LANDMARK_DEFS) {
          const wz = lngLatToWorldXZ(lm.lng, lm.lat, atlas);
          const y = Math.max(0.18, sampleTerrainWorldY(wz.x, wz.z) + 0.18);
          const mesh = buildLandmarkMesh(lm.kind, isNight);
          mesh.position.set(wz.x, y, wz.z);
          if (lm.kind === "lighthouse") {
            const ringChild = mesh.children[mesh.children.length - 1];
            if (ringChild instanceof Mesh) {
              lighthouseRings.push(ringChild);
            }
          }
          landmarksGroup.add(mesh);
        }
      }
    }

    // Rebuild Fog-of-War glowing pools + fireflies only when pools/theme/visibility changes
    const fogPoolsSig = JSON.stringify([
      sceneState.styleMode,
      layers.fogOfWar,
      layers.terrain3d,
      sceneState.reduceMotion,
      sceneState.fogState?.unlockedPools ?? null,
    ]);
    if (fogPoolsSig !== lastFogPoolsSig) {
      lastFogPoolsSig = fogPoolsSig;
      disposeThreeHierarchy(fogPoolsGroup);
      fogPoolsGroup.clear();
      fireflyPoints = null;
      if (layers.fogOfWar && sceneState.fogState?.unlockedPools?.length) {
        const pools = sceneState.fogState.unlockedPools.slice(0, 28);
        const positions: number[] = [];
        for (const pool of pools) {
          const wz = lngLatToWorldXZ(pool.lng, pool.lat, atlas);
          const y = Math.max(0.24, sampleTerrainWorldY(wz.x, wz.z) + 0.24);
          const halo = new Mesh(
            new RingGeometry(0.15, 0.72, 20),
            new MeshBasicMaterial({
              color: isNight ? 0xf59e0b : 0x2a5c55,
              side: DoubleSide,
              transparent: true,
              opacity: 0.36,
            }),
          );
          halo.rotation.x = -Math.PI / 2;
          halo.position.set(wz.x, y, wz.z);
          fogPoolsGroup.add(halo);
          positions.push(wz.x, y + 0.45, wz.z);
          positions.push(wz.x + 0.25, y + 0.85, wz.z - 0.18);
        }
        if (!sceneState.reduceMotion && positions.length > 0) {
          const ptsGeom = new BufferGeometry();
          ptsGeom.setAttribute("position", new Float32BufferAttribute(positions, 3));
          fireflyPoints = new Points(
            ptsGeom,
            new PointsMaterial({
              color: isNight ? 0xfde68a : 0xc86d1f,
              size: 0.32,
              transparent: true,
              opacity: 0.85,
            }),
          );
          fogPoolsGroup.add(fireflyPoints);
        }
      }
    }

    // Rebuild 3D Lantern Trail arcs only when trail/theme/visibility changes
    const trailsSig = JSON.stringify([
      sceneState.styleMode,
      layers.lanternTrails,
      layers.terrain3d,
      sceneState.activeTrail ?? null,
    ]);
    if (trailsSig !== lastTrailsSig) {
      lastTrailsSig = trailsSig;
      disposeThreeHierarchy(trailsGroup);
      trailsGroup.clear();
      if (layers.lanternTrails && sceneState.activeTrail && sceneState.activeTrail.stops.length >= 2) {
        const stops = sceneState.activeTrail.stops;
        const curvePts: Vector3[] = [];
        for (let i = 0; i < stops.length; i += 1) {
          const st = stops[i];
          if (!st) continue;
          const wz = lngLatToWorldXZ(st.story.lng, st.story.lat, atlas);
          const y = Math.max(0.28, sampleTerrainWorldY(wz.x, wz.z) + 0.35);
          curvePts.push(new Vector3(wz.x, y, wz.z));
          if (i < stops.length - 1) {
            const next = stops[i + 1];
            if (next) {
              const nw = lngLatToWorldXZ(next.story.lng, next.story.lat, atlas);
              const midX = (wz.x + nw.x) * 0.5;
              const midZ = (wz.z + nw.z) * 0.5;
              const hopDist = Math.hypot(nw.x - wz.x, nw.z - wz.z);
              const arcPeak = Math.max(y, sampleTerrainWorldY(midX, midZ)) + Math.min(2.8, 0.7 + hopDist * 0.18);
              curvePts.push(new Vector3(midX, arcPeak, midZ));
            }
          }
        }
        if (curvePts.length >= 2) {
          const curve = new CatmullRomCurve3(curvePts);
          const tube = new Mesh(
            new TubeGeometry(curve, 56, 0.12, 6, false),
            new MeshStandardMaterial({
              color: isNight ? 0xf59e0b : 0x9a4f12,
              emissive: isNight ? 0x92400e : 0x451a03,
              roughness: 0.35,
              metalness: 0.5,
            }),
          );
          trailsGroup.add(tube);
        }

        for (const st of stops) {
          const wz = lngLatToWorldXZ(st.story.lng, st.story.lat, atlas);
          const y = Math.max(0.25, sampleTerrainWorldY(wz.x, wz.z) + 0.28);
          const pylon = new Mesh(
            new CylinderGeometry(0.18, 0.22, 0.65, 6),
            new MeshStandardMaterial({
              color: st.unlocked ? (isNight ? 0x8cbab2 : 0x2a5c55) : 0xf59e0b,
              emissive: st.unlocked ? 0x1e423d : 0x6b3a05,
              roughness: 0.35,
            }),
          );
          pylon.position.set(wz.x, y + 0.32, wz.z);
          trailsGroup.add(pylon);
        }
      }
    }

    // Rebuild pins, clusters, and user GPS marker only when their data/selection/theme changes
    const pinsClustersSig = JSON.stringify([
      sceneState.styleMode,
      layers.terrain3d,
      sceneState.dataMode ?? null,
      sceneState.selectedPinId ?? null,
      sceneState.provinceClusters ?? null,
      sceneState.cellClusters ?? null,
      sceneState.visiblePins ?? null,
      sceneState.userFix ?? null,
    ]);
    if (pinsClustersSig === lastPinsClustersSig) {
      return;
    }
    lastPinsClustersSig = pinsClustersSig;

    disposeThreeHierarchy(pinsGroup);
    disposeThreeHierarchy(clustersGroup);
    disposeThreeHierarchy(userGroup);
    pinsGroup.clear();
    clustersGroup.clear();
    userGroup.clear();
    interactiveMeshes.length = 0;
    userPulseRing = null;

    if (sceneState.dataMode === "province" && sceneState.provinceClusters) {
      for (const cl of sceneState.provinceClusters) {
        const wz = lngLatToWorldXZ(cl.lng, cl.lat, atlas);
        const y = Math.max(0.35, sampleTerrainWorldY(wz.x, wz.z) + 0.35);
        const orb = new Mesh(
          new CylinderGeometry(0.46, 0.38, 0.55, 8),
          new MeshStandardMaterial({
            color: isNight ? 0xf59e0b : 0x9a4f12,
            emissive: isNight ? 0x5c3004 : 0x291102,
            roughness: 0.38,
          }),
        );
        orb.position.set(wz.x, y + 0.28, wz.z);
        orb.userData = { tapKind: "provinceCluster", cluster: cl };
        const badgeTex = createCountBadgeTexture(
          String(cl.story_count),
          isNight ? "#F59E0B" : "#9A4F12",
          isNight ? "#121417" : "#FFFFFF",
        );
        const sprite = new Sprite(new SpriteMaterial({ map: badgeTex, depthTest: false }));
        sprite.position.set(wz.x, y + 1.05, wz.z);
        sprite.scale.set(1.35, 1.35, 1);
        sprite.userData = { tapKind: "provinceCluster", cluster: cl };
        clustersGroup.add(orb, sprite);
        interactiveMeshes.push(orb, sprite);
      }
    } else if (sceneState.dataMode === "cell" && sceneState.cellClusters) {
      for (const cl of sceneState.cellClusters) {
        const wz = lngLatToWorldXZ(cl.lng, cl.lat, atlas);
        const y = Math.max(0.35, sampleTerrainWorldY(wz.x, wz.z) + 0.35);
        const orb = new Mesh(
          new CylinderGeometry(0.34, 0.28, 0.42, 6),
          new MeshStandardMaterial({
            color: isNight ? 0x1c2026 : 0xfffdf9,
            roughness: 0.42,
          }),
        );
        orb.position.set(wz.x, y + 0.21, wz.z);
        orb.userData = { tapKind: "cellCluster", cluster: cl };
        const badgeTex = createCountBadgeTexture(
          String(cl.story_count),
          isNight ? "#1C2026" : "#FFFDF9",
          isNight ? "#F59E0B" : "#9A4F12",
        );
        const sprite = new Sprite(new SpriteMaterial({ map: badgeTex, depthTest: false }));
        sprite.position.set(wz.x, y + 0.86, wz.z);
        sprite.scale.set(0.95, 0.95, 1);
        sprite.userData = { tapKind: "cellCluster", cluster: cl };
        clustersGroup.add(orb, sprite);
        interactiveMeshes.push(orb, sprite);
      }
    } else if (sceneState.dataMode === "pins" && sceneState.visiblePins) {
      for (const pin of sceneState.visiblePins.slice(0, 48)) {
        const wz = lngLatToWorldXZ(pin.lng, pin.lat, atlas);
        const y = Math.max(0.28, sampleTerrainWorldY(wz.x, wz.z) + 0.25);
        const isSelected = sceneState.selectedPinId === pin.id;
        const isUnlocked = pin.unlock_state !== "LOCKED";

        const colorHex = isUnlocked
          ? isNight
            ? 0x8cbab2
            : 0x2a5c55
          : pin.category === "CULTURE_HISTORY"
            ? isNight
              ? 0xf59e0b
              : 0x9a4f12
            : pin.category === "STREET_LIFE"
              ? isNight
                ? 0x8cbab2
                : 0x2a5c55
              : isNight
                ? 0xef4444
                : 0x991b1b;

        const beaconScale = isSelected ? 1.32 : 1.0;
        const stem = new Mesh(
          new CylinderGeometry(0.03, 0.03, 0.45, 6),
          new MeshStandardMaterial({ color: 0xc99b56, metalness: 0.6 }),
        );
        stem.position.set(wz.x, y + 0.22, wz.z);

        const lantern = new Mesh(
          new CylinderGeometry(0.22 * beaconScale, 0.16 * beaconScale, 0.44 * beaconScale, 6),
          new MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: isSelected ? 0.65 : 0.35,
            roughness: 0.3,
          }),
        );
        lantern.position.set(wz.x, y + 0.56 * beaconScale, wz.z);
        lantern.userData = { tapKind: "pin", pinId: pin.id };

        const cap = new Mesh(
          new ConeGeometry(0.26 * beaconScale, 0.16 * beaconScale, 6),
          new MeshStandardMaterial({ color: 0xc99b56, metalness: 0.5 }),
        );
        cap.position.set(wz.x, y + 0.84 * beaconScale, wz.z);
        cap.userData = { tapKind: "pin", pinId: pin.id };

        if (isSelected || pin.location_type === "FUZZY_ZONE") {
          const degScale = (pin.unlock_radius_m / 111320) * (WORLD_SPAN / (atlas.bounds.maxLat - atlas.bounds.minLat));
          const radWorld = Math.max(0.45, Math.min(3.5, degScale * 1.1));
          const ringGeom = new RingGeometry(radWorld * 0.92, radWorld, 32);
          ringGeom.rotateX(-Math.PI / 2);
          const circleMesh = new Mesh(
            ringGeom,
            new MeshBasicMaterial({
              color: colorHex,
              side: DoubleSide,
              transparent: true,
              opacity: isSelected ? 0.72 : 0.4,
            }),
          );
          circleMesh.position.set(wz.x, y + 0.04, wz.z);
          pinsGroup.add(circleMesh);
        }

        pinsGroup.add(stem, lantern, cap);
        interactiveMeshes.push(lantern, cap);
      }
    }

    if (sceneState.userFix) {
      const wz = lngLatToWorldXZ(sceneState.userFix.lng, sceneState.userFix.lat, atlas);
      const y = Math.max(0.3, sampleTerrainWorldY(wz.x, wz.z) + 0.28);
      const gpsColor = isNight ? 0x8cbab2 : 0x2a5c55;
      const core = new Mesh(
        new SphereGeometry(0.22, 14, 14),
        new MeshStandardMaterial({ color: gpsColor, emissive: gpsColor, emissiveIntensity: 0.5 }),
      );
      core.position.set(wz.x, y + 0.16, wz.z);

      const pulseGeom = new RingGeometry(0.34, 0.48, 28);
      pulseGeom.rotateX(-Math.PI / 2);
      userPulseRing = new Mesh(
        pulseGeom,
        new MeshBasicMaterial({
          color: gpsColor,
          side: DoubleSide,
          transparent: true,
          opacity: 0.6,
        }),
      );
      userPulseRing.position.set(wz.x, y + 0.06, wz.z);
      userGroup.add(core, userPulseRing);
    }

    for (const pe of provinceEntries) {
      interactiveMeshes.push(...pe.group.children);
    }
    interactiveMeshes.push(...islandsGroup.children);
  }

  function updateCameraTransform() {
    if (!atlas) return;
    const targetXZ = lngLatToWorldXZ(camCenterLng, camCenterLat, atlas);
    const targetY = Math.max(0.15, sampleTerrainWorldY(targetXZ.x, targetXZ.z) * 0.45);
    const target = new Vector3(targetXZ.x, targetY, targetXZ.z);

    const dist = MathUtils.clamp(92 / Math.pow(2, (camZoom - 5.2) * 0.62), 2.2, 108);
    const effectivePitch =
      sceneState.reduceMotion || sceneState.pitchMode === "flat"
        ? 0.05
        : MathUtils.clamp(camPitchDeg, 0.05, 58);
    const pitchRad = MathUtils.degToRad(effectivePitch);
    const bearingRad = MathUtils.degToRad(camBearingDeg);

    const horiz = dist * Math.sin(pitchRad);
    const vert = dist * Math.cos(pitchRad);
    const camX = target.x + horiz * Math.sin(bearingRad);
    const camZ = target.z + horiz * Math.cos(bearingRad);
    const camY = target.y + vert;

    camera.position.set(camX, camY, camZ);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  function computeSovereigntyScreen() {
    if (!atlas) return undefined;
    const w = renderer.domElement.clientWidth || width;
    const h = renderer.domElement.clientHeight || height;
    const out: Record<string, { x: number; y: number; inView: boolean }> = {};
    for (const anchor of atlas.sovereigntyAnchors) {
      const wz = lngLatToWorldXZ(anchor.lng, anchor.lat, atlas);
      const vec = new Vector3(wz.x, 0.35, wz.z).project(camera);
      const sx = (vec.x * 0.5 + 0.5) * w;
      const sy = (-vec.y * 0.5 + 0.5) * h;
      const inView = vec.z < 1 && sx >= 16 && sx <= w - 16 && sy >= 40 && sy <= h - 40;
      out[anchor.id] = { x: sx, y: sy, inView };
    }
    return out;
  }

  function emitCameraChanged(force: boolean) {
    const now = Date.now();
    if (!force && now - lastCameraEmitMs < 120) return;
    lastCameraEmitMs = now;
    emitEvent("CAMERA_CHANGED", {
      center: [camCenterLng, camCenterLat],
      zoom: camZoom,
      bearingDeg: camBearingDeg,
      pitchDeg: camPitchDeg,
      isGestureEnd: force,
      sovereigntyScreen: computeSovereigntyScreen(),
    });
  }

  // Touch interaction (1-finger pan + tap, 2-finger pinch/rotate/tilt)
  const dom = renderer.domElement;
  let activePointers: Array<{ id: number; x: number; y: number }> = [];
  let gestureStartDist = 0;
  let gestureStartAngle = 0;
  let gestureStartMidY = 0;
  let gestureStartZoom = camZoom;
  let gestureStartBearing = camBearingDeg;
  let gestureStartPitch = camPitchDeg;
  let panLastX = 0;
  let panLastY = 0;
  let tapStartX = 0;
  let tapStartY = 0;
  let tapMoved = false;
  const raycaster = new Raycaster();

  const onPointerDown = (e: PointerEvent) => {
    activePointers.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
    if (activePointers.length === 1) {
      panLastX = e.clientX;
      panLastY = e.clientY;
      tapStartX = e.clientX;
      tapStartY = e.clientY;
      tapMoved = false;
    } else if (activePointers.length === 2) {
      const p1 = activePointers[0];
      const p2 = activePointers[1];
      if (p1 && p2) {
        gestureStartDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        gestureStartAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        gestureStartMidY = (p1.y + p2.y) * 0.5;
        gestureStartZoom = camZoom;
        gestureStartBearing = camBearingDeg;
        gestureStartPitch = camPitchDeg;
        tapMoved = true;
      }
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const idx = activePointers.findIndex((p) => p.id === e.pointerId);
    if (idx >= 0) {
      activePointers[idx] = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    if (!atlas) return;

    if (activePointers.length === 1) {
      const dx = e.clientX - panLastX;
      const dy = e.clientY - panLastY;
      panLastX = e.clientX;
      panLastY = e.clientY;
      if (Math.hypot(e.clientX - tapStartX, e.clientY - tapStartY) > 6) {
        tapMoved = true;
      }
      const dist = MathUtils.clamp(92 / Math.pow(2, (camZoom - 5.2) * 0.62), 2.2, 108);
      const scaleFactor = (dist * 0.00185);
      const rad = MathUtils.degToRad(camBearingDeg);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const worldDx = (-dx * cos - dy * sin) * scaleFactor;
      const worldDz = (dx * sin - dy * cos) * scaleFactor;

      const curXZ = lngLatToWorldXZ(camCenterLng, camCenterLat, atlas);
      const nextGeo = worldXZToLngLat(curXZ.x + worldDx, curXZ.z + worldDz, atlas);
      camCenterLng = MathUtils.clamp(nextGeo.lng, atlas.bounds.minLng, atlas.bounds.maxLng);
      camCenterLat = MathUtils.clamp(nextGeo.lat, atlas.bounds.minLat, atlas.bounds.maxLat);
      updateCameraTransform();
      emitCameraChanged(false);
    } else if (activePointers.length >= 2) {
      const p1 = activePointers[0];
      const p2 = activePointers[1];
      if (!p1 || !p2) return;
      const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const midY = (p1.y + p2.y) * 0.5;

      camZoom = MathUtils.clamp(gestureStartZoom + Math.log2(dist / gestureStartDist) * 1.4, 4.6, 16);
      const deltaAngleDeg = MathUtils.radToDeg(angle - gestureStartAngle);
      let nextBearing = gestureStartBearing - deltaAngleDeg;
      while (nextBearing > 180) nextBearing -= 360;
      while (nextBearing < -180) nextBearing += 360;
      camBearingDeg = nextBearing;
      if (!sceneState.reduceMotion && sceneState.pitchMode === "3d") {
        camPitchDeg = MathUtils.clamp(gestureStartPitch - (midY - gestureStartMidY) * 0.18, 8, 58);
      }
      updateCameraTransform();
      emitCameraChanged(false);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const wasSingleTap = activePointers.length === 1 && !tapMoved;
    activePointers = activePointers.filter((p) => p.id !== e.pointerId);

    if (wasSingleTap && atlas) {
      const rect = dom.getBoundingClientRect();
      const ndc = new Vector2(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      const hit = hits[0];
      if (hit) {
        const meta = hit.object.userData;
        if (meta.tapKind === "pin") {
          emitEvent("PIN_TAP", { pinId: meta.pinId });
        } else if (meta.tapKind === "provinceCluster") {
          emitEvent("CLUSTER_TAP", { kind: "province", cluster: meta.cluster });
        } else if (meta.tapKind === "cellCluster") {
          emitEvent("CLUSTER_TAP", { kind: "cell", cluster: meta.cluster });
        } else if (meta.tapKind === "island") {
          emitEvent("ISLAND_TAP", { anchorId: meta.anchorId, provinceCode: meta.provinceCode });
        } else if (meta.tapKind === "province") {
          emitEvent("PROVINCE_TAP", { provinceCode: meta.provinceCode, provinceName: meta.provinceName });
        }
      }
    } else if (activePointers.length === 0) {
      emitCameraChanged(true);
    }
  };

  dom.addEventListener("pointerdown", onPointerDown);
  dom.addEventListener("pointermove", onPointerMove);
  dom.addEventListener("pointerup", onPointerUp);
  dom.addEventListener("pointercancel", onPointerUp);

  let clockTime = 0;
  function renderLoop() {
    if (disposed || paused) return;
    rafId = window.requestAnimationFrame(renderLoop);
    if (!sceneState.reduceMotion) {
      clockTime += 0.016;
      if (userPulseRing) {
        const s = 1 + (Math.sin(clockTime * 3) * 0.5 + 0.5) * 0.55;
        userPulseRing.scale.set(s, s, 1);
      }
      if (fireflyPoints) {
        fireflyPoints.position.y = Math.sin(clockTime * 1.8) * 0.14;
      }
      for (const ring of lighthouseRings) {
        const s = 0.9 + (Math.sin(clockTime * 2.4) * 0.5 + 0.5) * 0.4;
        ring.scale.set(s, s, 1);
      }
    }
    renderer.render(scene, camera);
  }

  rafId = window.requestAnimationFrame(renderLoop);

  return {
    setAtlas(nextAtlas) {
      atlas = nextAtlas;
      rebuildAtlasGeometry();
      rebuildDynamicOverlays();
      updateCameraTransform();
      emitCameraChanged(true);
      renderer.render(scene, camera);
    },
    setState(nextState) {
      sceneState = nextState;
      rebuildDynamicOverlays();

      let cameraUpdated = false;
      if (activePointers.length === 0) {
        const nextLng = nextState.camera.center[0];
        const nextLat = nextState.camera.center[1];
        const nextZoom = nextState.camera.zoom;
        const centerOrZoomChanged =
          nextLng !== lastExternalCenterLng ||
          nextLat !== lastExternalCenterLat ||
          nextZoom !== lastExternalZoom;

        if (centerOrZoomChanged) {
          camCenterLng = nextLng;
          camCenterLat = nextLat;
          camZoom = nextZoom;
          lastExternalCenterLng = nextLng;
          lastExternalCenterLat = nextLat;
          lastExternalZoom = nextZoom;
          cameraUpdated = true;
        }

        if (
          typeof nextState.camera.bearingDeg === "number" &&
          (Number.isNaN(lastExternalBearingDeg) ||
            Math.abs(nextState.camera.bearingDeg - lastExternalBearingDeg) > 0.01)
        ) {
          camBearingDeg = nextState.camera.bearingDeg;
          lastExternalBearingDeg = nextState.camera.bearingDeg;
          cameraUpdated = true;
        }

        const pitchModeChanged =
          lastPitchMode !== nextState.pitchMode || lastReduceMotion !== nextState.reduceMotion;
        if (pitchModeChanged) {
          lastPitchMode = nextState.pitchMode;
          lastReduceMotion = nextState.reduceMotion;
          camPitchDeg =
            nextState.pitchMode === "flat" || nextState.reduceMotion
              ? 0
              : (nextState.camera.pitchDeg ?? 42);
          cameraUpdated = true;
        }
      }

      if (cameraUpdated) {
        updateCameraTransform();
        emitCameraChanged(false);
      }
      renderer.render(scene, camera);
    },
    setPaused(nextPaused) {
      if (paused === nextPaused) return;
      paused = nextPaused;
      if (!paused && !disposed) {
        rafId = window.requestAnimationFrame(renderLoop);
      } else if (paused && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    resize(nextW, nextH) {
      const w = Math.max(1, nextW);
      const h = Math.max(1, nextH);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateCameraTransform();
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("pointercancel", onPointerUp);
      disposeThreeHierarchy(scene);
      scene.clear();
      renderer.dispose();
      dom.remove();
    },
  };
}
