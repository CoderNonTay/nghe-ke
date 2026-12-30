import {
  AUDIO_HORROR_EPISODES,
  AUDIO_RADIO_EPISODES,
  type AudioEpisodeItem,
} from "@nghe-ke/shared";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH, LT_AUDIO_ENABLED, RADII } from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { buildMobileAudioStreamUrl, useOptionalAudioPlayer } from "../audio";

export interface ExplorerToolsSheetProps {
  readonly visible: boolean;
  readonly styleMode: "night" | "day";
  readonly dailyStreak: number;
  readonly dailyCheckinClaimed: boolean;
  readonly dailyCheckinBusy: boolean;
  readonly trailsCount: number;
  readonly activeTrailEnabled: boolean;
  readonly illuminatedCount: number;
  readonly canhLabel: string;
  readonly selectedProvinceName: string | null;
  readonly onClose: () => void;
  readonly onPressDailyCheckin: () => void;
  readonly onOpenOracle: () => void;
  readonly onToggleTrails: () => void;
  readonly onOpenGazetteer?: () => void;
  readonly onResetOverview?: () => void;
  readonly onOpenMapSettings?: () => void;
}

/**
 * Ngăn Tiện Ích Khám Phá phẳng theo docs/DESIGN_RULES.md:
 * - Không hộp viền lồng hộp, phân tách bằng khoảng trắng và kẻ ngang mảnh 1px.
 * - Không thuật ngữ kỹ thuật hay từ ngữ máy chủ.
 */
export function ExplorerToolsSheet({
  visible,
  styleMode,
  dailyStreak,
  dailyCheckinClaimed,
  dailyCheckinBusy,
  trailsCount,
  activeTrailEnabled,
  illuminatedCount,
  canhLabel,
  selectedProvinceName,
  onClose,
  onPressDailyCheckin,
  onOpenOracle,
  onToggleTrails,
  onOpenGazetteer,
  onResetOverview,
  onOpenMapSettings,
}: ExplorerToolsSheetProps) {
  const audioPlayer = useOptionalAudioPlayer();

  if (!visible) return null;

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const playGlyphColor = styleMode === "night" ? palette.background : "#FDFBF7";

  const radioFeaturedList: readonly AudioEpisodeItem[] = [
    ...AUDIO_RADIO_EPISODES.slice(0, 4),
    ...AUDIO_HORROR_EPISODES.slice(0, 2),
  ];

  const handlePlayRadioEpisode = (episode: AudioEpisodeItem) => {
    if (!audioPlayer) return;
    const trackId = `radio:${episode.id}`;
    audioPlayer.playTrack(
      {
        id: trackId,
        audioId: episode.audioId,
        title: episode.title,
        subtitle: `${episode.numberLabel} · ${episode.placeLabel}`,
        placeLabel: episode.placeLabel,
        durationHint: episode.durationHint,
        voiceStoryKey: episode.voiceStoryKey,
        defaultVoiceId: episode.defaultVoiceId,
        accessMode: "full",
        provinceCode: episode.provinceCode,
        streamUrl: buildMobileAudioStreamUrl(episode.audioId),
      },
      episode.defaultVoiceId,
    );
  };

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng tiện ích khám phá"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo Tiện ích khám phá"
      sheetStyle={[styles.sheet, { backgroundColor: palette.surface }]}
      styleMode={styleMode}
      visible={visible}
    >
      <View style={styles.handleRow}>
        <View style={[styles.handlePill, { backgroundColor: palette.border }]} />
      </View>

      <View style={[styles.headerRow, { borderBottomColor: palette.border }]}>
        <View style={styles.headerText}>
          <Text style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
            Tiện ích khám phá
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            {illuminatedCount}/34 tỉnh đã sáng · {canhLabel}
          </Text>
        </View>
        <TactilePressable
          accessibilityLabel="Đóng tiện ích khám phá"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.closeBtn, { backgroundColor: palette.surfaceSubtle }]}
        >
          <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>Đóng</Text>
        </TactilePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hoạt động hằng ngày */}
        <View style={[styles.sectionBlock, { borderBottomColor: palette.border }]}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            Hoạt động hằng ngày
          </Text>
          <View>
            <TactilePressable
              accessibilityLabel="Thắp Đèn Đêm Nay nhận Đốm Lửa"
              accessibilityRole="button"
              disabled={dailyCheckinBusy}
              haptic="light"
              onPress={() => {
                onClose();
                onPressDailyCheckin();
              }}
              style={[
                styles.listRow,
                { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border },
              ]}
            >
              <View style={styles.listRowText}>
                <Text
                  style={[
                    TYPOGRAPHY.bodySemiBold,
                    {
                      color: dailyCheckinClaimed
                        ? palette.secondaryField
                        : palette.primaryAccessible,
                    },
                  ]}
                >
                  {dailyCheckinClaimed ? `Đèn đêm ${dailyStreak}/7` : "Thắp Đèn Đêm Nay"}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  {dailyCheckinClaimed
                    ? "Đã nhận Đốm Lửa hôm nay"
                    : "Điểm danh chuỗi 7 đêm nhận Đốm Lửa miễn phí"}
                </Text>
              </View>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                {dailyCheckinClaimed ? "Xong" : "Nhận →"}
              </Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel="Gieo Quẻ Đêm 3D chọn truyện ngẫu nhiên"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenOracle();
              }}
              style={styles.listRow}
            >
              <View style={styles.listRowText}>
                <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                  Gieo Quẻ Đêm 3D
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Lắc ống quẻ rút 1 chuyện bí ẩn ngẫu nhiên
                </Text>
              </View>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Mở →
              </Text>
            </TactilePressable>
          </View>
        </View>

        {/* Hành trình & Dư Địa Chí */}
        <View style={[styles.sectionBlock, { borderBottomColor: palette.border }]}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            Hành trình & Dư Địa Chí
          </Text>
          <View>
            {trailsCount > 0 ? (
              <TactilePressable
                accessibilityLabel="Bật hoặc tắt Cung Đường Đèn Lồng"
                accessibilityRole="button"
                onPress={() => {
                  onToggleTrails();
                  onClose();
                }}
                style={[
                  styles.listRow,
                  onOpenGazetteer || onResetOverview
                    ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
                    : null,
                ]}
              >
                <View style={styles.listRowText}>
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                    Cung Đường Đèn Lồng ({trailsCount} tuyến)
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    Nối chuỗi truyện cùng chủ đề theo lộ trình văn hóa
                  </Text>
                </View>
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    {
                      color: activeTrailEnabled
                        ? palette.secondaryField
                        : palette.primaryAccessible,
                    },
                  ]}
                >
                  {activeTrailEnabled ? "Đang bật" : "Bật"}
                </Text>
              </TactilePressable>
            ) : null}

            {onOpenGazetteer ? (
              <TactilePressable
                accessibilityLabel={`Xem Dư Địa Chí ${selectedProvinceName ?? "tỉnh đang chọn"}`}
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onOpenGazetteer();
                }}
                style={[
                  styles.listRow,
                  onResetOverview
                    ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
                    : null,
                ]}
              >
                <View style={styles.listRowText}>
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                    Dư Địa Chí {selectedProvinceName ?? "34 Tỉnh/Thành"}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    Đọc lịch sử, làng nghề và địa danh nổi tiếng
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Mở →
                </Text>
              </TactilePressable>
            ) : null}

            {onResetOverview ? (
              <TactilePressable
                accessibilityLabel="Thu về toàn cảnh Việt Nam 34 tỉnh thành"
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onResetOverview();
                }}
                style={styles.listRow}
              >
                <View style={styles.listRowText}>
                  <Text style={[TYPOGRAPHY.bodySemiBold, { color: palette.textPrimary }]}>
                    Toàn cảnh 34 tỉnh & Biển Đông
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    Ngắm bản đồ Việt Nam cùng Hoàng Sa và Trường Sa
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Xem →
                </Text>
              </TactilePressable>
            ) : null}
          </View>
        </View>

        {/* Đài Nghe Kể */}
        {LT_AUDIO_ENABLED ? (
          <View
            style={[
              styles.sectionBlock,
              onOpenMapSettings ? { borderBottomColor: palette.border } : styles.lastSection,
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                Đài Nghe Kể
              </Text>
              <TactilePressable
                accessibilityLabel="Mở toàn bộ Đài Nghe Kể"
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  audioPlayer?.openRadioSheet("radio");
                }}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Tất cả 13 tập →
                </Text>
              </TactilePressable>
            </View>
            <View>
              {radioFeaturedList.map((episode, idx) => {
                const trackId = `radio:${episode.id}`;
                const isCurrent = audioPlayer?.activeTrack?.id === trackId;
                const isPlaying = isCurrent && Boolean(audioPlayer?.isPlaying);
                return (
                  <TactilePressable
                    accessibilityLabel={
                      isPlaying
                        ? `Tạm dừng ${episode.title}`
                        : `Nghe ${episode.title}`
                    }
                    accessibilityRole="button"
                    accessibilityState={{ selected: isCurrent }}
                    key={episode.id}
                    onPress={() => handlePlayRadioEpisode(episode)}
                    style={[
                      styles.listRow,
                      idx < radioFeaturedList.length - 1
                        ? { borderBottomWidth: HAIRLINE_WIDTH, borderBottomColor: palette.border }
                        : null,
                    ]}
                  >
                    <View style={styles.listRowText}>
                      <Text
                        numberOfLines={1}
                        style={[
                          TYPOGRAPHY.bodySemiBold,
                          { color: isCurrent ? palette.primaryAccessible : palette.textPrimary },
                        ]}
                      >
                        {episode.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          TYPOGRAPHY.caption,
                          styles.tabularText,
                          { color: palette.textMuted },
                        ]}
                      >
                        {episode.numberLabel} · {episode.placeLabel} · {episode.durationHint}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.radioBadge,
                        {
                          backgroundColor: isPlaying
                            ? palette.primaryAccessible
                            : palette.surfaceSubtle,
                        },
                      ]}
                    >
                      {isPlaying ? (
                        <AnimatedAudioEqualizer
                          active
                          barCount={4}
                          color={playGlyphColor}
                          height={12}
                        />
                      ) : (
                        <Text
                          style={[
                            TYPOGRAPHY.caption,
                            { color: palette.textPrimary },
                          ]}
                        >
                          {isCurrent ? "Tiếp" : "Nghe"}
                        </Text>
                      )}
                    </View>
                  </TactilePressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {onOpenMapSettings ? (
          <View style={[styles.sectionBlock, styles.lastSection]}>
            <TactilePressable
              accessibilityLabel="Mở Lớp bản đồ và Cài đặt"
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onOpenMapSettings();
              }}
              style={styles.listRow}
            >
              <Text style={[TYPOGRAPHY.caption, styles.listRowText, { color: palette.textMuted }]}>
                Đổi phong cách bản đồ cổ, giao diện hoặc lớp hiển thị
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                Cài đặt →
              </Text>
            </TactilePressable>
          </View>
        ) : null}
      </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: "78%",
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderCurve: "continuous",
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  handleRow: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handlePill: {
    width: 36,
    height: 4,
    borderRadius: RADII.full,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  headerText: {
    gap: 2,
  },
  closeBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingTop: 4,
    paddingBottom: 16,
  },
  sectionBlock: {
    paddingVertical: 16,
    gap: 8,
    borderBottomWidth: HAIRLINE_WIDTH,
  },
  lastSection: {
    borderBottomWidth: 0,
    paddingBottom: 8,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 54,
    paddingVertical: 10,
  },
  listRowText: {
    flex: 1,
    gap: 2,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  radioBadge: {
    minHeight: 32,
    minWidth: 52,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
