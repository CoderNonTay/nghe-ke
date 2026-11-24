import { useCallback, useEffect, useState } from "react";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { EditProfileScreen } from "../../src/features/profile/EditProfileScreen";
import { ProfileScreen } from "../../src/features/profile/ProfileScreen";
import { DeleteAccountScreen } from "../../src/features/settings/DeleteAccountScreen";
import { PrivacySettingsScreen } from "../../src/features/settings/PrivacySettingsScreen";
import { getSharedApiClient, type UpdateMePayload } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";

type ProfileSubView = "main" | "edit" | "privacy" | "delete_account";

export default function ProfilePassportTab() {
  const authState = useAuthState(authStore);
  const [subView, setSubView] = useState<ProfileSubView>("main");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const apiClient = getSharedApiClient();

  useEffect(() => {
    if (authState.status !== "authenticated") {
      setSubView("main");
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
        isLoggingOut={isLoggingOut}
        onEditProfile={() => setSubView("edit")}
        onLogout={handleLogout}
        onOpenPrivacySettings={() => setSubView("privacy")}
        onOpenSignIn={() => authStore.openSignInPrompt()}
        status={authState.status}
        user={authState.user}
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
