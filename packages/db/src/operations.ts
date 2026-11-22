import type { SqlExecutor } from "./executor.js";

export type { SqlExecutor } from "./executor.js";

export type WalletCurrency = "DOM_LUA" | "XU_VANG" | "NGOC_KE" | "NGOC_KE_PENDING";

export type WalletDbErrorCode =
  | "INSUFFICIENT_BALANCE"
  | "WALLET_NOT_FOUND"
  | "WALLET_ZERO_DELTA"
  | "WALLET_UNKNOWN_CURRENCY"
  | "WALLET_ERROR";

/**
 * Lỗi tầng DB thuần khi gọi `wallet_apply`.
 * `apps/api` ánh xạ sang `AppError` (mã HTTP chuẩn) thay vì đặt logic HTTP trong `@nghe-ke/db`.
 */
export class WalletDbError extends Error {
  constructor(
    public readonly code: WalletDbErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "WalletDbError";
  }
}

/**
 * Cửa duy nhất gọi hàm PL/pgSQL `wallet_apply` trong DB (AGENTS.md Quy tắc 3 & KT-16).
 */
export async function applyWalletDelta(
  db: SqlExecutor,
  params: {
    userId: string;
    currency: WalletCurrency;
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
      throw new WalletDbError("WALLET_ERROR", "Không nhận được kết quả từ wallet_apply.");
    }
    return row.balance;
  } catch (err) {
    if (err instanceof WalletDbError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("INSUFFICIENT_BALANCE")) {
      throw new WalletDbError(
        "INSUFFICIENT_BALANCE",
        "Số dư Đốm Lửa không đủ để mở khóa. Hãy ghé Trạm Đốm Lửa làm nhiệm vụ nhé!",
      );
    }
    if (msg.includes("WALLET_NOT_FOUND")) {
      throw new WalletDbError("WALLET_NOT_FOUND", "Không tìm thấy ví người dùng.");
    }
    if (msg.includes("WALLET_ZERO_DELTA")) {
      throw new WalletDbError("WALLET_ZERO_DELTA", "Biến động ví phải khác 0.");
    }
    if (msg.includes("WALLET_UNKNOWN_CURRENCY")) {
      throw new WalletDbError("WALLET_UNKNOWN_CURRENCY", "Loại đơn vị ví không hợp lệ.");
    }
    throw err;
  }
}
