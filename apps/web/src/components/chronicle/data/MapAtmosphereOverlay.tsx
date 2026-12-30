"use client";

import { type AntiqueMapArtStyle, DEFAULT_ANTIQUE_MAP_ART_STYLE } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useRef } from "react";
import type { DemoTheme } from "../types";

export interface MapAtmosphereOverlayProps {
  readonly theme: DemoTheme;
  readonly artStyle?: AntiqueMapArtStyle;
  readonly paused?: boolean;
  readonly reducedMotion?: boolean;
}

interface MistBand {
  xRatio: number;
  readonly yRatio: number;
  readonly widthRatio: number;
  readonly heightRatio: number;
  readonly speedRatio: number;
  readonly alpha: number;
  readonly phase: number;
  readonly driftAmp: number;
}

interface EmberParticle {
  x: number;
  y: number;
  readonly size: number;
  readonly speedY: number;
  readonly swayAmp: number;
  readonly swayFreq: number;
  readonly phase: number;
  readonly baseAlpha: number;
  readonly flickerSpeed: number;
}

interface PaperMote {
  x: number;
  y: number;
  readonly size: number;
  readonly speedX: number;
  readonly speedY: number;
  readonly phase: number;
  readonly alpha: number;
}

const MAX_DPR = 1.5;
const NIGHT_EMBER_COUNT = 14;
const DAY_MOTE_COUNT = 6;
const MAX_DT_SECONDS = 0.05;

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createMistSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sprite = document.createElement("canvas");
  sprite.width = 256;
  sprite.height = 128;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.scale(2, 1);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(176, 200, 218, 1)");
  grad.addColorStop(0.45, "rgba(130, 160, 188, 0.52)");
  grad.addColorStop(1, "rgba(96, 126, 158, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  return sprite;
}

function createEmberSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sprite = document.createElement("canvas");
  sprite.width = 32;
  sprite.height = 32;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(16, 16, 0.5, 16, 16, 15);
  grad.addColorStop(0, "rgba(255, 244, 214, 1)");
  grad.addColorStop(0.28, "rgba(232, 194, 126, 0.85)");
  grad.addColorStop(0.62, "rgba(201, 155, 86, 0.28)");
  grad.addColorStop(1, "rgba(201, 155, 86, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return sprite;
}

function createPaperMoteSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sprite = document.createElement("canvas");
  sprite.width = 24;
  sprite.height = 24;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(12, 12, 0.5, 12, 12, 11);
  grad.addColorStop(0, "rgba(116, 88, 52, 0.95)");
  grad.addColorStop(0.5, "rgba(116, 88, 52, 0.42)");
  grad.addColorStop(1, "rgba(116, 88, 52, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 24, 24);
  return sprite;
}

function createNightMistBands(): MistBand[] {
  return [
    {
      xRatio: 0.14,
      yRatio: 0.24,
      widthRatio: 0.78,
      heightRatio: 0.26,
      speedRatio: 0.0085,
      alpha: 0.068,
      phase: 0.4,
      driftAmp: 12,
    },
    {
      xRatio: 0.62,
      yRatio: 0.56,
      widthRatio: 0.86,
      heightRatio: 0.3,
      speedRatio: -0.0068,
      alpha: 0.056,
      phase: 2.1,
      driftAmp: 15,
    },
    {
      xRatio: 0.34,
      yRatio: 0.8,
      widthRatio: 0.72,
      heightRatio: 0.24,
      speedRatio: 0.0054,
      alpha: 0.074,
      phase: 4.0,
      driftAmp: 10,
    },
  ];
}

function createNightEmbers(width: number, height: number): EmberParticle[] {
  const rand = createSeededRandom(20261225);
  const embers: EmberParticle[] = [];
  for (let i = 0; i < NIGHT_EMBER_COUNT; i += 1) {
    embers.push({
      x: rand() * width,
      y: rand() * height,
      size: 6 + rand() * 8.5,
      speedY: 7.5 + rand() * 11,
      swayAmp: 6 + rand() * 14,
      swayFreq: 0.45 + rand() * 0.6,
      phase: rand() * Math.PI * 2,
      baseAlpha: 0.26 + rand() * 0.36,
      flickerSpeed: 1.1 + rand() * 1.6,
    });
  }
  return embers;
}

function createDayPaperMotes(width: number, height: number): PaperMote[] {
  const rand = createSeededRandom(19450902);
  const motes: PaperMote[] = [];
  for (let i = 0; i < DAY_MOTE_COUNT; i += 1) {
    motes.push({
      x: rand() * width,
      y: rand() * height,
      size: 5 + rand() * 6,
      speedX: 3.5 + rand() * 4.5,
      speedY: -2.2 + rand() * 4.4,
      phase: rand() * Math.PI * 2,
      alpha: 0.02 + rand() * 0.015,
    });
  }
  return motes;
}

export function MapAtmosphereOverlay({
  theme,
  artStyle = DEFAULT_ANTIQUE_MAP_ART_STYLE,
  paused = false,
  reducedMotion = false,
}: MapAtmosphereOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<{
    mist: HTMLCanvasElement | null;
    ember: HTMLCanvasElement | null;
    mote: HTMLCanvasElement | null;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!spritesRef.current) {
      spritesRef.current = {
        mist: createMistSprite(),
        ember: createEmberSprite(),
        mote: createPaperMoteSprite(),
      };
    }

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    let width = Math.max(1, canvas.clientWidth || window.innerWidth || 1280);
    let height = Math.max(1, canvas.clientHeight || window.innerHeight || 720);
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    let mistBands = createNightMistBands();
    let embers = createNightEmbers(width, height);
    let paperMotes = createDayPaperMotes(width, height);

    const resizeCanvas = () => {
      const nextW = Math.max(1, canvas.clientWidth || canvas.parentElement?.clientWidth || 1280);
      const nextH = Math.max(1, canvas.clientHeight || canvas.parentElement?.clientHeight || 720);
      const nextDpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const scaleX = width > 0 ? nextW / width : 1;
      const scaleY = height > 0 ? nextH / height : 1;

      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      if (scaleX !== 1 || scaleY !== 1) {
        for (const e of embers) {
          e.x *= scaleX;
          e.y *= scaleY;
        }
        for (const m of paperMotes) {
          m.x *= scaleX;
          m.y *= scaleY;
        }
      }
    };

    resizeCanvas();

    let rafId: number | null = null;
    let lastTs: number | null = null;
    let elapsedSec = 0;

    const drawFrame = (dtSec: number) => {
      const sprites = spritesRef.current;
      if (!sprites) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (theme === "night") {
        const mistBoost = artStyle === "inkwash" ? 1.75 : artStyle === "hybrid" ? 1.2 : 0.45;
        if (sprites.mist && artStyle !== "woodblock") {
          for (const band of mistBands) {
            if (dtSec > 0) {
              band.xRatio += band.speedRatio * dtSec;
              if (band.xRatio > 1.35) band.xRatio = -0.35;
              if (band.xRatio < -0.35) band.xRatio = 1.35;
            }
            const drawW = width * band.widthRatio;
            const drawH = height * band.heightRatio;
            const cx = band.xRatio * width;
            const cy = band.yRatio * height + Math.sin(elapsedSec * 0.28 + band.phase) * band.driftAmp;

            ctx.globalAlpha = Math.min(0.22, band.alpha * mistBoost);
            ctx.drawImage(sprites.mist, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
          }
        }

        if (sprites.ember && artStyle !== "woodblock") {
          for (const p of embers) {
            if (dtSec > 0) {
              p.y -= p.speedY * dtSec;
              if (p.y < -24) {
                p.y = height + 16;
                p.x = ((p.x + width * 0.37) % width + width) % width;
              }
            }
            const drawX = p.x + Math.sin(elapsedSec * p.swayFreq + p.phase) * p.swayAmp;
            const flicker = 0.72 + 0.28 * Math.sin(elapsedSec * p.flickerSpeed + p.phase);
            const verticalFade =
              p.y < height * 0.14
                ? Math.max(0, p.y / (height * 0.14))
                : p.y > height * 0.88
                  ? Math.max(0, (height - p.y) / (height * 0.12))
                  : 1;
            const alpha = Math.max(0.05, Math.min(0.68, p.baseAlpha * flicker * verticalFade));

            ctx.globalAlpha = alpha;
            ctx.drawImage(sprites.ember, drawX - p.size / 2, p.y - p.size / 2, p.size, p.size);
          }
        }
      } else if (sprites.mote) {
        for (const m of paperMotes) {
          if (dtSec > 0) {
            m.x += m.speedX * dtSec;
            m.y += (m.speedY + Math.sin(elapsedSec * 0.35 + m.phase) * 1.4) * dtSec;
            if (m.x > width + 16) m.x = -16;
            if (m.y < -16) m.y = height + 16;
            if (m.y > height + 16) m.y = -16;
          }
          ctx.globalAlpha = Math.min(0.035, m.alpha);
          ctx.drawImage(sprites.mote, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
        }
      }

      // Viền ám sương cổ điển nhẹ (đậm nhất ở Thủy Mặc Âm U, ấm nhẹ kiểu giấy cổ ở Khắc Gỗ & Bích Họa)
      const vigStrength =
        artStyle === "inkwash"
          ? theme === "night"
            ? 0.42
            : 0.22
          : artStyle === "hybrid"
            ? theme === "night"
              ? 0.28
              : 0.13
            : theme === "night"
              ? 0.22
              : 0.1;
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.3,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.72,
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(
        1,
        theme === "night" ? `rgba(5, 8, 12, ${vigStrength})` : `rgba(54, 42, 28, ${vigStrength})`,
      );
      ctx.globalAlpha = 1;
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = null;
    };

    const isReduced = () => reducedMotion || Boolean(mediaQuery?.matches);

    const shouldRunAnimation = () => {
      if (paused) return false;
      if (typeof document !== "undefined" && document.hidden) return false;
      if (isReduced()) return false;
      return true;
    };

    const tick = (now: number) => {
      if (!shouldRunAnimation()) {
        stopLoop();
        return;
      }
      const rawDt = lastTs === null ? 0 : (now - lastTs) / 1000;
      const dt = Math.min(MAX_DT_SECONDS, Math.max(0, rawDt));
      lastTs = now;
      elapsedSec += dt;
      drawFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncPlayback = () => {
      stopLoop();
      if (paused || (typeof document !== "undefined" && document.hidden)) {
        return;
      }
      if (isReduced()) {
        drawFrame(0);
        return;
      }
      drawFrame(0);
      rafId = window.requestAnimationFrame(tick);
    };

    mistBands = createNightMistBands();
    embers = createNightEmbers(width, height);
    paperMotes = createDayPaperMotes(width, height);
    syncPlayback();

    const handleVisibility = () => syncPlayback();
    const handleReducedMotion = () => syncPlayback();

    document.addEventListener("visibilitychange", handleVisibility);
    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleReducedMotion);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(handleReducedMotion);
      }
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
        if (isReduced() && !paused && !document.hidden) {
          drawFrame(0);
        }
      });
      resizeObserver.observe(canvas);
    }

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", handleVisibility);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleReducedMotion);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleReducedMotion);
        }
      }
      resizeObserver?.disconnect();
    };
  }, [theme, artStyle, paused, reducedMotion]);

  return (
    <div
      className="chr-atmosphere-overlay"
      data-theme={theme}
      data-art-style={artStyle}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="chr-atmosphere-overlay__canvas" />
    </div>
  );
}
