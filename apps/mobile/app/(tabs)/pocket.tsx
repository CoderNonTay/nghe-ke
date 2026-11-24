import {
  BUSINESS_RULES,
  type ClaimQuestResponse,
  type DailyQuestsResponse,
  type PassportResponse,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { PocketScreen } from "../../src/features/pocket/PocketScreen";
import type { PassportProvinceEntry } from "../../src/features/quests/PassportGrid";
import {
  applyClaimQuestResponse,
  buildDefaultPhase1AQuestStates,
  mapDailyQuestsResponse,
  type Phase1AQuestCode,
  type QuestItemState,
} from "../../src/features/quests/QuestStation";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { ApiClientError, getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";
import { generateUuidV4 } from "../../src/lib/uuid";
import { appPocketRepo } from "../../src/offline/app-pocket-repo";
import type { PocketStoryRecord } from "../../src/offline/pocket-repo";
import {
  createPocketSyncApi,
  downloadSinglePocketStory,
  syncPocket,
} from "../../src/offline/pocket-sync";

export default function MemoryPocketTab() {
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

  // Giữ cố định UUID v4 Idempotency-Key theo từng questCode & tài khoản khi retry; chỉ xóa sau khi nhận thưởng thành công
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
    if (!isAuthenticated) {
      setQuests(buildDefaultPhase1AQuestStates());
      setCurrentStreak(0);
      setTargetStreak(BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS);
      setPassportEntries([]);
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

  // Tự đồng bộ Túi Ký Ức mỗi khi ứng dụng trở lại tiền cảnh (docs/15 S3-05)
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
        // Chỉ tạo khóa mới cho lượt sau khi đã nhận thưởng thành công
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
        onClaimQuest={handleClaimQuest}
        onDownloadStory={handleDownloadStory}
        onOpenSignIn={() => authStore.openSignInPrompt()}
        onSync={runSync}
        onUpdateScrollPct={handleUpdateScrollPct}
        passportEntries={passportEntries}
        quests={quests}
        questStatusMessage={questStatusMessage}
        stories={stories}
        targetStreak={targetStreak}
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
