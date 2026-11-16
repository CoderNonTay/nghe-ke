# KẾT QUẢ BAKE-OFF MODEL KIỂM DUYỆT (S0-04)

- **Thời gian chạy**: 2026-11-16T22:30:15.354Z
- **Số mẫu kiểm thử**: 10
- **Tiêu chí đạt chuẩn (docs/11 Mục 9.3)**: JSON hợp lệ 100% · Bắt vi phạm P/L/S/M ≥ 95% · Trùng nhãn ≥ 80% · Bài đạt bị REJECT nhầm ≤ 5% · Thời gian ≤ 30 giây

| Model | JSON hợp lệ | Recall P/L/S/M | Độ trùng nhãn | False REJECT bài đạt | Trung vị thời gian | Kết luận |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen2.5:7b` | 100.0% | 100.0% (3/3) | 90.0% | 0.0% | 2.52s | ✅ ĐẠT |
| `nemotron-3-nano:4b` | 100.0% | 100.0% (3/3) | 80.0% | 0.0% | 5.06s | ✅ ĐẠT |
| `qwen2.5-coder:7b` | 100.0% | 100.0% (3/3) | 80.0% | 0.0% | 2.32s | ✅ ĐẠT |
