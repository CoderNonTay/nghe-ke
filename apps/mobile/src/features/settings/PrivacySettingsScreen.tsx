import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { POLICY_VERSIONS } from "../../lib/auth-store";
import { useTheme } from "../../theme/ThemeProvider";

export const PUBLIC_LEGAL_LINKS = {
  terms: "https://ngheke.vn/phap-ly/dieu-khoan-su-dung",
  privacy: "https://ngheke.vn/phap-ly/chinh-sach-quyen-rieng-tu",
  communityRules: "https://ngheke.vn/phap-ly/quy-tac-cong-dong",
  about: "https://ngheke.vn/gioi-thieu",
  urgentContact: "https://ngheke.vn/lien-he-khan",
} as const;

export interface BlockedUserSummary {
  readonly user_id: string;
  readonly username: string;
  readonly display_name: string;
  readonly avatar_url?: string | null;
  readonly blocked_at: string;
}

/** Tạo đường dẫn `DELETE /blocks/:userId` từ mục danh sách chặn chuẩn `GET /me/blocks`. */
export function buildUnblockUserPath(
  user: Pick<BlockedUserSummary, "user_id">,
): string {
  return `/blocks/${encodeURIComponent(user.user_id)}`;
}

/** Loại bỏ tài khoản đã bỏ chặn khỏi danh sách theo đúng khóa `user_id`. */
export function removeUnblockedUser(
  users: readonly BlockedUserSummary[],
  userId: string,
): BlockedUserSummary[] {
  return users.filter((item) => item.user_id !== userId);
}

/** Tạo body cho `POST /me/consents` với đúng phiên bản `POLICY_VERSIONS[consentType]`. */
export function buildPrivacyConsentPayload(
  consentType: "LOCATION" | "PUSH",
  granted: boolean,
): {
  readonly consent_type: "LOCATION" | "PUSH";
  readonly policy_version: string;
  readonly granted: boolean;
} {
  return {
    consent_type: consentType,
    policy_version: POLICY_VERSIONS[consentType],
    granted,
  };
}

export interface PrivacySettingsScreenProps {
  readonly initialLocationConsent?: boolean;
  readonly initialPushConsent?: boolean;
  readonly initialBlockedUsers?: readonly BlockedUserSummary[];
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onBack?: () => void;
  readonly onOpenDeleteAccount: () => void;
  readonly onOpenUrl?: (url: string) => void;
}

/**
 * Màn hình Cài đặt & Quyền riêng tư (docs/07 mục 5.6, docs/15 S6-03):
 * - Giải thích cam kết không lưu lịch sử di chuyển và cho phép rút lại đồng ý vị trí / thông báo (`POST /me/consents`).
 * - Quản lý Danh sách đã chặn (`GET /me/blocks` & `DELETE /blocks/:userId`).
 * - Liên kết tới các trang pháp lý công khai và trang Giới thiệu.
 * - Dẫn tới luồng Xóa tài khoản hai pha (`DeleteAccountScreen`).
 */
export function PrivacySettingsScreen({
  initialLocationConsent = false,
  initialPushConsent = false,
  initialBlockedUsers,
  apiClient,
  onBack,
  onOpenDeleteAccount,
  onOpenUrl,
}: PrivacySettingsScreenProps) {
  const { colors, typography } = useTheme();
  const [locationConsent, setLocationConsent] = useState(initialLocationConsent);
  const [pushConsent, setPushConsent] = useState(initialPushConsent);
  const [savingConsent, setSavingConsent] = useState<"LOCATION" | "PUSH" | null>(
    null,
  );
  const [blockedUsers, setBlockedUsers] = useState<readonly BlockedUserSummary[]>(
    initialBlockedUsers ?? [],
  );
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const loadBlockedUsers = useCallback(async () => {
    if (apiClient === undefined || initialBlockedUsers !== undefined) return;
    setLoadingBlocks(true);
    try {
      const response = await apiClient.request<{
        readonly items: readonly BlockedUserSummary[];
      }>("/me/blocks", {
        method: "GET",
        auth: true,
      });
      setBlockedUsers(response.items ?? []);
    } catch {
      // Không chặn màn hình cài đặt nếu lỗi tải danh sách chặn
    } finally {
      setLoadingBlocks(false);
    }
  }, [apiClient, initialBlockedUsers]);

  useEffect(() => {
    void loadBlockedUsers();
  }, [loadBlockedUsers]);

  const handleToggleConsent = async (
    consentType: "LOCATION" | "PUSH",
    nextGranted: boolean,
  ) => {
    setFeedbackError(null);
    setSavingConsent(consentType);

    if (consentType === "LOCATION") setLocationConsent(nextGranted);
    if (consentType === "PUSH") setPushConsent(nextGranted);

    try {
      if (apiClient !== undefined) {
        await apiClient.request("/me/consents", {
          method: "POST",
          auth: true,
          body: buildPrivacyConsentPayload(consentType, nextGranted),
        });
      }
    } catch (error) {
      if (consentType === "LOCATION") setLocationConsent(!nextGranted);
      if (consentType === "PUSH") setPushConsent(!nextGranted);
      setFeedbackError(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa lưu được thay đổi quyền riêng tư lúc này.",
      );
    } finally {
      setSavingConsent(null);
    }
  };

  const handleUnblock = async (user: BlockedUserSummary) => {
    const userId = user.user_id;
    if (unblockingId !== null) return;
    setUnblockingId(userId);
    setFeedbackError(null);

    try {
      if (apiClient !== undefined) {
        await apiClient.request(buildUnblockUserPath(user), {
          method: "DELETE",
          auth: true,
        });
      }
      setBlockedUsers((prev) => removeUnblockedUser(prev, userId));
    } catch (error) {
      setFeedbackError(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa bỏ chặn được lúc này. Bạn thử lại nhé.",
      );
    } finally {
      setUnblockingId(null);
    }
  };

  const openExternal = (url: string) => {
    if (onOpenUrl !== undefined) {
      onOpenUrl(url);
      return;
    }
    void Linking.openURL(url).catch(() => undefined);
  };

  const openDeviceSettings = () => {
    void Linking.openSettings().catch(() => undefined);
  };

  const legalRows: readonly { readonly label: string; readonly url: string }[] =
    [
      { label: "Điều khoản sử dụng", url: PUBLIC_LEGAL_LINKS.terms },
      { label: "Chính sách quyền riêng tư", url: PUBLIC_LEGAL_LINKS.privacy },
      { label: "Quy tắc cộng đồng", url: PUBLIC_LEGAL_LINKS.communityRules },
      { label: "Giới thiệu & Thông tin pháp lý", url: PUBLIC_LEGAL_LINKS.about },
      { label: "Liên hệ khẩn về nội dung", url: PUBLIC_LEGAL_LINKS.urgentContact },
    ];

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          {onBack !== undefined ? (
            <TactilePressable
              accessibilityLabel="Quay lại"
              accessibilityRole="button"
              onPress={onBack}
              style={styles.backButton}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                ← Quay lại
              </Text>
            </TactilePressable>
          ) : null}
          <Text style={[typography.heading, { color: colors.textPrimary }]}>
            Cài đặt & Quyền riêng tư
          </Text>
        </View>

        {feedbackError !== null ? (
          <Text
            accessibilityRole="alert"
            style={[typography.caption, { color: colors.alertMystery }]}
          >
            {feedbackError}
          </Text>
        ) : null}

        {/* Quyền vị trí */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={styles.switchMeta}>
              <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                Quyền vị trí thực địa
              </Text>
              <Text style={[typography.body, { color: colors.textMuted }]}>
                Chỉ sử dụng khi bạn chủ động bấm Quét quanh đây để mở khóa miễn phí. Nghe Kể không hiển thị vị trí công khai, không lưu lịch sử di chuyển và tự xóa mốc quét gần nhất sau{" "}
                {BUSINESS_RULES.LAST_CHECKIN_RETENTION_DAYS} ngày.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Đồng ý sử dụng vị trí khi quét thực địa"
              disabled={savingConsent === "LOCATION"}
              onValueChange={(next) => {
                void handleToggleConsent("LOCATION", next);
              }}
              thumbColor={colors.surface}
              trackColor={{
                false: colors.border,
                true: colors.primaryAccessible,
              }}
              value={locationConsent}
            />
          </View>

          <TactilePressable
            accessibilityLabel="Mở Cài đặt quyền vị trí của hệ điều hành"
            accessibilityRole="button"
            onPress={openDeviceSettings}
            style={[
              styles.secondaryButton,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
              Mở Cài đặt quyền của thiết bị
            </Text>
          </TactilePressable>
        </View>

        {/* Thông báo đẩy */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={styles.switchMeta}>
              <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                Thông báo đẩy tiết chế
              </Text>
              <Text style={[typography.body, { color: colors.textMuted }]}>
                Nhận thông báo kết quả duyệt truyện và tối đa 3 gợi ý mỗi tuần trong khung giờ 11–13 giờ hoặc 19–21 giờ.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Bật hoặc tắt thông báo đẩy"
              disabled={savingConsent === "PUSH"}
              onValueChange={(next) => {
                void handleToggleConsent("PUSH", next);
              }}
              thumbColor={colors.surface}
              trackColor={{
                false: colors.border,
                true: colors.primaryAccessible,
              }}
              value={pushConsent}
            />
          </View>
        </View>

        {/* Danh sách đã chặn */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.subheading, { color: colors.textPrimary }]}>
            Danh sách đã chặn
          </Text>
          {loadingBlocks ? (
            <ActivityIndicator color={colors.primaryAccessible} size="small" />
          ) : blockedUsers.length === 0 ? (
            <Text style={[typography.body, { color: colors.textMuted }]}>
              Bạn chưa chặn tài khoản nào.
            </Text>
          ) : (
            <View style={styles.blockList}>
              {blockedUsers.map((user) => (
                <View
                  key={user.user_id}
                  style={[
                    styles.blockedRow,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <View style={styles.blockedMeta}>
                    <Text
                      style={[
                        typography.bodySemiBold,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {user.display_name}
                    </Text>
                    <Text
                      style={[typography.caption, { color: colors.textMuted }]}
                    >
                      @{user.username}
                    </Text>
                  </View>

                  <TactilePressable
                    accessibilityLabel={`Bỏ chặn ${user.display_name}`}
                    accessibilityRole="button"
                    disabled={unblockingId === user.user_id}
                    onPress={() => {
                      void handleUnblock(user);
                    }}
                    style={[
                      styles.unblockButton,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.label,
                        { color: colors.primaryAccessible },
                      ]}
                    >
                      {unblockingId === user.user_id ? "Đang gỡ..." : "Bỏ chặn"}
                    </Text>
                  </TactilePressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Văn bản pháp lý */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.subheading, { color: colors.textPrimary }]}>
            Pháp lý & Minh bạch
          </Text>
          {legalRows.map((row) => (
            <TactilePressable
              accessibilityLabel={row.label}
              accessibilityRole="link"
              key={row.url}
              onPress={() => openExternal(row.url)}
              style={[styles.legalRow, { borderTopColor: colors.border }]}
            >
              <Text style={[typography.body, { color: colors.textPrimary }]}>
                {row.label}
              </Text>
              <Text
                style={[typography.label, { color: colors.primaryAccessible }]}
              >
                →
              </Text>
            </TactilePressable>
          ))}
        </View>

        {/* Xóa tài khoản */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.alertMystery,
            },
          ]}
        >
          <Text style={[typography.subheading, { color: colors.alertMystery }]}>
            Xóa tài khoản
          </Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Bạn có thể xóa tài khoản vĩnh viễn ngay trong ứng dụng, kèm tùy chọn gỡ hoặc ẩn danh các câu chuyện đã đăng.
          </Text>
          <TactilePressable
            accessibilityLabel="Mở màn hình xóa tài khoản"
            accessibilityRole="button"
            onPress={onOpenDeleteAccount}
            style={[
              styles.dangerButton,
              {
                borderColor: colors.alertMystery,
                backgroundColor: colors.background,
              },
            ]}
          >
            <Text style={[typography.button, { color: colors.alertMystery }]}>
              Tiếp tục xóa tài khoản
            </Text>
          </TactilePressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  header: {
    gap: 6,
  },
  backButton: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "flex-start",
    paddingRight: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  switchMeta: {
    flex: 1,
    gap: 6,
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  blockList: {
    gap: 8,
  },
  blockedRow: {
    borderTopWidth: 1,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  blockedMeta: {
    flex: 1,
    gap: 2,
  },
  unblockButton: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  legalRow: {
    minHeight: 48,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  dangerButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
