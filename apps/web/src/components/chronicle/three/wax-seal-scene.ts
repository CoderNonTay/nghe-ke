import * as THREE from "three";
import type { ThreeSceneContext, ThreeSceneHandle } from "./ThreeCanvasHost";

export interface WaxSealSceneState {
  readonly holding: boolean;
  readonly broken: boolean;
  readonly progress: number;
  readonly reducedMotion: boolean;
}

function createWaxCrestTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const cCanvas = document.createElement("canvas");
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext("2d");

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createRadialGradient(size * 0.4, size * 0.35, 10, size / 2, size / 2, 124);
    grad.addColorStop(0, "#B83B2E");
    grad.addColorStop(0.75, "#8E2218");
    grad.addColorStop(1, "#5C130E");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "rgba(246, 229, 212, 0.72)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(246, 229, 212, 0.9)";
    ctx.lineWidth = 4;
    ctx.strokeRect(76, 76, 104, 104);

    ctx.fillStyle = "#F6E5D4";
    ctx.font = "700 28px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("NGHE", size / 2, 122);
    ctx.fillText("KỂ", size / 2, 154);
  }

  if (bCtx) {
    bCtx.fillStyle = "#505050";
    bCtx.fillRect(0, 0, size, size);
    bCtx.strokeStyle = "#F5F5F5";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
    bCtx.stroke();
    bCtx.strokeRect(76, 76, 104, 104);
    bCtx.fillStyle = "#FFFFFF";
    bCtx.font = "700 28px Georgia, serif";
    bCtx.textAlign = "center";
    bCtx.fillText("NGHE", size / 2, 122);
    bCtx.fillText("KỂ", size / 2, 154);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bCanvas);
  return { map, bump };
}

export function createWaxSealScene(
  ctx: ThreeSceneContext,
  initialState: WaxSealSceneState,
): ThreeSceneHandle<WaxSealSceneState> {
  let state = initialState;
  ctx.camera.position.set(0, 0.12, 3.6);
  ctx.camera.lookAt(0, 0, 0);

  const hemi = new THREE.HemisphereLight(0xffe7c4, 0x160a09, 1.15);
  const key = new THREE.DirectionalLight(0xffdcb0, 2.1);
  key.position.set(2.2, 2.8, 3.8);
  const rim = new THREE.DirectionalLight(0x8cbab2, 1.1);
  rim.position.set(-2.6, -1.2, -2.5);
  const glow = new THREE.PointLight(0xc98a3a, 1.2, 7);
  glow.position.set(0, 0.4, 2.2);
  ctx.scene.add(hemi, key, rim, glow);

  const sealGroup = new THREE.Group();
  ctx.scene.add(sealGroup);

  const { map: crestMap, bump: crestBump } = createWaxCrestTexture();

  const waxMat = new THREE.MeshStandardMaterial({
    color: 0x9e2e24,
    metalness: 0.14,
    roughness: 0.34,
  });
  const crestMat = new THREE.MeshStandardMaterial({
    map: crestMap,
    bumpMap: crestBump,
    bumpScale: 0.04,
    metalness: 0.18,
    roughness: 0.32,
  });

  // Molten wax wavy skirt
  const skirtGeo = new THREE.TorusGeometry(0.92, 0.12, 18, 48);
  const posAttr = skirtGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const angle = Math.atan2(y, x);
    const wave = 1 + 0.065 * Math.sin(angle * 7) + 0.03 * Math.cos(angle * 11);
    posAttr.setXY(i, x * wave, y * wave);
  }
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, waxMat);
  sealGroup.add(skirtMesh);

  // Inner wax cylinder disc
  const discGeo = new THREE.CylinderGeometry(0.84, 0.86, 0.16, 48);
  discGeo.rotateX(Math.PI / 2);
  const discMesh = new THREE.Mesh(discGeo, waxMat);
  sealGroup.add(discMesh);

  const faceGeo = new THREE.CircleGeometry(0.83, 48);
  const faceMesh = new THREE.Mesh(faceGeo, crestMat);
  faceMesh.position.z = 0.084;
  sealGroup.add(faceMesh);

  // 3D golden progress arc (32 segments)
  const arcGroup = new THREE.Group();
  ctx.scene.add(arcGroup);
  const arcSegments: THREE.Mesh[] = [];
  const segCount = 32;
  const segGeo = new THREE.BoxGeometry(0.16, 0.048, 0.05);
  const segMat = new THREE.MeshStandardMaterial({
    color: 0xc98a3a,
    emissive: 0x9e3b28,
    emissiveIntensity: 0.65,
    metalness: 0.72,
    roughness: 0.25,
  });
  for (let i = 0; i < segCount; i += 1) {
    const theta = Math.PI / 2 - (i / segCount) * Math.PI * 2;
    const seg = new THREE.Mesh(segGeo, segMat);
    seg.position.set(Math.cos(theta) * 1.15, Math.sin(theta) * 1.15, 0.04);
    seg.rotation.z = theta + Math.PI / 2;
    seg.visible = false;
    arcGroup.add(seg);
    arcSegments.push(seg);
  }

  // 7 tumbling tetrahedral 3D wax shards
  const shardGroup = new THREE.Group();
  shardGroup.visible = false;
  ctx.scene.add(shardGroup);

  const shardGeo = new THREE.TetrahedronGeometry(0.26, 0);
  const shardData: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
  }> = [];

  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + 0.25;
    const mesh = new THREE.Mesh(shardGeo, waxMat);
    mesh.position.set(Math.cos(angle) * 0.28, Math.sin(angle) * 0.28, 0.08);
    shardGroup.add(mesh);
    shardData.push({
      mesh,
      vx: Math.cos(angle) * (1.8 + (i % 3) * 0.45),
      vy: Math.sin(angle) * (1.8 + ((i + 1) % 3) * 0.45),
      vz: 0.9 + (i % 2) * 0.5,
      rx: (i % 2 === 0 ? 1 : -1) * 5.2,
      ry: (i % 3 === 0 ? -1 : 1) * 6.4,
    });
  }

  let brokenAtMs = initialState.broken ? performance.now() : 0;

  return {
    update: (next) => {
      if (next.broken && !state.broken) {
        brokenAtMs = performance.now();
        for (let i = 0; i < shardData.length; i += 1) {
          const angle = (i / shardData.length) * Math.PI * 2 + 0.25;
          const sd = shardData[i];
          if (sd) {
            sd.mesh.position.set(Math.cos(angle) * 0.28, Math.sin(angle) * 0.28, 0.08);
            sd.mesh.rotation.set(0, 0, 0);
            sd.mesh.scale.setScalar(1);
          }
        }
      }
      state = next;
    },
    renderFrame: (timeMs) => {
      if (state.broken) {
        sealGroup.visible = false;
        arcGroup.visible = false;
        if (state.reducedMotion) {
          shardGroup.visible = false;
          return false;
        }
        const elapsedSec = Math.min(0.9, Math.max(0, (timeMs - brokenAtMs) / 1000));
        shardGroup.visible = elapsedSec < 0.72;
        for (const sd of shardData) {
          sd.mesh.position.x += sd.vx * 0.018;
          sd.mesh.position.y += sd.vy * 0.018 - elapsedSec * 0.025;
          sd.mesh.position.z += sd.vz * 0.016;
          sd.mesh.rotation.x += sd.rx * 0.018;
          sd.mesh.rotation.y += sd.ry * 0.018;
          const s = Math.max(0.05, 1 - elapsedSec / 0.72);
          sd.mesh.scale.setScalar(s);
        }
        return elapsedSec < 0.72;
      }

      sealGroup.visible = true;
      shardGroup.visible = false;
      arcGroup.visible = true;

      const litCount = Math.round(Math.max(0, Math.min(1, state.progress)) * segCount);
      for (let i = 0; i < segCount; i += 1) {
        const seg = arcSegments[i];
        if (seg) seg.visible = i < litCount;
      }

      if (state.holding && !state.reducedMotion) {
        const pressScale = 0.94 - state.progress * 0.03;
        sealGroup.scale.setScalar(pressScale);
        sealGroup.rotation.x = 0.14;
        sealGroup.rotation.z = Math.sin(timeMs * 0.05) * 0.035 * state.progress;
        glow.intensity = 1.4 + state.progress * 1.6;
        return true;
      }

      sealGroup.scale.setScalar(1);
      sealGroup.rotation.set(0.06, 0, 0);
      glow.intensity = 1.1;
      return false;
    },
    dispose: () => {
      crestMap.dispose();
      crestBump.dispose();
    },
  };
}
