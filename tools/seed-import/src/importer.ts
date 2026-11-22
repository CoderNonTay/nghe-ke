import { latLngToCell } from "h3-js";
import {
  BUSINESS_RULES,
  CreateStoryInputSchema,
  type CreateStoryInput,
  computeDisplayLocation,
  countWords,
  cutStoryPreview,
} from "@nghe-ke/shared";
import type { SqlExecutor } from "@nghe-ke/db";

export function slugifyVietnamese(title: string, suffix?: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
  return suffix ? `${base}-${suffix}` : base;
}

export async function ensureEditorialAccount(db: SqlExecutor): Promise<string> {
  const existing = await db.query<{ id: string }>(
    `SELECT id FROM users WHERE username = 'ban_bien_tap' LIMIT 1`,
  );
  if (existing.rows[0]) {
    return existing.rows[0].id;
  }

  const inserted = await db.query<{ id: string }>(
    `INSERT INTO users (username, display_name, role, is_creator, is_system_account, trust_level, referral_code)
     VALUES ('ban_bien_tap', 'Ban Biên Tập Nghe Kể', 'ADMIN', true, true, 2, 'NGHEKE0001')
     RETURNING id`,
  );
  const userId = inserted.rows[0]!.id;
  await db.query(`INSERT INTO wallets (user_id, dom_lua_balance) VALUES ($1::uuid, 0) ON CONFLICT DO NOTHING`, [
    userId,
  ]);
  return userId;
}

/**
 * Nạp lô truyện mồi đã biên tập vào CSDL (S1-05):
 * - Kiểm tra độ dài 250–2.500 từ, mã 34 tỉnh/thành, bắt buộc nguồn với REAL_HISTORICAL.
 * - Tự cắt 20% đọc thử [80, 300] từ đúng cuối câu.
 * - Tính tọa độ vùng mờ (nếu FUZZY_ZONE) và mã ô lưới H3 cấp 7/9 từ tâm hiển thị.
 */
export async function importSeedStories(
  db: SqlExecutor,
  rawItems: CreateStoryInput[],
): Promise<{ importedCount: number; slugs: string[] }> {
  const editorialAuthorId = await ensureEditorialAccount(db);
  const slugs: string[] = [];

  for (let idx = 0; idx < rawItems.length; idx++) {
    const parsed = CreateStoryInputSchema.parse(rawItems[idx]);
    const normalizedBody = parsed.bodyContent.normalize("NFC");
    const words = countWords(normalizedBody);
    if (words < BUSINESS_RULES.STORY_MIN_WORDS || words > BUSINESS_RULES.STORY_MAX_WORDS) {
      throw new Error(
        `Truyện "${parsed.title}" có ${words} từ — ngoài ngưỡng [${BUSINESS_RULES.STORY_MIN_WORDS}, ${BUSINESS_RULES.STORY_MAX_WORDS}] từ.`,
      );
    }

    const preview = cutStoryPreview(normalizedBody);
    const pin = computeDisplayLocation({
      rawLat: parsed.lat,
      rawLng: parsed.lng,
      locationType: parsed.locationType,
      isWardUrban: parsed.isWardUrban,
    });

    const h3Res7 = latLngToCell(pin.displayLat, pin.displayLng, 7);
    const h3Res9 = latLngToCell(pin.displayLat, pin.displayLng, 9);
    const slug = slugifyVietnamese(parsed.title, String(idx + 1).padStart(3, "0"));

    await db.transaction(async (tx) => {
      const storyRes = await tx.query<{ id: string }>(
        `INSERT INTO stories (
           author_id, slug, title, category, origin_declaration, source_note,
           location_type, display_geog, unlock_radius_m, h3_res7, h3_res9,
           province_code, ward_code, ward_display_name, place_label, hook_preview_content,
           word_count, reading_time_sec, price_dom_lua, price_xu_vang,
           status, published_at
         ) VALUES (
           $1::uuid, $2, $3, $4, $5, $6,
           $7, ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography, $10, $11, $12,
           $13, $14, $15, $16, $17,
           $18, $19, $20, $21,
           'PUBLISHED', now()
         )
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [
          editorialAuthorId,
          slug,
          parsed.title,
          parsed.category,
          parsed.originDeclaration,
          parsed.sourceNote ?? null,
          parsed.locationType,
          pin.displayLng,
          pin.displayLat,
          pin.unlockRadiusM,
          h3Res7,
          h3Res9,
          parsed.provinceCode,
          parsed.wardCode ?? null,
          parsed.wardDisplayName,
          parsed.placeLabel,
          preview.previewText,
          preview.totalWordCount,
          preview.estimatedReadingSeconds,
          BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
          BUSINESS_RULES.UNLOCK_PRICE_XU_STANDARD,
        ],
      );

      const storyId = storyRes.rows[0]?.id;
      if (storyId) {
        await tx.query(
          `INSERT INTO story_bodies (story_id, full_body_content) VALUES ($1::uuid, $2)`,
          [storyId, normalizedBody],
        );
        await tx.query(
          `INSERT INTO story_locations_private (story_id, raw_submitted_geog)
           VALUES ($1::uuid, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography)`,
          [storyId, parsed.lng, parsed.lat],
        );
        slugs.push(slug);
      }
    });
  }

  await db.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters`);
  return { importedCount: slugs.length, slugs };
}
