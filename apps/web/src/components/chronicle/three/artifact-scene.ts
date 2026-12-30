import type { ArtifactMeshKind } from "@nghe-ke/shared";
import * as THREE from "three";
import { disposeThreeHierarchy, type ThreeSceneContext, type ThreeSceneHandle } from "./ThreeCanvasHost";

export interface ArtifactSceneState {
  readonly meshKind: ArtifactMeshKind;
  readonly standTier: "lacquer" | "bronze" | "jade";
  readonly unlocked: boolean;
  readonly reducedMotion: boolean;
}

function buildArtifactMesh(meshKind: ArtifactMeshKind, unlocked: boolean): THREE.Group {
  const root = new THREE.Group();
  const desat = (hex: number) => {
    if (unlocked) return hex;
    const c = new THREE.Color(hex);
    const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    return new THREE.Color(l * 0.72, l * 0.75, l * 0.82).getHex();
  };

  const goldMat = new THREE.MeshStandardMaterial({
    color: desat(0xd4a359),
    metalness: unlocked ? 0.78 : 0.25,
    roughness: unlocked ? 0.26 : 0.6,
  });
  const sonTaMat = new THREE.MeshStandardMaterial({
    color: desat(0xa83429),
    metalness: 0.22,
    roughness: unlocked ? 0.34 : 0.62,
  });
  const lacquerMat = new THREE.MeshStandardMaterial({
    color: desat(0x26201c),
    metalness: 0.2,
    roughness: 0.36,
  });
  const chamMat = new THREE.MeshStandardMaterial({
    color: desat(0x2a5c55),
    metalness: 0.25,
    roughness: unlocked ? 0.32 : 0.62,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: desat(0xc98a3a),
    emissive: unlocked ? 0x9e3b28 : 0x1d1815,
    emissiveIntensity: unlocked ? 0.85 : 0.08,
    roughness: 0.3,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: desat(0xdcd3c1),
    metalness: 0.08,
    roughness: 0.64,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: desat(0x9a4f2d),
    metalness: 0.08,
    roughness: 0.68,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: desat(0x5a3b24),
    metalness: 0.1,
    roughness: 0.56,
  });

  switch (meshKind) {
    case "khue-van-cac": {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.3), stoneMat);
      base.position.y = 0.08;
      root.add(base);
      const colGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.68, 12);
      for (const sx of [-0.4, 0.4]) {
        for (const sz of [-0.4, 0.4]) {
          const col = new THREE.Mesh(colGeo, sonTaMat);
          col.position.set(sx, 0.5, sz);
          root.add(col);
        }
      }
      const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.26, 4), terracottaMat);
      lowerRoof.rotation.y = Math.PI / 4;
      lowerRoof.position.y = 0.94;
      root.add(lowerRoof);

      const upperBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.46, 0.66), sonTaMat);
      upperBox.position.y = 1.24;
      root.add(upperBox);

      const sunWindow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 24), warmGlowMat);
      sunWindow.rotation.x = Math.PI / 2;
      sunWindow.position.y = 1.24;
      root.add(sunWindow);

      const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.34, 4), goldMat);
      upperRoof.rotation.y = Math.PI / 4;
      upperRoof.position.y = 1.64;
      root.add(upperRoof);
      break;
    }

    case "den-long-hoi-an": {
      const bodyGeo = new THREE.SphereGeometry(0.56, 28, 24);
      bodyGeo.scale(1, 1.25, 1);
      const body = new THREE.Mesh(bodyGeo, warmGlowMat);
      body.position.y = 0.95;
      root.add(body);

      const capGeo = new THREE.CylinderGeometry(0.26, 0.3, 0.1, 24);
      const topCap = new THREE.Mesh(capGeo, lacquerMat);
      topCap.position.y = 1.66;
      const botCap = new THREE.Mesh(capGeo, lacquerMat);
      botCap.position.y = 0.25;
      root.add(topCap, botCap);

      for (let i = 0; i < 6; i += 1) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.015, 8, 32), goldMat);
        rib.rotation.y = (i / 6) * Math.PI;
        rib.scale.set(1, 1.25, 1);
        rib.position.y = 0.95;
        root.add(rib);
      }

      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.26, 12), sonTaMat);
      tassel.position.y = 0.09;
      root.add(tassel);
      break;
    }

    case "hai-dang-bien-dao": {
      const wave = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 12, 36), chamMat);
      wave.rotation.x = Math.PI / 2;
      wave.position.y = 0.06;
      root.add(wave);

      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.28, 24), stoneMat);
      tower.position.y = 0.72;
      root.add(tower);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.24, 24), sonTaMat);
      band.position.y = 0.96;
      root.add(band);

      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.08, 24), lacquerMat);
      gallery.position.y = 1.38;
      root.add(gallery);

      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 16), warmGlowMat);
      lantern.position.y = 1.54;
      root.add(lantern);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 16), goldMat);
      cap.position.y = 1.75;
      root.add(cap);
      break;
    }

    case "trong-dong-co": {
      const pts = [
        new THREE.Vector2(0.56, 0.0),
        new THREE.Vector2(0.46, 0.38),
        new THREE.Vector2(0.42, 0.65),
        new THREE.Vector2(0.66, 1.05),
        new THREE.Vector2(0.68, 1.15),
        new THREE.Vector2(0.0, 1.15),
      ];
      const drum = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), goldMat);
      root.add(drum);

      const starGeo = new THREE.RingGeometry(0.24, 0.56, 12);
      starGeo.rotateX(-Math.PI / 2);
      const starRing = new THREE.Mesh(starGeo, lacquerMat);
      starRing.position.y = 1.155;
      root.add(starRing);

      const handleGeo = new THREE.TorusGeometry(0.11, 0.025, 8, 16);
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        const h = new THREE.Mesh(handleGeo, goldMat);
        h.position.set(Math.cos(a) * 0.54, 0.78, Math.sin(a) * 0.54);
        h.rotation.y = -a + Math.PI / 2;
        root.add(h);
      }
      break;
    }

    case "an-trien-hoang-thanh": {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.36, 0.98), goldMat);
      base.position.y = 0.18;
      root.add(base);
      const mid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.76), sonTaMat);
      mid.position.y = 0.45;
      root.add(mid);
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.075, 48, 12, 2, 3), goldMat);
      knot.position.y = 0.84;
      root.add(knot);
      break;
    }

    case "non-la-bai-tho": {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.92, 0.72, 36, 1, true),
        new THREE.MeshStandardMaterial({
          color: desat(0xe5d3a8),
          roughness: 0.62,
          side: THREE.DoubleSide,
        }),
      );
      cone.position.y = 0.78;
      cone.rotation.z = -0.14;
      root.add(cone);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.02, 10, 36), woodMat);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.y = -0.14;
      rim.position.y = 0.42;
      root.add(rim);

      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 24, Math.PI), sonTaMat);
      strap.rotation.z = Math.PI;
      strap.position.y = 0.42;
      root.add(strap);
      break;
    }

    case "gom-bien-hoa": {
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.34, 0.0),
        new THREE.Vector2(0.56, 0.45),
        new THREE.Vector2(0.54, 0.92),
        new THREE.Vector2(0.26, 1.24),
        new THREE.Vector2(0.32, 1.46),
        new THREE.Vector2(0.25, 1.46),
      ];
      const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), chamMat);
      root.add(vase);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 10, 32), goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.45;
      root.add(collar);
      break;
    }

    case "xuong-ba-la": {
      const hullGeo = new THREE.CylinderGeometry(0.36, 0.24, 1.75, 12, 1, false, 0, Math.PI);
      hullGeo.rotateZ(Math.PI / 2);
      hullGeo.rotateX(Math.PI);
      const hull = new THREE.Mesh(hullGeo, woodMat);
      hull.position.y = 0.42;
      hull.scale.set(1, 0.65, 1);
      root.add(hull);

      for (const xPos of [-0.36, 0, 0.36]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.42), goldMat);
        seat.position.set(xPos, 0.44, 0);
        root.add(seat);
      }

      const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), woodMat);
      paddle.position.set(0.25, 0.52, 0.28);
      paddle.rotation.set(0.4, 0, 0.95);
      root.add(paddle);
      break;
    }

    case "dan-da-tay-nguyen": {
      for (const sx of [-0.62, 0.62]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), woodMat);
        post.position.set(sx, 0.36, 0);
        root.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.08), woodMat);
      rail.position.y = 0.58;
      root.add(rail);

      for (let i = 0; i < 7; i += 1) {
        const len = 0.84 - i * 0.065;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, len), lacquerMat);
        bar.position.set(-0.48 + i * 0.16, 0.66, 0);
        root.add(bar);
      }
      break;
    }

    case "ngoi-am-duong": {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.86), woodMat);
      beam.position.y = 0.24;
      beam.rotation.x = 0.24;
      root.add(beam);

      for (let i = -2; i <= 2; i += 1) {
        const tileGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.92, 16, 1, true, 0, Math.PI);
        tileGeo.rotateX(Math.PI / 2);
        const tile = new THREE.Mesh(tileGeo, terracottaMat);
        tile.position.set(i * 0.24, 0.36, 0);
        tile.rotation.x = 0.24;
        if (i % 2 === 0) tile.rotation.z = Math.PI;
        root.add(tile);
      }
      break;
    }

    case "thap-cham-kalan": {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.22, 1.16), stoneMat);
      plinth.position.y = 0.11;
      root.add(plinth);
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.66, 0.86), terracottaMat);
      t1.position.y = 0.55;
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.64), terracottaMat);
      t2.position.y = 1.09;
      const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), terracottaMat);
      t3.position.y = 1.46;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 4), goldMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = 1.77;
      root.add(t1, t2, t3, spire);
      break;
    }

    case "ong-que-son-mai": {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.35, 1.16, 32), lacquerMat);
      tube.position.y = 0.58;
      root.add(tube);
      for (const yPos of [0.18, 0.62, 1.08]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 10, 32), goldMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = yPos;
        root.add(band);
      }
      for (let i = -1; i <= 1; i += 1) {
        const slip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.03), warmGlowMat);
        slip.position.set(i * 0.14, 1.24 + (i === 0 ? 0.08 : 0), i * 0.04);
        slip.rotation.z = -i * 0.18;
        root.add(slip);
      }
      break;
    }
  }

  return root;
}

export function createArtifactScene(
  ctx: ThreeSceneContext,
  initialState: ArtifactSceneState,
): ThreeSceneHandle<ArtifactSceneState> {
  let state = initialState;
  let zoomDist = 4.6;
  ctx.camera.position.set(0, 1.45, zoomDist);
  ctx.camera.lookAt(0, 0.65, 0);

  const hemi = new THREE.HemisphereLight(0xf6f1e7, 0x1d1815, 1.1);
  const key = new THREE.DirectionalLight(0xffe1b5, 2.2);
  key.position.set(3.2, 4.4, 3.6);
  const rim = new THREE.DirectionalLight(0x8cbab2, 1.4);
  rim.position.set(-3.4, 2.2, -3.2);
  const oilLamp = new THREE.PointLight(0xc98a3a, 1.7, 8);
  oilLamp.position.set(1.2, 1.8, 1.8);
  ctx.scene.add(hemi, key, rim, oilLamp);

  const turntable = new THREE.Group();
  ctx.scene.add(turntable);

  // Lacquer/bronze/jade plinth
  const standMat = new THREE.MeshStandardMaterial({
    color: 0x1d1815,
    metalness: 0.4,
    roughness: 0.35,
  });
  const standRimMat = new THREE.MeshStandardMaterial({
    color: 0xc99b56,
    metalness: 0.8,
    roughness: 0.25,
  });

  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.3, 0.24, 48), standMat);
  plinthBase.position.y = -0.12;
  const plinthRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 12, 48), standRimMat);
  plinthRim.rotation.x = Math.PI / 2;
  plinthRim.position.y = 0.0;
  turntable.add(plinthBase, plinthRim);

  let artifactGroup: THREE.Group | null = null;
  let modelKey = "";

  const rebuildArtifact = (next: ArtifactSceneState) => {
    const standColors = {
      lacquer: 0x26201c,
      bronze: 0x6b4b22,
      jade: 0x224843,
    } as const;
    standMat.color.setHex(standColors[next.standTier]);
    oilLamp.intensity = next.unlocked ? 1.8 : 0.7;

    const nextKey = `${next.meshKind}:${next.unlocked ? "1" : "0"}`;
    if (nextKey === modelKey) return;
    modelKey = nextKey;

    if (artifactGroup) {
      turntable.remove(artifactGroup);
      disposeThreeHierarchy(artifactGroup);
    }
    artifactGroup = buildArtifactMesh(next.meshKind, next.unlocked);
    turntable.add(artifactGroup);
  };

  rebuildArtifact(initialState);

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rotY = 0.45;
  let rotX = 0.08;

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    dragging = true;
    lastX = ev.clientX;
    lastY = ev.clientY;
    try {
      ctx.canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!dragging) return;
    const dx = ev.clientX - lastX;
    const dy = ev.clientY - lastY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    rotY += dx * 0.012;
    rotX = Math.max(-0.35, Math.min(0.45, rotX + dy * 0.008));
    ctx.requestRender();
  };

  const onPointerUp = (ev: PointerEvent) => {
    dragging = false;
    try {
      ctx.canvas.releasePointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
  };

  const onWheel = (ev: WheelEvent) => {
    ev.preventDefault();
    zoomDist = Math.max(3.1, Math.min(6.4, zoomDist + ev.deltaY * 0.003));
    ctx.camera.position.set(0, 1.45, zoomDist);
    ctx.camera.lookAt(0, 0.65, 0);
    ctx.requestRender();
  };

  ctx.canvas.addEventListener("pointerdown", onPointerDown);
  ctx.canvas.addEventListener("pointermove", onPointerMove);
  ctx.canvas.addEventListener("pointerup", onPointerUp);
  ctx.canvas.addEventListener("pointercancel", onPointerUp);
  ctx.canvas.addEventListener("wheel", onWheel, { passive: false });

  return {
    update: (next) => {
      state = next;
      rebuildArtifact(next);
    },
    renderFrame: () => {
      if (!dragging && !state.reducedMotion) {
        rotY += 0.006;
      }
      turntable.rotation.y = rotY;
      turntable.rotation.x = rotX;
      return !state.reducedMotion;
    },
    dispose: () => {
      ctx.canvas.removeEventListener("pointerdown", onPointerDown);
      ctx.canvas.removeEventListener("pointermove", onPointerMove);
      ctx.canvas.removeEventListener("pointerup", onPointerUp);
      ctx.canvas.removeEventListener("pointercancel", onPointerUp);
      ctx.canvas.removeEventListener("wheel", onWheel);
    },
  };
}
