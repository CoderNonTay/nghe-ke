import {
  type AudioAccessMode,
  getNarratorVoiceOption,
  type NarratorVoiceId,
  resolveAudioStreamPath,
  resolveStoryVoiceAudioId,
  type VoiceStoryKey,
} from "@nghe-ke/shared";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { getEffectiveApiBaseUrl } from "../../lib/runtime-api-config";
import {
  AudioWebViewHost,
  type AudioHostEvent,
  type AudioWebViewHostHandle,
} from "./AudioWebViewHost";
import { NightRadioSheet, type NightRadioTabKey } from "./NightRadioSheet";

export interface AudioTrackDescriptor {
  readonly id: string;
  readonly audioId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly placeLabel?: string;
  readonly durationHint?: string;
  readonly voiceStoryKey?: VoiceStoryKey;
  readonly defaultVoiceId?: NarratorVoiceId;
  readonly accessMode?: AudioAccessMode;
  readonly storyId?: string | null;
  readonly provinceCode?: string | null;
  readonly streamUrl?: string;
}

export interface AudioPlayerContextValue {
  readonly activeTrack: AudioTrackDescriptor | null;
  readonly selectedVoiceId: NarratorVoiceId;
  readonly isPlaying: boolean;
  readonly isLoading: boolean;
  readonly currentTime: number;
  readonly duration: number;
  readonly errorMessage: string | null;
  readonly isRadioSheetOpen: boolean;
  readonly openRadioSheet: (tab?: NightRadioTabKey) => void;
  readonly closeRadioSheet: () => void;
  readonly reloadCurrentTrack: () => void;
  readonly refreshApiBaseUrl: () => void;
  readonly playTrack: (track: AudioTrackDescriptor, voiceId?: NarratorVoiceId) => void;
  readonly togglePlayPause: () => void;
  readonly pause: () => void;
  readonly seekTo: (seconds: number) => void;
  readonly switchVoice: (voiceId: NarratorVoiceId) => void;
  readonly dismiss: () => void;
  readonly clearError: () => void;
}

export function resolveMobileAudioBaseUrl(): string {
  try {
    return getEffectiveApiBaseUrl().replace(/\/+$/, "");
  } catch {
    return "http://localhost:4000/api/v1";
  }
}

export function resolveMobileAudioOrigin(): string {
  try {
    const parsed = new URL(resolveMobileAudioBaseUrl());
    return `${parsed.origin}/`;
  } catch {
    return "http://localhost:4000/";
  }
}

export function buildMobileAudioStreamUrl(audioId: string): string {
  return `${resolveMobileAudioBaseUrl()}${resolveAudioStreamPath(audioId)}`;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export interface AudioPlayerProviderProps {
  readonly children: ReactNode;
}

export function AudioPlayerProvider({ children }: AudioPlayerProviderProps) {
  const hostRef = useRef<AudioWebViewHostHandle | null>(null);
  const trackSeqRef = useRef(0);
  const activeTrackKeyRef = useRef("");

  const [activeTrack, setActiveTrack] = useState<AudioTrackDescriptor | null>(null);
  const [selectedVoiceId, setSelectedVoiceId] = useState<NarratorVoiceId>("bac-nam");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRadioSheetOpen, setIsRadioSheetOpen] = useState(false);
  const [radioSheetTab, setRadioSheetTab] = useState<NightRadioTabKey>("radio");
  const [apiOrigin, setApiOrigin] = useState(() => resolveMobileAudioOrigin());

  const openRadioSheet = useCallback((tab: NightRadioTabKey = "radio") => {
    setRadioSheetTab(tab);
    setIsRadioSheetOpen(true);
  }, []);

  const closeRadioSheet = useCallback(() => {
    setIsRadioSheetOpen(false);
  }, []);

  const refreshApiBaseUrl = useCallback(() => {
    setApiOrigin(resolveMobileAudioOrigin());
  }, []);

  const handleHostEvent = useCallback((event: AudioHostEvent) => {
    if (event.trackKey !== activeTrackKeyRef.current) {
      return;
    }

    switch (event.type) {
      case "AUDIO_READY": {
        setIsLoading(false);
        setDuration(event.duration);
        break;
      }
      case "AUDIO_TIME": {
        setCurrentTime(event.currentTime);
        if (event.duration > 0) {
          setDuration(event.duration);
        }
        break;
      }
      case "AUDIO_STATE": {
        setIsPlaying(event.playing);
        if (event.playing) {
          setIsLoading(false);
          setErrorMessage(null);
        }
        break;
      }
      case "AUDIO_ENDED": {
        setIsPlaying(false);
        setIsLoading(false);
        setCurrentTime(0);
        break;
      }
      case "AUDIO_ERROR": {
        setIsPlaying(false);
        setIsLoading(false);
        setErrorMessage(event.message);
        break;
      }
    }
  }, []);

  const loadAndPlayTrack = useCallback(
    (
      track: AudioTrackDescriptor,
      voiceId: NarratorVoiceId,
      seekRatio: number | null,
    ) => {
      const nextAudioId = track.voiceStoryKey
        ? resolveStoryVoiceAudioId(track.voiceStoryKey, voiceId)
        : track.audioId;
      const nextStreamUrl = buildMobileAudioStreamUrl(nextAudioId);
      const voiceMeta = getNarratorVoiceOption(voiceId);

      const resolvedTrack: AudioTrackDescriptor = {
        ...track,
        audioId: nextAudioId,
        streamUrl: nextStreamUrl,
        subtitle: track.voiceStoryKey
          ? `${voiceMeta.narratorName} · ${voiceMeta.regionTag}`
          : track.subtitle,
      };

      const nextKey = `${resolvedTrack.id}:${nextAudioId}:${++trackSeqRef.current}`;
      activeTrackKeyRef.current = nextKey;

      setActiveTrack(resolvedTrack);
      setSelectedVoiceId(voiceId);
      setErrorMessage(null);
      setIsLoading(true);
      setIsPlaying(false);
      if (seekRatio === null) {
        setCurrentTime(0);
        setDuration(0);
      }

      hostRef.current?.dispatch({
        type: "LOAD_AND_PLAY",
        trackKey: nextKey,
        url: nextStreamUrl,
        seekRatio,
      });
    },
    [],
  );

  const playTrack = useCallback(
    (track: AudioTrackDescriptor, voiceId?: NarratorVoiceId) => {
      const resolvedVoice = voiceId ?? track.defaultVoiceId ?? selectedVoiceId;
      const isSameTrackAndAudio =
        activeTrack?.id === track.id &&
        ((track.voiceStoryKey && resolvedVoice === selectedVoiceId) ||
          (!track.voiceStoryKey && activeTrack.audioId === track.audioId));

      if (isSameTrackAndAudio && errorMessage === null) {
        if (isPlaying) {
          hostRef.current?.dispatch({ type: "PAUSE" });
          setIsPlaying(false);
        } else {
          setErrorMessage(null);
          hostRef.current?.dispatch({
            type: "PLAY",
            trackKey: activeTrackKeyRef.current,
          });
        }
        return;
      }

      loadAndPlayTrack(track, resolvedVoice, null);
    },
    [activeTrack, errorMessage, isPlaying, loadAndPlayTrack, selectedVoiceId],
  );

  const reloadCurrentTrack = useCallback(() => {
    if (!activeTrack) return;
    loadAndPlayTrack(activeTrack, selectedVoiceId, null);
  }, [activeTrack, loadAndPlayTrack, selectedVoiceId]);

  const togglePlayPause = useCallback(() => {
    if (!activeTrack) return;
    if (errorMessage !== null) {
      loadAndPlayTrack(activeTrack, selectedVoiceId, null);
      return;
    }
    if (isPlaying) {
      hostRef.current?.dispatch({ type: "PAUSE" });
      setIsPlaying(false);
    } else {
      setErrorMessage(null);
      hostRef.current?.dispatch({
        type: "PLAY",
        trackKey: activeTrackKeyRef.current,
      });
    }
  }, [activeTrack, errorMessage, isPlaying, loadAndPlayTrack, selectedVoiceId]);

  const pause = useCallback(() => {
    hostRef.current?.dispatch({ type: "PAUSE" });
    setIsPlaying(false);
  }, []);

  const seekTo = useCallback(
    (seconds: number) => {
      if (!activeTrack || !Number.isFinite(seconds)) return;
      const clamped =
        duration > 0 ? Math.max(0, Math.min(duration, seconds)) : Math.max(0, seconds);
      setCurrentTime(clamped);
      hostRef.current?.dispatch({ type: "SEEK", timeSec: clamped });
    },
    [activeTrack, duration],
  );

  const switchVoice = useCallback(
    (voiceId: NarratorVoiceId) => {
      setSelectedVoiceId(voiceId);
      if (!activeTrack) return;
      if (voiceId === selectedVoiceId) {
        if (!isPlaying) {
          hostRef.current?.dispatch({
            type: "PLAY",
            trackKey: activeTrackKeyRef.current,
          });
        }
        return;
      }

      const ratio =
        Number.isFinite(duration) && duration > 1 && currentTime > 0.5
          ? Math.min(0.95, currentTime / duration)
          : null;

      loadAndPlayTrack(activeTrack, voiceId, ratio);
    },
    [activeTrack, currentTime, duration, isPlaying, loadAndPlayTrack, selectedVoiceId],
  );

  const dismiss = useCallback(() => {
    activeTrackKeyRef.current = "";
    hostRef.current?.dispatch({ type: "STOP" });
    setActiveTrack(null);
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    setErrorMessage(null);
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      activeTrack,
      selectedVoiceId,
      isPlaying,
      isLoading,
      currentTime,
      duration,
      errorMessage,
      isRadioSheetOpen,
      openRadioSheet,
      closeRadioSheet,
      reloadCurrentTrack,
      refreshApiBaseUrl,
      playTrack,
      togglePlayPause,
      pause,
      seekTo,
      switchVoice,
      dismiss,
      clearError,
    }),
    [
      activeTrack,
      clearError,
      closeRadioSheet,
      currentTime,
      dismiss,
      duration,
      errorMessage,
      isLoading,
      isPlaying,
      isRadioSheetOpen,
      openRadioSheet,
      pause,
      playTrack,
      refreshApiBaseUrl,
      reloadCurrentTrack,
      seekTo,
      selectedVoiceId,
      switchVoice,
      togglePlayPause,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
      <AudioWebViewHost baseUrl={apiOrigin} onEvent={handleHostEvent} ref={hostRef} />
      <NightRadioSheet
        initialTab={radioSheetTab}
        onClose={closeRadioSheet}
        visible={isRadioSheetOpen}
      />
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (ctx === null) {
    throw new Error("useAudioPlayer must be used within an AudioPlayerProvider");
  }
  return ctx;
}

export function useOptionalAudioPlayer(): AudioPlayerContextValue | null {
  return useContext(AudioPlayerContext);
}
