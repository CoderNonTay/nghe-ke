/**
 * Nghe Kể — Stylized Game Map 3D Architectural Builders (Hướng B: Monument Valley / Bump)
 * Handcrafted flat-shaded matte low-poly geometry (NO primitive stacked cones, NO blurry AI glow).
 * Designed for 1:1 drop-in replacement with Blender `.glb` exports once TTS GPU training finishes.
 */
(function (global) {
  "use strict";

  const PALETTES = {
    day: {
      limestone: 0xf0e7d4,
      limestoneDark: 0xd2c4aa,
      sandstone: 0xdcc49e,
      terracotta: 0xb23e2e,
      terracottaDark: 0x872b20,
      vermilion: 0xc23e30,
      brass: 0xc98c32,
      chamWater: 0x2a5c55,
      chamLight: 0x4f8a82,
      moss: 0x4b7c6d,
      mossDark: 0x355b50,
      treeLight: 0x7aa68d,
      treeMid: 0x52826e,
      treeDark: 0x3c6456,
      trunk: 0x6f5542,
      hearth: 0xeba63e,
      cathedralStone: 0xd8cfc0,
      cathedralRoof: 0x7b5a49,
      gateBrick: 0xcf9b6d,
      white: 0xf7f3e8,
      shadow: 0x1e2c2a,
    },
    night: {
      limestone: 0xd0c6b3,
      limestoneDark: 0xa49b89,
      sandstone: 0xbba88a,
      terracotta: 0xbe4839,
      terracottaDark: 0x842e24,
      vermilion: 0xcf4c3d,
      brass: 0xdfa74f,
      chamWater: 0x1d4a46,
      chamLight: 0x6ba69d,
      moss: 0x38665c,
      mossDark: 0x244640,
      treeLight: 0x4d8277,
      treeMid: 0x38665e,
      treeDark: 0x284d48,
      trunk: 0x604d3f,
      hearth: 0xf6b84c,
      cathedralStone: 0x9aa2ad,
      cathedralRoof: 0x4e5868,
      gateBrick: 0xb38c67,
      white: 0xe6e1d7,
      shadow: 0x070a0d,
    },
  };

  function matteMat(THREE, hex, extra) {
    return new THREE.MeshStandardMaterial(
      Object.assign(
        {
          color: hex,
          roughness: 0.86,
          metalness: 0.04,
          flatShading: true,
        },
        extra || {},
      ),
    );
  }

  /**
   * Sculpted Vietnamese curved pagoda roof (mái đao cong) with upturned corner eaves and ridge beam.
   */
  function createVietnameseRoof(THREE, width, depth, height, overhang, roofMat, ridgeMat) {
    const g = new THREE.Group();
    const w0 = width / 2 + overhang;
    const d0 = depth / 2 + overhang;
    const w1 = width * 0.24;
    const d1 = depth * 0.14;
    const midY = height * 0.48;
    const eaveLift = Math.max(0.45, overhang * 0.44);

    const geom = new THREE.BufferGeometry();
    const verts = [];
    const pushQuad = (a, b, c, d) => {
      verts.push(...a, ...b, ...c, ...a, ...c, ...d);
    };

    const oFL = [-w0, eaveLift, d0];
    const oFR = [w0, eaveLift, d0];
    const oBR = [w0, eaveLift, -d0];
    const oBL = [-w0, eaveLift, -d0];
    const oFM = [0, 0, d0 * 0.94];
    const oBM = [0, 0, -d0 * 0.94];
    const oLM = [-w0 * 0.94, 0, 0];
    const oRM = [w0 * 0.94, 0, 0];

    const mFL = [-w0 * 0.62, midY, d0 * 0.62];
    const mFR = [w0 * 0.62, midY, d0 * 0.62];
    const mBR = [w0 * 0.62, midY, -d0 * 0.62];
    const mBL = [-w0 * 0.62, midY, -d0 * 0.62];
    const mFM = [0, midY, d0 * 0.6];
    const mBM = [0, midY, -d0 * 0.6];
    const mLM = [-w0 * 0.6, midY, 0];
    const mRM = [w0 * 0.6, midY, 0];

    const tFL = [-w1, height, d1];
    const tFR = [w1, height, d1];
    const tBR = [w1, height, -d1];
    const tBL = [-w1, height, -d1];

    pushQuad(oFL, oFM, mFM, mFL);
    pushQuad(oFM, oFR, mFR, mFM);
    pushQuad(oFR, oRM, mRM, mFR);
    pushQuad(oRM, oBR, mBR, mRM);
    pushQuad(oBR, oBM, mBM, mBR);
    pushQuad(oBM, oBL, mBL, mBM);
    pushQuad(oBL, oLM, mLM, mBL);
    pushQuad(oLM, oFL, mFL, mLM);

    pushQuad(mFL, mFM, tFL, tFL);
    pushQuad(mFM, mFR, tFR, tFL);
    pushQuad(mFR, mRM, tFR, tFR);
    pushQuad(mRM, mBR, tBR, tFR);
    pushQuad(mBR, mBM, tBR, tBR);
    pushQuad(mBM, mBL, tBL, tBR);
    pushQuad(mBL, mLM, tBL, tBL);
    pushQuad(mLM, mFL, tFL, tBL);

    pushQuad(tFL, tFR, tBR, tBL);

    geom.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geom.computeVertexNormals();
    g.add(new THREE.Mesh(geom, roofMat));

    const soffit = new THREE.Mesh(
      new THREE.BoxGeometry(width + overhang * 0.85, 0.38, depth + overhang * 0.85),
      ridgeMat,
    );
    soffit.position.y = 0.05;
    g.add(soffit);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w1 * 2.35, 0.48, Math.max(0.38, d1 * 1.6)), ridgeMat);
    ridge.position.y = height + 0.14;
    g.add(ridge);

    return g;
  }

  function createArchedWallPanel(THREE, span, height, thickness, archCount, mat) {
    const shape = new THREE.Shape();
    const hw = span / 2;
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, height);
    shape.lineTo(-hw, height);
    shape.closePath();

    const margin = span * 0.12;
    const usable = span - margin * 2;
    const gap = usable * 0.14;
    const archW = (usable - gap * (archCount - 1)) / archCount;
    const archR = archW / 2;
    const archH = height * 0.52;

    for (let i = 0; i < archCount; i++) {
      const cx = -hw + margin + archR + i * (archW + gap);
      const hole = new THREE.Path();
      hole.moveTo(cx - archR, 0.15);
      hole.lineTo(cx - archR, archH);
      hole.absarc(cx, archH, archR, Math.PI, 0, true);
      hole.lineTo(cx + archR, 0.15);
      hole.closePath();
      shape.holes.push(hole);
    }

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 8,
    });
    geom.translate(0, 0, -thickness / 2);
    return new THREE.Mesh(geom, mat);
  }

  function createArchedTier(THREE, w, d, h, frontArches, sideArches, wallMat, coreMat, ledgeMat) {
    const g = new THREE.Group();
    const wallT = 0.78;

    const front = createArchedWallPanel(THREE, w, h, wallT, frontArches, wallMat);
    front.position.z = d / 2 - wallT / 2;
    const back = createArchedWallPanel(THREE, w, h, wallT, frontArches, wallMat);
    back.position.z = -d / 2 + wallT / 2;

    const left = createArchedWallPanel(THREE, d, h, wallT, sideArches, wallMat);
    left.rotation.y = Math.PI / 2;
    left.position.x = -w / 2 + wallT / 2;
    const right = createArchedWallPanel(THREE, d, h, wallT, sideArches, wallMat);
    right.rotation.y = Math.PI / 2;
    right.position.x = w / 2 - wallT / 2;

    const core = new THREE.Mesh(new THREE.BoxGeometry(w - wallT * 2.1, h - 0.5, d - wallT * 2.1), coreMat);
    core.position.y = (h - 0.5) / 2 + 0.15;

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.95, 0.48, d + 0.95), ledgeMat);
    cornice.position.y = h + 0.12;

    g.add(front, back, left, right, core, cornice);
    return g;
  }

  function buildThapRua(THREE, theme) {
    const p = PALETTES[theme];
    const g = new THREE.Group();

    const stoneMat = matteMat(THREE, p.limestone);
    const stoneDarkMat = matteMat(THREE, p.limestoneDark);
    const roofMat = matteMat(THREE, p.terracotta);
    const ridgeMat = matteMat(THREE, p.terracottaDark);
    const mossMat = matteMat(THREE, p.moss);
    const mossDarkMat = matteMat(THREE, p.mossDark);
    const hearthMat = matteMat(THREE, p.hearth, {
      emissive: p.hearth,
      emissiveIntensity: theme === "night" ? 0.65 : 0.18,
    });

    // Crisp Monument Valley concentric water ripples
    [
      [18.2, 19.6, 0.36],
      [22.4, 23.4, 0.2],
    ].forEach(([r1, r2, op]) => {
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(r1, r2, 28),
        new THREE.MeshBasicMaterial({
          color: p.chamLight,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: theme === "night" ? op + 0.1 : op,
        }),
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = 0.25;
      g.add(ripple);
    });

    const baseRim = new THREE.Mesh(new THREE.CylinderGeometry(16.4, 17.8, 1.5, 10), mossDarkMat);
    baseRim.position.y = 0.75;
    const grassTop = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 15.8, 1.2, 10), mossMat);
    grassTop.position.y = 2.0;
    const stonePlinth = new THREE.Mesh(new THREE.BoxGeometry(15.4, 1.5, 11.6), stoneDarkMat);
    stonePlinth.position.y = 3.2;
    const steps = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.0, 2.5), stoneMat);
    steps.position.set(0, 2.9, 6.3);
    g.add(baseRim, grassTop, stonePlinth, steps);

    const t1 = createArchedTier(THREE, 12.8, 9.0, 6.6, 3, 2, stoneMat, hearthMat, stoneDarkMat);
    t1.position.y = 3.9;
    const r1 = createVietnameseRoof(THREE, 12.8, 9.0, 2.2, 2.0, roofMat, ridgeMat);
    r1.position.y = 10.6;
    g.add(t1, r1);

    const t2 = createArchedTier(THREE, 9.4, 6.6, 5.4, 3, 2, stoneMat, hearthMat, stoneDarkMat);
    t2.position.y = 12.5;
    const r2 = createVietnameseRoof(THREE, 9.4, 6.6, 1.9, 1.55, roofMat, ridgeMat);
    r2.position.y = 18.0;
    g.add(t2, r2);

    const t3 = createArchedTier(THREE, 5.6, 4.6, 4.0, 1, 1, stoneMat, hearthMat, stoneDarkMat);
    t3.position.y = 19.7;
    const r3 = createVietnameseRoof(THREE, 5.6, 4.6, 2.6, 1.4, roofMat, ridgeMat);
    r3.position.y = 23.8;
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), matteMat(THREE, p.brass, { metalness: 0.25 }));
    finial.position.y = 27.2;
    g.add(t3, r3, finial);

    const shrubMat = matteMat(THREE, p.treeMid);
    [
      [-10.4, 2.7, 4.4, 2.1],
      [10.0, 2.6, -3.6, 1.9],
      [-9.6, 2.6, -4.8, 1.8],
      [9.4, 2.6, 4.6, 1.6],
    ].forEach(([sx, sy, sz, sr]) => {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(sr, 0), shrubMat);
      bush.position.set(sx, sy + sr * 0.5, sz);
      bush.scale.set(1.1, 0.85, 1.1);
      g.add(bush);
    });

    return g;
  }

  function buildNgocSonAndTheHuc(THREE, theme) {
    const p = PALETTES[theme];
    const g = new THREE.Group();

    const vermMat = matteMat(THREE, p.vermilion);
    const roofMat = matteMat(THREE, p.terracotta);
    const ridgeMat = matteMat(THREE, p.terracottaDark);
    const stoneMat = matteMat(THREE, p.limestone);
    const stoneDarkMat = matteMat(THREE, p.limestoneDark);
    const mossMat = matteMat(THREE, p.moss);
    const brassMat = matteMat(THREE, p.brass);
    const hearthMat = matteMat(THREE, p.hearth, {
      emissive: p.hearth,
      emissiveIntensity: theme === "night" ? 0.58 : 0.14,
    });

    const isletBase = new THREE.Mesh(new THREE.CylinderGeometry(24.5, 26.5, 1.9, 12), matteMat(THREE, p.mossDark));
    isletBase.position.y = 0.95;
    const isletTop = new THREE.Mesh(new THREE.CylinderGeometry(22.0, 23.5, 1.2, 12), mossMat);
    isletTop.position.y = 2.4;
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(20.5, 1.5, 18.5), stoneDarkMat);
    terrace.position.set(-2, 3.5, 0);
    g.add(isletBase, isletTop, terrace);

    const hallBase = new THREE.Mesh(new THREE.BoxGeometry(15.4, 5.4, 11.4), stoneMat);
    hallBase.position.set(-2, 6.9, 0);
    const doorway = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 11.7), hearthMat);
    doorway.position.set(-2, 6.1, 0);
    const hallRoof1 = createVietnameseRoof(THREE, 15.8, 11.8, 2.9, 2.3, roofMat, ridgeMat);
    hallRoof1.position.set(-2, 9.6, 0);
    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(9.4, 3.5, 6.8), vermMat);
    upperHall.position.set(-2, 13.4, 0);
    const hallRoof2 = createVietnameseRoof(THREE, 9.8, 7.0, 2.5, 1.8, roofMat, ridgeMat);
    hallRoof2.position.set(-2, 15.3, 0);
    g.add(hallBase, doorway, hallRoof1, upperHall, hallRoof2);

    const pavGroup = new THREE.Group();
    pavGroup.position.set(-2, 3.3, -13.8);
    const pavPlinth = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.2, 7.6), stoneDarkMat);
    pavPlinth.position.y = 0.6;
    pavGroup.add(pavPlinth);
    [
      [-2.6, -2.6],
      [2.6, -2.6],
      [-2.6, 2.6],
      [2.6, 2.6],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 4.6, 6), vermMat);
      col.position.set(cx, 3.3, cz);
      pavGroup.add(col);
    });
    const pavRoof = createVietnameseRoof(THREE, 7.0, 7.0, 2.4, 1.7, roofMat, ridgeMat);
    pavRoof.position.y = 5.6;
    pavGroup.add(pavRoof);
    g.add(pavGroup);

    const bridgeGroup = new THREE.Group();
    const spanLen = 52;
    const segments = 15;
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const tm = (t0 + t1) / 2;
      const x0 = 18 + t0 * spanLen;
      const x1 = 18 + t1 * spanLen;
      const xm = (x0 + x1) / 2;
      const archY = 2.6 + Math.sin(tm * Math.PI) * 3.8;
      const curveZ = Math.sin(tm * Math.PI) * 5.2;
      const segLen = Math.hypot(x1 - x0, (Math.sin(t1 * Math.PI) - Math.sin(t0 * Math.PI)) * 5.2) + 0.4;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.72, 4.6), vermMat);
      deck.position.set(xm, archY, curveZ);
      const slope = Math.cos(tm * Math.PI) * 0.24;
      deck.rotation.z = slope;
      bridgeGroup.add(deck);

      [-2.05, 2.05].forEach((rz) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 1.15, 0.36), vermMat);
        rail.position.set(xm, archY + 0.9, curveZ + rz);
        rail.rotation.z = slope;
        bridgeGroup.add(rail);
      });

      if (i % 2 === 0 || i === segments - 1) {
        [-1.7, 1.7].forEach((pz) => {
          const pierH = archY + 0.4;
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, pierH, 6), vermMat);
          pier.position.set(xm, pierH / 2, curveZ + pz);
          bridgeGroup.add(pier);
        });
      }
    }

    const penX = 18 + spanLen + 9;
    const penMound = new THREE.Mesh(new THREE.DodecahedronGeometry(4.6, 0), stoneDarkMat);
    penMound.scale.set(1.2, 0.72, 1.2);
    penMound.position.set(penX, 2.1, -3);
    const penBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 12.2, 2.8), stoneMat);
    penBody.position.set(penX, 9.2, -3);
    const penNib = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.0, 4), brassMat);
    penNib.rotation.y = Math.PI / 4;
    penNib.position.set(penX, 17.2, -3);
    bridgeGroup.add(penMound, penBody, penNib);

    g.add(bridgeGroup);
    return g;
  }

  function buildNhaThoLon(THREE, theme) {
    const p = PALETTES[theme];
    const g = new THREE.Group();
    const stone = matteMat(THREE, p.cathedralStone);
    const stoneDark = matteMat(THREE, p.limestoneDark);
    const roof = matteMat(THREE, p.cathedralRoof);
    const hearth = matteMat(THREE, p.hearth, {
      emissive: p.hearth,
      emissiveIntensity: theme === "night" ? 0.55 : 0.12,
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 42), stoneDark);
    plinth.position.y = 0.7;
    g.add(plinth);

    const nave = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 32), stone);
    nave.position.set(0, 8.4, -3);
    const naveRoof = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 32.6, 3), roof);
    naveRoof.rotation.x = Math.PI / 2;
    naveRoof.rotation.y = Math.PI;
    naveRoof.scale.set(1.0, 1.0, 0.65);
    naveRoof.position.set(0, 17.5, -3);
    g.add(nave, naveRoof);

    [-8.2, 8.2].forEach((tx) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(6.8, 28, 6.8), stone);
      tower.position.set(tx, 15.2, 13.5);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.4, 7.4), stoneDark);
      cap.position.set(tx, 29.4, 13.5);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 4), roof);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(tx, 32.6, 13.5);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 6.4, 7.1), hearth);
      slit.position.set(tx, 22.5, 13.5);
      g.add(tower, cap, spire, slit);
    });

    const facade = new THREE.Mesh(new THREE.BoxGeometry(10.4, 19.5, 4.2), stone);
    facade.position.set(0, 11.2, 14.2);
    const roseRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.45, 6, 12), stoneDark);
    roseRing.position.set(0, 14.5, 16.4);
    const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(2.0, 12), hearth);
    roseGlass.position.set(0, 14.5, 16.42);
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.8, 5.6, 4.6), hearth);
    door.position.set(0, 4.2, 14.3);
    g.add(facade, roseRing, roseGlass, door);

    g.rotation.y = Math.PI / 2;
    return g;
  }

  function buildOQuanChuong(THREE, theme) {
    const p = PALETTES[theme];
    const g = new THREE.Group();
    const brick = matteMat(THREE, p.gateBrick);
    const stone = matteMat(THREE, p.limestone);
    const roof = matteMat(THREE, p.terracotta);
    const ridge = matteMat(THREE, p.terracottaDark);
    const hearth = matteMat(THREE, p.hearth, {
      emissive: p.hearth,
      emissiveIntensity: theme === "night" ? 0.5 : 0.1,
    });

    const lowerWall = createArchedWallPanel(THREE, 22, 9.2, 9.5, 3, brick);
    lowerWall.position.y = 0.2;
    g.add(lowerWall);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.9, 10.4), stone);
    deck.position.y = 9.6;
    g.add(deck);
    for (let i = -4; i <= 4; i++) {
      const merlonF = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.8), brick);
      merlonF.position.set(i * 2.5, 10.6, 4.7);
      const merlonB = merlonF.clone();
      merlonB.position.z = -4.7;
      g.add(merlonF, merlonB);
    }

    const pav = new THREE.Mesh(new THREE.BoxGeometry(10.8, 4.8, 6.8), stone);
    pav.position.y = 12.4;
    const pavWin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 7.1), hearth);
    pavWin.position.y = 12.2;
    const pavRoof = createVietnameseRoof(THREE, 11.4, 7.4, 2.8, 1.8, roof, ridge);
    pavRoof.position.y = 14.8;
    g.add(pav, pavWin, pavRoof);

    g.rotation.y = Math.PI * 0.45;
    return g;
  }

  function buildStylizedTree(THREE, theme, variant) {
    const p = PALETTES[theme];
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.1, 6.2, 5),
      matteMat(THREE, p.trunk),
    );
    trunk.position.y = 3.1;
    g.add(trunk);

    const canopyColor = variant % 3 === 0 ? p.treeLight : variant % 3 === 1 ? p.treeMid : p.treeDark;
    const cMat = matteMat(THREE, canopyColor);

    if (variant % 2 === 0) {
      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(5.0, 0), cMat);
      c1.position.set(0, 8.6, 0);
      c1.scale.set(1.08, 0.86, 1.08);
      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 0), matteMat(THREE, p.treeLight));
      c2.position.set(2.4, 10.2, 1.2);
      g.add(c1, c2);
    } else {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(4.8, 8.6, 6), cMat);
      c1.position.y = 9.4;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(3.5, 6.4, 6), matteMat(THREE, p.treeLight));
      c2.position.y = 13.0;
      g.add(c1, c2);
    }
    return g;
  }

  function buildStoryTotem(THREE, theme, category, unlocked) {
    const p = PALETTES[theme];
    const g = new THREE.Group();

    const accent = unlocked
      ? p.chamLight
      : category === "LEGEND_MYSTERY"
        ? p.vermilion
        : category === "STREET_LIFE"
          ? p.chamLight
          : p.brass;

    const groundShadow = new THREE.Mesh(
      new THREE.CircleGeometry(7.8, 20),
      new THREE.MeshBasicMaterial({
        color: p.shadow,
        transparent: true,
        opacity: theme === "night" ? 0.45 : 0.16,
      }),
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = 0.4;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(9.0, 11.2, 24),
      new THREE.MeshBasicMaterial({
        color: accent,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: unlocked ? 0.9 : 0.78,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.55;
    g.add(groundShadow, ring);

    const floater = new THREE.Group();
    floater.name = "floater";
    floater.position.y = 30;

    const capMat = matteMat(THREE, p.terracottaDark);
    const bodyMat = matteMat(THREE, accent, {
      emissive: accent,
      emissiveIntensity: theme === "night" ? 0.42 : 0.1,
    });
    const brassMat = matteMat(THREE, p.brass, { metalness: 0.25 });

    const topCap = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3.0, 6), capMat);
    topCap.position.y = 6.2;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.8, 7.8, 6), bodyMat);
    body.position.y = 1.0;
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 2.0, 2.0, 6), capMat);
    botCap.position.y = -3.8;
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(1.7, 5.0, 6), brassMat);
    pointer.rotation.x = Math.PI;
    pointer.position.y = -7.2;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 19, 6),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5 }),
    );
    stem.position.y = -17.5;

    floater.add(topCap, body, botCap, pointer, stem);
    g.add(floater);
    return g;
  }

  function buildLighthouse(THREE, theme) {
    const p = PALETTES[theme];
    const g = new THREE.Group();
    const reef = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 0.9, 8), matteMat(THREE, p.moss));
    reef.position.y = 0.45;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 2.8, 8), matteMat(THREE, p.white));
    lower.position.y = 2.2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.15, 1.6, 8), matteMat(THREE, p.vermilion));
    band.position.y = 4.3;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 1.7, 8), matteMat(THREE, p.white));
    upper.position.y = 5.9;
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.3, 8),
      matteMat(THREE, p.hearth, { emissive: p.hearth, emissiveIntensity: 0.8 }),
    );
    lantern.position.y = 7.4;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.35, 8), matteMat(THREE, p.vermilion));
    cap.position.y = 8.7;
    g.add(reef, lower, band, upper, lantern, cap);
    return g;
  }

  global.NgheKeLandmarks3D = {
    PALETTES,
    buildThapRua,
    buildNgocSonAndTheHuc,
    buildNhaThoLon,
    buildOQuanChuong,
    buildStylizedTree,
    buildStoryTotem,
    buildLighthouse,
  };
})(window);
