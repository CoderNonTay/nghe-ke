import type { OriginDeclaration, StoryCategory, UnlockMethod } from "@nghe-ke/shared";
import { type AuthStore, authStore as defaultAuthStore } from "../lib/auth-store";
import {
  type AppStorage,
  createMemoryKeyValueStore,
  createStorage,
} from "../lib/key-value-storage";

export const POCKET_OWNERS_INDEX_KEY = "ngheke.pocket.owners.v1";
export const POCKET_STORIES_KEY_PREFIX = "ngheke.pocket.stories.v1:";

/**
 * Bản ghi truyện trong Túi Ký Ức ngoại tuyến (docs/15 S3-05).
 * Phân vùng chặt theo `ownerUserId` để không bao giờ lộ truyện giữa các tài khoản trên máy dùng chung.
 */
export interface PocketStoryRecord {
  readonly storyId: string;
  readonly ownerUserId: string;
  readonly slug?: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly originDeclaration: OriginDeclaration;
  readonly placeLabel: string;
  readonly ward: string;
  readonly provinceCode: string;
  readonly authorName: string;
  readonly wordCount?: number;
  readonly body: string | null;
  readonly sourceNote: string | null;
  readonly unlockMethod: UnlockMethod;
  readonly stampLabel: string | null;
  readonly unlockedAt: string;
  readonly savedAt: string;
  readonly scrollPct: number;
}

export interface PocketRepository {
  saveStory(story: PocketStoryRecord): void;
  saveStories(stories: readonly PocketStoryRecord[]): void;
  getStory(ownerUserId: string, storyId: string): PocketStoryRecord | null;
  listStories(ownerUserId: string): PocketStoryRecord[];
  updateScrollPct(ownerUserId: string, storyId: string, scrollPct: number): void;
  /** Xóa danh sách mã truyện khỏi bộ nhớ ngoại tuyến (bước pháp lý 24h khi truyện bị gỡ/tạm ẩn). */
  removeStories(ids: readonly string[], ownerUserId?: string): number;
  clearOwner(ownerUserId: string): void;
  clearAll(): void;
  /** Gỡ đăng ký cleanup hook khi không còn sử dụng (chủ yếu dùng trong unit test). */
  dispose(): void;
}

export interface CreatePocketRepositoryOptions {
  readonly authStore?: AuthStore;
  readonly registerOnAuthLogout?: boolean;
}

function ownerStorageKey(ownerUserId: string): string {
  return `${POCKET_STORIES_KEY_PREFIX}${ownerUserId}`;
}

function clampScrollPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPocketStoryRecord(value: unknown): value is PocketStoryRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.storyId === "string" &&
    r.storyId.length > 0 &&
    typeof r.ownerUserId === "string" &&
    r.ownerUserId.length > 0 &&
    typeof r.title === "string" &&
    typeof r.category === "string" &&
    typeof r.originDeclaration === "string" &&
    typeof r.placeLabel === "string" &&
    typeof r.ward === "string" &&
    typeof r.provinceCode === "string" &&
    typeof r.authorName === "string" &&
    (r.body === null || typeof r.body === "string") &&
    (r.sourceNote === null || typeof r.sourceNote === "string") &&
    typeof r.unlockMethod === "string" &&
    (r.stampLabel === null || typeof r.stampLabel === "string") &&
    typeof r.unlockedAt === "string" &&
    typeof r.savedAt === "string" &&
    typeof r.scrollPct === "number"
  );
}

function isPocketRecordArray(value: unknown): value is PocketStoryRecord[] {
  return Array.isArray(value) && value.every(isPocketStoryRecord);
}

function sortByUnlockedDesc(stories: PocketStoryRecord[]): PocketStoryRecord[] {
  return [...stories].sort((a, b) => {
    const timeDiff = Date.parse(b.unlockedAt) - Date.parse(a.unlockedAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
    return b.unlockedAt.localeCompare(a.unlockedAt);
  });
}

/**
 * Tạo kho Túi Ký Ức bền vững trên `AppStorage` (MMKV v4 ở runtime, memory store trong test)
 * và tự động đăng ký dọn sạch toàn bộ dữ liệu khi `authStore.logout()` chạy (docs/15 S3-05).
 */
export function createPocketRepository(
  appStorage: AppStorage = createStorage(createMemoryKeyValueStore()),
  options: CreatePocketRepositoryOptions = {},
): PocketRepository {
  const targetAuthStore = options.authStore ?? defaultAuthStore;
  const registerOnAuthLogout = options.registerOnAuthLogout ?? true;

  function readOwners(): string[] {
    return appStorage.getJson<string[]>(POCKET_OWNERS_INDEX_KEY, [], isStringArray);
  }

  function writeOwners(owners: readonly string[]): void {
    if (owners.length === 0) {
      appStorage.remove(POCKET_OWNERS_INDEX_KEY);
      return;
    }
    appStorage.setJson(POCKET_OWNERS_INDEX_KEY, Array.from(new Set(owners)));
  }

  function readOwnerStories(ownerUserId: string): PocketStoryRecord[] {
    const key = ownerStorageKey(ownerUserId);
    const items = appStorage.getJson<PocketStoryRecord[]>(key, [], isPocketRecordArray);
    return items.filter((item) => item.ownerUserId === ownerUserId);
  }

  function writeOwnerStories(ownerUserId: string, stories: readonly PocketStoryRecord[]): void {
    const key = ownerStorageKey(ownerUserId);
    const owners = readOwners();

    if (stories.length === 0) {
      appStorage.remove(key);
      writeOwners(owners.filter((id) => id !== ownerUserId));
      return;
    }

    appStorage.setJson(key, stories);
    if (!owners.includes(ownerUserId)) {
      writeOwners([...owners, ownerUserId]);
    }
  }

  function mergeStory(
    existing: PocketStoryRecord | undefined,
    incoming: PocketStoryRecord,
  ): PocketStoryRecord {
    const preservedBody = incoming.body !== null ? incoming.body : (existing?.body ?? null);
    const preservedSourceNote =
      incoming.sourceNote !== null ? incoming.sourceNote : (existing?.sourceNote ?? null);
    const mergedScroll = Math.max(
      existing ? clampScrollPct(existing.scrollPct) : 0,
      clampScrollPct(incoming.scrollPct),
    );

    return {
      ...existing,
      ...incoming,
      body: preservedBody,
      sourceNote: preservedSourceNote,
      scrollPct: mergedScroll,
    };
  }

  const repo: PocketRepository = {
    saveStory(story: PocketStoryRecord): void {
      repo.saveStories([story]);
    },

    saveStories(stories: readonly PocketStoryRecord[]): void {
      if (stories.length === 0) return;

      const byOwner = new Map<string, PocketStoryRecord[]>();
      for (const story of stories) {
        if (!story.ownerUserId || !story.storyId) continue;
        const list = byOwner.get(story.ownerUserId) ?? [];
        list.push(story);
        byOwner.set(story.ownerUserId, list);
      }

      for (const [ownerUserId, incomingList] of byOwner.entries()) {
        const existingMap = new Map(
          readOwnerStories(ownerUserId).map((item) => [item.storyId, item]),
        );

        for (const incoming of incomingList) {
          existingMap.set(incoming.storyId, mergeStory(existingMap.get(incoming.storyId), incoming));
        }

        writeOwnerStories(ownerUserId, sortByUnlockedDesc(Array.from(existingMap.values())));
      }
    },

    getStory(ownerUserId: string, storyId: string): PocketStoryRecord | null {
      const found = readOwnerStories(ownerUserId).find((item) => item.storyId === storyId);
      return found ?? null;
    },

    listStories(ownerUserId: string): PocketStoryRecord[] {
      return sortByUnlockedDesc(readOwnerStories(ownerUserId));
    },

    updateScrollPct(ownerUserId: string, storyId: string, scrollPct: number): void {
      const stories = readOwnerStories(ownerUserId);
      let changed = false;
      const updated = stories.map((story) => {
        if (story.storyId !== storyId) return story;
        const nextPct = Math.max(clampScrollPct(story.scrollPct), clampScrollPct(scrollPct));
        if (nextPct === story.scrollPct) return story;
        changed = true;
        return { ...story, scrollPct: nextPct };
      });
      if (changed) {
        writeOwnerStories(ownerUserId, updated);
      }
    },

    removeStories(ids: readonly string[], ownerUserId?: string): number {
      if (ids.length === 0) return 0;
      const removeSet = new Set(ids);
      const targetOwners = ownerUserId !== undefined ? [ownerUserId] : readOwners();
      let removedCount = 0;

      for (const owner of targetOwners) {
        const current = readOwnerStories(owner);
        const remaining = current.filter((item) => {
          if (removeSet.has(item.storyId)) {
            removedCount += 1;
            return false;
          }
          return true;
        });
        if (remaining.length !== current.length) {
          writeOwnerStories(owner, remaining);
        }
      }

      return removedCount;
    },

    clearOwner(ownerUserId: string): void {
      writeOwnerStories(ownerUserId, []);
    },

    clearAll(): void {
      const owners = readOwners();
      for (const owner of owners) {
        appStorage.remove(ownerStorageKey(owner));
      }
      appStorage.remove(POCKET_OWNERS_INDEX_KEY);
    },

    dispose(): void {
      unregisterCleanup?.();
    },
  };

  const unregisterCleanup = registerOnAuthLogout
    ? targetAuthStore.registerLogoutCleanup(() => {
        repo.clearAll();
      })
    : null;

  return repo;
}
