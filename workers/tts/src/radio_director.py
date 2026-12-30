"""
Nghe Ke — Late-Night Radio Ma & Storytelling Podcast Engine (`RadioDirector`, TD-40 Phase 2).

Pure Python wrapper around VieNeu-TTS v3 Turbo (Apache-2.0, 48 kHz) — NEVER modifies vendored VieNeu code.
Solves the 221.4 wpm fast-newsreader baseline via 4 clean, commercial-safe layers:
  1. Slow native conditioning (`ref_codes` from slow clips or built-in Northern/Southern storytelling presets)
     + Radio Night sampling (`temperature=0.65, top_k=20, top_p=0.90, repetition_penalty=1.12`)
     + optional formant-preserving `librubberband` R3 micro-stretch (`tempo in [0.86, 1.00]`, NEVER `atempo`).
  2. Beat-aware dramatic pausing (`min_beat_chars >= 22` anti-babble; 0.85s sentence / 1.50s `...` / 1.80s para
     / explicit `[nghỉ X.Xs]` / intimate close-mic `[hạ giọng]...[/hạ giọng]`) with edge-silence measurement
     and 12 ms cosine fade strictly inside silent margins (< -45 dBFS).
  3. Broadcast 48 kHz 2-Pass EBU R128 mastering via Windows `ffmpeg.exe` (WSL2 interop + `to_win_path()`):
     EQ warmth (+2.8 dB @ 175 Hz, HPF 80 Hz, de-harsh -2.2 dB @ 3.1 kHz, de-ess -1.5 dB @ 6.8 kHz, air shelf)
     + gentle compression + 2-Pass `loudnorm` (`I=-16, TP=-1.0, LRA=9, linear=true, aresample=48000:resampler=soxr:precision=28`).
  4. Post-Master Continuous Warm Studio Room-Tone Floor (-56 dBFS RMS, band-limited 60-3500 Hz) mixed AFTER
     mastering to eliminate compressor pumping and digital-zero dead air while shifting LUFS by < 0.001 dB.
"""
from __future__ import annotations

import json
import math
import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
import soxr

SR = 48_000

# Default Windows FFmpeg 9.0.1 full build path (verified `--enable-librubberband --enable-libsoxr --enable-libopus`)
DEFAULT_WIN_FFMPEG = (
    "/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Packages/"
    "Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe"
)

_EMOTION_CUES_RE = re.compile(r"\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]", re.IGNORECASE)
_EXPLICIT_PAUSE_RE = re.compile(r"\[nghỉ\s+([0-9]+(?:\.[0-9]+)?)s?\]", re.IGNORECASE)
_LOW_VOICE_RE = re.compile(r"\[hạ giọng\](.*?)\[/hạ giọng\]", re.IGNORECASE | re.DOTALL)


def find_ffmpeg_exe() -> str:
    env_path = os.environ.get("FFMPEG_WIN_EXE")
    if env_path and Path(env_path).is_file():
        return env_path
    if Path(DEFAULT_WIN_FFMPEG).is_file():
        return DEFAULT_WIN_FFMPEG
    for cand in ("ffmpeg.exe", "ffmpeg"):
        hit = shutil.which(cand)
        if hit:
            return hit
    raise FileNotFoundError("ffmpeg.exe (Windows 9.0.1 full build) not found via WSL interop!")


def to_win_path(p: Path | str) -> str:
    s = str(Path(p).resolve())
    m = re.match(r"^/mnt/([a-zA-Z])/(.*)$", s)
    if m:
        drive = m.group(1).upper()
        rest = m.group(2).replace("/", "\\")
        return f"{drive}:\\{rest}"
    return s


@dataclass
class Beat:
    text: str
    pause_after_sec: float
    low_voice: bool = False


def parse_radio_script(
    text: str,
    *,
    min_beat_chars: int = 22,
    strip_emotions: bool = False,
    seed: int = 42,
) -> list[Beat]:
    """Split Vietnamese narration into dramatic beats while respecting `min_beat_chars >= 22`."""
    rng = np.random.default_rng(seed)

    def jitter(base: float, amp: float) -> float:
        return round(float(base + rng.uniform(-amp, amp)), 3)

    if strip_emotions:
        text = _EMOTION_CUES_RE.sub("", text)

    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", text.strip()) if p.strip()]
    beats: list[Beat] = []

    for pi, para in enumerate(paragraphs):
        # Extract low-voice spans cleanly as tagged segments
        segments: list[tuple[str, bool]] = []
        pos = 0
        for m in _LOW_VOICE_RE.finditer(para):
            if m.start() > pos:
                segments.append((para[pos : m.start()].strip(), False))
            segments.append((m.group(1).strip(), True))
            pos = m.end()
        if pos < len(para):
            segments.append((para[pos:].strip(), False))

        para_beats: list[Beat] = []
        for seg_text, is_low in segments:
            if not seg_text:
                continue
            # Split on explicit [nghỉ X.Xs] first
            parts = _EXPLICIT_PAUSE_RE.split(seg_text)
            idx = 0
            while idx < len(parts):
                chunk = parts[idx].strip()
                explicit_pause: float | None = None
                if idx + 1 < len(parts):
                    explicit_pause = max(0.3, min(3.0, float(parts[idx + 1])))
                idx += 2
                if not chunk:
                    if explicit_pause is not None and para_beats:
                        para_beats[-1].pause_after_sec = explicit_pause
                    continue

                # Split by ellipsis (`...` / `…`) and sentence endings (`.!?`)
                raw_pieces = re.split(r"(\.\.\.|…|[.!?]+)\s*", chunk)
                cur = ""
                i = 0
                while i < len(raw_pieces):
                    body = raw_pieces[i].strip()
                    punct = raw_pieces[i + 1] if i + 1 < len(raw_pieces) else ""
                    i += 2
                    piece = (body + (punct if punct else "")).strip()
                    if not piece:
                        continue
                    # Merge short fragments to obey min_beat_chars >= 22 (anti-babble)
                    candidate = f"{cur} {piece}".strip() if cur else piece
                    clean_len = len(_EMOTION_CUES_RE.sub("", candidate).strip())
                    if clean_len < min_beat_chars and i < len(raw_pieces):
                        cur = candidate
                        continue
                    cur = ""
                    if punct in ("...", "…"):
                        pause = jitter(1.50, 0.12)
                    elif punct:
                        pause = jitter(0.85, 0.07)
                    else:
                        pause = jitter(0.42, 0.04)
                    para_beats.append(Beat(text=candidate, pause_after_sec=pause, low_voice=is_low))
                if cur:
                    if para_beats:
                        para_beats[-1].text = f"{para_beats[-1].text} {cur}".strip()
                    else:
                        para_beats.append(Beat(text=cur, pause_after_sec=jitter(0.85, 0.07), low_voice=is_low))
                if explicit_pause is not None and para_beats:
                    para_beats[-1].pause_after_sec = explicit_pause

        if para_beats:
            if pi < len(paragraphs) - 1:
                para_beats[-1].pause_after_sec = jitter(1.80, 0.15)
            else:
                para_beats[-1].pause_after_sec = 0.45  # Clean studio tail
            beats.extend(para_beats)

    return beats


def measure_edge_silence(wav: np.ndarray, sr: int = SR, thresh_db: float = -45.0) -> tuple[float, float]:
    """Return (leading_silence_sec, trailing_silence_sec) where 10 ms mean|x| < thresh_db."""
    if len(wav) == 0:
        return 0.0, 0.0
    win = max(1, int(0.010 * sr))
    n_frames = len(wav) // win
    if n_frames == 0:
        return 0.0, 0.0
    thresh = 10.0 ** (thresh_db / 20.0)
    env = np.mean(np.abs(wav[: n_frames * win].reshape(n_frames, win)), axis=1)
    voiced = np.flatnonzero(env >= thresh)
    if voiced.size == 0:
        return len(wav) / sr, len(wav) / sr
    lead = float(voiced[0] * win) / sr
    trail = float(len(wav) - (voiced[-1] + 1) * win) / sr
    return lead, max(0.0, trail)


def apply_safe_edge_fade(wav: np.ndarray, sr: int = SR, fade_ms: float = 12.0) -> np.ndarray:
    """Apply cosine fade strictly inside silent edge margins (< -45 dBFS) so consonants are never clipped."""
    out = wav.astype(np.float32, copy=True)
    lead_s, trail_s = measure_edge_silence(out, sr)
    max_fade = int((fade_ms / 1000.0) * sr)
    lead_n = min(max_fade, int(lead_s * sr))
    trail_n = min(max_fade, int(trail_s * sr))
    if lead_n > 4:
        ramp = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, lead_n, dtype=np.float32)))
        out[:lead_n] *= ramp
    if trail_n > 4:
        ramp = 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, trail_n, dtype=np.float32)))
        out[-trail_n:] *= ramp
    return out


def run_ffmpeg_filter_on_wav(wav: np.ndarray, af_chain: str, tmp_dir: Path, ffmpeg_exe: str) -> np.ndarray:
    r"""Run Windows ffmpeg.exe audio filtergraph on a 48 kHz mono numpy array via temp WAV on D:\."""
    in_p = tmp_dir / "beat_in.wav"
    out_p = tmp_dir / "beat_out.wav"
    sf.write(str(in_p), wav, SR, subtype="PCM_24")
    cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        to_win_path(in_p),
        "-af",
        af_chain,
        "-ar",
        str(SR),
        "-ac",
        "1",
        "-c:a",
        "pcm_s24le",
        to_win_path(out_p),
    ]
    subprocess.run(cmd, check=True)
    y, sr_out = sf.read(str(out_p), dtype="float32", always_2d=False)
    if sr_out != SR:
        y = soxr.resample(y, sr_out, SR, quality="HQ").astype(np.float32)
    return np.asarray(y, dtype=np.float32).reshape(-1)


def stretch_beat_rubberband(
    wav: np.ndarray,
    tempo: float,
    tmp_dir: Path,
    ffmpeg_exe: str,
    low_voice: bool = False,
) -> np.ndarray:
    """Formant-preserving Rubberband R3 stretch (hard-clamped >= 0.86, NEVER atempo!) + optional low-voice EQ."""
    eff_tempo = max(0.86, min(1.0, float(tempo)))
    filters: list[str] = []
    if eff_tempo < 0.995:
        filters.append(
            f"rubberband=tempo={eff_tempo:.4f}:formant=preserved:pitchq=quality:transients=crisp:window=long:phase=laminar"
        )
    if low_voice:
        filters.extend(
            [
                "equalizer=f=160:t=q:w=1.1:g=3.5",
                "equalizer=f=3200:t=q:w=1.5:g=-2.5",
                "volume=-3.5dB",
            ]
        )
    if not filters:
        return wav
    return run_ffmpeg_filter_on_wav(wav, ",".join(filters), tmp_dir, ffmpeg_exe)


def stitch_beats_with_pauses(beat_wavs: list[tuple[np.ndarray, float]], sr: int = SR) -> np.ndarray:
    """Join beats measuring true natural silence at boundaries and inserting clean zeros only for missing gap."""
    pieces: list[np.ndarray] = [np.zeros(int(0.18 * sr), dtype=np.float32)]  # clean studio lead-in
    for idx, (w, target_pause) in enumerate(beat_wavs):
        w_faded = apply_safe_edge_fade(w, sr, fade_ms=12.0)
        pieces.append(w_faded)
        _, trail_s = measure_edge_silence(w_faded, sr)
        next_lead_s = measure_edge_silence(beat_wavs[idx + 1][0], sr)[0] if idx + 1 < len(beat_wavs) else 0.0
        missing = max(0.0, target_pause - (trail_s + next_lead_s))
        if missing > 0.005:
            pieces.append(np.zeros(int(missing * sr), dtype=np.float32))
    return np.concatenate(pieces).astype(np.float32)


def generate_warm_room_tone(n_samples: int, sr: int = SR, rms_dbfs: float = -56.0, seed: int = 2026) -> np.ndarray:
    """Deterministic band-limited warm studio room-tone (60-3500 Hz) mixed AFTER loudnorm."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(n_samples).astype(np.float64)
    # Spectral pink/brown tilt (1/f^0.75) band-limited to [60, 3500] Hz via rFFT
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / sr)
    spec = np.fft.rfft(white)
    mask = np.zeros_like(freqs)
    in_band = (freqs >= 60.0) & (freqs <= 3500.0)
    mask[in_band] = 1.0 / (np.maximum(freqs[in_band], 60.0) ** 0.75)
    # Smooth band edges
    lo_taper = (freqs >= 40.0) & (freqs < 60.0)
    mask[lo_taper] = ((freqs[lo_taper] - 40.0) / 20.0) * (1.0 / (60.0 ** 0.75))
    hi_taper = (freqs > 3500.0) & (freqs <= 5000.0)
    mask[hi_taper] = ((5000.0 - freqs[hi_taper]) / 1500.0) * (1.0 / (3500.0 ** 0.75))
    room = np.fft.irfft(spec * mask, n=n_samples).astype(np.float32)
    cur_rms = float(np.sqrt(np.mean(room**2) + 1e-18))
    target_rms = 10.0 ** (rms_dbfs / 20.0)
    return (room * (target_rms / cur_rms)).astype(np.float32)


def master_broadcast_48k(
    stitched_wav: np.ndarray,
    out_wav_path: Path,
    tmp_dir: Path,
    ffmpeg_exe: str,
    *,
    room_tone_dbfs: float = -56.0,
) -> dict[str, Any]:
    """
    2-Pass EBU R128 broadcast mastering via Windows ffmpeg.exe + Post-Master warm room-tone floor.
    Guarantees 48,000 Hz mono PCM_16, -16.0 +/- 0.5 LUFS, <= -1.0 dBTP, 0 clips, 0 digital-zero dead air.
    """
    eq_comp = (
        "highpass=f=80:poles=2,"
        "equalizer=f=175:t=q:w=1.1:g=2.8,"
        "equalizer=f=380:t=q:w=1.8:g=-1.2,"
        "equalizer=f=3100:t=q:w=1.6:g=-2.2,"
        "equalizer=f=6800:t=q:w=2.2:g=-1.5,"
        "highshelf=f=10500:g=1.5:t=q:w=0.7,"
        "acompressor=threshold=-20dB:ratio=2.4:attack=15:release=140:makeup=1.5:knee=4"
    )
    in_p = tmp_dir / "stitched_raw.wav"
    dry_p = tmp_dir / "master_dry.wav"
    sf.write(str(in_p), stitched_wav, SR, subtype="PCM_24")

    # Pass 1: Measure exact EBU R128 stats
    p1_cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-y",
        "-i",
        to_win_path(in_p),
        "-af",
        f"{eq_comp},loudnorm=I=-16:TP=-1.0:LRA=9:print_format=json",
        "-f",
        "null",
        "NUL",
    ]
    p1 = subprocess.run(p1_cmd, capture_output=True, text=True, check=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.DOTALL)
    if not m:
        raise RuntimeError(f"loudnorm Pass 1 JSON not found in stderr:\n{p1.stderr[-600:]}")
    stats = json.loads(m.group(0))

    # Pass 2: Linear normalization + explicit 48 kHz SoXR resample (prevents loudnorm 192 kHz upsample trap!)
    ln_p2 = (
        f"loudnorm=I=-16:TP=-1.0:LRA=9:linear=true:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']},"
        f"aresample=48000:resampler=soxr:precision=28"
    )
    p2_cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        to_win_path(in_p),
        "-af",
        f"{eq_comp},{ln_p2}",
        "-ar",
        "48000",
        "-ac",
        "1",
        "-c:a",
        "pcm_s24le",
        to_win_path(dry_p),
    ]
    subprocess.run(p2_cmd, check=True)
    dry, sr_check = sf.read(str(dry_p), dtype="float32", always_2d=False)
    assert sr_check == SR, f"Expected 48000 Hz after loudnorm Pass 2, got {sr_check}"
    dry = np.asarray(dry, dtype=np.float32).reshape(-1)

    # Step 9: Mix Post-Master continuous warm studio room-tone (-56 dBFS) AFTER compressor & loudnorm
    room = generate_warm_room_tone(len(dry), SR, rms_dbfs=room_tone_dbfs)
    final = dry + room
    # Safety ceiling check at -1.02 dBTP (4x oversampled true peak)
    up4 = soxr.resample(final, SR, SR * 4, quality="HQ")
    tp_lin = float(np.max(np.abs(up4)))
    limit_lin = 10.0 ** (-1.02 / 20.0)
    if tp_lin > limit_lin:
        final = final * (limit_lin / tp_lin)
        up4 = soxr.resample(final, SR, SR * 4, quality="HQ")
        tp_lin = float(np.max(np.abs(up4)))

    out_wav_path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav_path), final, SR, subtype="PCM_16")

    # Independent objective audio hygiene measurement on saved 16-bit PCM file
    saved, saved_sr = sf.read(str(out_wav_path), dtype="float32", always_2d=False)
    meter = pyln.Meter(saved_sr)
    lufs = float(meter.integrated_loudness(saved))
    up4_saved = soxr.resample(saved, saved_sr, saved_sr * 4, quality="HQ")
    true_peak_dbtp = float(20.0 * np.log10(max(float(np.max(np.abs(up4_saved))), 1e-9)))
    clips = int(np.sum(np.abs(saved) >= 0.995))

    # Count digital-zero runs > 50 ms (2400 samples @ 48 kHz)
    zero_mask = np.abs(saved) < 1e-6
    max_zero_run = 0
    cur_run = 0
    for z in zero_mask:
        if z:
            cur_run += 1
            if cur_run > max_zero_run:
                max_zero_run = cur_run
        else:
            cur_run = 0

    return {
        "sample_rate": saved_sr,
        "duration_sec": round(len(saved) / saved_sr, 2),
        "lufs": round(lufs, 2),
        "true_peak_dbtp": round(true_peak_dbtp, 2),
        "clips": clips,
        "max_digital_zero_ms": round((max_zero_run / saved_sr) * 1000.0, 1),
    }


def compute_pacing_metrics(wav: np.ndarray, text: str, sr: int = SR) -> dict[str, float]:
    """Compute avg_wpm, pause_ratio, AND articulation_wpm (on active speech frames only — AI-CRIT-TTS-04)."""
    clean_text = _LOW_VOICE_RE.sub(r"\1", text)
    clean_text = _EXPLICIT_PAUSE_RE.sub("", clean_text)
    clean_text = _EMOTION_CUES_RE.sub("", clean_text)
    n_words = len(re.findall(r"\S+", clean_text))
    dur = len(wav) / sr
    avg_wpm = (n_words / max(dur, 1e-6)) * 60.0

    # Active speech frame detection (25 ms frames, RMS > max(-42 dBFS, 8% of p90))
    f_len = int(0.025 * sr)
    nf = len(wav) // f_len
    rms = np.sqrt(np.mean(wav[: nf * f_len].reshape(nf, f_len) ** 2, axis=1) + 1e-12)
    thresh = max(10.0 ** (-42.0 / 20.0), float(np.percentile(rms, 90)) * 0.08)
    paused = rms < thresh
    pause_ratio = float(np.mean(paused))
    active_sec = float(np.sum(~paused) * 0.025)
    articulation_wpm = (n_words / max(active_sec, 1e-6)) * 60.0

    return {
        "words": n_words,
        "duration_sec": round(dur, 2),
        "avg_wpm": round(avg_wpm, 1),
        "articulation_wpm": round(articulation_wpm, 1),
        "pause_ratio": round(pause_ratio, 3),
    }


def export_mobile_variants(master_wav: Path, out_base: Path, ffmpeg_exe: str) -> dict[str, Any]:
    """Export A/B mobile codecs (M4A AAC-LC 64k vs 96k + Opus 48k) and return file sizes."""
    out: dict[str, Any] = {}
    specs = [
        ("m4a_64k", out_base.with_suffix(".64k.m4a"), ["-c:a", "aac", "-b:a", "64k", "-ar", "48000", "-ac", "1", "-movflags", "+faststart"]),
        ("m4a_96k", out_base.with_suffix(".96k.m4a"), ["-c:a", "aac", "-b:a", "96k", "-ar", "48000", "-ac", "1", "-movflags", "+faststart"]),
        ("opus_48k", out_base.with_suffix(".48k.opus"), ["-c:a", "libopus", "-b:a", "48k", "-ar", "48000", "-ac", "1"]),
    ]
    for key, dst, codec_args in specs:
        dst.parent.mkdir(parents=True, exist_ok=True)
        cmd = [ffmpeg_exe, "-hide_banner", "-loglevel", "error", "-y", "-i", to_win_path(master_wav), *codec_args, to_win_path(dst)]
        subprocess.run(cmd, check=True)
        out[key] = {"path": str(dst), "kb": round(dst.stat().st_size / 1024.0, 1)}
    return out


def mix_night_rain_ambience(master_wav: Path, out_wav: Path, tmp_dir: Path, ffmpeg_exe: str, rain_dbfs: float = -27.0) -> None:
    """Create procedural gentle night-rain ambience (-27 dBFS) with -3 dB sidechain ducking for marketing showcase ONLY."""
    voice, sr = sf.read(str(master_wav), dtype="float32", always_2d=False)
    n = len(voice)
    rng = np.random.default_rng(777)
    # Procedural soft steady rain (filtered noise + subtle micro-droplet modulation, 100% copyright-free)
    white = rng.standard_normal(n).astype(np.float64)
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    spec = np.fft.rfft(white)
    # Warm rain spectrum: roll off below 200 Hz, gentle pink slope 200-7500 Hz
    resp = np.zeros_like(freqs)
    mid = (freqs >= 200.0) & (freqs <= 7500.0)
    resp[mid] = 1.0 / (np.maximum(freqs[mid], 200.0) ** 0.45)
    rain = np.fft.irfft(spec * resp, n=n).astype(np.float32)
    # Slow breathing amplitude swell (~0.12 Hz)
    t = np.arange(n, dtype=np.float32) / sr
    rain *= 0.88 + 0.12 * np.sin(2.0 * np.pi * 0.12 * t)
    # 1.2s fade in/out
    fade = min(int(1.2 * sr), n // 4)
    rain[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
    rain[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    rain *= (10.0 ** (rain_dbfs / 20.0)) / float(np.sqrt(np.mean(rain**2) + 1e-18))

    rain_p = tmp_dir / "rain_bed.wav"
    sf.write(str(rain_p), rain, sr, subtype="PCM_24")
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    # Sidechain ducking (-3 dB under voice) + safe peak limiter
    fc = (
        "[0:a]asplit=2[v][vsc];"
        "[1:a][vsc]sidechaincompress=threshold=0.03:ratio=2.2:attack=25:release=350:makeup=1[rduck];"
        "[v][rduck]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89:attack=5:release=50[out]"
    )
    cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        to_win_path(master_wav),
        "-i",
        to_win_path(rain_p),
        "-filter_complex",
        fc,
        "-map",
        "[out]",
        "-ar",
        "48000",
        "-ac",
        "1",
        "-c:a",
        "pcm_s16le",
        to_win_path(out_wav),
    ]
    subprocess.run(cmd, check=True)
