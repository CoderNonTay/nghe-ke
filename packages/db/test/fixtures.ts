import { randomUUID } from "node:crypto";
import { BUSINESS_RULES as R } from "@nghe-ke/shared";
import { type SqlExecutor, applyWalletDelta } from "../src/index.js";

/**
 * Bộ dựng dữ liệu test dùng chung (docs/15 S0-02). Nằm trong `test/` vì có ghi vào
 * `story_bodies` và `story_locations_private` (Quy tắc 2), nên không được nằm trong code xuất ra của package.
 */

const shortId = () => randomUUID().replace(/-/g, "").slice(0, 12);

export interface MakeUserOptions {
  username?: string;
  displayName?: string;
  /** Đã xác minh số điện thoại (`phone_verified_at`). */
  verified?: boolean;
  /** Tài khoản ban biên tập (`is_system_account`). */
  system?: boolean;
  /** Số dư Đốm Lửa ban đầu, nạp qua `wallet_apply` (vẫn bị trần của hàm chặn). */
  domLua?: number;
}

/** Tạo người dùng kèm ví, trả về `id`. */
export async function makeUser(db: SqlExecutor, options: MakeUserOptions = {}): Promise<string> {
  const username = options.username ?? `user_${shortId()}`;
  const id = (
    await db.query<{ id: string }>(
      // username là citext, display_name là varchar: mỗi cột một tham số riêng (docs/10 mục 5)
      `INSERT INTO users (username, display_name, referral_code, phone_verified_at, is_system_account)
       VALUES ($1, $2, $3, CASE WHEN $4::boolean THEN now() END, $5::boolean)
       RETURNING id`,
      [username, options.displayName ?? username, shortId().toUpperCase(), options.verified ?? false, options.system ?? false],
    )
  ).rows[0]!.id;

  await db.query(`INSERT INTO wallets (user_id) VALUES ($1::uuid)`, [id]);
  if (options.domLua) {
    await applyWalletDelta(db, {
      userId: id,
      currency: "DOM_LUA",
      delta: options.domLua,
      txType: "QUEST_REWARD",
      idempotencyKey: `fixture:${id}`,
    });
  }
  return id;
}

export type StoryStatus =
  | "DRAFT"
  | "PENDING_MODERATION"
  | "NEEDS_REVISION"
  | "PUBLISHED"
  | "REJECTED"
  | "HIDDEN_PENDING_REVIEW"
  | "REMOVED";

export interface MakeStoryOptions {
  author: string;
  lat: number;
  lng: number;
  /** Mặc định `PUBLISHED`. */
  status?: StoryStatus;
  locationType?: "PUBLIC_LANDMARK" | "FUZZY_ZONE";
  words?: number;
  /** Toàn văn lưu ở `story_bodies`. */
  body?: string;
}

/**
 * Tạo truyện kèm toàn văn (`story_bodies`) và tọa độ gốc (`story_locations_private`), trả về `id`.
 * Tọa độ hiển thị lấy đúng `lat`/`lng`: fixture không làm mờ, test nào cần vùng mờ thật thì tự tính.
 * H3 là giá trị giả: chưa test nào truy vấn theo ô H3.
 */
export async function makeStory(db: SqlExecutor, options: MakeStoryOptions): Promise<string> {
  const locationType = options.locationType ?? "PUBLIC_LANDMARK";
  const status = options.status ?? "PUBLISHED";
  const words = options.words ?? 400;
  const radius = locationType === "FUZZY_ZONE" ? R.FUZZY_RADIUS_DEFAULT_M : R.PUBLIC_LANDMARK_RADIUS_WARD_M;
  const readingTimeSec = Math.ceil((words / R.READING_SPEED_WPM) * 60);
  const slug = `story-${shortId()}`;

  const id = (
    await db.query<{ id: string }>(
      `INSERT INTO stories (
         author_id, slug, title, category, origin_declaration, location_type,
         display_geog, unlock_radius_m, h3_res7, h3_res9, province_code,
         ward_display_name, place_label, hook_preview_content, word_count,
         reading_time_sec, price_dom_lua, status, published_at
       ) VALUES (
         $1::uuid, $2, $2, 'STREET_LIFE', 'ORAL_FOLKLORE', $3,
         ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, 'fixture-r7', 'fixture-r9', '01',
         'Phường Hoàn Kiếm', 'Khu vực Hồ Gươm', 'Đoạn đọc thử.', $7,
         $8, $9, $10::varchar, CASE WHEN $10::varchar = 'PUBLISHED' THEN now() END
       ) RETURNING id`,
      [options.author, slug, locationType, options.lng, options.lat, radius, words, readingTimeSec, R.UNLOCK_PRICE_DOM_LUA, status],
    )
  ).rows[0]!.id;

  await db.query(`INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`, [
    id,
    options.body ?? "Toàn văn truyện test.",
  ]);
  await db.query(
    `INSERT INTO story_locations_private (story_id, raw_submitted_geog)
     VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography)`,
    [id, options.lng, options.lat],
  );
  return id;
}
