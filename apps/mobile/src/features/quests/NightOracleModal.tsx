import {
  getVietnamCanhInfo,
  ORACLE_SLIP_LABELS,
  ORACLE_SLIP_NUMERALS,
  pickOracleCards,
  type RetentionStoryInput,
  type StoryCategory,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Circle, Path, Svg } from "react-native-svg";
import { RegionalSealSvg } from "../../components/RegionalSealSvg";
import { TactilePressable } from "../../components/TactilePressable";
import { ThreeWebViewHost } from "../../three/ThreeWebViewHost";
import type { ThreeBridgeEvent } from "../../three/three-bridge";
import {
  CATEGORY_ACCENTS,
  ELEVATION,
  HAIRLINE_WIDTH,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { SPRING_CONFIGS, useReducedMotion } from "../../theme/motion";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";

export interface NightOracleModalProps {
  readonly visible: boolean;
  readonly stories: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string>;
  readonly styleMode?: "night" | "day";
  readonly onClose: () => void;
  readonly onSelectStory: (story: RetentionStoryInput) => void;
}

const FAN_ROTATION_DEG = [-7, 0, 7] as const;
const FAN_TRANSLATE_Y = [8, 0, 8] as const;

function getOracleCategoryLabel(category: StoryCategory): string {
  switch (category) {
    case "CULTURE_HISTORY":
      return "Văn hóa · Lịch sử";
    case "STREET_LIFE":
      return "Chuyện phố phường";
    case "LEGEND_MYSTERY":
      return "Truyền thuyết · Bí ẩn";
  }
}

export function extractOracleHookPreview(story: RetentionStoryInput): string {
  const raw =
    story.hook_preview_content ?? story.hook_preview ?? story.preview_excerpt ?? "";
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 150) return cleaned;
  return `${cleaned.slice(0, 147).trimEnd()}…`;
}

/**
 * Nghi thức Gieo Quẻ Đêm 3D (Mobile):
 * - Rút 3 thẻ từ 3 tỉnh/thành khác nhau (ưu tiên truyện chưa mở khóa, chỉ lộ 20% hook).
 * - Xòe quạt 3D (`-7° / 0° / +7°`), khi chạm thẻ sẽ nhấc lên giữa và lật `180°` quanh trục `Y`
 *   với `{ perspective: 1000 }` đứng đầu `transform` và hoán đổi `opacity` tại `±90°` an toàn trên Android.
 * - Hỗ trợ `useReducedMotion()` (crossfade phẳng tức thời).
 */
export function NightOracleModal({
  visible,
  stories,
  unlockedStoryIds,
  styleMode = "night",
  onClose,
  onSelectStory,
}: NightOracleModalProps) {
  const reduceMotion = useReducedMotion();
  const [drawSeed, setDrawSeed] = useState(1);
  const [excludeIds, setExcludeIds] = useState<ReadonlySet<string>>(() => new Set());
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [shakeSeq, setShakeSeq] = useState(1);
  const [threeFallback, setThreeFallback] = useState(false);

  const hasAnimated = typeof Animated?.Value === "function";
  const flipAnims = useRef<Array<Animated.Value | null>>(
    hasAnimated
      ? [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]
      : [null, null, null],
  );

  const prevVisibleRef = useRef(false);

  const oracleCards = useMemo(
    () => pickOracleCards(stories, drawSeed, excludeIds, unlockedStoryIds),
    [drawSeed, excludeIds, stories, unlockedStoryIds],
  );
  const canhInfo = useMemo(() => getVietnamCanhInfo(), []);

  useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (visible && !wasVisible) {
      setSelectedIndex(null);
      setExcludeIds(new Set());
      setDrawSeed((prev) => prev + 1 + (Date.now() % 41));
      for (const anim of flipAnims.current) {
        anim?.setValue(0);
      }
    }
  }, [visible]);

  useEffect(() => {
    for (let i = 0; i < 3; i += 1) {
      const anim = flipAnims.current[i];
      if (!anim) continue;
      const target = selectedIndex === i ? 180 : 0;
      if (reduceMotion) {
        anim.setValue(target);
      } else {
        Animated.spring(anim, {
          toValue: target,
          ...SPRING_CONFIGS.oracleFlip,
          useNativeDriver: true,
        }).start();
      }
    }
  }, [reduceMotion, selectedIndex]);

  const handleReshuffle = useCallback(() => {
    const currentIds = new Set(oracleCards.map((card) => card.story.id));
    setSelectedIndex(null);
    setExcludeIds(currentIds);
    setDrawSeed((prev) => prev + 1);
    setShakeSeq((prev) => prev + 1);
    for (const anim of flipAnims.current) {
      anim?.setValue(0);
    }
  }, [oracleCards]);

  const isVitestEnv = typeof process !== "undefined" && Boolean(process.env?.VITEST);
  const useThree =
    visible && !reduceMotion && !threeFallback && !isVitestEnv && Platform?.OS !== "web";

  const oraclePayload = useMemo<Record<string, unknown>>(
    () => ({
      styleMode,
      reduceMotion,
      selectedIndex,
      shakeSeq,
      cards: oracleCards.map((card) => ({
        slipLabel: card.slipLabel,
        slipNumeral: card.slipNumeral,
        title: card.story.title,
        provinceName: card.story.province_name ?? "Việt Nam",
        hookPreview: extractOracleHookPreview(card.story),
      })),
    }),
    [oracleCards, reduceMotion, selectedIndex, shakeSeq, styleMode],
  );

  const handleThreeEvent = useCallback((event: ThreeBridgeEvent) => {
    if (event.type === "ORACLE_SLIP_TAP") {
      const idx = (event.data as { index?: number } | undefined)?.index;
      if (typeof idx === "number" && idx >= 0 && idx < 3) {
        setSelectedIndex(idx);
      }
    }
  }, []);

  const isNight = styleMode === "night";
  const palette = isNight ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const categoryAccents = CATEGORY_ACCENTS[styleMode];
  const activeTextColor = isNight ? palette.background : "#FFFFFF";
  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Đóng nghi thức Quẻ Đêm"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.scrim, { backgroundColor: layers.scrim }]}
        />

        <View
          accessibilityLabel="Quẻ Đêm — Gieo Duyên Đất Việt"
          style={[
            styles.dialogCard,
            ELEVATION.sheet,
            {
              backgroundColor: isNight ? SURFACE_LAYERS.night.lacquerPlate : palette.background,
              borderColor: isNight
                ? SURFACE_LAYERS.night.goldHairline
                : SURFACE_LAYERS.day.brassHairline,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Nghi thức Quẻ Đêm · {canhInfo.canhLabel}
              </Text>
              <Text style={[TYPOGRAPHY.heading, { color: palette.textPrimary }]}>
                Quẻ Đêm — Gieo Duyên Đất Việt
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Chọn một thẻ tre sơn mài để lật mở câu chuyện từ 3 tỉnh/thành khác nhau
              </Text>
            </View>

            <TactilePressable
              accessibilityLabel="Đóng Quẻ Đêm"
              accessibilityRole="button"
              onPress={onClose}
              style={[
                styles.closeButton,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>✕</Text>
            </TactilePressable>
          </View>

          {oracleCards.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
                Đang sắp lại ống quẻ từ 34 miền đất Việt. Bạn hãy thử mở lại sau giây lát nhé.
              </Text>
              <TactilePressable
                accessibilityLabel="Quay lại bản đồ"
                accessibilityRole="button"
                onPress={onClose}
                style={[styles.primaryCta, { backgroundColor: palette.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.button, { color: activeTextColor }]}>
                  Quay lại bản đồ
                </Text>
              </TactilePressable>
            </View>
          ) : useThree ? (
            <ScrollView
              contentContainerStyle={styles.revealedStage}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.threeOracleStage}>
                <ThreeWebViewHost
                  interactive
                  onBridgeEvent={handleThreeEvent}
                  onFallbackNeeded={() => setThreeFallback(true)}
                  paused={!visible}
                  payload={oraclePayload}
                  sceneKind="oracle"
                  style={styles.threeOracleHost}
                  transparent
                />
              </View>

              <View style={styles.threeSlipButtonsRow}>
                {oracleCards.map((card, idx) => {
                  const slipLabel = ORACLE_SLIP_LABELS[idx] ?? `Quẻ ${idx + 1}`;
                  const active = selectedIndex === idx;
                  return (
                    <TactilePressable
                      accessibilityLabel={`Chọn ${slipLabel} để lật câu chuyện định mệnh`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      key={`${drawSeed}-${card.story.id}`}
                      onPress={() => setSelectedIndex(idx)}
                      style={[
                        styles.threeSlipChip,
                        {
                          backgroundColor: active ? palette.primaryAccessible : palette.surface,
                          borderColor: active ? palette.primaryAccessible : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.label,
                          { color: active ? activeTextColor : palette.textPrimary },
                        ]}
                      >
                        {slipLabel}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>

              {selectedIndex !== null && oracleCards[selectedIndex] ? (
                (() => {
                  const card = oracleCards[selectedIndex];
                  const story = card.story;
                  const catAccent = categoryAccents[story.category];
                  const hookPreview = extractOracleHookPreview(story);
                  const isLocked =
                    !unlockedStoryIds?.has(story.id) &&
                    story.unlock_state !== "UNLOCKED" &&
                    story.unlock_state !== "OWN" &&
                    story.viewer?.unlock_state !== "UNLOCKED" &&
                    story.viewer?.unlock_state !== "OWN";
                  return (
                    <View
                      style={[
                        styles.revealedBackCard,
                        ELEVATION.card,
                        {
                          backgroundColor: palette.surface,
                          borderColor: layers.amberBorder,
                        },
                      ]}
                    >
                      <View style={styles.revealedMetaRow}>
                        <View style={styles.categoryPill}>
                          <View style={[styles.catDot, { backgroundColor: catAccent }]} />
                          <Text style={[TYPOGRAPHY.caption, { color: catAccent }]}>
                            {getOracleCategoryLabel(story.category)}
                          </Text>
                        </View>
                        <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                          {card.slipLabel}
                        </Text>
                      </View>
                      <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                        {story.province_name ?? "Việt Nam"} · {story.place_label ?? story.ward_display_name ?? ""}
                      </Text>
                      <Text style={[TYPOGRAPHY.heading, { color: palette.textPrimary }]}>
                        {story.title}
                      </Text>
                      <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
                        “{hookPreview}”
                      </Text>
                      <Text
                        style={[
                          TYPOGRAPHY.caption,
                          { color: isLocked ? palette.primaryAccessible : palette.secondaryField },
                        ]}
                      >
                        {isLocked
                          ? "Đọc thử 20% · Mở miễn phí 0đ khi đến tận nơi"
                          : "Câu chuyện đã mở trong hành trình của bạn"}
                      </Text>
                      <View style={styles.revealedActions}>
                        <TactilePressable
                          accessibilityLabel={`Đi tới câu chuyện ${story.title}`}
                          accessibilityRole="button"
                          onPress={() => onSelectStory(story)}
                          style={[
                            styles.primaryCta,
                            { backgroundColor: palette.primaryAccessible },
                          ]}
                        >
                          <Text style={[TYPOGRAPHY.button, { color: activeTextColor }]}>
                            Đi tới câu chuyện →
                          </Text>
                        </TactilePressable>
                      </View>
                    </View>
                  );
                })()
              ) : null}

              <View style={styles.footerRow}>
                <TactilePressable
                  accessibilityLabel="Xóc lại ống quẻ"
                  accessibilityRole="button"
                  onPress={handleReshuffle}
                  style={[
                    styles.secondaryCta,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                    Xóc lại ống quẻ
                  </Text>
                </TactilePressable>
              </View>
            </ScrollView>
          ) : selectedIndex === null ? (
            <>
              <View style={styles.fanRow}>
                {oracleCards.map((card, idx) => {
                  const slipLabel = ORACLE_SLIP_LABELS[idx] ?? `Quẻ ${idx + 1}`;
                  const numeral = ORACLE_SLIP_NUMERALS[idx] ?? String(idx + 1);
                  const fanDeg = reduceMotion ? 0 : (FAN_ROTATION_DEG[idx] ?? 0);
                  const fanY = reduceMotion ? 0 : (FAN_TRANSLATE_Y[idx] ?? 0);

                  return (
                    <Pressable
                      accessibilityLabel={`Chọn ${slipLabel} để lật câu chuyện định mệnh`}
                      accessibilityRole="button"
                      key={`${drawSeed}-${card.story.id}`}
                      onPress={() => setSelectedIndex(idx)}
                      style={({ pressed }) => [
                        styles.fanSlipCard,
                        ELEVATION.card,
                        {
                          backgroundColor: isNight ? "#1D1712" : "#FCF8EE",
                          borderColor: palette.primaryAccessible,
                          transform: [
                            { perspective: 900 },
                            { translateY: pressed ? fanY - 4 : fanY },
                            { rotateZ: `${fanDeg}deg` },
                          ],
                        },
                      ]}
                    >
                      <View style={styles.slipOrnament}>
                        <Svg fill="none" height={54} viewBox="0 0 64 64" width={54}>
                          <Circle
                            cx="32"
                            cy="32"
                            r="27"
                            stroke={palette.primaryAccessible}
                            strokeWidth={1.2}
                          />
                          <Circle
                            cx="32"
                            cy="32"
                            r="21"
                            stroke={palette.primaryAccessible}
                            strokeDasharray="2.5 3.5"
                            strokeWidth={0.9}
                          />
                          <Path
                            d="M32 3L34 7L32 11L30 7Z M32 53L34 57L32 61L30 57Z"
                            fill={palette.primaryAccessible}
                          />
                        </Svg>
                        <Text
                          style={[
                            TYPOGRAPHY.storyTitle,
                            styles.slipNumeralOverlay,
                            { color: palette.primaryAccessible },
                          ]}
                        >
                          {numeral}
                        </Text>
                      </View>
                      <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                        {slipLabel}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                        Chạm lật
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.footerRow}>
                <TactilePressable
                  accessibilityLabel="Xóc lại ống quẻ"
                  accessibilityRole="button"
                  onPress={handleReshuffle}
                  style={[
                    styles.secondaryCta,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                    Xóc lại ống quẻ
                  </Text>
                </TactilePressable>
              </View>
            </>
          ) : (
            (() => {
              const card = oracleCards[selectedIndex] ?? oracleCards[0];
              if (!card) return null;
              const flipAnim = flipAnims.current[selectedIndex];
              const story = card.story;
              const catAccent = categoryAccents[story.category];
              const hookPreview = extractOracleHookPreview(story);
              const isLocked =
                !unlockedStoryIds?.has(story.id) &&
                story.unlock_state !== "UNLOCKED" &&
                story.unlock_state !== "OWN" &&
                story.viewer?.unlock_state !== "UNLOCKED" &&
                story.viewer?.unlock_state !== "OWN";

              const frontRotateY =
                !reduceMotion && flipAnim
                  ? flipAnim.interpolate({
                      inputRange: [0, 180],
                      outputRange: ["0deg", "180deg"],
                    })
                  : "180deg";

              const backRotateY =
                !reduceMotion && flipAnim
                  ? flipAnim.interpolate({
                      inputRange: [0, 180],
                      outputRange: ["180deg", "360deg"],
                    })
                  : "0deg";

              const frontOpacity =
                !reduceMotion && flipAnim
                  ? flipAnim.interpolate({
                      inputRange: [0, 89, 90, 91, 180],
                      outputRange: [1, 1, 0, 0, 0],
                    })
                  : 0;

              const backOpacity =
                !reduceMotion && flipAnim
                  ? flipAnim.interpolate({
                      inputRange: [0, 89, 90, 91, 180],
                      outputRange: [0, 0, 0, 1, 1],
                    })
                  : 1;

              const shimmerOpacity =
                !reduceMotion && flipAnim
                  ? flipAnim.interpolate({
                      inputRange: [0, 65, 90, 115, 180],
                      outputRange: [0, 0.28, 0.72, 0.28, 0],
                    })
                  : 0;

              return (
                <ScrollView
                  contentContainerStyle={styles.revealedStage}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.flipCardBox}>
                    {/* Mặt trước thẻ quẻ khi đang lật */}
                    <AnimatedView
                      pointerEvents="none"
                      style={[
                        styles.revealedFace,
                        {
                          backgroundColor: isNight ? "#1D1712" : "#FCF8EE",
                          borderColor: palette.primaryAccessible,
                          opacity: frontOpacity,
                          transform: [{ perspective: 1000 }, { rotateY: frontRotateY }],
                        },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.storyTitle, { color: palette.primaryAccessible }]}>
                        {card.slipNumeral}
                      </Text>
                      <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                        {card.slipLabel}
                      </Text>
                    </AnimatedView>

                    {/* Mặt sau hé mở 20% hook + địa danh + nút đi tới câu chuyện */}
                    <AnimatedView
                      style={[
                        styles.revealedBackCard,
                        ELEVATION.card,
                        {
                          backgroundColor: palette.surface,
                          borderColor: layers.amberBorder,
                          opacity: backOpacity,
                          transform: [{ perspective: 1000 }, { rotateY: backRotateY }],
                        },
                      ]}
                    >
                      <AnimatedView
                        pointerEvents="none"
                        style={[
                          styles.midFlipShimmer,
                          {
                            backgroundColor: layers.oilLampGlow,
                            opacity: shimmerOpacity,
                          },
                        ]}
                      />

                      <View style={styles.revealedMetaRow}>
                        <View style={styles.categoryPill}>
                          <View style={[styles.catDot, { backgroundColor: catAccent }]} />
                          <Text style={[TYPOGRAPHY.caption, { color: catAccent }]}>
                            {getOracleCategoryLabel(story.category)}
                          </Text>
                        </View>
                        <View style={styles.sealMiniRow}>
                          <RegionalSealSvg
                            color={palette.primaryAccessible}
                            provinceCode={story.province_code}
                            size={24}
                          />
                          <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                            {card.slipLabel}
                          </Text>
                        </View>
                      </View>

                      <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                        {story.province_name ?? "Việt Nam"} · {story.place_label ?? story.ward_display_name ?? ""}
                      </Text>

                      <Text style={[TYPOGRAPHY.heading, { color: palette.textPrimary }]}>
                        {story.title}
                      </Text>

                      <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
                        “{hookPreview}”
                      </Text>

                      <Text
                        style={[
                          TYPOGRAPHY.caption,
                          { color: isLocked ? palette.primaryAccessible : palette.secondaryField },
                        ]}
                      >
                        {isLocked
                          ? "Đọc thử 20% · Mở miễn phí 0đ khi đến tận nơi"
                          : "Câu chuyện đã mở trong hành trình của bạn"}
                      </Text>

                      <View style={styles.revealedActions}>
                        <TactilePressable
                          accessibilityLabel={`Đi tới câu chuyện ${story.title}`}
                          accessibilityRole="button"
                          onPress={() => onSelectStory(story)}
                          style={[
                            styles.primaryCta,
                            { backgroundColor: palette.primaryAccessible },
                          ]}
                        >
                          <Text style={[TYPOGRAPHY.button, { color: activeTextColor }]}>
                            Đi tới câu chuyện →
                          </Text>
                        </TactilePressable>

                        <TactilePressable
                          accessibilityLabel="Xóc lại ống quẻ"
                          accessibilityRole="button"
                          onPress={handleReshuffle}
                          style={[
                            styles.secondaryCta,
                            { backgroundColor: palette.background, borderColor: palette.border },
                          ]}
                        >
                          <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                            Xóc lại ống quẻ
                          </Text>
                        </TactilePressable>
                      </View>
                    </AnimatedView>
                  </View>
                </ScrollView>
              );
            })()
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  dialogCard: {
    borderRadius: RADII.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 18,
    gap: 14,
    maxHeight: "88%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  fanRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 14,
  },
  fanSlipCard: {
    flex: 1,
    minHeight: 186,
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    paddingHorizontal: 8,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "space-between",
  },
  slipOrnament: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  slipNumeralOverlay: {
    position: "absolute",
  },
  footerRow: {
    alignItems: "center",
  },
  emptyBox: {
    gap: 12,
    paddingVertical: 8,
  },
  revealedStage: {
    paddingVertical: 4,
  },
  flipCardBox: {
    position: "relative",
    minHeight: 270,
  },
  revealedFace: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  revealedBackCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 16,
    gap: 10,
    overflow: "hidden",
  },
  midFlipShimmer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  revealedMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.full,
  },
  sealMiniRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  revealedActions: {
    gap: 8,
    marginTop: 4,
  },
  primaryCta: {
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryCta: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  threeOracleStage: {
    height: 210,
    width: "100%",
    marginBottom: 8,
  },
  threeOracleHost: {
    flex: 1,
  },
  threeSlipButtonsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  threeSlipChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
