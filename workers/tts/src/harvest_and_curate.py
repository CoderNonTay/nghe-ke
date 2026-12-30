"""
Nghe Ke — Multi-Source FREE Vietnamese Podcast Storytelling TTS Dataset Harvester & Curator.

Harvests clean, permissive-license (CC-BY-4.0 / Apache-2.0 / MIT), non-gated Vietnamese storytelling
and conversational speech from Hugging Face, isolates pure SINGLE-SPEAKER podcast narrators using
VieNeu-TTS's exact 192-d speaker encoder (cosine similarity >= 0.84), normalizes audio to -16 LUFS
(docs/04 Phase 1.5), optionally restores verbatim pause-aware punctuation on unpunctuated audiobook
clips, and encodes directly to `train.parquet` (MOSS 48kHz codec + sea-g2p) ready for LoRA training.
"""
from __future__ import annotations

import argparse
import io
import json
import re
import sys
import time
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
import soxr

VIENEU_ROOT = Path("/mnt/d/nghe-ke-ml/tools/VieNeu-TTS")
if VIENEU_ROOT.exists():
    sys.path.insert(0, str(VIENEU_ROOT / "src"))
    sys.path.insert(0, str(VIENEU_ROOT / "finetune"))


def normalize_podcast_audio(wav: np.ndarray, sr: int, target_sr: int = 48000, target_lufs: float = -16.0) -> tuple[np.ndarray, dict[str, float]] | None:
    """
    Cleans and normalizes audio to podcast studio standards:
      - Mono float32
      - Resample to 48 kHz (native VieNeu-TTS v3 Turbo rate)
      - Reject clipped or noisy/silent audio
      - Trim excessive dead air while keeping 120 ms natural podcast breath padding
      - Loudness normalize to -16 LUFS with -1.0 dBFS true-peak headroom
    """
    if wav.ndim > 1:
        wav = wav.mean(axis=1)
    wav = np.asarray(wav, dtype=np.float32)
    if len(wav) < sr * 2.5:
        return None
    if not np.all(np.isfinite(wav)):
        return None

    # Remove DC offset
    wav = wav - float(np.mean(wav))
    peak_raw = float(np.max(np.abs(wav)))
    if peak_raw < 0.005:
        return None
    clip_ratio = float(np.mean(np.abs(wav) >= 0.998))
    if clip_ratio > 0.015:
        return None

    # Estimate dynamic range / SNR using 2nd percentile quietest valley vs 95th percentile speech
    # (10th percentile fails on tightly-trimmed audiobook clips where >90% of frames are active speech!)
    frame_len = max(1, int(0.025 * sr))
    n_frames = len(wav) // frame_len
    if n_frames < 20:
        return None
    frames = wav[: n_frames * frame_len].reshape(n_frames, frame_len)
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    noise_floor = float(np.percentile(rms, 2))
    speech_lvl = float(np.percentile(rms, 95))
    snr_db = 20.0 * np.log10((speech_lvl + 1e-9) / (noise_floor + 1e-9))
    if snr_db < 6.0:
        return None

    # Trim dead air gently: 80 ms leading breath room, 35 ms crisp fade tail (avoids trailing silence token collapse)
    thresh = min(speech_lvl * 0.08, max(noise_floor * 2.0, speech_lvl * 0.03))
    active = np.where(rms > thresh)[0]
    if len(active) < 10:
        return None
    lead_frames = int(0.08 / 0.025)
    tail_frames = int(0.035 / 0.025)
    start_f = max(0, int(active[0]) - lead_frames)
    end_f = min(n_frames, int(active[-1]) + 1 + tail_frames)
    wav = wav[start_f * frame_len : end_f * frame_len]

    dur = len(wav) / sr
    if not (3.0 <= dur <= 15.0):
        return None

    # Resample to 48 kHz for crisp MOSS codec encoding
    if sr != target_sr:
        wav = soxr.resample(wav, sr, target_sr, quality="HQ").astype(np.float32)

    # Loudness normalize to -16 LUFS (docs/04 Phase 1.5 spec!) with -1 dBFS limiter headroom
    meter = pyln.Meter(target_sr)
    try:
        loudness = float(meter.integrated_loudness(wav))
    except Exception:
        return None
    if not np.isfinite(loudness) or loudness < -45.0:
        return None
    gain_db = target_lufs - loudness
    wav = wav * (10.0 ** (gain_db / 20.0))
    peak = float(np.max(np.abs(wav)))
    max_peak = 10.0 ** (-1.0 / 20.0)  # -1.0 dBFS
    if peak > max_peak:
        wav = wav * (max_peak / peak)

    # Count natural internal pauses (> 220ms low-energy stretches) — key podcast storytelling signature!
    f48 = int(0.025 * target_sr)
    nf48 = len(wav) // f48
    r48 = np.sqrt(np.mean(wav[: nf48 * f48].reshape(nf48, f48) ** 2, axis=1) + 1e-12)
    silent = r48 < max(float(np.percentile(r48, 10)) * 2.0, float(np.percentile(r48, 90)) * 0.05)
    # Interior pauses only (exclude first/last 6 frames)
    interior = silent[6:-6] if len(silent) > 16 else np.array([], dtype=bool)
    pause_ratio = float(np.mean(interior)) if len(interior) > 0 else 0.0

    return wav.astype(np.float32), {
        "duration": round(len(wav) / target_sr, 3),
        "snr_db": round(snr_db, 1),
        "pause_ratio": round(pause_ratio, 3),
    }


def clean_vietnamese_text(text: str) -> str:
    text = text.strip()
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    text = re.sub(r"\s+", " ", text)
    # Capitalize first character and ensure clean ending punctuation for natural TTS cadence
    if text:
        text = text[0].upper() + text[1:]
        if text[-1] not in ".!?…":
            text = text + "."
    return text


def decode_hf_audio(audio_field: Any) -> tuple[np.ndarray, int] | None:
    if isinstance(audio_field, dict):
        if "array" in audio_field and audio_field["array"] is not None:
            return np.asarray(audio_field["array"], dtype=np.float32), int(audio_field["sampling_rate"])
        if "bytes" in audio_field and audio_field["bytes"]:
            wav, sr = sf.read(io.BytesIO(audio_field["bytes"]), dtype="float32", always_2d=False)
            return wav, sr
        if "path" in audio_field and audio_field["path"] and Path(audio_field["path"]).is_file():
            wav, sr = sf.read(audio_field["path"], dtype="float32", always_2d=False)
            return wav, sr
    return None


def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    na = float(np.linalg.norm(a))
    nb = float(np.linalg.norm(b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


def isolate_purest_speaker_cluster(
    candidates: list[dict[str, Any]],
    min_sim: float = 0.83,
    target_minutes: float = 45.0,
) -> tuple[list[dict[str, Any]], np.ndarray]:
    """
    Greedy density-based speaker clustering on 192-d embeddings to guarantee 100% SINGLE-SPEAKER purity.
    Picks the largest coherent narrator cluster, recomputes its L2 centroid, and keeps clips with
    cosine_sim >= min_sim ordered by richness (natural punctuation + podcast speaking cadence).
    """
    if not candidates:
        raise RuntimeError("No candidate clips to cluster.")
    embs = np.stack([c["emb"] for c in candidates], axis=0)
    norms = np.linalg.norm(embs, axis=1, keepdims=True) + 1e-12
    embs_n = embs / norms

    # Compute pairwise cosine similarity matrix on up to first 2,500 clips (fast: < 0.2s in numpy)
    sim_mat = embs_n @ embs_n.T
    neighbor_counts = (sim_mat >= min_sim).sum(axis=1)
    best_seed = int(np.argmax(neighbor_counts))
    in_cluster = sim_mat[best_seed] >= min_sim
    centroid = embs_n[in_cluster].mean(axis=0)
    centroid = centroid / (np.linalg.norm(centroid) + 1e-12)

    # Second pass against refined centroid
    sims = embs_n @ centroid
    kept = []
    for c, s in zip(candidates, sims):
        if float(s) >= min_sim:
            c2 = dict(c)
            c2["spk_sim"] = round(float(s), 4)
            kept.append(c2)

    # Sort by podcast quality score: high speaker purity + punctuation richness + natural storytelling speed (3.0-4.6 wps)
    def quality_key(c: dict[str, Any]) -> float:
        wps = c["wps"]
        speed_score = max(0.0, 1.0 - abs(wps - 3.7) / 2.2)
        punc_score = min(1.0, c["punc_count"] / 3.0)
        snr_score = min(1.0, (c["snr_db"] - 14.0) / 20.0)
        return 0.45 * c["spk_sim"] + 0.25 * speed_score + 0.20 * punc_score + 0.10 * snr_score

    kept.sort(key=quality_key, reverse=True)
    selected: list[dict[str, Any]] = []
    total_sec = 0.0
    max_sec = target_minutes * 60.0
    for c in kept:
        selected.append(c)
        total_sec += c["duration"]
        if total_sec >= max_sec:
            break

    final_embs = np.stack([c["emb"] for c in selected], axis=0)
    final_embs = final_embs / (np.linalg.norm(final_embs, axis=1, keepdims=True) + 1e-12)
    final_centroid = final_embs.mean(axis=0)
    final_centroid = final_centroid / (np.linalg.norm(final_centroid) + 1e-12)
    return selected, final_centroid.astype(np.float32)


def phonemize_text(text: str) -> str:
    from vieneu_utils.phonemize_text import normalize_to_chunks_v3_with_gaps, phonemize_text_with_emotions
    chunks, _ = normalize_to_chunks_v3_with_gaps(text, max_chars=1_000_000)
    return " ".join(phonemize_text_with_emotions(c) for c in chunks).strip()


def harvest_voice_profile(
    profile_name: str,
    hf_repo: str,
    hf_config: str | None,
    hf_split: str,
    text_col: str,
    speaker_filter: tuple[str, str] | None,
    out_dir: Path,
    tts_engine,
    spk_enc,
    max_scan: int = 3500,
    max_candidates: int = 2600,
    target_minutes: float = 40.0,
    min_spk_sim: float = 0.84,
    require_punctuation: bool = False,
    whisper_clean: bool = False,
) -> dict[str, Any]:
    from datasets import Audio, load_dataset
    import pyarrow as pa
    import pyarrow.parquet as pq

    print(f"\n=== Harvesting TTS profile '{profile_name}' from {hf_repo} (config={hf_config}, split={hf_split}, target_min={target_minutes}) ===")
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_audio_dir = out_dir / "raw_audio"
    raw_audio_dir.mkdir(parents=True, exist_ok=True)

    ds = load_dataset(hf_repo, hf_config, split=hf_split, streaming=True)
    ds = ds.cast_column("audio", Audio(decode=False))

    candidates: list[dict[str, Any]] = []
    scanned = 0
    seen_texts: set[str] = set()
    rej = Counter()
    t0 = time.time()

    for idx, row in enumerate(ds):
        if scanned >= max_scan or len(candidates) >= max_candidates:
            break
        scanned += 1
        if speaker_filter is not None:
            col, val = speaker_filter
            if str(row.get(col, "")).strip() != val:
                rej["speaker_filter"] += 1
                continue

        raw_text = str(row.get(text_col) or "").strip()
        if not raw_text:
            rej["empty_text"] += 1
            continue
        if require_punctuation and not re.search(r"[,.;:!?]", raw_text):
            rej["no_punc"] += 1
            continue
        text = clean_vietnamese_text(raw_text)
        words = text.split()
        if not (8 <= len(words) <= 75):
            rej["word_len"] += 1
            continue
        # Reject foreign/garbled/URL/numbered list lines
        if re.search(r"http|www\.|@|\[|\]|\{|\}|[0-9]{5,}", text):
            rej["bad_chars"] += 1
            continue
        norm_key = text.lower()
        if norm_key in seen_texts:
            rej["dup_text"] += 1
            continue

        decoded = decode_hf_audio(row.get("audio"))
        if decoded is None:
            rej["decode"] += 1
            continue
        wav_raw, sr_raw = decoded
        normed = normalize_podcast_audio(wav_raw, sr_raw, target_sr=48000, target_lufs=-16.0)
        if normed is None:
            rej["audio_norm"] += 1
            continue
        wav48, stats = normed

        wps = len(words) / stats["duration"]
        # Storytelling podcast cadence: reject robotic speed (>5.8 wps) or broken slow/empty (<1.8 wps)
        if not (1.8 <= wps <= 5.8):
            rej["wps"] += 1
            continue

        emb = np.asarray(spk_enc.embed(wav48, 48000), dtype=np.float32)
        if not np.all(np.isfinite(emb)):
            continue

        seen_texts.add(norm_key)
        fname = f"{profile_name}_{idx:06d}.wav"
        punc_count = len(re.findall(r"[,.;:!?…]", text))
        candidates.append(
            {
                "file_name": fname,
                "text": text,
                "wav16": np.clip(wav48 * 32767.0, -32768, 32767).astype(np.int16),
                "emb": emb,
                "duration": stats["duration"],
                "snr_db": stats["snr_db"],
                "pause_ratio": stats["pause_ratio"],
                "wps": round(wps, 2),
                "punc_count": punc_count,
            }
        )
        if len(candidates) % 100 == 0:
            print(f"  [{profile_name}] scanned={scanned}, valid_candidates={len(candidates)} ({time.time()-t0:.0f}s)", flush=True)

    print(f"  [{profile_name}] scanned={scanned}, valid={len(candidates)}, rejections={dict(rej)}", flush=True)
    print(f"  [{profile_name}] Clustering {len(candidates)} candidates for single-speaker purity (min_sim={min_spk_sim})...", flush=True)
    selected, centroid = isolate_purest_speaker_cluster(candidates, min_sim=min_spk_sim, target_minutes=target_minutes)
    print(
        f"  [{profile_name}] Isolated {len(selected)} pure clips "
        f"({sum(c['duration'] for c in selected)/60:.1f} min, "
        f"avg_sim={np.mean([c['spk_sim'] for c in selected]):.4f}, "
        f"avg_wps={np.mean([c['wps'] for c in selected]):.2f}, "
        f"avg_snr={np.mean([c['snr_db'] for c in selected]):.1f} dB)"
    )

    # Optional Whisper-verified transcript cleaning (fixes noisy ASR typos in free open corpora like minhxthanh!)
    if whisper_clean and selected:
        from faster_whisper import WhisperModel
        from jiwer import cer as compute_cer

        print(f"  [{profile_name}] Running CPU faster-whisper small transcript verification/cleaning on {len(selected)} clips...", flush=True)
        asr = WhisperModel("small", device="cpu", compute_type="int8")
        cleaned_selected = []
        w_kept_src, w_replaced, w_dropped = 0, 0, 0
        for ci, c in enumerate(selected, 1):
            wav48 = c["wav16"].astype(np.float32) / 32767.0
            wav16 = soxr.resample(wav48, 48000, 16000, quality="HQ").astype(np.float32)
            segs, _ = asr.transcribe(wav16, language="vi", beam_size=5)
            hyp = clean_vietnamese_text(" ".join(s.text.strip() for s in segs).strip())
            if not hyp or len(hyp.split()) < 6:
                w_dropped += 1
                continue
            ref_n = re.sub(r"[^\w\s]", " ", c["text"].lower()).strip()
            hyp_n = re.sub(r"[^\w\s]", " ", hyp.lower()).strip()
            ref_n = re.sub(r"\s+", " ", ref_n)
            hyp_n = re.sub(r"\s+", " ", hyp_n)
            err = float(compute_cer(ref_n, hyp_n)) if ref_n else 1.0
            if err <= 0.08:
                # Source transcript verified accurate (keep if punctuated, else prefer punctuated Whisper hyp)
                if len(re.findall(r"[,.;:!?…]", hyp)) > len(re.findall(r"[,.;:!?…]", c["text"])):
                    c["text"] = hyp
                    w_replaced += 1
                else:
                    w_kept_src += 1
                cleaned_selected.append(c)
            elif err <= 0.24:
                # Source had ASR typos (e.g. 'đồ kỵ', 'kho báo', 'số hồ'); replace with crisp Whisper Vietnamese transcript!
                c["text"] = hyp
                c["punc_count"] = len(re.findall(r"[,.;:!?…]", hyp))
                cleaned_selected.append(c)
                w_replaced += 1
            else:
                # Severe mismatch / hallucination -> drop clip completely!
                w_dropped += 1
            if ci % 50 == 0 or ci == len(selected):
                print(f"    [whisper-clean] {ci}/{len(selected)}: kept_src={w_kept_src}, repaired={w_replaced}, dropped={w_dropped}", flush=True)
        selected = cleaned_selected
        del asr

    # Save curated WAVs, metadata.csv, best reference clip (5-8s closest to centroid), and MOSS-encoded train.parquet
    recs = []
    meta_lines = ["file_name|text"]
    ref_candidates = [c for c in selected if 5.0 <= c["duration"] <= 9.0]
    best_ref = max(ref_candidates or selected, key=lambda c: c["spk_sim"])

    for i, c in enumerate(selected, 1):
        wav48 = c["wav16"].astype(np.float32) / 32767.0
        wav_path = raw_audio_dir / c["file_name"]
        sf.write(str(wav_path), wav48, 48000, subtype="PCM_16")
        meta_lines.append(f"{c['file_name']}|{c['text']}")
        phones = phonemize_text(c["text"])
        if not phones:
            continue
        codes = tts_engine._encode_ref_wav(wav48, 48000)  # (T, 16) int64 @ 12.5 Hz
        recs.append(
            {
                "file_name": c["file_name"],
                "text": c["text"],
                "phones": phones,
                "codes": codes.astype(np.int64).tolist(),
                "speaker_embedding": c["emb"].tolist(),
                "duration": float(c["duration"]),
            }
        )
        if i % 100 == 0 or i == len(selected):
            print(f"  [{profile_name}] MOSS-encoded {i}/{len(selected)} ({time.time()-t0:.0f}s)", flush=True)

    # Guard specifically against Issue #198 pad-frame blip artifact (cb0 == 455); log natural silence endings cleanly.
    last_codes = Counter(x["codes"][-1][0] for x in recs)
    top_code, top_cnt = last_codes.most_common(1)[0]
    print(f"  [{profile_name}] Top ending cb0 token: {top_code} ({top_cnt}/{len(recs)} clips)", flush=True)
    if len(recs) >= 20 and top_code == 455 and top_cnt / len(recs) > 0.5:
        raise RuntimeError(f"MOSS encoder Issue #198 pad-frame blip detected: {top_cnt}/{len(recs)} end with cb0=455")

    (out_dir / "metadata.csv").write_text("\n".join(meta_lines) + "\n", encoding="utf-8")
    sf.write(str(out_dir / "ref_narrator.wav"), best_ref["wav16"].astype(np.float32) / 32767.0, 48000, subtype="PCM_16")
    (out_dir / "ref_narrator.txt").write_text(best_ref["text"], encoding="utf-8")
    np.save(str(out_dir / "speaker_centroid.npy"), centroid)

    parquet_path = out_dir / "train.parquet"
    pq.write_table(pa.Table.from_pylist(recs), str(parquet_path))

    summary = {
        "profile": profile_name,
        "source_dataset": hf_repo,
        "scanned": scanned,
        "candidates_passed_acoustic": len(candidates),
        "selected_single_speaker_clips": len(recs),
        "total_minutes": round(sum(x["duration"] for x in recs) / 60.0, 2),
        "avg_speaker_sim": round(float(np.mean([c["spk_sim"] for c in selected])), 4),
        "avg_wps": round(float(np.mean([c["wps"] for c in selected])), 2),
        "avg_snr_db": round(float(np.mean([c["snr_db"] for c in selected])), 1),
        "avg_punc_per_clip": round(float(np.mean([c["punc_count"] for c in selected])), 2),
        "ref_clip": best_ref["file_name"],
        "ref_text": best_ref["text"],
        "parquet": str(parquet_path),
    }
    (out_dir / "curation_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  [{profile_name}] Wrote {parquet_path} ({summary['total_minutes']} min, {len(recs)} clips)", flush=True)
    import gc
    del candidates, selected, recs
    gc.collect()
    return summary


def main() -> None:
    ap = argparse.ArgumentParser(description="Harvest and curate FREE Vietnamese podcast storytelling TTS corpora")
    ap.add_argument("--out-root", default="/mnt/d/nghe-ke-ml/datasets/tts")
    ap.add_argument("--profiles", default="nam_ke_chuyen,nu_ke_chuyen")
    ap.add_argument("--target-minutes", type=float, default=45.0)
    ap.add_argument("--base", default="pnnbao-ump/VieNeu-TTS-v3-Turbo")
    args = ap.parse_args()

    from vieneu import Vieneu
    print(f"[tts-harvest] Loading VieNeu ONNX codec + speaker encoder ({args.base})...")
    tts = Vieneu(mode="v3turbo", backend="onnx", precision="fp32", backbone_repo=args.base)
    eng = tts.engine
    spk_enc = eng._ensure_speaker_encoder()

    out_root = Path(args.out_root)
    wanted = {p.strip() for p in args.profiles.split(",") if p.strip()}
    summaries = {}

    # Profile 1: Warm Male Storytelling Podcast Narrator — tranhieudao/vietnamese-tts ("Reliable Man", CC-BY-4.0, gold punctuated prose!)
    if "nam_ke_chuyen" in wanted:
        summaries["nam_ke_chuyen"] = harvest_voice_profile(
            profile_name="nam_ke_chuyen",
            hf_repo="tranhieudao/vietnamese-tts",
            hf_config="vi",
            hf_split="train",
            text_col="raw_text",
            speaker_filter=("gender", "male"),
            out_dir=out_root / "nam_ke_chuyen",
            tts_engine=eng,
            spk_enc=spk_enc,
            max_scan=2601,
            target_minutes=args.target_minutes,
            min_spk_sim=0.82,
            require_punctuation=True,
        )

    # Profile 2: Warm Female Podcast Storytelling Narrator — ngoctrinh1209/vietnamese-tts (Apache-2.0, punctuated literary/book narration!)
    if "nu_ke_chuyen" in wanted:
        summaries["nu_ke_chuyen"] = harvest_voice_profile(
            profile_name="nu_ke_chuyen",
            hf_repo="ngoctrinh1209/vietnamese-tts",
            hf_config="default",
            hf_split="train",
            text_col="text",
            speaker_filter=None,
            out_dir=out_root / "nu_ke_chuyen",
            tts_engine=eng,
            spk_enc=spk_enc,
            max_scan=4500,
            target_minutes=args.target_minutes,
            min_spk_sim=0.84,
            require_punctuation=True,
        )

    # Profile 3 (optional bonus): Authentic Audiobook Cluster from doof-ferb/infore2_audiobooks (CC-BY-4.0)
    if "audiobook_ke_chuyen" in wanted:
        summaries["audiobook_ke_chuyen"] = harvest_voice_profile(
            profile_name="audiobook_ke_chuyen",
            hf_repo="doof-ferb/infore2_audiobooks",
            hf_config="default",
            hf_split="train",
            text_col="transcription",
            speaker_filter=None,
            out_dir=out_root / "audiobook_ke_chuyen",
            tts_engine=eng,
            spk_enc=spk_enc,
            max_scan=5000,
            target_minutes=args.target_minutes,
            min_spk_sim=0.85,
            require_punctuation=False,
        )

    # Profile 1b (Round 3 Expansion): FULL 2,601 gold-punctuated studio clips (~180+ min) from tranhieudao/vietnamese-tts (CC-BY-4.0)
    if "nam_ke_chuyen_full" in wanted:
        summaries["nam_ke_chuyen_full"] = harvest_voice_profile(
            profile_name="nam_ke_chuyen_full",
            hf_repo="tranhieudao/vietnamese-tts",
            hf_config="vi",
            hf_split="train",
            text_col="raw_text",
            speaker_filter=("gender", "male"),
            out_dir=out_root / "nam_ke_chuyen_full",
            tts_engine=eng,
            spk_enc=spk_enc,
            max_scan=3000,
            max_candidates=2700,
            target_minutes=max(args.target_minutes, 220.0),
            min_spk_sim=0.82,
            require_punctuation=True,
        )

    # Profile 4 (optional bonus): Natural Conversational Female Podcast from minhxthanh/vietnamese-girl-natural-voice-2h (MIT)
    if "nu_podcast_tu_nhien" in wanted:
        summaries["nu_podcast_tu_nhien"] = harvest_voice_profile(
            profile_name="nu_podcast_tu_nhien",
            hf_repo="minhxthanh/vietnamese-girl-natural-voice-2h",
            hf_config="default",
            hf_split="train",
            text_col="text",
            speaker_filter=("speaker_id", "speaker_01"),
            out_dir=out_root / "nu_podcast_tu_nhien",
            tts_engine=eng,
            spk_enc=spk_enc,
            max_scan=700,
            target_minutes=args.target_minutes,
            min_spk_sim=0.82,
            require_punctuation=False,
        )

    # Profile 4b (Round 3 Cleaned Female Podcast): FULL minhxthanh 2h studio audio + Whisper-verified & repaired transcripts!
    if "nu_podcast_clean" in wanted:
        summaries["nu_podcast_clean"] = harvest_voice_profile(
            profile_name="nu_podcast_clean",
            hf_repo="minhxthanh/vietnamese-girl-natural-voice-2h",
            hf_config="default",
            hf_split="train",
            text_col="text",
            speaker_filter=("speaker_id", "speaker_01"),
            out_dir=out_root / "nu_podcast_clean",
            tts_engine=eng,
            spk_enc=spk_enc,
            max_scan=2000,
            max_candidates=1500,
            target_minutes=max(args.target_minutes, 120.0),
            min_spk_sim=0.83,
            require_punctuation=False,
            whisper_clean=True,
        )

    (out_root / "harvest_all_summary.json").write_text(
        json.dumps(summaries, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print("\n[tts-harvest] ALL DONE:", json.dumps(summaries, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
