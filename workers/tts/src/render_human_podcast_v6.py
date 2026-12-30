"""
Nghe Ke — Human-Natural Multi-Voice Podcast & Mystery Renderer (v6)
Engine: `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` (Apache-2.0, 1.7B params, 12Hz RVQ Neural Speech Codec)

Benchmarked Winner on RTX 2080 Super:
  - CER = 3.38% (khanh_toan) & 3.76% (my_van) — single-digit WER 9.38%!
  - F0 std = 3.22–3.31 semitones (rich natural human storytelling intonation!)
  - Smooth human vocal folds (pitch_jitter 0.13 st vs VieNeu 0.17–0.18 st!)

ZERO ROBOTIC DSP POLICY:
  - BANNED: `librosa.effects.pitch_shift` (phase vocoder warble)
  - BANNED: `ffmpeg aecho` (metallic 3-tap comb-filter)
  - BANNED: raw sine-wave drones (electronic hum)
  - BANNED: `asoftclip` distortion or mid-sentence tag injection!
  - ONLY pure transparent studio broadcast mastering: gentle HPF 75 Hz, warm chest +1.6 dB @ 145 Hz,
    de-harsh -1.5 dB @ 3.8 kHz, soft opto comp 1.8:1, 2-Pass EBU R128 -16.0 LUFS / <= -1.2 dBTP,
    and ultra-quiet -58 dBFS soft studio room air.

Renders ALL 25 Multi-Voice Story Tracks (5 flagship regional stories x 5 regional voices):
  - Stories: `s01` (Hà Nội 300 Kim Mã), `s02` (Huế Trường Tiền), `s03` (Đà Lạt Đồi Thông),
             `s04` (Sài Gòn Cầu Mống), `s05` (Cà Mau Rừng Tràm)
  - Voices:  `bac_nam` (Khánh Toàn), `bac_nu` (Mỹ Vân), `trung` (Quang Sơn),
             `nam_tram` (Đức Trí), `mientay_nu` (Mỹ Duyên)
  - Output:  `D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V6\\{wav_48k,mobile_m4a_64k}\\s01_bac_nam.{wav,m4a}`
"""
from __future__ import annotations

import gc
import json
import math
import os
import re
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
import soxr
import torch
from faster_whisper import WhisperModel
from jiwer import cer, wer
from qwen_tts import Qwen3TTSModel

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

OUT_ROOT = Path("/mnt/d/nghe-ke-ml/samples/tts/HUMAN_PODCAST_V6")
REF_DIR = OUT_ROOT / "refs"
WAV_DIR = OUT_ROOT / "wav_48k"
M4A_DIR = OUT_ROOT / "mobile_m4a_64k"
WAV_DIR.mkdir(parents=True, exist_ok=True)
M4A_DIR.mkdir(parents=True, exist_ok=True)

SR_MASTER = 48_000
MODEL_REPO = "beyoru/Qwen3-TTS-12Hz-1.7B-Vi"

VOICE_ORDER = ["bac_nam", "bac_nu", "trung", "nam_tram", "mientay_nu"]

STORIES: list[dict[str, Any]] = [
    {
        "key": "s01",
        "title": "Dinh Thự 300 Kim Mã Và Tiếng Gõ Cửa Lúc Canh Ba",
        "region": "Bắc Bộ — TP. Hà Nội",
        "paragraphs": [
            "Đêm đông gió bấc tràn về phố cổ Hà Nội, hàng cây xà cừ dọc trục Kim Mã xào xạc trong làn sương lạnh. Người dân sống quanh khu vực này từ lâu vẫn truyền tai nhau về tòa dinh thự bỏ hoang gần ba thập kỷ, nơi những ô cửa sổ gỗ lim luôn đóng kín mít dù nắng gắt hay mưa dầm.",
            "Có một bác bảo vệ từng trực đêm gần đó hạ giọng thì thầm kể lại. Cứ hễ đồng hồ điểm đúng canh ba, khi cả con phố im phăng phắc không một bóng xe qua lại, từ phía ban công tầng hai tối đen bỗng vang lên tiếng guốc gỗ gõ rất chậm, từng nhịp một.",
            "Một đêm mưa phùn dày đặc, bác đánh bạo soi đèn pin lên khoảng hành lang tối om ấy. Bỗng nhiên luồng đèn chập chờn rồi tắt phụt. Ngay sau lưng bác, một luồng gió lạnh buốt lướt qua gáy, kèm theo tiếng thì thầm rất khẽ ngay sát vành tai: đừng quay lại nhìn.",
            "Sáng hôm sau trời hửng nắng, cánh cổng sắt vẫn khóa chặt rỉ sét nguyên vẹn, nhưng trên bậc thềm đá ẩm ướt vẫn còn in hằn một dấu chân nhỏ hướng thẳng vào trong khoảng tối.",
        ],
    },
    {
        "key": "s02",
        "title": "Tiếng Khua Mái Chèo Lúc Nửa Đêm Dưới Nhịp Cầu Trường Tiền",
        "region": "Miền Trung — TP. Huế",
        "paragraphs": [
            "Sông Hương những đêm cuối thu sương giăng trắng xóa, phủ mờ sáu vài mười hai nhịp cầu Trường Tiền. Khi phố xá đôi bờ đã tắt hết ánh đèn vàng, mặt nước lặng ngắt như một tấm gương đen thẫm.",
            "Những người lái đò già bên bến Kim Long vẫn khẽ dặn nhau tránh chèo ngang trụ cầu thứ tư lúc nửa đêm. Họ kể rằng trong màn sương dày đặc ấy, đôi khi có một con thuyền nan không đèn từ đâu trôi lững lờ lại gần, mái chèo khua nước rất chậm mà mặt sông hoàn toàn không gợn sóng.",
            "Một lần nọ, có chàng sinh viên đi bộ qua cầu đúng lúc chuông chùa Thiên Mụ vừa dứt hồi ngân. Bỗng dưng sương mù quấn lấy cổ chân lạnh ngắt, và từ dưới gầm cầu vọng lên tiếng gọi tên mình rất khẽ, như có ai đó đang đứng ngay sát lan can nhìn chằm chằm lên.",
            "Chàng trai đứng sững, lạnh toát sống lưng rồi vội bước thật nhanh về phía bờ Nam. Khi ngoái đầu nhìn lại, cả nhịp cầu dài chỉ còn ngọn đèn đường vàng vọt hiu hắt trong sương đêm.",
        ],
    },
    {
        "key": "s03",
        "title": "Chuyến Tàu Cuối Qua Đồi Thông Sương Mù Đà Lạt",
        "region": "Tây Nguyên — Đà Lạt, Tỉnh Lâm Đồng",
        "paragraphs": [
            "Cao nguyên Lâm Viên sau nửa đêm lạnh thấu xương, sương mù đặc quánh tràn qua những ngọn thông già quanh con dốc đá dẫn xuống nhà ga cổ Đà Lạt. Không gian lặng im tới mức nghe rõ cả tiếng nhựa thông rơi.",
            "Người dân sống gần đường ray răng cưa năm xưa vẫn truyền miệng một giai thoại rợn tóc gáy. Vào những đêm trăng khuất mây, khi gió rừng bỗng im bặt bất thường, người đi đường sẽ nghe tiếng còi tàu vọng lại rất xa, rồi tiếng bánh sắt nghiến ken két chậm rãi trên đường ray đã bỏ trống hàng chục năm.",
            "Một bác tài xế xe đêm kể rằng xe bác bỗng chết máy ngay khúc cua khuất tầm nhìn cạnh rừng thông. Bác khẽ ngẩng lên nhìn vào gương chiếu hậu. Ngay phía sau đuôi xe, một bóng áo trắng đứng bất động giữa làn khói sương, đôi mắt tối sâu nhìn thẳng vào kính lái mà không hề có hơi thở.",
            "Chỉ một cái chớp mắt sau, bóng người ấy biến mất không dấu vết, chỉ để lại mùi đất lạnh ngắt và tiếng gió rít qua đồi thông dài như một tiếng thở dài trong đêm khuya.",
        ],
    },
    {
        "key": "s04",
        "title": "Ánh Đèn Dầu Trên Rạch Bến Nghé Dưới Chân Cầu Mống",
        "region": "Đông Nam Bộ — TP. Hồ Chí Minh",
        "paragraphs": [
            "Sài Gòn về khuya lắng xuống sau những giờ xe cộ ồn ã, để lộ nhịp cầu Mống xanh rêu cổ kính bắc ngang rạch Bến Nghé hơn một trăm ba mươi năm tuổi. Dưới ánh đèn đường hắt xuống mặt nước đen, những thanh sắt tán đinh cũ kỹ in bóng dài như những cánh tay vươn ra giữa dòng.",
            "Cánh xích lô và người gác bến năm xưa hay hạ giọng kể về chiếc ghe nhỏ thắp ngọn đèn dầu xanh lét thường xuất hiện lúc nước ròng canh tư. Không ai nhìn rõ mặt người cầm lái dưới chiếc nón lá sụp thấp, chỉ nghe tiếng gõ mạn thuyền cộc, cộc vang vọng giữa khoảng không vắng ngắt.",
            "Một đêm mưa dông lớn, có người thanh niên trú mưa dưới chân cầu bỗng thấy một bàn tay lạnh buốt khẽ chạm vào vai mình từ khoảng tối phía sau. Anh quay phắt lại nhìn, nhưng cả gầm cầu đá hoàn toàn trống rỗng, chỉ còn mùi bùn sông tanh lạnh và ánh đèn dầu chập chờn trôi xa dần ra phía sông Sài Gòn.",
        ],
    },
    {
        "key": "s05",
        "title": "Ngọn Đèn Ma Trơi Giữa Rừng Tràm Đêm Khuya Miền Tây",
        "region": "Tây Nam Bộ — Tỉnh Cà Mau",
        "paragraphs": [
            "Miền Tây sông nước khi mặt trời khuất hẳn sau rặng dừa nước, bóng tối trùm kín những con rạch nhỏ len lỏi giữa rừng tràm U Minh. Tiếng côn trùng rỉ rả đều đều, tạo nên một sự tĩnh mịch đến rợn người.",
            "Người đi đặt lờ ban đêm ở vùng đất mũi vẫn truyền nhau lời dặn cổ xưa. Nếu giữa rừng tràm tối đen bỗng thấy một đốm lửa xanh lơ lập lòe trôi ngang mặt nước, lại văng vẳng tiếng ai gọi đò ngọt lịm từ bên kia bờ lau sậy, thì tuyệt đối đừng lên tiếng trả lời.",
            "Có lần một anh thanh niên lạc xuồng lúc nửa đêm, nghe tiếng gọi tên mình rõ mồn một ngay sát mũi ghe. Anh khẽ chèo lại gần trong màn sương lạnh. Bỗng nhiên tiếng côn trùng im bặt. Ngọn đèn xanh phụt tắt ngay trước mặt, còn mặt nước đen ngòm bên mạn xuồng bỗng nổi lên từng vòng xoáy lạnh buốt.",
            "Anh rùng mình cắm sào quay ngược ra sông lớn, mãi đến khi thấy ánh đèn chòi canh le lói từ xa mới dám thở phào.",
        ],
    },
]


def find_ffmpeg_exe() -> str:
    candidates = [
        "/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe",
        "/usr/bin/ffmpeg",
    ]
    pkg_root = Path("/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Packages")
    if pkg_root.is_dir():
        for match in sorted(pkg_root.glob("*FFmpeg*/**/bin/ffmpeg.exe")):
            candidates.insert(0, str(match))
    for p in candidates:
        if Path(p).is_file():
            return p
    return "ffmpeg"


def find_ffprobe_exe() -> str:
    candidates = [
        "/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Links/ffprobe.exe",
        "/usr/bin/ffprobe",
    ]
    pkg_root = Path("/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Packages")
    if pkg_root.is_dir():
        for match in sorted(pkg_root.glob("*FFmpeg*/**/bin/ffprobe.exe")):
            candidates.insert(0, str(match))
    for p in candidates:
        if Path(p).is_file():
            return p
    return "ffprobe"


def to_tool_path(p: Path, exe: str) -> str:
    s = str(p)
    if exe.endswith(".exe") and s.startswith("/mnt/") and len(s) > 6:
        drive = s[5].upper()
        rest = s[7:].replace("/", "\\")
        return f"{drive}:\\{rest}"
    return s


def norm_vi(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    return re.sub(r"\s+", " ", s).strip()


def trim_and_fade(wav: np.ndarray, sr: int) -> np.ndarray:
    y = np.asarray(wav, dtype=np.float32).reshape(-1)
    if len(y) < int(0.15 * sr):
        return y
    trimmed, _ = librosa.effects.trim(y, top_db=40.0, frame_length=1024, hop_length=256)
    if len(trimmed) < int(0.12 * sr):
        trimmed = y
    fade_n = min(int(0.018 * sr), len(trimmed) // 4)
    if fade_n > 4:
        win = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, fade_n, dtype=np.float32)))
        trimmed = trimmed.copy()
        trimmed[:fade_n] *= win
        trimmed[-fade_n:] *= win[::-1]
    pad = np.zeros(int(0.055 * sr), dtype=np.float32)
    return np.concatenate([pad, trimmed, pad]).astype(np.float32)


def make_subtle_room_air(n_samples: int, sr: int = SR_MASTER, seed: int = 19) -> np.ndarray:
    """Ultra-quiet -58 dBFS natural studio room air (filtered pink noise — ZERO sine hum!)."""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(n_samples).astype(np.float32)
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / sr)
    spec = np.fft.rfft(white)
    # Warm gentle 1/f roll-off bandpass 110–1500 Hz
    pink = 1.0 / np.maximum(freqs, 60.0) ** 0.65
    bp = np.where((freqs >= 110.0) & (freqs <= 1600.0), pink, 0.0)
    air = np.fft.irfft(spec * bp, n=n_samples).astype(np.float32)
    rms = float(np.sqrt(np.mean(air * air)))
    if rms > 1e-9:
        target_rms = float(10.0 ** (-58.0 / 20.0))
        air = air * (target_rms / rms)
    return air


def master_pure_broadcast(raw_48k: np.ndarray, ffmpeg_exe: str, seed: int) -> np.ndarray:
    """
    100% Pure Transparent Studio Broadcast Mastering:
      - ZERO pitch_shift, ZERO aecho, ZERO sine drone, ZERO asoftclip distortion!
      - Gentle sub-rumble HPF 75 Hz, natural close-mic warmth +1.6 dB @ 145 Hz,
        soft harshness smoothing -1.5 dB @ 3.8 kHz, transparent opto comp 1.8:1,
        2-Pass EBU R128 -16.0 LUFS / TP <= -1.2 dBTP, + ultra-quiet -58 dBFS room air.
    """
    chain = (
        "highpass=f=75:poles=2,"
        "equalizer=f=145:t=q:w=1.0:g=1.6,"
        "equalizer=f=3800:t=q:w=1.8:g=-1.5,"
        "acompressor=threshold=-20dB:ratio=1.8:attack=22:release=180:makeup=1.0"
    )
    with tempfile.TemporaryDirectory(dir="/mnt/d/nghe-ke-ml/samples/tts/HUMAN_PODCAST_V6") as td:
        in_p = Path(td) / "in.wav"
        out_p = Path(td) / "out.wav"
        sf.write(str(in_p), np.asarray(raw_48k, dtype=np.float32), SR_MASTER, subtype="PCM_24")

        cmd1 = [
            ffmpeg_exe, "-y", "-hide_banner", "-i", to_tool_path(in_p, ffmpeg_exe),
            "-af", f"{chain},loudnorm=I=-16.0:TP=-1.2:LRA=11.0:print_format=json",
            "-f", "null", "NUL" if ffmpeg_exe.endswith(".exe") else "/dev/null",
        ]
        p1 = subprocess.run(cmd1, capture_output=True, text=True, check=False)
        m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.DOTALL)
        if m:
            st = json.loads(m.group(0))
            ln = (
                f"loudnorm=I=-16.0:TP=-1.2:LRA=11.0:linear=true:"
                f"measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
                f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:"
                f"offset={st['target_offset']}"
            )
        else:
            ln = "loudnorm=I=-16.0:TP=-1.2:LRA=11.0"

        cmd2 = [
            ffmpeg_exe, "-y", "-hide_banner", "-i", to_tool_path(in_p, ffmpeg_exe),
            "-af", f"{chain},{ln}",
            "-ar", str(SR_MASTER), "-ac", "1", "-c:a", "pcm_s24le",
            to_tool_path(out_p, ffmpeg_exe),
        ]
        subprocess.run(cmd2, capture_output=True, text=True, check=True)
        mastered, _ = sf.read(str(out_p), dtype="float32")
        mastered = np.asarray(mastered, dtype=np.float32).reshape(-1)

    # Blend -58 dBFS natural studio air + safeguard true-peak <= -1.2 dBTP
    air = make_subtle_room_air(len(mastered), SR_MASTER, seed=seed)
    out = mastered + air
    peak = float(np.max(np.abs(out)))
    limit = float(10.0 ** (-1.2 / 20.0))
    if peak > limit:
        out = out * (limit / peak)
    return out.astype(np.float32)


def export_m4a(wav_path: Path, m4a_path: Path, ffmpeg_exe: str) -> None:
    cmd = [
        ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
        "-i", to_tool_path(wav_path, ffmpeg_exe),
        "-c:a", "aac", "-b:a", "64k", "-ar", str(SR_MASTER), "-ac", "1",
        "-movflags", "+faststart",
        to_tool_path(m4a_path, ffmpeg_exe),
    ]
    subprocess.run(cmd, check=True)


def ffprobe_check(m4a_path: Path, ffprobe_exe: str) -> dict[str, Any]:
    cmd = [
        ffprobe_exe, "-v", "error",
        "-show_entries", "stream=codec_name,sample_rate,channels,bit_rate:format=duration,size",
        "-of", "json",
        to_tool_path(m4a_path, ffprobe_exe),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(res.stdout)
    stream = data["streams"][0]
    fmt = data["format"]
    return {
        "codec": stream.get("codec_name"),
        "sr": int(stream.get("sample_rate", 0)),
        "channels": int(stream.get("channels", 0)),
        "duration_sec": round(float(fmt.get("duration", 0.0)), 2),
        "size_bytes": int(fmt.get("size", 0)),
    }


@torch.inference_mode()
def generate_batch_safe(
    model: Qwen3TTSModel,
    texts: list[str],
    prompt_items: list[Any],
    batch_size: int = 5,
    seed_offset: int = 0,
) -> tuple[list[np.ndarray], int]:
    """
    Batches `model.model.generate` at `batch_size=5` (~4.5 GB VRAM total, 2.5x throughput),
    then decodes `speech_tokenizer.decode` ONE BY ONE so BigVGAN never spikes VRAM past 8 GB!
    """
    wavs_out: list[np.ndarray] = []
    fs_out = 24_000
    i = 0
    cur_bs = batch_size
    while i < len(texts):
        chunk = texts[i : i + cur_bs]
        n = len(chunk)
        try:
            p_items = prompt_items * n if len(prompt_items) == 1 else prompt_items[:n]
            vc_dict = model._prompt_items_to_voice_clone_prompt(p_items)
            input_ids = model._tokenize_texts([model._build_assistant_text(t) for t in chunk])
            ref_ids = [
                model._tokenize_texts([model._build_ref_text(it.ref_text)])[0]
                if it.ref_text
                else None
                for it in p_items
            ]
            gen_kwargs = model._merge_generate_kwargs(
                temperature=0.52,
                top_k=30,
                top_p=0.92,
                max_new_tokens=380,
                repetition_penalty=1.22,
                subtalker_do_sample=True,
                subtalker_temperature=0.22,
                subtalker_top_k=25,
                subtalker_top_p=0.95,
            )
            torch.manual_seed(42 + seed_offset + i)
            torch.cuda.manual_seed_all(42 + seed_offset + i)
            talker_codes_list, _ = model.model.generate(
                input_ids=input_ids,
                ref_ids=ref_ids,
                voice_clone_prompt=vc_dict,
                languages=["auto"] * n,
                non_streaming_mode=False,
                **gen_kwargs,
            )
            ref_code_list = vc_dict.get("ref_code", None)
            for j, codes in enumerate(talker_codes_list):
                if ref_code_list is not None and ref_code_list[j] is not None:
                    full_c = torch.cat([ref_code_list[j].to(codes.device), codes], dim=0)
                    ref_len = int(ref_code_list[j].shape[0])
                    total_len = int(full_c.shape[0])
                else:
                    full_c = codes
                    ref_len = 0
                    total_len = int(full_c.shape[0])
                wav_list, fs_out = model.model.speech_tokenizer.decode([{"audio_codes": full_c}])
                w = np.asarray(wav_list[0], dtype=np.float32).reshape(-1)
                if ref_len > 0:
                    cut = int(ref_len / max(total_len, 1) * w.shape[0])
                    w = w[cut:]
                wavs_out.append(w)
            del talker_codes_list
            torch.cuda.empty_cache()
            i += n
        except torch.cuda.OutOfMemoryError:
            gc.collect()
            torch.cuda.empty_cache()
            if cur_bs > 1:
                cur_bs = max(1, cur_bs // 2)
                print(f"    [OOM] Reducing batch_size -> {cur_bs}", flush=True)
            else:
                raise
    return wavs_out, fs_out


def measure_track_qc(
    wav_48k: np.ndarray,
    full_text: str,
    whisper: WhisperModel,
) -> dict[str, Any]:
    meter = pyln.Meter(SR_MASTER)
    lufs = float(meter.integrated_loudness(wav_48k))
    peak = float(np.max(np.abs(wav_48k)))
    peak_db = round(20.0 * math.log10(max(peak, 1e-9)), 2)
    clips = int(np.sum(np.abs(wav_48k) >= 0.999))
    dur = len(wav_48k) / float(SR_MASTER)

    y16 = soxr.resample(wav_48k, SR_MASTER, 16_000, quality="HQ").astype(np.float32)
    segs, _ = whisper.transcribe(y16, language="vi", beam_size=5, vad_filter=True)
    hyp = " ".join(s.text.strip() for s in segs).strip()
    rn, hn = norm_vi(full_text), norm_vi(hyp)
    w_err = round(float(wer(rn, hn)) * 100.0, 2) if rn else 100.0
    c_err = round(float(cer(rn, hn)) * 100.0, 2) if rn else 100.0
    wpm = round(len(rn.split()) / max(dur / 60.0, 1e-4), 1)

    rms = librosa.feature.rms(y=y16, frame_length=1024, hop_length=160)[0]
    rms_db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    active = rms_db >= max(-38.0, float(np.percentile(rms_db, 85)) - 20.0)
    f0 = librosa.yin(y16, fmin=65.0, fmax=420.0, sr=16_000, frame_length=1024, hop_length=160)
    n = min(len(f0), len(active))
    f0, active = f0[:n], active[:n]
    vf0 = f0[active & np.isfinite(f0) & (f0 > 68.0) & (f0 < 410.0)]
    if len(vf0) > 10:
        f0_med = float(np.median(vf0))
        st = 12.0 * np.log2(vf0 / f0_med)
        st_c = st[np.abs(st) <= 9.5]
        f0_std = float(np.std(st_c)) if len(st_c) > 5 else 0.0
        diffs = np.abs(np.diff(12.0 * np.log2(vf0)))
        diffs = diffs[diffs < 3.0]
        jitter = float(np.median(diffs)) if len(diffs) > 5 else 0.0
    else:
        f0_med, f0_std, jitter = 0.0, 0.0, 0.0

    return {
        "dur_sec": round(dur, 2),
        "lufs": round(lufs, 2),
        "peak_dbfs": peak_db,
        "clips": clips,
        "wer_pct": w_err,
        "cer_pct": c_err,
        "wpm": wpm,
        "f0_med_hz": round(f0_med, 1),
        "f0_std_st": round(f0_std, 2),
        "pitch_jitter_st": round(jitter, 4),
    }


def main() -> None:
    t_start = time.perf_counter()
    refs_manifest = json.loads((REF_DIR / "refs_manifest.json").read_text(encoding="utf-8"))
    ffmpeg_exe = find_ffmpeg_exe()
    ffprobe_exe = find_ffprobe_exe()
    print(f"=== NGHE KE HUMAN PODCAST V6 — 25 MULTI-VOICE TRACKS ({MODEL_REPO}) ===", flush=True)
    print(f"  ffmpeg={ffmpeg_exe} | ffprobe={ffprobe_exe}", flush=True)

    t_load = time.perf_counter()
    model = Qwen3TTSModel.from_pretrained(
        MODEL_REPO,
        device_map="cuda:0",
        dtype=torch.bfloat16,
        attn_implementation="sdpa",
    )
    vram_mb = torch.cuda.memory_allocated() / (1024 * 1024)
    print(f"  Loaded {MODEL_REPO} in {time.perf_counter() - t_load:.1f}s | VRAM={vram_mb:.0f} MiB", flush=True)

    whisper = WhisperModel(
        "small",
        device="cpu",
        compute_type="int8",
        download_root="/mnt/d/nghe-ke-ml/hf_cache/hub",
    )

    manifest_path = OUT_ROOT / "v6_manifest.json"
    existing_rows: dict[str, dict[str, Any]] = {}
    if manifest_path.is_file():
        for row in json.loads(manifest_path.read_text(encoding="utf-8")).get("tracks", []):
            existing_rows[row["track_id"]] = row

    all_tracks: list[dict[str, Any]] = []

    for v_idx, voice_id in enumerate(VOICE_ORDER):
        ref = refs_manifest[voice_id]
        # Check which stories still need synthesis for this voice
        todo_stories = []
        for s in STORIES:
            tid = f"{s['key']}_{voice_id}"
            m4a_p = M4A_DIR / f"{tid}.m4a"
            wav_p = WAV_DIR / f"{tid}.wav"
            if m4a_p.is_file() and wav_p.is_file() and tid in existing_rows and existing_rows[tid].get("ffprobe", {}).get("duration_sec", 0) > 15:
                print(f"  [SKIP DONE] {tid}", flush=True)
                all_tracks.append(existing_rows[tid])
            else:
                todo_stories.append(s)

        if not todo_stories:
            continue

        print(f"\n--- VOICE [{v_idx + 1}/5] {voice_id} ({ref['label']}) | {len(todo_stories)} stories ---", flush=True)
        prompt_items = model.create_voice_clone_prompt(
            ref_audio=ref["wav"],
            ref_text=ref["text"],
            x_vector_only_mode=False,
        )

        # Pack all pending stories for this voice into cohesive halves & run 5-way batched generate + 1-by-1 decode!
        flat_halves: list[str] = []
        story_slices: list[tuple[dict[str, Any], int, int]] = []
        for s in todo_stories:
            paras = s["paragraphs"]
            if len(paras) >= 4:
                halves = [f"{paras[0]} {paras[1]}", f"{paras[2]} {paras[3]}"]
            elif len(paras) == 3:
                halves = [paras[0], f"{paras[1]} {paras[2]}"]
            else:
                halves = list(paras)
            lo = len(flat_halves)
            flat_halves.extend(halves)
            story_slices.append((s, lo, len(flat_halves)))

        t_v = time.perf_counter()
        wav_chunks, sr_gen = generate_batch_safe(
            model,
            flat_halves,
            prompt_items,
            batch_size=5,
            seed_offset=v_idx * 100,
        )
        voice_gen_dt = time.perf_counter() - t_v
        vram_now = torch.cuda.memory_allocated() / (1024 * 1024)
        print(
            f"  Generated {len(wav_chunks)} halves ({len(todo_stories)} stories) for {voice_id} "
            f"in {voice_gen_dt:.1f}s | VRAM={vram_now:.0f}MiB",
            flush=True,
        )

        for s_idx, (s, lo, hi) in enumerate(story_slices):
            tid = f"{s['key']}_{voice_id}"
            paras = s["paragraphs"]
            parts: list[np.ndarray] = [np.zeros(int(0.32 * sr_gen), dtype=np.float32)]
            for k, raw_p in enumerate(wav_chunks[lo:hi]):
                clean_p = trim_and_fade(raw_p, sr_gen)
                parts.append(clean_p)
                if k < (hi - lo - 1):
                    parts.append(np.zeros(int(1.20 * sr_gen), dtype=np.float32))
            parts.append(np.zeros(int(0.65 * sr_gen), dtype=np.float32))

            stitched_gen = np.concatenate(parts).astype(np.float32)
            stitched_48k = soxr.resample(stitched_gen, sr_gen, SR_MASTER, quality="VHQ").astype(np.float32)
            mastered_48k = master_pure_broadcast(stitched_48k, ffmpeg_exe, seed=100 + v_idx * 17 + s_idx)

            wav_p = WAV_DIR / f"{tid}.wav"
            m4a_p = M4A_DIR / f"{tid}.m4a"
            sf.write(str(wav_p), mastered_48k, SR_MASTER, subtype="PCM_24")
            export_m4a(wav_p, m4a_p, ffmpeg_exe)
            probe = ffprobe_check(m4a_p, ffprobe_exe)
            qc = measure_track_qc(mastered_48k, " ".join(paras), whisper)

            row = {
                "track_id": tid,
                "story_key": s["key"],
                "story_title": s["title"],
                "voice_id": voice_id,
                "voice_label": ref["label"],
                "wav_file": str(wav_p),
                "m4a_file": str(m4a_p),
                "gen_sec": round(voice_gen_dt / max(len(todo_stories), 1), 1),
                "ffprobe": probe,
                "qc": qc,
            }
            all_tracks.append(row)
            existing_rows[tid] = row
            print(
                f"  [OK {len(all_tracks):02d}/25] {tid:16s} | dur={qc['dur_sec']:5.1f}s | "
                f"{qc['lufs']:6.2f} LUFS pk={qc['peak_dbfs']:5.2f}dB clips={qc['clips']} | "
                f"WER={qc['wer_pct']:5.2f}% CER={qc['cer_pct']:4.2f}% WPM={qc['wpm']:5.1f} | F0={qc['f0_med_hz']:5.1f}Hz std={qc['f0_std_st']:.2f}st jit={qc['pitch_jitter_st']:.4f}st",
                flush=True,
            )

            manifest_path.write_text(
                json.dumps(
                    {
                        "engine": MODEL_REPO,
                        "dsp_policy": "PURE_TRANSPARENT_BROADCAST_ZERO_ROBOTICS",
                        "total_tracks": len(all_tracks),
                        "tracks": sorted(all_tracks, key=lambda x: x["track_id"]),
                    },
                    indent=2,
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            gc.collect()
            torch.cuda.empty_cache()

    total_dt = time.perf_counter() - t_start
    print(f"\n[COMPLETE] Rendered {len(all_tracks)}/25 human-natural multi-voice tracks in {total_dt:.1f}s!", flush=True)


if __name__ == "__main__":
    main()
