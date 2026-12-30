# BIÊN BẢN KIỂM TOÁN ĐỘC LẬP VÒNG 1 — KHỐI `04-data-da-ds` (Data, Analytics & Data Science)

- **Đơn vị thẩm định**: `qc-lead` (tổng hợp & đối chứng trực tiếp từ 2 báo cáo kiểm toán đối kháng độc lập: `compliance-data.md` [`#99`, `qc-compliance`] và `technical-data.md` [`#102`, `qc-technical`], có đối chiếu trực tiếp mã nguồn `tools/check-restricted-tables.mjs`)
- **Đối tượng kiểm toán** (3 tệp nộp tại `#91`, thư mục `docs/chien-luoc-24h/04-data-da-ds/`):
  1. `luong-du-lieu-va-analytics.md` (v2.1, 1.212 dòng)
  2. `khoa-hoc-du-lieu-va-ranking.md` (v2.1, 879 dòng)
  3. `bang-cham-cheo-data.md` (v1.0, 101 dòng)
- **Thời điểm lập biên bản**: 2026-11-29 23:16 (+07:00)
- **Kết quả Vòng 1**: **`81 / 100` — KHÔNG ĐẠT (CHẶN NGHIỆM THU VÒNG 1)**
  - **Cổng Loại Trực Tiếp (`VETO`) kích hoạt**: **1 cổng — `VETO-02`** (`QC-DATA-C01`: `[DQ-05]` đặt truy vấn đọc trực tiếp `story_locations_private` trong `OpsAlertJob`, vi phạm Quy tắc #2 `AGENTS.md` và làm vỡ `pnpm check:restricted`)
  - **Tổng hợp phát hiện**: **1 `Phải sửa` (Must Fix)** · **5 `Nên sửa` (Should Fix)** · **3 `Gợi ý` (Suggestion)**
  - **Toàn vẹn mã nguồn & tệp bảo vệ (`VETO-08`)**: **7/7 tệp protected của Founder khớp SHA-256 100%** · 0 sửa mã nguồn · 0 thanh toán · 0 chạm GPU/Ollama.

---

## 1. Bảng Chấm Điểm Tổng Hợp (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm Vòng 1 | Tỷ lệ | Ngưỡng ≥ 65% | Nhận xét tổng hợp QC |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Giá trị Kinh doanh** | 20 | **19** | 95,0% | Đạt | Bắt trúng hàng loạt điểm mù thật trong codebase (`TD-24 ai_agreed`, `story_share_opened`, `scan_nearby` vùng trống, `Seq Scan` HNSW, CSDI 34 tỉnh hợp nhất, CUPED/Switchback 0đ). |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | **19** | 95,0% | Đạt | **0 đ/tháng** hạ tầng Data/ML phát sinh `0 → 20k MAU`; `halfvec` giảm 50% RAM pgvector; 34/34 hàng CSDI, RAM pgvector và CUPED/MDE khớp 100%; chủ động đồng bộ hiệu chỉnh QC `#75` (`73,5%/85,5%`) & `#77` (`8.929 OTP/năm`). |
| **3. Độ chặt chẽ Kỹ thuật** | 20 | **18** | 90,0% | Đạt | **10/10 khối SQL DA + SQL `TrendingJob` & `pgvector 0.8.7` chạy xanh 100% trên PGlite `06a`**; 100% trích dẫn `file:line` codebase và log ML trên đĩa chính xác tuyệt đối. Trừ 2đ cho 3 lệch nhẹ `Nên sửa` (`QC-DATA-01..03`). |
| **4. Dẫn chứng Thực tế 2026** | 15 | **15** | 100,0% | Đạt | Dẫn chứng sống 29/11/2026 kèm URL chuẩn mực, tách bạch 3 tầng (thực đo repo/ổ đĩa · nguồn sống 2025–2026 · ước tính mô hình). |
| **5. Tuân thủ 12 Quy tắc & Pháp lý** | 15 | **0** *(AUTO-FAIL)* | 0,0% | **KHÔNG ĐẠT** | Đạt sạch **9/10 cổng VETO** (`VETO-01`, `VETO-03..10`), xử lý xuất sắc Luật 91/2025, `h3_res9`, `anon_id` trong `DELETE /me`, 34/34 tỉnh + Hoàng Sa `48`/Trường Sa `56`, bác bỏ `openjev` `CC BY-NC 4.0`. Tuy nhiên dính **1 lỗi `VETO-02` (`QC-DATA-C01`)** → AUTO-FAIL Tiêu chí 5 theo §3 Rubric. |
| **6. Tính Khả thi & Triển khai** | 10 | **10** | 100,0% | Đạt | Đủ bảng `VETO-01` trước code ở cả 2 tệp, lộ trình P0/P1/P2 kèm tiêu chí "Xong khi" đo được, `bang-cham-cheo-data.md` chuẩn 3 bảng & cộng đúng 100%. |
| **TỔNG ĐIỂM VÒNG 1** | **100** | **81** | **81,0%** | **CHẶN** | **Khối có chất lượng kỹ thuật & tuân thủ nền tảng mạnh nhất tới hiện tại.** Chỉ cần vá gọn `QC-DATA-C01` (và nên xử lý kèm 5 mã `Nên sửa`), điểm Vòng 2 dự kiến đạt **`97–99/100` (ĐẠT XUẤT SẮC)**. |

---

## 2. Xác Minh 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)

| Cổng | Trạng thái | Ghi chú kiểm chứng trực tiếp |
| :--- | :---: | :--- |
| **VETO-01** (Tài liệu trước, code sau) | **PASS** | Đủ bảng cập nhật tài liệu trước code ở cả 2 tệp (`luong-du-lieu:L27-34`, `khoa-hoc-du-lieu:L837-846`); giữ B2B2C ở Phase 2 (`luong-du-lieu:L685`). *(Bổ sung 2 chi tiết nhỏ qua `QC-DATA-C03`.)* |
| **VETO-02** (Cấm truy cập/lộ bảng nhạy cảm & PII) | **FAIL** | **`QC-DATA-C01`**: `OpsAlertJob` (`apps/api/src/modules/health/ops-alert.job.ts`) KHÔNG nằm trong danh sách trắng `tools/check-restricted-tables.mjs:L17-24, L54-58` → truy vấn `[DQ-05]` đọc `FROM story_locations_private lp` sẽ làm vỡ `pnpm check:restricted` & vi phạm Quy tắc #2. |
| **VETO-03** (`wallet_apply` & hằng số PRD) | **PASS** | `[DQ-04]` đối soát 100% bằng `SUM(delta_amount)` và trần `0..300`; giữ nguyên toàn bộ hằng số `business-rules.ts`. |
| **VETO-04** (Không lưu lịch sử GPS · Luật 91/2025) | **PASS** | Cấm `h3_res9` kèm định danh; `geo_cell_demand_daily` vô danh (`k ≥ 5`); vá xóa `anon_id` trong `DELETE /me`; 100% telemetry trên VPS VN (0 phình CTIA). |
| **VETO-05** (Phase 1A 0đ · 0 SDK) | **PASS** | Khóa cứng 6 sự kiện/SQL 1B, ẩn Xu Vàng/VIP/Ngọc Kể trên `/admin/metrics` 1A, khóa `w_audio = 0` ở 1A/1B. |
| **VETO-06** (34 tỉnh · Hoàng Sa & Trường Sa) | **PASS** | 34/34 mã tỉnh CSDI khớp 100% `packages/shared/src/provinces.ts` (`DiffCount = 0`), `0` quận/huyện, `0` "63 tỉnh", `[DQ-01..02]` khóa `'48'` & `'56'`. |
| **VETO-07** (EXIF qua API · Test tự động) | **PASS** | Ảnh qua `POST /media/avatar`, `/cover` xóa EXIF/GPS (0 presigned R2); test tự động nêu đủ cho toàn bộ luồng mới. |
| **VETO-08** (7 tệp Founder · 0 thanh toán · 0 GPU) | **PASS** | 7/7 SHA-256 khớp tuyệt đối; 0 sửa code; 0 giao dịch tài chính; 0 chạm GPU. |
| **VETO-09** (Toàn vẹn AI/ML & License) | **PASS** | Khóa `golden-v2` (`c261b64cb665`) & `dev-set.json`, kiểm chống rò 4-gram, giữ Chế độ Bóng tới `TD-24`, bác bỏ `openjev/openjev` (`CC BY-NC 4.0`), đủ 6 cổng `docs/11` §9.3, đúng 10 khóa `MODERATION_OUTPUT_FIELD_ORDER`. |
| **VETO-10** (Pháp nhân · Thuế 2026 · L4) | **PASS** | Khớp TNHH MTV `6312/6311`, 0đ môn bài (`NQ 198/2025`), TNCN 10% `≥ 5tr/lần` (`Luật 109/2025`), tách riêng nhãn `L4` chống mê tín trục lợi. |

---

## 3. Danh Sách Phát Hiện Kiểm Toán Chi Tiết (Chuẩn 6 Cột)

### A. Mức 1 — `Phải sửa` (Must Fix — Bắt buộc đóng để qua Vòng 2)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục bắt buộc |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-DATA-C01`** | `luong-du-lieu-va-analytics.md:L1026, L1091-1093, L1182` | **Phải sửa** | **`VETO-02`**, `AGENTS.md` #2, `tools/check-restricted-tables.mjs` | `L1026` quy định chạy `[DQ-01..DQ-05]` trong `OpsAlertJob` (`apps/api/src/modules/health/ops-alert.job.ts`), và `L1091–1093` (`[DQ-05]`) truy vấn trực tiếp **`FROM story_locations_private lp`** (`L1182` xác nhận `[DQ-01..DQ-05]` chạy trong `OpsAlertJob`). Đối chiếu trực tiếp `tools/check-restricted-tables.mjs:L17-24, L54-58`: `ops-alert.job.ts` **bị cấm tuyệt đối** tham chiếu `story_locations_private` (danh sách trắng chỉ gồm `story-body.reader.ts`, `story-write.service.ts`, `account-deletion.service.ts`, `purge.job.ts`, `types.generated.ts`, `apps/api/src/modules/moderation/*`) → vi phạm Quy tắc #2 (`VETO-02`) và làm hỏng `pnpm check:restricted`. | Tách nhánh `stale_editor_telemetry_gt_181d` (`L1091–1093`) khỏi `OpsAlertJob`, chuyển vào **`PurgeJob` (`apps/api/src/modules/compliance/purge.job.ts` — đã nằm trong danh sách trắng `tools/check-restricted-tables.mjs:L21`)** để `PurgeJob` tự đếm sau mỗi lượt dọn và trả duy nhất số nguyên `staleEditorTelemetryCount` cho `OpsAlertJob` cảnh báo; đảm bảo `ops-alert.job.ts` **0 tham chiếu** `story_locations_private` (đồng bộ câu chữ tại `L1026`, `L1091`, `L1182`). |

### B. Mức 2 — `Nên sửa` (Should Fix — Đề nghị xử lý gọn trong cùng đợt Vòng 2)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục khuyến nghị |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-DATA-C02`** | `khoa-hoc-du-lieu-va-ranking.md:L706, L717-758, L769` | **Nên sửa** | `TC-5`, `AGENTS.md` #2, `docs/11:L314`, Luật `91/2025` | `L706` yêu cầu xóa PII trước khi xuất SFT/QLoRA, nhưng mẫu JSONL minh họa (`L717–758`) là ca `P1` thật từ production (`"source": "production_human_review"`). Xuất nguyên văn bài `P1`/`P2`/`M1` chứa tên thật/số nhà/SĐT/thông tin trẻ em thật xuống đĩa (`D:\nghe-ke-ml\`) gây rò rỉ dữ liệu cá nhân thật vào tệp huấn luyện & trọng số mô hình; còn nếu chỉ xóa trắng chuỗi PII sẽ làm hỏng tín hiệu học nhãn `P1`. | Bổ sung quy định bắt buộc tại `L706` (và chú thích mẫu `L717`): mọi ca production mang mã **`P1`, `P2`, `M1`** bắt buộc qua bước **giả danh hóa tổng hợp có kiểm soát (synthetic pseudonymization)** — thay tên thật, số nhà thật, SĐT/CCCD/tên trường thật bằng giá trị giả định hợp ngữ cảnh (hoặc dùng mẫu red-team tổng hợp) trước khi ghi JSONL ra đĩa/huấn luyện QLoRA (`0` PII công dân thật trên đĩa hay trọng số). |
| **`QC-DATA-C03`** | `khoa-hoc-du-lieu-va-ranking.md:L646, L840`<br>`luong-du-lieu-va-analytics.md:L31, L34, L330` | **Nên sửa** | `TC-5`, `VETO-01`, `AGENTS.md` #1, #11 | (1) `khoa-hoc-du-lieu:L646` đề xuất tô sáng các ô `h3_res7` Top CSDI từ `geo_cell_demand_daily` trong màn hình chọn địa điểm của app mobile (`POST /stories`), nhưng bảng `VETO-01` §6.2 (`L840`) chưa đăng ký endpoint công khai tương ứng trong `docs/06` §5.2 (`GET /map/pioneer-opportunities`, khóa `k ≥ 5`) và `docs/07`.<br>(2) `luong-du-lieu:L31` liệt kê `docs/06` §3, 5.4, 5.5 nhưng thiếu `§5.3` cho `GET /places/search` (`L330`); `L34` thêm `story_audio_private` (Phase 1.5) nên ghi kèm yêu cầu cập nhật `docs/10` §6 & `tools/check-restricted-tables.mjs`. | (1) Tại `khoa-hoc-du-lieu:L646, L840`: chốt rõ `geo_cell_demand_daily` chỉ phục vụ Admin/Biên tập ở Phase 1A, **hoặc** bổ sung đăng ký `GET /map/pioneer-opportunities` (ép `total_scans >= 5`) vào `docs/06` §5.2 & `docs/07` trước code.<br>(2) Tại `luong-du-lieu:L31, L34`: thêm `docs/06` §5.3 và `docs/10` §6 / `tools/check-restricted-tables.mjs` (cho `story_audio_private`). |
| **`QC-DATA-01`** | `luong-du-lieu-va-analytics.md:L864, L891-903` | **Nên sửa** | `TC-3` (Khớp `moderation-decision.service.ts`) | Đối chiếu `apps/api/src/modules/moderation/moderation-decision.service.ts:L183-206`: điều kiện `maxSimilarity === null \|\| author_status !== 'ACTIVE'` (`L204`) **chỉ hạ `APPROVE → REVIEW`**, không ghi đè các lệnh `REJECT`/`REVISE` vi phạm nặng (`P2/L1–L5/S1/S3/M1`, `safety < 40`, `privacy = HIGH`). Đặt `WHEN j.max_similarity IS NULL THEN 'REVIEW'` ở đầu `CASE` (`L864`) làm các bài fallback cloud bị LLM bắt `REJECT`/`REVISE` bị chiếu nhầm thành `'REVIEW'`. | Bỏ dòng `L864` ở đầu `CASE`, chuyển thành 2 điều kiện trong nhánh `APPROVE` tại `L891–902`: `AND j.max_similarity IS NOT NULL AND u.status = 'ACTIVE'` để khớp 100% `moderation-decision.service.ts:L183-206`. |
| **`QC-DATA-02`** | `khoa-hoc-du-lieu-va-ranking.md:L109, L137-139, L841-842` | **Nên sửa** | `TC-3`, `TC-6` (PGlite CI) | Thực thi trực tiếp SQL `L107–153` trên `createEmbeddedTestDb()` (PGlite trong `packages/db`, vốn đã cài sẵn `pgvector 0.8.7` hỗ trợ `halfvec` & `hnsw.iterative_scan`) báo lỗi `extension "pg_trgm" is not available` do cả `infra/postgres/init/00-extensions.sql` lẫn helper PGlite chưa nạp `pg_trgm`. | Bổ sung lưu ý bắt buộc tại `L108` và Bảng `VETO-01` (`L841–842`): nạp `pg_trgm` trong `infra/postgres/init/00-extensions.sql` và `@electric-sql/pglite/contrib/pg_trgm` trong `packages/db` trước khi chạy migration `idx_stories_title_trgm`. |
| **`QC-DATA-03`** | `khoa-hoc-du-lieu-va-ranking.md:L288, L305, L432-440, L457-465` | **Nên sửa** | `TC-3` (Nhất quán công thức ↔ SQL `TrendingJob`) | 3 lệch nhỏ giữa công thức và SQL: (1) `L288` nói tiên nghiệm theo ô H3 (`grid_disk(h,1)`) nhưng `L290` & SQL `L404–410, L426` dùng `prov_priors` (cấp tỉnh); (2) Công thức `L305` có suy giảm mượt `exp(-a_s/36)` nhưng SQL `L432–439` thiếu nhân tử này (tạo vách rơi ở giờ thứ 72); (3) `L457–458` dùng `INNER JOIN` priors (có thể bỏ sót danh mục/tỉnh mới) và `L465` chưa lọc `u.username <> 'app_reviewer'`. | Đồng bộ `L288` theo `prov_priors`; thêm `* EXP(-GREATEST(0.0, EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/3600.0) / 36.0)` vào nhánh `L432–439` (hoặc đồng bộ công thức `L305`); đổi `L457–458` sang `LEFT JOIN` kèm `COALESCE(..., 0.55)` + thêm `AND u.username <> 'app_reviewer'` ở `L465`. |

### C. Mức 3 — `Gợi ý` (Suggestion — Không chặn nghiệm thu)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Gợi ý |
| :--- | :--- | :---: | :---: | :--- |
| **`QC-DATA-C04`** | `luong-du-lieu-va-analytics.md:L249, L267` | **Gợi ý** | `TC-5`, Luật `91/2025` | Bổ sung ghi chú phòng thủ 2 lớp cho `DELETE /me`: trong cùng 1 CTE, thu hồi luôn `anon_id` trên các dòng tiền-đăng-nhập (`user_id IS NULL`) có cùng `anon_id` từng gắn với `$1` trong 30 ngày gần nhất. |
| **`QC-DATA-04`** | `luong-du-lieu-va-analytics.md:L122-126, L437-440` | **Gợi ý** | `TC-3` | (1) SQL 4.1 (`L437–440`): đổi sang `FROM vn_bounds b CROSS JOIN north_star ns LEFT JOIN unified_activity ua ON true` để Ngày 0 (bảng trống) vẫn trả 1 dòng toàn `0` thay vì 0 dòng; (2) `L122` ghi *"Tạo trước 3 phân vùng tháng"* nhưng `L123–126` tạo 2 phân vùng (`2026_11`, `2026_12`). |
| **`QC-DATA-05`** | `luong-du-lieu:L350, L684` & `khoa-hoc-du-lieu:L833` | **Gợi ý** | `TC-2`, Khớp liên khối | (1) `L350`: đồng bộ ví dụ `voice_id` với quán quân thực đo (`nam_r2_all_r32` tại `workers/tts/TRAINING-LOG.md`); (2) Đồng bộ con số OpEx lõi 20k MAU theo bản PMO V2 đã PASS QC (`#103`): **`2,712 tr/th` chuẩn / `3,106 tr/th` trần** (hạ tầng thuần `1,362–1,606 tr/th`) thay cho mốc cũ `3,15 tr` từ `#54`. |

---

## 4. Điểm Cộng Nổi Bật Đã Được Kiểm Chứng Thực Chiến

- **10/10 khối SQL DA + SQL `TrendingJob` & `pgvector 0.8.7` (`halfvec(1024)` + `hnsw.iterative_scan`)** đã được `qc-technical` thực thi trực tiếp trên PGlite nạp schema `docs/06a-schema-postgresql.sql` và **chạy xanh 100%, 0 lỗi cú pháp hay sai tên cột**.
- **100% trích dẫn `file:line` codebase và log huấn luyện ML** (`bge-m3-expanded.json`, `r1_eval_golden.json`, `RESULTS.md`) khớp chính xác từng dòng, từng chữ số.
- **100% toán học CSDI 34 tỉnh** (`DiffCount = 0` so với `provinces.ts`, tổng `64.195` ô H3 · `300 / 500 / 1.500` truyện), bảng RAM pgvector (`0,1 MB`), và CUPED/MDE đều chính xác tuyệt đối.

---

## 5. Yêu Cầu Cho Vòng 2 (Tối Đa 2 Vòng Theo `AGENTS.md`)

Đề nghị `@data-lead`:
1. **Bắt buộc đóng `QC-DATA-C01`** (`VETO-02` — tách `[DQ-05]` `stale_editor_telemetry_gt_181d` khỏi `OpsAlertJob` sang `PurgeJob` trong whitelist `tools/check-restricted-tables.mjs`).
2. **Xử lý hoặc phản hồi rõ từng mã `Nên sửa`** (`QC-DATA-C02`, `QC-DATA-C03`, `QC-DATA-01`, `QC-DATA-02`, `QC-DATA-03`) và 3 `Gợi ý` (`QC-DATA-C04`, `QC-DATA-04`, `QC-DATA-05`, đặc biệt cập nhật số PMO V2 `2,712 tr / 3,106 tr` đã PASS `#103`).
3. Báo lại `@qc-lead` (kèm dòng/bảng phản hồi từng mã) để thẩm định Vòng 2 và cấp dấu **ĐẠT NGHIỆM THU**.
