import {
  AUDIO_HORROR_EPISODES,
  AUDIO_RADIO_EPISODES,
  type AudioEpisodeItem,
  type HorrorAudioEpisodeItem,
  STORY_NARRATOR_VOICES,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { AnimatedAudioEqualizer } from "../../components/AnimatedAudioEqualizer";
import { AnimatedSegmentedControl } from "../../components/AnimatedSegmentedControl";
import { AnimatedSheetModal } from "../../components/AnimatedSheetModal";
import { BreathingPulseDot } from "../../components/BreathingPulseDot";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import {
  clearRuntimeApiUrl,
  isNonProdRuntime,
  setRuntimeApiUrl,
  validateRuntimeApiUrl,
} from "../../lib/runtime-api-config";
import {
  HAIRLINE_WIDTH,
  LT_AUDIO_ENABLED,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { useThemeSurfaces } from "../../theme/ThemeProvider";
import { TYPOGRAPHY } from "../../theme/typography";
import {
  buildMobileAudioStreamUrl,
  resolveMobileAudioBaseUrl,
  useOptionalAudioPlayer,
} from "./AudioPlayerProvider";
import { formatAudioClock } from "./StoryAudioPlayerCard";

export type NightRadioTabKey = "radio" | "horror";

type ServerProbeStatus = "checking" | "online" | "offline";

interface RemoteAudioCatalogPayload {
  readonly episodes?: readonly AudioEpisodeItem[];
  readonly horrorEpisodes?: readonly HorrorAudioEpisodeItem[];
}

function HeadphoneHeaderGlyph({ color }: { readonly color: string }) {
  return (
    <Svg fill="none" height={20} viewBox="0 0 24 24" width={20}>
      <Path
        d="M4 13V12a8 8 0 0 1 16 0v1"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={1.9}
      />
      <Rect fill={color} height={7} rx={2} width={3.6} x={3.2} y={12.2} />
      <Rect fill={color} height={7} rx={2} width={3.6} x={17.2} y={12.2} />
    </Svg>
  );
}

function RadioPlayGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={16} viewBox="0 0 16 16" width={16}>
      <Path d="M4.5 2.8 L13 8 L4.5 13.2 Z" fill={color} />
    </Svg>
  );
}

function RadioPauseGlyph({ color }: { readonly color: string }) {
  return (
    <Svg height={16} viewBox="0 0 16 16" width={16}>
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={3.8} y={3} />
      <Rect fill={color} height={10} rx={1.2} width={3.2} x={9} y={3} />
    </Svg>
  );
}

function formatServerHostLabel(baseUrl: string): string {
  try {
    const parsed = new URL(baseUrl);
    return parsed.host || baseUrl;
  } catch {
    return baseUrl;
  }
}

export interface NightRadioSheetProps {
  readonly visible: boolean;
  readonly initialTab?: NightRadioTabKey;
  readonly onClose: () => void;
}

/**
 * Ngăn kéo chuyên biệt "Đài Nghe Kể · Kể Chuyện Đêm Khuya" (TD-65):
 * - Phát luồng trực tiếp từ máy chủ (`/api/v1/audio/stream/:id`), 0 tệp audio trong APK.
 * - Gồm 8 tập Đài Kể Chuyện + 5 tập Truyện Đêm Khuya (5 giọng 3 miền), thanh tua & kiểm tra kết nối LAN.
 */
export function NightRadioSheet({
  visible,
  initialTab = "radio",
  onClose,
}: NightRadioSheetProps) {
  const { theme, surfaces } = useThemeSurfaces();
  const player = useOptionalAudioPlayer();
  const nonProd = isNonProdRuntime();

  const [activeTab, setActiveTab] = useState<NightRadioTabKey>(initialTab);
  const [episodes, setEpisodes] = useState<readonly AudioEpisodeItem[]>(AUDIO_RADIO_EPISODES);
  const [horrorEpisodes, setHorrorEpisodes] =
    useState<readonly HorrorAudioEpisodeItem[]>(AUDIO_HORROR_EPISODES);
  const [probeStatus, setProbeStatus] = useState<ServerProbeStatus>("checking");
  const [probeCount, setProbeCount] = useState<number>(
    AUDIO_RADIO_EPISODES.length + AUDIO_HORROR_EPISODES.length,
  );
  const [lanEditorOpen, setLanEditorOpen] = useState(false);
  const [lanInput, setLanInput] = useState(() => resolveMobileAudioBaseUrl());
  const [lanNotice, setLanNotice] = useState<{ readonly text: string; readonly isError: boolean } | null>(
    null,
  );
  const [seekBarWidth, setSeekBarWidth] = useState(0);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
      setLanInput(resolveMobileAudioBaseUrl());
      setLanNotice(null);
    }
  }, [initialTab, visible]);

  const probeAudioServer = useCallback(async (signal?: AbortSignal) => {
    setProbeStatus("checking");
    const baseUrl = resolveMobileAudioBaseUrl();
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), 3500);
    const onOuterAbort = () => timeoutController.abort();
    signal?.addEventListener("abort", onOuterAbort);

    try {
      const response = await fetch(`${baseUrl}/audio/catalog`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: timeoutController.signal,
      });
      if (!response.ok) {
        setProbeStatus("offline");
        return;
      }
      const payload = (await response.json()) as RemoteAudioCatalogPayload;
      const nextEpisodes =
        Array.isArray(payload?.episodes) && payload.episodes.length > 0
          ? payload.episodes
          : AUDIO_RADIO_EPISODES;
      const nextHorror =
        Array.isArray(payload?.horrorEpisodes) && payload.horrorEpisodes.length > 0
          ? payload.horrorEpisodes
          : AUDIO_HORROR_EPISODES;
      setEpisodes(nextEpisodes);
      setHorrorEpisodes(nextHorror);
      setProbeCount(nextEpisodes.length + nextHorror.length);
      setProbeStatus("online");
    } catch {
      if (!signal?.aborted) {
        setProbeStatus("offline");
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onOuterAbort);
    }
  }, []);

  useEffect(() => {
    if (!visible || !LT_AUDIO_ENABLED) return undefined;
    if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) {
      return undefined;
    }
    const controller = new AbortController();
    void probeAudioServer(controller.signal);
    return () => controller.abort();
  }, [probeAudioServer, visible]);

  if (!visible || !LT_AUDIO_ENABLED) {
    return null;
  }

  const activeBaseUrl = resolveMobileAudioBaseUrl();
  const hostLabel = formatServerHostLabel(activeBaseUrl);
  const activeTrack = player?.activeTrack ?? null;
  const totalSec = Math.max(player?.duration ?? 0, 0);
  const currentSec = Math.max(player?.currentTime ?? 0, 0);
  const progressRatio = totalSec > 0 ? Math.max(0, Math.min(1, currentSec / totalSec)) : 0;
  const playGlyphColor = theme.isDark ? theme.colors.background : "#FFFFFF";

  const visibleList: readonly AudioEpisodeItem[] =
    activeTab === "radio" ? episodes : horrorEpisodes;

  const handlePlayEpisode = (episode: AudioEpisodeItem) => {
    if (!player) return;
    const trackId = `radio:${episode.id}`;
    player.playTrack(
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

  const handleSeekBarLayout = (event: LayoutChangeEvent) => {
    setSeekBarWidth(event.nativeEvent.layout.width);
  };

  const handleSeekPress = (locationX: number) => {
    if (!player || seekBarWidth <= 0 || totalSec <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / seekBarWidth));
    player.seekTo(ratio * totalSec);
  };

  const handleSaveLanUrl = () => {
    const check = validateRuntimeApiUrl(lanInput);
    if (!check.ok) {
      setLanNotice({ text: check.errorMessage, isError: true });
      return;
    }
    try {
      const saved = setRuntimeApiUrl(check.url);
      setLanInput(saved);
      setLanNotice({ text: `Đã kết nối sang ${formatServerHostLabel(saved)}`, isError: false });
      player?.refreshApiBaseUrl();
      setLanEditorOpen(false);
      void probeAudioServer();
    } catch (err) {
      setLanNotice({
        text: err instanceof Error ? err.message : "Chưa lưu được địa chỉ máy chủ.",
        isError: true,
      });
    }
  };

  const handleResetLanUrl = () => {
    clearRuntimeApiUrl();
    const fallback = resolveMobileAudioBaseUrl();
    setLanInput(fallback);
    setLanNotice({ text: `Đã khôi phục mặc định: ${formatServerHostLabel(fallback)}`, isError: false });
    player?.refreshApiBaseUrl();
    setLanEditorOpen(false);
    void probeAudioServer();
  };

  const statusTone =
    probeStatus === "online"
      ? {
          bg: surfaces.jadeTint,
          border: surfaces.jadeBorder,
          text: theme.colors.secondaryField,
          label: `Máy chủ sẵn sàng · ${hostLabel}`,
        }
      : probeStatus === "checking"
        ? {
            bg: surfaces.amberTint,
            border: surfaces.amberBorder,
            text: theme.colors.primaryAccessible,
            label: `Đang kết nối ${hostLabel}...`,
          }
        : {
            bg: surfaces.crimsonTint,
            border: surfaces.crimsonBorder,
            text: theme.colors.alertMystery,
            label: `Chưa thấy máy chủ LAN (${hostLabel})`,
          };

  const handleSkipSeconds = (deltaSec: number) => {
    if (!player) return;
    const nextSec = Math.max(
      0,
      totalSec > 0 ? Math.min(totalSec, currentSec + deltaSec) : currentSec + deltaSec,
    );
    player.seekTo(nextSec);
  };

  return (
    <AnimatedSheetModal
      closeAccessibilityLabel="Đóng Đài Nghe Kể"
      onClose={onClose}
      sheetAccessibilityLabel="Ngăn kéo Đài Nghe Kể"
      sheetStyle={[
        styles.sheet,
        {
          backgroundColor: theme.isDark
            ? SURFACE_LAYERS.night.lacquerPlate
            : theme.colors.surface,
          borderColor: surfaces.amberBorder,
        },
      ]}
      styleMode={theme.mode}
      visible={visible}
    >
      <View style={styles.handleRow}>
        <View
          style={[styles.handlePill, { backgroundColor: theme.colors.primaryAccessible }]}
        />
      </View>

      <View style={[styles.headerRow, { borderBottomColor: theme.colors.border }]}>
        <View style={styles.headerTitleWrap}>
          <View
            style={[
              styles.headerIconBadge,
              {
                backgroundColor: surfaces.amberTint,
                borderColor: surfaces.amberBorder,
              },
            ]}
          >
            <HeadphoneHeaderGlyph color={theme.colors.primaryAccessible} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[TYPOGRAPHY.subheading, { color: theme.colors.textPrimary }]}>
              Đài Nghe Kể
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}>
              {probeCount} tập phát luồng từ máy chủ · 5 giọng 3 miền
            </Text>
          </View>
        </View>

        <TactilePressable
          accessibilityLabel="Đóng Đài Nghe Kể"
          accessibilityRole="button"
          onPress={onClose}
          style={[
            styles.closeBtn,
            { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
          ]}
        >
          <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textPrimary }]}>Đóng</Text>
        </TactilePressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Dải trạng thái máy chủ phát luồng LAN kèm chấm thở trạng thái */}
        <View
          style={[
            styles.serverBanner,
            { backgroundColor: statusTone.bg, borderColor: statusTone.border },
          ]}
        >
          <View style={styles.serverTopRow}>
            <View style={styles.serverStatusCluster}>
              <BreathingPulseDot
                active={probeStatus !== "offline"}
                color={statusTone.text}
                size={7}
              />
              <Text
                numberOfLines={1}
                style={[TYPOGRAPHY.caption, styles.serverStatusText, { color: statusTone.text }]}
              >
                {statusTone.label}
              </Text>
            </View>
            <View style={styles.serverActions}>
              <TactilePressable
                accessibilityLabel="Kiểm tra lại kết nối máy chủ âm thanh"
                accessibilityRole="button"
                haptic="selection"
                onPress={() => void probeAudioServer()}
                style={[
                  styles.miniActionBtn,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textPrimary }]}>
                  Thử lại
                </Text>
              </TactilePressable>

              {nonProd ? (
                <TactilePressable
                  accessibilityLabel="Đổi địa chỉ IP máy chủ LAN"
                  accessibilityRole="button"
                  haptic="selection"
                  onPress={() => setLanEditorOpen((prev) => !prev)}
                  style={[
                    styles.miniActionBtn,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: surfaces.amberBorder,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: theme.colors.primaryAccessible }]}>
                    {lanEditorOpen ? "Ẩn IP" : "Đổi IP"}
                  </Text>
                </TactilePressable>
              ) : null}
            </View>
          </View>

              {probeStatus === "offline" ? (
                <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}>
                  Âm thanh gọi trực tiếp từ máy tính (không đóng gói trong APK). Hãy bật máy chủ
                  demo cùng Wi-Fi rồi bấm Thử lại.
                </Text>
              ) : null}

              {nonProd && lanEditorOpen ? (
                <View style={styles.lanEditorBox}>
                  <TextInput
                    accessibilityLabel="Nhập địa chỉ máy chủ LAN API"
                    autoCapitalize="none"
                    autoComplete="off"
                    autoCorrect={false}
                    onChangeText={setLanInput}
                    placeholder="http://192.168.1.192:4000/api/v1"
                    placeholderTextColor={theme.colors.textMuted}
                    style={[
                      TYPOGRAPHY.caption,
                      styles.lanInput,
                      {
                        color: theme.colors.textPrimary,
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                      },
                    ]}
                    value={lanInput}
                  />
                  <View style={styles.lanEditorActions}>
                    <TactilePressable
                      accessibilityLabel="Lưu và kết nối địa chỉ máy chủ LAN"
                      accessibilityRole="button"
                      onPress={handleSaveLanUrl}
                      style={[
                        styles.lanPrimaryBtn,
                        { backgroundColor: theme.colors.primaryAccessible },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.caption, { color: playGlyphColor }]}>
                        Lưu & Kết nối
                      </Text>
                    </TactilePressable>
                    <TactilePressable
                      accessibilityLabel="Khôi phục địa chỉ máy chủ mặc định"
                      accessibilityRole="button"
                      onPress={handleResetLanUrl}
                      style={[
                        styles.lanSecondaryBtn,
                        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}>
                        Mặc định
                      </Text>
                    </TactilePressable>
                  </View>
                </View>
              ) : null}

              {lanNotice !== null ? (
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    {
                      color: lanNotice.isError
                        ? theme.colors.alertMystery
                        : theme.colors.secondaryField,
                    },
                  ]}
                >
                  {lanNotice.text}
                </Text>
              ) : null}
            </View>

            {/* Bảng điều khiển tập đang phát */}
            {activeTrack !== null && player !== null ? (
              <View
                style={[
                  styles.nowPlayingCard,
                  {
                    backgroundColor: theme.colors.background,
                    borderColor: player.isPlaying ? surfaces.amberBorder : theme.colors.border,
                  },
                ]}
              >
                <View style={styles.nowPlayingRow}>
                  <TactilePressable
                    accessibilityLabel="Tua lùi 15 giây"
                    accessibilityRole="button"
                    haptic="selection"
                    hitSlop={6}
                    onPress={() => handleSkipSeconds(-15)}
                    style={[
                      styles.skipBtn,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: theme.colors.textMuted }]}>
                      -15s
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    accessibilityLabel={
                      player.isPlaying
                        ? `Tạm dừng ${activeTrack.title}`
                        : `Phát ${activeTrack.title}`
                    }
                    accessibilityRole="button"
                    haptic="light"
                    onPress={player.togglePlayPause}
                    style={[
                      styles.playButton,
                      { backgroundColor: theme.colors.primaryAccessible },
                    ]}
                  >
                    {player.isLoading ? (
                      <ActivityIndicator color={playGlyphColor} size="small" />
                    ) : player.isPlaying ? (
                      <RadioPauseGlyph color={playGlyphColor} />
                    ) : (
                      <RadioPlayGlyph color={playGlyphColor} />
                    )}
                  </TactilePressable>

                  <TactilePressable
                    accessibilityLabel="Tua tới 15 giây"
                    accessibilityRole="button"
                    haptic="selection"
                    hitSlop={6}
                    onPress={() => handleSkipSeconds(15)}
                    style={[
                      styles.skipBtn,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.caption, styles.tabularText, { color: theme.colors.textMuted }]}>
                      +15s
                    </Text>
                  </TactilePressable>

                  <View style={styles.nowPlayingMeta}>
                    <View style={styles.nowPlayingTitleRow}>
                      <Text
                        numberOfLines={1}
                        style={[TYPOGRAPHY.label, styles.nowPlayingTitle, { color: theme.colors.textPrimary }]}
                      >
                        {activeTrack.title}
                      </Text>
                      <AnimatedAudioEqualizer
                        active={player.isPlaying}
                        barCount={5}
                        color={theme.colors.primaryAccessible}
                        height={15}
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        TYPOGRAPHY.caption,
                        styles.tabularText,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {activeTrack.subtitle} · {formatAudioClock(currentSec)} /{" "}
                      {totalSec > 0
                        ? formatAudioClock(totalSec)
                        : (activeTrack.durationHint ?? "0:00")}
                    </Text>
                  </View>
                </View>

                <Pressable
                  accessibilityLabel="Thanh tua tiến độ Đài Nghe Kể"
                  accessibilityRole="adjustable"
                  hitSlop={10}
                  onLayout={handleSeekBarLayout}
                  onPress={(e) => handleSeekPress(e.nativeEvent.locationX)}
                  style={styles.seekHitArea}
                >
                  <AnimatedProgressBar
                    fillColor={theme.colors.primaryAccessible}
                    height={5}
                    progress={progressRatio}
                    trackColor={theme.colors.border}
                  />
                </Pressable>

                {activeTrack.voiceStoryKey ? (
                  <View style={[styles.voiceSection, { borderTopColor: theme.colors.border }]}>
                    <Text style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}>
                      Đổi giọng kể 3 miền trực tiếp
                    </Text>
                    <View style={styles.voicePills}>
                      {STORY_NARRATOR_VOICES.map((voice) => {
                        const selected = voice.id === player.selectedVoiceId;
                        return (
                          <TactilePressable
                            accessibilityLabel={`Chọn giọng ${voice.label} (${voice.narratorName})`}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            key={voice.id}
                            onPress={() => player.switchVoice(voice.id)}
                            style={[
                              styles.voicePill,
                              {
                                backgroundColor: selected
                                  ? surfaces.amberTint
                                  : theme.colors.surface,
                                borderColor: selected
                                  ? surfaces.amberBorder
                                  : theme.colors.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                TYPOGRAPHY.caption,
                                {
                                  color: selected
                                    ? theme.colors.primaryAccessible
                                    : theme.colors.textPrimary,
                                },
                              ]}
                            >
                              {voice.shortLabel}
                            </Text>
                          </TactilePressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {player.errorMessage !== null ? (
                  <View
                    style={[
                      styles.errorBanner,
                      {
                        backgroundColor: surfaces.crimsonTint,
                        borderColor: surfaces.crimsonBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.caption,
                        styles.errorBannerText,
                        { color: theme.colors.alertMystery },
                      ]}
                    >
                      {player.errorMessage}
                    </Text>
                    <TactilePressable
                      accessibilityLabel="Thử phát lại tập âm thanh"
                      accessibilityRole="button"
                      onPress={player.reloadCurrentTrack}
                      style={[
                        styles.miniActionBtn,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: surfaces.crimsonBorder,
                        },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.caption, { color: theme.colors.alertMystery }]}>
                        Phát lại
                      </Text>
                    </TactilePressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Hai kênh phát với viên thuốc trượt lò xo: Đài Kể Chuyện · Truyện Đêm Khuya 5 giọng */}
            <AnimatedSegmentedControl
              accessibilityLabel="Chọn kênh phát Đài Nghe Kể"
              onChange={setActiveTab}
              options={[
                {
                  value: "radio",
                  label: `Đài Kể Chuyện (${episodes.length})`,
                  accessibilityLabel: `Đài Kể Chuyện (${episodes.length} tập)`,
                },
                {
                  value: "horror",
                  label: `Đêm Khuya · 5 giọng (${horrorEpisodes.length})`,
                  accessibilityLabel: `Truyện Đêm Khuya 5 giọng (${horrorEpisodes.length} tập)`,
                },
              ]}
              styleMode={theme.mode}
              tone="surface"
              value={activeTab}
            />

            {/* Danh sách tập phát sóng */}
            <View style={styles.episodeList}>
              {visibleList.map((episode) => {
                const trackId = `radio:${episode.id}`;
                const isCurrent = activeTrack?.id === trackId;
                const isPlaying = isCurrent && Boolean(player?.isPlaying);
                const isLoading = isCurrent && Boolean(player?.isLoading);

                return (
                  <TactilePressable
                    accessibilityLabel={
                      isPlaying ? `Tạm dừng ${episode.title}` : `Nghe ${episode.title}`
                    }
                    accessibilityRole="button"
                    accessibilityState={{ selected: isCurrent }}
                    key={episode.id}
                    onPress={() => handlePlayEpisode(episode)}
                    style={[
                      styles.episodeCard,
                      {
                        backgroundColor: isCurrent
                          ? surfaces.amberTint
                          : theme.colors.background,
                        borderColor: isCurrent ? surfaces.amberBorder : theme.colors.border,
                      },
                    ]}
                  >
                    <View style={styles.episodeTextCol}>
                      <View style={styles.episodeEyebrowRow}>
                        <Text
                          numberOfLines={1}
                          style={[
                            TYPOGRAPHY.caption,
                            styles.tabularText,
                            { color: theme.colors.primaryAccessible },
                          ]}
                        >
                          {episode.numberLabel} · {episode.durationHint}
                        </Text>
                        {episode.voiceStoryKey ? (
                          <View
                            style={[
                              styles.voiceCountBadge,
                              {
                                backgroundColor: surfaces.jadeTint,
                                borderColor: surfaces.jadeBorder,
                              },
                            ]}
                          >
                            <Text
                              style={[TYPOGRAPHY.caption, { color: theme.colors.secondaryField }]}
                            >
                              5 giọng
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Text
                        numberOfLines={2}
                        style={[TYPOGRAPHY.label, { color: theme.colors.textPrimary }]}
                      >
                        {episode.title}
                      </Text>

                      <Text
                        numberOfLines={2}
                        style={[TYPOGRAPHY.caption, { color: theme.colors.textMuted }]}
                      >
                        {episode.placeLabel} · {episode.description}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.episodePlayPill,
                        {
                          backgroundColor: isPlaying
                            ? theme.colors.primaryAccessible
                            : surfaces.jadeTint,
                          borderColor: isPlaying
                            ? theme.colors.primaryAccessible
                            : surfaces.jadeBorder,
                        },
                      ]}
                    >
                      {isLoading ? (
                        <ActivityIndicator
                          color={isPlaying ? playGlyphColor : theme.colors.secondaryField}
                          size="small"
                        />
                      ) : isPlaying ? (
                        <AnimatedAudioEqualizer active barCount={4} color={playGlyphColor} height={14} />
                      ) : (
                        <Text
                          style={[
                            TYPOGRAPHY.caption,
                            {
                              color: theme.colors.secondaryField,
                            },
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
      </ScrollView>
    </AnimatedSheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(6, 9, 13, 0.58)",
    justifyContent: "flex-end",
  },
  backdropTap: {
    flex: 1,
  },
  sheet: {
    maxHeight: "84%",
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
    gap: 10,
  },
  headerTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerIconBadge: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: {
    flex: 1,
    gap: 1,
  },
  closeBtn: {
    minHeight: 44,
    minWidth: 58,
    paddingHorizontal: 14,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 16,
    gap: 12,
  },
  serverBanner: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  serverTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  serverStatusCluster: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  serverStatusText: {
    flex: 1,
  },
  serverActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  miniActionBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  lanEditorBox: {
    gap: 8,
  },
  lanInput: {
    minHeight: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  lanEditorActions: {
    flexDirection: "row",
    gap: 8,
  },
  lanPrimaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  lanSecondaryBtn: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  nowPlayingCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  nowPlayingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  skipBtn: {
    minWidth: 38,
    minHeight: 38,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  playButton: {
    width: 46,
    height: 46,
    borderRadius: RADII.full,
    alignItems: "center",
    justifyContent: "center",
  },
  nowPlayingMeta: {
    flex: 1,
    gap: 2,
  },
  nowPlayingTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nowPlayingTitle: {
    flex: 1,
  },
  seekHitArea: {
    minHeight: 32,
    justifyContent: "center",
  },
  seekTrack: {
    height: 5,
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  seekFill: {
    height: 5,
    borderRadius: RADII.full,
  },
  voiceSection: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 10,
    gap: 8,
  },
  voicePills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  voicePill: {
    minHeight: 38,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBanner: {
    borderRadius: RADII.sm,
    borderWidth: HAIRLINE_WIDTH,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
  },
  segmentTrack: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  episodeList: {
    gap: 8,
  },
  episodeCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
  },
  episodeTextCol: {
    flex: 1,
    gap: 3,
  },
  episodeEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  voiceCountBadge: {
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  episodePlayPill: {
    minHeight: 44,
    minWidth: 58,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularText: {
    fontVariant: ["tabular-nums"],
  },
});
