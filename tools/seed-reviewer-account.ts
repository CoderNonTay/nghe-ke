import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { applyWalletDelta, createPgExecutor, type SqlExecutor } from "@nghe-ke/db";

export const REVIEWER_USERNAME = "app_reviewer";
export const REVIEWER_EMAIL = "reviewer@ngheke.vn";
export const REVIEWER_DISPLAY_NAME = "App Review";
export const REVIEWER_REFERRAL_CODE = "REVIEWER2026";
export const REVIEWER_WELCOME_DOM_LUA = 200;
export const REVIEWER_WELCOME_IDEMPOTENCY_KEY = "seed-reviewer:welcome-200";

export interface SeedReviewerAccountResult {
  userId: string;
  username: string;
  email: string;
  domLuaBalance: number;
}

/**
 * Khởi tạo hoặc cập nhật idempotent tài khoản thẩm định App Store / Google Play (docs/15 S6-07):
 * - `username = 'app_reviewer'`, `email = 'reviewer@ngheke.vn'`, `phone_verified_at = now`, `age_confirmed_at = now`.
 * - Nạp 200 Đốm Lửa qua cửa duy nhất `applyWalletDelta` (`wallet_apply`, `txType: 'ADMIN_ADJUST'`,
 *   `idempotencyKey: 'seed-reviewer:welcome-200'`) — không `UPDATE wallets` trực tiếp.
 */
export async function seedReviewerAccount(
  db: SqlExecutor,
  now: Date = new Date(),
): Promise<SeedReviewerAccountResult> {
  const nowIso = now.toISOString();

  return db.transaction(async (tx) => {
    const userRes = await tx.query<{ id: string; username: string; email: string }>(
      `INSERT INTO users (
         username,
         display_name,
         email,
         role,
         status,
         phone_verified_at,
         age_confirmed_at,
         referral_code,
         created_at
       )
       VALUES (
         $1,
         $2,
         $3,
         'MEMBER',
         'ACTIVE',
         $4::timestamptz,
         $4::timestamptz,
         $5,
         $4::timestamptz
       )
       ON CONFLICT (username) DO UPDATE
         SET email = EXCLUDED.email,
             display_name = EXCLUDED.display_name,
             role = 'MEMBER',
             status = 'ACTIVE',
             posting_suspended_until = NULL,
             deleted_at = NULL,
             phone_verified_at = COALESCE(users.phone_verified_at, EXCLUDED.phone_verified_at),
             age_confirmed_at = COALESCE(users.age_confirmed_at, EXCLUDED.age_confirmed_at)
       RETURNING id, username, email`,
      [
        REVIEWER_USERNAME,
        REVIEWER_DISPLAY_NAME,
        REVIEWER_EMAIL,
        nowIso,
        REVIEWER_REFERRAL_CODE,
      ],
    );

    const row = userRes.rows[0];
    if (!row) {
      throw new Error("Không thể khởi tạo tài khoản thẩm định app_reviewer.");
    }

    await tx.query(
      `INSERT INTO wallets (user_id, dom_lua_balance, updated_at)
       VALUES ($1::uuid, 0, $2::timestamptz)
       ON CONFLICT (user_id) DO NOTHING`,
      [row.id, nowIso],
    );

    const domLuaBalance = await applyWalletDelta(tx, {
      userId: row.id,
      currency: "DOM_LUA",
      delta: REVIEWER_WELCOME_DOM_LUA,
      txType: "ADMIN_ADJUST",
      referenceType: "USER",
      referenceId: row.id,
      idempotencyKey: REVIEWER_WELCOME_IDEMPOTENCY_KEY,
    });

    return {
      userId: row.id,
      username: row.username,
      email: row.email,
      domLuaBalance,
    };
  });
}

function isDirectCliInvocation(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return resolve(entry) === fileURLToPath(import.meta.url);
}

type PgPoolArg = Parameters<typeof createPgExecutor>[0];
type PgPoolLike = PgPoolArg & {
  end(): Promise<void>;
};

async function runCli(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error("Thiếu biến môi trường DATABASE_URL.");
    process.exit(1);
  }

  const requireFromDb = createRequire(new URL("../packages/db/package.json", import.meta.url));
  const pgMod = requireFromDb("pg") as {
    Pool: new (opts: { connectionString: string }) => PgPoolLike;
  };
  const pool = new pgMod.Pool({ connectionString: databaseUrl });

  try {
    const result = await seedReviewerAccount(createPgExecutor(pool));
    console.log(
      `Đã đồng bộ tài khoản thẩm định ${result.username} (id=${result.userId}, dom_lua=${result.domLuaBalance}).`,
    );
  } finally {
    await pool.end();
  }
}

if (isDirectCliInvocation()) {
  runCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
