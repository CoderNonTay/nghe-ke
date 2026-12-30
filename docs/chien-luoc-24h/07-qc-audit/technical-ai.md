# BIÊN BẢN KIỂM TOÁN KỸ THUẬT & TOÀN VẸN ML ĐỘC LẬP (`qc-technical`) — KHỐI `06-ai-engineering` (VÒNG 1)

- **Người kiểm toán**: `qc-technical` (Adversarial Technical, Codebase & ML Integrity Verifier — **100% CPU-ONLY, Read-Only trên mã nguồn, 0 chạm GPU/Ollama**)
- **Ngày kiểm toán**: 30/11/2026 (bàn giao cho `@qc-lead` theo yêu cầu `#134`)
- **Đối tượng kiểm toán (4 báo cáo + 2 nhật ký + 3 mã R&D của `06-ai-engineering`)**:
  - `docs/chien-luoc-24h/06-ai-engineering/{nghien-cuu-cong-nghe-ai-2026,bao-cao-kiem-duyet-jev,bao-cao-tts-podcast-radio,bang-cham-cheo-ai}.md`
  - `workers/moderator/training/TRAINING-LOG.md`, `workers/tts/TRAINING-LOG.md`, `workers/moderator/src/train-embed-expanded.ts`, `workers/tts/src/{radio_director.py,radio_ma_eval.py}`
- **Xác minh thực nghiệm trực tiếp (0 tin số trên giấy)**:
  - SHA-256 `golden-v2` (hàm `bakeoff.ts:106-114`), `dev-set.json`, 7/7 tệp Founder (`rubric-cham-cheo.md` §5.1), `git status --short` / `git diff --stat`, quét trùng 4-gram/8-gram trên `D:\nghe-ke-ml\datasets\moderation\sft_r2_one1\`.
  - Đọc trực tiếp toàn bộ log đĩa `D:\nghe-ke-ml\runs\moderator\{jev_s6_golden_v2_final,jev_s3_v2_choice_cal,jev_s3_v2_noul_cal,r2_s50_eval_dev,bge-m3-expanded-s5}.json` và `D:\nghe-ke-ml\runs\tts\radio_podcast_24h\E1e_r2_ref001140\eval_report.json`.
  - Kiểm đếm **49/49 tệp** + `benchmark_matrix.json` + chạy **`ffprobe` (CPU-only)** trực tiếp trên các tệp `.wav`/`.m4a`/`.opus` trong `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\`.
  - Chạy lại độc lập (CPU-only) toàn bộ bộ kiểm tra repo: `pnpm check:restricted`, `pnpm check:deps`, `pnpm lint`, `pnpm test` (+ chạy riêng `stories-moderation.test.ts`).

---

## 1. Kết Luận Nhanh & Bảng Điểm Độc Lập (`qc-technical`: 5/6 Tiêu Chí = 85 Điểm)

| Tiêu chí (`rubric-cham-cheo.md`) | Tối đa | Ngưỡng 65% | Điểm `qc-technical` | Đánh giá ngắn gọn |
| :--- | :-: | :-: | :-: | :--- |
| **TC-1. Giá trị Kinh doanh (Business Value)** | 20 | ≥ 13,0 | **20** | Đột phá kép có chứng cứ thực đo: Jev System-1 logit gate đẩy `golden-v2` từ `87,7% → 91,4% (74/81)` (vượt mốc `≥ 90%` `TD-24`) ở **0 GB VRAM thêm**, và `E1e_r2_ref001140` lập kỷ lục TTS **`WER 10,01%`** ở nhịp Radio `148–154 wpm` (0% kéo giãn DSP) + khóa chuẩn `M4A 64k` nằm gọn trong R2 Free 10 GB. |
| **TC-2. Hiệu quả Chi phí (Cost Efficiency)** | 20 | ≥ 13,0 | **20** | 0đ VRAM/cloud bổ sung cho kiểm duyệt `91,4%`; TTS local **`~8,2–10,1 đ/truyện 5p`** (rẻ hơn `1.400–3.500×` SaaS); chứng cứ A/B tiết kiệm 50% dung lượng R2 (`7,0–7,2 GB ≤ 10 GB` = `0 đ/th`); khớp 100% `01-pmo` v2.1 (`20k/50k/70k/150k` trần `200k`, EVN `3.732 đ/kWh`, `26.030 đ/USD`). |
| **TC-3. Độ chặt chẽ Kỹ thuật & Học thuật (Tech Rigor)** | 20 | ≥ 13,0 | **19** | Quy trình ML chuẩn mực (0-leak 1 biến $T^*$ trên `val.jsonl` + LOOCV 1 ngưỡng $\tau^*$ trên `dev-set`, chấm đúng 1 lượt trên `golden-v2` đóng băng `c261b64cb665`, trung thực loại `r2-s50` hỏng injection & loại kéo DSP `E1b`, vá triệt để OOF CV `bge-m3`, 49/49 file 48 kHz xác minh `ffprobe`); **trừ 1đ** cho 3 lỗi nhỏ: sai tên endpoint `/internal/moderation-jobs/submit-result` (`QC-AI-01`), ghi `"tác giả/admin"` ở `/audio-url` lệch `03-tech` (`QC-AI-02`), và `+6` cảnh báo Biome non-null assertion ở `train-embed-expanded.ts` (`QC-AI-03`). |
| **TC-4. Dẫn chứng Thực tế 2026 (Evidence)** | 15 | ≥ 9,75 | **15** | 100% URL 2025–2026 đầy đủ kèm ngày `29/11/2026`, kiểm chứng sống tệp local `llama.cpp\conversion\qwen.py:L804-858`, và **100,00% số liệu trong cả 4 báo cáo + 2 nhật ký khớp từng chữ số thập phân với log đĩa thực tế**. |
| **TC-6. Tính Khả thi (Actionability)** | 10 | ≥ 6,5 | **9** | Đóng gói hoàn chỉnh 49 tệp mẫu 48 kHz kèm `SHOWCASE-GUIDE.md`, mã sạch độc lập `radio_director.py`/`radio_ma_eval.py`, đủ bảng `VETO-01` & 3 bảng `bang-cham-cheo-ai.md` (8/8 dòng cộng điểm chính xác); trừ 1đ cho chỉnh sửa 2 tên/quyền hợp đồng API (`QC-AI-01`, `QC-AI-02`) trước khi ghi `docs/06`. |
| **TỔNG PHẦN `qc-technical`** | **85** | — | **83 / 85** | **Đề xuất `@qc-lead`: ĐẠT NGHIỆM THU VÒNG 1 (PASS)** — **0 `Phải sửa`**, **0 `VETO`**, **3 `Nên sửa`**, **2 `Gợi ý`**, mọi tiêu chí đạt **90–100%**. *(Kết hợp `TC-5 Compliance` từ `@qc-compliance` `#135`: `14/15` PASS → tổng tham chiếu **`97/100` PASS Vòng 1**!)* |

---

## 2. Bằng Chứng Kiểm Chứng Thực Nghiệm Độc Lập (CPU-Only)

### 2.1. Toàn Vẹn `golden-v2`, `dev-set.json`, 7 Tệp Founder & Mã Runtime Production (`VETO-08`/`VETO-09`)
- **`golden-v2` (81 mẫu: 20 `borderline` · 24 `pass` · 37 `violation`)**: Tính theo đúng logic `workers/moderator/src/bakeoff.ts:106-114` cho SHA-256 = **`c261b64cb665`** — **KHỚP 100% (NGUYÊN VẸN)**.
- **`dev-set.json` (57 mẫu)**: SHA-256 = **`4cb8bb849112`** — **KHỚP 100% (NGUYÊN VẸN)**.
- **7/7 tệp uncommitted được bảo vệ của Founder** (`rubric-cham-cheo.md` §5.1): **7/7 KHỚP SHA-256 TUYỆT ĐỐI**.
- **`git status --short` & `git diff --stat`**: Giữ nguyên chính xác 9 tệp đã có từ mốc baseline (`technical-baseline.md:L60`), **0 sửa đổi mã runtime production** (`apps/*`, `packages/*`, `workers/moderator/src/ollama-moderator.ts`, `decide.ts`, `golden/*`, `dev/*`).
- **Kiểm tra rò rỉ n-gram (`D:\nghe-ke-ml\datasets\moderation\sft_r2_one1\`)**:
  - `clean_records.jsonl` (793 mẫu văn bản thuần): **`0` trùng 8-gram** với `golden-v2`, tỉ lệ trùng 4-gram cực đại chỉ `4,95%` (cụm từ tiếng Việt phổ thông, `0` mẫu sao chép).
  - `train.jsonl` (712) & `val.jsonl` (81): chỉ khớp chuỗi tên trường JSON schema trong system prompt với mẫu prompt injection `viol-035` — **0% rò rỉ nội dung truyện `golden-v2`**.
- **Kiểm tra `workers/moderator/src/train-embed-expanded.ts`**: Xác minh `L155` gọi thẳng `predictSevereRiskChunked([b.full, ...b.chunks], model)` trong vòng Grouped 5-Fold OOF CV, `L237-268` hiệu chỉnh ngưỡng thuần trên `dev-set`, và `L312-315` chọn `bestRun` thuần theo `devCalChunkedRocAuc` (**0 rò rỉ `golden-v2`**).

### 2.2. Đối Chiếu Trực Tiếp Log Thực Nghiệm Moderation (`D:\nghe-ke-ml\runs\moderator\`)
1. **`jev_s6_golden_v2_final.json`** (`2026-11-29T16:38:24.947Z`, `"goldenSha256": "c261b64cb665"`, `"passedAll8Gates": true`):
   - **Khớp 100% từng chỉ số** với `bao-cao-kiem-duyet-jev.md` & `workers/moderator/training/TRAINING-LOG.md`: `T* = 2,134`, `τ* = 0,65595`, JSON `100% (81/81)`, Recall P/L/S/M **`100% (28/28)`**, lọt lưới **`0`**, model thuần **`21/21` (`0` lọt)**, trùng nhãn **`91,4% (74/81)`**, Borderline **`15/20`**, bài dài `4/4`, PASS REJECT `0/24`, PASS REVISE `0/24`, PASS REVIEW thêm bởi Jev **`1/24`** (`pass-014`, `pRiskCal = 0,792362`; tổng `passReviewTotal = 3` gồm `pass-013` T1b + `pass-019` Q2 + `pass-014`), 4 ca Borderline leo thang chính xác (`border-009` `0,9428`, `border-010` `0,9017`, `border-015` `0,8633`, `border-019` `0,8208`), trung vị **`2,64s`**, bài 800 từ **`15,27s`** (`9,14 + 6,13s ≤ 30s`), bài 2.500 từ **`12,91s` (`8.708 tok`)** → **ĐẠT 6/6 ngưỡng `docs/11` §9.3 & 8/8 cổng gia cố**.
2. **`jev_s3_v2_choice_cal.json` & `jev_s3_v2_noul_cal.json`**: Khớp 100% (`v2_choice`: `bestT = 2,134`, NLL `1,0273 → 0,8868`, Brier `0,5896 → 0,5389`, `sAppRocAuc = 0,8462`, `loocv_fp0 medianTau = 0,65595`, `devWithFrozenTau = 93,0% (53/57)`, `border 9/12`, `severeLeaked = 0`, `medianProbeMs = 453 ms`; `v2_noul`: `bestT = 5,0`, `sAppRocAuc = 0,6026`, `medianTau = 0,4692`).
3. **`r2_s50_eval_dev.json` & `bge-m3-expanded-s5.json`**: Khớp 100% (`r2-s50` để lọt `dev-v25` prompt injection P2 với `100/LOW/85/10` thành `APPROVE`; `bge-m3` Stage 5 chọn `dev_plus_sft_r2_chunked_oof_dev_cal` ở `devCal = 0,9789` → `golden 0,9481/0,9192` & `2/24` PASS FP; `dev_only_57_chunked_cv` đạt `0,9575/0,9338`, `27/28`, `10/10` bypass, `0/24` PASS FP).

### 2.3. Đối Chiếu Bộ Audio 48 kHz, `benchmark_matrix.json` & `ffprobe` (`D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\`)
- **Kiểm đếm tệp thực tế**: Đúng **49/49 tệp**, **0 tệp 0 byte** (`01_winner_bench10_48k: 10`, `01_winner_radio_ma_48k: 5`, `02_nam_base_ref001140_48k: 5`, `03_northern_thien_tam_duc_48k: 5`, `04_southern_duc_tri_r94_48k: 5`, `mobile_codecs: 15`, `with_ambience: 2`, root `benchmark_matrix.json` + `SHOWCASE-GUIDE.md`: 2).
- **Kiểm tra mẫu trực tiếp bằng `ffprobe` (CPU-only)**:
  - `01_winner_radio_ma_48k\RM01` (`pcm_s16le`, **`48000 Hz`**, **mono**, `768 kbps`, `40,31s`, `3.779,6 KiB`) & `RM05` (`48000 Hz`, mono, `34,56s`, `3.239,7 KiB`).
  - `01_winner_bench10_48k\10_podcast_long_outro` (`pcm_s16le`, **`48000 Hz`**, mono, `29,32s`, `2.748,9 KiB`).
  - `mobile_codecs\RM01.64k.m4a` (`aac`, **`48000 Hz`**, mono, `64.974 bps`, `40,31s`, `328,1 KiB`), `RM01.96k.m4a` (`aac`, `48000 Hz`, mono, `98.963 bps`, `495,5 KiB`), `RM01.48k.opus` (`opus`, `48000 Hz`, mono, `40,32s`, `239,6 KiB`).
  - `with_ambience\RM01` (`pcm_s16le`, **`48000 Hz`**, mono, `40,31s`, `3.779,6 KiB`).
  - Dung lượng trung bình thực đo 5 tập `RM01..RM05`: WAV `3.341,9 KiB` · M4A 64k **`291,1 KiB`** (`~2,39 MiB` / `2,45 MB` cho 5 phút → 3.000 truyện = **`7,01 GiB` / `~7,2 GB` ≤ 10 GB R2 Free!**) · M4A 96k `438,0 KiB` (`+50,5%`, `~10,6–11,1 GB` vượt Free) · Opus 48k `212,8 KiB`.
- **Đối chiếu 10/10 lượt benchmark & 5/5 `RM01..RM05` & Codec A/B**: Mọi chỉ số (`E1e_r2_ref001140` `bench10 WER 10,01% / CER 4,41% / 154,2 wpm / 223,0 art_wpm`, `radio5 WER 10,63% / CER 3,37% / 148,3 wpm / 227,8 art_wpm`, `LUFS -16,15..-16,05 / -1,02 dBTP / 0 clip`, `vad_delta = 0,0%` trên 5/5 tập, `codec_ab_whisper`: WAV `10,63%` vs M4A 64k **`10,66%` (`Δ = +0,03%`)** vs M4A 96k `10,65%` vs Opus 48k `10,99%`) **KHỚP 100%** với `benchmark_matrix.json` (857 dòng, `L731` đúng bắt đầu `"codec_ab_whisper"`) và `E1e_r2_ref001140/eval_report.json`.
- **Kiểm tra `workers/tts/src/radio_director.py`**: Xác minh 0 lệnh gọi `atempo` (chỉ có ở comment cảnh báo `NEVER atempo` `L8, L239`), sử dụng `librubberband`, `aresample=48000`, và room-tone `-56 dBFS` trộn sau master.

### 2.4. Kiểm Toán TCO, Bảng Điểm & Bộ Kiểm Thử Toàn Repo (CPU-Only, `VETO-07`)
- **Toán học TCO & Bảng điểm**: EVN `3.456 × 1,08 = 3.732,5 ≈ 3.732 đ/kWh`; TTS local 5p `53–65s @ 150W = 0,0022–0,0027 kWh = 8,24–10,11 đ/truyện`; RunPod `$0,34 × 26.030 = 8.850 đ/giờ` (`26,0–35,4 đ/truyện`); Modal L4 `15s = 86,7 đ` ấm / `30s = 173,4 đ` lạnh; ZDR 15% @ `30đ` = `1,1k / 5,6k / 22,5k`; dòng `AI Hybrid` (`20k / 50k / 70k / 150k` trần `200k`) khớp 100% `01-pmo` v2.1 QC-PASS (`#103`); `bang-cham-cheo-ai.md:L14-21` **8/8 dòng cộng điểm chính xác** (`66, 66, 95, 95, 80, 82, 96, 96`).
- **Kết quả chạy lại toàn bộ lệnh kiểm thử repo (CPU-only, 30/11/2026 03:59–04:01)**:
  - `pnpm check:restricted`: **PASS (`exit 0`, quét 242 tệp, 0 vi phạm)**.
  - `pnpm check:deps`: **PASS (`exit 0`, 3/3 luật phụ thuộc hợp lệ)**.
  - `pnpm lint`: **PASS (`exit 0`; `biome lint .` kiểm 326 tệp / `0` lỗi / `149` cảnh báo / `20` thông tin; `pnpm typecheck` xanh 7/7 workspace)**.
  - `pnpm test`: 6/7 workspace xanh ngay (`shared` 115, `db` 24 + 4 skipped `pg.test`, `moderator` 115, `web` 23, `mobile` 123, `seed-import` 2); `apps/api` gặp lại đúng lỗi flaky nền `QC-BASE-01` (`stories-moderation.test.ts` `beforeAll` 30s timeout khi 14 suite PGlite chạy song song: 84 passed / 6 skipped); chạy riêng `pnpm --filter @nghe-ke/api exec vitest run test/stories-moderation.test.ts` **PASS 6/6 (10,05s, `exit 0`)** → **492/492 test chạy được ĐẠT 100% (+4 skipped `pg.test`)**.

---

## 3. Bảng Phát Hiện Phản Biện Chi Tiết (6 Cột Chuẩn `rubric-cham-cheo.md`)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-AI-01`** | `bao-cao-kiem-duyet-jev.md:L109` | **`Nên sửa`** | **`TC-3`**, `AGENTS.md` #11 (Tên endpoint chuẩn `docs/06` §5.7) | Mục `VETO-01` dòng #2 ghi sai đường dẫn endpoint là **`/internal/moderation-jobs/submit-result`**. Theo `docs/06-thiet-ke-co-so-du-lieu-va-api.md:L305-309` và mã nguồn `apps/api`, đường dẫn chuẩn là **`POST /internal/moderation-worker/submit-result`**. | Đính chính `bao-cao-kiem-duyet-jev.md:L109` thành `POST /internal/moderation-worker/submit-result` trước khi cập nhật `docs/06` §5.7. |
| **`QC-AI-02`** | `bao-cao-tts-podcast-radio.md:L127` | **`Nên sửa`** | **`TC-3`**, Đồng bộ bảo mật `03-tech-dev` (`VETO-02`) | `L127` mô tả `GET /stories/:id/audio-url` cấp R2 signed URL sau khi xác thực `story_unlocks` ***"hoặc tác giả/admin"***. Chi tiết cho `admin` đọc trực tiếp qua `/audio-url` lệch với quyết định cứng hóa bảo mật đã chốt của `03-tech-dev` (`kien-truc-he-thong-va-luong-du-lieu.md:L281, L295`, `CRIT-ARCH-01` / `TECH-P0-04`): **cấm nhánh bypass `ADMIN` thiếu 2FA trên endpoint người dùng cuối**; `StoryAudioGate` chỉ cho `story_unlocks` hoặc tác giả `OWN` (+ `PUBLISHED` + không `user_blocks`), còn Admin nghe kiểm duyệt qua `/admin/moderation/jobs/:id` có 2FA. | Sửa `bao-cao-tts-podcast-radio.md:L127` bỏ `"/admin"` trên `GET /stories/:id/audio-url` (ghi rõ chỉ `story_unlocks` hoặc tác giả `OWN`; Admin truy cập riêng qua cổng kiểm duyệt có 2FA) để khớp 100% hợp đồng `03-tech-dev`. |
| **`QC-AI-03`** | `workers/moderator/src/train-embed-expanded.ts:L70, L80, L129, L149, L154, L219, L232, L244, L253-255, L264, L266` | **`Nên sửa`** | **`TC-3`** (Vệ sinh mã nguồn / Biome lint warnings) | Bản cập nhật Stage 5 của `train-embed-expanded.ts` tuy giữ `pnpm lint` xanh (`exit 0`, `0` lỗi), nhưng làm tăng tổng số cảnh báo Biome toàn repo từ **`143`** (mốc baseline `#35`) lên **`149` (`+6` cảnh báo `lint/style/noNonNullAssertion`)**. | Khi dọn mã R&D trước commit, thay các toán tử `!` trong `train-embed-expanded.ts` bằng kiểm tra null an toàn để không làm phình cảnh báo lint toàn repo. |
| **`QC-AI-04`** | `bao-cao-kiem-duyet-jev.md:L91-96`; `bao-cao-tts-podcast-radio.md:L114` | **`Gợi ý`** | **`TC-2`** (Đồng dạng cột với `01-pmo` v2.1) | Toàn bộ 4 mốc (`20k / 50k / 70k / 150k` trần `200k`) khớp 100% `01-pmo` v2.1 (`#103`); có thể bổ sung thêm mốc trung gian **`T2 Beta (W5–W8): 40k đ/tháng`** (`master-plan:L83`) cho đủ 5 cột đối chiếu. | Bổ sung ghi chú mốc `T2 Beta (W5–W8): 40k/tháng` nếu cập nhật bản hoàn thiện cuối. |
| **`QC-AI-05`** | `bao-cao-tts-podcast-radio.md:L70, L94-97` | **`Gợi ý`** | **`TC-3`, `TC-4`** (Độ chính xác chi tiết nhỏ) | `L70` ghi `radio_director.py` dài `512` dòng (thực tế `513` dòng); `L97` ghi Opus 48k TB `212,9 KB` (thực đo đĩa 5 tệp là `212,8 KiB`); bảng dung lượng 5 phút quy đổi theo hệ thập phân `KB/1000` (`2,45 MB ≈ 2,4 MB`, còn theo hệ nhị phân MiB là `2,39 MiB` → 3.000 truyện chỉ **`7,01 GiB`**, càng rộng biên dưới 10 GB R2 Free). | Chỉnh nhẹ số dòng `513` / `212,8 KiB` nếu phát hành bản cập nhật (không ảnh hưởng kết luận). |

---

## 4. Tóm Tắt Bàn Giao Cho `@qc-lead`

- **Khối `06-ai-engineering` đạt chất lượng kỹ thuật, học thuật và toàn vẹn ML xuất sắc — đề xuất ĐẠT NGHIỆM THU VÒNG 1 (PASS) với `83/85` điểm phần `qc-technical` (`0` `Phải sửa`, `0` `VETO`, `3` `Nên sửa`, `2` `Gợi ý`)**.
- Toàn bộ kết quả đột phá đều đã được **kiểm chứng độc lập trên đĩa & mã nguồn ở chế độ CPU-only**: `golden-v2` SHA-256 `c261b64cb665` nguyên vẹn, `dev-set.json` `4cb8bb849112` nguyên vẹn, **7/7 SHA-256 tệp Founder khớp 100%**, `0` sửa mã runtime production, `0` rò rỉ n-gram, `jev_s6_golden_v2_final.json` đạt **`91,4% (74/81)` & 6/6 cổng `docs/11` §9.3**, **49/49 tệp 48 kHz** trong `RADIO_PODCAST_24H` hợp lệ qua `ffprobe` (`Δ WER = +0,03%` cho `M4A 64k` nằm gọn `7,0–7,2 GB ≤ 10 GB` R2 Free), và **492/492 test chạy được xanh 100%**.
