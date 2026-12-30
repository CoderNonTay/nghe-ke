import { useRouter } from "expo-router";
import { useCallback } from "react";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { FeedScreen } from "../../src/features/feed/FeedScreen";
import type { FeedStory } from "../../src/features/feed/StoryFeedCard";
import { getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";

export default function SocialFeedTab() {
  const router = useRouter();
  const authState = useAuthState(authStore);
  const isAuthenticated = authState.status === "authenticated" && authState.user !== null;
  const apiClient = getSharedApiClient();

  const handleOpenStory = useCallback(
    (story: FeedStory) => {
      router.push(`/truyen/${encodeURIComponent(story.slug)}` as never);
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
      <FeedScreen
        apiClient={apiClient}
        currentUserId={authState.user?.id ?? null}
        isAuthenticated={isAuthenticated}
        onOpenSignIn={() => authStore.openSignInPrompt()}
        onOpenStory={handleOpenStory}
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
