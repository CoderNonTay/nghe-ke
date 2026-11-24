import type { OriginDeclaration, StoryCategory, UnlockMethod } from "@nghe-ke/shared";
import type { ApiClient } from "../lib/api-client";
import type { PocketRepository, PocketStoryRecord } from "./pocket-repo";

/** Chỉ tự động tải toàn văn cho tối đa 50 truyện mở khóa gần nhất (docs/15 S3-05). */
export const POCKET_AUTO_DOWNLOAD_LIMIT = 50;
/** Giới hạn tối đa 3 request tải toàn văn song song để không nghẽn băng thông di động. */
export const POCKET_DOWNLOAD_CONCURRENCY = 3;
/** Chốt chặn số trang tối đa khi duyệt phân trang `/me/pocket` tránh vòng lặp vô hạn. */
const MAX_POCKET_PAGES = 100;

export interface PocketApiStoryMeta {
  readonly id: string;
  readonly slug?: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly origin_declaration: OriginDeclaration;
  readonly place_label: string;
  readonly ward_display_name: string;
  readonly province_code: string;
  readonly author_display_name: string;
  readonly word_count?: number;
}

export interface PocketApiItem {
  readonly story: PocketApiStoryMeta;
  readonly unlock_method: UnlockMethod;
  readonly stamp_label: string | null;
  readonly unlocked_at: string;
}

export interface PocketIdsResponse {
  readonly ids: readonly string[];
}

export interface PocketPageResponse {
  readonly items: readonly PocketApiItem[];
  readonly next_cursor: string | null;
}

export interface PocketStoryFullResponse {
  readonly id: string;
  readonly body: string;
  readonly source_note: string | null;
}

/** Hợp đồng tối thiểu gọi API cho đồng bộ Túi Ký Ức (`GET /me/pocket/ids`, `/me/pocket`, `/stories/:id/full`). */
export interface PocketSyncApi {
  getPocketIds(): Promise<PocketIdsResponse>;
  getPocketPage(cursor?: string | null): Promise<PocketPageResponse>;
  getStoryFull(storyId: string): Promise<PocketStoryFullResponse>;
}

export interface SyncPocketParams {
  readonly api: PocketSyncApi;
  readonly repo: PocketRepository;
  readonly ownerUserId: string;
  readonly isDataSaver?: boolean;
  readonly autoDownloadLimit?: number;
  readonly maxConcurrency?: number;
  readonly now?: () => Date;
}

export interface SyncPocketResult {
  readonly ok: boolean;
  readonly networkFailedAtIds: boolean;
  readonly removedCount: number;
  readonly addedMetadataCount: number;
  readonly downloadedBodyCount: number;
  readonly skippedDataSaver: boolean;
}

/** Kết nối `ApiClient` chuẩn của app với các endpoint Túi Ký Ức ở `docs/06` mục 5.2 & 5.3. */
export function createPocketSyncApi(client: ApiClient): PocketSyncApi {
  return {
    getPocketIds(): Promise<PocketIdsResponse> {
      return client.request<PocketIdsResponse>("/me/pocket/ids", {
        method: "GET",
        auth: true,
      });
    },
    getPocketPage(cursor?: string | null): Promise<PocketPageResponse> {
      const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      return client.request<PocketPageResponse>(`/me/pocket${query}`, {
        method: "GET",
        auth: true,
      });
    },
    getStoryFull(storyId: string): Promise<PocketStoryFullResponse> {
      return client.request<PocketStoryFullResponse>(`/stories/${encodeURIComponent(storyId)}/full`, {
        method: "GET",
        auth: true,
      });
    },
  };
}

function mapApiItemToRecord(
  ownerUserId: string,
  item: PocketApiItem,
  savedAtIso: string,
): PocketStoryRecord {
  return {
    storyId: item.story.id,
    ownerUserId,
    slug: item.story.slug,
    title: item.story.title,
    category: item.story.category,
    originDeclaration: item.story.origin_declaration,
    placeLabel: item.story.place_label,
    ward: item.story.ward_display_name,
    provinceCode: item.story.province_code,
    authorName: item.story.author_display_name,
    wordCount: item.story.word_count,
    body: null,
    sourceNote: null,
    unlockMethod: item.unlock_method,
    stampLabel: item.stamp_label,
    unlockedAt: item.unlocked_at,
    savedAt: savedAtIso,
    scrollPct: 0,
  };
}

async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  let nextIndex = 0;

  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) break;
      const target = items[current];
      if (target !== undefined) {
        await worker(target);
      }
    }
  });

  await Promise.all(workers);
}

/**
 * Đồng bộ Túi Ký Ức ngoại tuyến theo đúng trình tự 3 bước ở docs/15 S3-05:
 * 1. Gọi `GET /me/pocket/ids` — nếu lỗi mạng ở bước này, TUYỆT ĐỐI không xóa bất kỳ truyện nào trên máy.
 * 2. Xóa ngay mọi truyện trên máy không còn trong danh sách `ids` (nghĩa vụ pháp lý 24h cho truyện REMOVED / HIDDEN_PENDING_REVIEW).
 * 3. Tải metadata mới từ `/me/pocket` và tự tải toàn văn cho tối đa 50 truyện mở khóa gần nhất
 *    với giới hạn tối đa 3 request song song (bỏ qua tự tải toàn văn nếu đang bật tiết kiệm dữ liệu).
 */
export async function syncPocket(params: SyncPocketParams): Promise<SyncPocketResult> {
  const {
    api,
    repo,
    ownerUserId,
    isDataSaver = false,
    autoDownloadLimit = POCKET_AUTO_DOWNLOAD_LIMIT,
    maxConcurrency = POCKET_DOWNLOAD_CONCURRENCY,
    now = () => new Date(),
  } = params;

  // Bước 1: Lấy danh sách đầy đủ mã truyện đang đọc được
  let serverIds: readonly string[];
  try {
    const response = await api.getPocketIds();
    if (!response || !Array.isArray(response.ids)) {
      return {
        ok: false,
        networkFailedAtIds: true,
        removedCount: 0,
        addedMetadataCount: 0,
        downloadedBodyCount: 0,
        skippedDataSaver: false,
      };
    }
    serverIds = response.ids.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    // Mất mạng ở bước 1: giữ nguyên toàn bộ dữ liệu ngoại tuyến đang có
    return {
      ok: false,
      networkFailedAtIds: true,
      removedCount: 0,
      addedMetadataCount: 0,
      downloadedBodyCount: 0,
      skippedDataSaver: false,
    };
  }

  // Bước 2: Xóa truyện không còn trong danh sách server (nghĩa vụ pháp lý 24h)
  const serverIdSet = new Set(serverIds);
  const localBefore = repo.listStories(ownerUserId);
  const toRemoveIds = localBefore
    .filter((story) => !serverIdSet.has(story.storyId))
    .map((story) => story.storyId);
  const removedCount = repo.removeStories(toRemoveIds, ownerUserId);

  // Bước 3a: Nạp metadata mới cho các truyện có trên server mà máy chưa có
  const localIds = new Set(repo.listStories(ownerUserId).map((story) => story.storyId));
  const missingIds = new Set(serverIds.filter((id) => !localIds.has(id)));
  let addedMetadataCount = 0;

  if (missingIds.size > 0) {
    let cursor: string | null = null;
    const seenCursors = new Set<string>();
    const fetchedRecords: PocketStoryRecord[] = [];
    const savedAtIso = now().toISOString();

    for (let pageIndex = 0; pageIndex < MAX_POCKET_PAGES; pageIndex += 1) {
      let page: PocketPageResponse;
      try {
        page = await api.getPocketPage(cursor);
      } catch {
        break;
      }

      for (const item of page.items) {
        if (!serverIdSet.has(item.story.id)) continue;
        if (missingIds.has(item.story.id)) {
          missingIds.delete(item.story.id);
          addedMetadataCount += 1;
        }
        fetchedRecords.push(mapApiItemToRecord(ownerUserId, item, savedAtIso));
      }

      if (missingIds.size === 0) {
        break;
      }

      if (!page.next_cursor || seenCursors.has(page.next_cursor)) {
        break;
      }
      seenCursors.add(page.next_cursor);
      cursor = page.next_cursor;
    }

    if (fetchedRecords.length > 0) {
      repo.saveStories(fetchedRecords);
    }
  }

  // Bước 3b: Tự tải toàn văn cho tối đa 50 truyện mở khóa gần nhất (trừ khi bật tiết kiệm dữ liệu)
  if (isDataSaver) {
    return {
      ok: true,
      networkFailedAtIds: false,
      removedCount,
      addedMetadataCount,
      downloadedBodyCount: 0,
      skippedDataSaver: true,
    };
  }

  const orderedStories = repo.listStories(ownerUserId);
  const recentWindow = orderedStories.slice(0, Math.max(0, autoDownloadLimit));
  const pendingDownloads = recentWindow.filter((story) => story.body === null);
  let downloadedBodyCount = 0;

  await runWithConcurrency(pendingDownloads, maxConcurrency, async (story) => {
    try {
      const full = await api.getStoryFull(story.storyId);
      if (typeof full.body !== "string") return;
      repo.saveStory({
        ...story,
        body: full.body,
        sourceNote: full.source_note ?? null,
        savedAt: now().toISOString(),
      });
      downloadedBodyCount += 1;
    } catch {
      // Lỗi tải lẻ từng truyện không làm hỏng các lượt tải khác
    }
  });

  return {
    ok: true,
    networkFailedAtIds: false,
    removedCount,
    addedMetadataCount,
    downloadedBodyCount,
    skippedDataSaver: false,
  };
}

/** Tải tay toàn văn 1 truyện (dùng cho truyện ngoài top 50 hoặc khi người dùng bật tiết kiệm dữ liệu). */
export async function downloadSinglePocketStory(params: {
  readonly api: Pick<PocketSyncApi, "getStoryFull">;
  readonly repo: PocketRepository;
  readonly ownerUserId: string;
  readonly storyId: string;
  readonly now?: () => Date;
}): Promise<PocketStoryRecord | null> {
  const { api, repo, ownerUserId, storyId, now = () => new Date() } = params;
  const existing = repo.getStory(ownerUserId, storyId);
  if (existing === null) return null;

  const full = await api.getStoryFull(storyId);
  const updated: PocketStoryRecord = {
    ...existing,
    body: full.body,
    sourceNote: full.source_note ?? null,
    savedAt: now().toISOString(),
  };
  repo.saveStory(updated);
  return updated;
}
