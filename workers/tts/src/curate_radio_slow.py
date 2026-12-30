"""
Nghe Ke — Curate Slow Late-Night Radio Male Gold Subset (`nam_ke_chuyen_radio_slow`, Phase 3A).

Filters the slowest, cleanest, richest-punctuation single-speaker gold clips directly from
`nam_ke_chuyen_full` (`tranhieudao/vietnamese-tts`, CC-BY-4.0, 100% `is_gold_transcript=True`)
to train `nam_r5_radio_slow` LoRA without any DSP time-stretching.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq
import soundfile as sf


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--src-dir", default="/mnt/d/nghe-ke-ml/datasets/tts/nam_ke_chuyen_full")
    ap.add_argument("--out-dir", default="/mnt/d/nghe-ke-ml/datasets/tts/nam_ke_chuyen_radio_slow")
    ap.add_argument("--min-cos", type=float, default=0.90)
    ap.add_argument("--max-wpm", type=float, default=230.0)
    ap.add_argument("--min-punc", type=int, default=2)
    args = ap.parse_args()

    src_dir = Path(args.src_dir)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    rows = pq.read_table(str(src_dir / "train.parquet")).to_pylist()
    src_centroid = np.load(str(src_dir / "speaker_centroid.npy")).astype(np.float32)
    src_centroid = src_centroid / (np.linalg.norm(src_centroid) + 1e-12)

    kept_rows = []
    kept_stats = []
    for r in rows:
        emb = np.asarray(r["speaker_embedding"], dtype=np.float32)
        emb_n = emb / (np.linalg.norm(emb) + 1e-12)
        cos = float(np.dot(emb_n, src_centroid))
        if cos < args.min_cos:
            continue

        text = str(r["text"])
        dur = float(r["duration"])
        words = len(text.split())
        wpm = (words / max(dur, 1e-6)) * 60.0
        punc = len(re.findall(r"[,.;:!?…]", text))
        if wpm > args.max_wpm or punc < args.min_punc:
            continue

        wav_path = src_dir / "raw_audio" / r["file_name"]
        wav, sr = sf.read(str(wav_path), dtype="float32", always_2d=False)
        clips = int(np.sum(np.abs(wav) >= 0.995))
        if clips > 0:
            continue

        f48 = int(0.025 * sr)
        nf = len(wav) // f48
        r48 = np.sqrt(np.mean(wav[: nf * f48].reshape(nf, f48) ** 2, axis=1) + 1e-12)
        thresh = max(float(np.percentile(r48, 10)) * 2.0, float(np.percentile(r48, 90)) * 0.05)
        pause_r = float(np.mean(r48 < thresh))
        art_wpm = (words / max(float(np.sum(r48 >= thresh) * 0.025), 1e-6)) * 60.0

        kept_rows.append(r)
        kept_stats.append(
            {
                "file_name": r["file_name"],
                "duration": dur,
                "words": words,
                "wpm": wpm,
                "art_wpm": art_wpm,
                "pause_ratio": pause_r,
                "punc": punc,
                "cos": cos,
                "clips": clips,
            }
        )

    if not kept_rows:
        raise RuntimeError("No clips passed slow-gold filter!")

    # Recompute clean centroid over selected clips
    embs = np.stack([np.asarray(r["speaker_embedding"], dtype=np.float32) for r in kept_rows], axis=0)
    embs = embs / (np.linalg.norm(embs, axis=1, keepdims=True) + 1e-12)
    new_centroid = embs.mean(axis=0)
    new_centroid = (new_centroid / (np.linalg.norm(new_centroid) + 1e-12)).astype(np.float32)

    # Pick ref_narrator (5-9s highest cos) and copy clean ref WAV/TXT
    ref_cands = [s for s in kept_stats if 5.0 <= s["duration"] <= 9.0] or kept_stats
    best_ref = max(ref_cands, key=lambda s: s["cos"])
    best_ref_row = next(r for r in kept_rows if r["file_name"] == best_ref["file_name"])

    shutil.copy2(src_dir / "raw_audio" / best_ref["file_name"], out_dir / "ref_narrator.wav")
    (out_dir / "ref_narrator.txt").write_text(best_ref_row["text"], encoding="utf-8")
    np.save(str(out_dir / "speaker_centroid.npy"), new_centroid)

    parquet_path = out_dir / "train.parquet"
    pq.write_table(pa.Table.from_pylist(kept_rows), str(parquet_path))

    summary = {
        "profile": "nam_ke_chuyen_radio_slow",
        "source_profile": str(src_dir),
        "source_dataset": "tranhieudao/vietnamese-tts",
        "license": "CC-BY-4.0",
        "filters": {
            "min_cos": args.min_cos,
            "max_wpm": args.max_wpm,
            "min_punc": args.min_punc,
            "zero_clipping": True,
            "is_gold_transcript": True,
        },
        "source_clips": len(rows),
        "selected_clips": len(kept_rows),
        "total_minutes": round(sum(s["duration"] for s in kept_stats) / 60.0, 2),
        "avg_cos": round(float(np.mean([s["cos"] for s in kept_stats])), 4),
        "avg_wpm": round(float(np.mean([s["wpm"] for s in kept_stats])), 1),
        "avg_art_wpm": round(float(np.mean([s["art_wpm"] for s in kept_stats])), 1),
        "avg_pause_ratio": round(float(np.mean([s["pause_ratio"] for s in kept_stats])), 3),
        "avg_punc_per_clip": round(float(np.mean([s["punc"] for s in kept_stats])), 2),
        "total_clips_artifact": int(sum(s["clips"] for s in kept_stats)),
        "ref_clip": best_ref["file_name"],
        "parquet": str(parquet_path),
    }
    (out_dir / "curation_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print("[curate_radio_slow] DONE:", json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
