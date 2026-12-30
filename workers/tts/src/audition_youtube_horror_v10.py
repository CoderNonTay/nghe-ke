"""Audition 20-second slices from diverse non-celebrity Vietnamese YouTube horror channels."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

import imageio_ffmpeg
import librosa
import numpy as np
import soundfile as sf

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
BIN_FF = Path("/home/phung/nghe-ke-venvs/qwen-tts/bin/ffmpeg")
if not BIN_FF.exists():
    BIN_FF.symlink_to(FFMPEG)

YT_DLP = "/home/phung/nghe-ke-venvs/qwen-tts/bin/yt-dlp"
OUT_DIR = Path("/mnt/d/nghe-ke-ml/datasets/tts/yt_horror_v10_audition")
OUT_DIR.mkdir(parents=True, exist_ok=True)

CANDIDATES = [
    ("cc01_goc_truyen_ma", "z2xxnFG8YJg", "04:00-04:20", "CC-BY"),
    ("cc02_ke_chuyen_vn", "UtQ7nDzeTkw", "04:00-04:20", "CC-BY"),
    ("cc03_xom_giai_tri", "6l0fZXGUkc4", "04:00-04:20", "CC-BY"),
    ("cc04_audio_dem_khuya", "S_IHN2YaS7o", "04:00-04:20", "CC-BY"),
    ("yt05_chuyen_ma_thanh", "t0BbiQ9CMNI", "03:00-03:20", "PUB"),
    ("yt06_vien_nguyet_trung", "Y29kPZGMKDo", "02:30-02:50", "PUB"),
    ("yt07_mysu_hue", "-TRsMXZgczA", "04:00-04:20", "PUB"),
    ("yt08_loi_ke_dem_khuya", "A0WfHvLfpjk", "04:00-04:20", "PUB"),
    ("yt09_tu_quynh", "bsMMP4q5fYw", "04:00-04:20", "PUB"),
    ("yt10_bi_an_radio", "D-2EWgGriRs", "04:00-04:20", "PUB"),
    ("yt11_thi_tham_audio", "j4Oaf4CTjoM", "03:00-03:20", "PUB"),
    ("yt12_chu_3_duy", "1cenhbyU63A", "04:00-04:20", "PUB"),
    ("yt13_hem_truyen_ma", "O29HXhFBXVc", "04:00-04:20", "PUB"),
    ("yt14_ky_truyen", "gLb_rbPqEpc", "03:00-03:20", "PUB"),
]

env = os.environ.copy()
env["PATH"] = "/home/phung/nghe-ke-venvs/qwen-tts/bin:" + env.get("PATH", "")

print(f"Native Linux ffmpeg: {FFMPEG}", flush=True)
for name, vid, sec, lic in CANDIDATES:
    wav_p = OUT_DIR / f"{name}.wav"
    if not wav_p.exists():
        raw_tpl = str(OUT_DIR / f"{name}_raw.%(ext)s")
        r = subprocess.run(
            [
                YT_DLP,
                "-f",
                "bestaudio/best",
                "--no-playlist",
                "--download-sections",
                f"*{sec}",
                "-o",
                raw_tpl,
                f"https://www.youtube.com/watch?v={vid}",
            ],
            capture_output=True,
            text=True,
            env=env,
        )
        matches = list(OUT_DIR.glob(f"{name}_raw.*"))
        if r.returncode != 0 or not matches:
            tail = r.stderr.strip().splitlines()[-1] if r.stderr.strip() else "no output"
            print(f"[SKIP] {name:24s} ({lic:5s}) rc={r.returncode} err={tail}", flush=True)
            continue
        subprocess.run(
            [FFMPEG, "-y", "-loglevel", "error", "-i", str(matches[0]), "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", str(wav_p)],
            check=True,
        )
        matches[0].unlink(missing_ok=True)
    y, sr = sf.read(str(wav_p), dtype="float32")
    pk = max(float(np.max(np.abs(y))), 1e-6)
    y = y * (0.92 / pk)
    hop = int(sr * 0.025)
    fr = y[: len(y) // hop * hop].reshape(-1, hop)
    rms = np.sqrt(np.mean(fr * fr, axis=1) + 1e-12)
    db = 20.0 * np.log10(rms)
    p05, p10, p92 = [float(np.percentile(db, q)) for q in (5, 10, 92)]
    snr = p92 - p05
    f0 = librosa.yin(y, fmin=65, fmax=380, sr=sr, frame_length=1024, hop_length=256)
    frms = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]
    ml = min(len(f0), len(frms))
    v = (frms[:ml] > np.max(frms) * 0.09) & (f0[:ml] > 70) & (f0[:ml] < 360) & np.isfinite(f0[:ml])
    f0m = float(np.median(f0[:ml][v])) if np.sum(v) > 10 else 0.0
    st = 12.0 * np.log2(f0[:ml][v] / max(f0m, 1e-3)) if f0m > 0 else np.array([0.0])
    st = st[np.abs(st) <= 10]
    f0s = float(np.std(st)) if len(st) > 10 else 0.0
    print(f"[OK  ] {name:24s} ({lic:5s}) dur={len(y)/sr:4.1f}s p05={p05:5.1f} p10={p10:5.1f} snr={snr:4.1f}dB f0={f0m:5.1f}Hz f0s={f0s:4.2f}st", flush=True)
