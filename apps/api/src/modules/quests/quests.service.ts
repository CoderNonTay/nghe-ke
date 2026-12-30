import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  ClaimQuestBodySchema,
  type ClaimQuestBonus,
  type ClaimQuestResponse,
  ClaimQuestResponseSchema,
  type DailyQuestsResponse,
  DailyQuestsResponseSchema,
  type QuestState,
  type StreakState,
} from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK, vnDateOf, vnDayStartUtc } from "../../common/clock.js";
import { CLOCK_TOKEN, SQL_EXECUTOR } from "../../common/db.tokens.js";
import { IdempotencyResponseCache } from "../unlock/idempotency-cache.js";
import { WalletService } from "../wallet/wallet.service.js";

export type { ClaimQuestBonus, ClaimQuestResponse, DailyQuestsResponse, QuestState, StreakState };

const DIRECT_CLAIM_FORBIDDEN_CODES = new Set(["STREAK_7_BONUS"]);

interface QuestDefinitionRow {
  code: string;
  title: string;
  reward_dom_lua: number | string;
  daily_limit: number | string;
  is_active: boolean;
}

interface EligibilityFlags {
  readComplete: boolean;
  walkByScan: boolean;
  shareCard: boolean;
}

/**
 * Service Trạm Đốm Lửa: danh sách nhiệm vụ ngày, nhận thưởng kiểm điều kiện phía server
 * và chuỗi điểm danh 7 ngày theo giờ Việt Nam Asia/Ho_Chi_Minh (docs/06 mục 5.4 & docs/15 S3-04).
 */
@Injectable()
export class QuestsService {
  private readonly clock: Clock;
  private readonly idempotencyCache: IdempotencyResponseCache<ClaimQuestResponse>;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Inject(WalletService) private readonly walletService: WalletService,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
    this.idempotencyCache = new IdempotencyResponseCache<ClaimQuestResponse>(this.clock);
  }

  private async queryEligibilityFlags(
    executor: SqlExecutor,
    userId: string,
    dayStartIso: string,
  ): Promise<EligibilityFlags> {
    const res = await executor.query<{
      read_complete: boolean;
      walk_by_scan: boolean;
      share_card: boolean;
    }>(
      `SELECT EXISTS (
                SELECT 1
                  FROM reading_progress
                 WHERE user_id = $1::uuid
                   AND completed_at >= $2::timestamptz
              ) AS read_complete,
              EXISTS (
                SELECT 1
                  FROM story_unlocks
                 WHERE user_id = $1::uuid
                   AND unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')
                   AND unlocked_at >= $2::timestamptz
              ) AS walk_by_scan,
              EXISTS (
                SELECT 1
                  FROM analytics_events
                 WHERE user_id = $1::uuid
                   AND event_name IN ('share_card_created', 'story_share_opened')
                   AND created_at >= $2::timestamptz
              ) AS share_card`,
      [userId, dayStartIso],
    );
    const row = res.rows[0];
    return {
      readComplete: row?.read_complete === true,
      walkByScan: row?.walk_by_scan === true,
      shareCard: row?.share_card === true,
    };
  }

  private async isQuestEligible(
    tx: SqlExecutor,
    userId: string,
    questCode: string,
    dayStartIso: string,
  ): Promise<boolean> {
    if (questCode === "DAILY_CHECKIN") {
      return true;
    }
    if (questCode === "READ_COMPLETE") {
      const res = await tx.query<{ ok: number }>(
        `SELECT 1 AS ok
           FROM reading_progress
          WHERE user_id = $1::uuid
            AND completed_at >= $2::timestamptz
          LIMIT 1`,
        [userId, dayStartIso],
      );
      return res.rows.length > 0;
    }
    if (questCode === "WALK_BY_SCAN") {
      const res = await tx.query<{ ok: number }>(
        `SELECT 1 AS ok
           FROM story_unlocks
          WHERE user_id = $1::uuid
            AND unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')
            AND unlocked_at >= $2::timestamptz
          LIMIT 1`,
        [userId, dayStartIso],
      );
      return res.rows.length > 0;
    }
    if (questCode === "SHARE_CARD") {
      const res = await tx.query<{ ok: number }>(
        `SELECT 1 AS ok
           FROM analytics_events
          WHERE user_id = $1::uuid
            AND event_name IN ('share_card_created', 'story_share_opened')
            AND created_at >= $2::timestamptz
          LIMIT 1`,
        [userId, dayStartIso],
      );
      return res.rows.length > 0;
    }
    return false;
  }

  async getDailyQuests(userId: string): Promise<DailyQuestsResponse> {
    const now = this.clock.now();
    const today = vnDateOf(now);
    const dayStartIso = vnDayStartUtc(now).toISOString();

    const [defsRes, claimsRes, streakRes, eligibility, wallet] = await Promise.all([
      this.db.query<QuestDefinitionRow>(
        `SELECT code, title, reward_dom_lua, daily_limit, is_active
           FROM quest_definitions
          WHERE is_active = true
          ORDER BY CASE code
                     WHEN 'DAILY_CHECKIN' THEN 1
                     WHEN 'READ_COMPLETE' THEN 2
                     WHEN 'WALK_BY_SCAN' THEN 3
                     WHEN 'SHARE_CARD' THEN 4
                     WHEN 'STREAK_7_BONUS' THEN 5
                     ELSE 99
                   END ASC, code ASC`,
      ),
      this.db.query<{ quest_code: string; cnt: number | string }>(
        `SELECT quest_code, count(*)::int AS cnt
           FROM user_quest_claims
          WHERE user_id = $1::uuid
            AND claim_date = $2::date
          GROUP BY quest_code`,
        [userId, today],
      ),
      this.db.query<{ current_streak: number | string; last_checkin_date: string | null }>(
        `SELECT current_streak,
                to_char(last_checkin_date, 'YYYY-MM-DD') AS last_checkin_date
           FROM user_streaks
          WHERE user_id = $1::uuid
          LIMIT 1`,
        [userId],
      ),
      this.queryEligibilityFlags(this.db, userId, dayStartIso),
      this.walletService.getBalance(userId),
    ]);

    const claimedByCode = new Map<string, number>();
    for (const row of claimsRes.rows) {
      claimedByCode.set(row.quest_code, Number(row.cnt));
    }

    const quests: QuestState[] = defsRes.rows.map((def) => {
      const dailyLimit = Number(def.daily_limit);
      const claimedToday = claimedByCode.get(def.code) ?? 0;
      const completed = claimedToday >= dailyLimit;

      let conditionMet = false;
      if (!DIRECT_CLAIM_FORBIDDEN_CODES.has(def.code)) {
        if (def.code === "DAILY_CHECKIN") {
          conditionMet = true;
        } else if (def.code === "READ_COMPLETE") {
          conditionMet = eligibility.readComplete;
        } else if (def.code === "WALK_BY_SCAN") {
          conditionMet = eligibility.walkByScan;
        } else if (def.code === "SHARE_CARD") {
          conditionMet = eligibility.shareCard;
        }
      }

      return {
        code: def.code,
        title: def.title,
        reward_dom_lua: Number(def.reward_dom_lua),
        daily_limit: dailyLimit,
        claimed_today: claimedToday,
        eligible: !completed && conditionMet,
        completed,
      };
    });

    const streakRow = streakRes.rows[0];
    const streak: StreakState = {
      current_streak: streakRow ? Number(streakRow.current_streak) : 0,
      target_streak: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
      last_checkin_date: streakRow?.last_checkin_date ?? null,
    };

    return DailyQuestsResponseSchema.parse({
      date: today,
      quests,
      streak,
      wallet,
    });
  }

  async claimQuest(
    userId: string,
    questCode: string,
    idempotencyKey: string,
    rawBody?: unknown,
  ): Promise<ClaimQuestResponse> {
    if (rawBody !== undefined) {
      ClaimQuestBodySchema.parse(rawBody);
    }

    const normalizedCode = questCode.trim();
    const endpointKey = `POST /quests/${normalizedCode}/claim`;

    return this.idempotencyCache.execute(userId, endpointKey, idempotencyKey, async () => {
      const now = this.clock.now();
      const nowIso = now.toISOString();
      const today = vnDateOf(now);
      const dayStartIso = vnDayStartUtc(now).toISOString();

      return this.db.transaction(async (tx) => {
        // Bước 1: Khóa dòng ví trước rồi JOIN users (`FOR UPDATE OF u`) để đồng nhất thứ tự khóa với AccountDeletionService
        // và chặn ghi dữ liệu "ma" khi user không còn ở trạng thái ACTIVE.
        const walletRes = await tx.query<{
          dom_lua_balance: number | string;
          user_status: string;
        }>(
          `WITH locked_wallet AS MATERIALIZED (
             SELECT user_id, dom_lua_balance
               FROM wallets
              WHERE user_id = $1::uuid
                FOR UPDATE
           )
           SELECT w.dom_lua_balance, u.status AS user_status
             FROM locked_wallet w
             JOIN users u ON u.id = w.user_id
              FOR UPDATE OF u`,
          [userId],
        );
        const walletRow = walletRes.rows[0];
        if (!walletRow) {
          throw new AppError("NOT_FOUND", "Không tìm thấy ví người dùng.");
        }
        if (walletRow.user_status !== "ACTIVE") {
          throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
        }
        const balanceBefore = Number(walletRow.dom_lua_balance);

        // Bước 2: Đọc định nghĩa nhiệm vụ; không tồn tại, không bật, hoặc STREAK_7_BONUS → 409 QUEST_NOT_ELIGIBLE.
        const defRes = await tx.query<QuestDefinitionRow>(
          `SELECT code, title, reward_dom_lua, daily_limit, is_active
             FROM quest_definitions
            WHERE code = $1::varchar
            LIMIT 1`,
          [normalizedCode],
        );
        const quest = defRes.rows[0];
        if (!quest?.is_active || DIRECT_CLAIM_FORBIDDEN_CODES.has(quest.code)) {
          throw new AppError(
            "QUEST_NOT_ELIGIBLE",
            "Nhiệm vụ này hiện không khả dụng hoặc không thể nhận trực tiếp.",
          );
        }

        // Bước 3: Kiểm tra điều kiện hoàn thành phía server.
        const eligible = await this.isQuestEligible(tx, userId, quest.code, dayStartIso);
        if (!eligible) {
          throw new AppError(
            "QUEST_NOT_ELIGIBLE",
            "Bạn chưa hoàn thành điều kiện của nhiệm vụ hôm nay.",
          );
        }

        // Bước 4: Kiểm số lần đã nhận hôm nay theo ngày Việt Nam.
        const countRes = await tx.query<{ cnt: number | string }>(
          `SELECT count(*)::int AS cnt
             FROM user_quest_claims
            WHERE user_id = $1::uuid
              AND quest_code = $2::varchar
              AND claim_date = $3::date`,
          [userId, quest.code, today],
        );
        const claimedToday = Number(countRes.rows[0]?.cnt ?? 0);
        const dailyLimit = Number(quest.daily_limit);
        if (claimedToday >= dailyLimit) {
          throw new AppError("QUEST_ALREADY_CLAIMED", "Bạn đã nhận thưởng nhiệm vụ này hôm nay rồi.");
        }

        // Bước 5: Ghi dòng nhận thưởng vào user_quest_claims.
        const seq = claimedToday + 1;
        await tx.query(
          `INSERT INTO user_quest_claims (user_id, quest_code, claim_date, seq, created_at)
           VALUES ($1::uuid, $2::varchar, $3::date, $4::smallint, $5::timestamptz)`,
          [userId, quest.code, today, seq, nowIso],
        );

        // Bước 6: Cộng thưởng qua cửa duy nhất WalletService.apply (bọc wallet_apply).
        const reward = Number(quest.reward_dom_lua);
        const ledgerKey = `quest:${userId}:${quest.code}:${today}:${seq}`;
        const balanceAfterQuest = await this.walletService.apply(tx, {
          userId,
          currency: "DOM_LUA",
          delta: reward,
          txType: "QUEST_REWARD",
          refType: "QUEST",
          refId: quest.code,
          idempotencyKey: ledgerKey,
        });
        const rewardGranted = balanceAfterQuest - balanceBefore;
        const capped = rewardGranted < reward;

        let finalBalance = balanceAfterQuest;
        let streak: StreakState | undefined;
        let bonus: ClaimQuestBonus | undefined;

        // Bước 7: Riêng DAILY_CHECKIN cập nhật chuỗi 7 ngày và tự cấp thưởng STREAK_7_BONUS.
        if (quest.code === "DAILY_CHECKIN") {
          const streakRes = await tx.query<{
            current_streak: number | string;
            last_checkin_date: string | null;
          }>(
            `INSERT INTO user_streaks (user_id, current_streak, last_checkin_date)
             VALUES ($1::uuid, 1, $2::date)
             ON CONFLICT (user_id) DO UPDATE SET
                 current_streak = CASE
                   WHEN user_streaks.last_checkin_date = $2::date - 1 THEN user_streaks.current_streak + 1
                   ELSE 1
                 END,
                 last_checkin_date = $2::date
             WHERE user_streaks.last_checkin_date IS DISTINCT FROM $2::date
             RETURNING current_streak, to_char(last_checkin_date, 'YYYY-MM-DD') AS last_checkin_date`,
            [userId, today],
          );

          let updatedStreak = streakRes.rows[0] ? Number(streakRes.rows[0].current_streak) : 0;
          let lastCheckinDate = streakRes.rows[0]?.last_checkin_date ?? today;

          if (!streakRes.rows[0]) {
            const existingStreakRes = await tx.query<{
              current_streak: number | string;
              last_checkin_date: string | null;
            }>(
              `SELECT current_streak,
                      to_char(last_checkin_date, 'YYYY-MM-DD') AS last_checkin_date
                 FROM user_streaks
                WHERE user_id = $1::uuid
                LIMIT 1`,
              [userId],
            );
            updatedStreak = Number(existingStreakRes.rows[0]?.current_streak ?? 0);
            lastCheckinDate = existingStreakRes.rows[0]?.last_checkin_date ?? today;
          }

          if (updatedStreak === BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS) {
            const bonusDefRes = await tx.query<{ reward_dom_lua: number | string }>(
              `SELECT reward_dom_lua
                 FROM quest_definitions
                WHERE code = 'STREAK_7_BONUS'
                LIMIT 1`,
            );
            const bonusReward = bonusDefRes.rows[0]
              ? Number(bonusDefRes.rows[0].reward_dom_lua)
              : BUSINESS_RULES.QUEST_STREAK_7_REWARD;

            await tx.query(
              `INSERT INTO user_quest_claims (user_id, quest_code, claim_date, seq, created_at)
               VALUES ($1::uuid, 'STREAK_7_BONUS', $2::date, 1, $3::timestamptz)`,
              [userId, today, nowIso],
            );

            const balanceAfterBonus = await this.walletService.apply(tx, {
              userId,
              currency: "DOM_LUA",
              delta: bonusReward,
              txType: "QUEST_REWARD",
              refType: "QUEST",
              refId: "STREAK_7_BONUS",
              idempotencyKey: `quest:${userId}:STREAK_7_BONUS:${today}:1`,
            });

            const bonusGranted = balanceAfterBonus - balanceAfterQuest;
            finalBalance = balanceAfterBonus;
            bonus = {
              code: "STREAK_7_BONUS",
              reward_granted: bonusGranted,
              capped: bonusGranted < bonusReward,
            };

            await tx.query(
              `UPDATE user_streaks
                  SET current_streak = 0
                WHERE user_id = $1::uuid`,
              [userId],
            );
            updatedStreak = 0;
          }

          streak = {
            current_streak: updatedStreak,
            target_streak: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
            last_checkin_date: lastCheckinDate,
          };
        }

        return ClaimQuestResponseSchema.parse({
          reward_granted: rewardGranted,
          capped,
          balance: finalBalance,
          ...(streak ? { streak } : {}),
          ...(bonus ? { bonus } : {}),
        });
      });
    });
  }
}
