import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { BUSINESS_RULES } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import { CLOCK_TOKEN } from "../../common/db.tokens.js";
import { WalletService } from "../wallet/wallet.service.js";

export interface PioneerRewardResult {
  granted: boolean;
  h3Res7?: string;
  userId?: string;
  balanceAfter?: number;
}

/**
 * Service thưởng "Người Khai Mở" (+30 Đốm Lửa) cho truyện đầu tiên của người dùng thường
 * được xuất bản trong một ô H3 cấp 7 thật sự trống (chưa có truyện nào kể cả truyện mồi)
 * theo docs/15 S5-06.
 */
@Injectable()
export class PioneerService {
  private readonly clock: Clock;

  constructor(
    @Inject(WalletService) private readonly walletService: WalletService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  /**
   * Gọi bên trong giao dịch duyệt xuất bản truyện (`tx`).
   */
  async tryGrantPioneerReward(tx: SqlExecutor, storyId: string): Promise<PioneerRewardResult> {
    const nowIso = this.clock.now().toISOString();

    const insertRes = await tx.query<{ h3_res7: string; user_id: string }>(
      `INSERT INTO pioneer_rewards (h3_res7, story_id, user_id, created_at)
       SELECT s.h3_res7, s.id, s.author_id, $2::timestamptz
         FROM stories s
         JOIN users u ON u.id = s.author_id
        WHERE s.id = $1::uuid
          AND s.status = 'PUBLISHED'
          AND NOT u.is_system_account
          AND NOT EXISTS (
            SELECT 1
              FROM stories o
             WHERE o.h3_res7 = s.h3_res7
               AND o.status = 'PUBLISHED'
               AND o.id <> s.id
          )
       ON CONFLICT (h3_res7) DO NOTHING
       RETURNING h3_res7, user_id`,
      [storyId, nowIso],
    );

    const row = insertRes.rows[0];
    if (!row) {
      return { granted: false };
    }

    const balanceAfter = await this.walletService.apply(tx, {
      userId: row.user_id,
      currency: "DOM_LUA",
      delta: BUSINESS_RULES.PIONEER_REWARD_DOM_LUA,
      txType: "PIONEER_REWARD",
      refType: "PIONEER",
      refId: row.h3_res7,
      idempotencyKey: `pioneer:${row.h3_res7}`,
    });

    return {
      granted: true,
      h3Res7: row.h3_res7,
      userId: row.user_id,
      balanceAfter,
    };
  }
}
