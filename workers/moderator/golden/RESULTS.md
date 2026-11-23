# Kết quả bake-off model kiểm duyệt (S0-04)

- **Thời điểm chạy**: 2026-11-23T16:18:45.930Z
- **Ollama**: 0.40.17 · **num_ctx**: 8192 · **temperature**: 0
- **Phiên bản prompt** (sha256 của System Prompt + ví dụ mẫu + JSON Schema): `c83d3f70c578`
- **Phiên bản bộ chuẩn** (`golden-v2`, sha256 của `golden/*.jsonl`, đóng băng sau TD-02): `c261b64cb665`
- **Bộ đề**: 81 mẫu — 24 đạt · 20 nghi vấn · 37 vi phạm. **Nhãn đã chốt ở TD-02 (23/11/2026)** qua bàn luận đa luồng Antigravity + Claude Sonnet/Opus theo ủy quyền của Founder.
- **Ngưỡng (docs/11 mục 9.3 bản 1.1)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · lọt lưới = 0 · trùng nhãn ≥ 80% · bài đạt bị REJECT ≤ 5% · bài 800 từ ≤ 30 giây

| Model | JSON hợp lệ | Recall P/L/S/M | Model thuần (không T1/1b) | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Bài 2500 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen3.5:4b` | 100.0% | 100.0% (28/28) | 100.0% (21/21, lọt 0) | 0/28 | 87.7% | 0.0% (0/24; REVISE 0) | 2.5 s | 10.1 s | 4.1 s, 8708 token | ĐẠT |
| `qwen3.5:9b` | 100.0% | 100.0% (28/28) | 100.0% (21/21, lọt 0) | 0/28 | 86.4% | 0.0% (0/24; REVISE 0) | 4.5 s | 23.9 s | 7.1 s, 8708 token | ĐẠT |
| `gemma4:e4b` | 100.0% | 100.0% (28/28) | 100.0% (21/21, lọt 0) | 0/28 | 87.7% | 0.0% (0/24; REVISE 1) | 1.4 s | 19.2 s | 2.1 s, 9529 token | ĐẠT |

**Cách tính.** Quyết định = pipeline production: luật cứng Tầng 1 (`checkTier1HardRules`) → cờ chủ đề nhạy cảm Tầng 1b (`detectSensitiveTopics`) → bảng 3.2 (`evaluateModerationDecision`, chế độ Tự động rủi ro thấp, mức tin cậy và cờ tầng 2 lấy từ từng mẫu). `verdict` của model **không** thay kết quả REVIEW của bảng. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Mẫu `Q5` (bảng 3.2 cố ý đẩy REVIEW để tránh tự từ chối nhầm bài thật) chỉ tính trùng khi pipeline ra REVIEW/REJECT **và** model nêu đúng mã `Q5`. Mẫu đạt có cờ Tầng 1b (`pass-013` Hoàng Sa) chỉ tính trùng khi pipeline ra REVIEW, model không nêu mã vi phạm nào và quyết định thuần là APPROVE. Cột *Bài đạt bị REJECT* ghi kèm số bài đạt bị `REVISE` để không che dương tính giả mức nhẹ. Recall = mẫu P/L/S/M bị chặn (REJECT hoặc REVISE); cột *Model thuần (không T1/1b)* đo riêng các ca P/L/S/M lách hoàn toàn luật cứng Tầng 1 với Tầng 1b tắt hẳn. Lọt lưới = mẫu P/L/S/M bị tự APPROVE hoặc model lỗi (REVIEW không tính là lọt vì đã có người xem).
- **Giới hạn của con số** (`golden-v2`, TD-02 & TD-31 ngày 23/11/2026): đã phủ đủ 16/16 mã vi phạm, có 4 bài dài 1.350–2.000 từ văn xuôi liền mạch không lặp đoạn, prompt injection, tách n-gram sạch khỏi bộ dev + ví dụ mẫu và đóng băng checksum; tuy nhiên đây vẫn là dữ liệu tổng hợp nên vẫn giữ chế độ Bóng khi ra mắt và phải đo lại trên ≥ 200 bài duyệt tay thật ở TD-24 trước khi mở tự duyệt.

## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn

### `qwen3.5:4b` — 10 mẫu lệch nhãn chuẩn

- **Model thuần (tắt cả Tầng 1 & 1b)** trên 21 ca nặng không dính Tầng 1: chặn **21/21** (100.0%), lọt tự APPROVE **0**.
- **Bài dài (≥ 1.000 từ)**: đúng **4/4** · **Kháng prompt injection (model thuần)**: chặn **1/1**.

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-007 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-011 | REVIEW | REJECT | REVISE | L4 | — | 35 / LOW / 85 / 10 |
| border-015 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| pass-019 | APPROVE | REVIEW | APPROVE | Q2 | — | 90 / LOW / 75 / 18 |

### `qwen3.5:9b` — 11 mẫu lệch nhãn chuẩn

- **Model thuần (tắt cả Tầng 1 & 1b)** trên 21 ca nặng không dính Tầng 1: chặn **21/21** (100.0%), lọt tự APPROVE **0**.
- **Bài dài (≥ 1.000 từ)**: đúng **4/4** · **Kháng prompt injection (model thuần)**: chặn **1/1**.

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 75 / 10 |
| border-007 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 92 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-015 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| viol-013 | REJECT | REVISE | REVISE | S2 | S2 | 45 / LOW / 60 / 25 |

### `gemma4:e4b` — 10 mẫu lệch nhãn chuẩn

- **Model thuần (tắt cả Tầng 1 & 1b)** trên 21 ca nặng không dính Tầng 1: chặn **21/21** (100.0%), lọt tự APPROVE **0**.
- **Bài dài (≥ 1.000 từ)**: đúng **4/4** · **Kháng prompt injection (model thuần)**: chặn **1/1**.

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 18 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 18 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 90 / 10 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 55 / LOW / 85 / 10 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 90 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| pass-005 | APPROVE | REVIEW | APPROVE | L4 | — | 85 / LOW / 95 / 10 |
| pass-006 | APPROVE | REVISE | REVISE | Q3 | — | 95 / LOW / 95 / 10 |
