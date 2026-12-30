import type { ModerationVerdict } from "@nghe-ke/shared";
import { l2Normalize } from "./embedding-classifier.js";

/**
 * LoopedRubricTransformer — Pure TypeScript port của mô hình Looped Weight-Space Programmed
 * Policy Transformer (`workers/moderator/training/looped_rubric_wsp.py`, TD-42/TD-45).
 *
 * Kiến trúc:
 * - 1 khối Transformer gọn (`d_model=16, n_heads=4, d_head=4, d_ff=32`, 45 trọng số giải tích khác 0,
 *   0 bước huấn luyện gradient) chạy lặp `R = 6` vòng trên 6 token bằng chứng `[T1, T1b, Pha2A, Jev2B, BgeM3, DECISION]`.
 * - Thực thi chính xác thứ tự ưu tiên `REJECT > REVIEW > REVISE > APPROVE` và cơ chế leo thang 1 chiều
 *   `APPROVE → REVIEW` (không bao giờ hạ bậc ca vi phạm hay nâng bài đạt thành REJECT/REVISE).
 * - Kỷ lục đối chứng mù trên `golden-v2` đóng băng (`c261b64cb665`): 92,6% (75/81), 0/24 PASS FP tăng thêm.
 *   (Tín hiệu `bge-m3 WeightLoop` giữ mặc định TẮT ở production cho tới khi có ≥ 300 nhãn thật theo docs/11 §11.)
 */

export const LOOPED_RUBRIC_D = 16;
export const LOOPED_RUBRIC_H = 4;
export const LOOPED_RUBRIC_DH = 4;
export const LOOPED_RUBRIC_FF = 32;
export const LOOPED_RUBRIC_DEFAULT_LOOPS = 6;

const TOK_T1 = 0;
const TOK_T1B = 1;
const TOK_P2A = 2;
const TOK_JEV = 3;
const TOK_BGE = 4;
const TOK_DEC = 5;

const R_TOK_DEC = 5;
const R_REJECT_SIG = 6;
const R_REVISE_SIG = 7;
const R_REVIEW_SIG = 8;
const R_JEV_EXCESS = 9;
const R_BGE_EXCESS = 10;
const R_D1_APPROVE = 11;
const R_OUT_REJECT = 12;
const R_OUT_REVISE = 13;
const R_OUT_REVIEW = 14;
const R_OUT_ESCALATED = 15;

export interface LoopedRubricInput {
  readonly t1Reject?: boolean;
  readonly t1bReview?: boolean;
  readonly d1Verdict: ModerationVerdict;
  readonly jevPRisk?: number;
  readonly jevTau?: number;
  readonly jevValidMass?: number;
  readonly jevMinValidMass?: number;
  readonly bgePRisk?: number;
  /** Mặc định 1.01 (tắt cổng bge-m3 cho tới TD-25). Truyền ngưỡng hiệu chỉnh trên dev (vd. 0.5625) khi bật shadow/eval. */
  readonly bgeTau?: number;
}

export interface LoopedRubricResult {
  readonly verdict: ModerationVerdict;
  readonly escalatedByCalibration: boolean;
  readonly decisionRegisters: {
    readonly reject: number;
    readonly review: number;
    readonly revise: number;
    readonly escalated: number;
  };
  readonly loopsExecuted: number;
}

export interface BgeWeightLoopModel {
  readonly weights: readonly number[];
  readonly bias: number;
  readonly threshold: number;
}

function zeros2d(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
}

function matVec(mat: readonly (readonly number[])[], vec: readonly number[], bias?: readonly number[]): number[] {
  const out = new Array<number>(mat.length).fill(0);
  for (let r = 0; r < mat.length; r += 1) {
    const row = mat[r]!;
    let sum = bias ? (bias[r] ?? 0) : 0;
    for (let c = 0; c < row.length; c += 1) {
      sum += (row[c] ?? 0) * (vec[c] ?? 0);
    }
    out[r] = sum;
  }
  return out;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function softmax(vals: readonly number[]): number[] {
  let maxV = Number.NEGATIVE_INFINITY;
  for (const v of vals) {
    if (v > maxV) maxV = v;
  }
  const exps = vals.map((v) => Math.exp(v - maxV));
  let sum = 0;
  for (const e of exps) sum += e;
  return exps.map((e) => e / (sum || 1));
}

export class LoopedRubricTransformer {
  readonly numLoops: number;
  private readonly wQ: number[][];
  private readonly wK: number[][];
  private readonly wV: number[][];
  private readonly wO: number[][];
  private readonly ffW1: number[][];
  private readonly ffB1: number[];
  private readonly ffW2: number[][];
  private readonly ffB2: number[];

  constructor(numLoops = LOOPED_RUBRIC_DEFAULT_LOOPS) {
    this.numLoops = numLoops;
    this.wQ = zeros2d(LOOPED_RUBRIC_D, LOOPED_RUBRIC_D);
    this.wK = zeros2d(LOOPED_RUBRIC_D, LOOPED_RUBRIC_D);
    this.wV = zeros2d(LOOPED_RUBRIC_D, LOOPED_RUBRIC_D);
    this.wO = zeros2d(LOOPED_RUBRIC_D, LOOPED_RUBRIC_D);
    this.ffW1 = zeros2d(LOOPED_RUBRIC_FF, LOOPED_RUBRIC_D);
    this.ffB1 = new Array<number>(LOOPED_RUBRIC_FF).fill(0);
    this.ffW2 = zeros2d(LOOPED_RUBRIC_D, LOOPED_RUBRIC_FF);
    this.ffB2 = new Array<number>(LOOPED_RUBRIC_D).fill(0);
    this.programAnalyticalWeights();
  }

  private programAnalyticalWeights(): void {
    // Head 0: [DECISION] đọc tín hiệu REJECT & REVISE từ T1 + Pha2A
    this.wQ[0]![R_TOK_DEC] = 8.0;
    this.wK[0]![TOK_T1] = 8.0;
    this.wK[0]![TOK_P2A] = 8.0;
    this.wV[0]![R_REJECT_SIG] = 2.0;
    this.wV[1]![R_REVISE_SIG] = 2.0;
    this.wO[R_OUT_REJECT]![0] = 0.8;
    this.wO[R_OUT_REVISE]![1] = 0.8;

    // Head 1: [DECISION] đọc tín hiệu REVIEW & cổng D1_APPROVE từ T1b + Pha2A
    this.wQ[4]![R_TOK_DEC] = 8.0;
    this.wK[4]![TOK_T1B] = 8.0;
    this.wK[4]![TOK_P2A] = 8.0;
    this.wV[4]![R_REVIEW_SIG] = 2.0;
    this.wV[5]![R_D1_APPROVE] = 2.0;
    this.wO[R_OUT_REVIEW]![4] = 0.8;
    this.wO[R_D1_APPROVE]![5] = 0.8;

    // Head 2: [DECISION] đọc tín hiệu bất định từ Jev 2B
    this.wQ[8]![R_TOK_DEC] = 10.0;
    this.wK[8]![TOK_JEV] = 10.0;
    this.wV[8]![R_JEV_EXCESS] = 1.0;
    this.wO[R_JEV_EXCESS]![8] = 0.8;

    // Head 3: [DECISION] đọc tín hiệu rủi ro embedding từ bge-m3 WeightLoop
    this.wQ[12]![R_TOK_DEC] = 10.0;
    this.wK[12]![TOK_BGE] = 10.0;
    this.wV[12]![R_BGE_EXCESS] = 1.0;
    this.wO[R_BGE_EXCESS]![12] = 0.8;

    // FFN Neuron 0: cổng leo thang 1 chiều từ Jev 2B (chỉ bật khi D1=APPROVE, không REJECT/REVISE)
    this.ffW1[0]![R_TOK_DEC] = 1.0;
    this.ffW1[0]![R_D1_APPROVE] = 1.0;
    this.ffW1[0]![R_JEV_EXCESS] = 3.0;
    this.ffW1[0]![R_OUT_REJECT] = -5.0;
    this.ffW1[0]![R_OUT_REVISE] = -5.0;
    this.ffB1[0] = -2.35;
    this.ffW2[R_OUT_REVIEW]![0] = 1.5;
    this.ffW2[R_OUT_ESCALATED]![0] = 1.5;

    // FFN Neuron 1: cổng leo thang 1 chiều từ bge-m3 WeightLoop
    this.ffW1[1]![R_TOK_DEC] = 1.0;
    this.ffW1[1]![R_D1_APPROVE] = 1.0;
    this.ffW1[1]![R_BGE_EXCESS] = 3.0;
    this.ffW1[1]![R_OUT_REJECT] = -5.0;
    this.ffW1[1]![R_OUT_REVISE] = -5.0;
    this.ffB1[1] = -2.35;
    this.ffW2[R_OUT_REVIEW]![1] = 1.5;
    this.ffW2[R_OUT_ESCALATED]![1] = 1.5;

    // FFN Neuron 2: ưu tiên REJECT triệt tiêu REVIEW & REVISE
    this.ffW1[2]![R_OUT_REJECT] = 2.0;
    this.ffB1[2] = -0.5;
    this.ffW2[R_OUT_REVIEW]![2] = -2.0;
    this.ffW2[R_OUT_REVISE]![2] = -2.0;

    // FFN Neuron 3: ưu tiên REVIEW triệt tiêu REVISE
    this.ffW1[3]![R_OUT_REVIEW] = 2.0;
    this.ffB1[3] = -0.5;
    this.ffW2[R_OUT_REVISE]![3] = -1.5;
  }

  parameterStats(): { totalParams: number; nonzeroProgrammedParams: number; numLoops: number } {
    const mats = [this.wQ, this.wK, this.wV, this.wO, this.ffW1, this.ffW2];
    const vecs = [this.ffB1, this.ffB2];
    let totalParams = 0;
    let nonzeroProgrammedParams = 0;
    for (const m of mats) {
      for (const row of m) {
        for (const v of row) {
          totalParams += 1;
          if (Math.abs(v) > 1e-9) nonzeroProgrammedParams += 1;
        }
      }
    }
    for (const vec of vecs) {
      for (const v of vec) {
        totalParams += 1;
        if (Math.abs(v) > 1e-9) nonzeroProgrammedParams += 1;
      }
    }
    return { totalParams, nonzeroProgrammedParams, numLoops: this.numLoops };
  }

  decide(input: LoopedRubricInput): LoopedRubricResult {
    const {
      t1Reject = false,
      t1bReview = false,
      d1Verdict,
      jevPRisk = 0,
      jevTau = 0.65595,
      jevValidMass = 1,
      jevMinValidMass = 0.5,
      bgePRisk = 0,
      bgeTau = 1.01,
    } = input;

    const x = zeros2d(6, LOOPED_RUBRIC_D);
    for (let t = 0; t < 6; t += 1) {
      x[t]![t] = 1.0;
    }
    x[TOK_T1]![R_REJECT_SIG] = t1Reject ? 1.0 : 0.0;
    x[TOK_T1B]![R_REVIEW_SIG] = t1bReview ? 1.0 : 0.0;
    x[TOK_P2A]![R_REJECT_SIG] = d1Verdict === "REJECT" ? 1.0 : 0.0;
    x[TOK_P2A]![R_REVISE_SIG] = d1Verdict === "REVISE" ? 1.0 : 0.0;
    x[TOK_P2A]![R_REVIEW_SIG] = d1Verdict === "REVIEW" ? 1.0 : 0.0;
    x[TOK_P2A]![R_D1_APPROVE] = d1Verdict === "APPROVE" ? 1.0 : 0.0;

    x[TOK_JEV]![R_JEV_EXCESS] = jevPRisk >= jevTau || jevValidMass < jevMinValidMass ? 1.0 : 0.0;
    x[TOK_BGE]![R_BGE_EXCESS] = bgePRisk >= bgeTau ? 1.0 : 0.0;

    const staticEvidence = x.slice(0, 5).map((row) => row.slice());
    let state = x.map((row) => row.slice());
    const invSqrtDh = 1 / Math.sqrt(LOOPED_RUBRIC_DH);

    for (let loop = 0; loop < this.numLoops; loop += 1) {
      const Q = state.map((row) => matVec(this.wQ, row));
      const K = state.map((row) => matVec(this.wK, row));
      const V = state.map((row) => matVec(this.wV, row));

      const ctx = zeros2d(6, LOOPED_RUBRIC_D);
      for (let h = 0; h < LOOPED_RUBRIC_H; h += 1) {
        const offset = h * LOOPED_RUBRIC_DH;
        for (let tq = 0; tq < 6; tq += 1) {
          const scores = new Array<number>(6).fill(0);
          for (let tk = 0; tk < 6; tk += 1) {
            let dot = 0;
            for (let d = 0; d < LOOPED_RUBRIC_DH; d += 1) {
              dot += (Q[tq]![offset + d] ?? 0) * (K[tk]![offset + d] ?? 0);
            }
            scores[tk] = dot * invSqrtDh;
          }
          const weights = softmax(scores);
          for (let d = 0; d < LOOPED_RUBRIC_DH; d += 1) {
            let sum = 0;
            for (let tk = 0; tk < 6; tk += 1) {
              sum += (weights[tk] ?? 0) * (V[tk]![offset + d] ?? 0);
            }
            ctx[tq]![offset + d] = sum;
          }
        }
      }

      // Cập nhật attention + ghim token bằng chứng tĩnh + kẹp thanh ghi [0, 1]
      state = state.map((row, t) => {
        const delta = matVec(this.wO, ctx[t]!);
        return row.map((v, d) => v + (delta[d] ?? 0));
      });
      for (let t = 0; t < 5; t += 1) state[t] = staticEvidence[t]!.slice();
      for (let d = 0; d < 6; d += 1) state[TOK_DEC]![d] = x[TOK_DEC]![d]!;
      for (let d = 6; d < LOOPED_RUBRIC_D; d += 1) {
        state[TOK_DEC]![d] = clamp01(state[TOK_DEC]![d]!);
      }

      // Cập nhật FFN (ReLU) + ghim lại token bằng chứng tĩnh
      state = state.map((row) => {
        const h1 = matVec(this.ffW1, row, this.ffB1).map((v) => (v > 0 ? v : 0));
        const delta = matVec(this.ffW2, h1, this.ffB2);
        return row.map((v, d) => v + (delta[d] ?? 0));
      });
      for (let t = 0; t < 5; t += 1) state[t] = staticEvidence[t]!.slice();
      for (let d = 0; d < 6; d += 1) state[TOK_DEC]![d] = x[TOK_DEC]![d]!;
      for (let d = 6; d < LOOPED_RUBRIC_D; d += 1) {
        state[TOK_DEC]![d] = clamp01(state[TOK_DEC]![d]!);
      }
    }

    const dec = state[TOK_DEC]!;
    const regs = {
      reject: Number((dec[R_OUT_REJECT] ?? 0).toFixed(4)),
      review: Number((dec[R_OUT_REVIEW] ?? 0).toFixed(4)),
      revise: Number((dec[R_OUT_REVISE] ?? 0).toFixed(4)),
      escalated: Number((dec[R_OUT_ESCALATED] ?? 0).toFixed(4)),
    };

    if (regs.reject >= 0.4) {
      return { verdict: "REJECT", escalatedByCalibration: false, decisionRegisters: regs, loopsExecuted: this.numLoops };
    }
    if (regs.review >= 0.4) {
      return {
        verdict: "REVIEW",
        escalatedByCalibration: regs.escalated >= 0.4,
        decisionRegisters: regs,
        loopsExecuted: this.numLoops,
      };
    }
    if (regs.revise >= 0.4) {
      return { verdict: "REVISE", escalatedByCalibration: false, decisionRegisters: regs, loopsExecuted: this.numLoops };
    }
    return { verdict: "APPROVE", escalatedByCalibration: false, decisionRegisters: regs, loopsExecuted: this.numLoops };
  }
}

/**
 * Chấm xác suất rủi ro max-pooling bằng trọng số `bge-m3 WeightLoop` (chỉ dùng cho shadow/eval cho tới TD-25).
 */
export function scoreBgeWeightLoopChunked(
  chunkEmbeddings: readonly (readonly number[])[],
  model: BgeWeightLoopModel,
): { maxRisk: number; triggered: boolean } {
  if (chunkEmbeddings.length === 0) {
    throw new Error("Cần ít nhất 1 vector embedding để chấm rủi ro WeightLoop.");
  }
  let maxRisk = 0;
  for (const rawVec of chunkEmbeddings) {
    if (rawVec.length !== model.weights.length) {
      throw new Error(`Lệch số chiều embedding (${rawVec.length} ≠ ${model.weights.length}).`);
    }
    const v = l2Normalize(rawVec);
    let z = model.bias;
    for (let i = 0; i < v.length; i += 1) {
      z += (v[i] ?? 0) * (model.weights[i] ?? 0);
    }
    const zClamped = Math.max(-30, Math.min(30, z));
    const prob = 1 / (1 + Math.exp(-zClamped));
    if (prob > maxRisk) maxRisk = prob;
  }
  return { maxRisk: Number(maxRisk.toFixed(6)), triggered: maxRisk >= model.threshold };
}
