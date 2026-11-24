import {
  type LocationType,
  type OriginDeclaration,
  type StoryCategory,
  VALID_PROVINCE_CODES,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { type AuthStore, authStore as defaultAuthStore } from "../../lib/auth-store";
import {
  type AppStorage,
  createMemoryKeyValueStore,
  createStorage,
} from "../../lib/key-value-storage";

/** Chu kỳ tự động lưu nháp trên máy (5 giây, docs/15 S4-02). */
export const COMPOSE_DRAFT_AUTOSAVE_INTERVAL_MS = 5_000;
export const COMPOSE_DRAFT_OWNERS_INDEX_KEY = "ngheke.compose.draft.owners.v1";
export const COMPOSE_DRAFT_KEY_PREFIX = "ngheke.compose.draft.v1:";

export type ComposeStep = 1 | 2 | 3;

export interface StoryComposeDraftInput {
  readonly step: ComposeStep;
  readonly provinceCode: string;
  readonly wardDisplayName: string;
  readonly placeLabel: string;
  readonly locationType: LocationType;
  readonly lat: number;
  readonly lng: number;
  readonly isWardUrban: boolean;
  readonly originDeclaration: OriginDeclaration;
  readonly sourceNote: string;
  readonly category: StoryCategory;
  readonly title: string;
  readonly bodyContent: string;
}

export interface StoryComposeDraft extends StoryComposeDraftInput {
  readonly version: 1;
  readonly updatedAt: string;
}

export interface ComposeDraftStore {
  loadDraft(ownerUserId?: string | null): StoryComposeDraft | null;
  saveDraft(draft: StoryComposeDraftInput, ownerUserId?: string | null): StoryComposeDraft;
  hasDraft(ownerUserId?: string | null): boolean;
  clearDraft(ownerUserId?: string | null): void;
  clearAll(): void;
  dispose(): void;
}

export interface CreateComposeDraftStoreOptions {
  readonly authStore?: AuthStore;
  readonly registerOnAuthLogout?: boolean;
  readonly now?: () => Date;
}

const DEFAULT_PROVINCE = VIETNAM_PROVINCES[0] ?? {
  code: "01",
  name: "Hà Nội",
  unitType: "THANH_PHO" as const,
  mergedFrom: null,
  centerLat: 21.0285,
  centerLng: 105.8542,
};

const VALID_STEPS = new Set<number>([1, 2, 3]);
const VALID_LOCATION_TYPES = new Set<string>(["PUBLIC_LANDMARK", "FUZZY_ZONE"]);
const VALID_ORIGINS = new Set<string>(["REAL_HISTORICAL", "ORAL_FOLKLORE", "INSPIRED_FICTION"]);
const VALID_CATEGORIES = new Set<string>(["CULTURE_HISTORY", "STREET_LIFE", "LEGEND_MYSTERY"]);

function resolveOwnerBucket(ownerUserId?: string | null): string {
  if (typeof ownerUserId === "string" && ownerUserId.trim().length > 0) {
    return ownerUserId.trim();
  }
  return "guest";
}

function draftKey(ownerBucket: string): string {
  return `${COMPOSE_DRAFT_KEY_PREFIX}${ownerBucket}`;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStoryComposeDraft(value: unknown): value is StoryComposeDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return (
    r.version === 1 &&
    typeof r.step === "number" &&
    VALID_STEPS.has(r.step) &&
    typeof r.provinceCode === "string" &&
    VALID_PROVINCE_CODES.has(r.provinceCode) &&
    typeof r.wardDisplayName === "string" &&
    typeof r.placeLabel === "string" &&
    typeof r.locationType === "string" &&
    VALID_LOCATION_TYPES.has(r.locationType) &&
    typeof r.lat === "number" &&
    Number.isFinite(r.lat) &&
    typeof r.lng === "number" &&
    Number.isFinite(r.lng) &&
    typeof r.isWardUrban === "boolean" &&
    typeof r.originDeclaration === "string" &&
    VALID_ORIGINS.has(r.originDeclaration) &&
    typeof r.sourceNote === "string" &&
    typeof r.category === "string" &&
    VALID_CATEGORIES.has(r.category) &&
    typeof r.title === "string" &&
    typeof r.bodyContent === "string" &&
    typeof r.updatedAt === "string"
  );
}

/** Khởi tạo bản nháp trắng cho trình soạn thảo 3 bước (mặc định tâm Hà Nội từ danh mục 34 tỉnh/thành). */
export function createEmptyComposeDraft(): StoryComposeDraftInput {
  return {
    step: 1,
    provinceCode: DEFAULT_PROVINCE.code,
    wardDisplayName: "",
    placeLabel: "",
    locationType: "FUZZY_ZONE",
    lat: DEFAULT_PROVINCE.centerLat,
    lng: DEFAULT_PROVINCE.centerLng,
    isWardUrban: true,
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: "",
    category: "CULTURE_HISTORY",
    title: "",
    bodyContent: "",
  };
}

/** Kiểm tra bản nháp có dữ liệu người dùng thực sự đã nhập hay chưa để quyết định hỏi khôi phục. */
export function isDraftMeaningful(draft: StoryComposeDraftInput | null | undefined): boolean {
  if (!draft) return false;
  return (
    draft.title.trim().length > 0 ||
    draft.bodyContent.trim().length > 0 ||
    draft.placeLabel.trim().length > 0 ||
    draft.wardDisplayName.trim().length > 0 ||
    draft.sourceNote.trim().length > 0
  );
}

/**
 * Kho lưu bản nháp 3 bước trên MMKV / `AppStorage` (docs/15 S4-02).
 * - Khôi phục đầy đủ khi người dùng đóng và mở lại app.
 * - Xóa ngay khi gửi bài thành công hoặc khi tài khoản đăng xuất (`registerLogoutCleanup`).
 */
export function createComposeDraftStore(
  appStorage: AppStorage = createStorage(createMemoryKeyValueStore()),
  options: CreateComposeDraftStoreOptions = {},
): ComposeDraftStore {
  const targetAuthStore = options.authStore ?? defaultAuthStore;
  const registerOnAuthLogout = options.registerOnAuthLogout ?? true;
  const now = options.now ?? (() => new Date());

  function readBuckets(): string[] {
    return appStorage.getJson<string[]>(COMPOSE_DRAFT_OWNERS_INDEX_KEY, [], isStringArray);
  }

  function writeBuckets(buckets: readonly string[]): void {
    if (buckets.length === 0) {
      appStorage.remove(COMPOSE_DRAFT_OWNERS_INDEX_KEY);
      return;
    }
    appStorage.setJson(COMPOSE_DRAFT_OWNERS_INDEX_KEY, Array.from(new Set(buckets)));
  }

  const store: ComposeDraftStore = {
    loadDraft(ownerUserId?: string | null): StoryComposeDraft | null {
      const bucket = resolveOwnerBucket(ownerUserId);
      const parsed = appStorage.getJson<StoryComposeDraft, null>(
        draftKey(bucket),
        null,
        isStoryComposeDraft,
      );
      if (parsed === null || !isDraftMeaningful(parsed)) {
        return null;
      }
      return parsed;
    },

    saveDraft(draft: StoryComposeDraftInput, ownerUserId?: string | null): StoryComposeDraft {
      const bucket = resolveOwnerBucket(ownerUserId);
      const record: StoryComposeDraft = {
        ...draft,
        version: 1,
        updatedAt: now().toISOString(),
      };
      appStorage.setJson(draftKey(bucket), record);

      const buckets = readBuckets();
      if (!buckets.includes(bucket)) {
        writeBuckets([...buckets, bucket]);
      }
      return record;
    },

    hasDraft(ownerUserId?: string | null): boolean {
      return store.loadDraft(ownerUserId) !== null;
    },

    clearDraft(ownerUserId?: string | null): void {
      const bucket = resolveOwnerBucket(ownerUserId);
      appStorage.remove(draftKey(bucket));
      writeBuckets(readBuckets().filter((item) => item !== bucket));
    },

    clearAll(): void {
      const buckets = readBuckets();
      for (const bucket of buckets) {
        appStorage.remove(draftKey(bucket));
      }
      appStorage.remove(draftKey("guest"));
      appStorage.remove(COMPOSE_DRAFT_OWNERS_INDEX_KEY);
    },

    dispose(): void {
      unregisterCleanup?.();
    },
  };

  const unregisterCleanup = registerOnAuthLogout
    ? targetAuthStore.registerLogoutCleanup(() => {
        store.clearAll();
      })
    : null;

  return store;
}
