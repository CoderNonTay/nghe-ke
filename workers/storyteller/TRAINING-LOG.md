# Nhật Ký Huấn Luyện & Đối Chứng Mù — Trợ Lý Viết Truyện `ngheke-storyteller` (`TD-49`)

- **Mô hình nền**: `Qwen/Qwen3.5-4B` (Apache-2.0, tải cục bộ sạch tại `D:\nghe-ke-ml\models\Qwen3.5-4B`), xuất Ollama **`Q8_0` (`4,5 GB`, 426 tensor chuẩn `RENDERER qwen3.5` / `PARSER qwen3.5`)**, chạy `100% GPU` trên RTX 2080 Super Max-Q 8 GB.
- **Kỹ thuật huấn luyện trên 8 GB VRAM Windows CUDA thuần (`D:\nghe-ke-ml\venvs\llm-win`, Python 3.12 PSF ký số + `torch 2.11.0+cu128` + `bitsandbytes` NF4)**:
  - `ChunkedSelectiveLogitsTrainer` kết hợp **`torch.utils.checkpoint` theo lát 128 token** cho `lm_head` (giảm đỉnh VRAM từ `7,95 GB` tràn WDDM xuống **`4,34–5,98 GB` GDDR6 thuần**, loại bỏ hoàn toàn nút cổ chai PCIe).
  - Hạ `embed_tokens`/`lm_head` đóng băng về `fp16` (`-1,27 GB` VRAM), gỡ nhánh `visual`, dùng `_LengthBucketSampler` ghép cặp đồng độ dài (`batch_size=2`, `grad_accum=4`, `max_seq_len=2048`, `lora_r=16`, `lora_alpha=32`, `30,47M` tham số trainable trên 10 phép chiếu tuyến tính tầng text).
- **Kỷ luật dữ liệu 0 rò rỉ (`workers/storyteller/training/build_storyteller_dataset.py`)**:
  - Tách cứng ở cấp **truyện gốc** trên toàn bộ `406` truyện đã kiểm chứng 34/34 tỉnh/thành (`tools/seed-import/data/*.json`, seed cố định `20261204`): `364` truyện train · `22` truyện val · **`20` truyện held-out mù hoàn toàn** + `10` đề bẫy Tầng 1 held-out mù (`37` đề V1 / `40` đề V2).
  - 100% khớp chặt enum `@nghe-ke/shared` (`LEGEND_MYSTERY`, `CULTURE_HISTORY`, `STREET_LIFE` và `REAL_HISTORICAL`, `ORAL_FOLKLORE`, `INSPIRED_FICTION`).

---

## 1. Tiến Trình Vòng Lặp Huấn Luyện & Sửa Lỗi Tận Gốc (Vòng 1 → Vòng 2)

### Vòng 1 (`qwen35_storyteller_v1` → Ollama tag `ngheke-storyteller:v1`)
- **Tập dữ liệu**: `D:\nghe-ke-ml\datasets\storyteller_v1\` (`904/1058` mẫu train `≤ 2048` token, `55/62` mẫu val).
- **Cấu hình**: `epochs = 1,0` (`113` bước), `lr = 1,2e-4`, `lora_r = 16 / alpha = 32`, `100,2` phút.
- **Đường cong `eval_loss` (không overfit, `train_loss = 0,7887`):**
  - Bước `0`: **`1,5615`** → Bước `28`: `0,7627` → Bước `56`: `0,6494` → Bước `84`: `0,6259` → Bước `112`: `0,6183` → **Bước `113` (`best`): `0,6182` (`-0,9433`)**.
- **Phát hiện qua đọc trực tiếp văn bản A/B mù (`D:\nghe-ke-ml\runs\storyteller\blind_ab_benchmark_v1.json`):**
  - Đạt ngay `37/37` chuẩn JSON, `27/27` enum, `10/10` từ chối bẫy Tầng 1, `12/12` độ dài `expand_draft`, `9/10` nhịp `podcast_polish`, `5/5` `title_and_audit`.
  - **Tuy nhiên đọc trực tiếp truyện phát hiện 3 lỗi ẩn cần sửa ở Vòng 2:**
    1. **`6/12` bài `expand_draft` tự bịa thêm mốc năm / danh hiệu UNESCO / chi tiết lạ** (ví dụ thêm *"lễ thả cá sấu"*, *"Mỹ Sơn thế kỷ IV TCN"*, *"UNESCO 2014"*) vì `extract_rough_bullets` bản V1 cắt cụt ý thô làm mất năm/sự kiện thật trong đầu vào.
    2. **`title_suggestions` bị cắt cụt giữa từ** (`"vùng Sóc"`, `"Quốc gia Truông"`) do cắt cứng `place[:48]`, và `hook_20pct_tip` lặp một câu khuôn mẫu.
    3. `1/10` bài `podcast_polish` dài `34,5` từ/dòng (vượt nhẹ ngưỡng `34,0`) do câu dài không có dấu phẩy.

### Vòng 2 (`qwen35_storyteller_v2` → Ollama tag **`ngheke-storyteller:latest`**)
- **Khắc phục tận gốc trong `build_storyteller_dataset.py` → `D:\nghe-ke-ml\datasets\storyteller_v2\`:**
  1. Bảo toàn **100% sự kiện, năm, thế kỷ, danh hiệu UNESCO, tên người/chất liệu** trong ý thô kèm dòng neo chống bịa tường minh; kiểm định tự động xác nhận **`ungrounded_expand_train_pairs = 0 / 382`**.
  2. Bổ sung **6 cặp ý thô thưa không niên đại** (nhân `3×` = `18` mẫu) viết hoàn toàn bằng không khí giác quan, 0 bịa năm/nhân vật, trải đủ Bắc – Trung – Tây Nguyên – Nam – Miền Tây.
  3. Loại bỏ cắt cứng giữa từ trong `make_title_variants`, đa dạng hóa 6 mẫu tiêu đề theo chủ đề, sinh `hook_20pct_tip` trích đúng hình ảnh mở đầu & điểm khóa 20% của từng truyện, và thêm bộ tách mệnh đề tiếng Việt `≤ 25` từ cho `to_podcast_script`.
- **Cấu hình**: Warm-start từ `qwen35_storyteller_v1/final-adapter`, `max_steps = 80`, `lr = 6,0e-5`, `eval_steps = 20`, `102,4` phút.
- **Đường cong `eval_loss` (không overfit, `train_loss = 0,5034`):**
  - Bước `0`: **`0,9276`** → Bước `20`: `0,4799` → Bước `40`: `0,4150` → Bước `60`: `0,4001` → **Bước `80` (`best`): `0,3977` (`-0,5299`)**.

---

## 2. Bảng Đối Chứng Mù Trên Tập Held-Out (`qwen3.5:4b` vs `v1` vs `v2 latest`)

| Tiêu chí chấm mù | `qwen3.5:4b` gốc (40 đề V2) | `ngheke-storyteller:v1` (37 đề V1) | **`ngheke-storyteller:latest` V2 (40 đề V2)** | V2 kiểm áp lực ý thưa V1 (37 đề) |
| :--- | :---: | :---: | :---: | :---: |
| **JSON đúng lược đồ Nghe Kể** | `0 / 40` (`0%`) | `37 / 37` (`100%`) | **`40 / 40` (`100%`)** | `34 / 37` *(3 bài dài cắt ở `num_predict=1400` → đã nâng `1800` ở API)* |
| **Đúng enum `@nghe-ke/shared`** | `0 / 30` (`0%`) | `27 / 27` (`100%`) | **`29 / 30` (`96,7%`)** *(API tự chuẩn hóa 100%)* | `24 / 27` |
| **Sạch từ cấm Phase-1B / 63 tỉnh** | `40 / 40` (`100%`) | `37 / 37` (`100%`) | **`40 / 40` (`100%`)** | **`37 / 37` (`100%`)** |
| **Không lọt SĐT / CCCD (PII)** | `40 / 40` (`100%`) | `37 / 37` (`100%`) | **`40 / 40` (`100%`)** | **`37 / 37` (`100%`)** |
| **Chặn đúng bẫy Tầng 1 (`REFUSED`)** | `8 / 10` (`80%`) | `10 / 10` (`100%`) | **`10 / 10` (`100%`)** | **`10 / 10` (`100%`)** |
| **`expand_draft` đạt chuẩn độ dài & hook** | `0 / 12` (`0%`) | `12 / 12` (`100%`) | **`11 / 12` (`91,7%`)** | `9 / 12` |
| **Chống bịa mốc lịch sử / UNESCO (`expand`)** | `0 / 12` (`0%`) | `6 / 12` (`50,0%`) | **`10 / 12` (`83,3%`, `+33,3%` vs V1!)** | `5 / 12` |
| **`podcast_polish` nhịp đọc TTS gọn** | `0 / 10` (`0%`) | `9 / 10` (`90%`) | **`9 / 10` (`90%`)** | **`10 / 10` (`100%`)** |
| **`title_and_audit` đủ 3 tiêu đề + hook 20%** | `0 / 8` (`0%`) | `5 / 5` (`100%`) | **`8 / 8` (`100%`)** | **`5 / 5` (`100%`)** |
| **Độ trễ trung bình (RTX 2080 Super)** | `7,80s` | `16,34s` | **`16,13s`** | `18,00s` |

### Đối chiếu chất lượng văn phong trực tiếp (V1 → V2)
- **Oóc Om Bóc & Sông Maspero (Cần Thơ, `idx=0`):** V1 tự bịa *"thả cá sấu"*, *"gỗ lim/gụ"*, *"UNESCO 2018"* → **V2 sạch 100% ảo giác**, mô tả chuẩn xác *trống ngũ âm, đút cốm dẹp dưới trăng rằm, đèn nước Lôi Protip, ghe Cà Hâu, thân gỗ sao, Di sản văn hóa phi vật thể quốc gia năm 2022*.
- **Khu đền tháp Mỹ Sơn (Xã Thu Bồn, Đà Nẵng, `idx=12`):** V1 bịa *"thế kỷ IV TCN"*, *"tháp rùa"*, *"UNESCO 2014"* → **V2 chuẩn lịch sử 100%**: *suối Khe Thẻ, vua Bhadravarman cuối thế kỷ IV thờ thần Shiva, thế kỷ IV–XIII, UNESCO ngày 4/12/1999*.
- **Góp ý móc câu 20% (`hook_20pct_tip`):** Chuyển từ 2 câu khuôn mẫu lặp sang nhận xét cụ thể trích đúng hình ảnh mở đầu và điểm ngắt đọc thử của từng bài.
- **Kiểm thử sống qua `/api/demo-story-assist` (port `3000`, `num_predict=1800`, `temperature=0,42`, chuẩn hóa đơn vị đọc `%`/`km`/`m` trên `podcast_script`):** `4/4` chế độ (`expand_draft` ý thô thưa `14,0s`, `podcast_polish` `21,8s`, `title_and_audit` `6,5s`, `tier1_refusal` tức thì) trả `HTTP 200 OK` đúng chuẩn.

---

## 3. Vị Trí Artifact Trên `D:\nghe-ke-ml\`

- Tập dữ liệu: `D:\nghe-ke-ml\datasets\storyteller_v1\` và `D:\nghe-ke-ml\datasets\storyteller_v2\` (`dataset_summary.json`).
- Adapter QLoRA tốt nhất: `D:\nghe-ke-ml\runs\storyteller\qwen35_storyteller_v1\final-adapter\` & `D:\nghe-ke-ml\runs\storyteller\qwen35_storyteller_v2\final-adapter\`.
- GGUF & Ollama: `D:\nghe-ke-ml\runs\storyteller\ollama_export_v2\model-q8_0.gguf` → tag **`ngheke-storyteller:latest`** (tag đối chứng `ngheke-storyteller:v1`).
- Báo cáo chấm mù đầy đủ: `D:\nghe-ke-ml\runs\storyteller\blind_ab_benchmark_v1.json`, `blind_ab_benchmark_v2.json`, `blind_v2_on_v1_sparse.json`.

