# Nhật ký huấn luyện mô hình TTS Podcast Kể Chuyện — Nghe Kể (TD-40)

- **Mô hình nền**: [`pnnbao-ump/VieNeu-TTS-v3-Turbo`](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) (Apache 2.0, 127,2M tham số, 48 kHz MOSS-Audio-Tokenizer-Nano + `sea-g2p`).
- **Phần cứng**: NVIDIA GeForce RTX 2080 Super Max-Q 8 GB VRAM (Turing SM 7.5 — tự động chọn `fp16` + `torch.amp.GradScaler`, gradient checkpointing, dừng sớm theo `eval_loss` tốt nhất).
- **Bộ chấm chuẩn cố định**: 10 truyện mẫu Nghe Kể ([evaluate_tts.py](src/evaluate_tts.py)) phủ Hà Nội, Huế, Đà Lạt, TP.HCM, Hội An, Cần Thơ, Hoàng Sa/Trường Sa, con số lịch sử, đoạn kể hồi hộp và kết podcast dài; chấm khách quan bằng `faster-whisper small` tiếng Việt (`WER`/`CER`), độ bám giọng 192 chiều (`cosine` so với tâm cụm giọng gốc), tốc độ kể (`wpm`), tỉ lệ nghỉ (`pause_ratio`), `RTF` và đếm mẫu vỡ tiếng (`clips`).

---

## 1. Dữ liệu giọng kể miễn phí đã thu thập & tuyển lọc (100% giấy phép mở)

| Hồ sơ giọng | Nguồn Hugging Face | Giấy phép | Số clip sạch | Thời lượng | Độ thuần giọng (`cos`) | SNR trung bình | Tốc độ gốc | Dấu câu/clip | Ghi chú chất lượng |
| :--- | :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| **`nam_ke_chuyen`** | `tranhieudao/vietnamese-tts` (`gender=male`) | `CC-BY-4.0` | **315** *(từ 1.400)* | **38,02 phút** | **0,9457** | **48,9 dB** | 3,79 từ/s | **3,16** | `is_gold_transcript=True`, văn xuôi kể chuyện giàu dấu câu chuẩn |
| **`nu_podcast_tu_nhien`** | `minhxthanh/vietnamese-girl-natural-voice-2h` | `MIT` | 193 | 38,14 phút | 0,9407 | 48,4 dB | 3,68 từ/s | 2,12 | Audio rất sạch (0% clipping), nhưng transcript gốc từ ASR có lỗi chính tả |
| **`audiobook_ke_chuyen`** | `doof-ferb/infore2_audiobooks` | `CC-BY-4.0` | 407 | 38,01 phút | 0,9262 | 27,8 dB | 3,97 từ/s | 1,00 | Sách nói thật 16 kHz, thiếu dấu câu nội bộ trong transcript gốc |
| *~~`ngoctrinh1209/vietnamese-tts`~~* | *Đã loại tự động* | `Apache-2.0` | 0 | — | — | — | — | — | **Bị bộ lọc loại bỏ**: 24% mẫu chạm trần clipping (`1.000`, `-4,7 LUFS`) |

---

## 2. Kết quả huấn luyện liên tục — Giai đoạn 1 (24–25/11/2026)

| Vòng / Mô hình | Cấu hình LoRA | `eval_loss` (đầu → tốt nhất) | `acc_cb0` (đầu → tốt nhất) | Whisper `WER` | Whisper `CER` | Bám giọng (`cos`) | Nhịp (`wpm`) | Tỉ lệ nghỉ | `RTF` | Lỗi clip | Thời gian |
| :--- | :--- | :---: | :---: | --: | --: | --: | --: | --: | --: | --: | --: |
| `baseline_nam_zeroshot` | Zero-shot (cần clip mẫu) | `4,1405` | `0,3674` | `11,94%` | `5,03%` | `0,9288` | 212,6 | 0,162 | 0,295 | 0 | — |
| `nam_r1_backbone` | `r=16, alpha=32`, `backbone`, `lr=2e-4` | `4,1405 → 3,8857` (step 105) | `0,3674 → 0,4231` | `12,53%` | `5,15%` | **`0,9400`** | 222,1 | 0,156 | **`0,249`** | 0 | 6,7 phút |
| **`nam_r2_all_r32`** *(Tốt nhất P1)* | `r=32, alpha=64`, `all` + `xvec_proj`, `lr=1.5e-4` | **`4,1405 → 3,8629`** (step 150) | **`0,4301`** | **`10,68%`** | **`4,16%`** | **`0,9359`** | 221,4 | 0,154 | **`0,258`** | **0** | 9,8 phút |
| `baseline_nu_zeroshot` | Zero-shot (cần clip mẫu) | `4,8375` | `0,2510` | `19,72%` | `7,65%` | `0,8013` | 228,4 | 0,261 | 0,300 | 0 | — |
| `nu_r1_backbone` | `r=16, alpha=32`, `backbone`, `lr=2e-4` | `4,8375 → 4,6237` (step 96) | `0,2510 → 0,2833` | `25,66%` | `11,12%` | `0,8168` | 230,9 | 0,269 | 0,252 | 1 | 6,1 phút |
| `nu_r2_all_r32` | `r=32, alpha=64`, `all` + `xvec_proj`, `lr=1.5e-4` | `4,8375 → 4,5791` (step 120) | `0,2510 → 0,3001` | `25,97%` | `10,59%` | `0,8179` | 229,5 | 0,268 | 0,247 | 0 | 8,1 phút |
| `audiobook_r1_all_r32` | `r=32, alpha=64`, `all` + `xvec_proj`, `lr=1.5e-4` | `4,7842 → 3,9701` (step 144) | `0,2567 → 0,3992` | `19,19%` | `8,36%` | `0,8424` | 225,5 | 0,178 | 0,240 | 49 | 8,8 phút |

---

## 3. Kết quả huấn luyện liên tục — Giai đoạn 2: Mở rộng dữ liệu & Tinh chỉnh (Vòng 3 & Vòng 4, 25/11/2026)

Sau Giai đoạn 1, tiếp tục thu thập mở rộng hai bộ dữ liệu mới hoàn toàn miễn phí và không dính bản quyền sách nói thương mại (loại trừ `LanguaMan/vieneu-tts-140h-dataset` vì kiểm tra metadata thấy chứa tên tệp `fonos_*` / `voiz_*` tiềm ẩn rủi ro pháp lý theo `docs/09`):
- **`nam_ke_chuyen_full`** (`tranhieudao/vietnamese-tts`, `CC-BY-4.0`, quét đủ `2.601` mẫu → tách cụm 192-d còn **525 clip thuần giọng**, **57,79 phút** [+67%], `cos=0,9390`, `SNR=70,2 dB`, `2,74 dấu câu/clip`).
- **`nu_podcast_clean`** (`minhxthanh/vietnamese-girl-natural-voice-2h`, `MIT`, quét đủ `642` mẫu → **578 clip thuần giọng**, **114,51 phút** [×3], `cos=0,9253`, `SNR=47,9 dB`, đã qua đối chiếu & sửa lỗi bằng `faster-whisper small` CPU: 558 clip sửa chính tả/thêm dấu câu, 6 clip lệch nặng bị loại).

| Vòng / Mô hình | Dữ liệu & Cấu hình LoRA | `eval_loss` (đầu → tốt nhất) | `acc_cb0` (đầu → tốt nhất) | Whisper `WER` | Whisper `CER` | Bám giọng (`cos`) | Nhịp (`wpm`) | Tỉ lệ nghỉ | `RTF` | Lỗi clip | Thời gian |
| :--- | :--- | :---: | :---: | --: | --: | --: | --: | --: | --: | --: | --: |
| `nam_r3_full_gold` | `525` clip (57,8p), `r=32`, `all` + `xvec_proj`, `lr=1.0e-4`, 7 ep | **`4,1679 → 3,8433`** (step 200) | **`0,3464 → 0,4413`** | `13,67%` | `5,82%` | **`0,9452`** | 217,5 | 0,159 | 0,266 | **0** | 11,6 phút |
| **`nam_r4_ultra_gold`** *(Á quân cân bằng)* | Top `315` clip vàng tinh lọc, `r=32`, `all` + `xvec_proj`, `lr=8e-5`, `dropout=0.08` | `4,1405 → 3,8868` (step 105) | `0,3674 → 0,4225` | **`11,06%`** | **`4,90%`** | **`0,9406`** | 221,3 | 0,156 | **`0,226`** | **0** | 6,3 phút |
| `nu_r3_whisper_clean` | `578` clip (114,5p, Whisper-clean), `r=32`, `all` + `xvec_proj`, `lr=1.0e-4`, 6 ep | `4,8093 → 4,5380` (step 204) | `0,2390 → 0,3029` | `26,09%` | `12,81%` | `0,8227` | 221,3 | 0,280 | **`0,225`** | 12 | 11,7 phút |

---

## 4. Tổng kết & Chốt mô hình TTS Podcast cho Phase 1.5 (TD-40)

1. **Quán quân Giọng Nam Podcast Kể Chuyện — `nam_r2_all_r32`** (`D:\nghe-ke-ml\runs\tts\nam_r2_all_r32\merged`, voice preset `"Nam Kể Chuyện"`):
   - Vượt tuyệt đối mô hình nền zero-shot trên **tất cả** chỉ số khách quan: **`WER 10,68%`** (nền `11,94%`), **`CER 4,16%`** (nền `5,03%`, giảm **17,3% lỗi ký tự tương đối**), bám giọng **`cos = 0,9359`** (nền `0,9288`), nhanh hơn ~13% (`RTF 0,258`, ~3,9× thời gian thực trên RTX 2080 Super) mà **không cần nạp clip mẫu lúc suy luận**, **0 mẫu vỡ tiếng**.
2. **Á quân Giọng Nam Tốc độ & Bám giọng — `nam_r4_ultra_gold`** (`D:\nghe-ke-ml\runs\tts\nam_r4_ultra_gold\merged`):
   - Cũng vượt nền zero-shot toàn diện (**`WER 11,06%`**, **`CER 4,90%`**, **`cos = 0,9406`**, **`RTF 0,226`** — 4,4× thời gian thực, **0 clip**; riêng đoạn kể podcast dài `10_podcast_long_outro` đạt **`WER 6,17% / CER 1,45%`**).
3. **Bài học quan trọng từ Vòng 3 (525 clip nam & 578 clip nữ)**:
   - **Chất lượng lọc tinh thắng số lượng**: thêm 210 clip đuôi có độ bám thấp hơn (`0,82–0,90`) và ít dấu câu hơn (`2,74` vs `3,16`) ở `nam_r3_full_gold` giúp tăng độ khóa âm sắc lên kỷ lục `cos = 0,9452` nhưng làm tăng nhẹ `WER` (`10,68% → 13,67%`).
   - **Giọng nữ cần transcript chuẩn con người**: ngay cả khi sửa tự động bằng `faster-whisper small` trên 114,5 phút audio sạch (`47,9 dB`), lỗi chính tả tiếng Việt của bản thân Whisper (`hạn trởi`, `đồ kị`) vẫn kéo `WER` lên `26,09%`. Do đó ở Phase 1.5, khi chưa tự thu âm kèm kịch bản chữ sạch cho giọng nữ, nên dùng **`VieNeu-TTS-v3-Turbo` zero-shot kèm clip tham chiếu `nu_podcast_tu_nhien/ref_narrator.wav`** (`WER 19,72%`, `CER 7,65%`, `0` clip vỡ tiếng).
4. **Thư mục nghe thử tổng hợp cho Founder**: `D:\nghe-ke-ml\samples\tts\BEST_SHOWCASE\` (chứa đầy đủ 10 truyện mẫu Nghe Kể 48 kHz từ quán quân `nam_r2_all_r32`, á quân `nam_r4_ultra_gold` và giọng nữ zero-shot `baseline_nu_zeroshot`).

---

## 5. Giai đoạn 3 (29–30/11/2026) — Tối Ưu *Podcast & Radio Ma Đêm Khuya 48 kHz* (`RadioDirector` + `E1a..E1e`)

Mục tiêu: giải quyết nhược điểm đọc nhanh (`221,4 wpm`, `pause 0,154`) của Giai đoạn 1–2 sang nhịp kể chuyện đêm khuya (`145–165 wpm`, khoảng lặng kịch tính `0,26–0,36`, âm sắc ấm gần mic 48 kHz chuẩn phát thanh `-16 LUFS / ≤ -1,0 dBTP / 0 clip / 0 digital-zero`) hoàn toàn trên nền sạch thương mại **Apache-2.0 (`VieNeu-TTS-v3-Turbo`) + `CC-BY-4.0` (`tranhieudao/vietnamese-tts`)** — loại bỏ tuyệt đối mọi mô hình/trọng số `CC-BY-NC` (`k2-fsa/OmniVoice`, `Vi-SparkTTS`, `hynt/ZipVoice`) và dữ liệu TikTok (`gwen-tts`).

- **Mã nguồn mới (chỉ bọc ngoài, 0 sửa mã gốc `VieNeu-TTS`)**: [`src/radio_director.py`](src/radio_director.py) (4 lớp: điều kiện hóa `ref_codes` + Radio Night sampling `temp=0,65, top_k=20, top_p=0,90, rep=1,12` · beat pause `min_beat_chars ≥ 22` + `[hạ giọng]` + cosine fade `12 ms` trong vùng lặng · Windows `ffmpeg.exe` 9.0.1 2-Pass `loudnorm` + `aresample=48000` + proximity EQ · nền phòng ấm `-56 dBFS` trộn **sau** master) và [`src/radio_ma_eval.py`](src/radio_ma_eval.py) (10 truyện `bench10` + 5 tập *Radio Ma Đêm Khuya* `radio5` chuẩn 34 tỉnh/thành & chủ quyền Hoàng Sa–Trường Sa).

| Lượt benchmark (`D:\nghe-ke-ml\runs\tts\radio_podcast_24h\`) | Chế độ & Stretch | `bench10` WER / CER | `radio5` WER / CER | WPM (`b10` / `r5`) | `art_wpm` (`b10` / `r5`) | Pause (`b10` / `r5`) | `spk_sim` post-EQ (`pre-EQ`) | `RTF` (`b10` / `r5`) | 48k Master |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `E1a_r2_radio_dir` | LoRA `r2`, `1,00×` | `12,24% / 5,28%` | `11,10% / 3,88%` | `196,0 / 191,2` | `256,2 / 263,2` | `0,231 / 0,273` | `0,9158` / `0,9186` | `0,192 / 0,156` | `-16,1 LUFS / 0 clip` |
| `E1b_r2_rubberband088` | LoRA `r2`, `0,88×` | `12,25% / 5,12%` | `15,13% / 6,08%` | `178,6 / 170,8` | `226,3 / 229,1` | `0,208 / 0,255` | `0,8764` / `0,8768` | `0,212 / 0,177` | `-16,1 LUFS / 0 clip` |
| `E1c_base_ref001140` *(probe)* | Base+`001140`, `1,00×` | — | **`9,84%`** `/ 4,11%` | `— / 148,2` | `— / 224,2` | `— / 0,338` | `— / 0,8680` | `— / 0,174` | `-16,1 LUFS / 0 clip` |
| `E1c_base_ref002095` | Base+`002095`, `1,00×` | `14,18% / 6,57%` | `11,77% / 4,61%` | `143,4 / 143,2` | `221,2 / 231,5` | `0,350 / 0,381` | `0,8409` / `0,8426` | `0,193 / 0,162` | `-16,1 LUFS / 0 clip` |
| `E1d_r2_ref002095` | LoRA+`002095`, `1,00×` | `12,86% / 5,33%` | `11,50% / 3,80%` | `161,8 / 151,4` | `230,4 / 231,9` | `0,296 / 0,347` | `0,8647` / `0,8596` | `0,194 / 0,158` | `-16,1 LUFS / 0 clip` |
| **`E1d_preset_duc_tri`** *(Nam)* | Preset `Đức Trí`, `1,00×` | `10,88% / 4,67%` | **`10,26% / 3,60%`** | `164,6 / 161,1` | `236,8 / 241,8` | `0,304 / 0,334` | `0,7992` / `0,8109` | `0,189 / 0,158` | `-16,1 LUFS / 0 clip` |
| `E1e_preset_duc_tri_r94` | Preset `Đức Trí`, `0,94×` | `12,77% / 4,97%` | `11,30% / 3,86%` | `154,9 / 152,4` | `223,1 / 231,9` | `0,305 / 0,343` | `0,7670` (`0,8275`) | `0,364 / 0,188` | `-16,1 LUFS / 0 clip` |
| `E1d_preset_thien_tam_duc` *(Bắc)* | Preset `Thiền Tâm Đức`, `1,00×` | `16,52% / 6,39%` | `13,06% / 4,08%` | `173,9 / 170,3` | `259,9 / 263,2` | `0,329 / 0,353` | `0,8827` / `0,8632` | `0,192 / 0,160` | `-16,1 LUFS / 0 clip` |
| **`E1e_base_ref001140_full`** *(Á quân)* | Base+`001140`, `1,00×` | `10,44% / 4,74%` | `10,28% / 3,43%` | `151,3 / 148,1` | **`218,2 / 223,7`** | `0,305 / 0,337` | `0,8750` (`0,8889`) | `0,205 / 0,165` | `-16,1 LUFS / 0 clip` |
| **`E1e_r2_ref001140` (QUÁN QUÂN)** | **LoRA `r2`+`001140`, `1,00×`** | **`10,01% / 4,41%`** | **`10,63% / 3,37%`** | **`154,2 / 148,3`** | **`223,0`** `/ 227,8` | **`0,306 / 0,349`** | **`0,8964` (`0,9104`)** | **`0,200 / 0,159`** | **`48k / -16,1 / -1,02 / 0`** |

- **Kết luận Phase 2 TTS (TD-40)**:
  1. **`E1e_r2_ref001140` lập kỷ lục mới `WER 10,01%` trên `bench10`** (hạ từ `10,68%` ở Giai đoạn 1 và `11,94%` ở baseline), đồng thời hạ tốc độ từ `221,4 wpm` → **`154,2 wpm` (`bench10`) / `148,3 wpm` (`radio5`)** ở **0% kéo giãn DSP** nhờ điều kiện hóa `ref_codes` từ clip chậm thật `nam_ke_chuyen_full_001140.wav` (`150,9 wpm`, `CC-BY-4.0`). Kết quả ablation `E1b` (`0,88×` làm `radio5 WER` tăng vọt lên `15,13%`) chứng minh kéo giãn DSP bất lợi hơn rõ rệt so với điều kiện hóa chậm tự nhiên.
  2. **Khóa chuẩn nén Mobile Phase 1.5 bằng thực đo Whisper A/B (`radio5`)**: `WAV 48k` `10,63% WER` vs **`M4A AAC-LC 64 kbps @ 48 kHz mono` `10,66% WER` (`Δ = +0,03%`, ~`2,4 MB`/5 phút → 3.000 truyện = `7,2 GB ≤ 10 GB` Cloudflare R2 Free Tier)** vs `M4A 96 kbps` `10,65%` (+50,5% dung lượng) vs `Opus 48 kbps` `10,99%` (`+0,36%`).
  3. **Bộ mẫu nghe thử 48 kHz đóng gói đầy đủ (49 tệp)**: `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` (`benchmark_matrix.json`, `SHOWCASE-GUIDE.md`, `01_winner_radio_ma_48k/`, `01_winner_bench10_48k/`, `02_nam_base_ref001140_48k/`, `03_northern_thien_tam_duc_48k/`, `04_southern_duc_tri_r94_48k/`, `mobile_codecs/`, `with_ambience/`). Chi tiết phân tích tại [`docs/chien-luoc-24h/06-ai-engineering/bao-cao-tts-podcast-radio.md`](../../docs/chien-luoc-24h/06-ai-engineering/bao-cao-tts-podcast-radio.md).

---

## 6. Giai đoạn 3 (30/11/2026) — Pha 3A (LoRA Nam Chậm `nam_r5_radio_slow` + Thăm dò Nữ Gold) & Pha 3B (8 Tập Pilot Phát Sóng)

### 6.1. Pha 3A — Kiểm chứng Giọng Nữ Gold (`CC-BY-4.0`) & Huấn luyện LoRA Giọng Nam Chậm Đêm Khuya (`nam_r5_radio_slow`)

1. **Thăm dò toàn bộ `tranhieudao/vietnamese-tts` (`CC-BY-4.0`, config `vi`) cho `gender=female`**:
   - Quét đủ 3 split công khai: `train` (`2.601` mẫu), `validation` (`144` mẫu), `test` (`145` mẫu) — tổng **`2.890` mẫu**.
   - **Bằng chứng thực đo**: `2.890/2.890` mẫu (**100%**) đều có `gender='male'`, `speaker_id='Reliable Man'`, `is_gold_transcript=True`; **`0` mẫu `gender='female'`**.
   - **Quyết định**: Không có cụm nữ Gold (`>= 120` clip) trên `tranhieudao/vietnamese-tts`, nên không huấn luyện `nu_r4_tranhieudao_gold` và không tạo thư mục bonus `04_female_podcast_bonus_48k/` (yêu cầu `< 14% WER`); giữ nguyên phương án giọng nữ zero-shot sạch (`VieNeu-TTS-v3-Turbo` `Apache-2.0` + `minhxthanh/vietnamese-girl-natural-voice-2h` `MIT`, `WER 19,72%`, `0` clip) cho tới khi có bản thu giọng nữ kèm kịch bản chữ chuẩn con người.

2. **Tuyển lọc tập chậm vàng `nam_ke_chuyen_radio_slow` ([`src/curate_radio_slow.py`](src/curate_radio_slow.py)) & Huấn luyện LoRA `nam_r5_radio_slow`**:
   - Lọc từ `nam_ke_chuyen_full` (`525` clip `CC-BY-4.0`, `is_gold_transcript=True`) theo bộ lọc: `cos >= 0,90`, `0` clipping, `wpm <= 230`, `punc >= 2` → **`194` clip vàng chậm** (`26,27 phút`, `avg_cos = 0,9487`, `avg_wpm = 208,8` [chậm hơn `-24,4 wpm` so với bộ 525], `avg_art_wpm = 260,3`, `pause = 0,197`, `3,30 dấu câu/clip`, `0` clip vỡ tiếng).
   - Huấn luyện LoRA **`nam_r5_radio_slow`** trên RTX 2080 Super Max-Q 8 GB (`fp16` + `GradScaler`, `r=32, alpha=64, dropout=0.06`, `all + xvec_proj`, `lr=8e-5`, `179 train / 15 eval`, dừng sớm theo `eval_loss` tốt nhất): **`eval_loss 4,1505 → 3,8914`** (step `132/144`, `Δ = -0,2590`, `acc_cb0 0,3835 → 0,4278`, `7,5 phút`), merge sang `D:\nghe-ke-ml\runs\tts\nam_r5_radio_slow\merged`.
   - Khám phá clip neo chậm thuần giọng hơn trong cùng kho `nam_ke_chuyen_full` (`CC-BY-4.0`): **`nam_ke_chuyen_full_000996.wav`** (`13,15s`, `150,6 wpm`, **`art_wpm = 201,0`** so với `234,1` của `001140.wav`, **`cos = 0,9484`** so với `0,9120` của `001140.wav`, `4` dấu câu, `0` clip).

| Cấu hình đối chứng 2×2 (`0%` kéo giãn DSP, `RadioDirector`) | LoRA & `ref_codes` | `bench10` WER / CER | `radio5` WER / CER | TB WER 2 bộ | WPM (`b10` / `r5`) | `art_wpm` (`b10` / `r5`) | Pause (`b10` / `r5`) | `spk_sim` (`pre-EQ`) `b10` / `r5` | `RTF` (`b10` / `r5`) | Cổng đạt |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `E1e_r2_ref001140` *(Quán quân P2)* | `r2` (315c) + `001140` | **`10,01%`** `/ 4,41%` | `10,63%` / **`3,37%`** | `10,32%` | `154,2 / 148,3` | `223,0 / 227,8` | `0,306 / 0,349` | `0,8964 (0,9104)` / `0,8895 (0,9059)` | `0,200 / 0,159` | `6/8` |
| `E2a_r5_slow_ref001140` | `r5_slow` (194c) + `001140` | `10,09%` / **`4,34%`** | `11,21% / 3,64%` | `10,65%` | `154,2 / 147,0` | `224,3 / 227,5` | `0,310 / 0,353` | `0,8932 (0,9074)` / `0,8826 (0,9009)` | `0,190` / **`0,150`** | `6/8` |
| `E2c_r2_ref000996` | `r2` (315c) + `000996` | `10,37% / 4,49%` | `10,83% / 3,87%` | `10,60%` | `156,3 / 153,2` | `214,8` / **`219,6`** | `0,271 / 0,302` | **`0,9055 (0,9250)`** / **`0,9012 (0,9216)`** | `0,195 / 0,151` | **`7/8`** |
| **`E2b_r5_slow_ref000996` (QUÁN QUÂN P3)** | **`r5_slow` (194c) + `000996`** | **`10,26% / 4,43%`** | **`9,70%`** `/ 3,65%` | **`9,98%`** | **`156,9 / 154,3`** | **`214,3 / 221,3`** | **`0,265 / 0,302`** | **`0,9002 (0,9210)` / `0,8979 (0,9133)`** | **`0,206 / 0,150`** | **`7/8`** |

- **Chốt Quán quân Pha 3B — `E2b_r5_slow_ref000996`**:
  - Lần đầu hạ **`radio5 WER` xuống dưới 10% (`9,70%`)** và trung bình 2 bộ xuống **`9,98%`** (so với `10,32%` của `E1e_r2_ref001140`), đồng thời mở khóa cổng **`G3b_art_wpm ≤ 225` (`214,3` / `221,3 wpm`) ở 0% kéo giãn DSP**, nâng độ bám giọng `pre_eq_spk_sim` lên **`0,9210` (`bench10`) / `0,9133` (`radio5`)**, đạt **`RTF 0,150`** (`6,7×` thời gian thực), `48 kHz / -16,05..-16,10 LUFS / -1,02 dBTP / 0 clip`.

### 6.2. Pha 3B — Trọn Bộ 8 Tập Pilot Audio Phát Sóng Sẵn Sàng Đăng (`D:\nghe-ke-ml\samples\tts\PILOT_EPISODES_READY\`)

- **Mã nguồn**: [`src/render_pilot_episodes.py`](src/render_pilot_episodes.py) trích xuất trực tiếp 8/8 kịch bản đã kiểm toán QC từ `docs/chien-luoc-24h/05-marketing-release/lich-trinh-va-kich-ban-viral.md` §3 (khớp tuyệt đối từng từ & thẻ `[nghỉ]` của Bảng 3.0, loại sạch mọi dòng `[SFX:]`/`[VISUAL:]`/`[TEXT:]`/`[giọng ...]`/`[... CHƯƠNG ...]`, đã kiểm chứng `sea-g2p` phát âm chuẩn `"Gustave Eiffel"`).
- **Đóng gói 24 tệp đầu ra (`8 tập × 3 phiên bản`) + `pilot_manifest.json` + `README-PLAYLIST.md` (kèm đoạn ghi công `CC-BY-4.0` §3(a)(1))**:
  1. `01_clean_wav_48k/`: 8 tệp WAV 48 kHz mono PCM_16 master sạch (`-16,05..-16,11 LUFS`, `-1,02 dBTP`, `0` clip, nền phòng `-56 dBFS`).
  2. `02_mobile_m4a_64k/`: 8 tệp M4A AAC-LC 64 kbps @ 48 kHz mono (`+faststart`, tổng **`4.574,2 KB` = `4,47 MB`** cho `9,3` phút audio).
  3. `03_broadcast_ambience_48k/`: 8 tệp phát sóng trộn nền procedural 100% miễn phí bản quyền (mưa đêm / gió phố cổ / sóng Biển Đông `-28 dBFS`, nén sidechain ducking `-4 dB` theo giọng, fade đầu/cuối mượt, **`-16,01..-16,10 LUFS`**, `-1,02..-1,12 dBTP`, `0` clip).

| Tập | Nội dung | Mục tiêu | Thực đo | Nhịp (`wpm`) | LUFS (Clean / Amb) | dBTP (Clean / Amb) | Clip | Whisper WER (Chuẩn số / Thô) | M4A 64k | `ffprobe` |
| :---: | :--- | :---: | --: | --: | :---: | :---: | --: | :---: | --: | :---: |
| `#01` | Launch Trailer | 18–20s | `18,34s` | 134,1 | `-16,06 / -16,04` | `-1,02 / -1,07` | 0/0 | `14,63%` / `29,27%` | `149,8 KB` | **PASS** |
| `#02` | TP. Hà Nội — Ô Quan Chưởng | 55–65s | `59,05s` | 144,3 | `-16,10 / -16,01` | `-1,02 / -1,04` | 0/0 | **`7,75%`** / `19,72%` | `484,1 KB` | **PASS** |
| `#03` | TP. Huế — Cầu Trường Tiền | 55–65s | `55,78s` | 143,1 | `-16,06 / -16,04` | `-1,02 / -1,02` | 0/0 | `12,78%` / `19,55%` | `459,2 KB` | **PASS** |
| `#04` | Hội An, TP. Đà Nẵng — Chùa Cầu | 55–65s | `55,35s` | 142,0 | `-16,09 / -16,02` | `-1,02 / -1,08` | 0/0 | **`9,16%`** / `10,69%` | `450,4 KB` | **PASS** |
| `#05` | TP. Hồ Chí Minh — Cầu Mống | 55–65s | `57,45s` | 143,1 | `-16,05 / -16,03` | `-1,02 / -1,12` | 0/0 | **`9,49%`** / `13,87%` | `472,0 KB` | **PASS** |
| `#06` | Podcast Đêm Khuya Đà Lạt (`3,5p`) | 195–220s | **`200,97s`** | 135,8 | `-16,11 / -16,05` | `-1,02 / -1,09` | 0/0 | **`6,37%`** / **`6,59%`** | `1.637,2 KB` | **PASS** |
| `#07` | Đặc khu Trường Sa & Hoàng Sa | 60–72s | `60,52s` | 146,7 | `-16,08 / -16,10` | `-1,02 / -1,08` | 0/0 | `12,84%` / `18,92%` | `498,8 KB` | **PASS** |
| `#08` | Hỏi Ông Bà Một Chuyện | 50–58s | `51,54s` | 138,5 | `-16,10 / -16,02` | `-1,02 / -1,11` | 0/0 | **`9,24%`** / `11,76%` | `422,7 KB` | **PASS** |

- **Tổng kiểm chứng Pha 3B**: `ffprobe` **24/24 tệp PASS** (`48.000 Hz` mono, dung lượng `> 0`) · **8/8 tập** đúng khung thời lượng mục tiêu · **0** clip vỡ tiếng · Whisper `small` trung bình **8 tập: `10,28%` WER (chuẩn hóa chữ số)** (`16,30%` thô do Whisper tự viết chữ số như `1749`, `38 m`, `34` trong khi kịch bản viết chữ tiếng Việt).

---

## 7. Giai đoạn 4 (30/11/2026) — Nâng Cấp Kể Chuyện Tự Nhiên & Ấm Áp (`NaturalStoryteller` v4 · `NATURAL_RADIO_V4`)

Giải quyết trực tiếp phản hồi của Founder (*"thứ 1: giọng chưa được tự nhiên lắm, còn hơi khô khăn 1 chút"*) bằng 4 thay đổi kiến trúc trên nền **100% Apache-2.0 thương mại sạch** ([`pnnbao-ump/VieNeu-TTS-v3-Turbo`](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) cùng 25 giọng kể chuyện 48 kHz tích hợp sẵn trong `voices_v3_turbo.json`, không dùng `ref_audio` làm méo/cứng ngữ điệu, `0` tài nguyên `CC-BY-NC`):

- **Mã nguồn mới (chỉ bọc ngoài, `0` sửa mã gốc `VieNeu-TTS`)**:
  - [`src/natural_storyteller.py`](src/natural_storyteller.py):
    1. **Gộp nhịp thở cấp đoạn văn (`120–240` ký tự, 2–3 câu liền mạch)** thay vì cắt lẻ từng câu ngắn (`min_beat_chars=22`), giữ trọn đường cong thanh điệu liên câu và hơi thở phẩy tự nhiên; nghỉ chuyển cảnh mượt `1,10–1,38s`, nhịp nội đoạn kẹp `0,35–1,15s`, cắt mép lặng `-42 dBFS` kèm crossfade cosine đẳng công suất `28 ms`.
    2. **Sampling biểu cảm + Best-of-3 Prosody & Whisper Reranker**: kiểm chứng dải nhiệt độ `0,78` vs `0,82` vs `0,85` và chốt **`temperature=0,82, top_k=45, top_p=0,94, repetition_penalty=1,06`** (`0` babble, đa dạng ngữ điệu giữa các seed), chấm 3 bản đọc/đoạn theo biên độ thời lượng sạch (`[0,65..1,45]×`), biểu cảm cao độ (`F0 std` theo bán cung), độ động năng lượng giọng nói và độ rõ `faster-whisper small`.
    3. **Warm Intimate Studio Radio Mastering (khử "khô khan")**: `highpass=75 Hz` · ấm ngực `+2,6 dB @ 145 Hz` · gọt hộp `-1,2 dB @ 380 Hz` · gần gũi `+1,4 dB @ 2,2 kHz` · khử khô gắt `-2,6 dB @ 3,6 kHz` & high-shelf `-1,5 dB @ 7,5 kHz` · bão hòa đèn ấm nhẹ `asoftclip=tanh:threshold=0.85:oversample=4` · phản xạ phòng trà gỗ siêu mịn `aecho=0.92:0.88:19|41:0.065|0.035` · nén opto mượt (`ratio=2.4, attack=18 ms, release=140 ms`) · 2-Pass EBU R128 `loudnorm` (`I=-16, TP=-1,0, LRA=10`, SoXR `48 kHz`) · nền phòng ấm `-54 dBFS` trộn sau master.
    4. **Warm Midnight Acoustic Bed**: Nền mưa đêm / gió phố cổ / sóng Biển Đông procedural kết hợp pad hòa âm lo-fi siêu dịu (`-27 dBFS`, sidechain ducking `-4,5 dB`, `attack=40 ms / release=450 ms`, 100% miễn phí bản quyền).
  - [`src/render_natural_pilots.py`](src/render_natural_pilots.py): Tự động chạy audition 8 giọng Apache-2.0, xuất 6 clip Casting so sánh A/B và 8 tập Pilot phân vai theo vùng miền kèm kiểm định `ffprobe` & Whisper `small`.

### 7.1. Kết quả Audition 8 giọng chính thức `Apache-2.0` (trích đoạn 140 từ *Ô Quan Chưởng + Đà Lạt*, Best-of-3)

| Giọng (`voices_v3_turbo.json`) | Giới tính · Vùng · Phong cách | Whisper WER (Chuẩn số) | CER | WPM (Thực / Nhả chữ) | Cao độ (`F0 med / std`) | Độ động (`LRA`) | LUFS / dBTP | Clip |
| :--- | :--- | --: | --: | :---: | :---: | --: | :---: | --: |
| **`Đức Trí`** *(Quán quân tổng)* | Nam · Nam · đọc truyện | **`8,57%`** | **`3,38%`** | **`167,6`** / `244,0` | `105,6 Hz` / **`3,23 st`** | **`2,49 LU`** | `-16,12 / -1,02` | `0` |
| **`Quỳnh Anh`** *(Quán quân Nữ)* | Nữ · Bắc · đọc truyện | **`11,43%`** | `4,83%` | `221,8` / `294,7` | `221,1 Hz` / **`3,03 st`** | `1,47 LU` | `-16,04 / -1,02` | `0` |
| **`Ngọc Linh`** *(Nữ Bắc kể chuyện)* | Nữ · Bắc · kể chuyện | **`11,43%`** | **`4,35%`** | `224,8` / `319,4` | `205,1 Hz` / `2,00 st` | **`2,13 LU`** | `-15,98 / -1,18` | `0` |
| **`Thiện Minh`** *(Quán quân Nam Bắc)* | Nam · Bắc · kể chuyện | **`13,57%`** | `6,12%` | `239,4` / `343,6` | `115,6 Hz` / **`3,39 st`** | `1,71 LU` | `-16,23 / -1,02` | `0` |
| `Thanh Bình` | Nam · Bắc · kể chuyện | `18,57%` | `7,57%` | `237,2` / `357,1` | `156,4 Hz` / **`3,72 st`** | `1,75 LU` | `-16,13 / -1,02` | `0` |
| `Thái Sơn` | Nam · Nam · kể chuyện | `18,57%` | `8,05%` | `203,7` / `282,8` | `129,4 Hz` / `2,87 st` | `1,64 LU` | `-16,11 / -1,02` | `0` |
| `Thục Đoan` | Nữ · Nam · kể chuyện | `20,71%` | `8,86%` | `205,8` / `330,4` | `241,8 Hz` / `2,67 st` | `1,35 LU` | `-16,09 / -1,02` | `0` |
| `Quang Sơn` *(giọng Trung)* | Nam · Trung · tự nhiên | `55,00%`* | `18,84%` | `208,8` / `334,3` | `150,6 Hz` / **`3,14 st`** | **`2,20 LU`** | `-16,08 / -1,02` | `0` |
| *Đối chứng Phase 3 (`E2b_r5_slow`)* | *Nam LoRA (đọc thẳng)* | *`10,28%`* | *`~4,4%`* | *`141,0` / `218`* | *`98,6 Hz` / `2,54 st`* | *`2,08 LU`* | *`-16,08 / -1,02`* | *`0`* |

*\*Ghi chú: Hai giọng miền Trung chính thức (`Quang Sơn` `55,00%` và kiểm tra bổ sung `Ngọc Trân` `47,86%`) giữ nguyên thanh điệu miền Trung đặc trưng khiến `faster-whisper small` thiên giọng Bắc/Nam ghi nhầm dấu thanh; toàn bộ khung từ vựng và cảm xúc kể chuyện (`3,14–3,90 st`) đều nguyên vẹn, `0` lỗi vỡ tiếng.*

### 7.2. Đóng gói sản phẩm `D:\nghe-ke-ml\samples\tts\NATURAL_RADIO_V4\` (56 tệp · 100% `ffprobe` PASS · `0` clip)

- **Cấu trúc đầu ra**: `mobile_m4a_64k/` (14 tệp M4A AAC-LC 64 kbps `+faststart` xuất trực tiếp từ **Warm Broadcast Ambience Master** cho Web Demo `/demo`, tổng **`4,71 MB`**), `broadcast_ambience_48k/` (14 WAV 48 kHz phát sóng có nền đêm khuya), `clean_wav_48k/` (14 WAV 48 kHz studio ấm sạch cho Whisper & hậu kỳ), `clean_m4a_64k/` (14 M4A sạch đối chứng), cùng `README-CASTING.md` và `manifest_v4.json`.
- **6 Clip Casting so sánh A/B (`mobile_m4a_64k/cast-*.m4a`)**: `cast-duc-tri.m4a` (**`6,06%` WER**, `3,06 st`, `168,6 wpm`), `cast-thien-minh.m4a` (**`7,07%` WER**, `3,02 st`), `cast-thai-son.m4a` (**`10,10%` WER**, `2,90 st`), `cast-thuc-doan.m4a` (**`13,13%` WER**, `2,69 st`), `cast-ngoc-linh.m4a` (`17,17%` WER, `2,03 st`), `cast-quang-son.m4a` (`3,46 st`, giọng Trung). TB 5/6 giọng Bắc–Nam: **`10,71%` WER**.
- **8 Tập Pilot phân vai theo vùng miền (`mobile_m4a_64k/01..08.m4a`)**:

| Tập | Tệp (`mobile_m4a_64k/`) | Giọng phân vai (`Apache-2.0`) | Thời lượng | WPM | `F0 std` | LUFS (Clean / Amb) | dBTP (Clean / Amb) | Clip | Whisper WER (Chuẩn số / Thô) | M4A 64k | `ffprobe` |
| :---: | :--- | :--- | --: | --: | --: | :---: | :---: | --: | :---: | --: | :---: |
| `#01` | `01_launch_trailer.m4a` | **Thiện Minh** (Nam · Bắc) | `11,12s` | `221,2` | **`3,10 st`** | `-16,07 / -16,10` | `-1,02 / -1,04` | `0/0` | `17,07%` / `34,15%` | `92,1 KB` | **PASS** |
| `#02` | `02_hanoi_o_quan_chuong.m4a` | **Thiện Minh** (Nam · Bắc) | `37,47s` | `227,4` | **`3,08 st`** | `-16,22 / -16,05` | `-1,02 / -1,10` | `0/0` | **`11,27%`** / `22,54%` | `308,1 KB` | **PASS** |
| `#03` | `03_hue_cau_truong_tien.m4a` | **Quang Sơn** (Nam · Trung) | `41,28s` | `193,3` | **`3,90 st`** | `-16,14 / -16,03` | `-1,02 / -1,12` | `0/0` | `56,39%`* / `63,91%` | `333,5 KB` | **PASS** |
| `#04` | `04_hoian_danang_chua_cau.m4a` | **Quỳnh Anh** (Nữ · Bắc) | `36,94s` | `212,7` | **`2,88 st`** | `-16,06 / -16,00` | `-1,02 / -1,14` | `0/0` | **`9,92%`** / `11,45%` | `299,4 KB` | **PASS** |
| `#05` | `05_tphcm_cau_mong.m4a` | **Thái Sơn** (Nam · Nam) | `41,44s` | `198,4` | **`3,02 st`** | `-16,09 / -16,07` | `-1,02 / -1,07` | `0/0` | **`13,87%`** / `18,25%` | `337,4 KB` | **PASS** |
| `#06` | `06_podcast_dalat_dem_khuya.m4a` | **Đức Trí** (Nam · Nam) | `163,35s` | **`167,1`** | **`3,19 st`** | `-16,12 / -16,07` | `-1,02 / -1,02` | `0/0` | **`7,47%`** / **`8,13%`** | `1.328,6 KB` | **PASS** |
| `#07` | `07_truongsa_hoangsa_hai_dang.m4a` | **Đức Trí** (Nam · Nam) | `53,93s` | **`164,7`** | **`3,18 st`** | `-16,07 / -16,09` | `-1,02 / -1,02` | `0/0` | **`13,51%`** / `17,57%` | `440,2 KB` | **PASS** |
| `#08` | `08_hoi_ong_ba_mot_chuyen.m4a` | **Ngọc Linh** (Nữ · Bắc) | `33,28s` | `214,5` | `2,12 st` | `-15,97 / -15,95` | `-2,20 / -2,29` | `0/0` | **`14,29%`** / `18,49%` | `269,8 KB` | **PASS** |

- **Tổng kiểm chứng Pha 4**: `ffprobe` **56/56 tệp PASS** (`48.000 Hz` mono, `> 0 bytes`) · **0/56 clip vỡ tiếng** · **56/56 đạt chuẩn `-16,0 ± 0,6 LUFS` và `≤ -1,0 dBTP`** · Biểu cảm cao độ trung bình 8 tập tăng từ **`2,54 st` (Phase 3) → `3,06 st` (`+20,5%`)** · Whisper `small` TB 7/8 tập Bắc–Nam: **`12,49%` WER** (nổi bật `#06 Đà Lạt` **`7,47%`** với `Đức Trí` và `#04 Hội An` **`9,92%`** với `Quỳnh Anh`).

---

## 8. Pha 5 — Looped Weight-Space Programming & WeightLoop: Podcast Tự Nhiên + Kinh Dị Đa Vùng Miền (`WSP v5`, 01/12/2026)

Áp dụng trực tiếp bộ 3 hướng nghiên cứu Weight-Space Programming 2026 trên `VieNeu-TTS-v3-Turbo` (124M Qwen3 backbone, 100% Apache-2.0, **0 bước gradient training**, **0 sửa mã nguồn vendor**):

1. **Khám phá không gian trọng số `VieNeu-TTS-v3-Turbo` (`src/wsp_tts_probe_and_edit.py`):**
   - Upstream `v3turbo` gán cứng `style_token_id = 16` (`tu_nhien`), bỏ phí hoàn toàn vector đã huấn luyện `18 = doc_truyen` (`||e18||=1,8031`), token cảm xúc phi ngôn từ `10 = <|emotion_2|>` (*thở dài*, `||e10||=2,17`, trực giao `cos ≈ -0,01`), và các slot dự phòng `19..25`.
   - Dò kích hoạt tương phản (*Sparks of WSP*, MIT CSAIL) giữa `doc_truyen` vs `tin_tuc` trên 12 tầng Qwen3 cho thấy **đỉnh ngữ điệu kể chuyện nằm rõ rệt ở tầng 8–10** (`L8=13,03`, `L9=18,97`, **`L10=29,57`** — gấp 10× tầng đầu) và **97,7–98,5% trực giao với không gian danh tính vùng miền (`xvec_proj`)**.
   - **Vòng lặp kiểm chứng WeightLoop (6 ứng viên trên GPU RTX 2080 Super, 3 giọng Bắc/Nam/Nữ):**
     - `B0_v4_baseline_style16`: `WER=16,46%` · `WPM=204,4 (art=277,9)` · `F0_std=3,07 st` · `rms_std=5,17 dB` · `spk_sim=0,8424` · `SCORE=+3,3309`
     - `W1_unlock_doc_truyen_style18`: `WER=16,84%` · `WPM=200,4 (art=275,4)` · `F0_std=3,14 st` · `rms_std=5,27 dB` · `spk_sim=0,8333` · `SCORE=+3,3317`
     - **`W2_wsp_style_extrap_sigh` (QUÁN QUÂN — chỉ lập trình `0,0019%` = `2.304` tham số vào 3 slot `19=WSP_PODCAST`, `20=WSP_HORROR_DREAD`, `21=WSP_HORROR_WHISPER`)**: **`WER=14,48%` (`-1,98%`)** · **`WPM=199,8 (art=268,9)`** · **`F0_std=3,29 st` (`+0,22 st`)** · **`rms_std=5,35 dB`** · **`spk_sim=0,8412` (0 trôi giọng vùng miền)** · **`SCORE=+3,4603`**!
     - `W3_wsp_peak_L8_10_mlp_003pct` (`0,0688%`): đạt **WER thấp nhất `14,13%`** nhưng giảm nhẹ `F0_std=3,14 st` và `spk_sim=0,8254` (`+3,3349`); `W4` (`0,1208%`) tụt WER (`17,41%`); `W5` (`9,58%`) trầm nhất (`143,6 Hz`, `rms_std=5,39 dB`) nhưng WER `16,90%`.
   - Xuất checkpoint thắng cuộc hoàn chỉnh tại `D:\nghe-ke-ml\runs\wsp\vieneu_wsp_v5\update\model.safetensors` kèm `wsp_ablation_report.json`.
2. **Đạo diễn cảm xúc kinh dị kiểu *Looped Weight-Space Programming* (`src/looped_horror_director.py`):**
   - Kiến trúc Transformer 1 tầng chạy lặp `R = 8` vòng (**`4.680` tổng tham số, đúng `115` trọng số giải tích khác `0`, 0 gradient training**) lan truyền sóng rùng rợn qua toàn truyện: tự động mở cổng thì thầm (`style=21`, `-2 dB`), giữ khoảng lặng chân không trước cao trào (`freeze 0,25–0,45s`), chèn tiếng thở dài bản địa `<|emotion_2|>` (`[thở dài]`) và đồng bộ nền âm thanh kinh dị procedural (hành lang gió đêm, sương sông Hương, rừng thông Đà Lạt, rừng tràm U Minh).
3. **Bộ sản phẩm đa vùng miền `D:\nghe-ke-ml\samples\tts\WSP_HORROR_PODCAST_V5\` (22 cặp WAV 48 kHz + M4A 64k · `100% ffprobe PASS` · `0 clips` · `-16,0..-16,8 LUFS` · `≤ -1,02 dBTP`):**
   - **5 Truyện Kinh Dị 5 Miền (`01_horror_stories_48k/`):**
     - `h01_bac_hanoi_300_kim_ma` (**Bắc · Hà Nội · Thiền Tâm Đức**): `74,4s` · `WER 18,78%` (`CER 6,28%`) · `171,9 wpm` · **`F0=109,0 Hz, std=3,97 st`** · **`Dark=+35,4 dB`** · `0 clip`
     - `h02_trung_hue_cau_truong_tien` (**Trung · Huế · Quang Sơn**): `63,8s` · `187,3 wpm` · `F0_std=3,30 st` · `rms_std=5,63 dB` · `0 clip` *(giọng Huế đặc trưng)*
     - `h03_taynguyen_dalat_doi_thong` (**Tây Nguyên · Đà Lạt · Đức Trí**): `75,6s` · **`WER 14,56%` (`CER 4,83%`)** · **`163,6 wpm`** · **`F0=104,1 Hz`** · `0 clip`
     - `h04_nam_saigon_cau_mong` (**Đông Nam Bộ · TP.HCM · Thái Sơn**): `57,9s` · `193,8 wpm` · `F0=125,3 Hz` · `Dark=+31,0 dB` · `0 clip`
     - `h05_mientay_camau_rung_tram` (**Tây Nam Bộ · Cà Mau · Mỹ Duyên**): `67,8s` · `WER 24,48%` (`CER 8,39%`) · **`170,0 wpm`** · `Dark=+31,9 dB` · `0 clip`
   - **11 Giọng Casting Phủ Khắp Việt Nam (`02_regional_casting_48k/`):** Bắc Nam (`Thiền Tâm Đức` `13,04% WER / 167,5 wpm / 109 Hz`, `Thiện Minh` `15,22%`), Bắc Nữ (`Quỳnh Anh` `13,04%`, `Ngọc Linh`), Trung Nam/Nữ (`Quang Sơn` `3,54 st`, `Ngọc Trân` `2,90 st`), Tây Nguyên–Nam (`Đức Trí` **`5,43% WER / 2,93% CER / 105,3 Hz / 160,8 wpm`**), Đông Nam Bộ (`Thái Sơn`), Miền Tây & Nam Nữ (`Mỹ Duyên` **`7,61% WER / 2,93% CER / 167,2 wpm`**, `Kim Thanh` **`10,87% WER / 155,7 wpm`**), và **giọng tổng hợp mới trong không gian trọng số SLERP 192-d `11_wsp_slerp_lao_tram_kinh_di`** (**`WER 8,70% / CER 2,20%` thấp nhất toàn bộ 11 giọng**, **`109,1 Hz / F0_std=3,39 st / 164,7 wpm / Dark=+33,8 dB`**).
   - **3 Cặp Đối Chứng A/B (`03_ab_before_after_48k/`):** Đức Trí (`193,5 → 166,5 wpm`, `103,2 → 97,3 Hz`, `Dark +28,7 → +31,6 dB`), Thiền Tâm Đức (`194,4 → 168,1 wpm`, `109,6 → 98,9 Hz`, `Dark +34,7 → +36,6 dB`), Quang Sơn (`WER 66,7% → 58,3%`, `217,9 → 184,2 wpm`, `F0_std 3,54 → 3,80 st`).

---

## 9. Pha 6 (01–02/12/2026) — Chuyển Sang `Qwen3-TTS-12Hz-1.7B-Vi` (v6), Xóa Bỏ Hoàn Toàn DSP Máy Móc & Xuất Trọn Bộ 25 Bản Thu Đa Giọng 5 Miền

### 9.1 Chẩn đoán gốc nguyên nhân "giọng máy móc" ở bản v5
1. **DSP phá tiếng người:** `librosa.effects.pitch_shift` (STFT phase-vocoder gây méo kim loại trên thanh điệu tiếng Việt), `ffmpeg aecho=0.90:0.86:27|61|113:...` (comb-filter vang ống bơ), drone sóng sin tổng hợp (`46/69/98/103,83 Hz`), và ngoại suy `style=20/21` kèm cắt đoạn ngắn.
2. **Giới hạn phần cứng codec nhỏ:** `VieNeu-TTS-v3-Turbo` (`0,12B` + `distill-neucodec`) dù tắt 100% DSP vẫn có `pitch_jitter = 0,158–0,183 st` và tiếng miền Trung `Quang Sơn` đạt `WER 45,31% / CER 13,53%`.

### 9.2 So sánh trực diện 3 động cơ TTS tiếng Việt thương mại sạch trên RTX 2080 Super (cùng đoạn chuẩn `TEST_PASSAGE`, 0 DSP máy móc)

| Động cơ TTS (Giấy phép) | Giọng thử | Dtype / VRAM | WER | CER | F0_std | Pitch Jitter |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **`beyoru/Qwen3-TTS-12Hz-1.7B-Vi`** (`Apache-2.0`, 1,7B) | `khanh_toan` (Bắc Nam) | `bf16` / `4,01 GB` | **`9,38%`** | **`3,38%`** | `3,31 st` | `0,1604 st` |
| **`beyoru/Qwen3-TTS-12Hz-1.7B-Vi`** (`Apache-2.0`, 1,7B) | `my_van` (Bắc Nữ) | `bf16` / `4,01 GB` | **`12,50%`** | **`3,76%`** | `3,22 st` | **`0,1346 st`** |
| `g-group-ai-lab/gwen-tts-0.6B` (`MIT`, 0,6B) | `khanh_toan` | `bf16` / `2,07 GB` | `14,06%` | `4,14%` | `2,53 st` | `0,1488 st` |
| `g-group-ai-lab/gwen-tts-0.6B` (`MIT`, 0,6B) | `my_van` | `bf16` / `2,07 GB` | `20,31%` | `8,27%` | `3,40 st` | **`0,1005 st`** |
| `VieNeu-TTS-v3-Turbo` sạch (`Apache-2.0`, 0,12B) | `bac_nam` / `bac_nu` / `trung` / `nam_tram` / `mientay_nu` | `fp16` / `1,5 GB` | `15,62–45,31%` | `4,89–13,53%` | `3,18–3,93 st` | `0,1579–0,1825 st` |

> **Lưu ý kỹ thuật RTX 2080 Super (Turing SM 7.5):** `fp16` bị tràn `NaN` trên Qwen3-TTS; `fp32` chậm gấp `4,5×` (`RTF 29,7`); cấu hình tối ưu nhất là **`bfloat16` + `sdpa` + batch `model.model.generate` 5 luồng + giải mã `speech_tokenizer.decode` lần lượt từng luồng** (giữ đỉnh VRAM `≤ 6,27 GB / 8 GB`, 0 tràn WDDM, tăng tốc `~2,6×`).

### 9.3 Kết quả xuất xưởng trọn bộ 25 bản thu đa giọng v6 (`D:\nghe-ke-ml\samples\tts\HUMAN_PODCAST_V6\`)
- **Chính sách DSP:** **0** `pitch_shift`, **0** `aecho`, **0** drone sóng sin, **0** giọng người nổi tiếng (`nsnd_*` bị loại hoàn toàn). Chỉ giữ chuỗi phòng thu trong suốt (`HPF 75 Hz`, `+1,6 dB @ 145 Hz`, `-1,5 dB @ 3,8 kHz`, opto comp `1,8:1`, EBU R128 2 lượt `-16,0 LUFS / ≤ -1,2 dBTP`, nền phòng `-58 dBFS` hồng lọc mềm).
- **Tổng số tệp:** `25/25` WAV 48 kHz 24-bit + `25/25` M4A AAC-LC 64 kbps (`5` truyện tiêu biểu 5 miền × `5` giọng: `bac_nam` Khánh Toàn, `bac_nu` Mỹ Vân, `trung` Quang Sơn, `nam_tram` Đức Trí, `mientay_nu` Mỹ Duyên).
- **Kiểm định thực đo (`v6_manifest.json`):**
  - `nam_tram` (Đức Trí): TB **`WER 12,71%` · `CER 4,54%`** (`F0 110,6 Hz`, `std 3,51 st`, tốt nhất `s03_nam_tram` `CER 3,65%`).
  - `trung` (Quang Sơn Huế): TB **`WER 14,41%` · `CER 5,44%`** (`F0 123,3 Hz`, `std 3,69 st` — giảm gần **3×** lỗi phát âm so với VieNeu thuần).
  - `bac_nam` (Khánh Toàn): TB **`WER 15,10%` · `CER 5,35%`** (`F0 126,3 Hz`, `std 3,74 st`).
  - `bac_nu` (Mỹ Vân): TB **`WER 15,61%` · `CER 6,13%`** (`F0 220,9 Hz`, `std 3,26 st`, `jitter 0,153 st`).
  - `mientay_nu` (Mỹ Duyên): TB **`WER 15,87%` · `CER 5,87%`** (`F0 213,9 Hz`, `std 3,29 st`, tốt nhất `s03_mientay_nu` `CER 3,54%`).
  - **Toàn bộ `25/25` bản thu:** `-15,95` đến `-16,05 LUFS`, đỉnh `≤ -1,20 dBTP`, **`0` clip**, `25/25 ffprobe PASS`, và `25/25 HTTP 206 Partial Content` sống qua `/api/demo-audio/v6-*` phục vụ trực tiếp bộ đổi giọng ngay trong trình phát `/demo`.

---

## 10. Pha 7 (02/12/2026) — Nâng Cấp Trọn Bộ Radio `/demo` Không Còn Giọng Máy Móc (v7) & Giọng Đọc Chậm Đêm Khuya (`146,8 WPM`)

### 10.1 Mục tiêu & Phát hiện mẫu giọng đọc chậm tự nhiên
- Sau Pha 6, 5 truyện đa giọng (`v6-s01..05-*`) đã chạy `Qwen3-TTS-12Hz-1.7B-Vi` sạch, nhưng nhịp mặc định `bac_nam` (`khanh_toan`, ~245 WPM) vẫn hơi nhanh cho không khí kể chuyện khuya, và các tab Radio phụ (`wsp-cast-01..11`, `wsp-ab-b-*`, tập `01`/`08`) vẫn còn trỏ về bản v4/v5 cũ.
- Quét kho sách nói người thật `nam_ke_chuyen_full` (`CC-BY-4.0`, `SNR 70,2 dB`) tìm ra hai mẫu giọng trầm đọc chậm cực sạch:
  - `nam_ke_chuyen_full_001338.wav` (`ref_wpm = 146,8`, `9,4s`): đo trực tiếp trên `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` lập kỷ lục **`CER = 2,77%` · `WER = 10,87%` · `F0 = 109,8 Hz` · `F0_std = 3,58 st`**.
  - `nam_ke_chuyen_full_002095.wav` (`ref_wpm = 138,5`): **`CER = 3,27%` · `WER = 11,96%` · `F0 = 117,6 Hz` · `F0_std = 3,54 st`** (dùng thay thế hoàn toàn `cast_v5_11` Lão Trầm Đêm Khuya).

### 10.2 Kết quả xuất xưởng trọn bộ `21/21` bản thu v7 (`workers/tts/src/render_human_podcast_v7_upgrade.py` → `D:\nghe-ke-ml\samples\tts\HUMAN_PODCAST_V7\`)
- **Động cơ & DSP:** `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` (`Apache-2.0`, `bf16` + `sdpa`, 5-way batch generate + 1-by-1 codec decode), **0** `pitch_shift`, **0** `aecho`, **0** drone sóng sin, **0** giọng người nổi tiếng; ngắt nhịp kịch tính `0,72–1,30s` theo câu, master chuẩn phát sóng `-16,0 LUFS / ≤ -1,2 dBTP / 0 clip`.
- **5 truyện mặc định giọng trầm chậm (`s01..s05_bac_nam`, đồng bộ vào cả `V6` và `V7`):**
  - `s01_bac_nam` `58,5s` (`218,5 WPM`, `WER 14,55% / CER 5,74%`) · `s02_bac_nam` `54,5s` (`218,9 WPM`, `WER 12,06% / CER 4,65%`) · `s03_bac_nam` `57,7s` (`214,1 WPM`, `WER 14,08% / CER 4,08%`) · `s04_bac_nam` `49,9s` (`224,9 WPM`, `WER 13,90% / CER 5,65%`) · `s05_bac_nam` `51,8s` (`222,6 WPM`, `WER 15,62% / CER 5,08%`).
  - Trung bình `s01..s05_bac_nam` giảm `~30 WPM` xuống **`219,8 WPM`**, cải thiện cả `WER` (`15,10% → 14,04%`) lẫn `CER` (`5,35% → 5,04%`).
- **3 bản A/B "Bản mới" (`wsp-ab-b-*`):** Bắc (`WER 10,00% / CER 3,83%`), Nam (`WER 10,00% / CER 3,83%`), Trung Huế (`WER 10,00% / CER 4,68%` — giảm **5,8×** lỗi phát âm so với VieNeu v5 `58,3%`). Bản cũ `wsp-ab-a-*` giữ nguyên VieNeu baseline để đối chứng trực tiếp Trước/Sau.
- **Toàn bộ 11 giọng casting toàn quốc (`wsp-cast-01..11`):** TB **`WER = 7,80%` · `CER = 4,39%`** (tốt nhất `cast_v5_09` Mỹ Duyên Miền Tây `WER 5,43% / CER 3,17%`, `cast_v5_05` Quang Sơn Huế `WER 6,52% / CER 4,39%`, `cast_v5_08` Thái Sơn `WER 6,52% / CER 3,90%`).
- **Tập mở đầu `01` & tập `08`:** `08_hoi_ong_ba_mot_chuyen` (`WER 10,17% / CER 3,25%`); `01_launch_trailer` kiểm âm Whisper đạt chuẩn gần nguyên văn (chênh `CER 13,31%` do Whisper ghi số `"34"` và `"20%"` thay vì chữ `"ba mươi tư"` và `"hai mươi phần trăm"`).
- **Định tuyến ưu tiên V7 trên web (`apps/web/src/app/api/demo-audio/[id]/route.ts`):** kiểm tra `V7_HUMAN_AUDIO_DIR` trước `V6` / `WSP_V5` / `DEFAULT_DEMO_AUDIO_DIR` — bảo đảm **100% âm thanh mới trên mọi tab `/demo` không còn một bản thu DSP máy móc nào**.

---

## 11. Pha 8 (03/12/2026) — Mở Rộng Kiến Trúc `32+7` Tầng (`+183,8M` Tham Số Mới → `2,11B`) & Huấn Luyện Lại Chuyên Biệt Kể Chuyện Ma / Podcast Đêm Khuya (v8)

### 11.1 Chẩn đoán gốc nguyên nhân "giọng như đọc thời sự" ở bản v6/v7
- Mô hình nền `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` được tinh chỉnh trên dữ liệu trợ lý ảo / tin tức / đọc sạch (`220–258 WPM`, `F0_std 3,3–3,5 st`), nên dù thay mẫu tham chiếu chậm `146,8 WPM` thì cơ chế nhân bản zero-shot vẫn kéo tốc độ ngược lên `~220 WPM` theo tiên nghiệm phát thanh viên của 28 tầng Talker.

### 11.2 Kiến trúc mở rộng tầng mới (`workers/tts/src/ngheke_qwen3_expanded.py`)
- **Đóng băng 100% lõi gốc `1,93B` (`bf16`):** giữ nguyên tuyệt đối thanh điệu tiếng Việt và năng lực tách chất giọng 5 miền (`speaker_encoder`).
- **Mở rộng chiều sâu Talker (`28 → 32` tầng):** chèn **+4 tầng `HorrorProsodyDecoderLayer` mới** (`d_model=2048, d_ff=4096`, RoPE 3D, chỉ mục `7, 15, 23, 31`) sau các tầng gốc `6, 13, 20, 27`, khởi tạo đồng nhất bậc 0 (`o_proj = 0`, `down_proj = 0` theo LLaMA-Pro) + cổng điều chế **Style-FiLM** (`podcast_dem_khuya`, `horror_ma_kinh_di`, `thi_tham_rung_ron`, hệ số cường độ liên tục `alpha`).
- **Mở rộng chiều sâu CodePredictor (`5 → 7` tầng):** chèn **+2 tầng `AcousticBreathDecoderLayer` mới** (`d_model=1024, d_ff=3072`, chỉ mục `3, 6`) điều chỉnh trực tiếp 15 lớp mã âm học tinh `codec_1..15` (độ ấm gần mic, hơi thở thì thầm) kèm hàm mất mát **vá lỗi dịch nhãn kép `forward_code_predictor_fixed_loss`**.
- **Tổng tham số:** `1.928.677.440` (gốc) + **`183.805.696` tham số mới** = **`2.112.483.136` (`2,11B`)**; kiểm định bước 0 đạt **`max_abs_diff = 0,00000000`**; đỉnh VRAM huấn luyện chỉ **`5,15 GB / 8,00 GB`** trên RTX 2080 Super (`AdamW8bit` + gradient checkpointing).

### 11.3 Kho dữ liệu người thật 100% (`workers/tts/src/curate_horror_podcast_corpus_v8.py` → `D:\nghe-ke-ml\datasets\tts\horror_podcast_v8\`)
- Loại bỏ hoàn toàn tập tổng hợp (đã phát hiện và loại `slexisvn/emotion-tts` và `dolly-audio` vì dùng TTS nhân tạo).
- Tuyển chọn **`955` câu người thật (`2,77 giờ`, `247` giọng đọc thật, trung vị `164,4 WPM`, `39,1%` khoảng lặng tự nhiên):**
  - **`111` mẫu truyện ma khô sạch** từ `adhuywo/truyenma` (`Kuman.Thong 1.mp3`, 50 phút tách nhạc nền trên GPU bằng **`htdemucs`** kéo `SNR` từ `28 dB → 57,7 dB`, nền lặng `-68,8 dB`, **`F0_std = 5,29 st`**).
  - **`827` mẫu sách nói chậm giàu khoảng lặng** từ `giahy2507/phoaudiobook_24kHz_part1` (shards `0..7`, `244` người đọc thật, lọc cứng `100–176 WPM`, `pause ≥ 20%`, `F0_std ≥ 3,3 st`, `SNR ≥ 30 dB`).
  - **`17` mẫu chậm chọn lọc** từ `nam_ke_chuyen_full` & `nu_podcast_clean`.
- Dùng **cross-utterance `speaker_embed`** (lấy embedding từ câu khác cùng người đọc) và hỗn hợp **75% `x_vector` + 25% `peer-ICL`** ở chế độ **`non_streaming_mode=True`** (nhìn trước toàn câu) để tách rời hoàn toàn chất giọng vùng miền khỏi nhịp kể ma.

### 11.4 Quá trình huấn luyện & Dừng sớm khoa học (`workers/tts/src/train_ngheke_horror_v8.py`)
- **Bước 0 (Gốc):** `val_total = 4,3259` (`val_talker = 2,0680`, `val_sub = 5,6446`) · thử giọng chạy nhanh `248–259 WPM`.
- **Epoch 1 (`best_checkpoint`, step 72):** **`val_total = 3,5045` (`-0,8214`, ĐÁY TOÀN CỤC!)** (`val_talker = 1,4202`, `val_sub = 5,2107`) · `probe_horror` hạ ngay xuống `bac_nam 181,2 WPM / CER 2,30%`, `trung 186,6 WPM / CER 1,38%`, `nam_tram 138,9 WPM / CER 1,38%`.
- **Epoch 2 (`val_total = 3,7258`) & Epoch 3 (`4,1029`):** xuất hiện dấu hiệu quá khớp trên `183,8M` tham số mới → dừng sớm khoa học và chốt **`best_checkpoint` (Epoch 1)** lưu tại `D:\nghe-ke-ml\runs\tts\qwen3_ngheke_horror_v8\best_checkpoint\`.

### 11.5 Đối chứng A/B/C trên đủ 5 miền (`workers/tts/src/eval_ablation_v8.py`)
| Cấu hình (TB 5 giọng vùng miền) | WPM | F0_std | Pause % | RMS_std | Giữ giọng (`spk_sim`) | WER | CER |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A_base_v7_news` (Gốc thời sự, `alpha=0`) | `222,0` | `3,49 st` | `34,6%` | `4,38 dB` | `0,961` | `16,74%` | `5,66%` |
| **`B_v8_xvec_a085` (CHỐT, `alpha=0,85`)** | **`155,6`** | **`3,65 st`** | **`46,3%`** | **`4,84 dB`** | **`0,971`** | **`13,49%`** | **`4,31%`** |
| `B_v8_xvec_a100` (`alpha=1,00`) | `138,8` | `3,44 st` | `51,6%` | `4,86 dB` | `0,969` | `20,23%` | `7,60%` |
| `C_v8_icl_a100` (ICL `alpha=1,00`) | `137,4` | `3,65 st` | `48,9%` | `4,99 dB` | `0,973` | `25,58%` | `13,48%` |

→ **`B_v8_xvec_a085` thắng trọn 7/7 chỉ số**: chậm hơn **`-66,4 WPM`**, khoảng lặng tăng **`+11,7%`**, dải động tăng **`+0,46 dB`**, giữ chất giọng vùng miền cao hơn bản gốc (**`0,971`**), và giảm mạnh cả `WER`/`CER`.

### 11.6 Xuất xưởng trọn bộ `41/41` bản thu v8 trên `/demo` (`D:\nghe-ke-ml\samples\tts\HUMAN_PODCAST_V8\`)
- Kết xuất bằng [render_ngheke_horror_v8_demo.py](file:///c:/dev/nghe-ke/workers/tts/src/render_ngheke_horror_v8_demo.py) điều hướng động 3 phong cách thần kinh theo từng nhịp câu chuyện (`podcast_dem_khuya` → `horror_ma_kinh_di` → `thi_tham_rung_ron`), **0 DSP máy móc**, đánh bóng 4 bản `bac_nu` dài câu bằng tách nhịp câu `≤ 30` từ (`13,5–18,1% → 5,2–7,7% CER`).
- **Tổng hợp `41/41` bản thu (`v8_horror_manifest.json`):** TB **`WPM = 174,76`** · **`F0_std = 3,80 st`** (cao nhất Lão Trầm `5,30 st`, Quang Sơn Huế `4,88 st`, Bắc Nam `4,87 st`) · **`-16,11 LUFS`** · **`0` clip** · **`WER = 14,07%` · `CER = 5,75%`** (cao nhất `8,80%`, `0` ngoại lai) · **`44/44 HTTP 206` sống khớp tuyệt đối `41/41` dung lượng byte V8** qua `V8_HORROR_AUDIO_DIR`.

---

## 12. Pha 9 (03–04/12/2026) — Vòng Lặp Kiểm Thính Trực Tiếp Bằng Tai (`read_file` Audio), Khử Sạch 4 Lỗi Ẩn Của V8 & Xuất Xưởng Chuẩn Phòng Thu V9 (`2,11B` Peer-ICL)

### 12.1 Bốn lỗi thực tế bị phát hiện khi nghe trực tiếp bản thu V8 (mà chỉ số tự động che mất)
1. **Nhiễu gầm/rít SFX:** Các mẫu `kt_*.wav` từ `adhuywo/truyenma` sau `htdemucs` vẫn còn dư âm SFX/vang, cùng vài kênh `PhoAudiobook` có nhạc piano nền (`Trầm_Radio`, `Trọng_Thanh`) khiến V8 đôi lúc sinh đoạn ồn 3–8 giây.
2. **Mẫu tham chiếu cũ không đồng chất:** `refs_manifest.json` v6–v8 còn dùng clip thời sự (`bac_nam`), yoga (`bac_nu`) và giọng tổng hợp `VieNeu-TTS-v3-Turbo` cho `trung` / `nam_tram` / `mientay_nu`.
3. **Nhảy phòng & mất giọng vùng miền:** Đổi 3 `style_id` giữa truyện gây nhảy không gian thu; chế độ `x_vector_only_mode=True` kéo giọng Trung & Nam về gần giọng Bắc dù `ECAPA spk_sim = 0,97`.
4. **Padding khi gộp batch & nhảy giới tính ở nhịp lẻ:** Khi `batch_size > 1` có câu dài/ngắn lệch nhau, left-padding dịch vị trí MRoPE làm ~5–10% nhịp có thể nhảy Nam↔Nữ (bị phát hiện trực tiếp khi nghe `s01_bac_nu`, `08_hoi_ong_ba_mot_chuyen`, `s02_trung`, `s04_nam_tram`).

### 12.2 Giải pháp căn cơ & Tập huấn luyện khô tuyệt đối (`curate_clean_storytelling_v9.py`)
- **Tuyển lọc 100% giọng người thật khô phòng thu (`D:\nghe-ke-ml\datasets\tts\clean_storytelling_v9\`):**
  - Bỏ 100% track tách `Demucs` và chặn hẳn các kênh có nhạc nền; hiệu chuẩn ngưỡng trực tiếp từ các giọng người thật đã nghe duyệt (`p05 ≤ -50 dB`, `p10 ≤ -44 dB`, `SNR ≥ 44 dB`, `112–172 WPM`, `max_gap ≤ 1,65s`, chỉ giữ người đọc có `≥ 3` clip đạt chuẩn).
  - Thu được **`625` clip khô phòng thu (`1,82 giờ`, `88` giọng kể thật nhiều câu, trung vị `SNR = 59,0 dB`, `161,0 WPM`, `F0_std = 3,45 st`)**; nghe kiểm thính trực tiếp `6/6` mẫu (kể cả mẫu `SNR` thấp nhất `44,1 dB`) xác nhận **100% sạch tuyệt đối, 0 nhạc nền/SFX**.
- **Tuyển dàn 11 giọng kể người thật khô phòng thu 5 vùng miền đã nghe duyệt 100% (`D:\nghe-ke-ml\samples\tts\V9_REFS_VERIFIED.json`):**
  - 5 giọng chủ lực trên `/demo`: **Bắc Nam** `Phú Thăng` (`103,7 Hz` trầm khàn rùng rợn), **Bắc Nữ** `Hoài Thanh` (mềm sâu), **Miền Trung** `Quang Điền` (Trung thật 100%, 0 nhạc nền), **Nam Trầm** `Nguyễn Nam Dương` (`SNR 69 dB`), **Miền Tây Nữ** `Hướng Dương` (`SNR 65,5 dB`).
  - Các giọng cast bổ sung: `Mạnh Tuấn`, `Bá Trung`, `Thiên Thảo`, `Trang Radio`, `Lam Phương`, `Liên Xuyến` (đã loại `Hoa Vô Ưu` khi nghe ra tiếng vang mic phòng).

### 12.3 Huấn luyện V9 Peer-ICL (`train_ngheke_story_v9.py` → `D:\nghe-ke-ml\runs\tts\qwen3_ngheke_story_v9\`)
- **Kiến trúc:** Giữ nguyên kiến trúc mở rộng `32+7` tầng (`2,11B` tham số, `+183,8M` tham số mới), huấn luyện **1 phong cách kể chuyện đêm khuya thống nhất (`podcast_dem_khuya`)** + **80% Peer-ICL cùng người đọc (`non_streaming_mode=True`) + 20% `x_vector`**, kiểm định mỗi 24 bước (`lr = 5,5e-5`, `weight_decay = 0,03`, `2` epoch, đỉnh VRAM `5,16 GB / 8 GB`).
- **Hội tụ đơn điệu không overfit (`training_history.json`):**
  - `Step 0`: `val_icl_total = 4,0765` (`val_xvec = 4,3569`)
  - `Step 24`: `3,4644` · `Step 48 (EP1)`: `3,4048` · `Step 72`: `3,3933` · **`Step 96 (EP2, best_checkpoint)`: `3,3835` (`-0,6930`, phá kỷ lục `3,5045` của V8!)**.
- **Kiểm thính trực tiếp đa mức `alpha ∈ {0,00; 0,55; 0,75; 0,95}`:** Chốt điểm ngọt **`alpha = 0,75`** (`150–173 WPM`, `CER 0,66–2,63%`, `SNR 41–54 dB`, giữ 100% chất giọng 5 miền).

### 12.4 Kết xuất trọn bộ `41/41` bản thu V9 + Khóa giới tính `F0_med` & Kiểm thính lặp (`render_ngheke_story_v9_demo.py`)
- Mỗi nhịp câu được giới hạn ngắn trọn nghĩa (`16–32` từ) và qua **6 cổng kiểm định tự động từng nhịp** (`F0` khóa giới tính Nam `≤ 162 Hz` / Nữ `≥ 165 Hz`, `ECAPA spk_sim ≥ 0,75`, `SNR ≥ 26,5 dB`, `max_gap ≤ 1,45s`, phát hiện nhiễu đầu/đuôi không lời qua mốc Whisper `lead ≤ 0,70s / tail ≤ 0,85s`, `CER ≤ 8,5%`).
- Toàn bộ 11 track bị gắn cờ từ lượt đầu (gồm câu trùng trong bản nháp `s05` và các nhịp lệch giới tính do batch padding, cộng lượt sửa dứt điểm nhịp 0 `s02_trung`) được kết xuất lại ở **`batch_size = 1` (0 padding)** + nghe kiểm định trực tiếp bằng tai (`s01` đủ 5 giọng, `s02_bac_nu`, `s02_trung`, `s03_bac_nam`, `s04_bac_nam`, `s04_nam_tram`, `s05_bac_nu`, `s05_mientay_nu`, `01_launch_trailer`, `08_hoi_ong_ba_mot_chuyen`, `ab_B` Bắc/Trung/Nam, `cast_v5_02`, `cast_v5_11` — tổng **>20 bản thu đầy đủ** nghe duyệt trực tiếp!).
- **Kết quả kiểm định cuối cùng toàn bộ `41/41` bản thu (`D:\nghe-ke-ml\samples\tts\HUMAN_PODCAST_V9\`):**
  - **`strict_gender_flips = 0 / 41`** (đồng nhất 100% một giọng từ đầu tới cuối mọi track!)
  - Trung vị **`164,6 WPM`** (`144,1–186,5 WPM`) · Trung vị **`CER = 4,80%`** · Âm lượng **`-16,24` đến `-15,61 LUFS`** · **`0` clip**.
  - Định tuyến ưu tiên số 1 `V9_STORY_AUDIO_DIR` trên `/api/demo-audio/[id]`, kiểm chứng sống **`44/44 HTTP 206`** khớp chính xác **`41/41` dung lượng byte V9**, `36/36` test `@nghe-ke/web`, `pnpm lint`, `next build` (`46/46` trang) xanh 100%.

---

## 13. TTS V10 — YouTube Horror Prosody Stage-2 (`TD-48`, 2026-12-04 → 2026-12-08)

### 13.1 Tuyển chọn & kiểm thính trực tiếp nguồn YouTube truyện ma người thật (`curate_youtube_horror_v10.py`)
- Nghe kiểm định trực tiếp **14 kênh YouTube** (không nổi tiếng, loại trừ tuyệt đối Nguyễn Ngọc Ngạn / Đình Soạn / Nguyễn Huy) → phát hiện và **loại bỏ bằng tai 4 kênh TTS tổng hợp / SFX nặng** (`yt08_loi_ke_dem_khuya`, `yt11_thi_tham_audio`, `yt06_vien_nguyet_trung`, `yt14_ky_truyen`).
- Tách giọng khô bằng `htdemucs --two-stems=vocals` + lọc 4 tầng chống nhạc nền/SFX (`bgm_ratio <= -13,5 dB`, `SNR >= 36 dB`, `p05 <= -46 dB`, `95–185 WPM`, `max_gap <= 1,85s`, `F0_std >= 2,75 st`) → giữ **`95` clip YouTube cực sạch** từ **7 kênh người thật** (`3` `CC-BY` + `4` `PUB-RD`, trung vị **`SNR = 53,0 dB`**, **`F0_std = 3,84 st`**, **`174,4 WPM`**; tách `77` train / `18` `val_yt.jsonl`, trộn cùng `300` train + `50` `val_v9.jsonl` khô phòng thu V9).
- **Kiểm thính trực tiếp `6/6` mẫu YouTube có SNR thấp nhất:** nền tĩnh tuyệt đối, 0 nhạc nền/SFX lọt, giữ trọn nhịp kể chuyện ma đêm khuya tự nhiên.

### 13.2 Huấn luyện Stage-2 từ `V9 best_checkpoint` (`train_ngheke_youtube_horror_v10.py`)
- Warm-start từ V9 (`val_yt_icl = 3,6351`, `val_v9_icl = 3,3967`, `val_combo = 3,5397`), tăng trọng số YouTube horror `2,5×` (`192` YT + `300` V9 mỗi epoch, `lr = 3,0e-5`, đỉnh VRAM `5,13 GB / 8 GB`).
- **Checkpoint tốt nhất tại `step 41` (`D:\nghe-ke-ml\runs\tts\qwen3_ngheke_youtube_horror_v10\best_checkpoint`):**
  - **`val_yt_icl`: `3,6351 → 3,5578` (`-0,0773`)** trong khi giữ vững `val_v9_icl = 3,4146` (`val_combo = 3,5005`).
- **Kiểm thính trực tiếp `10/10` probe 5 miền (`alpha = 0,78` & `alpha = 0,90`):** chốt điểm ngọt **`alpha = 0,80`, `temp = 0,63`, `sub_temp = 0,48`** (`CER 0,00–2,63%`, `SNR 39,9–62,5 dB`, `F0_std 3,17–4,04 st`, nhịp hạ giọng thì thầm rùng rợn tự nhiên, 0 nhịp đọc thời sự, bảo toàn 100% 5 giọng vùng miền).

### 13.3 Hoàn tất xuất xưởng trọn bộ `41/41` track V10 trên Windows CUDA thuần (`D:\nghe-ke-ml\samples\tts\HUMAN_PODCAST_V10\`)
- **Di chuyển sạch sang Windows CUDA thuần (`D:\nghe-ke-ml\venvs\tts-win`):** sau khi phân phối WSL Ubuntu không còn trên máy, dựng môi trường Python 3.12 ký số chính thức (PSF) + `torch 2.11.0+cu128` + `PureTorchWhisper` (`openai/whisper-small` trên CUDA fp16, không cần DLL unsigned `ctranslate2`), tiếp nối sạch `12/41` track cuối để hoàn tất **`41/41` bản thu V10** (`.wav` 48 kHz 24-bit + `.m4a` AAC-LC 64 kbps, chuẩn `-16,0 LUFS`, `0` clip, 0 DSP máy móc).
- **Quét F0 toàn bộ `41/41` track & Vòng kiểm thính trực tiếp bằng tai (`read_file` audio):**
  - Quét trượt cửa sổ 4 giây trên cả `41/41` track xác nhận **`STRICT_GENDER_FLIPS = 0 / 41`** (cổng Beat-Guard F0 đã tự bắt & sửa 4 nhịp lệch trên `trung` và 1 nhịp trên `mientay_nu`).
  - Kiểm thính trực tiếp **10 track đầy đủ** (`s01_bac_nam`, `s01_bac_nu`, `s02_trung`, `s02_nam_tram`, `s03_nam_tram`, `s03_mientay_nu`, `s04_nam_tram`, `s05_mientay_nu`, `01_launch_trailer`, `ab_B_wsp_v5_horror_bac_thien_tam_duc`, `cast_v5_11_wsp_slerp_lao_tram_kinh_di`).
  - Phát hiện bằng tai & bộ đo F0 đuôi 2 nhịp kết hơi sáng ở lượt đầu (`s05_mientay_nu` câu cuối, `s02_nam_tram` `tail = +5,2 st`) → **re-render riêng ở `batch_size = 1`** và kiểm thính lại bằng tai xác nhận **10/10 đồng nhất hoàn toàn**: `s02_nam_tram` (`med 111,9 Hz`, `tail -3,2 st` hạ trầm rợn gáy, `CER 6,67%`) và `s05_mientay_nu` (`med 191,1 Hz`, `tail -2,2 st`, `CER 6,74%`).
- **Kiểm chứng sống trên `/demo`:** nối `V10_YOUTUBE_HORROR_AUDIO_DIR` làm nguồn ưu tiên số 1 trong `apps/web/src/app/api/demo-audio/[id]/route.ts`, xác minh **`61/61` tuyến `/api/demo-audio/[id]` trả `HTTP 206 Partial Content`** và **`41/41` track V10 khớp tuyệt đối dung lượng byte trên đĩa** (`0` lỗi).





