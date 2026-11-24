import { BUSINESS_RULES, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { AuthStatus, MeProfile } from "../../lib/auth-store";
import { useTheme } from "../../theme/ThemeProvider";
import { SealAvatar } from "./SealAvatar";

export interface ProfileScreenProps {
  readonly status: AuthStatus;
  readonly user: MeProfile | null;
  readonly onOpenSignIn: () => void;
  readonly onEditProfile: () => void;
  readonly onOpenPrivacySettings: () => void;
  readonly onLogout: () => void | Promise<void>;
  readonly isLoggingOut?: boolean;
}

/**
 * Màn hình Hồ Sơ (Tab 5) cho Phase 1A (docs/07 mục 2, docs/15 S1-06).
 * - Chế độ khách: giải thích lịch sự, nút Đăng nhập mở `SignInSheet`.
 * - Đã đăng nhập: hiện `SealAvatar`, tên, bio, số dư Đốm Lửa (TUYỆT ĐỐI không hiện hạng mục tiền thật Phase 1B),
 *   Hộ chiếu Vùng Đất (34 tỉnh/thành, chỉ chủ tài khoản xem được), nút Sửa hồ sơ, Quyền riêng tư & Xóa tài khoản, và Đăng xuất.
 */
export function ProfileScreen({
  status,
  user,
  onOpenSignIn,
  onEditProfile,
  onOpenPrivacySettings,
  onLogout,
  isLoggingOut = false,
}: ProfileScreenProps) {
  const { colors, typography, isDark } = useTheme();
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const provinceTotal = VIETNAM_PROVINCES.length;

  if (status === "hydrating") {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.primaryAccessible} size="large" />
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Đang khôi phục phiên đăng nhập...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status !== "authenticated" || user === null) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={[typography.heading, { color: colors.textPrimary }]}>Hồ Sơ</Text>

          <View
            style={[
              styles.card,
              styles.guestCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <SealAvatar displayName="Nghe Kể" size={72} variant="paper" />
            <Text style={[typography.subheading, styles.centerText, { color: colors.textPrimary }]}>
              Khám phá cùng con dấu của riêng bạn
            </Text>
            <Text style={[typography.body, styles.centerText, { color: colors.textMuted }]}>
              Bạn vẫn có thể xem bản đồ và đọc thử mọi câu chuyện mà không cần tài khoản. Đăng nhập
              để lưu giữ Đốm Lửa, Túi Ký Ức và Hộ chiếu {provinceTotal} tỉnh/thành đã đặt chân.
            </Text>

            <Pressable
              accessibilityLabel="Đăng nhập tài khoản Nghe Kể"
              accessibilityRole="button"
              onPress={onOpenSignIn}
              style={[
                styles.primaryButton,
                styles.fullWidthButton,
                { backgroundColor: colors.primaryAccessible },
              ]}
            >
              <Text style={[typography.button, { color: primaryButtonTextColor }]}>Đăng nhập</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const domLuaCap = user.wallet.dom_lua_cap || BUSINESS_RULES.DOM_LUA_BALANCE_CAP;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[typography.heading, { color: colors.textPrimary }]}>Hồ Sơ</Text>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.identityRow}>
            <SealAvatar displayName={user.display_name} size={68} />
            <View style={styles.identityMeta}>
              <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                {user.display_name}
              </Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                @{user.username}
              </Text>
            </View>
          </View>

          <Text style={[typography.body, { color: user.bio ? colors.textPrimary : colors.textMuted }]}>
            {user.bio && user.bio.trim().length > 0
              ? user.bio
              : "Chưa có lời giới thiệu. Chạm Chỉnh sửa hồ sơ để thêm vài dòng về bạn."}
          </Text>

          <Pressable
            accessibilityLabel="Chỉnh sửa hồ sơ"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={onEditProfile}
            style={[
              styles.secondaryButton,
              {
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          >
            <Text style={[typography.button, { color: colors.primaryAccessible }]}>
              Chỉnh sửa hồ sơ
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.label, { color: colors.textMuted }]}>Số dư hiện có</Text>
          <View style={styles.balanceRow}>
            <Text style={[typography.storyTitle, { color: colors.primaryAccessible }]}>
              {user.wallet.dom_lua_balance} Đốm Lửa
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Trần tích lũy: {domLuaCap} Đốm Lửa
            </Text>
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Dùng Đốm Lửa để mở khóa truyện từ xa, hoặc đến tận nơi để mở miễn phí bằng thực địa.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.subheading, { color: colors.textPrimary }]}>
            Hộ Chiếu Vùng Đất
          </Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            0/{provinceTotal} tỉnh/thành đã đặt chân · Chỉ hiển thị riêng với bạn.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.subheading, { color: colors.textPrimary }]}>
            Quyền riêng tư &amp; Tài khoản
          </Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Quản lý quyền vị trí, danh sách đã chặn, văn bản pháp lý và yêu cầu xóa tài khoản vĩnh viễn.
          </Text>
          <Pressable
            accessibilityLabel="Quyền riêng tư & Xóa tài khoản"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={onOpenPrivacySettings}
            style={[
              styles.secondaryButton,
              {
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          >
            <Text style={[typography.button, { color: colors.primaryAccessible }]}>
              Quyền riêng tư &amp; Xóa tài khoản
            </Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityLabel="Đăng xuất khỏi tài khoản"
          accessibilityRole="button"
          accessibilityState={{ busy: isLoggingOut, disabled: isLoggingOut }}
          disabled={isLoggingOut}
          onPress={() => {
            void onLogout();
          }}
          style={[
            styles.logoutButton,
            {
              borderColor: colors.alertMystery,
              backgroundColor: colors.surface,
              opacity: isLoggingOut ? 0.6 : 1,
            },
          ]}
        >
          {isLoggingOut ? (
            <ActivityIndicator color={colors.alertMystery} size="small" />
          ) : (
            <Text style={[typography.button, { color: colors.alertMystery }]}>Đăng xuất</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  guestCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 14,
  },
  centerText: {
    textAlign: "center",
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  identityMeta: {
    flex: 1,
    gap: 2,
  },
  balanceRow: {
    gap: 4,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  fullWidthButton: {
    width: "100%",
    marginTop: 4,
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  logoutButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 4,
  },
});
