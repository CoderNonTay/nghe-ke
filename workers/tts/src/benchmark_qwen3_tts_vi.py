"""
Nghe Ke — Head-to-Head Human Naturalness Benchmark (v6) on RTX 2080 Super:
  1. `g-group-ai-lab/gwen-tts-0.6B` (MIT, Qwen3-TTS 0.6B trained on 1,000h natural Vietnamese)
  2. `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` (Apache-2.0, Qwen3-TTS 1.7B Vietnamese fine-tune, 14x larger than VieNeu-TTS!)

CRITICAL ZERO-ROBOTICS RULES:
  - ZERO `librosa.effects.pitch_shift` (no phase-vocoder metallic artifacts!)
  - ZERO `aecho` comb-filter (no tin-can echo!)
  - ZERO synthetic sine-wave drones!
  - Evaluates Whisper WER/CER, natural WPM, F0 median/std, pitch jitter smoothness, RTF, and VRAM.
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

    # Natural pitch & frame-to-frame pitch jitter (phase-vocoder / robotic voices spike jitter!)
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
        # Local pitch smoothness: median |delta f0| in semitones between adjacent voiced frames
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
    print("=== LOADING REFERENCE HUMAN VOICES (MIT OPEN LICENSE) ===", flush=True)
    ref_info_path = hf_hub_download("g-group-ai-lab/gwen-tts-0.6B", "data/ref_info.json")
    ref_info = json.loads(Path(ref_info_path).read_text(encoding="utf-8"))
    print("  Available MIT ref keys:", [k for k in ref_info.keys() if not k.startswith("nsnd_")], flush=True)

    # Use clean non-celebrity MIT-licensed human studio refs: `my_van` (warm calm female) & `khanh_toan` (deep male)
    refs = []
    for key in ("my_van", "khanh_toan"):
        entry = ref_info[key]
        wav_path = hf_hub_download("g-group-ai-lab/gwen-tts-0.6B", entry["audio_path"])
        refs.append({"id": key, "name": entry["name"], "wav": wav_path, "text": entry["text"]})
        print(f"  Ref [{key}] {entry['name']}: {wav_path} | text={entry['text'][:60]}...", flush=True)

    # Also include our local CC-BY-4.0 slow narrator clip from nam_ke_chuyen_radio_slow
    slow_wav = Path("/mnt/d/nghe-ke-ml/datasets/tts/nam_ke_chuyen_radio_slow/ref_narrator.wav")
    slow_txt = Path("/mnt/d/nghe-ke-ml/datasets/tts/nam_ke_chuyen_radio_slow/ref_narrator.txt")
    if slow_wav.is_file() and slow_txt.is_file():
        refs.append({
            "id": "nam_slow_ccby",
            "name": "Nam Trầm (CC-BY)",
            "wav": str(slow_wav),
            "text": slow_txt.read_text(encoding="utf-8").strip(),
        })
        print(f"  Ref [nam_slow_ccby]: {slow_wav}", flush=True)

    whisper = WhisperModel(
        "small",
        device="cpu",
        compute_type="int8",
        download_root="/mnt/d/nghe-ke-ml/hf_cache/hub",
    )

    models_to_test = [
        {
            "tag": "gwen_tts_06b",
            "repo": "g-group-ai-lab/gwen-tts-0.6B",
            "gen_cfg": dict(
                temperature=0.35,
                top_k=20,
                top_p=0.9,
                max_new_tokens=2048,
                repetition_penalty=1.6,
                subtalker_do_sample=True,
                subtalker_temperature=0.15,
                subtalker_top_k=20,
                subtalker_top_p=1.0,
            ),
        },
        {
            "tag": "qwen3_tts_17b_vi",
            "repo": "beyoru/Qwen3-TTS-12Hz-1.7B-Vi",
            "gen_cfg": dict(
                temperature=0.55,
                top_k=30,
                top_p=0.92,
                max_new_tokens=2048,
                repetition_penalty=1.25,
                subtalker_do_sample=True,
                subtalker_temperature=0.25,
                subtalker_top_k=25,
                subtalker_top_p=0.95,
            ),
        },
    ]

    report: list[dict[str, Any]] = []
    for spec in models_to_test:
        print(f"\n=== BENCHMARKING {spec['repo']} (CUDA bfloat16 sdpa) ===", flush=True)
        t_load = time.perf_counter()
        model = None
        for dtype_name, dtype_val, attn_impl in (
            ("bfloat16", torch.bfloat16, "sdpa"),
            ("bfloat16", torch.bfloat16, "eager"),
            ("float32", torch.float32, "sdpa"),
        ):
            try:
                model = Qwen3TTSModel.from_pretrained(
                    spec["repo"],
                    device_map="cuda:0",
                    dtype=dtype_val,
                    attn_implementation=attn_impl,
                )
                print(f"  Using dtype={dtype_name} attn={attn_impl}", flush=True)
                break
            except Exception as exc:
                print(f"  [WARN] {dtype_name}/{attn_impl} failed ({exc}), trying next...", flush=True)
                gc.collect()
                torch.cuda.empty_cache()
        if model is None:
            print(f"  [ERROR] Could not load {spec['repo']}", flush=True)
            continue

        vram_mb = torch.cuda.memory_allocated() / (1024 * 1024)
        print(f"  Loaded in {time.perf_counter() - t_load:.1f}s | VRAM={vram_mb:.0f} MiB", flush=True)

        for r in refs:
            try:
                torch.manual_seed(42)
                torch.cuda.manual_seed_all(42)
                t0 = time.perf_counter()
                wavs, sr = model.generate_voice_clone(
                    text=TEST_PASSAGE,
                    language="Vietnamese",
                    ref_audio=r["wav"],
                    ref_text=r["text"],
                    **spec["gen_cfg"],
                )
                dt = time.perf_counter() - t0
                wav = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
                out_p = OUT_DIR / f"{spec['tag']}_{r['id']}.wav"
                sf.write(str(out_p), wav, sr, subtype="PCM_16")
                m = measure_naturalness(wav, sr, TEST_PASSAGE, whisper)
                m["rtf"] = round(dt / max(m["dur_sec"], 0.1), 3)
                m["gen_sec"] = round(dt, 2)
                m["vram_mb"] = round(vram_mb, 0)
                m["model"] = spec["tag"]
                m["ref"] = r["id"]
                m["file"] = str(out_p)
                report.append(m)
                print(
                    f"  [{spec['tag']:16s} | {r['id']:13s}] dur={m['dur_sec']:5.1f}s RTF={m['rtf']:.2f} | "
                    f"WER={m['wer_pct']:5.2f}% CER={m['cer_pct']:5.2f}% | WPM={m['wpm']:5.1f} | "
                    f"F0={m['f0_med_hz']:5.1f}Hz std={m['f0_std_st']:.2f}st jitter={m['pitch_jitter_st']:.4f}st",
                    flush=True,
                )
            except Exception as exc:
                print(f"  [ERROR] {spec['tag']} | {r['id']} failed: {exc}", flush=True)

        del model
        gc.collect()
        torch.cuda.empty_cache()

    (OUT_DIR / "benchmark_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"\n[DONE] Saved benchmark -> {OUT_DIR / 'benchmark_report.json'}", flush=True)


if __name__ == "__main__":
    main()
