# BÁO CÁO KIỂM TOÁN KỸ THUẬT, SQL, CODEBASE & TOÁN HỌC — KHỐI `04-data-da-ds` (VÒNG 1)

- **Người kiểm toán**: `qc-technical` (báo cáo độc lập cho `@qc-lead` theo lệnh `#92`)
- **Đối tượng kiểm toán**: 3 tệp bàn giao tại `docs/chien-luoc-24h/04-data-da-ds/`:
  1. `luong-du-lieu-va-analytics.md` (v2.1, 1.212 dòng)
  2. `khoa-hoc-du-lieu-va-ranking.md` (v2.1, 879 dòng)
  3. `bang-cham-cheo-data.md` (v1.0, 101 dòng)
- **Phương pháp kiểm chứng trực tiếp (CPU-only, 0 chạm GPU/Ollama)**:
  - Chạy thực thi toàn bộ **10 khối SQL DA + các truy vấn DS có tham số** (`TrendingJob`, `pgvector 0.8` `halfvec`/`hnsw.iterative_scan` Similarity & Related) trực tiếp trên **PostgreSQL nhúng PGlite (`pgvector 0.8.7`)** nạp đúng schema `docs/06a-schema-postgresql.sql`.
  - Đối chiếu trực tiếp từng `file:line` trong mã nguồn thật (`packages/shared/src/schemas/analytics.ts`, `provinces.ts`, `business-rules.ts`; `apps/api/src/modules/{analytics,moderation,quests,feed,geo,unlock,account}/*`; `apps/mobile/src/lib/analytics-queue.ts`; `infra/postgres/Dockerfile`).
  - Đối chiếu trực tiếp các log huấn luyện trên ổ đĩa (`D:\nghe-ke-ml\runs\moderator\bge-m3-expanded.json`, `r1_eval_golden.json`, `workers/moderator/golden/RESULTS.md`).
  - Chạy script Node kiểm toán toàn bộ **34 hàng** bảng CSDI (`provinces.ts`, dân số, diện tích, H3, công thức $D_p$, $\text{DR}^{(300)}$, tổng `300/500/1.500`), bảng RAM/đĩa `pgvector`, và công thức **CUPED/MDE**.
- **Xác minh `VETO-08` (7 tệp Founder bảo vệ)**: Đã băm lại `SHA-256` cả **7/7 tệp** lúc `23:08` — **KHỚP 100%** bảng mốc `rubric-cham-cheo.md` mục 5.1; **0** thay đổi mã nguồn.

---

## 1. Kết Luận & Chấm Điểm Phần Kỹ Thuật / Chi Phí / Toán Học / Dẫn Chứng (Vòng 1)

| Tiêu chí (`rubric-cham-cheo.md`) | Điểm đề xuất (`qc-technical`) | Đạt ngưỡng ≥65%? | Ghi chú cốt lõi |
| :--- | :---: | :---: | :--- |
| **TC-1. Giá trị Kinh doanh** (20) | **19 / 20** | Đạt (95%) | Bắt trúng toàn bộ điểm mù thật của codebase (`TD-24 ai_agreed`, `story_share_opened`, `scan_nearby` vùng trống, `Seq Scan` HNSW, CSDI siêu tỉnh hợp nhất, 0đ CUPED/Switchback). |
| **TC-2. Hiệu quả Chi phí / Toán TCO** (20) | **19 / 20** | Đạt (95%) | **0 đ/tháng** hạ tầng Data/ML phát sinh ở `0 → 20k MAU`; giảm 50% RAM pgvector bằng `halfvec`; toàn bộ toán CSDI 34 tỉnh, RAM pgvector, CUPED/MDE đúng 100%; chủ động đồng bộ hiệu chỉnh QC `#75` (`73,5%/85,5%`) và `#77` (`8.929 OTP/năm`). |
| **TC-3. Độ chặt chẽ Kỹ thuật** (20) | **18 / 20** | Đạt (90%) | 100% `file:line` codebase và log ML khớp tuyệt đối; 10/10 khối SQL DA + SQL `TrendingJob` & `pgvector 0.8` chạy xanh trên PGlite `06a`. Trừ 2 điểm cho 3 chi tiết `Nên sửa` nhẹ (`QC-DATA-01..03`). |
| **TC-4. Dẫn chứng Thực tế 2026** (15) | **15 / 15** | Đạt (100%) | Dẫn chứng sống 29/11/2026 cực chặt chẽ kèm URL, tách bạch 3 tầng (thực đo repo/ổ đĩa · nguồn sống 2025–2026 · ước tính mô hình). |
| **TC-5. Tuân thủ & Pháp lý** (15) | *(Chờ `@qc-compliance`)* | — | — |
| **TC-6. Tính Khả thi & Triển khai** (10) | **10 / 10** | Đạt (100%) | Đủ bảng `VETO-01` trước code ở cả 2 tệp, lộ trình P0/P1/P2 kèm tiêu chí "Xong khi" đo được, `bang-cham-cheo-data.md` đủ 3 bảng & 6/6 hàng tổng điểm cộng đúng 100%. |
| **TỔNG PHẦN `qc-technical`** | **81 / 85** *(95,3%)* | — | **0 lỗi `Phải sửa` · 3 lỗi `Nên sửa` (`QC-DATA-01..03`) · 2 `Gợi ý` (`QC-DATA-04..05`)** |

> **Khuyến nghị gửi `@qc-lead`**: **ĐẠT NGHIỆM THU KỸ THUẬT VÒNG 1 (0 lỗi `Phải sửa`, 0 `VETO`)** — đính kèm 3 lưu ý `Nên sửa` nhẹ (`QC-DATA-01..03`) để `@data-lead`/`@tech-lead` xử lý gọn trước khi viết migration/code.

---

## 2. Bảng Phát Hiện Phản Biện Chi Tiết (Chuẩn 6 Cột)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-DATA-01`** | `docs/chien-luoc-24h/04-data-da-ds/luong-du-lieu-va-analytics.md:L864, L891-L903` | **`Nên sửa`** | `TC-3` (Khớp logic `moderation-decision.service.ts`) | **Đặt sai vị trí nhánh `j.max_similarity IS NULL` & thiếu kiểm `u.status = 'ACTIVE'` trong SQL 5.2 (`TD-24`)**:<br>Đối chiếu `apps/api/src/modules/moderation/moderation-decision.service.ts:L183-L206`: điều kiện `maxSimilarity === null || author_status !== 'ACTIVE'` (dòng 204) **chỉ hạ `APPROVE → REVIEW`**, không chặn các quyết định `REJECT`/`REVISE` khi LLM bắt vi phạm nặng (`P2/L1–L5/S1/S3/M1`, `safety < 40`, `privacy = HIGH`).<br>Trong SQL 5.2, đặt `WHEN j.max_similarity IS NULL THEN 'REVIEW'` ở `L864` (trên các nhánh `REJECT`/`REVISE` `L865–L887`) làm toàn bộ bài đi đường fallback cloud bị AI bắt `REJECT`/`REVISE` đều bị chiếu nhầm thành `'REVIEW'` (loại khỏi mẫu số `auto_decided_count`). Hướng sai là thận trọng (không gây lọt lưới P/L/S/M) nhưng lệch với dòng 204 của code thật. | Bỏ dòng `L864` ở đầu `CASE`, chuyển thành 2 điều kiện trong nhánh `APPROVE` tại `L891–L902`: `AND j.max_similarity IS NOT NULL AND u.status = 'ACTIVE'` để khớp 100% `moderation-decision.service.ts:L183-L206`. |
| **`QC-DATA-02`** | `docs/chien-luoc-24h/04-data-da-ds/khoa-hoc-du-lieu-va-ranking.md:L109, L137-L139, L841-L842` | **`Nên sửa`** | `TC-3`, `TC-6` (Tương thích test PGlite CI) | **Chạy thử trực tiếp khối SQL `L107–L153` trên `createEmbeddedTestDb()` (PGlite của `packages/db`) báo lỗi**: `extension "pg_trgm" is not available`. Lý do: `packages/db` hiện chỉ nạp `postgis`, `vector` (đã xác minh bản **`0.8.7`**, hỗ trợ sẵn `halfvec` và `hnsw.iterative_scan`!), `citext` — chưa nạp `@electric-sql/pglite/contrib/pg_trgm`, và `infra/postgres/init/00-extensions.sql` cũng chưa khai báo `pg_trgm`. | Bổ sung lưu ý tại `L108` & Bảng `VETO-01` (`L841–L842`): cần nạp thêm `pg_trgm` vào `infra/postgres/init/00-extensions.sql` và helper PGlite của `packages/db` (`@electric-sql/pglite/contrib/pg_trgm`) trước khi chạy migration `idx_stories_title_trgm`. |
| **`QC-DATA-03`** | `docs/chien-luoc-24h/04-data-da-ds/khoa-hoc-du-lieu-va-ranking.md:L288, L305, L432-L440, L457-L465` | **`Nên sửa`** | `TC-3` (Nhất quán công thức ↔ SQL `TrendingJob`) | **3 sai lệch nhỏ giữa công thức toán học và SQL `TrendingJob.recompute()`**:<br>1. `L288` mô tả tiên nghiệm Beta-Binomial theo danh mục & **vùng lân cận ô H3 cấp 7 (`grid_disk(h,1)`)**, nhưng công thức `L290` & SQL `L404–410, L426` thực tế dùng **tiên nghiệm cấp tỉnh (`prov_priors`)** (dùng tỉnh gọn & hợp lý hơn khi H3 còn thưa — chỉ cần sửa câu văn `L288`).<br>2. Công thức `L305` có suy giảm mượt `exp(-a_s / 36)` với `κ_TS = 2.5`, nhưng SQL `L432–439` viết `1.60 * SQRT(...) * (0.5 + 0.5 * jitter)` **thiếu nhân tử `exp(-a_s / 36)`**, tạo vách rơi đột ngột ở đúng giờ thứ 72.<br>3. `L457–458` dùng `INNER JOIN cat_priors` / `prov_priors` (2 CTE đã lọc `u.username <> 'app_reviewer'`, còn `L465` chưa lọc `app_reviewer`); nên đổi sang `LEFT JOIN` kèm `COALESCE(..., 0.55)` và thêm `AND u.username <> 'app_reviewer'` ở `L465`. | Sửa `L288` khớp `prov_priors`; thêm `* EXP(-GREATEST(0.0, EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/3600.0) / 36.0)` vào nhánh `L432–439` (hoặc cập nhật công thức `L305` cho đồng nhất); đổi `L457–458` sang `LEFT JOIN` + lọc `app_reviewer` ở `L465`. |
| **`QC-DATA-04`** | `docs/chien-luoc-24h/04-data-da-ds/luong-du-lieu-va-analytics.md:L122-L126, L437-L440` | **`Gợi ý`** | `TC-3` | 1. **Biên bảng trống ở SQL 4.1 (`L437–L440`)**: `FROM unified_activity ua CROSS JOIN vn_bounds b CROSS JOIN north_star ns GROUP BY ns.weekly_completed_reads` trả về **0 dòng** khi `unified_activity` trống (Ngày 0); đổi thành `FROM vn_bounds b CROSS JOIN north_star ns LEFT JOIN unified_activity ua ON true` sẽ luôn trả đúng 1 dòng toàn `0`.<br>2. `L122` chú thích *"Tạo trước **3** phân vùng tháng"* nhưng `L123–126` chỉ tạo **2** phân vùng (`2026_11`, `2026_12`). | Điều chỉnh nhẹ khi đưa SQL vào `AnalyticsService` / migration. |
| **`QC-DATA-05`** | `luong-du-lieu-va-analytics.md:L350, L684` & `khoa-hoc-du-lieu-va-ranking.md:L833` | **`Gợi ý`** | `TC-2`, Khớp liên khối | 1. `L350` lấy ví dụ `voice_id` là `vieneu_v3_hanoi_f01`, còn mô hình quán quân hiện hành ở `workers/tts/TRAINING-LOG.md` là `nam_r2_all_r32` (giọng nam).<br>2. Mức trần bảo thủ 20k MAU `3,15tr` trích từ PMO `#54` cần cập nhật tự động theo bản V2 của PMO sau `QC-PMO-04` (`3,01tr` hoặc có giải trình `+142k`). | Đồng bộ ký hiệu `voice_id` với `@ai-lead` và con số trần 20k MAU khi `@pmo-lead` hoàn tất Vòng 2. |

---

## 3. Bằng Chứng Xác Minh Trực Tiếp Đạt Chuẩn 100% (Codebase, SQL PGlite, ML Logs & Toán)

1. **Thực thi SQL thực tế trên PostgreSQL nhúng (PGlite `pgvector 0.8.7` + schema `06a`)**:
   - **10/10 khối SQL trong `luong-du-lieu-va-analytics.md`** (`L97` phân vùng + BRIN `minmax_multi` + partial unique, `L368`, `L445`, `L541`, `L633`, `L687`, `L835`, `L965`, `L1028` `[DQ-01..05]` POSIX regex VN/SĐT/CCCD/tọa độ, `L1098`) **chạy thành công 100%, 0 lỗi cú pháp hay sai tên cột**.
   - **Các truy vấn có tham số trong `khoa-hoc-du-lieu-va-ranking.md`**: `TrendingJob.recompute()` (`L339–473`, gồm cả biểu thức hex jitter `('x' || SUBSTRING(MD5(...), 1, 8))::bit(32)::bigint`), `halfvec(1024)` + HNSW, `SET LOCAL hnsw.iterative_scan = 'strict_order' | 'relaxed_order'`, truy vấn Similarity (`L155`) và Related (`L189`) **đều chạy thành công 100% trên PGlite `pgvector 0.8.7`**.
2. **Xác minh 100% trích dẫn Codebase (khớp chính xác từng dòng)**:
   - `packages/shared/src/schemas/analytics.ts` (256 dòng, đúng 20 sự kiện `ALLOWED_ANALYTICS_EVENTS`), `apps/api/src/modules/analytics/analytics.service.ts` (263 dòng, `activity_30d` tại `L138–172`), `apps/mobile/src/lib/analytics-queue.ts` (241 dòng), `share-reward.controller.ts:L68` & `quests.service.ts:L83,133` (`'story_share_opened'` thật sự nằm ngoài 20 sự kiện!), `scan.service.ts` (145 dòng), `admin-review.service.ts:L23, L326-333, L455-456, L514`, `moderation-decision.service.ts:L172-206, L226-236`, `worker-internal.service.ts:L425`, `trending.job.ts:L13,22,57,98`, `feed.service.ts:L228,299,386`, `pioneer.service.ts:L45,69`, `account-deletion.service.ts:L202-338`, `infra/postgres/Dockerfile` (`postgis/postgis:16-3.5` + `postgresql-16-pgvector`).
3. **Xác minh 100% Log Huấn luyện ML trên ổ đĩa (`D:\nghe-ke-ml\runs\moderator\`)**:
   - `bge-m3-expanded.json`: `dev_only_57` (`0.9562 / 0.9316`, `0.4546`, `27/28`, `0/24`) và `dev_plus_sft_r2_clean` (`850` mẫu, `0.9575 / 0.9340`, `0.3511`, `6/24` PASS FP = `25%`) — **khớp chính xác từng chữ số**.
   - `r1_eval_golden.json`: `agreePct = 84`, `recallPct = 89.3`, `severeCaught = "25/28"`, `severeLeaked = 1` (`viol-036` L4), `passedAllGates = false` — **khớp chính xác 100%**.
4. **Xác minh 100% Toán học (CSDI 34 tỉnh, pgvector RAM, CUPED/MDE, `bang-cham-cheo-data.md`)**:
   - Bảng CSDI `L600–634`: **34/34 mã tỉnh khớp 100% `provinces.ts`** (`0` thiếu, `0` thừa), **0 sai lệch công thức** trên cả 34 hàng (`D_p`, `DR^(300)`, `H3`), tổng chính xác tuyệt đối **`64.195` ô H3 · `300` · `500` · `1.500` truyện** (kèm chú thích làm tròn minh bạch tại `L636`).
   - Bảng RAM/đĩa pgvector `L80–83`: khớp chính xác tới `0,1 MB` (`9,1 / 90,6 / 452,8 / 905,5 MB` vs `4,6 / 45,6 / 228,2 / 456,3 MB`).
   - Toán CUPED/MDE `L802–808`: `1 - 0,65² = 57,75%` (giảm `42,25%` phương sai), MDE thô `14,6%` → CUPED `11,1%` (`n=1.000/nhóm`), `9,2%` → `7,0%` (`n=2.500/nhóm`), nhị phân `p=0,5` = `6,26 ≈ 6,3 điểm %` — **khớp 100%**.
   - `bang-cham-cheo-data.md`: đủ 3 bảng bắt buộc, 6/6 hàng tổng điểm (`87, 89, 97, 96, 98, 97`) cộng đúng 100%.
