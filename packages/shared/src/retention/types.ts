import type { ExtraLandmarkVignetteId } from "./antique-vignettes-extra.js";
import type { LocationType, OriginDeclaration, StoryCategory } from "../schemas.js";

export type UnlockStatus = "LOCKED" | "UNLOCKED" | "OWN";

/**
 * Đầu vào tối thiểu cho các thuật toán giữ chân và bản đồ dùng chung (Mobile & Web).
 * Tương thích cấu trúc với `FeedStory` và `MapPin` của gói dùng chung mà không cần ép kiểu.
 */
export interface RetentionStoryInput {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly province_code: string;
  readonly province_name?: string;
  readonly ward_display_name?: string;
  readonly ward_or_commune_name?: string;
  readonly place_label?: string;
  readonly lat: number;
  readonly lng: number;
  readonly unlock_radius_m?: number;
  readonly hook_preview_content?: string;
  readonly hook_preview?: string;
  readonly preview_excerpt?: string;
  readonly origin_declaration?: OriginDeclaration;
  readonly location_type?: LocationType;
  readonly word_count?: number;
  readonly reading_time_sec?: number;
  readonly reading_minutes?: number;
  readonly trending_score?: number;
  readonly unlock_state?: UnlockStatus;
  readonly viewer?: {
    readonly unlock_state: UnlockStatus;
  };
}

export interface RetentionPassportEntry {
  readonly province_code: string;
  readonly stamped: boolean;
  readonly count?: number;
}

export interface LanternTrailStop<T extends RetentionStoryInput = RetentionStoryInput> {
  readonly story: T;
  readonly order: number;
  readonly unlocked: boolean;
}

export interface LanternTrail<T extends RetentionStoryInput = RetentionStoryInput> {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly totalDistanceKm: number;
  readonly stops: readonly LanternTrailStop<T>[];
  readonly completionSealTitle?: string;
  readonly rewardArtifactId?: ArtifactId;
}

export interface OracleSlipCard<T extends RetentionStoryInput = RetentionStoryInput> {
  readonly slipLabel: "Quẻ I" | "Quẻ II" | "Quẻ III";
  readonly slipNumeral: "I" | "II" | "III";
  readonly story: T;
}

export interface FogLightPool {
  readonly storyId: string;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
  readonly radiusM: number;
}

export interface FogLightingState {
  readonly fieldStampedProvinces: readonly string[];
  readonly remoteIlluminatedProvinces: readonly string[];
  readonly illuminatedProvinces: readonly string[];
  readonly illuminatedCount: number;
  readonly totalProvinces: number;
  readonly unlockedPools: readonly FogLightPool[];
}

export type CompassDirectionVi =
  | "Bắc"
  | "Đông Bắc"
  | "Đông"
  | "Đông Nam"
  | "Nam"
  | "Tây Nam"
  | "Tây"
  | "Tây Bắc";

export interface NextStoryClue<T extends RetentionStoryInput = RetentionStoryInput> {
  readonly story: T;
  readonly distanceMeters: number;
  readonly distanceLabel: string;
  readonly bearingDeg: number;
  readonly compassDirectionVi: CompassDirectionVi;
  readonly isNextTrailStop: boolean;
  readonly isUnilluminatedProvince: boolean;
}

export interface VietnamCanhInfo {
  readonly canhLabel: string;
  readonly periodLabel: string;
  readonly moodPrompt: string;
  readonly isNightHour: boolean;
  readonly atmosphericTint: string;
}

export type RegionalSealMotifId =
  | "thap-rua"
  | "mai-dinh"
  | "non-cao"
  | "hai-dang"
  | "ngo-mon"
  | "rung-thong"
  | "cau-vong"
  | "song-nuoc";

export interface RegionalSealMotifMeta {
  readonly id: RegionalSealMotifId;
  readonly sealTitle: string;
  readonly description: string;
}

export type VietnamRegionCode = "BAC" | "TRUNG" | "NAM";

export interface RegionalSealCatalogEntry {
  readonly code: string;
  readonly name: string;
  readonly region: VietnamRegionCode;
  readonly regionLabel: string;
  readonly motif: RegionalSealMotifId;
  readonly sealTitle: string;
  readonly loreSummary: string;
}

export type ElevationBand = "coastal" | "delta" | "midland" | "highland";

export interface GazetteerLandmark {
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly summary: string;
}

export interface ProvinceGazetteerEntry {
  readonly code: string;
  readonly name: string;
  readonly unitType: "TINH" | "THANH_PHO";
  readonly region: VietnamRegionCode;
  readonly regionLabel: string;
  readonly mergedFrom: string | null;
  readonly elevationBand: ElevationBand;
  readonly terrainClimate: string;
  readonly culturalHeritage: string;
  readonly folkloreNotes: string;
  readonly craftAndDialect: string;
  readonly archipelagoNote: string | null;
  readonly landmarks: readonly GazetteerLandmark[];
}

export interface LanternTrailStageMeta {
  readonly order: number;
  readonly milestoneLabel: string;
  readonly cluePrompt: string;
  readonly directionalHint: string;
}

export interface LanternTrailProgress {
  readonly trailId: string;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly isCompleted: boolean;
  readonly completionSealTitle: string;
  readonly rewardArtifactId: ArtifactId;
  readonly stages: readonly LanternTrailStageMeta[];
}

export type ArtifactId =
  | "khue-van-cac"
  | "den-long-hoi-an"
  | "hai-dang-bien-dao"
  | "trong-dong-co"
  | "an-trien-hoang-thanh"
  | "non-la-bai-tho"
  | "gom-bien-hoa"
  | "xuong-ba-la"
  | "dan-da-tay-nguyen"
  | "ngoi-am-duong"
  | "thap-cham-kalan"
  | "ong-que-son-mai";

export type ArtifactMeshKind = ArtifactId;

export interface ArtifactCatalogEntry {
  readonly id: ArtifactId;
  readonly meshKind: ArtifactMeshKind;
  readonly title: string;
  readonly originRegion: string;
  readonly provinceCode: string;
  readonly standTier: "lacquer" | "bronze" | "jade";
  readonly unlockRuleLabel: string;
  readonly loreSummary: string;
  readonly arScaleDefault: number;
}

export interface ArtifactUnlockState {
  readonly artifact: ArtifactCatalogEntry;
  readonly unlocked: boolean;
  readonly progressCurrent: number;
  readonly progressTarget: number;
}

export interface JourneyMilestone {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly current: number;
  readonly target: number;
  readonly completed: boolean;
}

export interface PostcardArchiveItem {
  readonly id: string;
  readonly kind: "story" | "province";
  readonly title: string;
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly quote: string;
  readonly createdAt: string;
}

export interface JourneyNotebookEntry {
  readonly travelerRankTitle: string;
  readonly illuminatedProvincesCount: number;
  readonly fieldStampedProvincesCount: number;
  readonly unlockedStoriesCount: number;
  readonly completedTrailsCount: number;
  readonly unlockedArtifactsCount: number;
  readonly streakDays: number;
  readonly milestones: readonly JourneyMilestone[];
  readonly regionalStamps: readonly {
    readonly region: VietnamRegionCode | "BIEN_DAO";
    readonly label: string;
    readonly stampedCount: number;
    readonly totalCount: number;
  }[];
  readonly unlockedClueLog: readonly {
    readonly trailId: string;
    readonly trailTitle: string;
    readonly order: number;
    readonly storyTitle: string;
    readonly cluePrompt: string;
  }[];
  readonly postcardArchive: readonly PostcardArchiveItem[];
}

export interface ReaderMarginaliaNote {
  readonly id: string;
  readonly kind: "dialect" | "heritage" | "geography" | "trail";
  readonly title: string;
  readonly body: string;
}

export interface MapLayerVisibility {
  readonly terrain3d: boolean;
  readonly fogOfWar: boolean;
  readonly lanternTrails: boolean;
  readonly landmarks3d: boolean;
  readonly sovereigntyLabels: boolean;
}

export const DEFAULT_MAP_LAYER_VISIBILITY: MapLayerVisibility = {
  terrain3d: true,
  fogOfWar: true,
  lanternTrails: true,
  landmarks3d: true,
  sovereigntyLabels: true,
};

/** 3 phong cách Bản đồ 2D Cổ / Bích Họa / Phác Họa Âm U đổi trực tiếp trong Cài đặt (TD-60). */
export type AntiqueMapArtStyle = "woodblock" | "inkwash" | "hybrid";

export interface AntiqueMapArtStyleMeta {
  readonly id: AntiqueMapArtStyle;
  readonly labelVi: string;
  readonly shortLabelVi: string;
  readonly subtitleVi: string;
}

export const DEFAULT_ANTIQUE_MAP_ART_STYLE: AntiqueMapArtStyle = "hybrid";

export const ANTIQUE_MAP_ART_STYLES: readonly AntiqueMapArtStyleMeta[] = [
  {
    id: "woodblock",
    labelVi: "Khắc Gỗ Cổ",
    shortLabelVi: "Khắc Gỗ",
    subtitleVi: "Hải đồ khắc đồng sắc nét, ấn triện Son Ta, rõ từng con phố",
  },
  {
    id: "inkwash",
    labelVi: "Thủy Mặc Âm U",
    shortLabelVi: "Thủy Mặc",
    subtitleVi: "Sương mực cuộn dày liêu trai, bóng phố mực than & ánh đèn dầu",
  },
  {
    id: "hybrid",
    labelVi: "Bích Họa Pha Hợp",
    shortLabelVi: "Bích Họa",
    subtitleVi: "Phố khắc nét chuẩn GPS, di tích tô màu sơn mài & sương mực ngoài rìa",
  },
] as const;

export function isAntiqueMapArtStyle(value: unknown): value is AntiqueMapArtStyle {
  return value === "woodblock" || value === "inkwash" || value === "hybrid";
}

export type LegacyAntiqueLandmarkVignetteId =
  | "cot-co-lung-cu"
  | "thac-ban-gioc"
  | "fansipan"
  | "dien-bien-phu"
  | "deo-o-quy-ho"
  | "cao-nguyen-moc-chau"
  | "ho-ba-be"
  | "ai-chi-lang"
  | "vinh-ha-long"
  | "den-hung"
  | "chua-dau"
  | "thap-rua"
  | "cau-the-huc"
  | "nha-tho-lon"
  | "o-quan-chuong"
  | "khue-van-cac"
  | "nha-hat-hai-phong"
  | "chua-keo"
  | "trang-an"
  | "thanh-nha-ho"
  | "lang-sen"
  | "nui-hong-linh"
  | "phong-nha"
  | "ngo-mon"
  | "chua-thien-mu"
  | "cau-rong"
  | "chua-cau"
  | "dao-ly-son"
  | "thap-banh-it"
  | "nha-dai-tay-nguyen"
  | "thap-ponagar"
  | "ga-da-lat"
  | "lang-gom-bien-hoa"
  | "nui-ba-den"
  | "ben-nha-rong"
  | "cho-ben-thanh"
  | "dong-sen-thap-muoi"
  | "chua-khmer"
  | "cho-noi"
  | "dinh-cau-phu-quoc"
  | "mui-ca-mau"
  | "hai-dang-hs"
  | "hai-dang-ts"
  | ExtraLandmarkVignetteId;

export type AntiqueLandmarkVignetteId = LegacyAntiqueLandmarkVignetteId | (string & {});

export interface VietnamFamousPlaceEntry {
  readonly id: string;
  readonly nameVi: string;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
  readonly summary: string;
  readonly targetZoom: number;
  readonly aliases: readonly string[];
  readonly hasVignette: boolean;
}

export type AntiquePaletteColorKey =
  | "ink"
  | "inkMuted"
  | "stroke"
  | "fillMain"
  | "fillRoof"
  | "fillAccent"
  | "fillWater"
  | "fillMoss"
  | "ember"
  | "paper"
  | "land"
  | "sea"
  | "roadMajor"
  | "roadLine"
  | "buildingFill"
  | "buildingInk"
  | "parkFill"
  | "trail"
  | "none";

export type AntiqueVignettePrimitive =
  | {
      readonly tag: "path";
      readonly d: string;
      readonly fill?: AntiquePaletteColorKey;
      readonly fillOpacity?: number | "ember";
      readonly stroke?: AntiquePaletteColorKey;
      readonly strokeWidth?: number | "sw";
      readonly strokeDasharray?: string;
      readonly strokeLinecap?: "round" | "butt" | "square";
      readonly opacity?: number;
    }
  | {
      readonly tag: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rx?: number;
      readonly fill?: AntiquePaletteColorKey;
      readonly fillOpacity?: number | "ember";
      readonly stroke?: AntiquePaletteColorKey;
      readonly strokeWidth?: number | "sw";
      readonly opacity?: number;
    }
  | {
      readonly tag: "circle";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly fill?: AntiquePaletteColorKey;
      readonly fillOpacity?: number | "ember";
      readonly stroke?: AntiquePaletteColorKey;
      readonly strokeWidth?: number | "sw";
      readonly opacity?: number;
    }
  | {
      readonly tag: "ellipse";
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
      readonly fill?: AntiquePaletteColorKey;
      readonly fillOpacity?: number | "ember";
      readonly stroke?: AntiquePaletteColorKey;
      readonly strokeWidth?: number | "sw";
      readonly strokeDasharray?: string;
      readonly opacity?: number;
    }
  | {
      readonly tag: "polygon";
      readonly points: string;
      readonly fill?: AntiquePaletteColorKey;
      readonly fillOpacity?: number | "ember";
      readonly stroke?: AntiquePaletteColorKey;
      readonly strokeWidth?: number | "sw";
      readonly opacity?: number;
    }
  | {
      readonly tag: "line";
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly stroke?: AntiquePaletteColorKey;
      readonly strokeWidth?: number | "sw";
      readonly strokeLinecap?: "round" | "butt" | "square";
      readonly opacity?: number;
    };

export interface AntiqueVignetteDrawing {
  readonly viewBox: string;
  readonly width: number;
  readonly height: number;
  readonly primitives: readonly AntiqueVignettePrimitive[];
}

export interface AntiqueLandmarkVignetteSpec {
  readonly id: AntiqueLandmarkVignetteId;
  readonly nameVi: string;
  readonly provinceCode: string;
  readonly lat: number;
  readonly lng: number;
  readonly minZoom: number;
  readonly maxZoom?: number;
  readonly priority?: number;
  readonly isSovereigntyBeacon?: boolean;
  readonly drawingId?: string;
  readonly summary?: string;
  readonly aliases?: readonly string[];
}
