import type {
  AntiqueMapArtStyle,
  ArtifactId,
  CommentItem,
  CommentZone,
  CreateStoryInput,
  DailyQuestsResponse,
  FeedStory,
  FogLightingState,
  MapLayerVisibility,
  MapProvinceCluster,
  PassportResponse,
  PostcardArchiveItem,
  ReactionType,
  ScanNearbyResponse,
  LanternTrail as SharedLanternTrail,
  LanternTrailStop as SharedLanternTrailStop,
  StoryCategory,
  StoryFull,
  StoryPreview,
  WalletBalance,
  WalletLedgerEntry,
} from "@nghe-ke/shared";
import type { CreateStoryResponse } from "../demo/demo-api";
import type { DemoTheme, MapFlyTarget, MapFocus } from "../demo/VietnamMapCanvas";

export type { AntiqueMapArtStyle, DemoTheme, MapFlyTarget, MapFocus, StoryCategory };

export type ChronicleTab = "map" | "feed" | "compose" | "passport" | "profile";
export type PassportSegment = "passport" | "pocket" | "artifacts" | "quests";
export type VietnamRegionId = "BAC" | "TRUNG" | "NAM";

export const CHRONICLE_TAB_ORDER: readonly ChronicleTab[] = [
  "map",
  "feed",
  "compose",
  "passport",
  "profile",
];

export const CHRONICLE_TAB_LABELS: Readonly<Record<ChronicleTab, string>> = {
  map: "Bản Đồ",
  feed: "Bảng Tin",
  compose: "Kể Chuyện",
  passport: "Túi Ký Ức",
  profile: "Hồ Sơ",
};

export const CHRONICLE_CANONICAL_CATEGORIES: Readonly<Record<StoryCategory, string>> = {
  CULTURE_HISTORY: "Văn hóa – Lịch sử",
  STREET_LIFE: "Chuyện phố phường",
  LEGEND_MYSTERY: "Truyền thuyết – Bí ẩn",
};

export interface StoryDistanceRow {
  readonly story: FeedStory;
  readonly distanceKm: number;
}

export interface ChronicleToast {
  readonly id: number;
  readonly kind: "gold" | "jade" | "error";
  readonly text: string;
  readonly leaving: boolean;
}

export type LanternTrailStop = SharedLanternTrailStop<FeedStory>;
export type LanternTrail = SharedLanternTrail<FeedStory>;

export interface DailyCheckinState {
  readonly currentStreak: number;
  readonly targetStreak: number;
  readonly rewardDomLua: number;
  readonly eligible: boolean;
  readonly completedToday: boolean;
  readonly claiming: boolean;
}

export interface PostcardPayload {
  readonly kind: "story" | "province";
  readonly storyId?: string;
  readonly title: string;
  readonly quote: string;
  readonly placeLabel: string;
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly categoryLabel?: string;
  readonly visitedAtLabel?: string;
}

export interface ChronicleMapStageProps {
  theme: DemoTheme;
  mapArtStyle?: AntiqueMapArtStyle;
  stories: readonly FeedStory[];
  allStories: readonly FeedStory[];
  provinceClusters: readonly MapProvinceCluster[];
  selectedProvinceCode: string;
  selectedStory: FeedStory | null;
  hoveredStoryId: string | null;
  flyTarget: MapFlyTarget | null;
  dockCollapsed: boolean;
  isMobileLayout: boolean;
  pitchEnabled: boolean;
  lightPoolsEnabled: boolean;
  reducedMotion: boolean;
  scanning: boolean;
  scanResult: ScanNearbyResponse | null;
  scanAnchorLabel: string | null;
  mapFocus: MapFocus;
  onFocusChange: (focus: MapFocus) => void;
  onVisibleStoriesChange: (storyIds: readonly string[]) => void;
  onHoverStory: (storyId: string | null) => void;
  onSelectStory: (story: FeedStory) => void;
  onOpenStoryReader: (story: FeedStory) => void;
  onSelectProvince: (
    provinceCode: string,
    coords?: { lat: number; lng: number; zoom?: number },
  ) => void;
  onSelectSovereignty: (id: string, provinceCode: string, lat: number, lng: number) => void;
  onResetOverview: () => void;
  onRequestSoftGps: () => void;
  onDismissScanResult: () => void;
  onSelectNearbyStoryId: (storyId: string) => void;
  onToggleLightPools: () => void;
  trails: readonly LanternTrail[];
  activeTrailId: string | null;
  onSelectTrail: (trailId: string | null) => void;
  mapLayers?: MapLayerVisibility;
  onChangeMapLayers?: (next: MapLayerVisibility) => void;
  onTogglePitch?: () => void;
  onOpenGazetteer?: (provinceCode: string) => void;
  onInspectArtifact?: (artifactId: ArtifactId) => void;
}

export interface ChronicleReaderStageProps {
  open: boolean;
  appTheme: DemoTheme;
  isMobileLayout: boolean;
  reducedMotion: boolean;
  selectedFeedStory: FeedStory | null;
  preview: StoryPreview | null;
  fullStory: StoryFull | null;
  nearbyNextStories: readonly StoryDistanceRow[];
  candidateStories?: readonly FeedStory[];
  activeTrail?: LanternTrail | null;
  illuminatedProvinces?: readonly string[];
  loadingPreview: boolean;
  loadingFull: boolean;
  unlockBusy: "remote" | "gps" | null;
  unlockFeedback: { kind: "info" | "error"; text: string } | null;
  domLuaBalance: number | null;
  isAuthenticated: boolean;
  comments: readonly CommentItem[];
  commentZone: CommentZone;
  loadingComments: boolean;
  postingComment: boolean;
  onClose: () => void;
  onChangeCommentZone: (zone: CommentZone) => void;
  onUnlockRemote: (storyId: string) => void;
  onUnlockGps: (story: StoryPreview) => void;
  onReact: (storyId: string, reactionType: ReactionType) => void;
  onToggleBookmark: (storyId: string, nextBookmarked: boolean) => void;
  onPostComment: (storyId: string, body: string, isSpoilerZone: boolean) => Promise<boolean>;
  onSelectNextStory: (story: FeedStory) => void;
  onOpenQuests: () => void;
  onOpenPostcard?: (payload: PostcardPayload) => void;
  onOpenGazetteer?: (provinceCode: string) => void;
}

export interface ChronicleFeedViewProps {
  theme: DemoTheme;
  stories: readonly FeedStory[];
  loading: boolean;
  selectedStoryId: string | null;
  activeProvinceCode: string;
  focusCoords: { lat: number; lng: number };
  reducedMotion?: boolean;
  dailyCheckin?: DailyCheckinState;
  onClaimDailyCheckin?: () => void;
  onSelectStory: (story: FeedStory) => void;
  onSelectProvince: (provinceCode: string) => void;
  onOpenOracle?: () => void;
}

export interface Passport34ViewProps {
  theme: DemoTheme;
  segment: PassportSegment;
  onChangeSegment: (seg: PassportSegment) => void;
  stories: readonly FeedStory[];
  wallet: WalletBalance | null;
  passport: PassportResponse | null;
  fogLighting?: FogLightingState;
  trails?: readonly LanternTrail[];
  streakDays?: number;
  reducedMotion?: boolean;
  questsData: DailyQuestsResponse | null;
  claimingQuestCode: string | null;
  onClaimQuest: (questCode: string) => void;
  onSelectStory: (story: FeedStory) => void;
  onSelectProvince: (provinceCode: string) => void;
  onGoToMap: () => void;
  onOpenPostcard?: (payload: PostcardPayload) => void;
  onOpenGazetteer?: (provinceCode: string) => void;
  initialArtifactId?: ArtifactId | null;
  onClearInitialArtifact?: () => void;
}

export interface ChronicleComposeViewProps {
  isAuthenticated: boolean;
  defaultProvinceCode: string;
  onSubmitStory: (input: CreateStoryInput) => Promise<CreateStoryResponse>;
  onDoneGoMap: () => void;
}

export interface ChronicleProfileViewProps {
  theme: DemoTheme;
  onChangeTheme: (next: DemoTheme) => void;
  mapArtStyle?: AntiqueMapArtStyle;
  onChangeMapArtStyle?: (next: AntiqueMapArtStyle) => void;
  reducedMotionPreview: boolean;
  onToggleReducedMotion: (next: boolean) => void;
  displayName: string;
  username: string;
  unlockedCount: number;
  currentStreak: number;
  wallet: WalletBalance | null;
  ledger: readonly WalletLedgerEntry[];
  passport: PassportResponse | null;
  stories?: readonly FeedStory[];
  trails?: readonly LanternTrail[];
  fogLighting?: FogLightingState;
  postcardArchive?: readonly PostcardArchiveItem[];
  onOpenPassport: () => void;
  onOpenArtifacts?: () => void;
  onOpenQuests: () => void;
}

export const VIETNAM_REGIONS: ReadonlyArray<{
  readonly id: VietnamRegionId;
  readonly label: string;
  readonly provinceCodes: readonly string[];
}> = [
  {
    id: "BAC",
    label: "Bắc Bộ",
    provinceCodes: [
      "01",
      "04",
      "08",
      "11",
      "12",
      "14",
      "15",
      "19",
      "20",
      "22",
      "24",
      "25",
      "31",
      "33",
      "37",
    ],
  },
  {
    id: "TRUNG",
    label: "Trung Bộ & Tây Nguyên",
    provinceCodes: ["38", "40", "42", "44", "46", "48", "51", "52", "56", "66", "68"],
  },
  {
    id: "NAM",
    label: "Nam Bộ",
    provinceCodes: ["75", "79", "80", "82", "86", "91", "92", "96"],
  },
];
