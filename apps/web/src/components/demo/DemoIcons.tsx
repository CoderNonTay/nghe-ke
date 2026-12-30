// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";

interface IconProps {
  size?: number;
  className?: string;
}

export function LanternCrestIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M11 4h6M14 2v2M11 22h6M14 22v4M12 24.5l2 1.5 2-1.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 6.5C6.8 9.2 6.8 16.8 9.5 19.5c1.2 1.2 2.8 1.8 4.5 1.8s3.3-.6 4.5-1.8c2.7-2.7 2.7-10.3 0-13-1.2-1.2-2.8-1.8-4.5-1.8s-3.3.6-4.5 1.8Z"
        stroke="currentColor"
        strokeWidth="1.7"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M14 4.7c-2 2.5-2 14.1 0 16.6M14 4.7c2 2.5 2 14.1 0 16.6"
        stroke="currentColor"
        strokeWidth="1.3"
        opacity="0.65"
      />
      <circle cx="14" cy="13" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function FlameIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.3 3.2c.6 3.5-2.6 5.2-2.6 8.3a2.3 2.3 0 0 0 4.6.4c0-1.4-.6-2.5-.6-2.5 2.7 1.7 4.3 4.3 4.3 7.1a6 6 0 1 1-12 0c0-4.1 3.3-7.4 6.3-13.3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PassportIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="3" width="16" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="10.5" r="3.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8.5 10.5h7M12 7c1.2 1 1.2 6 0 7M12 7c-1.2 1-1.2 6 0 7M8.5 17h7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function QuillIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M19.5 4.5c-5.2.3-9.8 3.6-12 8.7L6 18l4.8-1.5c5.1-2.2 8.4-6.8 8.7-12Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 19l5.5-5.5M14 19h6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SunIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MoonIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20.2 14.7A7.8 7.8 0 0 1 9.3 3.8a8 8 0 1 0 10.9 10.9Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SearchIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function RadarIcon({ size = 17, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" opacity="0.45" />
      <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.6" opacity="0.75" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
      <path d="M12 12l5.2-5.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function MapPinIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 21s6.5-5.3 6.5-11a6.5 6.5 0 1 0-13 0c0 5.7 6.5 11 6.5 11Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function LockIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M8.5 11V8a3.5 3.5 0 1 1 7 0v3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CheckSealIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 3l2.3 1.7 2.9-.3 1 2.7 2.5 1.4-.6 2.8 1.5 2.4-1.5 2.4.6 2.8-2.5 1.4-1 2.7-2.9-.3L12 21l-2.3-1.7-2.9.3-1-2.7-2.5-1.4.6-2.8-1.5-2.4 1.5-2.4-.6-2.8 2.5-1.4 1-2.7 2.9.3L12 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 12.2l2.1 2.1 4.4-4.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RadioWaveIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 4v16M8 8v8M16 7v10M4.5 10.5v3M19.5 10v4"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HeadphonesIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4.5 13.5V12a7.5 7.5 0 0 1 15 0v1.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="3.5" y="13.5" width="4" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.7" />
      <rect
        x="16.5"
        y="13.5"
        width="4"
        height="6"
        rx="1.8"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function MicVoiceIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="9" y="3.5" width="6" height="10.5" rx="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PlayIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.5 5.4c0-1 1.1-1.6 1.9-1.1l10.2 6.6c.8.5.8 1.7 0 2.2L9.4 19.7c-.8.5-1.9-.1-1.9-1.1V5.4Z" />
    </svg>
  );
}

export function PauseIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
    </svg>
  );
}

export function BookmarkIcon({
  size = 16,
  filled = false,
  className,
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.5 4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V21l-5.5-3.4L6.5 21V4.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CommentIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H10l-4.5 3.5V16H7.5A2.5 2.5 0 0 1 5 13.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CloseIcon({ size = 18, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.5 6.5l11 11M17.5 6.5l-11 11"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PlusIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function MinusIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronLeftIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14.5 6.5L9 12l5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronRightIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M9.5 6.5L15 12l-5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronDownIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.5 9.5L12 15l5.5-5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronUpIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.5 14.5L12 9l5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GridListIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="4.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.65" />
      <rect
        x="13.5"
        y="4.5"
        width="6.5"
        height="6.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <rect
        x="4"
        y="13.5"
        width="6.5"
        height="6.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <rect
        x="13.5"
        y="13.5"
        width="6.5"
        height="6.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.65"
      />
    </svg>
  );
}

export function CompassIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M15.4 8.6l-2 5.1-5.1 2 2-5.1 5.1-2Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CategoryIcon({
  category,
  size = 15,
  className,
}: IconProps & { category: "LEGEND_MYSTERY" | "CULTURE_HISTORY" | "STREET_LIFE" }) {
  if (category === "LEGEND_MYSTERY") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M12 3v2M9 6.5h6l1.5 9.5a2 2 0 0 1-2 2.3h-5a2 2 0 0 1-2-2.3L9 6.5Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M12 10.5c.8 1.1.8 2.4 0 3.2-.8-.8-.8-2.1 0-3.2ZM9.5 21h5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (category === "CULTURE_HISTORY") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M4 9.5L12 4.5l8 5M6 9.5v8.5M10 9.5v8.5M14 9.5v8.5M18 9.5v8.5M3.5 18.5h17"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 10.5h11v4.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-4.5ZM16 11.5h2a2 2 0 0 1 0 4h-2M8.5 7c0-1.2 1-1.5 1-2.5M12.5 7c0-1.2 1-1.5 1-2.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Dải họa tiết mềm gợi không khí văn hóa Việt trên đầu trang đọc truyện */
export function StoryHeaderMotif({
  category,
}: {
  category: "LEGEND_MYSTERY" | "CULTURE_HISTORY" | "STREET_LIFE";
}) {
  if (category === "LEGEND_MYSTERY") {
    return (
      <svg
        className="nk-reader-motif-svg"
        viewBox="0 0 460 112"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 78 C 85 52, 160 96, 250 68 C 335 42, 400 84, 460 62"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.1"
          opacity="0.24"
        />
        <path
          d="M0 94 C 110 70, 210 108, 320 82 C 385 66, 428 86, 460 76"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          opacity="0.16"
        />
        <circle cx="386" cy="40" r="22" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.2" />
        <circle cx="386" cy="40" r="11" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.26" />
        <circle cx="386" cy="40" r="2.8" fill="currentColor" opacity="0.45" />
      </svg>
    );
  }
  if (category === "CULTURE_HISTORY") {
    return (
      <svg
        className="nk-reader-motif-svg"
        viewBox="0 0 460 112"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 86 H460 M280 86 Q 345 34, 410 86 M304 86 Q 345 50, 386 86"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.15"
          opacity="0.24"
        />
        <path
          d="M24 86 Q 76 58, 128 86"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.16"
        />
        <line x1="345" y1="30" x2="345" y2="86" stroke="currentColor" strokeWidth="0.9" opacity="0.18" />
      </svg>
    );
  }
  return (
    <svg
      className="nk-reader-motif-svg"
      viewBox="0 0 460 112"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 84 C 70 72, 130 92, 200 80 C 275 68, 355 94, 460 74"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.22"
      />
      <path
        d="M356 68 C 356 54, 370 50, 370 38 M374 68 C 374 52, 388 48, 388 34 M392 68 C 392 56, 404 52, 404 42"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.26"
      />
    </svg>
  );
}

/** Biểu tượng bản đồ cổ cho thanh điều hướng dưới cùng trên di động */
export function MapAtlasIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.5 6.2 9 4l6 2.2L20.5 4v13.8L15 20l-6-2.2L3.5 20V6.2Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M9 4v13.8M15 6.2V20" stroke="currentColor" strokeWidth="1.5" opacity="0.7" />
    </svg>
  );
}

/** Biểu tượng cuốn cổ tịch cho tab Truyện trên di động */
export function BookScrollIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 4.8A2.3 2.3 0 0 1 7.3 2.5h10.2a2 2 0 0 1 2 2v14.8a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 19.3V4.8Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M9 7.5h6.5M9 11.5h6.5M9 15.5h4.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Biểu tượng hoa gió địa đồ cổ làm điểm nhấn trang trí tinh tế trên mặt biển */
export function CompassRoseWatermark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" opacity="0.55" />
      <circle cx="60" cy="60" r="34" stroke="currentColor" strokeWidth="0.8" opacity="0.45" />
      <path
        d="M60 8 L66 54 L112 60 L66 66 L60 112 L54 66 L8 60 L54 54 Z"
        stroke="currentColor"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path
        d="M27 27 L56 56 M93 27 L64 56 M93 93 L64 64 M27 93 L56 64"
        stroke="currentColor"
        strokeWidth="0.8"
        opacity="0.45"
      />
      <circle cx="60" cy="60" r="3.2" fill="currentColor" opacity="0.65" />
    </svg>
  );
}

/* ===== Liêu Trai: biểu tượng tab bar nét 1.5px, cùng trọng lượng (blueprint §4.7) ===== */
const LT_TAB_STROKE = 1.5;

export function LtTabMapIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.5 6.2 9 4l6 2.2L20.5 4v13.8L15 20l-6-2.2L3.5 20V6.2Z"
        stroke="currentColor"
        strokeWidth={LT_TAB_STROKE}
        strokeLinejoin="round"
      />
      <path d="M9 4v13.8M15 6.2V20" stroke="currentColor" strokeWidth={LT_TAB_STROKE} opacity="0.55" />
    </svg>
  );
}

export function LtTabFeedIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 4.8A2.3 2.3 0 0 1 7.3 2.5h10.2a2 2 0 0 1 2 2v14.8a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 19.3V4.8Z"
        stroke="currentColor"
        strokeWidth={LT_TAB_STROKE}
        strokeLinejoin="round"
      />
      <path d="M9 7.5h6.5M9 11.5h6.5M9 15.5h4.2" stroke="currentColor" strokeWidth={LT_TAB_STROKE} strokeLinecap="round" />
    </svg>
  );
}

/** Bút lông — tab Kể Chuyện (thay nút + nổi) */
export function BrushIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M19.6 3.4 12.4 10.6" stroke="currentColor" strokeWidth={LT_TAB_STROKE} strokeLinecap="round" />
      <path
        d="M12.4 10.6c-2.6-.9-5.2.5-5.9 3.3-.4 1.8-1.5 3.2-3 4.2 3.4 1.6 7.4.8 9.2-2.2 1-1.7 1.1-3.8-.3-5.3Z"
        stroke="currentColor"
        strokeWidth={LT_TAB_STROKE}
        strokeLinejoin="round"
      />
      <path d="M7 17.6c.9-.2 2-.9 2.6-1.9" stroke="currentColor" strokeWidth={LT_TAB_STROKE} strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function LtTabPocketIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="3" width="15" height="18" rx="2.5" stroke="currentColor" strokeWidth={LT_TAB_STROKE} />
      <circle cx="12" cy="10.5" r="3.2" stroke="currentColor" strokeWidth={LT_TAB_STROKE} />
      <path d="M8.5 17h7" stroke="currentColor" strokeWidth={LT_TAB_STROKE} strokeLinecap="round" />
    </svg>
  );
}

export function LtTabProfileIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="8.2" r="3.5" stroke="currentColor" strokeWidth={LT_TAB_STROKE} />
      <path
        d="M5.2 19.5c.8-3.4 3.4-5.3 6.8-5.3s6 1.9 6.8 5.3"
        stroke="currentColor"
        strokeWidth={LT_TAB_STROKE}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Vòng sóng — nút Quét tinh mảnh trong Peek sheet */
export function ScanWaveIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <circle cx="12" cy="12" r="5.2" stroke="currentColor" strokeWidth={LT_TAB_STROKE} opacity="0.8" />
      <circle cx="12" cy="12" r="8.6" stroke="currentColor" strokeWidth={LT_TAB_STROKE} opacity="0.45" />
    </svg>
  );
}

/** Bóng dải đất chữ S + 2 chấm sao Hoàng Sa, Trường Sa — nút Toàn cảnh (map-eng dùng chung) */
export function OverviewVietnamIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7 3.2 13 2.6l2.6 2.2L13 7.4l1.6 2.2-2.6 2.5 1 2.5 2 2-1 3-2.5 2.5-2-1.5.5-3-2-3 .5-2.6-1.7-2.6L8.4 7 7 3.2Z"
        stroke="currentColor"
        strokeWidth={LT_TAB_STROKE}
        strokeLinejoin="round"
      />
      <circle cx="19.6" cy="8.6" r="1.1" fill="currentColor" />
      <circle cx="20.2" cy="15.4" r="1.1" fill="currentColor" />
    </svg>
  );
}