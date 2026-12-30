import { BUSINESS_RULES } from "../business-rules.js";
import { haversineDistanceM } from "../fuzzy-pinning.js";
import { VALID_PROVINCE_CODES, VIETNAM_PROVINCES } from "../provinces.js";
import type {
  CompassDirectionVi,
  FogLightingState,
  FogLightPool,
  LanternTrail,
  NextStoryClue,
  RetentionPassportEntry,
  RetentionStoryInput,
  VietnamCanhInfo,
} from "./types.js";

export type {
  CompassDirectionVi,
  FogLightingState,
  FogLightPool,
  NextStoryClue,
  RetentionPassportEntry,
  VietnamCanhInfo,
} from "./types.js";

const COMPASS_DIRECTIONS_VI: readonly CompassDirectionVi[] = [
  "Bắc",
  "Đông Bắc",
  "Đông",
  "Đông Nam",
  "Nam",
  "Tây Nam",
  "Tây",
  "Tây Bắc",
] as const;

const VIETNAM_UTC_OFFSET_HOURS = 7;

const CANH_SLOTS = {
  canhMot: {
    canhLabel: "Canh Một",
    periodLabel: "Chập tối · 19g–21g",
    moodPrompt: "Phố vừa lên đèn, những ngõ cũ bắt đầu cất lời",
    isNightHour: true,
    atmosphericTint: "rgba(201, 155, 86, 0.08)",
  },
  canhHai: {
    canhLabel: "Canh Hai",
    periodLabel: "Đêm xuống · 21g–23g",
    moodPrompt: "Hương đêm lắng lại quanh mái ngói và mặt hồ",
    isNightHour: true,
    atmosphericTint: "rgba(168, 148, 118, 0.08)",
  },
  canhBa: {
    canhLabel: "Canh Ba",
    periodLabel: "Nửa đêm · 23g–01g",
    moodPrompt: "Giờ khuya sâu nhất, đèn dầu nhỏ giữ ấm từng truyền thuyết",
    isNightHour: true,
    atmosphericTint: "rgba(122, 146, 174, 0.09)",
  },
  canhTu: {
    canhLabel: "Canh Tư",
    periodLabel: "Đêm tàn · 01g–03g",
    moodPrompt: "Sương giăng qua nhịp cầu, chỉ còn tiếng nước và ký ức",
    isNightHour: true,
    atmosphericTint: "rgba(108, 138, 166, 0.09)",
  },
  canhNam: {
    canhLabel: "Canh Năm",
    periodLabel: "Gần sáng · 03g–05g",
    moodPrompt: "Tiếng gà đầu canh vọng từ cuối ngõ trước giờ hửng đông",
    isNightHour: true,
    atmosphericTint: "rgba(136, 152, 170, 0.07)",
  },
  rangDong: {
    canhLabel: "Rạng Đông",
    periodLabel: "Bình minh · 05g–07g",
    moodPrompt: "Sương sớm tan dần trên mái phố và mặt sông",
    isNightHour: false,
    atmosphericTint: "rgba(218, 178, 122, 0.07)",
  },
  somMai: {
    canhLabel: "Sớm Mai",
    periodLabel: "Buổi sáng · 07g–11g",
    moodPrompt: "Nắng sớm rải nhẹ qua những hàng cây và bia đá cũ",
    isNightHour: false,
    atmosphericTint: "rgba(205, 176, 128, 0.05)",
  },
  chinhNgo: {
    canhLabel: "Chính Ngọ",
    periodLabel: "Giữa trưa · 11g–14g",
    moodPrompt: "Nắng đứng bóng, ngõ nhỏ lặng im giữ chuyện trăm năm",
    isNightHour: false,
    atmosphericTint: "rgba(212, 174, 114, 0.05)",
  },
  xeChieu: {
    canhLabel: "Xế Chiều",
    periodLabel: "Buổi chiều · 14g–17g",
    moodPrompt: "Nắng nghiêng tường vôi vàng, gợi nhắc bao chuyện đời thường",
    isNightHour: false,
    atmosphericTint: "rgba(198, 150, 96, 0.06)",
  },
  hoangHon: {
    canhLabel: "Hoàng Hôn",
    periodLabel: "Chiều muộn · 17g–19g",
    moodPrompt: "Ráng chiều phủ mặt nước, sắp tới giờ thắp đèn phố cổ",
    isNightHour: false,
    atmosphericTint: "rgba(206, 134, 82, 0.08)",
  },
} as const satisfies Record<string, VietnamCanhInfo>;

function orderProvincesCanonically(codes: ReadonlySet<string>): string[] {
  const ordered: string[] = [];
  for (const province of VIETNAM_PROVINCES) {
    if (codes.has(province.code)) {
      ordered.push(province.code);
    }
  }
  return ordered;
}

function toStringSet(input?: ReadonlySet<string> | readonly string[]): Set<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? new Set(input) : new Set(input);
}

function isStoryUnlocked(story: RetentionStoryInput): boolean {
  if (story.unlock_state && story.unlock_state !== "LOCKED") return true;
  if (story.viewer && story.viewer.unlock_state !== "LOCKED") return true;
  return false;
}

export interface PassportProgressSummary {
  readonly totalProvinces: number;
  readonly fieldStampedCount: number;
  readonly remoteUnlockedCount: number;
  readonly illuminatedCount: number;
  readonly fieldStampedProvinces: readonly string[];
  readonly remoteIlluminatedProvinces: readonly string[];
  readonly illuminatedProvinces: readonly string[];
}

export interface ComputeCanonicalPassportSummaryInput {
  readonly stories?: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string> | readonly string[];
  readonly passportEntries?: readonly RetentionPassportEntry[];
  /** Các mã tỉnh/thành có truyện đã mở khóa lưu cục bộ (ví dụ Túi Ký Ức) nhưng không nằm trong top feed. */
  readonly extraUnlockedProvinceCodes?: ReadonlySet<string> | readonly string[];
}

/**
 * Nguồn chân lý duy nhất cho tiến độ Hộ Chiếu 34 tỉnh/thành trên mọi màn hình (Túi Ký Ức, Hộ Chiếu, Hồ Sơ, Bản Đồ).
 * Khắc phục triệt để lỗi lệch số tỉnh giữa màn Túi Ký Ức và Hồ Sơ.
 */
export function computeCanonicalPassportSummary(
  input: ComputeCanonicalPassportSummaryInput,
): PassportProgressSummary {
  const fogState = computeFogLightingState(
    input.stories ?? [],
    input.unlockedStoryIds ?? new Set<string>(),
    input.passportEntries ?? [],
  );
  const fieldSet = new Set<string>(fogState.fieldStampedProvinces);
  const remoteSet = new Set<string>(fogState.remoteIlluminatedProvinces);

  if (input.extraUnlockedProvinceCodes) {
    for (const code of input.extraUnlockedProvinceCodes) {
      if (VALID_PROVINCE_CODES.has(code) && !fieldSet.has(code)) {
        remoteSet.add(code);
      }
    }
  }

  const illuminatedSet = new Set<string>([...fieldSet, ...remoteSet]);
  const fieldStampedProvinces = orderProvincesCanonically(fieldSet);
  const remoteIlluminatedProvinces = orderProvincesCanonically(remoteSet);
  const illuminatedProvinces = orderProvincesCanonically(illuminatedSet);

  return {
    totalProvinces: VIETNAM_PROVINCES.length,
    fieldStampedCount: fieldStampedProvinces.length,
    remoteUnlockedCount: remoteIlluminatedProvinces.length,
    illuminatedCount: illuminatedProvinces.length,
    fieldStampedProvinces,
    remoteIlluminatedProvinces,
    illuminatedProvinces,
  };
}

/**
 * Tính trạng thái chiếu sáng vùng sương mù 34 tỉnh/thành:
 * - Kết hợp DUY NHẤT `unlockedStoryIds` + `passportEntries` với danh sách truyện có tọa độ hiển thị công khai.
 * - Tuyệt đối không dùng hay lưu lịch sử GPS người dùng.
 */
export function computeFogLightingState(
  stories: readonly RetentionStoryInput[],
  unlockedStoryIds: ReadonlySet<string> | readonly string[] = new Set(),
  passportEntries: readonly RetentionPassportEntry[] = [],
): FogLightingState {
  const unlockedIdSet = toStringSet(unlockedStoryIds);
  const fieldStampedSet = new Set<string>();

  for (const entry of passportEntries) {
    if (!VALID_PROVINCE_CODES.has(entry.province_code)) continue;
    const hasValidCount = entry.count === undefined || entry.count > 0;
    if (entry.stamped && hasValidCount) {
      fieldStampedSet.add(entry.province_code);
    }
  }

  const remoteIlluminatedSet = new Set<string>();
  const unlockedPools: FogLightPool[] = [];
  const seenStoryIds = new Set<string>();

  for (const story of stories) {
    if (seenStoryIds.has(story.id)) continue;
    if (!unlockedIdSet.has(story.id)) continue;
    seenStoryIds.add(story.id);

    if (Number.isFinite(story.lat) && Number.isFinite(story.lng)) {
      const rawRadius = story.unlock_radius_m;
      const radiusM =
        typeof rawRadius === "number" && Number.isFinite(rawRadius) && rawRadius > 0
          ? rawRadius
          : BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M;

      unlockedPools.push({
        storyId: story.id,
        provinceCode: story.province_code,
        lat: story.lat,
        lng: story.lng,
        radiusM,
      });
    }

    if (
      VALID_PROVINCE_CODES.has(story.province_code) &&
      !fieldStampedSet.has(story.province_code)
    ) {
      remoteIlluminatedSet.add(story.province_code);
    }
  }

  const illuminatedSet = new Set<string>([...fieldStampedSet, ...remoteIlluminatedSet]);

  const fieldStampedProvinces = orderProvincesCanonically(fieldStampedSet);
  const remoteIlluminatedProvinces = orderProvincesCanonically(remoteIlluminatedSet);
  const illuminatedProvinces = orderProvincesCanonically(illuminatedSet);

  return {
    fieldStampedProvinces,
    remoteIlluminatedProvinces,
    illuminatedProvinces,
    illuminatedCount: illuminatedProvinces.length,
    totalProvinces: VIETNAM_PROVINCES.length,
    unlockedPools,
  };
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function computeCompassBearingDeg(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): number {
  if (fromLat === toLat && fromLng === toLng) return 0;
  const lat1 = toRad(fromLat);
  const lat2 = toRad(toLat);
  const dLng = toRad(toLng - fromLng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const raw = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return Math.round(raw) % 360;
}

export function formatCompassDirectionVi(bearingDeg: number): CompassDirectionVi {
  if (!Number.isFinite(bearingDeg)) return "Bắc";
  const normalized = ((bearingDeg % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return COMPASS_DIRECTIONS_VI[index] ?? "Bắc";
}

export function formatDistanceVi(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return "Gần đây";
  if (distanceMeters < 1000) {
    const rounded = distanceMeters === 0 ? 0 : Math.max(10, Math.round(distanceMeters / 10) * 10);
    return `${rounded} m`;
  }
  const km = distanceMeters / 1000;
  if (km < 10) {
    return `${(Math.round(km * 10) / 10).toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(km)} km`;
}

/**
 * Tìm các manh mối tiếp theo quanh câu chuyện vừa đọc, chỉ dùng tọa độ hiển thị công khai (`lat`, `lng`).
 */
export function findNextStoryClues<T extends RetentionStoryInput>(
  anchorStory: RetentionStoryInput | null | undefined,
  candidates: readonly T[],
  activeTrail?: LanternTrail<RetentionStoryInput> | null,
  limit = 3,
  illuminatedProvinces?: ReadonlySet<string> | readonly string[],
): readonly NextStoryClue<T>[] {
  if (
    !anchorStory ||
    !Number.isFinite(anchorStory.lat) ||
    !Number.isFinite(anchorStory.lng) ||
    limit <= 0
  ) {
    return [];
  }

  let nextTrailStopId: string | null = null;
  if (activeTrail && activeTrail.stops.length > 0) {
    const anchorIdx = activeTrail.stops.findIndex((s) => s.story.id === anchorStory.id);
    if (anchorIdx >= 0 && anchorIdx + 1 < activeTrail.stops.length) {
      nextTrailStopId = activeTrail.stops[anchorIdx + 1]?.story.id ?? null;
    }
  }

  const knownIlluminated = toStringSet(illuminatedProvinces);
  if (VALID_PROVINCE_CODES.has(anchorStory.province_code)) {
    knownIlluminated.add(anchorStory.province_code);
  }
  for (const candidate of candidates) {
    if (isStoryUnlocked(candidate) && VALID_PROVINCE_CODES.has(candidate.province_code)) {
      knownIlluminated.add(candidate.province_code);
    }
  }

  const seenIds = new Set<string>([anchorStory.id]);
  const clues: NextStoryClue<T>[] = [];

  for (const candidate of candidates) {
    if (seenIds.has(candidate.id)) continue;
    if (!Number.isFinite(candidate.lat) || !Number.isFinite(candidate.lng)) continue;
    seenIds.add(candidate.id);

    const distanceMeters = Math.round(
      haversineDistanceM(anchorStory.lat, anchorStory.lng, candidate.lat, candidate.lng),
    );
    const bearingDeg = computeCompassBearingDeg(
      anchorStory.lat,
      anchorStory.lng,
      candidate.lat,
      candidate.lng,
    );
    const compassDirectionVi = formatCompassDirectionVi(bearingDeg);
    const isNextTrailStop = nextTrailStopId !== null && candidate.id === nextTrailStopId;
    const isUnilluminatedProvince =
      VALID_PROVINCE_CODES.has(candidate.province_code) &&
      !knownIlluminated.has(candidate.province_code);

    clues.push({
      story: candidate,
      distanceMeters,
      distanceLabel: formatDistanceVi(distanceMeters),
      bearingDeg,
      compassDirectionVi,
      isNextTrailStop,
      isUnilluminatedProvince,
    });
  }

  clues.sort((a, b) => {
    if (a.isNextTrailStop !== b.isNextTrailStop) {
      return a.isNextTrailStop ? -1 : 1;
    }
    const aUnlocked = isStoryUnlocked(a.story);
    const bUnlocked = isStoryUnlocked(b.story);
    if (aUnlocked !== bUnlocked) {
      return aUnlocked ? 1 : -1;
    }
    if (a.distanceMeters !== b.distanceMeters) {
      return a.distanceMeters - b.distanceMeters;
    }
    return a.story.id.localeCompare(b.story.id);
  });

  return clues.slice(0, Math.floor(limit));
}

function resolveVietnamHour(date: Date): number {
  const utcHour = date.getUTCHours();
  return (((utcHour + VIETNAM_UTC_OFFSET_HOURS) % 24) + 24) % 24;
}

/**
 * Xác định 10 canh giờ truyền thống Việt Nam theo múi giờ `UTC+7` (`Asia/Ho_Chi_Minh`).
 */
export function getVietnamCanhInfo(date: Date = new Date()): VietnamCanhInfo {
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const hour = resolveVietnamHour(validDate);

  if (hour >= 19 && hour < 21) return CANH_SLOTS.canhMot;
  if (hour >= 21 && hour < 23) return CANH_SLOTS.canhHai;
  if (hour >= 23 || hour < 1) return CANH_SLOTS.canhBa;
  if (hour >= 1 && hour < 3) return CANH_SLOTS.canhTu;
  if (hour >= 3 && hour < 5) return CANH_SLOTS.canhNam;
  if (hour >= 5 && hour < 7) return CANH_SLOTS.rangDong;
  if (hour >= 7 && hour < 11) return CANH_SLOTS.somMai;
  if (hour >= 11 && hour < 14) return CANH_SLOTS.chinhNgo;
  if (hour >= 14 && hour < 17) return CANH_SLOTS.xeChieu;
  return CANH_SLOTS.hoangHon;
}

export function formatMapAwakeSubtitle(count: number, date?: Date): string {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const { isNightHour } = getVietnamCanhInfo(date);
  if (safeCount === 0) {
    return isNightHour
      ? "Phố đang yên giấc quanh bạn"
      : "Góc phố này đang chờ người kể đầu tiên";
  }
  return isNightHour
    ? `${safeCount} câu chuyện đang thức quanh bạn`
    : `${safeCount} câu chuyện đang chờ quanh bạn`;
}
