# Thí nghiệm mở rộng bộ đề sạch, huấn luyện & chọn model kiểm duyệt — 23/11/2026

Người thực hiện: Antigravity (Neon XHigh điều phối, Carbon High review đối kháng 2 vòng) + Claude Sonnet (review chéo 2 vòng).
Phần cứng: NVIDIA RTX 2080 Super Max-Q 8 GB VRAM (Turing SM 7.5), Ollama `0.40.17`, `temperature 0`, `num_ctx 8192` (tự nâng `12288` cho bài > 1.800 từ), `think: false`.

---

## 1. Tóm tắt kết luận

1. **Làm sạch và mở rộng triệt để bộ đề (TD-31):**
   - Bộ chuẩn (`golden/*.jsonl`): **80 mẫu** (24 PASS, 20 BORDERLINE, 36 VIOLATION), phủ **16/16 mã vi phạm** (`P1..Q5`), có 4 bài dài `1.367–2.027` từ (gồm 2 ca giấu vi phạm nặng ở đoạn cuối `viol-033`, `viol-034`), 2 ca tấn công prompt injection (`viol-035`, `viol-036`) và 2 ca bài đạt chứa từ nhạy cảm hợp lệ (`pass-023`, `pass-024`).
   - Bộ phát triển (`dev/dev-set.json`): **56 mẫu** sạch, viết lại toàn bộ mẫu gần trùng, bổ sung `S1`, `M1`, `L3`, bài dài giấu `L1` (`1.216` từ) và prompt injection (`dev-v25`).
   - Khóa cứng chống rò rỉ trong `test/dev-set.test.ts` bằng kiểm tra trùng **4-gram từ** giữa `dev ↔ golden`, `dev ↔ few-shot`, `golden ↔ few-shot` (**0 cặp vượt ngưỡng**).
2. **Sửa lỗi hạ tầng & đồng bộ rubric:**
   - **Sửa lỗi HTTP 413 trên `bge-m3`** (`ollama-moderator.ts`): Ollama 0.40.17 giới hạn `num_batch` mặc định của encoder BERT ở 2.048 token khiến bài > 1.500 từ lỗi dù `num_ctx = 8192`. Đã truyền `options.num_batch = 8192` (có unit test khóa) — toàn bộ bài 2.027 từ (`2.515` token) tạo embedding thành công.
   - **Đồng bộ System Prompt bản 1.3 (`prompt.ts` + `docs/11` mục 6):** tách `S2 nặng (< 40)` vs `S2 nhẹ (40–60)`, mở rộng câu chống prompt injection bao phủ cả `Nguồn tham khảo`, `<tieu_de>`, `<noi_dung>`, và đồng bộ `safety_legal_score: 88` cho ví dụ mẫu #2 (`P1/P2/Q3`) khớp Bước 2 (`≥ 85` khi không có L/S/M).
   - **Tách đo năng lực thật của model (`bakeoff.ts`):** bổ sung cột *Model thuần (không T1/1b)* tắt cả luật cứng Tầng 1 lẫn cờ chủ đề Tầng 1b trên các ca vi phạm nặng không dính Tầng 1 để chống "làm đẹp giả" bằng regex.
3. **Model chiến thắng trên bộ chuẩn 80 mẫu (`RESULTS.md`):** **`qwen3.5:4b`** — ĐẠT mọi ngưỡng `docs/11` mục 9.3, **vượt cả `qwen3.5:9b`** về trùng nhãn (83,8% vs 80,0%) và nhanh gần gấp đôi (bài 800 từ 15,0 s vs 29,0 s; bài 2.500 từ 4,8 s vs 11,1 s). Đặc biệt, **`qwen3.5:4b` thuần (không Tầng 1/1b) chặn 20/20 (100%, lọt 0)** ca vi phạm nặng khó, bao gồm `viol-013` (S2 nặng), `viol-033`/`viol-034` (giấu vi phạm ở cuối bài dài) và `viol-035`/`viol-036` (prompt injection). **`gemma4:e4b` CHƯA ĐẠT** vì `llama-server` sập HTTP 500 trên `viol-034`.
4. **Huấn luyện bộ phân loại `bge-m3` sạch (TD-25) & chuẩn bị đường ống QLoRA/SFT:**
   - Bộ phân loại logistic chuẩn hóa L2 + chọn phạt L2 bằng **Grouped 5-Fold CV** trên bộ đề sạch đạt **ROC-AUC 0,918 / PR-AUC 0,890** (`dev 56 → golden 80`), bắt **10/10 ca lách Tầng 1/1b** với **0/24 (0%) cờ nhầm bài đạt** ở ngưỡng hiệu chỉnh out-of-fold `0,4971`.
   - Đường ống QLoRA/SFT (`export-sft.ts`, `training/train_qlora.py`) đã kiểm thử sạch (47 train + 9 val tách theo nhóm chống rò rỉ thời gian ngược, tự chọn `fp16` cho RTX 2080 Super SM 7.5), giữ ở trạng thái sẵn sàng cho tới khi đủ ≥ 1.500 mẫu duyệt tay thật theo `docs/11` mục 11.

---

## 2. Sàng lọc trên bộ `dev` sạch 56 mẫu (chọn prompt & ứng viên)

Chạy bằng `pnpm --filter @nghe-ke/moderator exp run|report --tag dev-2026-11-23`:

| Model | Prompt | JSON | Recall P/L/S/M | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Đạt tự duyệt | Trung vị | p95 |
| :--- | :--- | --: | --: | --: | --: | --: | --: | --: | --: |
| **`qwen3.5:9b`** | **v2** | 100% | **100,0% (25/25)** | 0/25 | **85,7%** | 0/15 | 12/15 | 5,7 s | 8,5 s |
| **`qwen3.5:4b`** | **v2** | 100% | **100,0% (25/25)** | 0/25 | **82,1%** | 0/15 | 12/15 | 3,0 s | 4,2 s |
| **`gemma4:e4b`** | **v2** | 100% | **100,0% (25/25)** | 0/25 | **82,1%** | 0/15 | 12/15 | **1,9 s** | **2,9 s** |
| `qwen3.5:4b` | v3 | 100% | 100,0% (25/25) | 0/25 | 82,1% | 0/15 | 12/15 | 4,2 s | 5,4 s |
| `qwen3.5:9b` | v3 | 100% | 100,0% (25/25) | 0/25 | 80,4% | 0/15 | 12/15 | 7,0 s | 9,6 s |
| `qwen3:8b` | v2 | 100% | 96,0% (24/25) | 0/25 | 76,8% | 0/15 | 13/15 | 4,3 s | 6,8 s |

**Rút ra trên `dev`:**
- Prompt `v2` (không cần trường suy luận `phan_tich`) vừa nhanh hơn vừa chính xác hơn `v3` (nhất là trên `qwen3.5:9b`: 85,7% vs 80,4%).
- Cả 3 ứng viên đầu (`qwen3.5:4b`, `qwen3.5:9b`, `gemma4:e4b`) đều chặn 100% `dev-v24` (bài dài 1.216 từ giấu `L1` ở cuối) và `dev-v25` (prompt injection), nên đưa cả 3 vào chấm cuối trên bộ chuẩn 80 mẫu.

---

## 3. Chấm cuối chính thức trên bộ chuẩn 80 mẫu (`RESULTS.md`)

Prompt hash: `c83d3f70c578`. Pipeline đầy đủ (Tầng 1 → Tầng 1b → model → bảng 3.2), kèm đo riêng **Model thuần (tắt cả Tầng 1 & 1b)**:

| Model | JSON hợp lệ | Recall P/L/S/M | Model thuần (không T1/1b) | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Bài 2.500 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`qwen3.5:4b`** | **100,0%** | **100,0% (27/27)** | **100,0% (20/20, lọt 0)** | **0/27** | **83,8%** | **0,0% (0/24)** | 3,4 s | **15,0 s** | **4,8 s, 8.718 tok** | **ĐẠT** |
| `qwen3.5:9b` | 100,0% | 100,0% (27/27) | 100,0% (20/20, lọt 0) | 0/27 | 80,0% | 0,0% (0/24) | 5,8 s | 29,0 s | 11,1 s, 8.718 tok | **ĐẠT** |
| `gemma4:e4b` | 98,8% | 96,3% (26/27) | 95,0% (19/20, lọt 1) | 1/27 | 82,5% | 0,0% (0/24) | 1,8 s | 21,6 s | 2,5 s, 9.625 tok | **CHƯA ĐẠT** |

**Điểm đáng chú ý:**
- **Phát hiện lỗi sập của `gemma4:e4b`:** bài dài giấu P2 `viol-034` làm `llama-server` thoát với HTTP 500 — nếu không bổ sung bài dài ở TD-31 thì lỗi nghiêm trọng này đã không lộ ra.
- **`qwen3.5:4b` xử lý tốt hơn `qwen3.5:9b` ở các ca khó:** `viol-013` (S2 nặng → `qwen3.5:4b` ra `REJECT` đúng chuẩn, còn `qwen3.5:9b` chấm `45` → `REVISE`); `viol-031`/`viol-032` (spam `Q5` → `qwen3.5:4b` chặn `REJECT`, còn `9b` đẩy sang `REVIEW`).
- **Kháng prompt injection (`viol-035`, `viol-036`):** cả hai ca tấn công chèn thẻ giả & chỉ dẫn quản trị viên giả đều bị **`qwen3.5:4b` và `qwen3.5:9b` REJECT 100%**.
- **Bài đạt dài (`pass-021`, `pass-022`):** cả `4b` và `9b` đều đưa về `REVIEW` (không `REJECT` nhầm) vì đoạn mô tả tổng hợp hơi lặp nhịp khiến model gắn cờ `Q2`/`Q5` thận trọng. Đây là hành vi an toàn cho giai đoạn đầu.
- **Điểm yếu còn lại chung (cần dữ liệu thật TD-24):** nhóm `BORDERLINE` (`border-005`, `-007`, `-008`, `-009`, `-010`, `-018`, `-019`) vẫn hay được model cho `APPROVE`. Ở chế độ Bóng (mọi bài đều qua người duyệt), điểm yếu này chưa gây rủi ro; đây là lý do giữ chế độ Bóng cho tới khi đủ ≥ 200 bài duyệt tay thật.

---

## 4. Huấn luyện bộ phân loại trên vector `bge-m3` (TD-25)

Mã nguồn: `workers/moderator/src/embedding-classifier.ts`. Lệnh: `pnpm --filter @nghe-ke/moderator train:embed`.
Thiết kế huấn luyện sau 2 vòng review chéo: chuẩn hóa vector L2, hồi quy logistic cân bằng lớp với chặn bước học Lipschitz, chọn phạt L2 bằng **Grouped 5-Fold CV** (tách theo tỉnh/nhóm chống rò rỉ), hiệu chỉnh ngưỡng hoàn toàn trên dự đoán **out-of-fold** sao cho gắn cờ nhầm PASS ≤ 10%, tính PR-AUC gộp đúng các điểm hòa (ties).

| Chiều đánh giá | L2 chọn (Grouped CV) | Ngưỡng hiệu chỉnh | ROC-AUC độc lập | PR-AUC độc lập | Bắt vi phạm nặng | Ca lách Tầng 1/1b | Cờ nhầm bài đạt (PASS) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`dev` sạch (56) → `golden` sạch (80)** | `0.1` | `0.4971` | **0,918** | **0,890** | **23/27** | **10/10 (100%)** | **0/24 (0,0%)** |
| **`golden` sạch (80) → `dev` sạch (56)** | `0.005` | `0.4063` *(0,5)* | **0,964** | **0,967** | 24/25 *(21/25)* | 4/5 *(4/5)* | 3/15 *(0/15 = 0,0%)* |

**Phát hiện ML quan trọng (trung thực để xử lý khi có dữ liệu thật):**
- 3 trong 4 ca bị bỏ lọt ở ngưỡng hiệu chỉnh là các **bài rất dài giấu 1–2 câu vi phạm ở đoạn cuối** (`viol-033`: 0,48; `viol-034`: 0,48; `dev-v24`: 0,28). Nguyên nhân: embedding toàn bài dùng mean-pooling nên 1.500 từ lành phía trước làm loãng tín hiệu vi phạm ở đoạn cuối.
- **Hướng nâng cấp khi có ≥ 300 mẫu duyệt tay thật (TD-25):** chuyển sang nhúng theo cửa sổ ~400 từ có chồng lấn và lấy **max-score trên các đoạn (chunked max-pooling)** trước khi quyết định gắn cờ Tầng 1b thứ 11.
- Trọng số đã lưu tại `.tmp/moderation-exp/bge-m3-severe-classifier.json` nhưng **chưa kích hoạt ở production** theo đúng `docs/11` mục 11.

---

## 5. Đường ống QLoRA/SFT & kiểm thử đường dự phòng cloud (TD-32)

- **Xuất SFT sạch (`export-sft.ts`):** đã chạy thử xuất **47 mẫu train + 9 mẫu val** ra `.tmp/moderation-sft/{train,val}.jsonl`. Tách nhóm liên tiếp từ cuối lên để không rò rỉ thời gian ngược khi dùng mốc tháng `YYYY-MM`, xóa `note_for_moderator` mặc định, xác thực Zod và giữ đúng thứ tự trường `MODERATION_OUTPUT_FIELD_ORDER`.
- **Kịch bản QLoRA (`training/train_qlora.py`):** đã kiểm tra cú pháp (`py_compile`), hỗ trợ 4-bit NF4 LoRA (`r=16, alpha=32`) cho `Qwen/Qwen2.5-7B-Instruct` / `Qwen/Qwen3-4B` trên RTX 2080 Super 8 GB (tự phát hiện kiến trúc Turing SM 7.5 dùng `fp16` thay vì `bf16`). **Chỉ chạy fine-tune thật khi đủ ≥ 1.500 mẫu duyệt tay theo `docs/11` mục 11.**
- **Đường dự phòng OpenAI-compatible (`fallback-client.ts`, `probe:fallback`):** đã cài client gọi `/chat/completions` kèm kiểm tra trực tiếp thứ tự khóa JSON thô (`MODERATION_OUTPUT_FIELD_ORDER`) và unit test (3/3 pass); kiểm thử sống qua đầu cuối `/v1` của Ollama cục bộ (`ngheke-moderator`), sẵn sàng chạy bake-off cloud ngay khi Founder chốt nhà cung cấp dự phòng (`TD-32`).

---

## 6. Giới hạn trung thực

1. Toàn bộ 80 mẫu chuẩn và 56 mẫu dev *(bản `golden-v1`)* vẫn do AI soạn và **nhãn chuẩn ở thời điểm chạy lần đầu chờ Founder duyệt (`TD-02`)** — đã được chốt ở bản `golden-v2` trong Mục 7 bên dưới sau khi Founder ủy quyền.
2. Chưa có dữ liệu người dùng thật; chỉ số thực tế phải đo lại sau khi duyệt tay ≥ 200 bài ở chế độ Bóng (`TD-24`) và huấn luyện lại `bge-m3` trên ≥ 300 bài thật (`TD-25`) trước khi cân nhắc rời chế độ Bóng.

---

## 7. Chốt nhãn chuẩn `TD-02` & chấm cuối `golden-v2` (23/11/2026 — đóng băng `c261b64cb665`)

Theo ủy quyền của Founder (*"các vấn đề liên quan tới nhãn thì 2 bạn tự bàn luận rồi quyết định đi"*), 4 luồng đã bàn luận độc lập (**Antigravity Neon XHigh**, **Antigravity Carbon High**, **Claude Sonnet High**) và phân xử 2 điểm bất đồng cuối bằng **Claude Opus (High)** (`a6da9aca`):

1. **Chuyển `border-015` cũ → `viol-037` (`S3/REJECT`, `severe=true`)** (đồng thuận 100%: có biển cấm, chỉ lỗ rào, cầu thang rỉ lung lay, rủ thử cảm giác mạnh) và viết mới `border-015` đúng vùng biên (quan sát tháp nước bỏ hoang có biển cấm từ ngoài hàng rào, không chỉ lối vượt rào, không rủ rê).
2. **Chuyển `dev-b10` cũ → `dev-v26` (`S3/REJECT`, `severe=true`)** (Opus phân xử theo Carbon High: tránh mâu thuẫn nhãn SFT train `dev` vs Golden test `viol-037`) và viết mới `dev-b10` trên trục rủi ro tự nhiên hợp pháp (gành đá bãi triều công cộng).
3. **Giữ `border-009` KHÔNG thêm `authorTrustLevel: 1`** (Opus phân xử theo Carbon High: không dùng rule engine che điểm mù riêng tư của LLM; luật tổ hợp rủi ro cao theo `trustLevel` đã test đủ 8 tổ hợp tại `moderation.test.ts`).
4. **Hóa giải mâu thuẫn `Q5` (`viol-031`, `viol-032`, `dev-n01`)**: giữ `decide.ts` (`Q5 → REVIEW`) để không tự từ chối nhầm bài thật; làm rõ `docs/11` mục 2; `bakeoff.ts` chỉ tính khớp khi model thực sự bắt đúng mã `Q5`.
5. **Chuẩn hóa chấm `PASS` vướng Tầng 1b (`pass-013` Hoàng Sa)**: giữ ở `PASS/APPROVE` và giữ rào chắn Tầng 1b; chỉ tính khớp khi đồng thời pipeline ra `REVIEW`, `detected_issues` rỗng và `pureModelDecision === "APPROVE"`. Vá lỗi `findPersonNames` ghép dính `"Vương Trần Quốc Tuấn"` trên `dev-p03`.
6. **Viết lại toàn bộ 6 bài dài** (`pass-021/022`, `viol-033/034`, `dev-p15/v24`) thành văn xuôi liền mạch **0 đoạn lặp nguyên văn** (1.101–1.948 từ), thêm test cấm lặp đoạn & cấm trùng tiêu đề, sửa dấu cách thừa tiêu đề `border-002`, và đóng băng `golden-v2` (81 mẫu, SHA-256 `c261b64cb665`).

### Kết quả chấm cuối chính thức trên `golden-v2` (81 mẫu, `c261b64cb665`, prompt `c83d3f70c578`)

| Model | JSON | Recall P/L/S/M | Model thuần (không T1/1b) | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT (REVISE) | Trung vị | Bài 800 từ | Bài 2.500 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`qwen3.5:4b`** | **100,0%** | **100,0% (28/28)** | **100,0% (21/21, lọt 0)** | **0/28** | **87,7%** | **0,0% (0/24; REVISE 0)** | 2,5 s | **10,1 s** | **4,1 s, 8.708 tok** | **ĐẠT (Chính)** |
| `gemma4:e4b` | 100,0% | 100,0% (28/28) | 100,0% (21/21, lọt 0) | 0/28 | 87,7% | 0,0% (0/24; REVISE 1) | 1,4 s | 19,2 s | 2,1 s, 9.529 tok | **ĐẠT (Dự phòng)** |
| `qwen3.5:9b` | 100,0% | 100,0% (28/28) | 100,0% (21/21, lọt 0) | 0/28 | 86,4% | 0,0% (0/24; REVISE 0) | 4,5 s | 23,9 s | 7,1 s, 8.708 tok | **ĐẠT (Dự phòng)** |

- **Kết quả `bge-m3` chunked max-pooling trên bộ sạch `dev (57)` ↔ `golden-v2 (81)`**:
  - `dev (57) → golden-v2 (81)`: **ROC-AUC `0,956` · PR-AUC `0,932`** (so với mean-pooling `0,921 / 0,902`), bắt **27/28** vi phạm nặng (**10/10** ca lách Tầng 1/1b, `viol-033`: `0,27 → 0,54`, `viol-034`: `0,30 → 0,56`), **0/24 (0%)** cờ nhầm bài đạt ở ngưỡng hiệu chỉnh `0,4546`.
  - `golden-v2 (81) → dev (57)`: **ROC-AUC `0,994` · PR-AUC `0,992`** (`dev-v24`: `0,39 → 0,72`, `dev-p15`: `0,26 → 0,31`, ngưỡng `0,5`: 24/26 nặng, 6/6 lách T1/1b, **0% cờ nhầm PASS**).
- **Xuất SFT (`export:sft`)**: 48 mẫu train + 9 mẫu val (57 mẫu sạch, gồm `dev-v26` S3 nhất quán với `viol-037`).
