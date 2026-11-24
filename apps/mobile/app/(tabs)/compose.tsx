import type { CreateStoryInput } from "@nghe-ke/shared";
import { useCallback, useRef } from "react";
import type { ReviewerSignInCredentials } from "../../src/features/auth/ReviewerSignInModal";
import { SignInSheet } from "../../src/features/auth/SignInSheet";
import { ComposeWizard } from "../../src/features/composer/ComposeWizard";
import { createComposeDraftStore } from "../../src/features/composer/draft-store";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { getSharedApiClient } from "../../src/lib/api-client";
import { authStore, useAuthState } from "../../src/lib/auth-store";
import { storage } from "../../src/lib/storage";
import { generateUuidV4 } from "../../src/lib/uuid";

// Kho nháp soạn thảo 3 bước gắn trực tiếp vào MMKV và tự dọn khi người dùng đăng xuất
const appDraftStore = createComposeDraftStore(storage, { authStore });

function buildComposeSubmitFingerprint(payload: CreateStoryInput): string {
  return JSON.stringify([
    payload.title,
    payload.category,
    payload.originDeclaration,
    payload.sourceNote ?? "",
    payload.locationType,
    payload.lat,
    payload.lng,
    payload.provinceCode,
    payload.wardDisplayName,
    payload.placeLabel,
    payload.isWardUrban,
    payload.bodyContent,
  ]);
}

export default function ComposeStoryTab() {
  const authState = useAuthState(authStore);
  const ownerUserId = authState.user?.id ?? null;
  const showPhoneNotice =
    authState.status === "authenticated" && authState.user !== null && !authState.user.phone_verified;
  const apiClient = getSharedApiClient();

  // Giữ cố định UUID v4 Idempotency-Key cho tới khi gửi thành công hoặc tài khoản / nội dung bài viết thay đổi
  const pendingSubmitKeyRef = useRef<{
    readonly ownerUserId: string | null;
    readonly fingerprint: string;
    readonly key: string;
  } | null>(null);

  const handleSubmitStory = useCallback(
    async (payload: CreateStoryInput): Promise<boolean> => {
      if (authState.status !== "authenticated" || authStore.getAccessToken() === null) {
        // Mở SignInSheet êm ái cho khách, không ném Error("AUTH_REQUIRED") thành lỗi mạng
        authStore.openSignInPrompt();
        return false;
      }

      const fingerprint = buildComposeSubmitFingerprint(payload);
      const existing = pendingSubmitKeyRef.current;
      const idempotencyKey =
        existing !== null &&
        existing.ownerUserId === ownerUserId &&
        existing.fingerprint === fingerprint
          ? existing.key
          : generateUuidV4();
      pendingSubmitKeyRef.current = { ownerUserId, fingerprint, key: idempotencyKey };

      await apiClient.request("/stories", {
        method: "POST",
        auth: true,
        idempotencyKey,
        body: payload,
      });

      pendingSubmitKeyRef.current = null;
      analyticsQueue.track("story_submitted", {
        category: payload.category,
        province_code: payload.provinceCode,
      });
      return true;
    },
    [apiClient, authState.status, ownerUserId],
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
      <ComposeWizard
        draftStore={appDraftStore}
        onSubmit={handleSubmitStory}
        ownerUserId={ownerUserId}
        phoneVerifiedNotice={showPhoneNotice}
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
