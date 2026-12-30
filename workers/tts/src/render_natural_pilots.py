"""
Nghe Ke — Phase 4 Warm Natural Storytelling Voice Audition, 6-Voice Casting & 8 Pilot Episodes Renderer.

Uses 100% official Apache-2.0 48 kHz voices from `pnnbao-ump/VieNeu-TTS-v3-Turbo` (`voices_v3_turbo.json`,
ZERO ref_audio distortion) + `NaturalStoryteller` (paragraph-level breath units 120-240 chars, expressive
sampling + Best-of-3 prosody reranker, warm intimate studio mastering + warm midnight acoustic bed).

Phases:
  --phase temp_check : Compare temperature 0.78 vs 0.82 vs 0.85 & verify CUDA seed diversity + 0 babble.
  --phase audition   : Audition all 8 official Apache-2.0 expressive voices on the ~136-word benchmark
                       excerpt (Ô Quan Chưởng + Đà Lạt), measuring Whisper WER/CER, WPM, art_wpm,
                       F0 pitch expressiveness (semitones), LRA, and 0 clipping.
  --phase render     : Render 6 Voice Casting A/B clips + all 8 regionally voice-cast Warm Natural Pilot
                       Episodes into D:\\nghe-ke-ml\\samples\\tts\\NATURAL_RADIO_V4\\, run 100% ffprobe +
                       Whisper WER + LUFS/TP/clip verification, and write README-CASTING.md.
"""
from __future__ import annotations

import argparse
import gc
import json
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf

VIENEU_ROOT = Path("/mnt/d/nghe-ke-ml/tools/VieNeu-TTS")
if VIENEU_ROOT.exists():
    sys.path.insert(0, str(VIENEU_ROOT / "src"))

from natural_storyteller import (
    SR,
    ExpressiveSamplingConfig,
    compute_f0_and_expressiveness,
    compute_pacing_metrics,
    evaluate_clean_wav_with_whisper,
    export_m4a_64k,
    ffprobe_verify,
    find_ffmpeg_exe,
    find_ffprobe_exe,
    measure_audio_hygiene,
    mix_warm_midnight_bed,
    parse_natural_breath_units,
    synthesize_story_natural,
)
from render_pilot_episodes import (
    DEFAULT_SCRIPT_MD,
    EPISODE_CATALOG,
    parse_pilot_scripts_from_markdown,
)

DEFAULT_OUT_ROOT = Path("/mnt/d/nghe-ke-ml/samples/tts/NATURAL_RADIO_V4")
DEFAULT_RUN_ROOT = Path("/mnt/d/nghe-ke-ml/runs/tts/natural_v4")
BASE_REPO = "pnnbao-ump/VieNeu-TTS-v3-Turbo"

# Atmospheric ~136-word benchmark excerpt (Ô Quan Chưởng + Đà Lạt) for 8-voice audition
AUDITION_EXCERPT = (
    "Đi qua đầu phố Hàng Chiếu ở phường Hoàn Kiếm hàng trăm lần, bạn có thấy tấm bia đá bên phải vòm cổng "
    "Ô Quan Chưởng không? Dựng năm một nghìn bảy trăm bốn mươi chín, tên gốc là Đông Hà Môn, đây là cửa ô "
    "duy nhất của thành Thăng Long xưa còn nguyên vẹn dưới nắng chiều phố cổ.\n\n"
    "Năm giờ sáng ở phường Xuân Hương, Đà Lạt, sương vẫn phủ trắng mặt hồ. Cái lạnh lúc tờ mờ sáng không "
    "buốt rát như gió mùa ngoài Bắc, mà len khẽ qua cổ áo khoác, khiến hơi thở tan thành từng làn khói mỏng. "
    "Giữa màn sương dày ấy, đôi khi người đi một mình vẫn thoáng nghe hai tiếng chuông xe đạp cũ vang lên "
    "chậm rãi, khoan thai từ đỉnh dốc xuống rồi bỗng im bặt."
)

# Rich atmospheric Hanoi-night storytelling passage for the 6 Voice Casting A/B clips (~95 words, ~35s)
CASTING_PASSAGE = (
    "Đêm khuya trên phố cổ Hà Nội, ánh đèn vàng dịu vẫn lặng lẽ hắt bóng lên những mái ngói rêu phong đầu "
    "phố Hàng Chiếu. Đi qua vòm gạch cũ Ô Quan Chưởng hàng trăm lần, có bao giờ bạn dừng lại một nhịp để "
    "nghe tiếng gió thì thầm chuyện hơn hai trăm năm trước?\n\n"
    "Mỗi con phố, mỗi mái đình trên bản đồ ba mươi tư tỉnh thành đều giữ một ký ức riêng chưa kịp kể hết. "
    "Mời bạn ngồi xuống bên chén trà ấm, và cùng Nghe Kể lắng nghe câu chuyện đêm nay."
)


@dataclass(frozen=True)
class VoiceSpec:
    name: str
    slug: str
    gender: str
    region: str
    style_label: str
    nominal_wps: float = 4.2


AUDITION_VOICES: list[VoiceSpec] = [
    VoiceSpec("Thiện Minh", "cast-thien-minh", "Nam", "Bắc", "kể chuyện", 4.35),
    VoiceSpec("Thanh Bình", "cast-thanh-binh", "Nam", "Bắc", "kể chuyện", 4.35),
    VoiceSpec("Thái Sơn", "cast-thai-son", "Nam", "Nam", "kể chuyện", 3.65),
    VoiceSpec("Đức Trí", "cast-duc-tri", "Nam", "Nam", "đọc truyện", 3.00),
    VoiceSpec("Quang Sơn", "cast-quang-son", "Nam", "Trung", "tự nhiên", 3.70),
    VoiceSpec("Ngọc Linh", "cast-ngoc-linh", "Nữ", "Bắc", "kể chuyện", 4.10),
    VoiceSpec("Quỳnh Anh", "cast-quynh-anh", "Nữ", "Bắc", "đọc truyện", 3.95),
    VoiceSpec("Thục Đoan", "cast-thuc-doan", "Nữ", "Nam", "kể chuyện", 3.85),
]

CASTING_SIX_SLUGS: list[str] = [
    "cast-thien-minh",
    "cast-thai-son",
    "cast-quang-son",
    "cast-ngoc-linh",
    "cast-thuc-doan",
    "cast-duc-tri",
]

# Data-driven regional casting locked from Step 2 (8-voice Apache-2.0 audition)
DEFAULT_EPISODE_CAST: dict[int, dict[str, str]] = {
    1: {"voice": "Thiện Minh", "rationale": "Nam Bắc kể chuyện (13,57% WER · 3,39 st) — ấm áp, lôi cuốn mở màn toàn quốc"},
    2: {"voice": "Thiện Minh", "rationale": "Nam Bắc kể chuyện (13,57% WER · 3,39 st) — chất giọng trầm ấm phố cổ Hà Nội"},
    3: {"voice": "Quang Sơn", "rationale": "Nam Trung tự nhiên (3,14 st · 2,20 LU) — sắc thái miền Trung mộc mạc cho Cố đô Huế"},
    4: {"voice": "Quỳnh Anh", "rationale": "Nữ Bắc đọc truyện (11,43% WER · 3,03 st) — truyền cảm dịu nhẹ cho giai thoại Hội An"},
    5: {"voice": "Thái Sơn", "rationale": "Nam Nam kể chuyện (203,7 wpm · 2,87 st) — ấm áp gần gũi cho Sài Gòn – TP.HCM"},
    6: {"voice": "Đức Trí", "rationale": "Quán quân Nam Nam đọc truyện (8,57% WER · 167,6 wpm · 3,23 st · 105,6 Hz) — nhịp đêm khuya chuẩn 3,5p Đà Lạt"},
    7: {"voice": "Đức Trí", "rationale": "Quán quân Nam Nam đọc truyện (8,57% WER · 105,6 Hz) — trầm hùng trang trọng cho Biển Đông"},
    8: {"voice": "Ngọc Linh", "rationale": "Nữ Bắc kể chuyện (11,43% WER · 2,13 LU) — dịu dàng hoài niệm cho chiến dịch Hỏi Ông Bà"},
}


def release_gpu(tts_obj=None) -> None:
    if tts_obj is not None:
        del tts_obj
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.synchronize()
            torch.cuda.empty_cache()
    except Exception:
        pass


def load_tts_and_asr(load_asr: bool = True):
    from faster_whisper import WhisperModel
    from vieneu import Vieneu

    print(f"[v4] Loading official Apache-2.0 {BASE_REPO} on CUDA...", flush=True)
    tts = Vieneu(mode="v3turbo", backbone_repo=BASE_REPO)
    asr = None
    if load_asr:
        print("[v4] Loading faster-whisper small on CPU int8...", flush=True)
        asr = WhisperModel("small", device="cpu", compute_type="int8")
    return tts, asr


def run_temp_check(run_root: Path, ffmpeg_exe: str) -> dict[str, Any]:
    """Compare temperature 0.78 vs 0.82 vs 0.85 on Thiện Minh & Ngọc Linh and verify seed diversity."""
    out_dir = run_root / "temp_check"
    out_dir.mkdir(parents=True, exist_ok=True)
    tts, asr = load_tts_and_asr(load_asr=True)
    units = parse_natural_breath_units(CASTING_PASSAGE, min_unit_chars=120, max_unit_chars=240, seed=42)
    print(f"[temp_check] Parsed {len(units)} breath units: {[len(u.text) for u in units]}", flush=True)

    # First verify seed diversity directly on unit 0
    import torch

    durs = []
    for s in (101, 202, 303):
        torch.manual_seed(s)
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(s)
        w = tts.infer(
            units[0].text,
            voice="Thiện Minh",
            use_ref_codes=True,
            temperature=0.82,
            top_k=45,
            top_p=0.94,
            repetition_penalty=1.06,
            max_chars=300,
            max_new_frames=340,
        )
        durs.append(round(len(w) / SR, 3))
    print(f"[temp_check] Seed diversity check (3 seeds on unit 0): durations={durs} (distinct={len(set(durs)) > 1})", flush=True)

    results = []
    with tempfile.TemporaryDirectory(dir=str(out_dir)) as td:
        tmp_dir = Path(td)
        for temp in (0.78, 0.82, 0.85):
            cfg = ExpressiveSamplingConfig(
                temperature=temp,
                top_k=45,
                top_p=0.94,
                repetition_penalty=1.06,
                n_candidates=3,
            )
            for voice in ("Thiện Minh", "Ngọc Linh"):
                out_wav = out_dir / f"t{int(round(temp*100))}_{voice.replace(' ', '_')}.wav"
                wav, hyg, ulogs, gen_sec = synthesize_story_natural(
                    tts,
                    units,
                    voice=voice,
                    cfg=cfg,
                    ffmpeg_exe=ffmpeg_exe,
                    out_clean_wav=out_wav,
                    tmp_dir=tmp_dir,
                    lead_in_sec=0.38,
                    base_seed=2026,
                    asr=asr,
                    asr_rerank_top_k=2,
                )
                pacing = compute_pacing_metrics(wav, CASTING_PASSAGE, SR)
                expr = compute_f0_and_expressiveness(wav, SR)
                asr_res = evaluate_clean_wav_with_whisper(wav, CASTING_PASSAGE, asr, SR)
                rec = {
                    "temperature": temp,
                    "voice": voice,
                    "duration_sec": hyg["duration_sec"],
                    "wpm": pacing["avg_wpm"],
                    "art_wpm": pacing["articulation_wpm"],
                    "f0_std_st": expr["f0_std_semitones"],
                    "f0_median_hz": expr["f0_median_hz"],
                    "lra_lu": hyg["lra_lu"],
                    "lufs": hyg["lufs"],
                    "tp_dbtp": hyg["true_peak_dbtp"],
                    "clips": hyg["clips"],
                    "wer_norm_pct": asr_res["whisper_num_norm_wer_pct"],
                    "cer_norm_pct": asr_res["whisper_num_norm_cer_pct"],
                    "max_dur_ratio": max(u["dur_ratio"] for u in ulogs),
                    "gen_sec": round(gen_sec, 2),
                }
                results.append(rec)
                print(
                    f"  temp={temp:.2f} | {voice:12s} | WER={rec['wer_norm_pct']:5.2f}% CER={rec['cer_norm_pct']:4.2f}% "
                    f"| WPM={rec['wpm']:5.1f} art={rec['art_wpm']:5.1f} | F0_std={rec['f0_std_st']:.2f}st "
                    f"| LRA={rec['lra_lu']:.2f} | max_ratio={rec['max_dur_ratio']:.2f} | clips={rec['clips']}",
                    flush=True,
                )

    release_gpu(tts)
    summary = {"seed_diversity_durs": durs, "results": results}
    (out_dir / "temp_check.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    return summary


def run_voice_audition(
    run_root: Path,
    ffmpeg_exe: str,
    *,
    temperature: float = 0.82,
    top_k: int = 45,
    top_p: float = 0.94,
    rep_penalty: float = 1.06,
    n_candidates: int = 3,
) -> dict[str, Any]:
    """Audition all 8 official Apache-2.0 voices on the 136-word Hanoi + Đà Lạt benchmark excerpt."""
    out_dir = run_root / "audition_8voices"
    out_dir.mkdir(parents=True, exist_ok=True)
    tts, asr = load_tts_and_asr(load_asr=True)

    units = parse_natural_breath_units(
        AUDITION_EXCERPT,
        min_unit_chars=120,
        max_unit_chars=240,
        scene_pause_range=(1.15, 1.30),
        beat_pause_range=(0.45, 0.95),
        tail_pause_sec=0.80,
        seed=42,
    )
    print(f"\n[audition] Excerpt words={len(AUDITION_EXCERPT.split())}, breath units={len(units)} chars={[len(u.text) for u in units]}", flush=True)
    for i, u in enumerate(units):
        print(f"  unit[{i}] ({len(u.text)}ch, pause={u.pause_after_sec}s): {u.text}", flush=True)

    cfg = ExpressiveSamplingConfig(
        temperature=temperature,
        top_k=top_k,
        top_p=top_p,
        repetition_penalty=rep_penalty,
        n_candidates=n_candidates,
    )

    rows = []
    with tempfile.TemporaryDirectory(dir=str(out_dir)) as td:
        tmp_dir = Path(td)
        for vi, vs in enumerate(AUDITION_VOICES):
            wav_path = out_dir / f"{vi+1:02d}_{vs.slug}.wav"
            wav, hyg, ulogs, gen_sec = synthesize_story_natural(
                tts,
                units,
                voice=vs.name,
                cfg=cfg,
                ffmpeg_exe=ffmpeg_exe,
                out_clean_wav=wav_path,
                tmp_dir=tmp_dir,
                lead_in_sec=0.40,
                base_seed=3000 + vi * 500,
                asr=asr,
                asr_rerank_top_k=3,
                nominal_wps=vs.nominal_wps,
            )
            pacing = compute_pacing_metrics(wav, AUDITION_EXCERPT, SR)
            expr = compute_f0_and_expressiveness(wav, SR)
            asr_res = evaluate_clean_wav_with_whisper(wav, AUDITION_EXCERPT, asr, SR)
            rtf = round(gen_sec / max(hyg["duration_sec"], 1e-6), 3)

            row = {
                "voice": vs.name,
                "slug": vs.slug,
                "gender": vs.gender,
                "region": vs.region,
                "style": vs.style_label,
                "duration_sec": hyg["duration_sec"],
                "avg_wpm": pacing["avg_wpm"],
                "articulation_wpm": pacing["articulation_wpm"],
                "pause_ratio": pacing["pause_ratio"],
                "f0_median_hz": expr["f0_median_hz"],
                "f0_std_semitones": expr["f0_std_semitones"],
                "f0_iqr_semitones": expr["f0_iqr_semitones"],
                "voiced_rms_std_db": expr["voiced_rms_std_db"],
                "lufs": hyg["lufs"],
                "lra_lu": hyg["lra_lu"],
                "true_peak_dbtp": hyg["true_peak_dbtp"],
                "clips": hyg["clips"],
                "max_digital_zero_ms": hyg["max_digital_zero_ms"],
                "whisper_num_norm_wer_pct": asr_res["whisper_num_norm_wer_pct"],
                "whisper_num_norm_cer_pct": asr_res["whisper_num_norm_cer_pct"],
                "whisper_raw_wer_pct": asr_res["whisper_wer_pct"],
                "whisper_raw_cer_pct": asr_res["whisper_cer_pct"],
                "rtf_best_of_3": rtf,
                "asr_hyp": asr_res["asr_hyp"],
                "units": ulogs,
            }
            rows.append(row)
            print(
                f"  [{vi+1}/8] {vs.name:12s} ({vs.gender}/{vs.region:5s}/{vs.style_label:10s}) | "
                f"WER={row['whisper_num_norm_wer_pct']:5.2f}% CER={row['whisper_num_norm_cer_pct']:4.2f}% | "
                f"WPM={row['avg_wpm']:5.1f} (art {row['articulation_wpm']:5.1f}) | "
                f"F0={row['f0_median_hz']:5.1f}Hz std={row['f0_std_semitones']:.2f}st | "
                f"LRA={row['lra_lu']:.2f}LU | LUFS={row['lufs']:.2f} TP={row['true_peak_dbtp']:.2f} clips={row['clips']}",
                flush=True,
            )

    # Also measure Phase 3 baseline F0 & LRA from PILOT_EPISODES_READY for honest before/after comparison
    p3_dir = Path("/mnt/d/nghe-ke-ml/samples/tts/PILOT_EPISODES_READY/01_clean_wav_48k")
    p3_stats = []
    if p3_dir.is_dir():
        for wp in sorted(p3_dir.glob("*.wav")):
            y, s = sf.read(str(wp), dtype="float32", always_2d=False)
            ex = compute_f0_and_expressiveness(y, s)
            hy = measure_audio_hygiene(wp)
            p3_stats.append(
                {
                    "file": wp.name,
                    "f0_median_hz": ex["f0_median_hz"],
                    "f0_std_semitones": ex["f0_std_semitones"],
                    "voiced_rms_std_db": ex["voiced_rms_std_db"],
                    "lra_lu": hy["lra_lu"],
                }
            )
        if p3_stats:
            print(
                f"\n[audition] Phase 3 baseline avg (8 clean pilots): "
                f"F0_std={np.mean([x['f0_std_semitones'] for x in p3_stats]):.2f}st | "
                f"RMS_std={np.mean([x['voiced_rms_std_db'] for x in p3_stats]):.2f}dB | "
                f"LRA={np.mean([x['lra_lu'] for x in p3_stats]):.2f}LU",
                flush=True,
            )

    release_gpu(tts)
    report = {
        "sampling": {
            "temperature": temperature,
            "top_k": top_k,
            "top_p": top_p,
            "repetition_penalty": rep_penalty,
            "n_candidates": n_candidates,
        },
        "excerpt_words": len(AUDITION_EXCERPT.split()),
        "voices": rows,
        "phase3_baseline_acoustics": p3_stats,
    }
    (out_dir / "audition_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n[audition] Saved report -> {out_dir / 'audition_report.json'}", flush=True)
    return report


def build_episode_breath_units(lines: list[tuple[str, bool]], episode_num: int) -> tuple[list, float]:
    """Build natural paragraph-level breath units per pilot episode (conversational flow, zero mid-sentence chopping)."""
    if episode_num == 1:
        # Short 18-20s Launch Trailer: brisk, warm, punchy scene transitions
        units = parse_natural_breath_units(
            lines,
            min_unit_chars=90,
            max_unit_chars=220,
            scene_pause_range=(0.55, 0.72),
            beat_pause_range=(0.35, 0.60),
            tail_pause_sec=0.65,
            pause_scale=0.95,
            seed=100 + episode_num,
        )
        lead_in = 0.28
    elif episode_num == 6:
        # 3.5-minute Midnight Đà Lạt Podcast: warm unhurried scene breaths (1.15-1.38s) & smooth intra-para beats
        units = parse_natural_breath_units(
            lines,
            min_unit_chars=125,
            max_unit_chars=238,
            scene_pause_range=(1.15, 1.38),
            beat_pause_range=(0.45, 1.10),
            tail_pause_sec=1.15,
            pause_scale=1.05,
            seed=100 + episode_num,
        )
        lead_in = 0.55
    else:
        # 55-65s Regional Stories: lush paragraph flow, warm scene breaks (1.10-1.32s)
        units = parse_natural_breath_units(
            lines,
            min_unit_chars=120,
            max_unit_chars=238,
            scene_pause_range=(1.10, 1.32),
            beat_pause_range=(0.40, 1.00),
            tail_pause_sec=0.85,
            pause_scale=1.00,
            seed=100 + episode_num,
        )
        lead_in = 0.40
    return units, lead_in


def write_readme_casting(out_root: Path, manifest: dict[str, Any]) -> None:
    """Write comprehensive README-CASTING.md in NATURAL_RADIO_V4 with audition, casting & pilot tables."""
    aud = manifest.get("audition_voices") or []
    casts = manifest["casting_clips"]
    eps = manifest["episodes"]
    samp = manifest["sampling"]

    avg_ep_wer = round(float(np.mean([e["whisper_num_norm_wer_pct"] for e in eps])), 2)
    avg_ep_f0 = round(float(np.mean([e["f0_std_semitones"] for e in eps])), 2)
    avg_ep_lra = round(float(np.mean([e["clean_lra_lu"] for e in eps])), 2)
    total_m4a_kb = round(sum(e["mobile_m4a_kb"] for e in eps) + sum(c["mobile_m4a_kb"] for c in casts), 1)
    all_fp_ok = manifest["all_ffprobe_ok"]
    all_zero_clips = manifest["all_zero_clips"]

    lines = [
        "# Nghe Kể — Phase 4 Warm Natural Storytelling Radio (`NATURAL_RADIO_V4`)",
        "",
        "> **Mục tiêu trực tiếp giải quyết góp ý Founder**: *\"giọng chưa được tự nhiên lắm, còn hơi khô khăn 1 chút\"*",
        "",
        f"- **100% Apache-2.0 sạch thương mại**: Dùng trực tiếp các giọng kể chuyện 48 kHz chính thức của [`pnnbao-ump/VieNeu-TTS-v3-Turbo`](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) (`voices_v3_turbo.json`, không ép `ref_audio` làm cứng/méo ngữ điệu).",
        f"- **Kiến trúc `NaturalStoryteller` v4**:",
        f"  1. **Gộp nhịp thở cấp đoạn văn (`120–240` ký tự, 2–3 câu liền mạch)** thay vì cắt lẻ từng câu ngắn — khôi phục ngữ điệu lên xuống tự nhiên giữa các vế/câu và hơi thở thật của người kể.",
        f"  2. **Sampling biểu cảm + Best-of-{samp['n_candidates']} Prosody Reranker** (`temperature={samp['temperature']}, top_k={samp['top_k']}, top_p={samp['top_p']}, repetition_penalty={samp['repetition_penalty']}`) — chọn bản đọc có độ biểu cảm cao độ (`F0 std`), nhịp điệu tự nhiên và phát âm chuẩn tiếng Việt nhất.",
        f"  3. **Warm Intimate Studio Mastering 48 kHz**: HPF 75 Hz · ấm ngực `+2,6 dB @ 145 Hz` · gọt hộp `-1,2 dB @ 380 Hz` · gần gũi `+1,4 dB @ 2,2 kHz` · khử khô gắt `-2,6 dB @ 3,6 kHz` & `-1,5 dB @ 7,5 kHz` · bão hòa đèn nhẹ (`tanh` 4× oversample) · phản xạ phòng trà gỗ siêu mịn (`19 ms / 41 ms`) · nén opto mượt · 2-Pass EBU R128 `loudnorm` (`I=-16, TP=-1,0, LRA=10`) · nền phòng ấm `-54 dBFS` trộn sau master.",
        f"  4. **Warm Midnight Acoustic Bed**: Nền mưa đêm / gió phố cổ / sóng Biển Đông kết hợp pad hòa âm lo-fi siêu dịu (`-27 dBFS`, sidechain ducking `-4,5 dB` attack 40 ms / release 450 ms, 100% procedural miễn phí bản quyền).",
        f"- **Kiểm chứng tổng thể**: `ffprobe` **100% PASS ({'ĐẠT' if all_fp_ok else 'FAIL'})** · **`0` clipping ({'ĐẠT' if all_zero_clips else 'FAIL'})** · Whisper `small` TB 8 tập Pilot: **`{avg_ep_wer:.2f}%` WER chuẩn số** · Biểu cảm cao độ TB: **`{avg_ep_f0:.2f}` semitones** · Độ động TB: **`{avg_ep_lra:.2f}` LU** · Tổng dung lượng 14 tệp `mobile_m4a_64k/`: **`{total_m4a_kb:.1f} KB`** (`{total_m4a_kb/1024:.2f} MB`).",
        "",
        "## 1. Cấu trúc thư mục xuất bản",
        "",
        "- `mobile_m4a_64k/`: **Bản nghe chính cho Web Demo `/demo` & Mobile** — M4A AAC-LC `64 kbps @ 48 kHz mono (+faststart)` xuất từ **Warm Broadcast Ambience Master** (ấm, giàu cảm xúc, có nền đêm khuya dịu nhẹ ngay khi bấm Play!).",
        "- `broadcast_ambience_48k/`: Bản phát sóng `WAV 48 kHz mono PCM_16` đã trộn nền Midnight Acoustic Bed (`-16 LUFS`, `≤ -1,0 dBTP`, `0` clip) dùng ghép video TikTok/Reels/YouTube.",
        "- `clean_wav_48k/`: Bản giọng kể studio ấm sạch `WAV 48 kHz mono PCM_16` (`-16 LUFS`, `LRA=10`, nền phòng `-54 dBFS`, không nhạc nền) dùng chấm Whisper WER & hậu kỳ riêng.",
        "- `clean_m4a_64k/`: Bản M4A `64 kbps` xuất từ `clean_wav_48k/` để so sánh A/B sạch vs có nền.",
        "",
    ]

    if aud:
        lines.extend(
            [
                "## 2. Kết quả Audition 8 giọng Apache-2.0 (`VieNeu-TTS-v3-Turbo`, trích đoạn 136 từ Ô Quan Chưởng + Đà Lạt)",
                "",
                "| Giọng | Giới tính · Vùng · Phong cách | Whisper WER (Chuẩn số) | CER | WPM (Thực / Nhả chữ) | Cao độ (`F0 med / std`) | Độ động (`LRA`) | LUFS / dBTP | Clip |",
                "| :--- | :--- | --: | --: | :---: | :---: | --: | :---: | --: |",
            ]
        )
        for v in aud:
            lines.append(
                f"| **{v['voice']}** | {v['gender']} · {v['region']} · {v['style']} | "
                f"**{v['whisper_num_norm_wer_pct']:.2f}%** | {v['whisper_num_norm_cer_pct']:.2f}% | "
                f"{v['avg_wpm']:.1f} / {v['articulation_wpm']:.1f} | "
                f"{v['f0_median_hz']:.0f} Hz / **{v['f0_std_semitones']:.2f} st** | "
                f"{v['lra_lu']:.2f} LU | {v['lufs']:.2f} / {v['true_peak_dbtp']:.2f} | {v['clips']} |"
            )
        lines.append("")

    lines.extend(
        [
            "## 3. Bộ 6 Clip Casting So Sánh Giọng A/B (Cùng kịch bản đêm phố cổ Hà Nội)",
            "",
            "| Tệp (`mobile_m4a_64k/`) | Giọng | Vùng · Phong cách | Thời lượng | WPM | `F0 std` | LUFS (Clean / Amb) | dBTP | Clip | Whisper WER | M4A 64k | `ffprobe` |",
            "| :--- | :--- | :--- | --: | --: | --: | :---: | :---: | --: | --: | --: | :---: |",
        ]
    )
    for c in casts:
        lines.append(
            f"| `{c['slug']}.m4a` | **{c['voice']}** | {c['gender']} · {c['region']} · {c['style']} | "
            f"`{c['duration_sec']:.2f}s` | {c['avg_wpm']:.1f} | **{c['f0_std_semitones']:.2f} st** | "
            f"{c['clean_lufs']:.2f} / {c['amb_lufs']:.2f} | {c['clean_tp_dbtp']:.2f} / {c['amb_tp_dbtp']:.2f} | "
            f"{c['clean_clips']}/{c['amb_clips']} | **{c['whisper_num_norm_wer_pct']:.2f}%** | "
            f"`{c['mobile_m4a_kb']:.1f} KB` | **{'PASS' if c['all_ffprobe_ok'] else 'FAIL'}** |"
        )

    lines.extend(
        [
            "",
            "## 4. Bộ 8 Tập Pilot Phát Sóng — Phân Vai Theo Vùng Miền (`NATURAL_RADIO_V4`)",
            "",
            "| Tập | Tệp (`mobile_m4a_64k/`) | Giọng phân vai | Thời lượng | WPM | `F0 std` | LRA | LUFS (Clean / Amb) | dBTP | Clip | Whisper WER (Chuẩn số / Thô) | M4A 64k | `ffprobe` |",
            "| :---: | :--- | :--- | --: | --: | --: | --: | :---: | :---: | --: | :---: | --: | :---: |",
        ]
    )
    for e in eps:
        lines.append(
            f"| `#{e['num']:02d}` | `{e['slug']}.m4a` | **{e['voice']}** ({e['voice_region']}) | "
            f"`{e['duration_sec']:.2f}s` | {e['avg_wpm']:.1f} | **{e['f0_std_semitones']:.2f} st** | "
            f"{e['clean_lra_lu']:.2f} | {e['clean_lufs']:.2f} / {e['amb_lufs']:.2f} | "
            f"{e['clean_tp_dbtp']:.2f} / {e['amb_tp_dbtp']:.2f} | {e['clean_clips']}/{e['amb_clips']} | "
            f"**{e['whisper_num_norm_wer_pct']:.2f}%** / {e['whisper_wer_pct']:.2f}% | "
            f"`{e['mobile_m4a_kb']:.1f} KB` | **{'PASS' if e['all_ffprobe_ok'] else 'FAIL'}** |"
        )

    lines.extend(
        [
            "",
            "## 5. Ghi công giấy phép thương mại sạch 100% (`Apache-2.0`)",
            "",
            "```text",
            "Giọng kể AI biên tập cục bộ trên nền mô hình mở VieNeu-TTS-v3-Turbo (pnnbao-ump/VieNeu-TTS-v3-Turbo, giấy phép Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0) cùng các giọng chính thức tích hợp sẵn. Âm nền đêm khuya được tổng hợp procedural nội bộ (0% bản quyền bên thứ ba).",
            "```",
            "",
        ]
    )
    (out_root / "README-CASTING.md").write_text("\n".join(lines), encoding="utf-8")


def run_render_all(
    out_root: Path,
    run_root: Path,
    script_md: Path,
    ffmpeg_exe: str,
    ffprobe_exe: str,
    *,
    temperature: float = 0.82,
    top_k: int = 45,
    top_p: float = 0.94,
    rep_penalty: float = 1.06,
    n_candidates: int = 3,
    episode_cast: dict[int, dict[str, str]] | None = None,
    only_episodes: set[int] | None = None,
    skip_casting: bool = False,
) -> dict[str, Any]:
    """Render 6 Voice Casting A/B clips + all 8 regionally voice-cast Pilot Episodes with full verification."""
    cast_map = episode_cast or DEFAULT_EPISODE_CAST
    clean_wav_dir = out_root / "clean_wav_48k"
    amb_wav_dir = out_root / "broadcast_ambience_48k"
    mobile_m4a_dir = out_root / "mobile_m4a_64k"
    clean_m4a_dir = out_root / "clean_m4a_64k"
    for d in (clean_wav_dir, amb_wav_dir, mobile_m4a_dir, clean_m4a_dir, run_root):
        d.mkdir(parents=True, exist_ok=True)

    parsed_scripts = parse_pilot_scripts_from_markdown(script_md)
    tts, asr = load_tts_and_asr(load_asr=True)
    cfg = ExpressiveSamplingConfig(
        temperature=temperature,
        top_k=top_k,
        top_p=top_p,
        repetition_penalty=rep_penalty,
        n_candidates=n_candidates,
    )

    voice_by_slug = {v.slug: v for v in AUDITION_VOICES}
    voice_by_name = {v.name: v for v in AUDITION_VOICES}

    # Load audition results if already generated in run_root
    audition_voices = None
    aud_path = run_root / "audition_8voices" / "audition_report.json"
    if aud_path.is_file():
        audition_voices = json.loads(aud_path.read_text(encoding="utf-8")).get("voices")

    prev_manifest_path = out_root / "manifest_v4.json"
    prev_manifest = json.loads(prev_manifest_path.read_text(encoding="utf-8")) if prev_manifest_path.is_file() else {}

    casting_reports: list[dict[str, Any]] = []
    episode_reports: list[dict[str, Any]] = []

    with tempfile.TemporaryDirectory(dir=str(run_root)) as td:
        tmp_dir = Path(td)

        # ── Part A: 6 Voice Casting A/B Samples ──────────────────────────────
        if skip_casting and prev_manifest.get("casting_clips"):
            casting_reports = prev_manifest["casting_clips"]
            print("[render] Reusing existing 6 casting clips from manifest_v4.json", flush=True)
        else:
            cast_units = parse_natural_breath_units(
                CASTING_PASSAGE,
                min_unit_chars=120,
                max_unit_chars=238,
                scene_pause_range=(1.15, 1.30),
                beat_pause_range=(0.45, 0.90),
                tail_pause_sec=0.85,
                seed=77,
            )
            print(f"\n[render] === Rendering 6 Voice Casting A/B Clips ({len(cast_units)} breath units each) ===", flush=True)
            for ci, slug in enumerate(CASTING_SIX_SLUGS):
                vs = voice_by_slug[slug]
                clean_wav = clean_wav_dir / f"{slug}.wav"
                amb_wav = amb_wav_dir / f"{slug}.wav"
                mob_m4a = mobile_m4a_dir / f"{slug}.m4a"
                cln_m4a = clean_m4a_dir / f"{slug}.m4a"

                print(f"  [cast {ci+1}/6] {vs.name} ({vs.gender} · {vs.region} · {vs.style_label}) -> {slug}.m4a", flush=True)
                wav, clean_hyg, ulogs, gen_sec = synthesize_story_natural(
                    tts,
                    cast_units,
                    voice=vs.name,
                    cfg=cfg,
                    ffmpeg_exe=ffmpeg_exe,
                    out_clean_wav=clean_wav,
                    tmp_dir=tmp_dir,
                    lead_in_sec=0.40,
                    base_seed=5000 + ci * 401,
                    asr=asr,
                    asr_rerank_top_k=3,
                    nominal_wps=vs.nominal_wps,
                )
                amb_hyg = mix_warm_midnight_bed(
                    clean_wav,
                    amb_wav,
                    tmp_dir,
                    ffmpeg_exe,
                    profile="old_quarter_breeze",
                    ambience_dbfs=-27.0,
                    seed=5100 + ci,
                )
                mob_kb = export_m4a_64k(amb_wav, mob_m4a, ffmpeg_exe)
                cln_kb = export_m4a_64k(clean_wav, cln_m4a, ffmpeg_exe)

                pacing = compute_pacing_metrics(wav, CASTING_PASSAGE, SR)
                expr = compute_f0_and_expressiveness(wav, SR)
                asr_res = evaluate_clean_wav_with_whisper(wav, CASTING_PASSAGE, asr, SR)

                fp_clean = ffprobe_verify(clean_wav, ffprobe_exe)
                fp_amb = ffprobe_verify(amb_wav, ffprobe_exe)
                fp_mob = ffprobe_verify(mob_m4a, ffprobe_exe)
                fp_cln_m4a = ffprobe_verify(cln_m4a, ffprobe_exe)
                all_fp_ok = all(x["ffprobe_ok"] for x in (fp_clean, fp_amb, fp_mob, fp_cln_m4a))

                rec = {
                    "slug": slug,
                    "voice": vs.name,
                    "gender": vs.gender,
                    "region": vs.region,
                    "style": vs.style_label,
                    "duration_sec": clean_hyg["duration_sec"],
                    "avg_wpm": pacing["avg_wpm"],
                    "articulation_wpm": pacing["articulation_wpm"],
                    "pause_ratio": pacing["pause_ratio"],
                    "f0_median_hz": expr["f0_median_hz"],
                    "f0_std_semitones": expr["f0_std_semitones"],
                    "voiced_rms_std_db": expr["voiced_rms_std_db"],
                    "clean_lufs": clean_hyg["lufs"],
                    "clean_lra_lu": clean_hyg["lra_lu"],
                    "clean_tp_dbtp": clean_hyg["true_peak_dbtp"],
                    "clean_clips": clean_hyg["clips"],
                    "amb_lufs": amb_hyg["lufs"],
                    "amb_tp_dbtp": amb_hyg["true_peak_dbtp"],
                    "amb_clips": amb_hyg["clips"],
                    "mobile_m4a_kb": mob_kb,
                    "clean_m4a_kb": cln_kb,
                    "whisper_wer_pct": asr_res["whisper_wer_pct"],
                    "whisper_num_norm_wer_pct": asr_res["whisper_num_norm_wer_pct"],
                    "whisper_num_norm_cer_pct": asr_res["whisper_num_norm_cer_pct"],
                    "asr_hyp": asr_res["asr_hyp"],
                    "ffprobe": {
                        "clean_wav": fp_clean,
                        "broadcast_ambience_wav": fp_amb,
                        "mobile_m4a": fp_mob,
                        "clean_m4a": fp_cln_m4a,
                    },
                    "all_ffprobe_ok": all_fp_ok,
                    "gen_sec": round(gen_sec, 2),
                }
                casting_reports.append(rec)
                print(
                    f"    -> dur={rec['duration_sec']:.2f}s WPM={rec['avg_wpm']:.1f} F0_std={rec['f0_std_semitones']:.2f}st "
                    f"LUFS={rec['clean_lufs']}/{rec['amb_lufs']} TP={rec['clean_tp_dbtp']}/{rec['amb_tp_dbtp']} "
                    f"WER={rec['whisper_num_norm_wer_pct']:.2f}% M4A={mob_kb}KB ffprobe={'PASS' if all_fp_ok else 'FAIL'}",
                    flush=True,
                )

        # ── Part B: 8 Regionally Voice-Cast Warm Natural Pilot Episodes ──────
        print("\n[render] === Rendering 8 Warm Natural Pilot Episodes ===", flush=True)
        prev_ep_by_num = {int(e["num"]): e for e in prev_manifest.get("episodes", [])}
        for meta in EPISODE_CATALOG:
            if only_episodes and meta.num not in only_episodes and meta.num in prev_ep_by_num:
                episode_reports.append(prev_ep_by_num[meta.num])
                print(f"  [ep #{meta.num:02d}] Reusing existing {meta.slug} from manifest_v4.json", flush=True)
                continue

            p = parsed_scripts[meta.num]
            c_info = cast_map[meta.num]
            voice_name = c_info["voice"]
            vs = voice_by_name.get(voice_name)
            units, lead_in = build_episode_breath_units(p["lines"], meta.num)

            clean_wav = clean_wav_dir / f"{meta.slug}.wav"
            amb_wav = amb_wav_dir / f"{meta.slug}.wav"
            mob_m4a = mobile_m4a_dir / f"{meta.slug}.m4a"
            cln_m4a = clean_m4a_dir / f"{meta.slug}.m4a"

            print(
                f"  [ep #{meta.num:02d}] {meta.slug} | voice={voice_name} ({vs.region if vs else '?'}) "
                f"| units={len(units)} chars={[len(u.text) for u in units]}",
                flush=True,
            )
            wav, clean_hyg, ulogs, gen_sec = synthesize_story_natural(
                tts,
                units,
                voice=voice_name,
                cfg=cfg,
                ffmpeg_exe=ffmpeg_exe,
                out_clean_wav=clean_wav,
                tmp_dir=tmp_dir,
                lead_in_sec=lead_in,
                base_seed=7000 + meta.num * 613,
                asr=asr,
                asr_rerank_top_k=3,
                nominal_wps=vs.nominal_wps if vs else 3.9,
            )
            amb_hyg = mix_warm_midnight_bed(
                clean_wav,
                amb_wav,
                tmp_dir,
                ffmpeg_exe,
                profile=meta.ambience_profile,
                ambience_dbfs=-27.0,
                seed=7200 + meta.num,
            )
            mob_kb = export_m4a_64k(amb_wav, mob_m4a, ffmpeg_exe)
            cln_kb = export_m4a_64k(clean_wav, cln_m4a, ffmpeg_exe)

            pacing = compute_pacing_metrics(wav, p["joined_markup"], SR)
            expr = compute_f0_and_expressiveness(wav, SR)
            asr_res = evaluate_clean_wav_with_whisper(wav, p["clean_spoken"], asr, SR)

            fp_clean = ffprobe_verify(clean_wav, ffprobe_exe)
            fp_amb = ffprobe_verify(amb_wav, ffprobe_exe)
            fp_mob = ffprobe_verify(mob_m4a, ffprobe_exe)
            fp_cln_m4a = ffprobe_verify(cln_m4a, ffprobe_exe)
            all_fp_ok = all(x["ffprobe_ok"] for x in (fp_clean, fp_amb, fp_mob, fp_cln_m4a))
            rtf = round(gen_sec / max(clean_hyg["duration_sec"], 1e-6), 3)

            rec = {
                "num": meta.num,
                "slug": meta.slug,
                "title": meta.title,
                "province": meta.province,
                "voice": voice_name,
                "voice_gender": vs.gender if vs else "",
                "voice_region": vs.region if vs else "",
                "voice_style": vs.style_label if vs else "",
                "voice_rationale": c_info.get("rationale", ""),
                "target_range_sec": list(meta.target_range_sec),
                "words": p["word_count"],
                "breath_units": len(units),
                "duration_sec": clean_hyg["duration_sec"],
                "avg_wpm": pacing["avg_wpm"],
                "articulation_wpm": pacing["articulation_wpm"],
                "pause_ratio": pacing["pause_ratio"],
                "f0_median_hz": expr["f0_median_hz"],
                "f0_std_semitones": expr["f0_std_semitones"],
                "voiced_rms_std_db": expr["voiced_rms_std_db"],
                "rtf_best_of_3": rtf,
                "clean_lufs": clean_hyg["lufs"],
                "clean_lra_lu": clean_hyg["lra_lu"],
                "clean_tp_dbtp": clean_hyg["true_peak_dbtp"],
                "clean_clips": clean_hyg["clips"],
                "clean_max_zero_ms": clean_hyg["max_digital_zero_ms"],
                "amb_lufs": amb_hyg["lufs"],
                "amb_lra_lu": amb_hyg["lra_lu"],
                "amb_tp_dbtp": amb_hyg["true_peak_dbtp"],
                "amb_clips": amb_hyg["clips"],
                "ambience_profile": meta.ambience_profile,
                "ambience_label": meta.ambience_label,
                "mobile_m4a_kb": mob_kb,
                "clean_m4a_kb": cln_kb,
                "whisper_wer_pct": asr_res["whisper_wer_pct"],
                "whisper_cer_pct": asr_res["whisper_cer_pct"],
                "whisper_num_norm_wer_pct": asr_res["whisper_num_norm_wer_pct"],
                "whisper_num_norm_cer_pct": asr_res["whisper_num_norm_cer_pct"],
                "asr_hyp": asr_res["asr_hyp"],
                "ffprobe": {
                    "clean_wav": fp_clean,
                    "broadcast_ambience_wav": fp_amb,
                    "mobile_m4a": fp_mob,
                    "clean_m4a": fp_cln_m4a,
                },
                "all_ffprobe_ok": all_fp_ok,
                "unit_logs": ulogs,
            }
            episode_reports.append(rec)
            print(
                f"    -> #{meta.num:02d} dur={rec['duration_sec']:.2f}s WPM={rec['avg_wpm']:.1f} (art {rec['articulation_wpm']:.1f}) "
                f"F0_std={rec['f0_std_semitones']:.2f}st LRA={rec['clean_lra_lu']:.2f}LU "
                f"LUFS={rec['clean_lufs']}/{rec['amb_lufs']} TP={rec['clean_tp_dbtp']}/{rec['amb_tp_dbtp']} "
                f"WER={rec['whisper_num_norm_wer_pct']:.2f}% (raw {rec['whisper_wer_pct']:.2f}%) M4A={mob_kb}KB "
                f"ffprobe={'PASS' if all_fp_ok else 'FAIL'}",
                flush=True,
            )

    release_gpu(tts)

    all_items = casting_reports + episode_reports
    manifest = {
        "engine": "NaturalStoryteller v4 (VieNeu-TTS-v3-Turbo Official Apache-2.0 Voices)",
        "license": "Apache-2.0 (100% commercial-safe; 0 CC-BY-NC assets)",
        "sampling": {
            "temperature": temperature,
            "top_k": top_k,
            "top_p": top_p,
            "repetition_penalty": rep_penalty,
            "n_candidates": n_candidates,
        },
        "avg_casting_wer_norm_pct": round(float(np.mean([c["whisper_num_norm_wer_pct"] for c in casting_reports])), 2),
        "avg_episode_wer_norm_pct": round(float(np.mean([e["whisper_num_norm_wer_pct"] for e in episode_reports])), 2),
        "avg_episode_wer_raw_pct": round(float(np.mean([e["whisper_wer_pct"] for e in episode_reports])), 2),
        "avg_episode_f0_std_st": round(float(np.mean([e["f0_std_semitones"] for e in episode_reports])), 2),
        "avg_episode_lra_lu": round(float(np.mean([e["clean_lra_lu"] for e in episode_reports])), 2),
        "total_files_verified": len(all_items) * 4,
        "all_ffprobe_ok": all(x["all_ffprobe_ok"] for x in all_items),
        "all_zero_clips": all(x["clean_clips"] == 0 and x["amb_clips"] == 0 for x in all_items),
        "all_lufs_in_spec": all(
            (-16.6 <= x["clean_lufs"] <= -15.4) and (-16.6 <= x["amb_lufs"] <= -15.4) for x in all_items
        ),
        "all_tp_in_spec": all(
            (x["clean_tp_dbtp"] <= -1.0) and (x["amb_tp_dbtp"] <= -1.0) for x in all_items
        ),
        "audition_voices": audition_voices,
        "casting_clips": casting_reports,
        "episodes": episode_reports,
    }
    (out_root / "manifest_v4.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    write_readme_casting(out_root, manifest)
    print(f"\n[render] DONE! Manifest -> {out_root / 'manifest_v4.json'} | README -> {out_root / 'README-CASTING.md'}", flush=True)
    return manifest


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--phase", choices=["temp_check", "audition", "render", "all"], default="audition")
    ap.add_argument("--script-md", default=str(DEFAULT_SCRIPT_MD))
    ap.add_argument("--out-root", default=str(DEFAULT_OUT_ROOT))
    ap.add_argument("--run-root", default=str(DEFAULT_RUN_ROOT))
    ap.add_argument("--temperature", type=float, default=0.82)
    ap.add_argument("--top-k", type=int, default=45)
    ap.add_argument("--top-p", type=float, default=0.94)
    ap.add_argument("--rep-penalty", type=float, default=1.06)
    ap.add_argument("--n-candidates", type=int, default=3)
    ap.add_argument("--cast-json", default=None, help="Optional JSON file overriding regional episode voice casting")
    ap.add_argument("--only-episodes", default="", help="Optional comma-separated episode numbers to re-render")
    ap.add_argument("--skip-casting", action="store_true", help="Reuse existing 6 casting clips when re-rendering episodes")
    args = ap.parse_args()

    ffmpeg_exe = find_ffmpeg_exe()
    ffprobe_exe = find_ffprobe_exe(ffmpeg_exe)
    out_root = Path(args.out_root)
    run_root = Path(args.run_root)
    run_root.mkdir(parents=True, exist_ok=True)

    episode_cast = None
    if args.cast_json:
        raw_cast = json.loads(Path(args.cast_json).read_text(encoding="utf-8"))
        episode_cast = {int(k): v for k, v in raw_cast.items()}

    only_eps = {int(x.strip()) for x in args.only_episodes.split(",") if x.strip()} or None

    t_start = time.perf_counter()
    if args.phase == "temp_check":
        run_temp_check(run_root, ffmpeg_exe)
    elif args.phase == "audition":
        run_voice_audition(
            run_root,
            ffmpeg_exe,
            temperature=args.temperature,
            top_k=args.top_k,
            top_p=args.top_p,
            rep_penalty=args.rep_penalty,
            n_candidates=args.n_candidates,
        )
    elif args.phase == "render":
        run_render_all(
            out_root,
            run_root,
            Path(args.script_md),
            ffmpeg_exe,
            ffprobe_exe,
            temperature=args.temperature,
            top_k=args.top_k,
            top_p=args.top_p,
            rep_penalty=args.rep_penalty,
            n_candidates=args.n_candidates,
            episode_cast=episode_cast,
            only_episodes=only_eps,
            skip_casting=args.skip_casting,
        )
    elif args.phase == "all":
        run_voice_audition(
            run_root,
            ffmpeg_exe,
            temperature=args.temperature,
            top_k=args.top_k,
            top_p=args.top_p,
            rep_penalty=args.rep_penalty,
            n_candidates=args.n_candidates,
        )
        run_render_all(
            out_root,
            run_root,
            Path(args.script_md),
            ffmpeg_exe,
            ffprobe_exe,
            temperature=args.temperature,
            top_k=args.top_k,
            top_p=args.top_p,
            rep_penalty=args.rep_penalty,
            n_candidates=args.n_candidates,
            episode_cast=episode_cast,
            only_episodes=only_eps,
            skip_casting=args.skip_casting,
        )
    print(f"[v4] Total elapsed: {time.perf_counter() - t_start:.1f}s", flush=True)


if __name__ == "__main__":
    main()
