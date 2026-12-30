# BÁO CÁO NGHIÊN CỨU, KIẾN TRÚC & THỰC NGHIỆM GPU: HỆ THỐNG TTS PODCAST & RADIO MA ĐÊM KHUYA 48 kHz (TD-40)

- **Khối phụ trách**: `06-ai-engineering` (`@ai-lead` thực thi GPU tuần tự sau khi hội tụ tranh biện 3 bên `ai-tts-team` ↔ `ai-critic` ↔ `ai-mod-team` đạt **95/100 · 0 VETO** tại `#88`)
- **Ngày thực đo trên RTX 2080 Super Max-Q 8 GB (Turing SM 7.5 `fp16` + Windows FFmpeg `9.0.1` interop)**: **29–30/11/2026**
- **Nền tảng sản xuất sạch thương mại 100% (`VETO-09`)**:
  - **Mô hình nền**: [`pnnbao-ump/VieNeu-TTS-v3-Turbo`](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) (**Apache-2.0**, 127,2M tham số, 48 kHz MOSS-Audio-Tokenizer-Nano + `sea-g2p`, kèm 25 preset 3 miền sạch).
  - **Giọng kể & LoRA fine-tune (`nam_r2_all_r32`)**: dữ liệu tuyển lọc từ [`tranhieudao/vietnamese-tts`](https://huggingface.co/datasets/tranhieudao/vietnamese-tts) (**`CC-BY-4.0`**, xem đầy đủ thông báo ghi công §3(a)(1) tại Mục 5.2 — **0%** `fonos_`/`voiz_`, **0%** `CC-BY-NC`, **0%** nguồn cào TikTok).
- **Phạm vi sản phẩm theo giai đoạn (`VETO-05`)**:
  - **Phase 1A (0đ doanh thu / 0 SDK thanh toán-quảng cáo)**: chạy **100% ngoại tuyến trên máy Founder** để sản xuất *Podcast & Radio Ma Đêm Khuya 48 kHz* phục vụ kênh TikTok/YouTube/Spotify của khối `05-marketing` (dẫn phễu về bản đồ Nghe Kể).
  - **Phase 1.5 (Audio-in-App, chỉ mở sau Cổng D & sau khi sửa đủ tài liệu `VETO-01`)**: phát audio trong ứng dụng sau khi mở khóa truyện (Private R2 Bucket + signed URL `TTL ≤ 15 phút` + `M4A AAC-LC 64 kbps @ 48 kHz mono`).

---

## 1. Kết Quả Thực Nghiệm Phase 2 — Đột Phá `WER 10,01%` & Nhịp Radio `148–154 wpm` Ở 0% Kéo Giãn DSP

### 1.1. Tóm Tắt Quán Quân & Các Giọng Đa Vùng Đã Đóng Gói Cho Founder

Sau **10 lượt benchmark thực đo nối tiếp** trên 2 bộ đề chuẩn (10 truyện cố định `bench10` từ `evaluate_tts.py` + 5 kịch bản *Radio Ma Đêm Khuya* `radio5` chuẩn 34 tỉnh/thành & chủ quyền Hoàng Sa–Trường Sa), phát hiện kỹ thuật quan trọng nhất là **điều kiện hóa trực tiếp bằng `ref_codes` từ clip giọng kể chậm tự nhiên (`nam_ke_chuyen_full_001140.wav`, `150,9 wpm`, dài `7,95s`, `CC-BY-4.0`) ở 0% kéo giãn DSP (`tempo = 1,00`) vượt trội toàn diện so với kéo giãn thời gian DSP (`librubberband 0,88×` hay `0,94×`)**:

1. **Quán quân Chính — `E1e_r2_ref001140`** *(LoRA `nam_r2_all_r32` + `ref_codes` `001140.wav`, **0% stretch**, `temp=0,65, top_k=20, top_p=0,90, rep=1,12`)*:
   - **Kỷ lục mới trên `bench10`**: **`WER 10,01%`** *(vượt quán quân cũ `nam_r2_all_r32` `10,68%` và nền zero-shot `11,94%`!)*, **`CER 4,41%`**, **`avg_wpm = 154,2 wpm`** *(hạ sâu từ `221,4 wpm` xuống đúng vùng vàng `145–165 wpm`!)*, **`articulation_wpm = 223,0 wpm` (ĐẠT `≤ 225`)**, `pause_ratio = 0,306`, `pre_eq_spk_sim = 0,9104` / `post_eq = 0,8964`, `RTF = 0,200` (~5× thời gian thực). Riêng `10_podcast_long_outro` đạt **`WER 3,70% / CER 0,87% / pre_eq_sim 0,9496 / post_eq_sim 0,9317`**, `07_truongsa_lighthouse` đạt **`WER 4,35% / CER 0,94%`**.
   - **Trên 5 tập *Radio Ma Đêm Khuya* (`radio5`)**: **`WER 10,63%`**, **`CER 3,37%`**, **`avg_wpm = 148,3 wpm` (ĐẠT `145–165`)**, `pause_ratio = 0,349` **(ĐẠT `0,26–0,36`)**, `articulation_wpm = 227,8 wpm` *(giảm `-33,9 wpm` so với `261,7–263,2 wpm` của `E1a` ở 0% méo DSP; chỉ nhỉnh `+2,8 wpm` trên mốc cứng `225` ở riêng `radio5` trong khi ĐẠT `223,0` ở `bench10`)*, `pre_eq_spk_sim = 0,9059` / `post_eq = 0,8895`, `RTF = 0,159` (~6,3× thời gian thực), **`0,0%` chênh lệch Whisper VAD vs no-VAD** trên cả 5/5 tập (chứng minh khoảng lặng kịch tính `0,85–1,80s` có nền phòng `-56 dBFS` hoàn toàn sạch, 0 ảo giác lặp chữ!).
   - **Chuẩn phát thanh 48 kHz**: **100% ĐẠT** trên 15/15 tệp (`48.000 Hz` mono, `-16,15..-16,05 LUFS`, True Peak **`-1,02 dBTP`**, **`0` mẫu vỡ clip**, **`0,1 ms`** khoảng lặng số 0 tối đa).
2. **Á quân Zero-Shot Nguyên Bản — `E1e_base_ref001140_full`** *(mô hình nền Apache-2.0 `VieNeu-TTS-v3-Turbo` + clip tham chiếu `001140.wav` từ `tranhieudao/vietnamese-tts` `CC-BY-4.0` — vẫn giữ ghi công §5.2; **0% stretch**, không cần LoRA)*:
   - **ĐẠT `G3b articulation_wpm ≤ 225` trên CẢ HAI BỘ ĐỀ** (`bench10: 218,2 wpm`, `radio5: 223,7 wpm`)!
   - `bench10`: `WER 10,44%`, `CER 4,74%`, `151,3 wpm`, `pause 0,305`, `pre_eq_sim 0,8889`, `RTF 0,205`.
   - `radio5`: **`WER 10,28%`**, **`CER 3,43%`**, **`148,1 wpm`**, `pause 0,337`, `pre_eq_sim 0,8823`, `RTF 0,165` *(lượt probe `E1c_base_ref001140` đạt `WER 9,84% / 148,2 wpm / 224,2 art_wpm`)*.
3. **Giọng Nam Miền Nam Trầm Ấm (100% Apache-2.0 Preset, 0% Stretch) — `E1d_preset_duc_tri`** *(`Đức Trí`, preset tích hợp sẵn)*:
   - `bench10`: **`WER 10,88%`**, `CER 4,67%`, **`164,6 wpm`**; `radio5`: **`WER 10,26%`**, **`CER 3,60%`**, **`161,1 wpm`**, `pause 0,334`, `RTF 0,158`. Tốt hơn rõ so với bản thử vi-giãn `0,94×` (`E1e_preset_duc_tri_r94`: `bench10 WER 12,77%`, `radio5 11,30%`).
4. **Giọng Nam Miền Bắc Cổ Điển (100% Apache-2.0 Preset) — `E1d_preset_thien_tam_duc`** *(`Thiền Tâm Đức`)*:
   - `radio5`: `WER 13,06%`, `CER 4,08%`, `170,3 wpm`, `RTF 0,160` (`bench10: 16,52%`) — lưu làm mẫu đối chiếu giọng Bắc cho Founder nghe thử (`03_northern_thien_tam_duc_48k/`).

### 1.2. Bảng Tổng Hợp Thực Đo 10 Lượt Benchmark Phase 2 (`benchmark_matrix.json`)

> **Minh bạch khoa học (0 tô hồng số liệu)**: Đánh giá trung thực theo 8 cổng tự động trong `workers/tts/src/radio_ma_eval.py` (`G1 WER ≤ 11,5%`, `G2 CER ≤ 4,6%`, `G3a WPM 145–165`, `G3b art_wpm ≤ 225`, `G4 pause 0,26–0,36`, `G5 post-EQ spk_sim ≥ 0,92`, `G6 48k broadcast`, `G7 RTF ≤ 0,35`). Không cấu hình không-train-lại nào đạt `8/8` tự động vì hai nguyên nhân vật lý đã đo kiểm rõ (xem Mục 1.3): (a) EQ ấm Radio làm dịch nhẹ cosine embedding `-0,014..-0,016` so với tâm cụm mẫu gốc chưa EQ, và (b) tập train cũ `nam_r2_all_r32` được thu ở tốc độ gốc `221 wpm`. `E1e_r2_ref001140` và `E1e_base_ref001140_full` cùng dẫn đầu với **`6/8` cổng cứng** (và `E1e_r2_ref001140` đạt kỷ lục `10,01% WER` cùng `bench10 art_wpm = 223,0` ĐẠT).

| Lượt thực nghiệm (`D:\nghe-ke-ml\runs\tts\radio_podcast_24h\`) | Chế độ & Stretch | `bench10` WER / CER | `radio5` WER / CER | WPM (`b10` / `r5`) | `art_wpm` (`b10` / `r5`) | Pause (`b10` / `r5`) | `spk_sim` post-EQ (`pre-EQ`) | `RTF` (`b10` / `r5`) | 48k Master (`LUFS` / `TP` / `Clip`) | Cổng tự động |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| *Đối chiếu Phase 1: `nam_r2_all_r32` gốc* | LoRA, 0 RadioDir | `10,68% / 4,16%` | — | `221,4 / —` | `~261 / —` | `0,154 / —` | `0,9359` *(chưa EQ)* | `0,258 / —` | `48k / — / 0` | *Đọc nhanh* |
| `E1a_r2_radio_dir` *(Ablation: chỉ Pause/EQ)* | LoRA, `1,00×` | `12,24% / 5,28%` | `11,10% / 3,88%` | `196,0 / 191,2` | `256,2 / 263,2` | `0,231 / 0,273` | `0,9158` / `0,9186` | `0,192 / 0,156` | `-16,1 / -1,02 / 0` | `3/8` |
| `E1b_r2_rubberband088` *(Ablation: 12% DSP)* | LoRA, **`0,88×`** | `12,25% / 5,12%` | **`15,13%`** `/ 6,08%` | `178,6 / 170,8` | `226,3 / 229,1` | `0,208 / 0,255` | **`0,8764`** / `0,8768` | `0,212 / 0,177` | `-16,1 / -1,02 / 0` | `2/8` *(Loại)* |
| `E1c_base_ref001140` *(Probe `radio5`)* | Zero-shot, `1,00×` | — | **`9,84%`** `/ 4,11%` | `— / 148,2` | `— / 224,2` | `— / 0,338` | `— / 0,8680` | `— / 0,174` | `-16,1 / -1,02 / 0` | `5/6` *(Probe)* |
| `E1c_base_ref002095` *(Clip 143 wpm)* | Zero-shot, `1,00×` | `14,18% / 6,57%` | `11,77% / 4,61%` | `143,4 / 143,2` | `221,2 / 231,5` | `0,350 / 0,381` | `0,8409` / `0,8426` | `0,193 / 0,162` | `-16,1 / -1,02 / 0` | `2/8` |
| `E1d_r2_ref002095` *(LoRA + clip 002095)* | LoRA+ref, `1,00×` | `12,86% / 5,33%` | `11,50% / 3,80%` | `161,8 / 151,4` | `230,4 / 231,9` | `0,296 / 0,347` | `0,8647` / `0,8596` | `0,194 / 0,158` | `-16,1 / -1,02 / 0` | `4/8` |
| **`E1d_preset_duc_tri`** *(Nam miền Nam)* | Preset, `1,00×` | **`10,88%`** `/ 4,67%` | **`10,26% / 3,60%`** | **`164,6 / 161,1`** | `236,8 / 241,8` | `0,304 / 0,334` | `0,7992` / `0,8109` *(khác giọng)* | `0,189 / 0,158` | `-16,1 / -1,02 / 0` | **`5/8`** *(Nam)* |
| `E1e_preset_duc_tri_r94` *(Ablation 6% DSP)* | Preset, `0,94×` | `12,77% / 4,97%` | `11,30% / 3,86%` | `154,9 / 152,4` | `223,1 / 231,9` | `0,305 / 0,343` | `0,7670` (`0,8275`) | `0,364 / 0,188` | `-16,1 / -1,02 / 0` | `4/8` |
| `E1d_preset_thien_tam_duc` *(Nam Bắc)* | Preset, `1,00×` | `16,52% / 6,39%` | `13,06% / 4,08%` | `173,9 / 170,3` | `259,9 / 263,2` | `0,329 / 0,353` | `0,8827` / `0,8632` | `0,192 / 0,160` | `-16,1 / -1,02 / 0` | `3/8` *(Bắc)* |
| **`E1e_base_ref001140_full`** *(Á quân)* | Zero-shot, `1,00×` | **`10,44%`** `/ 4,74%` | **`10,28% / 3,43%`** | **`151,3 / 148,1`** | **`218,2 / 223,7`** | **`0,305 / 0,337`** | `0,8750` (`0,8889`) | `0,205 / 0,165` | `-16,1 / -1,02 / 0` | **`6/8`** *(Đạt G3b)* |
| **`E1e_r2_ref001140` (QUÁN QUÂN)** | **LoRA+ref, `1,00×`** | **`10,01% / 4,41%`** | **`10,63% / 3,37%`** | **`154,2 / 148,3`** | **`223,0`** `/ 227,8` | **`0,306 / 0,349`** | **`0,8964` (`0,9104`)** | **`0,200 / 0,159`** | **`-16,1 / -1,02 / 0`** | **`6/8`** *(Kỷ lục WER)* |

### 1.3. Chi Tiết 5 Tập *Radio Ma Đêm Khuya* (`E1e_r2_ref001140`) & Giải Thích 2 Cổng Chưa Chạm Trần

| Tập *Radio Ma Đêm Khuya* (34 tỉnh/thành + Hoàng Sa/Trường Sa, 0% mê tín trục lợi `L4`) | Số từ | Thời lượng | `avg_wpm` | `art_wpm` | Pause | `WER` (`VAD=T` / `F`) | `CER` | `spk_sim` (`pre-EQ` → `post-EQ`) | `LUFS` / `dBTP` / `Zero` |
| :--- | --: | --: | --: | --: | --: | :-: | --: | :-: | :-: |
| **`RM01_hanoi_hang_chieu`** *(P. Hoàn Kiếm, Hà Nội)* | 98 | `40,31s` | `145,9` | `232,2` | `0,372` | `14,29% / 14,29%` | `4,42%` | **`0,9284`** → `0,9099` | `-16,12 / -1,02 / 0,1ms` |
| **`RM02_dalat_suong_mu`** *(Phường Xuân Hương - Đà Lạt, Lâm Đồng)* | 87 | `34,37s` | `151,9` | **`223,1`** | `0,319` | `12,79% / 12,79%` | `3,69%` | `0,8810` → `0,8669` | `-16,12 / -1,02 / 0,1ms` |
| **`RM03_hue_song_huong`** *(TP. Huế)* | 87 | `36,20s` | `144,2` | **`224,8`** | `0,358` | **`9,20% / 9,20%`** | `3,80%` | `0,9095` → `0,8736` | `-16,12 / -1,02 / 0,1ms` |
| **`RM04_hoian_chua_cau`** *(P. Hội An, TP. Đà Nẵng)* | 82 | `32,79s` | `150,0` | `231,5` | `0,352` | `12,20% / 12,20%` | `3,64%` | **`0,9217`** → `0,9097` | `-16,08 / -1,02 / 0,1ms` |
| **`RM05_truongsa_hai_dang`** *(Đặc khu Trường Sa, Khánh Hòa & Hoàng Sa)* | 86 | `34,56s` | `149,3` | `227,3` | `0,343` | **`4,65% / 4,65%`** | **`1,30%`** | `0,8890` → `0,8875` | `-16,10 / -1,02 / 0,1ms` |
| **Trung bình `radio5` (tổng `178,23s`)** | **88** | **`35,65s`** | **`148,3`** | **`227,8`** | **`0,349`** | **`10,63%` (`Δ=0,0%`)** | **`3,37%`** | **`0,9059` → `0,8895`** | **`-16,11 / -1,02 / 0,1ms`** |

- **Giải mã 2 cổng `G3b` & `G5` và hướng nâng cấp tùy chọn Phase 1.5 (`E3`)**:
  1. **Tại sao `post_eq_spk_sim` tụt `-0,0140..-0,0164` so với `pre_eq`?** Vì chuỗi EQ Radio đêm khuya chủ đích tăng ấm dải trầm (`+2,8 dB @ 175 Hz`) và cắt chói dải cao (`-2,2 dB @ 3,1 kHz`, `-1,5 dB @ 6,8 kHz`), làm nghiêng phổ tần so với tâm cụm giọng gốc *chưa qua EQ* (`0,9104 → 0,8964` trên `bench10`, `0,9059 → 0,8895` trên `radio5`; trong khi riêng các bài dài như `10_podcast_long_outro` đạt **`0,9496 → 0,9317`**, `RM01` **`0,9284`**, `RM04` **`0,9217`**).
  2. **Tại sao không kéo DSP `0,88×` hay chạy vội `E3` trong hôm nay?** Thực nghiệm `E1b` (`0,88×`) và `E1e_preset_duc_tri_r94` (`0,94×`) đã chứng minh mọi phép kéo giãn DSP đều làm tăng `WER` (`+1,0..+4,5%`) và hạ `spk_sim` (`-0,03..-0,04`). Ngược lại, ghép `ref_codes` chậm tự nhiên (`001140.wav`) ở `tempo = 1,00` đã kéo `bench10 WER` xuống mức tốt nhất lịch sử **`10,01%`**. Nếu sau khi Founder nghe trực tiếp `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` mà muốn hạ tiếp `radio5 art_wpm` xuống `≤ 215 wpm` và đẩy `post_eq_spk_sim ≥ 0,92`, chỉ cần kích hoạt nhánh tùy chọn **Phase 1.5 `E3` Slow-Radio LoRA** (`18–22 phút` GPU trên RTX 2080S, lọc ~120–160 clip tự nhiên chậm `≤ 205 wpm` từ `tranhieudao/vietnamese-tts` CC-BY-4.0, **0% kéo giãn DSP trước huấn luyện**, `r=32, alpha=64, lr=1e-4`).

---

## 2. Kiến Trúc *Nghe Kể Radio Đêm Khuya Engine* (4 Lớp Thuần Python + FFmpeg 9.0.1)

Toàn bộ pipeline đã được triển khai và kiểm chứng chạy ổn định thành mã sạch độc lập tại [`workers/tts/src/radio_director.py`](../../../workers/tts/src/radio_director.py) và bộ chấm chuẩn [`workers/tts/src/radio_ma_eval.py`](../../../workers/tts/src/radio_ma_eval.py) — **không sửa mã nguồn gốc trong `D:\nghe-ke-ml\tools\VieNeu-TTS\`**:

1. **Lớp 1 — Khởi tạo & Điều kiện hóa Nhịp Chậm Tự Nhiên**:
   - Nạp `VieNeu-TTS-v3-Turbo` hoặc bản merge `nam_r2_all_r32` (Apache-2.0, `1,1–1,5 GB VRAM`), cấp `ref_codes` từ clip chậm chuẩn `nam_ke_chuyen_full_001140.wav` (`150,9 wpm`, 48 kHz) với tham số giải mã **Radio Đêm Khuya**: `temperature = 0,65`, `top_k = 20`, `top_p = 0,90`, `repetition_penalty = 1,12`, `repetition_window = 32`, giữ mặc định **`apply_watermark = True`** (minh bạch audio AI).
   - Hỗ trợ tùy chọn `librubberband` R3 (`formant=preserved:pitchq=quality:transients=crisp:window=long:phase=laminar`) giới hạn chặt `tempo ∈ [0,86; 1,00]`, **tuyệt đối cấm `atempo`** *(méo 6 thanh điệu Việt)*; mặc định chốt **`tempo = 1,00` (0% DSP stretch)** sau bằng chứng ablation `E1b`/`E1e`.
2. **Lớp 2 — Đạo Diễn Nhịp Kịch Tính (`parse_radio_script`)**:
   - Chia nhịp theo câu/dấu lửng/đoạn với sàn chống nói lắp **`min_beat_chars ≥ 22`**: kết câu `0,85s ± 0,10s`, dấu ba chấm `...` `1,50s ± 0,15s`, chuyển đoạn `1,80s ± 0,20s`, thẻ tường minh `[nghỉ X.Xs]` (`0,3–3,0s`), cờ fallback `--strip-emotions` cho 3 cue thực nghiệm `[cười]`/`[thở dài]`/`[hắng giọng]`, và thẻ **`[hạ giọng]...[/hạ giọng]`** *(cận mic ấm `-3,5 dB` + lọc dịu dải cao `5,2 kHz` — cố ý không đặt tên `[thì thầm]` để tránh hiểu lầm vô thanh theo `AI-CRIT-TTS-08`)*.
   - Tự đo rìa im lặng thật của từng beat (`< -45 dBFS`) để trừ bù khoảng nghỉ chuẩn xác và áp **cosine fade `12 ms`** nằm hoàn toàn trong biên lặng (0 xén phụ âm đầu/đuôi).
3. **Lớp 3 — Master Phát Thanh 48 kHz 2-Pass EBU R128 qua Windows `ffmpeg.exe` 9.0.1**:
   - Đóng gói hàm `to_win_path()` chuyển đường dẫn WSL2 `/mnt/d/...` → `D:\...` gọi thẳng Windows `ffmpeg.exe` 9.0.1 (`--enable-librubberband --enable-libsoxr --enable-libopus`):
   - **Chuỗi EQ Proximity Radio Đêm Khuya**: `highpass=f=80` → `equalizer=f=175:g=+2.8` (ấm gần mic) → `equalizer=f=3100:g=-2.2` (cắt chói tai khi nghe tai nghe đêm khuya) → `equalizer=f=6800:g=-1.5` (giảm sibilance *s/x/ch*) → `highshelf=f=9500:g=+1.2` (độ thoáng nhẹ) → `acompressor` dịu (`threshold=-20 dB, ratio=2.4:1, attack=18 ms, release=180 ms`).
   - **2-Pass `loudnorm` chuẩn xác**: Pass 1 đo 5 thông số (`measured_I`, `measured_LRA`, `measured_TP`, `measured_thresh`, `offset`); Pass 2 áp `linear=true` (`I=-16, TP=-1.0, LRA=9`) kèm **`aresample=48000:resampler=soxr:precision=28`** (khắc phục triệt để bẫy tự upsample 192 kHz của `loudnorm`).
4. **Lớp 4 — Nền Phòng Ấm Liên Tục Sau Master (*Post-Master Studio Room-Tone*)**:
   - Sinh nhiễu phòng ấm giới hạn băng tần `60–3.500 Hz` ở mức **`-56 dBFS RMS`** và trộn **SAU** khi hoàn tất 2-Pass `loudnorm` → triệt tiêu 100% hiện tượng *compressor pumping*, xóa sạch *digital-zero dead air* (`max_digital_zero_ms = 0,1 ms`), và chỉ làm dịch LUFS `< 0,001 dB`.
   - Riêng bản Marketing demo (`with_ambience/`) tách hẳn lớp nền mưa đêm procedural `-27 dBFS` nén sidechain `-3 dB` theo giọng đọc (tuyệt đối không dùng chấm WER).

---

## 3. Kiểm Định A/B Codec Di Động (Khóa Chính Thức Chuẩn Phase 1.5 Cho `@product-lead` & `@tech-lead`)

Để giải quyết dứt điểm câu hỏi đồng bộ giữa `@product-lead` (`#53`) và `@tech-lead` (`#50`) giữa `M4A AAC-LC 64 kbps` vs `96 kbps` vs `Opus 48 kbps`, Phase 2 đã nén đủ 3 định dạng từ bản master 48 kHz của Quán quân `E1e_r2_ref001140` trên cả 5 tập `radio5` (`178,23s`) và chấm lại bằng `faster-whisper small` tiếng Việt (`benchmark_matrix.json:L731-856`):

| Định dạng âm thanh (từ master 48 kHz) | Trung bình `WER` (5 tập `radio5`) | Chênh `WER` vs WAV 48k | Dung lượng TB / tập (`35,6s`) | Ước tính 1 truyện dài `5 phút` | Tổng 3.000 truyện (mốc 20k MAU) | Tương thích iOS/Android Expo | Phán quyết |
| :--- | :---: | :---: | --: | --: | --: | :---: | :--- |
| `WAV 48 kHz PCM_16` *(Master lưu kho)* | `10,63%` | `0,00%` | `3.341,9 KB` | `~28,1 MB` | `84,4 GB` | Nặng băng thông | Chỉ lưu master cục bộ |
| **`M4A AAC-LC 64 kbps @ 48 kHz mono`** | **`10,66%`** | **`+0,03%`** *(`≤ 0,30%`!)* | **`291,1 KB`** | **`~2,4 MB`** *(giảm 11,5×!)* | **`7,2 GB` (`≤ 10 GB` R2 Free!)** | **100% gốc iOS & Android** | **KHÓA CHÍNH THỨC PHASE 1.5!** |
| `M4A AAC-LC 96 kbps @ 48 kHz mono` | `10,65%` | `+0,03%` *(chênh `-0,01%`)* | `438,0 KB` *(+50,5%)* | `~3,7 MB` | `11,1 GB` *(tràn R2 Free!)* | 100% gốc | Không đáng tăng 50% dung lượng |
| `Opus 48 kbps @ 48 kHz` | `10,99%` | `+0,36%` | `212,86 KiB` *(~212,9 KB)* | `~1,8 MB` | `5,4 GB` | Kém hơn M4A trên iOS/Safari | Dự phòng nếu mở Web Audio thuần |

> **Giá trị kinh tế trực tiếp**: Chứng cứ Whisper thực đo (`Δ WER = +0,03%`) cho phép khóa chắc chắn **`M4A AAC-LC 64 kbps @ 48 kHz mono`** — giữ trọn kho 3.000 truyện audio ở mốc **20k MAU** (`7,2 GB`) nằm trong **Cloudflare R2 Free Tier (`10 GB` + `$0` egress = `0 đ/tháng`)**!

---

## 4. Kinh Tế Đơn Vị & Khớp Ngân Sách PMO QC-PASS v2.1 (`#105`)

Mọi tính toán dùng chung hằng số toàn đội: tỷ giá **`26.030 đ/USD`**, điện sinh hoạt bậc 4 EVN `QĐ 1305/QĐ-EVN` hiệu lực `01/11/2026` (**`3.456 đ/kWh` + 8% VAT = `3.732 đ/kWh`**).

| Phương án tạo 1 truyện audio 5 phút (`300s`) | Tốc độ & Phần cứng | Chi phí / 1 truyện 5 phút | Chi phí / 1.000 truyện | Chi phí R2 (20k MAU, 3.000 truyện `7,2 GB` @ 64k) | Ghi chú triển khai & Điều kiện kích hoạt |
| :--- | :--- | --: | --: | --: | :--- |
| **1. Máy Founder RTX 2080S 8 GB (Phase 1A & 1.5 nền)** | `RTF = 0,16–0,20` (`~53–65s` tính cả FFmpeg, tải `~150W` = `0,0022–0,0027 kWh`) | **`~8–10 đ`** | **`~8.240–10.100 đ`** | **`0 đ/tháng`** *(R2 Free 10 GB)* | **Chính 100% cho Phase 1A** (tạo tập Marketing ngoại tuyến) & 70–85% tải Phase 1.5! |
| **2. RunPod Community RTX 4090 (Backfill theo lô Phase 1.5)** | `$0,34/giờ` (`8.850 đ/giờ`), ~250–340 truyện/giờ | **`~26–35 đ`** | **`~26.000–35.400 đ`** | `0 đ/tháng` | Dùng khi cần dựng nhanh hàng nghìn truyện cũ ban đầu theo lô. |
| **3. Modal Serverless L4 (Burst khi máy Founder tắt — Phase 1.5)** | `$0,000222/s`, `~15s` compute ấm (`RTF ≈ 0,05`) *(+~15s nếu chưa amortize cold start)* | **`~87 đ`** *(ấm)* / `~173 đ` *(lạnh)* | **`~87.000 đ`** *(ấm)* | `0 đ/tháng` | **Cảnh báo thẻ (`AI-CRIT-TTS-07`)**: gói Starter `$30/tháng` yêu cầu gắn thẻ thanh toán — **tuyệt đối chưa mở ở Phase 1A**, chỉ mở Phase 1.5 khi Founder duyệt + đặt hard cap `$30`. |
| *Đối chiếu API thương mại (ElevenLabs / OpenAI TTS)* | Cloud SaaS | *`14.000–28.000 đ`* | *`14–28 triệu đ`* | — | **Đắt gấp `1.400×–3.500×`** so với máy Founder (và `160×–320×` so với Modal L4) → **Bác bỏ**. |

- **Khớp 100% dòng `AI Hybrid` trong `01-pmo` v2.1 (`#105`)**: Pre-launch **`20k đ/tháng`** · T2 Beta (~200 MAU) **`40k đ/tháng`** · 1k MAU **`50k đ/tháng`** · 5k MAU **`70k đ/tháng`** · 20k MAU **`150k đ/tháng`** *(trần `200k đ/tháng`)* — trong đó TTS Phase 1A tốn `< 1.000 đ/tháng` tiền điện (~30–60 tập Marketing/tháng), còn tổng AI (Kiểm duyệt + TTS) ở 20k MAU Phase 1.5 nằm gọn trong ngân sách `150k đ/tháng`!

---

## 5. Ràng Buộc Pháp Lý, Tài Liệu `VETO-01` & Quy Trình An Toàn Audio Phase 1.5

### 5.1. Danh Mục Tài Liệu Gốc Bắt Buộc Cập Nhật Trước Khi Code Audio-in-App Phase 1.5 (`VETO-01`)

Tuân thủ tuyệt đối Quy tắc #1 & #11 `AGENTS.md`: **Chưa sửa bất kỳ dòng code production nào trong `apps/api`, `apps/mobile`, `apps/web`**. Toàn bộ hợp đồng dưới đây đã đồng bộ 100% với `@tech-lead` (`#50`), `@product-lead` (`#53`) và `@data-lead` (`#90`/`#121`):

| Tài liệu gốc cần cập nhật trước code | Nội dung bắt buộc bổ sung trước khi mở Phase 1.5 |
| :--- | :--- |
| `docs/04-prd-dac-ta-san-pham.md` | Khóa phạm vi Audio-in-App thuộc Phase 1.5 (sau Cổng D); chuẩn phát thanh `48 kHz / -16 LUFS`, `M4A AAC-LC 64 kbps`; quyền nghe full audio gắn đúng điều kiện đã mở khóa truyện (`VETO-02`). |
| `docs/06-thiet-ke-co-so-du-lieu-va-api.md` §5 | Đăng ký đủ 3 nhóm endpoint chuẩn: **`GET /stories/:id/audio-url`** (trả Presigned GET URL Private R2 `TTL ≤ 15 phút` **chỉ sau khi xác thực đã mở khóa `story_unlocks` hoặc chính tác giả** — không cấp bypass cho Admin; Admin nghe thẩm định qua `/admin/moderation/jobs/:id` kèm 2FA theo `03-tech-dev`), **`POST /media/audio`** *(chỉ mở ở Phase 1.5 trên VPS 8 GB / `tts-worker`; upload giọng đọc tác giả Voice Studio bắt buộc đi qua API: xóa sạch ID3/EXIF/GPS, chuẩn hóa `-16 LUFS`, chạy Whisper STT → kiểm duyệt văn bản 4 tầng tuần tự trên GPU trước khi xuất bản)*, và **`/internal/tts-worker/*`** (poll/claim/complete hàng đợi `tts_jobs`, trong đó **Presigned PUT `TTL ≤ 10 phút` chỉ cấp nội bộ cho worker đã xác thực `X-Worker-Secret-Key`**, tuyệt đối không cấp cho client theo `AGENTS.md` #10). |
| `docs/06a-schema-postgresql.sql` & `tools/check-restricted-tables.mjs` | Thêm bảng hạn chế **`story_audio_private`** (lưu `r2_object_key` bản audio full, đưa vào danh sách restricted giống `story_bodies` & `story_locations_private` theo `VETO-02`), bảng **`tts_jobs`** (hàng đợi tạo audio bất đồng bộ), và cột metadata codec/LUFS trong `media_assets`. |
| `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` | Bổ sung luồng kiểm duyệt audio tác giả `POST /media/audio` (Voice Studio Phase 1.5): tách bản chép lời qua **Whisper STT → kiểm duyệt 4 tầng** (Tầng 1 + Tầng 1b + `qwen3.5:4b` + System-1 Jev) chạy tuần tự trên GPU (không chạy song song với TTS) trước khi được xuất bản. |
| `docs/09a-so-tay-tu-lam-thu-tuc-phap-ly.md` §5 & `docs/phap-ly/chinh-sach-quyen-rieng-tu.md` | Khai báo đầy đủ **Cloudflare R2 Private Audio** (lưu trữ giọng nói tác giả Voice Studio — dữ liệu cá nhân theo `Luật 91/2025/QH15`, đồng bộ quy trình xóa sạch đối tượng R2 khi người dùng gọi `DELETE /me`) cùng **Modal / RunPod** (nếu bật burst Phase 1.5) vào hồ sơ CTIA gửi Cục A05 & chính sách quyền riêng tư; chỉ gửi văn bản đã qua kiểm duyệt & ẩn danh PII. |
| `docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md` | Chốt chuẩn nén `M4A AAC-LC 64 kbps @ 48 kHz mono`, chuẩn master `-16 LUFS / ≤ -1,0 dBTP`, và luật khóa GPU tuần tự (không chạy song song Ollama + PyTorch TTS trên cùng 8 GB VRAM). |
| `docs/15-ke-hoach-code-chi-tiet.md` & `docs/16-ke-hoach-golive-chi-tiet.md` | Kế hoạch triển khai Worker TTS polling hàng đợi + chuyển mạch local ↔ RunPod/Modal burst + rollback tắt nút nghe audio không ảnh hưởng đọc chữ. |
| `CHECKLIST-TON-DONG.md` | Cập nhật tiến độ `TD-40` (đã hoàn tất R&D Phase 2 & bộ mẫu 48 kHz; đánh dấu `[x]` phần R&D khi Founder duyệt mẫu nghe thử; tách phần Audio-in-App vào mốc Phase 1.5). |

### 5.2. Ghi Công Giấy Phép Mở Đầy Đủ Theo `CC-BY-4.0` §3(a)(1) (`VETO-09`)

1. **Mô hình nền & 2 preset tích hợp thuần Apache-2.0 (`Đức Trí`, `Thiền Tâm Đức`)**: `pnnbao-ump/VieNeu-TTS-v3-Turbo` — Giấy phép **Apache-2.0** (`https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo`, `https://github.com/pnnbao97/VieNeu-TTS`).
2. **Dữ liệu giọng kể nam (`nam_r2_all_r32` & clip mẫu `001140.wav` dùng ở cả Quán quân `E1e_r2_ref001140` lẫn Á quân zero-shot `E1e_base_ref001140_full`)**: Nguồn `tranhieudao/vietnamese-tts` (`https://huggingface.co/datasets/tranhieudao/vietnamese-tts`), tác giả **tranhieudao**, giấy phép **Creative Commons Attribution 4.0 International (`CC-BY-4.0`)** (`https://creativecommons.org/licenses/by/4.0/`). *Thay đổi đã thực hiện*: lọc đơn giọng nam theo cụm 192-d, lọc sạch clipping, huấn luyện LoRA `nam_r2_all_r32` và điều kiện hóa tốc độ Radio Đêm Khuya (mọi sản phẩm công bố dùng giọng này — kể cả nhánh zero-shot kèm `001140.wav` — phải giữ dòng ghi công tương đương ở mô tả kênh/trang Giới thiệu ứng dụng).
3. **Dữ liệu giọng nữ zero-shot dự phòng (nếu kích hoạt ở Phase 1.5)**: Nguồn `minhxthanh/vietnamese-girl-natural-voice-2h` (`https://huggingface.co/datasets/minhxthanh/vietnamese-girl-natural-voice-2h`), giấy phép **MIT** (sạch thương mại, giữ thông báo bản quyền MIT khi phân phối dẫn xuất).
4. **Nhãn minh bạch AI**: Giữ mặc định `apply_watermark=True` trên audio tạo bởi AI và gắn nhãn *"Giọng đọc tổng hợp AI — Nghe Kể"* ở mô tả kênh Podcast (Phase 1A) cũng như giao diện phát (Phase 1.5).

---

## 6. Bộ Mẫu Nghe Thử 48 kHz Đóng Gói Cho Founder (`D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\`)

Toàn bộ **49 tệp thành phẩm sạch** đã được đóng gói ngoài Git (0 byte audio đưa vào Git) tại `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` (xem hướng dẫn nghe nhanh trong `SHOWCASE-GUIDE.md` và log đầy đủ `benchmark_matrix.json`):

| Thư mục trong `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` | Số tệp | Nội dung & Mục đích kiểm âm cho Founder |
| :--- | --: | :--- |
| **`01_winner_radio_ma_48k/`** | 5 WAV 48k | **Nghe đầu tiên!** 5 tập *Radio Ma Đêm Khuya* của Quán quân **`E1e_r2_ref001140`** (`RM01` Phố Hàng Chiếu Hà Nội · `RM02` Phường Xuân Hương - Đà Lạt, Lâm Đồng · `RM03` Sông Hương Huế · `RM04` Chùa Cầu Hội An TP. Đà Nẵng · `RM05` Hải đăng Đặc khu Trường Sa Khánh Hòa & Hoàng Sa). |
| **`01_winner_bench10_48k/`** | 10 WAV 48k | 10 truyện mẫu chuẩn `bench10` của Quán quân `E1e_r2_ref001140` (**kỷ lục `WER 10,01%`**, đối chiếu 1-1 với `D:\nghe-ke-ml\samples\tts\BEST_SHOWCASE\`). |
| **`02_nam_base_ref001140_48k/`** | 5 WAV 48k | 5 tập Radio Ma của Á quân zero-shot (`E1e_base_ref001140_full`: mô hình gốc **Apache-2.0** + clip mẫu `001140.wav` **`CC-BY-4.0`**, `WER 10,28%`, `art_wpm 223,7 ≤ 225`) để Founder so trực tiếp độ trầm ấm với Quán quân LoRA. |
| **`03_northern_thien_tam_duc_48k/`** | 5 WAV 48k | 5 tập Radio Ma giọng **Nam Miền Bắc** (`Thiền Tâm Đức`, preset thuần **100% Apache-2.0** sẵn có). |
| **`04_southern_duc_tri_r94_48k/`** | 5 WAV 48k | 5 tập Radio Ma giọng **Nam Miền Nam** (`Đức Trí`, preset thuần **100% Apache-2.0** sẵn có; lưu ý bản `0%` stretch `E1d_preset_duc_tri` còn sạch hơn ở `WER 10,26%` nằm tại `D:\nghe-ke-ml\runs\tts\radio_podcast_24h\E1d_preset_duc_tri\radio5\`). |
| **`mobile_codecs/`** | 15 tệp | Đầy đủ A/B `*.64k.m4a`, `*.96k.m4a`, `*.48k.opus` của 5 tập `RM01..RM05` để kiểm âm trực tiếp bằng tai nghe điện thoại. |
| **`with_ambience/`** | 2 WAV 48k | 2 bản demo Marketing (`RM01`, `RM02`) phối nền mưa đêm procedural `-27 dBFS` nén sidechain `-3 dB` theo giọng — sẵn sàng ghép hình lên TikTok/YouTube Shorts cho khối `05-marketing`. |
| **`benchmark_matrix.json` & `SHOWCASE-GUIDE.md`** | 2 tệp | Bảng số liệu đo kiểm toàn bộ 10 lượt + kết quả A/B Whisper 3 codec + hướng dẫn nghe. |

> **Chốt bàn giao**: Khối TTS đã sẵn sàng 100% cho Founder nghe thẩm định thực tế và dùng ngay cho chiến dịch *Radio Đêm Khuya* Phase 1A (`05-marketing`), đồng thời khóa chặt hợp đồng kỹ thuật (`M4A 64 kbps @ 48 kHz`, `GET /stories/:id/audio-url`, `story_audio_private`, `POST /media/audio` qua Whisper STT → kiểm duyệt) cho Phase 1.5!
