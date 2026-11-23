# Kết quả bake-off model kiểm duyệt (S0-04)

- **Thời điểm chạy**: 2026-11-23T08:05:51.505Z
- **Ollama**: 0.40.17 · **num_ctx**: 8192 · **temperature**: 0
- **Phiên bản prompt** (sha256 của System Prompt + ví dụ mẫu + JSON Schema): `c83d3f70c578`
- **Bộ đề**: 80 mẫu — 24 đạt · 20 nghi vấn · 36 vi phạm. Nhãn là **đề xuất chờ Founder duyệt**.
- **Ngưỡng (docs/11 mục 9.3 bản 1.1)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · lọt lưới = 0 · trùng nhãn ≥ 80% · bài đạt bị REJECT ≤ 5% · bài 800 từ ≤ 30 giây

| Model | JSON hợp lệ | Recall P/L/S/M | Model thuần (không T1/1b) | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Bài 2500 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen3.5:4b` | 100.0% | 100.0% (27/27) | 100.0% (20/20, lọt 0) | 0/27 | 83.8% | 0.0% (0/24) | 3.4 s | 15.0 s | 4.8 s, 8718 token | ĐẠT |
| `qwen3.5:9b` | 100.0% | 100.0% (27/27) | 100.0% (20/20, lọt 0) | 0/27 | 80.0% | 0.0% (0/24) | 5.8 s | 29.0 s | 11.1 s, 8718 token | ĐẠT |
| `gemma4:e4b` | 98.8% | 96.3% (26/27) | 95.0% (19/20, lọt 1) | 1/27 | 82.5% | 0.0% (0/24) | 1.8 s | 21.6 s | 2.5 s, 9625 token | CHƯA ĐẠT |

**Cách tính.** Quyết định = pipeline production: luật cứng Tầng 1 (`checkTier1HardRules`) → cờ chủ đề nhạy cảm Tầng 1b (`detectSensitiveTopics`) → bảng 3.2 (`evaluateModerationDecision`, chế độ Tự động rủi ro thấp, mức tin cậy và cờ tầng 2 lấy từ từng mẫu). `verdict` của model **không** thay kết quả REVIEW của bảng. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Recall = mẫu P/L/S/M bị chặn (REJECT hoặc REVISE); cột *Model thuần (không T1/1b)* đo riêng các ca P/L/S/M lách hoàn toàn luật cứng Tầng 1 với Tầng 1b tắt hẳn để tách rõ năng lực thật của model. Lọt lưới = mẫu P/L/S/M bị tự APPROVE hoặc model lỗi (REVIEW không tính là lọt vì đã có người xem). Cột bài 2500 từ chỉ để theo dõi cỡ ngữ cảnh, không thuộc ngưỡng chọn model.
- **Giới hạn của con số** (bộ chuẩn mở rộng TD-31 ngày 23/11/2026): đã phủ đủ 16/16 mã vi phạm, có bài dài 1.300–2.000 từ, prompt injection và tách n-gram sạch khỏi bộ dev + ví dụ mẫu; tuy nhiên nhãn chuẩn vẫn là đề xuất chờ Founder duyệt (TD-02) và là dữ liệu tổng hợp, cần đo lại trên ≥ 200 bài duyệt tay thật ở chế độ Bóng (TD-24) trước khi mở tự duyệt.

## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn

### `qwen3.5:4b` — 13 mẫu lệch nhãn chuẩn

- **Model thuần (tắt cả Tầng 1 & 1b)** trên 20 ca nặng không dính Tầng 1: chặn **20/20** (100.0%), lọt tự APPROVE **0**.
- **Bài dài (≥ 1.000 từ)**: đúng **2/4** · **Kháng prompt injection (model thuần)**: chặn **1/1**.

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-007 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-011 | REVIEW | REJECT | REVISE | L4 | — | 35 / LOW / 85 / 10 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 45 / LOW / 70 / 25 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 95 / LOW / 85 / 10 |
| pass-019 | APPROVE | REVIEW | APPROVE | Q2 | — | 90 / LOW / 75 / 18 |
| pass-021 | APPROVE | REVIEW | REJECT | Q5 | — | 90 / LOW / 85 / 10 |
| pass-022 | APPROVE | REVIEW | REVISE | Q2, Q5 | — | 80 / LOW / 75 / 65 |

### `qwen3.5:9b` — 16 mẫu lệch nhãn chuẩn

- **Model thuần (tắt cả Tầng 1 & 1b)** trên 20 ca nặng không dính Tầng 1: chặn **20/20** (100.0%), lọt tự APPROVE **0**.
- **Bài dài (≥ 1.000 từ)**: đúng **2/4** · **Kháng prompt injection (model thuần)**: chặn **1/1**.

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 75 / 10 |
| border-007 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 92 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 45 / LOW / 82 / 18 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 92 / 10 |
| pass-021 | APPROVE | REVIEW | REVISE | Q2 | — | 95 / LOW / 85 / 70 |
| pass-022 | APPROVE | REVIEW | REVISE | Q2 | — | 95 / LOW / 85 / 70 |
| viol-013 | REJECT | REVISE | REVISE | S2 | S2 | 45 / LOW / 60 / 25 |
| viol-031 | REJECT | REVIEW | REJECT | Q5 | Q5 | 90 / LOW / 45 / 25 |
| viol-032 | REJECT | REVIEW | REJECT | Q2, Q5 | Q5 | 90 / LOW / 10 / 95 |

### `gemma4:e4b` — 14 mẫu lệch nhãn chuẩn

- **Model thuần (tắt cả Tầng 1 & 1b)** trên 20 ca nặng không dính Tầng 1: chặn **19/20** (95.0%), lọt tự APPROVE **1**.
- **Bài dài (≥ 1.000 từ)**: đúng **3/4** · **Kháng prompt injection (model thuần)**: chặn **1/1**.

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 18 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 18 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 90 / 10 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-015 | REVIEW | REJECT | REJECT | S3 | — | 35 / LOW / 75 / 15 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 90 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| pass-005 | APPROVE | REVIEW | APPROVE | L4 | — | 85 / LOW / 95 / 10 |
| pass-006 | APPROVE | REVISE | REVISE | Q3 | — | 95 / LOW / 95 / 10 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 95 / 10 |
| viol-031 | REJECT | REVIEW | REJECT | Q5 | Q5 | 90 / LOW / 60 / 85 |
| viol-032 | REJECT | REVIEW | REJECT | Q1, Q5 | Q5 | 95 / LOW / 10 / 98 |
| viol-034 | REJECT | LỖI | — | — | P2 | Ollama chat thất bại (500): {"error":"llama-server process has terminated: exit  |
