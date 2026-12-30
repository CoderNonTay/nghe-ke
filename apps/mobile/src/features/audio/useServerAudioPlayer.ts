import {
  getNarratorVoiceOption,
  type NarratorVoiceId,
  type NarratorVoiceOption,
  resolveStoryAudioMeta,
  resolveStoryVoiceAudioId,
  type StoryAudioMeta,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSharedApiClient } from "../../lib/api-client";
import { authStore } from "../../lib/auth-store";
import {
  type AudioTrackDescriptor,
  buildMobileAudioStreamUrl,
  useOptionalAudioPlayer,
} from "./AudioPlayerProvider";

export interface ServerAudioStoryInput {
  readonly id?: string | null;
  readonly slug: string;
  readonly title: string;
  readonly place_label?: string;
  readonly province_code?: string;
  readonly unlock_state?: "LOCKED" | "UNLOCKED" | "OWN" | string;
}

export interface ServerAudioPlayerState {
  readonly meta: StoryAudioMeta;
  readonly selectedVoiceId: NarratorVoiceId;
  readonly activeVoiceOption: NarratorVoiceOption;
  readonly streamUrl: string;
  readonly isActive: boolean;
  readonly isPlaying: boolean;
  readonly isLoading: boolean;
  readonly currentTime: number;
  readonly duration: number;
  readonly errorMessage: string | null;
  readonly togglePlay: () => void;
  readonly seekTo: (seconds: number) => void;
  readonly selectVoice: (voiceId: NarratorVoiceId) => void;
}

export function useServerAudioPlayer(story: ServerAudioStoryInput): ServerAudioPlayerState {
  const player = useOptionalAudioPlayer();
  const lookupKey = story.id ?? story.slug;

  const fallbackMeta = useMemo(
    () =>
      resolveStoryAudioMeta({
        storyId: story.id ?? null,
        slug: story.slug,
        title: story.title,
        place_label: story.place_label,
        province_code: story.province_code,
        unlock_state: story.unlock_state,
      }),
    [
      story.id,
      story.place_label,
      story.province_code,
      story.slug,
      story.title,
      story.unlock_state,
    ],
  );

  const [remoteEntry, setRemoteEntry] = useState<{
    readonly key: string;
    readonly meta: StoryAudioMeta;
  } | null>(null);

  const meta = useMemo(() => {
    if (remoteEntry?.key === lookupKey) {
      return {
        ...remoteEntry.meta,
        accessMode: fallbackMeta.accessMode,
      };
    }
    return fallbackMeta;
  }, [fallbackMeta, lookupKey, remoteEntry]);

  const [voiceOverride, setVoiceOverride] = useState<{
    readonly key: string;
    readonly voiceId: NarratorVoiceId;
  } | null>(null);

  const localVoiceId =
    voiceOverride?.key === lookupKey ? voiceOverride.voiceId : meta.defaultVoiceId;

  useEffect(() => {
    let active = true;
    if (!lookupKey) return undefined;

    if (authStore.getSessionMode() === "sandbox") {
      return undefined;
    }

    const isAuthed = authStore.getState().status === "authenticated";
    void getSharedApiClient()
      .request<StoryAudioMeta>(`/stories/${encodeURIComponent(lookupKey)}/audio-meta`, {
        method: "GET",
        auth: isAuthed,
      })
      .then((res) => {
        if (!active || !res?.episode) return;
        setRemoteEntry({ key: lookupKey, meta: res });
      })
      .catch(() => {
        // Giữ fallback metadata từ @nghe-ke/shared khi ngoại tuyến hoặc chưa nối API
      });

    return () => {
      active = false;
    };
  }, [lookupKey]);

  const trackId = story.id ?? `story:${story.slug}`;
  const isActive = player?.activeTrack?.id === trackId;

  const selectedVoiceId = isActive && player ? player.selectedVoiceId : localVoiceId;
  const activeVoiceOption = getNarratorVoiceOption(selectedVoiceId);

  const activeAudioId = meta.episode.voiceStoryKey
    ? resolveStoryVoiceAudioId(meta.episode.voiceStoryKey, selectedVoiceId)
    : meta.episode.audioId;

  const streamUrl = buildMobileAudioStreamUrl(activeAudioId);

  const buildTrack = useCallback(
    (voiceId: NarratorVoiceId): AudioTrackDescriptor => {
      const audioId = meta.episode.voiceStoryKey
        ? resolveStoryVoiceAudioId(meta.episode.voiceStoryKey, voiceId)
        : meta.episode.audioId;
      const voiceOption = getNarratorVoiceOption(voiceId);
      return {
        id: trackId,
        audioId,
        title: story.title,
        subtitle: `${voiceOption.narratorName} · ${voiceOption.regionTag}`,
        placeLabel: story.place_label ?? meta.episode.placeLabel,
        durationHint: meta.episode.durationHint,
        voiceStoryKey: meta.episode.voiceStoryKey,
        defaultVoiceId: meta.defaultVoiceId,
        accessMode: meta.accessMode,
        storyId: story.id ?? null,
        provinceCode: story.province_code ?? meta.episode.provinceCode,
        streamUrl: buildMobileAudioStreamUrl(audioId),
      };
    },
    [meta, story.id, story.place_label, story.province_code, story.title, trackId],
  );

  const togglePlay = useCallback(() => {
    if (!player) return;
    if (isActive) {
      player.togglePlayPause();
      return;
    }
    player.playTrack(buildTrack(localVoiceId), localVoiceId);
  }, [buildTrack, isActive, localVoiceId, player]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (!player || !isActive) return;
      player.seekTo(seconds);
    },
    [isActive, player],
  );

  const selectVoice = useCallback(
    (voiceId: NarratorVoiceId) => {
      setVoiceOverride({ key: lookupKey, voiceId });
      if (!player) return;
      if (isActive) {
        player.switchVoice(voiceId);
        return;
      }
      player.playTrack(buildTrack(voiceId), voiceId);
    },
    [buildTrack, isActive, lookupKey, player],
  );

  return {
    meta,
    selectedVoiceId,
    activeVoiceOption,
    streamUrl,
    isActive,
    isPlaying: isActive && Boolean(player?.isPlaying),
    isLoading: isActive && Boolean(player?.isLoading),
    currentTime: isActive && player ? player.currentTime : 0,
    duration: isActive && player ? player.duration : 0,
    errorMessage: isActive && player ? player.errorMessage : null,
    togglePlay,
    seekTo,
    selectVoice,
  };
}
