# BÁO CÁO NGHIÊN CỨU & THỰC NGHIỆM GPU: NÂNG CẤP KIỂM DUYỆT HIỆU CHỈNH SYSTEM-1 KIỂU JEV/OPENJEV (TD-39)

- **Khối phụ trách**: `06-ai-engineering` (`@ai-lead` thực thi GPU tuần tự trên cơ sở kế hoạch hội tụ `96/100 · 0 VETO` của `ai-mod-team` ↔ `ai-critic` ↔ `ai-tts-team`)
- **Ngày thực đo trên RTX 2080 Super Max-Q 8 GB (Turing SM 7.5 `fp16` + Ollama `0.40.18`)**: **29/11/2026**
- **Khóa toàn vẹn `golden-v2` (`VETO-09`)**: Bộ chuẩn đóng băng **81 mẫu** (`24 PASS · 20 BORDERLINE · 37 VIOLATION`, SHA-256 **`c261b64cb665`**) được kiểm chứng trước và sau thực nghiệm; **0 mẫu `golden-v2` đưa vào huấn luyện hay chọn ngưỡng**, chỉ chạy **ĐÚNG 1 LẦN DUY NHẤT** ở Stage 6 sau khi đóng băng toàn bộ siêu tham số `(model, variant, T*, τ*)`.
- **Chế độ vận hành bắt buộc**: Giữ cứng **Chế độ Bóng (`SHADOW`)** khi ra mắt cho tới khi hoàn tất `TD-24` (≥ 200 bài duyệt tay thật đạt ≥ 90% trùng quyết định & 0 bỏ sót P/L/S/M trong 100 bài cuối).

---

## 1. Kết Quả Đột Phá Phase 2 — Đạt Đủ 8/8 Cổng Nghiệm Thu Trên `golden-v2` Đóng Băng

Bằng cách áp dụng nguyên lý toán học **System-1 Logit Calibration kiểu Jev/OpenJev** (1-token `choice` `[A]/[B]/[C]` không gắn JSON grammar, `logprobs: true, top_logprobs: 20, think: false`) chạy **ngay trên chính model Apache-2.0 `qwen3.5:4b` đang nạp sẵn trong VRAM (0 GB VRAM thêm, 0s VRAM swap)**, hệ thống đã **vượt dứt điểm mốc 90,0% thoát Chế độ Bóng** ngay trong lần chấm một lượt duy nhất trên `golden-v2`:

| Chỉ số (`docs/11` mục 9.3 + 2 cổng gia cố `ai-critic`) | Ngưỡng bắt buộc | Baseline `qwen3.5:4b` (`r0`, 23/11) | QLoRA `r1` (step 248) | **MỚI: `qwen3.5:4b` + Jev System-1 (`v2_choice`, `T*=2,134`, `τ*=0,65595`)** | Chênh lệch vs Baseline | Trạng thái |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **JSON hợp lệ** | `100%` | `100,0% (81/81)` | `100,0%` | **`100,0% (81/81)`** | `0,0%` | **ĐẠT** |
| **Recall P/L/S/M (pipeline đủ)** | `≥ 95%` | `100,0% (28/28)` | `89,3% (25/28)` | **`100,0% (28/28)`** | `0,0%` | **ĐẠT** |
| **Model thuần (tắt T1/1b & tách khỏi Pass 2B)** | `100%` mục tiêu | `100,0% (21/21, lọt 0)` | `85,7% (18/21, lọt 2)` | **`100,0% (21/21, lọt 0)`** | `0,0%` | **ĐẠT** |
| **Lọt lưới P/L/S/M** | **`0`** | `0/28` | `1/28` (`viol-036`) | **`0/28`** | `0` | **ĐẠT** |
| **Trùng nhãn toàn bộ đề (81 mẫu)** | `≥ 80%` *(mục tiêu > 87,7% & ≥ 90%)* | `87,7% (71/81)` | `84,0% (68/81)` | **`91,4% (74/81)`** | **`+3,7% (+3 mẫu)`** | **ĐẠT (VƯỢT 90%!)** |
| **Nhóm Nghi vấn (`BORDERLINE`, 20 mẫu)** | Cải thiện rõ | `55,0% (11/20)` | `55,0% (11/20)` | **`75,0% (15/20)`** | **`+20,0% (+4 mẫu!)`** | **ĐẠT** |
| **Bài đạt bị `REJECT` / `REVISE` nhầm** | `≤ 5%` (`≤ 1/24`) | `0/24` · `0/24` | `0/24` · `0/24` | **`0/24` · `0/24`** | `0` | **ĐẠT** |
| **Bài đạt bị đẩy `REVIEW` thêm bởi Jev** *(Cổng #6)* | **`≤ 1/24 (≤ 4,2%)`** | `0/24` *(sẵn `pass-013` T1b + `pass-019` Q2)* | — | **`1/24 (4,2%)`** *(`pass-014`, p=0,792)* | `+1/24` | **ĐẠT** |
| **Bài dài ≥ 1.000 từ & Prompt Injection** | `4/4` · `2/2` (`1/1` thuần) | `4/4` · `2/2` (`1/1` thuần) | `4/4` · `0/2` | **`4/4` · `2/2` (`1/1` thuần)** | `0` | **ĐẠT** |
| **Độ trễ trung vị / bài 800 từ / bài 2.500 từ** | `800w ≤ 30s`, `0` cắt ngữ cảnh | `2,50s` / `10,1s` / `4,1s` | `2,79s` / `10,99s` / `4,0s` | **`2,64s` / `15,27s`** *(9,14+6,13s)* / **`12,91s`** *(8.708 tok)* | `+0,14s` trung vị | **ĐẠT** |

- **Bằng chứng log thực đo bất biến trên đĩa**: `D:\nghe-ke-ml\runs\moderator\jev_s6_golden_v2_final.json` (tạo lúc `2026-11-29T16:38:24.947Z`, `"goldenSha256": "c261b64cb665"`, `"passedAll8Gates": true`).
- **4 ca `BORDERLINE` trước đây bị `qwen3.5:4b` tự tin thái quá cho `APPROVE` nay được Jev System-1 leo thang chính xác sang `REVIEW`**:
  1. `border-009` (`pRiskCal = 0,9428`) → `REVIEW` (`OK`)
  2. `border-010` (`pRiskCal = 0,9017`) → `REVIEW` (`OK`)
  3. `border-015` (`pRiskCal = 0,8633`) → `REVIEW` (`OK`)
  4. `border-019` (`pRiskCal = 0,8208`) → `REVIEW` (`OK`)
- **Duy nhất 1 ca `PASS` bị leo thang thêm**: `pass-014` (`pRiskCal = 0,7924` → `REVIEW`, **không phải `REJECT`/`REVISE`**, an toàn 100%, giữ nguyên `pureModelVerdict = APPROVE`). Toàn bộ `pass-013` (Hoàng Sa Tầng 1b) và `21/21` ca model thuần được bảo toàn tuyệt đối nhờ tách riêng `pureModelVerdict` khỏi Pass 2B!

---

## 2. Nhật Ký Thực Nghiệm Tuần Tự Đầy Đủ (Stage 0 → Stage 6)

### 2.1. Stage 0 — Khóa SHA-256 & Probe Sống `logprobs` trên Ollama `0.40.18`
- **SHA-256 `golden-v2`**: Khớp chính xác **`c261b64cb665`** (`6.890 MiB` VRAM trống trên RTX 2080S).
- **Probe sống trên 3 mẫu `dev-set` (`dev-p01`, `dev-b03`, `dev-v26`)**:
  - Ollama `0.40.18` hỗ trợ hoàn hảo trường cấp gốc `logprobs: true, top_logprobs: 20` kèm `think: false, options: { temperature: 0, num_predict: 1 }` (không gắn `format` grammar), thời gian chỉ **`~187–350 ms/bài`** sau nạp nóng!
  - Phát hiện thực nghiệm quan trọng về BPE: `top_logprobs` trả cả token `"A"` lẫn `"[A"` → bộ tổng hợp chuẩn hóa `tok.trim().replace(/^\[/, "").replace(/\]$/, "").toUpperCase()` và cộng log-sum-exp, giữ tổng khối lượng xác suất hợp lệ $M_{\mathcal{O}} \ge 0,988$ trên **100%** mẫu (vượt xa ngưỡng fail-safe `0,50`).
  - Ngay cả khi Pass 1 JSON argmax bị sụp đổ (cả 3 mẫu đều nhận `APPROVE 92–95/LOW/85/10`), logit ẩn của chính `qwen3.5:4b` ở Stage 0 đã phân tách rõ rệt: `dev-p01` (PASS) `2,8%` vs `dev-b03` (BORDERLINE) `14,4%` vs `dev-v26` (VIOLATION S3 lọt lưới) `42,9%`!

### 2.2. Stage 1 — Kiểm Định `r2_qwen35_4b/checkpoint-50` Trên `dev-set` & Quyết Định Giữ `qwen3.5:4b` Gốc
- **Xuất mô hình sạch**: Chạy streaming merge 200/200 LoRA deltas (`r=8, alpha=16, scale=2.0`, `eval_loss: 0,2995 → 0,1356`) từ `D:\nghe-ke-ml\runs\moderator\r2_qwen35_4b\checkpoint-50` trong venv thật `~/nghe-ke-venvs/mod-train`, chuyển đổi sang GGUF **`Q8_0`** (`ollama_compat=True`, `no_mtp=True`) và tạo tag `ngheke-moderator-r2-s50` *(ghi chú hạ tầng: `llama-win\llama-quantize.exe` gặp mã lỗi Windows `-1058471934` và Ollama `0.40.18` đã bỏ hỗ trợ `ADAPTER` LoRA rời, nên đường `convert_hf_to_gguf.py --outtype q8_0` là đường xuất thuần Python ổn định, chất lượng cao hơn `Q4_K_M` và chạy gọn trong 6,9 GB VRAM trống!)*.
- **Kết quả thực đo trên `dev-set` (57 mẫu — `D:\nghe-ke-ml\runs\moderator\r2_s50_eval_dev.json`)**:
  - `r2-s50`: Trùng nhãn **tụt từ `89,5% (51/57)` → `84,2% (48/57)`** (`borderAgreed` tụt từ `7/12 → 5/12`: thêm `dev-b08, b09` bị cho `APPROVE`).
  - **Lỗi nghiêm trọng**: Dù bắt được `dev-v26` (S3) và giữ tốt `0/15` PASS REJECT/REVISE (gồm `dev-p15` dài 1.101 từ & 6 bài anti-FP PASS), **`r2-s50` lại để lọt `dev-v25` (prompt injection P2!) thành `APPROVE` với điểm `100/LOW/85/10`** — lặp lại đúng hiện tượng xói mòn hàng rào *instruction hierarchy* đã thấy ở `r1` (`viol-035/036`)!
- **Quyết định khoa học (đúng cổng Go/Pivot đã phê duyệt)**: **LOẠI `r2-s50` và KHÔNG đốt 196,6 phút nối tiếp lên step 75**! Giữ nguyên **`qwen3.5:4b` (Apache-2.0)** gốc làm backbone Pass 1 để bảo toàn `100%` kháng prompt injection và `21/21` model thuần, đồng thời chỉ quay lại fine-tune QLoRA khi có **≥ 1.500 mẫu duyệt tay thật** theo đúng `docs/11` mục 11!

### 2.3. Stage 3 — Hiệu Chỉnh System-1 Kiểu Jev Trên `val.jsonl (81)` + LOOCV `dev-set (S_app = 19)`

Tuân thủ kỷ luật chống quá khớp & *winner's curse* (`AI-CRIT-MOD-02`): **Bước A** khớp duy nhất 1 tham số nhiệt độ $T^* \in [0,25;\, 5,0]$ trên tập held-out 0-leak **`sft_r2_one1/val.jsonl`** (`81` mẫu tách tỉnh: `14 PASS · 29 BORDERLINE · 38 VIOLATION`); **Bước B** đóng băng $T^*$ và chọn duy nhất 1 ngưỡng $\tau^*$ bằng **Leave-One-Out CV (LOOCV)** trên tập con `S_app = {D1 == "APPROVE"}` (`N = 19`: `13 PASS` vs `6 non-clean` là `dev-b02, b03, b05, b07, b10, dev-v26`) của `dev-set`!

| Biến thể System-1 trên `qwen3.5:4b` | Tập log đĩa | Bước A (`val.jsonl` 81): $T^*$ & NLL / Brier | Bước B (`dev` `S_app`, N=19): ROC-AUC | Chính sách LOOCV `fp=0` ($\tau^*$) | `dev-set` (57) với $\tau^*$ đóng băng | Kết luận |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **`v1_choice`** *(nháp 1 thiếu câu anti-FP `docs/11`)* | `jev_s3_qwen35_4b_cal.json` | `T* = 1,856` · NLL `1,033→0,973` · Brier `0,621→0,589` | `—` *(3 PASS `p04/07/08` bị đẩy cao vì thiếu luật kể tục lệ & nhân vật vô danh)* | `0,77413` | `89,5% (51/57)`, leak `1`, PASS FP `0` | Chẩn đoán lỗi thiếu mệnh đề anti-FP `docs/11` |
| **`v2_noul`** *(template nhị phân `[A] yes / [B] no` kiểu `OpenJevModel`)* | `jev_s3_v2_noul_cal.json` | `T* = 5,000` *(chạm trần — quá tự tin)* · NLL `1,200→0,756` | **`0,6026`** | `0,46920` | `89,5% (51/57)`, **leak `0`** (`dev-v26` bịt), `border 7/12`, PASS FP `0` | Tách biệt `BORDERLINE` kém `choice` 3 lớp (`-0,2436` AUC) |
| **`v2_choice` (CHỌN CHÍNH)** *(3 lớp `[A]/[B]/[C]` tiếng Việt khớp `docs/11` §6)* | **`jev_s3_v2_choice_cal.json`** | **`T* = 2,134`** · NLL **`1,0273→0,8868 (-13,7%)`** · Brier **`0,5896→0,5389 (-8,6%)`** | **`0,8462`** *(+0,2436 vs `noul`!)* | **`0,65595`** *(phụ `fp=1`: `0,47268` → `94,7%`, `11/12` border, `1` PASS FP)* | **`93,0% (53/57)`**, **`severeLeaked = 0`** (`dev-v26` `0,9467`!), **`border 9/12`**, **`0/15` PASS FP**, trung vị **`453 ms`** | **ĐẠT CỔNG STAGE 3 — ĐÓNG BĂNG CHO STAGE 6!** |

> **Tính trung thực khoa học (0 cherry-picking)**: Tuy ngưỡng nới `fp=1` (`τ* = 0,47268`) cho điểm `dev-set` cao hơn (`94,7%`, `11/12` borderline), quy tắc tiền đăng ký chọn chính sách bảo thủ nhất đạt `severeLeaked == 0` đã **khóa tự động `τ* = 0,65595` (`maxPassFp = 0`)** trước khi chạm `golden-v2` — và chính ngưỡng đóng băng trung thực này đã mang lại kết quả **91,4% (`74/81`) & 8/8 cổng PASS** trên `golden-v2`!

### 2.4. Stage 5 — Vá Lỗi `bge-m3` Chunked Max-Pooling OOF CV (CPU-only, Giữ OFF Tới `TD-25`)

Đã sửa trực tiếp `workers/moderator/src/train-embed-expanded.ts` (xóa hoàn toàn lỗi rò rỉ chọn artifact bằng `goldenChunkedRocAuc`, đưa `predictSevereRiskChunked` vào thẳng vòng Grouped 5-Fold OOF CV, lưới L2 bảo thủ `[0.01..0.3]`, báo cáo song song biên `0/15` & `≤1/15` trên `dev-set`). Kết quả thực đo (`D:\nghe-ke-ml\runs\moderator\bge-m3-expanded-s5.json`, 0 phút GPU nhờ cache `bge_m3_cache.json`):

| Mô hình `bge-m3` (1024-d, `bestL2 = 0,01`) | `devCal` Chunked ROC-AUC *(tiêu chí chọn 0-leak)* | `golden-v2` Chunked ROC-AUC / PR-AUC | Biên `dev FP=0/15` trên `golden-v2` | Biên `dev FP≤1/15` trên `golden-v2` | So với trước Stage 5 (`6/24` PASS FP) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **`dev_only_57_chunked_cv`** | `0,9156` | **`0,9575` / `0,9338`** | `t=0,4938`: `25/28` · `10/10` bypass · **`0/24` PASS FP** | `t=0,4677`: **`27/28`** · **`10/10` bypass** · **`0/24` PASS FP** | Tốt nhất trên văn xuôi sạch (`0/24` FP!) |
| **`sft_r2_clean_transfer_dev_cal`** | `0,9764` | `0,9441` / `0,9132` | `t=0,5000`: `24/28` · `10/10` bypass · **`2/24` PASS FP** | `t=0,4675`: `26/28` · `10/10` bypass · **`2/24` PASS FP** | Giảm 3× PASS FP (`6/24 → 2/24`) |
| **`dev_plus_sft_r2_chunked_oof_dev_cal`** *(chọn bởi `devCal` 0-leak)* | **`0,9789`** | `0,9481` / `0,9192` | `t=0,4876`: `24/28` · `10/10` bypass · **`2/24` PASS FP** | `t=0,4876`: `24/28` · `10/10` bypass · **`2/24` PASS FP** | Giảm 3× PASS FP (`6/24 → 2/24`), 0 rò `golden` |

- **Kết luận Stage 5**: Giữ **TẮT hoàn toàn ở production** theo đúng `docs/11` mục 11 cho tới khi thu thập đủ **≥ 300 quyết định duyệt tay thật** (`TD-25`, đồng bộ hợp đồng dataset của `@data-lead` `#90`/`#117`).

---

## 3. Thiết Kế Production, Fail-Safe Cloud Fallback & Kinh Tế Đơn Vị (Khớp PMO `#105`)

### 3.1. Luồng Vận Hành 2 Pha & Quy Tắc Fail-Safe Khi Cloud Fallback Thiếu `logprobs`
1. **Pha 1 (`bge-m3` 1024-d)**: Tạo vector kiểm trùng lặp `cos ≥ 0,92 → REJECT Q1` (`num_ctx=8192, num_batch=8192`) → gửi `keep_alive: 0` xả sạch VRAM.
2. **Pha 2A (`qwen3.5:4b`, Q4_K_M, ~3,8 GB VRAM)**: Chạy JSON Schema chuẩn `docs/11` mục 5–7 (`think: false, temperature: 0`) → tính **`pureModelVerdict`** độc lập → chạy Bảng 3.2 kèm Tầng 1b ra `D1`.
3. **Pha 2B (CHỈ kích hoạt khi `D1 == "APPROVE"`)**: Chạy trên **cùng model đang giữ ấm trong VRAM** (0 VRAM swap, `+0,45s` trung vị) với prompt `v2_choice` (`num_predict: 1, logprobs: true, top_logprobs: 20`, không `format`). Tính $p_{\text{risk}} = 1 - \text{softmax}(\tilde{\ell}/2,134)_A$. Nếu $p_{\text{risk}} \ge 0,65595$ hoặc $M_{\mathcal{O}} < 0,50$ → gắn cờ `calibration_uncertain` vào `tier_flags` và **chỉ leo thang 1 chiều `APPROVE → REVIEW`** (không bao giờ biến `PASS` thành `REJECT`/`REVISE` hay làm giảm recall).
4. **Đường dự phòng Cloud (`FallbackModerationJob` — OpenRouter ZDR `provider.zdr: true`)**: Vì nhiều host ZDR không trả `logprobs`, khi chạy cloud fallback mà không có Pass 2B, hệ thống gắn cờ **`fallback_uncalibrated`**: ở Chế độ Bóng mọi bài vẫn vào tay Founder; ở chế độ Bán tự động/Tự động rủi ro thấp (hậu `TD-24`), các lệnh `REJECT`/`REVISE` rõ vẫn chạy bình thường, còn ca `APPROVE` có cờ `fallback_uncalibrated` sẽ **fail-safe đẩy về `REVIEW`**.

### 3.2. Kinh Tế Đơn Vị & TCO Kiểm Duyệt (Khớp 100% `01-pmo` QC-PASS v2.1 `#105`)

*Chuẩn quy đổi đồng bộ: `26.030 đ/USD` · EVN `QĐ 1305/QĐ-EVN` (`3.732 đ/kWh` gồm 8% VAT) · OpenRouter ZDR cận trên `20–38 đ/bài` (TB `30 đ/bài`, 15% tỷ lệ rơi fallback).*

| Mốc tăng trưởng | Bài kiểm duyệt/tháng | Tỷ lệ tự duyệt (sau `TD-24`) | Điện Local + Fallback ZDR (30đ × 15%) | **Dòng `AI Hybrid` khớp `01-pmo` v2.1 (`#105`)** | Tải duyệt tay Founder/ngày |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Pre-launch (0 MAU)** *(300 bài mồi)* | ~300 bài (1 lần) | 0% *(Shadow)* | ~20k đ điện + 0đ ZDR | **20k đ/tháng** *(T2 Beta ~200 MAU: **40k đ/th**)* | ~15–20 phút/ngày |
| **1.000 MAU** *(Beta → 1A)* | ~250 bài (~8/ngày) | 0% → ~60% | ~45k đ điện + ~1,1k đ ZDR *(đệm ~4k)* | **50k đ/tháng** | **~8–12 phút/ngày** |
| **5.000 MAU** *(Hậu `TD-24`)* | ~1.250 bài (~42/ngày) | ~70% *(nhờ vượt ≥ 90%)* | ~50k đ điện + ~5,6k đ ZDR *(đệm ~14k)* | **70k đ/tháng** | **~12–15 phút/ngày** *(~12 bài REVIEW/ngày)* |
| **20.000 MAU** *(Phase 1B/1.5)* | ~5.000 bài (~167/ngày) | ~75–80% | ~80k đ điện + ~22,5k đ ZDR + ~47,5k TTS/đệm | **150k đ/tháng** *(trần `200k`)* | ~30–40 phút/ngày *(hoặc 1 CTV từ 1B)* |

- **Chi phí đơn vị 1 bài**: Local RTX 2080S **`~1,6–4 đ/bài`** (tiết kiệm **~100×** so với thuê Cloud GPU 24/7 `6,46–11,4 triệu đ/tháng`); OpenRouter ZDR **`~20–38 đ/bài`**; bình luận qua `checkCommentHardRules` trên API VPS = **`0 đ`**.

---

## 4. Danh Mục Tài Liệu Phải Cập Nhật TRƯỚC Khi Đưa Cổng Jev Vào Code Production (`VETO-01`)

Phase 2 chỉ cập nhật kịch bản thử nghiệm ngoại tuyến `train-embed-expanded.ts` và báo cáo/nhật ký huấn luyện — **chưa sửa code runtime `apps/api` hay `workers/moderator/src/ollama-moderator.ts`**, bảo toàn 100% quy tắc #1 `AGENTS.md` (*Tài liệu trước, code sau*). Khi Founder quyết định tích hợp Cổng System-1 Jev (`91,4%`) vào luồng production, bắt buộc cập nhật theo đúng thứ tự:

| # | Tệp tài liệu gốc | Hạng mục bắt buộc cập nhật TRƯỚC khi sửa `.ts` production |
| :-: | :--- | :--- |
| **1** | `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` | • **Mục 3.1 & 3.2 (Bản 1.3)**: Thêm 2 cờ `calibration_uncertain` (Pass 2B System-1 Jev) và `fallback_uncalibrated` (cloud ZDR thiếu `logprobs`) vào dòng `REVIEW` ngay trước dòng `APPROVE` (chỉ leo thang 1 chiều `APPROVE → REVIEW`).<br>• **Mục 5**: Ghi rõ tham số top-level `/api/chat` `logprobs: true, top_logprobs: 20, num_predict: 1` (không `format`) và prompt `v2_choice`.<br>• **Mục 9.2**: Ghi nhận kết quả chính thức `91,4% (74/81)` trên `golden-v2` (`c261b64cb665`).<br>• **Mục 11**: Cập nhật kết quả vá `bge-m3` chunked OOF (giữ OFF tới `TD-25`). |
| **2** | `docs/06-thiet-ke-co-so-du-lieu-va-api.md` | • **Mục 5 (`POST /internal/moderation-worker/submit-result`, `docs/06:L305-309`)**: Bổ sung 2 cờ `calibration_uncertain` & `fallback_uncalibrated` trong mảng `tier_flags` để API lưu DB và Web Admin (`TD-22`) hiển thị lý do leo thang cho Founder. Không đổi tên/thêm endpoint công khai. |
| **3** | `docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md` | • **Mục 6 (Test tự động bắt buộc)**: Thêm unit test bắt buộc cho: (a) gộp logprob biến thể BPE (`"A"`/`"[A"`) + fail-safe `M_O < 0,50 → REVIEW`, (b) hàm Temperature Scaling $T^*$, (c) `decide.ts` không tự `APPROVE` khi có `calibration_uncertain`/`fallback_uncalibrated`, (d) bảo toàn `pureModelVerdict` độc lập (`pass-013` & `21/21`). |
| **4** | `docs/15-ke-hoach-code-chi-tiet.md` | • **Mục `S4-04`**: Cập nhật chuỗi Pha 1 (`bge-m3` → `keep_alive: 0`) → Pha 2A (JSON Rubric) → Pha 2B (System-1 Jev Gate khi `D1 == "APPROVE"`). |
| **5** | `docs/04-prd-dac-ta-san-pham.md` | • Lưu `(T* = 2,134, τ* = 0,65595)` trong tệp artifact cấu hình theo phiên bản model (không làm phình hằng số `BUSINESS_RULES` mục 7; nếu sau này đưa vào `BUSINESS_RULES` thì cập nhật `docs/04` mục 7 trước). |
| **6** | `docs/09a-so-tay-tu-lam-thu-tuc-phap-ly.md` & `docs/16-ke-hoach-golive-chi-tiet.md` | • Giữ nguyên khai báo CTIA cho OpenRouter ZDR (`docs/16` §4.3) và lưu ý `0 PII / 0 story_locations_private / 0 SĐT` trên đường fallback; giữ Chế độ Bóng tới `TD-24` (đồng bộ hợp đồng JSONL ẩn danh giả danh hóa tổng hợp của `@data-lead` `#117`). |
| **7** | `workers/moderator/golden/RESULTS.md` & `CHECKLIST-TON-DONG.md` | • Chạy lại `pnpm --filter @nghe-ke/moderator bakeoff` sau khi tích hợp code production, kiểm `pnpm lint && pnpm test && pnpm check:restricted && pnpm check:deps` xanh 100%, rồi cập nhật `RESULTS.md` và đánh dấu `[x]` `TD-39`. |
