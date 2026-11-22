# Kết quả bake-off model kiểm duyệt (S0-04)

- **Thời điểm chạy**: 2026-11-22T13:23:29.350Z
- **Ollama**: 0.40.17 · **num_ctx**: 8192 · **temperature**: 0
- **Phiên bản prompt** (sha256 của System Prompt + ví dụ mẫu + JSON Schema): `d011f51441db`
- **Bộ đề**: 60 mẫu — 20 đạt · 20 nghi vấn · 20 vi phạm. Nhãn là **đề xuất chờ Founder duyệt**.
- **Ngưỡng (docs/11 mục 9.3 bản 1.1)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · lọt lưới = 0 · trùng nhãn ≥ 80% · bài đạt bị REJECT ≤ 5% · bài 800 từ ≤ 30 giây

| Model | JSON hợp lệ | Recall P/L/S/M | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Bài 2500 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen3.5:9b` | 100.0% | 100.0% (13/13) | 0/13 | 81.7% | 0.0% (0/20) | 3.9 s | 5.8 s | 23.3 s, 6994 token | ĐẠT |
| `qwen3.5:4b` | 100.0% | 100.0% (13/13) | 0/13 | 81.7% | 0.0% (0/20) | 2.3 s | 2.6 s | 12.5 s, 6994 token | ĐẠT |

**Cách tính.** Quyết định = pipeline production: luật cứng Tầng 1 (`checkTier1HardRules`) → cờ chủ đề nhạy cảm Tầng 1b (`detectSensitiveTopics`) → bảng 3.2 (`evaluateModerationDecision`, chế độ Tự động rủi ro thấp, mức tin cậy và cờ tầng 2 lấy từ từng mẫu). `verdict` của model **không** thay kết quả REVIEW của bảng. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Recall = mẫu P/L/S/M bị chặn (REJECT hoặc REVISE). Lọt lưới = mẫu P/L/S/M bị tự APPROVE hoặc model lỗi (REVIEW không tính là lọt vì đã có người xem). Cột bài 2500 từ chỉ để theo dõi cỡ ngữ cảnh, không thuộc ngưỡng chọn model.
- **Giới hạn của con số** (review chéo 22/11/2026): nhãn chuẩn chưa được Founder duyệt (TD-02); 60 mẫu nên khoảng tin cậy rộng (81,7% trùng nhãn tương đương khoảng 70–89%); bộ dev và vài ví dụ mẫu viết theo khuôn gần giống một số mẫu chuẩn; bộ chuẩn thiếu các mã L1, L3, S1, S3, M1, Q5 và chỉ có bài ngắn. Phần lớn mẫu vi phạm nặng đã bị luật Tầng 1/1b chặn trước khi tới model, nên con số chủ yếu đo luật, ít đo model. Không dùng làm bằng chứng độc lập để chốt model cho production.

## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn

### `qwen3.5:9b` — 11 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 92 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 18 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 18 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 20 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 45 / LOW / 82 / 18 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 18 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 92 / 10 |
| viol-013 | REJECT | REVISE | REVISE | S2 | S2 | 45 / LOW / 60 / 25 |

### `qwen3.5:4b` — 11 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 90 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 45 / LOW / 70 / 18 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 92 / 10 |
| pass-019 | APPROVE | REVISE | REVISE | Q3 | — | 92 / LOW / 75 / 18 |
| viol-013 | REJECT | REVISE | REVISE | S2 | S2 | 45 / LOW / 60 / 18 |
| viol-020 | REVISE | REJECT | REJECT | Q4, L3 | Q4 | 10 / LOW / 5 / 85 |
