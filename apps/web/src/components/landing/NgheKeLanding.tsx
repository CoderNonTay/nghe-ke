"use client";

import type { NarratorVoiceId } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { LandingBentoPrivacy } from "./LandingBentoPrivacy";
import { LandingFooterCta } from "./LandingFooterCta";
import { LandingHeader, type LandingTheme } from "./LandingHeader";
import { LandingHero3D } from "./LandingHero3D";
import { LandingStickyShowcase } from "./LandingStickyShowcase";
import {
  HERO_AUDIO_TRACK,
  LANDING_VOICE_TRACKS,
  type LandingVoiceTrack,
} from "./nghe-ke-landing-data";

export interface NgheKeLandingProps {
  readonly dossierSection: ReactNode;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const s = Math.floor(sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function NgheKeLanding({ dossierSection }: NgheKeLandingProps) {
  const [theme, setTheme] = useState<LandingTheme>("day");

  // Single shared audio element state coordinated across Hero + Card 2
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeChannel, setActiveChannel] = useState<"hero" | "deck" | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(HERO_AUDIO_TRACK.durationFallbackSec);
  const [heroNote, setHeroNote] = useState<string | null>(null);
  const [deckNote, setDeckNote] = useState<string | null>(null);

  const [deckVoiceId, setDeckVoiceId] = useState<NarratorVoiceId>(
    LANDING_VOICE_TRACKS[0]?.voiceId ?? "bac-nam",
  );

  // Fallback simulated timer when audio endpoint is unavailable in offline test/preview
  const simTimerRef = useRef<number | null>(null);

  const clearSimTimer = useCallback(() => {
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSimTimer();
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
      }
    };
  }, [clearSimTimer]);

  const startSimulatedPlayback = useCallback(
    (channel: "hero" | "deck", fallbackDurationSec: number) => {
      clearSimTimer();
      setActiveChannel(channel);
      setPlaying(true);
      setDuration(fallbackDurationSec);
      if (channel === "hero") {
        setHeroNote("Bản nghe thử đang chạy ở chế độ xem trước.");
        setDeckNote(null);
      } else {
        setDeckNote("Đang phát bản xem trước giọng vùng miền.");
        setHeroNote(null);
      }
      simTimerRef.current = window.setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 1;
          if (next >= fallbackDurationSec) {
            clearSimTimer();
            setPlaying(false);
            return 0;
          }
          return next;
        });
      }, 1000);
    },
    [clearSimTimer],
  );

  const playSource = useCallback(
    async (channel: "hero" | "deck", src: string, fallbackDurationSec: number) => {
      clearSimTimer();
      const audio = audioRef.current;
      if (!audio) {
        startSimulatedPlayback(channel, fallbackDurationSec);
        return;
      }

      setActiveChannel(channel);
      if (channel === "hero") {
        setHeroNote(null);
      } else {
        setDeckNote(null);
      }

      const resolvedSrc =
        typeof window !== "undefined" ? new URL(src, window.location.origin).href : src;
      if (audio.src !== resolvedSrc) {
        audio.src = src;
        setCurrentTime(0);
        setDuration(fallbackDurationSec);
      }

      try {
        await audio.play();
        setPlaying(true);
      } catch {
        startSimulatedPlayback(channel, fallbackDurationSec);
      }
    },
    [clearSimTimer, startSimulatedPlayback],
  );

  const pauseActive = useCallback(() => {
    clearSimTimer();
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setPlaying(false);
  }, [clearSimTimer]);

  const handleToggleHeroAudio = () => {
    if (activeChannel === "hero" && playing) {
      pauseActive();
      return;
    }
    void playSource("hero", HERO_AUDIO_TRACK.src, HERO_AUDIO_TRACK.durationFallbackSec);
  };

  const activeDeckTrack =
    LANDING_VOICE_TRACKS.find((v) => v.voiceId === deckVoiceId) ?? LANDING_VOICE_TRACKS[0];

  const handleSelectDeckVoice = (track: LandingVoiceTrack, autoPlay: boolean) => {
    setDeckVoiceId(track.voiceId);
    if (autoPlay) {
      void playSource("deck", track.src, 64);
    }
  };

  const handleToggleDeckPlay = () => {
    if (activeChannel === "deck" && playing) {
      pauseActive();
      return;
    }
    void playSource("deck", activeDeckTrack.src, 64);
  };

  const heroPlaying = activeChannel === "hero" && playing;
  const deckPlaying = activeChannel === "deck" && playing;

  const heroProgressPct =
    activeChannel === "hero" && duration > 0 ? Math.round((currentTime / duration) * 100) : 0;
  const deckProgressPct =
    activeChannel === "deck" && duration > 0 ? Math.round((currentTime / duration) * 100) : 0;

  const heroTimeLabel =
    activeChannel === "hero" ? `${formatSeconds(currentTime)} / 1:08` : "1:08";
  const deckTimeLabel =
    activeChannel === "deck" ? formatSeconds(currentTime) : "0:00";

  return (
    <div className="nk-land-root" data-theme={theme}>
      <div aria-hidden="true" className="nk-paper-grain" />

      {/* Phần tử audio dùng chung (ẩn) gọi trực tiếp /api/demo-audio/[id] */}
      {/* biome-ignore lint/a11y/useMediaCaption: Bản phát mẫu giới thiệu điều khiển qua UI trực tiếp */}
      <audio
        onEnded={() => {
          clearSimTimer();
          setPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => {
          if (activeChannel && playing) {
            startSimulatedPlayback(
              activeChannel,
              activeChannel === "hero" ? HERO_AUDIO_TRACK.durationFallbackSec : 64,
            );
          }
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        preload="none"
        ref={audioRef}
      />

      <LandingHeader
        onToggleTheme={() => setTheme((prev) => (prev === "day" ? "night" : "day"))}
        theme={theme}
      />

      <main className="nk-land-main" id="main-content">
        <LandingHero3D
          heroAudioNote={heroNote}
          heroAudioPlaying={heroPlaying}
          heroAudioProgressPct={heroProgressPct}
          heroAudioTimeLabel={heroTimeLabel}
          onToggleHeroAudio={handleToggleHeroAudio}
        />

        <LandingStickyShowcase
          activeDeckVoiceId={deckVoiceId}
          deckAudioNote={deckNote}
          deckPlaying={deckPlaying}
          deckProgressPct={deckProgressPct}
          deckTimeLabel={deckTimeLabel}
          onSelectDeckVoice={handleSelectDeckVoice}
          onToggleDeckPlay={handleToggleDeckPlay}
        />

        <LandingBentoPrivacy />

        <LandingFooterCta dossierSection={dossierSection} />
      </main>
    </div>
  );
}
