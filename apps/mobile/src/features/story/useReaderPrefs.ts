import {
  BUSINESS_RULES,
  haversineDistanceM,
  type LocationType,
  type OriginDeclaration,
  type StoryCategory,
  type UnlockMethod,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useState } from "react";
import {
  type AppStorage,
  createMemoryKeyValueStore,
  createStorage,
} from "../../lib/key-value-storage";

/** Ba nền trình đọc chuẩn docs/15 S2-04: Giấy Dó, Sáng, Đêm Khuya. */
export type ReaderThemeId = "giay_do" | "sang" | "dem_khuya";

export const READER_FONT_SIZES = [16, 18, 20, 22, 24] as const;
export type ReaderFontSize = (typeof READER_FONT_SIZES)[number];

export const READER_LINE_HEIGHT_MULTIPLIERS = [1.5, 1.65, 1.85] as const;
export type ReaderLineHeightMultiplier = (typeof READER_LINE_HEIGHT_MULTIPLIERS)[number];

export interface ReaderThemeSpec {
  readonly id: ReaderThemeId;
  readonly label: string;
  readonly background: string;
  readonly surface: string;
  readonly textPrimary: string;
  readonly textMuted: string;
  readonly accent: string;
  readonly secondaryField: string;
  readonly alertMystery: string;
  readonly border: string;
  readonly isDark: boolean;
}

export const READER_THEMES: Readonly<Record<ReaderThemeId, ReaderThemeSpec>> = Object.freeze({
  giay_do: {
    id: "giay_do",
    label: "Giấy Dó",
    background: "#F7F3E8",
    surface: "#FFFDF9",
    textPrimary: "#1F2328",
    textMuted: "#5B5F66",
    accent: "#9A4F12",
    secondaryField: "#2A5C55",
    alertMystery: "#991B1B",
    border: "#E2DCCB",
    isDark: false,
  },
  sang: {
    id: "sang",
    label: "Sáng",
    background: "#FFFFFF",
    surface: "#F6F7F9",
    textPrimary: "#1F2328",
    textMuted: "#5B5F66",
    accent: "#9A4F12",
    secondaryField: "#2A5C55",
    alertMystery: "#991B1B",
    border: "#E5E7EB",
    isDark: false,
  },
  dem_khuya: {
    id: "dem_khuya",
    label: "Đêm Khuya",
    background: "#121417",
    surface: "#1C2026",
    textPrimary: "#EAE6DF",
    textMuted: "#9CA3AF",
    accent: "#F59E0B",
    secondaryField: "#8CBAB2",
    alertMystery: "#EF4444",
    border: "#2C313A",
    isDark: true,
  },
});

export const READER_THEME_LIST: readonly ReaderThemeSpec[] = [
  READER_THEMES.giay_do,
  READER_THEMES.sang,
  READER_THEMES.dem_khuya,
];

export interface ReaderPrefs {
  readonly theme: ReaderThemeId;
  readonly fontSize: ReaderFontSize;
  readonly lineHeightMultiplier: ReaderLineHeightMultiplier;
}

export const READER_PREFS_STORAGE_KEY = "ngheke.reader.prefs.v1";

export const DEFAULT_READER_PREFS: ReaderPrefs = Object.freeze({
  theme: "giay_do",
  fontSize: 18,
  lineHeightMultiplier: 1.65,
});

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isReaderThemeId(value: unknown): value is ReaderThemeId {
  return value === "giay_do" || value === "sang" || value === "dem_khuya";
}

/** Kẹp cỡ chữ trình đọc vào thang 5 bậc `[16, 18, 20, 22, 24]`. */
export function clampReaderFontSize(size: number): ReaderFontSize {
  if (!Number.isFinite(size)) {
    return DEFAULT_READER_PREFS.fontSize;
  }
  const minSize = READER_FONT_SIZES[0];
  const maxSize = READER_FONT_SIZES[READER_FONT_SIZES.length - 1];
  const clamped = Math.max(minSize, Math.min(maxSize, size));

  let nearest: ReaderFontSize = READER_FONT_SIZES[0];
  let bestDistance = Math.abs(clamped - nearest);
  for (const candidate of READER_FONT_SIZES) {
    const distance = Math.abs(clamped - candidate);
    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = candidate;
    }
  }
  return nearest;
}

export function clampReaderLineHeightMultiplier(value: number): ReaderLineHeightMultiplier {
  if (!Number.isFinite(value)) {
    return DEFAULT_READER_PREFS.lineHeightMultiplier;
  }
  let nearest: ReaderLineHeightMultiplier = READER_LINE_HEIGHT_MULTIPLIERS[0];
  let bestDistance = Math.abs(value - nearest);
  for (const candidate of READER_LINE_HEIGHT_MULTIPLIERS) {
    const distance = Math.abs(value - candidate);
    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = candidate;
    }
  }
  return nearest;
}

/** Chuẩn hóa cấu hình trình đọc đọc từ bộ nhớ cục bộ; mọi giá trị sai hoặc hỏng rơi về mặc định an toàn. */
export function normalizeReaderPrefs(raw: unknown): ReaderPrefs {
  if (!isObjectRecord(raw)) {
    return DEFAULT_READER_PREFS;
  }

  const theme: ReaderThemeId = isReaderThemeId(raw.theme)
    ? raw.theme
    : DEFAULT_READER_PREFS.theme;
  const fontSize: ReaderFontSize =
    typeof raw.fontSize === "number"
      ? clampReaderFontSize(raw.fontSize)
      : DEFAULT_READER_PREFS.fontSize;
  const lineHeightMultiplier: ReaderLineHeightMultiplier =
    typeof raw.lineHeightMultiplier === "number"
      ? clampReaderLineHeightMultiplier(raw.lineHeightMultiplier)
      : DEFAULT_READER_PREFS.lineHeightMultiplier;

  return {
    theme,
    fontSize,
    lineHeightMultiplier,
  };
}

/** Đọc cài đặt trình đọc từ `AppStorage` (MMKV ở runtime, in-memory ở unit test). Không bao giờ ném lỗi khi JSON hỏng. */
export function loadReaderPrefs(store: AppStorage): ReaderPrefs {
  const raw = store.getJson<unknown>(READER_PREFS_STORAGE_KEY, null);
  return normalizeReaderPrefs(raw);
}

/** Lưu cài đặt trình đọc sau khi chuẩn hóa vào `AppStorage` dưới dạng JSON. */
export function saveReaderPrefs(store: AppStorage, prefs: ReaderPrefs): ReaderPrefs {
  const normalized = normalizeReaderPrefs(prefs);
  store.setJson(READER_PREFS_STORAGE_KEY, normalized);
  return normalized;
}

const fallbackMemoryStorage: AppStorage = createStorage(createMemoryKeyValueStore());

export interface UseReaderPrefsResult {
  readonly prefs: ReaderPrefs;
  readonly themeSpec: ReaderThemeSpec;
  readonly setTheme: (theme: ReaderThemeId) => void;
  readonly setFontSize: (size: number) => void;
  readonly increaseFontSize: () => void;
  readonly decreaseFontSize: () => void;
  readonly setLineHeightMultiplier: (multiplier: ReaderLineHeightMultiplier) => void;
  readonly resetPrefs: () => void;
}

/**
 * Hook đọc & lưu cài đặt trình đọc 3 nền + 5 cỡ chữ + giãn dòng.
 * Ở màn hình React Native, truyền `storage` từ `apps/mobile/src/lib/storage.ts` để lưu bền vững bằng MMKV.
 */
export function useReaderPrefs(store: AppStorage = fallbackMemoryStorage): UseReaderPrefsResult {
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs(store));

  useEffect(() => {
    setPrefs(loadReaderPrefs(store));
  }, [store]);

  const updatePrefs = useCallback(
    (updater: (prev: ReaderPrefs) => ReaderPrefs) => {
      setPrefs((prev) => saveReaderPrefs(store, updater(prev)));
    },
    [store],
  );

  const setTheme = useCallback(
    (theme: ReaderThemeId) => {
      updatePrefs((prev) => ({ ...prev, theme }));
    },
    [updatePrefs],
  );

  const setFontSize = useCallback(
    (size: number) => {
      updatePrefs((prev) => ({ ...prev, fontSize: clampReaderFontSize(size) }));
    },
    [updatePrefs],
  );

  const increaseFontSize = useCallback(() => {
    updatePrefs((prev) => {
      const idx = READER_FONT_SIZES.indexOf(prev.fontSize);
      const nextSize = READER_FONT_SIZES[Math.min(READER_FONT_SIZES.length - 1, idx + 1)] ?? prev.fontSize;
      return { ...prev, fontSize: nextSize };
    });
  }, [updatePrefs]);

  const decreaseFontSize = useCallback(() => {
    updatePrefs((prev) => {
      const idx = READER_FONT_SIZES.indexOf(prev.fontSize);
      const nextSize = READER_FONT_SIZES[Math.max(0, idx - 1)] ?? prev.fontSize;
      return { ...prev, fontSize: nextSize };
    });
  }, [updatePrefs]);

  const setLineHeightMultiplier = useCallback(
    (lineHeightMultiplier: ReaderLineHeightMultiplier) => {
      updatePrefs((prev) => ({
        ...prev,
        lineHeightMultiplier: clampReaderLineHeightMultiplier(lineHeightMultiplier),
      }));
    },
    [updatePrefs],
  );

  const resetPrefs = useCallback(() => {
    updatePrefs(() => DEFAULT_READER_PREFS);
  }, [updatePrefs]);

  return {
    prefs,
    themeSpec: READER_THEMES[prefs.theme],
    setTheme,
    setFontSize,
    increaseFontSize,
    decreaseFontSize,
    setLineHeightMultiplier,
    resetPrefs,
  };
}

// ============================================================================
// Hợp đồng dữ liệu & logic thuần cho màn hình đọc thử / trình đọc (S2-04)
// Khớp chính xác `packages/shared/src/schemas/story-read.ts`
// ============================================================================

export type ReactionType = "CAPTIVATING" | "NOSTALGIC" | "CHILLING";
export type UnlockState = "LOCKED" | "UNLOCKED" | "OWN";

export interface AuthorCard {
  readonly id: string;
  readonly username: string;
  readonly display_name: string;
  readonly avatar_url: string | null;
  readonly is_system_account: boolean;
  readonly is_founding_creator: boolean;
  readonly is_deleted: boolean;
}

export interface StoryPreview {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly origin_declaration: OriginDeclaration;
  readonly location_type: LocationType;
  readonly lat: number;
  readonly lng: number;
  readonly unlock_radius_m: number;
  readonly province_code: string;
  readonly province_name: string;
  readonly ward_display_name: string;
  readonly place_label: string;
  readonly hook_preview: string;
  readonly word_count: number;
  readonly reading_time_sec: number;
  readonly cover_image_url: string | null;
  readonly author: AuthorCard;
  readonly reaction_count: number;
  readonly comment_count: number;
  readonly published_at: string | null;
  readonly viewer: {
    readonly unlock_state: UnlockState;
    readonly unlock_method: UnlockMethod | null;
    readonly stamp_label: string | null;
    readonly my_reaction: ReactionType | null;
    readonly bookmarked: boolean;
    readonly following_author?: boolean;
  };
  readonly unlock_options: {
    readonly dom_lua_price: number | null;
  };
}

export interface StoryFull {
  readonly id: string;
  readonly body: string;
  readonly source_note: string | null;
}

export interface UserCoordinates {
  readonly lat: number;
  readonly lng: number;
}

export const ANONYMOUS_AUTHOR_NAME = "Người kể ẩn danh";

/**
 * Chỉ gọi `GET /stories/:id/full` khi truyện đã mở khóa hoặc là truyện của chính tác giả.
 * KHÔNG BAO GIỜ nạp sẵn `/full` khi `unlock_state === "LOCKED"` (docs/15 S2-04).
 */
export function shouldFetchFullStory(unlockState: UnlockState): boolean {
  return unlockState === "UNLOCKED" || unlockState === "OWN";
}

/**
 * Quyết định văn bản hiển thị trong trình đọc:
 * - Khi chưa mở khóa: chỉ hiển thị `hookPreview` (20%).
 * - Khi đã mở khóa và đã tải `fullBody`: THAY NGUYÊN BẰNG `fullBody`.
 */
export function resolveDisplayedStoryBody(params: {
  readonly hookPreview: string;
  readonly fullBody: string | null;
  readonly unlockState: UnlockState;
}): { readonly text: string; readonly isFullBody: boolean } {
  if (
    shouldFetchFullStory(params.unlockState) &&
    params.fullBody !== null &&
    params.fullBody.trim().length > 0
  ) {
    return { text: params.fullBody, isFullBody: true };
  }
  return { text: params.hookPreview, isFullBody: false };
}

/** Tên hiển thị tác giả: tài khoản đã xóa ẩn danh luôn hiện "Người kể ẩn danh". */
export function getAuthorDisplayName(author: Pick<AuthorCard, "display_name" | "is_deleted">): string {
  if (author.is_deleted) {
    return ANONYMOUS_AUTHOR_NAME;
  }
  const trimmed = author.display_name.trim();
  return trimmed.length > 0 ? trimmed : ANONYMOUS_AUTHOR_NAME;
}

/** Không cho phép mở hồ sơ khi tác giả đã xóa tài khoản theo lựa chọn ẩn danh. */
export function canOpenAuthorProfile(author: Pick<AuthorCard, "is_deleted">): boolean {
  return !author.is_deleted;
}

/** Nhãn khai báo nguồn gốc chuẩn docs/15 S2-04 (tương thích unit test). */
export function getOriginBadgeLabel(origin: OriginDeclaration): string {
  switch (origin) {
    case "REAL_HISTORICAL":
      return "📜 Tư liệu";
    case "ORAL_FOLKLORE":
      return "🗣️ Lời đồn";
    case "INSPIRED_FICTION":
      return "✍️ Sáng tác";
  }
}

/** Nhãn nguồn gốc thuần chữ (không emoji) cho giao diện Editorial Monograph. */
export function getOriginEditorialLabel(origin: OriginDeclaration): string {
  switch (origin) {
    case "REAL_HISTORICAL":
      return "Tư liệu";
    case "ORAL_FOLKLORE":
      return "Lời đồn truyền miệng";
    case "INSPIRED_FICTION":
      return "Sáng tác";
  }
}

/** Nhãn danh mục chuẩn docs/15 S2-05. */
export function getCategoryBadgeLabel(category: StoryCategory): string {
  switch (category) {
    case "CULTURE_HISTORY":
      return "🏮 Văn hóa - Lịch sử";
    case "STREET_LIFE":
      return "🗣️ Chuyện phố phường";
    case "LEGEND_MYSTERY":
      return "🕯️ Truyền thuyết - Bí ẩn";
  }
}

/** Nhãn danh mục thuần chữ (không emoji) cho giao diện Editorial Monograph. */
export function getCategoryEditorialLabel(category: StoryCategory): string {
  switch (category) {
    case "CULTURE_HISTORY":
      return "Văn hóa · Lịch sử";
    case "STREET_LIFE":
      return "Chuyện phố phường";
    case "LEGEND_MYSTERY":
      return "Truyền thuyết · Bí ẩn";
  }
}

/** Định dạng thời gian đọc ước tính từ `reading_time_sec` (hoặc `word_count` theo `BUSINESS_RULES.READING_SPEED_WPM`). */
export function formatReadingTime(readingTimeSec: number, wordCount?: number): string {
  const safeSec =
    Number.isFinite(readingTimeSec) && readingTimeSec > 0
      ? readingTimeSec
      : Math.ceil(((wordCount ?? 0) / BUSINESS_RULES.READING_SPEED_WPM) * 60);
  const minutes = Math.max(1, Math.round(safeSec / 60));
  return `${minutes} phút đọc`;
}

export interface DistanceSummary {
  readonly distanceM: number;
  readonly isWithinUnlockRadius: boolean;
  readonly label: string;
}

/**
 * Tính khoảng cách từ vị trí thiết bị tới tọa độ hiển thị công khai của truyện thuần trên máy
 * bằng `haversineDistanceM` từ `@nghe-ke/shared`.
 */
export function computeDistanceToStory(
  userLocation: UserCoordinates | null | undefined,
  storyDisplayLocation: { readonly lat: number; readonly lng: number },
  unlockRadiusM: number,
): DistanceSummary | null {
  if (
    userLocation === null ||
    userLocation === undefined ||
    !Number.isFinite(userLocation.lat) ||
    !Number.isFinite(userLocation.lng)
  ) {
    return null;
  }

  const distanceM = haversineDistanceM(
    userLocation.lat,
    userLocation.lng,
    storyDisplayLocation.lat,
    storyDisplayLocation.lng,
  );
  const isWithinUnlockRadius = distanceM <= unlockRadiusM;

  if (distanceM < 1000) {
    const roundedM = Math.max(1, Math.round(distanceM));
    return {
      distanceM,
      isWithinUnlockRadius,
      label: isWithinUnlockRadius
        ? `Cách bạn ${roundedM} m · Đủ điều kiện mở miễn phí`
        : `Cách bạn ${roundedM} m`,
    };
  }

  const distanceKm = distanceM / 1000;
  const formattedKm =
    distanceKm >= 10
      ? String(Math.round(distanceKm))
      : distanceKm.toFixed(1).replace(".", ",");

  return {
    distanceM,
    isWithinUnlockRadius,
    label: `Cách bạn ${formattedKm} km`,
  };
}

/** Tạo liên kết chỉ đường mở ứng dụng bản đồ ngoài từ tọa độ HIỂN THỊ công khai. */
export function buildExternalMapsUrl(
  displayLat: number,
  displayLng: number,
  label: string,
  platform: "ios" | "android" | "web" = "web",
): string {
  const latStr = Number(displayLat.toFixed(6));
  const lngStr = Number(displayLng.toFixed(6));
  const encodedLabel = encodeURIComponent(label.trim().length > 0 ? label.trim() : "Vùng kể chuyện Nghe Kể");

  if (platform === "ios") {
    return `https://maps.apple.com/?ll=${latStr},${lngStr}&q=${encodedLabel}`;
  }
  if (platform === "android") {
    return `geo:${latStr},${lngStr}?q=${latStr},${lngStr}(${encodedLabel})`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${latStr},${lngStr}`;
}

export interface Phase1AUnlockOption {
  readonly id: "gps_free" | "dom_lua";
  readonly title: string;
  readonly description: string;
  readonly ctaLabel: string;
}

/**
 * Danh sách ĐÚNG 2 lựa chọn mở khóa ở Phase 1A (AGENTS.md Quy tắc 6, docs/15 S2-04):
 * (1) Đến tận nơi miễn phí (kèm nút Chỉ đường), và (2) Dùng 20 Đốm Lửa.
 */
export function getPhase1AUnlockOptions(params: {
  readonly domLuaPrice?: number | null;
  readonly unlockRadiusM: number;
  readonly isWithinUnlockRadius?: boolean;
}): readonly [Phase1AUnlockOption, Phase1AUnlockOption] {
  const price = params.domLuaPrice ?? BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA;
  const inRange = params.isWithinUnlockRadius === true;

  return [
    {
      id: "gps_free",
      title: "Đến tận nơi · Miễn phí",
      description: inRange
        ? "Bạn đang đứng trong vùng mở khóa thực địa. Mở miễn phí và nhận dấu mộc Thực địa chứng kiến."
        : `Đến trong bán kính ${params.unlockRadiusM} m quanh vùng kể chuyện để mở miễn phí và nhận dấu mộc thực địa.`,
      ctaLabel: inRange ? "Mở khóa Thực địa (Miễn phí)" : "Kiểm tra vị trí (Miễn phí)",
    },
    {
      id: "dom_lua",
      title: `Mở khóa từ xa · ${price} Đốm Lửa`,
      description:
        "Đọc trọn vẹn câu chuyện ngay tại nhà bằng Đốm Lửa tích lũy từ điểm danh và nhiệm vụ hằng ngày.",
      ctaLabel: `Dùng ${price} Đốm Lửa`,
    },
  ];
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isStoryCategory(value: unknown): value is StoryCategory {
  return value === "CULTURE_HISTORY" || value === "STREET_LIFE" || value === "LEGEND_MYSTERY";
}

function isOriginDeclaration(value: unknown): value is OriginDeclaration {
  return (
    value === "REAL_HISTORICAL" ||
    value === "ORAL_FOLKLORE" ||
    value === "INSPIRED_FICTION"
  );
}

function isLocationType(value: unknown): value is LocationType {
  return value === "PUBLIC_LANDMARK" || value === "FUZZY_ZONE";
}

function isUnlockState(value: unknown): value is UnlockState {
  return value === "LOCKED" || value === "UNLOCKED" || value === "OWN";
}

function isReactionType(value: unknown): value is ReactionType {
  return value === "CAPTIVATING" || value === "NOSTALGIC" || value === "CHILLING";
}

/** Kiểm tra và trích xuất `StoryPreview` từ phản hồi `GET /stories/:idOrSlug/preview`. */
export function parseStoryPreview(data: unknown): StoryPreview {
  if (!isObjectRecord(data)) {
    throw new TypeError("Invalid StoryPreview payload");
  }
  const author = data.author;
  const viewer = data.viewer;
  const unlockOptions = data.unlock_options;

  if (!isObjectRecord(author) || !isObjectRecord(viewer) || !isObjectRecord(unlockOptions)) {
    throw new TypeError("Invalid StoryPreview nested objects");
  }

  if (
    typeof data.id !== "string" ||
    typeof data.slug !== "string" ||
    typeof data.title !== "string" ||
    !isStoryCategory(data.category) ||
    !isOriginDeclaration(data.origin_declaration) ||
    !isLocationType(data.location_type) ||
    typeof data.lat !== "number" ||
    typeof data.lng !== "number" ||
    typeof data.unlock_radius_m !== "number" ||
    typeof data.province_code !== "string" ||
    typeof data.province_name !== "string" ||
    typeof data.ward_display_name !== "string" ||
    typeof data.place_label !== "string" ||
    typeof data.hook_preview !== "string" ||
    typeof data.word_count !== "number" ||
    typeof data.reading_time_sec !== "number" ||
    !isNullableString(data.cover_image_url) ||
    typeof data.reaction_count !== "number" ||
    typeof data.comment_count !== "number" ||
    !isNullableString(data.published_at) ||
    typeof author.id !== "string" ||
    typeof author.username !== "string" ||
    typeof author.display_name !== "string" ||
    !isNullableString(author.avatar_url) ||
    typeof author.is_system_account !== "boolean" ||
    typeof author.is_founding_creator !== "boolean" ||
    typeof author.is_deleted !== "boolean" ||
    !isUnlockState(viewer.unlock_state) ||
    !(viewer.unlock_method === null || typeof viewer.unlock_method === "string") ||
    !isNullableString(viewer.stamp_label) ||
    !(viewer.my_reaction === null || isReactionType(viewer.my_reaction)) ||
    typeof viewer.bookmarked !== "boolean" ||
    !(unlockOptions.dom_lua_price === null || typeof unlockOptions.dom_lua_price === "number")
  ) {
    throw new TypeError("Invalid StoryPreview payload shape");
  }

  return {
    id: data.id,
    slug: data.slug,
    title: data.title,
    category: data.category,
    origin_declaration: data.origin_declaration,
    location_type: data.location_type,
    lat: data.lat,
    lng: data.lng,
    unlock_radius_m: data.unlock_radius_m,
    province_code: data.province_code,
    province_name: data.province_name,
    ward_display_name: data.ward_display_name,
    place_label: data.place_label,
    hook_preview: data.hook_preview,
    word_count: data.word_count,
    reading_time_sec: data.reading_time_sec,
    cover_image_url: data.cover_image_url,
    author: {
      id: author.id,
      username: author.username,
      display_name: author.display_name,
      avatar_url: author.avatar_url,
      is_system_account: author.is_system_account,
      is_founding_creator: author.is_founding_creator,
      is_deleted: author.is_deleted,
    },
    reaction_count: data.reaction_count,
    comment_count: data.comment_count,
    published_at: data.published_at,
    viewer: {
      unlock_state: viewer.unlock_state,
      unlock_method: viewer.unlock_method as UnlockMethod | null,
      stamp_label: viewer.stamp_label,
      my_reaction: viewer.my_reaction,
      bookmarked: viewer.bookmarked,
      following_author:
        typeof viewer.following_author === "boolean" ? viewer.following_author : undefined,
    },
    unlock_options: {
      dom_lua_price: unlockOptions.dom_lua_price,
    },
  };
}

/** Kiểm tra và trích xuất `StoryFull` từ phản hồi `GET /stories/:id/full`. */
export function parseStoryFull(data: unknown): StoryFull {
  if (
    !isObjectRecord(data) ||
    typeof data.id !== "string" ||
    typeof data.body !== "string" ||
    !isNullableString(data.source_note)
  ) {
    throw new TypeError("Invalid StoryFull payload shape");
  }
  return {
    id: data.id,
    body: data.body,
    source_note: data.source_note,
  };
}
