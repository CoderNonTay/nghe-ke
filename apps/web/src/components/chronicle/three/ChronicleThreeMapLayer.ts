import type { FeedStory, MapLayerVisibility } from "@nghe-ke/shared";
import * as THREE from "three";
import type { DemoTheme, LanternTrail } from "../types";
import { disposeThreeHierarchy } from "./ThreeCanvasHost";

export interface MercatorCoordinateLike {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  meterInMercatorCoordinateUnits(): number;
}

export interface MercatorCoordinateStaticLike {
  fromLngLat(lngLat: [number, number], altitude?: number): MercatorCoordinateLike;
}

export interface MapLibreCustomLayerMap {
  getCanvas(): HTMLCanvasElement;
  getZoom(): number;
  triggerRepaint(): void;
}

export interface ChronicleThreeMapLayerState {
  readonly theme: DemoTheme;
  readonly stories: readonly FeedStory[];
  readonly activeTrail: LanternTrail | null;
  readonly selectedStoryId: string | null;
  readonly hoveredStoryId: string | null;
  readonly mapLayers: MapLayerVisibility;
  readonly reducedMotion: boolean;
}

interface LandmarkSpec {
  readonly id: string;
  readonly name: string;
  readonly lng: number;
  readonly lat: number;
  readonly kind: "tower" | "gate" | "bridge" | "station" | "harbor" | "lighthouse";
  readonly sovereignty?: boolean;
}

export const CHRONICLE_THREE_LANDMARKS: readonly LandmarkSpec[] = [
  { id: "thap-rua", name: "Tháp Rùa", lng: 105.8525, lat: 21.0288, kind: "tower" },
  { id: "ngo-mon", name: "Ngọ Môn Huế", lng: 107.5789, lat: 16.4673, kind: "gate" },
  { id: "cau-rong", name: "Cầu Rồng Đà Nẵng", lng: 108.2275, lat: 16.0611, kind: "bridge" },
  { id: "chua-cau", name: "Chùa Cầu Hội An", lng: 108.3261, lat: 15.8771, kind: "bridge" },
  { id: "ga-da-lat", name: "Ga Đà Lạt", lng: 108.455, lat: 11.9422, kind: "station" },
  { id: "ben-nha-rong", name: "Bến Nhà Rồng", lng: 106.7068, lat: 10.7681, kind: "harbor" },
  { id: "ninh-kieu", name: "Chợ Nổi Ninh Kiều", lng: 105.7885, lat: 10.0365, kind: "harbor" },
  {
    id: "hai-dang-hoang-sa",
    name: "Hải đăng Hoàng Sa",
    lng: 111.6167,
    lat: 16.5333,
    kind: "lighthouse",
    sovereignty: true,
  },
  {
    id: "hai-dang-truong-sa",
    name: "Hải đăng Trường Sa",
    lng: 114.25,
    lat: 9.65,
    kind: "lighthouse",
    sovereignty: true,
  },
];

export const CHRONICLE_THREE_CUSTOM_LAYER_ID = "chr-three-3d-layer";

function buildLandmarkGroup(spec: LandmarkSpec): {
  group: THREE.Group;
  beaconRing?: THREE.Mesh;
} {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a359,
    metalness: 0.72,
    roughness: 0.28,
  });
  const sonTaMat = new THREE.MeshStandardMaterial({
    color: 0xa83429,
    metalness: 0.24,
    roughness: 0.36,
  });
  const chamMat = new THREE.MeshStandardMaterial({
    color: 0x4b7f78,
    metalness: 0.25,
    roughness: 0.4,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xc98a3a,
    emissive: 0xc98a3a,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 8, 16), chamMat);
  plinth.position.y = 4;
  group.add(plinth);

  let beaconRing: THREE.Mesh | undefined;

  if (spec.kind === "lighthouse") {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(12, 20, 74, 16), goldMat);
    tower.position.y = 44;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 16.5, 16, 16), sonTaMat);
    band.position.y = 54;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 16, 12), glowMat);
    lantern.position.y = 88;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(15, 14, 12), sonTaMat);
    cap.position.y = 102;
    beaconRing = new THREE.Mesh(new THREE.TorusGeometry(42, 3.2, 8, 32), glowMat);
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.y = 88;
    group.add(tower, band, lantern, cap, beaconRing);
  } else if (spec.kind === "tower") {
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(34, 24, 34), sonTaMat);
    t1.position.y = 20;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(24, 20, 24), goldMat);
    t2.position.y = 42;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(28, 18, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 60;
    group.add(t1, t2, roof);
  } else if (spec.kind === "gate") {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(64, 22, 20), sonTaMat);
    wall.position.y = 19;
    const pav = new THREE.Mesh(new THREE.BoxGeometry(36, 16, 16), goldMat);
    pav.position.y = 38;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(30, 14, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 52;
    group.add(wall, pav, roof);
  } else if (spec.kind === "bridge") {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(32, 5, 10, 24, Math.PI),
      spec.id === "cau-rong" ? goldMat : sonTaMat,
    );
    arch.position.y = 10;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(72, 6, 16), chamMat);
    deck.position.y = 22;
    group.add(arch, deck);
  } else if (spec.kind === "station") {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(52, 20, 26), goldMat);
    hall.position.y = 18;
    for (const dx of [-14, 0, 14]) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(12, 22, 4), sonTaMat);
      peak.rotation.y = Math.PI / 4;
      peak.position.set(dx, 38, 0);
      group.add(peak);
    }
    group.add(hall);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(48, 22, 28), sonTaMat);
    body.position.y = 19;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(32, 14, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 37;
    group.add(body, roof);
  }

  return { group, beaconRing };
}

export class ChronicleThreeMapLayer {
  readonly id = CHRONICLE_THREE_CUSTOM_LAYER_ID;
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private readonly mercatorFactory: MercatorCoordinateStaticLike;
  private state: ChronicleThreeMapLayerState;
  private map: MapLibreCustomLayerMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.Camera | null = null;
  private failed = false;

  private landmarksGroup: THREE.Group | null = null;
  private landmarkRecords: Array<{
    spec: LandmarkSpec;
    merc: MercatorCoordinateLike;
    scaleUnit: number;
    group: THREE.Group;
    beaconRing?: THREE.Mesh;
  }> = [];

  private trailGroup: THREE.Group | null = null;
  private trailKey = "";

  private beaconsGroup: THREE.Group | null = null;
  private beaconsKey = "";

  private hemiLight: THREE.HemisphereLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;

  constructor(
    mercatorFactory: MercatorCoordinateStaticLike,
    initialState: ChronicleThreeMapLayerState,
  ) {
    this.mercatorFactory = mercatorFactory;
    this.state = initialState;
  }

  updateState(nextState: ChronicleThreeMapLayerState): void {
    const prev = this.state;
    this.state = nextState;
    if (this.failed || !this.scene) return;

    if (prev.theme !== nextState.theme) {
      this.syncLights();
    }
    if (
      prev.activeTrail !== nextState.activeTrail ||
      prev.mapLayers.lanternTrails !== nextState.mapLayers.lanternTrails ||
      prev.theme !== nextState.theme
    ) {
      this.rebuildTrailGeometry();
    }
    if (
      prev.stories !== nextState.stories ||
      prev.selectedStoryId !== nextState.selectedStoryId ||
      prev.hoveredStoryId !== nextState.hoveredStoryId ||
      prev.mapLayers.fogOfWar !== nextState.mapLayers.fogOfWar ||
      prev.theme !== nextState.theme
    ) {
      this.rebuildStoryBeacons();
    }
    this.map?.triggerRepaint();
  }

  onAdd(map: MapLibreCustomLayerMap, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    this.map = map;
    if (typeof WebGL2RenderingContext === "undefined" || !(gl instanceof WebGL2RenderingContext)) {
      this.failed = true;
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: map.getCanvas(),
        context: gl,
        antialias: false,
      });
      this.renderer.autoClear = false;
      this.scene = new THREE.Scene();
      this.camera = new THREE.Camera();

      this.hemiLight = new THREE.HemisphereLight(0xf6f1e7, 0x1d1815, 1.35);
      this.keyLight = new THREE.DirectionalLight(0xffe0b2, 1.9);
      this.keyLight.position.set(0.4, -0.6, 1.2);
      this.scene.add(this.hemiLight, this.keyLight);
      this.syncLights();

      this.landmarksGroup = new THREE.Group();
      this.trailGroup = new THREE.Group();
      this.beaconsGroup = new THREE.Group();
      this.scene.add(this.landmarksGroup, this.trailGroup, this.beaconsGroup);

      this.buildLandmarks();
      this.rebuildTrailGeometry();
      this.rebuildStoryBeacons();
    } catch {
      this.failed = true;
      this.cleanupThree();
    }
  }

  private syncLights(): void {
    if (!this.hemiLight || !this.keyLight) return;
    if (this.state.theme === "night") {
      this.hemiLight.color.setHex(0xefe7da);
      this.hemiLight.groundColor.setHex(0x14110f);
      this.hemiLight.intensity = 1.35;
      this.keyLight.intensity = 1.85;
    } else {
      this.hemiLight.color.setHex(0xfff8eb);
      this.hemiLight.groundColor.setHex(0xdfd7c5);
      this.hemiLight.intensity = 1.55;
      this.keyLight.intensity = 1.65;
    }
  }

  private buildLandmarks(): void {
    if (!this.landmarksGroup) return;
    disposeThreeHierarchy(this.landmarksGroup);
    this.landmarksGroup.clear();
    this.landmarkRecords = [];

    for (const spec of CHRONICLE_THREE_LANDMARKS) {
      const merc = this.mercatorFactory.fromLngLat([spec.lng, spec.lat], 0);
      const scaleUnit = merc.meterInMercatorCoordinateUnits();
      const built = buildLandmarkGroup(spec);
      built.group.position.set(merc.x, merc.y, merc.z);
      built.group.rotation.x = Math.PI / 2;
      this.landmarksGroup.add(built.group);
      this.landmarkRecords.push({
        spec,
        merc,
        scaleUnit,
        group: built.group,
        beaconRing: built.beaconRing,
      });
    }
  }

  private rebuildTrailGeometry(): void {
    if (!this.trailGroup) return;
    const trail = this.state.activeTrail;
    const visible = this.state.mapLayers.lanternTrails && Boolean(trail && trail.stops.length >= 2);
    const nextKey = visible && trail
      ? `${trail.id}:${trail.stops.map((s) => `${s.story.id}-${s.unlocked}`).join(",")}:${this.state.theme}`
      : "none";

    if (nextKey === this.trailKey) return;
    this.trailKey = nextKey;

    disposeThreeHierarchy(this.trailGroup);
    this.trailGroup.clear();

    if (!visible || !trail) return;

    const points: THREE.Vector3[] = [];
    for (let i = 0; i < trail.stops.length; i += 1) {
      const stop = trail.stops[i];
      if (!stop || !Number.isFinite(stop.story.lat) || !Number.isFinite(stop.story.lng)) continue;
      const merc = this.mercatorFactory.fromLngLat([stop.story.lng, stop.story.lat], 0);
      const unit = merc.meterInMercatorCoordinateUnits();
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(18 * unit, 24 * unit, 16 * unit, 12),
        new THREE.MeshStandardMaterial({
          color: stop.unlocked ? 0x8cbab2 : 0xc99b56,
          emissive: stop.unlocked ? 0x2a5c55 : 0x9a4f12,
          emissiveIntensity: 0.55,
          roughness: 0.35,
        }),
      );
      pedestal.rotation.x = Math.PI / 2;
      pedestal.position.set(merc.x, merc.y, merc.z + 8 * unit);
      this.trailGroup.add(pedestal);
      points.push(new THREE.Vector3(merc.x, merc.y, merc.z + 18 * unit));
    }

    if (points.length < 2) return;

    // Build arched 3D spline points between stops
    const archedPoints: THREE.Vector3[] = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i];
      const p1 = points[i + 1];
      if (!p0 || !p1) continue;
      archedPoints.push(p0);
      const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5);
      const span = p0.distanceTo(p1);
      mid.z += Math.min(0.004, Math.max(0.00004, span * 0.22));
      archedPoints.push(mid);
    }
    const last = points[points.length - 1];
    if (last) archedPoints.push(last);

    const curve = new THREE.CatmullRomCurve3(archedPoints);
    const avgRadius = Math.max(0.000006, points[0].distanceTo(points[1]) * 0.012);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, avgRadius, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: this.state.theme === "night" ? 0xc98a3a : 0x9e3b28,
      emissive: this.state.theme === "night" ? 0x9e3b28 : 0x7c2d1d,
      emissiveIntensity: 0.65,
      metalness: 0.45,
      roughness: 0.3,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    this.trailGroup.add(tube);
  }

  private rebuildStoryBeacons(): void {
    if (!this.beaconsGroup) return;
    const targetIds = new Set<string>();
    if (this.state.selectedStoryId) targetIds.add(this.state.selectedStoryId);
    if (this.state.hoveredStoryId) targetIds.add(this.state.hoveredStoryId);

    const featured: FeedStory[] = [];
    for (const s of this.state.stories) {
      if (targetIds.has(s.id) || (this.state.mapLayers.fogOfWar && s.viewer.unlock_state !== "LOCKED")) {
        featured.push(s);
      }
      if (featured.length >= 20) break;
    }

    const nextKey = `${this.state.theme}:${this.state.selectedStoryId ?? ""}:${this.state.hoveredStoryId ?? ""}:${featured.map((s) => s.id).join(",")}`;
    if (nextKey === this.beaconsKey) return;
    this.beaconsKey = nextKey;

    disposeThreeHierarchy(this.beaconsGroup);
    this.beaconsGroup.clear();
    if (featured.length === 0) return;

    const lanternGeo = new THREE.OctahedronGeometry(1, 0);
    for (const story of featured) {
      if (!Number.isFinite(story.lat) || !Number.isFinite(story.lng)) continue;
      const merc = this.mercatorFactory.fromLngLat([story.lng, story.lat], 0);
      const unit = merc.meterInMercatorCoordinateUnits();
      const isActive =
        story.id === this.state.selectedStoryId || story.id === this.state.hoveredStoryId;
      const isUnlocked = story.viewer.unlock_state !== "LOCKED";
      const color = isActive ? 0xc98a3a : isUnlocked ? 0x8cbab2 : 0x9e3b28;

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isActive ? 0.95 : 0.45,
        metalness: 0.35,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(lanternGeo, mat);
      const radius = (isActive ? 26 : 16) * unit;
      mesh.scale.set(radius, radius * 1.45, radius);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(merc.x, merc.y, merc.z + (isActive ? 42 : 24) * unit);
      mesh.userData = { isActive, baseZ: merc.z + (isActive ? 42 : 24) * unit, unit };
      this.beaconsGroup.add(mesh);
    }
  }

  render(
    _gl: WebGLRenderingContext | WebGL2RenderingContext,
    matrixOrOptions: ArrayLike<number> | { readonly defaultProjectionData?: { readonly mainMatrix?: ArrayLike<number> } },
  ): void {
    if (this.failed || !this.renderer || !this.scene || !this.camera || !this.map) return;

    try {
      const rawMatrix =
        Array.isArray(matrixOrOptions) || ArrayBuffer.isView(matrixOrOptions)
          ? matrixOrOptions
          : "defaultProjectionData" in matrixOrOptions
            ? matrixOrOptions.defaultProjectionData?.mainMatrix
            : matrixOrOptions;
      if (!rawMatrix) return;

      const zoom = this.map.getZoom();
      const zoomScale = Math.min(90, Math.max(1, 2 ** (11.8 - zoom) * 0.48));
      const nowSec = typeof performance !== "undefined" ? performance.now() * 0.001 : 0;

      for (const rec of this.landmarkRecords) {
        const showLandmark = rec.spec.sovereignty
          ? this.state.mapLayers.sovereigntyLabels
          : this.state.mapLayers.landmarks3d;
        rec.group.visible = showLandmark;
        if (showLandmark) {
          rec.group.scale.setScalar(rec.scaleUnit * zoomScale);
          if (rec.beaconRing && !this.state.reducedMotion) {
            const pulse = 1 + Math.sin(nowSec * 2.4) * 0.16;
            rec.beaconRing.scale.set(pulse, pulse, 1);
          }
        }
      }

      if (this.beaconsGroup && !this.state.reducedMotion) {
        for (const child of this.beaconsGroup.children) {
          if (child.userData?.isActive && typeof child.userData.baseZ === "number") {
            const unit = typeof child.userData.unit === "number" ? child.userData.unit : 0;
            child.position.z = child.userData.baseZ + Math.sin(nowSec * 3.1) * 10 * unit;
            child.rotation.z = nowSec * 1.1;
          }
        }
      }

      this.camera.projectionMatrix.fromArray(rawMatrix as number[]);
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);

      // Conditional repaint ONLY while an active beacon/trail is highlighted and reducedMotion is off
      const hasActiveMotion =
        !this.state.reducedMotion &&
        (this.state.selectedStoryId !== null ||
          this.state.hoveredStoryId !== null ||
          this.state.activeTrail !== null);
      if (hasActiveMotion) {
        this.map.triggerRepaint();
      }
    } catch {
      this.failed = true;
    }
  }

  onRemove(): void {
    this.cleanupThree();
    this.map = null;
  }

  private cleanupThree(): void {
    if (this.scene) {
      disposeThreeHierarchy(this.scene);
      this.scene.clear();
    }
    try {
      this.renderer?.dispose();
    } catch {
      // Ignore
    }
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.landmarksGroup = null;
    this.trailGroup = null;
    this.beaconsGroup = null;
    this.landmarkRecords = [];
  }
}
