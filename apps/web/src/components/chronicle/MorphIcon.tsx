"use client";

import type { ReactionType } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import type { ChronicleTab } from "./types";

export interface MorphIconProps {
  readonly active: boolean;
  readonly regular: React.ReactNode;
  readonly solid: React.ReactNode;
  readonly size?: number;
  readonly className?: string;
}

/**
 * Biểu tượng biến hình 2 lớp (Regular ↔ Solid) theo docs/DESIGN_RULES.md mục E:
 * lớp cũ thu nhỏ + mờ (scale 0.35 + blur 2px), lớp mới bung theo lò xo 260ms.
 */
export function MorphIcon({
  active,
  regular,
  solid,
  size = 20,
  className,
}: MorphIconProps) {
  return (
    <span
      className={`chr-morph-icon${className ? ` ${className}` : ""}`}
      data-active={active ? "true" : "false"}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="chr-morph-icon__layer is-regular">{regular}</span>
      <span className="chr-morph-icon__layer is-solid">{solid}</span>
    </span>
  );
}

const STROKE = 1.55;

export function MorphTabGlyph({
  tab,
  active,
  size = 20,
}: {
  readonly tab: ChronicleTab;
  readonly active: boolean;
  readonly size?: number;
}) {
  if (tab === "map") {
    return (
      <MorphIcon
        active={active}
        size={size}
        regular={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M3.5 6.2 9 4l6 2.2L20.5 4v13.8L15 20l-6-2.2L3.5 20V6.2Z"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinejoin="round"
            />
            <path d="M9 4v13.8M15 6.2V20" stroke="currentColor" strokeWidth={STROKE} opacity="0.55" />
          </svg>
        }
        solid={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M3.5 6.2 9 4v13.8L3.5 20V6.2Z"
              fill="currentColor"
              fillOpacity="0.88"
            />
            <path
              d="M9 4l6 2.2V20l-6-2.2V4Z"
              fill="currentColor"
              fillOpacity="0.45"
            />
            <path
              d="M15 6.2 20.5 4v13.8L15 20V6.2Z"
              fill="currentColor"
              fillOpacity="0.88"
            />
            <path
              d="M3.5 6.2 9 4l6 2.2L20.5 4v13.8L15 20l-6-2.2L3.5 20V6.2Z"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinejoin="round"
            />
          </svg>
        }
      />
    );
  }

  if (tab === "feed") {
    return (
      <MorphIcon
        active={active}
        size={size}
        regular={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 4.8A2.3 2.3 0 0 1 7.3 2.5h10.2a2 2 0 0 1 2 2v14.8a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 19.3V4.8Z"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinejoin="round"
            />
            <path
              d="M9 7.5h6.5M9 11.5h6.5M9 15.5h4.2"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinecap="round"
            />
          </svg>
        }
        solid={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 4.8A2.3 2.3 0 0 1 7.3 2.5h10.2a2 2 0 0 1 2 2v14.8a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 19.3V4.8Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinejoin="round"
            />
            <path
              d="M9 7.5h6.5M9 11.5h6.5M9 15.5h4.2"
              stroke="var(--chr-surface, #fdfbf7)"
              strokeWidth={1.7}
              strokeLinecap="round"
            />
          </svg>
        }
      />
    );
  }

  if (tab === "compose") {
    return (
      <MorphIcon
        active={active}
        size={size}
        regular={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M19.6 3.4 12.4 10.6"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinecap="round"
            />
            <path
              d="M12.4 10.6c-2.6-.9-5.2.5-5.9 3.3-.4 1.8-1.5 3.2-3 4.2 3.4 1.6 7.4.8 9.2-2.2 1-1.7 1.1-3.8-.3-5.3Z"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinejoin="round"
            />
            <path
              d="M7 17.6c.9-.2 2-.9 2.6-1.9"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinecap="round"
              opacity="0.55"
            />
          </svg>
        }
        solid={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M19.6 3.4 12.4 10.6"
              stroke="currentColor"
              strokeWidth={2.1}
              strokeLinecap="round"
            />
            <path
              d="M12.4 10.6c-2.6-.9-5.2.5-5.9 3.3-.4 1.8-1.5 3.2-3 4.2 3.4 1.6 7.4.8 9.2-2.2 1-1.7 1.1-3.8-.3-5.3Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth={STROKE}
              strokeLinejoin="round"
            />
          </svg>
        }
      />
    );
  }

  if (tab === "passport") {
    return (
      <MorphIcon
        active={active}
        size={size}
        regular={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <rect
              x="4.5"
              y="3"
              width="15"
              height="18"
              rx="2.5"
              stroke="currentColor"
              strokeWidth={STROKE}
            />
            <circle cx="12" cy="10.5" r="3.2" stroke="currentColor" strokeWidth={STROKE} />
            <path d="M8.5 17h7" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" />
          </svg>
        }
        solid={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <rect
              x="4.5"
              y="3"
              width="15"
              height="18"
              rx="2.5"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth={STROKE}
            />
            <circle cx="12" cy="10.5" r="3.2" stroke="var(--chr-surface, #fdfbf7)" strokeWidth={1.6} />
            <path
              d="M8.5 17h7"
              stroke="var(--chr-surface, #fdfbf7)"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          </svg>
        }
      />
    );
  }

  return (
    <MorphIcon
      active={active}
      size={size}
      regular={
        <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="8.2" r="3.5" stroke="currentColor" strokeWidth={STROKE} />
          <path
            d="M5.2 19.5c.8-3.4 3.4-5.3 6.8-5.3s6 1.9 6.8 5.3"
            stroke="currentColor"
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
        </svg>
      }
      solid={
        <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="8.2" r="3.5" fill="currentColor" stroke="currentColor" strokeWidth={STROKE} />
          <path
            d="M5.2 19.5c.8-3.4 3.4-5.3 6.8-5.3s6 1.9 6.8 5.3H5.2Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
        </svg>
      }
    />
  );
}

export function MorphPlayPauseIcon({
  playing,
  size = 15,
}: {
  readonly playing: boolean;
  readonly size?: number;
}) {
  return (
    <MorphIcon
      active={playing}
      size={size}
      regular={
        <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7.5 5.4c0-1 1.1-1.6 1.9-1.1l10.2 6.6c.8.5.8 1.7 0 2.2L9.4 19.7c-.8.5-1.9-.1-1.9-1.1V5.4Z" />
        </svg>
      }
      solid={
        <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
          <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
        </svg>
      }
    />
  );
}

export function MorphReactionIcon({
  type,
  active,
  size = 15,
}: {
  readonly type: ReactionType;
  readonly active: boolean;
  readonly size?: number;
}) {
  if (type === "CAPTIVATING") {
    return (
      <MorphIcon
        active={active}
        size={size}
        regular={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M12.3 3.2c.6 3.5-2.6 5.2-2.6 8.3a2.3 2.3 0 0 0 4.6.4c0-1.4-.6-2.5-.6-2.5 2.7 1.7 4.3 4.3 4.3 7.1a6 6 0 1 1-12 0c0-4.1 3.3-7.4 6.3-13.3Z"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
          </svg>
        }
        solid={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M12.3 3.2c.6 3.5-2.6 5.2-2.6 8.3a2.3 2.3 0 0 0 4.6.4c0-1.4-.6-2.5-.6-2.5 2.7 1.7 4.3 4.3 4.3 7.1a6 6 0 1 1-12 0c0-4.1 3.3-7.4 6.3-13.3Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        }
      />
    );
  }

  if (type === "NOSTALGIC") {
    return (
      <MorphIcon
        active={active}
        size={size}
        regular={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 19.6s-7-4.5-7-10.1A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 7 2.7c0 5.6-7 10.1-7 10.1Z"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
          </svg>
        }
        solid={
          <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 19.6s-7-4.5-7-10.1A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 7 2.7c0 5.6-7 10.1-7 10.1Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        }
      />
    );
  }

  return (
    <MorphIcon
      active={active}
      size={size}
      regular={
        <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <path
            d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.8 7.8 0 1 0 10 10Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      }
      solid={
        <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none">
          <path
            d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.8 7.8 0 1 0 10 10Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      }
    />
  );
}
