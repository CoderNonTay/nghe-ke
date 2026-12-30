import type {
  ClaimQuestResponse,
  DailyQuestsResponse,
  PocketIdsResponse,
  RetentionStoryInput,
} from "@nghe-ke/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { requireAuth } from "../../src/features/auth/requireAuth";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { FeedScreen } from "../../src/features/feed/FeedScreen";
import type { FeedStory } from "../../src/features/feed/StoryFeedCard";
import { NightOracleModal } from "../../src/features/quests/NightOracleModal";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { ApiClientError, getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";
import { handleSandboxRequest } from "../../src/lib/staging-sandbox";
import { generateUuidV4 } from "../../src/lib/uuid";

interface FeedTrendingPayload {
  readonly items: readonly RetentionStoryInput[];
}

export default function SocialFeedTab() {
  const router = useRouter();
  const authState = useAuthState(authStore);
  const isAuthenticated = authState.status === "authenticated" && authState.user !== null;
  const apiClient = getSharedApiClient();

  const [oracleStories, setOracleStories] = useState<readonly RetentionStoryInput[]>([]);
  const [unlockedStoryIds, setUnlockedStoryIds] = useState<ReadonlySet<string>>(() => new Set());
  const [dailyStreak, setDailyStreak] = useState<number>(0);
  const [dailyCheckinClaimed, setDailyCheckinClaimed] = useState<boolean>(false);
  const [dailyCheckinBusy, setDailyCheckinBusy] = useState<boolean>(false);

  const loadRetentionContext = useCallback(async () => {
    try {
      const feedRes = await apiClient.request<FeedTrendingPayload>("/feed?tab=trending&limit=50", {
        method: "GET",
        auth: isAuthenticated,
      });
      if (Array.isArray(feedRes?.items) && feedRes.items.length > 0) {
        setOracleStories(feedRes.items);
      }
    } catch {
      try {
        const sandboxFeed = (await handleSandboxRequest({
          method: "GET",
          path: "/feed?tab=trending&limit=50",
        })) as FeedTrendingPayload;
        if (Array.isArray(sandboxFeed?.items) && sandboxFeed.items.length > 0) {
          setOracleStories(sandboxFeed.items);
        }
      } catch {
        // Giữ nguyên danh sách hiện tại nếu chưa nạp được
      }
    }

    if (!isAuthenticated) {
      setUnlockedStoryIds(new Set());
      setDailyStreak(0);
      setDailyCheckinClaimed(false);
      return;
    }

    const [pocketIdsRes, dailyRes] = await Promise.allSettled([
      apiClient.request<PocketIdsResponse>("/me/pocket/ids", { method: "GET", auth: true }),
      apiClient.request<DailyQuestsResponse>("/quests/daily", { method: "GET", auth: true }),
    ]);

    if (pocketIdsRes.status === "fulfilled" && Array.isArray(pocketIdsRes.value?.ids)) {
      setUnlockedStoryIds(new Set(pocketIdsRes.value.ids));
    }
    if (dailyRes.status === "fulfilled" && dailyRes.value) {
      setDailyStreak(dailyRes.value.streak?.current_streak ?? 0);
      const checkin = dailyRes.value.quests?.find((q) => q.code === "DAILY_CHECKIN");
      setDailyCheckinClaimed(Boolean(checkin?.completed || (checkin?.claimed_today ?? 0) >= 1));
    }
  }, [apiClient, isAuthenticated]);

  useEffect(() => {
    void loadRetentionContext();
  }, [loadRetentionContext]);

  useFocusEffect(
    useCallback(() => {
      void loadRetentionContext();
    }, [loadRetentionContext]),
  );

  const handleOpenStory = useCallback(
    (story: FeedStory) => {
      router.push(`/truyen/${encodeURIComponent(story.slug)}` as never);
    },
    [router],
  );

  const handleSelectOracleStory = useCallback(
    (story: RetentionStoryInput) => {
      router.push({ pathname: "/story/[id]", params: { id: story.id } });
    },
    [router],
  );

  const handlePressDailyCheckin = useCallback(() => {
    requireAuth(async () => {
      if (dailyCheckinBusy) return;
      if (dailyCheckinClaimed) {
        Alert.alert(
          "Dấu Đêm hôm nay đã sáng",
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
          "Đã thắp Dấu Đêm hôm nay",
          `Bạn nhận được +${result.reward_granted} Đốm Lửa${bonusNote} (chuỗi ${nextStreak}/7 ngày).`,
        );
      } catch (error) {
        if (error instanceof ApiClientError && error.code === "QUEST_ALREADY_CLAIMED") {
          setDailyCheckinClaimed(true);
          Alert.alert("Dấu Đêm hôm nay đã sáng", "Bạn đã điểm danh thắp đèn trong hôm nay rồi.");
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
      <FeedScreen
        apiClient={apiClient}
        currentUserId={authState.user?.id ?? null}
        dailyCheckinBusy={dailyCheckinBusy}
        dailyCheckinClaimed={dailyCheckinClaimed}
        dailyStreak={dailyStreak}
        isAuthenticated={isAuthenticated}
        onOpenSignIn={() => authStore.openSignInPrompt()}
        onOpenStory={handleOpenStory}
        onPressDailyCheckin={handlePressDailyCheckin}
        onSelectOracleStory={handleSelectOracleStory}
        oracleStories={oracleStories}
        renderNightOracleModal={(oracleProps) => <NightOracleModal {...oracleProps} />}
        unlockedStoryIds={unlockedStoryIds}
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
