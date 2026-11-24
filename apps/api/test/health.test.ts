import "reflect-metadata";
import { ServiceUnavailableException } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { describe, expect, it } from "vitest";
import { HealthController } from "../src/app.module.js";

describe("@nghe-ke/api — Khung API Modular Monolith (S1-01)", () => {
  it("GET /health trả trạng thái ok, Phase 1A, version, đủ 34 tỉnh/thành và 2 quần đảo Hoàng Sa - Trường Sa", async () => {
    const ctrl = new HealthController();
    const res = await ctrl.getHealth();
    expect(res.status).toBe("ok");
    expect(res.phase).toBe("1A");
    expect(res.version).toBeTruthy();
    expect(res.worker_last_seen_minutes).toBeNull();
    expect(res.provincesCount).toBe(34);
    expect(res.sovereigntyLabels).toHaveLength(2);
  });

  it("GET /health trả HTTP 503 khi cơ sở dữ liệu không phản hồi", async () => {
    const brokenDb: SqlExecutor = {
      async query() {
        throw new Error("connection refused");
      },
      async transaction() {
        throw new Error("connection refused");
      },
    };
    const ctrl = new HealthController(brokenDb);
    await expect(ctrl.getHealth()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
