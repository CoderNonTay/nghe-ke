import { useRouter } from "expo-router";
import { useCallback } from "react";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { requireAuth } from "../../src/features/auth/requireAuth";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { MapScreen } from "../../src/features/map/MapScreen";
import type { MapClustersResponse } from "../../src/features/map/useMapFilters";
import { parseMapClustersResponse } from "../../src/features/map/useMapViewport";
import { parseStoryPreview, type StoryPreview } from "../../src/features/story/useReaderPrefs";
import { getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";

/**
 * Tab 1 — Bản Đồ (Màn hình Mở đầu Mặc định, docs/07 mục 2, docs/15 S2-01/S2-04/S2-05).
 * Không yêu cầu đăng nhập để khám phá bản đồ & đọc thử 20%; chỉ bật `SignInSheet`
 * khi người dùng lọc "Đã bỏ túi" hoặc thực hiện hành động mở khóa cần tài khoản.
 */
export default function MapHomeTab() {
  const router = useRouter();
  const authState = useAuthState(authStore);
  const isAuthenticated = authState.status === "authenticated";
  const apiClient = getSharedApiClient();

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

  const handleUnlockAction = useCallback(
    (story: StoryPreview) => {
      requireAuth(() => {
        router.push({ pathname: "/story/[id]", params: { id: story.id } });
      }, authStore);
    },
    [router],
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
      <MapScreen
        fetchClusters={fetchClusters}
        fetchStoryPreview={fetchStoryPreview}
        onOpenReader={handleOpenReader}
        onRequireAuth={handleRequireAuth}
        onUnlockDomLua={handleUnlockAction}
        onUnlockGps={handleUnlockAction}
        userDomLuaBalance={authState.user?.wallet.dom_lua_balance ?? null}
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
