"use client";

import {
  type ArtifactId,
  type ArtifactUnlockState,
  computeArtifactUnlockStates,
  type FeedStory,
  type PassportResponse,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CloseIcon, MapPinIcon } from "../demo/DemoIcons";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { type ArtifactSceneState, createArtifactScene } from "./three/artifact-scene";
import { ThreeCanvasHost } from "./three/ThreeCanvasHost";
import type { DemoTheme, LanternTrail } from "./types";

export interface ArtifactCabinetWebProps {
  readonly theme: DemoTheme;
  readonly stories: readonly FeedStory[];
  readonly passport: PassportResponse | null;
  readonly trails: readonly LanternTrail[];
  readonly streakDays: number;
  readonly reducedMotion?: boolean;
  readonly initialArtifactId?: ArtifactId | null;
  readonly onClearInitialArtifact?: () => void;
  readonly onSelectProvince?: (provinceCode: string) => void;
  readonly onOpenGazetteer?: (provinceCode: string) => void;
}

const STAND_TIER_LABEL: Readonly<Record<ArtifactUnlockState["artifact"]["standTier"], string>> = {
  lacquer: "Đế Sơn Mài",
  bronze: "Đế Đồng Hun",
  jade: "Đế Ngọc Chàm",
};

type HeritageMaterialId = "son-mai" | "dong-hun" | "gom-men-ngoc" | "giay-do";

const HERITAGE_MATERIAL_LABEL: Readonly<Record<HeritageMaterialId, string>> = {
  "son-mai": "Sơn mài son trầm",
  "dong-hun": "Đồng hun",
  "gom-men-ngoc": "Gốm men ngọc",
  "giay-do": "Giấy Dó ngà",
};

export function resolveArtifactMaterial(
  entry: ArtifactUnlockState,
  index: number,
): HeritageMaterialId {
  if (entry.artifact.standTier === "lacquer") return "son-mai";
  if (entry.artifact.standTier === "bronze") return index % 2 === 0 ? "dong-hun" : "giay-do";
  return index % 3 === 0 ? "giay-do" : "gom-men-ngoc";
}

export function ArtifactCabinetWeb({
  theme,
  stories,
  passport,
  trails,
  streakDays,
  reducedMotion = false,
  initialArtifactId = null,
  onClearInitialArtifact,
  onSelectProvince,
  onOpenGazetteer,
}: ArtifactCabinetWebProps) {
  const [filter, setFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [activeId, setActiveId] = useState<ArtifactId | null>(initialArtifactId);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    if (initialArtifactId) {
      setActiveId(initialArtifactId);
    }
  }, [initialArtifactId]);

  const states = useMemo(() => {
    const unlockedIds = new Set(
      stories.filter((s) => s.viewer.unlock_state !== "LOCKED").map((s) => s.id),
    );
    return computeArtifactUnlockStates({
      stories,
      unlockedStoryIds: unlockedIds,
      passportEntries: passport?.provinces ?? [],
      trails,
      streakDays,
    });
  }, [stories, passport?.provinces, trails, streakDays]);

  const unlockedCount = useMemo(() => states.filter((s) => s.unlocked).length, [states]);

  const visibleStates = useMemo(
    () =>
      states.filter((item) => {
        if (filter === "unlocked") return item.unlocked;
        if (filter === "locked") return !item.unlocked;
        return true;
      }),
    [states, filter],
  );

  const activeEntry = useMemo(
    () => (activeId ? (states.find((s) => s.artifact.id === activeId) ?? null) : null),
    [states, activeId],
  );

  const closeInspector = useCallback(() => {
    setActiveId(null);
    onClearInitialArtifact?.();
  }, [onClearInitialArtifact]);

  useEffect(() => {
    if (!activeEntry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeInspector();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeEntry, closeInspector]);

  const inspectorSceneState = useMemo<ArtifactSceneState | null>(() => {
    if (!activeEntry) return null;
    return {
      meshKind: activeEntry.artifact.meshKind,
      standTier: activeEntry.artifact.standTier,
      unlocked: activeEntry.unlocked,
      reducedMotion,
    };
  }, [activeEntry, reducedMotion]);

  return (
    <section className="chr-artifacts" data-theme={theme} aria-label="Tủ Hiện Vật 3D Sưu Tầm">
      <header className="chr-artifacts__head">
        <div>
          <p className="chr-pp-eyebrow chr-t-micro">Kho báu văn hóa 3D · Không tiền thật</p>
          <h2 className="chr-artifacts__title">
            Tủ Hiện Vật 3D ({unlockedCount}/{states.length})
          </h2>
        </div>

        <fieldset className="chr-pp-filters" aria-label="Lọc hiện vật 3D">
          <button
            type="button"
            className="chr-pp-filter-chip chr-t-label chr-tabular"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            Tất cả ({states.length})
          </button>
          <button
            type="button"
            className="chr-pp-filter-chip chr-t-label chr-tabular"
            aria-pressed={filter === "unlocked"}
            onClick={() => setFilter("unlocked")}
          >
            Đã mở ({unlockedCount})
          </button>
          <button
            type="button"
            className="chr-pp-filter-chip chr-t-label chr-tabular"
            aria-pressed={filter === "locked"}
            onClick={() => setFilter("locked")}
          >
            Chưa mở ({states.length - unlockedCount})
          </button>
        </fieldset>
      </header>

      <ul className="chr-artifacts__grid">
        {visibleStates.map((item, idx) => {
          const material = resolveArtifactMaterial(item, idx);
          const isWide = idx % 3 === 0 && visibleStates.length > 2;
          const handleTiltMove = (e: React.PointerEvent<HTMLButtonElement>) => {
            if (!item.unlocked || reducedMotion) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
            e.currentTarget.style.setProperty("--chr-rx", `${(-ny * 5).toFixed(2)}deg`);
            e.currentTarget.style.setProperty("--chr-ry", `${(nx * 5).toFixed(2)}deg`);
            e.currentTarget.style.setProperty("--chr-mx", `${((nx + 1) * 50).toFixed(1)}%`);
            e.currentTarget.style.setProperty("--chr-my", `${((ny + 1) * 50).toFixed(1)}%`);
          };
          const handleTiltLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
            e.currentTarget.style.setProperty("--chr-rx", "0deg");
            e.currentTarget.style.setProperty("--chr-ry", "0deg");
          };
          return (
            <li
              key={item.artifact.id}
              className={`chr-artifact-bento-item${isWide ? " is-wide" : ""}`}
            >
              <button
                type="button"
                className={`chr-artifact-card${item.unlocked ? " is-unlocked" : ""}`}
                data-tier={item.artifact.standTier}
                data-material={material}
                onPointerMove={handleTiltMove}
                onPointerLeave={handleTiltLeave}
                onClick={() => setActiveId(item.artifact.id)}
              >
                <span className="chr-artifact-card__material">
                  {HERITAGE_MATERIAL_LABEL[material]}
                </span>
                <span className="chr-artifact-card__icon" aria-hidden="true">
                  <RegionalSealGlyph provinceCode={item.artifact.provinceCode} size={42} />
                </span>
                <span className="chr-artifact-card__title">{item.artifact.title}</span>
                <span className="chr-artifact-card__rule chr-t-micro">
                  {item.unlocked ? "Đã sưu tầm" : item.artifact.unlockRuleLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {activeEntry && inspectorSceneState && (
        <div
          className="chr-ritual-layer chr-artifact-modal-layer"
          data-theme={theme}
          role="dialog"
          aria-modal="true"
          aria-labelledby="chr-artifact-modal-title"
        >
          <button
            type="button"
            className="chr-ritual__scrim"
            aria-label="Đóng trình soi hiện vật 3D"
            tabIndex={-1}
            onClick={closeInspector}
          />

          <article className="chr-artifact-modal chr-glass">
            <header className="chr-artifact-modal__head">
              <div>
                <p className="chr-pp-eyebrow chr-t-micro">
                  {activeEntry.artifact.originRegion} · {STAND_TIER_LABEL[activeEntry.artifact.standTier]}
                </p>
                <h2 id="chr-artifact-modal-title" className="chr-artifact-modal__title">
                  {activeEntry.artifact.title}
                </h2>
              </div>
              <button
                type="button"
                className="chr-ritual__close"
                onClick={closeInspector}
                aria-label="Đóng hiện vật 3D"
              >
                <CloseIcon size={18} />
              </button>
            </header>

            <div className="chr-artifact-modal__stage">
              <ThreeCanvasHost
                className="chr-artifact-modal__canvas"
                ariaLabel={`Mô hình 3D ${activeEntry.artifact.title}. Kéo để xoay 360 độ, cuộn để thu phóng.`}
                reducedMotion={reducedMotion}
                sceneState={inspectorSceneState}
                createScene={createArtifactScene}
                onWebGlStatusChange={(s) => setWebglReady(s === "ready")}
              />
              {!webglReady && (
                <div className="chr-artifact-modal__fallback">
                  <RegionalSealGlyph provinceCode={activeEntry.artifact.provinceCode} size={56} />
                  <span className="chr-t-micro">{activeEntry.artifact.title}</span>
                </div>
              )}
            </div>

            <div className="chr-artifact-modal__info">
              <p className="chr-t-body">{activeEntry.artifact.loreSummary}</p>
              <p className="chr-artifact-modal__rule chr-t-label chr-tabular">
                Điều kiện mở khóa: {activeEntry.artifact.unlockRuleLabel} ({activeEntry.progressCurrent}/
                {activeEntry.progressTarget})
              </p>

              <div className="chr-artifact-modal__actions">
                {onSelectProvince && (
                  <button
                    type="button"
                    className="chr-pp-modal-btn is-primary chr-t-label"
                    onClick={() => {
                      const code = activeEntry.artifact.provinceCode;
                      closeInspector();
                      onSelectProvince(code);
                    }}
                  >
                    <MapPinIcon size={14} />
                    <span>Bay tới vùng đất</span>
                  </button>
                )}
                {onOpenGazetteer && (
                  <button
                    type="button"
                    className="chr-pp-modal-btn chr-t-label"
                    onClick={() => {
                      const code = activeEntry.artifact.provinceCode;
                      closeInspector();
                      onOpenGazetteer(code);
                    }}
                  >
                    <span>Xem Dư Địa Chí</span>
                  </button>
                )}
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
