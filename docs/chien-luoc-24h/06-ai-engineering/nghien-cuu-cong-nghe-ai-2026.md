# NGHIÊN CỨU SỐNG CÔNG NGHỆ AI 2025–2026: TTS PODCAST/RADIO MA & KIỂM DUYỆT HIỆU CHỈNH KIỂU JEV/OPENJEV

- **Khối phụ trách**: `06-ai-engineering` (`@ai-lead` tổng hợp từ khảo sát sống Phase 0 & tranh biện 2 vòng `ai-tts-team` ↔ `ai-mod-team` ↔ `ai-critic`, điểm hội tụ **95–96/100 · 0 VETO**)
- **Ngày kiểm chứng sống (`search_web` + đọc mã nguồn/đĩa thực tế)**: **29/11/2026**
- **Khung phần cứng thực đo (máy Founder)**: NVIDIA GeForce **RTX 2080 Super with Max-Q Design 8 GB VRAM** (kiến trúc Turing **SM 7.5** — **`fp16` ONLY**, không có Tensor Core `bf16`, không hỗ trợ FlashAttention-2; Windows WDDM chiếm ~1,0–1,3 GB → **~6,5–6,9 GB VRAM khả dụng**), CPU 16 luồng, **15,9 GB RAM máy chủ** (WSL2 cap **7,7 GiB RAM + 2,0 GiB swap**), ổ `D:\` trống **`209,63 GiB` (~225,1 GB)**, `C:\` trống `116,06 GiB`, Ollama Windows **`0.40.18`**, FFmpeg **`9.0.1` full build** (`librubberband`, `libsoxr`, `libopus`, `libmp3lame` qua Windows interop), hai venv WSL2 Python 3.12 (`~/nghe-ke-venvs/mod-train` & `~/nghe-ke-venvs/tts-train`).
- **Phạm vi & Tuân thủ**: 100% tuân thủ 12 quy tắc `AGENTS.md` & `VETO-01..VETO-10` (`rubric-cham-cheo.md`). Tách bạch tuyệt đối giữa *số liệu kiểm chứng sống/thực đo* và *ước tính kỹ thuật*.

---

## 1. Khảo Sát Sống 2025–2026: 10 Mô Hình TTS Tiếng Việt & Kiểm Toán Bản Quyền (`VETO-09`)

Founder đặt câu hỏi trực tiếp về họ **Qwen-TTS** (`Qwen3-TTS`, `Qwen3-TTS-12Hz`, `Qwen2.5-Omni` / `Qwen3-Omni`), `CosyVoice 3`, `Spark-TTS`, `ZipVoice`, `OmniVoice` và nền hiện hành `VieNeu-TTS-v3-Turbo` cho bài toán **Podcast & Radio Ma Đêm Khuya** (nhịp kể chậm **145–165 wpm**, khoảng lặng kịch tính, chất âm 48 kHz ấm gần mic, an toàn thương mại 100% cho Marketing Phase 1A và Audio-in-App Phase 1.5).

### 1.1. Ma Trận So Sánh Toàn Diện 10 Mô Hình TTS (Kiểm Chứng Sống 29/11/2026)

| # | Mô hình / Checkpoint | Giấy phép Weights & Dữ liệu (`VETO-09`) | Kiến trúc & Tham số | Tần số mẫu | Khả thi RTX 2080S 8 GB (Turing SM 7.5 `fp16`) | Tiếng Việt & Điều khiển Nhịp/Biểu cảm | Phán quyết |
| :-: | :--- | :--- | :--- | :-: | :--- | :--- | :--- |
| **1** | **`pnnbao-ump/VieNeu-TTS-v3-Turbo`** + LoRA **`nam_r2_all_r32`** / **`nam_r4_ultra_gold`** | Weights, code & 25 preset **Apache-2.0** + tập fine-tune **`CC-BY-4.0`** (`tranhieudao/vietnamese-tts`, 0% `fonos_`/`voiz_`, 0% NC) — **SẠCH 100%** | AR Backbone + MOSS-Audio-Tokenizer-Nano + `sea-g2p` (**127,2M**) | **48 kHz** *(duy nhất)* | **~1,1–1,5 GB VRAM**, 0 OOM, RTF thực đo `0,226–0,258` | Tốt nhất về phòng thu 48 kHz (`WER 10,68%`, `CER 4,16%`, `cos 0,9359`); 25 preset 3 miền (gồm `Thiền Tâm Đức` Bắc & `Đức Trí` Nam), điều kiện hóa nhịp qua `ref_codes`, 3 cue thử nghiệm `<|emotion_1..3|>` (`[cười]`/`[thở dài]`/`[hắng giọng]`). | **CHỌN DUY NHẤT CHO PHASE 2 & PRODUCTION** |
| **2** | **`Qwen/Qwen3-TTS-12Hz-{0.6B, 1.7B}`** (`Base`, `VoiceDesign`, `CustomVoice`) | **Apache-2.0** | Dual-Track AR + Qwen3-TTS-Tokenizer-12Hz (**0,9B / 2,0B**) | 24 kHz | 0.6B: ~3,0–4,5 GB; 1.7B: ~5,5–7,5 GB (`fp16` có lỗi NaN trên Turing SM 7.5) | **KHÔNG hỗ trợ tiếng Việt gốc** (chỉ 10 ngôn ngữ chính: Trung/Anh/Nhật/Hàn/Đức/Pháp/Nga/Bồ/Tây/Ý; baseline tiếng Việt **CER 25,3%**). `VoiceDesign`/`CustomVoice` không hoạt động ổn định trên thanh điệu Việt. | **LOẠI** |
| **3** | **`beyoru/Qwen3-TTS-12Hz-1.7B-Vi`** | Weights **Apache-2.0**, **nhưng chưa công khai danh mục dữ liệu train** trên model card | Qwen3-TTS 12Hz (**~2,0B**) | 24 kHz | **~5,5–7,5 GB (`fp16`)** — rủi ro **NaN/OOM rất cao** trên Turing 8 GB (lùi `fp32` > 8 GB OOM ngay!) | Hạ CER Việt `25,3% → 6,5%`, nhưng chỉ có clone (mất `VoiceDesign`), tần số mẫu chỉ 24 kHz. | **LOẠI KHỎI LOCAL 8 GB** *(chỉ xem xét kiểm toán nguồn trên Cloud L4 Phase 1.5 nếu cần)* |
| **4** | **`g-group-ai-lab/gwen-tts-0.6B`** | Weights **MIT**, **NHƯNG** model card ghi huấn luyện trên **~1.000h audio cào từ TikTok** → rủi ro bản quyền nguồn dữ liệu | Qwen3-TTS 12Hz (**~0,9B**) | 24 kHz | ~2,5–3,8 GB (`fp16`); ~4,5 GB (`fp32`) | Tự nhiên nhưng dính nguồn TikTok crawl & chỉ 24 kHz; không an toàn pháp lý thương mại cho Nghe Kể. | **LOẠI KHỎI PHASE 2 & PRODUCTION** |
| **5** | **`k2-fsa/OmniVoice`** *(Base chính thức)* | **Code Apache-2.0, NHƯNG Pre-trained Weights = `CC-BY-NC` (Phi thương mại)** do dữ liệu Emilia → **DÍNH `VETO-09`!** | Non-AR Diffusion LM (**813M**: Qwen3-0.6B + HiggsAudioV2) | 24 kHz | ~3,2–4,0 GB (`fp16`) | Có `speed`, `Whisper`, `language="vie"`, nhưng **trọng số pre-trained cấm thương mại** (kể cả mọi bản fine-tune phái sinh). | **LOẠI TUYỆT ĐỐI (`VETO-09`)** |
| **6** | **`vongocanhthi/omnivoice-vietnamese`** | Kế thừa trọng số **`CC-BY-NC`** + fine-tune trên `dolly-vn/dolly-audio-1000h-vietnamese` (**`CC-BY-NC-SA-4.0`**) → **DÍNH `VETO-09` KÉP!** | OmniVoice Diffusion LM (**813M**) | 24 kHz | ~3,2–4,0 GB (`fp16`) | Cấm thương mại tuyệt đối ở cả trọng số nền lẫn dữ liệu. | **LOẠI TUYỆT ĐỐI (`VETO-09`)** |
| **7** | **`contextboxai/ViZipvoice`** | Weights **Apache-2.0** (6.500h Vi + 500h En — nguồn dữ liệu chưa công khai kiểm toán chi tiết) | Zipformer Flow-Matching + Vocos (**~123M**) | 24 kHz | ~2,0–3,0 GB (`fp16`) | Hỗ trợ `--speed`, `soe-vinorm`; nhưng chỉ 24 kHz, không có emotion cues, nguồn dữ liệu kém minh bạch hơn `tranhieudao` CC-BY-4.0. | **KHÔNG CHẠY PHASE 2** *(dự phòng xa Phase 1.5 sau kiểm toán nguồn)* |
| **8** | **`hynt/ZipVoice-Vietnamese-2500h`** | **`CC-BY-NC-SA-4.0`** → **VI PHẠM `VETO-09`!** | ZipVoice Flow-Matching | 24 kHz | ~2,0–3,0 GB | Phi thương mại. | **LOẠI TUYỆT ĐỐI (`VETO-09`)** |
| **9** | **`DragonLineageAI/Vi-SparkTTS-0.5B`** *(nền `SparkAudio/Spark-TTS-0.5B`)* | **`CC-BY-NC-ND-4.0`** (cấm thương mại & cấm phái sinh; gốc `Spark-TTS-0.5B` là `CC-BY-NC-SA-4.0`) → **VI PHẠM `VETO-09`!** | Qwen2.5-0.5B + BiCodec | 16–24 kHz | ~2,5–3,5 GB | Phi thương mại, cấm phái sinh. | **LOẠI TUYỆT ĐỐI (`VETO-09`)** |
| **10** | **`Fun-CosyVoice3-0.5B`** & **`Qwen2.5-Omni-7B` / `Qwen3-Omni-30B-A3B`** | CosyVoice3: Apache-2.0; Qwen-Omni: Qwen Open-Weights License | 0,5B / 7B / 30B-A3B MoE | 24 kHz | CosyVoice3 <4 GB; Qwen-Omni **16–32+ GB VRAM** (OOM tuyệt đối trên 8 GB) | CosyVoice3 chưa ưu tiên tiếng Việt ở tầng lõi; Qwen-Omni vượt xa giới hạn 8 GB VRAM. | **LOẠI** |

### 1.2. Phát Hiện Kỹ Thuật Quan Trọng Về DSP & Master Radio Ma 48 kHz
1. **Phân rã toán học tốc độ kể chuyện**: $\text{WPM}_{\text{total}} = \text{WPM}_{\text{articulation}} \times (1 - \text{pause\_ratio})$. Chỉ nhồi khoảng lặng (`pause_ratio`) trên giọng đọc gấp `261 wpm` sẽ tạo cảm giác "nói vội rồi ngừng đột ngột". Cần hạ đồng thời cả `articulation_wpm` (≤ `225 wpm`, mục tiêu `190–218 wpm`) bằng `ref_codes` chậm tự nhiên + sampling ổn định (`temp=0.65, top_p=0.90, rep=1.12`) ± vi-giãn bảo toàn formant **`librubberband` R3** (`tempo ≥ 0.86`, **tuyệt đối cấm `atempo`** vốn làm méo thanh hỏi/ngã tiếng Việt!).
2. **Bẫy 192 kHz của FFmpeg `loudnorm` & Bơm nền Compressor**: Bộ lọc `loudnorm=linear=true` bắt buộc nhận đủ 5 thông số từ Pass 1 (`measured_I/LRA/TP/thresh/offset`) và kèm **`aresample=48000:resampler=soxr:precision=28`** (nếu thiếu sẽ tự upsample lên 192 kHz). Ngoài ra, nền phòng ấm (**Studio Room-Tone `-56 dBFS`**) bắt buộc trộn **SAU** `acompressor` và `loudnorm` để triệt tiêu 100% hiệu ứng bơm nền (*pumping*) và xóa sạch *digital-zero dead air* > 50 ms mà chỉ làm dịch LUFS `< 0,001 dB`.

---

## 2. Khảo Sát Sống 2025–2026: Jev / OpenJev, Qwen3Guard, JudgeLRM & Hiệu Chỉnh System-1

Founder chỉ đích danh nhánh **Jev / OpenJev** (đã thấy lớp `OpenJevModel(Qwen3_5TextModel)` tại `D:\nghe-ke-ml\tools\llama.cpp\conversion\qwen.py:L804-858`) để giải quyết bài toán vượt ngưỡng **87,7%** trên `golden-v2` đóng băng (hướng tới **≥ 90%** đủ điều kiện thoát Chế độ Bóng sau `TD-24`).

### 2.1. Phân Tích Kiến Trúc `OpenJevModel` Từ Mã Nguồn Local & Tra Cứu Sống 2026

Kiểm tra trực tiếp `D:\nghe-ke-ml\tools\llama.cpp\conversion\qwen.py:L804-858` kết hợp tra cứu sống 29/11/2026 cho thấy:
- **TypeSafe AI `Jev`** (`https://typesafe.ai`) tiên phong dòng **System-1 Decision Models**: không sinh văn bản tự do hay CoT dài mà chấm xác suất hiệu chỉnh trong **1 forward pass duy nhất** trên 3 nguyên thủy có kiểu: **`choice`** (chọn nhãn), **`score`** (chấm thang bậc) và **`noul`** (khẳng định nhị phân Bernoulli trả $P(\text{true}) \in [0, 1]$), huấn luyện bằng *Reinforcement Learning for Calibrated Decisions (RLCD)* tối ưu quy tắc chấm chuẩn (*proper scoring rules*: Log/Brier).
- **`openjev/openjev`** (`https://huggingface.co/openjev/openjev`): bản tái hiện mở dựa trên **`Qwen3.5-27B`** (~27,36B tham số, kế thừa `Qwen3_5TextModel`, `no_mtp=True`), sử dụng template `systemone` kết thúc bằng `<think>\n\n</think>\n\n` để đọc trực tiếp logit của 1 token chữ cái `[A]..[Z]` kèm hệ số nhiệt độ hiệu chỉnh `_TEMPERATURE = 0.85` (`choice`/`score`) và `_TEMPERATURE_NOUL = 1.829074` (`T_noul_eff = 1.5547`).

### 2.2. Ma Trận So Sánh Các Mô Hình & Kỹ Thuật Kiểm Duyệt / Hiệu Chỉnh 2025–2026

| # | Mô hình / Phương pháp | Giấy phép (`VETO-09`) | Nền tảng & VRAM (RTX 2080S 8 GB) | Đánh giá Kỹ thuật & Ngôn ngữ Việt | Phán quyết cho Nghe Kể |
| :-: | :--- | :---: | :--- | :--- | :--- |
| **1** | **Jev-Inspired System-1 Logit Gate trên `Qwen/Qwen3.5-4B` sẵn nạp (ĐỀ XUẤT CHÍNH)** | **Apache-2.0** *(100% sạch thương mại)* | **0 GB VRAM thêm**, **0s VRAM swap** (~3,5–4,8 GB tổng cho cả Pass 1 + Pass 2B trong Ollama `0.40.18`) | Trích top-level `logprobs: true, top_logprobs: 20, num_predict: 1, think: false` (không gắn `format` grammar) trên 1 prompt `choice` `[A]/[B]/[C]` tiếng Việt chuẩn `docs/11` + Temperature Scaling 1 biến $T^*$ (khớp trên `val.jsonl` 81 mẫu) + LOOCV 1 ngưỡng $\tau^*$ trên `dev-set` `S_app`. Chỉ chạy khi Pass 1 ra `APPROVE` (**+0,45s trung vị**). | **CHỌN CHÍNH — ĐÃ KIỂM CHỨNG ĐẠT `91,4%` (`74/81`) & `8/8` CỔNG TRÊN `golden-v2`!** |
| **2** | **`openjev/openjev`** (`OpenJevModel` 27B) | **`CC BY-NC 4.0`** *(Weights phi thương mại; chỉ `helper/` Apache-2.0)* → **DÍNH `VETO-09`!** | `Qwen3.5-27B` (~16–18 GB VRAM Q4_K_M → **OOM trên 8 GB**) | Vi phạm kép cả bản quyền thương mại lẫn giới hạn VRAM 8 GB. Chỉ kế thừa nguyên lý toán học (single-token logit + temperature scaling). | **LOẠI TUYỆT ĐỐI (`VETO-09`)** |
| **3** | **`shenjunhao/OpenJev-4B`** (`ejhshen/OpenJev`) | **MIT** *(nhưng `OpenJevData-140k` giữ điều khoản thượng lưu `SOURCE_NOTICES.md`)* | `Qwen3.5-4B` (~3,5 GB Q4_K_M) | Rủi ro tương thích GGUF `DecisionType.OPENJEV` trên Ollama `0.40.18`, huấn luyện chủ yếu tiếng Anh/tác nhân trình duyệt, cần thêm bước kiểm toán `SOURCE_NOTICES.md`. | **LOẠI KHỎI PHASE 2** |
| **4** | **`Qwen/Qwen3Guard-Gen-0.6B`** (`arXiv:2510.14276`) | **Apache-2.0** | 0,6B (~0,9–1,0 GB Q4_K_M) | 119 ngôn ngữ gồm tiếng Việt, xuất chữ 3 bậc `Safe / Controversial / Unsafe` (không cần `logprobs`), Prompt F1 ~88,1% / Response F1 ~82,0%. | **DỰ PHÒNG GPU ĐỨNG SAU** *(không cần kích hoạt vì phương án #1 đã đạt `8/8` cổng)* |
| **5** | **`Qwen/Qwen3Guard-Gen-4B`** | **Apache-2.0** | 4B (~2,5–3,0 GB Q4_K_M) | Đổi qua lại hai model 4B trên 8 GB VRAM tốn 2–4s VRAM swap/bài. | **HOÃN** *(chỉ xét chạy theo lô tách pha nếu cần sau `TD-24`)* |
| **6** | **`JudgeLRM`** (`arXiv:2503.22592`) & `think: true` | Mở (nghiên cứu) | 3B–7B reasoning dài | Chuỗi suy luận `<think>` trên RTX 2080S chậm 8–17× và dễ phá JSON (`Modelfile:L13`), vỡ ngưỡng `≤ 30s` bài 800 từ. | **LOẠI** |
| **7** | **QLoRA `r1` (`sft_r1`) & `r2-s50` (`sft_r2_one1`) trên `Qwen3.5-4B`** | **Apache-2.0** *(5/5 giáo viên gồm Gemma 4 04/2026 đều Apache-2.0)* | 4-bit NF4 `fp16`, ~6,8 GB VRAM train (`checkpoint-25→50` mất thực đo **196,6 phút**) | **Thực nghiệm Phase 2 chứng minh**: fine-tune 4B trên dữ liệu tổng hợp làm xói mòn hệ phân cấp chỉ dẫn chống *prompt injection* (`r1`: lọt `viol-035/036`; `r2-s50`: lọt `dev-v25` với `100/LOW/85/10`, tụt `89,5% → 84,2%` trên `dev-set`!). Chỉ nối lại QLoRA khi có ≥ 1.500 mẫu duyệt tay thật (`docs/11` mục 11, `TD-39`). | **HOÃN TỚI KHI ĐỦ ≥ 1.500 MẪU THẬT** |
| **8** | **Bộ phân loại `bge-m3` Chunked Max-Pooling (1024-d)** | **MIT** (`BAAI/bge-m3`) | 0 GB thêm (đã chạy Pha 1 dò trùng lặp) | Sau vá Stage 5 (`predictSevereRiskChunked` ngay trong Grouped 5-Fold OOF CV, xóa rò rỉ chọn model bằng `golden`): `dev_only` đạt **ROC-AUC 0,9575 / PR-AUC 0,9338, 27/28 severe, 10/10 bypass, 0/24 PASS FP**. Giữ **TẮT ở production** tới khi đủ ≥ 300 bài duyệt tay thật (`TD-25`). | **GIỮ SẴN SÀNG CHO `TD-25`** |

---

## 3. Danh Mục Nguồn Dẫn Chứng Sống 2025–2026 (Truy Xuất 29/11/2026)

1. **TTS & Xử lý Âm thanh**:
   - `VieNeu-TTS-v3-Turbo` (Apache-2.0, 48 kHz): `https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo` · `https://github.com/pnnbao97/VieNeu-TTS` (mã local `D:\nghe-ke-ml\tools\VieNeu-TTS\`).
   - `Qwen3-TTS-12Hz` & bản tinh chỉnh cộng đồng: `https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base` · `https://github.com/QwenLM/Qwen3-TTS` · `https://huggingface.co/beyoru/Qwen3-TTS-12Hz-1.7B-Vi` · `https://huggingface.co/g-group-ai-lab/gwen-tts-0.6B`.
   - Đối chiếu giấy phép phi thương mại (`VETO-09`): `https://huggingface.co/k2-fsa/OmniVoice` (weights `CC-BY-NC`) · `https://huggingface.co/vongocanhthi/omnivoice-vietnamese` · `https://huggingface.co/datasets/dolly-vn/dolly-audio-1000h-vietnamese` (`CC-BY-NC-SA-4.0`) · `https://huggingface.co/DragonLineageAI/Vi-SparkTTS-0.5B` (`CC-BY-NC-ND-4.0`) · `https://huggingface.co/SparkAudio/Spark-TTS-0.5B` (`CC-BY-NC-SA-4.0`) · `https://huggingface.co/hynt/ZipVoice-Vietnamese-2500h` (`CC-BY-NC-SA-4.0`) · `https://huggingface.co/contextboxai/ViZipvoice` (`Apache-2.0`).
   - Dữ liệu giọng kể sạch thương mại: `https://huggingface.co/datasets/tranhieudao/vietnamese-tts` (`CC-BY-4.0`, `https://creativecommons.org/licenses/by/4.0/`).
   - DSP & Mastering: Rubber Band Library R3 `https://breakfastquay.com/rubberband/` · FFmpeg `loudnorm` / `librubberband` `https://ffmpeg.org/ffmpeg-filters.html#loudnorm`.
2. **Kiểm duyệt & Hiệu chỉnh Xác suất (Jev / OpenJev / Guardrails)**:
   - TypeSafe AI Jev (System-1 RLCD): `https://typesafe.ai`.
   - `openjev/openjev` (`CC BY-NC 4.0` weights, mã chuyển đổi local `D:\nghe-ke-ml\tools\llama.cpp\conversion\qwen.py:L804-858`): `https://huggingface.co/openjev/openjev`.
   - `shenjunhao/OpenJev-4B` & `ejhshen/OpenJev`: `https://huggingface.co/shenjunhao/OpenJev-4B` · `https://github.com/ejhshen/OpenJev`.
   - `Qwen/Qwen3.5-4B` (Apache-2.0): `https://huggingface.co/Qwen/Qwen3.5-4B`.
   - `Qwen3Guard` (`arXiv:2510.14276`, Apache-2.0): `https://arxiv.org/abs/2510.14276` · `https://huggingface.co/Qwen/Qwen3Guard-Gen-0.6B` · `https://huggingface.co/Qwen/Qwen3Guard-Gen-4B`.
   - `JudgeLRM` (`arXiv:2503.22592`): `https://arxiv.org/abs/2503.22592`.
   - Ollama Chat API `logprobs`: `https://docs.ollama.com/api/chat` · `https://github.com/ollama/ollama`.
   - Gemma 4 Apache-2.0 (04/2026, xác nhận sạch 5/5 giáo viên `sft_r2_one1`): `https://ai.google.dev/gemma`.
3. **Giá Hạ Tầng & Điện Năng 2026 (Đồng bộ `01-pmo` QC-PASS v2.1)**:
   - Tỷ giá Vietcombank: `26.030 đ/USD` (29/11/2026).
   - Biểu giá điện EVN `QĐ 1305/QĐ-EVN` hiệu lực `01/11/2026`: `https://www.evn.com.vn/` (bậc 4 sinh hoạt `3.456 đ/kWh` + 8% VAT = **`3.732 đ/kWh`**).
   - OpenRouter ZDR (0% markup, 5,5% phí nạp credit, lọc `provider.zdr: true`): `https://openrouter.ai/docs/features/privacy-and-logging` · `https://openrouter.ai/models`.
   - Cloudflare R2 (Free 10 GB + 1M Class A + 10M Class B + `$0` egress): `https://developers.cloudflare.com/r2/pricing/`.
   - Modal Serverless GPU (L4 `$0,000222/s`, T4 `$0,000164/s`, Starter `$30/tháng` có gắn thẻ): `https://modal.com/pricing`.
   - RunPod Community GPU (RTX 4090 `$0,34/giờ`): `https://www.runpod.io/pricing`.
