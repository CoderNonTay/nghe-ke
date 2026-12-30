import { getProvinceSealMotifId, type RegionalSealMotifId } from "@nghe-ke/shared";
import * as THREE from "three";
import type { ThreeSceneContext, ThreeSceneHandle } from "./ThreeCanvasHost";

export interface MedallionSceneState {
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly sealTitle: string;
  readonly regionLabel: string;
  readonly loreSummary: string;
  readonly visitedAtLabel: string;
  readonly storyCount: number;
  readonly tier: "field_stamped" | "remote_unlocked" | "unexplored";
  readonly rotYDeg: number;
  readonly rotXDeg: number;
  readonly reducedMotion: boolean;
}

interface TierColors {
  readonly base: string;
  readonly rim: string;
  readonly plateBg: string;
  readonly plateAccent: string;
  readonly ink: string;
  readonly metalness: number;
  readonly roughness: number;
}

const TIER_PALETTES: Readonly<Record<MedallionSceneState["tier"], TierColors>> = {
  field_stamped: {
    base: "#A83429",
    rim: "#D4A359",
    plateBg: "#4F1713",
    plateAccent: "#F2C77E",
    ink: "#FDF5E6",
    metalness: 0.62,
    roughness: 0.3,
  },
  remote_unlocked: {
    base: "#C98A3A",
    rim: "#E0B272",
    plateBg: "#26201C",
    plateAccent: "#C98A3A",
    ink: "#EFE7DA",
    metalness: 0.72,
    roughness: 0.28,
  },
  unexplored: {
    base: "#332B25",
    rim: "#6B6056",
    plateBg: "#1D1815",
    plateAccent: "#8CBAB2",
    ink: "#CFC5B6",
    metalness: 0.38,
    roughness: 0.56,
  },
};

function drawMotifVector(
  ctx: CanvasRenderingContext2D,
  motif: RegionalSealMotifId,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = radius / 18;
  ctx.scale(s, s);
  ctx.translate(-18, -18);
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  if (motif === "thap-rua") {
    ctx.moveTo(18, 4.5);
    ctx.lineTo(18, 6.5);
    ctx.moveTo(10.5, 10.2);
    ctx.quadraticCurveTo(18, 6.5, 25.5, 10.2);
    ctx.moveTo(6.5, 16);
    ctx.quadraticCurveTo(18, 11.6, 29.5, 16);
    ctx.moveTo(11, 16);
    ctx.lineTo(11, 26.5);
    ctx.moveTo(15, 16);
    ctx.lineTo(15, 26.5);
    ctx.moveTo(21, 16);
    ctx.lineTo(21, 26.5);
    ctx.moveTo(25, 16);
    ctx.lineTo(25, 26.5);
    ctx.moveTo(8, 26.5);
    ctx.lineTo(28, 26.5);
    ctx.moveTo(6.5, 30);
    ctx.quadraticCurveTo(18, 28, 29.5, 30);
  } else if (motif === "mai-dinh") {
    ctx.moveTo(10, 13);
    ctx.lineTo(26, 13);
    ctx.moveTo(5.5, 19);
    ctx.quadraticCurveTo(18, 21, 30.5, 19);
    ctx.moveTo(11, 20.5);
    ctx.lineTo(11, 28.5);
    ctx.moveTo(18, 13);
    ctx.lineTo(18, 28.5);
    ctx.moveTo(25, 20.5);
    ctx.lineTo(25, 28.5);
    ctx.moveTo(8, 28.5);
    ctx.lineTo(28, 28.5);
  } else if (motif === "non-cao") {
    ctx.moveTo(5, 27);
    ctx.lineTo(11, 14);
    ctx.lineTo(14.5, 21);
    ctx.moveTo(10.5, 27);
    ctx.lineTo(18, 7.5);
    ctx.lineTo(25.5, 27);
    ctx.moveTo(22, 20);
    ctx.lineTo(26, 13);
    ctx.lineTo(31, 27);
    ctx.moveTo(6, 30.5);
    ctx.quadraticCurveTo(18, 28.5, 30, 30.5);
  } else if (motif === "hai-dang") {
    ctx.moveTo(15, 9.5);
    ctx.lineTo(21, 9.5);
    ctx.lineTo(22.5, 24.5);
    ctx.lineTo(13.5, 24.5);
    ctx.closePath();
    ctx.moveTo(14.5, 16.5);
    ctx.lineTo(21.5, 16.5);
    ctx.moveTo(18, 4.5);
    ctx.lineTo(18, 6.8);
    ctx.moveTo(11.5, 7);
    ctx.lineTo(14, 9);
    ctx.moveTo(24.5, 7);
    ctx.lineTo(22, 9);
    ctx.moveTo(5.5, 28.5);
    ctx.quadraticCurveTo(18, 25, 30.5, 28.5);
  } else if (motif === "ngo-mon") {
    ctx.moveTo(11, 10.5);
    ctx.quadraticCurveTo(18, 6.2, 25, 10.5);
    ctx.moveTo(6.5, 15.8);
    ctx.lineTo(29.5, 15.8);
    ctx.lineTo(29.5, 26);
    ctx.lineTo(6.5, 26);
    ctx.closePath();
    ctx.moveTo(15, 26);
    ctx.lineTo(15, 20.5);
    ctx.arc(18, 20.5, 3, Math.PI, 0);
    ctx.lineTo(21, 26);
  } else if (motif === "rung-thong") {
    ctx.moveTo(18, 5.5);
    ctx.lineTo(11.5, 22);
    ctx.lineTo(24.5, 22);
    ctx.closePath();
    ctx.moveTo(18, 22);
    ctx.lineTo(18, 28.5);
    ctx.moveTo(8, 14.5);
    ctx.lineTo(5, 23);
    ctx.lineTo(11, 23);
    ctx.closePath();
    ctx.moveTo(28, 14.5);
    ctx.lineTo(25, 23);
    ctx.lineTo(31, 23);
    ctx.closePath();
    ctx.moveTo(5, 29.5);
    ctx.quadraticCurveTo(18, 27.5, 31, 29.5);
  } else if (motif === "cau-vong") {
    ctx.moveTo(5, 24);
    ctx.quadraticCurveTo(18, 11.5, 31, 24);
    ctx.moveTo(7.5, 24);
    ctx.quadraticCurveTo(18, 14.5, 28.5, 24);
    ctx.moveTo(4.5, 24);
    ctx.lineTo(31.5, 24);
    ctx.moveTo(14.5, 14);
    ctx.lineTo(18, 8);
    ctx.lineTo(21.5, 14);
    ctx.moveTo(6.5, 29);
    ctx.quadraticCurveTo(18, 27, 29.5, 29);
  } else {
    ctx.moveTo(7, 23.5);
    ctx.quadraticCurveTo(18, 29.2, 29, 23.5);
    ctx.quadraticCurveTo(18, 25.4, 7, 23.5);
    ctx.moveTo(10, 22);
    ctx.lineTo(10, 12);
    ctx.moveTo(6.5, 13.5);
    ctx.quadraticCurveTo(10, 9, 13.5, 13.5);
    ctx.moveTo(6, 29.5);
    ctx.quadraticCurveTo(18, 27.8, 30, 29.5);
  }
  ctx.stroke();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    const last = lines[maxLines - 1] ?? "";
    lines[maxLines - 1] = `${last.slice(0, Math.max(4, last.length - 1))}…`;
  }
  return lines;
}

function createFrontTextures(
  state: MedallionSceneState,
  palette: TierColors,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d");

  const motif = getProvinceSealMotifId(state.provinceCode);

  if (ctx) {
    const grad = ctx.createRadialGradient(size * 0.35, size * 0.3, 24, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0, palette.base);
    grad.addColorStop(0.75, palette.plateBg);
    grad.addColorStop(1, "#14110F");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = palette.plateAccent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 208, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = palette.plateAccent;
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.regionLabel.toUpperCase(), size / 2, 92);

    ctx.strokeStyle = palette.ink;
    drawMotifVector(ctx, motif, size / 2, 224, 96);

    ctx.fillStyle = palette.ink;
    ctx.font = "700 26px Georgia, serif";
    ctx.fillText(state.sealTitle, size / 2, 356);

    ctx.fillStyle = palette.plateAccent;
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillText(`MÃ ${state.provinceCode} · ${state.provinceName}`, size / 2, 396);
  }

  if (bCtx) {
    bCtx.fillStyle = "#505050";
    bCtx.fillRect(0, 0, size, size);
    bCtx.strokeStyle = "#F0F0F0";
    bCtx.lineWidth = 6;
    bCtx.beginPath();
    bCtx.arc(size / 2, size / 2, 232, 0, Math.PI * 2);
    bCtx.stroke();
    bCtx.strokeStyle = "#FFFFFF";
    drawMotifVector(bCtx, motif, size / 2, 224, 96);
    bCtx.fillStyle = "#E8E8E8";
    bCtx.font = "700 26px Georgia, serif";
    bCtx.textAlign = "center";
    bCtx.fillText(state.sealTitle, size / 2, 356);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  return { map, bump };
}

function createBackTextures(
  state: MedallionSceneState,
  palette: TierColors,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createRadialGradient(size * 0.65, size * 0.3, 20, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0, palette.plateBg);
    grad.addColorStop(1, "#14110F");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = palette.plateAccent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.plateAccent;
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HỒ SƠ DƯ ĐỊA CHÍ", size / 2, 108);

    ctx.fillStyle = palette.ink;
    ctx.font = "700 24px Georgia, serif";
    ctx.fillText(state.provinceName, size / 2, 148);

    ctx.font = "400 19px Georgia, serif";
    const lines = wrapTextLines(ctx, state.loreSummary, 330, 5);
    lines.forEach((line, idx) => {
      ctx.fillText(line, size / 2, 202 + idx * 30);
    });

    ctx.fillStyle = palette.plateAccent;
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText(`${state.visitedAtLabel} · ${state.storyCount} câu chuyện`, size / 2, 396);
  }

  if (bCtx) {
    bCtx.fillStyle = "#505050";
    bCtx.fillRect(0, 0, size, size);
    bCtx.strokeStyle = "#E6E6E6";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.arc(size / 2, size / 2, 232, 0, Math.PI * 2);
    bCtx.stroke();
    bCtx.fillStyle = "#FFFFFF";
    bCtx.font = "700 24px Georgia, serif";
    bCtx.textAlign = "center";
    bCtx.fillText(state.provinceName, size / 2, 148);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  return { map, bump };
}

export function createMedallionScene(
  ctx: ThreeSceneContext,
  initialState: MedallionSceneState,
): ThreeSceneHandle<MedallionSceneState> {
  let state = initialState;
  ctx.camera.position.set(0, 0.15, 4.1);
  ctx.camera.lookAt(0, 0, 0);

  const hemi = new THREE.HemisphereLight(0xf6f1e7, 0x1d1815, 1.15);
  const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.2);
  keyLight.position.set(2.8, 3.2, 4.2);
  const rimLight = new THREE.DirectionalLight(0x8cbab2, 1.45);
  rimLight.position.set(-3.2, 1.2, -3.6);
  const warmFill = new THREE.PointLight(0xc98a3a, 1.4, 8);
  warmFill.position.set(0, -1.8, 2.4);
  ctx.scene.add(hemi, keyLight, rimLight, warmFill);

  const coinGroup = new THREE.Group();
  ctx.scene.add(coinGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xa83429,
    metalness: 0.62,
    roughness: 0.32,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a359,
    metalness: 0.82,
    roughness: 0.24,
  });

  const bodyGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.16, 64);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  coinGroup.add(bodyMesh);

  const outerRimGeo = new THREE.TorusGeometry(1.11, 0.055, 16, 72);
  const outerRim = new THREE.Mesh(outerRimGeo, rimMat);
  coinGroup.add(outerRim);

  const innerBevelGeo = new THREE.TorusGeometry(0.98, 0.022, 12, 64);
  const frontBevel = new THREE.Mesh(innerBevelGeo, rimMat);
  frontBevel.position.z = 0.082;
  const backBevel = new THREE.Mesh(innerBevelGeo, rimMat);
  backBevel.position.z = -0.082;
  coinGroup.add(frontBevel, backBevel);

  const notchGeo = new THREE.BoxGeometry(0.036, 0.07, 0.14);
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2;
    const notch = new THREE.Mesh(notchGeo, rimMat);
    notch.position.set(Math.cos(angle) * 1.14, Math.sin(angle) * 1.14, 0);
    notch.rotation.z = angle;
    coinGroup.add(notch);
  }

  const plateGeo = new THREE.CircleGeometry(0.99, 64);
  const frontMat = new THREE.MeshStandardMaterial({ metalness: 0.38, roughness: 0.34 });
  const backMat = new THREE.MeshStandardMaterial({ metalness: 0.38, roughness: 0.34 });

  const frontPlate = new THREE.Mesh(plateGeo, frontMat);
  frontPlate.position.z = 0.084;
  const backPlate = new THREE.Mesh(plateGeo, backMat);
  backPlate.position.z = -0.084;
  backPlate.rotation.y = Math.PI;
  coinGroup.add(frontPlate, backPlate);

  let textureKey = "";
  const applyMaterials = (next: MedallionSceneState) => {
    const palette = TIER_PALETTES[next.tier];
    bodyMat.color.set(palette.base);
    bodyMat.metalness = palette.metalness;
    bodyMat.roughness = palette.roughness;
    rimMat.color.set(palette.rim);

    const nextKey = `${next.provinceCode}:${next.tier}:${next.visitedAtLabel}:${next.storyCount}`;
    if (nextKey !== textureKey) {
      textureKey = nextKey;
      frontMat.map?.dispose();
      frontMat.bumpMap?.dispose();
      backMat.map?.dispose();
      backMat.bumpMap?.dispose();

      const frontTex = createFrontTextures(next, palette);
      frontMat.map = frontTex.map;
      frontMat.bumpMap = frontTex.bump;
      frontMat.bumpScale = 0.035;
      frontMat.needsUpdate = true;

      const backTex = createBackTextures(next, palette);
      backMat.map = backTex.map;
      backMat.bumpMap = backTex.bump;
      backMat.bumpScale = 0.03;
      backMat.needsUpdate = true;
    }
  };

  applyMaterials(initialState);

  let curRotY = (initialState.rotYDeg * Math.PI) / 180;
  let curRotX = (initialState.rotXDeg * Math.PI) / 180;

  return {
    update: (next) => {
      state = next;
      applyMaterials(next);
    },
    renderFrame: () => {
      const targetY = (state.rotYDeg * Math.PI) / 180;
      const targetX = (state.rotXDeg * Math.PI) / 180;
      if (state.reducedMotion) {
        curRotY = targetY;
        curRotX = targetX;
        coinGroup.rotation.set(curRotX, curRotY, 0);
        return false;
      }
      curRotY += (targetY - curRotY) * 0.28;
      curRotX += (targetX - curRotX) * 0.28;
      coinGroup.rotation.set(curRotX, curRotY, 0);
      return Math.abs(targetY - curRotY) > 0.002 || Math.abs(targetX - curRotX) > 0.002;
    },
    dispose: () => {
      frontMat.map?.dispose();
      frontMat.bumpMap?.dispose();
      backMat.map?.dispose();
      backMat.bumpMap?.dispose();
    },
  };
}
