import * as THREE from "three";
import type { ThreeSceneContext, ThreeSceneHandle } from "./ThreeCanvasHost";

export interface OracleSlipSummary {
  readonly slipNumeral: string;
  readonly slipLabel: string;
  readonly provinceName: string;
  readonly title: string;
  readonly accentColor: string;
}

export interface OracleSceneState {
  readonly slips: readonly OracleSlipSummary[];
  readonly selectedIndex: number | null;
  readonly shaking: boolean;
  readonly theme: "night" | "day";
  readonly reducedMotion: boolean;
  readonly onSelectSlip?: (index: number) => void;
}

function createSlipFrontTexture(slip: OracleSlipSummary): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#231B15");
    grad.addColorStop(1, "#0D1118");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    ctx.strokeStyle = "#C99B56";
    ctx.lineWidth = 5;
    ctx.strokeRect(16, 16, 224, 480);

    ctx.strokeStyle = "rgba(201,155,86,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 200, 456);

    ctx.beginPath();
    ctx.arc(128, 185, 58, 0, Math.PI * 2);
    ctx.strokeStyle = "#C99B56";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#F4DFBA";
    ctx.font = "700 44px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(slip.slipNumeral, 128, 200);

    ctx.fillStyle = "#E8D5B3";
    ctx.font = "700 24px Georgia, serif";
    ctx.fillText(slip.slipLabel, 128, 326);

    ctx.fillStyle = "#8CBAB2";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText("CHẠM LẬT QUẺ", 128, 372);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSlipBackTexture(slip: OracleSlipSummary, theme: "night" | "day"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = theme === "day" ? "#F7F3E8" : "#181D25";
    ctx.fillRect(0, 0, 256, 512);

    ctx.strokeStyle = slip.accentColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 228, 484);

    ctx.fillStyle = slip.accentColor;
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(slip.slipLabel.toUpperCase(), 128, 72);

    ctx.fillStyle = theme === "day" ? "#2A5C55" : "#8CBAB2";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(slip.provinceName.slice(0, 20), 128, 124);

    ctx.fillStyle = theme === "day" ? "#1F2328" : "#EAE6DF";
    ctx.font = "700 24px Georgia, serif";
    const words = slip.title.split(/\s+/);
    let line = "";
    let y = 210;
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width > 186) {
        ctx.fillText(line, 128, y);
        line = w;
        y += 32;
        if (y > 390) break;
      } else {
        line = next;
      }
    }
    if (line && y <= 390) ctx.fillText(line, 128, y);

    ctx.fillStyle = "#C99B56";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText("ĐỌC THỬ 20%", 128, 454);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOracleScene(
  ctx: ThreeSceneContext,
  initialState: OracleSceneState,
): ThreeSceneHandle<OracleSceneState> {
  let state = initialState;
  ctx.camera.position.set(0, 0.35, 5.2);
  ctx.camera.lookAt(0, 0.1, 0);

  const hemi = new THREE.HemisphereLight(0xffe9c2, 0x0c1118, 1.15);
  const key = new THREE.DirectionalLight(0xffe0b5, 2.0);
  key.position.set(3, 4, 4);
  const rim = new THREE.DirectionalLight(0x8cbab2, 1.3);
  rim.position.set(-3.5, 1.5, -2.5);
  const lanternGlow = new THREE.PointLight(0xf59e0b, 1.8, 9);
  lanternGlow.position.set(0, 1.1, 2.2);
  ctx.scene.add(hemi, key, rim, lanternGlow);

  // Lacquered bamboo tube (*ống xóc quẻ*)
  const tubeGroup = new THREE.Group();
  tubeGroup.position.set(0, -1.05, -0.35);
  ctx.scene.add(tubeGroup);

  const lacquerMat = new THREE.MeshStandardMaterial({
    color: 0x1b1411,
    metalness: 0.25,
    roughness: 0.38,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99b56,
    metalness: 0.82,
    roughness: 0.24,
  });

  const tubeGeo = new THREE.CylinderGeometry(0.62, 0.56, 1.75, 40, 1, false);
  const tubeMesh = new THREE.Mesh(tubeGeo, lacquerMat);
  tubeGroup.add(tubeMesh);

  const bandGeo = new THREE.TorusGeometry(0.61, 0.032, 12, 48);
  bandGeo.rotateX(Math.PI / 2);
  const topBand = new THREE.Mesh(bandGeo, brassMat);
  topBand.position.y = 0.78;
  const midBand = new THREE.Mesh(bandGeo, brassMat);
  midBand.position.y = 0.08;
  const botBand = new THREE.Mesh(bandGeo, brassMat);
  botBand.position.y = -0.78;
  botBand.scale.setScalar(0.92);
  tubeGroup.add(topBand, midBand, botBand);

  // 3 protruding fortune slips
  const slipMeshes: Array<{
    group: THREE.Group;
    frontMat: THREE.MeshStandardMaterial;
    backMat: THREE.MeshStandardMaterial;
    edgeMat: THREE.MeshStandardMaterial;
  }> = [];

  const slipGeo = new THREE.BoxGeometry(0.88, 1.76, 0.045);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xc99b56,
    metalness: 0.65,
    roughness: 0.32,
  });

  for (let i = 0; i < 3; i += 1) {
    const frontMat = new THREE.MeshStandardMaterial({ metalness: 0.28, roughness: 0.4 });
    const backMat = new THREE.MeshStandardMaterial({ metalness: 0.22, roughness: 0.48 });
    const mats = [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat];
    const mesh = new THREE.Mesh(slipGeo, mats);
    mesh.userData = { slipIndex: i };
    const group = new THREE.Group();
    group.add(mesh);
    ctx.scene.add(group);
    slipMeshes.push({ group, frontMat, backMat, edgeMat });
  }

  let slipTexKey = "";
  const syncTextures = (next: OracleSceneState) => {
    const keyStr = `${next.theme}:${next.slips.map((s) => `${s.slipNumeral}-${s.title}`).join("|")}`;
    if (keyStr === slipTexKey) return;
    slipTexKey = keyStr;
    for (let i = 0; i < 3; i += 1) {
      const slot = slipMeshes[i];
      const slip = next.slips[i];
      if (!slot || !slip) continue;
      slot.frontMat.map?.dispose();
      slot.backMat.map?.dispose();
      slot.frontMat.map = createSlipFrontTexture(slip);
      slot.backMat.map = createSlipBackTexture(slip, next.theme);
      slot.frontMat.needsUpdate = true;
      slot.backMat.needsUpdate = true;
      slot.group.visible = true;
    }
    for (let i = next.slips.length; i < 3; i += 1) {
      const slot = slipMeshes[i];
      if (slot) slot.group.visible = false;
    }
  };
  syncTextures(initialState);

  let pointerHoverX = 0;
  let pointerHoverY = 0;
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const onPointerMove = (ev: PointerEvent) => {
    const rect = ctx.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerHoverX = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerHoverY = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
    ctx.requestRender();
  };

  const onPointerClick = (ev: MouseEvent) => {
    if (!state.onSelectSlip) return;
    const rect = ctx.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, ctx.camera);
    const hits = raycaster.intersectObjects(
      slipMeshes.map((s) => s.group.children[0]).filter((o): o is THREE.Object3D => Boolean(o)),
      false,
    );
    const hitIdx = hits[0]?.object?.userData?.slipIndex;
    if (typeof hitIdx === "number") {
      state.onSelectSlip(hitIdx);
    }
  };

  ctx.canvas.addEventListener("pointermove", onPointerMove);
  ctx.canvas.addEventListener("click", onPointerClick);

  let shakeStart = 0;

  return {
    update: (next) => {
      if (next.shaking && !state.shaking) {
        shakeStart = performance.now();
      }
      state = next;
      syncTextures(next);
    },
    renderFrame: (timeMs) => {
      const reduced = state.reducedMotion;
      let needsMore = false;

      if (state.shaking && !reduced) {
        const dt = Math.max(0, timeMs - shakeStart);
        const angle = Math.sin(dt * 0.036) * ((18 * Math.PI) / 180);
        tubeGroup.rotation.z = angle;
        tubeGroup.position.x = Math.sin(dt * 0.045) * 0.14;
        needsMore = true;
      } else {
        tubeGroup.rotation.z += (0 - tubeGroup.rotation.z) * (reduced ? 1 : 0.22);
        tubeGroup.position.x += (0 - tubeGroup.position.x) * (reduced ? 1 : 0.22);
        if (Math.abs(tubeGroup.rotation.z) > 0.002) needsMore = true;
      }

      const tiltX = reduced ? 0 : -pointerHoverY * 0.08;
      const tiltY = reduced ? 0 : pointerHoverX * 0.12;

      for (let i = 0; i < 3; i += 1) {
        const slot = slipMeshes[i];
        if (!slot?.group.visible) continue;
        const isSelected = state.selectedIndex === i;
        const hasSelection = state.selectedIndex !== null;

        const baseX = (i - 1) * 1.18;
        const targetX = isSelected ? 0 : baseX;
        const targetY = isSelected ? 0.56 : hasSelection ? -0.05 : i === 1 ? 0.42 : 0.26;
        const targetZ = isSelected ? 1.15 : hasSelection ? -0.45 : i === 1 ? 0.18 : -0.05;
        const targetRotZ = hasSelection ? 0 : (1 - i) * 0.13;
        const targetRotY = (isSelected ? Math.PI : 0) + tiltY;
        const targetRotX = tiltX;

        const lerpRate = reduced ? 1 : 0.18;
        slot.group.position.x += (targetX - slot.group.position.x) * lerpRate;
        slot.group.position.y += (targetY - slot.group.position.y) * lerpRate;
        slot.group.position.z += (targetZ - slot.group.position.z) * lerpRate;
        slot.group.rotation.x += (targetRotX - slot.group.rotation.x) * lerpRate;
        slot.group.rotation.y += (targetRotY - slot.group.rotation.y) * lerpRate;
        slot.group.rotation.z += (targetRotZ - slot.group.rotation.z) * lerpRate;

        if (
          !reduced &&
          (Math.abs(targetY - slot.group.position.y) > 0.004 ||
            Math.abs(targetRotY - slot.group.rotation.y) > 0.004)
        ) {
          needsMore = true;
        }
      }

      return needsMore;
    },
    dispose: () => {
      ctx.canvas.removeEventListener("pointermove", onPointerMove);
      ctx.canvas.removeEventListener("click", onPointerClick);
      for (const s of slipMeshes) {
        s.frontMat.map?.dispose();
        s.backMat.map?.dispose();
      }
    },
  };
}
