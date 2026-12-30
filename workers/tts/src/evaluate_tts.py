"""
Nghe Ke — Objective Vietnamese Podcast Storytelling TTS Benchmark.

Evaluates any VieNeu-TTS v3 Turbo checkpoint (base zero-shot OR fine-tuned merged model) on a fixed
10-story Nghe Ke podcast evaluation suite covering Hà Nội, Huế, Đà Lạt, TP.HCM, Hội An, Cần Thơ,
and Hoàng Sa / Trường Sa (dialogue, whispered suspense, historical dates, multi-paragraph narration).

Metrics:
  1. Whisper Vietnamese ASR round-trip WER & CER (pronunciation clarity & zero hallucination)
  2. Speaker Cosine Similarity (192-d speaker encoder vs target narrator centroid)
  3. Podcast Pacing (words/minute — ideal Vietnamese storytelling podcast is 130-175 wpm)
  4. Natural Pause Ratio & Audio Engineering Hygiene (LUFS, True Peak dBFS, clipping count, RTF)
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
import soxr
from jiwer import cer, wer

VIENEU_ROOT = Path("/mnt/d/nghe-ke-ml/tools/VieNeu-TTS")
if VIENEU_ROOT.exists():
    sys.path.insert(0, str(VIENEU_ROOT / "src"))

PODCAST_EVAL_STORIES = [
    {
        "id": "01_hanoi_night",
        "title": "Đêm khuya phố cổ Hà Nội",
        "text": "Chào mừng bạn đến với Nghe Kể. Đêm nay, hãy cùng mình dừng chân dưới tán bàng già đầu phố Hàng Chiếu, nơi ánh đèn đường vàng dịu vẫn hắt bóng lên những mái ngói rêu phong từ hơn một trăm năm trước.",
    },
    {
        "id": "02_hue_rain",
        "title": "Mưa Huế bên cầu Trường Tiền",
        "text": "Người Huế bảo, mưa tháng Mười không vội vàng như mưa rào phương Nam. Từng hạt mưa cứ rơi chậm rãi, thấm qua những hàng cây long não bên bờ sông Hương, gợi nhớ về bao câu chuyện cũ nằm yên dưới lớp sương mờ.",
    },
    {
        "id": "03_dalat_mist",
        "title": "Con dốc sương mù Đà Lạt",
        "text": "Năm giờ sáng ở Đà Lạt, sương còn phủ trắng xóa mặt hồ Xuân Hương. Nếu bạn đứng lặng trên con dốc nhỏ gần chợ, đôi khi sẽ nghe tiếng chuông xe đạp vang lên từ phía xa... rồi bỗng dưng im bặt giữa màn sương dày.",
    },
    {
        "id": "04_saigon_alley",
        "title": "Hẻm nhỏ Sài Gòn sau cơn mưa",
        "text": "Sau cơn mưa chiều bất chợt ở Sài Gòn, mùi bánh mì nướng và cà phê vợt lại lan ra khắp đầu hẻm. Bà cụ bán nước mía cười hiền, bảo rằng: 'Sống ở đây mấy chục năm, lạ gì cái tính nắng mưa thất thường của đất này con ơi!'",
    },
    {
        "id": "05_hoian_lantern",
        "title": "Đèn lồng bên sông Hoài",
        "text": "Khi hoàng hôn buông xuống phố cổ Hội An, những chiếc đèn lồng lụa bắt đầu sáng rực dọc hai bên bờ sông Hoài. Các cụ cao niên vẫn truyền tai nhau giai thoại về đôi mắt gỗ trên Chùa Cầu, âm thầm trông chừng bình yên cho thương cảng xưa.",
    },
    {
        "id": "06_cantho_river",
        "title": "Chợ nổi Cái Răng buổi sớm",
        "text": "Từ bốn giờ sáng, tiếng máy nổ từ hàng trăm chiếc ghe bầu đã đánh thức cả khúc sông Cần Thơ. Trên đầu mỗi cây bẹo, người thương hồ treo đủ thứ trái cây miệt vườn, tạo nên một bức tranh sông nước sống động hiếm nơi nào có được.",
    },
    {
        "id": "07_truongsa_lighthouse",
        "title": "Ngọn hải đăng Trường Sa",
        "text": "Giữa trùng khơi Biển Đông, ngọn hải đăng trên quần đảo Trường Sa của Việt Nam vẫn bền bỉ quét ánh sáng mỗi đêm, dẫn lối cho những con tàu ngư dân Quảng Ngãi, Khánh Hòa yên tâm bám biển giữ gìn chủ quyền thiêng liêng.",
    },
    {
        "id": "08_history_numbers",
        "title": "Dấu tích lịch sử và con số",
        "text": "Theo bia đá lưu giữ từ năm 1685, ngôi đình làng này có tất cả ba mươi sáu cột gỗ lim, từng trải qua bốn lần trùng tu lớn vào các năm 1842, 1920, 1978 và 2015 mà vẫn giữ nguyên nét chạm khắc rồng phượng tinh xảo.",
    },
    {
        "id": "09_mystery_suspense",
        "title": "Giai thoại bến đò cổ",
        "text": "Có một điều kỳ lạ mà dân chài trong vùng ít khi nhắc tới lúc nửa đêm. Vào những đêm trăng khuyết tháng Bảy, mặt sông phẳng lặng như gương... nhưng từ phía bãi bồi hoang vắng vẫn vọng lại tiếng mái chèo khua nước đều đặn, khoan thai.",
    },
    {
        "id": "10_podcast_long_outro",
        "title": "Đoạn kể chuyện podcast dài",
        "text": "Mỗi con phố, mỗi mái đình, hay chỉ một gốc cây ven đường đều mang trong mình một ký ức riêng chưa kịp kể hết. Nếu một ngày nào đó bạn tình cờ đi ngang qua đây, hãy chậm lại vài nhịp chân, hít một hơi thật sâu, và lắng nghe xem mảnh đất dưới chân mình đang thì thầm điều gì. Cảm ơn bạn đã lắng nghe tập hôm nay trên Nghe Kể. Chúc bạn một đêm thật bình yên.",
    },
]


def norm_for_wer(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / ((np.linalg.norm(a) * np.linalg.norm(b)) + 1e-12))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--model-dir", required=True, help="Merged model dir OR HF repo id for base zero-shot")
    ap.add_argument("--mode", choices=["finetuned", "zeroshot"], default="finetuned")
    ap.add_argument("--voice-id", default=None, help="Voice id in voices_v3_turbo.json (finetuned mode)")
    ap.add_argument("--ref-audio", required=True, help="Reference narrator WAV (for speaker similarity & zero-shot)")
    ap.add_argument("--ref-text", default="", help="Reference transcript (required for zeroshot mode)")
    ap.add_argument("--centroid", default=None, help="Optional speaker_centroid.npy path")
    ap.add_argument("--out-dir", required=True, help="Directory to save synthesized .wav samples & eval_report.json")
    ap.add_argument("--whisper-model", default="small", help="faster-whisper model for Vietnamese round-trip WER")
    ap.add_argument("--tag", default="eval")
    args = ap.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    from vieneu import Vieneu

    print(f"[tts-eval] Loading VieNeu ({args.mode}) from {args.model_dir}...", flush=True)
    tts = Vieneu(mode="v3turbo", backbone_repo=args.model_dir)

    # Load ONNX speaker encoder for objective 192-d speaker similarity
    tts_ref_enc = Vieneu(mode="v3turbo", backend="onnx", precision="fp32", backbone_repo="pnnbao-ump/VieNeu-TTS-v3-Turbo")
    spk_enc = tts_ref_enc.engine._ensure_speaker_encoder()

    if args.centroid and Path(args.centroid).is_file():
        target_centroid = np.load(args.centroid).astype(np.float32)
    else:
        rw, rsr = sf.read(args.ref_audio, dtype="float32", always_2d=True)
        target_centroid = np.asarray(spk_enc.embed(rw.mean(axis=1), rsr), dtype=np.float32)

    ref_text = args.ref_text
    if not ref_text and Path(args.ref_audio).with_suffix(".txt").is_file():
        ref_text = Path(args.ref_audio).with_suffix(".txt").read_text(encoding="utf-8").strip()

    # Load Whisper on CPU int8 (keeps GPU free or minimal VRAM) for unbiased round-trip Vietnamese ASR
    from faster_whisper import WhisperModel
    print(f"[tts-eval] Loading faster-whisper ({args.whisper_model}) on CPU int8...", flush=True)
    asr = WhisperModel(args.whisper_model, device="cpu", compute_type="int8")

    meter = pyln.Meter(48000)
    results = []

    for st in PODCAST_EVAL_STORIES:
        t0 = time.perf_counter()
        if args.mode == "finetuned":
            wav = tts.infer(st["text"], voice=args.voice_id)
        else:
            wav = tts.infer(st["text"], ref_audio=args.ref_audio, ref_text=ref_text)
        gen_sec = time.perf_counter() - t0

        wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        sr = 48000
        dur = len(wav) / sr
        rtf = gen_sec / max(dur, 1e-6)

        wav_path = out_dir / f"{st['id']}.wav"
        sf.write(str(wav_path), wav, sr, subtype="PCM_16")

        # Acoustic metrics
        emb = np.asarray(spk_enc.embed(wav, sr), dtype=np.float32)
        spk_sim = cosine_sim(emb, target_centroid)
        peak_db = float(20.0 * np.log10(max(float(np.max(np.abs(wav))), 1e-9)))
        clips = int(np.sum(np.abs(wav) >= 0.995))
        try:
            lufs = float(meter.integrated_loudness(wav))
        except Exception:
            lufs = float("nan")
        n_words = len(st["text"].split())
        wpm = (n_words / max(dur, 1e-6)) * 60.0

        # Pause ratio (> 200ms silence inside speech)
        f48 = int(0.025 * sr)
        nf = len(wav) // f48
        r48 = np.sqrt(np.mean(wav[: nf * f48].reshape(nf, f48) ** 2, axis=1) + 1e-12)
        thresh = max(float(np.percentile(r48, 10)) * 2.0, float(np.percentile(r48, 90)) * 0.05)
        pause_ratio = float(np.mean(r48 < thresh))

        # Round-trip ASR WER / CER (pass 16 kHz numpy array directly to bypass PyAV 19 metadata_errors kwarg bug)
        wav16 = soxr.resample(wav, sr, 16000, quality="HQ").astype(np.float32)
        segs, _ = asr.transcribe(wav16, language="vi", beam_size=5)
        hyp = " ".join(s.text.strip() for s in segs).strip()
        ref_n = norm_for_wer(st["text"])
        hyp_n = norm_for_wer(hyp)
        sample_wer = float(wer(ref_n, hyp_n))
        sample_cer = float(cer(ref_n, hyp_n))

        rec = {
            "id": st["id"],
            "duration_sec": round(dur, 2),
            "rtf": round(rtf, 3),
            "wpm": round(wpm, 1),
            "spk_sim": round(spk_sim, 4),
            "wer": round(sample_wer, 4),
            "cer": round(sample_cer, 4),
            "lufs": round(lufs, 1) if np.isfinite(lufs) else None,
            "peak_dbfs": round(peak_db, 1),
            "clips": clips,
            "pause_ratio": round(pause_ratio, 3),
            "asr_hyp": hyp,
        }
        results.append(rec)
        print(
            f"  [{args.tag}] {st['id']}: dur={rec['duration_sec']}s wpm={rec['wpm']} "
            f"sim={rec['spk_sim']:.3f} WER={rec['wer']*100:.1f}% CER={rec['cer']*100:.1f}% RTF={rec['rtf']}"
        )

    summary = {
        "tag": args.tag,
        "mode": args.mode,
        "model_dir": args.model_dir,
        "avg_wer_pct": round(float(np.mean([r["wer"] for r in results])) * 100, 2),
        "avg_cer_pct": round(float(np.mean([r["cer"] for r in results])) * 100, 2),
        "avg_spk_sim": round(float(np.mean([r["spk_sim"] for r in results])), 4),
        "avg_wpm": round(float(np.mean([r["wpm"] for r in results])), 1),
        "avg_pause_ratio": round(float(np.mean([r["pause_ratio"] for r in results])), 3),
        "avg_rtf": round(float(np.mean([r["rtf"] for r in results])), 3),
        "total_clips": int(sum(r["clips"] for r in results)),
        "samples": results,
    }
    report_path = out_dir / "eval_report.json"
    report_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n[tts-eval] SUMMARY ({args.tag}):", json.dumps({k: v for k, v in summary.items() if k != "samples"}, indent=2))


if __name__ == "__main__":
    main()
