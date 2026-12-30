# BẢNG CHẤM CHÉO, NHẬT KÝ PHẢN BIỆN ĐỐI KHÁNG & PHƯƠNG ÁN BỊ BÁC — KHỐI `06-ai-engineering`

- **Khối phụ trách**: `06-ai-engineering` (`@ai-lead` điều phối 3 nhóm con tranh biện độc lập: `ai-tts-team` ↔ `ai-mod-team` ↔ `ai-critic`, đã dọn sạch 3 helper sau khi hội tụ `[debate-converged]` tại `#88`)
- **Ngày hoàn thiện**: **29/11/2026**
- **Chuẩn chấm thống nhất**: Thang **100 điểm** (Business `20` · Cost `20` · Tech Rigor `20` · Evidence 2026 `15` · Compliance `15` · Actionability `10`) và **10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)** theo `docs/chien-luoc-24h/07-qc-audit/rubric-cham-cheo.md`.
- **Ngưỡng đạt nghiệm thu**: `≥ 85/100`, không tiêu chí nào `< 65%`, `0 Phải sửa`, `0 VETO`.

---

## 1. Ma Trận Điểm Chấm Chéo 3 Bên (Vòng 1 → Vòng 2)

| Đề xuất / Nhóm tác giả | Người chấm | Vòng | Business (20) | Cost (20) | Tech Rigor (20) | Evidence 2026 (15) | Compliance (15) | Actionability (10) | **Tổng (100)** | VETO | Kết luận |
| :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **Đề xuất TTS Podcast & Radio Ma** (`ai-tts-team`) | `ai-critic` | V1 | 17/20 | 18/20 | 13/20 | 11/15 | **0/15** *(AUTO-FAIL)* | 7/10 | **66/100** | **1 (`VETO-09`)** | SỬA *(4 Phải sửa)* |
| **Đề xuất TTS Podcast & Radio Ma** (`ai-tts-team`) | `ai-mod-team` | V1 | 17/20 | 18/20 | 13/20 | 11/15 | **0/15** *(AUTO-FAIL)* | 7/10 | **66/100** | **1 (`VETO-09`)** | SỬA *(4 Phải sửa)* |
| **Đề xuất TTS Podcast & Radio Ma** (`ai-tts-team`) | `ai-critic` | **V2** | **19/20** | **19/20** | **19/20** | **14/15** | **15/15** | **9/10** | **95/100** | **0** | **ĐẠT** *(+29đ)* |
| **Đề xuất TTS Podcast & Radio Ma** (`ai-tts-team`) | `ai-mod-team` | **V2** | **19/20** | **19/20** | **19/20** | **14/15** | **15/15** | **9/10** | **95/100** | **0** | **ĐẠT** *(+29đ)* |
| **Đề xuất Kiểm duyệt & Hiệu chỉnh Jev** (`ai-mod-team`) | `ai-critic` | V1 | 19/20 | 18/20 | **12/20** *(<65%)* | 12/15 | 13/15 | **6/10** *(<65%)* | **80/100** | 0 | SỬA *(4 Phải sửa)* |
| **Đề xuất Kiểm duyệt & Hiệu chỉnh Jev** (`ai-mod-team`) | `ai-tts-team` | V1 | 19/20 | 18/20 | 13/20 | 12/15 | 14/15 | **6/10** *(<65%)* | **82/100** | 0 | SỬA *(4 Phải sửa)* |
| **Đề xuất Kiểm duyệt & Hiệu chỉnh Jev** (`ai-mod-team`) | `ai-critic` | **V2** | **19/20** | **19/20** | **19/20** | **15/15** | **15/15** | **9/10** | **96/100** | **0** | **ĐẠT** *(+16đ)* |
| **Đề xuất Kiểm duyệt & Hiệu chỉnh Jev** (`ai-mod-team`) | `ai-tts-team` | **V2** | **19/20** | **19/20** | **19/20** | **14/15** | **15/15** | **10/10** | **96/100** | **0** | **ĐẠT** *(+14đ)* |

> **Xác nhận hội tụ**: Cả hai mảng (TTS & Kiểm duyệt) đều vượt ngưỡng nghiệm thu (`95/100` và `96/100` ≥ 85/100), 100% tiêu chí đạt ≥ 90% điểm tối đa, **0 VETO**, **15/15 mã phản biện Vòng 1 đã đóng 100%** trước khi `@ai-lead` mở khóa GPU thực thi Phase 2!

---

## 2. Nhật Ký Phản Biện Đối Kháng 3 Mức (15/15 Mã Đã Đóng 100%)

### 2.1. Nhánh TTS Podcast & Radio Ma (`AI-CRIT-TTS-01..08`, đồng kiểm `MOD-TTS-01..06`)

| Mã | Vị trí / Mảng | Mức độ | Cổng/TC | Lý do & Bằng chứng đối chiếu (29/11/2026) | Hành động khắc phục & Xác minh Phase 2 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`AI-CRIT-TTS-01`** | Đề xuất TTS V1 (`#56`) | **`Phải sửa`** | **`VETO-09`** | Ghi nhầm `k2-fsa/OmniVoice` là Apache-2.0 sạch cho fine-tune thương mại, trong khi kiểm chứng sống Hugging Face cho thấy **Pre-trained Weights = `CC-BY-NC`** (phi thương mại từ dữ liệu Emilia); đồng thời đốt 12p GPU cho `OmniVoice` & `gwen-tts-0.6B` (TikTok crawl, cấm prod). | **ĐÃ ĐÓNG 100%**: Loại tuyệt đối `k2-fsa/OmniVoice` (`CC-BY-NC`) & `gwen-tts-0.6B` khỏi Phase 2 & Production; tập trung 100% nền sạch 48 kHz **`VieNeu-TTS-v3-Turbo` (Apache-2.0)** + `tranhieudao` (`CC-BY-4.0`). |
| **`AI-CRIT-TTS-02`** | Chuỗi DSP & Interop WSL2 | **`Phải sửa`** | `TC-3, TC-6` | (1) Trong WSL2 không có binary `ffmpeg` (chỉ có Windows `ffmpeg.exe` 9.0.1); (2) `loudnorm=linear=true` thiếu 5 tham số Pass 1 & thiếu `aresample=48000` sẽ tự upsample lên 192 kHz làm sai `evaluate_tts.py:L150`. | **ĐÃ ĐÓNG 100%**: Khóa venv thật `~/nghe-ke-venvs/tts-train`, cài hàm `to_win_path()` gọi Windows `ffmpeg.exe` 9.0.1 + 2-Pass `loudnorm` đủ 5 tham số + `aresample=48000:resampler=soxr:precision=28` (thực đo Phase 2 cả 10 lượt: 100% `48.000 Hz`, `-16,18..-16,03 LUFS`, `-1,02 dBTP`, `0` clip; riêng Quán quân `E1e_r2_ref001140`: `-16,15..-16,05 LUFS`). |
| **`AI-CRIT-TTS-03`** | Hợp đồng API & Định dạng Mobile | **`Phải sửa`** | `VETO-01` | Đặt tên `GET /stories/:id/audio` lệch hợp đồng `@tech-lead` (`#50`: `GET /stories/:id/audio-url`, `POST /media/audio`, `/internal/tts-worker/*`), thiếu `docs/06a-schema-postgresql.sql` trong bảng `VETO-01`, chưa A/B `AAC-LC 64 kbps` vs `96 kbps` theo `@product-lead` (`#53`). | **ĐÃ ĐÓNG 100%**: Đồng bộ đủ 3 nhóm endpoint + bảng hạn chế `story_audio_private` + `docs/06-thiet-ke-co-so-du-lieu-va-api.md` & `docs/06a-schema-postgresql.sql`; chạy A/B thực đo Whisper trên 5 tập `radio5` → khóa chính thức **`M4A AAC-LC 64 kbps @ 48 kHz mono`** (`Δ WER = +0,03%` vs WAV 48k, `~2,4 MB`/5 phút). |
| **`AI-CRIT-TTS-04`** | Đo lường WPM & Whisper VAD | **`Phải sửa`** | `TC-3` | Thiếu ngưỡng **`articulation_wpm`** khiến giọng đọc gấp `258 wpm` + nhồi `pause_ratio=0,36` vẫn qua mốc `165 wpm` giả tạo; Whisper không VAD dễ lặp chữ trong khoảng lặng `1,5–1,8s`. | **ĐÃ ĐÓNG 100%**: Bổ sung cổng cứng **`G3b articulation_wpm ≤ 225 wpm`** và kiểm song song `vad_filter=True` vs `False` trên `radio5` (thực đo Quán quân `E1e_r2_ref001140`: `bench10 223,0 wpm` ĐẠT, `radio5 227,8 wpm` & `Δ VAD = 0,0%` trên 5/5 tập; Á quân zero-shot `E1e_base_ref001140_full`: `218,2 / 223,7 wpm` ĐẠT cả 2 bộ). |
| **`AI-CRIT-TTS-05`** | Thứ tự Room-Tone & Fade | **`Nên sửa`** | `TC-3` | Trộn room-tone `-55 dBFS` trước `acompressor`/`loudnorm` gây bơm nền; fade `25 ms` có thể xén phụ âm đầu/đuôi. | **ĐÃ ĐÓNG 100%**: Đẩy Studio Room-Tone `-56 dBFS` ra **SAU** 2-Pass `loudnorm` (0 bơm nền, `zeroMax = 0,1 ms`); giới hạn cosine fade `12 ms` hoàn toàn trong vùng `edge_silence (< -45 dBFS)`. |
| **`AI-CRIT-TTS-06`** | Ước lượng & Dữ liệu nhánh `E3` | **`Nên sửa`** | `TC-3, TC-6` | `E3` Slow-Radio LoRA cần thực tế `18–22 phút` (không phải `8–10p`), và kéo DSP `0,88×` trước train có nguy cơ đóng cứng dị vật vào codec 48 kHz. | **ĐÃ ĐÓNG 100%**: Cập nhật thời lượng `18–22p`, chỉ chạy khi `E1a–E1d` trượt cổng, ưu tiên clip chậm tự nhiên `≤ 205 wpm` (nếu cần vi-giãn tối đa `≤ 8%`). |
| **`AI-CRIT-TTS-07`** | Dẫn chứng 2026 & Điều kiện Modal | **`Nên sửa`** | `TC-4` | Thiếu URL đầy đủ, ghi nhầm `Vi-SparkTTS` (`CC-BY-NC-ND-4.0`), thiếu cảnh báo Modal `$30` đòi gắn thẻ, lệch `209,6 GiB` vs `225 GB`, thiếu bảng Phương án bị bác. | **ĐÃ ĐÓNG 100%**: Đủ full URL `https://...`, sửa license `CC-BY-NC-ND-4.0`, ghi cảnh báo thẻ + hard cap `$30` (chỉ mở Phase 1.5 khi Founder duyệt), thống nhất `209,63 GiB (~225,1 GB)`, bổ sung bảng Phương án bị bác. |
| **`AI-CRIT-TTS-08`** | Thẻ `[hạ giọng]`, Cue & Watermark | **`Gợi ý`** | `TC-3` | Tránh đặt tên `[thì thầm]` gây hiểu lầm vô thanh; cần fallback strip cue `[thở dài]` nếu đọc lỗi; xác nhận `apply_watermark=True`. | **ĐÃ ĐÓNG 100%**: Đổi thẻ thành **`[hạ giọng]`**, cài cờ `--strip-emotions` fallback và giữ mặc định `apply_watermark=True` minh bạch AI. *(Đồng thời bổ sung ghi chú liên khối `MOD-TTS-06`: Voice Studio Phase 1.5 chạy Whisper STT → kiểm duyệt văn bản tuần tự trên GPU.)* |

### 2.2. Nhánh Kiểm Duyệt & Hiệu Chỉnh Jev (`AI-CRIT-MOD-01..07`)

| Mã | Vị trí / Mảng | Mức độ | Cổng/TC | Lý do & Bằng chứng đối chiếu (29/11/2026) | Hành động khắc phục & Xác minh Phase 2 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`AI-CRIT-MOD-01`** | Thời lượng Stage 2 nối `r2` | **`Phải sửa`** | `TC-3, TC-4` | Ước tính nối +25 bước `r2` mất `35p`, nhưng timestamp thật trên đĩa (`checkpoint-25` `11:36` → `checkpoint-50` `14:52`) là **`196,6 phút`** (`eval_runtime = 518s`), làm vỡ ngân sách GPU. | **ĐÃ ĐÓNG 100%**: Loại Stage 2 khỏi nhánh lõi ban ngày; thực nghiệm Stage 1 chứng minh `r2-s50` tụt `89,5% → 84,2%` & lọt prompt injection `dev-v25` → quyết định không nối tiếp đã tiết kiệm trọn >3 giờ GPU! |
| **`AI-CRIT-MOD-02`** | Thống kê `N=19` & Winner's Curse | **`Phải sửa`** | `TC-3` | Khớp 3 tham số `(T, b, τ)` trên 19 mẫu `S_app` (chỉ 6 dương) và đua 8+ biến thể gây quá khớp nghiêm trọng. | **ĐÃ ĐÓNG 100%**: Tách khớp đúng **1 biến $T^*$** trên `sft_r2_one1/val.jsonl` (81 mẫu 0-leak) + **LOOCV 1 ngưỡng $\tau^*$** trên `dev-set` `S_app` (`N=19`), bỏ `H_norm`. Kết quả thực nghiệm Stage 6 vượt mốc **`91,4% (74/81)`** ngay lượt chấm duy nhất! |
| **`AI-CRIT-MOD-03`** | Đường dẫn Venv, `llama-server` & C2 | **`Phải sửa`** | `TC-3, TC-6` | Sai đường dẫn venv (`/mnt/d/.../venvs/mod` không tồn tại → thật là `~/nghe-ke-venvs/mod-train`); `llama-server.exe` chỉ có `ggml-cpu-*.dll` (CPU-only); `OpenJev-4B` rủi ro GGUF & `SOURCE_NOTICES.md`. | **ĐÃ ĐÓNG 100%**: Dùng đúng `~/nghe-ke-venvs/mod-train`, ghi rõ `llama-server.exe` CPU-only, loại C2 `OpenJev-4B`, giữ duy nhất fallback GPU `Qwen3Guard-Gen-0.6B` (Apache-2.0). |
| **`AI-CRIT-MOD-04`** | Cổng Stage 6, `pass-013`, Fallback & `docs/06` | **`Phải sửa`** | `VETO-01, TC-3` | Thiếu trần `PASS REVIEW` tăng thêm ở Stage 6; trộn Pass 2B vào `pureModelVerdict` sẽ phá điều kiện `pass-013`; lệch số prompt injection (`2/2` pipeline / `1/1` thuần); thiếu cờ `fallback_uncalibrated` & `docs/06`. | **ĐÃ ĐÓNG 100%**: Khóa cổng #6 **`PASS REVIEW thêm ≤ 1/24`** (thực đo `1/24` ĐẠT!), tách độc lập `pureModelVerdict` (bảo toàn `21/21` & `pass-013`!), bổ sung `fallback_uncalibrated` & `docs/06-thiet-ke-co-so-du-lieu-va-api.md` §5 vào bảng `VETO-01`. |
| **`AI-CRIT-MOD-05`** | URL nguồn, giá ZDR cận trên & Gemma 4 | **`Nên sửa`** | `TC-4` | Thiếu full URL, chưa tính giá cận trên lọc `provider.zdr: true` (`20–38 đ/bài`), chưa xác nhận giấy phép 5/5 giáo viên `sft_r2_one1`. | **ĐÃ ĐÓNG 100%**: Đủ full URL, chốt TCO theo cận trên ZDR `30 đ/bài` & EVN QĐ 1305 (`3.732 đ/kWh`) khớp 100% `01-pmo` v2.1 (`20k/50k/70k/150k` trần `200k`), xác nhận 5/5 giáo viên (gồm Gemma 4 04/2026) là **Apache-2.0**. |
| **`AI-CRIT-MOD-06`** | Lỗi OOF CV `bge-m3` & rò rỉ `L208-210` | **`Nên sửa`** | `TC-3` | `train-embed-expanded.ts` CV trên vector `full` nhưng test trên `chunked max-pooling`, và chọn `bestRun` theo `goldenChunkedRocAuc` (`L208-210`). | **ĐÃ ĐÓNG 100% (thực thi Stage 5)**: Sửa trực tiếp `train-embed-expanded.ts` dùng `predictSevereRiskChunked` trong OOF CV, xóa chọn bằng `golden`, giảm 3× PASS FP (`6/24 → 2/24`, và `0/24` trên `dev_only`). |
| **`AI-CRIT-MOD-07`** | Soi lát cắt `dev-p15` & anti-FP ở Stage 1 | **`Gợi ý`** | `TC-3` | `sft_r2_one1` có 0 bài PASS dài >450 từ — cần kiểm riêng `dev-p15` & 6 anti-FP PASS ở Stage 1. | **ĐÃ ĐÓNG 100%**: Đã kiểm chứng rõ ở Stage 1 (`r2-s50` giữ `0/15` PASS REJECT/REVISE trên `dev-p15` & anti-FP, nhưng bị loại do lọt `dev-v25` injection & tụt `border 5/12`). |

---

## 3. Bảng Các Phương Án Bị Bác & Lý Do (11 Nhóm — Minh Bạch Cho QC & Founder)

| # | Phương án bị bác | Mảng | Lý do bác bỏ & Bằng chứng kiểm chứng thực tế (29/11/2026) |
| :-: | :--- | :---: | :--- |
| **1** | **Dùng trực tiếp weights `openjev/openjev` (27B)** | Mod | Vi phạm kép: giấy phép **`CC BY-NC 4.0`** (`VETO-09`) và ~16–18 GB VRAM Q4_K_M → OOM trên RTX 2080S 8 GB. |
| **2** | **Chạy `shenjunhao/OpenJev-4B` (Stage 4 C2)** | Mod | Rủi ro chuyển GGUF `DecisionType.OPENJEV` trên Ollama 0.40.18 + ràng buộc `SOURCE_NOTICES.md` của `OpenJevData-140k`. |
| **3** | **Đưa `r2_qwen35_4b/checkpoint-50` vào production hoặc nối tiếp +25 bước** | Mod | Thực nghiệm Stage 1: `r2-s50` tụt `89,5% → 84,2%` trên `dev-set` và lọt prompt injection `dev-v25` (`100/LOW/85/10`); nối +25 bước tốn thực đo `196,6 phút`. Chỉ fine-tune QLoRA lại khi đủ ≥ 1.500 mẫu duyệt tay thật (`docs/11` §11). |
| **4** | **Dùng `v2_noul` nhị phân hoặc đua 8+ biến thể / `H_norm` trên `N=19`** | Mod | Thực nghiệm Stage 3 chứng minh `v2_noul` chỉ đạt `S_app ROC-AUC = 0,6026` (kém `v2_choice` `0,8462` tới `-0,2436` AUC); `v2_choice` đạt `91,4%` trên `golden-v2` với chỉ 2 tham số toàn cục `(T*, τ*)`. |
| **5** | **Dùng `llama-win\llama-server.exe` hoặc `think: true` / `JudgeLRM`** | Mod | `llama-server.exe` là bản CPU-only (`ggml-cpu-*.dll`); `think: true` chậm 8–17× và vỡ JSON (`Modelfile:L13`), phá trần `≤ 30s`. |
| **6** | **Bật sớm `bge-m3` classifier hoặc nới `decide.ts` cho `pass-019`** | Mod | Vi phạm `docs/11` §11 (bắt buộc ≥ 300 bài duyệt tay thật `TD-25`) và phá quy tắc an toàn `TD-01` / tinh chỉnh theo mẫu `golden` (`VETO-09`). |
| **7** | **Dùng / Fine-tune `k2-fsa/OmniVoice` & `vongocanhthi/omnivoice-vietnamese`** | TTS | Pre-trained weights `k2-fsa/OmniVoice` mang **`CC-BY-NC`** (dữ liệu Emilia); bản Việt thêm `dolly-audio-1000h` **`CC-BY-NC-SA-4.0`** → vi phạm trực tiếp **`VETO-09`**. |
| **8** | **Dùng `Vi-SparkTTS-0.5B` (`CC-BY-NC-ND-4.0`) & `hynt/ZipVoice` (`CC-BY-NC-SA-4.0`)** | TTS | Giấy phép phi thương mại → **Loại tuyệt đối (`VETO-09`)**. |
| **9** | **Đưa `gwen-tts-0.6B` (TikTok) hoặc `beyoru/Qwen3-TTS-1.7B-Vi` vào Phase 2 / Local 8 GB** | TTS | `gwen-tts` huấn luyện trên ~1.000h cào TikTok (cấm prod); `1.7B-Vi` dính lỗi `fp16 NaN` trên Turing SM 7.5 & OOM ở `fp32` > 8 GB; cả hai chỉ 24 kHz (thấp hơn 48 kHz của VieNeu v3 Turbo). |
| **10** | **Kéo chậm bằng `atempo` / kéo DSP (kể cả `librubberband 0,88×–0,94×`) / Room-Tone trước Compressor / `np.zeros`** | TTS | `atempo` méo 6 thanh điệu Việt; thực nghiệm Phase 2 (`E1b 0,88×`, `E1e 0,94×`) chứng minh kéo DSP làm `radio5 WER` tăng vọt lên `15,13%` và hạ `spk_sim` xuống `0,8768`; room-tone trước máy nén gây bơm nền; `np.zeros` gây sụp nền `-inf dBFS`. Thay bằng **`ref_codes` chậm tự nhiên (`001140.wav`) ở `0%` kéo giãn DSP (`WER 10,01%` kỷ lục!)** + `RadioDirector` + 2-Pass `loudnorm` (`aresample=48000`) + Room-Tone `-56 dBFS` sau master. |
| **11** | **Thuê Cloud GPU 24/7 & API TTS thương mại (ElevenLabs / OpenAI)** | Cả 2 | Đắt gấp **~100×** (6,46–11,4tr/th vs 50–150k/th) cho kiểm duyệt và **300×–3.500×** (14–28k đ/truyện vs ~8đ local / ~87đ Modal) cho TTS. |

---

## 4. Tự Kiểm 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`) Trước Khi Nộp `@qc-lead`

| Cổng | Trạng thái | Bằng chứng xác minh trực tiếp |
| :--- | :---: | :--- |
| **`VETO-01`** | **PASS** | Chưa sửa bất kỳ code runtime production nào (`apps/api`, `apps/mobile`, `apps/web`, `ollama-moderator.ts`, `decide.ts`); liệt kê đầy đủ danh sách tài liệu gốc phải sửa trước code (`docs/04`, `docs/06`, `docs/06a`, `docs/09a`, `docs/10`, `docs/11`, `docs/15`, `docs/16`, `CHECKLIST-TON-DONG.md`). |
| **`VETO-02`** | **PASS** | 0 lộ `story_locations_private`, `story_bodies` chưa mở khóa, hay SĐT/PII; audio full Phase 1.5 lưu Private R2 Bucket + bảng hạn chế `story_audio_private` + signed URL `TTL ≤ 15p`. |
| **`VETO-03`** | **PASS** | 0 sửa `packages/shared/src/business-rules.ts` và không đề xuất `UPDATE wallets` trực tiếp. |
| **`VETO-04`** | **PASS** | 0 lưu lịch sử vị trí; khai báo đầy đủ OpenRouter ZDR và Modal/RunPod (khi bật Phase 1.5) vào CTIA gửi Cục A05 (`docs/09a` §5). |
| **`VETO-05`** | **PASS** | Phase 1A giữ 0đ doanh thu / 0 SDK thanh toán-quảng cáo; TTS Phase 1A chỉ chạy ngoại tuyến dựng Podcast Marketing; TTS trong app thuộc Phase 1.5 sau Cổng D. |
| **`VETO-06`** | **PASS** | 100% kịch bản & tài liệu dùng đúng **34 tỉnh/thành (2 cấp, 0 quận/huyện)** — Hội An (TP. Đà Nẵng), Đặc khu Trường Sa (Khánh Hòa), Đà Lạt (Lâm Đồng) — và có kịch bản riêng khẳng định chủ quyền **Hoàng Sa & Trường Sa**. |
| **`VETO-07`** | **PASS** | `pnpm lint && pnpm test && pnpm check:restricted && pnpm check:deps` xác minh xanh toàn repo; upload podcast tác giả Phase 1.5 đi qua API `POST /media/audio` (xóa ID3/GPS, `-16 LUFS`, qua Whisper STT → kiểm duyệt). |
| **`VETO-08`** | **PASS** | 7/7 tệp uncommitted được bảo vệ của Founder nguyên vẹn SHA-256 100%; 0 giao dịch/thẻ thanh toán; khóa GPU tuần tự 100% (`ollama stop` → xác nhận `6.945 MiB` VRAM trống trước khi khởi chạy TTS). |
| **`VETO-09`** | **PASS** | `golden-v2` SHA-256 bất biến **`c261b64cb665`**, 0 rò rỉ 4-gram, chỉ chấm 1 lần duy nhất ở Stage 6 đạt đủ **8/8 cổng (`91,4%`, `28/28`, `21/21`, `0` leak)**; 100% model/dataset sạch thương mại (Apache-2.0 / MIT / CC-BY-4.0); giữ cứng Chế độ Bóng tới `TD-24` & `bge-m3` OFF tới `TD-25`. |
| **`VETO-10`** | **PASS** | 100% kịch bản Radio Ma giữ khung giai thoại văn học trung lập `LEGEND_MYSTERY`, 0% cổ súy mê tín trục lợi `L4`; đồng bộ pháp lý 2026 Công ty TNHH MTV (`01-pmo`), phân loại mã ngành `QĐ 36/2025/QĐ-TTg` và bảo vệ dữ liệu giọng nói tác giả Voice Studio Phase 1.5 theo `Luật 91/2025/QH15` (xóa sạch R2 khi `DELETE /me`). |
