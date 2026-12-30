"use client";

// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  LT_DRAG_SLOP_PX,
  LT_EASE_DRAWER,
  LT_EASE_OUT,
  LT_FLICK_MIN_PX_PER_MS,
  LT_RUBBERBAND,
  LT_SPRING,
  ltPrefersReducedMotion,
} from "./motion/lt-motion";
import { animateSpring, pickDetent, rubberband } from "./motion/lt-spring";
import {
  computeDetentYs,
  detentYList,
  nextDetentInCycle,
  SHEET_DETENT_ORDER,
  type SheetDetent,
} from "./motion/sheet-detents";

export type { SheetDetent } from "./motion/sheet-detents";

export interface LieuTraiSheetProps {
  detent: SheetDetent;
  onDetentChange: (d: SheetDetent) => void;
  /** true khi reader mở: sheet trượt xuống khỏi khung */
  hidden: boolean;
  /** nội dung hàng Peek */
  header: React.ReactNode;
  /** chip rail + danh sách */
  children: React.ReactNode;
  ariaLabel: string;
}

type SpringKind = "settle" | "flick" | "drawer";

interface DragSample {
  readonly t: number;
  readonly y: number;
}

interface DragState {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly inScroll: boolean;
  /** đã bắt (dừng) hoạt ảnh đang chạy lúc chạm xuống */
  readonly caught: boolean;
  phase: "pending" | "active";
  originPointerY: number;
  originSheetY: number;
  samples: DragSample[];
}

function readCssPx(style: CSSStyleDeclaration, name: string, fallback: number): number {
  const parsed = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Vị trí y đang HIỂN THỊ của phần tử (dùng khi nhánh tween CSS bị ngắt giữa chừng). */
function readRenderedY(el: HTMLElement): number {
  const raw = getComputedStyle(el).transform;
  if (!raw || raw === "none") return 0;
  return new DOMMatrixReadOnly(raw).m42;
}

export function LieuTraiSheet({
  detent,
  onDetentChange,
  hidden,
  header,
  children,
  ariaLabel,
}: LieuTraiSheetProps) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const detentRef = useRef<SheetDetent>(detent);
  const hiddenRef = useRef(hidden);
  const onChangeRef = useRef(onDetentChange);
  detentRef.current = detent;
  hiddenRef.current = hidden;
  onChangeRef.current = onDetentChange;

  const frameHeightRef = useRef(874);
  const detentYsRef = useRef(
    computeDetentYs({ frameHeight: 874, stripTop: 62, tabbarHeight: 84, peekHeight: 76 }),
  );
  const yRef = useRef(Number.NaN);
  const springRef = useRef<{ stop: () => number } | null>(null);
  const tweenTimerRef = useRef<number | null>(null);
  const dragRef = useRef<DragState | null>(null);
  /** nấc sheet đã tự di chuyển tới (để effect không animate lại khi prop đồng bộ về) */
  const lastTargetRef = useRef<SheetDetent>(detent);
  const wasHiddenRef = useRef(hidden);

  const setY = useCallback((y: number) => {
    yRef.current = y;
    const el = sheetRef.current;
    if (el) el.style.transform = `translate3d(0, ${y}px, 0)`;
  }, []);

  /** Dừng mọi chuyển động đang chạy, trả về y đang hiển thị và neo sheet tại đó. */
  const stopMotion = useCallback((): number => {
    const el = sheetRef.current;
    let y = yRef.current;
    if (springRef.current) {
      y = springRef.current.stop();
      springRef.current = null;
    } else if (tweenTimerRef.current !== null && el) {
      y = readRenderedY(el);
    }
    if (tweenTimerRef.current !== null) {
      window.clearTimeout(tweenTimerRef.current);
      tweenTimerRef.current = null;
    }
    if (el) el.style.transition = "none";
    if (Number.isFinite(y)) setY(y);
    return yRef.current;
  }, [setY]);

  const tweenTo = useCallback(
    (targetY: number, ms: number, ease: string) => {
      const el = sheetRef.current;
      if (!el) return;
      if (tweenTimerRef.current !== null) window.clearTimeout(tweenTimerRef.current);
      el.style.transition = `transform ${ms}ms ${ease}`;
      setY(targetY);
      tweenTimerRef.current = window.setTimeout(() => {
        tweenTimerRef.current = null;
        el.style.transition = "none";
      }, ms + 40);
    },
    [setY],
  );

  const animateTo = useCallback(
    (targetY: number, velocityPxPerMs: number, kind: SpringKind) => {
      if (ltPrefersReducedMotion()) {
        tweenTo(targetY, 200, LT_EASE_OUT);
        return;
      }
      const el = sheetRef.current;
      if (el) el.style.transition = "none";
      springRef.current = animateSpring({
        from: yRef.current,
        to: targetY,
        velocityPxPerMs,
        ...LT_SPRING[kind],
        onUpdate: setY,
        onComplete: () => {
          springRef.current = null;
        },
      });
    },
    [setY, tweenTo],
  );

  const measure = useCallback(() => {
    const el = sheetRef.current;
    const parent = el?.offsetParent ?? el?.parentElement;
    if (!el || !(parent instanceof HTMLElement)) return;
    const cs = getComputedStyle(el);
    const frameHeight = parent.clientHeight || 874;
    frameHeightRef.current = frameHeight;
    detentYsRef.current = computeDetentYs({
      frameHeight,
      stripTop: readCssPx(cs, "--lt-strip-top", 62),
      tabbarHeight: readCssPx(cs, "--lt-tabbar-h", 84),
      peekHeight: readCssPx(cs, "--lt-peek-h", 76),
    });
  }, []);

  // Gắn vị trí ban đầu + theo dõi đổi cỡ khung (không animate)
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    measure();
    setY(hiddenRef.current ? frameHeightRef.current : detentYsRef.current[detentRef.current]);
    lastTargetRef.current = detentRef.current;

    const parent = el.offsetParent ?? el.parentElement;
    if (!(parent instanceof HTMLElement) || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (dragRef.current?.phase === "active") return;
      measure();
      stopMotion();
      setY(hiddenRef.current ? frameHeightRef.current : detentYsRef.current[detentRef.current]);
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [measure, setY, stopMotion]);

  // Đổi nấc từ bên ngoài, hoặc reader mở/đóng
  useEffect(() => {
    if (dragRef.current?.phase === "active") return;
    const becameHidden = hidden && !wasHiddenRef.current;
    const becameVisible = !hidden && wasHiddenRef.current;
    wasHiddenRef.current = hidden;

    if (becameHidden) {
      stopMotion();
      tweenTo(frameHeightRef.current, 280, ltPrefersReducedMotion() ? LT_EASE_OUT : LT_EASE_DRAWER);
      return;
    }
    if (hidden) return;
    if (becameVisible) {
      stopMotion();
      lastTargetRef.current = detent;
      animateTo(detentYsRef.current[detent], 0, "drawer");
      return;
    }
    if (detent !== lastTargetRef.current) {
      stopMotion();
      lastTargetRef.current = detent;
      animateTo(detentYsRef.current[detent], 0, "settle");
    }
  }, [detent, hidden, animateTo, stopMotion, tweenTo]);

  // Giao lại cuộn cho danh sách: ở nấc full + scrollTop = 0 + kéo xuống thì sheet giành cử chỉ.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    let touchStartY = 0;
    const onStart = (ev: TouchEvent) => {
      touchStartY = ev.touches[0]?.clientY ?? 0;
    };
    const onMove = (ev: TouchEvent) => {
      if (!ev.cancelable) return;
      if (dragRef.current?.phase === "active") {
        ev.preventDefault();
        return;
      }
      const scroller = scrollRef.current;
      if (
        detentRef.current === "full" &&
        scroller &&
        ev.target instanceof Node &&
        scroller.contains(ev.target) &&
        scroller.scrollTop <= 0 &&
        (ev.touches[0]?.clientY ?? 0) - touchStartY > 0
      ) {
        ev.preventDefault();
      }
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
    };
  }, []);

  useEffect(
    () => () => {
      springRef.current?.stop();
      if (tweenTimerRef.current !== null) window.clearTimeout(tweenTimerRef.current);
      const h = windowHandlersRef.current;
      if (h) {
        window.removeEventListener("pointermove", h.move);
        window.removeEventListener("pointerup", h.up);
        window.removeEventListener("pointercancel", h.cancel);
      }
    },
    [],
  );

  const settleToCurrentDetent = useCallback(() => {
    animateTo(detentYsRef.current[detentRef.current], 0, "settle");
  }, [animateTo]);

  /**
   * Ba hàm dưới tham chiếu lẫn nhau nên giữ trong một ref: mỗi lần chạm xuống gắn đúng bộ listener
   * này vào window và gỡ đúng bộ đó khi kết thúc / bỏ cuộc (chuột kéo nhanh có thể rời sheet
   * trước khi kịp bắt con trỏ nên không thể chỉ nghe trên chính sheet).
   */
  const windowHandlersRef = useRef<{
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
    cancel: (e: PointerEvent) => void;
  } | null>(null);

  const detachWindowHandlers = useCallback(() => {
    const h = windowHandlersRef.current;
    if (!h) return;
    window.removeEventListener("pointermove", h.move);
    window.removeEventListener("pointerup", h.up);
    window.removeEventListener("pointercancel", h.cancel);
    windowHandlersRef.current = null;
  }, []);

  const finishDrag = useCallback(
    (e: PointerEvent, cancelled: boolean) => {
      const d = dragRef.current;
      const el = sheetRef.current;
      if (!d || !el || e.pointerId !== d.pointerId) return;
      dragRef.current = null;
      detachWindowHandlers();

      if (d.phase === "pending") {
        if (d.caught) settleToCurrentDetent(); // chỉ chạm để bắt sheet rồi thả
        return;
      }

      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      delete el.dataset.dragging;

      // Vận tốc = trung bình 4 mẫu cuối; ngón tay dừng > 100ms trước khi nhả thì coi như 0
      const samples = d.samples;
      const last = samples[samples.length - 1];
      let v = 0;
      if (!cancelled && last && e.timeStamp - last.t <= 100) {
        const first = samples[Math.max(0, samples.length - 4)];
        const dt = last.t - first.t;
        v = dt > 0 ? (last.y - first.y) / dt : 0;
      }

      const ys = detentYsRef.current;
      const fromIndex = SHEET_DETENT_ORDER.indexOf(detentRef.current);
      const index = pickDetent(yRef.current, v, detentYList(ys), fromIndex);
      const target = SHEET_DETENT_ORDER[index] ?? detentRef.current;

      lastTargetRef.current = target;
      animateTo(ys[target], v, Math.abs(v) >= LT_FLICK_MIN_PX_PER_MS ? "flick" : "settle");
      if (target !== detentRef.current) onChangeRef.current(target);
    },
    [animateTo, detachWindowHandlers, settleToCurrentDetent],
  );

  const moveDrag = useCallback(
    (e: PointerEvent) => {
      const d = dragRef.current;
      const el = sheetRef.current;
      if (!d || !el || e.pointerId !== d.pointerId) return;

      d.samples.push({ t: e.timeStamp, y: e.clientY });
      if (d.samples.length > 8) d.samples.shift();

      if (d.phase === "pending") {
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        if (Math.hypot(dx, dy) < LT_DRAG_SLOP_PX) return;

        const verticalIntent = Math.abs(dy) >= Math.abs(dx);
        const scroller = scrollRef.current;
        const listWantsScroll =
          d.inScroll &&
          detentRef.current === "full" &&
          !(scroller !== null && scroller.scrollTop <= 0 && dy > 0);
        if (!verticalIntent || listWantsScroll) {
          // Cử chỉ thuộc về cuộn danh sách / cuộn ngang chip: nhường lại cho trình duyệt
          dragRef.current = null;
          detachWindowHandlers();
          if (d.caught) settleToCurrentDetent();
          return;
        }

        d.phase = "active";
        d.originPointerY = e.clientY;
        d.originSheetY = yRef.current;
        el.setPointerCapture(e.pointerId);
        el.dataset.dragging = "true";
        return;
      }

      const { full, peek } = detentYsRef.current;
      const frame = frameHeightRef.current;
      const raw = d.originSheetY + (e.clientY - d.originPointerY);
      let y = raw;
      if (raw < full) y = full - rubberband(full - raw, frame, LT_RUBBERBAND);
      else if (raw > peek) y = peek + rubberband(raw - peek, frame, LT_RUBBERBAND);
      setY(y);
    },
    [detachWindowHandlers, setY, settleToCurrentDetent],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (hiddenRef.current || dragRef.current) return; // ngón tay thứ hai: bỏ qua
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const caught = springRef.current !== null || tweenTimerRef.current !== null;
    const y = caught ? stopMotion() : yRef.current;
    const scroller = scrollRef.current;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      inScroll: !!scroller && e.target instanceof Node && scroller.contains(e.target),
      caught,
      phase: "pending",
      originPointerY: e.clientY,
      originSheetY: y,
      samples: [{ t: e.timeStamp, y: e.clientY }],
    };
    detachWindowHandlers();
    const handlers = {
      move: moveDrag,
      up: (ev: PointerEvent) => finishDrag(ev, false),
      cancel: (ev: PointerEvent) => finishDrag(ev, true),
    };
    windowHandlersRef.current = handlers;
    window.addEventListener("pointermove", handlers.move);
    window.addEventListener("pointerup", handlers.up);
    window.addEventListener("pointercancel", handlers.cancel);
  };
  const cycleDetent = () => {
    if (hiddenRef.current) return;
    const next = nextDetentInCycle(detentRef.current);
    stopMotion();
    lastTargetRef.current = next;
    animateTo(detentYsRef.current[next], 0, "settle");
    onChangeRef.current(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape" || detentRef.current === "peek" || hiddenRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    stopMotion();
    lastTargetRef.current = "peek";
    animateTo(detentYsRef.current.peek, 0, "settle");
    onChangeRef.current("peek");
  };

  return (
    <section
      ref={sheetRef}
      className="lt-sheet lt-glass-thick"
      aria-label={ariaLabel}
      data-detent={detent}
      data-hidden={hidden ? "true" : undefined}
      aria-hidden={hidden || undefined}
      inert={hidden}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
    >
      <div className="lt-sheet__head">
        <button
          type="button"
          className="lt-sheet__grabber"
          aria-label={detent === "full" ? "Thu nhỏ danh sách truyện" : "Mở rộng danh sách truyện"}
          aria-expanded={detent !== "peek"}
          onClick={cycleDetent}
        >
          <span className="lt-sheet__grabber-bar" aria-hidden="true" />
        </button>
        <div className="lt-sheet__header">{header}</div>
      </div>
      <div ref={scrollRef} className="lt-sheet__scroll" inert={detent === "peek"}>
        {children}
      </div>
    </section>
  );
}
