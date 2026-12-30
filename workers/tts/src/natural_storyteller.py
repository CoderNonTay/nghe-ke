"""
Nghe Ke — Expressive Natural Vietnamese Storytelling Engine (`NaturalStoryteller`, TD-40 Phase 4).

Solves the Phase 3 feedback ("giọng chưa được tự nhiên lắm, còn hơi khô khan 1 chút") via 4 upgrades:
  1. Paragraph-Level Breath-Unit Phrasing (120-240 chars, 2-3 sentences at once) so VieNeu-TTS-v3-Turbo
     generates genuine cross-sentence tonal declination, organic comma breaths, and human narrative flow
     instead of choppy sentence-by-sentence slicing.
  2. Official Apache-2.0 Expressive Voices (25 built-in 48 kHz voices in `voices_v3_turbo.json`, ZERO
     ref_audio distortion) + Expressive Sampling (`temp=0.82, top_k=45, top_p=0.94, rep_penalty=1.06`)
     + Best-of-N Prosody Reranker (duration sanity + F0 pitch expressiveness + optional Whisper check).
  3. Warm Intimate Studio Radio Mastering via Windows `ffmpeg.exe` (HPF 75 Hz, chest warmth +2.6 dB @ 145 Hz,
     woody cut -1.2 dB @ 380 Hz, intimate presence +1.4 dB @ 2.2 kHz, de-harsh -2.6 dB @ 3.6 kHz, silky
     high-shelf -1.5 dB @ 7.5 kHz, subtle tanh tube saturation, 19/41 ms wooden-room early reflections,
     opto-style compression, 2-Pass EBU R128 loudnorm `I=-16, TP=-1.0, LRA=10`, post-master -54 dBFS cozy
     room tone).
  4. Warm Midnight Acoustic Bed (100% copyright-free procedural soft rain / street breeze / ocean swell +
     ultra-subtle warm low-passed harmonic pad at -27 dBFS with smooth -4.5 dB sidechain ducking).

100% Apache-2.0 (`pnnbao-ump/VieNeu-TTS-v3-Turbo`) — ZERO modifications to vendored VieNeu-TTS code.
"""
from __future__ import annotations

import json
import math
import os
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
import soxr
from jiwer import cer, wer

SR = 48_000

DEFAULT_WIN_FFMPEG = (
    "/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Packages/"
    "Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe"
)

_EXPLICIT_PAUSE_RE = re.compile(r"\[nghỉ\s+([0-9]+(?:\.[0-9]+)?)s?\]", re.IGNORECASE)
_EMOTION_CUES_RE = re.compile(
    r"\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]",
    re.IGNORECASE,
)
_LOW_VOICE_RE = re.compile(r"\[hạ giọng\](.*?)\[/hạ giọng\]", re.IGNORECASE | re.DOTALL)
_DIRECTIVE_TAG_RE = re.compile(r"\[(?:SFX|VISUAL|TEXT|giọng|\.\.\.)[^\]]*\]", re.IGNORECASE)

# Diagnostic normalizer for Whisper digit output vs spelled-out Vietnamese script numerals
_WHISPER_DIGIT_TO_VI: list[tuple[str, str]] = [
    (r"\b1749\b", "một nghìn bảy trăm bốn mươi chín"),
    (r"\b1873\b", "một nghìn tám trăm bảy mươi ba"),
    (r"\b1899\b", "một nghìn tám trăm chín mươi chín"),
    (r"\b200\b", "hai trăm"),
    (r"\b130\b", "một trăm ba mươi"),
    (r"\b100\b", "một trăm"),
    (r"\b38\s*m\b", "ba mươi tám mét"),
    (r"\b38\b", "ba mươi tám"),
    (r"\b93\b", "chín mươi ba"),
    (r"\b40\b", "bốn mươi"),
    (r"\b34\b", "ba mươi tư"),
    (r"\b30\s+tư\b", "ba mươi tư"),
    (r"\b30\b", "ba mươi"),
    (r"\b20\b", "hai mươi"),
    (r"\b19\b", "mười chín"),
    (r"\b16\b", "mười sáu"),
    (r"\b12\b", "mười hai"),
    (r"\b11\b", "mười một"),
    (r"\b10\b", "mười"),
    (r"\b9\b", "chín"),
    (r"\b8\b", "tám"),
    (r"\b6\b", "sáu"),
    (r"\b5\b", "năm"),
    (r"\b4\b", "bốn"),
    (r"\b2\b", "hai"),
]


@dataclass
class BreathUnit:
    """A natural paragraph-level storytelling unit (typically 120-240 chars, 1-3 sentences)."""

    text: str
    pause_after_sec: float
    is_scene_break: bool = False


@dataclass
class ExpressiveSamplingConfig:
    """Natural human storytelling sampling parameters for VieNeu-TTS v3 Turbo."""

    temperature: float = 0.82
    top_k: int = 45
    top_p: float = 0.94
    repetition_penalty: float = 1.06
    repetition_window: int = 32
    max_chars: int = 300
    max_new_frames: int = 340
    n_candidates: int = 3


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
    raise FileNotFoundError("Windows ffmpeg.exe (9.0.1 full build) not found via WSL interop!")


def find_ffprobe_exe(ffmpeg_exe: str) -> str:
    cand = Path(ffmpeg_exe).with_name("ffprobe.exe" if ffmpeg_exe.endswith(".exe") else "ffprobe")
    if cand.is_file():
        return str(cand)
    return "ffprobe"


def to_win_path(p: Path | str) -> str:
    s = str(Path(p).resolve())
    m = re.match(r"^/mnt/([a-zA-Z])/(.*)$", s)
    if m:
        drive = m.group(1).upper()
        rest = m.group(2).replace("/", "\\")
        return f"{drive}:\\{rest}"
    return s


def norm_for_wer(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def normalize_whisper_digits_vi(s: str) -> str:
    out = s.lower()
    # Special case: "40 năm" -> "bốn chục" if script uses "bốn chục" (handled smoothly by base normalization)
    for pat, repl in _WHISPER_DIGIT_TO_VI:
        out = re.sub(pat, repl, out)
    return norm_for_wer(out)


def _clean_spacing_punctuation(text: str) -> str:
    text = re.sub(r"\s+([,.;:!?…])", r"\1", text)
    text = re.sub(r",\s*,+", ", ", text)
    text = re.sub(r"([.!?…])\s*,", r"\1", text)
    text = re.sub(r"\s{2,}", " ", text)
    return text.strip()


def _collapse_inline_pauses_to_natural_clauses(raw_para: str) -> list[tuple[str, float | None]]:
    """
    Convert a paragraph containing optional `[nghỉ X.Xs]` into natural sentence-level atoms
    WITHOUT chopping mid-sentence!
    - Mid-sentence `[nghỉ <= 0.5s]` becomes an organic comma (if punctuation absent) so TTS breathes naturally.
    - Sentence-end `[nghỉ X.Xs]` attaches its target pause to the completed sentence for paragraph packing.
    """
    raw_para = _LOW_VOICE_RE.sub(r"\1", raw_para)
    raw_para = _DIRECTIVE_TAG_RE.sub("", raw_para).strip()
    if not raw_para:
        return []

    parts = _EXPLICIT_PAUSE_RE.split(raw_para)
    rebuilt_tokens: list[tuple[str, float | None]] = []
    idx = 0
    while idx < len(parts):
        seg = parts[idx].strip()
        p_val = float(parts[idx + 1]) if idx + 1 < len(parts) else None
        idx += 2
        if not seg:
            if p_val is not None and rebuilt_tokens:
                prev_t, prev_p = rebuilt_tokens[-1]
                rebuilt_tokens[-1] = (prev_t, max(prev_p or 0.0, p_val))
            continue
        rebuilt_tokens.append((seg, p_val))

    # Merge mid-sentence fragments back into intact sentences
    sentences: list[tuple[str, float | None]] = []
    buf = ""
    for seg, p_val in rebuilt_tokens:
        if buf:
            # Join continuation smoothly: if buf does not end with punctuation, insert organic comma
            if not re.search(r"[,.;:!?…]$", buf):
                buf = f"{buf}, {seg}"
            else:
                buf = f"{buf} {seg}"
        else:
            buf = seg

        # Check if buffer currently ends at a true sentence terminator
        if re.search(r"[.!?…]$", buf):
            # Further split if multiple sentences appeared inside `seg` without explicit pause tags
            sub_sents = [s.strip() for s in re.split(r"(?<=[.!?…])\s+", _clean_spacing_punctuation(buf)) if s.strip()]
            for si, ss in enumerate(sub_sents):
                sp = p_val if si == len(sub_sents) - 1 else None
                sentences.append((ss, sp))
            buf = ""
        elif p_val is not None and p_val >= 0.75 and len(buf) >= 55:
            # Rare dramatic mid-sentence ellipsis pause
            sentences.append((_clean_spacing_punctuation(buf), p_val))
            buf = ""

    if buf:
        sub_sents = [s.strip() for s in re.split(r"(?<=[.!?…])\s+", _clean_spacing_punctuation(buf)) if s.strip()]
        for si, ss in enumerate(sub_sents):
            sentences.append((ss, None))

    return sentences


def parse_natural_breath_units(
    source: str | list[tuple[str, bool]],
    *,
    min_unit_chars: int = 120,
    max_unit_chars: int = 240,
    scene_pause_range: tuple[float, float] = (1.12, 1.35),
    beat_pause_range: tuple[float, float] = (0.38, 1.10),
    tail_pause_sec: float = 0.85,
    pause_scale: float = 1.0,
    seed: int = 42,
) -> list[BreathUnit]:
    """
    Pack Vietnamese narrative into natural Paragraph-Level Breath Units (120-240 chars, 2-3 sentences at once).

    - Preserves cross-sentence tonal declination & organic comma breathing inside a single TTS call.
    - Respects explicit scene breaks (`\\n\\n` or `is_scene_end=True`) with smooth 1.1-1.4s ambient pauses.
    - Caps explicit intra-paragraph beats smoothly to 0.35-1.15s so narration feels conversational, never choppy.
    """
    rng = np.random.default_rng(seed)

    def _scene_pause() -> float:
        lo, hi = scene_pause_range
        return round(float(rng.uniform(lo, hi)), 3)

    def _cap_beat_pause(raw_p: float | None, default_p: float = 0.62) -> float:
        lo, hi = beat_pause_range
        val = (raw_p if raw_p is not None else default_p) * pause_scale
        return round(float(max(lo, min(hi, val))), 3)

    # Normalize input into list of paragraphs (each is a raw string)
    paragraphs: list[str] = []
    if isinstance(source, str):
        paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", source.strip()) if p.strip()]
    else:
        cur_para_lines: list[str] = []
        for line_txt, is_scene_end in source:
            lt = line_txt.strip()
            if lt:
                cur_para_lines.append(lt)
            if is_scene_end and cur_para_lines:
                paragraphs.append(" ".join(cur_para_lines))
                cur_para_lines = []
        if cur_para_lines:
            paragraphs.append(" ".join(cur_para_lines))

    units: list[BreathUnit] = []
    for pi, para in enumerate(paragraphs):
        sents = _collapse_inline_pauses_to_natural_clauses(para)
        if not sents:
            continue

        para_units: list[BreathUnit] = []
        cur_text = ""
        cur_pause: float | None = None

        for si, (stxt, spause) in enumerate(sents):
            cand = f"{cur_text} {stxt}".strip() if cur_text else stxt
            # Flush if adding next sentence exceeds max_unit_chars AND current buffer is non-empty
            if cur_text and len(cand) > max_unit_chars:
                para_units.append(
                    BreathUnit(
                        text=_clean_spacing_punctuation(cur_text),
                        pause_after_sec=_cap_beat_pause(cur_pause, default_p=0.65),
                        is_scene_break=False,
                    )
                )
                cur_text = stxt
                cur_pause = spause
            else:
                cur_text = cand
                cur_pause = spause

            # Flush naturally if we reached a comfortable paragraph breath-unit with an explicit strong beat
            is_last_sent = si == len(sents) - 1
            if (
                not is_last_sent
                and len(cur_text) >= min_unit_chars
                and spause is not None
                and spause >= 0.85
            ):
                para_units.append(
                    BreathUnit(
                        text=_clean_spacing_punctuation(cur_text),
                        pause_after_sec=_cap_beat_pause(cur_pause, default_p=0.82),
                        is_scene_break=False,
                    )
                )
                cur_text = ""
                cur_pause = None

        if cur_text:
            # If the remaining trailing fragment is tiny (< 55 chars) and we have a previous unit
            # in the same paragraph that still fits <= max_unit_chars + 25, merge it to avoid stub chunks
            if para_units and len(cur_text) < 55 and len(para_units[-1].text) + 1 + len(cur_text) <= max_unit_chars + 25:
                para_units[-1].text = _clean_spacing_punctuation(f"{para_units[-1].text} {cur_text}")
                if cur_pause is not None:
                    para_units[-1].pause_after_sec = _cap_beat_pause(cur_pause, default_p=0.68)
            else:
                para_units.append(
                    BreathUnit(
                        text=_clean_spacing_punctuation(cur_text),
                        pause_after_sec=_cap_beat_pause(cur_pause, default_p=0.68),
                        is_scene_break=False,
                    )
                )

        if para_units:
            if pi < len(paragraphs) - 1:
                para_units[-1].pause_after_sec = _scene_pause()
                para_units[-1].is_scene_break = True
            else:
                para_units[-1].pause_after_sec = round(tail_pause_sec, 3)
                para_units[-1].is_scene_break = False
            units.extend(para_units)

    return units


# ── Acoustic Analysis: Pitch Expressiveness (F0 std in semitones), Dynamics & Pacing ──


def compute_f0_and_expressiveness(wav: np.ndarray, sr: int = SR) -> dict[str, float]:
    """
    Compute objective acoustic expressiveness metrics:
      - f0_median_hz: speaker median fundamental frequency (Hz)
      - f0_std_semitones: robust (p5..p95 trimmed) F0 std in semitones (higher = livelier intonation,
        monotone robotic speech is < 1.5 st, expressive human storytelling is ~2.2-4.2 st)
      - f0_iqr_semitones: interquartile pitch excursion in semitones
      - voiced_rms_std_db: dynamic loudness variation across voiced frames (dB)
    """
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if len(wav) < int(0.25 * sr):
        return {
            "f0_median_hz": 0.0,
            "f0_std_semitones": 0.0,
            "f0_iqr_semitones": 0.0,
            "voiced_rms_std_db": 0.0,
        }

    # Resample to 16 kHz for fast, clean YIN pitch estimation
    y16 = soxr.resample(wav, sr, 16_000, quality="MQ").astype(np.float32) if sr != 16_000 else wav
    hop = 160  # 10 ms
    frame_len = 1024

    # Energy gating so silence / unvoiced noise doesn't pollute F0
    rms = librosa.feature.rms(y=y16, frame_length=frame_len, hop_length=hop, center=True)[0]
    rms_db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    rms_thresh = max(-38.0, float(np.percentile(rms_db, 85)) - 20.0)
    active = rms_db >= rms_thresh

    try:
        f0 = librosa.yin(y16, fmin=65.0, fmax=420.0, sr=16_000, frame_length=frame_len, hop_length=hop, trough_threshold=0.12)
    except Exception:
        return {
            "f0_median_hz": 0.0,
            "f0_std_semitones": 0.0,
            "f0_iqr_semitones": 0.0,
            "voiced_rms_std_db": 0.0,
        }

    n = min(len(f0), len(active))
    f0 = f0[:n]
    active = active[:n]
    rms_db = rms_db[:n]

    # Reject YIN boundary hits & unvoiced frames
    valid = active & np.isfinite(f0) & (f0 > 68.0) & (f0 < 410.0)
    voiced_f0 = f0[valid]
    if len(voiced_f0) < 10:
        return {
            "f0_median_hz": 0.0,
            "f0_std_semitones": 0.0,
            "f0_iqr_semitones": 0.0,
            "voiced_rms_std_db": round(float(np.std(rms_db[active])) if np.any(active) else 0.0, 2),
        }

    med_f0 = float(np.median(voiced_f0))
    st = 12.0 * np.log2(voiced_f0 / max(med_f0, 1e-6))
    # Reject rare octave-doubling / halving outliers (> +/- 10 semitones from median)
    st_clean = st[np.abs(st) <= 9.5]
    if len(st_clean) < 8:
        st_clean = st
    p5, p95 = np.percentile(st_clean, [5, 95])
    st_trim = st_clean[(st_clean >= p5) & (st_clean <= p95)]
    f0_std_st = float(np.std(st_trim)) if len(st_trim) >= 5 else float(np.std(st_clean))
    q25, q75 = np.percentile(st_clean, [25, 75])
    f0_iqr_st = float(q75 - q25)
    voiced_rms_std = float(np.std(rms_db[valid]))

    return {
        "f0_median_hz": round(med_f0, 1),
        "f0_std_semitones": round(f0_std_st, 2),
        "f0_iqr_semitones": round(f0_iqr_st, 2),
        "voiced_rms_std_db": round(voiced_rms_std, 2),
    }


def compute_pacing_metrics(wav: np.ndarray, text: str, sr: int = SR) -> dict[str, float]:
    """Compute avg_wpm, pause_ratio, AND articulation_wpm on active speech frames."""
    clean_text = _LOW_VOICE_RE.sub(r"\1", text)
    clean_text = _EXPLICIT_PAUSE_RE.sub("", clean_text)
    clean_text = _EMOTION_CUES_RE.sub("", clean_text)
    clean_text = _DIRECTIVE_TAG_RE.sub("", clean_text)
    n_words = len(re.findall(r"\S+", clean_text))
    dur = len(wav) / sr
    avg_wpm = (n_words / max(dur, 1e-6)) * 60.0

    f_len = int(0.025 * sr)
    nf = len(wav) // f_len
    if nf == 0:
        return {"words": n_words, "duration_sec": round(dur, 2), "avg_wpm": 0.0, "articulation_wpm": 0.0, "pause_ratio": 0.0}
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


# ── Trim & Smooth Equal-Power Cosine Stitching ───────────────────────────────


def measure_edge_silence(wav: np.ndarray, sr: int = SR, thresh_db: float = -42.0) -> tuple[float, float]:
    """Return (leading_silence_sec, trailing_silence_sec) where 10 ms RMS < thresh_db."""
    if len(wav) == 0:
        return 0.0, 0.0
    win = max(1, int(0.010 * sr))
    n_frames = len(wav) // win
    if n_frames == 0:
        return 0.0, 0.0
    thresh = 10.0 ** (thresh_db / 20.0)
    frames = wav[: n_frames * win].reshape(n_frames, win)
    env = np.sqrt(np.mean(frames * frames, axis=1) + 1e-14)
    voiced = np.flatnonzero(env >= thresh)
    if voiced.size == 0:
        return len(wav) / sr, len(wav) / sr
    lead = float(voiced[0] * win) / sr
    trail = float(len(wav) - (voiced[-1] + 1) * win) / sr
    return lead, max(0.0, trail)


def trim_silence_gracefully(
    wav: np.ndarray,
    sr: int = SR,
    *,
    thresh_db: float = -42.0,
    keep_lead_sec: float = 0.045,
    keep_trail_sec: float = 0.055,
) -> np.ndarray:
    """
    Trim overly long silent margins at -42 dBFS while preserving organic onset/tail margins
    so consonants and soft final breaths are never clipped.
    """
    out = np.asarray(wav, dtype=np.float32).reshape(-1)
    if out.size == 0:
        return out
    lead_s, trail_s = measure_edge_silence(out, sr, thresh_db=thresh_db)
    trim_l = max(0, int((lead_s - keep_lead_sec) * sr))
    trim_r = max(0, int((trail_s - keep_trail_sec) * sr))
    end = max(trim_l + 1, out.size - trim_r)
    return out[trim_l:end].copy()


def apply_equal_power_edge_fade(wav: np.ndarray, sr: int = SR, fade_ms: float = 28.0) -> np.ndarray:
    """
    Apply smooth 28 ms equal-power cosine fade-in / fade-out strictly within the edge margin
    so breath-unit transitions melt into continuous room ambience with ZERO abrupt digital cut-ins.
    """
    out = np.asarray(wav, dtype=np.float32).reshape(-1).copy()
    if out.size < 32:
        return out
    lead_s, trail_s = measure_edge_silence(out, sr, thresh_db=-42.0)
    max_n = int((fade_ms / 1000.0) * sr)
    # Keep fade safely inside silent margin (with 10 ms minimum soft anti-click guard)
    lead_n = min(out.size // 4, max(min(int(0.010 * sr), max_n), min(max_n, int(lead_s * sr))))
    trail_n = min(out.size // 4, max(min(int(0.010 * sr), max_n), min(max_n, int(trail_s * sr))))
    if lead_n > 4:
        t = np.linspace(0.0, 0.5 * np.pi, lead_n, dtype=np.float32)
        out[:lead_n] *= np.sin(t)  # equal-power fade in
    if trail_n > 4:
        t = np.linspace(0.0, 0.5 * np.pi, trail_n, dtype=np.float32)
        out[-trail_n:] *= np.cos(t)  # equal-power fade out
    return out


def stitch_breath_units_smooth(
    unit_wavs: list[tuple[np.ndarray, float]],
    sr: int = SR,
    *,
    lead_in_sec: float = 0.40,
    fade_ms: float = 28.0,
) -> np.ndarray:
    """
    Gracefully trim overly long edges (-42 dBFS), apply 28 ms equal-power cosine crossfade edges,
    and overlap-add onto a continuous zero-click timeline with exact musical inter-unit pauses.
    """
    if not unit_wavs:
        return np.zeros(int(lead_in_sec * sr), dtype=np.float32)

    cleaned: list[tuple[np.ndarray, float, float, float]] = []
    for w, pause_sec in unit_wavs:
        wt = trim_silence_gracefully(w, sr, thresh_db=-42.0, keep_lead_sec=0.045, keep_trail_sec=0.055)
        wf = apply_equal_power_edge_fade(wt, sr, fade_ms=fade_ms)
        l_s, t_s = measure_edge_silence(wf, sr, thresh_db=-42.0)
        cleaned.append((wf, pause_sec, l_s, t_s))

    xfade_n = int((fade_ms / 1000.0) * sr)
    # Compute exact sample start offsets with smooth equal-power overlap across silent margins
    starts: list[int] = []
    cursor = int(max(0.15, lead_in_sec) * sr)
    for i, (wf, target_pause, _, trail_s) in enumerate(cleaned):
        starts.append(cursor)
        next_lead_s = cleaned[i + 1][2] if i + 1 < len(cleaned) else 0.0
        if i + 1 < len(cleaned):
            missing_gap = max(0.04, target_pause - (trail_s + next_lead_s))
            # If gap is very small, allow gentle equal-power overlap strictly inside silent margins
            if missing_gap <= 0.045 and xfade_n < len(wf) // 3:
                cursor += len(wf) - min(xfade_n // 2, int(trail_s * sr))
            else:
                cursor += len(wf) + int(missing_gap * sr)
        else:
            tail_pad = max(0.25, target_pause - trail_s)
            cursor += len(wf) + int(tail_pad * sr)

    total_len = cursor
    canvas = np.zeros(total_len, dtype=np.float32)
    for start, (wf, _, _, _) in zip(starts, cleaned):
        end = min(total_len, start + len(wf))
        canvas[start:end] += wf[: end - start]
    return canvas


# ── Best-of-N Prosody Reranker ───────────────────────────────────────────────


def _estimate_expected_duration_sec(text: str, nominal_wps: float = 4.25) -> float:
    words = len(re.findall(r"\S+", text))
    n_commas = text.count(",") + text.count(";") + text.count(":")
    n_internal_stops = max(0, len(re.findall(r"[.!?…]", text)) - 1)
    return (words / max(nominal_wps, 1.5)) + 0.10 * n_commas + 0.25 * n_internal_stops + 0.12


def _score_candidate(
    wav: np.ndarray,
    text: str,
    sr: int = SR,
    *,
    nominal_wps: float = 4.25,
    whisper_wer: float | None = None,
) -> dict[str, Any]:
    """
    Score a single synthesized take for natural human storytelling quality:
      1. Clean duration sanity (rejects babble > 1.45x expected and premature cutoff < 0.65x).
      2. Acoustic pitch expressiveness (prefers lively human F0 std ~2.4-4.2 st over flat monotone).
      3. Voiced RMS dynamics & zero clipping & zero unnatural internal dead gaps (> 1.35s).
      4. Optional Whisper WER sanity check so livelier intonation never sacrifices Vietnamese clarity.
    """
    wt = trim_silence_gracefully(wav, sr, thresh_db=-42.0, keep_lead_sec=0.02, keep_trail_sec=0.02)
    spoken_sec = len(wt) / sr
    exp_sec = _estimate_expected_duration_sec(text, nominal_wps=nominal_wps)
    dur_ratio = spoken_sec / max(exp_sec, 0.4)

    expr = compute_f0_and_expressiveness(wt, sr)
    f0_std = expr["f0_std_semitones"]
    rms_std = expr["voiced_rms_std_db"]
    clips = int(np.sum(np.abs(wt) >= 0.995))

    # Detect longest internal dead gap inside active unit (> 1.35s suggests stalled generation)
    f_len = int(0.025 * sr)
    nf = len(wt) // f_len
    max_gap_sec = 0.0
    if nf > 4:
        rms = np.sqrt(np.mean(wt[: nf * f_len].reshape(nf, f_len) ** 2, axis=1) + 1e-12)
        silent = rms < 10.0 ** (-42.0 / 20.0)
        run = 0
        max_run = 0
        for s in silent:
            if s:
                run += 1
                if run > max_run:
                    max_run = run
            else:
                run = 0
        max_gap_sec = max_run * 0.025

    score = 0.0
    # 1. Duration sanity
    if dur_ratio > 1.45:
        score -= 40.0 + 30.0 * (dur_ratio - 1.45)
    elif dur_ratio < 0.65:
        score -= 40.0 + 40.0 * (0.65 - dur_ratio)
    else:
        # Gentle bonus for relaxed, unhurried storytelling pace (ratio around 0.98-1.15)
        score += 12.0 - 10.0 * abs(dur_ratio - 1.05)

    # 2. Pitch expressiveness (sweet spot 2.4 - 4.4 semitones; penalize monotone < 1.6 or wild > 5.8)
    if f0_std < 1.5:
        score -= (1.5 - f0_std) * 6.0
    elif f0_std <= 4.4:
        score += 4.5 * min(f0_std, 3.6)
    else:
        score += 16.2 - 3.5 * (f0_std - 4.4)

    # 3. Voiced loudness dynamics (healthy warmth: 4.5 - 8.5 dB std)
    if 3.5 <= rms_std <= 9.5:
        score += 1.2 * min(rms_std, 7.5)
    elif rms_std < 3.5:
        score -= (3.5 - rms_std) * 2.0
    else:
        score -= (rms_std - 9.5) * 1.5

    # 4. Hygiene penalties
    if clips > 0:
        score -= min(25.0, 5.0 * clips)
    if max_gap_sec > 1.35:
        score -= 15.0 * (max_gap_sec - 1.35)

    # 5. Optional Whisper intelligibility term (reward clarity rather than raw subtraction
    #    so checked candidates are always strictly comparable on the same scale)
    if whisper_wer is not None:
        score += 36.0 * (1.0 - min(1.0, whisper_wer))

    return {
        "score": round(float(score), 3),
        "spoken_sec": round(spoken_sec, 2),
        "exp_sec": round(exp_sec, 2),
        "dur_ratio": round(dur_ratio, 3),
        "f0_std_st": f0_std,
        "f0_median_hz": expr["f0_median_hz"],
        "rms_std_db": rms_std,
        "max_gap_sec": round(max_gap_sec, 2),
        "clips": clips,
        "whisper_wer": round(whisper_wer, 4) if whisper_wer is not None else None,
    }


def synthesize_breath_unit_best_of_n(
    tts,
    text: str,
    *,
    voice: str,
    cfg: ExpressiveSamplingConfig,
    base_seed: int = 1000,
    asr=None,
    asr_rerank_top_k: int = 2,
    nominal_wps: float = 4.25,
) -> tuple[np.ndarray, dict[str, Any]]:
    """
    Generate `cfg.n_candidates` distinct takes for one paragraph breath-unit using VieNeu-TTS v3 Turbo
    official Apache-2.0 voice presets, and select the warmest, most expressive, artifact-free take!

    Note on CUDA Graph RNG: `tts.infer(...)` uses VieNeu's fused CUDA graph batch engine, whose internal
    PyTorch sampling ops draw from the live CUDA generator, so advancing torch/cuda RNG seed before
    each take produces distinct expressive prosody takes cleanly.
    """
    import torch

    n_cand = max(1, int(cfg.n_candidates))
    candidates: list[tuple[np.ndarray, dict[str, Any], int]] = []

    for k in range(n_cand):
        seed = base_seed + k * 97
        torch.manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(seed)

        wav = tts.infer(
            text,
            voice=voice,
            use_ref_codes=True,
            temperature=cfg.temperature,
            top_k=cfg.top_k,
            top_p=cfg.top_p,
            repetition_penalty=cfg.repetition_penalty,
            repetition_window=cfg.repetition_window,
            max_chars=cfg.max_chars,
            max_new_frames=cfg.max_new_frames,
            apply_watermark=True,
        )
        wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        meta = _score_candidate(wav, text, SR, nominal_wps=nominal_wps)
        candidates.append((wav, meta, seed))

    # Optional Whisper sanity rerank: evaluate top-K acoustic candidates and select strictly among them
    # so unchecked lower-ranked acoustic takes can never bypass Whisper verification!
    if asr is not None and n_cand > 1:
        candidates.sort(key=lambda x: x[1]["score"], reverse=True)
        top_k_n = min(len(candidates), max(1, asr_rerank_top_k))
        ref_norm = normalize_whisper_digits_vi(text)
        checked: list[tuple[np.ndarray, dict[str, Any], int]] = []
        for wav, meta, seed in candidates[:top_k_n]:
            if ref_norm:
                w16 = soxr.resample(wav, SR, 16_000, quality="MQ").astype(np.float32)
                segs, _ = asr.transcribe(w16, language="vi", beam_size=3, vad_filter=True, condition_on_previous_text=False)
                hyp = " ".join(s.text.strip() for s in segs).strip()
                hyp_norm = normalize_whisper_digits_vi(hyp)
                c_wer = float(wer(ref_norm, hyp_norm)) if hyp_norm else 1.0
                meta = _score_candidate(wav, text, SR, nominal_wps=nominal_wps, whisper_wer=c_wer)
            checked.append((wav, meta, seed))
        candidates = checked

    candidates.sort(key=lambda x: x[1]["score"], reverse=True)
    best_wav, best_meta, best_seed = candidates[0]
    best_meta["selected_seed"] = best_seed
    best_meta["candidates_tested"] = n_cand
    best_meta["candidate_scores"] = [c[1]["score"] for c in candidates]
    return best_wav, best_meta


# ── Warm Intimate Studio Radio Mastering (Eliminating "Khô Khan") ────────────


def generate_cozy_room_tone(
    n_samples: int,
    sr: int = SR,
    *,
    rms_dbfs: float = -54.0,
    seed: int = 2026,
) -> np.ndarray:
    """Deterministic warm pink-filtered cozy studio room tone (55-3200 Hz) mixed AFTER loudnorm."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(n_samples).astype(np.float64)
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / sr)
    spec = np.fft.rfft(white)
    mask = np.zeros_like(freqs)
    in_band = (freqs >= 55.0) & (freqs <= 3200.0)
    mask[in_band] = 1.0 / (np.maximum(freqs[in_band], 55.0) ** 0.80)
    lo_taper = (freqs >= 38.0) & (freqs < 55.0)
    mask[lo_taper] = ((freqs[lo_taper] - 38.0) / 17.0) * (1.0 / (55.0 ** 0.80))
    hi_taper = (freqs > 3200.0) & (freqs <= 4600.0)
    mask[hi_taper] = ((4600.0 - freqs[hi_taper]) / 1400.0) * (1.0 / (3200.0 ** 0.80))
    room = np.fft.irfft(spec * mask, n=n_samples).astype(np.float32)
    cur_rms = float(np.sqrt(np.mean(room**2) + 1e-18))
    target_rms = 10.0 ** (rms_dbfs / 20.0)
    return (room * (target_rms / cur_rms)).astype(np.float32)


def measure_audio_hygiene(wav_path: Path) -> dict[str, Any]:
    """Measure LUFS, EBU R128 LRA, 4x oversampled True Peak dBTP, clips, and max digital-zero run."""
    saved, saved_sr = sf.read(str(wav_path), dtype="float32", always_2d=False)
    saved = np.asarray(saved, dtype=np.float32).reshape(-1)
    meter = pyln.Meter(saved_sr)
    lufs = float(meter.integrated_loudness(saved))
    up4 = soxr.resample(saved, saved_sr, saved_sr * 4, quality="HQ")
    tp_dbtp = float(20.0 * np.log10(max(float(np.max(np.abs(up4))), 1e-9)))
    clips = int(np.sum(np.abs(saved) >= 0.995))

    # Measure short-term loudness range (3s sliding blocks, EBU Tech 3342 style p95 - p10)
    blk = int(3.0 * saved_sr)
    hop = int(0.5 * saved_sr)
    lra = 0.0
    if len(saved) >= blk + hop:
        st_vals = []
        for pos in range(0, len(saved) - blk + 1, hop):
            seg = saved[pos : pos + blk]
            try:
                v = float(meter.integrated_loudness(seg))
                if np.isfinite(v) and v > -60.0:
                    st_vals.append(v)
            except Exception:
                pass
        if len(st_vals) >= 4:
            rel_gate = lufs - 20.0
            gated = [v for v in st_vals if v >= rel_gate]
            if len(gated) >= 3:
                lra = float(np.percentile(gated, 95) - np.percentile(gated, 10))

    # Count max consecutive near-zero samples
    zero_mask = np.abs(saved) < 1e-6
    if np.any(zero_mask):
        # Fast vectorized run-length calculation
        padded = np.concatenate(([False], zero_mask, [False]))
        diffs = np.diff(padded.astype(np.int8))
        starts = np.flatnonzero(diffs == 1)
        ends = np.flatnonzero(diffs == -1)
        max_zero_run = int(np.max(ends - starts)) if len(starts) > 0 else 0
    else:
        max_zero_run = 0

    return {
        "sample_rate": saved_sr,
        "duration_sec": round(len(saved) / saved_sr, 2),
        "lufs": round(lufs, 2),
        "lra_lu": round(lra, 2),
        "true_peak_dbtp": round(tp_dbtp, 2),
        "clips": clips,
        "max_digital_zero_ms": round((max_zero_run / saved_sr) * 1000.0, 1),
    }


def master_warm_intimate_48k(
    stitched_wav: np.ndarray,
    out_wav_path: Path,
    tmp_dir: Path,
    ffmpeg_exe: str,
    *,
    room_tone_dbfs: float = -54.0,
    seed: int = 2026,
) -> dict[str, Any]:
    """
    Warm Cozy Midnight-Studio Vocal Mastering Chain via Windows `ffmpeg.exe`:
      - Clean HPF 75 Hz
      - Warm chest fullness: +2.6 dB @ 145 Hz (Q=0.9)
      - Subtle woody box cut: -1.2 dB @ 380 Hz (Q=1.2)
      - Warm intimate presence: +1.4 dB @ 2.2 kHz (Q=1.0)
      - De-harsh / remove digital dryness: -2.6 dB @ 3.6 kHz (Q=1.8)
      - Silky top-end high-shelf: -1.5 dB @ 7.5 kHz (Q=0.7)
      - Subtle analog tube saturation: asoftclip tanh threshold=0.85 oversample=4
      - Intimate wooden-room early reflections: aecho 0.92:0.88:19|41:0.065|0.035
      - Gentle opto-style compression: threshold=-20dB ratio=2.4 attack=18 release=140 makeup=1.5
      - 2-Pass EBU R128 loudnorm: I=-16, TP=-1.0, LRA=10, linear=true + SoXR 48 kHz
      - Post-master cozy room tone (-54 dBFS) mixed AFTER loudnorm (zero pumping, zero dead air!)
    """
    warm_chain = (
        "highpass=f=75:poles=2,"
        "equalizer=f=145:t=q:w=0.9:g=2.6,"
        "equalizer=f=380:t=q:w=1.2:g=-1.2,"
        "equalizer=f=2200:t=q:w=1.0:g=1.4,"
        "equalizer=f=3600:t=q:w=1.8:g=-2.6,"
        "highshelf=f=7500:g=-1.5:t=q:w=0.7,"
        "asoftclip=type=tanh:threshold=0.85:output=1.0:oversample=4,"
        "aecho=0.92:0.88:19|41:0.065|0.035,"
        "acompressor=threshold=-20dB:ratio=2.4:attack=18:release=140:makeup=1.5:knee=4"
    )
    in_p = tmp_dir / "v4_stitched_raw.wav"
    dry_p = tmp_dir / "v4_master_dry.wav"
    sf.write(str(in_p), np.asarray(stitched_wav, dtype=np.float32), SR, subtype="PCM_24")

    # Pass 1: Measure exact EBU R128 stats
    p1_cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-y",
        "-i",
        to_win_path(in_p),
        "-af",
        f"{warm_chain},loudnorm=I=-16:TP=-1.0:LRA=10:print_format=json",
        "-f",
        "null",
        "NUL",
    ]
    p1 = subprocess.run(p1_cmd, capture_output=True, text=True, check=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.DOTALL)
    if not m:
        raise RuntimeError(f"loudnorm Pass 1 JSON missing in stderr:\n{p1.stderr[-600:]}")
    stats = json.loads(m.group(0))

    # Pass 2: Linear normalization (LRA=10 preserves expressive vocal dynamics) + SoXR 48 kHz
    ln_p2 = (
        f"loudnorm=I=-16:TP=-1.0:LRA=10:linear=true:"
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
        f"{warm_chain},{ln_p2}",
        "-ar",
        "48000",
        "-ac",
        "1",
        "-c:a",
        "pcm_s24le",
        to_win_path(dry_p),
    ]
    subprocess.run(p2_cmd, check=True)
    dry, sr_chk = sf.read(str(dry_p), dtype="float32", always_2d=False)
    assert sr_chk == SR, f"Expected 48000 Hz after loudnorm Pass 2, got {sr_chk}"
    dry = np.asarray(dry, dtype=np.float32).reshape(-1)

    # Mix Post-Master cozy room tone (-54 dBFS) AFTER loudnorm
    room = generate_cozy_room_tone(len(dry), SR, rms_dbfs=room_tone_dbfs, seed=seed)
    final = dry + room

    # Safety true-peak check at -1.02 dBTP
    up4 = soxr.resample(final, SR, SR * 4, quality="HQ")
    tp_lin = float(np.max(np.abs(up4)))
    limit_lin = 10.0 ** (-1.02 / 20.0)
    if tp_lin > limit_lin:
        final = final * (limit_lin / tp_lin)

    out_wav_path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav_path), final, SR, subtype="PCM_16")

    hyg = measure_audio_hygiene(out_wav_path)
    hyg["ffmpeg_input_lra"] = float(stats.get("input_lra", 0.0))
    hyg["ffmpeg_output_lra"] = float(stats.get("output_lra", hyg["lra_lu"]))
    return hyg


# ── Warm Midnight Acoustic Bed (Soft Rain/Breeze/Sea + Gentle Lo-Fi Pad) ─────


def generate_warm_midnight_bed(
    n_samples: int,
    sr: int = SR,
    *,
    profile: str = "night_rain",
    rms_dbfs: float = -27.0,
    seed: int = 2026,
) -> np.ndarray:
    """
    Generate a 100% copyright-free Warm Midnight Acoustic Bed at 48 kHz:
      - Layer 1: Warm low-passed natural texture (`night_rain`, `old_quarter_breeze`, `ocean_waves`)
      - Layer 2: Ultra-gentle lo-fi warm harmonic pad (soft warm pentatonic fifths < 420 Hz with
                 slow 0.05 Hz breathing swell, sitting ~10 dB beneath texture so it evokes a cozy
                 high-budget Vietnamese late-night storytelling podcast without competing with voice).
    """
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(n_samples).astype(np.float64)
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / sr)
    spec = np.fft.rfft(white)
    resp = np.zeros_like(freqs)
    t = np.arange(n_samples, dtype=np.float64) / sr

    if profile == "night_rain":
        # Soft warm distant rain (gentle roll-off above 3800 Hz so it NEVER hisses or sounds brittle!)
        band = (freqs >= 140.0) & (freqs <= 4200.0)
        resp[band] = 1.0 / (np.maximum(freqs[band], 140.0) ** 0.62)
        lo_taper = (freqs >= 80.0) & (freqs < 140.0)
        resp[lo_taper] = ((freqs[lo_taper] - 80.0) / 60.0) * (1.0 / (140.0 ** 0.62))
        hi_taper = (freqs > 4200.0) & (freqs <= 6200.0)
        resp[hi_taper] = ((6200.0 - freqs[hi_taper]) / 2000.0) * (1.0 / (4200.0 ** 0.62))
        tex = np.fft.irfft(spec * resp, n=n_samples).astype(np.float32)
        tex *= (0.87 + 0.13 * np.sin(2.0 * np.pi * 0.09 * t)).astype(np.float32)
        pad_freqs = (146.83, 220.00, 293.66, 329.63)  # D3, A3, D4, E4 (warm Dsus2)
    elif profile == "ocean_waves":
        band = (freqs >= 75.0) & (freqs <= 1650.0)
        resp[band] = 1.0 / (np.maximum(freqs[band], 75.0) ** 0.82)
        hi_taper = (freqs > 1650.0) & (freqs <= 2800.0)
        resp[hi_taper] = ((2800.0 - freqs[hi_taper]) / 1150.0) * (1.0 / (1650.0 ** 0.82))
        tex = np.fft.irfft(spec * resp, n=n_samples).astype(np.float32)
        swell = 0.70 + 0.30 * (0.5 * (1.0 + np.sin(2.0 * np.pi * 0.13 * t - 0.7)))
        tex *= swell.astype(np.float32)
        pad_freqs = (130.81, 196.00, 261.63, 293.66)  # C3, G3, C4, D4 (open sea fifth)
    else:
        # old_quarter_breeze: warm cozy evening air through wooden eaves
        band = (freqs >= 95.0) & (freqs <= 2100.0)
        resp[band] = 1.0 / (np.maximum(freqs[band], 95.0) ** 0.76)
        hi_taper = (freqs > 2100.0) & (freqs <= 3300.0)
        resp[hi_taper] = ((3300.0 - freqs[hi_taper]) / 1200.0) * (1.0 / (2100.0 ** 0.76))
        tex = np.fft.irfft(spec * resp, n=n_samples).astype(np.float32)
        tex *= (0.85 + 0.15 * np.sin(2.0 * np.pi * 0.075 * t + 0.4)).astype(np.float32)
        pad_freqs = (164.81, 220.00, 246.94, 329.63)  # E3, A3, B3, E4 (warm folk fourth/fifth)

    # Normalize texture component to unit RMS
    tex = tex / float(np.sqrt(np.mean(tex**2) + 1e-18))

    # Build ultra-subtle warm lo-fi harmonic pad (slow drifting sines + gentle 2nd harmonic warmth)
    pad = np.zeros(n_samples, dtype=np.float64)
    weights = (0.45, 0.30, 0.16, 0.09)
    for idx, (f0, w) in enumerate(zip(pad_freqs, weights)):
        phase = float(rng.uniform(0.0, 2.0 * np.pi))
        lfo = 0.55 + 0.45 * np.sin(2.0 * np.pi * (0.035 + 0.014 * idx) * t + phase)
        # Subtle warm analog pitch drift (+/- 0.25 Hz)
        inst_phase = 2.0 * np.pi * f0 * t + 0.35 * np.sin(2.0 * np.pi * (0.06 + 0.02 * idx) * t) + phase
        pad += w * lfo * (0.85 * np.sin(inst_phase) + 0.15 * np.sin(2.0 * inst_phase))
    pad = pad.astype(np.float32)
    pad = pad / float(np.sqrt(np.mean(pad**2) + 1e-18))

    # Blend: warm atmospheric texture dominant + delicate harmonic pad sitting ~9.5 dB below texture
    bed = tex + 0.33 * pad

    # Smooth cosine fade-in (1.4s) & fade-out (1.8s), safely clamped for short clips
    fade_in = min(int(1.4 * sr), max(1, int(n_samples * 0.12)))
    fade_out = min(int(1.8 * sr), max(1, int(n_samples * 0.15)))
    bed[:fade_in] *= (0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, fade_in)))).astype(np.float32)
    bed[-fade_out:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, fade_out)))).astype(np.float32)

    cur_rms = float(np.sqrt(np.mean(bed**2) + 1e-18))
    target_rms = 10.0 ** (rms_dbfs / 20.0)
    return (bed * (target_rms / cur_rms)).astype(np.float32)


def mix_warm_midnight_bed(
    clean_wav: Path,
    out_wav: Path,
    tmp_dir: Path,
    ffmpeg_exe: str,
    *,
    profile: str = "night_rain",
    ambience_dbfs: float = -27.0,
    seed: int = 2026,
) -> dict[str, Any]:
    """
    Mix Warm Midnight Acoustic Bed (-27 dBFS) with smooth -4.5 dB sidechain ducking
    (attack=40 ms, release=450 ms) under active voice, preserving 48 kHz mono PCM_16,
    -16.0 +/- 0.5 LUFS, <= -1.0 dBTP, and 0 clips.
    """
    voice, sr = sf.read(str(clean_wav), dtype="float32", always_2d=False)
    voice = np.asarray(voice, dtype=np.float32).reshape(-1)
    assert sr == SR, f"Expected 48 kHz clean master, got {sr}"

    bed = generate_warm_midnight_bed(len(voice), sr, profile=profile, rms_dbfs=ambience_dbfs, seed=seed)
    bed_p = tmp_dir / "v4_midnight_bed.wav"
    mix_p = tmp_dir / "v4_midnight_mix_raw.wav"
    sf.write(str(bed_p), bed, sr, subtype="PCM_24")

    # Smooth sidechain ducking (~-4.5 dB under active voice: attack 40ms, release 450ms)
    fc = (
        "[0:a]asplit=2[v][vsc];"
        "[1:a][vsc]sidechaincompress=threshold=0.022:ratio=3.0:attack=40:release=450:makeup=1:knee=4[aduck];"
        "[v][aduck]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.885:attack=3:release=45:level=disabled[out]"
    )
    cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        to_win_path(clean_wav),
        "-i",
        to_win_path(bed_p),
        "-filter_complex",
        fc,
        "-map",
        "[out]",
        "-ar",
        "48000",
        "-ac",
        "1",
        "-c:a",
        "pcm_s24le",
        to_win_path(mix_p),
    ]
    subprocess.run(cmd, check=True)

    mixed, _ = sf.read(str(mix_p), dtype="float32", always_2d=False)
    mixed = np.asarray(mixed, dtype=np.float32).reshape(-1)

    # Fine-trim to exact -16.0 LUFS and enforce <= -1.02 dBTP without clipping
    meter = pyln.Meter(SR)
    lufs_pre = float(meter.integrated_loudness(mixed))
    if np.isfinite(lufs_pre) and abs(lufs_pre - (-16.0)) > 0.12:
        mixed = mixed * (10.0 ** ((-16.0 - lufs_pre) / 20.0))

    up4 = soxr.resample(mixed, SR, SR * 4, quality="HQ")
    tp_lin = float(np.max(np.abs(up4)))
    limit_lin = 10.0 ** (-1.02 / 20.0)
    if tp_lin > limit_lin:
        trim_in = tmp_dir / "v4_amb_trim_in.wav"
        trim_out = tmp_dir / "v4_amb_trim_out.wav"
        sf.write(str(trim_in), mixed, SR, subtype="PCM_24")
        subprocess.run(
            [
                ffmpeg_exe,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                to_win_path(trim_in),
                "-af",
                "alimiter=limit=0.875:attack=2:release=35:level=disabled",
                "-ar",
                "48000",
                "-ac",
                "1",
                "-c:a",
                "pcm_s24le",
                to_win_path(trim_out),
            ],
            check=True,
        )
        mixed, _ = sf.read(str(trim_out), dtype="float32", always_2d=False)
        mixed = np.asarray(mixed, dtype=np.float32).reshape(-1)
        up4 = soxr.resample(mixed, SR, SR * 4, quality="HQ")
        tp_lin = float(np.max(np.abs(up4)))
        if tp_lin > limit_lin:
            mixed = mixed * (limit_lin / tp_lin)

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), mixed, SR, subtype="PCM_16")
    return measure_audio_hygiene(out_wav)


def export_m4a_64k(src_wav: Path, out_m4a: Path, ffmpeg_exe: str) -> float:
    """Export M4A AAC-LC 64 kbps @ 48 kHz mono (+faststart) for instant web/mobile streaming."""
    out_m4a.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        to_win_path(src_wav),
        "-c:a",
        "aac",
        "-b:a",
        "64k",
        "-ar",
        "48000",
        "-ac",
        "1",
        "-movflags",
        "+faststart",
        to_win_path(out_m4a),
    ]
    subprocess.run(cmd, check=True)
    return round(out_m4a.stat().st_size / 1024.0, 1)


def ffprobe_verify(audio_path: Path, ffprobe_exe: str) -> dict[str, Any]:
    """Independently verify sample_rate=48000, channels=1, duration>0, size>0 via ffprobe."""
    cmd = [
        ffprobe_exe,
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=codec_name,sample_rate,channels,bit_rate:format=duration,size",
        "-of",
        "json",
        to_win_path(audio_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(res.stdout)
    stream = data["streams"][0]
    fmt = data["format"]
    sr = int(stream["sample_rate"])
    ch = int(stream["channels"])
    dur = round(float(fmt["duration"]), 2)
    size_bytes = int(fmt["size"])
    ok = (sr == 48000) and (ch == 1) and (dur > 0.0) and (size_bytes > 0)
    return {
        "file": audio_path.name,
        "codec": stream.get("codec_name"),
        "sample_rate": sr,
        "channels": ch,
        "duration_sec": dur,
        "size_bytes": size_bytes,
        "size_kb": round(size_bytes / 1024.0, 1),
        "ffprobe_ok": ok,
    }


def synthesize_story_natural(
    tts,
    units: list[BreathUnit],
    *,
    voice: str,
    cfg: ExpressiveSamplingConfig,
    ffmpeg_exe: str,
    out_clean_wav: Path,
    tmp_dir: Path,
    lead_in_sec: float = 0.40,
    base_seed: int = 2026,
    asr=None,
    asr_rerank_top_k: int = 2,
    nominal_wps: float = 4.25,
) -> tuple[np.ndarray, dict[str, Any], list[dict[str, Any]], float]:
    """
    Full NaturalStoryteller synthesis pipeline for a story / episode:
      1. Paragraph-level breath-unit synthesis with Best-of-N prosody reranking
      2. Graceful -42 dBFS edge trimming + 28 ms equal-power cosine crossfade stitching
      3. Warm Intimate Studio Radio Mastering (48 kHz, -16 LUFS, LRA=10, -54 dBFS room tone)
    Returns (master_wav, hygiene_dict, unit_logs, gen_sec).
    """
    import time

    unit_wavs: list[tuple[np.ndarray, float]] = []
    unit_logs: list[dict[str, Any]] = []
    t0 = time.perf_counter()

    for ui, unit in enumerate(units):
        w, u_meta = synthesize_breath_unit_best_of_n(
            tts,
            unit.text,
            voice=voice,
            cfg=cfg,
            base_seed=base_seed + ui * 313,
            asr=asr,
            asr_rerank_top_k=asr_rerank_top_k,
            nominal_wps=nominal_wps,
        )
        u_meta["unit_idx"] = ui
        u_meta["chars"] = len(unit.text)
        u_meta["pause_after_sec"] = unit.pause_after_sec
        u_meta["is_scene_break"] = unit.is_scene_break
        unit_wavs.append((w, unit.pause_after_sec))
        unit_logs.append(u_meta)

    gen_sec = time.perf_counter() - t0
    stitched = stitch_breath_units_smooth(unit_wavs, SR, lead_in_sec=lead_in_sec, fade_ms=28.0)
    hygiene = master_warm_intimate_48k(
        stitched,
        out_clean_wav,
        tmp_dir,
        ffmpeg_exe,
        room_tone_dbfs=-54.0,
        seed=base_seed,
    )
    wav, _ = sf.read(str(out_clean_wav), dtype="float32", always_2d=False)
    return np.asarray(wav, dtype=np.float32).reshape(-1), hygiene, unit_logs, gen_sec


def evaluate_clean_wav_with_whisper(
    wav: np.ndarray,
    reference_text: str,
    asr,
    sr: int = SR,
) -> dict[str, Any]:
    """Run Whisper small Vietnamese ASR evaluation returning raw & digit-normalized WER/CER."""
    wav16 = soxr.resample(wav, sr, 16_000, quality="HQ").astype(np.float32)
    segs, _ = asr.transcribe(wav16, language="vi", beam_size=5, vad_filter=True, condition_on_previous_text=False)
    hyp = " ".join(s.text.strip() for s in segs).strip()
    ref_raw = norm_for_wer(reference_text)
    hyp_raw = norm_for_wer(hyp)
    ref_num = normalize_whisper_digits_vi(reference_text)
    hyp_num = normalize_whisper_digits_vi(hyp)
    return {
        "whisper_wer_pct": round(float(wer(ref_raw, hyp_raw)) * 100.0, 2) if ref_raw else 0.0,
        "whisper_cer_pct": round(float(cer(ref_raw, hyp_raw)) * 100.0, 2) if ref_raw else 0.0,
        "whisper_num_norm_wer_pct": round(float(wer(ref_num, hyp_num)) * 100.0, 2) if ref_num else 0.0,
        "whisper_num_norm_cer_pct": round(float(cer(ref_num, hyp_num)) * 100.0, 2) if ref_num else 0.0,
        "asr_hyp": hyp,
    }
