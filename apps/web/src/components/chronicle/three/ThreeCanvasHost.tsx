"use client";

// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export interface ThreeSceneContext {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly width: number;
  readonly height: number;
  readonly requestRender: () => void;
}

export interface ThreeSceneHandle<TState = unknown> {
  readonly update?: (nextState: TState) => void;
  readonly resize?: (width: number, height: number) => void;
  readonly renderFrame: (timeMs: number) => boolean;
  readonly dispose: () => void;
}

export interface ThreeCanvasHostProps<TState> {
  readonly className?: string;
  readonly ariaLabel?: string;
  readonly interactive?: boolean;
  readonly reducedMotion?: boolean;
  readonly sceneState: TState;
  readonly createScene: (
    ctx: ThreeSceneContext,
    initialState: TState,
  ) => ThreeSceneHandle<TState>;
  readonly onWebGlStatusChange?: (status: "ready" | "fallback") => void;
}

export function isWebGl2Available(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (typeof WebGL2RenderingContext === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2");
    return Boolean(gl && gl instanceof WebGL2RenderingContext);
  } catch {
    return false;
  }
}

export function disposeThreeHierarchy(root: THREE.Object3D): void {
  const disposeMat = (mat: THREE.Material) => {
    const record = mat as unknown as Record<string, unknown>;
    for (const key of [
      "map",
      "bumpMap",
      "normalMap",
      "roughnessMap",
      "metalnessMap",
      "emissiveMap",
      "alphaMap",
    ]) {
      const tex = record[key];
      if (tex instanceof THREE.Texture) {
        tex.dispose();
      }
    }
    mat.dispose();
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) disposeMat(m);
      } else if (obj.material) {
        disposeMat(obj.material);
      }
    }
  });
}

export function ThreeCanvasHost<TState>({
  className,
  ariaLabel,
  interactive = true,
  reducedMotion = false,
  sceneState,
  createScene,
  onWebGlStatusChange,
}: ThreeCanvasHostProps<TState>) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<ThreeSceneHandle<TState> | null>(null);
  const stateRef = useRef(sceneState);
  const createSceneRef = useRef(createScene);
  const statusCbRef = useRef(onWebGlStatusChange);
  const [status, setStatus] = useState<"idle" | "ready" | "fallback">("idle");

  stateRef.current = sceneState;
  createSceneRef.current = createScene;
  statusCbRef.current = onWebGlStatusChange;

  const scheduleRenderRef = useRef<() => void>(() => {});

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas || typeof window === "undefined") {
      return;
    }
    if (typeof WebGL2RenderingContext === "undefined") {
      setStatus("fallback");
      statusCbRef.current?.("fallback");
      return;
    }

    let gl: WebGL2RenderingContext | null = null;
    try {
      const ctx = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
      if (ctx && ctx instanceof WebGL2RenderingContext) {
        gl = ctx;
      }
    } catch {
      gl = null;
    }

    if (!gl) {
      setStatus("fallback");
      statusCbRef.current?.("fallback");
      return;
    }

    let disposed = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let handle: ThreeSceneHandle<TState> | null = null;

    const getDims = () => ({
      width: Math.max(120, wrap.clientWidth || 240),
      height: Math.max(120, wrap.clientHeight || 240),
    });

    try {
      const dims = getDims();
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        alpha: true,
        antialias: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(dims.width, dims.height, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;

      scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, dims.width / dims.height, 0.1, 100);

      const pump = (timeMs: number) => {
        rafId = 0;
        if (disposed || !handle || !renderer || !scene) return;
        const keepGoing = handle.renderFrame(timeMs);
        renderer.render(scene, camera);
        if (keepGoing && !reducedMotion) {
          rafId = window.requestAnimationFrame(pump);
        }
      };

      const requestRender = () => {
        if (disposed || rafId !== 0) return;
        rafId = window.requestAnimationFrame(pump);
      };
      scheduleRenderRef.current = requestRender;

      handle = createSceneRef.current(
        {
          canvas,
          renderer,
          scene,
          camera,
          width: dims.width,
          height: dims.height,
          requestRender,
        },
        stateRef.current,
      );
      handleRef.current = handle;

      setStatus("ready");
      statusCbRef.current?.("ready");
      pump(performance.now());

      let observer: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => {
          if (disposed || !renderer || !handle) return;
          const next = getDims();
          camera.aspect = next.width / next.height;
          camera.updateProjectionMatrix();
          renderer.setSize(next.width, next.height, false);
          handle.resize?.(next.width, next.height);
          requestRender();
        });
        observer.observe(wrap);
      }

      return () => {
        disposed = true;
        scheduleRenderRef.current = () => {};
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        observer?.disconnect();
        handleRef.current = null;
        try {
          handle?.dispose();
        } catch {
          // Ignore cleanup errors
        }
        if (scene) {
          disposeThreeHierarchy(scene);
        }
        try {
          renderer?.dispose();
        } catch {
          // Ignore
        }
      };
    } catch {
      disposed = true;
      setStatus("fallback");
      statusCbRef.current?.("fallback");
      if (scene) disposeThreeHierarchy(scene);
      try {
        renderer?.dispose();
      } catch {
        // Ignore
      }
      return undefined;
    }
  }, [reducedMotion]);

  useEffect(() => {
    const handle = handleRef.current;
    if (!handle) return;
    handle.update?.(sceneState);
    scheduleRenderRef.current();
  }, [sceneState]);

  return (
    <div
      ref={wrapRef}
      className={className}
      data-webgl-status={status}
      style={interactive ? undefined : { pointerEvents: "none" }}
    >
      <canvas
        ref={canvasRef}
        className="chr-three-canvas"
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
        style={{
          width: "100%",
          height: "100%",
          display: status === "fallback" ? "none" : "block",
        }}
      />
    </div>
  );
}
