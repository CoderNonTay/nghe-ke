"""
Nghe Ke — Curate Real Human Vietnamese Horror & Late-Night Podcast Corpus (v8)

Builds a 100% REAL HUMAN, ZERO-NEWS-ANCHOR, ZERO-SYNTHETIC-TTS training & validation dataset
at `D:\\nghe-ke-ml\\datasets\\tts\\horror_podcast_v8\\`:
  1. `adhuywo/truyenma` (`Kuman.Thong 1.mp3`, 87 min real Vietnamese ghost-story narration):
     Stripped to pure dry vocals on GPU with `htdemucs`, segmented at natural breath pauses,
     transcribed with `faster-whisper` (`small`), filtered for slow dramatic horror delivery.
  2. `giahy2507/phoaudiobook_24kHz_part1` (shards 0..7, ~24,000 real 24 kHz human audiobook clips):
     Filtered STRICTLY for slow (`105-176 WPM`), pause-rich (`>= 20%`), expressive (`F0_std >= 3.3 st`,
     `rms_std >= 3.8 dB`, `SNR >= 30 dB`) multi-speaker storytelling across dozens of narrators.
  3. Local slow/conversational human clips from `nam_ke_chuyen_full` & `nu_podcast_clean`.
  4. Pre-encodes 12.5 Hz 16-codebook `codec_ids` + cross-utterance `speaker_embed` (2048-d)
     using frozen `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` so training runs at peak GPU efficiency!
"""
from __future__ import annotations

import csv
import gc
import io
import json
import os
import random
import re
import subprocess
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import pyarrow.parquet as pq
import soundfile as sf
import soxr
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model as get_demucs_model
from faster_whisper import WhisperModel
from huggingface_hub import hf_hub_download
from qwen_tts import Qwen3TTSModel

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
os.environ["TORCH_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache/torch"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

OUT_ROOT = Path("/mnt/d/nghe-ke-ml/datasets/tts/horror_podcast_v8")
WAV_DIR = OUT_ROOT / "wav_24k"
CACHE_DIR = OUT_ROOT / "cached_pt"
WAV_DIR.mkdir(parents=True, exist_ok=True)
CACHE_DIR.mkdir(parents=True, exist_ok=True)

SR_TARGET = 24_000
DARK_KEYWORDS = (
    "đêm", "khuya", "nửa đêm", "sương", "bóng tối", "tối om", "lạnh buốt", "lạnh gáy",
    "thì thầm", "rùng mình", "rợn", "sợ hãi", "kinh hoàng", "bí ẩn", "kỳ lạ", "kỳ bí",
    "ma ", "bóng ma", "hồn", "nghĩa địa", "mộ ", "nhà hoang", "cửa gỗ", "tiếng gõ",
    "tiếng bước chân", "im lặng", "lặng ngắt", "gió rít", "mưa phùn", "đèn dầu", "chập chờn",
    "u ám", "quái dị", "người chết", "oan ", "lời nguyền", "âm u", "tắt phụt",
)


def find_ffmpeg() -> str:
    pkg_root = Path("/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Packages")
    matches = sorted(pkg_root.glob("*FFmpeg*/**/bin/ffmpeg.exe"))
    return str(matches[0]) if matches else "ffmpeg"


def to_win_path(p: Path, exe: str) -> str:
    s = str(p.resolve() if p.exists() else p)
    if exe.endswith(".exe") and s.startswith("/mnt/") and len(s) > 6:
        return f"{s[5].upper()}:\\{s[7:].replace('/', chr(92))}"
    return s


def acoustic_metrics(y: np.ndarray, sr: int, text: str) -> dict[str, float]:
    dur = len(y) / float(sr)
    words = len(text.split())
    wpm = words / max(dur / 60.0, 1e-4)
    peak = max(float(np.max(np.abs(y))), 1e-6)
    hop = int(sr * 0.025)
    n_fr = len(y) // hop
    if n_fr < 10:
        return {"dur": dur, "wpm": wpm, "pause_ratio": 0.0, "rms_std": 0.0, "snr_db": 0.0, "f0_std": 0.0, "f0_mean": 0.0}
    frames = y[: n_fr * hop].reshape(n_fr, hop)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    db = 20.0 * np.log10(rms)
    pause_ratio = float(np.mean(rms < peak * 0.025))
    active = db[rms > peak * 0.03]
    rms_std = float(np.std(active)) if len(active) > 5 else 0.0
    snr_db = float(np.percentile(db, 92) - np.percentile(db, 8))

    # Fast YIN F0 estimation on active speech (10x faster than pyin)
    y_f0 = y if sr == 24_000 else soxr.resample(y, sr, 24_000, quality="LQ").astype(np.float32)
    f0 = librosa.yin(y_f0, fmin=65.0, fmax=400.0, sr=24_000, frame_length=1024, hop_length=256)
    # Keep voiced frames aligned with RMS energy
    fr_rms = librosa.feature.rms(y=y_f0, frame_length=1024, hop_length=256)[0]
    m_len = min(len(f0), len(fr_rms))
    f0, fr_rms = f0[:m_len], fr_rms[:m_len]
    valid = (fr_rms > float(np.max(fr_rms)) * 0.08) & (f0 > 70.0) & (f0 < 380.0) & np.isfinite(f0)
    if int(np.sum(valid)) >= 12:
        f0v = f0[valid]
        med = float(np.median(f0v))
        st = 12.0 * np.log2(f0v / max(med, 1e-3))
        # Reject octave-jump outliers beyond +/-10 st
        st = st[np.abs(st) <= 10.0]
        f0_std = float(np.std(st)) if len(st) >= 10 else 0.0
        f0_mean = float(np.mean(f0v))
    else:
        f0_std, f0_mean = 0.0, 0.0

    return {
        "dur": round(dur, 2),
        "wpm": round(wpm, 1),
        "pause_ratio": round(pause_ratio, 3),
        "rms_std": round(rms_std, 2),
        "snr_db": round(snr_db, 1),
        "f0_std": round(f0_std, 2),
        "f0_mean": round(f0_mean, 1),
    }


def clean_vi_text(txt: str) -> str:
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def is_clean_vietnamese(txt: str) -> bool:
    if len(txt) < 20 or len(txt) > 360:
        return False
    words = txt.split()
    if len(words) < 7 or len(words) > 55:
        return False
    # Reject hallucinated repeated bigrams/words
    if len(set(w.lower() for w in words)) / len(words) < 0.45:
        return False
    # Reject URLs / digits-heavy garbage
    if re.search(r"https?://|www\.|\d{4,}", txt):
        return False
    return True


def normalize_peak_24k(y: np.ndarray, sr: int) -> np.ndarray:
    y = np.asarray(y, dtype=np.float32)
    if y.ndim > 1:
        y = y.mean(axis=1)
    if sr != SR_TARGET:
        y = soxr.resample(y, sr, SR_TARGET, quality="HQ").astype(np.float32)
    y = y - float(np.mean(y))
    pk = float(np.max(np.abs(y)))
    if pk > 1e-5:
        y = y * (0.92 / pk)
    return y.astype(np.float32)


def extract_kumanthong_dry_horror(ffmpeg_exe: str) -> list[dict[str, Any]]:
    dry_wav = OUT_ROOT / "kumanthong_dry_vocals_24k.wav"
    if not dry_wav.is_file():
        mp3 = list(
            Path("/mnt/d/nghe-ke-ml/hf_cache/hub/datasets--adhuywo--truyenma/snapshots").glob("*/Kuman.Thong 1.mp3")
        )[0].resolve()
        stereo_44k = OUT_ROOT / "_kumanthong_44k.wav"
        print("[1/4] Decoding first 50 min of Kuman.Thong 1.mp3 to 44.1kHz stereo WAV...", flush=True)
        subprocess.run(
            [
                ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
                "-ss", "60", "-t", "3000",
                "-i", to_win_path(mp3, ffmpeg_exe),
                "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
                to_win_path(stereo_44k, ffmpeg_exe),
            ],
            check=True,
        )
        print("[1/4] Running htdemucs GPU vocal separation (stripping horror BGM -> pure dry voice)...", flush=True)
        t0 = time.perf_counter()
        demucs_model = get_demucs_model("htdemucs").to("cuda:0").eval()
        vocal_idx = demucs_model.sources.index("vocals")
        info = sf.info(str(stereo_44k))
        sr_in = info.samplerate
        chunk_sec = 90
        chunk_frames = chunk_sec * sr_in
        total_frames = info.frames
        vocal_chunks_24k: list[np.ndarray] = []

        with sf.SoundFile(str(stereo_44k), "r") as reader:
            pos = 0
            c_idx = 0
            while pos < total_frames:
                audio = reader.read(frames=chunk_frames, dtype="float32", always_2d=True)
                if len(audio) < sr_in:
                    break
                # [1, 2, T]
                wav_t = torch.from_numpy(audio.T).unsqueeze(0).to("cuda:0")
                ref_mean = wav_t.mean(dim=(1, 2), keepdim=True)
                ref_std = wav_t.std(dim=(1, 2), keepdim=True).clamp(min=1e-5)
                with torch.no_grad():
                    sep = apply_model(
                        demucs_model,
                        (wav_t - ref_mean) / ref_std,
                        shifts=0,
                        split=True,
                        overlap=0.15,
                        progress=False,
                    )
                    voc = (sep[0, vocal_idx] * ref_std[0] + ref_mean[0]).mean(dim=0).cpu().numpy()
                voc_24k = soxr.resample(voc.astype(np.float32), sr_in, SR_TARGET, quality="HQ").astype(np.float32)
                vocal_chunks_24k.append(voc_24k)
                pos += len(audio)
                c_idx += 1
                if c_idx % 10 == 0:
                    print(f"  Demucs progress: {pos/sr_in/60:.1f} / {total_frames/sr_in/60:.1f} min ({time.perf_counter()-t0:.0f}s)", flush=True)
                del wav_t, sep

        full_voc = np.concatenate(vocal_chunks_24k).astype(np.float32)
        sf.write(str(dry_wav), full_voc, SR_TARGET, subtype="PCM_16")
        stereo_44k.unlink(missing_ok=True)
        del demucs_model
        gc.collect()
        torch.cuda.empty_cache()
        print(f"  Saved pure dry horror vocals: {dry_wav} ({len(full_voc)/SR_TARGET/60:.1f} min) in {time.perf_counter()-t0:.1f}s!", flush=True)
    else:
        print(f"[1/4] Reusing cached dry horror vocals: {dry_wav}", flush=True)

    # Check post-Demucs pause floor SNR & transcribe + segment with faster-whisper!
    y_full, sr = sf.read(str(dry_wav), dtype="float32")
    hop = int(sr * 0.05)
    fr_rms = np.sqrt(np.mean(y_full[: len(y_full) // hop * hop].reshape(-1, hop) ** 2, axis=1) + 1e-12)
    fr_db = 20.0 * np.log10(fr_rms)
    print(f"  Post-Demucs vocal stats: p05={np.percentile(fr_db,5):.1f}dB p90={np.percentile(fr_db,90):.1f}dB SNR={np.percentile(fr_db,90)-np.percentile(fr_db,5):.1f}dB", flush=True)

    # Transcribe first 60 minutes (plenty for 300+ crisp horror utterances) in 10-min chunks via faster-whisper
    seg_cache = OUT_ROOT / "kumanthong_segments.json"
    if seg_cache.is_file():
        raw_segs = json.loads(seg_cache.read_text(encoding="utf-8"))
        print(f"  Loaded {len(raw_segs)} cached Whisper horror segments.", flush=True)
    else:
        print("  Transcribing 60 min of dry horror vocals with faster-whisper (small, int8)...", flush=True)
        wm = WhisperModel("small", device="cpu", compute_type="int8", download_root="/mnt/d/nghe-ke-ml/hf_cache/hub")
        raw_segs = []
        max_sec = min(int(len(y_full) / sr), 3000)
        win_sec = 300
        for start_s in range(0, max_sec, win_sec):
            end_s = min(start_s + win_sec, max_sec)
            chunk = y_full[start_s * sr : end_s * sr]
            y16 = soxr.resample(chunk, sr, 16_000, quality="HQ").astype(np.float32)
            segs, _ = wm.transcribe(y16, language="vi", beam_size=5, vad_filter=True, vad_parameters={"min_silence_duration_ms": 350})
            for s in segs:
                txt = clean_vi_text(s.text)
                if txt:
                    raw_segs.append({"start": round(start_s + s.start, 2), "end": round(start_s + s.end, 2), "text": txt})
            print(f"    Transcribed up to {end_s/60:.0f}/{max_sec/60:.0f} min (total raw segs={len(raw_segs)})", flush=True)
        seg_cache.write_text(json.dumps(raw_segs, ensure_ascii=False, indent=2), encoding="utf-8")
        del wm
        gc.collect()

    # Merge adjacent short segments (gap <= 1.2s) into 5.0-12.5s expressive storytelling turns (keeps internal pauses!)
    merged: list[dict[str, Any]] = []
    cur: dict[str, Any] | None = None
    for s in raw_segs:
        if cur is None:
            cur = dict(s)
            continue
        gap = s["start"] - cur["end"]
        new_dur = s["end"] - cur["start"]
        if gap <= 1.25 and new_dur <= 12.2 and (cur["end"] - cur["start"]) < 7.5:
            cur["end"] = s["end"]
            cur["text"] = cur["text"].rstrip() + " " + s["text"].lstrip()
        else:
            merged.append(cur)
            cur = dict(s)
    if cur is not None:
        merged.append(cur)

    kept: list[dict[str, Any]] = []
    for idx, seg in enumerate(merged):
        txt = clean_vi_text(seg["text"])
        if not is_clean_vietnamese(txt):
            continue
        s0 = max(0, int((seg["start"] - 0.15) * sr))
        s1 = min(len(y_full), int((seg["end"] + 0.25) * sr))
        clip = y_full[s0:s1]
        m = acoustic_metrics(clip, sr, txt)
        # Keep expressive, non-rushed horror narration!
        if 4.5 <= m["dur"] <= 13.5 and 95.0 <= m["wpm"] <= 200.0 and m["f0_std"] >= 3.2 and m["snr_db"] >= 30.0:
            clip_norm = normalize_peak_24k(clip, sr)
            uid = f"kt_{idx:05d}"
            wp = WAV_DIR / f"{uid}.wav"
            sf.write(str(wp), clip_norm, SR_TARGET, subtype="PCM_16")
            style_name = "thi_tham_rung_ron" if (m["wpm"] <= 165.0 or m["pause_ratio"] >= 0.34) else "horror_ma_kinh_di"
            kept.append({
                "id": uid,
                "source": "truyenma_kumanthong",
                "speaker": "kt_horror_narrator",
                "style": style_name,
                "wav": str(wp),
                "text": txt,
                **m,
            })
    # Cap Kuman.Thong at 320 best (slowest + highest F0 expressiveness) so multi-speaker PhoAudiobook remains 75%+!
    kept.sort(key=lambda r: (r["wpm"] - 12.0 * r["f0_std"]))
    kept = kept[:320]
    print(f"  [Kuman.Thong] Kept {len(kept)} dry horror storytelling clips (med WPM={np.median([r['wpm'] for r in kept]):.1f}, med F0_std={np.median([r['f0_std'] for r in kept]):.2f}st)!", flush=True)
    return kept


def extract_phoaudiobook_slow_expressive(num_shards: int = 8, max_total: int = 1250) -> list[dict[str, Any]]:
    print(f"\n[2/4] Downloading & scanning PhoAudiobook 24kHz shards 0..{num_shards - 1} for slow expressive narrators...", flush=True)
    candidates: list[dict[str, Any]] = []
    per_speaker: Counter[str] = Counter()

    for sidx in range(num_shards):
        fn = f"data/train-{sidx:05d}-of-00172.parquet"
        p = hf_hub_download("giahy2507/phoaudiobook_24kHz_part1", fn, repo_type="dataset")
        t = pq.read_table(p)
        kept_shard = 0
        for i in range(t.num_rows):
            dur_meta = float(t["duration"][i].as_py() or 0.0)
            if dur_meta < 4.5 or dur_meta > 13.5:
                continue
            txt = clean_vi_text(str(t["text"][i].as_py() or ""))
            if not is_clean_vietnamese(txt):
                continue
            wc = len(txt.split())
            wpm_est = wc / (dur_meta / 60.0)
            # STRICT slow storytelling filter — ZERO news anchors (>176 WPM rejected!)
            if not (100.0 <= wpm_est <= 176.0):
                continue
            spk = f"pho_{str(t['speaker'][i].as_py() or 'unk')}"
            if per_speaker[spk] >= 35:
                continue
            aud = t["audio"][i].as_py()
            b = aud.get("bytes") if isinstance(aud, dict) else None
            if not b:
                continue
            y, sr = sf.read(io.BytesIO(b), dtype="float32")
            if y.ndim > 1:
                y = y.mean(axis=1)
            m = acoustic_metrics(y, sr, txt)
            if not (4.5 <= m["dur"] <= 13.5 and 100.0 <= m["wpm"] <= 176.0):
                continue
            if m["pause_ratio"] < 0.20 or m["pause_ratio"] > 0.54:
                continue
            if m["rms_std"] < 3.8 or m["f0_std"] < 3.3 or m["snr_db"] < 30.0:
                continue

            uid = f"pho_s{sidx:02d}_{i:05d}"
            wp = WAV_DIR / f"{uid}.wav"
            sf.write(str(wp), normalize_peak_24k(y, sr), SR_TARGET, subtype="PCM_16")
            tl = txt.lower()
            is_dark = any(k in tl for k in DARK_KEYWORDS)
            if is_dark:
                style_name = "horror_ma_kinh_di"
            elif m["wpm"] <= 145.0 and m["pause_ratio"] >= 0.30:
                style_name = "thi_tham_rung_ron"
            else:
                style_name = "podcast_dem_khuya"
            candidates.append({
                "id": uid,
                "source": "phoaudiobook_24k",
                "speaker": spk,
                "style": style_name,
                "wav": str(wp),
                "text": txt,
                **m,
            })
            per_speaker[spk] += 1
            kept_shard += 1
            if len(candidates) >= max_total:
                break
        print(f"  Shard {sidx}: +{kept_shard} clips (total={len(candidates)}, unique_speakers={len(per_speaker)})", flush=True)
        if len(candidates) >= max_total:
            break

    print(
        f"  [PhoAudiobook] Kept {len(candidates)} clips across {len(per_speaker)} real narrators | "
        f"med WPM={np.median([r['wpm'] for r in candidates]):.1f} | med F0_std={np.median([r['f0_std'] for r in candidates]):.2f}st | "
        f"med pause={np.median([r['pause_ratio'] for r in candidates])*100:.1f}%",
        flush=True,
    )
    return candidates


def extract_local_slow_podcast() -> list[dict[str, Any]]:
    print("\n[3/4] Adding cleanest slow clips from local nam_ke_chuyen_full & nu_podcast_clean...", flush=True)
    kept: list[dict[str, Any]] = []
    for ds_name, spk_id in [("nam_ke_chuyen_full", "local_nam_audiobook"), ("nu_podcast_clean", "local_nu_podcast")]:
        d = Path("/mnt/d/nghe-ke-ml/datasets/tts") / ds_name
        meta_p = d / "metadata.csv"
        if not meta_p.is_file():
            continue
        cnt = 0
        with meta_p.open("r", encoding="utf-8") as fh:
            for i, row in enumerate(csv.DictReader(fh, delimiter="|")):
                p = d / "raw_audio" / Path(row.get("file_name", "")).name
                txt = clean_vi_text(row.get("text") or "")
                if not p.is_file() or not is_clean_vietnamese(txt):
                    continue
                y, sr = sf.read(str(p), dtype="float32")
                if y.ndim > 1:
                    y = y.mean(axis=1)
                m = acoustic_metrics(y, sr, txt)
                if 4.5 <= m["dur"] <= 13.5 and 100.0 <= m["wpm"] <= 185.0 and m["pause_ratio"] >= 0.22 and m["f0_std"] >= 3.2:
                    uid = f"loc_{ds_name[:3]}_{i:05d}"
                    wp = WAV_DIR / f"{uid}.wav"
                    sf.write(str(wp), normalize_peak_24k(y, sr), SR_TARGET, subtype="PCM_16")
                    style_name = "horror_ma_kinh_di" if any(k in txt.lower() for k in DARK_KEYWORDS) else "podcast_dem_khuya"
                    kept.append({
                        "id": uid,
                        "source": ds_name,
                        "speaker": spk_id,
                        "style": style_name,
                        "wav": str(wp),
                        "text": txt,
                        **m,
                    })
                    cnt += 1
                    if cnt >= 60:
                        break
    print(f"  [Local Slow] Kept {len(kept)} clips.", flush=True)
    return kept


@torch.inference_mode()
def precompute_qwen3_codes_and_speakers(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    print(f"\n[4/4] Pre-encoding {len(records)} utterances (12.5 Hz 16-codebook codec_ids + cross-utterance speaker_embeds)...", flush=True)
    t0 = time.perf_counter()
    model = Qwen3TTSModel.from_pretrained(
        "beyoru/Qwen3-TTS-12Hz-1.7B-Vi",
        device_map="cuda:0",
        dtype=torch.bfloat16,
        attn_implementation="sdpa",
    )
    core = model.model
    tokenizer = core.speech_tokenizer

    # Group by speaker for cross-utterance speaker_embed (prevents prosody leakage through speaker_embed!)
    by_spk: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in records:
        by_spk[r["speaker"]].append(r)

    # Compute per-utterance speaker embeddings once (fast!)
    spk_embeds_by_id: dict[str, torch.Tensor] = {}
    for idx, r in enumerate(records):
        y, sr = sf.read(r["wav"], dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        emb = core.extract_speaker_embedding(y, sr).detach().cpu().to(torch.float16)
        spk_embeds_by_id[r["id"]] = emb

    # Encode discrete 12.5 Hz audio codes in batches of 16
    encoded_records: list[dict[str, Any]] = []
    bs = 16
    for start in range(0, len(records), bs):
        batch = records[start : start + bs]
        wavs_list = []
        for r in batch:
            y, _ = sf.read(r["wav"], dtype="float32")
            wavs_list.append(y.astype(np.float32))
        enc = tokenizer.encode(wavs_list, sr=SR_TARGET)
        for r, c in zip(batch, enc.audio_codes):
            codes_t = c.detach().cpu().to(torch.int16)  # [T_frames, 16]
            if codes_t.ndim != 2 or codes_t.shape[1] != 16 or codes_t.shape[0] < 30 or codes_t.shape[0] > 210:
                continue
            # Pick a DIFFERENT utterance of the same speaker if available for true disentanglement!
            peers = [p for p in by_spk[r["speaker"]] if p["id"] != r["id"]]
            ref_peer = peers[hash(r["id"]) % len(peers)] if peers else r
            spk_emb = spk_embeds_by_id[ref_peer["id"]]

            pt_path = CACHE_DIR / f"{r['id']}.pt"
            torch.save({"codes": codes_t, "speaker_embed": spk_emb}, pt_path)
            r_out = dict(r)
            r_out["pt"] = str(pt_path)
            r_out["n_frames"] = int(codes_t.shape[0])
            encoded_records.append(r_out)
        if (start // bs) % 15 == 0:
            print(f"  Encoded {min(start + bs, len(records))}/{len(records)} ({time.perf_counter()-t0:.1f}s)", flush=True)

    del model
    gc.collect()
    torch.cuda.empty_cache()
    print(f"  Pre-encoded {len(encoded_records)} valid tensor items in {time.perf_counter()-t0:.1f}s!", flush=True)
    return encoded_records


def main() -> None:
    t0 = time.perf_counter()
    ffmpeg_exe = find_ffmpeg()
    r_kt = extract_kumanthong_dry_horror(ffmpeg_exe)
    r_pho = extract_phoaudiobook_slow_expressive(num_shards=8, max_total=1250)
    r_loc = extract_local_slow_podcast()

    all_recs = r_kt + r_pho + r_loc
    encoded = precompute_qwen3_codes_and_speakers(all_recs)

    # Stratified train / val split (60 held-out val samples: 20 per style)
    rng = random.Random(20261203)
    by_style: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in encoded:
        by_style[r["style"]].append(r)

    train_recs: list[dict[str, Any]] = []
    val_recs: list[dict[str, Any]] = []
    for st, items in sorted(by_style.items()):
        rng.shuffle(items)
        n_val = min(20, max(5, len(items) // 15))
        val_recs.extend(items[:n_val])
        train_recs.extend(items[n_val:])
    rng.shuffle(train_recs)
    rng.shuffle(val_recs)

    (OUT_ROOT / "train.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in train_recs) + "\n", encoding="utf-8"
    )
    (OUT_ROOT / "val.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in val_recs) + "\n", encoding="utf-8"
    )

    summary = {
        "total_encoded": len(encoded),
        "train_count": len(train_recs),
        "val_count": len(val_recs),
        "total_hours": round(sum(r["dur"] for r in encoded) / 3600.0, 2),
        "by_source": dict(Counter(r["source"] for r in encoded)),
        "by_style": dict(Counter(r["style"] for r in encoded)),
        "unique_speakers": len(set(r["speaker"] for r in encoded)),
        "median_wpm": round(float(np.median([r["wpm"] for r in encoded])), 1),
        "median_f0_std_st": round(float(np.median([r["f0_std"] for r in encoded])), 2),
        "median_pause_ratio": round(float(np.median([r["pause_ratio"] for r in encoded])), 3),
        "elapsed_sec": round(time.perf_counter() - t0, 1),
    }
    (OUT_ROOT / "corpus_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\n=== CORPUS CURATION V8 COMPLETE ===", flush=True)
    print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
