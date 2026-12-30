import { VIETNAM_PROVINCES } from "../provinces.js";
import { computeArtifactUnlockStates } from "./artifacts.js";
import { computeFogLightingState } from "./fog-and-clues.js";
import { computeTrailProgress } from "./lantern-trails.js";
import { getProvinceRegionCode } from "./regional-seals.js";
import type {
  ArtifactUnlockState,
  JourneyMilestone,
  JourneyNotebookEntry,
  LanternTrail,
  PostcardArchiveItem,
  RetentionPassportEntry,
  RetentionStoryInput,
  VietnamRegionCode,
} from "./types.js";

export type { JourneyMilestone, JourneyNotebookEntry, PostcardArchiveItem } from "./types.js";

export interface BuildJourneyNotebookInput {
  readonly stories: readonly RetentionStoryInput[];
  readonly unlockedStoryIds: ReadonlySet<string> | readonly string[];
  readonly passportEntries: readonly RetentionPassportEntry[];
  readonly bookmarkedIds?: ReadonlySet<string> | readonly string[];
  readonly trails: readonly LanternTrail[];
  readonly streakDays?: number;
  readonly artifacts?: readonly ArtifactUnlockState[];
  readonly postcards?: readonly PostcardArchiveItem[];
}

const ARCHIPELAGO_PROVINCE_CODES = ["48", "56"] as const;

function toStringSet(input?: ReadonlySet<string> | readonly string[]): Set<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? new Set(input) : new Set(input);
}

function resolveTravelerRankTitle(params: {
  readonly illuminatedCount: number;
  readonly unlockedArtifactsCount: number;
  readonly completedTrailsCount: number;
}): string {
  if (
    params.illuminatedCount >= 15 ||
    params.unlockedArtifactsCount >= 9 ||
    params.completedTrailsCount >= 3
  ) {
    return "Chưởng Ấn Dư Địa Chí";
  }
  if (
    params.illuminatedCount >= 6 ||
    params.unlockedArtifactsCount >= 5 ||
    params.completedTrailsCount >= 1
  ) {
    return "Sứ Giả Ký Ức";
  }
  if (params.illuminatedCount >= 2 || params.unlockedArtifactsCount >= 2) {
    return "Người Giữ Đèn";
  }
  return "Lữ Khách Khai Lối";
}

export function buildJourneyNotebook(
  input: BuildJourneyNotebookInput,
): JourneyNotebookEntry {
  const unlockedIdSet = toStringSet(input.unlockedStoryIds);
  for (const story of input.stories) {
    if (
      (story.unlock_state && story.unlock_state !== "LOCKED") ||
      (story.viewer && story.viewer.unlock_state !== "LOCKED")
    ) {
      unlockedIdSet.add(story.id);
    }
  }

  const fogState = computeFogLightingState(
    input.stories,
    unlockedIdSet,
    input.passportEntries,
  );
  const illuminatedSet = new Set(fogState.illuminatedProvinces);

  const safeStreakDays =
    typeof input.streakDays === "number" && Number.isFinite(input.streakDays)
      ? Math.max(0, Math.floor(input.streakDays))
      : 0;

  const trailProgresses = input.trails.map((trail) => computeTrailProgress(trail));
  const completedTrailsCount = trailProgresses.filter((p) => p.isCompleted).length;

  const artifactStates =
    input.artifacts ??
    computeArtifactUnlockStates({
      stories: input.stories,
      unlockedStoryIds: unlockedIdSet,
      passportEntries: input.passportEntries,
      trails: input.trails,
      streakDays: safeStreakDays,
    });
  const unlockedArtifactsCount = artifactStates.filter((a) => a.unlocked).length;

  const fieldStampedCount = fogState.fieldStampedProvinces.length;
  const totalTrailsTarget = Math.max(5, input.trails.length);
  const totalArtifactsTarget = Math.max(12, artifactStates.length);

  const milestones: JourneyMilestone[] = [
    {
      id: "illuminate-34",
      title: "Thắp sáng 34 tỉnh/thành",
      description: "Mở khóa câu chuyện hoặc đóng triện thực địa trên bản đồ 34 tỉnh/thành.",
      current: fogState.illuminatedCount,
      target: VIETNAM_PROVINCES.length,
      completed: fogState.illuminatedCount >= VIETNAM_PROVINCES.length,
    },
    {
      id: "field-stamp-5",
      title: "Dấu chân thực địa",
      description: "Đặt chân mở khóa miễn phí 0đ tại 5 tỉnh/thành khác nhau.",
      current: Math.min(5, fieldStampedCount),
      target: 5,
      completed: fieldStampedCount >= 5,
    },
    {
      id: "trails-5",
      title: "Hoàn thành cung đường đèn lồng",
      description: "Đi trọn các chặng từ I đến V trên những tuyến di sản văn hóa.",
      current: completedTrailsCount,
      target: totalTrailsTarget,
      completed: completedTrailsCount >= totalTrailsTarget,
    },
    {
      id: "artifacts-12",
      title: "Sưu tầm 12 hiện vật 3D",
      description: "Mở đủ bộ sưu tập hiện vật sơn mài và địa danh Việt Nam.",
      current: unlockedArtifactsCount,
      target: totalArtifactsTarget,
      completed: unlockedArtifactsCount >= totalArtifactsTarget,
    },
    {
      id: "night-streak-7",
      title: "Ngọn đèn bảy đêm",
      description: "Giữ nhịp đọc và khám phá 7 ngày liên tiếp.",
      current: Math.min(7, safeStreakDays),
      target: 7,
      completed: safeStreakDays >= 7,
    },
  ];

  const regionBuckets: ReadonlyArray<{
    readonly region: VietnamRegionCode;
    readonly label: string;
  }> = [
    { region: "BAC", label: "Bắc Bộ" },
    { region: "TRUNG", label: "Trung Bộ & Tây Nguyên" },
    { region: "NAM", label: "Nam Bộ" },
  ];

  const regionalStamps: Array<{
    readonly region: VietnamRegionCode | "BIEN_DAO";
    readonly label: string;
    readonly stampedCount: number;
    readonly totalCount: number;
  }> = regionBuckets.map(({ region, label }) => {
    const provincesInRegion = VIETNAM_PROVINCES.filter(
      (p) => getProvinceRegionCode(p.code) === region,
    );
    const stampedCount = provincesInRegion.filter((p) => illuminatedSet.has(p.code)).length;
    return {
      region,
      label,
      stampedCount,
      totalCount: provincesInRegion.length,
    };
  });

  regionalStamps.push({
    region: "BIEN_DAO",
    label: "Biển Đảo (Hoàng Sa · Trường Sa)",
    stampedCount: ARCHIPELAGO_PROVINCE_CODES.filter((code) => illuminatedSet.has(code)).length,
    totalCount: ARCHIPELAGO_PROVINCE_CODES.length,
  });

  const unlockedClueLog: Array<{
    readonly trailId: string;
    readonly trailTitle: string;
    readonly order: number;
    readonly storyTitle: string;
    readonly cluePrompt: string;
  }> = [];

  for (let tIdx = 0; tIdx < input.trails.length; tIdx += 1) {
    const trail = input.trails[tIdx];
    const progress = trailProgresses[tIdx];
    if (!trail || !progress) continue;
    for (let sIdx = 0; sIdx < trail.stops.length; sIdx += 1) {
      const stop = trail.stops[sIdx];
      const stage = progress.stages[sIdx];
      if (!stop || !stage) continue;
      const prevUnlocked = sIdx === 0 || Boolean(trail.stops[sIdx - 1]?.unlocked);
      if (stop.unlocked || sIdx === 0 || prevUnlocked) {
        unlockedClueLog.push({
          trailId: trail.id,
          trailTitle: trail.title,
          order: stop.order,
          storyTitle: stop.story.title,
          cluePrompt: stage.cluePrompt,
        });
      }
    }
  }

  const postcardArchive: PostcardArchiveItem[] = [...(input.postcards ?? [])];

  return {
    travelerRankTitle: resolveTravelerRankTitle({
      illuminatedCount: fogState.illuminatedCount,
      unlockedArtifactsCount,
      completedTrailsCount,
    }),
    illuminatedProvincesCount: fogState.illuminatedCount,
    fieldStampedProvincesCount: fieldStampedCount,
    unlockedStoriesCount: unlockedIdSet.size,
    completedTrailsCount,
    unlockedArtifactsCount,
    streakDays: safeStreakDays,
    milestones,
    regionalStamps,
    unlockedClueLog,
    postcardArchive,
  };
}
