import {
  ANTIQUE_MAP_ART_STYLES,
  buildJourneyNotebook,
  BUSINESS_RULES,
  type JourneyNotebookEntry,
  VIETNAM_PROVINCES,
  type WalletLedgerEntry,
} from "@nghe-ke/shared";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { SettingHelpRow } from "../../components/SettingHelpRow";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import type { ApiClient } from "../../lib/api-client";
import type { AuthStatus, MeProfile, SessionMode } from "../../lib/auth-store";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme, useThemeControl } from "../../theme/ThemeProvider";
import { JourneyNotebookModal, loadPostcardArchive } from "../notebook/JourneyNotebookView";
import { ReferralInviteCard } from "../share/ReferralInviteCard";
import { SealAvatar } from "./SealAvatar";

export type LanUrlSaveResult =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly errorMessage: string };

export interface ProfileScreenProps {
  readonly status: AuthStatus;
  readonly user: MeProfile | null;
  readonly sessionMode?: SessionMode;
  readonly ledgerEntries?: readonly WalletLedgerEntry[];
  readonly passportVisitedCount?: number;
  readonly passportIlluminatedCount?: number;
  readonly notebookEntry?: JourneyNotebookEntry | null;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly isNonProd?: boolean;
  readonly lanUrl?: string;
  readonly onSaveLanUrl?: (rawUrl: string) => LanUrlSaveResult;
  readonly onResetLanUrl?: () => string;
  readonly onOpenSignIn: () => void;
  readonly onEditProfile: () => void;
  readonly onOpenNotebook?: () => void;
  readonly onOpenPrivacySettings: () => void;
  readonly onLogout: () => void | Promise<void>;
  readonly isLoggingOut?: boolean;
}

/** Chuỗi tóm tắt Hộ Chiếu 34 tỉnh trên Hồ Sơ: `"X/34 tỉnh sáng đèn · Y/34 thực địa"`. */
export function formatProfilePassportSummary(
  illuminatedCount: number,
  fieldCount: number,
  totalProvinces = VIETNAM_PROVINCES.length,
): string {
  const safeField = Math.max(0, Math.min(totalProvinces, Math.floor(fieldCount)));
  const safeIlluminated = Math.max(
    safeField,
    Math.min(totalProvinces, Math.floor(illuminatedCount)),
  );
  return `${safeIlluminated}/${totalProvinces} tỉnh sáng đèn · ${safeField}/${totalProvinces} thực địa`;
}

function getSessionModeBadgeMeta(mode: SessionMode): {
  readonly label: string;
  readonly hint: string;
  readonly tone: "jade" | "amber" | "neutral";
} {
  if (mode === "api") {
    return {
      label: "Máy chủ LAN",
      hint: "Dữ liệu đồng bộ trực tiếp với máy chủ thử nghiệm.",
      tone: "jade",
    };
  }
  if (mode === "sandbox") {
    return {
      label: "Chế độ cục bộ",
      hint: "Đang chạy bộ dữ liệu mẫu ngay trên máy (không cần mạng).",
      tone: "amber",
    };
  }
  return {
    label: "Chế độ khách",
    hint: "Xem bản đồ và đọc thử miễn phí, chưa lưu tiến trình cá nhân.",
    tone: "neutral",
  };
}

function formatLedgerTxLabel(txType: string): string {
  switch (txType) {
    case "WELCOME_BONUS":
      return "Quà chào mừng tân thủ";
    case "QUEST_REWARD":
      return "Thưởng nhiệm vụ hằng ngày";
    case "UNLOCK_SPEND":
      return "Mở khóa truyện từ xa";
    case "REFERRAL_REWARD":
      return "Thưởng mời bạn bè";
    case "PIONEER_REWARD":
      return "Thưởng người kể tiên phong";
    case "ADMIN_ADJUST":
      return "Điều chỉnh hệ thống";
    default:
      return "Biến động Đốm Lửa";
  }
}

/**
 * Màn hình Hồ Sơ (Tab 5) cho Phase 1A (docs/07 mục 2, docs/15 S1-06).
 * - Hiển thị trạng thái phiên (`Máy chủ LAN` vs `Chế độ cục bộ` vs `Chế độ khách`).
 * - Ví Đốm Lửa (`balance / 300` + lịch sử biến động gần nhất).
 * - Hộ Chiếu Vùng Đất (34 tỉnh/thành, chỉ chủ tài khoản xem được).
 * - Bộ chọn giao diện 3 nấc (`Hệ thống` / `Giấy Dó` / `Đêm Phố Cổ`).
 * - Lối tắt đổi địa chỉ máy chủ LAN khi đang ở bản thử nghiệm (`!isProd`).
 */
export function ProfileScreen({
  status,
  user,
  sessionMode,
  ledgerEntries = [],
  passportVisitedCount = 0,
  passportIlluminatedCount,
  notebookEntry = null,
  apiClient,
  isNonProd = false,
  lanUrl,
  onSaveLanUrl,
  onResetLanUrl,
  onOpenSignIn,
  onEditProfile,
  onOpenNotebook,
  onOpenPrivacySettings,
  onLogout,
  isLoggingOut = false,
}: ProfileScreenProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const { overrideMode, setOverrideMode, mapArtStyle, setMapArtStyle } = useThemeControl();
  const layers = SURFACE_LAYERS[mode];
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const provinceTotal = VIETNAM_PROVINCES.length;

  const [internalNotebookOpen, setInternalNotebookOpen] = useState(false);
  const [lanDraft, setLanDraft] = useState(lanUrl ?? "");

  const resolvedNotebook = useMemo<JourneyNotebookEntry>(
    () =>
      notebookEntry ??
      buildJourneyNotebook({
        stories: [],
        unlockedStoryIds: [],
        passportEntries: [],
        trails: [],
        streakDays: 0,
        postcards: loadPostcardArchive(),
      }),
    [notebookEntry],
  );
  const [lanNotice, setLanNotice] = useState<{
    readonly text: string;
    readonly isError: boolean;
  } | null>(null);

  useEffect(() => {
    if (lanUrl !== undefined) {
      setLanDraft(lanUrl);
    }
  }, [lanUrl]);

  const resolvedSessionMode: SessionMode =
    sessionMode ?? (status === "authenticated" ? "api" : "guest");
  const sessionMeta = getSessionModeBadgeMeta(resolvedSessionMode);

  const renderThemeSelectorCard = () => {
    const themeOptions: readonly {
      readonly key: "system" | "day" | "night";
      readonly label: string;
      readonly value: null | "day" | "night";
    }[] = [
      { key: "system", label: "Hệ thống", value: null },
      { key: "day", label: "Giấy Dó", value: "day" },
      { key: "night", label: "Đêm Phố Cổ", value: "night" },
    ];

    const activeMapStyleMeta =
      ANTIQUE_MAP_ART_STYLES.find((item) => item.id === mapArtStyle) ?? ANTIQUE_MAP_ART_STYLES[2];

    const activeThemeKey: "system" | "day" | "night" =
      overrideMode === "day" ? "day" : overrideMode === "night" ? "night" : "system";

    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: layers.hairline,
            borderRadius: RADII.lg,
            borderCurve: "continuous",
          },
          ELEVATION.card,
        ]}
      >
        <SettingHelpRow
          helpEffect="Giấy Dó hiển thị nền giấy sáng ấm dễ đọc ban ngày; Đêm Phố Cổ dịu mắt buổi tối với chữ vàng quỳ; Hệ thống tự đổi theo chế độ sáng/tối của điện thoại."
          helpSummary="Đổi tông màu nền sáng hoặc tối cho toàn bộ ứng dụng và bản đồ Nghe Kể."
          styleMode={mode}
          title="Chất liệu giao diện"
          valueLabel={mode === "night" ? "Đêm Phố Cổ" : "Giấy Dó"}
        />
        <AnimatedSegmentedControl
          accessibilityLabel="Chọn chất liệu giao diện Sáng hoặc Tối"
          onChange={(nextKey) => {
            const matched = themeOptions.find((option) => option.key === nextKey);
            setOverrideMode(matched ? matched.value : null);
          }}
          options={themeOptions.map((option) => ({
            value: option.key,
            label: option.label,
            accessibilityLabel: `Chọn giao diện ${option.label}`,
          }))}
          styleMode={mode}
          tone="amber"
          value={activeThemeKey}
        />

        <View
          style={[
            styles.lanBox,
            { borderTopColor: layers.hairline, marginTop: 14, paddingTop: 14 },
          ]}
        >
          <SettingHelpRow
            helpEffect="Khắc Gỗ Cổ vẽ đường phố nét hải đồ sắc; Thủy Mặc Âm U phủ sương mực trầm liêu trai; Bích Họa Pha Hợp kết hợp phố rõ GPS cùng 113 tiểu họa địa danh tô màu sơn mài."
            helpSummary="Chọn phong cách mỹ thuật vẽ bản đồ 2D toàn quốc — áp dụng ngay lập tức khi quay lại tab Bản Đồ."
            styleMode={mode}
            title="Phong cách bản đồ cổ"
            valueLabel={activeMapStyleMeta.shortLabelVi}
            valueTone="jade"
          />
          <AnimatedSegmentedControl
            accessibilityLabel="Chọn phong cách bản đồ cổ"
            onChange={setMapArtStyle}
            options={ANTIQUE_MAP_ART_STYLES.map((styleOption) => ({
              value: styleOption.id,
              label: styleOption.shortLabelVi,
              accessibilityLabel: `Chọn phong cách bản đồ ${styleOption.labelVi}`,
            }))}
            styleMode={mode}
            tone="jade"
            value={mapArtStyle}
          />
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {activeMapStyleMeta.labelVi}: {activeMapStyleMeta.subtitleVi}.
          </Text>
        </View>
      </View>
    );
  };

  const renderSessionAndLanCard = () => (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: layers.hairline,
          borderRadius: RADII.lg,
          borderCurve: "continuous",
        },
        ELEVATION.card,
      ]}
    >
      <SettingHelpRow
        helpEffect="Máy chủ LAN đồng bộ truyện & tài khoản với máy tính chạy demo; Chế độ cục bộ dùng dữ liệu mẫu sẵn trên máy khi mất mạng; Chế độ khách cho đọc thử chưa lưu tiến trình."
        helpSummary="Hiển thị nguồn dữ liệu ứng dụng đang kết nối ở bản thử nghiệm."
        styleMode={mode}
        title="Phiên làm việc"
        valueLabel={sessionMeta.label}
        valueTone={sessionMeta.tone === "jade" ? "jade" : sessionMeta.tone === "amber" ? "primary" : "muted"}
      />
      <Text style={[typography.caption, { color: colors.textMuted }]}>{sessionMeta.hint}</Text>

      {isNonProd && onSaveLanUrl !== undefined ? (
        <View style={[styles.lanBox, { borderTopColor: layers.hairline }]}>
          <SettingHelpRow
            compact
            helpEffect="Lưu địa chỉ IP Wi-Fi nội bộ (ví dụ http://192.168.1.192:4000/api/v1) để điện thoại kết nối tới máy chủ chạy trên máy tính; bấm Mặc định để khôi phục."
            helpSummary="Đổi địa chỉ máy chủ API thử nghiệm trong cùng mạng Wi-Fi."
            styleMode={mode}
            title="Địa chỉ máy chủ LAN (Thử nghiệm)"
          />
          <TextInput
            accessibilityLabel="Địa chỉ máy chủ LAN API"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={(value) => {
              setLanDraft(value);
              if (lanNotice !== null) setLanNotice(null);
            }}
            placeholder="http://192.168.1.25:4000/api/v1"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.lanInput,
              typography.caption,
              {
                color: colors.textPrimary,
                backgroundColor: colors.background,
                borderColor: layers.hairline,
              },
            ]}
            value={lanDraft}
          />
          {lanNotice !== null ? (
            <Text
              accessibilityRole={lanNotice.isError ? "alert" : "text"}
              style={[
                typography.caption,
                {
                  color: lanNotice.isError ? colors.alertMystery : colors.secondaryField,
                },
              ]}
            >
              {lanNotice.text}
            </Text>
          ) : null}
          <View style={styles.lanActionsRow}>
            <TactilePressable
              accessibilityLabel="Lưu địa chỉ máy chủ LAN"
              accessibilityRole="button"
              onPress={() => {
                const res = onSaveLanUrl(lanDraft);
                if (res.ok) {
                  setLanDraft(res.url);
                  setLanNotice({
                    text: `Đã lưu máy chủ: ${res.url}`,
                    isError: false,
                  });
                } else {
                  setLanNotice({ text: res.errorMessage, isError: true });
                }
              }}
              style={[
                styles.lanButton,
                { backgroundColor: colors.primaryAccessible, borderColor: colors.primaryAccessible },
              ]}
            >
              <Text style={[typography.caption, { color: primaryButtonTextColor }]}>
                Lưu địa chỉ
              </Text>
            </TactilePressable>

            {onResetLanUrl !== undefined ? (
              <TactilePressable
                accessibilityLabel="Khôi phục địa chỉ máy chủ mặc định"
                accessibilityRole="button"
                onPress={() => {
                  const defaultUrl = onResetLanUrl();
                  setLanDraft(defaultUrl);
                  setLanNotice({
                    text: `Đã khôi phục mặc định: ${defaultUrl}`,
                    isError: false,
                  });
                }}
                style={[
                  styles.lanButton,
                  { backgroundColor: colors.background, borderColor: layers.hairline },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textMuted }]}>Mặc định</Text>
              </TactilePressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );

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
              {
                backgroundColor: colors.surface,
                borderColor: layers.hairline,
                borderRadius: RADII.lg,
                borderCurve: "continuous",
              },
              ELEVATION.card,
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

            <TactilePressable
              accessibilityLabel="Đăng nhập tài khoản Nghe Kể"
              accessibilityRole="button"
              onPress={onOpenSignIn}
              style={[
                styles.primaryButton,
                styles.fullWidthButton,
                { backgroundColor: colors.primaryAccessible, borderCurve: "continuous" },
              ]}
            >
              <Text style={[typography.button, { color: primaryButtonTextColor }]}>Đăng nhập</Text>
            </TactilePressable>
          </View>

          {renderSessionAndLanCard()}
          {renderThemeSelectorCard()}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const resolvedFieldCount = Math.max(0, Math.min(provinceTotal, Math.floor(passportVisitedCount)));
  const resolvedIlluminatedCount = Math.max(
    resolvedFieldCount,
    Math.min(provinceTotal, Math.floor(passportIlluminatedCount ?? resolvedFieldCount)),
  );
  const passportSummaryLine = formatProfilePassportSummary(
    resolvedIlluminatedCount,
    resolvedFieldCount,
    provinceTotal,
  );

  const domLuaCap = user.wallet.dom_lua_cap || BUSINESS_RULES.DOM_LUA_BALANCE_CAP;
  const balanceRatio = Math.max(0, Math.min(1, user.wallet.dom_lua_balance / Math.max(1, domLuaCap)));
  const recentLedger = ledgerEntries.slice(0, 4);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[typography.heading, { color: colors.textPrimary }]}>Hồ Sơ</Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
            ELEVATION.card,
          ]}
        >
          <View style={styles.identityRow}>
            <SealAvatar displayName={user.display_name} size={64} />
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

          <TactilePressable
            accessibilityLabel="Chỉnh sửa hồ sơ"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={onEditProfile}
            style={[
              styles.secondaryButton,
              {
                borderColor: layers.hairline,
                backgroundColor: colors.background,
                borderCurve: "continuous",
              },
            ]}
          >
            <Text style={[typography.button, { color: colors.primaryAccessible }]}>
              Chỉnh sửa hồ sơ
            </Text>
          </TactilePressable>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
            ELEVATION.card,
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              Ví Đốm Lửa
            </Text>
            <Text
              style={[
                typography.label,
                styles.tabularNums,
                { color: colors.primaryAccessible },
              ]}
            >
              {user.wallet.dom_lua_balance} / {domLuaCap}
            </Text>
          </View>
          <AnimatedProgressBar
            fillColor={colors.primaryAccessible}
            height={7}
            progress={balanceRatio}
            trackColor={layers.hairline}
          />
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Dùng Đốm Lửa để mở khóa truyện từ xa, hoặc đến tận nơi để mở miễn phí bằng thực địa.
          </Text>

          {recentLedger.length > 0 ? (
            <View style={[styles.ledgerBox, { borderTopColor: layers.hairline }]}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Biến động gần đây
              </Text>
              {recentLedger.map((entry) => {
                const isCredit = entry.delta_amount >= 0;
                const amountLabel = isCredit
                  ? `+${entry.delta_amount}đ`
                  : `${entry.delta_amount}đ`;
                return (
                  <View key={entry.id} style={styles.ledgerRow}>
                    <Text
                      numberOfLines={1}
                      style={[typography.caption, styles.ledgerLabel, { color: colors.textPrimary }]}
                    >
                      {formatLedgerTxLabel(entry.tx_type)}
                    </Text>
                    <Text
                      style={[
                        typography.caption,
                        styles.tabularNums,
                        { color: isCredit ? colors.secondaryField : colors.textMuted },
                      ]}
                    >
                      {amountLabel}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
            ELEVATION.card,
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              Hộ Chiếu Vùng Đất
            </Text>
            <Text
              style={[
                typography.label,
                styles.tabularNums,
                { color: colors.secondaryField },
              ]}
            >
              {resolvedIlluminatedCount}/{provinceTotal}
            </Text>
          </View>
          <Text style={[typography.body, styles.tabularNums, { color: colors.textPrimary }]}>
            {passportSummaryLine}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Chỉ hiển thị riêng với bạn · danh sách tỉnh/thành đã đặt chân không công khai.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
            ELEVATION.card,
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              Sổ Tay Hành Trình
            </Text>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
              ]}
            >
              <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
                {resolvedNotebook.travelerRankTitle}
              </Text>
            </View>
          </View>
          <Text style={[typography.body, styles.tabularNums, { color: colors.textPrimary }]}>
            {resolvedNotebook.illuminatedProvincesCount}/34 tỉnh sáng ·{" "}
            {resolvedNotebook.unlockedArtifactsCount}/12 hiện vật 3D ·{" "}
            {resolvedNotebook.postcardArchive.length} bưu thiếp
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Lưu dấu bốn phương Bắc – Trung – Nam – Biển Đảo, nhật ký manh mối cung đường và bưu thiếp Giấy Dó.
          </Text>
          <TactilePressable
            accessibilityLabel="Mở Sổ Tay Hành Trình Lữ Khách"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={() => {
              if (onOpenNotebook) {
                onOpenNotebook();
              } else {
                setInternalNotebookOpen(true);
              }
            }}
            style={[
              styles.secondaryButton,
              {
                borderColor: layers.jadeBorder,
                backgroundColor: layers.jadeTint,
                borderCurve: "continuous",
              },
            ]}
          >
            <Text style={[typography.button, { color: colors.secondaryField }]}>
              Mở Sổ Tay Hành Trình
            </Text>
          </TactilePressable>
        </View>

        <ReferralInviteCard apiClient={apiClient} referralCode={user.referral_code} />

        {renderSessionAndLanCard()}
        {renderThemeSelectorCard()}

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
            ELEVATION.card,
          ]}
        >
          <SettingHelpRow
            helpEffect="Nghe Kể chỉ lưu duy nhất 1 tọa độ quét gần nhất (không lưu lịch sử di chuyển) và dùng vùng mờ 300–500m bảo vệ địa chỉ; bạn có thể thu hồi quyền hoặc xóa tài khoản bất cứ lúc nào."
            helpSummary="Quản lý quyền vị trí GPS, danh sách người đã chặn, điều khoản và xóa tài khoản."
            styleMode={mode}
            title="Quyền riêng tư & Tài khoản"
          />
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Quản lý quyền vị trí, danh sách đã chặn, văn bản pháp lý và yêu cầu xóa tài khoản vĩnh viễn.
          </Text>
          <TactilePressable
            accessibilityLabel="Quyền riêng tư & Xóa tài khoản"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={onOpenPrivacySettings}
            style={[
              styles.secondaryButton,
              {
                borderColor: layers.hairline,
                backgroundColor: colors.background,
                borderCurve: "continuous",
              },
            ]}
          >
            <Text style={[typography.button, { color: colors.primaryAccessible }]}>
              Quyền riêng tư &amp; Xóa tài khoản
            </Text>
          </TactilePressable>
        </View>

        <TactilePressable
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
              borderCurve: "continuous",
              opacity: isLoggingOut ? 0.6 : 1,
            },
          ]}
        >
          {isLoggingOut ? (
            <ActivityIndicator color={colors.alertMystery} size="small" />
          ) : (
            <Text style={[typography.button, { color: colors.alertMystery }]}>Đăng xuất</Text>
          )}
        </TactilePressable>
      </ScrollView>

      {onOpenNotebook === undefined ? (
        <JourneyNotebookModal
          notebook={resolvedNotebook}
          onClose={() => setInternalNotebookOpen(false)}
          styleMode={mode}
          visible={internalNotebookOpen}
        />
      ) : null}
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
    paddingBottom: 96,
    gap: 12,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: HAIRLINE_WIDTH,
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
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  statusPill: {
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  segmentedBar: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  lanBox: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 12,
    gap: 8,
  },
  lanInput: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  lanActionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  lanButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  balanceTrack: {
    height: 6,
    width: "100%",
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  balanceFill: {
    height: 6,
    borderRadius: RADII.full,
  },
  ledgerBox: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    gap: 6,
  },
  ledgerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  ledgerLabel: {
    flex: 1,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: RADII.md,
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
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  logoutButton: {
    minHeight: 48,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 4,
  },
});
