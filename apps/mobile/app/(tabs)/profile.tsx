import {
  buildJourneyNotebook,
  buildLanternTrails,
  computeCanonicalPassportSummary,
  type DailyQuestsResponse,
  type PassportResponse,
  type PocketIdsResponse,
  type PostcardArchiveItem,
  type RetentionPassportEntry,
  type RetentionStoryInput,
  type WalletLedgerEntry,
  type WalletLedgerPage,
} from "@nghe-ke/shared";
import { useFocusEffect } from "expo-router";
import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TactilePressable } from "../../src/components/TactilePressable";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import {
  JourneyNotebookModal,
  loadPostcardArchive,
} from "../../src/features/notebook/JourneyNotebookView";
import { EditProfileScreen } from "../../src/features/profile/EditProfileScreen";
import { type LanUrlSaveResult, ProfileScreen } from "../../src/features/profile/ProfileScreen";
import { DeleteAccountScreen } from "../../src/features/settings/DeleteAccountScreen";
import { PrivacySettingsScreen } from "../../src/features/settings/PrivacySettingsScreen";
import { getSharedApiClient, type UpdateMePayload } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";
import {
  clearRuntimeApiUrl,
  getEffectiveApiBaseUrl,
  isNonProdRuntime,
  setRuntimeApiUrl,
  validateRuntimeApiUrl,
} from "../../src/lib/runtime-api-config";
import { handleSandboxRequest } from "../../src/lib/staging-sandbox";
import { appPocketRepo } from "../../src/offline/app-pocket-repo";

interface FeedTrendingPayload {
  readonly items: readonly RetentionStoryInput[];
}

type ProfileSubView = "main" | "edit" | "privacy" | "delete_account";

function safeReadInitialPostcards(): readonly PostcardArchiveItem[] {
  try {
    return loadPostcardArchive();
  } catch {
    return [];
  }
}

function safeReadInitialLanUrl(): string {
  try {
    return getEffectiveApiBaseUrl();
  } catch {
    return "";
  }
}

interface ProfileBoundaryProps {
  readonly children: ReactNode;
}

interface ProfileBoundaryState {
  readonly hasError: boolean;
}

class ProfileTabErrorBoundary extends Component<ProfileBoundaryProps, ProfileBoundaryState> {
  override state: ProfileBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ProfileBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Giữ app ổn định, hiển thị giao diện khôi phục thay vì văng ứng dụng
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={boundaryStyles.safeArea}>
          <View style={boundaryStyles.box}>
            <Text style={boundaryStyles.title}>Chưa thể mở màn hình Hồ Sơ lúc này</Text>
            <Text style={boundaryStyles.body}>
              Đã xảy ra lỗi khi đọc cài đặt phiên làm việc. Bạn chạm thử lại để khôi phục nhé.
            </Text>
            <TactilePressable
              accessibilityLabel="Thử mở lại màn hình Hồ Sơ"
              accessibilityRole="button"
              onPress={() => this.setState({ hasError: false })}
              style={boundaryStyles.retryButton}
            >
              <Text style={boundaryStyles.retryText}>Thử lại</Text>
            </TactilePressable>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

function ProfilePassportTabInner() {
  const authState = useAuthState(authStore);
  const [subView, setSubView] = useState<ProfileSubView>("main");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [ledgerEntries, setLedgerEntries] = useState<readonly WalletLedgerEntry[]>([]);
  const [passportVisitedCount, setPassportVisitedCount] = useState(0);
  const [passportIlluminatedCount, setPassportIlluminatedCount] = useState(0);
  const [notebookEntries, setNotebookEntries] = useState<{
    readonly stories: readonly RetentionStoryInput[];
    readonly unlockedIds: ReadonlySet<string>;
    readonly passport: readonly RetentionPassportEntry[];
    readonly extraProvinceCodes: readonly string[];
    readonly streakDays: number;
  }>({
    stories: [],
    unlockedIds: new Set(),
    passport: [],
    extraProvinceCodes: [],
    streakDays: 0,
  });
  const [postcards, setPostcards] = useState<readonly PostcardArchiveItem[]>(() =>
    safeReadInitialPostcards(),
  );
  const [notebookVisible, setNotebookVisible] = useState(false);
  const [lanUrl, setLanUrl] = useState(() => safeReadInitialLanUrl());
  const isNonProd = isNonProdRuntime();
  const apiClient = getSharedApiClient();

  useEffect(() => {
    if (authState.status !== "authenticated") {
      setSubView("main");
      setLedgerEntries([]);
      setPassportVisitedCount(0);
      setPassportIlluminatedCount(0);
      setNotebookEntries({
        stories: [],
        unlockedIds: new Set(),
        passport: [],
        extraProvinceCodes: [],
        streakDays: 0,
      });
    }
  }, [authState.status]);

  // Đọc cờ cấu hình công khai (`GET /config`) để hiện đúng liên kết tài khoản thẩm định khi cần (S6-07)
  // và khôi phục phiên nếu còn refresh token trong kho bảo mật của thiết bị.
  useEffect(() => {
    let active = true;

    void apiClient
      .getConfig()
      .then((config) => {
        if (active) {
          authStore.setReviewLoginEnabled(config.review_login);
        }
      })
      .catch(() => undefined);

    if (authStore.getState().status === "guest" && authStore.getAccessToken() === null) {
      void apiClient.hydrateSession().catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [apiClient]);

  const activeUserId = authState.user?.id ?? null;

  const refreshProfileRemoteData = useCallback(async () => {
    if (authState.status !== "authenticated" || activeUserId === null) {
      return;
    }

    const [meRes, ledgerRes, passportRes, pocketIdsRes, feedRes, dailyRes] = await Promise.allSettled([
      apiClient.getMe(),
      apiClient.request<WalletLedgerPage>("/me/wallet/ledger", { auth: true }),
      apiClient.request<PassportResponse>("/me/passport", { auth: true }),
      apiClient.request<PocketIdsResponse>("/me/pocket/ids", { auth: true }),
      apiClient.request<FeedTrendingPayload>("/feed?tab=trending&limit=50", { auth: true }),
      apiClient.request<DailyQuestsResponse>("/quests/daily", { auth: true }),
    ]);

    if (authStore.getState().status !== "authenticated" || authStore.getState().user?.id !== activeUserId) {
      return;
    }

    if (meRes.status === "fulfilled") {
      authStore.setUser(meRes.value);
    }
    if (ledgerRes.status === "fulfilled" && Array.isArray(ledgerRes.value?.items)) {
      setLedgerEntries(ledgerRes.value.items);
    }

    const localStories = appPocketRepo.listStories(activeUserId);
    const localProvinceCodes = localStories.map((s) => s.provinceCode);

    const passportEntries: readonly RetentionPassportEntry[] =
      passportRes.status === "fulfilled" && Array.isArray(passportRes.value?.provinces)
        ? passportRes.value.provinces
        : [];

    let nationalStories: readonly RetentionStoryInput[] = [];
    if (feedRes.status === "fulfilled" && Array.isArray(feedRes.value?.items)) {
      nationalStories = feedRes.value.items;
    } else {
      try {
        const sandboxFeed = (await handleSandboxRequest({
          method: "GET",
          path: "/feed?tab=trending&limit=50",
        })) as FeedTrendingPayload;
        if (Array.isArray(sandboxFeed?.items)) {
          nationalStories = sandboxFeed.items;
        }
      } catch {
        nationalStories = [];
      }
    }

    const unlockedIds =
      pocketIdsRes.status === "fulfilled" && Array.isArray(pocketIdsRes.value?.ids)
        ? new Set(pocketIdsRes.value.ids)
        : new Set<string>();
    for (const localStory of localStories) {
      unlockedIds.add(localStory.storyId);
    }

    const passportSummary = computeCanonicalPassportSummary({
      stories: nationalStories,
      unlockedStoryIds: unlockedIds,
      passportEntries,
      extraUnlockedProvinceCodes: localProvinceCodes,
    });
    setPassportVisitedCount(passportSummary.fieldStampedCount);
    setPassportIlluminatedCount(passportSummary.illuminatedCount);
    const streakDays =
      dailyRes.status === "fulfilled" ? (dailyRes.value?.streak?.current_streak ?? 0) : 0;
    setNotebookEntries({
      stories: nationalStories,
      unlockedIds,
      passport: passportEntries,
      extraProvinceCodes: localProvinceCodes,
      streakDays,
    });
    setPostcards(loadPostcardArchive());
  }, [apiClient, activeUserId, authState.status]);

  useEffect(() => {
    if (authState.status !== "authenticated" || activeUserId === null) {
      return;
    }
    void refreshProfileRemoteData();
  }, [activeUserId, authState.status, refreshProfileRemoteData]);

  useFocusEffect(
    useCallback(() => {
      setPostcards(safeReadInitialPostcards());
      setLanUrl(safeReadInitialLanUrl());
      void refreshProfileRemoteData();
    }, [refreshProfileRemoteData]),
  );

  const notebookEntry = useMemo(() => {
    const trails = buildLanternTrails(notebookEntries.stories, notebookEntries.unlockedIds);
    const passportSummary = computeCanonicalPassportSummary({
      stories: notebookEntries.stories,
      unlockedStoryIds: notebookEntries.unlockedIds,
      passportEntries: notebookEntries.passport,
      extraUnlockedProvinceCodes: notebookEntries.extraProvinceCodes,
    });
    const base = buildJourneyNotebook({
      stories: notebookEntries.stories,
      unlockedStoryIds: notebookEntries.unlockedIds,
      passportEntries: notebookEntries.passport,
      trails,
      streakDays: notebookEntries.streakDays,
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
  }, [notebookEntries, postcards]);

  const handleSaveLanUrl = useCallback((rawUrl: string): LanUrlSaveResult => {
    const check = validateRuntimeApiUrl(rawUrl);
    if (!check.ok) {
      return check;
    }
    try {
      const saved = setRuntimeApiUrl(check.url);
      setLanUrl(saved);
      return { ok: true, url: saved };
    } catch (error) {
      return {
        ok: false,
        errorMessage: error instanceof Error ? error.message : "Không thể lưu địa chỉ máy chủ.",
      };
    }
  }, []);

  const handleResetLanUrl = useCallback((): string => {
    clearRuntimeApiUrl();
    const effective = getEffectiveApiBaseUrl();
    setLanUrl(effective);
    return effective;
  }, []);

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

  const handleSaveProfile = useCallback(
    async (payload: UpdateMePayload) => {
      const updated = await apiClient.updateMe(payload);
      authStore.setUser(updated);
      setSubView("main");
    },
    [apiClient],
  );

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await authStore.logout({
        callRemoteLogout: async (refreshToken) => {
          await apiClient.logoutRemote(refreshToken);
        },
      });
      setSubView("main");
    } finally {
      setIsLoggingOut(false);
    }
  }, [apiClient]);

  if (authState.status === "authenticated" && authState.user !== null) {
    if (subView === "edit") {
      return (
        <EditProfileScreen
          onCancel={() => setSubView("main")}
          onSave={handleSaveProfile}
          user={authState.user}
        />
      );
    }

    if (subView === "privacy") {
      return (
        <PrivacySettingsScreen
          apiClient={apiClient}
          onBack={() => setSubView("main")}
          onOpenDeleteAccount={() => setSubView("delete_account")}
        />
      );
    }

    if (subView === "delete_account") {
      return (
        <DeleteAccountScreen
          apiClient={apiClient}
          onCancel={() => setSubView("privacy")}
          onDeleted={() => setSubView("main")}
          username={authState.user.username}
        />
      );
    }
  }

  return (
    <>
      <ProfileScreen
        apiClient={apiClient}
        isLoggingOut={isLoggingOut}
        isNonProd={isNonProd}
        lanUrl={lanUrl}
        ledgerEntries={ledgerEntries}
        notebookEntry={notebookEntry}
        onEditProfile={() => setSubView("edit")}
        onLogout={handleLogout}
        onOpenNotebook={() => {
          setPostcards(loadPostcardArchive());
          setNotebookVisible(true);
        }}
        onOpenPrivacySettings={() => setSubView("privacy")}
        onOpenSignIn={() => authStore.openSignInPrompt()}
        onResetLanUrl={handleResetLanUrl}
        onSaveLanUrl={handleSaveLanUrl}
        passportIlluminatedCount={passportIlluminatedCount}
        passportVisitedCount={passportVisitedCount}
        sessionMode={authState.sessionMode}
        status={authState.status}
        user={authState.user}
      />

      <JourneyNotebookModal
        notebook={notebookEntry}
        onClose={() => setNotebookVisible(false)}
        visible={notebookVisible}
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

export default function ProfilePassportTab() {
  return (
    <ProfileTabErrorBoundary>
      <ProfilePassportTabInner />
    </ProfileTabErrorBoundary>
  );
}

const boundaryStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F6F1E7",
  },
  box: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    color: "#1E1915",
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: "#6B6056",
    textAlign: "center",
  },
  retryButton: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#9E3B28",
  },
  retryText: {
    fontSize: 15,
    lineHeight: 20,
    color: "#FFFFFF",
  },
});
