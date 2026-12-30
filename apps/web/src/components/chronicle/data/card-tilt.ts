import type React from "react";
import { ltPrefersReducedMotion } from "../../demo/motion/lt-motion";

const MAX_TILT_DEG = 5.5;

export function handleCardTiltPointerMove(
  e: React.PointerEvent<HTMLElement>,
  reducedMotion = false,
): void {
  if (reducedMotion || ltPrefersReducedMotion()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  const rx = (0.5 - py) * MAX_TILT_DEG * 2;
  const ry = (px - 0.5) * MAX_TILT_DEG * 2;

  el.style.setProperty("--chr-mx", `${(px * 100).toFixed(1)}%`);
  el.style.setProperty("--chr-my", `${(py * 100).toFixed(1)}%`);
  el.style.setProperty("--chr-rx", `${rx.toFixed(2)}deg`);
  el.style.setProperty("--chr-ry", `${ry.toFixed(2)}deg`);
}

export function handleCardTiltPointerLeave(e: React.PointerEvent<HTMLElement>): void {
  const el = e.currentTarget;
  el.style.removeProperty("--chr-rx");
  el.style.removeProperty("--chr-ry");
  el.style.removeProperty("--chr-mx");
  el.style.removeProperty("--chr-my");
}
