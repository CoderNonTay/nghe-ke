import {
  buildJourneyNotebook,
  buildLanternTrails,
  BUSINESS_RULES,
  type ClaimQuestResponse,
  computeCanonicalPassportSummary,
  type DailyQuestsResponse,
  type PassportResponse,
  type PocketIdsResponse,
  type PostcardArchiveItem,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { ProvinceGazetteerSheet } from "../../src/features/gazetteer/ProvinceGazetteerSheet";
import {
  JourneyNotebookModal,
  loadPostcardArchive,
} from "../../src/features/notebook/JourneyNotebookView";
import {
  buildPocketShareableStory,
  PocketScreen,
} from "../../src/features/pocket/PocketScreen";
import {
  type PassportCellItem,
  type PassportProvinceEntry,
  resolvePassportCellStatus,
} from "../../src/features/quests/PassportGrid";
import {
  applyClaimQuestResponse,
  buildDefaultPhase1AQuestStates,
  mapDailyQuestsResponse,
  type Phase1AQuestCode,
  type QuestItemState,
} from "../../src/features/quests/QuestStation";
import { ShareCardModal } from "../../src/features/share/ShareCardModal";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { ApiClientError, getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";
import { handleSandboxRequest } from "../../src/lib/staging-sandbox";
import { generateUuidV4 } from "../../src/lib/uuid";
import { appPocketRepo } from "../../src/offline/app-pocket-repo";
import type { PocketStoryRecord } from "../../src/offline/pocket-repo";
import {
  createPocketSyncApi,
  downloadSinglePocketStory,
  syncPocket,
} from "../../src/offline/pocket-sync";

interface FeedTrendingPayload {
  readonly items: readonly RetentionStoryInput[];
}

export default function MemoryPocketTab() {
  const router = useRouter();
  const authState = useAuthState(authStore);
  const ownerUserId = authState.user?.id ?? null;
  const isAuthenticated = authState.status === "authenticated" && ownerUserId !== null;
  const apiClient = getSharedApiClient();

  const [stories, setStories] = useState<PocketStoryRecord[]>(() =>
    ownerUserId ? appPocketRepo.listStories(ownerUserId) : [],
  );
  const [isOffline, setIsOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [downloadingStoryId, setDownloadingStoryId] = useState<string | null>(null);
  const [quests, setQuests] = useState<QuestItemState[]>(() => buildDefaultPhase1AQuestStates());
  const [currentStreak, setCurrentStreak] = useState(0);
  const [targetStreak, setTargetStreak] = useState<number>(
    BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
  );
  const [domLuaBalance, setDomLuaBalance] = useState(
    authState.user?.wallet.dom_lua_balance ?? 0,
  );
  const [domLuaCap, setDomLuaCap] = useState(
    authState.user?.wallet.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  );
  const [claimingQuestCode, setClaimingQuestCode] = useState<string | null>(null);
  const [questStatusMessage, setQuestStatusMessage] = useState<string | null>(null);
  const [passportEntries, setPassportEntries] = useState<readonly PassportProvinceEntry[]>([]);
  const [nationalStories, setNationalStories] = useState<readonly RetentionStoryInput[]>([]);
  const [remoteUnlockedIds, setRemoteUnlockedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [shareStory, setShareStory] = useState<PocketStoryRecord | null>(null);
  const [postcards, setPostcards] = useState<readonly PostcardArchiveItem[]>(() =>
    loadPostcardArchive(),
  );
  const [notebookVisible, setNotebookVisible] = useState(false);
  const [gazetteerCell, setGazetteerCell] = useState<PassportCellItem | null>(null);

  const claimIdempotencyRef = useRef<{
    ownerUserId: string | null;
    keys: Partial<Record<Phase1AQuestCode, string>>;
  }>({ ownerUserId: null, keys: {} });
  const pocketApi = useMemo(() => createPocketSyncApi(apiClient), [apiClient]);

  const refreshLocalStories = useCallback(() => {
    if (!ownerUserId) {
      setStories([]);
      return;
    }
    setStories(appPocketRepo.listStories(ownerUserId));
  }, [ownerUserId]);

  const runSync = useCallback(async () => {
    if (!isAuthenticated || !ownerUserId) {
      setStories([]);
      return;
    }

    setIsSyncing(true);
    try {
      const result = await syncPocket({
        api: pocketApi,
        repo: appPocketRepo,
        ownerUserId,
      });
      setIsOffline(result.networkFailedAtIds);
      setStories(appPocketRepo.listStories(ownerUserId));
    } finally {
      setIsSyncing(false);
    }
  }, [isAuthenticated, ownerUserId, pocketApi]);

  const loadQuestsAndPassport = useCallback(async () => {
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
        // Giữ nguyên danh sách hiện tại khi ngoại tuyến
      }
    }

    if (!isAuthenticated) {
      setQuests(buildDefaultPhase1AQuestStates());
      setCurrentStreak(0);
      setTargetStreak(BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS);
      setPassportEntries([]);
      setRemoteUnlockedIds(new Set());
      return;
    }

    try {
      const daily = await apiClient.request<DailyQuestsResponse>("/quests/daily", {
        method: "GET",
        auth: true,
      });
      const mapped = mapDailyQuestsResponse(daily);
      setQuests(mapped.quests);
      setCurrentStreak(mapped.currentStreak);
      setTargetStreak(mapped.targetStreak);
      setDomLuaBalance(mapped.domLuaBalance);
      setDomLuaCap(mapped.domLuaCap);
      setIsOffline(false);
    } catch (error) {
      if (error instanceof ApiClientError && error.isNetworkError) {
        setIsOffline(true);
      }
    }

    try {
      const passport = await apiClient.request<PassportResponse>("/me/passport", {
        method: "GET",
        auth: true,
      });
      if (Array.isArray(passport.provinces)) {
        setPassportEntries(passport.provinces);
      }
    } catch {
      // Giữ nguyên dữ liệu hiện có khi mất mạng
    }

    try {
      const pocketIds = await apiClient.request<PocketIdsResponse>("/me/pocket/ids", {
        method: "GET",
        auth: true,
      });
      if (Array.isArray(pocketIds.ids)) {
        setRemoteUnlockedIds(new Set(pocketIds.ids));
      }
    } catch {
      // Giữ nguyên dữ liệu hiện có khi mất mạng
    }
  }, [apiClient, isAuthenticated]);

  useEffect(() => {
    if (authState.user !== null) {
      setDomLuaBalance(authState.user.wallet.dom_lua_balance);
      setDomLuaCap(authState.user.wallet.dom_lua_cap);
    } else {
      setDomLuaBalance(0);
      setDomLuaCap(BUSINESS_RULES.DOM_LUA_BALANCE_CAP);
    }
    refreshLocalStories();
    void runSync();
    void loadQuestsAndPassport();
  }, [authState.user, loadQuestsAndPassport, refreshLocalStories, runSync]);

  useFocusEffect(
    useCallback(() => {
      refreshLocalStories();
      setPostcards(loadPostcardArchive());
      if (isAuthenticated) {
        void runSync();
        void loadQuestsAndPassport();
      }
    }, [isAuthenticated, loadQuestsAndPassport, refreshLocalStories, runSync]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active" && isAuthenticated) {
        void runSync();
        void loadQuestsAndPassport();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [isAuthenticated, loadQuestsAndPassport, runSync]);

  const handleDownloadStory = useCallback(
    async (storyId: string) => {
      if (!ownerUserId) return;
      setDownloadingStoryId(storyId);
      try {
        await downloadSinglePocketStory({
          api: pocketApi,
          repo: appPocketRepo,
          ownerUserId,
          storyId,
        });
        setStories(appPocketRepo.listStories(ownerUserId));
        setIsOffline(false);
      } catch (error) {
        if (error instanceof ApiClientError && error.isNetworkError) {
          setIsOffline(true);
        }
      } finally {
        setDownloadingStoryId(null);
      }
    },
    [ownerUserId, pocketApi],
  );

  const handleUpdateScrollPct = useCallback(
    (storyId: string, scrollPct: number) => {
      if (!ownerUserId) return;
      appPocketRepo.updateScrollPct(ownerUserId, storyId, scrollPct);
      setStories(appPocketRepo.listStories(ownerUserId));
    },
    [ownerUserId],
  );

  const handleClaimQuest = useCallback(
    async (questCode: Phase1AQuestCode) => {
      if (!isAuthenticated) {
        authStore.openSignInPrompt();
        return;
      }

      if (claimIdempotencyRef.current.ownerUserId !== ownerUserId) {
        claimIdempotencyRef.current = { ownerUserId, keys: {} };
      }
      const idempotencyKey =
        claimIdempotencyRef.current.keys[questCode] ?? generateUuidV4();
      claimIdempotencyRef.current.keys[questCode] = idempotencyKey;

      setClaimingQuestCode(questCode);
      setQuestStatusMessage(null);
      try {
        const res = await apiClient.request<ClaimQuestResponse>(
          `/quests/${encodeURIComponent(questCode)}/claim`,
          {
            method: "POST",
            auth: true,
            idempotencyKey,
            body: {},
          },
        );
        delete claimIdempotencyRef.current.keys[questCode];

        const applied = applyClaimQuestResponse({
          questCode,
          response: res,
          quests,
          currentStreak,
          targetStreak,
          domLuaCap,
        });

        setDomLuaBalance(applied.domLuaBalance);
        setCurrentStreak(applied.currentStreak);
        setTargetStreak(applied.targetStreak);
        setQuests(applied.quests);
        setQuestStatusMessage(applied.statusMessage);

        const currentUser = authStore.getState().user;
        if (currentUser !== null) {
          authStore.setUser({
            ...currentUser,
            wallet: {
              ...currentUser.wallet,
              dom_lua_balance: applied.domLuaBalance,
            },
          });
        }

        analyticsQueue.track("quest_claimed", {
          quest_code: questCode,
          reward_granted: res.reward_granted,
        });
      } catch (error) {
        if (error instanceof ApiClientError) {
          setQuestStatusMessage(error.userMessage);
          if (error.isNetworkError) setIsOffline(true);
        } else {
          setQuestStatusMessage("Chưa nhận được thưởng lúc này. Bạn thử lại sau nhé.");
        }
      } finally {
        setClaimingQuestCode(null);
      }
    },
    [apiClient, currentStreak, domLuaCap, isAuthenticated, ownerUserId, quests, targetStreak],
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

  const unlockedStoryIds = useMemo(() => {
    const merged = new Set<string>(remoteUnlockedIds);
    for (const s of stories) {
      merged.add(s.storyId);
    }
    return merged;
  }, [remoteUnlockedIds, stories]);

  const trails = useMemo(
    () => buildLanternTrails(nationalStories, unlockedStoryIds),
    [nationalStories, unlockedStoryIds],
  );

  const passportSummary = useMemo(
    () =>
      computeCanonicalPassportSummary({
        stories: nationalStories,
        unlockedStoryIds,
        passportEntries,
        extraUnlockedProvinceCodes: stories.map((s) => s.provinceCode),
      }),
    [nationalStories, passportEntries, stories, unlockedStoryIds],
  );

  const remoteProvinceSet = useMemo(
    () => new Set(passportSummary.remoteIlluminatedProvinces),
    [passportSummary.remoteIlluminatedProvinces],
  );

  const gazetteerMeta = useMemo(() => {
    if (!gazetteerCell) return null;
    const inProvince = nationalStories.filter(
      (s) => s.province_code === gazetteerCell.provinceCode,
    );
    const unlockedCount = inProvince.filter((s) => unlockedStoryIds.has(s.id)).length;
    return {
      status: resolvePassportCellStatus(
        gazetteerCell.provinceCode,
        gazetteerCell.stamped,
        remoteProvinceSet,
      ),
      unlockedCount,
      totalCount: inProvince.length,
    };
  }, [gazetteerCell, nationalStories, remoteProvinceSet, unlockedStoryIds]);

  const notebookEntry = useMemo(() => {
    const base = buildJourneyNotebook({
      stories: nationalStories,
      unlockedStoryIds,
      passportEntries,
      trails,
      streakDays: currentStreak,
      postcards,
    });
    return {
      ...base,
      illuminatedProvincesCount: passportSummary.illuminatedCount,
      fieldStampedProvincesCount: passportSummary.fieldStampedCount,
      milestones: base.milestones.map((milestone) => {
        if (milestone.id === "illuminate-34") {
          return {
            ...milestone,
            current: passportSummary.illuminatedCount,
            completed: passportSummary.illuminatedCount >= passportSummary.totalProvinces,
          };
        }
        if (milestone.id === "field-stamp-5") {
          return {
            ...milestone,
            current: Math.min(5, passportSummary.fieldStampedCount),
            completed: passportSummary.fieldStampedCount >= 5,
          };
        }
        return milestone;
      }),
    };
  }, [
    currentStreak,
    nationalStories,
    passportEntries,
    passportSummary,
    postcards,
    trails,
    unlockedStoryIds,
  ]);

  const handleOpenProvinceOnMap = useCallback(
    (cell: PassportCellItem) => {
      router.push({ pathname: "/(tabs)", params: { province: cell.provinceCode } } as never);
    },
    [router],
  );

  return (
    <>
      <PocketScreen
        claimingQuestCode={claimingQuestCode}
        currentStreak={currentStreak}
        domLuaBalance={domLuaBalance}
        domLuaCap={domLuaCap}
        downloadingStoryId={downloadingStoryId}
        isAuthenticated={isAuthenticated}
        isOffline={isOffline}
        isSyncing={isSyncing}
        nationalStories={nationalStories}
        onClaimQuest={handleClaimQuest}
        onDownloadStory={handleDownloadStory}
        onOpenNotebook={() => setNotebookVisible(true)}
        onOpenProvinceGazetteer={(cell) => setGazetteerCell(cell)}
        onOpenProvinceOnMap={handleOpenProvinceOnMap}
        onOpenSignIn={() => authStore.openSignInPrompt()}
        onShareStory={(story) => setShareStory(story)}
        onSync={runSync}
        onUpdateScrollPct={handleUpdateScrollPct}
        passportEntries={passportEntries}
        passportSummary={passportSummary}
        postcards={postcards}
        quests={quests}
        questStatusMessage={questStatusMessage}
        stories={stories}
        targetStreak={targetStreak}
        trails={trails}
        unlockedStoryIds={unlockedStoryIds}
      />

      <ProvinceGazetteerSheet
        firstStampedAt={gazetteerCell?.firstStampedAt ?? null}
        onClose={() => setGazetteerCell(null)}
        onFocusLandmark={(_landmark, code) => {
          setGazetteerCell(null);
          router.push({ pathname: "/(tabs)", params: { province: code } } as never);
        }}
        onOpenOnMap={(code) => {
          setGazetteerCell(null);
          router.push({ pathname: "/(tabs)", params: { province: code } } as never);
        }}
        provinceCode={gazetteerCell?.provinceCode ?? null}
        status={gazetteerMeta?.status ?? "unexplored"}
        storyCount={gazetteerCell?.count ?? 0}
        totalStoriesInProvince={gazetteerMeta?.totalCount ?? 0}
        unlockedStoryCountInProvince={gazetteerMeta?.unlockedCount ?? 0}
        visible={gazetteerCell !== null}
      />

      <JourneyNotebookModal
        notebook={notebookEntry}
        onClose={() => setNotebookVisible(false)}
        visible={notebookVisible}
      />

      <ShareCardModal
        apiClient={apiClient}
        onClose={() => setShareStory(null)}
        onPostcardGenerated={() => setPostcards(loadPostcardArchive())}
        onShareEventRecorded={() => {
          void loadQuestsAndPassport();
        }}
        story={
          shareStory !== null
            ? buildPocketShareableStory(shareStory, nationalStories)
            : null
        }
        visible={shareStory !== null}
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
