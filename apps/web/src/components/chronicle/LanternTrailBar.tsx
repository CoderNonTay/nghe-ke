"use client";

import { type ArtifactId, computeTrailProgress } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "../demo/DemoIcons";
import { formatTrailStopRoman } from "./data/lantern-trails";
import type { LanternTrail, LanternTrailStop } from "./types";

export interface LanternTrailBarProps {
  trails: readonly LanternTrail[];
  activeTrail: LanternTrail | null;
  selectedStoryId: string | null;
  isMobileLayout?: boolean;
  onSelectTrail: (trailId: string | null) => void;
  onFocusStop: (stop: LanternTrailStop) => void;
  onInspectArtifact?: (artifactId: ArtifactId) => void;
}

function formatKm(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return "< 0,1 km";
  if (km < 10) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km)} km`;
}

export function LanternTrailBar({
  trails,
  activeTrail,
  selectedStoryId,
  isMobileLayout = false,
  onSelectTrail,
  onFocusStop,
  onInspectArtifact,
}: LanternTrailBarProps) {
  const [cluesExpanded, setCluesExpanded] = useState(false);

  const progress = useMemo(
    () => (activeTrail ? computeTrailProgress(activeTrail) : null),
    [activeTrail],
  );

  if (!activeTrail || !progress) return null;

  const unlockedCount = progress.completedCount;
  const activeIdx = Math.max(
    0,
    activeTrail.stops.findIndex((s) => s.story.id === selectedStoryId),
  );
  const currentStop =
    activeTrail.stops[activeIdx] ??
    activeTrail.stops.find((s) => !s.unlocked) ??
    activeTrail.stops[0] ??
    null;
  const currentStageMeta = currentStop
    ? progress.stages.find((st) => st.order === currentStop.order) ?? progress.stages[0]
    : progress.stages[0];

  const prevStop =
    activeIdx > 0 ? activeTrail.stops[activeIdx - 1] : activeTrail.stops[activeTrail.stops.length - 1];
  const nextStop =
    activeIdx < activeTrail.stops.length - 1
      ? activeTrail.stops[activeIdx + 1]
      : activeTrail.stops[0];

  return (
    <aside
      className={`chr-trail-bar chr-glass${isMobileLayout ? " is-mobile" : ""}`}
      aria-label={`Cung đường đèn lồng: ${activeTrail.title}`}
    >
      <div className="chr-trail-bar__head">
        <div className="chr-trail-bar__meta">
          <span className="chr-t-micro chr-trail-bar__kicker">
            5 Cung Đường Đèn Lồng · {activeTrail.provinceName} ·{" "}
            <span className="chr-tabular">{formatKm(activeTrail.totalDistanceKm)}</span>
          </span>
          <h3 className="chr-trail-bar__title">{activeTrail.title}</h3>
        </div>
        <button
          type="button"
          className="chr-trail-bar__close"
          onClick={() => onSelectTrail(null)}
          aria-label="Đóng cung đường đèn lồng"
          title="Đóng tuyến"
        >
          <CloseIcon size={14} />
        </button>
      </div>

      <div className="chr-trail-bar__switcher" role="tablist" aria-label="Chọn 5 cung đường đèn lồng">
        {trails.map((trail, i) => {
          const active = trail.id === activeTrail.id;
          return (
            <button
              key={trail.id}
              type="button"
              role="tab"
              aria-selected={active}
              className="chr-trail-bar__switch-pill chr-t-micro"
              onClick={() => onSelectTrail(trail.id)}
              title={trail.title}
            >
              {formatTrailStopRoman(i + 1)} · {trail.provinceName.replace(/^(TP\.|Tỉnh)\s+/i, "")}
            </button>
          );
        })}
      </div>

      <div className="chr-trail-bar__progress">
        <span className="chr-trail-bar__tally chr-t-micro chr-tabular">
          {unlockedCount}/{activeTrail.stops.length} chặng đã thắp
        </span>
        <div className="chr-trail-bar__stops">
          {activeTrail.stops.map((stop) => {
            const roman = formatTrailStopRoman(stop.order);
            const isSelected = stop.story.id === selectedStoryId;
            return (
              <button
                key={stop.story.id}
                type="button"
                className={`chr-trail-bar__stop${stop.unlocked ? " is-unlocked" : ""}${isSelected ? " is-current" : ""}`}
                onClick={() => onFocusStop(stop)}
                aria-label={`Chặng ${roman}: ${stop.story.title}`}
                title={`Chặng ${roman} · ${stop.story.place_label || stop.story.title}`}
              >
                {roman}
              </button>
            );
          })}
        </div>
      </div>

      {currentStop && (
        <div className="chr-trail-bar__nav">
          <button
            type="button"
            className="chr-trail-bar__step-btn"
            onClick={() => prevStop && onFocusStop(prevStop)}
            aria-label="Chặng trước"
          >
            <ChevronLeftIcon size={15} />
          </button>
          <button
            type="button"
            className="chr-trail-bar__current-cta"
            onClick={() => onFocusStop(currentStop)}
          >
            <span className="chr-t-micro chr-trail-bar__current-roman">
              Chặng {formatTrailStopRoman(currentStop.order)}
            </span>
            <span className="chr-trail-bar__current-name">{currentStop.story.title}</span>
          </button>
          <button
            type="button"
            className="chr-trail-bar__step-btn"
            onClick={() => nextStop && onFocusStop(nextStop)}
            aria-label="Chặng kế tiếp"
          >
            <ChevronRightIcon size={15} />
          </button>
        </div>
      )}

      <div className="chr-trail-bar__clue-strip">
        {currentStageMeta && (
          <div className="chr-trail-bar__clue-copy">
            <span className="chr-t-micro chr-trail-bar__hint">{currentStageMeta.directionalHint}</span>
            <p className="chr-trail-bar__clue-text">{currentStageMeta.cluePrompt}</p>
          </div>
        )}
        <div className="chr-trail-bar__clue-actions">
          <button
            type="button"
            className="chr-trail-bar__clue-toggle chr-t-micro"
            aria-expanded={cluesExpanded}
            onClick={() => setCluesExpanded((prev) => !prev)}
          >
            {cluesExpanded ? "Thu gọn manh mối" : "Lộ trình manh mối"}
          </button>
          <span
            className={`chr-trail-bar__seal-badge chr-t-micro${progress.isCompleted ? " is-complete" : ""}`}
          >
            {progress.isCompleted
              ? `Hoàn tất · ${progress.completionSealTitle}`
              : progress.completionSealTitle}
          </span>
          {onInspectArtifact && (
            <button
              type="button"
              className="chr-trail-bar__artifact-btn chr-t-micro"
              onClick={() => onInspectArtifact(progress.rewardArtifactId)}
            >
              Soi hiện vật 3D
            </button>
          )}
        </div>
      </div>

      {cluesExpanded && (
        <ol className="chr-trail-bar__stepper" aria-label="Tiến trình manh mối các chặng">
          {progress.stages.map((stage, idx) => {
            const stop = activeTrail.stops[idx];
            return (
              <li
                key={stage.order}
                className={`chr-trail-bar__stage${stop?.unlocked ? " is-unlocked" : ""}`}
              >
                <div className="chr-trail-bar__stage-head">
                  <strong className="chr-t-micro">{stage.milestoneLabel}</strong>
                  <span className="chr-t-micro">{stage.directionalHint}</span>
                </div>
                <p className="chr-t-micro chr-trail-bar__stage-clue">{stage.cluePrompt}</p>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
