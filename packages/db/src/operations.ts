import { BUSINESS_RULES, type CurrencyType } from "@nghe-ke/shared";

export interface SqlExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
  transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R>;
}

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number = 400,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

/**
 * Cửa duy nhất gọi hàm PL/pgSQL wallet_apply trong DB (CLAUDE.md Quy tắc 3 & KT-16).
 */
export async function applyWalletDelta(
  db: SqlExecutor,
  params: {
    userId: string;
    currency: CurrencyType;
    delta: number;
    txType: string;
    referenceType?: string | null;
    referenceId?: string | null;
    idempotencyKey: string;
  },
): Promise<number> {
  try {
    const res = await db.query<{ balance: number }>(
      `SELECT wallet_apply($1::uuid, $2::varchar, $3::integer, $4::varchar, $5::varchar, $6::varchar, $7::varchar) AS balance`,
      [
        params.userId,
        params.currency,
        params.delta,
        params.txType,
        params.referenceType ?? null,
        params.referenceId ?? null,
        params.idempotencyKey,
      ],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainError("WALLET_ERROR", "Không nhận được kết quả từ wallet_apply", 500);
    }
    return row.balance;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("INSUFFICIENT_BALANCE")) {
      throw new DomainError(
        "INSUFFICIENT_BALANCE",
        "Số dư Đốm Lửa không đủ để mở khóa. Hãy ghé Trạm Đốm Lửa làm nhiệm vụ nhé!",
        400,
      );
    }
    if (msg.includes("WALLET_NOT_FOUND")) {
      throw new DomainError("WALLET_NOT_FOUND", "Không tìm thấy ví người dùng.", 404);
    }
    throw err;
  }
}

/**
 * Mở khóa từ xa nguyên tử bằng Đốm Lửa (06a-schema-postgresql.sql dòng 525–533).
 * Bấm lặp nhiều lần cũng chỉ trừ điểm đúng 1 lần duy nhất.
 */
export async function unlockStoryWithDomLua(
  db: SqlExecutor,
  params: {
    userId: string;
    storyId: string;
    idempotencyKey?: string;
  },
): Promise<{ alreadyUnlocked: boolean; fullBodyContent: string }> {
  return db.transaction(async (tx) => {
    const storyRes = await tx.query<{
      id: string;
      author_id: string;
      price_dom_lua: number;
      status: string;
    }>(
      `SELECT id, author_id, price_dom_lua, status FROM stories WHERE id = $1::uuid`,
      [params.storyId],
    );
    const story = storyRes.rows[0];
    if (!story || story.status !== "PUBLISHED") {
      throw new DomainError("STORY_NOT_FOUND", "Câu chuyện không tồn tại hoặc chưa xuất bản.", 404);
    }

    if (story.author_id === params.userId) {
      const bodyRes = await tx.query<{ full_body_content: string }>(
        `SELECT full_body_content FROM story_bodies WHERE story_id = $1::uuid`,
        [params.storyId],
      );
      return {
        alreadyUnlocked: true,
        fullBodyContent: bodyRes.rows[0]?.full_body_content ?? "",
      };
    }

    const insertRes = await tx.query<{ id: string }>(
      `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid)
       VALUES ($1::uuid, $2::uuid, 'DOM_LUA', $3::integer)
       ON CONFLICT (user_id, story_id) DO NOTHING
       RETURNING id`,
      [params.userId, params.storyId, story.price_dom_lua],
    );

    const isNewUnlock = insertRes.rows.length > 0;
    if (isNewUnlock) {
      const idemKey =
        params.idempotencyKey ?? `unlock:${params.userId}:${params.storyId}`;
      await applyWalletDelta(tx, {
        userId: params.userId,
        currency: "DOM_LUA",
        delta: -story.price_dom_lua,
        txType: "UNLOCK_SPEND",
        referenceType: "STORY",
        referenceId: params.storyId,
        idempotencyKey: idemKey,
      });

      await tx.query(
        `UPDATE stories SET unlock_count = unlock_count + 1, updated_at = now() WHERE id = $1::uuid`,
        [params.storyId],
      );
    }

    const bodyRes = await tx.query<{ full_body_content: string }>(
      `SELECT full_body_content FROM story_bodies WHERE story_id = $1::uuid`,
      [params.storyId],
    );
    return {
      alreadyUnlocked: !isNewUnlock,
      fullBodyContent: bodyRes.rows[0]?.full_body_content ?? "",
    };
  });
}

/**
 * Đọc toàn văn câu chuyện — CHỈ trả về khi người đọc là tác giả hoặc đã có bản ghi mở khóa (CLAUDE.md Quy tắc 2).
 */
export async function getStoryFullBodyAuthorized(
  db: SqlExecutor,
  params: { userId: string | null; storyId: string },
): Promise<string> {
  if (!params.userId) {
    throw new DomainError("STORY_LOCKED", "Bạn cần mở khóa để đọc trọn vẹn câu chuyện này.", 403);
  }

  const checkRes = await db.query<{ allowed: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM stories s
        WHERE s.id = $1::uuid
          AND (
            s.author_id = $2::uuid
            OR EXISTS (
              SELECT 1 FROM story_unlocks u
               WHERE u.story_id = s.id AND u.user_id = $2::uuid
            )
          )
     ) AS allowed`,
    [params.storyId, params.userId],
  );

  if (!checkRes.rows[0]?.allowed) {
    throw new DomainError("STORY_LOCKED", "Bạn cần mở khóa để đọc trọn vẹn câu chuyện này.", 403);
  }

  const bodyRes = await db.query<{ full_body_content: string }>(
    `SELECT full_body_content FROM story_bodies WHERE story_id = $1::uuid`,
    [params.storyId],
  );
  if (!bodyRes.rows[0]) {
    throw new DomainError("STORY_NOT_FOUND", "Không tìm thấy nội dung câu chuyện.", 404);
  }
  return bodyRes.rows[0].full_body_content;
}

/**
 * Xóa tài khoản Hai pha (docs/09 Mục 4.4 & 06a Mục A11):
 * 1. Tách bản ghi SĐT xác thực vào compliance_account_archives đóng băng đúng 24 tháng (Điều 27 NĐ 147/2024).
 * 2. Xóa trắng dữ liệu cá nhân trên dòng users (status = 'DELETED'), thu hồi phiên, xóa vị trí quét gần nhất.
 * 3. Truyện đã đăng được gỡ ('REMOVED') hoặc giữ lại dưới tên "Người kể ẩn danh" theo lựa chọn.
 */
export async function deleteAccountTwoPhase(
  db: SqlExecutor,
  params: {
    userId: string;
    storyAction: "ANONYMIZE" | "REMOVE_ALL";
    ipAddress?: string | null;
  },
): Promise<void> {
  await db.transaction(async (tx) => {
    const userRes = await tx.query<{
      id: string;
      phone_hash: string | null;
      phone_encrypted: Uint8Array | null;
      phone_verified_at: string | null;
      posting_suspended_until: string | null;
    }>(
      `SELECT id, phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until
         FROM users WHERE id = $1::uuid FOR UPDATE`,
      [params.userId],
    );
    const user = userRes.rows[0];
    if (!user) {
      throw new DomainError("USER_NOT_FOUND", "Tài khoản không tồn tại.", 404);
    }

    if (user.phone_hash || user.phone_encrypted) {
      await tx.query(
        `INSERT INTO compliance_account_archives
           (user_id, phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until, purge_after)
         VALUES ($1::uuid, $2, $3, $4::timestamptz, $5::timestamptz,
                 now() + ($6::text || ' months')::interval)`,
        [
          params.userId,
          user.phone_hash,
          user.phone_encrypted,
          user.phone_verified_at,
          user.posting_suspended_until,
          String(BUSINESS_RULES.COMPLIANCE_LOG_RETENTION_MONTHS),
        ],
      );
    }

    await tx.query(
      `INSERT INTO compliance_security_logs (user_id, action_type, ip_address)
       VALUES ($1::uuid, 'ACCOUNT_DELETED', $2::inet)`,
      [params.userId, params.ipAddress ?? null],
    );

    const walletRes = await tx.query<{ dom_lua_balance: number }>(
      `SELECT dom_lua_balance FROM wallets WHERE user_id = $1::uuid`,
      [params.userId],
    );
    const domLua = walletRes.rows[0]?.dom_lua_balance ?? 0;
    if (domLua > 0) {
      await applyWalletDelta(tx, {
        userId: params.userId,
        currency: "DOM_LUA",
        delta: -domLua,
        txType: "ACCOUNT_DELETION_CLEAR",
        referenceType: "USER",
        referenceId: params.userId,
        idempotencyKey: `account-delete-clear:${params.userId}`,
      });
    }

    await tx.query(`DELETE FROM auth_identities WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM refresh_tokens WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM push_tokens WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM user_last_checkins WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM reading_progress WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM bookmarks WHERE user_id = $1::uuid`, [params.userId]);
    await tx.query(`DELETE FROM social_follows WHERE follower_id = $1::uuid OR followee_id = $1::uuid`, [
      params.userId,
    ]);

    if (params.storyAction === "REMOVE_ALL") {
      await tx.query(
        `UPDATE stories
            SET status = 'REMOVED', removed_reason = 'Tác giả xóa tài khoản', updated_at = now()
          WHERE author_id = $1::uuid AND status = 'PUBLISHED'`,
        [params.userId],
      );
    }

    const anonSlug = `deleted_${params.userId.replace(/-/g, "").slice(0, 16)}`;
    await tx.query(
      `UPDATE users
          SET username = $2,
              display_name = 'Người kể ẩn danh',
              email = NULL,
              avatar_url = NULL,
              bio = NULL,
              phone_hash = NULL,
              phone_encrypted = NULL,
              phone_verified_at = NULL,
              status = 'DELETED',
              deleted_at = now()
        WHERE id = $1::uuid`,
      [params.userId, anonSlug],
    );
  });
}
