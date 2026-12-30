export const LT_EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const LT_EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
export const LT_EASE_DRAWER = "cubic-bezier(0.32, 0.72, 0, 1)";
/** easeOutQuart cho camera MapLibre (easeTo/flyTo nhận hàm JS) */
export const ltEaseOutQuart = (t: number): number => 1 - (1 - t) ** 4;

export const LT_INTRO = {
  storageKey: "lt-intro-v1", // sessionStorage: chỉ chạy 1 lần mỗi phiên (cờ boolean, không chứa vị trí)
  mistMs: 680, // màn sương tan
  holeMs: 760, // lỗ sương mở theo bán kính từ beacon
  cameraMs: 780, // camera settle
  cameraZoomFrom: -1.0, // bắt đầu thấp hơn zoom đích 1 mức
  cameraPitchFrom: 0,
  beaconDelayMs: 80,
  lanternsDelayMs: 180,
  lanternsFadeMs: 420,
  chromeDelayMs: 220,
  chromeMs: 380,
} as const;

/** Lò xo kiểu Apple: response (s) + dampingRatio. Đổi sang k/c: k=(2π/response)², c=4π·ζ/response (m=1). */
export const LT_SPRING = {
  settle: { response: 0.38, dampingRatio: 1 }, // bấm nút / chuyển nấc không có quán tính
  flick: { response: 0.38, dampingRatio: 0.86 }, // nhả tay khi vừa vuốt nhanh
  drawer: { response: 0.42, dampingRatio: 1 }, // reader mở/đóng
} as const;

export const LT_PROJECT_DECEL = 0.99; // Apple project(): bản "snappier" cho sheet
export const LT_FLICK_MIN_PX_PER_MS = 0.5; // ≥ 0.5 px/ms thì chắc chắn sang ít nhất 1 nấc theo hướng vuốt
export const LT_DRAG_SLOP_PX = 10; // ngưỡng chống rung trước khi khóa hướng kéo
export const LT_RUBBERBAND = 0.55;

export const LT_SEAL = {
  holdMs: 900, // giữ để phá niêm phong (linear, có chủ đích)
  releaseMs: 200, // nhả sớm → thu hồi (ease-out)
  fractureMs: 420, // vỡ ấn
  ringMs: 520, // vòng đồng nở
  unveilDelayMs: 120,
  unveilMs: 700, // sương mực rẽ ra lộ 80%
  blurPx: 6,
} as const;

export const LT_AUDIO_ENABLED = true;

export function ltPrefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
