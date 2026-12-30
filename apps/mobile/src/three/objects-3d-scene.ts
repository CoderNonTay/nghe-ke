import type { ArtifactMeshKind, RegionalSealMotifId } from "@nghe-ke/shared";
import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TetrahedronGeometry,
  TorusGeometry,
  Vector2,
  WebGLRenderer,
} from "three";
import { disposeThreeHierarchy } from "./three-bridge";

export interface ObjectSceneController {
  setState: (payload: Record<string, unknown>) => void;
  setPaused: (paused: boolean) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

function drawMotifOnCtx(
  ctx: CanvasRenderingContext2D,
  motif: RegionalSealMotifId,
  cx: number,
  cy: number,
  scale: number,
  strokeColor: string,
) {
  ctx.save();
  ctx.translate(cx - 18 * scale, cy - 18 * scale);
  ctx.scale(scale, scale);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const strokePath = (d: string) => {
    ctx.stroke(new Path2D(d));
  };

  if (motif === "thap-rua") {
    strokePath("M18 4.4V6.4");
    strokePath("M10.4 10.2Q11.5 11.1 12.6 10.4Q18 6.4 23.4 10.4Q24.5 11.1 25.6 10.2");
    strokePath("M6.2 16Q7.5 17 8.9 16.2Q18 11.6 27.1 16.2Q28.5 17 29.8 16");
    ctx.beginPath();
    ctx.arc(18, 12.8, 2, 0, Math.PI * 2);
    ctx.stroke();
    strokePath("M10.8 16.2V26.6M15 16.2V26.6M21 16.2V26.6M25.2 16.2V26.6");
    strokePath("M8.2 26.6H27.8");
    strokePath("M6.4 30Q12.2 28.5 18 30T29.6 30");
  } else if (motif === "mai-dinh") {
    strokePath("M14.2 10.8A3.8 3.8 0 0 1 21.8 10.8");
    strokePath("M10.6 12.6Q11.4 13.6 12.4 13.6H23.6Q24.6 13.6 25.4 12.6");
    strokePath("M5.4 19.6C9.6 19.4 11.4 16.5 12.4 13.6");
    strokePath("M30.6 19.6C26.4 19.4 24.6 16.5 23.6 13.6");
    strokePath("M4.8 18.7Q6.4 21.1 9.5 20.6H26.5Q29.6 21.1 31.2 18.7");
    strokePath("M10.8 20.6V28.2M15.4 20.6V28.2M20.6 20.6V28.2M25.2 20.6V28.2");
    strokePath("M8.2 28.2H27.8M6.4 31H29.6");
  } else if (motif === "non-cao") {
    ctx.beginPath();
    ctx.arc(9.2, 8.8, 2.1, 0, Math.PI * 2);
    ctx.stroke();
    strokePath("M10.4 26.6L18 7.4L25.6 26.6");
    strokePath("M4.6 27.4L10.2 14.6L14.2 21.2");
    strokePath("M22 20L26.2 13.2L31.4 27.4");
    strokePath("M8.4 27.6Q18 25.5 27.6 27.6");
    strokePath("M6 31Q18 28.9 30 31");
  } else if (motif === "hai-dang") {
    strokePath("M18 4.4V6.2M12.2 6.8L13.9 8.1M23.8 6.8L22.1 8.1");
    strokePath("M14.4 9.4H21.6M15.6 9.4V13.2H20.4V9.4M14 13.2H22");
    strokePath("M15.4 13.2L13.5 24.4M20.6 13.2L22.5 24.4");
    strokePath("M5.4 25.8Q9.6 22.4 13.8 25.8Q18 22.4 22.2 25.8Q26.4 22.4 30.6 25.8");
    strokePath("M9.4 32.3Q18 30.4 26.6 32.3");
  } else if (motif === "ngo-mon") {
    strokePath("M11.6 10.4Q18 6.2 24.4 10.4");
    strokePath("M10.4 13.8Q18 10.2 25.6 13.8");
    strokePath("M6.6 15.8H29.4V26H6.6Z");
    strokePath("M15 26V20.8A3 3 0 0 1 21 20.8V26");
    strokePath("M5.6 29.2Q11.8 27.6 18 29.2T30.4 29.2");
  } else if (motif === "rung-thong") {
    strokePath("M18 5.4C16.7 11.4 14.2 16.8 11.8 21.6H24.2C21.8 16.8 19.3 11.4 18 5.4Z");
    strokePath("M13 21.6V28.6M16.4 21.6V28.6M19.6 21.6V28.6M23 21.6V28.6");
    strokePath("M7.6 14.4L5 20H10.2Z");
    strokePath("M28.4 15.6L26 21H30.8Z");
    strokePath("M4.6 29.2Q18 27.6 31.4 29.2");
  } else if (motif === "cau-vong") {
    strokePath("M15.2 14.8V10.4L18 7.4L20.8 10.4V14.8");
    strokePath("M5.2 24.2Q18 11.4 30.8 24.2");
    strokePath("M7.6 24.2Q18 14.2 28.4 24.2");
    strokePath("M4.4 24.2H31.6");
    strokePath("M6.4 27.8Q12.2 26.6 18 27.8T29.6 27.8");
  } else {
    strokePath("M19.8 6.8A2.8 2.8 0 1 0 22.8 10.4A2.2 2.2 0 0 1 19.8 6.8Z");
    strokePath("M8.6 21.4V11.6M27.2 21V11.2");
    strokePath("M7.2 23.6Q18 29.2 28.8 23.6Q24.4 25.3 18 25.3Q11.6 25.3 7.2 23.6Z");
    strokePath("M6 29.4Q12 28.2 18 29.4T30 29.4");
  }

  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}

export function mountMedallion3DScene(params: {
  readonly container: HTMLElement;
  readonly emitEvent: (type: string, data?: unknown) => void;
}): ObjectSceneController {
  const { container, emitEvent } = params;
  const w = Math.max(1, container.clientWidth || 180);
  const h = Math.max(1, container.clientHeight || 180);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, w / h, 0.1, 40);
  camera.position.set(0, 0, 5.4);

  scene.add(new HemisphereLight(0xfffbeb, 0x1e293b, 0.95));
  scene.add(new AmbientLight(0xffffff, 0.45));
  const keyLight = new DirectionalLight(0xfde68a, 1.5);
  keyLight.position.set(3, 4, 5);
  scene.add(keyLight);
  const rimLight = new DirectionalLight(0x8cbab2, 0.75);
  rimLight.position.set(-4, -2, -3);
  scene.add(rimLight);

  const coinGroup = new Group();
  scene.add(coinGroup);

  const rimMat = new MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.28 });
  const frontMat = new MeshStandardMaterial({ metalness: 0.45, roughness: 0.36 });
  const backMat = new MeshStandardMaterial({ metalness: 0.42, roughness: 0.38 });

  const bodyMesh = new Mesh(new CylinderGeometry(1.52, 1.52, 0.16, 48), rimMat);
  bodyMesh.rotation.x = Math.PI / 2;
  const torusRim = new Mesh(new TorusGeometry(1.54, 0.085, 14, 48), rimMat);

  const frontPlate = new Mesh(new CircleGeometry(1.46, 64), frontMat);
  frontPlate.position.z = 0.086;

  const backPlate = new Mesh(new CircleGeometry(1.46, 64), backMat);
  backPlate.rotation.y = Math.PI;
  backPlate.position.z = -0.086;

  coinGroup.add(bodyMesh, torusRim, frontPlate, backPlate);

  let rotY = 0;
  let rotX = 0;
  let velY = 0;
  let targetY = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let paused = false;
  let disposed = false;
  let reduceMotion = false;
  let lastFace: "front" | "back" = "front";
  let rafId = 0;

  function updateTextures(payload: Record<string, unknown>) {
    const status = String(payload.status ?? "unexplored");
    const styleMode = payload.styleMode === "day" ? "day" : "night";
    const provinceCode = String(payload.provinceCode ?? "01");
    const provinceName = String(payload.provinceName ?? "Hà Nội");
    const sealTitle = String(payload.sealTitle ?? `Ấn ${provinceName}`);
    const loreSummary = String(payload.loreSummary ?? "Ký ức địa chí Việt Nam.");
    const regionLabel = String(payload.regionLabel ?? "Việt Nam");
    const statusLabel = String(payload.statusLabel ?? "Chưa khai ấn");
    const motif = (payload.motif as RegionalSealMotifId) ?? "thap-rua";
    reduceMotion = Boolean(payload.reduceMotion);

    const isNight = styleMode === "night";
    const rimHex =
      status === "field_stamped"
        ? isNight
          ? 0xd97706
          : 0x9a2d22
        : status === "remote_unlocked"
          ? isNight
            ? 0xf59e0b
            : 0x9a4f12
          : isNight
            ? 0x3b4252
            : 0x9ca3af;
    const faceHex =
      status === "field_stamped"
        ? isNight
          ? "#2A1516"
          : "#FDF5F3"
        : status === "remote_unlocked"
          ? isNight
            ? "#251F14"
            : "#FCF8EE"
          : isNight
            ? "#161A22"
            : "#F3EFE5";
    const crestHex =
      status === "field_stamped"
        ? isNight
          ? "#F5C26B"
          : "#9A2D22"
        : status === "remote_unlocked"
          ? isNight
            ? "#F59E0B"
            : "#9A4F12"
          : isNight
            ? "#9CA3AF"
            : "#5B5F66";

    rimMat.color.setHex(rimHex);
    rimMat.metalness = status === "unexplored" ? 0.25 : 0.8;

    const frontCanvas = document.createElement("canvas");
    frontCanvas.width = 512;
    frontCanvas.height = 512;
    const fCtx = frontCanvas.getContext("2d");
    if (fCtx) {
      fCtx.fillStyle = faceHex;
      fCtx.fillRect(0, 0, 512, 512);
      fCtx.strokeStyle = crestHex;
      fCtx.lineWidth = 4;
      fCtx.beginPath();
      fCtx.arc(256, 256, 230, 0, Math.PI * 2);
      fCtx.stroke();
      fCtx.setLineDash([8, 10]);
      fCtx.lineWidth = 2;
      fCtx.beginPath();
      fCtx.arc(256, 256, 206, 0, Math.PI * 2);
      fCtx.stroke();
      fCtx.setLineDash([]);

      fCtx.fillStyle = crestHex;
      fCtx.font = "600 24px sans-serif";
      fCtx.textAlign = "center";
      fCtx.fillText(`MÃ ${provinceCode}`, 256, 118);

      drawMotifOnCtx(fCtx, motif, 256, 234, 4.4, crestHex);

      fCtx.fillStyle = isNight ? "#EAE6DF" : "#1F2328";
      fCtx.font = "700 32px serif";
      fCtx.fillText(provinceName, 256, 358);

      fCtx.fillStyle = crestHex;
      fCtx.font = "500 22px sans-serif";
      fCtx.fillText(sealTitle, 256, 396);
    }

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = 512;
    bumpCanvas.height = 512;
    const bCtx = bumpCanvas.getContext("2d");
    if (bCtx) {
      bCtx.fillStyle = "#404040";
      bCtx.fillRect(0, 0, 512, 512);
      bCtx.strokeStyle = "#FFFFFF";
      bCtx.lineWidth = 6;
      bCtx.beginPath();
      bCtx.arc(256, 256, 230, 0, Math.PI * 2);
      bCtx.stroke();
      drawMotifOnCtx(bCtx, motif, 256, 234, 4.4, "#FFFFFF");
    }

    const frontTex = new CanvasTexture(frontCanvas);
    frontTex.colorSpace = SRGBColorSpace;
    const bumpTex = new CanvasTexture(bumpCanvas);
    frontMat.map?.dispose();
    frontMat.bumpMap?.dispose();
    frontMat.map = frontTex;
    frontMat.bumpMap = bumpTex;
    frontMat.bumpScale = 0.045;
    frontMat.needsUpdate = true;

    const backCanvas = document.createElement("canvas");
    backCanvas.width = 512;
    backCanvas.height = 512;
    const bkCtx = backCanvas.getContext("2d");
    if (bkCtx) {
      bkCtx.fillStyle = faceHex;
      bkCtx.fillRect(0, 0, 512, 512);
      bkCtx.strokeStyle = crestHex;
      bkCtx.lineWidth = 4;
      bkCtx.beginPath();
      bkCtx.arc(256, 256, 224, 0, Math.PI * 2);
      bkCtx.stroke();

      bkCtx.fillStyle = crestHex;
      bkCtx.font = "600 22px sans-serif";
      bkCtx.textAlign = "center";
      bkCtx.fillText(regionLabel.toUpperCase(), 256, 134);

      bkCtx.fillStyle = isNight ? "#EAE6DF" : "#1F2328";
      bkCtx.font = "500 24px serif";
      const lines = wrapLines(bkCtx, loreSummary, 350);
      lines.forEach((line, idx) => {
        bkCtx.fillText(line, 256, 196 + idx * 34);
      });

      bkCtx.fillStyle = crestHex;
      bkCtx.font = "600 21px sans-serif";
      bkCtx.fillText(statusLabel, 256, 404);
    }
    const backTex = new CanvasTexture(backCanvas);
    backTex.colorSpace = SRGBColorSpace;
    backMat.map?.dispose();
    backMat.map = backTex;
    backMat.needsUpdate = true;

    if (payload.face === "back" && lastFace !== "back") {
      targetY = Math.PI;
      lastFace = "back";
      if (reduceMotion) rotY = Math.PI;
    } else if (payload.face === "front" && lastFace !== "front") {
      targetY = 0;
      lastFace = "front";
      if (reduceMotion) rotY = 0;
    }
  }

  const dom = renderer.domElement;
  const onDown = (e: PointerEvent) => {
    if (reduceMotion) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    velY = 0;
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging || reduceMotion) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    velY = dx * 0.015;
    rotY += velY;
    rotX = MathUtils.clamp(rotX + dy * 0.01, -0.34, 0.34);
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    const projected = rotY + velY * 8;
    const norm = Math.atan2(Math.sin(projected), Math.cos(projected));
    const isBack = Math.abs(norm) >= Math.PI / 2;
    targetY = isBack ? (norm >= 0 ? Math.PI : -Math.PI) : 0;
    const nextFace = isBack ? "back" : "front";
    if (nextFace !== lastFace) {
      lastFace = nextFace;
      emitEvent("MEDALLION_FLIP", { face: nextFace });
    }
  };

  dom.addEventListener("pointerdown", onDown);
  dom.addEventListener("pointermove", onMove);
  dom.addEventListener("pointerup", onUp);
  dom.addEventListener("pointercancel", onUp);

  let idleClock = 0;
  function tick() {
    if (disposed || paused) return;
    rafId = window.requestAnimationFrame(tick);
    if (!dragging && !reduceMotion) {
      idleClock += 0.016;
      rotY += (targetY - rotY) * 0.14;
      rotX += (0 - rotX) * 0.14;
      coinGroup.position.y = Math.sin(idleClock * 1.8) * 0.04;
    } else if (reduceMotion) {
      rotY = targetY;
      rotX = 0;
      coinGroup.position.y = 0;
    }
    coinGroup.rotation.y = rotY;
    coinGroup.rotation.x = rotX;
    renderer.render(scene, camera);
  }
  rafId = window.requestAnimationFrame(tick);

  return {
    setState(payload) {
      updateTextures(payload);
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

export function mountOracle3DScene(params: {
  readonly container: HTMLElement;
  readonly emitEvent: (type: string, data?: unknown) => void;
}): ObjectSceneController {
  const { container, emitEvent } = params;
  const w = Math.max(1, container.clientWidth || 320);
  const h = Math.max(1, container.clientHeight || 220);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, w / h, 0.1, 40);
  camera.position.set(0, 1.35, 5.4);
  camera.lookAt(0, 0.2, 0);

  scene.add(new HemisphereLight(0xfef3c7, 0x1e293b, 0.95));
  const key = new DirectionalLight(0xfde68a, 1.4);
  key.position.set(3, 5, 4);
  scene.add(key);
  const lamp = new PointLight(0xf59e0b, 1.6, 10);
  lamp.position.set(-2, 2.2, 2.5);
  scene.add(lamp);

  // Ống xóc quẻ tre sơn mài 3D
  const tubeGroup = new Group();
  const bambooMat = new MeshStandardMaterial({ color: 0x452617, roughness: 0.48, metalness: 0.12 });
  const brassMat = new MeshStandardMaterial({ color: 0xc99b56, roughness: 0.3, metalness: 0.78 });
  const cylinder = new Mesh(new CylinderGeometry(0.62, 0.56, 1.85, 24), bambooMat);
  const bandTop = new Mesh(new TorusGeometry(0.62, 0.045, 10, 28), brassMat);
  bandTop.rotation.x = Math.PI / 2;
  bandTop.position.y = 0.78;
  const bandBot = new Mesh(new TorusGeometry(0.57, 0.045, 10, 28), brassMat);
  bandBot.rotation.x = Math.PI / 2;
  bandBot.position.y = -0.78;
  tubeGroup.add(cylinder, bandTop, bandBot);
  tubeGroup.position.set(-1.35, -0.2, 0);
  scene.add(tubeGroup);

  const slipsGroup = new Group();
  slipsGroup.position.set(0.65, 0.05, 0);
  scene.add(slipsGroup);

  const slipEntries: Array<{
    index: number;
    group: Group;
    frontMat: MeshStandardMaterial;
    backMat: MeshStandardMaterial;
    baseX: number;
    baseZ: number;
    baseRotZ: number;
  }> = [];

  for (let i = 0; i < 3; i += 1) {
    const g = new Group();
    const fMat = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.2 });
    const bMat = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 });
    const wood = new Mesh(new BoxGeometry(0.76, 1.75, 0.06), bambooMat);
    const front = new Mesh(new BoxGeometry(0.72, 1.7, 0.015), fMat);
    front.position.z = 0.032;
    const back = new Mesh(new BoxGeometry(0.72, 1.7, 0.015), bMat);
    back.rotation.y = Math.PI;
    back.position.z = -0.032;
    g.add(wood, front, back);

    const baseX = (i - 1) * 0.92;
    const baseZ = (1 - Math.abs(i - 1)) * 0.18;
    const baseRotZ = (1 - i) * 0.14;
    g.position.set(baseX, 0, baseZ);
    g.rotation.z = baseRotZ;
    g.userData = { slipIndex: i };
    front.userData = { slipIndex: i };
    back.userData = { slipIndex: i };
    wood.userData = { slipIndex: i };
    slipsGroup.add(g);
    slipEntries.push({ index: i, group: g, frontMat: fMat, backMat: bMat, baseX, baseZ, baseRotZ });
  }

  let selectedIndex: number | null = null;
  let shakeTimer = 0;
  let lastShakeSeq = 0;
  let paused = false;
  let disposed = false;
  let reduceMotion = false;
  let rafId = 0;
  const raycaster = new Raycaster();

  function drawSlipTextures(cards: readonly Record<string, unknown>[], isNight: boolean) {
    for (let i = 0; i < 3; i += 1) {
      const entry = slipEntries[i];
      const card = cards[i];
      if (!entry) continue;

      const numeral = String(card?.slipNumeral ?? ["I", "II", "III"][i]);
      const label = String(card?.slipLabel ?? `Quẻ ${i + 1}`);
      const title = String(card?.title ?? "Câu chuyện Việt Nam");
      const provinceName = String(card?.provinceName ?? "Việt Nam");
      const hookPreview = String(card?.hookPreview ?? "");

      const fc = document.createElement("canvas");
      fc.width = 256;
      fc.height = 512;
      const fCtx = fc.getContext("2d");
      if (fCtx) {
        fCtx.fillStyle = isNight ? "#1D1712" : "#FCF8EE";
        fCtx.fillRect(0, 0, 256, 512);
        fCtx.strokeStyle = isNight ? "#F59E0B" : "#9A4F12";
        fCtx.lineWidth = 6;
        fCtx.strokeRect(14, 14, 228, 484);

        fCtx.beginPath();
        fCtx.arc(128, 175, 58, 0, Math.PI * 2);
        fCtx.stroke();

        fCtx.fillStyle = isNight ? "#F59E0B" : "#9A4F12";
        fCtx.font = "700 44px serif";
        fCtx.textAlign = "center";
        fCtx.fillText(numeral, 128, 190);

        fCtx.fillStyle = isNight ? "#EAE6DF" : "#1F2328";
        fCtx.font = "600 28px sans-serif";
        fCtx.fillText(label, 128, 320);

        fCtx.fillStyle = isNight ? "#9CA3AF" : "#5B5F66";
        fCtx.font = "500 20px sans-serif";
        fCtx.fillText("Chạm lật thẻ", 128, 380);
      }
      const fTex = new CanvasTexture(fc);
      fTex.colorSpace = SRGBColorSpace;
      entry.frontMat.map?.dispose();
      entry.frontMat.map = fTex;
      entry.frontMat.needsUpdate = true;

      const bc = document.createElement("canvas");
      bc.width = 256;
      bc.height = 512;
      const bCtx = bc.getContext("2d");
      if (bCtx) {
        bCtx.fillStyle = isNight ? "#1C2026" : "#FFFDF9";
        bCtx.fillRect(0, 0, 256, 512);
        bCtx.strokeStyle = isNight ? "#C99B56" : "#9A4F12";
        bCtx.lineWidth = 6;
        bCtx.strokeRect(14, 14, 228, 484);

        bCtx.fillStyle = isNight ? "#F59E0B" : "#9A4F12";
        bCtx.font = "600 20px sans-serif";
        bCtx.textAlign = "center";
        bCtx.fillText(provinceName, 128, 72);

        bCtx.fillStyle = isNight ? "#EAE6DF" : "#1F2328";
        bCtx.font = "700 22px serif";
        const tLines = wrapLines(bCtx, title, 200).slice(0, 3);
        tLines.forEach((ln, li) => {
          bCtx.fillText(ln, 128, 128 + li * 28);
        });

        bCtx.fillStyle = isNight ? "#9CA3AF" : "#5B5F66";
        bCtx.font = "400 18px serif";
        const hLines = wrapLines(bCtx, hookPreview, 204).slice(0, 4);
        hLines.forEach((ln, li) => {
          bCtx.fillText(ln, 128, 254 + li * 24);
        });
      }
      const bTex = new CanvasTexture(bc);
      bTex.colorSpace = SRGBColorSpace;
      entry.backMat.map?.dispose();
      entry.backMat.map = bTex;
      entry.backMat.needsUpdate = true;
    }
  }

  const dom = renderer.domElement;
  const onTap = (e: PointerEvent) => {
    const rect = dom.getBoundingClientRect();
    const ndc = new Vector2(
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(slipsGroup.children, true);
    const hit = hits[0];
    if (hit && typeof hit.object.userData.slipIndex === "number") {
      emitEvent("ORACLE_SLIP_TAP", { index: hit.object.userData.slipIndex });
    }
  };
  dom.addEventListener("pointerup", onTap);

  function tick() {
    if (disposed || paused) return;
    rafId = window.requestAnimationFrame(tick);

    if (!reduceMotion && shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - 0.016);
      const s = Math.sin(shakeTimer * 42) * MathUtils.degToRad(18) * (shakeTimer / 0.55);
      tubeGroup.rotation.z = s;
      tubeGroup.position.y = -0.2 + Math.abs(Math.sin(shakeTimer * 35)) * 0.14;
    } else {
      tubeGroup.rotation.z *= 0.85;
      tubeGroup.position.y = -0.2;
    }

    for (const entry of slipEntries) {
      const isSelected = selectedIndex === entry.index;
      const targetRotY = isSelected ? Math.PI : 0;
      const targetX = isSelected ? -0.45 : entry.baseX;
      const targetZ = isSelected ? 1.55 : entry.baseZ;
      const targetRotZ = isSelected ? 0 : entry.baseRotZ;
      const lerpFactor = reduceMotion ? 1 : 0.16;

      entry.group.rotation.y += (targetRotY - entry.group.rotation.y) * lerpFactor;
      entry.group.rotation.z += (targetRotZ - entry.group.rotation.z) * lerpFactor;
      entry.group.position.x += (targetX - entry.group.position.x) * lerpFactor;
      entry.group.position.z += (targetZ - entry.group.position.z) * lerpFactor;
    }

    renderer.render(scene, camera);
  }
  rafId = window.requestAnimationFrame(tick);

  return {
    setState(payload) {
      reduceMotion = Boolean(payload.reduceMotion);
      selectedIndex = typeof payload.selectedIndex === "number" ? payload.selectedIndex : null;
      const shakeSeq = typeof payload.shakeSeq === "number" ? payload.shakeSeq : 0;
      if (shakeSeq > lastShakeSeq) {
        lastShakeSeq = shakeSeq;
        shakeTimer = 0.55;
      }
      const isNight = payload.styleMode !== "day";
      const cards = Array.isArray(payload.cards) ? (payload.cards as Record<string, unknown>[]) : [];
      drawSlipTextures(cards, isNight);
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
      dom.removeEventListener("pointerup", onTap);
      disposeThreeHierarchy(scene);
      scene.clear();
      renderer.dispose();
      dom.remove();
    },
  };
}

export function mountWaxSeal3DScene(params: {
  readonly container: HTMLElement;
}): ObjectSceneController {
  const { container } = params;
  const w = Math.max(1, container.clientWidth || 120);
  const h = Math.max(1, container.clientHeight || 120);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, w / h, 0.1, 30);
  camera.position.set(0, 0, 4.4);

  scene.add(new HemisphereLight(0xfef3c7, 0x1e293b, 0.9));
  const key = new DirectionalLight(0xfde68a, 1.5);
  key.position.set(2.5, 3, 5);
  scene.add(key);

  const sealGroup = new Group();
  scene.add(sealGroup);

  const waxMat = new MeshStandardMaterial({ color: 0xa83429, roughness: 0.34, metalness: 0.18 });
  const crestMat = new MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.32, metalness: 0.45 });
  const ringMat = new MeshBasicMaterial({ color: 0xf59e0b, side: DoubleSide });

  const disc = new Mesh(new CylinderGeometry(1.06, 1.14, 0.24, 36), waxMat);
  disc.rotation.x = Math.PI / 2;
  const skirt = new Mesh(new TorusGeometry(1.08, 0.14, 12, 36), waxMat);
  const innerRing = new Mesh(new TorusGeometry(0.74, 0.035, 10, 32), crestMat);
  innerRing.position.z = 0.13;
  const barV = new Mesh(new BoxGeometry(0.08, 0.72, 0.05), crestMat);
  barV.position.z = 0.13;
  const barH = new Mesh(new BoxGeometry(0.68, 0.08, 0.05), crestMat);
  barH.position.z = 0.13;
  sealGroup.add(disc, skirt, innerRing, barV, barH);

  let progressMesh = new Mesh(new RingGeometry(1.3, 1.44, 48, 1, Math.PI / 2, 0.01), ringMat);
  scene.add(progressMesh);

  // 8 mảnh sáp tứ diện 3D vỡ tung khi khai ấn
  const shardsGroup = new Group();
  scene.add(shardsGroup);
  const shards: Array<{
    mesh: Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
  }> = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const mesh = new Mesh(new TetrahedronGeometry(0.22, 0), waxMat);
    mesh.visible = false;
    shardsGroup.add(mesh);
    shards.push({
      mesh,
      vx: Math.cos(angle) * 0.065,
      vy: Math.sin(angle) * 0.065,
      vz: 0.035,
      rx: 0.12 + (i % 3) * 0.04,
      ry: 0.14,
    });
  }

  let phase: "idle" | "holding" | "committed" = "idle";
  let holdFraction = 0;
  let burstTime = 0;
  let paused = false;
  let disposed = false;
  let rafId = 0;

  function rebuildProgressArc(fraction: number) {
    scene.remove(progressMesh);
    progressMesh.geometry.dispose();
    const theta = Math.max(0.01, Math.min(1, fraction) * Math.PI * 2);
    progressMesh = new Mesh(new RingGeometry(1.3, 1.44, 48, 1, Math.PI / 2, -theta), ringMat);
    scene.add(progressMesh);
  }

  function tick() {
    if (disposed || paused) return;
    rafId = window.requestAnimationFrame(tick);

    if (phase === "holding") {
      sealGroup.rotation.x += (0.22 - sealGroup.rotation.x) * 0.2;
      const targetScale = 0.92;
      sealGroup.scale.setScalar(sealGroup.scale.x + (targetScale - sealGroup.scale.x) * 0.2);
    } else if (phase === "committed") {
      burstTime += 0.016;
      sealGroup.scale.setScalar(1.04);
      sealGroup.rotation.x += (0 - sealGroup.rotation.x) * 0.22;
      for (const sh of shards) {
        sh.mesh.visible = true;
        sh.mesh.position.x += sh.vx;
        sh.mesh.position.y += sh.vy;
        sh.mesh.position.z += sh.vz;
        sh.mesh.rotation.x += sh.rx;
        sh.mesh.rotation.y += sh.ry;
      }
    } else {
      sealGroup.rotation.x += (0 - sealGroup.rotation.x) * 0.22;
      sealGroup.scale.setScalar(sealGroup.scale.x + (1 - sealGroup.scale.x) * 0.22);
      for (const sh of shards) {
        sh.mesh.visible = false;
        sh.mesh.position.set(0, 0, 0);
      }
    }

    renderer.render(scene, camera);
  }
  rafId = window.requestAnimationFrame(tick);

  return {
    setState(payload) {
      const nextPhase = (payload.phase as "idle" | "holding" | "committed") ?? "idle";
      const tone = String(payload.tone ?? "crimson");
      const nextFrac = typeof payload.holdFraction === "number" ? payload.holdFraction : 0;

      if (tone === "jade") {
        waxMat.color.setHex(0x2a5c55);
        ringMat.color.setHex(0x8cbab2);
      } else if (tone === "amber") {
        waxMat.color.setHex(0xc86d1f);
        ringMat.color.setHex(0xfcd34d);
      } else {
        waxMat.color.setHex(0xa83429);
        ringMat.color.setHex(0xf59e0b);
      }

      if (nextPhase === "committed" && phase !== "committed") {
        burstTime = 0;
        for (const sh of shards) {
          sh.mesh.position.set(0, 0, 0.1);
        }
      }
      phase = nextPhase;
      if (Math.abs(nextFrac - holdFraction) > 0.01) {
        holdFraction = nextFrac;
        rebuildProgressArc(holdFraction);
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
      disposeThreeHierarchy(scene);
      scene.clear();
      renderer.dispose();
      domCleanup(renderer.domElement);
    },
  };
}

function domCleanup(el: HTMLElement) {
  el.remove();
}

export function buildArtifactMesh(kind: ArtifactMeshKind, isNight: boolean): Group {
  const g = new Group();
  const goldMat = new MeshStandardMaterial({ color: 0xc99b56, metalness: 0.78, roughness: 0.28 });
  const lacquerMat = new MeshStandardMaterial({
    color: isNight ? 0xa83429 : 0x9a2d22,
    metalness: 0.18,
    roughness: 0.38,
  });
  const jadeMat = new MeshStandardMaterial({ color: 0x4b7f78, metalness: 0.25, roughness: 0.3 });
  const woodMat = new MeshStandardMaterial({ color: 0x5c3721, roughness: 0.62, metalness: 0.08 });
  const stoneMat = new MeshStandardMaterial({ color: 0xc4b8a5, roughness: 0.72, metalness: 0.06 });

  switch (kind) {
    case "khue-van-cac": {
      const base = new Mesh(new BoxGeometry(1.4, 0.22, 1.4), stoneMat);
      base.position.y = 0.11;
      g.add(base);
      for (const sx of [-0.45, 0.45]) {
        for (const sz of [-0.45, 0.45]) {
          const pillar = new Mesh(new CylinderGeometry(0.06, 0.07, 0.7, 8), lacquerMat);
          pillar.position.set(sx, 0.56, sz);
          g.add(pillar);
        }
      }
      const upper = new Mesh(new BoxGeometry(0.92, 0.55, 0.92), lacquerMat);
      upper.position.y = 1.15;
      const sunWindow = new Mesh(new TorusGeometry(0.18, 0.035, 10, 24), goldMat);
      sunWindow.position.set(0, 1.15, 0.48);
      const roof = new Mesh(new ConeGeometry(0.88, 0.42, 4), goldMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.62;
      g.add(upper, sunWindow, roof);
      break;
    }
    case "den-long-hoi-an": {
      const pts = [
        new Vector2(0.01, -0.7),
        new Vector2(0.32, -0.6),
        new Vector2(0.72, 0),
        new Vector2(0.32, 0.6),
        new Vector2(0.01, 0.7),
      ];
      const body = new Mesh(
        new LatheGeometry(pts, 18),
        new MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0x92400e,
          emissiveIntensity: 0.55,
          roughness: 0.42,
        }),
      );
      body.position.y = 0.95;
      const capTop = new Mesh(new CylinderGeometry(0.34, 0.36, 0.12, 16), goldMat);
      capTop.position.y = 1.62;
      const capBot = new Mesh(new CylinderGeometry(0.34, 0.28, 0.12, 16), goldMat);
      capBot.position.y = 0.28;
      const tassel = new Mesh(new ConeGeometry(0.09, 0.32, 10), lacquerMat);
      tassel.rotation.x = Math.PI;
      tassel.position.y = 0.06;
      g.add(body, capTop, capBot, tassel);
      break;
    }
    case "hai-dang-bien-dao": {
      const rock = new Mesh(new CylinderGeometry(0.78, 0.96, 0.28, 9), stoneMat);
      rock.position.y = 0.14;
      const tower = new Mesh(new CylinderGeometry(0.28, 0.46, 1.25, 8), stoneMat);
      tower.position.y = 0.9;
      const stripe = new Mesh(new CylinderGeometry(0.35, 0.39, 0.28, 8), lacquerMat);
      stripe.position.y = 0.9;
      const lamp = new Mesh(
        new CylinderGeometry(0.26, 0.26, 0.26, 8),
        new MeshBasicMaterial({ color: 0xfef08a }),
      );
      lamp.position.y = 1.65;
      const roof = new Mesh(new ConeGeometry(0.34, 0.28, 8), lacquerMat);
      roof.position.y = 1.92;
      g.add(rock, tower, stripe, lamp, roof);
      break;
    }
    case "trong-dong-co": {
      const pts = [
        new Vector2(0.58, 0),
        new Vector2(0.52, 0.3),
        new Vector2(0.42, 0.65),
        new Vector2(0.68, 0.95),
        new Vector2(0.72, 1.15),
        new Vector2(0.01, 1.15),
      ];
      const drum = new Mesh(new LatheGeometry(pts, 28), goldMat);
      const star = new Mesh(new RingGeometry(0.18, 0.56, 12), lacquerMat);
      star.rotation.x = -Math.PI / 2;
      star.position.y = 1.16;
      g.add(drum, star);
      break;
    }
    case "an-trien-hoang-thanh": {
      const block = new Mesh(new BoxGeometry(1.15, 0.42, 1.15), jadeMat);
      block.position.y = 0.21;
      const arch = new Mesh(new TorusGeometry(0.36, 0.11, 12, 24, Math.PI), goldMat);
      arch.position.y = 0.42;
      const orb = new Mesh(new SphereGeometry(0.16, 14, 14), goldMat);
      orb.position.y = 0.82;
      g.add(block, arch, orb);
      break;
    }
    case "non-la-bai-tho": {
      const hat = new Mesh(new ConeGeometry(0.95, 0.68, 28, 1, true), new MeshStandardMaterial({
        color: 0xe6d3a7,
        side: DoubleSide,
        roughness: 0.7,
      }));
      hat.position.y = 0.64;
      const brim = new Mesh(new TorusGeometry(0.95, 0.03, 8, 32), goldMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 0.3;
      const ribbon = new Mesh(new TorusGeometry(0.32, 0.03, 8, 24, Math.PI), jadeMat);
      ribbon.rotation.z = Math.PI;
      ribbon.position.y = 0.45;
      g.add(hat, brim, ribbon);
      break;
    }
    case "gom-bien-hoa": {
      const pts = [
        new Vector2(0.01, 0),
        new Vector2(0.36, 0.02),
        new Vector2(0.58, 0.52),
        new Vector2(0.46, 0.96),
        new Vector2(0.24, 1.25),
        new Vector2(0.34, 1.48),
      ];
      const vase = new Mesh(new LatheGeometry(pts, 28), jadeMat);
      const collar = new Mesh(new TorusGeometry(0.26, 0.035, 10, 24), goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.24;
      g.add(vase, collar);
      break;
    }
    case "xuong-ba-la": {
      const hull = new Mesh(new CylinderGeometry(0.24, 0.12, 1.8, 10), woodMat);
      hull.rotation.z = Math.PI / 2;
      hull.scale.set(0.65, 1, 1.45);
      hull.position.y = 0.25;
      const cabin = new Mesh(new CylinderGeometry(0.22, 0.22, 0.65, 12, 1, false, 0, Math.PI), stoneMat);
      cabin.rotation.z = Math.PI / 2;
      cabin.position.y = 0.38;
      const lamp = new Mesh(new SphereGeometry(0.11, 12, 12), goldMat);
      lamp.position.set(0.74, 0.5, 0);
      g.add(hull, cabin, lamp);
      break;
    }
    case "dan-da-tay-nguyen": {
      const frame = new Mesh(new BoxGeometry(1.5, 0.18, 0.65), woodMat);
      frame.position.y = 0.12;
      g.add(frame);
      for (let i = 0; i < 6; i += 1) {
        const len = 0.88 - i * 0.08;
        const bar = new Mesh(new BoxGeometry(0.16, 0.09, len), stoneMat);
        bar.position.set(-0.52 + i * 0.21, 0.28, 0);
        g.add(bar);
      }
      break;
    }
    case "ngoi-am-duong": {
      for (let i = -1; i <= 1; i += 1) {
        const tile = new Mesh(
          new CylinderGeometry(0.26, 0.26, 1.15, 14, 1, true, 0, Math.PI),
          i === 0 ? jadeMat : lacquerMat,
        );
        tile.rotation.x = Math.PI / 2;
        tile.rotation.z = i === 0 ? Math.PI : 0;
        tile.position.set(i * 0.34, 0.42, 0);
        g.add(tile);
      }
      break;
    }
    case "thap-cham-kalan": {
      const t1 = new Mesh(new BoxGeometry(1.05, 0.72, 1.05), lacquerMat);
      t1.position.y = 0.36;
      const t2 = new Mesh(new BoxGeometry(0.74, 0.52, 0.74), lacquerMat);
      t2.position.y = 0.98;
      const t3 = new Mesh(new BoxGeometry(0.46, 0.38, 0.46), goldMat);
      t3.position.y = 1.43;
      const spire = new Mesh(new ConeGeometry(0.22, 0.32, 4), goldMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = 1.78;
      g.add(t1, t2, t3, spire);
      break;
    }
    case "ong-que-son-mai": {
      const cyl = new Mesh(new CylinderGeometry(0.42, 0.38, 1.25, 24), woodMat);
      cyl.position.y = 0.64;
      const band = new Mesh(new TorusGeometry(0.42, 0.035, 10, 28), goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.15;
      g.add(cyl, band);
      for (let i = -1; i <= 1; i += 1) {
        const slip = new Mesh(new BoxGeometry(0.14, 0.95, 0.03), goldMat);
        slip.position.set(i * 0.14, 1.28, 0);
        slip.rotation.z = -i * 0.16;
        g.add(slip);
      }
      break;
    }
  }
  return g;
}

export function mountArtifact3DScene(params: {
  readonly container: HTMLElement;
}): ObjectSceneController {
  const { container } = params;
  const w = Math.max(1, container.clientWidth || 280);
  const h = Math.max(1, container.clientHeight || 280);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, w / h, 0.1, 40);
  camera.position.set(0, 1.45, 4.3);
  camera.lookAt(0, 0.65, 0);

  scene.add(new HemisphereLight(0xfef3c7, 0x1e293b, 0.85));
  const oilLamp = new PointLight(0xf59e0b, 2.1, 10);
  oilLamp.position.set(1.8, 2.4, 2.2);
  scene.add(oilLamp);
  const rim = new DirectionalLight(0x8cbab2, 0.9);
  rim.position.set(-3, 2, -2.5);
  scene.add(rim);

  const stageGroup = new Group();
  scene.add(stageGroup);

  const plinthMat = new MeshStandardMaterial({ color: 0x161a22, roughness: 0.35, metalness: 0.35 });
  const plinthTrim = new MeshStandardMaterial({ color: 0xc99b56, roughness: 0.28, metalness: 0.78 });
  const plinth = new Mesh(new CylinderGeometry(1.22, 1.32, 0.22, 36), plinthMat);
  plinth.position.y = -0.11;
  const trim = new Mesh(new TorusGeometry(1.24, 0.03, 10, 36), plinthTrim);
  trim.rotation.x = Math.PI / 2;
  stageGroup.add(plinth, trim);

  let artifactGroup: Object3D | null = null;
  let currentKind: ArtifactMeshKind = "den-long-hoi-an";
  let currentNight = true;
  let rotY = 0;
  let rotX = 0.08;
  let zoomDist = 4.3;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let pinchDist = 0;
  let reduceMotion = false;
  let paused = false;
  let disposed = false;
  let rafId = 0;

  function rebuildArtifact() {
    if (artifactGroup) {
      disposeThreeHierarchy(artifactGroup);
      stageGroup.remove(artifactGroup);
    }
    artifactGroup = buildArtifactMesh(currentKind, currentNight);
    stageGroup.add(artifactGroup);
  }
  rebuildArtifact();

  const dom = renderer.domElement;
  let ptrs: Array<{ id: number; x: number; y: number }> = [];
  const onDown = (e: PointerEvent) => {
    ptrs.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
    if (ptrs.length === 1) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    } else if (ptrs.length === 2 && ptrs[0] && ptrs[1]) {
      dragging = false;
      pinchDist = Math.max(10, Math.hypot(ptrs[1].x - ptrs[0].x, ptrs[1].y - ptrs[0].y));
    }
  };
  const onMove = (e: PointerEvent) => {
    const idx = ptrs.findIndex((p) => p.id === e.pointerId);
    if (idx >= 0) ptrs[idx] = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (ptrs.length === 2 && ptrs[0] && ptrs[1]) {
      const d = Math.max(10, Math.hypot(ptrs[1].x - ptrs[0].x, ptrs[1].y - ptrs[0].y));
      zoomDist = MathUtils.clamp(zoomDist * (pinchDist / d), 2.5, 6.8);
      pinchDist = d;
      camera.position.set(0, 1.45 * (zoomDist / 4.3), zoomDist);
      camera.lookAt(0, 0.65, 0);
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    rotY += dx * 0.014;
    rotX = MathUtils.clamp(rotX + dy * 0.008, -0.35, 0.45);
  };
  const onUp = (e: PointerEvent) => {
    ptrs = ptrs.filter((p) => p.id !== e.pointerId);
    if (ptrs.length === 0) dragging = false;
  };
  dom.addEventListener("pointerdown", onDown);
  dom.addEventListener("pointermove", onMove);
  dom.addEventListener("pointerup", onUp);
  dom.addEventListener("pointercancel", onUp);

  function tick() {
    if (disposed || paused) return;
    rafId = window.requestAnimationFrame(tick);
    if (!dragging && !reduceMotion) {
      rotY += 0.007;
    }
    stageGroup.rotation.y = rotY;
    stageGroup.rotation.x = rotX;
    renderer.render(scene, camera);
  }
  rafId = window.requestAnimationFrame(tick);

  return {
    setState(payload) {
      reduceMotion = Boolean(payload.reduceMotion);
      const nextKind = (payload.meshKind as ArtifactMeshKind) ?? currentKind;
      const nextNight = payload.styleMode !== "day";
      if (nextKind !== currentKind || nextNight !== currentNight) {
        currentKind = nextKind;
        currentNight = nextNight;
        rebuildArtifact();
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
