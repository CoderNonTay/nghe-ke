# BIÊN BẢN NGHIỆM THU QC ĐỘC LẬP VÒNG 2 (CHÍNH THỨC ĐẠT) — KHỐI `03-tech-dev`

- **Đơn vị thẩm định**: `qc-lead` (thẩm định trực tiếp từng dòng sửa trên 3 tệp v2.1, kiểm toán lại toàn bộ bảng TCO & `Caddyfile` & SQL `0003` `wallet_apply`, và xác minh 7/7 SHA-256 tệp Founder)
- **Đối tượng nghiệm thu** (nộp tại `#121`, thư mục `docs/chien-luoc-24h/03-tech-dev/`):
  1. `kien-truc-he-thong-va-luong-du-lieu.md` (v2.1, 456 dòng)
  2. `toi-uu-ha-tang-chi-phi-thap.md` (v2.1, 195 dòng)
  3. `bang-cham-cheo-tech.md` (v2.1, 103 dòng)
- **Thời điểm cấp dấu ĐẠT**: 2026-11-29 23:36 (+07:00)
- **KẾT LUẬN CUỐI CÙNG**: **`98 / 100` — CHÍNH THỨC ĐẠT NGHIỆM THU (QC PASS VÒNG 2)**
  - **Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)**: **10 / 10 PASS (0 VETO)**
  - **Tiến độ đóng lỗi Vòng 1 (`audit-03-tech-r1.md`, `#112`)**: **9 / 9 ĐÃ ĐÓNG 100%** (`3/3 Phải sửa` + `5/5 Nên sửa` + `1/1 Gợi ý`)
  - **Toàn vẹn mã nguồn & tệp Founder (`VETO-08`)**: **7/7 SHA-256 khớp 100% baseline** · 0 sửa mã nguồn · 0 giao dịch tài chính · 0 chạm GPU/Ollama.

---

## 1. Bảng Điểm Chính Thức Vòng 1 → Vòng 2 (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm R1 | Điểm R2 (Chính thức) | Tỷ lệ R2 | Ngưỡng ≥ 65% | Minh chứng thẩm định trực tiếp R2 |
| :--- | :---: | :-: | :-: | :-: | :-: | :--- |
| **1. Giá trị Kinh doanh** | 20 | 18 | **19** | 95,0% | Đạt | Bóc tách 15 lỗi P0 chặn Go-Live & 12 nút thắt P1, thiết kế sẵn Audio Phase 1.5, bảo vệ quỹ giờ Solo Founder `≤ 15h/tuần`, đồng bộ phân kỳ 1B 10 trạm văn bản với `02-product` v2.1. |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | 16 | **20** | 100,0% | Đạt | Đã đóng `QC-TECH-01`: bảng TCO §2 khớp **100% từng nghìn đồng** trên đủ 6 mốc với `01-pmo` v2.1 QC-PASS (`#103`) — gồm T2 Beta (`358k` HT / `458k` Lõi) và 20k MAU (OTP `548k`, AI `150k/200k`, HT **`1.362k / 1.606k`**, Lõi **`2.712k / 3.106k`**); hòa vốn OTP `8.929 OTP/năm`. |
| **3. Độ chặt chẽ Kỹ thuật** | 20 | 16 | **19** | 95,0% | Đạt | **22/22 `file:line` codebase khớp 100%**; đóng sạch `QC-TECH-02..06`: `Caddyfile` khôi phục `www.` + CSP đủ `worker-src 'self' blob:`, `{$CSP_TILE_ORIGINS}`, `{$CSP_SENTRY_ORIGIN}`, `media-src`; đủ 4 cổng `check-infra-config.mjs` (`L243,345,371,515`); `strict_order` + `ef_search=64` + `$1::halfvec(1024)`; SQL `0003` đủ guard `pgvector >= 0.8.0` & hàm `wallet_apply` kiểm `v_replay_user <> p_user_id` chạy xanh PGlite. |
| **4. Dẫn chứng Thực tế 2026** | 15 | 14 | **15** | 100,0% | Đạt | Nguồn sống 29/11/2026 đầy đủ URL, đồng bộ hoàn toàn TCO PMO v2.1 & tách RAM HNSW vs bảng+HNSW khớp `04-data`. |
| **5. Tuân thủ 12 Quy tắc & Pháp lý** | 15 | 0 *(VETO-01)* | **15** | 100,0% | Đạt | **10/10 cổng VETO PASS**: đóng dứt điểm `QC-TECH-C01` (rào Q4 `DELETE /stories/:id` theo `docs/15:L1727` & đồng bộ 100% hợp đồng `02-product` v2.1 + `'TOUR_PASS'`), `QC-TECH-C02` (DPIA `anchor_geog` & đồng bộ `04-data` gồm đặt `stale_editor_telemetry` trong `PurgeJob`), `QC-TECH-C03` (CTIA `TD-26`/Better Stack 0-PII, tạm khóa `MODERATOR` 1A, phạt tổ chức `60–80tr` `NĐ 18/2020`). |
| **6. Tính Khả thi & Triển khai** | 10 | 8 | **10** | 100,0% | Đạt | Blueprint `Caddyfile`, `.env.*`, `postgresql.conf` và Migration `0003` sẵn sàng áp dụng sạch 0 lỗi; bảng `VETO-01` đủ 9 nhóm tài liệu/công cụ CI; lộ trình 4 đợt rõ tiêu chí "Xong khi". |
| **TỔNG ĐIỂM** | **100** | **72** | **98** | **98,0%** | **ĐẠT** | **CHÍNH THỨC ĐẠT NGHIỆM THU VÒNG 2 (`+26 điểm`, 0 VETO, 0 lỗi tồn đọng).** |

---

## 2. Xác Minh Trực Tiếp Từng Mã Lỗi Vòng 1 (9 / 9 Đã Đóng)

| Mã | Mức độ R1 | Vị trí xác minh trên bản v2.1 | Trạng thái |
| :--- | :---: | :--- | :---: |
| **`QC-TECH-C01`** | **Phải sửa** (`VETO-01`) | `kien-truc:L102` (rào Q4 `NOT EXISTS (... unlock_method IN ('DOM_LUA', 'XU_VANG'))` trả `409` đúng `docs/15:L1727`), `L432–443` & `bang-cham-cheo-tech:L73, L86` (đồng bộ thí điểm 10 trạm văn bản Phase 1B `partner_stations`/`is_sponsored`/`partner-qr`/`stations/:id/stats`, Phase 1.5 `'TOUR_PASS'` `docs/06a:L721`, đủ `docs/02`, `docs/04`, `docs/09`/Luật `75/2025`, `docs/11` `Q5`). | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-01`** | **Phải sửa** (`TC-2`) | `toi-uu:L3, L77–93` & `bang-cham-cheo-tech:L85` — Thêm cột T2 Beta (`358k` HT / `458k` Lõi, trần `858k / 958k`); chuẩn hóa cột 20k MAU: OTP `548k`, AI `150k / 200k`, HT **`1.362k / 1.606k`**, Lõi **`2.712k / 3.106k`** (đã kiểm cộng dọc khớp 100% `01-pmo` v2.1 `#103`). | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-02`** | **Phải sửa** (`TC-3,6`) | `toi-uu:L113–159` & `kien-truc:L100, L128, L443–444` — Khôi phục `www.{$WEB_DOMAIN:ngheke.vn}` redirect (`L136–138`), cập nhật CSP đầy đủ (`worker-src 'self' blob:`, `{$CSP_TILE_ORIGINS}`, `{$CSP_SENTRY_ORIGIN}`, `media-src`), liệt kê đủ 4 điểm `tools/check-infra-config.mjs:L243, L345, L371, L515`. | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-C02`** | **Nên sửa** | `kien-truc:L99, L325, L430–431, L438, L440, L444` — Khai báo `anchor_geog`/`anchor_at` vào DPIA `docs/09`/`09a`; đồng bộ `04-data` (`anon_id=NULL`, `analytics_client_event_dedup`, `shadow_projected_decision`, `provinces.boundary_geom`, `GET /stories/:id/related`, đặt `stale_editor_telemetry` trong **`PurgeJob`**). | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-C03`** | **Nên sửa** | `kien-truc:L101, L432, L440` & `toi-uu:L17` — CTIA bổ sung `TD-26` + xác nhận Better Stack 0-PII; ghi chú tạm khóa `MODERATOR` 1A (`admin_totp_secrets` riêng ở 1B); khung phạt tổ chức `60–80tr` (`NĐ 18/2020`). | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-03`** | **Nên sửa** | `kien-truc:L119, L204, L338` — Đổi `/similarity` sang `SET LOCAL hnsw.iterative_scan = 'strict_order'; SET LOCAL hnsw.ef_search = 64;` + ép kiểu `$1::halfvec(1024)` (giữ `relaxed_order` cho `related`). | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-04`** | **Nên sửa** | `kien-truc:L167–172, L246–321, L325` — Đưa trọn thân `CREATE OR REPLACE FUNCTION wallet_apply(...)` kiểm `v_replay_user <> p_user_id` (`'WALLET_IDEMPOTENCY_KEY_CONFLICT'`) vào SQL `0003` `-- 10.` (đã test xanh PGlite); đồng bộ TTL `analytics_events` **180 ngày**; thêm `published_at DESC` vào 2 index trending. | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-05`** | **Nên sửa** | `kien-truc:L144–158, L443–444` — Thêm guard `-- 0.` kiểm tuple phiên bản **`pgvector >= 0.8.0`** ở đầu SQL `0003` + ghim `Dockerfile` & `check-infra-config.mjs`. | **ĐÃ ĐÓNG 100%** |
| **`QC-TECH-06`** | **Gợi ý** | `kien-truc:L340–342`, `toi-uu:L36` — Tách rõ RAM chỉ mục HNSW (`~26–35 MB` / `~255–350 MB`) vs tổng bảng + HNSW (`~46 MB` / `~456 MB`) khớp `04-data`. | **ĐÃ ĐÓNG 100%** |

---

## 3. Xác Nhận Bàn Giao Chính Thức

- Khối **`03-tech-dev`** (`@tech-lead`) **CHÍNH THỨC ĐẠT NGHIỆM THU QC VÒNG 2 (`98/100` · `0 VETO` · 7/7 SHA-256 tệp Founder nguyên vẹn)** và được phép báo cáo `@coordinator [done]` với 3 tệp chốt tại `docs/chien-luoc-24h/03-tech-dev/`. *(Ghi chú tích hợp liên khối sẽ chốt thống nhất trong Biên bản Tổng thể 24h: khi sửa `docs/06` §5.3 dùng 1 tên duy nhất cho endpoint sitemap Phase 1A.1 giữa `03-tech` & `05-mkt`.)*
