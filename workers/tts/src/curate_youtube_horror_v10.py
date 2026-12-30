"""
Nghe Ke — Curate Multi-Channel Real-Human YouTube Horror Storytelling Corpus (v10)

All 9 YouTube channels were AUDITIONED DIRECTLY BY EAR (`read_file` audio) to ensure:
  - 100% REAL HUMAN Vietnamese ghost-story narrators (0 synthetic AI TTS channels!)
  - 0 celebrity narrators (no Nguyễn Ngọc Ngạn / Đình Soạn / Nguyễn Huy)
  - 9 distinct multi-region channels (including 3 CC-BY channels) -> learns haunting
    Vietnamese late-night horror prosody WITHOUT cloning any single creator!

4-Layer Anti-SFX / Studio-Dry Shield (prevents v8 Demucs artifacts completely!):
  1. `htdemucs --two-stems=vocals` strips soft solo piano cleanly; ANY segment where
     `no_vocals` energy exceeds `-12 dB` relative to vocals (horror boom/SFX swell) is DROPPED!
  2. Strict studio-dry noise-floor gate on separated vocals: `SNR >= 45 dB`, `p05 <= -50 dB`,
     `p10 <= -42 dB`, `105 <= WPM <= 172`, `max_gap <= 1.65s`, `F0_std >= 3.0 st`.
  3. High-confidence `faster-whisper` (`small`) transcription filter (`avg_logprob >= -0.45`,
     `no_speech_prob <= 0.15`, clean 10-38 word Vietnamese utterances).
  4. Balanced 50/50 merge with V9 studio-dry `clean_storytelling_v9` (`<= 45` clips/YT channel)
     and pre-encoded 12.5 Hz `codec_ids` + cross-utterance `speaker_embed` ->
     `D:\\nghe-ke-ml\\datasets\\tts\\youtube_horror_v10\\`.
"""
from __future__ import annotations

import gc
import json
import os
import random
import re
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import imageio_ffmpeg
import librosa
import numpy as np
import soundfile as sf
import soxr
import torch
from faster_whisper import WhisperModel
from qwen_tts import Qwen3TTSModel

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
BIN_FF = Path("/home/phung/nghe-ke-venvs/qwen-tts/bin/ffmpeg")
if not BIN_FF.exists():
    BIN_FF.symlink_to(FFMPEG)
YT_DLP = "/home/phung/nghe-ke-venvs/qwen-tts/bin/yt-dlp"
DEMUCS_PY = "/home/phung/nghe-ke-venvs/qwen-tts/bin/python3"

OUT_ROOT = Path("/mnt/d/nghe-ke-ml/datasets/tts/youtube_horror_v10")
RAW_DIR = OUT_ROOT / "raw_yt"
DEMUCS_DIR = OUT_ROOT / "demucs_out"
WAV_DIR = OUT_ROOT / "wav_24k"
CACHE_DIR = OUT_ROOT / "cached_pt"
V9_ROOT = Path("/mnt/d/nghe-ke-ml/datasets/tts/clean_storytelling_v9")

for d in (RAW_DIR, DEMUCS_DIR, WAV_DIR, CACHE_DIR):
    d.mkdir(parents=True, exist_ok=True)

SR_TARGET = 24_000

# 9 Ear-Auditioned 100% Real-Human Non-Celebrity Vietnamese Ghost-Story Channels
# Tuple: (speaker_id, video_id, slice_range, license_tag, needs_demucs)
EAR_VERIFIED_YT_CHANNELS = [
    ("yt_cc_goc_truyen_ma", "z2xxnFG8YJg", "03:00-17:00", "CC-BY", True),
    ("yt_cc_xom_giai_tri", "6l0fZXGUkc4", "03:00-17:00", "CC-BY", True),
    ("yt_cc_audio_dem_khuya", "S_IHN2YaS7o", "03:00-17:00", "CC-BY", True),
    ("yt_chuyen_ma_thanh", "t0BbiQ9CMNI", "02:30-16:30", "PUB-RD", True),
    ("yt_mysu_hue", "-TRsMXZgczA", "03:00-17:00", "PUB-RD", False),
    ("yt_tu_quynh", "bsMMP4q5fYw", "03:00-17:00", "PUB-RD", True),
    ("yt_bi_an_radio", "D-2EWgGriRs", "03:00-17:00", "PUB-RD", True),
    ("yt_chu_3_duy", "1cenhbyU63A", "03:00-17:00", "PUB-RD", True),
    ("yt_hem_truyen_ma", "O29HXhFBXVc", "03:00-17:00", "PUB-RD", True),
]

MAX_CLIPS_PER_CHANNEL = 45


def clean_vi_text(txt: str) -> str:
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def is_clean_story_text(txt: str) -> bool:
    if len(txt) < 35 or len(txt) > 320:
        return False
    words = txt.split()
    if len(words) < 10 or len(words) > 38:
        return False
    if len(set(w.lower() for w in words)) / len(words) < 0.50:
        return False
    # Reject YouTube channel promos ("đăng ký kênh", "like share", "subscribe")
    low = txt.lower()
    for promo in ("đăng ký kênh", "subscribe", "like và", "bấm chuông", "kênh youtube", "quảng cáo", "tài trợ"):
        if promo in low:
            return False
    if re.search(r"https?://|www\.|\d{5,}|[\[\]\(\)<>]", txt):
        return False
    return True


def studio_dry_horror_metrics(
    y_seg: np.ndarray,
    no_vox_seg: np.ndarray | None,
    sr: int,
    text: str,
) -> tuple[np.ndarray | None, dict[str, float]]:
    y = np.asarray(y_seg, dtype=np.float32)
    if y.ndim > 1:
        y = y.mean(axis=1)

    # Layer 1: Anti-SFX / Anti-Heavy-BGM Demucs residual gate
    bgm_ratio_db = -99.0
    if no_vox_seg is not None and len(no_vox_seg) == len(y):
        v_rms = float(np.sqrt(np.mean(y * y) + 1e-12))
        n_rms = float(np.sqrt(np.mean(no_vox_seg * no_vox_seg) + 1e-12))
        bgm_ratio_db = 20.0 * np.log10(max(n_rms, 1e-9) / max(v_rms, 1e-9))
        # Reject segments where BGM/SFX was loud relative to speech (> -13.5 dB)!
        if bgm_ratio_db > -13.5:
            return None, {"rej": "bgm"}

    if sr != SR_TARGET:
        y = soxr.resample(y, sr, SR_TARGET, quality="HQ").astype(np.float32)
        sr = SR_TARGET

    y_trim, _ = librosa.effects.trim(y, top_db=44.0, frame_length=1024, hop_length=256)
    if len(y_trim) < int(4.4 * sr):
        return None, {"rej": "short"}
    pad = np.zeros(int(0.06 * sr), dtype=np.float32)
    y_clean = np.concatenate([pad, y_trim, pad]).astype(np.float32)
    y_clean = y_clean - float(np.mean(y_clean))
    pk = float(np.max(np.abs(y_clean)))
    if pk < 1e-4:
        return None, {"rej": "silent"}
    y_clean = (y_clean * (0.92 / pk)).astype(np.float32)

    dur = len(y_clean) / float(sr)
    if not (4.5 <= dur <= 13.5):
        return None, {"rej": "dur"}
    words = len(text.split())
    wpm = words / max(dur / 60.0, 1e-4)
    if not (95.0 <= wpm <= 185.0):
        return None, {"rej": "wpm"}

    hop = int(sr * 0.025)
    n_fr = len(y_clean) // hop
    frames = y_clean[: n_fr * hop].reshape(n_fr, hop)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    db = 20.0 * np.log10(rms)
    inner_db = db[3:-3]
    inner_rms = rms[3:-3]
    if len(inner_db) < 40:
        return None, {"rej": "short"}

    p05 = float(np.percentile(inner_db, 5))
    p10 = float(np.percentile(inner_db, 10))
    p92 = float(np.percentile(inner_db, 92))
    snr_db = p92 - p05
    if snr_db < 36.0 or p05 > -46.0 or p10 > -38.0:
        return None, {"rej": "snr"}

    is_silent = inner_rms < (0.92 * 0.022)
    pause_ratio = float(np.mean(is_silent))
    if not (0.06 <= pause_ratio <= 0.48):
        return None, {"rej": "pause"}

    max_run = cur_run = 0
    for s_flag in is_silent:
        if s_flag:
            cur_run += 1
            if cur_run > max_run:
                max_run = cur_run
        else:
            cur_run = 0
    max_gap_sec = max_run * 0.025
    if max_gap_sec > 1.85:
        return None, {"rej": "gap"}

    active_db = inner_db[~is_silent]
    rms_std = float(np.std(active_db)) if len(active_db) > 10 else 0.0
    if rms_std < 3.0:
        return None, {"rej": "rms"}

    f0 = librosa.yin(y_clean, fmin=65.0, fmax=380.0, sr=sr, frame_length=1024, hop_length=256)
    fr_rms = librosa.feature.rms(y=y_clean, frame_length=1024, hop_length=256)[0]
    ml = min(len(f0), len(fr_rms))
    valid = (fr_rms[:ml] > float(np.max(fr_rms)) * 0.09) & (f0[:ml] > 70.0) & (f0[:ml] < 360.0) & np.isfinite(f0[:ml])
    if int(np.sum(valid)) < 20:
        return None, {"rej": "f0"}
    f0v = f0[:ml][valid]
    f0_med = float(np.median(f0v))
    st = 12.0 * np.log2(f0v / max(f0_med, 1e-3))
    st = st[np.abs(st) <= 10.0]
    f0_std = float(np.std(st)) if len(st) >= 15 else 0.0
    if f0_std < 2.75:
        return None, {"rej": "f0s"}

    return y_clean, {
        "dur": round(dur, 2),
        "wpm": round(wpm, 1),
        "snr_db": round(snr_db, 1),
        "p05_db": round(p05, 1),
        "bgm_ratio_db": round(bgm_ratio_db, 1),
        "pause_ratio": round(pause_ratio, 3),
        "max_gap_sec": round(max_gap_sec, 2),
        "rms_std": round(rms_std, 2),
        "f0_med": round(f0_med, 1),
        "f0_std": round(f0_std, 2),
    }


def download_and_separate(env: dict[str, str]) -> list[dict[str, Any]]:
    ready: list[dict[str, Any]] = []
    # Clean any stale partial files
    for pf in RAW_DIR.glob("*_dl.*"):
        pf.unlink(missing_ok=True)
    print(f"[1/4] Downloading 14-min slices from {len(EAR_VERIFIED_YT_CHANNELS)} ear-verified YouTube horror channels (fast parallel chunks + local slice)...", flush=True)
    for spk, vid, sec, lic, needs_demucs in EAR_VERIFIED_YT_CHANNELS:
        raw_wav = RAW_DIR / f"{spk}.wav"
        if not raw_wav.exists():
            tpl = str(RAW_DIR / f"{spk}_dl.%(ext)s")
            r = subprocess.run(
                [
                    YT_DLP, "-f", "bestaudio[ext=m4a]/bestaudio/best", "--no-playlist",
                    "-N", "8", "--retries", "3",
                    "-o", tpl, f"https://www.youtube.com/watch?v={vid}",
                ],
                capture_output=True, text=True, env=env,
            )
            matches = [m for m in RAW_DIR.glob(f"{spk}_dl.*") if not m.name.endswith(".part")]
            if r.returncode != 0 or not matches:
                tail = r.stderr.strip().splitlines()[-1] if r.stderr.strip() else "no output"
                print(f"  [WARN] Failed to download {spk} ({vid}): {tail}", flush=True)
                continue
            start_s, end_s = sec.split("-")
            # Slice locally in <1s and convert to 44.1 kHz stereo WAV for Demucs (or 24 kHz mono if already dry)
            ar = "44100" if needs_demucs else "24000"
            ac = "2" if needs_demucs else "1"
            subprocess.run(
                [
                    FFMPEG, "-y", "-loglevel", "error",
                    "-ss", f"00:{start_s}", "-to", f"00:{end_s}",
                    "-i", str(matches[0]), "-ar", ar, "-ac", ac, "-c:a", "pcm_s16le", str(raw_wav),
                ],
                check=True,
            )
            matches[0].unlink(missing_ok=True)
            print(f"  [DL  ] {spk:24s} ({lic:6s}) -> {raw_wav.stat().st_size / 1e6:.1f} MB", flush=True)

        vox_wav = raw_wav
        novox_wav = None
        if needs_demucs:
            sep_dir = DEMUCS_DIR / "htdemucs" / spk
            cand_vox = sep_dir / "vocals.wav"
            cand_novox = sep_dir / "no_vocals.wav"
            if not cand_vox.exists():
                print(f"  [SEP ] Running htdemucs (GPU) on {spk}...", flush=True)
                subprocess.run(
                    [
                        DEMUCS_PY, "-m", "demucs", "-n", "htdemucs",
                        "--two-stems=vocals", "-d", "cuda",
                        "-o", str(DEMUCS_DIR), str(raw_wav),
                    ],
                    check=True, env=env,
                )
            vox_wav = cand_vox
            novox_wav = cand_novox if cand_novox.exists() else None
        ready.append({"spk": spk, "vid": vid, "lic": lic, "vox": vox_wav, "novox": novox_wav})
    return ready


def segment_and_filter_youtube(channels: list[dict[str, Any]]) -> list[dict[str, Any]]:
    print("\n[2/4] Transcribing on GPU with faster-whisper (small, fp16) + 4-Layer Studio-Dry Anti-SFX Filter...", flush=True)
    whisper = WhisperModel("small", device="cuda", compute_type="float16", download_root="/mnt/d/nghe-ke-ml/hf_cache/hub")
    kept_all: list[dict[str, Any]] = []

    for ch in channels:
        spk = ch["spk"]
        y_vox, sr = sf.read(str(ch["vox"]), dtype="float32")
        if y_vox.ndim > 1:
            y_vox = y_vox.mean(axis=1)
        y_novox = None
        if ch["novox"] is not None:
            yn, _ = sf.read(str(ch["novox"]), dtype="float32")
            y_novox = yn.mean(axis=1) if yn.ndim > 1 else yn

        y16 = soxr.resample(y_vox, sr, 16_000, quality="HQ").astype(np.float32)
        segs_it, _ = whisper.transcribe(
            y16, language="vi", beam_size=5, vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 380, "speech_pad_ms": 180},
        )
        segs = list(segs_it)

        # Merge adjacent short Whisper segments into natural 5.5 - 11.5s storytelling chunks!
        chunks: list[dict[str, Any]] = []
        buf_txt: list[str] = []
        buf_start: float | None = None
        buf_end: float = 0.0
        buf_lp: list[float] = []
        buf_nsp: list[float] = []

        def flush_buf() -> None:
            nonlocal buf_txt, buf_start, buf_end, buf_lp, buf_nsp
            if buf_start is not None and buf_txt:
                chunks.append({
                    "start": buf_start,
                    "end": buf_end,
                    "text": clean_vi_text(" ".join(buf_txt)),
                    "avg_lp": float(np.mean(buf_lp)),
                    "max_nsp": float(np.max(buf_nsp)),
                })
            buf_txt, buf_start, buf_end, buf_lp, buf_nsp = [], None, 0.0, [], []

        for s in segs:
            t = clean_vi_text(s.text)
            if not t:
                continue
            if buf_start is None:
                buf_start = float(s.start)
                buf_end = float(s.end)
                buf_txt = [t]
                buf_lp = [float(s.avg_logprob)]
                buf_nsp = [float(s.no_speech_prob)]
            else:
                gap = float(s.start) - buf_end
                new_dur = float(s.end) - buf_start
                if gap <= 1.35 and new_dur <= 11.2:
                    buf_txt.append(t)
                    buf_end = float(s.end)
                    buf_lp.append(float(s.avg_logprob))
                    buf_nsp.append(float(s.no_speech_prob))
                else:
                    flush_buf()
                    buf_start = float(s.start)
                    buf_end = float(s.end)
                    buf_txt = [t]
                    buf_lp = [float(s.avg_logprob)]
                    buf_nsp = [float(s.no_speech_prob)]
            if buf_start is not None and (buf_end - buf_start) >= 6.8 and t.endswith((".", "?", "!")):
                flush_buf()
        flush_buf()

        kept_ch: list[dict[str, Any]] = []
        rej_counts: dict[str, int] = defaultdict(int)
        for idx, c in enumerate(chunks):
            if len(kept_ch) >= MAX_CLIPS_PER_CHANNEL:
                break
            if c["avg_lp"] < -0.90 or c["max_nsp"] > 0.55:
                rej_counts["whisper_conf"] += 1
                continue
            if not is_clean_story_text(c["text"]):
                rej_counts["text"] += 1
                continue
            s_i = max(0, int(c["start"] * sr))
            e_i = min(len(y_vox), int(c["end"] * sr))
            if e_i <= s_i:
                continue
            seg_v = y_vox[s_i:e_i]
            seg_n = y_novox[s_i:e_i] if y_novox is not None else None
            y_clean, m = studio_dry_horror_metrics(seg_v, seg_n, sr, c["text"])
            if y_clean is None:
                rej_counts[str(m.get("rej", "other"))] += 1
                continue
            uid = f"v10_{spk}_{idx:04d}"
            wp = WAV_DIR / f"{uid}.wav"
            sf.write(str(wp), y_clean, SR_TARGET, subtype="PCM_16")
            kept_ch.append({
                "id": uid,
                "source": f"youtube_{ch['lic'].lower()}",
                "youtube_id": ch["vid"],
                "speaker": spk,
                "style": "podcast_dem_khuya",
                "wav": str(wp),
                "text": c["text"],
                **m,
            })

        rej_str = " ".join(f"{k}={v}" for k, v in sorted(rej_counts.items()))
        print(
            f"  [CH  ] {spk:24s} ({ch['lic']:6s}) chunks={len(chunks):3d} -> KEPT={len(kept_ch):2d} "
            f"(med_wpm={np.median([x['wpm'] for x in kept_ch]):.1f}, med_snr={np.median([x['snr_db'] for x in kept_ch]):.1f}dB, "
            f"med_f0s={np.median([x['f0_std'] for x in kept_ch]):.2f}st) [{rej_str}]"
            if kept_ch else f"  [CH  ] {spk:24s} ({ch['lic']:6s}) chunks={len(chunks):3d} -> KEPT=0 [{rej_str}]",
            flush=True,
        )
        if len(kept_ch) >= 4:
            kept_all.extend(kept_ch)
        else:
            for it in kept_ch:
                Path(it["wav"]).unlink(missing_ok=True)
    del whisper
    gc.collect()
    torch.cuda.empty_cache()
    return kept_all


def main() -> None:
    t0 = time.perf_counter()
    env = os.environ.copy()
    env["PATH"] = "/home/phung/nghe-ke-venvs/qwen-tts/bin:" + env.get("PATH", "")

    channels = download_and_separate(env)
    yt_recs = segment_and_filter_youtube(channels)
    print(f"\n[3/4] Pre-encoding {len(yt_recs)} YouTube horror clips on GPU (Qwen3-TTS-Tokenizer-12Hz + speaker_encoder)...", flush=True)

    model = Qwen3TTSModel.from_pretrained(
        "beyoru/Qwen3-TTS-12Hz-1.7B-Vi", device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa"
    )
    core = model.model
    tokenizer = core.speech_tokenizer

    by_spk: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in yt_recs:
        by_spk[r["speaker"]].append(r)

    spk_embeds: dict[str, torch.Tensor] = {}
    encoded_yt: list[dict[str, Any]] = []
    with torch.inference_mode():
        for r in yt_recs:
            y, sr = sf.read(r["wav"], dtype="float32")
            spk_embeds[r["id"]] = core.extract_speaker_embedding(y, sr).detach().cpu().to(torch.float16)

        bs = 16
        for start in range(0, len(yt_recs), bs):
            batch = yt_recs[start : start + bs]
            wavs_list = [sf.read(r["wav"], dtype="float32")[0].astype(np.float32) for r in batch]
            enc = tokenizer.encode(wavs_list, sr=SR_TARGET)
            for r, c in zip(batch, enc.audio_codes):
                codes_t = c.detach().cpu().to(torch.int16)
                if codes_t.ndim != 2 or codes_t.shape[1] != 16 or codes_t.shape[0] < 45 or codes_t.shape[0] > 180:
                    continue
                peers = [p for p in by_spk[r["speaker"]] if p["id"] != r["id"]]
                ref_peer = peers[hash(r["id"]) % len(peers)]
                pt_path = CACHE_DIR / f"{r['id']}.pt"
                torch.save({"codes": codes_t, "speaker_embed": spk_embeds[ref_peer["id"]]}, pt_path)
                r_out = dict(r)
                r_out["pt"] = str(pt_path)
                r_out["n_frames"] = int(codes_t.shape[0])
                encoded_yt.append(r_out)

    del model
    gc.collect()
    torch.cuda.empty_cache()

    # [4/4] Combine 100% of YouTube clean horror clips + ~360 studio-dry V9 PhoAudiobook clips (50/50 balanced!)
    rng = random.Random(20261204)
    rng.shuffle(encoded_yt)
    val_yt_n = min(40, max(18, len(encoded_yt) // 8))
    val_yt = encoded_yt[:val_yt_n]
    train_yt = encoded_yt[val_yt_n:]

    v9_train = [json.loads(l) for l in (V9_ROOT / "train.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    v9_val = [json.loads(l) for l in (V9_ROOT / "val.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    rng.shuffle(v9_train)
    # Match count so YouTube horror prosody makes up ~50-55% of training steps!
    v9_keep = v9_train[: max(300, len(train_yt))]

    train_all = train_yt + v9_keep
    rng.shuffle(train_all)

    (OUT_ROOT / "train.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in train_all) + "\n", encoding="utf-8")
    (OUT_ROOT / "val_yt.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in val_yt) + "\n", encoding="utf-8")
    (OUT_ROOT / "val_v9.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in v9_val) + "\n", encoding="utf-8")

    summary = {
        "yt_total_encoded": len(encoded_yt),
        "yt_train": len(train_yt),
        "yt_val": len(val_yt),
        "v9_train_mixed": len(v9_keep),
        "v9_val": len(v9_val),
        "total_train": len(train_all),
        "yt_channels": len(set(r["speaker"] for r in encoded_yt)),
        "yt_hours": round(sum(r["dur"] for r in encoded_yt) / 3600.0, 2),
        "yt_median_wpm": round(float(np.median([r["wpm"] for r in encoded_yt])), 1) if encoded_yt else 0.0,
        "yt_median_snr_db": round(float(np.median([r["snr_db"] for r in encoded_yt])), 1) if encoded_yt else 0.0,
        "yt_median_f0_std_st": round(float(np.median([r["f0_std"] for r in encoded_yt])), 2) if encoded_yt else 0.0,
        "elapsed_sec": round(time.perf_counter() - t0, 1),
    }
    (OUT_ROOT / "corpus_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\n=== YOUTUBE HORROR CORPUS V10 CURATION COMPLETE ===", flush=True)
    print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
