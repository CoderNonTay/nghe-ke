import {
  buildLanternTrails,
  computeFogLightingState,
  type PassportResponse,
  type PocketIdsResponse,
  type ReadingProgressResponse,
  type RemoteUnlockResponse,
  type RetentionPassportEntry,
  type RetentionStoryInput,
  type UnlockMethod,
  type UnlockResult,
} from "@nghe-ke/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TactilePressable } from "../../src/components/TactilePressable";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { requireAuth } from "../../src/features/auth/requireAuth";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { TwoTierComments } from "../../src/features/comments/TwoTierComments";
import { ProvinceGazetteerSheet } from "../../src/features/gazetteer/ProvinceGazetteerSheet";
import { LocationBlockedSheet } from "../../src/features/location/LocationBlockedSheet";
import { LocationRationaleSheet } from "../../src/features/location/LocationRationaleSheet";
import {
  createRuntimeLocationAdapter,
  type GpsFix,
  isFixFresh,
  useLocationPermission,
} from "../../src/features/location/useLocationPermission";
import {
  buildStagingMockFixFromState,
  getActiveStagingMockFix,
  useStagingMockGps,
} from "../../src/features/map/StagingMockGpsSheet";
import { ReportSheet, shouldAutoHideReportedStory } from "../../src/features/safety/ReportSheet";
import { ShareCardModal } from "../../src/features/share/ShareCardModal";
import { BookmarkButton } from "../../src/features/social/BookmarkButton";
import { FollowButton } from "../../src/features/social/FollowButton";
import { ReactionBar } from "../../src/features/social/ReactionBar";
import { ReaderScreen } from "../../src/features/story/ReaderScreen";
import {
  getAuthorDisplayName,
  parseStoryFull,
  parseStoryPreview,
  type StoryFull,
  type StoryPreview,
  shouldFetchFullStory,
} from "../../src/features/story/useReaderPrefs";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { ApiClientError, getSharedApiClient } from "../../src/lib/api-client";
import { authStore, POLICY_VERSIONS, useAuthState } from "../../src/lib/auth-store";
import { isNonProdRuntime } from "../../src/lib/runtime-api-config";
import { handleSandboxRequest } from "../../src/lib/staging-sandbox";
import { storage as appStorage } from "../../src/lib/storage";
import { generateUuidV4 } from "../../src/lib/uuid";
import { appPocketRepo } from "../../src/offline/app-pocket-repo";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../src/theme/design-system";
import { useTheme } from "../../src/theme/ThemeProvider";

interface FeedTrendingPayload {
  readonly items: readonly RetentionStoryInput[];
}

const PROGRESS_SYNC_MIN_DELTA_PCT = 20;
const PROGRESS_SYNC_MIN_INTERVAL_MS = 5_000;

function resolveStoryIdParam(param: string | string[] | undefined): string | null {
  const raw = Array.isArray(param) ? param[0] : param;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function saveUnlockedStoryToPocket(params: {
  readonly ownerUserId: string;
  readonly preview: StoryPreview;
  readonly story: StoryFull;
  readonly unlockMethod: UnlockMethod;
  readonly stampLabel: string | null;
}): void {
  const nowIso = new Date().toISOString();
  appPocketRepo.saveStory({
    storyId: params.preview.id,
    ownerUserId: params.ownerUserId,
    slug: params.preview.slug,
    title: params.preview.title,
    category: params.preview.category,
    originDeclaration: params.preview.origin_declaration,
    placeLabel: params.preview.place_label,
    ward: params.preview.ward_display_name,
    provinceCode: params.preview.province_code,
    authorName: getAuthorDisplayName(params.preview.author),
    wordCount: params.preview.word_count,
    body: params.story.body,
    sourceNote: params.story.source_note,
    unlockMethod: params.unlockMethod,
    stampLabel: params.stampLabel,
    unlockedAt: nowIso,
    savedAt: nowIso,
    scrollPct: 0,
  });
}

/**
 * Màn hình chi tiết câu chuyện (`/story/[id]`):
 * - Hoạt động mượt qua `getSharedApiClient()` cả online (API LAN) lẫn offline (sandbox / guest fallback).
 * - Chỉ tải `/full` khi `UNLOCKED` hoặc `OWN`; mở khóa qua `/unlocks/remote` & `/unlocks/gps`.
 * - Gửi tiến độ `/progress` và gắn `ReactionBar`, `BookmarkButton`, `FollowButton`, `TwoTierComments`, `ReportSheet`, `ShareCardModal`.
 */
export default function StoryReaderRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const storyIdOrSlug = resolveStoryIdParam(params.id);
  const authState = useAuthState(authStore);
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const ownerUserId = authState.user?.id ?? null;
  const isAuthenticated = authState.status === "authenticated" && ownerUserId !== null;
  const apiClient = getSharedApiClient();

  const [preview, setPreview] = useState<StoryPreview | null>(null);
  const [fullStory, setFullStory] = useState<StoryFull | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(true);
  const [isLoadingFull, setIsLoadingFull] = useState<boolean>(false);
  const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [fullError, setFullError] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [shareVisible, setShareVisible] = useState<boolean>(false);
  const [reportVisible, setReportVisible] = useState<boolean>(false);
  const [gazetteerVisible, setGazetteerVisible] = useState<boolean>(false);
  const [nextStoryCandidates, setNextStoryCandidates] = useState<readonly RetentionStoryInput[]>([]);
  const [unlockedStoryIds, setUnlockedStoryIds] = useState<ReadonlySet<string>>(() => new Set());
  const [passportEntries, setPassportEntries] = useState<readonly RetentionPassportEntry[]>([]);

  const previewAbortRef = useRef<AbortController | null>(null);
  const remoteUnlockKeyRef = useRef<{ readonly storyId: string; readonly key: string } | null>(
    null,
  );
  const gpsUnlockKeyRef = useRef<{ readonly storyId: string; readonly key: string } | null>(null);

  const fullOpenedAtRef = useRef<number | null>(null);
  const maxScrollPctRef = useRef<number>(0);
  const lastSyncedPctRef = useRef<number>(0);
  const lastSyncedAtRef = useRef<number>(0);
  const readCompletedTrackedRef = useRef<boolean>(false);
  const previewTrackedStoryIdRef = useRef<string | null>(null);

  const locationAdapter = useMemo(() => createRuntimeLocationAdapter(), []);
  const stagingMockState = useStagingMockGps();
  const stagingMockFix = useMemo(
    () => (isNonProdRuntime() ? buildStagingMockFixFromState(stagingMockState) : null),
    [stagingMockState],
  );
  const locationPermission = useLocationPermission({
    adapter: locationAdapter,
    isAuthenticated: () => authStore.getState().status === "authenticated",
    onConsentGranted: async (consentType) => {
      await apiClient.request("/me/consents", {
        method: "POST",
        auth: true,
        body: {
          consent_type: consentType,
          policy_version: POLICY_VERSIONS[consentType],
          granted: true,
        },
      });
    },
  });

  const loadPreview = useCallback(() => {
    previewAbortRef.current?.abort();

    if (storyIdOrSlug === null) {
      setIsLoadingPreview(false);
      setPreviewError("Không tìm thấy mã câu chuyện hợp lệ.");
      return;
    }

    const controller = new AbortController();
    previewAbortRef.current = controller;
    setIsLoadingPreview(true);
    setPreviewError(null);
    setFullStory(null);
    setFullError(null);
    setUnlockError(null);

    void apiClient
      .request<StoryPreview>(`/stories/${encodeURIComponent(storyIdOrSlug)}/preview`, {
        method: "GET",
        auth: isAuthenticated,
        signal: controller.signal,
        parse: parseStoryPreview,
      })
      .then((loadedPreview) => {
        if (controller.signal.aborted) return;
        setPreview(loadedPreview);
        setIsLoadingPreview(false);
        if (previewTrackedStoryIdRef.current !== loadedPreview.id) {
          previewTrackedStoryIdRef.current = loadedPreview.id;
          analyticsQueue.track("preview_viewed", {
            story_id: loadedPreview.id,
            province_code: loadedPreview.province_code,
          });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setIsLoadingPreview(false);
        setPreviewError(
          error instanceof ApiClientError
            ? error.userMessage
            : "Không tải được câu chuyện lúc này. Bạn thử lại sau nhé.",
        );
      });
  }, [apiClient, storyIdOrSlug, isAuthenticated]);

  useEffect(() => {
    remoteUnlockKeyRef.current = null;
    gpsUnlockKeyRef.current = null;
    fullOpenedAtRef.current = null;
    maxScrollPctRef.current = 0;
    lastSyncedPctRef.current = 0;
    lastSyncedAtRef.current = 0;
    readCompletedTrackedRef.current = false;
    loadPreview();
    return () => {
      previewAbortRef.current?.abort();
    };
  }, [loadPreview]);

  useEffect(() => {
    let active = true;

    const loadCrossProvinceContext = async () => {
      try {
        const feedRes = await apiClient.request<FeedTrendingPayload>("/feed?tab=trending&limit=50", {
          method: "GET",
          auth: isAuthenticated,
        });
        if (active && Array.isArray(feedRes?.items) && feedRes.items.length > 0) {
          setNextStoryCandidates(feedRes.items);
        }
      } catch {
        try {
          const sandboxFeed = (await handleSandboxRequest({
            method: "GET",
            path: "/feed?tab=trending&limit=50",
          })) as FeedTrendingPayload;
          if (active && Array.isArray(sandboxFeed?.items) && sandboxFeed.items.length > 0) {
            setNextStoryCandidates(sandboxFeed.items);
          }
        } catch {
          // Bỏ qua nếu chưa nạp được ứng viên nối mạch đọc
        }
      }

      if (!isAuthenticated) {
        if (active) {
          setUnlockedStoryIds(new Set());
          setPassportEntries([]);
        }
        return;
      }

      const [pocketIdsRes, passportRes] = await Promise.allSettled([
        apiClient.request<PocketIdsResponse>("/me/pocket/ids", { method: "GET", auth: true }),
        apiClient.request<PassportResponse>("/me/passport", { method: "GET", auth: true }),
      ]);

      if (!active) return;
      if (pocketIdsRes.status === "fulfilled" && Array.isArray(pocketIdsRes.value?.ids)) {
        setUnlockedStoryIds(new Set(pocketIdsRes.value.ids));
      }
      if (passportRes.status === "fulfilled" && Array.isArray(passportRes.value?.provinces)) {
        setPassportEntries(passportRes.value.provinces);
      }
    };

    void loadCrossProvinceContext();
    return () => {
      active = false;
    };
  }, [apiClient, isAuthenticated]);

  const loadFullIfAllowed = useCallback(
    (loadedPreview: StoryPreview, signal: AbortSignal) => {
      if (!shouldFetchFullStory(loadedPreview.viewer.unlock_state)) {
        setFullStory(null);
        setIsLoadingFull(false);
        setFullError(null);
        return;
      }

      setIsLoadingFull(true);
      setFullError(null);
      void apiClient
        .request<StoryFull>(`/stories/${encodeURIComponent(loadedPreview.id)}/full`, {
          method: "GET",
          auth: true,
          signal,
          parse: parseStoryFull,
        })
        .then((loadedFull) => {
          if (signal.aborted) return;
          setFullStory(loadedFull);
          setIsLoadingFull(false);
          if (fullOpenedAtRef.current === null) {
            fullOpenedAtRef.current = Date.now();
          }
          if (
            ownerUserId !== null &&
            loadedPreview.viewer.unlock_method !== null &&
            loadedPreview.viewer.unlock_state === "UNLOCKED"
          ) {
            saveUnlockedStoryToPocket({
              ownerUserId,
              preview: loadedPreview,
              story: loadedFull,
              unlockMethod: loadedPreview.viewer.unlock_method,
              stampLabel: loadedPreview.viewer.stamp_label,
            });
          }
        })
        .catch((error: unknown) => {
          if (signal.aborted) return;
          setIsLoadingFull(false);
          setFullError(
            error instanceof ApiClientError
              ? error.userMessage
              : "Chưa tải được toàn văn câu chuyện. Bạn bấm Thử lại nhé.",
          );
        });
    },
    [apiClient, ownerUserId],
  );

  useEffect(() => {
    if (preview === null) return;
    if (!shouldFetchFullStory(preview.viewer.unlock_state)) {
      return;
    }
    if (fullStory !== null && fullStory.id === preview.id) {
      if (fullOpenedAtRef.current === null) {
        fullOpenedAtRef.current = Date.now();
      }
      return;
    }

    const controller = new AbortController();
    loadFullIfAllowed(preview, controller.signal);
    return () => {
      controller.abort();
    };
  }, [preview, fullStory, loadFullIfAllowed]);

  const sendReadingProgress = useCallback(
    async (story: StoryPreview, scrollPct: number) => {
      if (!isAuthenticated || fullOpenedAtRef.current === null) return;
      const clampedPct = Math.max(0, Math.min(100, Math.round(scrollPct)));
      if (clampedPct <= 0) return;

      const dwellSeconds = Math.max(
        0,
        Math.floor((Date.now() - fullOpenedAtRef.current) / 1000),
      );

      lastSyncedPctRef.current = clampedPct;
      lastSyncedAtRef.current = Date.now();

      try {
        const res = await apiClient.request<ReadingProgressResponse>(
          `/stories/${encodeURIComponent(story.id)}/progress`,
          {
            method: "POST",
            auth: true,
            body: {
              max_scroll_pct: clampedPct,
              dwell_seconds: dwellSeconds,
            },
          },
        );
        if (res?.completed === true && !readCompletedTrackedRef.current) {
          readCompletedTrackedRef.current = true;
          analyticsQueue.track("story_read_completed", {
            story_id: story.id,
            province_code: story.province_code,
          });
        }
      } catch {
        // Lỗi gửi tiến độ đọc không làm gián đoạn trải nghiệm đọc
      }
    },
    [apiClient, isAuthenticated],
  );

  const handleScrollProgressChange = useCallback(
    (scrollPct: number) => {
      if (
        preview === null ||
        fullStory === null ||
        !shouldFetchFullStory(preview.viewer.unlock_state)
      ) {
        return;
      }

      const nextMax = Math.max(maxScrollPctRef.current, Math.round(scrollPct));
      if (nextMax <= maxScrollPctRef.current) return;
      maxScrollPctRef.current = nextMax;

      if (ownerUserId !== null) {
        appPocketRepo.updateScrollPct(ownerUserId, preview.id, nextMax);
      }

      const pctDelta = nextMax - lastSyncedPctRef.current;
      const elapsedSinceSync = Date.now() - lastSyncedAtRef.current;
      const reachedEnd = nextMax >= 85 && lastSyncedPctRef.current < 85;
      if (
        reachedEnd ||
        (pctDelta >= PROGRESS_SYNC_MIN_DELTA_PCT &&
          elapsedSinceSync >= PROGRESS_SYNC_MIN_INTERVAL_MS)
      ) {
        void sendReadingProgress(preview, nextMax);
      }
    },
    [fullStory, ownerUserId, preview, sendReadingProgress],
  );

  useEffect(() => {
    const activePreview = preview;
    const hasFull =
      activePreview !== null &&
      fullStory !== null &&
      shouldFetchFullStory(activePreview.viewer.unlock_state);
    return () => {
      if (
        hasFull &&
        activePreview !== null &&
        maxScrollPctRef.current > lastSyncedPctRef.current
      ) {
        void sendReadingProgress(activePreview, maxScrollPctRef.current);
      }
    };
  }, [fullStory, preview, sendReadingProgress]);

  const applyUnlockSuccess = useCallback(
    (
      targetPreview: StoryPreview,
      result: UnlockResult,
      updatedBalance?: number,
    ) => {
      const nextUnlockState = result.unlock_method === "OWN" ? "OWN" : "UNLOCKED";
      const nextUnlockMethod: UnlockMethod | null =
        result.unlock_method === "OWN"
          ? targetPreview.viewer.unlock_method
          : result.unlock_method;

      setFullStory(result.story);
      setPreview((prev) =>
        prev !== null && prev.id === targetPreview.id
          ? {
              ...prev,
              viewer: {
                ...prev.viewer,
                unlock_state: nextUnlockState,
                unlock_method: nextUnlockMethod,
                stamp_label: result.stamp_label,
              },
            }
          : prev,
      );
      setUnlockError(null);
      setFullError(null);
      setUnlockedStoryIds((prev) => {
        if (prev.has(targetPreview.id)) return prev;
        const next = new Set(prev);
        next.add(targetPreview.id);
        return next;
      });
      fullOpenedAtRef.current = Date.now();

      const currentUser = authStore.getState().user;
      if (currentUser !== null) {
        if (typeof updatedBalance === "number") {
          authStore.setUser({
            ...currentUser,
            wallet: {
              ...currentUser.wallet,
              dom_lua_balance: updatedBalance,
            },
          });
        }
        if (result.unlock_method !== "OWN") {
          saveUnlockedStoryToPocket({
            ownerUserId: currentUser.id,
            preview: targetPreview,
            story: result.story,
            unlockMethod: result.unlock_method,
            stampLabel: result.stamp_label,
          });
        }
      }

      analyticsQueue.track("story_unlocked", {
        story_id: targetPreview.id,
        method: result.unlock_method,
        province_code: targetPreview.province_code,
      });
    },
    [],
  );

  const executeRemoteUnlock = useCallback(async () => {
    if (preview === null || isUnlocking) return;
    setIsUnlocking(true);
    setUnlockError(null);

    const key =
      remoteUnlockKeyRef.current?.storyId === preview.id
        ? remoteUnlockKeyRef.current.key
        : generateUuidV4();
    remoteUnlockKeyRef.current = { storyId: preview.id, key };

    try {
      const result = await apiClient.request<RemoteUnlockResponse>("/unlocks/remote", {
        method: "POST",
        auth: true,
        idempotencyKey: key,
        body: {
          story_id: preview.id,
          method: "DOM_LUA",
        },
      });
      remoteUnlockKeyRef.current = null;
      applyUnlockSuccess(preview, result, result.balance);
    } catch (error) {
      setUnlockError(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa mở khóa được câu chuyện lúc này. Bạn thử lại sau nhé.",
      );
    } finally {
      setIsUnlocking(false);
    }
  }, [apiClient, applyUnlockSuccess, isUnlocking, preview]);

  const submitGpsUnlock = useCallback(
    async (fix: GpsFix) => {
      if (preview === null || isUnlocking) return;
      setIsUnlocking(true);
      setUnlockError(null);

      const key =
        gpsUnlockKeyRef.current?.storyId === preview.id
          ? gpsUnlockKeyRef.current.key
          : generateUuidV4();
      gpsUnlockKeyRef.current = { storyId: preview.id, key };

      try {
        const result = await apiClient.request<UnlockResult>("/unlocks/gps", {
          method: "POST",
          auth: true,
          idempotencyKey: key,
          body: {
            story_id: preview.id,
            lat: fix.lat,
            lng: fix.lng,
            accuracy_m: fix.accuracy_m,
            is_mock: fix.is_mock,
            timestampMs: fix.timestampMs,
          },
        });
        gpsUnlockKeyRef.current = null;
        applyUnlockSuccess(preview, result);
      } catch (error) {
        setUnlockError(
          error instanceof ApiClientError
            ? error.userMessage
            : "Chưa xác nhận được vị trí thực địa lúc này. Bạn có thể thử lại hoặc dùng Đốm Lửa nhé.",
        );
      } finally {
        setIsUnlocking(false);
      }
    },
    [apiClient, applyUnlockSuccess, isUnlocking, preview],
  );

  const executeGpsUnlockFlow = useCallback(async () => {
    if (preview === null || isUnlocking) return;
    setUnlockError(null);

    const existingFix =
      (isNonProdRuntime() ? getActiveStagingMockFix() : null) ?? locationPermission.state.fix;
    if (existingFix !== null && isFixFresh(existingFix)) {
      await submitGpsUnlock(existingFix);
      return;
    }

    const nextLocState = await locationPermission.startScanIntent();
    if (nextLocState.phase === "rationale") {
      analyticsQueue.track("location_prompt_shown", { source: "story_unlock" });
      return;
    }
    if (nextLocState.phase === "granted" && nextLocState.fix !== null) {
      await submitGpsUnlock(nextLocState.fix);
      return;
    }
    if (nextLocState.message !== null) {
      setUnlockError(nextLocState.message);
    }
  }, [isUnlocking, locationPermission, preview, submitGpsUnlock]);

  const handleConfirmLocationRationale = useCallback(async () => {
    const nextLocState = await locationPermission.confirmRationale();
    analyticsQueue.track("location_permission_result", {
      result: nextLocState.phase,
    });
    if (nextLocState.phase === "granted" && nextLocState.fix !== null) {
      await submitGpsUnlock(nextLocState.fix);
      return;
    }
    if (nextLocState.message !== null) {
      setUnlockError(nextLocState.message);
    }
  }, [locationPermission, submitGpsUnlock]);

  const handleUnlockDomLua = useCallback(() => {
    requireAuth(() => executeRemoteUnlock(), authStore);
  }, [executeRemoteUnlock]);

  const handleUnlockGps = useCallback(() => {
    requireAuth(() => executeGpsUnlockFlow(), authStore);
  }, [executeGpsUnlockFlow]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [router]);

  const handleReviewerSignIn = useCallback(
    async (credentials: ReviewerSignInCredentials) => {
      const result = await apiClient.signInReviewer(credentials);
      await authStore.setSession({
        accessToken: result.access_token,
        refreshToken: result.refresh_token,
        user: result.user,
      });
      loadPreview();
    },
    [apiClient, loadPreview],
  );

  const effectiveUnlockedIds = useMemo(() => {
    if (preview !== null && shouldFetchFullStory(preview.viewer.unlock_state)) {
      if (unlockedStoryIds.has(preview.id)) return unlockedStoryIds;
      const next = new Set(unlockedStoryIds);
      next.add(preview.id);
      return next;
    }
    return unlockedStoryIds;
  }, [preview, unlockedStoryIds]);

  const fogState = useMemo(
    () => computeFogLightingState(nextStoryCandidates, effectiveUnlockedIds, passportEntries),
    [effectiveUnlockedIds, nextStoryCandidates, passportEntries],
  );

  const activeTrail = useMemo(() => {
    if (preview === null || nextStoryCandidates.length === 0) return null;
    const trails = buildLanternTrails(nextStoryCandidates, effectiveUnlockedIds);
    return trails.find((t) => t.stops.some((s) => s.story.id === preview.id)) ?? null;
  }, [effectiveUnlockedIds, nextStoryCandidates, preview]);

  const handleSelectNextStory = useCallback(
    (nextStory: RetentionStoryInput) => {
      router.push({ pathname: "/story/[id]", params: { id: nextStory.id } });
    },
    [router],
  );

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  if (isLoadingPreview) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.primaryAccessible} size="large" />
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Đang mở trang câu chuyện...
          </Text>
          <TactilePressable
            accessibilityLabel="Quay lại"
            accessibilityRole="button"
            onPress={handleBack}
            style={[
              styles.secondaryButton,
              { borderColor: layers.hairline, backgroundColor: colors.surface },
            ]}
          >
            <Text style={[typography.label, { color: colors.textPrimary }]}>← Quay lại</Text>
          </TactilePressable>
        </View>
      </SafeAreaView>
    );
  }

  if (preview === null || previewError !== null) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={styles.centerBox}>
          <Text
            accessibilityRole="alert"
            style={[typography.body, styles.centerText, { color: colors.alertMystery }]}
          >
            {previewError ?? "Không tìm thấy câu chuyện này."}
          </Text>
          <View style={styles.errorActions}>
            <TactilePressable
              accessibilityLabel="Quay lại bản đồ"
              accessibilityRole="button"
              onPress={handleBack}
              style={[
                styles.secondaryButton,
                { borderColor: layers.hairline, backgroundColor: colors.surface },
              ]}
            >
              <Text style={[typography.label, { color: colors.textPrimary }]}>← Quay lại</Text>
            </TactilePressable>
            <TactilePressable
              accessibilityLabel="Thử tải lại câu chuyện"
              accessibilityRole="button"
              onPress={loadPreview}
              style={[styles.primaryButton, { backgroundColor: colors.primaryAccessible }]}
            >
              <Text style={[typography.button, { color: primaryButtonTextColor }]}>Thử lại</Text>
            </TactilePressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isUnlocked = shouldFetchFullStory(preview.viewer.unlock_state);
  const isOwnStory = ownerUserId !== null && preview.author.id === ownerUserId;
  const effectiveFix = stagingMockFix ?? locationPermission.state.fix;
  const userLocation =
    effectiveFix !== null
      ? {
          lat: effectiveFix.lat,
          lng: effectiveFix.lng,
        }
      : null;

  const socialFooter = (
    <View style={styles.socialSection}>
      <ReactionBar
        apiClient={apiClient}
        initialCount={preview.reaction_count}
        initialReaction={preview.viewer.my_reaction}
        onReactionChange={(nextReaction, nextCount) => {
          setPreview((prev) =>
            prev !== null
              ? {
                  ...prev,
                  reaction_count: nextCount,
                  viewer: {
                    ...prev.viewer,
                    my_reaction: nextReaction,
                  },
                }
              : prev,
          );
        }}
        storyId={preview.id}
      />

      <View style={styles.socialUtilityRow}>
        <BookmarkButton
          apiClient={apiClient}
          initialBookmarked={preview.viewer.bookmarked}
          onBookmarkedChange={(nextBookmarked) => {
            setPreview((prev) =>
              prev !== null
                ? {
                    ...prev,
                    viewer: {
                      ...prev.viewer,
                      bookmarked: nextBookmarked,
                    },
                  }
                : prev,
            );
          }}
          storyId={preview.id}
          storyTitle={preview.title}
        />

        <FollowButton
          apiClient={apiClient}
          authorName={getAuthorDisplayName(preview.author)}
          compact
          initialFollowing={Boolean(preview.viewer.following_author)}
          isDeletedAuthor={preview.author.is_deleted}
          isOwnProfile={isOwnStory}
          onFollowingChange={(nextFollowing) => {
            setPreview((prev) =>
              prev !== null
                ? {
                    ...prev,
                    viewer: {
                      ...prev.viewer,
                      following_author: nextFollowing,
                    },
                  }
                : prev,
            );
          }}
          userId={preview.author.id}
        />

        <TactilePressable
          accessibilityLabel={`Chia sẻ câu chuyện ${preview.title}`}
          accessibilityRole="button"
          onPress={() => setShareVisible(true)}
          style={[
            styles.utilityPill,
            { backgroundColor: colors.surface, borderColor: layers.hairline },
          ]}
        >
          <Text style={[typography.label, { color: colors.textPrimary }]}>Chia sẻ</Text>
        </TactilePressable>

        <TactilePressable
          accessibilityLabel={`Báo cáo câu chuyện ${preview.title}`}
          accessibilityRole="button"
          onPress={() => setReportVisible(true)}
          style={[
            styles.utilityPill,
            { backgroundColor: colors.surface, borderColor: layers.hairline },
          ]}
        >
          <Text style={[typography.label, { color: colors.textMuted }]}>Báo cáo</Text>
        </TactilePressable>
      </View>

      <TwoTierComments
        apiClient={apiClient}
        currentUserId={ownerUserId}
        isStoryAuthor={preview.viewer.unlock_state === "OWN"}
        isUnlocked={isUnlocked}
        onRequestUnlock={handleUnlockDomLua}
        storyId={preview.id}
      />
    </View>
  );

  return (
    <>
      <ReaderScreen
        activeTrail={activeTrail}
        footerSlot={socialFooter}
        fullErrorMessage={fullError}
        fullStory={fullStory}
        illuminatedProvinces={fogState.illuminatedProvinces}
        isLoadingFull={isLoadingFull}
        isUnlocking={isUnlocking || locationPermission.state.phase === "requesting"}
        nextStoryCandidates={nextStoryCandidates}
        onBack={handleBack}
        onOpenProvinceGazetteer={() => setGazetteerVisible(true)}
        onRetryFull={loadPreview}
        onScrollProgressChange={handleScrollProgressChange}
        onSelectNextStory={handleSelectNextStory}
        onUnlockDomLua={handleUnlockDomLua}
        onUnlockGps={handleUnlockGps}
        preview={preview}
        storage={appStorage}
        unlockErrorMessage={unlockError}
        userDomLuaBalance={authState.user?.wallet.dom_lua_balance ?? null}
        userLocation={userLocation}
      />

      <LocationRationaleSheet
        busy={locationPermission.state.phase === "requesting"}
        onConfirm={handleConfirmLocationRationale}
        onDismiss={locationPermission.dismissRationale}
        visible={locationPermission.state.rationaleVisible}
      />

      <LocationBlockedSheet
        mode={locationPermission.state.phase === "approximate" ? "approximate" : "blocked"}
        onDismiss={locationPermission.dismissBlocked}
        onUseDomLua={handleUnlockDomLua}
        visible={locationPermission.state.blockedVisible}
      />

      <ShareCardModal
        apiClient={apiClient}
        onClose={() => setShareVisible(false)}
        storage={appStorage}
        story={{
          id: preview.id,
          slug: preview.slug,
          title: preview.title,
          place_label: preview.place_label,
          ward_display_name: preview.ward_display_name,
          province_code: preview.province_code,
          province_name: preview.province_name,
          hook_preview: preview.hook_preview,
          author_name: getAuthorDisplayName(preview.author),
        }}
        visible={shareVisible}
      />

      <ProvinceGazetteerSheet
        onClose={() => setGazetteerVisible(false)}
        onFocusLandmark={(_landmark, code) => {
          setGazetteerVisible(false);
          router.push({ pathname: "/(tabs)", params: { province: code } } as never);
        }}
        onOpenOnMap={(code) => {
          setGazetteerVisible(false);
          router.push({ pathname: "/(tabs)", params: { province: code } } as never);
        }}
        provinceCode={preview.province_code}
        status={isUnlocked ? "remote_unlocked" : "unexplored"}
        visible={gazetteerVisible}
      />

      <ReportSheet
        apiClient={apiClient}
        onClose={() => setReportVisible(false)}
        onReported={(_reason, result) => {
          if (shouldAutoHideReportedStory(result)) {
            setReportVisible(false);
            handleBack();
          }
        }}
        targetId={preview.id}
        targetTitle={preview.title}
        targetType="STORY"
        visible={reportVisible}
      />

      <SignInSheet
        onClose={() => authStore.closeSignInPrompt()}
        onReviewerSignIn={handleReviewerSignIn}
        reviewLoginEnabled={authState.reviewLoginEnabled}
        visible={authState.signInPromptVisible}
      />
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  centerText: {
    textAlign: "center",
  },
  errorActions: {
    flexDirection: "row",
    gap: 12,
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  socialSection: {
    gap: 16,
  },
  socialUtilityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  utilityPill: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
