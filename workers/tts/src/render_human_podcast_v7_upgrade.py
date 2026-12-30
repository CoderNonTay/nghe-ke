"""
Nghe Ke — Human-Natural Late-Night Radio & Zero-Robotics Complete Upgrade (v7)
Engine: `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` (Apache-2.0, 1.7B params, 12Hz RVQ Neural Speech Codec)

Upgrades EVERY remaining audio slot on `/demo` so ZERO robotic v5 DSP clips remain playable:
  1. Upgrades default `bac_nam` across all 5 flagship stories (`s01..s05_bac_nam.m4a`) using our
     all-time-best real-human slow Vietnamese audiobook narrator (`nam_ke_chuyen_full_001338`,
     SNR 70 dB, ref_wpm=146.8, probe CER=2.77%, F0=109.8 Hz!) + sentence-level suspense pauses!
  2. Renders clean v7 replacements for ALL 3 A/B "Bản mới" clips (`ab_B_wsp_v5_horror_nam_duc_tri`,
     `ab_B_wsp_v5_horror_bac_thien_tam_duc`, `ab_B_wsp_v5_horror_trung_quang_son`) so A/B compares
     VieNeu baseline vs Qwen3-TTS-12Hz-1.7B-Vi directly!
  3. Renders clean v7 replacements for ALL 11 regional casting showcase clips (`cast_v5_01..11`)
     across authentic Bắc / Trung / Tây Nguyên / Nam / Miền Tây voices — ZERO pitch_shift, ZERO aecho,
     ZERO sine-wave drone!
  4. Renders clean v7 replacements for Radio Episode 01 (Launch Trailer) & Episode 08 (Hỏi Ông Bà).

All outputs mastered transparently to broadcast 48 kHz `-16.0 LUFS / <= -1.2 dBTP / 0 clips`
+ 64 kbps AAC-LC M4A (`+faststart`) into `D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V7\\`.
"""
from __future__ import annotations

import csv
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
from huggingface_hub import hf_hub_download
from jiwer import cer, wer
from qwen_tts import Qwen3TTSModel

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

V6_ROOT = Path("/mnt/d/nghe-ke-ml/samples/tts/HUMAN_PODCAST_V6")
V6_REFS = V6_ROOT / "refs"
V6_WAV_DIR = V6_ROOT / "wav_48k"
V6_M4A_DIR = V6_ROOT / "mobile_m4a_64k"

V7_ROOT = Path("/mnt/d/nghe-ke-ml/samples/tts/HUMAN_PODCAST_V7")
V7_WAV_DIR = V7_ROOT / "wav_48k"
V7_M4A_DIR = V7_ROOT / "mobile_m4a_64k"
V7_WAV_DIR.mkdir(parents=True, exist_ok=True)
V7_M4A_DIR.mkdir(parents=True, exist_ok=True)

SR_MASTER = 48_000
MODEL_REPO = "beyoru/Qwen3-TTS-12Hz-1.7B-Vi"

# Sentence-level dramatic beats for slow, eerie late-night radio pacing!
SLOW_STORIES_V7: list[dict[str, Any]] = [
    {
        "key": "s01",
        "title": "Dinh Thự 300 Kim Mã Và Tiếng Gõ Cửa Lúc Canh Ba",
        "beats": [
            ("Đêm đông gió bấc tràn về phố cổ Hà Nội, hàng cây xà cừ dọc trục Kim Mã xào xạc trong làn sương lạnh.", 0.72),
            ("Người dân sống quanh khu vực này từ lâu vẫn truyền tai nhau về tòa dinh thự bỏ hoang gần ba thập kỷ, nơi những ô cửa sổ gỗ lim luôn đóng kín mít dù nắng gắt hay mưa dầm.", 1.15),
            ("Có một bác bảo vệ từng trực đêm gần đó hạ giọng thì thầm kể lại. Cứ hễ đồng hồ điểm đúng canh ba, khi cả con phố im phăng phắc không một bóng xe qua lại, từ phía ban công tầng hai tối đen bỗng vang lên tiếng guốc gỗ gõ rất chậm... từng nhịp một.", 1.25),
            ("Một đêm mưa phùn dày đặc, bác đánh bạo soi đèn pin lên khoảng hành lang tối om ấy. Bỗng nhiên luồng đèn chập chờn rồi tắt phụt.", 0.85),
            ("Ngay sau lưng bác, một luồng gió lạnh buốt lướt qua gáy, kèm theo tiếng thì thầm rất khẽ ngay sát vành tai: đừng quay lại nhìn.", 1.30),
            ("Sáng hôm sau trời hửng nắng, cánh cổng sắt vẫn khóa chặt rỉ sét nguyên vẹn, nhưng trên bậc thềm đá ẩm ướt vẫn còn in hằn một dấu chân nhỏ hướng thẳng vào trong khoảng tối.", 0.75),
        ],
    },
    {
        "key": "s02",
        "title": "Tiếng Khua Mái Chèo Lúc Nửa Đêm Dưới Nhịp Cầu Trường Tiền",
        "beats": [
            ("Sông Hương những đêm cuối thu sương giăng trắng xóa, phủ mờ sáu vài mười hai nhịp cầu Trường Tiền. Khi phố xá đôi bờ đã tắt hết ánh đèn vàng, mặt nước lặng ngắt như một tấm gương đen thẫm.", 1.10),
            ("Những người lái đò già bên bến Kim Long vẫn khẽ dặn nhau tránh chèo ngang trụ cầu thứ tư lúc nửa đêm.", 0.72),
            ("Họ kể rằng trong màn sương dày đặc ấy, đôi khi có một con thuyền nan không đèn từ đâu trôi lững lờ lại gần, mái chèo khua nước rất chậm mà mặt sông hoàn toàn không gợn sóng.", 1.25),
            ("Một lần nọ, có chàng sinh viên đi bộ qua cầu đúng lúc chuông chùa Thiên Mụ vừa dứt hồi ngân. Bỗng dưng sương mù quấn lấy cổ chân lạnh ngắt, và từ dưới gầm cầu vọng lên tiếng gọi tên mình rất khẽ, như có ai đó đang đứng ngay sát lan can nhìn chằm chằm lên.", 1.25),
            ("Chàng trai đứng sững, lạnh toát sống lưng rồi vội bước thật nhanh về phía bờ Nam. Khi ngoái đầu nhìn lại, cả nhịp cầu dài chỉ còn ngọn đèn đường vàng vọt hiu hắt trong sương đêm.", 0.75),
        ],
    },
    {
        "key": "s03",
        "title": "Chuyến Tàu Cuối Qua Đồi Thông Sương Mù Đà Lạt",
        "beats": [
            ("Cao nguyên Lâm Viên sau nửa đêm lạnh thấu xương, sương mù đặc quánh tràn qua những ngọn thông già quanh con dốc đá dẫn xuống nhà ga cổ Đà Lạt. Không gian lặng im tới mức nghe rõ cả tiếng nhựa thông rơi.", 1.10),
            ("Người dân sống gần đường ray răng cưa năm xưa vẫn truyền miệng một giai thoại rợn tóc gáy.", 0.72),
            ("Vào những đêm trăng khuất mây, khi gió rừng bỗng im bặt bất thường, người đi đường sẽ nghe tiếng còi tàu vọng lại rất xa, rồi tiếng bánh sắt nghiến ken két chậm rãi trên đường ray đã bỏ trống hàng chục năm.", 1.25),
            ("Một bác tài xế xe đêm kể rằng xe bác bỗng chết máy ngay khúc cua khuất tầm nhìn cạnh rừng thông. Bác khẽ ngẩng lên nhìn vào gương chiếu hậu.", 0.90),
            ("Ngay phía sau đuôi xe, một bóng áo trắng đứng bất động giữa làn khói sương, đôi mắt tối sâu nhìn thẳng vào kính lái mà không hề có hơi thở.", 1.25),
            ("Chỉ một cái chớp mắt sau, bóng người ấy biến mất không dấu vết, chỉ để lại mùi đất lạnh ngắt và tiếng gió rít qua đồi thông dài như một tiếng thở dài trong đêm khuya.", 0.75),
        ],
    },
    {
        "key": "s04",
        "title": "Ánh Đèn Dầu Trên Rạch Bến Nghé Dưới Chân Cầu Mống",
        "beats": [
            ("Sài Gòn về khuya lắng xuống sau những giờ xe cộ ồn ã, để lộ nhịp cầu Mống xanh rêu cổ kính bắc ngang rạch Bến Nghé hơn một trăm ba mươi năm tuổi.", 0.75),
            ("Dưới ánh đèn đường hắt xuống mặt nước đen, những thanh sắt tán đinh cũ kỹ in bóng dài như những cánh tay vươn ra giữa dòng.", 1.10),
            ("Cánh xích lô và người gác bến năm xưa hay hạ giọng kể về chiếc ghe nhỏ thắp ngọn đèn dầu xanh lét thường xuất hiện lúc nước ròng canh tư. Không ai nhìn rõ mặt người cầm lái dưới chiếc nón lá sụp thấp, chỉ nghe tiếng gõ mạn thuyền cộc, cộc vang vọng giữa khoảng không vắng ngắt.", 1.25),
            ("Một đêm mưa dông lớn, có người thanh niên trú mưa dưới chân cầu bỗng thấy một bàn tay lạnh buốt khẽ chạm vào vai mình từ khoảng tối phía sau.", 0.95),
            ("Anh quay phắt lại nhìn, nhưng cả gầm cầu đá hoàn toàn trống rỗng, chỉ còn mùi bùn sông tanh lạnh và ánh đèn dầu chập chờn trôi xa dần ra phía sông Sài Gòn.", 0.75),
        ],
    },
    {
        "key": "s05",
        "title": "Ngọn Đèn Ma Trơi Giữa Rừng Tràm Đêm Khuya Miền Tây",
        "beats": [
            ("Miền Tây sông nước khi mặt trời khuất hẳn sau rặng dừa nước, bóng tối trùm kín những con rạch nhỏ len lỏi giữa rừng tràm U Minh. Tiếng côn trùng rỉ rả đều đều, tạo nên một sự tĩnh mịch đến rợn người.", 1.15),
            ("Người đi đặt lờ ban đêm ở vùng đất mũi vẫn truyền nhau lời dặn cổ xưa. Nếu giữa rừng tràm tối đen bỗng thấy một đốm lửa xanh lơ lập lòe trôi ngang mặt nước, lại văng vẳng tiếng ai gọi đò ngọt lịm từ bên kia bờ lau sậy, thì tuyệt đối đừng lên tiếng trả lời.", 1.25),
            ("Có lần một anh thanh niên lạc xuồng lúc nửa đêm, nghe tiếng gọi tên mình rõ mồn một ngay sát mũi ghe. Anh khẽ chèo lại gần trong màn sương lạnh.", 0.85),
            ("Bỗng nhiên tiếng côn trùng im bặt. Ngọn đèn xanh phụt tắt ngay trước mặt, còn mặt nước đen ngòm bên mạn xuồng bỗng nổi lên từng vòng xoáy lạnh buốt.", 1.20),
            ("Anh rùng mình cắm sào quay ngược ra sông lớn, mãi đến khi thấy ánh đèn chòi canh le lói từ xa mới dám thở phào.", 0.75),
        ],
    },
]

# Clean v7 replacements for ALL remaining Radio tabs (A/B "Bản mới", 11 regional voice samples, Ep 01 & Ep 08)
CAST_BEATS = [
    ("Đêm khuya thanh vắng, gió lạnh khẽ lùa qua mái ngói rêu phong và những hàng cây tối thẫm ngoài sân.", 0.75),
    ("Có bao giờ bạn dừng lại lắng nghe giữa khoảng lặng sau canh ba, khi một tiếng bước chân rất chậm bỗng vang lên ngay phía sau lưng, rồi im bặt giữa màn sương dày?", 1.10),
    ("Mỗi vùng đất trên bản đồ ba mươi tư tỉnh thành Việt Nam đều cất giữ một bí mật riêng. Mời bạn đeo tai nghe vào, và cùng Nghe Kể bước vào câu chuyện đêm nay.", 0.65),
]

AB_BEATS = [
    ("Nửa đêm sương giăng trắng xóa trên con đường vắng, tiếng gió rít qua những tán cây cổ thụ nghe lạnh buốt sống lưng.", 0.85),
    ("Ngay khoảnh khắc ánh đèn đường chập chờn tắt phụt, một tiếng gọi khẽ bỗng vang lên ngay sau lưng bạn... đừng vội quay đầu lại.", 0.70),
]

EP01_BEATS = [
    ("Mỗi con phố, mỗi bến sông trên ba mươi tư tỉnh thành Việt Nam đều lưu giữ những câu chuyện chưa từng in trên sách báo.", 0.85),
    ("Chào mừng bạn đến với Nghe Kể — đọc thử hai mươi phần trăm trong màn sương, và mở trọn vẹn hoàn toàn miễn phí khi đặt chân tới tận nơi.", 0.65),
]

EP08_BEATS = [
    ("Có những ký ức chỉ còn nằm trong giọng kể ấm áp của ông bà về một mái hiên xưa, một giếng làng cũ hay góc phố thời thơ ấu.", 0.90),
    ("Trước khi năm tháng làm phai mờ những dấu tích ấy, hãy ngồi xuống hỏi ông bà một chuyện, và lưu lại mãi mãi trên bản đồ Nghe Kể.", 0.70),
]


def find_tool(name: str) -> str:
    exe = f"{name}.exe"
    candidates = [f"/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Links/{exe}", f"/usr/bin/{name}"]
    pkg_root = Path("/mnt/c/Users/phung/AppData/Local/Microsoft/WinGet/Packages")
    if pkg_root.is_dir():
        for match in sorted(pkg_root.glob(f"*FFmpeg*/**/bin/{exe}")):
            candidates.insert(0, str(match))
    for p in candidates:
        if Path(p).is_file():
            return p
    return name


def to_tool_path(p: Path, exe: str) -> str:
    s = str(p)
    if exe.endswith(".exe") and s.startswith("/mnt/") and len(s) > 6:
        return f"{s[5].upper()}:\\{s[7:].replace('/', chr(92))}"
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
    pad = np.zeros(int(0.05 * sr), dtype=np.float32)
    return np.concatenate([pad, trimmed, pad]).astype(np.float32)


def make_subtle_room_air(n_samples: int, sr: int = SR_MASTER, seed: int = 23) -> np.ndarray:
    rng = np.random.default_rng(seed)
    white = rng.standard_normal(n_samples).astype(np.float32)
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / sr)
    spec = np.fft.rfft(white)
    pink = 1.0 / np.maximum(freqs, 60.0) ** 0.65
    bp = np.where((freqs >= 110.0) & (freqs <= 1600.0), pink, 0.0)
    air = np.fft.irfft(spec * bp, n=n_samples).astype(np.float32)
    rms = float(np.sqrt(np.mean(air * air)))
    if rms > 1e-9:
        air = air * (float(10.0 ** (-58.0 / 20.0)) / rms)
    return air


def master_pure_broadcast(raw_48k: np.ndarray, ffmpeg_exe: str, seed: int) -> np.ndarray:
    chain = (
        "highpass=f=75:poles=2,"
        "equalizer=f=145:t=q:w=1.0:g=1.6,"
        "equalizer=f=3800:t=q:w=1.8:g=-1.5,"
        "acompressor=threshold=-20dB:ratio=1.8:attack=22:release=180:makeup=1.0"
    )
    with tempfile.TemporaryDirectory(dir=str(V7_ROOT)) as td:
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
    out = mastered + make_subtle_room_air(len(mastered), SR_MASTER, seed=seed)
    peak = float(np.max(np.abs(out)))
    limit = float(10.0 ** (-1.2 / 20.0))
    if peak > limit:
        out = out * (limit / peak)
    return out.astype(np.float32)


def export_m4a(wav_path: Path, m4a_path: Path, ffmpeg_exe: str) -> None:
    subprocess.run(
        [
            ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
            "-i", to_tool_path(wav_path, ffmpeg_exe),
            "-c:a", "aac", "-b:a", "64k", "-ar", str(SR_MASTER), "-ac", "1",
            "-movflags", "+faststart",
            to_tool_path(m4a_path, ffmpeg_exe),
        ],
        check=True,
    )


def ffprobe_check(m4a_path: Path, ffprobe_exe: str) -> dict[str, Any]:
    res = subprocess.run(
        [
            ffprobe_exe, "-v", "error",
            "-show_entries", "stream=codec_name,sample_rate,channels:format=duration,size",
            "-of", "json",
            to_tool_path(m4a_path, ffprobe_exe),
        ],
        capture_output=True, text=True, check=True,
    )
    data = json.loads(res.stdout)
    s, f = data["streams"][0], data["format"]
    return {
        "codec": s.get("codec_name"),
        "sr": int(s.get("sample_rate", 0)),
        "channels": int(s.get("channels", 0)),
        "duration_sec": round(float(f.get("duration", 0.0)), 2),
        "size_bytes": int(f.get("size", 0)),
    }


@torch.inference_mode()
def generate_batched_lowvram(
    model: Qwen3TTSModel,
    texts: list[str],
    prompt_items: list[Any],
    batch_size: int = 5,
    seed_offset: int = 0,
) -> tuple[list[np.ndarray], int]:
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
                model._tokenize_texts([model._build_ref_text(it.ref_text)])[0] if it.ref_text else None
                for it in p_items
            ]
            gen_kwargs = model._merge_generate_kwargs(
                temperature=0.50, top_k=30, top_p=0.92, max_new_tokens=320, repetition_penalty=1.20,
                subtalker_do_sample=True, subtalker_temperature=0.22, subtalker_top_k=25, subtalker_top_p=0.95,
            )
            torch.manual_seed(77 + seed_offset + i)
            torch.cuda.manual_seed_all(77 + seed_offset + i)
            talker_codes_list, _ = model.model.generate(
                input_ids=input_ids, ref_ids=ref_ids, voice_clone_prompt=vc_dict,
                languages=["auto"] * n, non_streaming_mode=False, **gen_kwargs,
            )
            ref_code_list = vc_dict.get("ref_code", None)
            for j, codes in enumerate(talker_codes_list):
                if ref_code_list is not None and ref_code_list[j] is not None:
                    full_c = torch.cat([ref_code_list[j].to(codes.device), codes], dim=0)
                    ref_len = int(ref_code_list[j].shape[0])
                    total_len = int(full_c.shape[0])
                else:
                    full_c, ref_len, total_len = codes, 0, int(codes.shape[0])
                wav_list, fs_out = model.model.speech_tokenizer.decode([{"audio_codes": full_c}])
                w = np.asarray(wav_list[0], dtype=np.float32).reshape(-1)
                if ref_len > 0:
                    w = w[int(ref_len / max(total_len, 1) * w.shape[0]) :]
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


def load_voice_refs() -> dict[str, dict[str, str]]:
    v6_refs = json.loads((V6_REFS / "refs_manifest.json").read_text(encoding="utf-8"))
    ref_info_path = hf_hub_download("g-group-ai-lab/gwen-tts-0.6B", "data/ref_info.json")
    gwen_info = json.loads(Path(ref_info_path).read_text(encoding="utf-8"))

    # Load our verified slow real-human audiobook clips (138.5 & 146.8 WPM, 70 dB SNR, CC-BY-4.0!)
    slow_dir = Path("/mnt/d/nghe-ke-ml/datasets/tts/nam_ke_chuyen_full")
    slow_texts: dict[str, str] = {}
    with (slow_dir / "metadata.csv").open("r", encoding="utf-8") as fh:
        for row in csv.DictReader(fh, delimiter="|"):
            fn = Path(row.get("file_name", "")).stem
            if fn in ("nam_ke_chuyen_full_001338", "nam_ke_chuyen_full_002095"):
                slow_texts[fn] = row["text"].strip()

    # Load a clean slow female clip from nu_podcast_clean (CC-BY-4.0 / MIT real human!)
    nu_dir = Path("/mnt/d/nghe-ke-ml/datasets/tts/nu_podcast_clean")
    nu_ref = None
    with (nu_dir / "metadata.csv").open("r", encoding="utf-8") as fh:
        best_wpm = 999.0
        for row in csv.DictReader(fh, delimiter="|"):
            p = nu_dir / "raw_audio" / Path(row.get("file_name", "")).name
            txt = (row.get("text") or "").strip()
            if not p.is_file() or not txt:
                continue
            dur = sf.info(str(p)).duration
            wpm = len(txt.split()) / max(dur / 60.0, 1e-4)
            if 6.0 <= dur <= 10.0 and wpm < best_wpm:
                best_wpm = wpm
                nu_ref = {"wav": str(p), "text": txt}

    refs: dict[str, dict[str, str]] = {
        # Primary ultra-slow deep midnight baritone (real human 146.8 WPM, probe CER 2.77%, F0 109.8 Hz!)
        "slow_baritone": {
            "wav": str(slow_dir / "raw_audio/nam_ke_chuyen_full_001338.wav"),
            "text": slow_texts["nam_ke_chuyen_full_001338"],
            "label": "Nam Trầm Đêm Khuya (CC-BY 146.8 WPM)",
        },
        # Secondary ultra-slow folklore narrator (real human 138.5 WPM, probe CER 3.27%!)
        "slow_folklore": {
            "wav": str(slow_dir / "raw_audio/nam_ke_chuyen_full_002095.wav"),
            "text": slow_texts["nam_ke_chuyen_full_002095"],
            "label": "Lão Trầm Giai Thoại (CC-BY 138.5 WPM)",
        },
        "bac_nam": {"wav": v6_refs["bac_nam"]["wav"], "text": v6_refs["bac_nam"]["text"], "label": "Khánh Toàn · Bắc Nam"},
        "bac_nu": {"wav": v6_refs["bac_nu"]["wav"], "text": v6_refs["bac_nu"]["text"], "label": "Mỹ Vân · Bắc Nữ"},
        "trung": {"wav": v6_refs["trung"]["wav"], "text": v6_refs["trung"]["text"], "label": "Quang Sơn · Huế"},
        "nam_tram": {"wav": v6_refs["nam_tram"]["wav"], "text": v6_refs["nam_tram"]["text"], "label": "Đức Trí · Nam Trầm"},
        "mientay_nu": {"wav": v6_refs["mientay_nu"]["wav"], "text": v6_refs["mientay_nu"]["text"], "label": "Mỹ Duyên · Miền Tây"},
    }
    # Add additional non-celebrity MIT studio voices from gwen-tts-0.6B (`tran_lam`, `dieu_linh`, `yen_nhi`)
    for gkey in ("tran_lam", "dieu_linh", "yen_nhi"):
        entry = gwen_info[gkey]
        refs[gkey] = {
            "wav": hf_hub_download("g-group-ai-lab/gwen-tts-0.6B", entry["audio_path"]),
            "text": entry["text"].strip(),
            "label": entry["name"],
        }
    if nu_ref:
        refs["nu_podcast"] = {**nu_ref, "label": "Nữ Podcast Đêm Khuya (MIT/CC-BY)"}
    return refs


def qc_measure(wav_48k: np.ndarray, full_text: str, whisper: WhisperModel) -> dict[str, Any]:
    meter = pyln.Meter(SR_MASTER)
    lufs = float(meter.integrated_loudness(wav_48k))
    peak_db = round(20.0 * math.log10(max(float(np.max(np.abs(wav_48k))), 1e-9)), 2)
    clips = int(np.sum(np.abs(wav_48k) >= 0.999))
    dur = len(wav_48k) / float(SR_MASTER)
    y16 = soxr.resample(wav_48k, SR_MASTER, 16_000, quality="HQ").astype(np.float32)
    segs, _ = whisper.transcribe(y16, language="vi", beam_size=5, vad_filter=True)
    hyp = " ".join(s.text.strip() for s in segs).strip()
    rn, hn = norm_vi(full_text), norm_vi(hyp)
    return {
        "dur_sec": round(dur, 2),
        "lufs": round(lufs, 2),
        "peak_dbfs": peak_db,
        "clips": clips,
        "wer_pct": round(float(wer(rn, hn)) * 100.0, 2) if rn else 100.0,
        "cer_pct": round(float(cer(rn, hn)) * 100.0, 2) if rn else 100.0,
        "wpm": round(len(rn.split()) / max(dur / 60.0, 1e-4), 1),
    }


def main() -> None:
    t0 = time.perf_counter()
    ffmpeg_exe = find_tool("ffmpeg")
    ffprobe_exe = find_tool("ffprobe")
    refs = load_voice_refs()
    print(f"=== NGHE KE V7 ZERO-ROBOTICS COMPLETE RADIO UPGRADE ({MODEL_REPO}) ===", flush=True)
    print(f"  Loaded {len(refs)} clean commercial-safe human refs | ffmpeg={ffmpeg_exe}", flush=True)

    model = Qwen3TTSModel.from_pretrained(
        MODEL_REPO, device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa"
    )
    whisper = WhisperModel("small", device="cpu", compute_type="int8", download_root="/mnt/d/nghe-ke-ml/hf_cache/hub")

    # Build render queue grouped by voice_ref so each voice encodes prompt ONCE and runs 5-way batched!
    jobs: list[dict[str, Any]] = []

    # Group A: Upgrade default `s01..s05_bac_nam` to ultra-slow 146.8 WPM real-human baritone + suspense beats!
    for st in SLOW_STORIES_V7:
        jobs.append({
            "id": f"{st['key']}_bac_nam",
            "ref_key": "slow_baritone",
            "beats": st["beats"],
            "out_wav": V6_WAV_DIR / f"{st['key']}_bac_nam.wav",
            "out_m4a": V6_M4A_DIR / f"{st['key']}_bac_nam.m4a",
            "mirror_m4a": V7_M4A_DIR / f"{st['key']}_bac_nam.m4a",
            "group": "v7_slow_default_stories",
        })

    # Group B: Clean v7 replacements for 3 A/B "Bản mới" tracks + 2 Pilot episodes (01 & 08) + 11 Regional Cast clips
    extra_specs = [
        ("ab_B_wsp_v5_horror_nam_duc_tri", "nam_tram", AB_BEATS, "v7_ab_after"),
        ("ab_B_wsp_v5_horror_bac_thien_tam_duc", "slow_baritone", AB_BEATS, "v7_ab_after"),
        ("ab_B_wsp_v5_horror_trung_quang_son", "trung", AB_BEATS, "v7_ab_after"),
        ("01_launch_trailer", "slow_baritone", EP01_BEATS, "v7_pilot"),
        ("08_hoi_ong_ba_mot_chuyen", "bac_nu", EP08_BEATS, "v7_pilot"),
        ("cast_v5_01_bac_nam_thien_tam_duc", "slow_baritone", CAST_BEATS, "v7_cast"),
        ("cast_v5_02_bac_nam_thien_minh", "bac_nam", CAST_BEATS, "v7_cast"),
        ("cast_v5_03_bac_nu_quynh_anh", "bac_nu", CAST_BEATS, "v7_cast"),
        ("cast_v5_04_bac_nu_ngoc_linh", "dieu_linh", CAST_BEATS, "v7_cast"),
        ("cast_v5_05_trung_nam_quang_son", "trung", CAST_BEATS, "v7_cast"),
        ("cast_v5_06_trung_nu_ngoc_tran", "nu_podcast" if "nu_podcast" in refs else "bac_nu", CAST_BEATS, "v7_cast"),
        ("cast_v5_07_taynguyen_nam_duc_tri", "nam_tram", CAST_BEATS, "v7_cast"),
        ("cast_v5_08_nam_nam_thai_son", "tran_lam", CAST_BEATS, "v7_cast"),
        ("cast_v5_09_mientay_nu_my_duyen", "mientay_nu", CAST_BEATS, "v7_cast"),
        ("cast_v5_10_nam_nu_kim_thanh", "yen_nhi", CAST_BEATS, "v7_cast"),
        ("cast_v5_11_wsp_slerp_lao_tram_kinh_di", "slow_folklore", CAST_BEATS, "v7_cast"),
    ]
    for fid, rkey, beats, grp in extra_specs:
        jobs.append({
            "id": fid,
            "ref_key": rkey,
            "beats": beats,
            "out_wav": V7_WAV_DIR / f"{fid}.wav",
            "out_m4a": V7_M4A_DIR / f"{fid}.m4a",
            "mirror_m4a": None,
            "group": grp,
        })

    # Group jobs by ref_key for fast 5-way GPU batching!
    by_ref: dict[str, list[dict[str, Any]]] = {}
    for j in jobs:
        by_ref.setdefault(j["ref_key"], []).append(j)

    manifest_rows: list[dict[str, Any]] = []
    manifest_path = V7_ROOT / "v7_upgrade_manifest.json"
    done_idx = 0
    total_jobs = len(jobs)

    for r_idx, (rkey, rjobs) in enumerate(by_ref.items()):
        ref = refs[rkey]
        print(f"\n--- REF [{r_idx + 1}/{len(by_ref)}] {rkey} ({ref['label']}) | {len(rjobs)} tracks ---", flush=True)
        prompt_items = model.create_voice_clone_prompt(
            ref_audio=ref["wav"], ref_text=ref["text"], x_vector_only_mode=False
        )
        flat_texts: list[str] = []
        slices: list[tuple[dict[str, Any], int, int]] = []
        for job in rjobs:
            lo = len(flat_texts)
            flat_texts.extend(txt for txt, _ in job["beats"])
            slices.append((job, lo, len(flat_texts)))

        wav_chunks, sr_gen = generate_batched_lowvram(
            model, flat_texts, prompt_items, batch_size=5, seed_offset=r_idx * 100
        )

        for j_idx, (job, lo, hi) in enumerate(slices):
            parts: list[np.ndarray] = [np.zeros(int(0.35 * sr_gen), dtype=np.float32)]
            for k, (raw_w, (_, pause_s)) in enumerate(zip(wav_chunks[lo:hi], job["beats"])):
                parts.append(trim_and_fade(raw_w, sr_gen))
                parts.append(np.zeros(int(pause_s * sr_gen), dtype=np.float32))
            stitched = np.concatenate(parts).astype(np.float32)
            stitched_48k = soxr.resample(stitched, sr_gen, SR_MASTER, quality="VHQ").astype(np.float32)
            mastered = master_pure_broadcast(stitched_48k, ffmpeg_exe, seed=200 + r_idx * 17 + j_idx)

            sf.write(str(job["out_wav"]), mastered, SR_MASTER, subtype="PCM_24")
            export_m4a(job["out_wav"], job["out_m4a"], ffmpeg_exe)
            if job["mirror_m4a"] is not None:
                export_m4a(job["out_wav"], job["mirror_m4a"], ffmpeg_exe)
            probe = ffprobe_check(job["out_m4a"], ffprobe_exe)
            qc = qc_measure(mastered, " ".join(txt for txt, _ in job["beats"]), whisper)

            done_idx += 1
            row = {
                "id": job["id"],
                "group": job["group"],
                "ref_key": rkey,
                "m4a": str(job["out_m4a"]),
                "ffprobe": probe,
                "qc": qc,
            }
            manifest_rows.append(row)
            print(
                f"  [OK {done_idx:02d}/{total_jobs}] {job['id']:38s} | dur={qc['dur_sec']:5.1f}s WPM={qc['wpm']:5.1f} | "
                f"{qc['lufs']:6.2f} LUFS pk={qc['peak_dbfs']:5.2f}dB clips={qc['clips']} | WER={qc['wer_pct']:5.2f}% CER={qc['cer_pct']:4.2f}%",
                flush=True,
            )

        manifest_path.write_text(
            json.dumps({"engine": MODEL_REPO, "total": len(manifest_rows), "tracks": manifest_rows}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        gc.collect()
        torch.cuda.empty_cache()

    print(f"\n[COMPLETE] V7 Zero-Robotics Upgrade finished {len(manifest_rows)}/{total_jobs} tracks in {time.perf_counter() - t0:.1f}s!", flush=True)


if __name__ == "__main__":
    main()
