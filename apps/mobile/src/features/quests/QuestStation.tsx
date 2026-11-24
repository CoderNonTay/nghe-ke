import {
  BUSINESS_RULES,
  type ClaimQuestResponse,
  type DailyQuestsResponse,
} from "@nghe-ke/shared";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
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
 * Không bật các nhiệm vụ quảng cáo hoặc hạng mục tiền thật của Phase 1B.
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
 * Lọc danh sách nhiệm vụ từ server để đảm bảo Phase 1A chỉ hiển thị đúng các nhiệm vụ hợp lệ
 * (loại bỏ mọi nhiệm vụ không thuộc Phase 1A và tách riêng mốc thưởng tự động 7 ngày lên StreakBar).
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
 * Cập nhật trạng thái chuỗi 7 ngày, số dư và thông báo thưởng theo đúng hợp đồng `ClaimQuestResponse`
 * (`streak: { current_streak, target_streak, last_checkin_date }`, `bonus?: { code, reward_granted, capped }`).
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

export interface StreakBarProps {
  readonly currentStreak: number;
  readonly streakLength?: number;
  readonly bonusReward?: number;
}

/**
 * Thanh chuỗi điểm danh 7 ngày của Trạm Đốm Lửa (docs/15 S3-04).
 */
export function StreakBar({
  currentStreak,
  streakLength = BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
  bonusReward = BUSINESS_RULES.QUEST_STREAK_7_REWARD,
}: StreakBarProps) {
  const { colors, typography, isDark } = useTheme();
  const clampedStreak = Math.max(0, Math.min(streakLength, Math.floor(currentStreak)));
  const activeTextColor = isDark ? colors.background : "#FFFFFF";
  const days = Array.from({ length: streakLength }, (_, idx) => idx + 1);

  return (
    <View
      style={[
        styles.streakCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.streakHeader}>
        <Text style={[typography.subheading, { color: colors.textPrimary }]}>
          Chuỗi điểm danh {streakLength} ngày
        </Text>
        <Text style={[typography.label, { color: colors.primaryAccessible }]}>
          {clampedStreak}/{streakLength} ngày
        </Text>
      </View>

      <Text style={[typography.caption, { color: colors.textMuted }]}>
        Điểm danh liên tiếp {streakLength} ngày theo giờ Việt Nam để tự động nhận thêm +
        {bonusReward} Đốm Lửa.
      </Text>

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
                  backgroundColor: completed ? colors.primaryAccessible : colors.background,
                  borderColor:
                    completed || isBonusDay ? colors.primaryAccessible : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  { color: completed ? activeTextColor : colors.textMuted },
                ]}
              >
                N{day}
              </Text>
              <Text
                style={[
                  typography.label,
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
 * Màn hình Trạm Đốm Lửa — thanh chuỗi 7 ngày & nhiệm vụ hằng ngày Phase 1A (docs/15 S3-04).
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
  const { colors, typography, isDark } = useTheme();
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const visibleQuests = filterPhase1AQuests(quests);
  const nearCap = isDomLuaNearCap(balance, cap);
  const isAtCap = balance >= cap;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.walletCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.walletHeader}>
          <View style={styles.walletMeta}>
            <Text style={[typography.label, { color: colors.textMuted }]}>Túi Đốm Lửa hiện có</Text>
            <Text style={[typography.storyTitle, { color: colors.primaryAccessible }]}>
              {balance} / {cap} Đốm Lửa
            </Text>
          </View>

          {onOpenPassport !== undefined ? (
            <Pressable
              accessibilityLabel="Xem Hộ chiếu Vùng Đất 34 tỉnh thành"
              accessibilityRole="button"
              onPress={onOpenPassport}
              style={[
                styles.passportChip,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                Hộ chiếu 34 tỉnh
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Mỗi lượt mở khóa từ xa cần {BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa. Mở khóa thực địa
          bằng GPS luôn miễn phí.
        </Text>

        {nearCap ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.nearCapBanner,
              {
                backgroundColor: colors.background,
                borderColor: colors.primaryAccessible,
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
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Đăng nhập để tích lũy Đốm Lửa và lưu chuỗi điểm danh hằng ngày của bạn.
          </Text>
          <Pressable
            accessibilityLabel="Đăng nhập để nhận Đốm Lửa"
            accessibilityRole="button"
            onPress={onOpenSignIn}
            style={[styles.claimButton, { backgroundColor: colors.primaryAccessible }]}
          >
            <Text style={[typography.button, { color: primaryButtonTextColor }]}>Đăng nhập</Text>
          </Pressable>
        </View>
      ) : null}

      {statusMessage !== null ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.feedbackBox,
            {
              backgroundColor: colors.surface,
              borderColor: colors.secondaryField,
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
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.questInfo}>
                <View style={styles.questTitleRow}>
                  <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                    {quest.title}
                  </Text>
                  <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                    +{quest.rewardDomLua} Đốm Lửa
                  </Text>
                </View>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {quest.description}
                </Text>
              </View>

              <Pressable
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
                      ? colors.background
                      : canClaim
                        ? colors.primaryAccessible
                        : colors.background,
                    borderColor: quest.claimedToday
                      ? colors.secondaryField
                      : canClaim
                        ? colors.primaryAccessible
                        : colors.border,
                    borderWidth: 1,
                    opacity: !canClaim && !quest.claimedToday ? 0.6 : 1,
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
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  walletCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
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
  passportChip: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  nearCapBanner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  streakCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  streakHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 2,
  },
  dayPill: {
    flex: 1,
    minHeight: 54,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    gap: 2,
  },
  guestPrompt: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  feedbackBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  questList: {
    gap: 12,
  },
  questRow: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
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
    flexWrap: "wrap",
  },
  claimButton: {
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
});
