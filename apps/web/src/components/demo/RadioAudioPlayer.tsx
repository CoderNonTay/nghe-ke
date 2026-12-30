"use client";

// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useRef, useState } from "react";
import { MorphPlayPauseIcon } from "../chronicle/MorphIcon";
import {
  getNarratorVoiceOption,
  type HorrorStoryEpisode,
  type NarratorVoiceId,
  RADIO_MA_EPISODES,
  type RadioEpisode,
  resolveStoryVoiceUrl,
  STORY_NARRATOR_VOICES,
  VOICE_CAST_SAMPLES,
  type VoiceCastSample,
  type VoiceStoryKey,
  WSP_AB_COMPARISONS,
  WSP_HORROR_EPISODES,
  WSP_REGIONAL_CAST_SAMPLES,
} from "./demo-data";
import {
  CloseIcon,
  HeadphonesIcon,
  MicVoiceIcon,
  PauseIcon,
  PlayIcon,
  RadioWaveIcon,
} from "./DemoIcons";

function formatAudioSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Tạm dừng mọi thẻ <audio> khác trên trang để không bao giờ phát chồng 2 giọng kể cùng lúc */
function pauseOtherAudioElements(currentEl: HTMLAudioElement | null) {
  if (typeof document === "undefined") return;
  const allAudio = document.querySelectorAll("audio");
  for (const el of allAudio) {
    if (el !== currentEl && !el.paused) {
      el.pause();
    }
  }
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === "AbortError" || err.message.toLowerCase().includes("interrupted"))
  );
}

export type RadioStudioTab = "horror" | "episodes" | "voices";

/** Sóng âm đèn dầu 5 thanh mảnh sống động khi đang phát */
function AudioWaveformBars({ active }: { active: boolean }) {
  return (
    <span className={`nk-audio-eq${active ? " is-playing" : ""}`} aria-hidden="true">
      <span className="nk-audio-eq-bar" />
      <span className="nk-audio-eq-bar" />
      <span className="nk-audio-eq-bar" />
      <span className="nk-audio-eq-bar" />
      <span className="nk-audio-eq-bar" />
    </span>
  );
}

interface InPlayerVoiceSwitcherProps {
  selectedVoiceId: NarratorVoiceId;
  onSelectVoice: (voiceId: NarratorVoiceId) => void;
  compact?: boolean;
}

/**
 * Bộ đổi 5 giọng kể vùng miền đặt TRỰC TIẾP bên trong trình phát âm thanh.
 */
export function InPlayerVoiceSwitcher({
  selectedVoiceId,
  onSelectVoice,
  compact = false,
}: InPlayerVoiceSwitcherProps) {
  const activeOption = getNarratorVoiceOption(selectedVoiceId);
  return (
    <div className={`nk-voice-switcher${compact ? " is-compact" : ""}`}>
      <div className="nk-voice-switcher-head">
        <span className="nk-voice-switcher-label">
          <MicVoiceIcon size={12} />
          Đổi giọng đọc
        </span>
        <span className="nk-voice-switcher-current">
          {activeOption.narratorName} · {activeOption.regionTag}
        </span>
      </div>
      <fieldset
        className="nk-voice-pill-row"
        aria-label="Chọn giọng đọc vùng miền ngay trong trình phát"
      >
        {STORY_NARRATOR_VOICES.map((voice) => {
          const active = voice.id === selectedVoiceId;
          return (
            <button
              key={voice.id}
              type="button"
              aria-pressed={active}
              className={`nk-voice-pill${active ? " is-active" : ""}`}
              title={`${voice.narratorName} (${voice.regionTag}) — ${voice.toneNote}`}
              onClick={() => onSelectVoice(voice.id)}
            >
              {voice.shortLabel}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}

interface SingleTrackPlayerProps {
  episode: RadioEpisode;
  selectedVoiceId?: NarratorVoiceId;
  onChangeVoice?: (voiceId: NarratorVoiceId) => void;
  isRegionalCompanion?: boolean;
  accessMode?: "full" | "companion_preview";
  onOpenVoiceStudio?: () => void;
  onAudioActivate?: (track: ActiveTrackState, playing: boolean, currentTimeSec?: number) => void;
  onProgressTime?: (currentTimeSec: number) => void;
}

/**
 * Trình phát âm thanh tích hợp sẵn bộ đổi 5 giọng vùng miền ngay trong trang đọc câu chuyện.
 */
export function StoryRadioPlayerCard({
  episode,
  selectedVoiceId,
  onChangeVoice,
  isRegionalCompanion = false,
  accessMode = "full",
  onAudioActivate,
  onProgressTime,
}: SingleTrackPlayerProps) {
  const [internalVoiceId, setInternalVoiceId] = useState<NarratorVoiceId>(
    episode.defaultVoiceId ?? "bac-nam",
  );
  const activeVoiceId = selectedVoiceId ?? internalVoiceId;
  const activeVoiceOption = getNarratorVoiceOption(activeVoiceId);

  const effectiveAudioUrl = episode.voiceStoryKey
    ? resolveStoryVoiceUrl(episode.voiceStoryKey, activeVoiceId)
    : episode.audioUrl;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedUrlRef = useRef<string>("");
  const lastEpisodeIdRef = useRef<string>(episode.id);
  const playSeqRef = useRef<number>(0);
  const pendingSeekRatioRef = useRef<number | null>(null);
  const pendingAutoPlayRef = useRef<boolean>(false);
  const episodeRef = useRef(episode);
  const activeVoiceIdRef = useRef(activeVoiceId);
  const onAudioActivateRef = useRef(onAudioActivate);
  episodeRef.current = episode;
  activeVoiceIdRef.current = activeVoiceId;
  onAudioActivateRef.current = onAudioActivate;

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    const isSameEpisode = lastEpisodeIdRef.current === episode.id;
    lastEpisodeIdRef.current = episode.id;

    if (!isSameEpisode) {
      pendingSeekRatioRef.current = null;
      pendingAutoPlayRef.current = false;
      setPlaying(false);
      setLoading(false);
      setCurrentTime(0);
      setDuration(0);
    }

    setAudioNotice(null);
    if (el) {
      el.pause();
      el.currentTime = 0;

      if (isSameEpisode && pendingAutoPlayRef.current) {
        pendingAutoPlayRef.current = false;
        loadedUrlRef.current = effectiveAudioUrl;
        el.src = effectiveAudioUrl;
        el.load();
        pauseOtherAudioElements(el);
        setLoading(true);
        const seq = ++playSeqRef.current;
        void el
          .play()
          .then(() => {
            if (seq === playSeqRef.current) {
              setPlaying(true);
              setLoading(false);
              onAudioActivateRef.current?.(
                episodeToTrack(
                  { ...episodeRef.current, audioUrl: effectiveAudioUrl },
                  activeVoiceIdRef.current,
                ),
                true,
                el.currentTime,
              );
            }
          })
          .catch((err) => {
            if (isAbortError(err) || seq !== playSeqRef.current) return;
            setPlaying(false);
            setLoading(false);
            setAudioNotice("Chưa phát được giọng này lúc này.");
          });
      } else {
        loadedUrlRef.current = "";
        el.removeAttribute("src");
      }
    }
  }, [episode.id, effectiveAudioUrl]);

  const handleSelectVoice = (nextVoiceId: NarratorVoiceId) => {
    const el = audioRef.current;
    if (nextVoiceId === activeVoiceId) {
      if (el?.paused) {
        void togglePlay();
      }
      return;
    }

    if (el && Number.isFinite(el.duration) && el.duration > 1 && el.currentTime > 0.5) {
      pendingSeekRatioRef.current = Math.min(0.95, el.currentTime / el.duration);
    } else {
      pendingSeekRatioRef.current = null;
    }
    pendingAutoPlayRef.current = true;

    if (onChangeVoice) {
      onChangeVoice(nextVoiceId);
    } else {
      setInternalVoiceId(nextVoiceId);
    }
  };

  const togglePlay = async (forceReload = false) => {
    const el = audioRef.current;
    if (!el) return;
    setAudioNotice(null);
    if (!forceReload && !el.paused) {
      el.pause();
      setPlaying(false);
      setLoading(false);
      onAudioActivate?.(
        episodeToTrack({ ...episode, audioUrl: effectiveAudioUrl }, activeVoiceId),
        false,
        el.currentTime,
      );
      return;
    }
    pauseOtherAudioElements(el);
    if (forceReload || loadedUrlRef.current !== effectiveAudioUrl) {
      loadedUrlRef.current = effectiveAudioUrl;
      el.src = effectiveAudioUrl;
      el.load();
    }
    setLoading(true);
    const seq = ++playSeqRef.current;
    try {
      await el.play();
      if (seq === playSeqRef.current) {
        setPlaying(true);
        setLoading(false);
        onAudioActivate?.(
          episodeToTrack({ ...episode, audioUrl: effectiveAudioUrl }, activeVoiceId),
          true,
          el.currentTime,
        );
      }
    } catch (err) {
      if (isAbortError(err) || seq !== playSeqRef.current) return;
      setPlaying(false);
      setLoading(false);
      setAudioNotice("Không thể kết nối âm thanh lúc này.");
    }
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const nextTime = Number(event.target.value);
    setCurrentTime(nextTime);
    if (el && Number.isFinite(nextTime)) {
      el.currentTime = nextTime;
    }
  };

  const progressMax = duration > 0 ? duration : 100;
  const isCompanionPreview = accessMode === "companion_preview";
  const headerStatusText = isCompanionPreview
    ? `Giới thiệu vùng đất · ${episode.numberLabel} (mở khóa để nghe trọn bài)`
    : isRegionalCompanion
      ? `Radio đêm khuya · ${episode.numberLabel}`
      : `Nghe kể · ${episode.numberLabel}`;

  return (
    <div
      className={`nk-inline-audio${playing ? " is-playing" : ""}${loading ? " is-loading" : ""}`}
      aria-busy={loading}
    >
      <audio
        ref={audioRef}
        preload="none"
        onLoadStart={() => setLoading(true)}
        onWaiting={() => setLoading(true)}
        onCanPlay={(e) => {
          setLoading(false);
          const nextDur = e.currentTarget.duration || 0;
          if (pendingSeekRatioRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekRatioRef.current * nextDur);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekRatioRef.current = null;
          }
        }}
        onLoadedMetadata={(e) => {
          const nextDur = e.currentTarget.duration || 0;
          setDuration(nextDur);
          if (pendingSeekRatioRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekRatioRef.current * nextDur);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekRatioRef.current = null;
          }
        }}
        onTimeUpdate={(e) => {
          const nextTime = e.currentTarget.currentTime;
          setCurrentTime(nextTime);
          if (!e.currentTarget.paused) {
            onProgressTime?.(nextTime);
          }
        }}
        onPause={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onPlay={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onEnded={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onError={() => {
          setPlaying(false);
          setLoading(false);
          setAudioNotice("Không tải được bản thu lúc này.");
        }}
      >
        <track kind="captions" />
      </audio>

      <div className="nk-inline-audio-one-row">
        <button
          type="button"
          className={`nk-audio-play-circle is-sm${playing ? " is-playing" : ""}`}
          onClick={() => void togglePlay(false)}
          aria-label={playing ? `Tạm dừng ${episode.title}` : `Nghe kể ${episode.title}`}
        >
          <MorphPlayPauseIcon playing={playing} size={13} />
        </button>

        <input
          id={`nk-inline-seek-${episode.id}`}
          name="inline_audio_seek"
          type="range"
          className="nk-audio-range"
          min={0}
          max={progressMax}
          step={0.2}
          value={Math.min(currentTime, progressMax)}
          onChange={handleSeek}
          aria-label={`Tiến độ phát giọng ${activeVoiceOption.label}`}
        />

        <span className="nk-audio-time nk-tabular">
          {formatAudioSeconds(currentTime)} /{" "}
          {duration > 0 ? formatAudioSeconds(duration) : episode.durationHint}
        </span>

        {episode.voiceStoryKey && (
          <div className="nk-voice-popover-wrap">
            <button
              type="button"
              className="nk-voice-trigger"
              aria-label="Đổi giọng đọc"
              aria-expanded={voiceMenuOpen}
              aria-haspopup="menu"
              onClick={() => setVoiceMenuOpen((prev) => !prev)}
            >
              <span>{activeVoiceOption.shortLabel}</span>
              <span aria-hidden="true">▾</span>
            </button>

            {voiceMenuOpen && (
              <div className="nk-voice-popover" role="menu" aria-label="Chọn 5 giọng kể vùng miền">
                {STORY_NARRATOR_VOICES.map((voice) => {
                  const active = voice.id === activeVoiceId;
                  return (
                    <button
                      key={voice.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      className={`nk-voice-popover__item${active ? " is-active" : ""}`}
                      onClick={() => {
                        setVoiceMenuOpen(false);
                        handleSelectVoice(voice.id);
                      }}
                    >
                      <strong>{voice.shortLabel}</strong>
                      <span>{voice.narratorName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {audioNotice && (
        <div className="nk-audio-notice" role="alert">
          <span>{audioNotice}</span>
          <button
            type="button"
            className="nk-audio-retry-btn"
            onClick={() => void togglePlay(true)}
          >
            Phát lại
          </button>
        </div>
      )}
    </div>
  );
}

export interface ActiveTrackState {
  readonly kind: "horror" | "episode" | "voice" | "ab";
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly durationHint: string;
  readonly audioUrl: string;
  readonly voiceStoryKey?: VoiceStoryKey;
}

export function horrorToTrack(
  ep: HorrorStoryEpisode,
  voiceId?: NarratorVoiceId,
): ActiveTrackState {
  const chosenVoice = voiceId ?? ep.defaultVoiceId ?? "bac-nam";
  const voiceMeta = getNarratorVoiceOption(chosenVoice);
  return {
    kind: "horror",
    id: ep.id,
    title: ep.title,
    subtitle: `${voiceMeta.narratorName} (${voiceMeta.label}) · ${ep.numberLabel}`,
    durationHint: ep.durationHint,
    audioUrl: ep.voiceStoryKey ? resolveStoryVoiceUrl(ep.voiceStoryKey, chosenVoice) : ep.audioUrl,
    voiceStoryKey: ep.voiceStoryKey,
  };
}

export function episodeToTrack(ep: RadioEpisode, voiceId?: NarratorVoiceId): ActiveTrackState {
  if (ep.voiceStoryKey && voiceId) {
    const voiceMeta = getNarratorVoiceOption(voiceId);
    return {
      kind: "episode",
      id: ep.id,
      title: ep.title,
      subtitle: `${voiceMeta.narratorName} (${voiceMeta.label}) · ${ep.placeLabel}`,
      durationHint: ep.durationHint,
      audioUrl: resolveStoryVoiceUrl(ep.voiceStoryKey, voiceId),
      voiceStoryKey: ep.voiceStoryKey,
    };
  }
  return {
    kind: "episode",
    id: ep.id,
    title: ep.title,
    subtitle: ep.placeLabel,
    durationHint: ep.durationHint,
    audioUrl: ep.audioUrl,
    voiceStoryKey: ep.voiceStoryKey,
  };
}

function voiceToTrack(v: VoiceCastSample): ActiveTrackState {
  return {
    kind: "voice",
    id: v.id,
    title: `Giọng ${v.name}`,
    subtitle: `${v.regionTag} · ${v.toneNote}`,
    durationHint: v.durationHint,
    audioUrl: v.audioUrl,
  };
}

/** Hợp nhất 11 giọng kể 3 miền mới + Thục Đoan để đủ toàn bộ giọng thử nghiệm không trùng lặp */
const ALL_REGIONAL_VOICES: readonly VoiceCastSample[] = [
  ...WSP_REGIONAL_CAST_SAMPLES,
  ...VOICE_CAST_SAMPLES.filter((v) => v.id === "cast-thuc-doan"),
];

interface RadioStudioTrackListProps {
  tab: RadioStudioTab;
  track: ActiveTrackState;
  playing: boolean;
  selectedVoiceId: NarratorVoiceId;
  onPlayTrack: (nextTrack: ActiveTrackState) => void;
  onJumpToProvince?: (provinceCode: string) => void;
  onAfterJump?: () => void;
}

function RadioStudioTrackList({
  tab,
  track,
  playing,
  selectedVoiceId,
  onPlayTrack,
  onJumpToProvince,
  onAfterJump,
}: RadioStudioTrackListProps) {
  if (tab === "horror") {
    return (
      <div className="nk-horror-tab-body">
        <ol className="nk-radio-ep-list" aria-label="5 truyện kinh dị 5 miền">
          {WSP_HORROR_EPISODES.map((ep) => {
            const isCurrent = track.kind === "horror" && track.id === ep.id;
            const isPlayingThis = isCurrent && playing;
            return (
              <li key={ep.id} className={`nk-radio-row${isCurrent ? " is-active" : ""}`}>
                <button
                  type="button"
                  className="nk-radio-row-trigger"
                  onClick={() => onPlayTrack(horrorToTrack(ep, selectedVoiceId))}
                  aria-label={`${isPlayingThis ? "Tạm dừng" : "Nghe"} ${ep.title} (${ep.narratorName})`}
                >
                  <span className="nk-radio-row-play">
                    {isPlayingThis ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
                  </span>
                  <span className="nk-radio-row-copy">
                    <span className="nk-radio-row-meta">
                      <span>{ep.numberLabel}</span>
                      <span className="nk-tabular">{ep.durationHint}</span>
                    </span>
                    <strong className="nk-radio-row-title">{ep.title}</strong>
                    <span className="nk-radio-row-place">
                      5 giọng vùng miền · {ep.placeLabel}
                    </span>
                  </span>
                </button>
                {ep.provinceCode && onJumpToProvince && (
                  <button
                    type="button"
                    className="nk-radio-jump-btn"
                    onClick={() => {
                      onJumpToProvince(ep.provinceCode as string);
                      onAfterJump?.();
                    }}
                  >
                    Đến nơi
                  </button>
                )}
              </li>
            );
          })}
        </ol>

        <div className="nk-ab-section">
          <p className="nk-radio-section-label">So sánh trực tiếp giọng kể mới &amp; cũ</p>
          <ul className="nk-ab-compare-list" aria-label="So sánh giọng kể mới và cũ">
            {WSP_AB_COMPARISONS.map((pair) => {
              const beforePlaying = track.kind === "ab" && track.id === pair.beforeId && playing;
              const afterPlaying = track.kind === "ab" && track.id === pair.afterId && playing;
              return (
                <li key={pair.id} className="nk-ab-compare-row">
                  <div className="nk-ab-compare-meta">
                    <strong>{pair.voiceName}</strong>
                    <span>{pair.regionLabel}</span>
                  </div>
                  <div className="nk-ab-pair-actions">
                    <button
                      type="button"
                      className={`nk-ab-pair-btn${track.id === pair.beforeId ? " is-active" : ""}`}
                      onClick={() =>
                        onPlayTrack({
                          kind: "ab",
                          id: pair.beforeId,
                          title: `${pair.voiceName} — Bản cũ`,
                          subtitle: `So sánh giọng nền · ${pair.regionLabel}`,
                          durationHint: pair.beforeDuration,
                          audioUrl: pair.beforeUrl,
                        })
                      }
                      aria-label={`${beforePlaying ? "Tạm dừng" : "Nghe"} bản cũ giọng ${pair.voiceName}`}
                    >
                      {beforePlaying ? <PauseIcon size={11} /> : <PlayIcon size={11} />}
                      Bản cũ
                    </button>
                    <button
                      type="button"
                      className={`nk-ab-pair-btn is-accent${track.id === pair.afterId ? " is-active" : ""}`}
                      onClick={() =>
                        onPlayTrack({
                          kind: "ab",
                          id: pair.afterId,
                          title: `${pair.voiceName} — Bản mới kinh dị`,
                          subtitle: `Kể chuyện rùng rợn · ${pair.regionLabel}`,
                          durationHint: pair.afterDuration,
                          audioUrl: pair.afterUrl,
                        })
                      }
                      aria-label={`${afterPlaying ? "Tạm dừng" : "Nghe"} bản mới kinh dị giọng ${pair.voiceName}`}
                    >
                      {afterPlaying ? <PauseIcon size={11} /> : <PlayIcon size={11} />}
                      Bản mới
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  if (tab === "episodes") {
    return (
      <ol className="nk-radio-ep-list">
        {RADIO_MA_EPISODES.map((ep) => {
          const isCurrent = track.kind === "episode" && track.id === ep.id;
          const isPlayingThis = isCurrent && playing;
          return (
            <li key={ep.id} className={`nk-radio-row${isCurrent ? " is-active" : ""}`}>
              <button
                type="button"
                className="nk-radio-row-trigger"
                onClick={() => onPlayTrack(episodeToTrack(ep, ep.voiceStoryKey ? selectedVoiceId : undefined))}
                aria-label={`${isPlayingThis ? "Tạm dừng" : "Nghe"} ${ep.numberLabel}: ${ep.title}`}
              >
                <span className="nk-radio-row-play">
                  {isPlayingThis ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
                </span>
                <span className="nk-radio-row-copy">
                  <span className="nk-radio-row-meta">
                    <span>{ep.numberLabel}</span>
                    <span className="nk-tabular">{ep.durationHint}</span>
                  </span>
                  <strong className="nk-radio-row-title">{ep.title}</strong>
                  <span className="nk-radio-row-place">{ep.placeLabel}</span>
                </span>
              </button>
              {ep.provinceCode && onJumpToProvince && (
                <button
                  type="button"
                  className="nk-radio-jump-btn"
                  onClick={() => {
                    onJumpToProvince(ep.provinceCode as string);
                    onAfterJump?.();
                  }}
                >
                  Đến nơi
                </button>
              )}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ul className="nk-voice-cast-list" aria-label="Danh sách 12 giọng kể 3 miền Việt Nam">
      {ALL_REGIONAL_VOICES.map((voice) => {
        const isCurrent = track.kind === "voice" && track.id === voice.id;
        const isPlayingThis = isCurrent && playing;
        return (
          <li key={voice.id} className={`nk-voice-row${isCurrent ? " is-active" : ""}`}>
            <button
              type="button"
              className="nk-voice-row-trigger"
              onClick={() => onPlayTrack(voiceToTrack(voice))}
              aria-label={`${isPlayingThis ? "Tạm dừng" : "Nghe thử"} giọng ${voice.name} (${voice.regionTag})`}
            >
              <span className="nk-radio-row-play">
                {isPlayingThis ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
              </span>
              <span className="nk-voice-row-copy">
                <span className="nk-voice-row-head">
                  <strong>{voice.name}</strong>
                  <span className="nk-voice-region-tag">{voice.regionTag}</span>
                </span>
                <span className="nk-voice-tone">{voice.toneNote}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface RadioPlaylistPanelProps {
  initialTab?: RadioStudioTab;
  initialEpisodeId?: string | null;
  selectedVoiceId?: NarratorVoiceId;
  externalTrack?: ActiveTrackState | null;
  initialAutoPlay?: boolean;
  initialSeekSec?: number;
  onChangeVoice?: (voiceId: NarratorVoiceId) => void;
  onJumpToProvince?: (provinceCode: string) => void;
  onTrackChange?: (track: ActiveTrackState, playing: boolean, currentTimeSec?: number) => void;
  onProgressTime?: (currentTimeSec: number) => void;
  onTabChange?: (tab: RadioStudioTab) => void;
  onClose?: () => void;
}

/**
 * Bảng Radio Đêm Khuya & Đổi Giọng Kể ngay trong trình phát (dùng cho test & nhúng trực tiếp).
 */
export function RadioPlaylistPanel({
  initialTab = "episodes",
  initialEpisodeId = null,
  selectedVoiceId,
  externalTrack = null,
  initialAutoPlay = false,
  initialSeekSec = 0,
  onChangeVoice,
  onJumpToProvince,
  onTrackChange,
  onProgressTime,
  onTabChange,
  onClose,
}: RadioPlaylistPanelProps) {
  const [tab, setTab] = useState<RadioStudioTab>(initialTab);
  const [internalVoiceId, setInternalVoiceId] = useState<NarratorVoiceId>("bac-nam");
  const activeVoiceId = selectedVoiceId ?? internalVoiceId;

  const initialEp =
    RADIO_MA_EPISODES.find((ep) => ep.id === initialEpisodeId) ??
    (initialTab === "horror" ? undefined : RADIO_MA_EPISODES[1] ?? RADIO_MA_EPISODES[0]);
  const [track, setTrack] = useState<ActiveTrackState>(
    () =>
      externalTrack ??
      (initialEp
        ? episodeToTrack(initialEp, initialEp.voiceStoryKey ? activeVoiceId : undefined)
        : horrorToTrack(WSP_HORROR_EPISODES[0], activeVoiceId)),
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedUrlRef = useRef<string>("");
  const playSeqRef = useRef<number>(0);
  const pendingSeekRatioRef = useRef<number | null>(null);
  const pendingSeekSecRef = useRef<number | null>(initialSeekSec > 0.2 ? initialSeekSec : null);
  const handoffAppliedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialSeekSec > 0.2 ? initialSeekSec : 0);
  const [duration, setDuration] = useState(0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Nối phát tiếp mượt mà tại đúng vị trí khi chuyển từ MiniDock → Radio modal
  useEffect(() => {
    if (handoffAppliedRef.current) return;
    handoffAppliedRef.current = true;
    const el = audioRef.current;
    if (!el || !externalTrack) return;
    if (initialAutoPlay || initialSeekSec > 0.2) {
      loadedUrlRef.current = externalTrack.audioUrl;
      el.src = externalTrack.audioUrl;
      pendingSeekSecRef.current = initialSeekSec > 0.2 ? initialSeekSec : null;
      if (initialSeekSec > 0.2) {
        setCurrentTime(initialSeekSec);
      }
      if (initialAutoPlay) {
        pauseOtherAudioElements(el);
        const seq = ++playSeqRef.current;
        void el
          .play()
          .then(() => {
            if (seq === playSeqRef.current) {
              setPlaying(true);
              setLoading(false);
            }
          })
          .catch(() => {
            // Bỏ qua nếu trình duyệt chặn autoplay ngoài gesture
          });
      }
    }
  }, [initialAutoPlay, initialSeekSec, externalTrack]);

  // Đồng bộ nhãn giọng đọc & đường dẫn âm thanh khi đổi giọng từ trang đọc truyện bên ngoài
  useEffect(() => {
    if (playing) return;
    setTrack((prev) => {
      if (!prev.voiceStoryKey) return prev;
      const voiceMeta = getNarratorVoiceOption(activeVoiceId);
      const nextUrl = resolveStoryVoiceUrl(prev.voiceStoryKey, selectedVoiceId ?? activeVoiceId);
      if (prev.audioUrl === nextUrl) return prev;
      return {
        ...prev,
        subtitle: `${voiceMeta.narratorName} (${voiceMeta.label}) · Đổi giọng trực tiếp`,
        audioUrl: nextUrl,
      };
    });
  }, [activeVoiceId, selectedVoiceId, playing]);

  const playTrack = useCallback(
    async (nextTrack: ActiveTrackState, preserveProgress = false, forceReload = false) => {
      setAudioNotice(null);
      const el = audioRef.current;
      if (!el) return;

      const isSameLoaded = !forceReload && loadedUrlRef.current === nextTrack.audioUrl;
      if (nextTrack.id === track.id && isSameLoaded) {
        if (!el.paused) {
          el.pause();
          setPlaying(false);
          setLoading(false);
          onTrackChange?.(nextTrack, false, el.currentTime);
        } else {
          pauseOtherAudioElements(el);
          setLoading(true);
          const seq = ++playSeqRef.current;
          try {
            await el.play();
            if (seq === playSeqRef.current) {
              setPlaying(true);
              setLoading(false);
              onTrackChange?.(nextTrack, true, el.currentTime);
            }
          } catch (err) {
            if (isAbortError(err) || seq !== playSeqRef.current) return;
            setPlaying(false);
            setLoading(false);
            setAudioNotice("Không thể phát tệp âm thanh lúc này.");
          }
        }
        return;
      }

      if (
        preserveProgress &&
        Number.isFinite(el.duration) &&
        el.duration > 1 &&
        el.currentTime > 0.5
      ) {
        pendingSeekRatioRef.current = Math.min(0.95, el.currentTime / el.duration);
      } else {
        pendingSeekRatioRef.current = null;
      }

      const seq = ++playSeqRef.current;
      setTrack(nextTrack);
      setCurrentTime(0);
      setDuration(0);
      setLoading(true);
      pauseOtherAudioElements(el);
      loadedUrlRef.current = nextTrack.audioUrl;
      el.pause();
      el.src = nextTrack.audioUrl;
      el.currentTime = 0;
      el.load();

      try {
        await el.play();
        if (seq === playSeqRef.current) {
          setPlaying(true);
          setLoading(false);
          onTrackChange?.(nextTrack, true, 0);
        }
      } catch (err) {
        if (isAbortError(err) || seq !== playSeqRef.current) return;
        setPlaying(false);
        setLoading(false);
        setAudioNotice("Không thể phát tệp âm thanh lúc này.");
      }
    },
    [track.id, onTrackChange],
  );

  const handleVoiceSwitch = (nextVoiceId: NarratorVoiceId) => {
    if (onChangeVoice) {
      onChangeVoice(nextVoiceId);
    } else {
      setInternalVoiceId(nextVoiceId);
    }
    const storyKey = track.voiceStoryKey ?? "s01";
    const voiceMeta = getNarratorVoiceOption(nextVoiceId);
    const updatedTrack: ActiveTrackState = {
      ...track,
      voiceStoryKey: storyKey,
      subtitle: `${voiceMeta.narratorName} (${voiceMeta.label}) · Đổi giọng trực tiếp`,
      audioUrl: resolveStoryVoiceUrl(storyKey, nextVoiceId),
    };
    void playTrack(updatedTrack, true);
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const next = Number(event.target.value);
    setCurrentTime(next);
    if (el && Number.isFinite(next)) el.currentTime = next;
  };

  return (
    <div className="nk-radio-studio" aria-busy={loading}>
      <audio
        ref={audioRef}
        preload="none"
        onLoadStart={() => setLoading(true)}
        onWaiting={() => setLoading(true)}
        onCanPlay={(e) => {
          setLoading(false);
          const nextDur = e.currentTarget.duration || 0;
          if (pendingSeekSecRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekSecRef.current);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekSecRef.current = null;
          } else if (pendingSeekRatioRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekRatioRef.current * nextDur);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekRatioRef.current = null;
          }
        }}
        onLoadedMetadata={(e) => {
          const nextDur = e.currentTarget.duration || 0;
          setDuration(nextDur);
          if (pendingSeekSecRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekSecRef.current);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekSecRef.current = null;
          } else if (pendingSeekRatioRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekRatioRef.current * nextDur);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekRatioRef.current = null;
          }
        }}
        onTimeUpdate={(e) => {
          const nextTime = e.currentTarget.currentTime;
          setCurrentTime(nextTime);
          if (!e.currentTarget.paused) {
            onProgressTime?.(nextTime);
          }
        }}
        onPause={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onPlay={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onEnded={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onError={() => {
          setPlaying(false);
          setLoading(false);
          setAudioNotice("Không tải được bản thu lúc này.");
        }}
      >
        <track kind="captions" />
      </audio>

      <div className="nk-radio-studio-head">
        <div>
          <h2 className="nk-radio-studio-title">Đài Nghe Kể</h2>
          <p className="nk-radio-studio-sub">
            {loading
              ? "Đang mở bản thu…"
              : "Chọn tập truyện hoặc đổi giọng đọc ba miền ngay khi nghe"}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            className="nk-circle-icon-btn is-sm"
            onClick={onClose}
            aria-label="Thu gọn trình phát Radio"
          >
            <CloseIcon size={15} />
          </button>
        )}
      </div>

      <div className={`nk-radio-now-card${playing ? " is-playing" : ""}`}>
        <div className="nk-radio-now-bar">
          <button
            type="button"
            className={`nk-audio-play-circle is-lg${playing ? " is-playing" : ""}`}
            onClick={() => void playTrack(track)}
            aria-label={playing ? "Tạm dừng" : `Phát ${track.title}`}
          >
            <MorphPlayPauseIcon playing={playing} size={17} />
          </button>

          <div className="nk-radio-now-info">
            <div className="nk-radio-now-title-row">
              <strong className="nk-radio-now-title">{track.title}</strong>
              <AudioWaveformBars active={playing} />
            </div>
            <span className="nk-radio-now-sub">{track.subtitle}</span>
            <div className="nk-audio-scrubber-row">
              <input
                id="nk-radio-panel-seek"
                name="radio_panel_seek"
                type="range"
                className="nk-audio-range"
                min={0}
                max={duration > 0 ? duration : 100}
                step={0.2}
                value={Math.min(currentTime, duration > 0 ? duration : 100)}
                onChange={handleSeek}
                aria-label="Thanh tua âm thanh"
              />
              <span className="nk-audio-time nk-tabular">
                {formatAudioSeconds(currentTime)} /{" "}
                {duration > 0 ? formatAudioSeconds(duration) : track.durationHint}
              </span>
            </div>
          </div>
        </div>

        <InPlayerVoiceSwitcher
          selectedVoiceId={activeVoiceId}
          onSelectVoice={handleVoiceSwitch}
          compact
        />
      </div>

      {audioNotice && (
        <div className="nk-audio-notice" role="alert">
          <span>{audioNotice}</span>
          <button
            type="button"
            className="nk-audio-retry-btn"
            onClick={() => void playTrack(track, false, true)}
          >
            Phát lại
          </button>
        </div>
      )}

      <div className="nk-segmented-tabs nk-radio-tabs-3" role="tablist" aria-label="Chọn danh sách nghe">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "horror"}
          className={`nk-seg-tab${tab === "horror" ? " is-active" : ""}`}
          onClick={() => {
            setTab("horror");
            onTabChange?.("horror");
          }}
        >
          Kinh dị 5 miền
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "episodes"}
          className={`nk-seg-tab${tab === "episodes" ? " is-active" : ""}`}
          onClick={() => {
            setTab("episodes");
            onTabChange?.("episodes");
          }}
        >
          8 tập Radio
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "voices"}
          className={`nk-seg-tab${tab === "voices" ? " is-active" : ""}`}
          onClick={() => {
            setTab("voices");
            onTabChange?.("voices");
          }}
        >
          12 giọng Việt
        </button>
      </div>

      <div className="nk-radio-list-scroll">
        <RadioStudioTrackList
          tab={tab}
          track={track}
          playing={playing}
          selectedVoiceId={activeVoiceId}
          onPlayTrack={(nextTrack) => void playTrack(nextTrack)}
          onJumpToProvince={onJumpToProvince}
        />
      </div>
    </div>
  );
}

interface RadioMiniDockProps {
  open: boolean;
  activeTab: RadioStudioTab;
  selectedVoiceId: NarratorVoiceId;
  controlledTrack?: ActiveTrackState | null;
  initialAutoPlay?: boolean;
  initialSeekSec?: number;
  placement?: "desktop" | "mobile-map" | "mobile-view";
  dockCollapsed?: boolean;
  onChangeVoice: (voiceId: NarratorVoiceId) => void;
  onToggleOpen: () => void;
  onChangeTab: (tab: RadioStudioTab) => void;
  onClose: () => void;
  onDismiss?: () => void;
  onJumpToProvince?: (provinceCode: string) => void;
  onPlayingChange?: (playing: boolean) => void;
  onTrackChange?: (track: ActiveTrackState) => void;
  onProgressTime?: (currentTimeSec: number) => void;
}

/**
 * Thanh mini-player góc dưới trái (Desktop) + Sheet phòng thu Radio (Di động)
 * tích hợp sẵn bộ đổi 5 giọng kể ngay bên trong khung phát.
 */
export function RadioMiniDock({
  open,
  activeTab,
  selectedVoiceId,
  controlledTrack = null,
  initialAutoPlay = false,
  initialSeekSec = 0,
  placement = "desktop",
  dockCollapsed = false,
  onChangeVoice,
  onToggleOpen,
  onChangeTab,
  onClose,
  onDismiss,
  onJumpToProvince,
  onPlayingChange,
  onTrackChange,
  onProgressTime,
}: RadioMiniDockProps) {
  const [track, setTrack] = useState<ActiveTrackState>(
    () => controlledTrack ?? horrorToTrack(WSP_HORROR_EPISODES[0], selectedVoiceId),
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedUrlRef = useRef<string>("");
  const playSeqRef = useRef<number>(0);
  const pendingSeekRatioRef = useRef<number | null>(null);
  const pendingSeekSecRef = useRef<number | null>(initialSeekSec > 0.2 ? initialSeekSec : null);
  const handoffAppliedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialSeekSec > 0.2 ? initialSeekSec : 0);
  const [duration, setDuration] = useState(0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    if (!controlledTrack) return;
    setTrack((prev) =>
      prev.id === controlledTrack.id && prev.audioUrl === controlledTrack.audioUrl
        ? prev
        : controlledTrack,
    );
  }, [controlledTrack]);

  // Nếu được handoff khi đang phát từ Reader hoặc Radio modal, tự nối phát tiếp mượt mà
  useEffect(() => {
    if (handoffAppliedRef.current) return;
    handoffAppliedRef.current = true;
    const el = audioRef.current;
    if (!el || !initialAutoPlay || !controlledTrack) return;
    loadedUrlRef.current = controlledTrack.audioUrl;
    el.src = controlledTrack.audioUrl;
    pendingSeekSecRef.current = initialSeekSec > 0.2 ? initialSeekSec : null;
    if (initialSeekSec > 0.2) {
      setCurrentTime(initialSeekSec);
    }
    pauseOtherAudioElements(el);
    const seq = ++playSeqRef.current;
    void el
      .play()
      .then(() => {
        if (seq === playSeqRef.current) {
          setPlaying(true);
          setLoading(false);
        }
      })
      .catch(() => {
        // Bỏ qua nếu trình duyệt chặn autoplay ngoài gesture; người dùng vẫn thấy dock sẵn sàng
      });
  }, [initialAutoPlay, initialSeekSec, controlledTrack]);

  // Đồng bộ nhãn giọng đọc & đường dẫn khi người dùng đổi giọng từ trang đọc truyện
  useEffect(() => {
    if (playing) return;
    setTrack((prev) => {
      if (!prev.voiceStoryKey) return prev;
      const voiceMeta = getNarratorVoiceOption(selectedVoiceId);
      const nextUrl = resolveStoryVoiceUrl(prev.voiceStoryKey, selectedVoiceId);
      if (prev.audioUrl === nextUrl) return prev;
      return {
        ...prev,
        subtitle: `${voiceMeta.narratorName} (${voiceMeta.label}) · Đổi giọng trực tiếp`,
        audioUrl: nextUrl,
      };
    });
  }, [selectedVoiceId, playing]);

  const playOrToggleTrack = useCallback(
    async (nextTrack: ActiveTrackState, preserveProgress = false, forceReload = false) => {
      setAudioNotice(null);
      const el = audioRef.current;
      if (!el) return;

      const isSameLoaded = !forceReload && loadedUrlRef.current === nextTrack.audioUrl;
      if (nextTrack.id === track.id && isSameLoaded) {
        if (!el.paused) {
          el.pause();
          setPlaying(false);
          setLoading(false);
        } else {
          pauseOtherAudioElements(el);
          setLoading(true);
          const seq = ++playSeqRef.current;
          try {
            await el.play();
            if (seq === playSeqRef.current) {
              setPlaying(true);
              setLoading(false);
            }
          } catch (err) {
            if (isAbortError(err) || seq !== playSeqRef.current) return;
            setPlaying(false);
            setLoading(false);
            setAudioNotice("Không thể phát tệp âm thanh lúc này.");
          }
        }
        return;
      }

      if (
        preserveProgress &&
        Number.isFinite(el.duration) &&
        el.duration > 1 &&
        el.currentTime > 0.5
      ) {
        pendingSeekRatioRef.current = Math.min(0.95, el.currentTime / el.duration);
      } else {
        pendingSeekRatioRef.current = null;
      }

      const seq = ++playSeqRef.current;
      setTrack(nextTrack);
      onTrackChange?.(nextTrack);
      setCurrentTime(0);
      setDuration(0);
      setLoading(true);
      pauseOtherAudioElements(el);
      loadedUrlRef.current = nextTrack.audioUrl;
      el.pause();
      el.src = nextTrack.audioUrl;
      el.currentTime = 0;
      el.load();

      try {
        await el.play();
        if (seq === playSeqRef.current) {
          setPlaying(true);
          setLoading(false);
        }
      } catch (err) {
        if (isAbortError(err) || seq !== playSeqRef.current) return;
        setPlaying(false);
        setLoading(false);
        setAudioNotice("Không thể phát tệp âm thanh lúc này.");
      }
    },
    [track.id, onTrackChange],
  );

  const handleVoiceSwitch = (nextVoiceId: NarratorVoiceId) => {
    onChangeVoice(nextVoiceId);
    const storyKey = track.voiceStoryKey ?? "s01";
    const voiceMeta = getNarratorVoiceOption(nextVoiceId);
    const updatedTrack: ActiveTrackState = {
      ...track,
      voiceStoryKey: storyKey,
      subtitle: `${voiceMeta.narratorName} (${voiceMeta.label}) · Đổi giọng trực tiếp`,
      audioUrl: resolveStoryVoiceUrl(storyKey, nextVoiceId),
    };
    void playOrToggleTrack(updatedTrack, true);
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const next = Number(event.target.value);
    setCurrentTime(next);
    if (el && Number.isFinite(next)) el.currentTime = next;
  };

  const handleDismiss = () => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setPlaying(false);
    setLoading(false);
    onPlayingChange?.(false);
    onDismiss?.();
  };

  const activeVoiceOption = getNarratorVoiceOption(selectedVoiceId);

  return (
    <div
      className={`nk-radio-dock is-${placement}${dockCollapsed ? " is-dock-collapsed" : ""}`}
      aria-busy={loading}
    >
      <audio
        ref={audioRef}
        preload="none"
        onLoadStart={() => setLoading(true)}
        onWaiting={() => setLoading(true)}
        onCanPlay={(e) => {
          setLoading(false);
          const nextDur = e.currentTarget.duration || 0;
          if (pendingSeekSecRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekSecRef.current);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekSecRef.current = null;
          } else if (pendingSeekRatioRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekRatioRef.current * nextDur);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekRatioRef.current = null;
          }
        }}
        onLoadedMetadata={(e) => {
          const nextDur = e.currentTarget.duration || 0;
          setDuration(nextDur);
          if (pendingSeekSecRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekSecRef.current);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekSecRef.current = null;
          } else if (pendingSeekRatioRef.current !== null && nextDur > 1) {
            const targetSec = Math.min(nextDur - 0.5, pendingSeekRatioRef.current * nextDur);
            e.currentTarget.currentTime = Math.max(0, targetSec);
            setCurrentTime(Math.max(0, targetSec));
            pendingSeekRatioRef.current = null;
          }
        }}
        onTimeUpdate={(e) => {
          const nextTime = e.currentTarget.currentTime;
          setCurrentTime(nextTime);
          if (!e.currentTarget.paused) {
            onProgressTime?.(nextTime);
          }
        }}
        onPause={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onPlay={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onEnded={() => {
          setPlaying(false);
          setLoading(false);
        }}
        onError={() => {
          setPlaying(false);
          setLoading(false);
          setAudioNotice("Không tải được bản thu lúc này.");
        }}
      >
        <track kind="captions" />
      </audio>

      {/* Popover / Sheet Radio Đêm Khuya, Kinh Dị 5 Miền & Đổi Giọng Trực Tiếp */}
      {open && (
        <section
          className="nk-radio-popover"
          aria-label="Radio Đêm Khuya, Kinh Dị 5 Miền và Đổi Giọng Trực Tiếp"
        >
          <div className="nk-sheet-grabber" aria-hidden="true" />
          <div className="nk-radio-studio">
            <div className="nk-radio-studio-head">
              <div className="nk-radio-head-brand">
                <span className={`nk-radio-vinyl-crest${playing ? " is-spinning" : ""}`} aria-hidden="true">
                  <span className="nk-radio-vinyl-core" />
                </span>
                <div>
                  <h2 className="nk-radio-studio-title">Đài Nghe Kể</h2>
                  <p className="nk-radio-studio-sub">
                    {loading
                      ? "Đang mở bản thu…"
                      : "Đổi giọng kể ba miền mà không rời câu chuyện"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="nk-circle-icon-btn is-sm"
                onClick={onClose}
                aria-label="Đóng bảng Radio"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div className={`nk-radio-now-card${playing ? " is-playing" : ""}`}>
              <div className="nk-radio-now-bar">
                <button
                  type="button"
                  className={`nk-audio-play-circle is-lg${playing ? " is-playing" : ""}`}
                  onClick={() => void playOrToggleTrack(track)}
                  aria-label={playing ? "Tạm dừng" : `Phát ${track.title}`}
                >
                  <MorphPlayPauseIcon playing={playing} size={17} />
                </button>

                <div className="nk-radio-now-info">
                  <div className="nk-radio-now-title-row">
                    <strong className="nk-radio-now-title">{track.title}</strong>
                    <AudioWaveformBars active={playing} />
                  </div>
                  <span className="nk-radio-now-sub">{track.subtitle}</span>
                  <div className="nk-audio-scrubber-row">
                    <input
                      id="nk-radio-dock-seek"
                      name="radio_dock_seek"
                      type="range"
                      className="nk-audio-range"
                      min={0}
                      max={duration > 0 ? duration : 100}
                      step={0.2}
                      value={Math.min(currentTime, duration > 0 ? duration : 100)}
                      onChange={handleSeek}
                      aria-label="Thanh tua âm thanh"
                    />
                    <span className="nk-audio-time nk-tabular">
                      {formatAudioSeconds(currentTime)} /{" "}
                      {duration > 0 ? formatAudioSeconds(duration) : track.durationHint}
                    </span>
                  </div>
                </div>
              </div>

              <InPlayerVoiceSwitcher
                selectedVoiceId={selectedVoiceId}
                onSelectVoice={handleVoiceSwitch}
                compact
              />
            </div>

            {audioNotice && (
              <div className="nk-audio-notice" role="alert">
                <span>{audioNotice}</span>
                <button
                  type="button"
                  className="nk-audio-retry-btn"
                  onClick={() => void playOrToggleTrack(track, false, true)}
                >
                  Phát lại
                </button>
              </div>
            )}

            <div className="nk-segmented-tabs nk-radio-tabs-3" role="tablist" aria-label="Chế độ nghe">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "horror"}
                className={`nk-seg-tab${activeTab === "horror" ? " is-active" : ""}`}
                onClick={() => onChangeTab("horror")}
              >
                Kinh dị 5 miền
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "episodes"}
                className={`nk-seg-tab${activeTab === "episodes" ? " is-active" : ""}`}
                onClick={() => onChangeTab("episodes")}
              >
                8 tập Radio
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "voices"}
                className={`nk-seg-tab${activeTab === "voices" ? " is-active" : ""}`}
                onClick={() => onChangeTab("voices")}
              >
                12 giọng Việt
              </button>
            </div>

            <div className="nk-radio-list-scroll">
              <RadioStudioTrackList
                tab={activeTab}
                track={track}
                playing={playing}
                selectedVoiceId={selectedVoiceId}
                onPlayTrack={(nextTrack) => void playOrToggleTrack(nextTrack)}
                onJumpToProvince={onJumpToProvince}
                onAfterJump={onClose}
              />
            </div>
          </div>
        </section>
      )}

      {/* Nút mini-player đẳng cấp với sóng âm đèn dầu 5 thanh & badge 5 giọng */}
      <div className={`nk-radio-mini-pill${open ? " is-open" : ""}${playing ? " is-playing" : ""}`}>
        <button
          type="button"
          className="nk-radio-mini-play"
          onClick={() => void playOrToggleTrack(track)}
          aria-label={playing ? "Tạm dừng Đài Nghe Kể" : "Phát Đài Nghe Kể"}
        >
          <MorphPlayPauseIcon playing={playing} size={13} />
        </button>

        <button
          type="button"
          className="nk-radio-mini-open"
          onClick={() => {
            onProgressTime?.(audioRef.current?.currentTime ?? currentTime);
            onToggleOpen();
          }}
          aria-expanded={open}
        >
          <span className="nk-radio-mini-text">
            <strong>{track.title || "Đài Nghe Kể"}</strong>
            <span>
              {loading ? "Đang mở bản thu…" : `Giọng ${activeVoiceOption.label}`}
            </span>
          </span>
          <span className="nk-radio-mini-right">
            <AudioWaveformBars active={playing} />
            <span className="nk-radio-mini-chip">
              <HeadphonesIcon size={11} />
              <span>5 giọng</span>
            </span>
          </span>
        </button>

        {onDismiss && (
          <button
            type="button"
            className="nk-radio-mini-close"
            onClick={handleDismiss}
            aria-label="Đóng trình phát thu nhỏ"
          >
            <CloseIcon size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
