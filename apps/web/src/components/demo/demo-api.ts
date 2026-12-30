import type {
  AuthResult,
  ClaimQuestResponse,
  CommentItem,
  CommentPage,
  CommentZone,
  CreateStoryInput,
  DailyQuestsResponse,
  FeedPage,
  FeedStory,
  MapClustersResponse,
  PassportResponse,
  ReactionResult,
  ReactionType,
  RemoteUnlockResponse,
  ScanNearbyResponse,
  StoryFull,
  StoryPreview,
  UnlockResult,
  WalletBalance,
  WalletLedgerPage,
} from "@nghe-ke/shared";

export const DEFAULT_DEMO_API_BASE = "http://localhost:4000/api/v1";
export const DEMO_REVIEWER_EMAIL = "reviewer@ngheke.vn";
export const DEFAULT_DEMO_REVIEW_CODE = "NGHEKE-DEMO-2026";

export interface DemoApiErrorDetails {
  readonly code: string;
  readonly message: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;
}

export class DemoApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(info: DemoApiErrorDetails) {
    super(info.message);
    this.name = "DemoApiError";
    this.code = info.code;
    this.status = info.status;
    this.details = info.details;
  }
}

export function resolveDemoApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const raw = configured && configured.length > 0 ? configured : DEFAULT_DEMO_API_BASE;
  return raw.replace(/\/+$/, "");
}

export function resolveDemoReviewCode(): string {
  const configured = process.env.NEXT_PUBLIC_DEMO_REVIEW_CODE?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_DEMO_REVIEW_CODE;
}

export function generateIdempotencyKey(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const DEMO_SESSION_STORAGE_KEY = "ngheke_demo_session_v1";
const DEMO_SESSION_DEFAULT_TTL_MS = 13 * 60 * 1000;

interface CachedDemoSessionRecord {
  readonly session: AuthResult;
  readonly expiresAtMs: number;
}

function readCachedDemoSession(): AuthResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedDemoSessionRecord>;
    if (
      !parsed ||
      typeof parsed.expiresAtMs !== "number" ||
      parsed.expiresAtMs <= Date.now() ||
      !parsed.session ||
      typeof parsed.session.access_token !== "string" ||
      parsed.session.access_token.length === 0
    ) {
      window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed.session;
  } catch {
    return null;
  }
}

function writeCachedDemoSession(session: AuthResult): void {
  if (typeof window === "undefined") return;
  try {
    const record: CachedDemoSessionRecord = {
      session,
      expiresAtMs: Date.now() + DEMO_SESSION_DEFAULT_TTL_MS,
    };
    window.sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

export function clearCachedDemoSession(): void {
  cachedFreshToken = null;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
  } catch {
    // Bỏ qua
  }
}

let cachedFreshToken: string | null = null;
let reloginInFlight: Promise<string | null> | null = null;

async function renewDemoSessionToken(): Promise<string | null> {
  if (reloginInFlight) return reloginInFlight;
  reloginInFlight = (async () => {
    try {
      const baseUrl = resolveDemoApiBaseUrl();
      const res = await fetch(`${baseUrl}/auth/reviewer-login`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: DEMO_REVIEWER_EMAIL,
          code: resolveDemoReviewCode(),
          device_label: "Nghe Kể Web Demo",
        }),
      });
      if (!res.ok) {
        clearCachedDemoSession();
        return null;
      }
      const data = (await res.json()) as Partial<AuthResult>;
      if (typeof data.access_token === "string" && data.access_token.length > 0) {
        cachedFreshToken = data.access_token;
        if (data.user) {
          writeCachedDemoSession(data as AuthResult);
        }
        return data.access_token;
      }
      clearCachedDemoSession();
      return null;
    } catch {
      return null;
    } finally {
      reloginInFlight = null;
    }
  })();
  return reloginInFlight;
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    token?: string | null;
    body?: unknown;
    idempotencyKey?: string;
    signal?: AbortSignal;
    _retriedAuth?: boolean;
  } = {},
): Promise<T> {
  const baseUrl = resolveDemoApiBaseUrl();
  const effectiveToken = options.token ? (cachedFreshToken ?? options.token) : null;
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    throw new DemoApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message:
        err instanceof Error && err.name === "AbortError"
          ? "Yêu cầu đã bị hủy."
          : `Không kết nối được tới máy chủ API (${baseUrl}). Hãy chắc chắn backend Nghe Kể đang chạy ở cổng 4000.`,
    });
  }

  // Tự động làm mới phiên Demo 1 lần duy nhất (single-flight) khi access token hết hạn 15 phút
  if (
    response.status === 401 &&
    options.token &&
    !options._retriedAuth &&
    path !== "/auth/reviewer-login"
  ) {
    const freshToken = await renewDemoSessionToken();
    if (freshToken) {
      return apiRequest<T>(path, { ...options, token: freshToken, _retriedAuth: true });
    }
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errObj =
      parsed && typeof parsed === "object" && "error" in parsed
        ? ((parsed as { error?: Record<string, unknown> }).error ?? {})
        : {};
    const code = typeof errObj.code === "string" ? errObj.code : `HTTP_${response.status}`;
    const message =
      typeof errObj.message === "string" && errObj.message.trim().length > 0
        ? errObj.message
        : `Máy chủ trả lỗi HTTP ${response.status}.`;
    const details =
      errObj.details && typeof errObj.details === "object"
        ? (errObj.details as Record<string, unknown>)
        : undefined;
    throw new DemoApiError({ code, message, status: response.status, details });
  }

  return parsed as T;
}

export async function loginDemoReviewer(): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>("/auth/reviewer-login", {
    method: "POST",
    body: {
      email: DEMO_REVIEWER_EMAIL,
      code: resolveDemoReviewCode(),
      device_label: "Nghe Kể Web Demo",
    },
  });
  cachedFreshToken = result.access_token;
  writeCachedDemoSession(result);
  return result;
}

/**
 * Tái sử dụng phiên demo còn hạn trong `sessionStorage` để tải lại trang nhiều lần không gọi lặp
 * `/auth/reviewer-login` gây chạm giới hạn tần suất (429). Tự làm mới khi hết hạn hoặc lỗi 401.
 */
export async function getOrCreateDemoSession(options?: {
  forceRefresh?: boolean;
}): Promise<AuthResult> {
  if (!options?.forceRefresh) {
    const cached = readCachedDemoSession();
    if (cached) {
      cachedFreshToken = cached.access_token;
      return cached;
    }
  } else {
    clearCachedDemoSession();
  }
  return loginDemoReviewer();
}

export async function fetchMapClusters(
  params: {
    bbox: string;
    zoom: number;
    category?: string | null;
    sort?: "hot" | "new";
  },
  token?: string | null,
): Promise<MapClustersResponse> {
  const qs = new URLSearchParams({
    bbox: params.bbox,
    zoom: String(params.zoom),
  });
  if (params.category) qs.set("category", params.category);
  if (params.sort) qs.set("sort", params.sort);
  return apiRequest<MapClustersResponse>(`/map/clusters?${qs.toString()}`, { token });
}

export async function fetchAllTrendingFeedStories(
  token?: string | null,
): Promise<FeedStory[]> {
  const all: FeedStory[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;

  for (let page = 0; page < 12; page += 1) {
    const qs = new URLSearchParams({ tab: "trending", limit: "50" });
    if (cursor) qs.set("cursor", cursor);
    const data = await apiRequest<FeedPage>(`/feed?${qs.toString()}`, { token });
    for (const item of data.items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        all.push(item);
      }
    }
    if (!data.next_cursor || data.items.length === 0) break;
    cursor = data.next_cursor;
  }

  return all;
}

export async function fetchStoryPreview(
  idOrSlug: string,
  token?: string | null,
): Promise<StoryPreview> {
  return apiRequest<StoryPreview>(`/stories/${encodeURIComponent(idOrSlug)}/preview`, { token });
}

export async function fetchStoryFull(storyId: string, token: string): Promise<StoryFull> {
  return apiRequest<StoryFull>(`/stories/${encodeURIComponent(storyId)}/full`, { token });
}

export async function unlockStoryRemote(
  storyId: string,
  token: string,
): Promise<RemoteUnlockResponse> {
  return apiRequest<RemoteUnlockResponse>("/unlocks/remote", {
    method: "POST",
    token,
    idempotencyKey: generateIdempotencyKey(),
    body: {
      story_id: storyId,
      method: "DOM_LUA",
    },
  });
}

export async function unlockStoryGps(
  payload: { story_id: string; lat: number; lng: number; accuracy_m?: number },
  token: string,
): Promise<UnlockResult> {
  return apiRequest<UnlockResult>("/unlocks/gps", {
    method: "POST",
    token,
    idempotencyKey: generateIdempotencyKey(),
    body: {
      story_id: payload.story_id,
      lat: payload.lat,
      lng: payload.lng,
      accuracy_m: payload.accuracy_m ?? 12,
      is_mock: false,
    },
  });
}

export async function scanNearbyStories(
  payload: { lat: number; lng: number; accuracy_m?: number },
  token: string,
): Promise<ScanNearbyResponse> {
  return apiRequest<ScanNearbyResponse>("/unlocks/scan-nearby", {
    method: "POST",
    token,
    body: {
      lat: payload.lat,
      lng: payload.lng,
      accuracy_m: payload.accuracy_m ?? 12,
      is_mock: false,
    },
  });
}

export async function fetchWalletBalance(token: string): Promise<WalletBalance> {
  return apiRequest<WalletBalance>("/wallet", { token });
}

export async function fetchWalletLedger(token: string, limit = 25): Promise<WalletLedgerPage> {
  return apiRequest<WalletLedgerPage>(`/wallet/ledger?limit=${limit}`, { token });
}

export async function fetchDailyQuests(token: string): Promise<DailyQuestsResponse> {
  return apiRequest<DailyQuestsResponse>("/quests/daily", { token });
}

export async function claimDailyQuest(
  questCode: string,
  token: string,
): Promise<ClaimQuestResponse> {
  return apiRequest<ClaimQuestResponse>(`/quests/${encodeURIComponent(questCode)}/claim`, {
    method: "POST",
    token,
    idempotencyKey: generateIdempotencyKey(),
    body: {},
  });
}

export async function fetchMyPassport(token: string): Promise<PassportResponse> {
  return apiRequest<PassportResponse>("/me/passport", { token });
}

export async function setStoryReaction(
  storyId: string,
  reactionType: ReactionType,
  token: string,
): Promise<ReactionResult> {
  return apiRequest<ReactionResult>(`/stories/${encodeURIComponent(storyId)}/reaction`, {
    method: "PUT",
    token,
    body: { reaction_type: reactionType },
  });
}

export async function removeStoryReaction(
  storyId: string,
  token: string,
): Promise<ReactionResult> {
  return apiRequest<ReactionResult>(`/stories/${encodeURIComponent(storyId)}/reaction`, {
    method: "DELETE",
    token,
  });
}

export async function toggleStoryBookmark(
  storyId: string,
  bookmarked: boolean,
  token: string,
): Promise<{ ok: true; bookmarked: boolean }> {
  return apiRequest<{ ok: true; bookmarked: boolean }>(
    `/stories/${encodeURIComponent(storyId)}/bookmark`,
    {
      method: bookmarked ? "PUT" : "DELETE",
      token,
    },
  );
}

export async function fetchStoryComments(
  storyId: string,
  zone: CommentZone,
  token?: string | null,
): Promise<CommentPage> {
  return apiRequest<CommentPage>(
    `/stories/${encodeURIComponent(storyId)}/comments?zone=${encodeURIComponent(zone)}&limit=30`,
    { token },
  );
}

export async function postStoryComment(
  storyId: string,
  body: string,
  isSpoilerZone: boolean,
  token: string,
): Promise<CommentItem> {
  return apiRequest<CommentItem>(`/stories/${encodeURIComponent(storyId)}/comments`, {
    method: "POST",
    token,
    idempotencyKey: generateIdempotencyKey(),
    body: {
      body,
      is_spoiler_zone: isSpoilerZone,
    },
  });
}

import type { StoryAssistRequest, StoryAssistResponse } from "./demo-story-assist-types";

export interface CreateStoryResponse {
  readonly id: string;
  readonly job_id: string | null;
  readonly status: string;
}

export async function submitNewStory(
  input: CreateStoryInput,
  token: string,
): Promise<CreateStoryResponse> {
  return apiRequest<CreateStoryResponse>("/stories", {
    method: "POST",
    token,
    idempotencyKey: generateIdempotencyKey(),
    body: input,
  });
}

export async function requestDemoStoryAssist(
  input: StoryAssistRequest,
  signal?: AbortSignal,
): Promise<StoryAssistResponse> {
  let response: Response;
  try {
    response = await fetch("/api/demo-story-assist", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal,
    });
  } catch (err) {
    throw new DemoApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message:
        err instanceof Error && err.name === "AbortError"
          ? "Yêu cầu trợ lý đã bị hủy."
          : "Không kết nối được tới trợ lý viết truyện nội bộ. Bạn vẫn có thể tự soạn bài bình thường.",
    });
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errObj =
      parsed && typeof parsed === "object" && "error" in parsed
        ? ((parsed as { error?: Record<string, unknown> }).error ?? {})
        : {};
    const code = typeof errObj.code === "string" ? errObj.code : `HTTP_${response.status}`;
    const message =
      typeof errObj.message === "string" && errObj.message.trim().length > 0
        ? errObj.message
        : "Trợ lý viết truyện tạm thời chưa phản hồi. Hãy thử lại sau giây lát.";
    throw new DemoApiError({ code, message, status: response.status });
  }

  return parsed as StoryAssistResponse;
}
