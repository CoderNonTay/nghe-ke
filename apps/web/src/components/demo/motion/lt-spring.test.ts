import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LT_FLICK_MIN_PX_PER_MS, LT_PROJECT_DECEL, LT_RUBBERBAND, LT_SPRING } from "./lt-motion";
import { animateSpring, pickDetent, projectVelocity, rubberband, sampleSpring } from "./lt-spring";

/** Đồng hồ giả: rAF chỉ chạy khi test gọi `tick`. */
function installFakeClock() {
  let now = 0;
  let nextId = 1;
  const callbacks = new Map<number, (t: number) => void>();
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    callbacks.delete(id);
  });
  return {
    tick(ms: number) {
      now += ms;
      const due = [...callbacks.entries()];
      callbacks.clear();
      for (const [, cb] of due) cb(now);
    },
    pending: () => callbacks.size,
  };
}

describe("projectVelocity", () => {
  it("khớp công thức Apple project(): v/1000 · d / (1 − d)", () => {
    expect(projectVelocity(1000, 0.99)).toBeCloseTo(99, 6);
    expect(projectVelocity(-500)).toBeCloseTo((-500 / 1000) * (LT_PROJECT_DECEL / (1 - LT_PROJECT_DECEL)), 6);
    expect(projectVelocity(0)).toBe(0);
  });
});

describe("rubberband", () => {
  it("bằng 0 khi không vượt, cùng dấu với độ vượt, luôn nhỏ hơn kích thước khung", () => {
    expect(rubberband(0, 800)).toBe(0);
    expect(rubberband(40, 800)).toBeGreaterThan(0);
    expect(rubberband(-40, 800)).toBeLessThan(0);
    expect(rubberband(1e6, 800)).toBeLessThan(800);
  });

  it("đơn điệu tăng và luôn nhỏ hơn độ vượt thật (có ma sát)", () => {
    let prev = 0;
    for (const o of [10, 50, 120, 300, 900]) {
      const r = rubberband(o, 874);
      expect(r).toBeGreaterThan(prev);
      expect(r).toBeLessThan(o);
      prev = r;
    }
  });

  it("đối xứng và theo công thức (1 − 1/(x·c/d + 1))·d", () => {
    const expected = (1 - 1 / ((100 * LT_RUBBERBAND) / 874 + 1)) * 874;
    expect(rubberband(100, 874)).toBeCloseTo(expected, 8);
    expect(rubberband(-100, 874)).toBeCloseTo(-expected, 8);
  });
});

describe("pickDetent (peek 714 · half 437 · full 62)", () => {
  const detents = [714, 437, 62];
  const PEEK = 0;
  const HALF = 1;
  const FULL = 2;

  it("vuốt chậm hoặc thả không vận tốc → về nấc gần nhất", () => {
    expect(pickDetent(700, 0, detents, PEEK)).toBe(PEEK);
    expect(pickDetent(560, 0, detents, PEEK)).toBe(HALF);
    expect(pickDetent(480, 0.05, detents, HALF)).toBe(HALF);
    expect(pickDetent(120, 0, detents, HALF)).toBe(FULL);
    expect(pickDetent(300, -0.1, detents, HALF)).toBe(HALF);
  });

  it("vuốt nhanh lên → nhảy ít nhất 1 nấc theo hướng vuốt dù mới kéo một chút", () => {
    expect(pickDetent(690, -0.8, detents, PEEK)).toBe(HALF);
    expect(pickDetent(420, -0.8, detents, HALF)).toBe(FULL);
  });

  it("vuốt nhanh xuống → nhảy 1 nấc xuống", () => {
    expect(pickDetent(80, 0.8, detents, FULL)).toBe(HALF);
    expect(pickDetent(450, 0.8, detents, HALF)).toBe(PEEK);
  });

  it("đúng ngưỡng LT_FLICK_MIN_PX_PER_MS tính là vuốt nhanh; dưới ngưỡng thì không", () => {
    expect(pickDetent(700, -LT_FLICK_MIN_PX_PER_MS, detents, PEEK)).toBe(HALF);
    expect(pickDetent(700, -(LT_FLICK_MIN_PX_PER_MS - 0.2), detents, PEEK)).toBe(PEEK);
  });

  it("vuốt rất mạnh có thể vượt qua 2 nấc nhờ chiếu vận tốc", () => {
    expect(pickDetent(700, -6, detents, PEEK)).toBe(FULL);
  });

  it("ở nấc biên không có nấc tiếp theo thì giữ nguyên", () => {
    expect(pickDetent(62, -1, detents, FULL)).toBe(FULL);
    expect(pickDetent(714, 1, detents, PEEK)).toBe(PEEK);
  });

  it("không phụ thuộc thứ tự mảng đầu vào", () => {
    expect(pickDetent(690, -0.8, [62, 437, 714], 2)).toBe(1);
  });
});

describe("sampleSpring", () => {
  const { response } = LT_SPRING.settle;

  it("t = 0 trả đúng vị trí và vận tốc ban đầu (cả 3 chế độ giảm chấn)", () => {
    for (const z of [0.5, 1, 1.6]) {
      const s = sampleSpring(0, 700, 400, -900, response, z);
      expect(s.x).toBeCloseTo(700, 6);
      expect(s.v).toBeCloseTo(-900, 6);
    }
  });

  it("vận tốc là đạo hàm của vị trí (kiểm sai phân hữu hạn)", () => {
    for (const z of [0.5, 0.86, 1, 1.6]) {
      const t = 0.11;
      const h = 1e-5;
      const a = sampleSpring(t - h, 700, 400, -900, response, z);
      const b = sampleSpring(t + h, 700, 400, -900, response, z);
      const mid = sampleSpring(t, 700, 400, -900, response, z);
      expect((b.x - a.x) / (2 * h)).toBeCloseTo(mid.v, 1);
    }
  });

  it("hội tụ về đích với mọi chế độ", () => {
    for (const z of [0.5, 0.86, 1, 1.6]) {
      const s = sampleSpring(3, 700, 400, -900, response, z);
      expect(Math.abs(s.x - 400)).toBeLessThan(0.01);
      expect(Math.abs(s.v)).toBeLessThan(0.5);
    }
  });

  it("dampingRatio = 1, không vận tốc → không bao giờ vượt đích", () => {
    let min = Number.POSITIVE_INFINITY;
    for (let t = 0; t <= 2; t += 0.004) {
      min = Math.min(min, sampleSpring(t, 714, 437, 0, response, 1).x);
    }
    expect(min).toBeGreaterThanOrEqual(437 - 1e-6);
  });

  it("dampingRatio = 1, vận tốc hướng về đích vừa phải → vẫn không vượt đích", () => {
    // 700 px/s về phía đích, khoảng cách 277 px: ω0·x0 ≈ 4571 ≫ v nên không vượt
    let min = Number.POSITIVE_INFINITY;
    for (let t = 0; t <= 2; t += 0.004) {
      min = Math.min(min, sampleSpring(t, 714, 437, -700, response, 1).x);
    }
    expect(min).toBeGreaterThanOrEqual(437 - 1e-6);
  });

  it("flick (ζ = 0.86) có vượt đích nhẹ khi vuốt nhanh rồi lắng xuống", () => {
    let min = Number.POSITIVE_INFINITY;
    for (let t = 0; t <= 2; t += 0.004) {
      min = Math.min(min, sampleSpring(t, 714, 437, -5000, LT_SPRING.flick.response, LT_SPRING.flick.dampingRatio).x);
    }
    expect(min).toBeLessThan(437);
    expect(min).toBeGreaterThan(437 - 60);
  });
});

describe("animateSpring", () => {
  let clock: ReturnType<typeof installFakeClock>;
  beforeEach(() => {
    clock = installFakeClock();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hội tụ đúng đích, gọi onComplete một lần, và dừng rAF", () => {
    const values: number[] = [];
    const onComplete = vi.fn();
    animateSpring({
      from: 714,
      to: 437,
      velocityPxPerMs: 0,
      ...LT_SPRING.settle,
      onUpdate: (y) => values.push(y),
      onComplete,
    });
    for (let i = 0; i < 400 && onComplete.mock.calls.length === 0; i += 1) clock.tick(16);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(values[values.length - 1]).toBe(437);
    expect(clock.pending()).toBe(0);
  });

  it("ζ = 1 và không vận tốc: chuỗi giá trị giảm đơn điệu, không vượt đích", () => {
    const values: number[] = [];
    animateSpring({
      from: 714,
      to: 437,
      velocityPxPerMs: 0,
      ...LT_SPRING.settle,
      onUpdate: (y) => values.push(y),
    });
    for (let i = 0; i < 400; i += 1) clock.tick(16);
    expect(values.length).toBeGreaterThan(5);
    for (let i = 1; i < values.length; i += 1) {
      expect(values[i]).toBeLessThanOrEqual(values[i - 1] + 1e-9);
    }
    expect(Math.min(...values)).toBeGreaterThanOrEqual(437);
  });

  it("kế thừa vận tốc ban đầu: khung đầu tiên đi đúng hướng và nhanh hơn khi không có vận tốc", () => {
    const withV: number[] = [];
    const withoutV: number[] = [];
    animateSpring({ from: 700, to: 437, velocityPxPerMs: -2, ...LT_SPRING.flick, onUpdate: (y) => withV.push(y) });
    animateSpring({ from: 700, to: 437, velocityPxPerMs: 0, ...LT_SPRING.flick, onUpdate: (y) => withoutV.push(y) });
    clock.tick(16);
    expect(withV[0]).toBeLessThan(withoutV[0]);
    expect(withV[0]).toBeLessThan(700);
  });

  it("stop() trả về giá trị đang hiển thị (đúng thời điểm gọi) và ngừng cập nhật, không onComplete", () => {
    const onUpdate = vi.fn();
    const onComplete = vi.fn();
    const anim = animateSpring({
      from: 714,
      to: 437,
      velocityPxPerMs: 0,
      ...LT_SPRING.settle,
      onUpdate,
      onComplete,
    });
    clock.tick(100);
    const lastShown = onUpdate.mock.calls[onUpdate.mock.calls.length - 1]?.[0] as number;
    const stoppedAt = anim.stop();
    const expected = sampleSpring(0.1, 714, 437, 0, LT_SPRING.settle.response, LT_SPRING.settle.dampingRatio).x;
    expect(stoppedAt).toBeCloseTo(expected, 6);
    expect(Math.abs(stoppedAt - lastShown)).toBeLessThan(1);
    expect(stoppedAt).toBeLessThan(714);
    expect(stoppedAt).toBeGreaterThan(437);

    const calls = onUpdate.mock.calls.length;
    clock.tick(500);
    expect(onUpdate.mock.calls.length).toBe(calls);
    expect(onComplete).not.toHaveBeenCalled();
    expect(anim.stop()).toBe(stoppedAt);
  });

  it("đã ở đích và không vận tốc → hoàn tất ngay, không đăng ký rAF", () => {
    const onComplete = vi.fn();
    const onUpdate = vi.fn();
    animateSpring({ from: 437, to: 437, velocityPxPerMs: 0, ...LT_SPRING.settle, onUpdate, onComplete });
    expect(onUpdate).toHaveBeenCalledWith(437);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(clock.pending()).toBe(0);
  });
});
