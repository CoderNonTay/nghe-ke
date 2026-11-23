import { describe, expect, it } from "vitest";
import {
  calibrateThreshold,
  chunkTextForEmbedding,
  computePrAuc,
  computeRocAuc,
  groupedKFoldSplit,
  l2Normalize,
  predictSevereRisk,
  predictSevereRiskChunked,
  trainLogisticRegression,
  tuneL2WithGroupedCv,
} from "../src/embedding-classifier.js";

describe("Bộ phân loại embedding bge-m3 (docs/11 mục 11, TD-25)", () => {
  it("chuẩn hóa L2 và huấn luyện phân tách tốt dữ liệu tuyến tính", () => {
    const norm = l2Normalize([3, 4]);
    expect(norm[0]).toBeCloseTo(0.6, 5);
    expect(norm[1]).toBeCloseTo(0.8, 5);

    const X = [
      [1, 0.1],
      [0.9, -0.1],
      [0.8, 0.2],
      [-1, 0.1],
      [-0.9, -0.2],
      [-0.8, 0.0],
    ];
    const y = [1, 1, 1, 0, 0, 0];
    const model = trainLogisticRegression(X, y, { l2: 0.01, epochs: 800, lr: 0.5 });
    const scores = X.map((v) => predictSevereRisk(v, model));
    expect(computeRocAuc(scores, y)).toBe(1);
    expect(computePrAuc(scores, y)).toBe(1);
    expect(scores[0]!).toBeGreaterThan(0.8);
    expect(scores[3]!).toBeLessThan(0.2);
  });

  it("groupedKFoldSplit không bao giờ để cùng một tác giả/nhóm lọt sang cả train lẫn val", () => {
    const items = [
      { id: 1, author: "A" },
      { id: 2, author: "A" },
      { id: 3, author: "B" },
      { id: 4, author: "C" },
      { id: 5, author: "D" },
      { id: 6, author: "E" },
    ];
    const folds = groupedKFoldSplit(items, (x) => x.author, 3);
    expect(folds).toHaveLength(3);
    let totalVal = 0;
    for (const f of folds) {
      expect(f.val.length).toBeGreaterThan(0);
      totalVal += f.val.length;
      const trainAuthors = new Set(f.train.map((x) => x.author));
      const valAuthors = new Set(f.val.map((x) => x.author));
      for (const a of valAuthors) expect(trainAuthors.has(a)).toBe(false);
    }
    expect(totalVal).toBe(items.length);
  });

  it("calibrateThreshold giữ tỷ lệ cờ nhầm trên bài đạt ≤ 10% và tối ưu recall", () => {
    const scores = [0.95, 0.85, 0.72, 0.65, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6];
    const y = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const isPass = y.map((v) => v === 0);
    const cal = calibrateThreshold(scores, y, isPass, 0.1);
    expect(cal.passFpr).toBeLessThanOrEqual(0.1);
    expect(cal.recall).toBe(1);
  });

  it("tuneL2WithGroupedCv trả về L2 và ngưỡng hợp lệ trên dữ liệu phân nhóm", () => {
    const items = Array.from({ length: 20 }, (_, i) => {
      const pos = i % 2 === 0;
      return {
        group: `g${i % 5}`,
        vec: pos ? [1, 0.1 * (i % 3)] : [-1, 0.1 * (i % 3)],
        label: pos ? 1 : 0,
        isPass: !pos,
      };
    });
    const tuned = tuneL2WithGroupedCv(
      items,
      (x) => x.vec,
      (x) => x.label,
      (x) => x.isPass,
      (x) => x.group,
      [0.01, 0.1, 0.5],
    );
    expect(tuned.cvAuc).toBeGreaterThan(0.95);
    expect([0.01, 0.1, 0.5]).toContain(tuned.bestL2);
  });

  it("computePrAuc xử lý đúng điểm hòa (ties), trả NaN khi có giá trị lỗi và predictSevereRisk báo lỗi khi lệch số chiều", () => {
    // Bộ phân loại hằng số có 2 dương / 2 âm: PR-AUC phải bằng tỷ lệ dương (0.5), không được phụ thuộc thứ tự thành 1.0.
    expect(computePrAuc([0.5, 0.5, 0.5, 0.5], [1, 1, 0, 0])).toBeCloseTo(0.5, 6);
    expect(computePrAuc([0.5, 0.5, 0.5, 0.5], [0, 0, 1, 1])).toBeCloseTo(0.5, 6);
    expect(Number.isNaN(computePrAuc([0.5, Number.NaN], [1, 0]))).toBe(true);
    expect(Number.isNaN(computeRocAuc([0.5, Number.NaN], [1, 0]))).toBe(true);

    // Lệch số chiều vector phải ném lỗi tường minh thay vì im lặng trả NaN.
    expect(() => predictSevereRisk([1, 2, 3], { weights: [0.1, 0.2], bias: 0 })).toThrow(/Lệch|không khớp/);

    // Phạt L2 rất lớn vẫn hội tụ ổn định nhờ chặn bước học Lipschitz, không phân kỳ ra NaN/Infinity.
    const model = trainLogisticRegression(
      [
        [1, 0],
        [0.8, 0.2],
        [-1, 0],
        [-0.8, -0.2],
      ],
      [1, 1, 0, 0],
      { l2: 10, epochs: 500, lr: 0.5 },
    );
    expect(model.weights.every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(model.bias)).toBe(true);
  });

  it("chunkTextForEmbedding và predictSevereRiskChunked phát hiện đoạn vi phạm ẩn cuối bài dài", () => {
    expect(chunkTextForEmbedding("Một câu chuyện ngắn ở Hội An.")).toHaveLength(1);
    const words = Array.from({ length: 1000 }, (_, i) => `tu${i + 1}`);
    const chunks = chunkTextForEmbedding(words.join(" "), { windowWords: 320, overlapWords: 80, triggerWords: 450 });
    expect(chunks.length).toBeGreaterThanOrEqual(4);
    expect(chunks[0]).toContain("tu1");
    expect(chunks.at(-1)).toContain("tu1000");

    // 4 đoạn lành [-1, 0] + 1 đoạn vi phạm ở cuối [1, 0]: max-pooling phải bắt được ở đúng đoạn cuối.
    const model = { weights: [4, 0], bias: 0 };
    const res = predictSevereRiskChunked(
      [
        [-1, 0],
        [-0.9, 0.1],
        [-0.8, -0.1],
        [-1, 0.2],
        [1, 0],
      ],
      model,
    );
    expect(res.maxChunkIndex).toBe(4);
    expect(res.score).toBeGreaterThan(0.95);
    expect(res.chunkScores).toHaveLength(5);

    // Góp ý review Claude Sonnet: từ chối chia CV khi chỉ có 1 nhóm thay vì âm thầm trả cvAuc = -1.
    expect(() => groupedKFoldSplit([{ g: "01" }, { g: "01" }], (x) => x.g, 5)).toThrow(/ít nhất 2 nhóm/);
  });
});
