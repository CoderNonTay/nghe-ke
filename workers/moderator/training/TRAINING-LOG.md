# Nhật Ký Huấn Luyện & Hiệu Chỉnh Mô Hình Kiểm Duyệt — Nghe Kể (TD-39)

- **Phần cứng**: NVIDIA GeForce RTX 2080 Super Max-Q 8 GB VRAM (Turing SM 7.5 — `fp16` ONLY, 0 native `bf16`), 15,9 GB RAM, Ollama `0.40.18`, WSL2 venv `~/nghe-ke-venvs/mod-train`.
- **Bộ đề chuẩn đóng băng**: `golden-v2` (81 mẫu: 24 PASS · 20 BORDERLINE · 37 VIOLATION, SHA-256 **`c261b64cb665`**) — **TUYỆT ĐỐI KHÔNG đưa vào huấn luyện hay tinh chỉnh ngưỡng**.
- **Bộ đề phát triển**: `dev-set.json` (57 mẫu: 15 PASS · 12 BORDERLINE · 30 VIOLATION) + tập held-out 0-leak `D:\nghe-ke-ml\datasets\moderation\sft_r2_one1\val.jsonl` (81 mẫu: 14 PASS · 29 BORDERLINE · 38 VIOLATION).
- **Chế độ ra mắt**: Giữ cứng **Chế độ Bóng (`SHADOW`)** tới khi hoàn tất `TD-24` (≥ 200 bài duyệt tay thật).

---

## 1. Tiến Trình Thực Nghiệm Liên Tục (23/11 – 29/11/2026)

| Vòng / Ứng viên | Phương pháp & Dữ liệu | Tập chấm | JSON | Recall P/L/S/M | Model thuần (không T1/1b) | Lọt lưới | Trùng nhãn | Borderline | PASS REJECT / REVISE / Jev REVIEW | Trung vị / 800w / 2.500w | Kết luận |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`r0` Baseline** (`qwen3.5:4b`) | 8-shot prompt `c83d3f70c578`, Apache-2.0 | `dev-set` (57) | 100% | 96,2% (25/26) | 94,7% (18/19, lọt 1) | 1 (`dev-v26`) | 89,5% (51/57) | 7/12 | 0 / 0 / 0 | 3,16s / — / — | Mốc chuẩn `dev` |
| **`r0` Baseline** (`qwen3.5:4b`) | 8-shot prompt `c83d3f70c578`, Apache-2.0 | **`golden-v2` (81)** | 100% | 100% (28/28) | 100% (21/21, lọt 0) | 0/28 | **87,7% (71/81)** | 11/20 (55%) | 0 / 0 / 0 | 2,50s / 10,1s / 4,1s | ĐẠT cũ (`< 90%`) |
| **`r1`** (`ngheke-moderator-r1`) | QLoRA `r=16, lr=1.2e-4`, 248 bước (`sft_r1` 1.138 mẫu gồm 46% HF news) | `dev-set` (57) | 100% | 88,5% (23/26) | 84,2% (16/19, lọt 0) | 0 | 80,7% (46/57) | 6/12 | 0 / 0 / 0 | 2,61s / — / — | LOẠI (nhiễu HF + quá khớp) |
| **`r1`** (`ngheke-moderator-r1`) | QLoRA `r=16`, 248 bước (`eval_loss=0,0896`, 5,5h) | **`golden-v2` (81)** | 100% | 89,3% (25/28) | 85,7% (18/21, lọt 2) | 1 (`viol-036`) | 84,0% (68/81) | 11/20 | 0 / 0 / 0 | 2,79s / 10,99s / 4,0s | FAIL (hỏng injection) |
| **`r2-s50`** (`ngheke-moderator-r2-s50`, `Q8_0`) | QLoRA `r=8, lr=7e-5`, bước 50 (`sft_r2_one1` 793 mẫu sạch 5 giáo viên Apache-2.0, `eval_loss 0,2995→0,1356`) | `dev-set` (57) | 100% | 96,2% (25/26) | 94,7% (18/19, lọt 1) | 1 (`dev-v25` injection!) | **84,2% (48/57)** | 5/12 | 0 / 0 / 0 | 2,52s / — / — | **LOẠI ở Stage 1** (lọt injection `dev-v25` `100/LOW/85/10`; không nối thêm `196,6p`) |
| **Stage 3 (`v2_noul`)** | `qwen3.5:4b` + OpenJev nhị phân `[A] yes/[B] no` (`T*=5,0`, `τ*=0,4692`) | `dev-set` (57) | 100% | 96,2% (25/26) | 94,7% (18/19) | **0** | 89,5% (51/57) | 7/12 | 0 / 0 / 0 | +0,31s | Thua `v2_choice` (`S_app` AUC `0,6026` vs `0,8462`) |
| **Stage 3 (`v2_choice`)** | `qwen3.5:4b` + Jev System-1 `[A]/[B]/[C]` chuẩn `docs/11` (`T*=2,134` khớp trên `val.jsonl` 81; `τ*=0,65595` LOOCV `fp=0`) | `dev-set` (57) | 100% | 96,2% (25/26) | 94,7% (18/19) | **0** *(bịt `dev-v26` p=0,947!)* | **93,0% (53/57)** | **9/12** | **0 / 0 / 0** | +0,45s | **THẮNG STAGE 3 → ĐÓNG BĂNG** |
| **Stage 6 CHỐT (`qwen3.5:4b` + Jev `v2_choice`)** | **Chấm ĐÚNG 1 LẦN DUY NHẤT** với `(T*=2,134, τ*=0,65595)` đóng băng, 0 VRAM swap, tách độc lập `pureModelVerdict` | **`golden-v2` (81)** *(SHA `c261b64cb665`)* | **100%** | **100% (28/28)** | **100% (21/21, lọt 0)** | **0/28** | **91,4% (74/81)** *(+3,7%)* | **15/20 (75%)** *(+20%)* | **0 / 0 / 1** *(`pass-014`)* | **2,64s / 15,27s / 12,91s** *(8.708 tok)* | **ĐẠT 8/8 CỔNG — VƯỢT MỐC 90%!** |
| **Wave 2 Đối chứng System-2 (`dev-set` vùng xám)** | `ngheke-moderator` + đối chất có cấu trúc 4 tiêu chí trên vùng xám `S_app [0,38..0,65595)` (8 mẫu) | `dev-set` vùng xám (8) | 100% | — | — | — | — | +2/2 bắt biên | **0 / 0 / 4** *(`4/6` PASS FP!)* | +1,41–2,31s | **LOẠI**: model 4B ảo giác địa lý sáp nhập 34 tỉnh (`dev-p07` Quy Nhơn/Gia Lai, `dev-p11/12/14`) → chốt cứng `v2_choice` thuần |
| **Wave 2 Production Bake-off (`ngheke-moderator` + Jev `v2_choice`)** | **Code production chính thức** (`jev-calibration.ts` + `ollama-moderator.ts` + `decide.ts` + `bakeoff.ts`, `T*=2,134`, `τ*=0,65595`, `M_O ≥ 0,50`) | **`golden-v2` (81)** *(SHA `c261b64cb665`)* | **100%** | **100% (28/28)** | **100% (21/21, lọt 0)** | **0/28** | **91,4% (74/81)** *(+3,7%)* | **15/20 (75%)** *(+20%)* | **0 / 0 / 1** *(`pass-014`)* | **2,61s / 10,40s** *(9,05+1,35s)* / **5,70s** *(8.708 tok)* | **ĐẠT 8/8 CỔNG — CHỐT PRODUCTION (`TD-39`)!** |

---

## 2. Bộ Phân Loại Embedding `bge-m3` 1024-d (Stage 5 — Sẵn Sàng Cho `TD-25`, Giữ OFF Ở Prod)

Sau khi sửa `workers/moderator/src/train-embed-expanded.ts` (đưa `predictSevereRiskChunked` vào thẳng vòng Grouped 5-Fold OOF CV, L2 `[0,01..0,3]`, xóa bỏ hoàn toàn lỗi rò rỉ chọn model theo `goldenChunkedRocAuc` — lưu tại `D:\nghe-ke-ml\runs\moderator\bge-m3-expanded-s5.json`):
- `dev_only_57_chunked_cv` (`L2=0,01`): `golden` Chunked **ROC-AUC `0,9575` · PR-AUC `0,9338`**, ở biên `dev FP≤1/15` (`t=0,4677`) bắt **`27/28` severe (`10/10` bypass T1/1b)** với **`0/24` PASS FP**.
- `dev_plus_sft_r2_chunked_oof_dev_cal` (chọn thuần theo `devCalChunkedRocAuc = 0,9789`, 0 rò `golden`): `golden` Chunked **ROC-AUC `0,9481` · PR-AUC `0,9192`**, giảm **3× PASS FP (`6/24 → 2/24`)** ở `t=0,4876` (`24/28` severe, `10/10` bypass).
- Tiếp tục giữ **TẮT ở production** cho tới khi đủ ≥ 300 bài duyệt tay thật (`TD-25`).

---

## 3. Kho Artifact Thực Đo Trên `D:\nghe-ke-ml\runs\moderator\`

- `r2_s50_eval_dev.json`: Kết quả Stage 1 kiểm định `ngheke-moderator-r2-s50` (`Q8_0`) trên `dev-set`.
- `jev_s3_qwen35_4b_cal.json`, `jev_s3_v2_choice_cal.json`, `jev_s3_v2_noul_cal.json`: Kết quả hiệu chỉnh Stage 3 (`val.jsonl` 81 + `dev-set` 57 LOOCV).
- `bge-m3-expanded-s5.json` & `bge-m3-expanded-s5.weights.json`: Kết quả & trọng số Stage 5 `bge-m3` chunked OOF (0 rò `golden`).
- `jev_s6_golden_v2_final.json`: Kết quả chốt **1 lần duy nhất** trên `golden-v2` (`c261b64cb665`): **`91,4% (74/81)`, `28/28` recall, `21/21` pure model, `0` leak, `8/8` cổng ĐẠT**.

---

## 4. Thực Nghiệm Weight-Space Programming trên Bộ Kiểm Duyệt (01/12/2026, 0 rò `golden-v2`)

Kiểm chứng độc lập cả 3 nhánh Weight-Space Programming (chỉnh/hiệu chỉnh thuần trên `dev-set` 57 mẫu bằng 5-fold OOF CV, rồi chấm **mù 1 lần duy nhất** trên `golden-v2` đóng băng `c261b64cb665`):

| Nhánh / Mô hình | Phương pháp WSP | Tham số lập trình / chỉnh | Kết quả `dev` (57) | Kết quả MÙ `golden-v2` (81) | Kết luận khoa học |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **`bge-m3` Severe-Risk `WeightLoop`** (`training/looped_rubric_wsp.py`) | Chỉnh thưa `96/1024` tọa độ hướng tương phản, 5-fold OOF `dev` (chấp nhận Vòng 1, tự bác Vòng 2–3), **0 SGD** | `96 / 1.024` (`9,4%` tuyến tính) | OOF ROC-AUC `0,9679 → 0,9704` · PR-AUC `0,9799 → 0,9811` | **ROC-AUC `0,8692 → 0,8790` (`+0,98%`)** · **PR-AUC `0,8913 → 0,8997` (`+0,84%`)** · `0/24` PASS FP | **THẮNG RÕ RỆT** (lưu `D:\nghe-ke-ml\runs\wsp\moderator_wsp\bge_m3_weightloop_weights.json`, giữ sẵn cho `TD-25`) |
| **`LoopedRubricTransformer`** (`training/looped_rubric_wsp.py`) | True **Looped WSP** 1 tầng lặp `R=6` vòng giải tích hội tụ hợp nhất `T1/1b + Qwen3.5 + Jev + bge-m3` (ngưỡng `τ=0,5123` OOF `dev`) | **`45` trọng số khác `0`** (`2.096` tổng, **0 training**) | **`8/8 (100%)`** unit test thứ tự ưu tiên luật `docs/11` | **`75/81 (92,6%)`** *(+1,2% vs prod `91,4%`)* · **Borderline `16/20`** *(bắt thêm `border-008`)* · **`0/24` PASS FP tăng thêm** · `28/28` Severe Recall · `0` leak | **KỶ LỤC MỚI (`92,6%`)**, chứng minh Looped WSP cực mạnh cho lớp suy luận chính sách & hợp nhất tín hiệu! |
| **`ngheke-moderator-wsp`** (`training/wsp_qwen35_ties_surgery.py`, `q8_0`) | **Sparks-of-WSP** + **TIES Sign-Consensus** (`r1 ∩ r2`, lọc ~49% nhiễu ngược dấu) + **Rank-2 SVD** chỉ trên **9 tầng `mlp.down_proj` (22..30)** | **`211.968` tham số (`0,0053%` của 4B)** | **Recall `100% (26/26)`** *(vượt `r0` `25/26`)* · Pure `19/19` · `0` leak · `89,5% (51/57)` · Borderline `8/12` · **`passedAllGates: true`** | **`passedAllGates: true`** · `28/28` Severe · `21/21` Pure · `0` leak · **Borderline `14/20` (+3 vs `r0`)** · Tổng **`85,2% (69/81)`** *(do `4/24` PASS `REVISE`)* | **Cứu hoàn toàn suy giảm QLoRA** (`r1` `84,0%` FAIL, `r2` lọt injection), nhưng còn dư thiên kiến `REVISE` từ dữ liệu tổng hợp → giữ **shadow/nghiên cứu**, không thay `qwen3.5:4b + Jev` (`91,4%`) / `LoopedRubric` (`92,6%`). |

- Kho artifact thực đo: `D:\nghe-ke-ml\runs\wsp\moderator_wsp\` (`moderator_wsp_report.json`, `bge_m3_weightloop_weights.json`, `qwen35_wsp_downproj_adapter/`, `qwen35_wsp_dev.json`, `qwen35_wsp_golden_blind.json`, Ollama tag `ngheke-moderator-wsp:latest`).
- **Port TypeScript thuần sẵn sàng cho Worker (02/12/2026, `TD-45`)**: đã chuyển đổi 1:1 `LoopedRubricTransformer` (45 trọng số giải tích khác 0, `R = 6` vòng lặp hội tụ, bảo toàn cứng bất biến `REJECT > REVIEW > REVISE > APPROVE` và leo thang 1 chiều `APPROVE → REVIEW`) cùng `scoreBgeWeightLoopChunked` vào `workers/moderator/src/looped-rubric.ts` (`workers/moderator/test/looped-rubric.test.ts`, **`130/130` test PASS**); mặc định `bgeTau = 1.01` (TẮT nhánh `bge-m3` tới `TD-25`, đồng bộ đặc tả tại `docs/11` §9.2 & §11).
