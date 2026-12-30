"use client";

import { BUSINESS_RULES } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LT_EASE_OUT, ltPrefersReducedMotion } from "../demo/motion/lt-motion";
import { ThreeCanvasHost } from "./three/ThreeCanvasHost";
import { createWaxSealScene, type WaxSealSceneState } from "./three/wax-seal-scene";

export type ReaderPaperMode = "dem" | "giay-do" | "sang";

export const HOLD_TO_UNLOCK_MS = 950;
const SEAL_FRACTURE_MS = 420;
const SEAL_RING_MS = 520;
const SEAL_RING_STAGGER_MS = 85;
const CANCEL_DISTANCE_PX = 64;

export interface WaxSealRitualWebProps {
  method: "gps" | "remote";
  onMethodChange: (method: "gps" | "remote") => void;
  busy: boolean;
  disabled: boolean;
  fractured: boolean;
  reducedMotion?: boolean;
  priceDomLua?: number;
  balanceDomLua: number | null;
  paperTone?: ReaderPaperMode;
  onConfirm: () => void;
  onOpenQuests?: () => void;
}

interface SealShardDef {
  readonly id: "tl" | "tr" | "br" | "bl";
  readonly clipPath: string;
  readonly dx: number;
  readonly dy: number;
  readonly rot: number;
}

const SEAL_SHARDS: readonly SealShardDef[] = [
  {
    id: "tl",
    clipPath: "polygon(50% 51%, 44% 35%, 52% 18%, 49% 0%, 0% 0%, 0% 62%, 31% 56%)",
    dx: -18,
    dy: -16,
    rot: -12,
  },
  {
    id: "tr",
    clipPath: "polygon(50% 51%, 44% 35%, 52% 18%, 49% 0%, 100% 0%, 100% 38%, 62% 45%)",
    dx: 18,
    dy: -16,
    rot: 11,
  },
  {
    id: "br",
    clipPath: "polygon(50% 51%, 62% 45%, 100% 38%, 100% 100%, 66% 100%, 57% 72%)",
    dx: 16,
    dy: 17,
    rot: 10,
  },
  {
    id: "bl",
    clipPath: "polygon(50% 51%, 57% 72%, 66% 100%, 0% 100%, 0% 62%, 31% 56%)",
    dx: -17,
    dy: 17,
    rot: -10,
  },
];

const BURST_RINGS = ["outer", "inner"] as const;

function SonTaSealGraphic() {
  return (
    <svg
      className="chr-seal__svg"
      viewBox="0 0 88 88"
      width="88"
      height="88"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="44" cy="44" r="42" fill="#9E2E24" />
      <circle cx="44" cy="44" r="39" stroke="#F6E5D4" strokeOpacity="0.34" strokeWidth="1.2" />
      <circle
        cx="44"
        cy="44"
        r="32"
        stroke="#F6E5D4"
        strokeOpacity="0.58"
        strokeWidth="1.35"
        strokeDasharray="3 2.5"
      />
      <rect
        x="26"
        y="26"
        width="36"
        height="36"
        rx="6"
        stroke="#F6E5D4"
        strokeOpacity="0.88"
        strokeWidth="1.6"
      />
      <path
        d="M32 36h24M32 52h24"
        stroke="#F6E5D4"
        strokeOpacity="0.48"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <text
        x="44"
        y="46.5"
        textAnchor="middle"
        fill="#F6E5D4"
        fontSize="11"
        fontWeight="700"
        letterSpacing="1.8"
      >
        NGHE KỂ
      </text>
    </svg>
  );
}

function MethodGlyph({ kind }: { kind: "gps" | "remote" }) {
  if (kind === "gps") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.35" />
        <circle cx="8" cy="8" r="1.8" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8.3 2.1c.4 2.4-1.8 3.6-1.8 5.7a1.6 1.6 0 0 0 3.2.3c0-1-.4-1.7-.4-1.7 1.8 1.2 2.9 3 2.9 4.9a4.2 4.2 0 1 1-8.4 0c0-2.8 2.3-5.1 4.5-9.2Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WaxSealRitualWeb({
  method,
  onMethodChange,
  busy,
  disabled,
  fractured,
  reducedMotion = false,
  priceDomLua = BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
  balanceDomLua,
  paperTone = "dem",
  onConfirm,
  onOpenQuests,
}: WaxSealRitualWebProps) {
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [shake, setShake] = useState(false);
  const [releasedEarly, setReleasedEarly] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const rafRef = useRef(0);
  const holdStartedAtRef = useRef(0);
  const keyHoldingRef = useRef(false);
  const confirmTimerRef = useRef(0);
  const shakeTimerRef = useRef(0);
  const earlyHintTimerRef = useRef(0);
  const shardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const burstRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const busyRef = useRef(busy);
  const fracturedRef = useRef(fractured);
  const prevBusyRef = useRef(busy);
  const confirmRef = useRef(onConfirm);

  busyRef.current = busy;
  fracturedRef.current = fractured;
  confirmRef.current = onConfirm;

  const isReduced = reducedMotion || ltPrefersReducedMotion();
  const canAfford = balanceDomLua === null || balanceDomLua >= priceDomLua;
  const deficit = balanceDomLua !== null && !canAfford ? Math.max(1, priceDomLua - balanceDomLua) : 0;
  const interactive = !disabled && !busy && !confirmed && !fractured;

  const stopHoldRaf = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const complete = useCallback(() => {
    stopHoldRaf();
    keyHoldingRef.current = false;
    setHolding(false);
    setHoldProgress(1);
    setReleasedEarly(false);
    setConfirmed(true);
    navigator.vibrate?.(16);
    confirmRef.current();

    window.clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = window.setTimeout(() => {
      if (!busyRef.current && !fracturedRef.current) {
        setConfirmed(false);
        setHoldProgress(0);
      }
    }, 1600);
  }, [stopHoldRaf]);

  const startHold = useCallback(() => {
    if (!interactive) return;
    if (isReduced) {
      complete();
      return;
    }
    setReleasedEarly(false);
    setHolding(true);
    setHoldProgress(0);
    holdStartedAtRef.current = performance.now();
    stopHoldRaf();

    const step = (now: number) => {
      const elapsed = now - holdStartedAtRef.current;
      const ratio = Math.min(1, Math.max(0, elapsed / HOLD_TO_UNLOCK_MS));
      setHoldProgress(ratio);
      if (ratio >= 1) {
        complete();
        return;
      }
      rafRef.current = window.requestAnimationFrame(step);
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, [complete, interactive, isReduced, stopHoldRaf]);

  const cancelHold = useCallback(
    (showHint = false) => {
      const wasHolding = rafRef.current !== 0 || keyHoldingRef.current;
      const elapsed = performance.now() - holdStartedAtRef.current;
      stopHoldRaf();
      keyHoldingRef.current = false;
      setHolding(false);
      setHoldProgress(0);
      if (showHint && wasHolding && elapsed < HOLD_TO_UNLOCK_MS - 40) {
        setReleasedEarly(true);
        window.clearTimeout(earlyHintTimerRef.current);
        earlyHintTimerRef.current = window.setTimeout(() => setReleasedEarly(false), 1800);
      }
    },
    [stopHoldRaf],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !interactive) return;
    if (!isReduced) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events may not support pointer capture
      }
    }
    startHold();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!holding) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) > CANCEL_DISTANCE_PX) {
      cancelHold(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (isReduced) {
        complete();
        return;
      }
      if (!keyHoldingRef.current) {
        keyHoldingRef.current = true;
        startHold();
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === " " || e.key === "Enter") {
      if (keyHoldingRef.current) {
        cancelHold(true);
      }
    }
  };

  useEffect(
    () => () => {
      stopHoldRaf();
      window.clearTimeout(confirmTimerRef.current);
      window.clearTimeout(shakeTimerRef.current);
      window.clearTimeout(earlyHintTimerRef.current);
    },
    [stopHoldRaf],
  );

  useEffect(() => {
    const wasBusy = prevBusyRef.current;
    prevBusyRef.current = busy;
    if (!wasBusy || busy) return;
    const timer = window.setTimeout(() => {
      if (fracturedRef.current) return;
      setConfirmed(false);
      setHoldProgress(0);
      setShake(true);
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => setShake(false), 260);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    if (!fractured) return;
    stopHoldRaf();
    keyHoldingRef.current = false;
    setHolding(false);
    setHoldProgress(1);
    setReleasedEarly(false);
    setConfirmed(true);
    navigator.vibrate?.(18);

    if (isReduced) return;

    const anims: Animation[] = [];
    SEAL_SHARDS.forEach((shard, index) => {
      const el = shardRefs.current[index];
      if (!el || typeof el.animate !== "function") return;
      anims.push(
        el.animate(
          [
            { transform: "translate3d(0px, 0px, 0px) rotate(0deg)", opacity: 1 },
            {
              transform: `translate3d(${shard.dx}px, ${shard.dy}px, 0px) rotate(${shard.rot}deg)`,
              opacity: 0,
            },
          ],
          {
            duration: SEAL_FRACTURE_MS,
            easing: LT_EASE_OUT,
            fill: "forwards",
          },
        ),
      );
    });

    BURST_RINGS.forEach((_, index) => {
      const el = burstRefs.current[index];
      if (!el || typeof el.animate !== "function") return;
      anims.push(
        el.animate(
          [
            { transform: "scale(0.92)", opacity: 0.72 },
            { transform: "scale(2.25)", opacity: 0 },
          ],
          {
            duration: SEAL_RING_MS,
            delay: index * SEAL_RING_STAGGER_MS,
            easing: LT_EASE_OUT,
            fill: "both",
          },
        ),
      );
    });

    return () => {
      for (const a of anims) a.cancel();
    };
  }, [fractured, isReduced, stopHoldRaf]);

  const methodAriaLabel =
    method === "gps" ? "Đến tận nơi mở miễn phí 0đ" : `Mở từ xa bằng ${priceDomLua} Đốm Lửa`;

  let actionLabel: string;
  if (fractured) {
    actionLabel = "Đã khai ấn câu chuyện";
  } else if (busy) {
    actionLabel = method === "gps" ? "Đang xác nhận thực địa…" : "Đang mở niêm phong…";
  } else if (disabled) {
    actionLabel =
      method === "remote" && !canAfford
        ? "Chưa đủ Đốm Lửa để mở từ xa"
        : "Cần kết nối phiên để khai ấn";
  } else if (holding) {
    actionLabel = holdProgress > 0.55 ? "Đang phá triện…" : "Giữ để mở niêm phong…";
  } else if (releasedEarly) {
    actionLabel = "Giữ trọn 1 nhịp (950ms) để phá triện";
  } else if (isReduced) {
    actionLabel = "Chạm để khai ấn";
  } else {
    actionLabel = "Giữ để mở niêm phong…";
  }

  const state = fractured
    ? "broken"
    : confirmed || busy
      ? "busy"
      : holding
        ? "holding"
        : "idle";

  const ringProgress = fractured || confirmed || busy ? 1 : holdProgress;
  const ringOffset = Math.max(0, 100 - ringProgress * 100);

  const sealSceneState = useMemo<WaxSealSceneState>(
    () => ({
      holding: holding || busy || confirmed,
      broken: fractured,
      progress: ringProgress,
      reducedMotion: isReduced,
    }),
    [holding, busy, confirmed, fractured, ringProgress, isReduced],
  );

  return (
    <div
      className={`chr-seal-ritual${webglReady ? " is-webgl-ready" : ""}`}
      data-state={state}
      data-paper={paperTone}
      data-shake={shake ? "true" : undefined}
    >
      <div className="chr-seal-stage">
        {BURST_RINGS.map((ringId, idx) => (
          <span
            key={ringId}
            ref={(el) => {
              burstRefs.current[idx] = el;
            }}
            className="chr-seal__burst"
            aria-hidden="true"
          />
        ))}

        <button
          type="button"
          className={`chr-seal__btn${holding ? " is-holding" : ""}${confirmed || busy || fractured ? " is-full" : ""}`}
          aria-label={`Nghi lễ khai ấn — ${methodAriaLabel}`}
          aria-disabled={!interactive}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => !isReduced && cancelHold(true)}
          onPointerCancel={() => cancelHold(false)}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onContextMenu={(e) => e.preventDefault()}
        >
          <ThreeCanvasHost
            className="chr-seal__three"
            interactive={false}
            reducedMotion={isReduced}
            sceneState={sealSceneState}
            createScene={createWaxSealScene}
            onWebGlStatusChange={(s) => setWebglReady(s === "ready")}
          />
          <svg
            className="chr-seal__ring"
            viewBox="0 0 104 104"
            width="104"
            height="104"
            aria-hidden="true"
          >
            <circle className="chr-seal__track" cx="52" cy="52" r="49" />
            <circle
              className="chr-seal__progress"
              cx="52"
              cy="52"
              r="49"
              pathLength="100"
              style={{ strokeDashoffset: ringOffset }}
            />
          </svg>

          <span className="chr-seal__disc" aria-hidden="true">
            <span className="chr-seal__whole">
              <SonTaSealGraphic />
              <span className="chr-seal__blend" />
            </span>

            <span className="chr-seal__shards">
              {SEAL_SHARDS.map((shard, idx) => (
                <div
                  key={shard.id}
                  ref={(el) => {
                    shardRefs.current[idx] = el;
                  }}
                  className="chr-seal__shard"
                  style={{ clipPath: shard.clipPath }}
                >
                  <SonTaSealGraphic />
                  <span className="chr-seal__blend" />
                </div>
              ))}
            </span>
          </span>
        </button>
      </div>

      <p className="chr-seal__label" aria-hidden={fractured}>
        {actionLabel}
      </p>

      {!isReduced && !fractured && interactive && (
        <button
          type="button"
          className="chr-seal__accessible-tap chr-t-micro"
          onClick={complete}
        >
          Chạm để khai ấn
        </button>
      )}

      <span className="chr-sr-only" role="status" aria-live="polite">
        {fractured ? "Đã khai ấn và mở trọn vẹn câu chuyện" : ""}
      </span>

      <fieldset className="chr-seal-methods" aria-label="Cách mở trọn vẹn câu chuyện">
        <button
          type="button"
          aria-pressed={method === "gps"}
          className="chr-seal-method is-gps"
          disabled={busy || confirmed || fractured}
          onClick={() => onMethodChange("gps")}
        >
          <span className="chr-seal-method__title">
            <MethodGlyph kind="gps" />
            <span>Đến tận nơi · Mở miễn phí 0đ</span>
          </span>
          <span className="chr-seal-method__sub">
            Xác nhận thực địa trong vùng bán kính để mở 0đ và đóng triện Hộ Chiếu
          </span>
        </button>

        <button
          type="button"
          aria-pressed={method === "remote"}
          className="chr-seal-method is-remote"
          disabled={busy || confirmed || fractured}
          onClick={() => onMethodChange("remote")}
        >
          <span className="chr-seal-method__title">
            <MethodGlyph kind="remote" />
            <span className="chr-tabular">Mở từ xa · {priceDomLua} Đốm Lửa</span>
          </span>
          <span className="chr-seal-method__sub chr-tabular">
            {balanceDomLua !== null
              ? canAfford
                ? `Ví hiện có ${balanceDomLua} Đốm Lửa`
                : `Ví hiện có ${balanceDomLua} Đốm Lửa — cần thêm ${deficit} Đốm Lửa`
              : "Dùng Đốm Lửa tích lũy miễn phí"}
          </span>
        </button>
      </fieldset>

      {!canAfford && onOpenQuests && !fractured && (
        <button type="button" className="chr-seal__quest-link" onClick={onOpenQuests}>
          Ghé Trạm Đốm Lửa nhận thêm miễn phí →
        </button>
      )}
    </div>
  );
}
