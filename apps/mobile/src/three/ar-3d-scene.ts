import type { ArtifactMeshKind } from "@nghe-ke/shared";
import {
  AmbientLight,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { buildArtifactMesh, type ObjectSceneController } from "./objects-3d-scene";
import { disposeThreeHierarchy } from "./three-bridge";

export interface ArBeaconItem {
  readonly storyId: string;
  readonly title: string;
  readonly category: "CULTURE_HISTORY" | "STREET_LIFE" | "LEGEND_MYSTERY";
  readonly bearingDeg: number;
  readonly distanceM: number;
  readonly distanceLabel: string;
  readonly unlocked: boolean;
}

function createBeaconLabelTexture(title: string, distLabel: string, accentHex: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 320, 112);
    ctx.fillStyle = "rgba(18, 20, 23, 0.88)";
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 8, 304, 96, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.font = "600 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(distLabel, 160, 40);

    ctx.fillStyle = "#EAE6DF";
    ctx.font = "600 20px sans-serif";
    const clipped = title.length > 26 ? `${title.slice(0, 24)}…` : title;
    ctx.fillText(clipped, 160, 76);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function mountAr3DScene(params: {
  readonly container: HTMLElement;
  readonly emitEvent: (type: string, data?: unknown) => void;
}): ObjectSceneController {
  const { container, emitEvent } = params;
  const w = Math.max(1, container.clientWidth || 390);
  const h = Math.max(1, container.clientHeight || 640);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(58, w / h, 0.1, 120);
  camera.position.set(0, 0, 0);

  scene.add(new HemisphereLight(0xfef3c7, 0x161a22, 1.0));
  scene.add(new AmbientLight(0xffffff, 0.45));
  const key = new DirectionalLight(0xfde68a, 1.35);
  key.position.set(2, 4, 3);
  scene.add(key);
  const lamp = new PointLight(0xf59e0b, 1.8, 12);
  lamp.position.set(0, 1.5, -2.5);
  scene.add(lamp);

  const radarGroup = new Group();
  const artifactRoot = new Group();
  artifactRoot.position.set(0, -0.45, -3.4);
  scene.add(radarGroup, artifactRoot);

  // Vòng chân trời la bàn nhẹ
  const horizonRing = new Mesh(
    new RingGeometry(6.8, 6.95, 64),
    new MeshBasicMaterial({
      color: 0x8cbab2,
      side: DoubleSide,
      transparent: true,
      opacity: 0.32,
    }),
  );
  horizonRing.rotation.x = -Math.PI / 2;
  horizonRing.position.y = -1.2;
  radarGroup.add(horizonRing);

  let mode: "radar" | "artifact" = "radar";
  let artifactKind: ArtifactMeshKind = "den-long-hoi-an";
  let currentNight = true;
  let reduceMotion = false;
  let headingDeg = 0;
  let pitchDeg = 0;
  let touchYawOffset = 0;
  let touchPitchOffset = 0;
  let objectRotY = 0;
  let objectScale = 1;
  let beacons: readonly ArBeaconItem[] = [];
  let lastBeaconsSig = "";
  const beaconMeshes: Mesh[] = [];
  let placedArtifact: Group | null = null;
  let paused = false;
  let disposed = false;
  let rafId = 0;

  function computeBeaconsSig(items: readonly ArBeaconItem[]): string {
    if (items.length === 0) return "";
    return items
      .slice(0, 16)
      .map(
        (b) =>
          `${b.storyId}:${b.title}:${b.category}:${Math.round(b.bearingDeg * 10)}:${Math.round(b.distanceM)}:${b.unlocked ? 1 : 0}`,
      )
      .join("|");
  }

  function rebuildBeacons() {
    while (radarGroup.children.length > 1) {
      const child = radarGroup.children[radarGroup.children.length - 1];
      if (child) {
        disposeThreeHierarchy(child);
        radarGroup.remove(child);
      }
    }
    beaconMeshes.length = 0;

    for (const b of beacons.slice(0, 16)) {
      const rad = MathUtils.degToRad(b.bearingDeg);
      const radius = MathUtils.clamp(5.2 + Math.log10(Math.max(10, b.distanceM)) * 1.4, 5.5, 11.5);
      const bx = Math.sin(rad) * radius;
      const bz = -Math.cos(rad) * radius;
      const accentHex = b.unlocked
        ? "#8CBAB2"
        : b.category === "CULTURE_HISTORY"
          ? "#F59E0B"
          : b.category === "STREET_LIFE"
            ? "#8CBAB2"
            : "#EF4444";
      const colorNum = Number.parseInt(accentHex.slice(1), 16);

      const g = new Group();
      g.position.set(bx, 0, bz);

      const lantern = new Mesh(
        new CylinderGeometry(0.38, 0.28, 0.72, 6),
        new MeshStandardMaterial({
          color: colorNum,
          emissive: colorNum,
          emissiveIntensity: 0.48,
          roughness: 0.3,
        }),
      );
      lantern.userData = { storyId: b.storyId };

      const cap = new Mesh(
        new ConeGeometry(0.44, 0.24, 6),
        new MeshStandardMaterial({ color: 0xc99b56, metalness: 0.65 }),
      );
      cap.position.y = 0.48;
      cap.userData = { storyId: b.storyId };

      const labelTex = createBeaconLabelTexture(b.title, b.distanceLabel, accentHex);
      const sprite = new Sprite(new SpriteMaterial({ map: labelTex, depthTest: false }));
      sprite.position.y = 1.05;
      sprite.scale.set(2.3, 0.82, 1);

      g.add(lantern, cap, sprite);
      radarGroup.add(g);
      beaconMeshes.push(lantern, cap);
    }
  }

  function rebuildArtifact() {
    disposeThreeHierarchy(artifactRoot);
    artifactRoot.clear();
    const ring = new Mesh(
      new RingGeometry(1.15, 1.32, 36),
      new MeshBasicMaterial({
        color: 0xc99b56,
        side: DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.05;
    placedArtifact = buildArtifactMesh(artifactKind, currentNight);
    artifactRoot.add(ring, placedArtifact);
  }
  rebuildArtifact();

  const dom = renderer.domElement;
  const raycaster = new Raycaster();
  let ptrs: Array<{ id: number; x: number; y: number }> = [];
  let lastX = 0;
  let lastY = 0;
  let pinchDist = 0;
  let tapMoved = false;

  const onDown = (e: PointerEvent) => {
    ptrs.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
    if (ptrs.length === 1) {
      lastX = e.clientX;
      lastY = e.clientY;
      tapMoved = false;
    } else if (ptrs.length === 2 && ptrs[0] && ptrs[1]) {
      pinchDist = Math.max(10, Math.hypot(ptrs[1].x - ptrs[0].x, ptrs[1].y - ptrs[0].y));
      tapMoved = true;
    }
  };
  const onMove = (e: PointerEvent) => {
    const idx = ptrs.findIndex((p) => p.id === e.pointerId);
    if (idx >= 0) ptrs[idx] = { id: e.pointerId, x: e.clientX, y: e.clientY };

    if (ptrs.length === 2 && ptrs[0] && ptrs[1] && mode === "artifact") {
      const d = Math.max(10, Math.hypot(ptrs[1].x - ptrs[0].x, ptrs[1].y - ptrs[0].y));
      objectScale = MathUtils.clamp(objectScale * (d / pinchDist), 0.55, 2.1);
      pinchDist = d;
      return;
    }
    if (ptrs.length === 1) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (Math.hypot(dx, dy) > 2) tapMoved = true;
      if (mode === "radar") {
        touchYawOffset -= dx * 0.28;
        touchPitchOffset = MathUtils.clamp(touchPitchOffset - dy * 0.16, -32, 32);
      } else {
        objectRotY += dx * 0.015;
      }
    }
  };
  const onUp = (e: PointerEvent) => {
    const wasTap = ptrs.length === 1 && !tapMoved;
    ptrs = ptrs.filter((p) => p.id !== e.pointerId);
    if (wasTap && mode === "radar") {
      const rect = dom.getBoundingClientRect();
      const ndc = new Vector2(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(beaconMeshes, false);
      const hit = hits[0];
      if (hit && typeof hit.object.userData.storyId === "string") {
        emitEvent("AR_BEACON_TAP", { storyId: hit.object.userData.storyId });
      }
    }
  };

  dom.addEventListener("pointerdown", onDown);
  dom.addEventListener("pointermove", onMove);
  dom.addEventListener("pointerup", onUp);
  dom.addEventListener("pointercancel", onUp);

  let clock = 0;
  function tick() {
    if (disposed || paused) return;
    rafId = window.requestAnimationFrame(tick);
    if (!reduceMotion) {
      clock += 0.016;
    }

    if (mode === "radar") {
      radarGroup.visible = true;
      artifactRoot.visible = false;
      camera.position.set(0, 0, 0);
      const yawRad = -MathUtils.degToRad(headingDeg + touchYawOffset);
      const pitchRad = MathUtils.degToRad(MathUtils.clamp(pitchDeg + touchPitchOffset, -45, 45));
      camera.quaternion.setFromEuler(new Euler(pitchRad, yawRad, 0, "YXZ"));
      for (let i = 0; i < radarGroup.children.length; i += 1) {
        if (i > 0) {
          const g = radarGroup.children[i];
          if (g) g.position.y = Math.sin(clock * 2 + i) * 0.12;
        }
      }
    } else {
      radarGroup.visible = false;
      artifactRoot.visible = true;
      camera.position.set(0, 0.35, 0);
      camera.quaternion.setFromEuler(
        new Euler(
          MathUtils.degToRad(MathUtils.clamp(pitchDeg * 0.25, -12, 12)),
          -MathUtils.degToRad((headingDeg % 360) * 0.15),
          0,
          "YXZ",
        ),
      );
      if (placedArtifact) {
        if (!reduceMotion && ptrs.length === 0) {
          objectRotY += 0.008;
        }
        placedArtifact.rotation.y = objectRotY;
      }
      artifactRoot.scale.setScalar(objectScale);
    }

    renderer.render(scene, camera);
  }
  rafId = window.requestAnimationFrame(tick);

  return {
    setState(payload) {
      reduceMotion = Boolean(payload.reduceMotion);
      mode = payload.mode === "artifact" ? "artifact" : "radar";
      headingDeg = typeof payload.headingDeg === "number" ? payload.headingDeg : 0;
      pitchDeg = typeof payload.pitchDeg === "number" ? payload.pitchDeg : 0;
      const nextNight = payload.styleMode !== "day";
      const nextKind = (payload.artifactId as ArtifactMeshKind) ?? artifactKind;
      if (nextKind !== artifactKind || nextNight !== currentNight) {
        artifactKind = nextKind;
        currentNight = nextNight;
        rebuildArtifact();
      }
      if (Array.isArray(payload.beacons)) {
        const nextBeacons = payload.beacons as ArBeaconItem[];
        const nextSig = computeBeaconsSig(nextBeacons);
        if (nextSig !== lastBeaconsSig) {
          lastBeaconsSig = nextSig;
          beacons = nextBeacons;
          rebuildBeacons();
        }
      }
      renderer.render(scene, camera);
    },
    setPaused(next) {
      if (paused === next) return;
      paused = next;
      if (!paused && !disposed) {
        rafId = window.requestAnimationFrame(tick);
      } else if (paused && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    resize(nw, nh) {
      const rw = Math.max(1, nw);
      const rh = Math.max(1, nh);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerup", onUp);
      dom.removeEventListener("pointercancel", onUp);
      disposeThreeHierarchy(scene);
      scene.clear();
      renderer.dispose();
      dom.remove();
    },
  };
}
