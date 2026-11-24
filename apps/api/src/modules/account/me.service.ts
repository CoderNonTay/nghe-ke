import { Inject, Injectable } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError, BUSINESS_RULES, type Me, MeSchema, PatchMeBodySchema } from "@nghe-ke/shared";
import { decryptPhone } from "../../common/crypto/phone-crypto.js";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";

interface MeRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  role: "MEMBER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  is_creator: boolean;
  is_founding_creator: boolean;
  trust_level: number;
  phone_encrypted: Buffer | Uint8Array | null;
  phone_verified_at: string | Date | null;
  age_confirmed_at: string | Date | null;
  posting_suspended_until: string | Date | null;
  referral_code: string;
  created_at: string | Date;
  dom_lua_balance: number;
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function extractPhoneLast3(phoneEncrypted: Buffer | Uint8Array | null): string | null {
  if (!phoneEncrypted) return null;
  try {
    const plain = decryptPhone(phoneEncrypted);
    return plain.length >= 3 ? plain.slice(-3) : null;
  } catch {
    return null;
  }
}

/**
 * Service xem và cập nhật hồ sơ cá nhân `/me` (docs/15 S1-03).
 * Tuyệt đối không truy vấn hay trả email, SĐT đầy đủ, phone_hash, phone_encrypted hay số dư Phase 1B.
 */
@Injectable()
export class MeService {
  constructor(@Inject(SQL_EXECUTOR) private readonly db: SqlExecutor) {}

  async getMe(userId: string): Promise<Me> {
    const res = await this.db.query<MeRow>(
      `SELECT u.id,
              u.username,
              u.display_name,
              u.avatar_url,
              u.bio,
              u.role,
              u.status,
              u.is_creator,
              u.is_founding_creator,
              u.trust_level,
              u.phone_encrypted,
              u.phone_verified_at,
              u.age_confirmed_at,
              u.posting_suspended_until,
              u.referral_code,
              u.created_at,
              COALESCE(w.dom_lua_balance, 0)::int AS dom_lua_balance
         FROM users u
         LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.id = $1::uuid
        LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row || row.status === "DELETED") {
      throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
    }

    return MeSchema.parse({
      id: row.id,
      username: row.username,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      bio: row.bio,
      role: row.role,
      is_creator: row.is_creator,
      is_founding_creator: row.is_founding_creator,
      trust_level: Number(row.trust_level),
      phone_verified: row.phone_verified_at !== null,
      phone_last3: extractPhoneLast3(row.phone_encrypted),
      age_confirmed: row.age_confirmed_at !== null,
      posting_suspended_until: row.posting_suspended_until ? toIso(row.posting_suspended_until) : null,
      referral_code: row.referral_code,
      created_at: toIso(row.created_at),
      wallet: {
        dom_lua_balance: Number(row.dom_lua_balance),
        dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
      },
    });
  }

  async patchMe(userId: string, rawBody: unknown): Promise<Me> {
    const input = PatchMeBodySchema.parse(rawBody);
    const assignments: string[] = [];
    const params: unknown[] = [userId];

    if (input.display_name !== undefined) {
      params.push(input.display_name);
      assignments.push(`display_name = $${params.length}::varchar`);
    }
    if (input.bio !== undefined) {
      params.push(input.bio);
      assignments.push(`bio = $${params.length}::varchar`);
    }

    if (assignments.length > 0) {
      const updated = await this.db.query<{ id: string }>(
        `UPDATE users
            SET ${assignments.join(", ")}
          WHERE id = $1::uuid
            AND status = 'ACTIVE'
         RETURNING id`,
        params,
      );
      if (updated.rows.length === 0) {
        throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
      }
    }

    return this.getMe(userId);
  }
}
