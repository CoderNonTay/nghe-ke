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
  Pressable,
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
import {
  HAIRLINE_WIDTH,
  MINI_DOCK_CLEARANCE_PX,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useTheme, useThemeControl } from "../../theme/ThemeProvider";
import { useOptionalAudioPlayer } from "../audio";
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
  const audioPlayer = useOptionalAudioPlayer();
  const hasMiniAudioDock = Boolean(audioPlayer?.activeTrack);
  const scrollPaddingBottom = 40 + (hasMiniAudioDock ? MINI_DOCK_CLEARANCE_PX : 0);
  const layers = SURFACE_LAYERS[mode];
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const provinceTotal = VIETNAM_PROVINCES.length;

  const [internalNotebookOpen, setInternalNotebookOpen] = useState(false);
  const [lanDraft, setLanDraft] = useState(lanUrl ?? "");
  const [versionTapCount, setVersionTapCount] = useState(0);
  const [debugSectionOpen, setDebugSectionOpen] = useState(false);

  const handleVersionTap = () => {
    setVersionTapCount((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        setDebugSectionOpen((open) => !open);
        return 0;
      }
      return next;
    });
  };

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
            borderRadius: RADII.lg,
            borderCurve: "continuous",
          },
        ]}
      >
        <SettingHelpRow
          helpEffect="Giấy Dó hiển thị nền giấy sáng ấm dễ đọc ban ngày; Đêm Phố Cổ dịu mắt buổi tối; Hệ thống tự đổi theo điện thoại."
          helpSummary="Đổi tông màu sáng hoặc tối cho toàn bộ ứng dụng."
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
            { borderTopColor: layers.hairline, marginTop: 12, paddingTop: 14 },
          ]}
        >
          <SettingHelpRow
            helpEffect="Khắc Gỗ Cổ, Thủy Mặc và Bích Họa áp dụng ngay khi mở tab Bản Đồ."
            helpSummary="Chọn phong cách mỹ thuật vẽ bản đồ 2D."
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
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            {activeMapStyleMeta.subtitleVi}
          </Text>
        </View>
      </View>
    );
  };

  const renderVersionFooterAndDebug = () => (
    <View style={styles.footerBlock}>
      <Pressable
        accessibilityLabel="Phiên bản ứng dụng Nghe Kể 0.1.0"
        accessibilityRole="button"
        hitSlop={10}
        onPress={handleVersionTap}
        style={styles.versionFooterBtn}
      >
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Nghe Kể · Phiên bản 0.1.0
        </Text>
      </Pressable>

      {debugSectionOpen ? (
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>
              Thông tin kỹ thuật
            </Text>
            <Text
              style={[
                typography.caption,
                {
                  color:
                    sessionMeta.tone === "jade"
                      ? colors.secondaryField
                      : sessionMeta.tone === "amber"
                        ? colors.primaryAccessible
                        : colors.textMuted,
                },
              ]}
            >
              {sessionMeta.label}
            </Text>
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{sessionMeta.hint}</Text>

          {isNonProd && onSaveLanUrl !== undefined ? (
            <View style={[styles.lanBox, { borderTopColor: layers.hairline }]}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Địa chỉ máy chủ thử nghiệm
              </Text>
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
                        text: `Đã lưu: ${res.url}`,
                        isError: false,
                      });
                    } else {
                      setLanNotice({ text: res.errorMessage, isError: true });
                    }
                  }}
                  style={[
                    styles.lanButton,
                    { backgroundColor: colors.primaryAccessible },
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
                        text: `Đã khôi phục: ${defaultUrl}`,
                        isError: false,
                      });
                    }}
                    style={[
                      styles.lanButton,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <Text style={[typography.caption, { color: colors.textMuted }]}>Mặc định</Text>
                  </TactilePressable>
                ) : null}
              </View>
            </View>
          ) : null}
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
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: scrollPaddingBottom },
          ]}
        >
          <Text style={[typography.heading, { color: colors.textPrimary }]}>Hồ Sơ</Text>

          <View
            style={[
              styles.card,
              styles.guestCard,
              {
                backgroundColor: colors.surface,
                borderRadius: RADII.lg,
                borderCurve: "continuous",
              },
            ]}
          >
            <SealAvatar displayName="Nghe Kể" size={72} variant="paper" />
            <Text style={[typography.subheading, styles.centerText, { color: colors.textPrimary }]}>
              Khám phá cùng con dấu của riêng bạn
            </Text>
            <Text style={[typography.caption, styles.centerText, { color: colors.textMuted }]}>
              Đăng nhập để giữ Đốm Lửa, Túi Ký Ức và Hộ chiếu {provinceTotal} tỉnh/thành.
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

          {renderThemeSelectorCard()}
          {renderVersionFooterAndDebug()}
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
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: scrollPaddingBottom },
        ]}
      >
        <Text style={[typography.heading, { color: colors.textPrimary }]}>Hồ Sơ</Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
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

          <Text
            numberOfLines={2}
            style={[typography.body, { color: user.bio ? colors.textPrimary : colors.textMuted }]}
          >
            {user.bio && user.bio.trim().length > 0
              ? user.bio
              : "Chạm Chỉnh sửa hồ sơ để thêm lời giới thiệu."}
          </Text>

          <TactilePressable
            accessibilityLabel="Chỉnh sửa hồ sơ"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={onEditProfile}
            style={[
              styles.secondaryButton,
              {
                backgroundColor: colors.surfaceSubtle,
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
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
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
            height={6}
            progress={balanceRatio}
            trackColor={layers.hairline}
          />
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            Mở truyện từ xa bằng Đốm Lửa · thực địa miễn phí.
          </Text>

          {recentLedger.length > 0 ? (
            <View style={[styles.ledgerBox, { borderTopColor: layers.hairline }]}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Biến động gần đây
              </Text>
              {recentLedger.map((entry) => {
                const isCredit = entry.delta_amount >= 0;
                const amountLabel = isCredit
                  ? `+${entry.delta_amount} Đốm Lửa`
                  : `${entry.delta_amount} Đốm Lửa`;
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
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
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
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            Chỉ riêng bạn xem được danh sách tỉnh đã đặt chân.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              Sổ Tay Hành Trình
            </Text>
            <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
              {resolvedNotebook.travelerRankTitle}
            </Text>
          </View>
          <Text style={[typography.body, styles.tabularNums, { color: colors.textPrimary }]}>
            {resolvedIlluminatedCount}/{provinceTotal} tỉnh sáng ·{" "}
            {resolvedNotebook.unlockedArtifactsCount}/12 hiện vật 3D ·{" "}
            {resolvedNotebook.postcardArchive.length} bưu thiếp
          </Text>
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            Dấu ấn bốn phương, manh mối và tập bưu thiếp đã lưu.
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

        {renderThemeSelectorCard()}

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderRadius: RADII.lg,
              borderCurve: "continuous",
            },
          ]}
        >
          <SettingHelpRow
            helpEffect="Nghe Kể chỉ lưu duy nhất 1 tọa độ quét gần nhất và dùng vùng mờ 300–500m bảo vệ địa chỉ."
            helpSummary="Quản lý quyền vị trí GPS, danh sách đã chặn và xóa tài khoản."
            styleMode={mode}
            title="Quyền riêng tư & Tài khoản"
          />
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            Quyền vị trí, danh sách đã chặn và xóa tài khoản.
          </Text>
          <TactilePressable
            accessibilityLabel="Quyền riêng tư & Xóa tài khoản"
            accessibilityRole="button"
            disabled={isLoggingOut}
            onPress={onOpenPrivacySettings}
            style={[
              styles.secondaryButton,
              {
                backgroundColor: colors.surfaceSubtle,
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

        {renderVersionFooterAndDebug()}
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
    gap: 14,
  },
  card: {
    borderRadius: RADII.lg,
    padding: 18,
    gap: 12,
  },
  guestCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 14,
  },
  footerBlock: {
    gap: 10,
    marginTop: 6,
  },
  versionFooterBtn: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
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
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  logoutButton: {
    minHeight: 48,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 4,
  },
});
