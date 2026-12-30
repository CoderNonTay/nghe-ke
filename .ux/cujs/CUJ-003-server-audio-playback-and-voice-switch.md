---
id: CUJ-003
schema: 1
title: Stream story audio from server API and switch across 5 regional voices
actor: "Evening commuter or bedtime listener using Nghe Ke to listen to folklore narration in their preferred Vietnamese regional accent"
goal: "Play server-streamed narration on mobile or web without local APK audio bloat and switch smoothly among 5 regional voices without losing playback position"
criticality: critical
entry_point: "Story reader screen (/story/[id] or ChronicleReaderStage) and ExplorerToolsSheet -> Radio Dem Khuya"
preconditions:
  - "Feature flag LT_AUDIO_ENABLED is true and the backend API server (such as LAN Demo API or configured API_URL) is reachable with audio catalog and stream endpoints"
  - "An unlocked story with audio metadata (or a Radio Dem Khuya episode from GET /api/v1/audio/catalog) is open"
  - "No other audio stream is currently playing before the journey starts"
steps:
  - n: 1
    action: "Locate the audio player control inside the unlocked story reader or open Radio Dem Khuya from ExplorerToolsSheet"
    expect: "The audio player displays the episode title, play/pause button (at least 44x44pt), time scrubber with tabular elapsed/duration timestamps, and 5 regional voice pills (Bac Nam, Bac Nu, Trung, Nam Tram, Mien Tay)"
  - n: 2
    action: "Tap the Play button to start playback"
    expect: "The player fetches metadata and streams audio from /api/v1/audio/stream/:id, switching the button to Pause and advancing the elapsed timer and progress scrubber"
  - n: 3
    action: "After playback advances past 2 seconds, tap a different regional voice pill such as 'Trung' or 'Mien Tay'"
    expect: "The previous stream pauses cleanly with zero overlapping audio, the active voice label updates to the chosen narrator, and the new server stream resumes near the prior playback ratio"
  - n: 4
    action: "Navigate back to the Map or Feed tab while audio is playing, then tap Pause on the persistent mini audio bar"
    expect: "A compact mini audio bar remains visible above the tab bar showing the active track and voice, and tapping Pause halts playback immediately"
success_criteria:
  - "Playback functions via server HTTP streaming (supporting HTTP 206 byte ranges) while the mobile APK bundle contains zero embedded full-catalog .m4a files"
  - "If the server returns a stream error or the device goes offline mid-playback, the player shows an inline Vietnamese retry notice without crashing or blocking text reading"
---

# CUJ-003 — Stream story audio from server API and switch across 5 regional voices

## Narrative

Voice storytelling in five authentic Vietnamese regional accents transforms late-night and commuting sessions into an intimate cultural experience, while keeping the APK lightweight by streaming from the server API. If playback overlaps two voices, fails to preserve progress when switching accents, crashes when offline, or bloats the APK with bundled audio assets, both mobile installability and listener retention fail.

## Out of scope

- Author voice-to-text submission or public creator podcast uploads scheduled for Phase 1.5.
- Pre-unlock full-body audio playback for LOCKED stories (full audio remains gated until unlock).
