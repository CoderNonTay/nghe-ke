"use client";

import { getRegionalSealEntry } from "@nghe-ke/shared";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ltPrefersReducedMotion } from "../demo/motion/lt-motion";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { createMedallionScene, type MedallionSceneState } from "./three/medallion-scene";
import { ThreeCanvasHost } from "./three/ThreeCanvasHost";

export interface Medallion3DWebProps {
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly stamped: boolean;
  readonly remoteIlluminated?: boolean;
  readonly visitedAtLabel: string;
  readonly storyCount: number;
  readonly reducedMotion?: boolean;
  readonly onOpenPostcard?: () => void;
}

function normalizeDeg360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function Medallion3DWeb({
  provinceCode,
  provinceName,
  stamped,
  remoteIlluminated = false,
  visitedAtLabel,
  storyCount,
  reducedMotion = false,
  onOpenPostcard,
}: Medallion3DWebProps) {
  const [rotY, setRotY] = useState(0);
  const [rotX, setRotX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const rotYRef = useRef(0);
  const rotXRef = useRef(0);
  const animRafRef = useRef(0);
  const prevProvinceRef = useRef(provinceCode);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startRotY: number;
    lastX: number;
    lastT: number;
    velocityY: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startRotY: 0,
    lastX: 0,
    lastT: 0,
    velocityY: 0,
  });

  const isReduced = reducedMotion || ltPrefersReducedMotion();
  const sealEntry = getRegionalSealEntry(provinceCode);

  const stopMotion = useCallback(() => {
    if (animRafRef.current) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = 0;
    }
  }, []);

  useEffect(() => {
    if (prevProvinceRef.current === provinceCode) return;
    prevProvinceRef.current = provinceCode;
    stopMotion();
    rotYRef.current = 0;
    rotXRef.current = 0;
    setRotY(0);
    setRotX(0);
  }, [provinceCode, stopMotion]);

  useEffect(() => () => stopMotion(), [stopMotion]);

  const animateSettle = useCallback(
    (targetY: number, initialVelY = 0) => {
      stopMotion();
      if (isReduced || typeof window === "undefined") {
        rotYRef.current = targetY;
        rotXRef.current = 0;
        setRotY(targetY);
        setRotX(0);
        return;
      }

      let currentY = rotYRef.current;
      let currentX = rotXRef.current;
      let velY = initialVelY;
      let velX = 0;
      let lastTime = performance.now();

      const step = (now: number) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000));
        lastTime = now;

        // Spring settle toward targetY & 0deg rotX
        const stiffness = 140;
        const damping = 18;
        const forceY = (targetY - currentY) * stiffness;
        const forceX = -currentX * stiffness;
        velY = (velY + forceY * dt) * Math.exp(-damping * dt);
        velX = (velX + forceX * dt) * Math.exp(-damping * dt);
        currentY += velY * dt;
        currentX += velX * dt;

        rotYRef.current = currentY;
        rotXRef.current = currentX;
        setRotY(currentY);
        setRotX(currentX);

        if (
          Math.abs(targetY - currentY) < 0.25 &&
          Math.abs(velY) < 0.4 &&
          Math.abs(currentX) < 0.25
        ) {
          rotYRef.current = targetY;
          rotXRef.current = 0;
          setRotY(targetY);
          setRotX(0);
          animRafRef.current = 0;
          return;
        }
        animRafRef.current = window.requestAnimationFrame(step);
      };

      animRafRef.current = window.requestAnimationFrame(step);
    },
    [isReduced, stopMotion],
  );

  const normalizedY = normalizeDeg360(rotY);
  const showingBack = normalizedY > 90 && normalizedY < 270;

  const handleToggleFlip = () => {
    const currentlyBack = normalizeDeg360(rotYRef.current) > 90 && normalizeDeg360(rotYRef.current) < 270;
    const baseTurn = Math.round(rotYRef.current / 360) * 360;
    const targetY = currentlyBack ? baseTurn : baseTurn + 180;
    animateSettle(targetY, 0);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isReduced) return;
    stopMotion();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRotY: rotYRef.current,
      lastX: e.clientX,
      lastT: e.timeStamp,
      velocityY: 0,
    };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic event fallback
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId || isReduced) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const nextY = d.startRotY + dx * 0.78;
    const nextX = clamp(-dy * 0.22, -18, 18);

    const dtMs = Math.max(8, e.timeStamp - d.lastT);
    const instantVel = ((e.clientX - d.lastX) * 0.78) / (dtMs / 1000);
    d.velocityY = d.velocityY * 0.65 + instantVel * 0.35;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;

    rotYRef.current = nextY;
    rotXRef.current = nextX;
    setRotY(nextY);
    setRotX(nextX);
  };

  const handlePointerFinish = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    // Project inertia slightly then snap cleanly to nearest 0deg / 180deg face
    const projectedY = rotYRef.current + clamp(d.velocityY * 0.14, -180, 180);
    const snappedTarget = Math.round(projectedY / 180) * 180;
    animateSettle(snappedTarget, clamp(d.velocityY * 0.45, -420, 420));
  };

  const tierClass = stamped ? "is-stamped" : remoteIlluminated ? "is-remote" : "is-unvisited";
  const tierLabel = stamped
    ? "Thực địa 0đ · Triện Son Ta"
    : remoteIlluminated
      ? "Đã thắp từ xa · Ánh Vàng Quỳ"
      : "Sương mờ · Chưa đặt chân";
  const sheenPercent = Math.round(clamp(50 + Math.sin((rotY * Math.PI) / 180) * 38, 12, 88));
  const loreSummary =
    sealEntry?.loreSummary ??
    `${provinceName} — vùng đất lưu giữ ký ức và câu chuyện bản địa Việt Nam.`;

  const sceneState = useMemo<MedallionSceneState>(
    () => ({
      provinceCode,
      provinceName,
      sealTitle: sealEntry?.sealTitle ?? provinceName,
      regionLabel: sealEntry?.regionLabel ?? "Việt Nam",
      loreSummary,
      visitedAtLabel,
      storyCount,
      tier: stamped ? "field_stamped" : remoteIlluminated ? "remote_unlocked" : "unexplored",
      rotYDeg: rotY,
      rotXDeg: rotX,
      reducedMotion: isReduced,
    }),
    [
      provinceCode,
      provinceName,
      sealEntry?.sealTitle,
      sealEntry?.regionLabel,
      loreSummary,
      visitedAtLabel,
      storyCount,
      stamped,
      remoteIlluminated,
      rotY,
      rotX,
      isReduced,
    ],
  );

  return (
    <div
      className={`chr-medal3d${webglReady ? " is-webgl-ready" : ""}`}
      data-tier={tierClass}
      data-back={showingBack ? "true" : "false"}
    >
      <section
        className={`chr-medal3d__stage${dragging ? " is-dragging" : ""}`}
        aria-label={`Ấn triện 3D ${provinceName}. Kéo ngang để xoay 360 độ hoặc nhấn Lật mặt sau.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerFinish}
        onPointerCancel={handlePointerFinish}
      >
        <ThreeCanvasHost
          className="chr-medal3d__three"
          interactive={false}
          reducedMotion={isReduced}
          sceneState={sceneState}
          createScene={createMedallionScene}
          onWebGlStatusChange={(s) => setWebglReady(s === "ready")}
        />
        <div
          className="chr-medal3d__coin"
          style={
            {
              "--chr-medal-ry": `${rotY.toFixed(2)}deg`,
              "--chr-medal-rx": `${rotX.toFixed(2)}deg`,
              "--chr-medal-sheen": `${sheenPercent}%`,
            } as CSSProperties
          }
        >
          <div className="chr-medal3d__face chr-medal3d__face--front" aria-hidden={showingBack}>
            <span className="chr-medal3d__bevel" aria-hidden="true" />
            <span className="chr-medal3d__sheen" aria-hidden="true" />
            <span className="chr-medal3d__region chr-t-micro">
              {sealEntry?.regionLabel ?? "Việt Nam"}
            </span>
            <span className="chr-medal3d__glyph">
              <RegionalSealGlyph provinceCode={provinceCode} size={66} />
            </span>
            <strong className="chr-medal3d__title">{sealEntry?.sealTitle ?? provinceName}</strong>
            <span className="chr-medal3d__tier chr-t-micro">{tierLabel}</span>
          </div>

          <div className="chr-medal3d__face chr-medal3d__face--back" aria-hidden={!showingBack}>
            <span className="chr-medal3d__bevel" aria-hidden="true" />
            <span className="chr-medal3d__sheen" aria-hidden="true" />
            <span className="chr-medal3d__region chr-medal3d__back-kicker chr-t-micro">
              Hồ Sơ Dư Địa Chí · {provinceName}
            </span>
            <p className="chr-medal3d__lore">{loreSummary}</p>
            <div className="chr-medal3d__back-meta chr-t-micro chr-tabular">
              <span>{visitedAtLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{storyCount} câu chuyện</span>
            </div>
          </div>
        </div>
      </section>

      <div className="chr-medal3d__controls">
        <button
          type="button"
          className="chr-medal3d__flip-btn chr-t-label"
          aria-pressed={showingBack}
          onClick={handleToggleFlip}
        >
          {showingBack ? "Lật mặt trước" : "Lật mặt sau"}
        </button>
        {onOpenPostcard && (
          <button
            type="button"
            className="chr-medal3d__postcard-btn chr-t-label"
            onClick={onOpenPostcard}
          >
            In Bưu Thiếp 9:16
          </button>
        )}
      </div>
      <p className="chr-medal3d__hint chr-t-micro">
        {isReduced
          ? "Chạm Lật mặt sau để xem hồ sơ vùng đất"
          : "Kéo hoặc vẩy nhẹ ấn triện để xoay 360°"}
      </p>
    </div>
  );
}
