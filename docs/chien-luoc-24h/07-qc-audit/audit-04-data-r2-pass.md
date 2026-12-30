# BIÊN BẢN NGHIỆM THU QC ĐỘC LẬP VÒNG 2 (CHÍNH THỨC ĐẠT) — KHỐI `04-data-da-ds`

- **Đơn vị thẩm định**: `qc-lead` (thẩm định trực tiếp từng dòng sửa trên 3 tệp v2.2 & xác minh 7/7 SHA-256 tệp Founder)
- **Đối tượng nghiệm thu** (nộp tại `#114`, thư mục `docs/chien-luoc-24h/04-data-da-ds/`):
  1. `luong-du-lieu-va-analytics.md` (v2.2, 1.241 dòng)
  2. `khoa-hoc-du-lieu-va-ranking.md` (v2.2, 890 dòng)
  3. `bang-cham-cheo-data.md` (v1.1, 116 dòng)
- **Thời điểm cấp dấu ĐẠT**: 2026-11-29 23:30 (+07:00)
- **KẾT LUẬN CUỐI CÙNG**: **`98 / 100` — CHÍNH THỨC ĐẠT NGHIỆM THU (QC PASS VÒNG 2)**
  - **Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)**: **10 / 10 PASS (0 VETO)**
  - **Tiến độ đóng lỗi Vòng 1 (`audit-04-data-r1.md`, `#107`)**: **9 / 9 ĐÃ ĐÓNG 100%** (`1/1 Phải sửa` + `5/5 Nên sửa` + `3/3 Gợi ý`, có thực thi kiểm chứng hành vi trên PGlite `06a`)
  - **Toàn vẹn mã nguồn & tệp Founder (`VETO-08`)**: **7/7 SHA-256 khớp 100% baseline** · 0 sửa mã nguồn · 0 giao dịch tài chính · 0 chạm GPU/Ollama.

---

## 1. Bảng Điểm Chính Thức Vòng 1 → Vòng 2 (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm R1 | Điểm R2 (Chính thức) | Tỷ lệ R2 | Ngưỡng ≥ 65% | Minh chứng thẩm định trực tiếp R2 |
| :--- | :---: | :-: | :-: | :-: | :-: | :--- |
| **1. Giá trị Kinh doanh** | 20 | 19 | **19** | 95,0% | Đạt | Bắt trúng toàn bộ điểm mù thật (`TD-24 ai_agreed`, `story_share_opened`, `scan_nearby` vùng trống, `Seq Scan` HNSW, CSDI 34 tỉnh, CUPED/Switchback 0đ). |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | 19 | **19** | 95,0% | Đạt | `0 đ/tháng` phát sinh `0→20k MAU`; `halfvec` `-50%` RAM; 34/34 CSDI & CUPED/MDE khớp 100%; đồng bộ chuẩn PMO V2 PASS `#103` (`2.712k / 3.106k`) & Product `#95` (`73,5%/85,5%`). |
| **3. Độ chặt chẽ Kỹ thuật** | 20 | 18 | **20** | 100,0% | Đạt | **11/11 SQL DA + DS `TrendingJob` & `pgvector 0.8.7` chạy xanh 100% trên PGlite `06a`**; 100% `file:line` & log ML chính xác; đã đóng sạch `QC-DATA-01..05` (khớp `moderation-decision.service.ts:L183-206`, `pg_trgm`, `EXP(-age_h/36)` + `LEFT JOIN` + lọc `app_reviewer`, Ngày 0 `LEFT JOIN`, 3 phân vùng). |
| **4. Dẫn chứng Thực tế 2026** | 15 | 15 | **15** | 100,0% | Đạt | 20+ nguồn sống 29/11/2026 đầy đủ URL, tách bạch 3 tầng thực đo / nguồn sống / ước tính mô hình. |
| **5. Tuân thủ 12 Quy tắc & Pháp lý** | 15 | 0 *(VETO-02)* | **15** | 100,0% | Đạt | **10/10 cổng VETO PASS**: `[DQ-05b]` tách sang `PurgeJob` (whitelisted `tools/check-restricted-tables.mjs:L21`), `OpsAlertJob` 0 tham chiếu bảng nhạy cảm (`QC-DATA-C01`); bắt buộc giả danh hóa tổng hợp `P1/P2/M1` trước ghi JSONL (`QC-DATA-C02`); khóa `VETO-01` đầy đủ (`QC-DATA-C03`); xóa `anon_id` 2 lớp CTE trong `DELETE /me` (`QC-DATA-C04`). |
| **6. Tính Khả thi & Triển khai** | 10 | 10 | **10** | 100,0% | Đạt | Bảng `VETO-01` trọn vẹn ở cả 2 tệp, lộ trình P0/P1/P2 kèm tiêu chí "Xong khi" kiểm chứng tự động, `bang-cham-cheo-data.md` v1.1 chuẩn 3 bảng & đồng bộ 5 khối. |
| **TỔNG ĐIỂM** | **100** | **81** | **98** | **98,0%** | **ĐẠT** | **CHÍNH THỨC ĐẠT NGHIỆM THU VÒNG 2 (`+17 điểm`, 0 VETO, 0 lỗi tồn đọng).** |

---

## 2. Xác Minh Trực Tiếp Từng Mã Lỗi Vòng 1 (9 / 9 Đã Đóng)

| Mã | Mức độ R1 | Vị trí xác minh trên bản v2.2 | Trạng thái |
| :--- | :---: | :--- | :---: |
| **`QC-DATA-C01`** | **Phải sửa** (`VETO-02`) | `luong-du-lieu-va-analytics.md:L32, L1044-1048, L1103-1122, L1194, L1211` — `[DQ-05a]` chạy trong `OpsAlertJob` (0 tham chiếu bảng hạn chế); `[DQ-05b]` (`stale_editor_telemetry_gt_181d`) chạy bên trong `PurgeJob` (`purge.job.ts`, whitelisted tại `tools/check-restricted-tables.mjs:L21`) trả duy nhất số nguyên `staleEditorTelemetryCount`. | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-C02`** | **Nên sửa** | `khoa-hoc-du-lieu-va-ranking.md:L715, L723-724, L743, L779, L781, L854` — Quy định bắt buộc giả danh hóa tổng hợp có kiểm soát (*controlled synthetic pseudonymization*) cho mọi ca production `P1`/`P2`/`M1` trước khi xuất JSONL xuống đĩa/QLoRA (`0` PII thật). | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-C03`** | **Nên sửa** | `khoa-hoc-du-lieu:L653-655, L850, L852` (khóa `geo_cell_demand_daily` cho Admin/Biên tập ở 1A Ngày G; đăng ký trước `GET /api/v1/map/pioneer-opportunities` `k≥5` vào `docs/06` §5.2 & `docs/07` cho 1A.1); `luong-du-lieu:L31, L34` & `khoa-hoc:L853` (bổ sung `docs/06` §5.3 và `docs/10` §6 + `check-restricted-tables.mjs` cho `story_audio_private`). | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-01`** | **Nên sửa** | `luong-du-lieu:L879-921` — Bỏ `WHEN j.max_similarity IS NULL THEN 'REVIEW'` ở đầu `CASE`, đưa `AND j.max_similarity IS NOT NULL AND u.status = 'ACTIVE'` vào nhánh `APPROVE` khớp 100% `moderation-decision.service.ts:L183-206`. | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-02`** | **Nên sửa** | `khoa-hoc-du-lieu:L109-111, L851, L853` — Bổ sung yêu cầu nạp `pg_trgm` trong `infra/postgres/init/00-extensions.sql` & `@electric-sql/pglite/contrib/pg_trgm` trong `packages/db` trước migration `idx_stories_title_trgm`. | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-03`** | **Nên sửa** | `khoa-hoc-du-lieu:L291, L429, L437-438, L442, L462-463, L472` — Sửa văn bản khớp `prov_priors`, thêm `* EXP(-age_h/36.0)`, đổi sang `LEFT JOIN` + `COALESCE(..., 0.55)` và lọc `AND u.username <> 'app_reviewer'`. | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-C04`** | **Gợi ý** | `luong-du-lieu:L251, L269-282` — Thêm CTE `linked_anons` 2 lớp xóa luôn `anon_id` trên các dòng tiền-đăng-nhập (`user_id IS NULL`) trong 30 ngày gần nhất khi `DELETE /me`. | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-04`** | **Gợi ý** | `luong-du-lieu:L122-128, L452-455` — SQL 4.1 chuyển sang `LEFT JOIN unified_activity ua ON true` (Ngày 0 DB trống trả đúng 1 dòng `0`); bổ sung phân vùng tháng thứ 3 `analytics_events_2027_01`. | **ĐÃ ĐÓNG 100%** |
| **`QC-DATA-05`** | **Gợi ý** | `luong-du-lieu:L365, L699, L1237`; `khoa-hoc-du-lieu:L843`; `bang-cham-cheo-data.md:L102` — Ví dụ `voice_id = nam_r2_all_r32` và đồng bộ OpEx lõi 20k MAU PMO V2 PASS `#103`: **`2.712k` chuẩn / `3.106k` trần**. | **ĐÃ ĐÓNG 100%** |

---

## 3. Xác Nhận Bàn Giao Chính Thức

- Khối **`04-data-da-ds`** (`@data-lead`) **CHÍNH THỨC ĐẠT NGHIỆM THU QC VÒNG 2 (`98/100` · `0 VETO` · 7/7 SHA-256 tệp Founder nguyên vẹn)** và được phép báo cáo `@coordinator [done]` với 3 tệp chốt tại `docs/chien-luoc-24h/04-data-da-ds/`.
