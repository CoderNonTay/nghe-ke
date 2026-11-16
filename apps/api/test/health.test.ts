import "reflect-metadata";
import { describe, expect, it } from "vitest";
import { HealthController } from "../src/app.module.js";

describe("@nghe-ke/api — Khung API Modular Monolith (S1-01)", () => {
  it("GET /health trả trạng thái ok, Phase 1A, đủ 34 tỉnh/thành và 2 quần đảo Hoàng Sa - Trường Sa", () => {
    const ctrl = new HealthController();
    const res = ctrl.getHealth();
    expect(res.status).toBe("ok");
    expect(res.phase).toBe("1A");
    expect(res.provincesCount).toBe(34);
    expect(res.sovereigntyLabels).toHaveLength(2);
  });
});
