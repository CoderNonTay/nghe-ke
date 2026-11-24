import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { ConsentBodySchema } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";

/**
 * Ghi nhận bằng chứng đồng ý/rút lại đồng ý theo dạng chỉ-ghi-thêm (append-only, docs/15 S1-03).
 */
@Injectable()
export class ConsentService {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async recordConsent(userId: string, rawBody: unknown): Promise<{ ok: true }> {
    const input = ConsentBodySchema.parse(rawBody);
    const nowIso = this.clock.now().toISOString();
    await this.db.query(
      `INSERT INTO user_consents (user_id, consent_type, policy_version, granted, created_at)
       VALUES ($1::uuid, $2::varchar, $3::varchar, $4::boolean, $5::timestamptz)`,
      [userId, input.consent_type, input.policy_version, input.granted, nowIso],
    );
    return { ok: true };
  }
}
