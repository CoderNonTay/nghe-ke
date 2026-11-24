import { Inject, Injectable } from "@nestjs/common";
import { applyWalletDelta, type SqlExecutor, WalletDbError } from "@nghe-ke/db";
import {
  AppError,
  BUSINESS_RULES,
  type WalletBalance,
  WalletBalanceSchema,
  type WalletLedgerPage,
  WalletLedgerPageSchema,
  type WalletTxType,
} from "@nghe-ke/shared";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_LEDGER_LIMIT = 20;
const MAX_LEDGER_LIMIT = 50;

export type { WalletBalance, WalletLedgerPage, WalletTxType };

export interface ApplyWalletParams {
  userId: string;
  currency: "DOM_LUA";
  delta: number;
  txType: WalletTxType;
  refType?: string | null;
  refId?: string | null;
  idempotencyKey: string;
}

interface LedgerRow {
  id: string;
  currency_type: string;
  delta_amount: number | string;
  balance_after: number | string;
  tx_type: string;
  reference_type: string | null;
  reference_id: string | null;
  created_at: string | Date;
  created_at_cursor: string;
}

interface DecodedLedgerCursor {
  createdAt: string;
  id: string;
}

function encodeLedgerCursor(createdAtCursor: string, id: string): string {
  return Buffer.from(JSON.stringify({ c: createdAtCursor, i: id }), "utf8").toString("base64url");
}

function decodeLedgerCursor(rawCursor: string): DecodedLedgerCursor {
  const trimmed = rawCursor.trim();
  if (!trimmed || trimmed.length > 300) {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, "base64url").toString("utf8")) as {
      c?: unknown;
      i?: unknown;
    };
    if (
      typeof parsed?.c !== "string" ||
      typeof parsed?.i !== "string" ||
      !UUID_REGEX.test(parsed.i) ||
      Number.isNaN(Date.parse(parsed.c))
    ) {
      throw new Error("invalid cursor");
    }
    return {
      createdAt: parsed.c,
      id: parsed.i.toLowerCase(),
    };
  } catch {
    throw new AppError("VALIDATION_FAILED", "Con trỏ phân trang (cursor) không hợp lệ.");
  }
}

/**
 * Cửa duy nhất quản lý Ví Đốm Lửa và Sổ cái Phase 1A (AGENTS.md Quy tắc 3, 6 & docs/15 S3-03).
 * Mọi biến động số dư đi qua `apply(tx, ...)` bọc hàm PL/pgSQL `wallet_apply`; tuyệt đối không UPDATE wallets trực tiếp.
 */
@Injectable()
export class WalletService {
  constructor(@Inject(SQL_EXECUTOR) private readonly db: SqlExecutor) {}

  /**
   * Cửa DUY NHẤT thay đổi số dư. Phải được gọi bên trong giao dịch (`tx`) của nghiệp vụ.
   */
  async apply(tx: SqlExecutor, params: ApplyWalletParams): Promise<number> {
    try {
      return await applyWalletDelta(tx, {
        userId: params.userId,
        currency: params.currency,
        delta: params.delta,
        txType: params.txType,
        referenceType: params.refType ?? null,
        referenceId: params.refId ?? null,
        idempotencyKey: params.idempotencyKey,
      });
    } catch (err) {
      if (err instanceof WalletDbError) {
        if (err.code === "INSUFFICIENT_BALANCE") {
          throw new AppError("INSUFFICIENT_BALANCE", err.message);
        }
        if (err.code === "WALLET_NOT_FOUND") {
          throw new AppError("NOT_FOUND", err.message);
        }
        if (err.code === "WALLET_ZERO_DELTA" || err.code === "WALLET_UNKNOWN_CURRENCY") {
          throw new AppError("VALIDATION_FAILED", err.message);
        }
      }
      throw err;
    }
  }

  async getBalance(userId: string): Promise<WalletBalance> {
    const res = await this.db.query<{ dom_lua_balance: number | string }>(
      `SELECT dom_lua_balance
         FROM wallets
        WHERE user_id = $1::uuid
        LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new AppError("NOT_FOUND", "Không tìm thấy ví người dùng.");
    }
    return WalletBalanceSchema.parse({
      dom_lua_balance: Number(row.dom_lua_balance),
      dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
    });
  }

  async listLedger(
    userId: string,
    options?: { cursor?: string; limit?: number },
  ): Promise<WalletLedgerPage> {
    const limit = Math.min(
      MAX_LEDGER_LIMIT,
      Math.max(1, Math.trunc(options?.limit ?? DEFAULT_LEDGER_LIMIT)),
    );
    const decodedCursor = options?.cursor ? decodeLedgerCursor(options.cursor) : null;

    const res = await this.db.query<LedgerRow>(
      `SELECT id,
              currency_type,
              delta_amount,
              balance_after,
              tx_type,
              reference_type,
              reference_id,
              created_at,
              to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_cursor
         FROM wallet_ledger_entries
        WHERE user_id = $1::uuid
          AND currency_type = 'DOM_LUA'
          AND (
            $2::timestamptz IS NULL
            OR (created_at, id) < ($2::timestamptz, $3::uuid)
          )
        ORDER BY created_at DESC, id DESC
        LIMIT $4::int`,
      [userId, decodedCursor?.createdAt ?? null, decodedCursor?.id ?? null, limit + 1],
    );

    const hasMore = res.rows.length > limit;
    const pageRows = hasMore ? res.rows.slice(0, limit) : res.rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow ? encodeLedgerCursor(lastRow.created_at_cursor, lastRow.id) : null;

    return WalletLedgerPageSchema.parse({
      items: pageRows.map((row) => ({
        id: row.id,
        currency_type: row.currency_type,
        delta_amount: Number(row.delta_amount),
        balance_after: Number(row.balance_after),
        tx_type: row.tx_type,
        reference_type: row.reference_type,
        reference_id: row.reference_id,
        created_at: new Date(row.created_at).toISOString(),
      })),
      next_cursor: nextCursor,
    });
  }
}
