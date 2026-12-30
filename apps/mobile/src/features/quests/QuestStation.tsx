import {
  BUSINESS_RULES,
  type ClaimQuestResponse,
  type DailyQuestsResponse,
} from "@nghe-ke/shared";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, StyleSheet, Text, View } from "react-native";
import { Circle, Path, Svg } from "react-native-svg";
import { TactilePressable } from "../../components/TactilePressable";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useReducedMotion } from "../../theme/motion";
import { useTheme } from "../../theme/ThemeProvider";

/** Ngưỡng chênh lệch so với trần ví để cảnh báo nhẹ "Túi Đốm Lửa sắp đầy" (docs/15 S3-04). */
export const DOM_LUA_NEAR_CAP_THRESHOLD_DELTA = 30;

export type Phase1AQuestCode = "DAILY_CHECKIN" | "READ_COMPLETE" | "WALK_BY_SCAN" | "SHARE_CARD";

export interface QuestDefinitionItem {
  readonly code: Phase1AQuestCode;
  readonly title: string;
  readonly description: string;
  readonly rewardDomLua: number;
}

export interface QuestItemState {
  readonly code: string;
  readonly title: string;
  readonly description: string;
  readonly rewardDomLua: number;
  readonly eligible: boolean;
  readonly claimedToday: boolean;
  readonly claimedCount?: number;
  readonly dailyLimit?: number;
}

/**
 * Danh mục nhiệm vụ hằng ngày được phép hiển thị ở Phase 1A (AGENTS.md Quy tắc 6, docs/15 S3-04).
 */
export const PHASE_1A_QUESTS: readonly QuestDefinitionItem[] = [
  {
    code: "DAILY_CHECKIN",
    title: "Điểm danh bên hiên trà",
    description: "Ghé Nghe Kể mỗi ngày để giữ nhịp chuỗi 7 ngày liên tiếp.",
    rewardDomLua: BUSINESS_RULES.QUEST_DAILY_CHECKIN_REWARD,
  },
  {
    code: "READ_COMPLETE",
    title: "Đọc trọn vẹn 1 câu chuyện",
    description: "Đọc đến cuối một truyện đã mở khóa với thời gian đọc tự nhiên.",
    rewardDomLua: BUSINESS_RULES.QUEST_READ_COMPLETE_REWARD,
  },
  {
    code: "WALK_BY_SCAN",
    title: "Đi ngang bỏ túi thực địa",
    description: "Quét và mở khóa hoặc bỏ túi ít nhất 1 câu chuyện quanh bước chân bạn.",
    rewardDomLua: BUSINESS_RULES.QUEST_WALK_BY_SCAN_REWARD,
  },
  {
    code: "SHARE_CARD",
    title: "Chia sẻ thẻ câu chuyện",
    description: "Lan tỏa một câu chuyện vùng đất đến bạn bè của bạn.",
    rewardDomLua: BUSINESS_RULES.QUEST_SHARE_CARD_REWARD,
  },
] as const;

const PHASE_1A_CODE_SET = new Set<string>(PHASE_1A_QUESTS.map((q) => q.code));

/** Tạo danh sách nhiệm vụ Phase 1A mặc định cho trạng thái chưa tải kịp hoặc chế độ khách. */
export function buildDefaultPhase1AQuestStates(): QuestItemState[] {
  return PHASE_1A_QUESTS.map((item) => ({
    code: item.code,
    title: item.title,
    description: item.description,
    rewardDomLua: item.rewardDomLua,
    eligible: item.code === "DAILY_CHECKIN",
    claimedToday: false,
  }));
}

/**
 * Lọc danh sách nhiệm vụ từ server để đảm bảo Phase 1A chỉ hiển thị đúng các nhiệm vụ hợp lệ.
 */
export function filterPhase1AQuests(quests: readonly QuestItemState[]): QuestItemState[] {
  return quests.filter((quest) => PHASE_1A_CODE_SET.has(quest.code));
}

export interface MappedDailyQuestsState {
  readonly quests: QuestItemState[];
  readonly currentStreak: number;
  readonly targetStreak: number;
  readonly lastCheckinDate: string | null;
  readonly domLuaBalance: number;
  readonly domLuaCap: number;
}

/** Ánh xạ phản hồi chuẩn `GET /quests/daily` (`DailyQuestsResponse`) sang trạng thái hiển thị Phase 1A. */
export function mapDailyQuestsResponse(daily: DailyQuestsResponse): MappedDailyQuestsState {
  const defaultsByCode = new Map(
    buildDefaultPhase1AQuestStates().map((item) => [item.code, item]),
  );

  const mapped: QuestItemState[] = daily.quests.map((item) => {
    const fallback = defaultsByCode.get(item.code);
    const dailyLimit = Math.max(1, item.daily_limit);
    const claimedCount = Math.max(0, item.claimed_today);
    const isCompleted = item.completed || claimedCount >= dailyLimit;
    return {
      code: item.code,
      title: item.title || fallback?.title || item.code,
      description: fallback?.description ?? "",
      rewardDomLua: item.reward_dom_lua,
      eligible: item.eligible,
      claimedToday: isCompleted,
      claimedCount,
      dailyLimit,
    };
  });

  return {
    quests: filterPhase1AQuests(mapped),
    currentStreak: daily.streak.current_streak,
    targetStreak: daily.streak.target_streak,
    lastCheckinDate: daily.streak.last_checkin_date,
    domLuaBalance: daily.wallet.dom_lua_balance,
    domLuaCap: daily.wallet.dom_lua_cap,
  };
}

export interface AppliedClaimQuestState {
  readonly quests: QuestItemState[];
  readonly currentStreak: number;
  readonly targetStreak: number;
  readonly domLuaBalance: number;
  readonly statusMessage: string;
}

/**
 * Cập nhật trạng thái chuỗi 7 ngày, số dư và thông báo thưởng theo đúng hợp đồng `ClaimQuestResponse`.
 */
export function applyClaimQuestResponse(params: {
  readonly questCode: Phase1AQuestCode;
  readonly response: ClaimQuestResponse;
  readonly quests: readonly QuestItemState[];
  readonly currentStreak: number;
  readonly targetStreak: number;
  readonly domLuaCap: number;
}): AppliedClaimQuestState {
  const { questCode, response, quests, domLuaCap } = params;
  const nextStreak = response.streak?.current_streak ?? params.currentStreak;
  const nextTargetStreak = response.streak?.target_streak ?? params.targetStreak;

  const nextQuests = quests.map((quest) => {
    if (quest.code !== questCode) return quest;
    const limit = Math.max(1, quest.dailyLimit ?? 1);
    const nextClaimedCount = Math.min(
      limit,
      (quest.claimedCount ?? (quest.claimedToday ? 1 : 0)) + 1,
    );
    const completed = nextClaimedCount >= limit;
    return {
      ...quest,
      claimedCount: nextClaimedCount,
      dailyLimit: limit,
      claimedToday: completed,
      eligible: completed ? false : quest.eligible,
    };
  });

  let statusMessage: string;
  if (response.bonus !== undefined) {
    if (response.bonus.reward_granted > 0) {
      const capNote =
        response.capped || response.bonus.capped
          ? ` (túi đã chạm trần ${domLuaCap} Đốm Lửa)`
          : "";
      statusMessage = `Bạn đã nhận +${response.reward_granted} Đốm Lửa và thưởng chuỗi ${nextTargetStreak} ngày +${response.bonus.reward_granted} Đốm Lửa${capNote}!`;
    } else if (response.bonus.capped) {
      statusMessage = `Bạn đã nhận +${response.reward_granted} Đốm Lửa (thưởng chuỗi ${nextTargetStreak} ngày đã chạm trần ${domLuaCap} Đốm Lửa).`;
    } else {
      statusMessage = `Bạn đã hoàn thành chuỗi ${nextTargetStreak} ngày và nhận +${response.reward_granted} Đốm Lửa!`;
    }
  } else if (response.capped) {
    statusMessage = `Bạn đã nhận +${response.reward_granted} Đốm Lửa (túi đã chạm trần ${domLuaCap} Đốm Lửa).`;
  } else {
    statusMessage = `Bạn đã nhận +${response.reward_granted} Đốm Lửa!`;
  }

  return {
    quests: nextQuests,
    currentStreak: nextStreak,
    targetStreak: nextTargetStreak,
    domLuaBalance: response.balance,
    statusMessage,
  };
}

/** Kiểm tra số dư Đốm Lửa đã sát trần 300 hay chưa để hiện cảnh báo nhẹ (docs/15 S3-04). */
export function isDomLuaNearCap(
  balance: number,
  cap: number = BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
): boolean {
  if (!Number.isFinite(balance) || !Number.isFinite(cap) || cap <= 0) return false;
  return balance >= Math.max(0, cap - DOM_LUA_NEAR_CAP_THRESHOLD_DELTA);
}

/** Chuỗi tiêu đề ngọn đèn dầu theo số ngày điểm danh (0 ngày không hiển thị "đêm thứ 1"). */
export function formatOilLampStreakTitle(streak: number): string {
  const safe = Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;
  if (safe <= 0) {
    return "Khởi đầu đêm đầu tiên · Thắp ngọn đèn đầu";
  }
  return `Ngọn đèn đêm thứ ${safe}`;
}

export interface StreakBarProps {
  readonly currentStreak: number;
  readonly streakLength?: number;
  readonly bonusReward?: number;
}

/**
 * Thanh chuỗi điểm danh 7 ngày của Trạm Nhiệm Vụ (docs/15 S3-04):
 * - Ngọn đèn dầu thở nhịp nhẹ qua `Animated.loop` khi `!reduceMotion`.
 * - Chuyển về trạng thái tĩnh tương phản cao khi bật `useReducedMotion()`.
 */
export function StreakBar({
  currentStreak,
  streakLength = BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
  bonusReward = BUSINESS_RULES.QUEST_STREAK_7_REWARD,
}: StreakBarProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const reduceMotion = useReducedMotion();
  const clampedStreak = Math.max(0, Math.min(streakLength, Math.floor(currentStreak)));
  const activeTextColor = isDark ? colors.background : "#FFFFFF";
  const days = Array.from({ length: streakLength }, (_, idx) => idx + 1);
  const progressRatio =
    streakLength > 1 ? Math.max(0, Math.min(1, (clampedStreak - 1) / (streakLength - 1))) : 0;

  const hasAnimated = typeof Animated?.Value === "function";
  const flamePulse = useRef(hasAnimated ? new Animated.Value(0.4) : null);

  useEffect(() => {
    const animValue = flamePulse.current;
    if (!hasAnimated || !animValue) return;
    if (reduceMotion) {
      animValue.setValue(1);
      return;
    }

    if (
      typeof Animated?.loop !== "function" ||
      typeof Animated?.sequence !== "function" ||
      typeof Animated?.timing !== "function"
    ) {
      animValue.setValue(1);
      return;
    }

    const loopAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(animValue, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(animValue, {
          toValue: 0.42,
          duration: 1200,
          useNativeDriver: true,
        }),
      ]),
    );
    loopAnim.start();
    return () => {
      loopAnim.stop?.();
    };
  }, [hasAnimated, reduceMotion]);

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;
  const flameScale =
    !reduceMotion && flamePulse.current
      ? flamePulse.current.interpolate({
          inputRange: [0.4, 1],
          outputRange: [0.95, 1.12],
        })
      : 1;
  const flameHaloOpacity =
    !reduceMotion && flamePulse.current
      ? flamePulse.current.interpolate({
          inputRange: [0.4, 1],
          outputRange: [0.4, 0.95],
        })
      : 1;
  const isLit = clampedStreak > 0;

  return (
    <View
      style={[
        styles.streakCard,
        ELEVATION.card,
        {
          backgroundColor: colors.surface,
          borderColor: isLit && reduceMotion ? colors.primaryAccessible : layers.hairline,
        },
      ]}
    >
      <View style={styles.streakHeader}>
        <View style={styles.oilLampCluster}>
          <View
            style={[
              styles.oilLampStage,
              {
                backgroundColor: isLit ? layers.oilLampGlow : colors.background,
                borderColor: isLit ? colors.primaryAccessible : layers.hairline,
              },
            ]}
          >
            <AnimatedView
              pointerEvents="none"
              style={[
                styles.oilLampHalo,
                {
                  backgroundColor: layers.amberTint,
                  borderColor: colors.primaryAccessible,
                  opacity: isLit ? flameHaloOpacity : 0.25,
                  transform: [{ scale: isLit && !reduceMotion ? flameScale : 1 }],
                },
              ]}
            />
            <Svg fill="none" height={24} viewBox="0 0 24 24" width={24}>
              <Path
                d="M12 3.2C14.2 6.2 15.6 8.3 15.6 10.6C15.6 12.6 14 14.2 12 14.2C10 14.2 8.4 12.6 8.4 10.6C8.4 8.3 9.8 6.2 12 3.2Z"
                fill={isLit ? colors.primaryAccessible : "none"}
                stroke={isLit ? colors.primaryAccessible : colors.textMuted}
                strokeLinejoin="round"
                strokeWidth={1.5}
              />
              <Circle
                cx="12"
                cy="10.8"
                fill={isLit ? activeTextColor : colors.textMuted}
                r="1.4"
              />
              <Path
                d="M7.5 16.5H16.5L15.2 20H8.8L7.5 16.5Z"
                stroke={isLit ? colors.primaryAccessible : colors.textMuted}
                strokeLinejoin="round"
                strokeWidth={1.4}
              />
            </Svg>
          </View>

          <View style={styles.streakTitleCol}>
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              {formatOilLampStreakTitle(clampedStreak)}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Chuỗi thắp đèn {streakLength} ngày{reduceMotion ? " · Tĩnh" : ""}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.streakBadge,
            { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
          ]}
        >
          <Text
            style={[
              typography.label,
              styles.tabularText,
              { color: colors.primaryAccessible },
            ]}
          >
            {clampedStreak}/{streakLength} ngày
          </Text>
        </View>
      </View>

      <Text style={[typography.caption, { color: colors.textMuted }]}>
        Điểm danh liên tiếp {streakLength} ngày theo giờ Việt Nam để tự động nhận thêm +
        {bonusReward} Đốm Lửa.
      </Text>

      <View style={styles.daysTrackWrap}>
        <View
          pointerEvents="none"
          style={[styles.daysFilamentBase, { backgroundColor: layers.hairline }]}
        />
        {clampedStreak > 1 ? (
          <View
            pointerEvents="none"
            style={[
              styles.daysFilamentActive,
              {
                backgroundColor: colors.primaryAccessible,
                width: `${Math.round(progressRatio * 100)}%`,
              },
            ]}
          />
        ) : null}

        <View style={styles.daysRow}>
          {days.map((day) => {
            const completed = day <= clampedStreak;
            const isBonusDay = day === streakLength;
            return (
              <View
                accessibilityLabel={`Ngày ${day}: ${completed ? "đã điểm danh" : "chưa điểm danh"}`}
                key={day}
                style={[
                  styles.dayPill,
                  {
                    backgroundColor: completed
                      ? colors.primaryAccessible
                      : isBonusDay
                        ? layers.amberTint
                        : colors.background,
                    borderColor:
                      completed || isBonusDay ? colors.primaryAccessible : layers.hairline,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    styles.tabularText,
                    { color: completed ? activeTextColor : colors.textMuted },
                  ]}
                >
                  N{day}
                </Text>
                <Text
                  style={[
                    typography.label,
                    styles.tabularText,
                    {
                      color: completed
                        ? activeTextColor
                        : isBonusDay
                          ? colors.primaryAccessible
                          : colors.textPrimary,
                    },
                  ]}
                >
                  {isBonusDay ? `+${bonusReward}` : completed ? "✓" : "•"}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export interface QuestStationProps {
  readonly balance: number;
  readonly cap?: number;
  readonly currentStreak: number;
  readonly targetStreak?: number;
  readonly quests: readonly QuestItemState[];
  readonly claimingCode?: string | null;
  readonly statusMessage?: string | null;
  readonly isAuthenticated: boolean;
  readonly onClaimQuest: (questCode: Phase1AQuestCode) => void | Promise<void>;
  readonly onOpenSignIn?: () => void;
  readonly onOpenPassport?: () => void;
}

/**
 * Màn hình Trạm Nhiệm Vụ & Đốm Lửa — thanh chuỗi 7 ngày & nhiệm vụ hằng ngày Phase 1A (docs/15 S3-04).
 */
export function QuestStation({
  balance,
  cap = BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  currentStreak,
  targetStreak = BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
  quests,
  claimingCode = null,
  statusMessage = null,
  isAuthenticated,
  onClaimQuest,
  onOpenSignIn,
  onOpenPassport,
}: QuestStationProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const visibleQuests = filterPhase1AQuests(quests);
  const nearCap = isDomLuaNearCap(balance, cap);
  const isAtCap = balance >= cap;
  const balancePct = cap > 0 ? Math.max(0, Math.min(100, Math.round((balance / cap) * 100))) : 0;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.walletCard,
          ELEVATION.card,
          {
            backgroundColor: colors.surface,
            borderColor: layers.hairline,
          },
        ]}
      >
        <View style={styles.walletHeader}>
          <View style={styles.walletMeta}>
            <Text style={[typography.label, { color: colors.textMuted }]}>Túi Đốm Lửa hiện có</Text>
            <Text
              style={[
                typography.storyTitle,
                styles.tabularText,
                { color: colors.primaryAccessible },
              ]}
            >
              {balance} / {cap} Đốm Lửa
            </Text>
          </View>

          {onOpenPassport !== undefined ? (
            <TactilePressable
              accessibilityLabel="Xem Hộ chiếu Vùng Đất 34 tỉnh thành"
              accessibilityRole="button"
              onPress={onOpenPassport}
              style={[
                styles.passportChip,
                {
                  borderColor: layers.amberBorder,
                  backgroundColor: layers.amberTint,
                },
              ]}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                Hộ chiếu 34 tỉnh
              </Text>
            </TactilePressable>
          ) : null}
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: cap, now: balance }}
          style={[styles.walletMeterTrack, { backgroundColor: layers.hairline }]}
        >
          <View
            style={[
              styles.walletMeterFill,
              {
                width: `${balancePct}%`,
                backgroundColor: colors.primaryAccessible,
              },
            ]}
          />
        </View>

        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Mỗi lượt mở khóa từ xa cần {BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa. Mở khóa thực địa bằng GPS luôn miễn phí.
        </Text>

        {nearCap ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.nearCapBanner,
              {
                backgroundColor: layers.amberTint,
                borderColor: layers.amberBorder,
              },
            ]}
          >
            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
              {isAtCap ? "Túi Đốm Lửa đã đầy" : "Túi Đốm Lửa sắp đầy"}
            </Text>
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              {isAtCap
                ? `Bạn đang đạt trần ${cap} Đốm Lửa. Hãy dùng mở một vài câu chuyện trước khi nhận thưởng mới nhé.`
                : `Số dư sắp chạm trần ${cap} Đốm Lửa. Bạn có thể mở vài câu chuyện yêu thích để không bị cắt bớt phần thưởng mới.`}
            </Text>
          </View>
        ) : null}
      </View>

      <StreakBar currentStreak={currentStreak} streakLength={targetStreak} />

      {!isAuthenticated && onOpenSignIn !== undefined ? (
        <View
          style={[
            styles.guestPrompt,
            ELEVATION.card,
            {
              backgroundColor: colors.surface,
              borderColor: layers.hairline,
            },
          ]}
        >
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Đăng nhập để tích lũy Đốm Lửa và lưu chuỗi điểm danh hằng ngày của bạn.
          </Text>
          <TactilePressable
            accessibilityLabel="Đăng nhập để nhận Đốm Lửa"
            accessibilityRole="button"
            onPress={onOpenSignIn}
            style={[styles.claimButton, { backgroundColor: colors.primaryAccessible }]}
          >
            <Text style={[typography.button, { color: primaryButtonTextColor }]}>Đăng nhập</Text>
          </TactilePressable>
        </View>
      ) : null}

      {statusMessage !== null ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.feedbackBox,
            {
              backgroundColor: layers.jadeTint,
              borderColor: layers.jadeBorder,
            },
          ]}
        >
          <Text style={[typography.caption, { color: colors.secondaryField }]}>
            {statusMessage}
          </Text>
        </View>
      ) : null}

      <View style={styles.questList}>
        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          Nhiệm vụ hằng ngày
        </Text>

        {visibleQuests.map((quest) => {
          const isClaiming = claimingCode === quest.code;
          const canClaim = isAuthenticated && quest.eligible && !quest.claimedToday && !isClaiming;
          const questCode = quest.code as Phase1AQuestCode;

          return (
            <View
              key={quest.code}
              style={[
                styles.questRow,
                ELEVATION.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: quest.claimedToday ? layers.jadeBorder : layers.hairline,
                },
              ]}
            >
              <View style={styles.questInfo}>
                <View style={styles.questTitleRow}>
                  <Text
                    style={[typography.bodySemiBold, styles.flexShrink, { color: colors.textPrimary }]}
                  >
                    {quest.title}
                  </Text>
                  <View
                    style={[
                      styles.rewardPill,
                      {
                        backgroundColor: quest.claimedToday ? layers.jadeTint : layers.amberTint,
                        borderColor: quest.claimedToday ? layers.jadeBorder : layers.amberBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        styles.tabularText,
                        {
                          color: quest.claimedToday
                            ? colors.secondaryField
                            : colors.primaryAccessible,
                        },
                      ]}
                    >
                      +{quest.rewardDomLua} Đốm Lửa
                    </Text>
                  </View>
                </View>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {quest.description}
                </Text>
              </View>

              <TactilePressable
                accessibilityLabel={
                  quest.claimedToday
                    ? `${quest.title}: đã nhận thưởng`
                    : `Nhận thưởng nhiệm vụ ${quest.title}`
                }
                accessibilityRole="button"
                accessibilityState={{ disabled: !canClaim, busy: isClaiming }}
                disabled={!canClaim}
                onPress={() => {
                  void onClaimQuest(questCode);
                }}
                style={[
                  styles.claimButton,
                  {
                    backgroundColor: quest.claimedToday
                      ? layers.jadeTint
                      : canClaim
                        ? colors.primaryAccessible
                        : colors.background,
                    borderColor: quest.claimedToday
                      ? layers.jadeBorder
                      : canClaim
                        ? colors.primaryAccessible
                        : layers.hairline,
                    borderWidth: 1,
                  },
                ]}
              >
                {isClaiming ? (
                  <ActivityIndicator color={primaryButtonTextColor} size="small" />
                ) : (
                  <Text
                    style={[
                      typography.label,
                      {
                        color: quest.claimedToday
                          ? colors.secondaryField
                          : canClaim
                            ? primaryButtonTextColor
                            : colors.textMuted,
                      },
                    ]}
                  >
                    {quest.claimedToday
                      ? "Đã nhận"
                      : quest.eligible
                        ? "Nhận thưởng"
                        : "Chưa xong"}
                  </Text>
                )}
              </TactilePressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  flexShrink: {
    flexShrink: 1,
  },
  walletCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 18,
    gap: 12,
  },
  walletHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  walletMeta: {
    flex: 1,
    gap: 2,
  },
  walletMeterTrack: {
    height: 6,
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  walletMeterFill: {
    height: "100%",
    borderRadius: RADII.full,
  },
  passportChip: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  nearCapBanner: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  streakCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 18,
    gap: 10,
  },
  streakHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  oilLampCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  oilLampStage: {
    width: 42,
    height: 42,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  oilLampHalo: {
    position: "absolute",
    top: -3,
    right: -3,
    bottom: -3,
    left: -3,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  streakTitleCol: {
    flex: 1,
    gap: 1,
  },
  streakBadge: {
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  daysTrackWrap: {
    position: "relative",
    marginTop: 4,
    justifyContent: "center",
  },
  daysFilamentBase: {
    position: "absolute",
    left: 16,
    right: 16,
    top: "50%",
    height: 2,
    borderRadius: RADII.full,
    marginTop: -1,
  },
  daysFilamentActive: {
    position: "absolute",
    left: 16,
    top: "50%",
    height: 2,
    borderRadius: RADII.full,
    marginTop: -1,
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  dayPill: {
    flex: 1,
    minHeight: 54,
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    gap: 2,
  },
  guestPrompt: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    gap: 10,
  },
  feedbackBox: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
  },
  questList: {
    gap: 12,
  },
  questRow: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
    gap: 12,
  },
  questInfo: {
    gap: 4,
  },
  questTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  rewardPill: {
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  claimButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
});
