"""
Nghe Ke — Phase 2 Objective Evaluation & Packaging Suite for Radio Ma / Podcast Đêm Khuya (TD-40).

Evaluates 100% commercial-clean Apache-2.0 / CC-BY-4.0 VieNeu-TTS v3 Turbo configurations on:
  1. Frozen 10-story Nghe Ke benchmark (`PODCAST_EVAL_STORIES` from `evaluate_tts.py`,
     faster-whisper small CPU int8, vad_filter=False for 1-to-1 comparability with TRAINING-LOG.md)
  2. New 5-story Radio Ma Đêm Khuya suite (34 Vietnam provinces compliant, 0% L4 superstition,
     Hoàng Sa & Trường Sa included; faster-whisper vad_filter=True + condition_on_previous_text=False
     with automatic vad_filter=False cross-check whenever delta > 0.5%).

Checks all 8/8 Phase 2 acceptance gates including `articulation_wpm <= 225 wpm` (AI-CRIT-TTS-04),
48 kHz broadcast hygiene (-16.0 +/- 0.5 LUFS, <= -1.0 dBTP, 0 clips, 0 digital-zero > 50 ms),
and exports A/B mobile codecs (M4A AAC-LC 64k vs 96k + Opus 48k) + marketing ambience demos.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
import soxr
from jiwer import cer, wer

VIENEU_ROOT = Path("/mnt/d/nghe-ke-ml/tools/VieNeu-TTS")
if VIENEU_ROOT.exists():
    sys.path.insert(0, str(VIENEU_ROOT / "src"))

from evaluate_tts import PODCAST_EVAL_STORIES, cosine_sim, norm_for_wer
from radio_director import (
    SR,
    compute_pacing_metrics,
    export_mobile_variants,
    find_ffmpeg_exe,
    master_broadcast_48k,
    mix_night_rain_ambience,
    parse_radio_script,
    stitch_beats_with_pauses,
    stretch_beat_rubberband,
)

# 5 Radio Ma Đêm Khuya scripts (100% 34-province 2-tier compliant, 0% L4 superstition, Hoàng Sa/Trường Sa included)
RADIO_MA_STORIES = [
    {
        "id": "RM01_hanoi_hang_chieu",
        "province": "TP. Hà Nội (Phường Hoàn Kiếm)",
        "title": "Tiếng guốc gỗ nửa đêm phố Hàng Chiếu",
        "text": (
            "Đêm đã khuya lắm rồi, bạn còn thức cùng Nghe Kể không? "
            "Ở đầu phố Hàng Chiếu, phường Hoàn Kiếm, Hà Nội, khi ánh đèn vàng bắt đầu dịu lại dưới tán bàng già... "
            "những người thức khuya đôi khi vẫn nhắc về một giai thoại cũ.\n\n"
            "[thở dài] Người ta kể rằng vào những đêm gió mùa về muộn, dọc dãy mái ngói rêu phong xưa vẫn thoang thoảng tiếng guốc gỗ gõ nhẹ trên vỉa hè vắng... "
            "chậm rãi, đều nhịp, như bước chân của một người gánh hàng đêm đã lùi xa vào ký ức phố cổ."
        ),
    },
    {
        "id": "RM02_dalat_suong_mu",
        "province": "Tỉnh Lâm Đồng (Phường Xuân Hương - Đà Lạt)",
        "title": "Tiếng chuông xe đạp trên dốc sương mù",
        "text": (
            "Bốn giờ sáng ở phường Xuân Hương - Đà Lạt, tỉnh Lâm Đồng, sương mù vẫn phủ kín mặt hồ phẳng lặng. "
            "Nếu bạn đứng lặng trên con dốc nhỏ nhìn xuống rừng thông, cả không gian như chìm vào một giấc mơ sâu.\n\n"
            "[hạ giọng] Đôi khi giữa màn sương đặc quánh ấy, bạn sẽ nghe một tiếng chuông xe đạp ngân lên rất khẽ từ phía cuối dốc... "
            "rồi bỗng dưng im bặt giữa làn gió lạnh, để lại cảm giác man mác khó gọi thành tên.[/hạ giọng]"
        ),
    },
    {
        "id": "RM03_hue_song_huong",
        "province": "TP. Huế",
        "title": "Con đò không người lái đêm mưa sông Hương",
        "text": (
            "Mưa tháng Mười ở thành phố Huế bao giờ cũng rơi chậm và buồn hơn nơi khác. "
            "Từng giọt nước gõ đều trên mái hiên cũ, trôi theo dòng sông Hương đen thẫm dưới chân cầu Trường Tiền.\n\n"
            "Các cụ cao niên ven bờ vẫn truyền miệng câu chuyện về một chiếc đò nhỏ lặng lẽ lướt qua làn sương mưa lúc nửa đêm... "
            "Không tiếng máy, không ánh đèn dầu, chỉ còn tiếng mái chèo khua nước khoan thai vọng lại rồi tan vào đêm vắng."
        ),
    },
    {
        "id": "RM04_hoian_chua_cau",
        "province": "TP. Đà Nẵng (Phường Hội An)",
        "title": "Đôi mắt gỗ trên Chùa Cầu",
        "text": (
            "Khi phố cổ ở phường Hội An, thành phố Đà Nẵng khép lại những cánh cửa gỗ màu nâu trầm, ánh đèn lồng bên sông Hoài chỉ còn hắt những vệt sáng mỏng manh lên mặt nước.\n\n"
            "Giữa đêm tĩnh lặng, người xưa tin rằng đôi mắt gỗ chạm trên vòm Chùa Cầu vẫn lặng lẽ dõi theo từng con nước lên xuống... "
            "như một ký ức hiền hòa giữ bình yên cho thương cảng cổ qua biết bao mùa mưa lũ."
        ),
    },
    {
        "id": "RM05_truongsa_hai_dang",
        "province": "Tỉnh Khánh Hòa (Đặc khu Trường Sa)",
        "title": "Ngọn đèn gác đêm ngoài khơi quần đảo Trường Sa",
        "text": (
            "Giữa mênh mông Biển Đông đêm không trăng, ngọn hải đăng trên đặc khu Trường Sa, tỉnh Khánh Hòa vẫn quay đều từng vòng sáng ấm áp, nối liền với vùng biển Hoàng Sa thiêng liêng của Việt Nam.\n\n"
            "Với những người đi biển xa bờ, ánh sáng ấy không chỉ là dấu mốc dẫn đường... "
            "mà còn là lời nhắn gửi bình yên giữa trùng khơi. Cảm ơn bạn đã lắng nghe tập đêm nay trên Nghe Kể. Chúc bạn một giấc ngủ thật sâu."
        ),
    },
]

_TAG_STRIP_RE = re.compile(
    r"\[/?hạ giọng\]|\[nghỉ\s+[0-9]+(?:\.[0-9]+)?s?\]|\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]",
    re.IGNORECASE,
)


def strip_markup_for_ref(text: str) -> str:
    return re.sub(r"\s+", " ", _TAG_STRIP_RE.sub(" ", text)).strip()


def normalize_digits_vi_approx(s: str) -> str:
    """Secondary diagnostic normalizer for `08_history_numbers` (digits vs spelled Vietnamese years)."""
    repl = {
        "1685": "một nghìn sáu trăm tám mươi lăm",
        "1842": "một nghìn tám trăm bốn mươi hai",
        "1920": "một nghìn chín trăm hai mươi",
        "1978": "một nghìn chín trăm bảy mươi tám",
        "2015": "hai nghìn không trăm mười lăm",
    }
    out = s
    for k, v in repl.items():
        out = out.replace(k, v)
    return norm_for_wer(out)


def synth_story_radio(
    tts,
    text: str,
    *,
    mode: str,
    voice_id: str | None,
    ref_audio: str | None,
    ref_text: str,
    use_ref_codes: bool,
    sampling: dict[str, Any],
    tempo: float,
    strip_emotions: bool,
    apply_watermark: bool,
    ffmpeg_exe: str,
    out_wav: Path,
    tmp_dir: Path,
    seed: int = 42,
) -> tuple[np.ndarray, dict[str, Any], float]:
    beats = parse_radio_script(text, min_beat_chars=22, strip_emotions=strip_emotions, seed=seed)
    beat_wavs: list[tuple[np.ndarray, float]] = []
    t0 = time.perf_counter()
    for beat in beats:
        infer_kwargs = dict(
            temperature=sampling["temperature"],
            top_k=sampling["top_k"],
            top_p=sampling["top_p"],
            repetition_penalty=sampling["repetition_penalty"],
            repetition_window=sampling["repetition_window"],
            max_chars=256,
            apply_watermark=apply_watermark,
        )
        if mode == "finetuned_with_ref":
            w = tts.infer(
                beat.text,
                ref_audio=ref_audio,
                denoise=False,
                use_ref_codes=use_ref_codes,
                **infer_kwargs,
            )
        elif mode == "preset":
            w = tts.infer(beat.text, voice=voice_id, use_ref_codes=use_ref_codes, **infer_kwargs)
        elif mode == "zeroshot":
            w = tts.infer(
                beat.text,
                ref_audio=ref_audio,
                ref_text=ref_text,
                denoise=False,
                use_ref_codes=use_ref_codes,
                **infer_kwargs,
            )
        else:
            w = tts.infer(beat.text, voice=voice_id, **infer_kwargs)
        w = np.asarray(w, dtype=np.float32).reshape(-1)
        beat_tempo = min(tempo, 0.90) if beat.low_voice else tempo
        if beat_tempo < 0.995 or beat.low_voice:
            w = stretch_beat_rubberband(w, beat_tempo, tmp_dir, ffmpeg_exe, low_voice=beat.low_voice)
        beat_wavs.append((w, beat.pause_after_sec))
    gen_sec = time.perf_counter() - t0

    stitched = stitch_beats_with_pauses(beat_wavs, SR)
    hygiene = master_broadcast_48k(stitched, out_wav, tmp_dir, ffmpeg_exe, room_tone_dbfs=-56.0)
    master_wav, _ = sf.read(str(out_wav), dtype="float32", always_2d=False)
    return np.asarray(master_wav, dtype=np.float32).reshape(-1), stitched, hygiene, gen_sec


def eval_suite(
    tts,
    spk_enc,
    target_centroid: np.ndarray,
    asr,
    stories: list[dict[str, str]],
    *,
    suite_name: str,
    use_vad: bool,
    mode: str,
    voice_id: str | None,
    ref_audio: str | None,
    ref_text: str,
    use_ref_codes: bool,
    sampling: dict[str, Any],
    tempo: float,
    strip_emotions: bool,
    apply_watermark: bool,
    ffmpeg_exe: str,
    out_dir: Path,
    tmp_dir: Path,
    tag: str,
) -> dict[str, Any]:
    rows = []
    for idx, st in enumerate(stories):
        wav_path = out_dir / f"{st['id']}_master_48k.wav"
        wav, raw_stitched, hygiene, gen_sec = synth_story_radio(
            tts,
            st["text"],
            mode=mode,
            voice_id=voice_id,
            ref_audio=ref_audio,
            ref_text=ref_text,
            use_ref_codes=use_ref_codes,
            sampling=sampling,
            tempo=tempo,
            strip_emotions=strip_emotions,
            apply_watermark=apply_watermark,
            ffmpeg_exe=ffmpeg_exe,
            out_wav=wav_path,
            tmp_dir=tmp_dir,
            seed=42 + idx,
        )
        dur = hygiene["duration_sec"]
        rtf = gen_sec / max(dur, 1e-6)
        emb = np.asarray(spk_enc.embed(wav, SR), dtype=np.float32)
        spk_sim = cosine_sim(emb, target_centroid)
        emb_raw = np.asarray(spk_enc.embed(raw_stitched, SR), dtype=np.float32)
        pre_eq_spk_sim = cosine_sim(emb_raw, target_centroid)
        pacing = compute_pacing_metrics(wav, st["text"], SR)

        wav16 = soxr.resample(wav, SR, 16000, quality="HQ").astype(np.float32)
        ref_clean = strip_markup_for_ref(st["text"])
        ref_n = norm_for_wer(ref_clean)

        if use_vad:
            segs_vad, _ = asr.transcribe(wav16, language="vi", beam_size=5, vad_filter=True, condition_on_previous_text=False)
            hyp_vad = " ".join(s.text.strip() for s in segs_vad).strip()
            sample_wer = float(wer(ref_n, norm_for_wer(hyp_vad)))
            sample_cer = float(cer(ref_n, norm_for_wer(hyp_vad)))
            # Parallel vad_filter=False cross-check (AI-CRIT-TTS-04)
            segs_novad, _ = asr.transcribe(wav16, language="vi", beam_size=5, vad_filter=False, condition_on_previous_text=False)
            hyp_novad = " ".join(s.text.strip() for s in segs_novad).strip()
            novad_wer = float(wer(ref_n, norm_for_wer(hyp_novad)))
            hyp = hyp_vad
            vad_delta_pct = round(abs(sample_wer - novad_wer) * 100, 2)
        else:
            segs, _ = asr.transcribe(wav16, language="vi", beam_size=5)
            hyp = " ".join(s.text.strip() for s in segs).strip()
            sample_wer = float(wer(ref_n, norm_for_wer(hyp)))
            sample_cer = float(cer(ref_n, norm_for_wer(hyp)))
            novad_wer = sample_wer
            vad_delta_pct = 0.0

        num_norm_wer = None
        if st["id"] == "08_history_numbers":
            num_norm_wer = round(float(wer(normalize_digits_vi_approx(ref_clean), normalize_digits_vi_approx(hyp))) * 100, 2)

        rec = {
            "id": st["id"],
            **pacing,
            "rtf": round(rtf, 3),
            "spk_sim": round(spk_sim, 4),
            "pre_eq_spk_sim": round(pre_eq_spk_sim, 4),
            "wer_pct": round(sample_wer * 100, 2),
            "cer_pct": round(sample_cer * 100, 2),
            "novad_wer_pct": round(novad_wer * 100, 2) if use_vad else None,
            "vad_delta_pct": vad_delta_pct if use_vad else None,
            "num_norm_wer_pct": num_norm_wer,
            **hygiene,
            "asr_hyp": hyp,
        }
        rows.append(rec)
        print(
            f"  [{tag}/{suite_name}] {st['id']}: dur={rec['duration_sec']}s wpm={rec['avg_wpm']} "
            f"art_wpm={rec['articulation_wpm']} pause={rec['pause_ratio']} sim={rec['spk_sim']:.4f} "
            f"WER={rec['wer_pct']:.1f}% CER={rec['cer_pct']:.1f}% LUFS={rec['lufs']} TP={rec['true_peak_dbtp']} "
            f"zeroMax={rec['max_digital_zero_ms']}ms RTF={rec['rtf']}",
            flush=True,
        )

    return {
        "suite": suite_name,
        "count": len(rows),
        "avg_wer_pct": round(float(np.mean([r["wer_pct"] for r in rows])), 2),
        "avg_cer_pct": round(float(np.mean([r["cer_pct"] for r in rows])), 2),
        "avg_spk_sim": round(float(np.mean([r["spk_sim"] for r in rows])), 4),
        "avg_pre_eq_spk_sim": round(float(np.mean([r["pre_eq_spk_sim"] for r in rows])), 4),
        "avg_wpm": round(float(np.mean([r["avg_wpm"] for r in rows])), 1),
        "avg_articulation_wpm": round(float(np.mean([r["articulation_wpm"] for r in rows])), 1),
        "avg_pause_ratio": round(float(np.mean([r["pause_ratio"] for r in rows])), 3),
        "avg_rtf": round(float(np.mean([r["rtf"] for r in rows])), 3),
        "lufs_min": round(min(r["lufs"] for r in rows), 2),
        "lufs_max": round(max(r["lufs"] for r in rows), 2),
        "max_true_peak_dbtp": round(max(r["true_peak_dbtp"] for r in rows), 2),
        "total_clips": int(sum(r["clips"] for r in rows)),
        "max_digital_zero_ms": round(max(r["max_digital_zero_ms"] for r in rows), 1),
        "all_48khz": all(r["sample_rate"] == 48000 for r in rows),
        "samples": rows,
    }


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--tag", required=True)
    ap.add_argument("--model-dir", required=True, help="Merged model dir or HF repo id")
    ap.add_argument("--mode", choices=["finetuned", "finetuned_with_ref", "preset", "zeroshot"], default="finetuned")
    ap.add_argument("--voice-id", default=None)
    ap.add_argument("--ref-audio", default=None)
    ap.add_argument("--ref-text", default="")
    ap.add_argument("--centroid", default=None)
    ap.add_argument("--use-ref-codes", action="store_true")
    ap.add_argument("--tempo", type=float, default=1.0, help="Rubberband R3 tempo in [0.86, 1.00]")
    ap.add_argument("--temperature", type=float, default=0.65)
    ap.add_argument("--top-k", type=int, default=20)
    ap.add_argument("--top-p", type=float, default=0.90)
    ap.add_argument("--rep-penalty", type=float, default=1.12)
    ap.add_argument("--rep-window", type=int, default=32)
    ap.add_argument("--strip-emotions", action="store_true")
    ap.add_argument("--no-watermark", action="store_true")
    ap.add_argument("--suites", choices=["both", "radio5", "bench10"], default="both")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--pack-mobile", action="store_true", help="Export M4A 64k/96k + Opus 48k + ambience demos")
    args = ap.parse_args()

    ffmpeg_exe = find_ffmpeg_exe()
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp_base = Path("/mnt/d/nghe-ke-ml/runs/tts/_tmp_radio_master")
    tmp_base.mkdir(parents=True, exist_ok=True)

    from faster_whisper import WhisperModel
    from vieneu import Vieneu

    print(f"[radio-eval] ({args.tag}) Loading VieNeu from {args.model_dir} (mode={args.mode}, tempo={args.tempo})...", flush=True)
    tts = Vieneu(mode="v3turbo", backbone_repo=args.model_dir)
    tts_ref_enc = Vieneu(mode="v3turbo", backend="onnx", precision="fp32", backbone_repo="pnnbao-ump/VieNeu-TTS-v3-Turbo")
    spk_enc = tts_ref_enc.engine._ensure_speaker_encoder()

    if args.centroid and Path(args.centroid).is_file():
        target_centroid = np.load(args.centroid).astype(np.float32)
    elif args.ref_audio and Path(args.ref_audio).is_file():
        rw, rsr = sf.read(args.ref_audio, dtype="float32", always_2d=True)
        target_centroid = np.asarray(spk_enc.embed(rw.mean(axis=1), rsr), dtype=np.float32)
    elif args.mode == "preset" and args.voice_id:
        # Use preset's own enrolled 192-d speaker embedding as centroid
        resolved = tts.resolve_voice_name(args.voice_id)
        target_centroid = np.asarray(tts._preset_voices[resolved]["speaker_emb"], dtype=np.float32)
    else:
        raise ValueError("Need --centroid, --ref-audio, or --mode preset --voice-id for speaker similarity!")

    ref_text = args.ref_text
    if not ref_text and args.ref_audio and Path(args.ref_audio).with_suffix(".txt").is_file():
        ref_text = Path(args.ref_audio).with_suffix(".txt").read_text(encoding="utf-8").strip()

    print(f"[radio-eval] Loading faster-whisper small on CPU int8...", flush=True)
    asr = WhisperModel("small", device="cpu", compute_type="int8")

    sampling = dict(
        temperature=args.temperature,
        top_k=args.top_k,
        top_p=args.top_p,
        repetition_penalty=args.rep_penalty,
        repetition_window=args.rep_window,
    )

    report: dict[str, Any] = {
        "tag": args.tag,
        "model_dir": args.model_dir,
        "mode": args.mode,
        "voice_id": args.voice_id,
        "ref_audio": args.ref_audio,
        "use_ref_codes": args.use_ref_codes,
        "tempo": args.tempo,
        "sampling": sampling,
        "strip_emotions": args.strip_emotions,
        "apply_watermark": not args.no_watermark,
    }

    with tempfile.TemporaryDirectory(dir=str(tmp_base)) as td:
        tmp_dir = Path(td)
        if args.suites in ("both", "bench10"):
            report["bench10"] = eval_suite(
                tts,
                spk_enc,
                target_centroid,
                asr,
                PODCAST_EVAL_STORIES,
                suite_name="bench10",
                use_vad=False,
                mode=args.mode,
                voice_id=args.voice_id,
                ref_audio=args.ref_audio,
                ref_text=ref_text,
                use_ref_codes=args.use_ref_codes,
                sampling=sampling,
                tempo=args.tempo,
                strip_emotions=args.strip_emotions,
                apply_watermark=not args.no_watermark,
                ffmpeg_exe=ffmpeg_exe,
                out_dir=out_dir / "bench10",
                tmp_dir=tmp_dir,
                tag=args.tag,
            )
        if args.suites in ("both", "radio5"):
            report["radio5"] = eval_suite(
                tts,
                spk_enc,
                target_centroid,
                asr,
                RADIO_MA_STORIES,
                suite_name="radio5",
                use_vad=True,
                mode=args.mode,
                voice_id=args.voice_id,
                ref_audio=args.ref_audio,
                ref_text=ref_text,
                use_ref_codes=args.use_ref_codes,
                sampling=sampling,
                tempo=args.tempo,
                strip_emotions=args.strip_emotions,
                apply_watermark=not args.no_watermark,
                ffmpeg_exe=ffmpeg_exe,
                out_dir=out_dir / "radio5",
                tmp_dir=tmp_dir,
                tag=args.tag,
            )

        if args.pack_mobile and "radio5" in report:
            mob_dir = out_dir / "mobile_codecs"
            amb_dir = out_dir / "with_ambience"
            codec_ab = []
            for st in RADIO_MA_STORIES:
                m_wav = out_dir / "radio5" / f"{st['id']}_master_48k.wav"
                variants = export_mobile_variants(m_wav, mob_dir / st["id"], ffmpeg_exe)
                codec_ab.append({"id": st["id"], **variants})
            # 2 ambience showcase demos (RM01 Hanoi + RM02 Dalat)
            for demo_id in ("RM01_hanoi_hang_chieu", "RM02_dalat_suong_mu"):
                src = out_dir / "radio5" / f"{demo_id}_master_48k.wav"
                dst = amb_dir / f"{demo_id}_rain_ambience_48k.wav"
                mix_night_rain_ambience(src, dst, tmp_dir, ffmpeg_exe, rain_dbfs=-27.0)
            report["mobile_codec_ab"] = codec_ab

    # Evaluate 8/8 gates cleanly
    b10 = report.get("bench10")
    r5 = report.get("radio5")
    gates: dict[str, bool] = {}
    if b10:
        gates["G1_wer_le_11_5"] = b10["avg_wer_pct"] <= 11.50
        gates["G2_cer_le_4_6"] = b10["avg_cer_pct"] <= 4.60
    if r5:
        gates["G3a_wpm_145_165"] = 145.0 <= r5["avg_wpm"] <= 165.0
        gates["G3b_art_wpm_le_225"] = r5["avg_articulation_wpm"] <= 225.0
        gates["G4_pause_026_036"] = 0.26 <= r5["avg_pause_ratio"] <= 0.36
        gates["G5_spk_sim_ge_092"] = r5["avg_spk_sim"] >= 0.9200
        gates["G6_broadcast_48k"] = (
            r5["all_48khz"]
            and (-16.5 <= r5["lufs_min"] and r5["lufs_max"] <= -15.5)
            and r5["max_true_peak_dbtp"] <= -1.0
            and r5["total_clips"] == 0
            and r5["max_digital_zero_ms"] <= 50.0
        )
        gates["G7_rtf_le_035"] = r5["avg_rtf"] <= 0.35
    report["gates"] = gates
    report["passed_all_gates"] = bool(gates) and all(gates.values())

    rep_path = out_dir / "eval_report.json"
    rep_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    compact = {
        "tag": args.tag,
        "passed_all_gates": report["passed_all_gates"],
        "gates": gates,
        "bench10": {k: v for k, v in b10.items() if k != "samples"} if b10 else None,
        "radio5": {k: v for k, v in r5.items() if k != "samples"} if r5 else None,
    }
    print(f"\n[radio-eval] FINAL SUMMARY ({args.tag}):\n{json.dumps(compact, indent=2, ensure_ascii=False)}", flush=True)


if __name__ == "__main__":
    main()
