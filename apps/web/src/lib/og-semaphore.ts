/**
 * Bộ giới hạn đồng thời (in-process semaphore) cho render OpenGraph Image (TECH-P0-14).
 * Giới hạn tối đa 2 lượt Satori/Resvg WASM cùng lúc để bảo vệ container web 512 MB khỏi OOM-137.
 */
export const MAX_CONCURRENT_OG = 2;
export const OG_RETRY_AFTER_SECONDS = 5;

let activeOgRenders = 0;

export function getActiveOgRenderCount(): number {
  return activeOgRenders;
}

export function tryAcquireOgSlot(maxConcurrent: number = MAX_CONCURRENT_OG): (() => void) | null {
  if (activeOgRenders >= maxConcurrent) {
    return null;
  }
  activeOgRenders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeOgRenders = Math.max(0, activeOgRenders - 1);
  };
}

export function resetOgSemaphoreForTests(): void {
  activeOgRenders = 0;
}
