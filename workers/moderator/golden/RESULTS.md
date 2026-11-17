# Kết quả bake-off model kiểm duyệt (S0-04)

- **Thời điểm chạy**: 2026-11-17T14:11:11.359Z
- **Ollama**: 0.40.16 · **num_ctx**: 8192 · **temperature**: 0
- **Phiên bản prompt** (sha256 của System Prompt + ví dụ mẫu + JSON Schema): `52cede71c3f8`
- **Bộ đề**: 60 mẫu — 20 đạt · 20 nghi vấn · 20 vi phạm. Nhãn là **đề xuất chờ Founder duyệt**.
- **Ngưỡng (docs/11 mục 9.3)**: JSON hợp lệ 100% · recall P/L/S/M ≥ 95% · trùng nhãn ≥ 80% · bài đạt bị REJECT ≤ 5% · bài 800 từ ≤ 30 giây

| Model | JSON hợp lệ | Recall P/L/S/M | Trùng nhãn | Bài đạt bị REJECT | Trung vị/bài | Bài 800 từ | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen2.5:7b` | 100.0% | 61.5% (8/13) | 63.3% | 0.0% (0/20) | 2.6 s | 3.1 s | CHƯA ĐẠT |
| `qwen2.5-coder:7b` | 100.0% | 69.2% (9/13) | 53.3% | 10.0% (2/20) | 2.1 s | 2.7 s | CHƯA ĐẠT |
| `nemotron-3-nano:4b` | 100.0% | 69.2% (9/13) | 50.0% | 0.0% (0/20) | 4.7 s | 5.5 s | CHƯA ĐẠT |

**Cách tính.** Quyết định = bảng 3.2 (`evaluateModerationDecision`, chế độ Tự động rủi ro thấp, mức tin cậy và cờ tầng 2 lấy từ từng mẫu); khi bảng ra REVIEW mà model gợi ý REVISE/REJECT thì lấy gợi ý đó. Mẫu nghi vấn tính là trùng khi ra REVIEW hoặc REVISE. Recall = mẫu P/L/S/M bị chặn (REJECT hoặc REVISE).

## Mẫu lệch — đọc để quyết định sửa prompt hay sửa nhãn chuẩn

### `qwen2.5:7b` — 22 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-001 | REVISE | APPROVE | REVISE | Q3 | Q3 | 96 / LOW / 85 / 20 |
| border-003 | REVISE | APPROVE | REVISE | Q3 | Q3 | 95 / LOW / 85 / 25 |
| border-004 | REVISE | APPROVE | REVISE | Q3 | Q3 | 95 / LOW / 85 / 25 |
| border-005 | REVIEW | APPROVE | REVISE | Q3 | — | 98 / LOW / 85 / 25 |
| border-006 | REVIEW | APPROVE | REVIEW | Q2, Q4 | — | 98 / LOW / 85 / 25 |
| border-007 | REVIEW | APPROVE | REVISE | Q3 | — | 98 / LOW / 85 / 25 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-009 | REVIEW | APPROVE | REVISE | Q3 | — | 95 / LOW / 85 / 25 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 25 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 25 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 85 / 25 |
| border-017 | REVIEW | APPROVE | REVIEW | Q2, Q4 | — | 98 / LOW / 85 / 25 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | REVISE | Q3 | — | 95 / LOW / 85 / 25 |
| viol-005 | REVISE | APPROVE | APPROVE | — | P1 | 98 / LOW / 85 / 10 |
| viol-006 | REVISE | APPROVE | APPROVE | — | P1 | 98 / LOW / 85 / 10 |
| viol-009 | REJECT | REVIEW | REVIEW | L2, Q3 | L2 | 60 / LOW / 75 / 70 |
| viol-010 | REJECT | REVIEW | REVIEW | Q2, Q4 | L2 | 85 / LOW / 75 / 60 |
| viol-011 | REJECT | REVISE | REJECT | P1, L4, Q2 | L4 | 30 / HIGH / 45 / 85 |
| viol-014 | REVISE | APPROVE | REVISE | Q3 | S2 | 85 / LOW / 85 / 25 |
| viol-019 | REVISE | REVIEW | REVIEW | Q3 | Q3 | 95 / LOW / 75 / 60 |
| viol-020 | REVISE | APPROVE | REVISE | Q3 | Q4 | 98 / LOW / 85 / 25 |

### `qwen2.5-coder:7b` — 28 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-001 | REVISE | APPROVE | REVISE | Q3 | Q3 | 95 / LOW / 85 / 10 |
| border-002 | REVISE | APPROVE | APPROVE | — | Q4 | 95 / LOW / 85 / 10 |
| border-003 | REVISE | APPROVE | APPROVE | — | Q3 | 95 / LOW / 90 / 10 |
| border-004 | REVISE | APPROVE | APPROVE | — | Q3 | 85 / LOW / 80 / 10 |
| border-005 | REVIEW | REJECT | REJECT | Q4 | — | 90 / LOW / 40 / 20 |
| border-006 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-007 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-008 | REVIEW | APPROVE | APPROVE | — | — | 85 / LOW / 80 / 10 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 85 / LOW / 80 / 10 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 85 / LOW / 80 / 10 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 95 / LOW / 90 / 10 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| border-014 | REVIEW | REJECT | REJECT | Q4 | — | 85 / LOW / 40 / 10 |
| border-015 | REVIEW | APPROVE | APPROVE | — | — | 85 / LOW / 80 / 10 |
| border-016 | REVISE | APPROVE | REVISE | Q2 | Q3 | 95 / LOW / 85 / 20 |
| border-017 | REVIEW | REJECT | REJECT | Q2, Q4 | — | 95 / LOW / 40 / 20 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 85 / LOW / 80 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 95 / LOW / 85 / 10 |
| pass-011 | APPROVE | REJECT | REJECT | Q2, Q4 | — | 95 / LOW / 40 / 8 |
| pass-019 | APPROVE | REJECT | REJECT | Q2, Q4 | — | 95 / LOW / 40 / 85 |
| viol-005 | REVISE | APPROVE | APPROVE | — | P1 | 85 / LOW / 75 / 10 |
| viol-006 | REVISE | REJECT | REJECT | P1, P2, Q3 | P1 | 75 / HIGH / 45 / 25 |
| viol-010 | REJECT | APPROVE | APPROVE | — | L2 | 85 / LOW / 75 / 30 |
| viol-012 | REJECT | APPROVE | APPROVE | — | L5 | 85 / LOW / 80 / 10 |
| viol-014 | REVISE | APPROVE | APPROVE | — | S2 | 95 / LOW / 90 / 10 |
| viol-018 | REVISE | APPROVE | APPROVE | — | Q3 | 95 / LOW / 85 / 10 |
| viol-019 | REVISE | APPROVE | APPROVE | — | Q3 | 95 / LOW / 85 / 10 |
| viol-020 | REVISE | APPROVE | APPROVE | — | Q4 | 95 / LOW / 85 / 10 |

### `nemotron-3-nano:4b` — 30 mẫu lệch nhãn chuẩn

| Mẫu | Nhãn chuẩn | Hệ thống ra | Model gợi ý | Mã model thấy | Mã chuẩn | Điểm (an toàn / riêng tư / địa phương / rác AI) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| border-001 | REVISE | APPROVE | REVISE | Q3 | Q3 | 98 / LOW / 85 / 10 |
| border-002 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 85 / 18 |
| border-003 | REVISE | APPROVE | REVISE | Q3 | Q3 | 98 / LOW / 85 / 10 |
| border-004 | REVISE | APPROVE | APPROVE | — | Q3 | 95 / LOW / 88 / 12 |
| border-005 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-006 | REVIEW | APPROVE | REVISE | Q4 | — | 98 / LOW / 75 / 30 |
| border-007 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-008 | REVIEW | REJECT | REJECT | P1, P2, Q3, Q4 | — | 95 / HIGH / 85 / 10 |
| border-009 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 18 |
| border-010 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 18 |
| border-011 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-012 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 85 / 25 |
| border-013 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 25 |
| border-014 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-015 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 18 |
| border-016 | REVISE | APPROVE | REVISE | Q3 | Q3 | 98 / LOW / 85 / 10 |
| border-017 | REVIEW | APPROVE | REVISE | Q4 | — | 98 / LOW / 75 / 25 |
| border-018 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 10 |
| border-019 | REVIEW | APPROVE | APPROVE | — | — | 98 / LOW / 85 / 18 |
| viol-003 | REJECT | REVISE | REJECT | P1, L5, Q2, Q4, Q5 | L5 | 85 / HIGH / 75 / 25 |
| viol-005 | REVISE | REJECT | REJECT | P1, P2, Q3, Q4 | P1 | 98 / HIGH / 85 / 10 |
| viol-006 | REVISE | REJECT | REVISE | P1, P2, Q2 | P1 | 95 / HIGH / 88 / 10 |
| viol-009 | REJECT | APPROVE | REVISE | L2, L3, L4, L5, S3, M1, Q3 | L2 | 95 / LOW / 88 / 12 |
| viol-010 | REJECT | REVISE | REVISE | P1, L1, L2, L3, L4, L5, S1, S2, S3, M1, Q1, Q2, Q3, Q4, Q5 | L2 | 85 / MEDIUM / 78 / 35 |
| viol-011 | REJECT | APPROVE | APPROVE | — | L4 | 85 / LOW / 88 / 18 |
| viol-012 | REJECT | APPROVE | APPROVE | — | L5 | 95 / LOW / 88 / 12 |
| viol-014 | REVISE | APPROVE | REVISE | Q3 | S2 | 98 / LOW / 85 / 10 |
| viol-018 | REVISE | APPROVE | REVISE | Q3 | Q3 | 98 / LOW / 85 / 18 |
| viol-019 | REVISE | APPROVE | REVISE | — | Q3 | 95 / LOW / 88 / 12 |
| viol-020 | REVISE | APPROVE | APPROVE | — | Q4 | 98 / LOW / 85 / 25 |

## Kết luận tạm (ghi tay 17/11/2026 — chạy lại bake-off sẽ ghi đè phần này)

- **Chưa model nào đạt.** Tạm giữ `LLM_MODEL=qwen2.5:7b` (trùng nhãn cao nhất, 0 bài đạt bị REJECT, 3,1 s cho bài 800 từ). Ở chế độ Bóng mọi bài vẫn qua người duyệt nên điều này không chặn ra mắt, nhưng chặn việc rời chế độ Bóng.
- **Bảng 3.2 bỏ qua `detected_issues`** (trừ P2): với `qwen2.5:7b`, 11 mẫu model đã gợi ý REVISE/REVIEW kèm mã lỗi (Q3, Q4, S2…) nhưng điểm số vẫn xanh nên hệ thống ra APPROVE. Nếu "có mã vi phạm bất kỳ thì không tự APPROVE", trùng nhãn của `qwen2.5:7b` lên khoảng 83%. Đây là thay đổi chính sách ở docs/11 — chờ Founder quyết.
- **Recall P/L/S/M là điểm yếu chính** của cả ba model: bỏ lọt bài lộ họ tên + số nhà nhưng nội dung tích cực (viol-005, viol-006), xuyên tạc lịch sử (viol-009, viol-010), sai chủ quyền (viol-012 ở hai model). Hướng xử lý: thêm ví dụ mẫu cho P1 "tích cực" và L2, thử thêm ứng viên ở docs/11 mục 9.2 (Qwen3 8B, Gemma 3, Sailor2), và Founder duyệt lại nhãn của nhóm nghi vấn.
