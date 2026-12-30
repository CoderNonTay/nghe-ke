import {
  AUDIO_HORROR_EPISODES,
  AUDIO_RADIO_EPISODES,
  type AudioEpisodeItem,
} from "@nghe-ke/shared";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { BreathingPulseDot } from "../../components/BreathingPulseDot";
import { TactilePressable } from "../../components/TactilePressable";
import {
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  buildMobileAudioStreamUrl,
  useOptionalAudioPlayer,
} from "../audio";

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
 * Ngăn Tiện Ích Khám Phá thuần túy (TD-63 — đã tách bạch hoàn toàn khỏi Cài Đặt Bản Đồ):
 * Gồm Thắp Đèn Đêm Nay, Gieo Quẻ Đêm 3D, Radio Đêm Khuya truyền phát từ máy chủ,
 * Cung Đường Đèn Lồng, Dư Địa Chí 34 Tỉnh và Toàn cảnh Việt Nam.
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
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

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
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor:
            styleMode === "night" ? SURFACE_LAYERS.night.lacquerPlate : palette.surface,
          borderColor: layers.amberBorder,
        },
      ]}
      styleMode={styleMode}
      visible={visible}
    >
          <View style={styles.handleRow}>
            <View style={[styles.handlePill, { backgroundColor: palette.primaryAccessible }]} />
          </View>

          <View style={styles.headerRow}>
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
              style={[
                styles.closeBtn,
                { backgroundColor: palette.background, borderColor: palette.border },
              ]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>Đóng</Text>
            </TactilePressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Text style={[TYPOGRAPHY.caption, styles.sectionTitle, { color: palette.textMuted }]}>
              HOẠT ĐỘNG HẰNG NGÀY
            </Text>
            <View style={styles.actionGrid}>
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
                  styles.actionTile,
                  {
                    backgroundColor: dailyCheckinClaimed ? layers.jadeTint : layers.amberTint,
                    borderColor: dailyCheckinClaimed ? layers.jadeBorder : layers.amberBorder,
                  },
                ]}
              >
                <View style={styles.tileTitleRow}>
                  {!dailyCheckinClaimed ? (
                    <BreathingPulseDot active color={palette.primaryAccessible} size={6} />
                  ) : null}
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.label,
                      styles.tileTitleText,
                      {
                        color: dailyCheckinClaimed
                          ? palette.secondaryField
                          : palette.primaryAccessible,
                      },
                    ]}
                  >
                    {dailyCheckinClaimed ? `Đèn đêm ${dailyStreak}/7 ✓` : "Thắp Đèn Đêm Nay"}
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  {dailyCheckinClaimed
                    ? "Đã nhận Đốm Lửa hôm nay"
                    : "Điểm danh chuỗi 7 đêm nhận Đốm Lửa miễn phí"}
                </Text>
              </TactilePressable>

              <TactilePressable
                accessibilityLabel="Gieo Quẻ Đêm 3D chọn truyện ngẫu nhiên"
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onOpenOracle();
                }}
                style={[
                  styles.actionTile,
                  { backgroundColor: palette.background, borderColor: layers.amberBorder },
                ]}
              >
                <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                  Gieo Quẻ Đêm 3D
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Lắc ống quẻ rút 1 chuyện bí ẩn ngẫu nhiên
                </Text>
              </TactilePressable>
            </View>

            <Text style={[TYPOGRAPHY.caption, styles.sectionTitle, { color: palette.textMuted }]}>
              HÀNH TRÌNH & DƯ ĐỊA CHÍ
            </Text>
            <View style={styles.listCardGroup}>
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
                    { backgroundColor: palette.background, borderColor: palette.border },
                  ]}
                >
                  <View style={styles.listRowText}>
                    <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                      Cung Đường Đèn Lồng ({trailsCount} tuyến)
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      Nối chuỗi truyện cùng chủ đề để đi theo lộ trình văn hóa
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
                    {activeTrailEnabled ? "Đang bật" : "Bật tuyến"}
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
                    { backgroundColor: palette.background, borderColor: layers.amberBorder },
                  ]}
                >
                  <View style={styles.listRowText}>
                    <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                      Dư Địa Chí {selectedProvinceName ?? "34 Tỉnh/Thành"}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      Xoay Ấn Triện 3D, đọc lịch sử, làng nghề & địa danh nổi tiếng
                    </Text>
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>Mở →</Text>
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
                  style={[
                    styles.listRow,
                    { backgroundColor: palette.background, borderColor: palette.border },
                  ]}
                >
                  <View style={styles.listRowText}>
                    <Text style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                      Toàn cảnh 34 tỉnh & Biển Đông
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      Ngắm toàn bộ bản đồ Việt Nam cùng Hoàng Sa và Trường Sa
                    </Text>
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Xem →</Text>
                </TactilePressable>
              ) : null}
            </View>

            {LT_AUDIO_ENABLED ? (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[TYPOGRAPHY.caption, styles.sectionTitle, { color: palette.textMuted }]}>
                    ĐÀI NGHE KỂ · PHÁT TỪ MÁY CHỦ
                  </Text>
                  <TactilePressable
                    accessibilityLabel="Mở toàn bộ 13 tập Đài Nghe Kể và đổi 5 giọng 3 miền"
                    accessibilityRole="button"
                    onPress={() => {
                      onClose();
                      audioPlayer?.openRadioSheet("radio");
                    }}
                  >
                    <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                      Mở toàn bộ 13 tập →
                    </Text>
                  </TactilePressable>
                </View>
                <View style={styles.listCardGroup}>
                  {radioFeaturedList.map((episode) => {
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
                          {
                            backgroundColor: isCurrent ? layers.amberTint : palette.background,
                            borderColor: isCurrent ? layers.amberBorder : palette.border,
                          },
                        ]}
                      >
                        <View style={styles.listRowText}>
                          <Text numberOfLines={1} style={[TYPOGRAPHY.label, { color: palette.textPrimary }]}>
                            {episode.title}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[TYPOGRAPHY.caption, styles.tabularText, { color: palette.textMuted }]}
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
                                : layers.jadeTint,
                              borderColor: isPlaying
                                ? palette.primaryAccessible
                                : layers.jadeBorder,
                            },
                          ]}
                        >
                          {isPlaying ? (
                            <AnimatedAudioEqualizer
                              active
                              barCount={4}
                              color={styleMode === "night" ? palette.background : "#FFFFFF"}
                              height={13}
                            />
                          ) : (
                            <Text
                              style={[
                                TYPOGRAPHY.caption,
                                {
                                  color: palette.secondaryField,
                                },
                              ]}
                            >
                              {isCurrent ? "Tiếp tục" : "Nghe"}
                            </Text>
                          )}
                        </View>
                      </TactilePressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            {onOpenMapSettings ? (
              <TactilePressable
                accessibilityLabel="Chuyển sang ngăn Cài đặt bản đồ"
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onOpenMapSettings();
                }}
                style={[
                  styles.settingsLinkRow,
                  { borderColor: palette.border, backgroundColor: palette.background },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Muốn đổi phong cách bản đồ cổ, nền Sáng/Tối hay lớp hiển thị?
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
                  Mở Cài đặt bản đồ →
                </Text>
              </TactilePressable>
            ) : null}
          </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  tileTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  tileTitleText: {
    flex: 1,
  },
  sheet: {
    maxHeight: "76%",
    borderTopLeftRadius: RADII.lg,
    borderTopRightRadius: RADII.lg,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 22,
  },
  handleRow: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handlePill: {
    width: 38,
    height: 4,
    borderRadius: RADII.full,
    opacity: 0.72,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: HAIRLINE_WIDTH,
    borderBottomColor: "rgba(154, 140, 120, 0.2)",
  },
  headerText: {
    gap: 2,
  },
  closeBtn: {
    minHeight: 44,
    minWidth: 56,
    paddingHorizontal: 14,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 12,
    gap: 12,
  },
  sectionTitle: {
    letterSpacing: 0.7,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  actionGrid: {
    flexDirection: "row",
    gap: 10,
  },
  actionTile: {
    flex: 1,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  listCardGroup: {
    gap: 8,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 54,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  listRowText: {
    flex: 1,
    gap: 2,
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
  radioBadge: {
    minHeight: 34,
    minWidth: 56,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsLinkRow: {
    borderRadius: RADII.md,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
});
