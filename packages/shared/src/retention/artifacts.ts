import { VALID_PROVINCE_CODES } from "../provinces.js";
import { computeTrailProgress } from "./lantern-trails.js";
import type {
  ArtifactCatalogEntry,
  ArtifactId,
  ArtifactUnlockState,
  LanternTrail,
  RetentionPassportEntry,
  RetentionStoryInput,
} from "./types.js";

export type { ArtifactCatalogEntry, ArtifactId, ArtifactMeshKind, ArtifactUnlockState } from "./types.js";

export interface ComputeArtifactUnlockStatesInput {
  readonly stories?: readonly RetentionStoryInput[];
  readonly unlockedStoryIds: ReadonlySet<string> | readonly string[];
  readonly passportEntries: readonly RetentionPassportEntry[];
  readonly trails: readonly LanternTrail[];
  readonly streakDays?: number;
}

export const ARTIFACT_CATALOG: readonly ArtifactCatalogEntry[] = [
  {
    id: "khue-van-cac",
    meshKind: "khue-van-cac",
    title: "Khuê Văn Các Thu Nhỏ",
    originRegion: "Bắc Bộ",
    provinceCode: "01",
    standTier: "bronze",
    unlockRuleLabel: "Mở khóa 1 câu chuyện tại Hà Nội",
    loreSummary:
      "Gác nhỏ hai tầng tám mái bằng gỗ sơn son thếp vàng giữa Văn Miếu, biểu trưng cho văn hiến Thăng Long.",
    arScaleDefault: 1.0,
  },
  {
    id: "den-long-hoi-an",
    meshKind: "den-long-hoi-an",
    title: "Đèn Lồng Hội An",
    originRegion: "Trung Bộ & Tây Nguyên",
    provinceCode: "48",
    standTier: "lacquer",
    unlockRuleLabel: "Giữ chuỗi thắp đèn 3 đêm liên tiếp",
    loreSummary:
      "Khung tre uốn cong bọc lụa tơ tằm vàng ấm, thắp sáng những đêm rằm soi bóng bên bến sông Hoài.",
    arScaleDefault: 1.1,
  },
  {
    id: "hai-dang-bien-dao",
    meshKind: "hai-dang-bien-dao",
    title: "Hải Đăng Biển Đảo",
    originRegion: "Biển Đông · Việt Nam",
    provinceCode: "56",
    standTier: "jade",
    unlockRuleLabel: "Hoàn thành cung đường Hải Trình Biển Đảo",
    loreSummary:
      "Ngọn tháp đá trắng vươn cao trước sóng gió, gửi ánh sáng dẫn đường qua Hoàng Sa, Trường Sa và Côn Đảo.",
    arScaleDefault: 1.15,
  },
  {
    id: "trong-dong-co",
    meshKind: "trong-dong-co",
    title: "Trống Đồng Cổ",
    originRegion: "Bắc Trung Bộ",
    provinceCode: "38",
    standTier: "bronze",
    unlockRuleLabel: "Mở khóa đủ 10 câu chuyện bất kỳ",
    loreSummary:
      "Mặt trống chạm ngôi sao nhiều cánh và chim Lạc bay vòng ngược chiều kim đồng hồ bên dòng sông Mã.",
    arScaleDefault: 1.0,
  },
  {
    id: "an-trien-hoang-thanh",
    meshKind: "an-trien-hoang-thanh",
    title: "Ấn Triện Hoàng Thành",
    originRegion: "Trung Bộ & Tây Nguyên",
    provinceCode: "46",
    standTier: "bronze",
    unlockRuleLabel: "Đóng triện thực địa ít nhất 1 tỉnh/thành",
    loreSummary:
      "Con triện đồng chạm rồng cuộn lưu dấu bước chân thực địa khi người kể đặt chân tới tận nơi.",
    arScaleDefault: 0.95,
  },
  {
    id: "non-la-bai-tho",
    meshKind: "non-la-bai-tho",
    title: "Nón Lá Bài Thơ",
    originRegion: "Trung Bộ & Tây Nguyên",
    provinceCode: "46",
    standTier: "lacquer",
    unlockRuleLabel: "Mở khóa 1 câu chuyện tại Huế",
    loreSummary:
      "Vành nón thanh mảnh chằm lá non xứ Huế, soi dưới nắng chiều hiện lên nét thơ và bóng cầu Trường Tiền.",
    arScaleDefault: 1.05,
  },
  {
    id: "gom-bien-hoa",
    meshKind: "gom-bien-hoa",
    title: "Bình Gốm Biên Hòa",
    originRegion: "Nam Bộ",
    provinceCode: "75",
    standTier: "jade",
    unlockRuleLabel: "Mở khóa 1 câu chuyện tại Đông Nam Bộ",
    loreSummary:
      "Men xanh trổ đồng hòa cùng sắc đất nung sông Đồng Nai, kết tinh kỹ nghệ gốm thủ công hơn ba trăm năm.",
    arScaleDefault: 1.0,
  },
  {
    id: "xuong-ba-la",
    meshKind: "xuong-ba-la",
    title: "Xuồng Ba Lá Cửu Long",
    originRegion: "Nam Bộ",
    provinceCode: "92",
    standTier: "lacquer",
    unlockRuleLabel: "Mở khóa truyện tại 2 tỉnh/thành Đồng bằng Sông Cửu Long",
    loreSummary:
      "Con xuồng gỗ nhẹ lướt êm qua rạch dừa nước và chợ nổi lúc tinh mơ, gắn bó đời sống miệt sông Tiền – sông Hậu.",
    arScaleDefault: 1.1,
  },
  {
    id: "dan-da-tay-nguyen",
    meshKind: "dan-da-tay-nguyen",
    title: "Đàn Đá Tây Nguyên",
    originRegion: "Trung Bộ & Tây Nguyên",
    provinceCode: "68",
    standTier: "jade",
    unlockRuleLabel: "Mở khóa 1 câu chuyện tại Tây Nguyên",
    loreSummary:
      "Những thanh đá bazan cổ xếp bậc ngân vang âm thanh đại ngàn giữa sương mù cao nguyên.",
    arScaleDefault: 1.05,
  },
  {
    id: "ngoi-am-duong",
    meshKind: "ngoi-am-duong",
    title: "Ngói Âm Dương Phố Cổ",
    originRegion: "Bắc Bộ",
    provinceCode: "08",
    standTier: "lacquer",
    unlockRuleLabel: "Mở khóa 1 câu chuyện tại miền núi phía Bắc",
    loreSummary:
      "Cặp ngói đất nung úp ngửa che nắng chắn sương trên mái nhà trình tường và những nếp phố cổ trăm năm.",
    arScaleDefault: 1.0,
  },
  {
    id: "thap-cham-kalan",
    meshKind: "thap-cham-kalan",
    title: "Tháp Chăm Kalan",
    originRegion: "Trung Bộ & Tây Nguyên",
    provinceCode: "56",
    standTier: "bronze",
    unlockRuleLabel: "Mở khóa 1 câu chuyện tại duyên hải Nam Trung Bộ",
    loreSummary:
      "Tháp gạch nung đỏ sậm xếp khít không mạch vữa trên đồi gió biển, lưu giữ ký ức vương triều cổ.",
    arScaleDefault: 1.1,
  },
  {
    id: "ong-que-son-mai",
    meshKind: "ong-que-son-mai",
    title: "Ống Quẻ Sơn Mài",
    originRegion: "Toàn Quốc",
    provinceCode: "01",
    standTier: "lacquer",
    unlockRuleLabel: "Thắp sáng 3 tỉnh/thành hoặc hoàn thành 1 cung đường",
    loreSummary:
      "Ống tre sơn đen viền đai đồng đựng những thẻ quẻ đêm, đồng hành cùng lữ khách qua từng canh giờ.",
    arScaleDefault: 1.0,
  },
];

const NORTHERN_HIGHLAND_CODES = new Set(["04", "08", "11", "12", "14", "15", "19", "20"]);
const SOUTH_EAST_CODES = new Set(["75", "79", "80"]);
const MEKONG_CODES = new Set(["82", "86", "91", "92", "96"]);
const CENTRAL_HIGHLAND_CODES = new Set(["51", "52", "66", "68"]);
const SOUTH_CENTRAL_COAST_CODES = new Set(["48", "51", "56"]);

function toStringSet(input?: ReadonlySet<string> | readonly string[]): Set<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? new Set(input) : new Set(input);
}

function isStoryExplicitlyUnlocked(story: RetentionStoryInput): boolean {
  if (story.unlock_state && story.unlock_state !== "LOCKED") return true;
  if (story.viewer && story.viewer.unlock_state !== "LOCKED") return true;
  return false;
}

export function computeArtifactUnlockStates(
  input: ComputeArtifactUnlockStatesInput,
): readonly ArtifactUnlockState[] {
  const unlockedIdSet = toStringSet(input.unlockedStoryIds);
  const unlockedById = new Map<string, RetentionStoryInput>();

  const registerIfUnlocked = (story: RetentionStoryInput, forceUnlocked = false) => {
    if (forceUnlocked || unlockedIdSet.has(story.id) || isStoryExplicitlyUnlocked(story)) {
      unlockedIdSet.add(story.id);
      if (!unlockedById.has(story.id)) {
        unlockedById.set(story.id, story);
      }
    }
  };

  for (const story of input.stories ?? []) {
    registerIfUnlocked(story);
  }
  for (const trail of input.trails) {
    for (const stop of trail.stops) {
      registerIfUnlocked(stop.story, stop.unlocked);
    }
  }

  const fieldStampedSet = new Set<string>();
  for (const entry of input.passportEntries) {
    if (!VALID_PROVINCE_CODES.has(entry.province_code)) continue;
    const hasCount = entry.count === undefined || entry.count > 0;
    if (entry.stamped && hasCount) {
      fieldStampedSet.add(entry.province_code);
    }
  }

  const unlockedProvinces = new Set<string>(fieldStampedSet);
  for (const story of unlockedById.values()) {
    if (VALID_PROVINCE_CODES.has(story.province_code)) {
      unlockedProvinces.add(story.province_code);
    }
  }

  const unlockedStoryProvinces = new Set<string>();
  for (const story of unlockedById.values()) {
    if (VALID_PROVINCE_CODES.has(story.province_code)) {
      unlockedStoryProvinces.add(story.province_code);
    }
  }

  const trailProgresses = input.trails.map((trail) => computeTrailProgress(trail));
  const completedTrailsCount = trailProgresses.filter((p) => p.isCompleted).length;
  const maritimeProgress = trailProgresses.find((p) => p.trailId === "hai-trinh-bien-dao");

  const safeStreakDays =
    typeof input.streakDays === "number" && Number.isFinite(input.streakDays)
      ? Math.max(0, Math.floor(input.streakDays))
      : 0;

  const countUnlockedInSet = (codes: ReadonlySet<string>): number => {
    let count = 0;
    for (const code of unlockedStoryProvinces) {
      if (codes.has(code)) count += 1;
    }
    return count;
  };

  const evaluate = (
    id: ArtifactId,
  ): { readonly current: number; readonly target: number; readonly unlocked: boolean } => {
    switch (id) {
      case "khue-van-cac": {
        const cur = unlockedStoryProvinces.has("01") ? 1 : 0;
        return { current: cur, target: 1, unlocked: cur >= 1 };
      }
      case "den-long-hoi-an": {
        const cur = Math.min(3, safeStreakDays);
        return { current: cur, target: 3, unlocked: safeStreakDays >= 3 };
      }
      case "hai-dang-bien-dao": {
        if (!maritimeProgress || maritimeProgress.totalCount === 0) {
          return { current: 0, target: 5, unlocked: false };
        }
        return {
          current: maritimeProgress.completedCount,
          target: maritimeProgress.totalCount,
          unlocked: maritimeProgress.isCompleted,
        };
      }
      case "trong-dong-co": {
        const totalUnlocked = unlockedIdSet.size;
        return {
          current: Math.min(10, totalUnlocked),
          target: 10,
          unlocked: totalUnlocked >= 10,
        };
      }
      case "an-trien-hoang-thanh": {
        const stampedCount = fieldStampedSet.size;
        return {
          current: Math.min(1, stampedCount),
          target: 1,
          unlocked: stampedCount >= 1,
        };
      }
      case "non-la-bai-tho": {
        const cur = unlockedStoryProvinces.has("46") ? 1 : 0;
        return { current: cur, target: 1, unlocked: cur >= 1 };
      }
      case "gom-bien-hoa": {
        const cur = Math.min(1, countUnlockedInSet(SOUTH_EAST_CODES));
        return { current: cur, target: 1, unlocked: cur >= 1 };
      }
      case "xuong-ba-la": {
        const mekongCount = countUnlockedInSet(MEKONG_CODES);
        return {
          current: Math.min(2, mekongCount),
          target: 2,
          unlocked: mekongCount >= 2,
        };
      }
      case "dan-da-tay-nguyen": {
        const cur = Math.min(1, countUnlockedInSet(CENTRAL_HIGHLAND_CODES));
        return { current: cur, target: 1, unlocked: cur >= 1 };
      }
      case "ngoi-am-duong": {
        const cur = Math.min(1, countUnlockedInSet(NORTHERN_HIGHLAND_CODES));
        return { current: cur, target: 1, unlocked: cur >= 1 };
      }
      case "thap-cham-kalan": {
        const cur = Math.min(1, countUnlockedInSet(SOUTH_CENTRAL_COAST_CODES));
        return { current: cur, target: 1, unlocked: cur >= 1 };
      }
      case "ong-que-son-mai": {
        if (completedTrailsCount >= 1) {
          return { current: 3, target: 3, unlocked: true };
        }
        const illuminatedCount = unlockedProvinces.size;
        return {
          current: Math.min(3, illuminatedCount),
          target: 3,
          unlocked: illuminatedCount >= 3,
        };
      }
    }
  };

  return ARTIFACT_CATALOG.map((artifact) => {
    const status = evaluate(artifact.id);
    return {
      artifact,
      unlocked: status.unlocked,
      progressCurrent: status.current,
      progressTarget: status.target,
    };
  });
}
