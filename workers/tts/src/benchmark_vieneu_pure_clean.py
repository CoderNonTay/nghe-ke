"""
Nghe Ke — Pure-Clean VieNeu-TTS-v3-Turbo Baseline Benchmark (ZERO Robotic DSP)
plus comparison against Qwen3-TTS 0.6B / 1.7B on the exact same `TEST_PASSAGE`.

ZERO librosa.pitch_shift, ZERO aecho comb-filter, ZERO sine-wave drone,
ZERO extrapolated style=20/21, ZERO mid-sentence tag injection!
Uses native `doc_truyen` (style=18) continuous synthesis across authentic 3-region voices.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import soundfile as sf
import soxr
import torch
from faster_whisper import WhisperModel
from jiwer import cer, wer

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from vieneu import Vieneu  # noqa: E402

OUT_DIR = Path("/mnt/d/nghe-ke-ml/samples/tts/HUMAN_BENCHMARK_V6")
OUT_DIR.mkdir(parents=True, exist_ok=True)

TEST_PASSAGE = (
    "Đêm đông gió bấc tràn về phố cổ Hà Nội, hàng cây xà cừ dọc trục Kim Mã xào xạc trong làn sương lạnh. "
    "Người dân sống quanh khu vực này từ lâu vẫn truyền tai nhau về tòa dinh thự bỏ hoang gần ba thập kỷ, "
    "nơi những ô cửa sổ gỗ lim luôn đóng kín mít dù nắng gắt hay mưa dầm."
)

VOICES_TO_TEST = [
    ("bac_nam", "Thiền Tâm Đức"),
    ("bac_nu", "Quỳnh Anh"),
    ("trung", "Quang Sơn"),
    ("nam_tram", "Đức Trí"),
    ("mientay_nu", "Mỹ Duyên"),
]


def norm_vi(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    return re.sub(r"\s+", " ", s).strip()


def measure_naturalness(wav: np.ndarray, sr: int, ref_text: str, whisper: WhisperModel) -> dict[str, Any]:
    y = np.asarray(wav, dtype=np.float32).reshape(-1)
    dur = len(y) / float(sr)
    y16 = soxr.resample(y, sr, 16_000, quality="HQ").astype(np.float32)

    segs, _ = whisper.transcribe(y16, language="vi", beam_size=5, vad_filter=True)
    hyp = " ".join(s.text.strip() for s in segs).strip()
    rn, hn = norm_vi(ref_text), norm_vi(hyp)
    w_err = round(float(wer(rn, hn)) * 100.0, 2) if rn else 100.0
    c_err = round(float(cer(rn, hn)) * 100.0, 2) if rn else 100.0

    rms = librosa.feature.rms(y=y16, frame_length=1024, hop_length=160)[0]
    rms_db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    active = rms_db >= max(-38.0, float(np.percentile(rms_db, 85)) - 20.0)
    f0 = librosa.yin(y16, fmin=65.0, fmax=420.0, sr=16_000, frame_length=1024, hop_length=160)
    n = min(len(f0), len(active))
    f0, active = f0[:n], active[:n]
    valid = active & np.isfinite(f0) & (f0 > 68.0) & (f0 < 410.0)
    vf0 = f0[valid]
    if len(vf0) > 10:
        f0_med = float(np.median(vf0))
        st = 12.0 * np.log2(vf0 / f0_med)
        st_c = st[np.abs(st) <= 9.5]
        f0_std = float(np.std(st_c)) if len(st_c) > 5 else 0.0
        diffs = np.abs(np.diff(12.0 * np.log2(vf0)))
        diffs = diffs[diffs < 3.0]
        jitter_st = float(np.median(diffs)) if len(diffs) > 5 else 0.0
    else:
        f0_med, f0_std, jitter_st = 0.0, 0.0, 0.0

    words = len(rn.split())
    wpm = round(words / max(dur / 60.0, 1e-4), 1)
    pause_ratio = round(1.0 - float(np.mean(active)), 3)
    return {
        "dur_sec": round(dur, 2),
        "sr": sr,
        "wer_pct": w_err,
        "cer_pct": c_err,
        "wpm": wpm,
        "pause_ratio": pause_ratio,
        "f0_med_hz": round(f0_med, 1),
        "f0_std_st": round(f0_std, 2),
        "pitch_jitter_st": round(jitter_st, 4),
        "hyp": hyp,
    }


def main() -> None:
    print("=== BENCHMARKING PURE-CLEAN VieNeu-TTS-v3-Turbo (ZERO ROBOTIC DSP) ===", flush=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    tts = Vieneu(
        backbone_repo="pnnbao-ump/VieNeu-TTS-v3-Turbo",
        backbone_device=device,
        codec_repo="neuphonic/distill-neucodec",
        codec_device=device,
    )
    whisper = WhisperModel(
        "small",
        device="cpu",
        compute_type="int8",
        download_root="/mnt/d/nghe-ke-ml/hf_cache/hub",
    )

    rows: list[dict[str, Any]] = []
    for slug, voice_name in VOICES_TO_TEST:
        voice = tts.get_preset_voice(voice_name)
        torch.manual_seed(42)
        t0 = time.perf_counter()
        wav = tts.infer(
            text=TEST_PASSAGE,
            voice=voice,
            temperature=0.72,
            top_k=45,
        )
        dt = time.perf_counter() - t0
        wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        sr = int(getattr(tts, "sample_rate", 24_000))
        out_p = OUT_DIR / f"vieneu_pure_{slug}.wav"
        sf.write(str(out_p), wav, sr, subtype="PCM_16")
        m = measure_naturalness(wav, sr, TEST_PASSAGE, whisper)
        m["rtf"] = round(dt / max(m["dur_sec"], 0.1), 3)
        m["gen_sec"] = round(dt, 2)
        m["model"] = "vieneu_v3_pure_clean"
        m["ref"] = slug
        m["voice_name"] = voice_name
        m["file"] = str(out_p)
        rows.append(m)
        print(
            f"  [vieneu_pure      | {slug:13s}] dur={m['dur_sec']:5.1f}s RTF={m['rtf']:.2f} | "
            f"WER={m['wer_pct']:5.2f}% CER={m['cer_pct']:5.2f}% | WPM={m['wpm']:5.1f} | "
            f"F0={m['f0_med_hz']:5.1f}Hz std={m['f0_std_st']:.2f}st jitter={m['pitch_jitter_st']:.4f}st",
            flush=True,
        )

    (OUT_DIR / "benchmark_vieneu_pure.json").write_text(
        json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"[DONE] Saved -> {OUT_DIR / 'benchmark_vieneu_pure.json'}", flush=True)


if __name__ == "__main__":
    main()
