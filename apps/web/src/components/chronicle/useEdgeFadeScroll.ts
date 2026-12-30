"use client";

// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface EdgeFadeScrollState<T extends HTMLElement = HTMLElement> {
  readonly ref: React.RefCallback<T>;
  readonly atStart: boolean;
  readonly atEnd: boolean;
  readonly overflowing: boolean;
  readonly style: React.CSSProperties | undefined;
  readonly onScroll: () => void;
}

const EDGE_FADE_PX = 20;
const EDGE_EPSILON_PX = 2;

export function buildEdgeFadeMask(atStart: boolean, atEnd: boolean): string | undefined {
  if (atStart && atEnd) return undefined;
  const left = atStart ? "#000 0px" : `transparent, #000 ${EDGE_FADE_PX}px`;
  const right = atEnd ? "#000 100%" : `#000 calc(100% - ${EDGE_FADE_PX}px), transparent`;
  return `linear-gradient(to right, ${left}, ${right})`;
}

/**
 * Làm mượt thanh cuộn ngang bằng mask-image mờ 20px ở hai mép, tự động tắt fade khi cuộn chạm kịch.
 * Hỗ trợ mount trễ (drawer/sheet/modal) nhờ callback ref + ResizeObserver + MutationObserver.
 */
export function useEdgeFadeScroll<T extends HTMLElement = HTMLElement>(): EdgeFadeScrollState<T> {
  const [node, setNode] = useState<T | null>(null);
  const nodeRef = useRef<T | null>(null);
  const [edges, setEdges] = useState<{ atStart: boolean; atEnd: boolean; overflowing: boolean }>({
    atStart: true,
    atEnd: true,
    overflowing: false,
  });

  const ref = useCallback<React.RefCallback<T>>((el) => {
    nodeRef.current = el;
    setNode(el);
  }, []);

  const measure = useCallback(() => {
    const el = nodeRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= EDGE_EPSILON_PX) {
      setEdges((prev) =>
        prev.atStart && prev.atEnd && !prev.overflowing
          ? prev
          : { atStart: true, atEnd: true, overflowing: false },
      );
      return;
    }
    const atStart = el.scrollLeft <= EDGE_EPSILON_PX;
    const atEnd = el.scrollLeft >= maxScroll - EDGE_EPSILON_PX;
    setEdges((prev) =>
      prev.atStart === atStart && prev.atEnd === atEnd && prev.overflowing
        ? prev
        : { atStart, atEnd, overflowing: true },
    );
  }, []);

  useEffect(() => {
    if (!node) return;
    measure();
    const rafId =
      typeof window !== "undefined" && typeof window.requestAnimationFrame === "function"
        ? window.requestAnimationFrame(measure)
        : null;

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(node);

    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(measure) : null;
    mo?.observe(node, { childList: true, subtree: true, characterData: true });

    window.addEventListener("resize", measure);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [node, measure]);

  const style = useMemo<React.CSSProperties | undefined>(() => {
    const mask = buildEdgeFadeMask(edges.atStart, edges.atEnd);
    if (!mask) return undefined;
    return {
      maskImage: mask,
      WebkitMaskImage: mask,
    };
  }, [edges.atStart, edges.atEnd]);

  return {
    ref,
    atStart: edges.atStart,
    atEnd: edges.atEnd,
    overflowing: edges.overflowing,
    style,
    onScroll: measure,
  };
}
