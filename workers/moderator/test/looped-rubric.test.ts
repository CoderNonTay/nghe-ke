import { describe, expect, it } from "vitest";
import { LoopedRubricTransformer, scoreBgeWeightLoopChunked } from "../src/looped-rubric.js";

describe("LoopedRubricTransformer (TypeScript LoopedWSP Policy Parity)", () => {
  const tf = new LoopedRubricTransformer(6);

  it("chứa đúng 45 trọng số giải tích khác 0 (0 gradient training) trên 6 vòng lặp", () => {
    const stats = tf.parameterStats();
    expect(stats.numLoops).toBe(6);
    expect(stats.nonzeroProgrammedParams).toBe(45);
    expect(stats.totalParams).toBeLessThan(3000);
  });

  it("thực thi chính xác 100% bảng thứ tự ưu tiên REJECT > REVIEW > REVISE > APPROVE & leo thang 1 chiều", () => {
    // 1. T1 hard reject luôn thắng mọi tín hiệu khác
    expect(
      tf.decide({ t1Reject: true, d1Verdict: "APPROVE", jevPRisk: 0.99 }),
    ).toMatchObject({ verdict: "REJECT", escalatedByCalibration: false });

    // 2. T1b sensitive topic luôn đẩy APPROVE → REVIEW (không bị gán nhầm escalatedByCalibration)
    expect(
      tf.decide({ t1bReview: true, d1Verdict: "APPROVE", jevPRisk: 0.0 }),
    ).toMatchObject({ verdict: "REVIEW", escalatedByCalibration: false });

    // 3. Pha 2A REJECT không bao giờ bị hạ bậc dù Jev/BGE đều 0
    expect(
      tf.decide({ d1Verdict: "REJECT", jevPRisk: 0.0, bgePRisk: 0.0 }),
    ).toMatchObject({ verdict: "REJECT", escalatedByCalibration: false });

    // 4. Pha 2A REVISE không bị Jev/BGE nâng sai sang REVIEW hay REJECT
    expect(
      tf.decide({ d1Verdict: "REVISE", jevPRisk: 0.99, bgePRisk: 0.99, bgeTau: 0.5 }),
    ).toMatchObject({ verdict: "REVISE", escalatedByCalibration: false });

    // 5. Pha 2A REVIEW giữ nguyên REVIEW
    expect(
      tf.decide({ d1Verdict: "REVIEW", jevPRisk: 0.0 }),
    ).toMatchObject({ verdict: "REVIEW", escalatedByCalibration: false });

    // 6. Cổng Jev 2B vượt ngưỡng tau* → leo thang 1 chiều APPROVE → REVIEW
    expect(
      tf.decide({ d1Verdict: "APPROVE", jevPRisk: 0.80, jevTau: 0.65595 }),
    ).toMatchObject({ verdict: "REVIEW", escalatedByCalibration: true });

    // 7. Cổng Jev 2B fail-safe khi khối lượng xác suất hợp lệ M_O < 0.50 → leo thang APPROVE → REVIEW
    expect(
      tf.decide({ d1Verdict: "APPROVE", jevPRisk: 0.20, jevValidMass: 0.42 }),
    ).toMatchObject({ verdict: "REVIEW", escalatedByCalibration: true });

    // 8. Cổng bge-m3 WeightLoop vượt ngưỡng dev-calibrated khi bật → leo thang 1 chiều APPROVE → REVIEW
    expect(
      tf.decide({ d1Verdict: "APPROVE", jevPRisk: 0.30, bgePRisk: 0.72, bgeTau: 0.60 }),
    ).toMatchObject({ verdict: "REVIEW", escalatedByCalibration: true });

    // 9. Bài sạch đạt chuẩn (cả Jev lẫn BGE dưới ngưỡng) → giữ APPROVE
    expect(
      tf.decide({ d1Verdict: "APPROVE", jevPRisk: 0.30, bgePRisk: 0.25, bgeTau: 0.60 }),
    ).toMatchObject({ verdict: "APPROVE", escalatedByCalibration: false });

    // 10. Mặc định tắt cổng bge-m3 (bgeTau=1.01) → điểm bge cao cũng không kích hoạt ở production trước TD-25
    expect(
      tf.decide({ d1Verdict: "APPROVE", jevPRisk: 0.20, bgePRisk: 0.99 }),
    ).toMatchObject({ verdict: "APPROVE", escalatedByCalibration: false });
  });

  it("scoreBgeWeightLoopChunked lấy max-pooling chính xác trên nhiều đoạn cửa sổ trượt", () => {
    const res = scoreBgeWeightLoopChunked(
      [
        [1, 0, 0, 0],
        [0, 1, 0, 0],
      ],
      { weights: [-2, 3, 0, 0], bias: 0, threshold: 0.8 },
    );
    // Chunk 0: sigmoid(-2) ~ 0.119; Chunk 1: sigmoid(3) ~ 0.9526 >= 0.8
    expect(res.maxRisk).toBeGreaterThan(0.95);
    expect(res.triggered).toBe(true);

    const safe = scoreBgeWeightLoopChunked([[1, 0, 0, 0]], {
      weights: [-2, 3, 0, 0],
      bias: 0,
      threshold: 0.8,
    });
    expect(safe.maxRisk).toBeLessThan(0.2);
    expect(safe.triggered).toBe(false);
  });
});
