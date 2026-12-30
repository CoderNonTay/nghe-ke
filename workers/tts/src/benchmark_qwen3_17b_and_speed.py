"""
Test:
  1. `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` with `language="auto"` (Apache-2.0, 1.7B!)
  2. Speed test of `g-group-ai-lab/gwen-tts-0.6B` in `float32` vs `bfloat16` + batched generation on Turing RTX 2080 Super!
"""
from __future__ import annotations

import gc
import json
import os
import re
import time
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import soundfile as sf
import soxr
import torch
from faster_whisper import WhisperModel
from huggingface_hub import hf_hub_download
from jiwer import cer, wer
from qwen_tts import Qwen3TTSModel

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
OUT_DIR = Path("/mnt/d/nghe-ke-ml/samples/tts/HUMAN_BENCHMARK_V6")
OUT_DIR.mkdir(parents=True, exist_ok=True)

TEST_PASSAGE = (
    "Đêm đông gió bấc tràn về phố cổ Hà Nội, hàng cây xà cừ dọc trục Kim Mã xào xạc trong làn sương lạnh. "
    "Người dân sống quanh khu vực này từ lâu vẫn truyền tai nhau về tòa dinh thự bỏ hoang gần ba thập kỷ, "
    "nơi những ô cửa sổ gỗ lim luôn đóng kín mít dù nắng gắt hay mưa dầm."
)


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
    ref_info_path = hf_hub_download("g-group-ai-lab/gwen-tts-0.6B", "data/ref_info.json")
    ref_info = json.loads(Path(ref_info_path).read_text(encoding="utf-8"))
    refs = []
    for key in ("my_van", "khanh_toan"):
        entry = ref_info[key]
        wav_path = hf_hub_download("g-group-ai-lab/gwen-tts-0.6B", entry["audio_path"])
        refs.append({"id": key, "name": entry["name"], "wav": wav_path, "text": entry["text"]})

    whisper = WhisperModel(
        "small",
        device="cpu",
        compute_type="int8",
        download_root="/mnt/d/nghe-ke-ml/hf_cache/hub",
    )

    results: list[dict[str, Any]] = []

    # 1. Test `gwen-tts-0.6B` in native FP32 on Turing RTX 2080 Super (check speedup vs software BF16!)
    print("\n=== SPEED TEST: gwen-tts-0.6B in CUDA float32 sdpa (Turing native FP32!) ===", flush=True)
    t_load = time.perf_counter()
    m06 = Qwen3TTSModel.from_pretrained(
        "g-group-ai-lab/gwen-tts-0.6B",
        device_map="cuda:0",
        dtype=torch.float32,
        attn_implementation="sdpa",
    )
    vram_mb = torch.cuda.memory_allocated() / (1024 * 1024)
    print(f"  Loaded FP32 in {time.perf_counter() - t_load:.1f}s | VRAM={vram_mb:.0f} MiB", flush=True)
    r = refs[1]  # khanh_toan
    torch.manual_seed(42)
    t0 = time.perf_counter()
    wavs, sr = m06.generate_voice_clone(
        text=TEST_PASSAGE,
        language="Vietnamese",
        ref_audio=r["wav"],
        ref_text=r["text"],
        temperature=0.35,
        top_k=20,
        top_p=0.9,
        max_new_tokens=1024,
        repetition_penalty=1.6,
        subtalker_do_sample=True,
        subtalker_temperature=0.15,
        subtalker_top_k=20,
        subtalker_top_p=1.0,
    )
    dt = time.perf_counter() - t0
    wav = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
    out_p = OUT_DIR / "gwen_tts_06b_fp32_khanh_toan.wav"
    sf.write(str(out_p), wav, sr, subtype="PCM_16")
    met = measure_naturalness(wav, sr, TEST_PASSAGE, whisper)
    met.update(model="gwen_tts_06b_fp32", ref="khanh_toan", rtf=round(dt / max(met["dur_sec"], 0.1), 3), gen_sec=round(dt, 2), vram_mb=round(vram_mb, 0), file=str(out_p))
    results.append(met)
    print(
        f"  [gwen_06b_fp32    | khanh_toan   ] dur={met['dur_sec']:5.1f}s RTF={met['rtf']:.2f} (gen={dt:.1f}s) | "
        f"WER={met['wer_pct']:5.2f}% CER={met['cer_pct']:5.2f}% | WPM={met['wpm']:5.1f} | "
        f"F0={met['f0_med_hz']:5.1f}Hz std={met['f0_std_st']:.2f}st jitter={met['pitch_jitter_st']:.4f}st",
        flush=True,
    )
    del m06
    gc.collect()
    torch.cuda.empty_cache()

    # 2. Test `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` with `language="auto"` (Apache-2.0, 1.7B!)
    print("\n=== BENCHMARKING beyoru/Qwen3-TTS-12Hz-1.7B-Vi (language='auto', bfloat16 sdpa) ===", flush=True)
    t_load = time.perf_counter()
    m17 = Qwen3TTSModel.from_pretrained(
        "beyoru/Qwen3-TTS-12Hz-1.7B-Vi",
        device_map="cuda:0",
        dtype=torch.bfloat16,
        attn_implementation="sdpa",
    )
    vram_mb = torch.cuda.memory_allocated() / (1024 * 1024)
    print(f"  Loaded 1.7B in {time.perf_counter() - t_load:.1f}s | VRAM={vram_mb:.0f} MiB", flush=True)
    for r in refs:
        torch.manual_seed(42)
        t0 = time.perf_counter()
        wavs, sr = m17.generate_voice_clone(
            text=TEST_PASSAGE,
            language="auto",
            ref_audio=r["wav"],
            ref_text=r["text"],
            temperature=0.55,
            top_k=30,
            top_p=0.92,
            max_new_tokens=1024,
            repetition_penalty=1.25,
            subtalker_do_sample=True,
            subtalker_temperature=0.25,
            subtalker_top_k=25,
            subtalker_top_p=0.95,
        )
        dt = time.perf_counter() - t0
        wav = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
        out_p = OUT_DIR / f"qwen3_tts_17b_vi_{r['id']}.wav"
        sf.write(str(out_p), wav, sr, subtype="PCM_16")
        met = measure_naturalness(wav, sr, TEST_PASSAGE, whisper)
        met.update(model="qwen3_tts_17b_vi", ref=r["id"], rtf=round(dt / max(met["dur_sec"], 0.1), 3), gen_sec=round(dt, 2), vram_mb=round(vram_mb, 0), file=str(out_p))
        results.append(met)
        print(
            f"  [qwen3_17b_vi     | {r['id']:13s}] dur={met['dur_sec']:5.1f}s RTF={met['rtf']:.2f} (gen={dt:.1f}s) | "
            f"WER={met['wer_pct']:5.2f}% CER={met['cer_pct']:5.2f}% | WPM={met['wpm']:5.1f} | "
            f"F0={met['f0_med_hz']:5.1f}Hz std={met['f0_std_st']:.2f}st jitter={met['pitch_jitter_st']:.4f}st",
            flush=True,
        )

    del m17
    gc.collect()
    torch.cuda.empty_cache()

    (OUT_DIR / "benchmark_qwen3_17b_and_speed.json").write_text(
        json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"[DONE] Saved -> {OUT_DIR / 'benchmark_qwen3_17b_and_speed.json'}", flush=True)


if __name__ == "__main__":
    main()
