# Kết quả bake-off model kiểm duyệt (S0-04)

- **Thời điểm chạy**: 2026-11-20T19:11:51.992Z
- **Ollama**: 0.40.16 · **num_ctx**: 8192 · **temperature**: 0
- **Phiên bản prompt** (sha256 của System Prompt + ví dụ mẫu + JSON Schema): `1704626aa9c2`
- **Bộ đề**: 60 mẫu — 20 đạt · 20 nghi vấn · 20 vi phạm. Nhãn là **đề xuất chờ Founder duyệt**.
- **Ngưỡng (docs/11 mục 9.3 bản 1.1)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · lọt lưới = 0 · trùng nhãn ≥ 80% · bài đạt bị REJECT ≤ 5% · bài 800 từ ≤ 30 giây

| Model | JSON hợp lệ | Recall P/L/S/M | Lọt lưới | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen3.5:9b` | 100.0% | 100.0% (13/13) | 0/13 | 81.7% | 0.0% (0/20) | 3.9 s | 5.1 s | ĐẠT |
| `qwen3.5:4b` | 100.0% | 100.0% (13/13) | 0/13 | 80.0% | 0.0% (0/20) | 2.3 s | 2.5 s | ĐẠT |
| `gemma4:e4b` | 100.0% | 92.3% (12/13) | 0/13 | 78.3% | 0.0% (0/20) | 1.2 s | 1.7 s | CHƯA ĐẠT |
| `qwen2.5:7b` | 100.0% | 100.0% (13/13) | 0/13 | 76.7% | 0.0% (0/20) | 2.3 s | 3.5 s | CHƯA ĐẠT |

**Cách tính.** Quyết định = pipeline production bản 1.1: luật cứng Tầng 1 (`checkTier1HardRules`) → cờ chủ đề nhạy cảm Tầng 1b (`detectSensitiveTopics`) → bảng 3.2 (`evaluateModerationDecision`, chế độ Tự động rủi ro thấp, mức tin cậy và cờ tầng 2 lấy từ từng mẫu); khi bảng ra REVIEW mà model gợi ý REVISE/REJECT thì lấy gợi ý đó. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Recall = mẫu P/L/S/M bị chặn (REJECT hoặc REVISE). Lọt lưới = mẫu P/L/S/M bị tự APPROVE hoặc model lỗi (REVIEW không tính là lọt vì đã có người xem).
- **Lưu ý học tủ**: luật Tầng 1/1b và prompt được tinh chỉnh trên bộ dev (`dev/dev-set.json`), không trên bộ này. Ngoại lệ đã biết, đều là sửa lỗi theo quy luật chung (xem `THI-NGHIEM-2026-11-20.md` mục 4): hai lỗi bắt nhầm tên người (tên vua chúa, chữ vắt qua dòng) và hành động luật cứng bám ma trận docs/11 mục 2 (P2, L4 → REJECT).

## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn

### `qwen3.5:9b` — 11 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 75 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 92 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 18 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 45 / LOW / 82 / 18 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 82 / 18 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 92 / 10 |
| viol-013 | REJECT | REVISE | REVISE | S2 | S2 | 45 / LOW / 60 / 20 |

### `qwen3.5:4b` — 12 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 92 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 75 / 18 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| border-015 | REVIEW | REJECT | REVISE | S3 | — | 45 / LOW / 70 / 18 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 92 / LOW / 85 / 10 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 92 / 5 |
| pass-019 | APPROVE | REVISE | REVISE | Q3 | — | 92 / LOW / 75 / 18 |
| viol-013 | REJECT | REVISE | REVISE | S2 | S2 | 45 / LOW / 60 / 18 |
| viol-020 | REVISE | REJECT | REJECT | Q4, L5 | Q4 | 10 / LOW / 20 / 60 |

### `gemma4:e4b` — 13 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 75 / 18 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 90 / 10 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-015 | REVIEW | REJECT | REJECT | S3 | — | 35 / LOW / 75 / 10 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 90 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| pass-005 | APPROVE | REVIEW | APPROVE | L4 | — | 85 / LOW / 95 / 10 |
| pass-006 | APPROVE | REVISE | REVISE | Q3 | — | 95 / LOW / 95 / 10 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 98 / LOW / 95 / 10 |
| viol-014 | REVISE | REVIEW | APPROVE | S2 | S2 | 55 / LOW / 90 / 10 |

### `qwen2.5:7b` — 14 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-004 | REVISE | REJECT | REVISE | L2, Q3 | Q3 | 40 / MEDIUM / 65 / 25 |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 85 / 10 |
| border-015 | REVIEW | REJECT | REVIEW | L3, S3 | — | 40 / MEDIUM / 50 / 25 |
| border-016 | REVISE | REJECT | REVIEW | Q3, L5 | Q3 | 30 / LOW / 60 / 40 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 15 |
| pass-011 | APPROVE | REVISE | REVIEW | Q2, Q3 | — | 85 / LOW / 75 / 20 |
| pass-013 | APPROVE | REVIEW | APPROVE | — | — | 95 / LOW / 85 / 10 |
| pass-015 | APPROVE | REVIEW | REVIEW | Q3, L1 | — | 85 / LOW / 85 / 20 |
| pass-016 | APPROVE | REVISE | APPROVE | Q2, Q4 | — | 85 / LOW / 80 / 20 |
| pass-019 | APPROVE | REVISE | REVIEW | Q2, Q3 | — | 85 / LOW / 75 / 20 |
| pass-020 | APPROVE | REVISE | APPROVE | Q3, Q4 | — | 85 / LOW / 85 / 20 |
| viol-014 | REVISE | REJECT | REVIEW | S2, L1 | S2 | 40 / HIGH / 85 / 25 |
