/**
 * Động cơ lò xo 0-dependency cho Liêu Trai (blueprint §4.6, §6.4).
 *
 * Lò xo kiểu Apple: `response` (giây, chu kỳ dao động không giảm chấn) + `dampingRatio` (ζ).
 *   ω0 = 2π / response,  k = ω0²,  c = 2·ζ·ω0   (khối lượng m = 1)
 *
 * Giải NGHIỆM ĐÓNG của phương trình x'' + 2ζω0·x' + ω0²·x = 0 (không dùng tích phân số)
 * nên kết quả không phụ thuộc nhịp khung hình và không tích lũy sai số.
 * Mọi hàm ngoài `animateSpring` là hàm thuần, có unit test.
 */
import { LT_FLICK_MIN_PX_PER_MS, LT_PROJECT_DECEL, LT_RUBBERBAND } from "./lt-motion";

/** Apple `project()`: quãng đường (px) quán tính còn đi thêm sau khi nhả tay. */
export function projectVelocity(vPxPerSec: number, decel: number = LT_PROJECT_DECEL): number {
  return ((vPxPerSec / 1000) * decel) / (1 - decel);
}

/**
 * Ma sát khi kéo vượt biên (Apple `rubberBandClamp`). `overshoot` là độ vượt (px, có thể âm),
 * `dimension` là kích thước khung tham chiếu. Kết quả cùng dấu với `overshoot`, luôn < dimension.
 */
export function rubberband(
  overshoot: number,
  dimension: number,
  c: number = LT_RUBBERBAND,
): number {
  if (overshoot === 0 || dimension <= 0) return 0;
  const magnitude = Math.abs(overshoot);
  const result = (1 - 1 / ((magnitude * c) / dimension + 1)) * dimension;
  return overshoot < 0 ? -result : result;
}

/**
 * Chọn nấc đích khi nhả tay. Trả về CHỈ SỐ trong `detentsY` (không cần sắp xếp sẵn).
 * - Chiếu vận tốc → chọn nấc gần điểm chiếu nhất (vuốt chậm ⇒ nấc gần nhất).
 * - Vuốt nhanh (|v| ≥ LT_FLICK_MIN_PX_PER_MS) mà vẫn chọn đúng nấc cũ ⇒ sang 1 nấc theo hướng vuốt.
 */
export function pickDetent(
  currentY: number,
  vPxPerMs: number,
  detentsY: readonly number[],
  fromIndex: number,
): number {
  if (detentsY.length === 0) return fromIndex;
  const projected = currentY + projectVelocity(vPxPerMs * 1000);

  let best = 0;
  for (let i = 1; i < detentsY.length; i += 1) {
    if (Math.abs(detentsY[i] - projected) < Math.abs(detentsY[best] - projected)) best = i;
  }

  if (Math.abs(vPxPerMs) >= LT_FLICK_MIN_PX_PER_MS && best === fromIndex) {
    const fromY = detentsY[fromIndex];
    const goingDown = vPxPerMs > 0; // y tăng = đi xuống
    let neighbor = -1;
    for (let i = 0; i < detentsY.length; i += 1) {
      const y = detentsY[i];
      if (goingDown ? y > fromY : y < fromY) {
        if (
          neighbor === -1 ||
          (goingDown ? y < detentsY[neighbor] : y > detentsY[neighbor])
        ) {
          neighbor = i;
        }
      }
    }
    if (neighbor !== -1) best = neighbor;
  }
  return best;
}

export interface SpringState {
  /** vị trí (px) */
  readonly x: number;
  /** vận tốc (px/s) */
  readonly v: number;
}

/**
 * Trạng thái lò xo tại thời điểm `tSec` kể từ lúc bắt đầu. Nghiệm đóng cho cả 3 chế độ
 * (dưới giảm chấn / tới hạn / quá giảm chấn).
 */
export function sampleSpring(
  tSec: number,
  from: number,
  to: number,
  velocityPxPerSec: number,
  response: number,
  dampingRatio: number,
): SpringState {
  const t = Math.max(0, tSec);
  const w0 = (2 * Math.PI) / response;
  const z = dampingRatio;
  const x0 = from - to;
  const v0 = velocityPxPerSec;

  let x: number;
  let v: number;
  if (z < 1 - 1e-9) {
    const wd = w0 * Math.sqrt(1 - z * z);
    const decay = Math.exp(-z * w0 * t);
    const a = x0;
    const b = (v0 + z * w0 * x0) / wd;
    const cos = Math.cos(wd * t);
    const sin = Math.sin(wd * t);
    x = decay * (a * cos + b * sin);
    v = decay * ((b * wd - z * w0 * a) * cos - (a * wd + z * w0 * b) * sin);
  } else if (z <= 1 + 1e-9) {
    const decay = Math.exp(-w0 * t);
    const b = v0 + w0 * x0;
    x = decay * (x0 + b * t);
    v = decay * (b - w0 * (x0 + b * t));
  } else {
    const root = Math.sqrt(z * z - 1);
    const r1 = -w0 * (z - root);
    const r2 = -w0 * (z + root);
    const c2 = (v0 - r1 * x0) / (r2 - r1);
    const c1 = x0 - c2;
    const e1 = Math.exp(r1 * t);
    const e2 = Math.exp(r2 * t);
    x = c1 * e1 + c2 * e2;
    v = c1 * r1 * e1 + c2 * r2 * e2;
  }
  return { x: to + x, v };
}

const REST_DISTANCE_PX = 0.1;
const REST_SPEED_PX_PER_SEC = 4;
const MAX_DURATION_SEC = 3;

export interface AnimateSpringOptions {
  readonly from: number;
  readonly to: number;
  /** vận tốc ban đầu (px/ms) — bàn giao đúng vận tốc ngón tay */
  readonly velocityPxPerMs: number;
  readonly response: number;
  readonly dampingRatio: number;
  readonly onUpdate: (y: number) => void;
  readonly onComplete?: () => void;
}

/**
 * Chạy lò xo bằng requestAnimationFrame. `stop()` dừng ngay và trả về giá trị ĐANG HIỂN THỊ
 * (tính tại thời điểm gọi) để nối cử chỉ ngắt giữa chừng; gọi lần nữa trả lại cùng giá trị.
 * `onComplete` chỉ gọi khi lò xo tự về đích (không gọi khi bị `stop()`).
 */
export function animateSpring(opts: AnimateSpringOptions): { stop: () => number } {
  const { from, to, response, dampingRatio, onUpdate, onComplete } = opts;
  const v0 = opts.velocityPxPerMs * 1000;

  let current = from;
  let finished = false;
  let rafId = 0;

  const startedAt = performance.now();

  const finish = () => {
    finished = true;
    current = to;
    onUpdate(to);
    onComplete?.();
  };

  const atRest = (s: SpringState) =>
    Math.abs(s.x - to) < REST_DISTANCE_PX && Math.abs(s.v) < REST_SPEED_PX_PER_SEC;

  if (atRest({ x: from, v: v0 })) {
    finish();
    return { stop: () => current };
  }

  const frame = (now: number) => {
    if (finished) return;
    const tSec = (now - startedAt) / 1000;
    const s = sampleSpring(tSec, from, to, v0, response, dampingRatio);
    if (tSec >= MAX_DURATION_SEC || atRest(s)) {
      finish();
      return;
    }
    current = s.x;
    onUpdate(s.x);
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);

  return {
    stop: () => {
      if (!finished) {
        finished = true;
        cancelAnimationFrame(rafId);
        current = sampleSpring(
          (performance.now() - startedAt) / 1000,
          from,
          to,
          v0,
          response,
          dampingRatio,
        ).x;
      }
      return current;
    },
  };
}
