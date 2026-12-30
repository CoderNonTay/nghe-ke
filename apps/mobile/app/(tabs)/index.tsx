import {
  type ClaimQuestResponse,
  computeCanonicalPassportSummary,
  type DailyQuestsResponse,
  type PassportResponse,
  type PocketIdsResponse,
  type RemoteUnlockResponse,
  type RetentionPassportEntry,
  type RetentionStoryInput,
  type UnlockResult,
} from "@nghe-ke/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { requireAuth } from "../../src/features/auth/requireAuth";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { ProvinceGazetteerSheet } from "../../src/features/gazetteer/ProvinceGazetteerSheet";
import {
  createRuntimeLocationAdapter,
  type GpsFix,
  isFixFresh,
} from "../../src/features/location/useLocationPermission";
import { MapScreen, type NativeMapRenderProps } from "../../src/features/map/MapScreen";
import { getActiveStagingMockFix } from "../../src/features/map/StagingMockGpsSheet";
import type { MapClustersResponse } from "../../src/features/map/useMapFilters";
import { parseMapClustersResponse } from "../../src/features/map/useMapViewport";
import { VietnamAntiqueVectorMap } from "../../src/features/map/VietnamAntiqueVectorMap";
import {
  getAuthorDisplayName,
  parseStoryPreview,
  type StoryPreview,
} from "../../src/features/story/useReaderPrefs";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { ApiClientError, getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";
import { handleSandboxRequest } from "../../src/lib/staging-sandbox";
import { generateUuidV4 } from "../../src/lib/uuid";
import { appPocketRepo } from "../../src/offline/app-pocket-repo";
import type { PocketStoryRecord } from "../../src/offline/pocket-repo";

interface FeedTrendingPayload {
  readonly items: readonly RetentionStoryInput[];
}

/**
 * Tab 1 — Bản Đồ (Màn hình Mở đầu Mặc định, docs/07 mục 2, docs/15 S2-01/S2-04/S2-05, TD-58):
 * - Nạp `GET /feed?tab=trending&limit=50` (fallback sandbox nếu ngoại tuyến) để 5 Cung Đường Đèn Lồng,
 *   Vùng Sương Mù Dư Địa Chí và Quẻ Đêm 3D phủ đủ 34 tỉnh/thành & Hoàng Sa, Trường Sa.
 * - `Thắp Đèn Đêm Nay` kiểm tra đăng nhập (`requireAuth`) cho khách và gọi `POST /quests/DAILY_CHECKIN/claim`
 *   (đi qua `wallet_apply`), tuyệt đối không cộng ảo Đốm Lửa cục bộ.
 * - Truyền `renderNativeMap` gắn `VietnamGeoMap2D` 2.5D/3D (`28°` mặc định ↔ `0°` phẳng).
 */
export default function MapHomeTab() {
  const router = useRouter();
  const params = useLocalSearchParams<{ province?: string }>();
  const paramProvinceCode =
    typeof params.province === "string" && params.province.trim().length > 0
      ? params.province.trim()
      : null;
  const authState = useAuthState(authStore);
  const isAuthenticated = authState.status === "authenticated" && authState.user !== null;
  const apiClient = getSharedApiClient();
  const latestFixRef = useRef<GpsFix | null>(null);

  const [nationalStories, setNationalStories] = useState<readonly RetentionStoryInput[]>([]);
  const [unlockedStoryIds, setUnlockedStoryIds] = useState<ReadonlySet<string>>(() => new Set());
  const [localPocketStories, setLocalPocketStories] = useState<readonly PocketStoryRecord[]>([]);
  const [passportEntries, setPassportEntries] = useState<readonly RetentionPassportEntry[]>([]);
  const [dailyStreak, setDailyStreak] = useState<number>(0);
  const [dailyCheckinClaimed, setDailyCheckinClaimed] = useState<boolean>(false);
  const [dailyCheckinBusy, setDailyCheckinBusy] = useState<boolean>(false);
  const [isTabFocused, setIsTabFocused] = useState<boolean>(true);
  const [gazetteerProvinceCode, setGazetteerProvinceCode] = useState<string | null>(null);
  const [focusProvinceOverride, setFocusProvinceOverride] = useState<string | null>(null);
  const [focusLandmarkOverride, setFocusLandmarkOverride] = useState<{
    readonly lat: number;
    readonly lng: number;
    readonly name: string;
    readonly summary?: string;
    readonly provinceCode: string;
  } | null>(null);

  const requestedProvinceCode = focusProvinceOverride ?? paramProvinceCode;

  const loadRetentionContext = useCallback(async () => {
    try {
      const feedRes = await apiClient.request<FeedTrendingPayload>("/feed?tab=trending&limit=50", {
        method: "GET",
        auth: isAuthenticated,
      });
      if (Array.isArray(feedRes?.items) && feedRes.items.length > 0) {
        setNationalStories(feedRes.items);
      }
    } catch {
      try {
        const sandboxFeed = (await handleSandboxRequest({
          method: "GET",
          path: "/feed?tab=trending&limit=50",
        })) as FeedTrendingPayload;
        if (Array.isArray(sandboxFeed?.items) && sandboxFeed.items.length > 0) {
          setNationalStories(sandboxFeed.items);
        }
      } catch {
        // Giữ nguyên danh sách hiện tại nếu chưa nạp được
      }
    }

    if (!isAuthenticated || authState.user === null) {
      setUnlockedStoryIds(new Set());
      setLocalPocketStories([]);
      setPassportEntries([]);
      setDailyStreak(0);
      setDailyCheckinClaimed(false);
      return;
    }

    const ownerUserId = authState.user.id;
    const savedLocal = appPocketRepo.listStories(ownerUserId);
    setLocalPocketStories(savedLocal);

    const [pocketIdsRes, passportRes, dailyRes] = await Promise.allSettled([
      apiClient.request<PocketIdsResponse>("/me/pocket/ids", { method: "GET", auth: true }),
      apiClient.request<PassportResponse>("/me/passport", { method: "GET", auth: true }),
      apiClient.request<DailyQuestsResponse>("/quests/daily", { method: "GET", auth: true }),
    ]);

    if (pocketIdsRes.status === "fulfilled" && Array.isArray(pocketIdsRes.value?.ids)) {
      setUnlockedStoryIds(new Set(pocketIdsRes.value.ids));
    }
    if (passportRes.status === "fulfilled" && Array.isArray(passportRes.value?.provinces)) {
      setPassportEntries(passportRes.value.provinces);
    }
    if (dailyRes.status === "fulfilled" && dailyRes.value) {
      setDailyStreak(dailyRes.value.streak?.current_streak ?? 0);
      const checkin = dailyRes.value.quests?.find((q) => q.code === "DAILY_CHECKIN");
      setDailyCheckinClaimed(Boolean(checkin?.completed || (checkin?.claimed_today ?? 0) >= 1));
    }
  }, [apiClient, authState.user, isAuthenticated]);

  useEffect(() => {
    void loadRetentionContext();
  }, [loadRetentionContext]);

  useFocusEffect(
    useCallback(() => {
      setIsTabFocused(true);
      void loadRetentionContext();
      return () => {
        setIsTabFocused(false);
      };
    }, [loadRetentionContext]),
  );

  const fetchClusters = useCallback(
    (queryString: string, signal: AbortSignal): Promise<MapClustersResponse> => {
      return apiClient.request<MapClustersResponse>(`/map/clusters?${queryString}`, {
        method: "GET",
        auth: isAuthenticated,
        signal,
        parse: parseMapClustersResponse,
      });
    },
    [apiClient, isAuthenticated],
  );

  const fetchStoryPreview = useCallback(
    (storyId: string, signal: AbortSignal): Promise<StoryPreview> => {
      return apiClient.request<StoryPreview>(`/stories/${encodeURIComponent(storyId)}/preview`, {
        method: "GET",
        auth: isAuthenticated,
        signal,
        parse: parseStoryPreview,
      });
    },
    [apiClient, isAuthenticated],
  );

  const handleRequireAuth = useCallback((onSignedIn: () => void): boolean => {
    return requireAuth(onSignedIn, authStore);
  }, []);

  const handleOpenReader = useCallback(
    (storyId: string) => {
      router.push({ pathname: "/story/[id]", params: { id: storyId } });
    },
    [router],
  );

  const handlePressDailyCheckin = useCallback(() => {
    requireAuth(async () => {
      if (dailyCheckinBusy) return;
      if (dailyCheckinClaimed) {
        Alert.alert(
          "Đèn đêm hôm nay đã sáng",
          `Bạn đang giữ chuỗi ${Math.max(1, dailyStreak)}/7 đêm thắp đèn liên tiếp.`,
        );
        return;
      }
      setDailyCheckinBusy(true);
      try {
        const result = await apiClient.request<ClaimQuestResponse>("/quests/DAILY_CHECKIN/claim", {
          method: "POST",
          auth: true,
          idempotencyKey: generateUuidV4(),
          body: {},
        });
        const currentUser = authStore.getState().user;
        if (currentUser !== null && typeof result.balance === "number") {
          authStore.setUser({
            ...currentUser,
            wallet: {
              ...currentUser.wallet,
              dom_lua_balance: result.balance,
            },
          });
        }
        const nextStreak = result.streak?.current_streak ?? dailyStreak + 1;
        setDailyStreak(nextStreak);
        setDailyCheckinClaimed(true);
        analyticsQueue.track("quest_claimed", {
          quest_code: "DAILY_CHECKIN",
          reward_granted: result.reward_granted,
          streak: nextStreak,
        });
        const bonusNote =
          result.bonus && result.bonus.reward_granted > 0
            ? ` và thưởng chuỗi 7 ngày +${result.bonus.reward_granted} Đốm Lửa`
            : "";
        Alert.alert(
          "Đã thắp đèn đêm nay",
          `Bạn nhận được +${result.reward_granted} Đốm Lửa${bonusNote} (chuỗi ${nextStreak}/7 ngày).`,
        );
      } catch (error) {
        if (error instanceof ApiClientError && error.code === "QUEST_ALREADY_CLAIMED") {
          setDailyCheckinClaimed(true);
          Alert.alert("Đèn đêm hôm nay đã sáng", "Bạn đã điểm danh thắp đèn trong hôm nay rồi.");
          return;
        }
        const message =
          error instanceof ApiClientError
            ? error.userMessage
            : "Chưa thắp đèn điểm danh được lúc này. Bạn thử lại nhé.";
        Alert.alert("Chưa thể điểm danh", message);
      } finally {
        setDailyCheckinBusy(false);
      }
    }, authStore);
  }, [apiClient, dailyCheckinBusy, dailyCheckinClaimed, dailyStreak]);

  const persistUnlockedStory = useCallback((story: StoryPreview, result: UnlockResult) => {
    const currentUser = authStore.getState().user;
    if (currentUser === null || result.unlock_method === "OWN") return;
    const nowIso = new Date().toISOString();
    appPocketRepo.saveStory({
      storyId: story.id,
      ownerUserId: currentUser.id,
      slug: story.slug,
      title: story.title,
      category: story.category,
      originDeclaration: story.origin_declaration,
      placeLabel: story.place_label,
      ward: story.ward_display_name,
      provinceCode: story.province_code,
      authorName: getAuthorDisplayName(story.author),
      wordCount: story.word_count,
      body: result.story.body,
      sourceNote: result.story.source_note,
      unlockMethod: result.unlock_method,
      stampLabel: result.stamp_label,
      unlockedAt: nowIso,
      savedAt: nowIso,
      scrollPct: 0,
    });
  }, []);

  const handleUnlockGps = useCallback(
    (story: StoryPreview) => {
      requireAuth(async () => {
        let activeFix = getActiveStagingMockFix() ?? latestFixRef.current;

        if (activeFix !== null && !isFixFresh(activeFix)) {
          try {
            const adapter = createRuntimeLocationAdapter();
            const perm = await adapter.getPermissionStatus();
            if (perm.status === "granted") {
              const refreshed = await adapter.getCurrentPosition({ timeoutMs: 5_000 });
              latestFixRef.current = refreshed;
              activeFix = refreshed;
            }
          } catch {
            // Sẽ báo rõ tín hiệu GPS cũ bên dưới
          }
        }

        if (activeFix === null || !isFixFresh(activeFix)) {
          Alert.alert(
            "Chưa có tín hiệu GPS mới",
            "Không lấy được tọa độ GPS mới trong 15 giây qua. Bạn hãy bấm nút định vị trên bản đồ để cập nhật hoặc mở khóa bằng Đốm Lửa nhé.",
          );
          return;
        }

        try {
          const result = await apiClient.request<UnlockResult>("/unlocks/gps", {
            method: "POST",
            auth: true,
            idempotencyKey: generateUuidV4(),
            body: {
              story_id: story.id,
              lat: activeFix.lat,
              lng: activeFix.lng,
              accuracy_m: activeFix.accuracy_m,
              is_mock: activeFix.is_mock,
              timestampMs: activeFix.timestampMs,
            },
          });
          persistUnlockedStory(story, result);
          void loadRetentionContext();
          analyticsQueue.track("story_unlocked", {
            story_id: story.id,
            method: result.unlock_method,
            province_code: story.province_code,
          });
          router.push({ pathname: "/story/[id]", params: { id: story.id } });
        } catch (error) {
          const message =
            error instanceof ApiClientError
              ? error.userMessage
              : "Chưa mở khóa thực địa được lúc này. Bạn hãy đến gần điểm kể chuyện hơn hoặc dùng Đốm Lửa nhé.";
          Alert.alert("Chưa thể mở khóa thực địa", message);
        }
      }, authStore);
    },
    [apiClient, loadRetentionContext, persistUnlockedStory, router],
  );

  const handleUnlockDomLua = useCallback(
    (story: StoryPreview) => {
      requireAuth(async () => {
        try {
          const result = await apiClient.request<RemoteUnlockResponse>("/unlocks/remote", {
            method: "POST",
            auth: true,
            idempotencyKey: generateUuidV4(),
            body: {
              story_id: story.id,
              method: "DOM_LUA",
            },
          });
          const currentUser = authStore.getState().user;
          if (currentUser !== null && typeof result.balance === "number") {
            authStore.setUser({
              ...currentUser,
              wallet: {
                ...currentUser.wallet,
                dom_lua_balance: result.balance,
              },
            });
          }
          persistUnlockedStory(story, result);
          void loadRetentionContext();
          analyticsQueue.track("story_unlocked", {
            story_id: story.id,
            method: result.unlock_method,
            province_code: story.province_code,
          });
          router.push({ pathname: "/story/[id]", params: { id: story.id } });
        } catch (error) {
          const message =
            error instanceof ApiClientError
              ? error.userMessage
              : "Chưa mở khóa bằng Đốm Lửa được lúc này. Bạn vui lòng thử lại nhé.";
          Alert.alert("Chưa thể mở khóa bằng Đốm Lửa", message);
        }
      }, authStore);
    },
    [apiClient, loadRetentionContext, persistUnlockedStory, router],
  );

  const handleReviewerSignIn = useCallback(
    async (credentials: ReviewerSignInCredentials) => {
      const result = await apiClient.signInReviewer(credentials);
      await authStore.setSession({
        accessToken: result.access_token,
        refreshToken: result.refresh_token,
        user: result.user,
      });
    },
    [apiClient],
  );

  const renderNativeMap = useCallback(
    (props: NativeMapRenderProps) => (
      <VietnamAntiqueVectorMap
        activeTrail={props.activeTrail}
        artStyle={props.artStyle}
        bearingDeg={props.bearingDeg}
        bottomSafeInset={props.bottomSafeInset}
        camera={props.camera}
        canhInfo={props.canhInfo}
        canvasHeight={props.canvasHeight}
        canvasWidth={props.canvasWidth}
        data={props.data}
        fogState={props.fogState}
        isMockGps={props.isMockGps}
        mapLayers={props.mapLayers}
        onBearingChange={props.onBearingChange}
        onFlyToIsland={props.onFlyToIsland}
        onMapInteract={props.onMapInteract}
        onRegionDidChange={props.onRegionDidChange}
        onSelectCellCluster={props.onSelectCellCluster}
        onSelectPin={props.onSelectPin}
        onSelectProvince={props.onSelectProvince}
        onSelectProvinceCluster={props.onSelectProvinceCluster}
        paused={props.paused}
        pitchMode={props.pitchMode}
        selectedPinId={props.selectedPinId}
        selectedProvinceCode={props.selectedProvinceCode}
        styleMode={props.styleMode}
        topSafeInset={props.topSafeInset}
        unlockZonesGeoJson={props.unlockCirclesGeoJson}
        userFix={props.userFix}
        visiblePins={props.visiblePins}
      />
    ),
    [],
  );

  const extraUnlockedProvinceCodes = useMemo<ReadonlySet<string>>(() => {
    const codes = new Set<string>();
    for (const story of localPocketStories) {
      if (story.provinceCode) {
        codes.add(story.provinceCode);
      }
    }
    return codes;
  }, [localPocketStories]);

  const gazetteerMeta = useMemo(() => {
    if (!gazetteerProvinceCode) return null;
    const passportEntry = passportEntries.find(
      (p) => p.province_code === gazetteerProvinceCode,
    );
    const summary = computeCanonicalPassportSummary({
      stories: nationalStories,
      unlockedStoryIds,
      passportEntries,
      extraUnlockedProvinceCodes,
    });
    const inProvince = nationalStories.filter(
      (s) => s.province_code === gazetteerProvinceCode,
    );
    const unlockedCount = inProvince.filter((s) => unlockedStoryIds.has(s.id)).length;
    const localCountInProv = localPocketStories.filter(
      (s) => s.provinceCode === gazetteerProvinceCode,
    ).length;
    const isFieldStamped = summary.fieldStampedProvinces.includes(gazetteerProvinceCode);
    const isRemoteIlluminated = summary.remoteIlluminatedProvinces.includes(gazetteerProvinceCode);
    const status = isFieldStamped
      ? "field_stamped"
      : isRemoteIlluminated
        ? "remote_unlocked"
        : "unexplored";
    return {
      status,
      storyCount: passportEntry?.count ?? Math.max(unlockedCount, localCountInProv),
      unlockedCount: Math.max(unlockedCount, localCountInProv),
      totalCount: Math.max(inProvince.length, localCountInProv),
    } as const;
  }, [
    extraUnlockedProvinceCodes,
    gazetteerProvinceCode,
    localPocketStories,
    nationalStories,
    passportEntries,
    unlockedStoryIds,
  ]);

  const handleFocusProvinceFromGazetteer = useCallback((provinceCode: string) => {
    setGazetteerProvinceCode(null);
    setFocusLandmarkOverride(null);
    setFocusProvinceOverride(null);
    requestAnimationFrame(() => {
      setFocusProvinceOverride(provinceCode);
    });
  }, []);

  const handleFocusLandmarkFromGazetteer = useCallback(
    (
      landmark: {
        readonly name: string;
        readonly lat: number;
        readonly lng: number;
        readonly summary: string;
      },
      provinceCode: string,
    ) => {
      setGazetteerProvinceCode(null);
      setFocusProvinceOverride(null);
      setFocusLandmarkOverride(null);
      requestAnimationFrame(() => {
        setFocusLandmarkOverride({
          name: landmark.name,
          lat: landmark.lat,
          lng: landmark.lng,
          summary: landmark.summary,
          provinceCode,
        });
      });
    },
    [],
  );

  return (
    <>
      <MapScreen
        dailyCheckinBusy={dailyCheckinBusy}
        dailyCheckinClaimed={dailyCheckinClaimed}
        dailyStreak={dailyStreak}
        extraUnlockedProvinceCodes={extraUnlockedProvinceCodes}
        fetchClusters={fetchClusters}
        fetchStoryPreview={fetchStoryPreview}
        nationalStories={nationalStories}
        onOpenProvinceGazetteer={(code) => setGazetteerProvinceCode(code)}
        onOpenReader={handleOpenReader}
        onPressDailyCheckin={handlePressDailyCheckin}
        onRequireAuth={handleRequireAuth}
        onUnlockDomLua={handleUnlockDomLua}
        onUnlockGps={handleUnlockGps}
        onUserFixChange={(fix) => {
          latestFixRef.current = fix;
        }}
        passportEntries={passportEntries}
        paused={
          !isTabFocused ||
          gazetteerProvinceCode !== null ||
          authState.signInPromptVisible
        }
        renderNativeMap={renderNativeMap}
        requestedLandmarkFocus={focusLandmarkOverride}
        requestedProvinceCode={requestedProvinceCode}
        unlockedStoryIds={unlockedStoryIds}
        userDomLuaBalance={authState.user?.wallet.dom_lua_balance ?? null}
      />

      <ProvinceGazetteerSheet
        onClose={() => setGazetteerProvinceCode(null)}
        onFocusLandmark={handleFocusLandmarkFromGazetteer}
        onOpenOnMap={handleFocusProvinceFromGazetteer}
        provinceCode={gazetteerProvinceCode}
        status={gazetteerMeta?.status ?? "unexplored"}
        storyCount={gazetteerMeta?.storyCount ?? 0}
        totalStoriesInProvince={gazetteerMeta?.totalCount ?? 0}
        unlockedStoryCountInProvince={gazetteerMeta?.unlockedCount ?? 0}
        visible={gazetteerProvinceCode !== null}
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
