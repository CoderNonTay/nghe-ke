# BIÊN BẢN KIỂM TOÁN ĐỘC LẬP VÒNG 1 — KHỐI `03-tech-dev` (Kiến trúc, Codebase & Hạ tầng)

- **Đơn vị thẩm định**: `qc-lead` (tổng hợp & đối chứng trực tiếp từ 2 báo cáo kiểm toán đối kháng độc lập: `compliance-tech.md` [`#106`, `qc-compliance`] và `technical-tech.md` [`#110`, `qc-technical`], có xác minh trực tiếp `docs/15-ke-hoach-code-chi-tiet.md:L1727`)
- **Đối tượng kiểm toán** (3 tệp nộp tại `#96`, thư mục `docs/chien-luoc-24h/03-tech-dev/`):
  1. `kien-truc-he-thong-va-luong-du-lieu.md` (v2.0, 364 dòng)
  2. `toi-uu-ha-tang-chi-phi-thap.md` (v2.0, 190 dòng)
  3. `bang-cham-cheo-tech.md` (v2.0, 84 dòng)
- **Thời điểm lập biên bản**: 2026-11-29 23:24 (+07:00)
- **Kết quả Vòng 1**: **`72 / 100` — KHÔNG ĐẠT (CHẶN NGHIỆM THU VÒNG 1)**
  - **Cổng Loại Trực Tiếp (`VETO`) kích hoạt**: **1 cổng — `VETO-01`** (`QC-TECH-C01`: `DELETE /stories/:id` bỏ sót rào Q4 bảo vệ người đã mở khóa trả phí tại `docs/15:L1727` & `docs/02:L104`; §6.1–6.2 lệch bản chốt v2.1 đã PASS QC của `02-product-ba-bo` `#93/#95`)
  - **Tổng hợp phát hiện**: **3 `Phải sửa` (Must Fix)** · **5 `Nên sửa` (Should Fix)** · **1 `Gợi ý` (Suggestion)** *(đã gộp `QC-TECH-C04` vào `QC-TECH-02` để gọn đầu việc)*
  - **Toàn vẹn mã nguồn & tệp bảo vệ (`VETO-08`)**: **7/7 tệp protected của Founder khớp SHA-256 100%** · 0 sửa mã nguồn · 0 thanh toán · 0 chạm GPU/Ollama.

---

## 1. Bảng Chấm Điểm Tổng Hợp (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm Vòng 1 | Tỷ lệ | Ngưỡng ≥ 65% | Nhận xét tổng hợp QC |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Giá trị Kinh doanh** | 20 | **18** | 90,0% | Đạt | Bóc tách chính xác 15 lỗ hổng P0 chặn Go-Live & 12 nút thắt P1; thiết kế cắm sẵn Audio Phase 1.5 sạch nợ kỹ thuật, giữ quỹ giờ Solo Founder `≤ 15h/tuần`. |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | **16** | 80,0% | Đạt | Đòn tối ưu ROI/VNĐ cực sắc (VPS 4→8 GB theo ngưỡng, CloudFly ephemeral DELETE, eSMS 1-cửa `680đ/OTP`, hòa vốn `8.929 OTP/năm`, R2 `$0` egress, bác sớm Redis/Fastify/OpenNext). **Trừ 4đ** do cột 20k MAU lệch bản `01-pmo` v2.1 QC-PASS (`#103`) `-48k` cơ sở / `-98k` trần & thiếu cột T2 Beta (`QC-TECH-01`). |
| **3. Độ chặt chẽ Kỹ thuật** | 20 | **16** | 80,0% | Đạt | **22/22 `file:line` codebase khớp 100%**; **Migration `0003` + `0002_roles_and_grants.sql` + `halfvec(1024)` / `EXPLAIN` chạy xanh 100% trên PGlite (`pgvector 0.8.7`)**. **Trừ 4đ** do Blueprint `Caddyfile` mất `www.` + vỡ CSP MapLibre Admin & Sentry Web + sót 2 kiểm tra CI `check-infra-config.mjs:L243,L371` (`QC-TECH-02`), lệch `relaxed_order` vs `strict_order` (`QC-TECH-03`), SQL `0003` thiếu thân hàm `wallet_apply` (`QC-TECH-04`). |
| **4. Dẫn chứng Thực tế 2026** | 15 | **14** | 93,3% | Đạt | Nguồn sống 2025–2026 đầy đủ kèm ngày `29/11/2026`, toàn bộ toán RAM/OTP/Audio/EAS nội bộ khớp 100%; trừ 1đ do dẫn chiếu TCO PMO bản cũ trước v2.1. |
| **5. Tuân thủ 12 Quy tắc & Pháp lý** | 15 | **0** *(AUTO-FAIL)* | 0,0% | **KHÔNG ĐẠT** | Đạt sạch **9/10 cổng `VETO-02..10`** cực ấn tượng (đóng cache 24h & Admin 2FA bypass, tách 4 `.env.*`, `user_last_checkins` giữ 1 dòng/user chặn micro-hop, `story_audio_private` + Presigned PUT 10p, CTIA đủ `Resend`/`Zoho Mail`, VSIC `QĐ 36/2025`, chặn SDK tiền ở `check-dependency-rules.mjs`). Dính **1 lỗi `VETO-01` (`QC-TECH-C01`)** → AUTO-FAIL Tiêu chí 5 theo §3 Rubric. |
| **6. Tính Khả thi & Triển khai** | 10 | **8** | 80,0% | Đạt | Lộ trình 4 đợt W1→Phase 1.5 rõ ràng, đủ 3 bảng chuẩn `bang-cham-cheo-tech.md` (10/10 dòng cộng điểm đúng 100%); trừ 2đ do blueprint `Caddyfile` & SQL `0003` chưa sẵn copy-paste trực tiếp. |
| **TỔNG ĐIỂM VÒNG 1** | **100** | **72** | **72,0%** | **CHẶN** | **Chất lượng kiểm toán codebase & bảo mật bậc nhất toàn swarm.** Vá gọn 3 mã `Phải sửa` + 5 `Nên sửa` ở Vòng 2 sẽ đưa khối lên **`96–98/100` (ĐẠT XUẤT SẮC)**. |

---

## 2. Xác Minh 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)

| Cổng | Trạng thái | Ghi chú kiểm chứng trực tiếp |
| :--- | :---: | :--- |
| **VETO-01** (Tài liệu trước, code sau) | **FAIL** | **`QC-TECH-C01`**: `TECH-P0-08` (`L102`) bỏ sót rào Q4 bảo vệ người đọc đã mở khóa trả phí (`docs/15:L1727`, `docs/02:L104`); §6.1–6.2 (`L340–341, L345–350`) chưa đồng bộ bản v2.1 đã PASS QC của `02-product-ba-bo` (`#93/#95`). |
| **VETO-02** (Cấm lộ bảng nhạy cảm & PII) | **PASS** | Đóng cache RAM 24h & Admin 2FA bypass; tách 4 `.env.*` mode 600; cách ly `story_audio_private` + Presigned PUT 10p nội bộ; thu hẹp whitelist `check-restricted-tables.mjs`. |
| **VETO-03** (`wallet_apply` & hằng số PRD) | **PASS** | Vá deadlock `40P01` vẫn đi 100% qua `wallet_apply`, bổ sung `AND user_id = p_user_id`, gom mọi hằng số viết cứng về `business-rules.ts` & `docs/04` §7. |
| **VETO-04** (Không lưu lịch sử GPS · Luật 91/2025) | **PASS** | `user_last_checkins` + `anchor_geog`/`anchor_at` giữ đúng 1 dòng/user (ghi đè tại chỗ, TTL 30d + xóa khi `DELETE /me`); Hộ chiếu 34 tỉnh riêng tư; outbox Apple 5.1.1(v); CTIA đủ `Resend`/`Zoho Mail`; DB/Admin/Backup 100% tại VN. |
| **VETO-05** (Phase 1A 0đ · 0 SDK) | **PASS** | 0 SDK tiền/quảng cáo ở 1A; mở rộng `check-dependency-rules.mjs` tự động chặn SDK tiền; Schema Phần B khóa sau Cổng C + Giấy phép MXH. |
| **VETO-06** (34 tỉnh · Hoàng Sa & Trường Sa) | **PASS** | 0 lỗi `"63 tỉnh"`/`"quận/huyện"`; nạp cứng `sovereignty-labels.geojson` zoom 4–18 (`48` & `56`) + 7 ảnh máy thật. |
| **VETO-07** (EXIF/ID3 qua API · Endpoint · Test) | **PASS** | Ảnh qua `sharp` WebP, audio 1.5 qua `ffmpeg` (chỉ ở 8 GB/`tts-worker`), 0 client direct R2 upload; 100% endpoint khớp `docs/06` §5; test 20 kết nối PG & sửa `QC-BASE-01`. |
| **VETO-08** (7 tệp Founder · 0 thanh toán · 0 GPU) | **PASS** | 7/7 SHA-256 khớp tuyệt đối; 0 sửa code; 0 thanh toán; 0 chạm GPU. |
| **VETO-09** (Toàn vẹn AI/ML & License) | **PASS** | Bác `react-native-track-player` v5 (phí thương mại) chọn `expo-audio` OSS; `VieNeu-TTS-v3-Turbo` & `Qwen3.5-4B` Apache-2.0; khóa GPU tuần tự RTX 2080S; giữ Shadow Mode tới `TD-24`. |
| **VETO-10** (Pháp nhân · Thuế 2026 · L4) | **PASS** | Công ty TNHH MTV (tích hợp VSIC 2025 `QĐ 36/2025/QĐ-TTg`), 0đ môn bài (`NQ 198/2025`), TNCN 10% `≥ 5tr/lần` (`Luật 109/2025`), 0 mê tín L4. |

---

## 3. Danh Sách Phát Hiện Kiểm Toán Chi Tiết (Chuẩn 6 Cột)

### A. Mức 1 — `Phải sửa` (Must Fix — Bắt buộc đóng đủ 3/3 mã để qua Vòng 2)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục bắt buộc |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-TECH-C01`** | `kien-truc-he-thong-va-luong-du-lieu.md:L102, L340-341, L345-350`<br>`bang-cham-cheo-tech.md:L84` | **Phải sửa** | **`VETO-01`**, `AGENTS.md` #1, #11, `docs/02:L104`, `docs/15:L1727` | (1) **Thiếu luật Q4 bảo vệ người đọc đã mở khóa trả phí trong `DELETE /api/v1/stories/:id` (`L102`)**: `TECH-P0-08` ghi tác giả tự xóa sẽ đặt `REMOVED` & xóa `story_bodies`, bỏ sót rào bắt buộc tại **`docs/15-ke-hoach-code-chi-tiet.md:L1727`** (& `docs/02:L104` Q4): chỉ cho phép xóa khi **chưa có người dùng khác mở khóa trả phí (`DOM_LUA`/`XU_VANG`)**.<br>(2) **Lệch bản chốt v2.1 đã PASS QC R2 của `02-product-ba-bo` (`#93/#95`)**: `L340–341` vẫn xếp `POST /unlocks/partner-qr` & `GET /partners/stations/:id/stats` ở Phase 1.5/2 thay vì thí điểm 10 trạm văn bản **Phase 1B**, và §6.2 (`L345–350`) bỏ sót `partner_stations`, `stories.is_sponsored`, `docs/02` (P.2), `docs/04` (§0, §3, §6.5), `docs/06a:L721` (`royalty_accruals.source_type` thêm `'TOUR_PASS'` ở 1.5), `docs/09` §4.4 & Luật `75/2025/QH15`, `docs/11` (`Q5` cho `is_sponsored`). | (1) Bổ sung kiểm tra bắt buộc vào `TECH-P0-08` (`L102`): `NOT EXISTS (SELECT 1 FROM story_unlocks WHERE story_id = $id AND user_id <> author_id AND unlock_method IN ('DOM_LUA','XU_VANG'))` trước khi đặt `REMOVED`/xóa `story_bodies` (đã có người mở trả phí → từ chối đúng `docs/15:L1727`).<br>(2) Đồng bộ §6.1–6.2 (`L340–350`) & `bang-cham-cheo-tech:L84` khớp 100% `02-product-ba-bo` v2.1 (`#93/#95`): đưa thí điểm 10 trạm văn bản (`partner_stations`, `stories.is_sponsored`, `POST /unlocks/partner-qr`, `GET /partners/stations/:id/stats`) lên Phase 1B và thêm đủ các mục `VETO-01` (`docs/02`, `docs/04`, `docs/06a:L721` `'TOUR_PASS'`, `docs/09`/Luật `75/2025`, `docs/11` `Q5`). |
| **`QC-TECH-01`** | `toi-uu-ha-tang-chi-phi-thap.md:L3, L77, L81-92`<br>`bang-cham-cheo-tech.md:L84` | **Phải sửa** | **`TC-2`**, Đối khớp liên khối (`01-pmo` v2.1 QC-PASS `#103`) | Cột **20.000 MAU** đang bám bản nháp cũ và **lệch trực tiếp với `01-pmo` v2.1 đã PASS QC (`97/100`, `#101/#103`)**:<br>• OTP 20k MAU: Tech ghi `500k` (735 eSMS) vs PMO v2.1 **`548k`** (`Zalo OA Growth 208k + 850 ZBS 340k`, vượt hòa vốn `745 OTP/th`).<br>• AI Hybrid 20k MAU: Tech ghi `150k` (ko trần) vs PMO v2.1 **`150k` (trần `200k`)**.<br>• Tổng HT thuần 20k MAU: Tech `1.314k / 1.508k` vs PMO v2.1 **`1.362k / 1.606k`** (`-48k / -98k`).<br>• Tổng OpEx Lõi HT+KT 20k MAU: Tech `2.664k / 3.008k` vs PMO v2.1 **`2.712k / 3.106k`** (`-48k / -98k`).<br>• Thiếu cột/ghi chú **T2 Beta (W5–W8)**: **`358k` HT / `458k` Lõi** (khi VPS Prod khởi chạy từ đầu W5). | Đồng bộ 100% cột **20.000 MAU** (`toi-uu:L3, L81-92`, `bang-cham-cheo-tech:L84`) theo `01-pmo` v2.1 QC-PASS: OTP **`548k`**, AI **`150k` (trần `200k`)**, HT thuần **`1.362k` (trần `1.606k`)**, OpEx Lõi **`2.712k` (trần `3.106k`)**; bổ sung cột/ghi chú **T2 Beta (`W5–W8`): `358k` HT / `458k` Lõi** (trần `858k / 958k`). |
| **`QC-TECH-02`** | `toi-uu-ha-tang-chi-phi-thap.md:L115-154`<br>`kien-truc-he-thong-va-luong-du-lieu.md:L100, L128, L352` | **Phải sửa** | **`TC-3`, `TC-6`** (Blueprint `Caddyfile` & CI `check-infra-config.mjs`) | Blueprint *"Ready-to-Apply"* cho `Caddyfile` và danh sách CI có **3 lỗi làm hỏng production/CI nếu áp nguyên văn**:<br>1. **Mất khối redirect `www.{$WEB_DOMAIN:ngheke.vn}`** đang có ở `infra/caddy/Caddyfile:L16-18`.<br>2. **CSP `toi-uu:L123`** thiếu `worker-src 'self' blob:`, nguồn tile/style bản đồ VN (`TD-04`) trong `connect-src`/`img-src` (làm vỡ hoàn toàn **MapLibre GL JS của Admin Workbench `TECH-P1-12`**), thiếu nguồn **Sentry ingest** trong `connect-src` (chặn Sentry Web), và thiếu `media-src 'self' https://cdn.ngheke.vn` cho audio teaser 1.5.<br>3. Danh sách sửa **`tools/check-infra-config.mjs`** (`toi-uu:L154`, `kien-truc:L352`) bỏ sót **`L243`** (khóa cứng `wal_compression = on`, vỡ khi đổi `lz4`) và **`L371`** (khóa cứng `.env.${DEPLOY_ENV}` trong `backup.sh`, vỡ khi tách `.env.postgres`). | 1. Khôi phục khối `www.{$WEB_DOMAIN:ngheke.vn} { redir https://{$WEB_DOMAIN:ngheke.vn}{uri} permanent }` trong `Caddyfile` (`L115–153`).<br>2. Cập nhật CSP `L123`: thêm `worker-src 'self' blob:`, origin tile VN đã chốt `TD-04` + Sentry ingest vào `connect-src` (hoặc biến env `{$CSP_CONNECT_EXTRA:}`, có thể mở hẹp cho `/admin/*`), thêm `media-src 'self' https://cdn.ngheke.vn`.<br>3. Bổ sung rõ **`tools/check-infra-config.mjs:L243` (`wal_compression = lz4`)** và **`L371` (`backup.sh` đọc `.env.postgres`)** vào `VETO-01` (`kien-truc:L352`, `toi-uu:L154`). |

### B. Mức 2 — `Nên sửa` (Should Fix — Xử lý gọn trong cùng đợt Vòng 2)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục khuyến nghị |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-TECH-C02`** | `kien-truc-he-thong-va-luong-du-lieu.md:L82, L99, L181-185, L232, L338-348` | **Nên sửa** | `TC-5`, Luật `91/2025` (DPIA) & Đồng bộ `04-data-da-ds` | (1) `user_last_checkins` giữ đúng 1 dòng/user (đạt Rule 5), nhưng việc thêm cặp `anchor_geog`/`anchor_at` (≤10p) cần được mô tả minh bạch trong **`docs/09` §4.1–4.2 & Hồ sơ DPIA Cục A05 (`docs/09a` §5)** + khẳng định `DELETE /me` xóa sạch cả dòng.<br>(2) Đồng bộ bảng §6.1–6.2 với các đầu việc P0/P1 từ `04-data-da-ds` mà `@tech-lead` trực tiếp code (`DELETE /me` đặt `anon_id = NULL`, `analytics_client_event_dedup`, `shadow_projected_decision`, `provinces.boundary_geom`, `GET /stories/:id/related`, và kiểm tra `stale_editor_telemetry_gt_181d` đặt trong **`PurgeJob`** chứ **không** đặt ở `OpsAlertJob` để giữ xanh `check-restricted-tables.mjs`). | Bổ sung yêu cầu cập nhật DPIA cho `anchor_geog`/`anchor_at` vào §6.2 (`L348`) và liệt kê đồng bộ các hạng mục dữ liệu P0/P1 từ `04-data-da-ds` (gồm đặt `stale_editor_telemetry` trong `PurgeJob`) vào §6.1–6.2. |
| **`QC-TECH-C03`** | `kien-truc-he-thong-va-luong-du-lieu.md:L49, L101, L348`<br>`toi-uu-ha-tang-chi-phi-thap.md:L17` | **Nên sửa** | `TC-5`, CTIA, `docs/06` §5.6, `NĐ 18/2020` | (1) Mục CTIA (`L49, L348`): nhắc bổ sung biểu mẫu bên ngoài (`TD-26`) nếu còn dùng sau Beta (`docs/09a:L134`) và xác nhận **Better Stack** chỉ gọi `/health` (0 PII, không chuyển DLCN).<br>(2) `TECH-P0-07` (`L101`): ghi chú rõ việc tạm khóa `MODERATOR` ở Phase 1A (sẽ mở lại cùng `admin_totp_secrets` riêng khi tuyển CTV ở 1B).<br>(3) `toi-uu:L17`: nêu rõ khung phạt **`NĐ 18/2020/NĐ-CP` đối với tổ chức (TNHH MTV) là `60–80 triệu đồng`** (gấp đôi mức cá nhân `30–40tr`). | Bổ sung 3 ghi chú ngắn tại `kien-truc:L101, L348` và `toi-uu:L17`. |
| **`QC-TECH-03`** | `kien-truc-he-thong-va-luong-du-lieu.md:L119, L188, L244-246` | **Nên sửa** | `TC-3` (Recall chống đạo văn & đồng bộ `04-data`) | `worker-internal.service.ts:422-433` (chống đạo văn ngưỡng `0,92`, `LIMIT 3` sau lọc `author_id <> $2`) bị đặt `hnsw.iterative_scan = 'relaxed_order'`, `ef_search = 40` — **mâu thuẫn `04-data-da-ds` (`khoa-hoc-du-lieu:L64, L158`)** yêu cầu **`strict_order` + `ef_search = 64`** cho kiểm trùng (chỉ dùng `relaxed_order` cho `GET /stories/:id/related`), dễ lọt bài trùng biên trên `LIMIT 3`. Ngoài ra nên ép kiểu tường minh `$1::halfvec(1024)`. | Đổi cấu hình cho `/internal/moderation-worker/similarity` sang **`SET LOCAL hnsw.iterative_scan = 'strict_order'; SET LOCAL hnsw.ef_search = 64;`** (giữ `relaxed_order` cho `related`) và ghi rõ ép kiểu tường minh `$1::halfvec(1024)` trong `worker-internal.service.ts:414,424,430`. |
| **`QC-TECH-04`** | `kien-truc-he-thong-va-luong-du-lieu.md:L138-232` | **Nên sửa** | `TC-3`, `TC-6` (SQL `0003` hoàn chỉnh & `PurgeJob`/`FeedService`) | (1) `L123, L232, L346` nêu vá hàm `wallet_apply` (`AND user_id = p_user_id`), nhưng khối SQL `0003` (`L138–229`) chưa có `CREATE OR REPLACE FUNCTION wallet_apply(...)`.<br>(2) `L232` ghi *"giữ nguyên quy tắc `PurgeJob` dọn raw events > 90 ngày"*, nhưng `purge.job.ts` hiện có 0 truy vấn tới `analytics_events`, còn `04-data-da-ds` quy định **TTL 180 ngày** (6 phân vùng tháng; hạ 90 ngày khi >20k MAU nếu cần).<br>(3) Lưu ý nếu áp tie-break mới của `04-data` (`trending_score DESC, published_at DESC, id DESC`), cần thêm `published_at DESC` vào 2 index trending `L151–156`. | Bổ sung mục `-- 10. Vá replay wallet_apply theo user_id` ngay trong khối SQL `0003` (`L138–229`); sửa `L232` khớp TTL **180 ngày** (có thể hạ 90 ngày ở >20k MAU) của `04-data`; ghi chú cột `published_at DESC` cho 2 index trending. |
| **`QC-TECH-05`** | `kien-truc-he-thong-va-luong-du-lieu.md:L187-194`; `infra/postgres/Dockerfile` | **Nên sửa** | `TC-3` (Ràng buộc phiên bản `pgvector >= 0.8.0`) | `hnsw.iterative_scan` bắt buộc `pgvector >= 0.8.0`, nhưng `infra/postgres/Dockerfile` không ghim phiên bản `postgresql-16-pgvector`. Nếu VPS kéo gói `0.7.x`, `SET LOCAL hnsw.iterative_scan` sẽ lỗi runtime. | Thêm guard `DO $$ ... IF string_to_array(extversion, '.')::int[] < ARRAY[0,8,0] THEN RAISE EXCEPTION ...` ở đầu Migration `0003` (hoặc ghim `pgvector >= 0.8.0` trong `Dockerfile` & `check-infra-config.mjs`). |

### C. Mức 3 — `Gợi ý` (Suggestion — Không chặn nghiệm thu)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Gợi ý |
| :--- | :--- | :---: | :---: | :--- |
| **`QC-TECH-06`** | `kien-truc:L247-250`; `toi-uu:L36` | **Gợi ý** | `TC-3`, `TC-4` | Diễn giải tách biệt *"Chỉ mục HNSW `~26–35 MB` (tổng bảng + HNSW `~46 MB`) ở 10k truyện; `~255–350 MB` (tổng `~456 MB`) ở 100k truyện"* để khớp 100% cách trình bày của `04-data-da-ds`. |

---

## 4. Điểm Cộng Nổi Bật Đã Được Kiểm Chứng Thực Chiến

- **22/22 điểm trích dẫn `file:line` codebase** trên `apps/api`, `apps/web`, `apps/mobile`, `packages/db`, `packages/shared`, `infra/` và `tools/` đều **chính xác 100%** (bắt trúng toàn bộ các lỗi P0 cực kỳ giá trị như 3 cron job chưa lập lịch, deadlock `40P01`, cache toàn văn 24h, Admin 2FA bypass, micro-hop `distKm <= 5`, thiếu `PATCH/DELETE /stories/:id`, `backup.sh` ngưỡng `1000000`, `rotate-backups.sh` `date -u`).
- **Migration `0003` + `0002_roles_and_grants.sql` + `halfvec(1024)` / `EXPLAIN` (`Index Scan`)** đã chạy thử trực tiếp trên PGlite (`pgvector 0.8.7`) và **THÀNH CÔNG 100% (0 lỗi)**.
- **9/10 cổng `VETO-02..10`** đều PASS tuyệt đối; 7/7 tệp Founder khớp SHA-256 100%; toàn bộ toán nội bộ RAM 4 GB, OTP hòa vốn `8.929`, Audio R2 vs AWS S3, EAS cliff khớp 100%.

---

## 5. Yêu Cầu Cho Vòng 2 (Tối Đa 2 Vòng Theo `AGENTS.md`)

Đề nghị `@tech-lead`:
1. **Bắt buộc đóng đủ 3/3 mã `Phải sửa`**: `QC-TECH-C01` (`VETO-01` — rào Q4 `DELETE /stories/:id` + đồng bộ `02-product` v2.1 Phase 1B & §6.2), `QC-TECH-01` (đồng bộ TCO 20k MAU `548k / 1.362k / 2.712k` & trần `1.606k / 3.106k` + T2 Beta `358k / 458k` theo `01-pmo` v2.1 QC-PASS), và `QC-TECH-02` (sửa Blueprint `Caddyfile` khôi phục `www.`, mở CSP cho MapLibre Admin + Sentry Web + `media-src`, và thêm `check-infra-config.mjs:L243, L371`).
2. **Xử lý hoặc phản hồi từng mã `Nên sửa`** (`QC-TECH-C02`, `QC-TECH-C03`, `QC-TECH-03`, `QC-TECH-04`, `QC-TECH-05`) và `QC-TECH-06`.
3. Báo lại `@qc-lead` kèm bảng phản hồi từng mã để thẩm định Vòng 2 — hoàn tất gọn sẽ đạt ngay **`96–98/100` ĐẠT NGHIỆM THU**!
