import { describe, expect, it } from "vitest";
import {
  computeDetentYs,
  detentYList,
  nextDetentInCycle,
  SHEET_DETENT_ORDER,
} from "./sheet-detents";

const IPHONE = { frameHeight: 874, stripTop: 62, tabbarHeight: 84, peekHeight: 76 } as const;

describe("computeDetentYs", () => {
  it("iPhone 16 Pro 402×874 → peek 714 · half 437 · full 62 (blueprint §4.6)", () => {
    expect(computeDetentYs(IPHONE)).toEqual({ peek: 714, half: 437, full: 62 });
  });

  it("luôn giữ thứ tự full < half ≤ peek trên khung thấp", () => {
    const ys = computeDetentYs({ frameHeight: 520, stripTop: 62, tabbarHeight: 84, peekHeight: 76 });
    expect(ys.full).toBeLessThan(ys.half);
    expect(ys.half).toBeLessThanOrEqual(ys.peek);
  });

  it("khung cực thấp không làm nấc peek chui lên trên nấc full", () => {
    const ys = computeDetentYs({ frameHeight: 120, stripTop: 62, tabbarHeight: 84, peekHeight: 76 });
    expect(ys.peek).toBeGreaterThanOrEqual(ys.full);
    expect(ys.half).toBeGreaterThanOrEqual(ys.full);
  });
});

describe("nấc & vòng grabber", () => {
  it("vòng peek → half → full → peek", () => {
    expect(nextDetentInCycle("peek")).toBe("half");
    expect(nextDetentInCycle("half")).toBe("full");
    expect(nextDetentInCycle("full")).toBe("peek");
  });

  it("detentYList theo đúng thứ tự SHEET_DETENT_ORDER", () => {
    const ys = computeDetentYs(IPHONE);
    expect(SHEET_DETENT_ORDER).toEqual(["peek", "half", "full"]);
    expect(detentYList(ys)).toEqual([714, 437, 62]);
  });
});
