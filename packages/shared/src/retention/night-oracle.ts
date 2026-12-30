import type { OracleSlipCard, RetentionStoryInput } from "./types.js";

export type { OracleSlipCard } from "./types.js";

export const ORACLE_SLIP_LABELS = ["Quẻ I", "Quẻ II", "Quẻ III"] as const;
export const ORACLE_SLIP_NUMERALS = ["I", "II", "III"] as const;

const PUBLIC_STORY_PREVIEW_ALLOWLIST = [
  "id",
  "slug",
  "title",
  "category",
  "origin_declaration",
  "location_type",
  "lat",
  "lng",
  "unlock_radius_m",
  "province_code",
  "province_name",
  "ward_display_name",
  "ward_or_commune_name",
  "ward_code",
  "place_label",
  "hook_preview_content",
  "hook_preview",
  "preview_excerpt",
  "word_count",
  "reading_time_sec",
  "reading_minutes",
  "cover_image_url",
  "author_display_name",
  "reaction_count",
  "like_count",
  "bookmark_count",
  "comment_count",
  "trending_score",
  "published_at",
  "created_at",
  "distance_km",
  "unlock_state",
] as const;

const PUBLIC_AUTHOR_ALLOWLIST = [
  "id",
  "username",
  "display_name",
  "avatar_url",
  "is_system_account",
  "is_founding_creator",
  "is_deleted",
] as const;

const PUBLIC_VIEWER_ALLOWLIST = [
  "unlock_state",
  "unlock_method",
  "stamp_label",
  "my_reaction",
  "bookmarked",
  "following_author",
] as const;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed + 137);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j] as T;
    arr[j] = tmp as T;
  }
  return arr;
}

function isStoryUnlocked(
  story: RetentionStoryInput,
  unlockedIds?: ReadonlySet<string>,
): boolean {
  if (unlockedIds?.has(story.id)) return true;
  if (story.unlock_state && story.unlock_state !== "LOCKED") return true;
  if (story.viewer && story.viewer.unlock_state !== "LOCKED") return true;
  return false;
}

function pickAllowlistedFields(
  source: Record<string, unknown>,
  allowlist: readonly string[],
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const key of allowlist) {
    if (key in source && source[key] !== undefined) {
      clean[key] = source[key];
    }
  }
  return clean;
}

function sanitizeStoryPreview<T extends RetentionStoryInput>(story: T): T {
  const record = story as unknown as Record<string, unknown>;
  const clean = pickAllowlistedFields(record, PUBLIC_STORY_PREVIEW_ALLOWLIST);

  if (record.author && typeof record.author === "object" && !Array.isArray(record.author)) {
    clean.author = pickAllowlistedFields(
      record.author as Record<string, unknown>,
      PUBLIC_AUTHOR_ALLOWLIST,
    );
  }
  if (record.viewer && typeof record.viewer === "object" && !Array.isArray(record.viewer)) {
    clean.viewer = pickAllowlistedFields(
      record.viewer as Record<string, unknown>,
      PUBLIC_VIEWER_ALLOWLIST,
    );
  }

  return clean as unknown as T;
}

/**
 * Rút 3 quẻ đêm (`Quẻ I`, `Quẻ II`, `Quẻ III`) có tính tất định theo `seed`:
 * - Ưu tiên 3 tỉnh/thành khác nhau khi dữ liệu đủ đa dạng.
 * - Ưu tiên truyện chưa mở khóa (chưa đọc) trước truyện đã mở.
 * - Tôn trọng `excludeIds` khi còn lựa chọn khác, không bao giờ làm lộ toàn văn truyện.
 */
export function pickOracleStories<T extends RetentionStoryInput>(
  stories: readonly T[],
  seed = 0,
  excludeIds?: ReadonlySet<string>,
  unlockedIds?: ReadonlySet<string>,
): readonly T[] {
  const uniqueMap = new Map<string, T>();
  for (const story of stories) {
    if (!uniqueMap.has(story.id)) {
      uniqueMap.set(story.id, sanitizeStoryPreview(story));
    }
  }
  const uniqueStories = Array.from(uniqueMap.values()).sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  if (uniqueStories.length === 0) return [];

  const normalizedSeed = Number.isFinite(seed) ? Math.trunc(seed) : 0;
  const locked = deterministicShuffle(
    uniqueStories.filter((s) => !isStoryUnlocked(s, unlockedIds)),
    normalizedSeed * 31 + 7,
  );
  const unlocked = deterministicShuffle(
    uniqueStories.filter((s) => isStoryUnlocked(s, unlockedIds)),
    normalizedSeed * 53 + 19,
  );

  const chosen: T[] = [];
  const usedIds = new Set<string>();
  const usedProvinces = new Set<string>();

  const takeFrom = (
    pool: readonly T[],
    requireDistinctProvince: boolean,
    respectExclude: boolean,
  ) => {
    for (const story of pool) {
      if (chosen.length >= 3) return;
      if (usedIds.has(story.id)) continue;
      if (respectExclude && excludeIds?.has(story.id)) continue;
      if (requireDistinctProvince && usedProvinces.has(story.province_code)) continue;
      chosen.push(story);
      usedIds.add(story.id);
      usedProvinces.add(story.province_code);
    }
  };

  // Vòng 1: 3 tỉnh khác nhau, tránh danh sách loại trừ, ưu tiên truyện chưa mở
  takeFrom(locked, true, true);
  takeFrom(unlocked, true, true);
  // Vòng 2: 3 tỉnh khác nhau, cho phép dùng lại nếu kho quá ít truyện
  takeFrom(locked, true, false);
  takeFrom(unlocked, true, false);
  // Vòng 3: Bổ sung đủ 3 quẻ nếu tổng số tỉnh hiện có < 3
  takeFrom(locked, false, true);
  takeFrom(unlocked, false, true);
  takeFrom(locked, false, false);
  takeFrom(unlocked, false, false);

  return chosen;
}

export function pickOracleCards<T extends RetentionStoryInput>(
  stories: readonly T[],
  seed = 0,
  excludeIds?: ReadonlySet<string>,
  unlockedIds?: ReadonlySet<string>,
): readonly OracleSlipCard<T>[] {
  const picked = pickOracleStories(stories, seed, excludeIds, unlockedIds);
  return picked.map((story, idx) => ({
    slipLabel: ORACLE_SLIP_LABELS[idx] ?? "Quẻ III",
    slipNumeral: ORACLE_SLIP_NUMERALS[idx] ?? "III",
    story,
  }));
}
