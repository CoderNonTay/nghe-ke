import type { SqlExecutor } from "@nghe-ke/db";
import { AppError } from "@nghe-ke/shared";

export interface HttpRequestLike {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
}

export const SQL_EXECUTOR = Symbol("SQL_EXECUTOR");
export const CLOCK_TOKEN = Symbol("CLOCK_TOKEN");
export const FALLBACK_LLM_CLIENT = Symbol("FALLBACK_LLM_CLIENT");
export const ACTOR_RESOLVER = Symbol("ACTOR_RESOLVER");

export interface AuthenticatedActor {
  id: string;
  role: "MEMBER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  phoneVerifiedAt: Date | null;
  postingSuspendedUntil: Date | null;
  trustLevel: number;
}

export interface ActorResolver {
  resolveUserId(req: HttpRequestLike): Promise<string | null>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Bộ phân giải mặc định trước khi nối S1-02 (Google/Apple JWT):
 * - Mặc định fail-closed (trả `null` → 401) để không bao giờ tin header thô ở staging/preview/production.
 * - CHỈ bật header `x-test-user-id` trong môi trường test tự động (`NODE_ENV=test` hoặc `VITEST=true`).
 */
export const DEFAULT_ACTOR_RESOLVER: ActorResolver = {
  async resolveUserId(req: HttpRequestLike): Promise<string | null> {
    const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
    if (!isTestEnv) return null;
    const raw = req.headers["x-test-user-id"];
    const id = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (!id || !UUID_REGEX.test(id)) return null;
    return id.toLowerCase();
  },
};

export async function requireAuthenticatedActor(
  db: SqlExecutor,
  resolver: ActorResolver,
  req: HttpRequestLike,
): Promise<AuthenticatedActor> {
  const rawUserId = await resolver.resolveUserId(req);
  const userId = rawUserId?.trim().toLowerCase();
  if (!userId || !UUID_REGEX.test(userId)) {
    throw new AppError("UNAUTHENTICATED", "Vui lòng đăng nhập để tiếp tục.");
  }
  const res = await db.query<{
    id: string;
    role: "MEMBER" | "MODERATOR" | "ADMIN";
    status: "ACTIVE" | "SUSPENDED" | "DELETED";
    phone_verified_at: string | Date | null;
    posting_suspended_until: string | Date | null;
    trust_level: number;
  }>(
    `SELECT id, role, status, phone_verified_at, posting_suspended_until, trust_level
       FROM users WHERE id = $1::uuid LIMIT 1`,
    [userId],
  );
  const row = res.rows[0];
  if (!row || row.status === "DELETED") {
    throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
  }
  if (row.status !== "ACTIVE") {
    throw new AppError("FORBIDDEN", "Tài khoản của bạn hiện không ở trạng thái hoạt động.");
  }
  return {
    id: row.id,
    role: row.role,
    status: row.status,
    phoneVerifiedAt: row.phone_verified_at ? new Date(row.phone_verified_at) : null,
    postingSuspendedUntil: row.posting_suspended_until ? new Date(row.posting_suspended_until) : null,
    trustLevel: row.trust_level,
  };
}

/**
 * Xác thực dành riêng cho `DELETE /me`: cho phép chủ tài khoản ở trạng thái ACTIVE, SUSPENDED hoặc DELETED
 * (để user bị khóa vẫn thực hiện được quyền tự xóa tài khoản và gọi lại DELETE /me vẫn idempotent).
 */
export async function requireActorForAccountDeletion(
  db: SqlExecutor,
  resolver: ActorResolver,
  req: HttpRequestLike,
): Promise<AuthenticatedActor> {
  const rawUserId = await resolver.resolveUserId(req);
  const userId = rawUserId?.trim().toLowerCase();
  if (!userId || !UUID_REGEX.test(userId)) {
    throw new AppError("UNAUTHENTICATED", "Vui lòng đăng nhập để tiếp tục.");
  }
  const res = await db.query<{
    id: string;
    role: "MEMBER" | "MODERATOR" | "ADMIN";
    status: "ACTIVE" | "SUSPENDED" | "DELETED";
    phone_verified_at: string | Date | null;
    posting_suspended_until: string | Date | null;
    trust_level: number;
  }>(
    `SELECT id, role, status, phone_verified_at, posting_suspended_until, trust_level
       FROM users WHERE id = $1::uuid LIMIT 1`,
    [userId],
  );
  const row = res.rows[0];
  if (!row) {
    throw new AppError("UNAUTHENTICATED", "Phiên đăng nhập không còn hợp lệ.");
  }
  return {
    id: row.id,
    role: row.role,
    status: row.status,
    phoneVerifiedAt: row.phone_verified_at ? new Date(row.phone_verified_at) : null,
    postingSuspendedUntil: row.posting_suspended_until ? new Date(row.posting_suspended_until) : null,
    trustLevel: row.trust_level,
  };
}

/**
 * Xác thực tùy chọn cho các endpoint công khai (`/map/clusters`, `/stories/:idOrSlug/preview`, `/feed`, `/users/:username`, `/stories/:id/comments?zone=public`):
 * - KHÔNG gửi header `Authorization` (và không gửi `x-test-user-id` trong môi trường test) → trả `null` (khách).
 * - CÓ gửi `Authorization` nhưng token sai / hết hạn → NÉM `401 UNAUTHENTICATED` (tuyệt đối không nuốt thành khách, để Mobile tự kích hoạt `/auth/refresh`!).
 * - User bị `SUSPENDED` → `403 FORBIDDEN`; `DELETED` → `401 UNAUTHENTICATED`.
 */
export async function resolveOptionalAuthenticatedActor(
  db: SqlExecutor,
  resolver: ActorResolver,
  req: HttpRequestLike,
): Promise<AuthenticatedActor | null> {
  const rawAuth = req.headers.authorization;
  const authHeader = (Array.isArray(rawAuth) ? rawAuth[0] : rawAuth)?.trim();
  const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
  const rawTestUser = isTestEnv ? req.headers["x-test-user-id"] : undefined;
  const testUserHeader = (Array.isArray(rawTestUser) ? rawTestUser[0] : rawTestUser)?.trim();

  if (!authHeader && !testUserHeader) {
    return null;
  }

  return requireAuthenticatedActor(db, resolver, req);
}

export function requireUuidHeader(req: HttpRequestLike, headerName: string): string {
  const raw = req.headers[headerName.toLowerCase()];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (!value || !UUID_REGEX.test(value)) {
    throw new AppError("IDEMPOTENCY_KEY_REQUIRED", `Thiếu hoặc sai định dạng UUID cho header ${headerName}.`);
  }
  return value.toLowerCase();
}

export function requireUuidParam(value: string | undefined, paramLabel = "id"): string {
  const trimmed = value?.trim();
  if (!trimmed || !UUID_REGEX.test(trimmed)) {
    throw new AppError("VALIDATION_FAILED", `Tham số ${paramLabel} không đúng định dạng UUID.`);
  }
  return trimmed.toLowerCase();
}
