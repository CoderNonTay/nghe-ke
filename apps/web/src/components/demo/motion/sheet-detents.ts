/**
 * Hình học 3 nấc của bottom sheet (blueprint §4.6). Hàm thuần, có test.
 * `y` = toạ độ mép trên của sheet so với mép trên khung điện thoại.
 */
export type SheetDetent = "peek" | "half" | "full";

/** Thứ tự vòng khi bấm grabber: peek → half → full → peek. */
export const SHEET_DETENT_ORDER: readonly SheetDetent[] = ["peek", "half", "full"];

export interface SheetMetrics {
  readonly frameHeight: number;
  /** `--lt-strip-top` (62) — nấc full dừng ngay dưới status bar */
  readonly stripTop: number;
  /** `--lt-tabbar-h` (84) */
  readonly tabbarHeight: number;
  /** `--lt-peek-h` (76) */
  readonly peekHeight: number;
}

export function computeDetentYs(m: SheetMetrics): Record<SheetDetent, number> {
  const full = m.stripTop;
  const peek = Math.max(full, m.frameHeight - m.tabbarHeight - m.peekHeight);
  const half = Math.min(peek, Math.max(full, Math.round(m.frameHeight * 0.5)));
  return { peek, half, full };
}

export function nextDetentInCycle(current: SheetDetent): SheetDetent {
  const i = SHEET_DETENT_ORDER.indexOf(current);
  return SHEET_DETENT_ORDER[(i + 1) % SHEET_DETENT_ORDER.length] as SheetDetent;
}

/** Mảng toạ độ theo đúng thứ tự `SHEET_DETENT_ORDER` để đưa vào `pickDetent`. */
export function detentYList(ys: Record<SheetDetent, number>): number[] {
  return SHEET_DETENT_ORDER.map((d) => ys[d]);
}
