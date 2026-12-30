// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import type { LandmarkVignetteKind } from "./nghe-ke-landing-data";

interface IconProps {
  readonly size?: number;
  readonly className?: string;
}

export function LanternCrestSvg({ size = 22, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 28 28"
      width={size}
    >
      <path
        d="M11 4h6M14 2v2M11 22h6M14 22v4M12 24.5l2 1.5 2-1.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M9.5 6.5C6.8 9.2 6.8 16.8 9.5 19.5c1.2 1.2 2.8 1.8 4.5 1.8s3.3-.6 4.5-1.8c2.7-2.7 2.7-10.3 0-13-1.2-1.2-2.8-1.8-4.5-1.8s-3.3.6-4.5 1.8Z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M14 4.7c-2 2.5-2 14.1 0 16.6M14 4.7c2 2.5 2 14.1 0 16.6"
        opacity="0.65"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <circle cx="14" cy="13" fill="currentColor" r="2.2" />
    </svg>
  );
}

export function QuillSvg({ size = 18, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M19.5 4.5c-5.2.3-9.8 3.6-12 8.7L6 18l4.8-1.5c5.1-2.2 8.4-6.8 8.7-12Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M5 19l5.5-5.5M14 19h6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function SunSvg({ size = 15, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function MoonSvg({ size = 15, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M20.2 14.7A7.8 7.8 0 0 1 9.3 3.8a8 8 0 1 0 10.9 10.9Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function PlaySvg({ size = 15, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path d="M7.5 5.4c0-1 1.1-1.6 1.9-1.1l10.2 6.6c.8.5.8 1.7 0 2.2L9.4 19.7c-.8.5-1.9-.1-1.9-1.1V5.4Z" />
    </svg>
  );
}

export function PauseSvg({ size = 15, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <rect height="14" rx="1.2" width="4" x="6.5" y="5" />
      <rect height="14" rx="1.2" width="4" x="13.5" y="5" />
    </svg>
  );
}

export function AudioWaveSvg({ size = 16, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12 4v16M8 8v8M16 7v10M4.5 10.5v3M19.5 10v4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function MapPinSvg({ size = 16, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12 21s6.5-5.3 6.5-11a6.5 6.5 0 1 0-13 0c0 5.7 6.5 11 6.5 11Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function SealSvg({ size = 16, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12 3l2.3 1.7 2.9-.3 1 2.7 2.5 1.4-.6 2.8 1.5 2.4-1.5 2.4.6 2.8-2.5 1.4-1 2.7-2.9-.3L12 21l-2.3-1.7-2.9.3-1-2.7-2.5-1.4.6-2.8-1.5-2.4 1.5-2.4-.6-2.8 2.5-1.4 1-2.7 2.9.3L12 3Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
      <path
        d="M8.8 12.2l2.1 2.1 4.4-4.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.75"
      />
    </svg>
  );
}

export function ShieldLockSvg({ size = 18, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12 3.2 5 6.3v5.4c0 4.5 3 8.4 7 9.5 4-1.1 7-5 7-9.5V6.3l-7-3.1Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.65"
      />
      <circle cx="12" cy="11.5" r="2.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 13.7v2.3" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  );
}

export function CompassSvg({ size = 16, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M15.4 8.6l-2 5.1-5.1 2 2-5.1 5.1-2Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.55"
      />
    </svg>
  );
}

export function FlameSvg({ size = 16, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M12.3 3.2c.6 3.5-2.6 5.2-2.6 8.3a2.3 2.3 0 0 0 4.6.4c0-1.4-.6-2.5-.6-2.5 2.7 1.7 4.3 4.3 4.3 7.1a6 6 0 1 1-12 0c0-4.1 3.3-7.4 6.3-13.3Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function ArrowRightSvg({ size = 16, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <path
        d="M5 12h14M13 6l6 6-6 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.85"
      />
    </svg>
  );
}

export function MenuSvg({ open, size = 18 }: { readonly open: boolean; readonly size?: number }) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size}>
      {open ? (
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.85"
        />
      ) : (
        <path
          d="M4 7h16M4 12h16M4 17h16"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.85"
        />
      )}
    </svg>
  );
}

/** Tiểu họa địa danh 2D vẽ tay nét mực Việt Nam */
export function LandmarkVignetteSvg({
  kind,
  size = 64,
  className,
}: {
  readonly kind: LandmarkVignetteKind;
  readonly size?: number;
  readonly className?: string;
}) {
  if (kind === "thap-rua") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        fill="none"
        height={size}
        viewBox="0 0 96 76"
        width={Math.round(size * 1.26)}
      >
        <path
          d="M10 60 Q48 54 86 60 M18 66 Q48 62 78 66"
          stroke="currentColor"
          strokeLinecap="round"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <ellipse
          cx="48"
          cy="56"
          fill="currentColor"
          fillOpacity="0.08"
          rx="26"
          ry="4.5"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <rect
          fill="currentColor"
          fillOpacity="0.06"
          height="14"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.5"
          width="32"
          x="32"
          y="40"
        />
        <rect height="11" rx="1" stroke="currentColor" strokeWidth="1.45" width="24" x="36" y="29" />
        <rect height="9" rx="1" stroke="currentColor" strokeWidth="1.4" width="16" x="40" y="20" />
        <path
          d="M36 20 L48 11 L60 20 M48 8v3"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
        <path
          d="M40 54v-7a3 3 0 0 1 6 0v7M50 54v-7a3 3 0 0 1 6 0v7M45 40v-6a3 3 0 0 1 6 0v6"
          stroke="currentColor"
          strokeWidth="1.35"
        />
      </svg>
    );
  }

  if (kind === "o-quan-chuong") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        fill="none"
        height={size}
        viewBox="0 0 96 76"
        width={Math.round(size * 1.26)}
      >
        <path
          d="M12 60 H84 M16 60 V36 H80 V60"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.5"
        />
        <path
          d="M41 60 V45 a7 7 0 0 1 14 0 V60 M24 60 V49 a4.5 4.5 0 0 1 9 0 V60 M63 60 V49 a4.5 4.5 0 0 1 9 0 V60"
          fill="currentColor"
          fillOpacity="0.08"
          stroke="currentColor"
          strokeWidth="1.45"
        />
        <rect height="11" rx="1" stroke="currentColor" strokeWidth="1.4" width="32" x="32" y="25" />
        <path
          d="M27 25 Q48 14 69 25 M31 19 Q48 10 65 19"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (kind === "truong-tien") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        fill="none"
        height={size}
        viewBox="0 0 96 76"
        width={Math.round(size * 1.26)}
      >
        <path
          d="M8 54 H88 M10 62 Q30 58 48 62 T86 62"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.45"
        />
        <path
          d="M12 54 Q24 34 36 54 Q48 32 60 54 Q72 34 84 54"
          fill="currentColor"
          fillOpacity="0.06"
          stroke="currentColor"
          strokeWidth="1.55"
        />
        <path
          d="M36 54v8M60 54v8M24 44v10M48 43v11M72 44v10"
          stroke="currentColor"
          strokeOpacity="0.6"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (kind === "chua-cau") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        fill="none"
        height={size}
        viewBox="0 0 96 76"
        width={Math.round(size * 1.26)}
      >
        <path d="M10 58 Q48 52 86 58" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" />
        <path
          d="M18 48 Q48 40 78 48 L82 54 Q48 46 14 54 Z"
          fill="currentColor"
          fillOpacity="0.08"
          stroke="currentColor"
          strokeWidth="1.45"
        />
        <path
          d="M22 47 V34 L34 26 L62 26 L74 34 V47"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.45"
        />
        <path
          d="M30 26 L48 16 L66 26"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (kind === "cau-mong") {
    return (
      <svg
        aria-hidden="true"
        className={className}
        fill="none"
        height={size}
        viewBox="0 0 96 76"
        width={Math.round(size * 1.26)}
      >
        <path d="M10 58 H86 M14 64 Q48 60 82 64" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M14 56 Q48 30 82 56"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
        />
        <path
          d="M24 52 Q48 37 72 52 M30 49v7M40 44v12M56 44v12M66 49v7"
          stroke="currentColor"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 96 76"
      width={Math.round(size * 1.26)}
    >
      <path d="M12 60 Q30 56 48 60 T84 60" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M42 58 L44.5 28 H51.5 L54 58 Z"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
      <rect height="6" rx="1" stroke="currentColor" strokeWidth="1.4" width="11" x="42.5" y="22" />
      <path d="M41 22 L48 15 L55 22" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M56 24 L78 16 M56 26 L80 28"
        stroke="currentColor"
        strokeDasharray="2 3"
        strokeLinecap="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}
