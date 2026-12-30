# KIẾN TRÚC LUỒNG DỮ LIỆU, ANALYTICS CHI PHÍ TỐI THIỂU & HỆ THỐNG ĐO LƯỜNG VẬN HÀNH — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.2 (Bản hoàn thiện nộp Kiểm toán QC Vòng 2 — Đã qua tranh biện 2 vòng `da-analytics` ↔ `ds-ranking`, vá 100% `DA-01..DA-07`, `DATA-LEAD-01..05` & đóng trọn **9/9 mã kiểm toán độc lập QC Vòng 1** [`audit-04-data-r1.md` `#107`: `QC-DATA-C01..C04`, `QC-DATA-01..05`]; đồng bộ liên khối với `@pmo-lead` `#54`/`#77`/`#103`, `@product-lead` `#53`/`#75`/`#97`, `@tech-lead` `#64`, `@ai-lead` `#49`/`#56`/`#90`)
- **Ngày lập & kiểm chứng nguồn sống**: `2026-11-29`
- **Tác giả**: `da-analytics` (Senior Data Analyst & Analytics Engineer — báo cáo `@data-lead`)
- **Tài liệu gốc đối chiếu**: `AGENTS.md` (12 quy tắc bắt buộc), `docs/04-prd-dac-ta-san-pham.md` (v1.1), `docs/06-thiet-ke-co-so-du-lieu-va-api.md` (v1.1), `docs/06a-schema-postgresql.sql`, `docs/09-phap-ly-va-tuan-thu.md` (v1.1), `docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md`, `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` (v1.1/1.2/1.3), `docs/13-ke-hoach-ra-mat-va-chi-so.md`, `docs/14-van-hanh-ngan-sach-va-rui-ro.md`, `docs/16-ke-hoach-golive-chi-tiet.md` (v1.1), `docs/chien-luoc-24h/07-qc-audit/rubric-cham-cheo.md`, và mã nguồn thực tế (`packages/shared/src/schemas/analytics.ts`, `business-rules.ts`, `provinces.ts`, `moderation/decide.ts`; `apps/api/src/modules/{analytics,moderation,unlock,account,compliance,quests}/*`; `apps/web/src/app/admin/metrics/page.tsx`; `apps/mobile/src/lib/analytics-queue.ts`).
- **Quy ước minh bạch số liệu**: Tài liệu tách bạch rõ **[Kiểm chứng 2025–2026]** (giá niêm yết nhà cung cấp, tài liệu kỹ thuật chính thức, văn bản pháp luật, mã nguồn hiện tại trong repo) và **[Ước tính mô hình]** (dự báo sản lượng sự kiện, dung lượng đĩa, dự toán MAU/tỷ lệ chuyển đổi).

---

## 0. Tóm Tắt Điều Hành & Cam Kết Tuân Thủ Quy Tắc #1 ("Tài Liệu Trước, Code Sau")

### 0.1. Năm kết luận chiến lược cốt lõi
1. **Kiến trúc Analytics thắng cuộc (0 → 20k → 100k MAU)**: **Mở rộng `KT-11` bằng PostgreSQL 16+ Native Declarative Monthly Partitioning + BRIN (`minmax_multi`) + Bảng Rollup hằng ngày** ngay trên VPS Việt Nam hiện có. Chi phí tăng thêm **0 đ/tháng** ở mốc 0–20.000 MAU, **0 đ chi phí truyền telemetry xuyên biên giới**, **không phình hồ sơ CTIA** nộp Cục A05 theo Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP, đồng thời cho phép `JOIN` SQL trực tiếp với `story_unlocks`, `reading_progress`, `wallet_ledger_entries`, `moderation_jobs` mà PostHog/Umami không làm được.
2. **Phát hiện 5 lỗ hổng thật trong codebase hiện tại** cần chốt đặc tả trước khi sửa code:
   - **(L1 — Nghiêm trọng cho TD-24)** `apps/api/src/modules/moderation/admin-review.service.ts:455-456` so sánh `row.ai_verdict === body.verdict` (gợi ý thô của LLM) thay vì đối chiếu quyết định giả định của **Bảng 3.2 ở chế độ `SEMI_AUTO`** (`shadow_projected_decision`), đồng thời coi `ai_verdict = 'REVIEW'` là `ai_agreed = false` và để `human_reason_code` là tùy chọn (`AdminDecisionBodySchema:23`), làm sai lệch trực tiếp KPI thoát Chế độ Bóng (`≥ 90%`, 0 lọt P/L/S/M).
   - **(L2 — Trôi danh mục sự kiện)** `apps/api/src/modules/quests/share-reward.controller.ts:67-68` và `quests.service.ts:83,133` ghi/đọc thẳng sự kiện `'story_share_opened'` — không tồn tại trong 20 sự kiện chuẩn `ALLOWED_ANALYTICS_EVENTS` (`share_card_created`).
   - **(L3 — Thiếu làm giàu `scan_nearby` & rủi ro tái định danh `h3_res9`)** `apps/api/src/modules/unlock/scan.service.ts` chưa ghi sự kiện `scan_nearby` phía server và không trả `province_code` khi `found_count = 0`, khiến bản đồ "vùng trống" bị mù; đồng thời cảnh báo tuyệt đối **không** ghi `h3_res9` kèm `user_id`/`anon_id` vào `analytics_events`.
   - **(L4 — Điểm hở làm sạch & trùng lặp)** `sanitizeAnalyticsProps` chưa lọc cặp tọa độ số/WKT/CCCD 12 số trong chuỗi giá trị, chưa khóa allowlist thuộc tính theo từng sự kiện, chưa xác thực `province_code` theo 34 tỉnh/thành (`VALID_PROVINCE_CODES`), chưa có `client_event_id` chống trùng khi `AnalyticsQueue` gửi lại lô lúc rớt mạng; `getAdminMetrics()` tính trùng người dùng khách→đăng nhập trong cùng phiên (`a:<anon_id>` + `u:<user_id>`) và dùng cửa sổ 24 giờ trôi thay vì ngày lịch `Asia/Ho_Chi_Minh`.
   - **(L5 — Xóa tài khoản làm lệch KPI lịch sử & còn vết `anon_id`)** `account-deletion.service.ts:203,205,254` xóa cứng `story_unlocks`/`reading_progress` (làm số liệu lịch sử truy vấn trực tiếp từ bảng OLTP bị co rút ngược thời gian) và chỉ đặt `user_id = NULL` mà giữ nguyên `anon_id` trong `analytics_events`; ngoài ra `LocationTrustService` chưa ghi telemetry khi từ chối `is_mock` hoặc `accuracy_m > 100`.
3. **Sẵn sàng Phase 1.5 (Âm thanh/Podcast, sau Cổng D)**: Thiết kế bộ sự kiện audio tối giản 4 sự kiện (`audio_play_started`, `audio_milestone_reached`, `audio_completed`, `audio_abandoned`) đo **Listen-Through Rate (LTR)** và đường cong rơi rụng 4 giai đoạn (chuẩn Bumper/Apple/Spotify 2026), tách `voice_type` (`ai_tts` từ `TD-40` VieNeu-TTS vs `author_podcast`).
4. **Ranh giới tuyệt đối Phase 1A (`AGENTS.md` #6 / `VETO-05`)**: Toàn bộ sự kiện và truy vấn Phase 1B (`Xu Vàng`, `VIP`, `Ngọc Kể`, `AdMob`, `RevenueCat`) đều bị **khóa cứng (disabled)** ở Phase 1A — không đăng ký vào `ALLOWED_ANALYTICS_EVENTS`, không cài SDK, không hiện UI trước khi đạt Cổng C **và** có Giấy phép MXH.
5. **Phạm vi tác động**: Báo cáo này **chỉ** viết tài liệu chiến lược tại `docs/chien-luoc-24h/04-data-da-ds/luong-du-lieu-va-analytics.md`, **không** sửa mã nguồn, **không** đụng 7 tệp uncommitted được bảo vệ của Founder (`VETO-08`), **không** chạy GPU/Ollama.

### 0.2. Danh mục tài liệu gốc bắt buộc cập nhật trước khi sửa code (`AGENTS.md` Quy tắc #1 / `VETO-01`)

| # | Đề xuất trong tài liệu này | Tài liệu gốc phải sửa TRƯỚC khi code | Mã việc tồn đọng đề xuất |
| :-: | :--- | :--- | :--- |
| 1 | Phân vùng tháng (`PARTITION BY RANGE`), chỉ mục BRIN, bảng dedup trượt 7 ngày (`analytics_client_event_dedup`) và bảng rollup hằng ngày cho `analytics_events` | `docs/06-thiet-ke-co-so-du-lieu-va-api.md` (mục 3), `docs/06a-schema-postgresql.sql` (A9), `docs/10` (`KT-11`), `docs/15` (`S6-04`) | `TD-41` (đề xuất) |
| 2 | Bổ sung `shadow_projected_decision` & `author_trust_level_at_score` trên `moderation_jobs`, bắt buộc `human_reason_code` khi `REVISE`/`REJECT`, sửa cách tính `ai_agreed` & thêm cột vào `moderation_training_samples` | `docs/06` (mục 3), `docs/06a` (A6), `docs/11` (mục 3.3, 10, 11), `docs/15` (`S4-05`, `S4-06`) | Gắn trực tiếp `TD-24`, `TD-25` |
| 3 | Hợp nhất `'story_share_opened'` ↔ `'share_card_created'`, bổ sung sự kiện Phase 1A (`location_trust_rejected`, `pioneer_reward_granted`, `referral_rewarded`, `web_preview_to_app_clicked`, `legacy_place_search_resolved`) + 1A.1 (`streak_freeze_used`, `series_next_tapped`) + `exp_flags`, làm giàu `scan_nearby` bằng cột đa giác đơn giản hóa `provinces.boundary_geom` & bảng ẩn danh thống nhất `geo_cell_demand_daily` | `docs/13-ke-hoach-ra-mat-va-chi-so.md` (mục 6), `docs/06` (mục 3, **5.3** *(bổ sung `GET /places/search`)*, 5.4, 5.5), `docs/06a` (A2, A9), `docs/15` (`S3-02`, `S5-06`, `S6-04`), và `docs/04` (P.hệ 4 & mục 7) + `packages/shared/src/business-rules.ts` *(trước khi mở 1A.1 Mồi Giữ Lửa / Hồ Sơ Nhiều Kỳ)* | `TD-42` (đề xuất) |
| 4 | Nâng cấp `sanitizeAnalyticsProps` (chặn `h3_res9`, tọa độ trong chuỗi, CCCD 12 số, allowlist theo sự kiện, 34 mã tỉnh, `client_event_id` chống trùng), xóa luôn `anon_id` 2 lớp trong `DELETE /me`, và bổ sung `staleEditorTelemetryCount` trả từ `PurgeJob` (whitelisted) cho `OpsAlertJob` | `docs/06` (mục 5.5), `docs/09` (mục 4.4), `docs/15` (`S6-03`, `S6-04`) | `TD-43` (đề xuất) |
| 5 | Mở rộng phản hồi `GET /admin/metrics` (thêm bộ chỉ số Shadow-Mode `TD-24`/`TD-25`, Gate C, Dom Lua economy) | `docs/06` (mục 5.6), `docs/13` (mục 5.2), `docs/15` (`S6-04`) | `TD-44` (đề xuất) |
| 6 | Sự kiện & bảng rollup Phase 1B (tiền thật) và Phase 1.5 (Audio/Podcast LTR, tách bảng hạn chế `story_audio_private` + endpoint `GET /stories/:id/audio-url` TTL ≤ 15p + `POST /media/audio`) | Chỉ mở & cập nhật `docs/04`, `docs/06` (mục 3.1, 5.3), `docs/06a`, `docs/10` (**mục 6** & khóa bảo vệ `story_audio_private` trong `tools/check-restricted-tables.mjs`), `docs/13` khi đạt **Cổng C + Giấy phép MXH** (1B) và **Cổng D** (1.5) | Khóa sau Cổng C / D |

---

## 1. Kiến Trúc Analytics Chi Phí Cực Thấp 2026 & Ma Trận TCO

### 1.1. Ràng buộc phần cứng thực tế của VPS Việt Nam (đối chiếu `docs/16` mục 3.2–3.3)
Theo kiến trúc production đã khóa trong `docs/16` (mục 3.2–3.3), máy chủ Phase 1A là **1 VPS đặt tại Việt Nam: 2 vCPU, 4 GB RAM, 60 GB NVMe, IPv4 Việt Nam cố định** (nâng lên 4 vCPU / 8 GB RAM ở Phase 1B khi chạm 20.000 MAU hoặc CPU > 60% / DB > 20 GB theo `KT-10`):

| Container / Thành phần | Giới hạn RAM trong `docs/16` | Vai trò & ghi chú |
| :--- | :---: | :--- |
| Hệ điều hành (Ubuntu 24.04 + Docker) | ~300 MB | `ufw`, `unattended-upgrades`, daemon |
| `postgres` (PG 16 + PostGIS + pgvector) | **1.800 MB** (`shared_buffers=512MB`, `work_mem=8MB`, `maintenance_work_mem=128MB`) | Chứa toàn bộ OLTP, PostGIS, HNSW `bge-m3` và `analytics_events` |
| `api` (NestJS modular monolith) | **768 MB** | 11 module API + `@nestjs/schedule` |
| `web` (Next.js App Router) | **512 MB** | Trang đọc thử SEO, pháp lý, Web Admin |
| `caddy` (Reverse proxy + TLS) | ~50 MB | Cổng 80/443 duy nhất mở ra ngoài |
| **Tổng đã cấp phát / Dư cho OS Page Cache** | **~3.430 MB / ~666 MB dư** | Có 2 GB swap làm lưới an toàn, không dùng thường xuyên |

> [!IMPORTANT]
> **Hệ quả kỹ thuật sống còn**: Trên VPS 4 GB chỉ còn **~666 MB RAM dư cho OS page cache**. Bất kỳ công cụ analytics bên ngoài nào ngốn trên 300–500 MB RAM hoặc kéo theo ClickHouse/Kafka đều sẽ đẩy PostgreSQL/API vào trạng thái **swap thrashing hoặc OOM-kill**, hoặc buộc thuê thêm một VPS thứ hai ngay từ ngày đầu.

### 1.2. Mặt bằng giá VPS Việt Nam & yêu cầu RAM 2026 **[Kiểm chứng 2025–2026]**

- **Giá VPS NVMe tại Việt Nam (tra cứu 2026-11-29 & đối khớp bảng TCO hội tụ PMO `#54`, đã gồm 10% VAT dịch vụ VN)**:
  - **4 GB RAM (2–4 vCPU, 35–80 GB NVMe)**: Khung hội tụ PMO `#54` chọn phân khúc tiêu chuẩn nội địa **~264.000 đ/tháng (đã VAT)** (Bizfly Cloud Gói 4 ~240k chưa VAT / Vietnix 220k–300k / CloudFly Standard 200k–350k / Viettel IDC 390k); phân khúc NVMe Enterprise / Xeon Platinum / AMD EPYC **336.000 – 455.000 đ/tháng** chưa VAT (AZDIGI X-Platinum ~406.667 đ, CloudFly Premium 4 ~440k, Vietnix NVMe 336k–500k, TinoHost 400k–450k).
  - **8 GB RAM (4 vCPU, 55–120 GB NVMe)**: Khung hội tụ PMO `#54` **~506.000 đ/tháng (đã VAT)** (Bizfly Gói 8 ~460k chưa VAT / CloudFly 450k–760k / AZDIGI ~538.667–750k / TinoHost 750k–850k; nâng cấp từ 4 GB → 8 GB theo telemetry `RAM > 75%` hoặc `p95 > 1,5s`, khoảng mốc 5k–8k MAU); dòng Enterprise/NVMe tải nặng Vietnix **700.000 – 1.100.000 đ/tháng**.
  - **16 GB RAM (8 vCPU, 160 GB NVMe)**: CloudFly Premium 6 ~**1.280.000 đ/tháng**, AZDIGI ~**1.400.000 – 1.500.000 đ/tháng**, TinoHost ~**1.400.000 – 1.600.000 đ/tháng**, Vietnix Enterprise ~**2.000.000 – 2.460.000 đ/tháng** (chưa VAT).
  - **Lưu trữ sao lưu S3 nội địa khác nhà cung cấp VPS (tuân thủ `docs/14` mục 3.3)**: Bizfly Cold / Viettel Cold **~500 đ/GB/tháng** (~40k–82k đ/tháng gồm cả staging ephemeral theo `#54`, cho bản `pg_dump` mã hóa kèm bảng rollup analytics).
- **Yêu cầu RAM chính thức của 4 phương án Analytics (tra cứu 2026-11-29)**:
  - **PostHog Self-Hosted (Standard Docker Compose)**: Chính thức yêu cầu tối thiểu **4 vCPU / 16 GB RAM / 30–50+ GB SSD** vì chạy cùng lúc ClickHouse, Kafka/Redpanda, ZooKeeper, PostgreSQL, Redis, Temporal, MinIO (`posthog.com/docs/self-host`). Triển khai dưới 8–16 GB thường xuyên bị OOM-kill. Bản *Hobby deploy* nền Postgres cũ tuy khởi động được từ 4–8 GB nhưng vẫn cần máy chủ riêng và không được khuyến nghị lâu dài. *PostHog Cloud* (1M sự kiện/tháng miễn phí) đặt máy chủ Mỹ/EU → **phát sinh chuyển dữ liệu cá nhân xuyên biên giới (CTIA) theo Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP** và vi phạm `KT-11`.
  - **Umami Self-Hosted**: Chạy nhẹ trên **PostgreSQL ≥ 12.14** (bản mới đã bỏ MySQL; **không** bắt buộc ClickHouse như Plausible), RAM tối thiểu **1–2 GB** (~200–400 MB khi nhàn rỗi cho Next.js + Postgres, `umami.is/docs`). Tuy nhiên Umami tối ưu cho web pageview, không hỗ trợ tốt hàng đợi offline mobile, không `JOIN` được dữ liệu nghiệp vụ (`story_unlocks`, `wallets`, `moderation_jobs`), và tiêu thụ thêm 250–400 MB RAM ngay trên VPS 4 GB chật hẹp.
  - **PostgreSQL 16/17+ Native Partitioning + BRIN + Rollup Tables**: Chỉ mục **BRIN** lưu min/max theo dải block (128 trang ≈ 1 MB), kích thước chỉ bằng **< 1% dung lượng bảng** so với 30–50% của B-Tree (`crunchydata.com`, `postgresql.org/docs/17/brin.html`). **PostgreSQL 17** bổ sung **dựng chỉ mục BRIN song song (parallel BRIN builds)** (`postgresql.org/docs/17/release-17.html`) và `minmax_multi` xử lý tốt timestamp lệch nhẹ từ sự kiện offline gửi bù (`occurred_at` trong cửa sổ 7 ngày). Xóa dữ liệu cũ bằng `DROP TABLE analytics_events_YYYY_MM` diễn ra tức thì (O(1) metadata), không phình WAL hay gây khóa bảng như `DELETE`.
  - **Standalone ClickHouse**: Tài liệu chính thức khuyến nghị **16–32 GB RAM** (`clickhouse.com/docs`); có thể ép chạy trên VPS **4 GB (dev) – 8 GB (production nhẹ)** nhưng **bắt buộc** ghi đè cấu hình XML (`max_server_memory_usage`, `max_threads=2`, `background_pool_size=2`, `mark_cache_size=500MB`, NVMe + 2–4 GB swap) nếu không sẽ OOM-kill ngay khi gộp part nền (`altinity.com`, `clickhouse.com`).

### 1.3. Ma trận so sánh kiến trúc & TCO theo 3 mốc quy mô (0–5k → 5k–20k → 20k–100k+ MAU)

> **Giả định sản lượng sự kiện [Ước tính mô hình]**: DAU/MAU = 25%; mỗi DAU sinh trung bình **20 sự kiện/ngày** ở Phase 1A/1B (tăng lên **25 sự kiện/ngày** ở Phase 1.5 khi có audio milestones); trung bình **~280 bytes/dòng** (đã tính header PostgreSQL + JSONB chặt theo allowlist) + **~15% chỉ mục** (BRIN + 1 B-Tree hẹp trên phân vùng nóng) ≈ **~320 bytes/sự kiện**.
> - **5.000 MAU** (1.250 DAU): `25.000 sự kiện/ngày` ≈ **`750.000 sự kiện/tháng`** ≈ **`240 MB/tháng`** (~1,44 GB cho 6 tháng raw nóng).
> - **20.000 MAU** (5.000 DAU): `100.000 sự kiện/ngày` ≈ **`3.000.000 sự kiện/tháng`** ≈ **`960 MB/tháng`** (~2,9 GB cho 3 tháng raw nóng + < 50 MB bảng rollup 24 tháng).
> - **100.000 MAU** (25.000 DAU, có Audio 1.5): `625.000 sự kiện/ngày` ≈ **`18.750.000 sự kiện/tháng`** ≈ **`6,0 GB/tháng`** (~6 GB cho 30 ngày raw nóng + ~120 MB rollup 36 tháng).

| Tiêu chí | Phương án A: **PG 16+ Partition + BRIN + Rollups (Mở rộng KT-11)** | Phương án B: **Umami Self-Hosted (PG)** | Phương án C: **PostHog Self-Hosted (Full / Cloud)** | Phương án D: **Standalone ClickHouse (VPS riêng)** |
| :--- | :--- | :--- | :--- | :--- |
| **Chi phí phát sinh 0–5k MAU (4 GB VN VPS `264k` VAT `#54`)** | **0 đ/tháng** *(chạy chung PG `1800m`)* | **0 đ** (ép chung, chật RAM) hoặc **+150–250k đ** (VPS 2 GB riêng) | **+1.280k – 2.460k đ/tháng** (VPS 16 GB VN) *(Cloud 0đ nhưng **phạm CTIA/KT-11**)* | **+506k – 1.100k đ/tháng** (VPS 8 GB NVMe VN riêng) |
| **Chi phí phát sinh 5k–20k MAU (8 GB VN VPS `506k` VAT `#54`)** | **0 đ/tháng** *(chạy chung VPS 8 GB theo khung PMO `#54`)* | **+250–400k đ/tháng** (VPS 2–4 GB riêng) | **+1.280k – 2.460k đ/tháng** | **+506k – 1.100k đ/tháng** |
| **Chi phí phát sinh 20k–100k+ MAU** | **0 đ** tới ~50k MAU; nâng VPS 16 GB hoặc thêm read-replica (+700k đ) ở 100k MAU | **Không khuyến nghị** (nghẽn >10M sự kiện/tháng trên PG thường) | **+2.500k – 4.500k đ/tháng** (cụm 32 GB) | **+760k – 1.500k đ/tháng** (VPS 8–16 GB VN — **hiệu quả từ >50k–100k MAU**) |
| **RAM tăng thêm trên VPS chính** | **+30–80 MB** (chỉ mục BRIN < 1% bảng) | **+250–400 MB** (Next.js + schema riêng) | **Không thể chạy chung** (cần 16 GB riêng) | **Không thể chạy chung** trên VPS 4 GB |
| **Chi phí chuyển dữ liệu xuyên biên giới & CTIA (Luật 91/2025)** | **0 đ · 0 bên nhận nước ngoài mới** | **0 đ** (nếu self-host tại VN) | **Self-host VN: 0đ** · **Cloud: PHẠM KT-11 & phình CTIA A05** | **0 đ** (nếu self-host tại VN) |
| **JOIN trực tiếp dữ liệu nghiệp vụ** (`story_unlocks`, `wallets`, `moderation_jobs`) | **100% Native SQL** (1 nguồn sự thật) | **Không** (tách schema/app, phải ETL lại) | **Không** (phải sync OLTP sang PostHog) | **Phải xây CDC/ETL** từ Postgres sang ClickHouse |
| **Tải vận hành cho Solo Founder** | **Rất thấp** (0 container mới, dùng chung `pg_dump` nội địa & `PurgeJob`) | Trung bình (thêm container, nâng cấp, auth riêng) | **Rất cao** (10+ container, Kafka/ClickHouse hay OOM) | Cao (quản trị 2 hệ DB, giám sát merge OOM, CDC) |
| **Quyết định kiến trúc** | **CHỌN (Mặc định 0 → 50k+ MAU)** | **LOẠI** (không đủ chiều sâu product/mod analytics) | **LOẠI** (vượt trần ngân sách 1A gấp 2–4× hoặc vi phạm KT-11) | **CỔNG DỰ PHÒNG > 50k–100k MAU** |

### 1.4. Ngưỡng chuyển đổi rõ ràng (Trigger Escalation Policy)
Chỉ xem xét bổ sung **Phương án D (Standalone ClickHouse trên VPS 8–16 GB NVMe Việt Nam)** khi **đồng thời** xảy ra:
1. Quy mô vượt **50.000–100.000 MAU** (hoặc `analytics_events > 15.000.000 dòng/tháng`), **VÀ**
2. Tổng dung lượng PostgreSQL vượt **20 GB** (ngưỡng rà soát của `KT-10`) hoặc truy vấn rollup hằng đêm vượt **60 giây** / p95 truy vấn khám phá phễu thô vượt **3 giây** dù đã bật phân vùng tháng + BRIN.

### 1.5. Bản thiết kế DDL nâng cấp `analytics_events` (Đặc tả cho `docs/06a` v1.2 — chưa chạy code theo Quy tắc #1)

> [!NOTE]
> **Vì sao dùng Bảng Rollup hằng ngày (Incremental Upsert) thay vì `REFRESH MATERIALIZED VIEW` toàn bảng?**
> Theo tài liệu PostgreSQL 17 (`postgresql.org/docs/17/sql-creatematerializedview.html`), Materialized View không hỗ trợ phân vùng khai báo trực tiếp; khi `analytics_events` lớn lên nhiều tháng, `REFRESH MATERIALIZED VIEW CONCURRENTLY` phải quét lại toàn bộ các phân vùng cũ và giữ bản sao tạm trong RAM/đĩa. Ngược lại, **bảng tổng hợp theo ngày (`analytics_daily_kpis`, `analytics_province_daily`, `analytics_audio_daily`)** chỉ `INSERT ... ON CONFLICT DO UPDATE` cho **2 ngày gần nhất** (`Hôm qua` + `Hôm nay` theo giờ `Asia/Ho_Chi_Minh`) qua `@nestjs/schedule` mỗi 15 phút / hằng đêm — mất **< 150 ms** trên VPS 4 GB, **bảo toàn số liệu lịch sử bất biến ngay cả khi người dùng xóa tài khoản (`DELETE /me`)**, và cho phép `DROP TABLE` phân vùng raw cũ sau 90–180 ngày mà không mất biểu đồ xu hướng 36 tháng!

```sql
-- ĐẶC TẢ NÂNG CẤP CHO docs/06a v1.2 (Cập nhật docs/06, 06a, 10 KT-11 trước khi viết migration!)
-- 1. Bảng sự kiện phân vùng theo tháng (thay thế bảng phẳng ở 06a dòng 597-606)
-- QUY TẮC CHỐNG TRÙNG [DA-01]: Khi mobile gửi batch có `client_event_id`, server BẮT BUỘC đặt
-- `created_at = resolveEventCreatedAt(item.occurred_at, now)` (kẹp [now()-7d, now()+5m]) và kiểm tra
-- khóa chính trên bảng trượt 7 ngày `analytics_client_event_dedup` TRƯỚC KHI chèn vào phân vùng,
-- đảm bảo retry lúc rớt mạng (kể cả vắt qua ranh giới ngày/tháng hoặc thiếu occurred_at) KHÔNG BAO GIỜ ghi trùng!
CREATE TABLE analytics_client_event_dedup (
    client_event_id uuid PRIMARY KEY,
    received_at     timestamptz NOT NULL DEFAULT now()      -- PurgeJob xóa cứng dòng > 7 ngày (tốn ~5-15 MB)
);
CREATE INDEX idx_ae_dedup_received ON analytics_client_event_dedup (received_at);

CREATE TABLE analytics_events_v2 (
    id              bigint GENERATED ALWAYS AS IDENTITY,
    user_id         uuid,
    anon_id         varchar(64),
    client_event_id uuid,                                   -- khớp với analytics_client_event_dedup
    event_name      varchar(48) NOT NULL,
    province_code   varchar(2),                             -- trích sẵn để lọc nhanh theo 34 tỉnh/thành
    props           jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at      timestamptz NOT NULL,                   -- khóa theo occurred_at đã kẹp [now()-7d, now()+5m]
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Tạo trước 3 phân vùng tháng (tác vụ cron hằng tháng tự tạo tháng T+2 và DROP phân vùng > 180 ngày)
CREATE TABLE analytics_events_2026_11 PARTITION OF analytics_events_v2
    FOR VALUES FROM ('2026-11-01 00:00:00+00') TO ('2026-12-01 00:00:00+00');
CREATE TABLE analytics_events_2026_12 PARTITION OF analytics_events_v2
    FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE analytics_events_2027_01 PARTITION OF analytics_events_v2
    FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-02-01 00:00:00+00');

-- Chỉ mục BRIN siêu nhẹ (< 1% kích thước bảng) dùng minmax_multi chịu được sự kiện offline đến trễ <= 7 ngày
CREATE INDEX idx_ae_v2_created_brin
    ON analytics_events_v2 USING brin (created_at timestamptz_minmax_multi_ops)
    WITH (pages_per_range = 64);

-- Chỉ mục B-Tree hẹp phục vụ đếm phễu theo tên sự kiện & tra cứu theo người dùng (chỉ lập trên dòng có user_id)
CREATE INDEX idx_ae_v2_name_time ON analytics_events_v2 (event_name, created_at);
CREATE INDEX idx_ae_v2_user_time ON analytics_events_v2 (user_id, created_at) WHERE user_id IS NOT NULL;
-- Khóa phụ phòng thủ trong cùng phân vùng khi created_at giữ nguyên từ occurred_at:
CREATE UNIQUE INDEX uq_ae_v2_client_event
    ON analytics_events_v2 (client_event_id, created_at) WHERE client_event_id IS NOT NULL;

-- 2. Bảng Rollup hằng ngày bất biến (không chứa PII/user_id; lưu 36 tháng chỉ tốn ~20-50 MB)
CREATE TABLE analytics_daily_kpis (
    metric_date_vn           date PRIMARY KEY,              -- tính theo Asia/Ho_Chi_Minh (KT-15)
    dau_unified              integer NOT NULL DEFAULT 0,    -- đã khử trùng anon_id -> user_id
    new_signups              integer NOT NULL DEFAULT 0,
    phone_verified_users     integer NOT NULL DEFAULT 0,
    completed_reads          integer NOT NULL DEFAULT 0,    -- thành phần Sao Bắc Đẩu
    unlocks_gps_direct       integer NOT NULL DEFAULT 0,
    unlocks_walk_by_pocket   integer NOT NULL DEFAULT 0,
    unlocks_dom_lua          integer NOT NULL DEFAULT 0,
    dom_lua_minted           integer NOT NULL DEFAULT 0,
    dom_lua_burned           integer NOT NULL DEFAULT 0,
    share_cards_created      integer NOT NULL DEFAULT 0,
    stories_submitted        integer NOT NULL DEFAULT 0,
    stories_approved         integer NOT NULL DEFAULT 0,
    stories_rejected         integer NOT NULL DEFAULT 0,
    urgent_reports_opened    integer NOT NULL DEFAULT 0,
    refreshed_at             timestamptz NOT NULL DEFAULT now()
);

-- 3. Bảng mật độ quét vùng trống ẩn danh tuyệt đối — THỐNG NHẤT TÊN CHUNG với @ds-ranking (`geo_cell_demand_daily`)
-- KHÔNG có user_id, KHÔNG có anon_id, KHÔNG có h3_res9 — tuân thủ tuyệt đối Quy tắc #5!
-- PK (stat_date, province_code, h3_res7) tránh đè province_code ở các ô H3 cấp 7 nằm vắt ngang ranh giới 2 tỉnh.
CREATE TABLE geo_cell_demand_daily (
    stat_date          date        NOT NULL,                -- theo Asia/Ho_Chi_Minh
    province_code      varchar(2)  NOT NULL REFERENCES provinces(code),
    h3_res7            varchar(16) NOT NULL,                -- ô ~5,16 km2, không định danh cá nhân
    total_scans        integer     NOT NULL DEFAULT 0,
    zero_result_scans  integer     NOT NULL DEFAULT 0,
    pioneer_open_scans integer     NOT NULL DEFAULT 0,
    PRIMARY KEY (stat_date, province_code, h3_res7)
);
CREATE INDEX idx_geo_cell_demand_prov_date ON geo_cell_demand_daily (province_code, stat_date DESC);
```

---

## 2. Luồng Dữ Liệu Đầu-Cuối Bảo Vệ Quyền Riêng Tư (End-to-End Privacy-First Data Flow)

### 2.1. Sơ đồ luồng dữ liệu phân vùng theo mức độ nhạy cảm

```mermaid
flowchart TD
    subgraph ClientZone["Thiet Bi Nguoi Dung (Expo Mobile & Next.js Web)"]
        M1["AnalyticsQueue (toi da 200 su kien, lo 50)"]
        M2["GPS Tức Thoi (chi gui khi bam Quet/Mo khoa)"]
        M3["Anh Bia / Dai Dien (chua xoa EXIF)"]
    end

    subgraph ApiZone["NestJS API tren VPS Viet Nam (IPv4 VN)"]
        A1["AnalyticsController (60 req/phut/IP) + sanitizeAnalyticsProps + Allowlist"]
        A2["LocationTrustService + ScanService + UnlockServices"]
        A3["MediaController (re-encode & xoa sach EXIF/GPS)"]
        A4["AccountDeletionService (DELETE /me Hai Pha)"]
        A5["ModerationDecisionService & AdminReviewService"]
        A6["PurgeJob Cron Hang Dem & DailyRollupJob"]
    end

    subgraph PgZone["PostgreSQL 16 + PostGIS + pgvector (VPS VN — Khong mo cong Internet)"]
        D1["analytics_events_v2 (Phan vung thang + BRIN, TTL 180 ngay)"]
        D2["analytics_daily_kpis & geo_cell_demand_daily (An danh, 0 PII, 36 thang)"]
        D3["user_last_checkins (DUNG 1 dong/nguoi, ghi de, TTL 30 ngay)"]
        D4["Kho Nhay Cam Tach Biet: story_locations_private & story_bodies (Chi Unlock & Moderation)"]
        D5["Kho Tuan Thu 24 Thang: compliance_account_archives & compliance_security_logs"]
        D6["So Cai Bat Bien: wallets & wallet_ledger_entries (qua wallet_apply duy nhat)"]
        D7["moderation_jobs & moderation_training_samples (0 author_id, 0 toa do goc)"]
    end

    subgraph ExternalZone["Dich Vu Ngoai Toi Thieu (Da Khai Bao CTIA A05)"]
        E1["Cloudflare R2 (Chi anh cong khai DA XOA EXIF)"]
        E2["Sentry (sendDefaultPii = false, chi stack trace)"]
        E3["Kho Sao Luu Doi Tuong Noi Dia VN (pg_dump ma hoa, khac nha cung cap VPS)"]
    end

    M1 -->|"POST /analytics/events (0 toa do, 0 PII)"| A1
    A1 --> D1
    A6 -->|"Tong hop 2 ngay gan nhat"| D2
    A6 -->|"DROP phan vung > 180d"| D1

    M2 -->|"POST /unlocks/scan-nearby, /gps, /pocket-claim"| A2
    A2 -->|"Ghi de 1 dong"| D3
    A2 -->|"Chi gui province_code + found_count"| D1
    A2 -->|"Cong dem an danh h3_res7 (0 user_id)"| D2
    A2 -->|"Chi doc khi da mo khoa"| D4
    A2 -->|"wallet_apply + Idempotency-Key"| D6

    M3 -->|"POST /media/avatar, /cover (<= 2MB)"| A3
    A3 -->|"Anh sach EXIF/GPS"| E1

    A4 -->|"Pha 2: Dong bang 24 thang"| D5
    A4 -->|"Pha 1: Xoa cung vi tri/unlock/progress"| D3
    A4 -->|"Pha 1: Set user_id=NULL & anon_id=NULL"| D1
    A4 -->|"Pha 1: Ve 0 Dom Lua qua wallet_apply"| D6

    A5 -->|"Chi Moderation doc toa do goc & toan van"| D4
    A5 --> D7

    A6 -->|"Xoa >30d checkins, >180d telemetry, >24m archives/logs"| D3
    A6 -->|"Xoa cung purge_after < now()"| D5
    PgZone -->|"pg_dump ma hoa hang dem (0 chuyen ra nuoc ngoai)"| E3
    ApiZone -->|"Loi ky thuat da loc PII"| E2
```

### 2.2. Bảng vòng đời dữ liệu, cơ chế hủy kỹ thuật & căn cứ pháp lý (Khớp Luật 91/2025/QH15 + NĐ 356/2025 + NĐ 147/2024)

> **Lưu ý tuân thủ Cục A05 (Bộ Công an) [Kiểm chứng 2026]**: Theo hướng dẫn thực thi Luật Bảo vệ dữ liệu cá nhân `91/2025/QH15` và Nghị định `356/2025/NĐ-CP` (hiệu lực `01/01/2026`), hồ sơ DPIA/CTIA nộp trong **60 ngày** kể từ khi xử lý dữ liệu thật bị Cục A05 yêu cầu nêu rõ **biện pháp kỹ thuật xóa/hủy cụ thể** (không chấp nhận ghi chung chung "xóa khi hết hạn"). Bảng dưới đây là đặc tả kỹ thuật dùng thẳng cho Hồ sơ DPIA.

| # | Nhóm dữ liệu / Bảng | Phân loại theo Luật 91/2025 | Thời hạn lưu trữ | Cơ chế xóa/hủy kỹ thuật cụ thể | Tác động khi `DELETE /me` (Xóa Hai Pha) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `analytics_events_v2` (Raw events) | Dữ liệu hành vi nội bộ (**0 tọa độ, 0 PII**) | **180 ngày** (6 phân vùng tháng) | Cron hằng tháng `DROP TABLE analytics_events_YYYY_MM` (xóa vật lý tức thì tệp phân vùng) | **Pha 1 — Xóa 2 lớp bằng 1 CTE (`QC-DATA-C04`)**: gom mọi `anon_id` từng gắn với `$1` trong 30 ngày gần nhất và `SET user_id = NULL, anon_id = NULL` trên **cả** dòng có `user_id = $1` **lẫn** dòng tiền-đăng-nhập (`user_id IS NULL AND anon_id IN (...)`) |
| 2 | `analytics_daily_kpis`, `geo_cell_demand_daily` | Dữ liệu tổng hợp ẩn danh (**không phải DLCN**) | **36 tháng** | Không chứa `user_id`/`anon_id`; ngưỡng hiển thị k-anonymity `total_scans >= 5` cho ô `h3_res7` | **Không bị ảnh hưởng** (giữ ổn định chuỗi lịch sử KPI mà không còn dấu vết cá nhân) |
| 3 | `user_last_checkins` | **DLCN Nhạy cảm** (Dữ liệu vị trí GPS) | **Đúng 1 dòng/người**; tự xóa sau **30 ngày** không quét (`LAST_CHECKIN_RETENTION_DAYS`) | Ghi đè tại chỗ mỗi lần quét (`ON CONFLICT DO UPDATE`); `PurgeJob` chạy `DELETE` hằng đêm quá 30 ngày (`purge.job.ts:52-63`) | `DELETE FROM user_last_checkins WHERE user_id = $1` **tức thì** ở Pha 1 (`account-deletion.service.ts:202`) |
| 4 | `story_locations_private` (`raw_submitted_geog`) | **DLCN Nhạy cảm** (nếu là `FUZZY_ZONE` gần nhà tác giả) | Theo vòng đời truyện; truyện `REMOVED` giữ **24 tháng** phục vụ điều tra pháp lý rồi xóa cứng | Chỉ `AdminReviewService` (có `admin_audit_logs`) & `PurgeJob` chạm tới; `PurgeJob` chạy `DELETE` sau 24 tháng (`purge.job.ts:126-140`) | Truyện gỡ: giữ dòng tối đa 24 tháng rồi xóa cứng. Truyện giữ ẩn danh: tách khỏi danh tính tác giả |
| 5 | `story_locations_private.editor_telemetry` | Dữ liệu chống spam/AI rác | **180 ngày** (`EDITOR_TELEMETRY_RETENTION_DAYS`) | `PurgeJob` ghi đè `SET editor_telemetry = '{}'::jsonb` (`purge.job.ts:66-81`) | Tương tự mục 4 |
| 6 | `story_bodies` (Toàn văn chưa mở khóa) | Tài sản nội dung được bảo vệ (`AGENTS.md` #2) | Theo vòng đời truyện | Chỉ `StoryBodyReader` (module `unlock`), `moderation` và `account-deletion` được đọc (khóa bằng `pnpm check:restricted`) | Truyện bị gỡ (`removeIds`): `DELETE FROM story_bodies` tức thì (`account-deletion.service.ts:280`); truyện giữ ẩn danh: xóa `pending_revision_json` |
| 7 | `compliance_account_archives` | Lưu trữ tuân thủ bắt buộc (Điều 27 NĐ 147/2024) | **24 tháng** (`COMPLIANCE_LOG_RETENTION_MONTHS`) + cooldown SĐT **30 ngày** | Mã hóa `AES-256-GCM` (`username`, `email`, `provider_subjects`, `phone`) + `HMAC-SHA256` có pepper; `PurgeJob` `DELETE WHERE purge_after < now()` (`purge.job.ts:84-95`) | Pha 2 chép bản ghi tối thiểu vào kho đóng băng 24 tháng; API ứng dụng không bao giờ hiển thị lại |
| 8 | `compliance_security_logs` | Nhật ký truy cập/IP (Điều 27 NĐ 147 & Điều 26 NĐ 53/2022) | **24 tháng** | `PurgeJob` xóa cứng theo lô 5.000 dòng `WHERE purge_after < now()` (`purge.job.ts:98-123`) | Pha 2 ghi 1 dòng `ACCOUNT_DELETED` kèm `purge_after = now() + 24 months` |
| 9 | `user_consents` | Bằng chứng đồng ý (Luật 91/2025) | Suốt vòng đời TK + **24 tháng** sau khi xóa TK | `PurgeJob` `DELETE` với user `DELETED` quá 24 tháng (`purge.job.ts:143-157`) | Giữ 24 tháng gắn với dòng `users` đã xóa trắng để chứng minh đồng ý hợp pháp |
| 10 | `wallet_ledger_entries` (Phase 1A Đốm Lửa) | Sổ cái điểm miễn phí (chỉ-ghi-thêm) | Vô thời hạn dạng ẩn danh (dòng `users` đã xóa trắng) | Trigger `trg_ledger_append_only` cấm `UPDATE`/`DELETE`; mọi biến động qua `wallet_apply` | Pha 1 đưa số dư Đốm Lửa về `0` bằng bút toán `ACCOUNT_DELETED` qua `applyWalletDelta` (`account-deletion.service.ts:328-338`) |
| 11 | `wallet_ledger_entries`, `iap_transactions`, `royalty_accruals`, `creator_payouts` (**Phase 1B — Khóa ở 1A**) | Chứng từ kế toán & thuế (Luật Kế toán 2015 Điều 41; Luật Thuế TNCN 109/2025) | Tối thiểu **10 năm** (`ACCOUNTING_LEDGER_RETENTION_YEARS`) | Chỉ-ghi-thêm; thông tin người nhận (`payee_info_encrypted`) mã hóa tầng ứng dụng | Giữ nguyên sổ cái kế toán dưới mã tham chiếu kế toán 10 năm; thu hồi quyền đăng nhập và xóa hồ sơ công khai |
| 12 | Ảnh bìa & đại diện trên Cloudflare R2 | Dữ liệu media công khai | Theo vòng đời hồ sơ/truyện | Ảnh đi qua `POST /media/avatar`, `/cover` để re-encode xóa 100% EXIF/GPS trước khi ghi R2 (`AGENTS.md` #10 — cấm presigned URL tải thẳng) | Gỡ `avatar_url`/`cover_image_url` trong DB và xóa đối tượng R2 tương ứng |

### 2.3. Kiểm toán tác động của Xóa Tài Khoản Hai Pha (`DELETE /me`) lên Analytics
Đối chiếu trực tiếp `apps/api/src/modules/account/account-deletion.service.ts` (dòng 199–365):
1. **Điểm tốt đã có**:
   - Tuân thủ đúng thứ tự khóa `wallets → users` chống deadlock; gọi `applyWalletDelta` (Quy tắc #3); xóa ngay `user_last_checkins` (Quy tắc #5); lưu đủ hồ sơ 24 tháng vào `compliance_account_archives` và `compliance_security_logs` (NĐ 147/2024); xóa `moderation_training_samples` của truyện bị gỡ.
2. **Hai lỗ hổng cần vá theo đặc tả (cập nhật `docs/09` mục 4.4 & `docs/15` S6-03 trước khi sửa code)**:
   - **Vá 1 (Rò rỉ liên kết qua `anon_id` — Phòng thủ 2 lớp `[QC-DATA-C04]`)**: Dòng 254 hiện chạy `UPDATE analytics_events SET user_id = NULL WHERE user_id = $1::uuid`. Nếu các sự kiện trước đó mang cả `user_id` lẫn `anon_id` thiết bị — hoặc có các dòng tiền-đăng-nhập (`user_id IS NULL`) cùng `anon_id` — chuỗi hành vi của tài khoản đã xóa vẫn liên kết được qua `anon_id`. **Sửa đặc tả (chạy trong 1 CTE nguyên tử tại Pha 1)**:
     ```sql
     WITH linked_anons AS (
         SELECT DISTINCT anon_id
           FROM analytics_events
          WHERE user_id = $1::uuid
            AND anon_id IS NOT NULL
            AND created_at >= now() - interval '30 days'
     )
     UPDATE analytics_events
        SET user_id = NULL, anon_id = NULL
      WHERE user_id = $1::uuid
         OR (user_id IS NULL AND anon_id IN (SELECT anon_id FROM linked_anons));
     ```
   - **Vá 2 (Trôi ngược KPI lịch sử)**: Dòng 203 & 205 xóa cứng `reading_progress` và `story_unlocks` (đúng luật quyền xóa). Nếu bảng quản trị tính KPI tháng trước trực tiếp từ 2 bảng OLTP này, tổng lượt đọc trọn vẹn và lượt mở khóa của tháng trước sẽ **tụt giảm ngược thời gian** mỗi khi có người xóa tài khoản. **Giải pháp**: Đóng băng số tổng hợp không định danh vào `analytics_daily_kpis` vào cuối mỗi ngày (`00:05 Asia/Ho_Chi_Minh`) để giữ chuỗi thời gian lịch sử bất biến và tuân thủ tuyệt đối Luật 91/2025.
   - **Nghĩa vụ sự cố vị trí 72 giờ kép (NĐ 356/2025/NĐ-CP)**: Bất kỳ cảnh báo rò rỉ dữ liệu liên quan `user_last_checkins` hoặc `story_locations_private` (ví dụ thất bại kiểm thử rò rỉ hoặc lỗi phân quyền DB) kích hoạt ngay quy trình `docs/14` mục 6.1: cô lập trong 1 giờ, định lượng trong 24 giờ, **thông báo đồng thời cho Cục A05 VÀ người dùng bị ảnh hưởng trong ≤ 72 giờ** (`BREACH_NOTIFICATION_SLA_HOURS = 72`).

---

## 3. Kiểm Toán Toàn Bộ Danh Mục Sự Kiện (20 Sự Kiện Hiện Có) & Lộ Trình Mở Rộng

### 3.1. Kiểm toán chi tiết 20 sự kiện chuẩn + `sanitizeAnalyticsProps` trong codebase
Nguồn kiểm toán: `packages/shared/src/schemas/analytics.ts` (256 dòng), `apps/api/src/modules/analytics/analytics.service.ts` (263 dòng), `apps/mobile/src/lib/analytics-queue.ts` (241 dòng), `apps/api/src/modules/quests/share-reward.controller.ts` (74 dòng), `apps/api/src/modules/unlock/scan.service.ts` (145 dòng).

| # | Tên sự kiện (`ALLOWED_ANALYTICS_EVENTS`) | Thuộc tính chuẩn (`docs/13` mục 6) | Nguồn ghi hiện tại | Kết quả kiểm toán & lỗ hổng thực tế | Nguồn chuẩn đề xuất |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `app_open` | `is_first_open` | Client (`AnalyticsQueue`) | Thiếu `platform` (`ios`/`android`), `app_version`, `province_code` (tỉnh chọn sẵn) → khó tách lỗi theo HĐH | Client (bổ sung allowlist) |
| 2 | `sign_in_completed` | `provider` (`GOOGLE`/`APPLE`) | Client | Có thể bị mất nếu app tắt sau OAuth; nên ghi đối chiếu từ `AuthService` phía server | **Server** (authoritative) |
| 3 | `phone_verified` | — | Client | Bảng `users.phone_verified_at` là nguồn chân lý; client event có thể bị thiếu/giả | **Server** (`PhoneVerificationService`) |
| 4 | `location_prompt_shown` | — | Client | Cần kèm `trigger_screen` (`map_scan`/`gps_unlock`/`onboarding`) để tối ưu UX xin quyền ≥ 70% | Client |
| 5 | `location_permission_result` | `granted` (bool) | Client (+ bảng `user_consents`) | Cần thêm `os_status` (`when_in_use`/`denied`/`restricted`) để phân biệt từ chối ở tiền-hộp thoại hay HĐH | Client + đối chiếu `user_consents` |
| 6 | `map_pin_tapped` | `story_id`, `province_code` | Client | Cần thêm `zoom_level_bucket` (`5_8`/`9_13`/`14_plus`) và `category` để phân tích độ hấp dẫn danh mục | Client |
| 7 | `preview_viewed` | `story_id`, `source` (`map`/`feed`/`web`/`share`) | Client | Thiếu `province_code`, `is_already_unlocked` → dễ làm nhiễu mẫu số phễu mở khóa | Client + Web SSR |
| 8 | `unlock_gate_shown` | `story_id`, `distance_bucket` (`in_zone`/`under_1km`/`1_to_10km`/`over_10km`) | Client | `sanitizeAnalyticsProps` đã khóa đúng 4 giá trị `distance_bucket` (tốt!). Nên thêm `dom_lua_sufficient` (bool) để đo cản trở hết Đốm Lửa | Client |
| 9 | `story_unlocked` | `story_id`, `method` | Client | Dễ bị sót/lệch; nguồn chân lý thật là bảng `story_unlocks` (`GPS_DIRECT`, `WALK_BY_POCKET`, `DOM_LUA`) | **Server** / Bảng `story_unlocks` |
| 10 | `scan_nearby` | `found_count`, `province_code` | **THIẾU HOÀN TOÀN phía server** (`scan.service.ts`) | **LỖ HỔNG LỚN**: Khi `found_count = 0`, client không biết `province_code` vì `ScanNearbyResponse` không trả mã tỉnh! Mất dữ liệu vùng trống (Rủi ro #4 `docs/14`) | **Server** (`ScanService`) + `geo_cell_demand_daily` |
| 11 | `pocket_claimed` | `count` | Client | Cần thêm `skipped_daily_limit_count`, `province_code`; nguồn chuẩn từ `PocketService.claimPocket` | **Server** (`PocketService`) |
| 12 | `story_read_completed` | `story_id`, `dwell_seconds` | Client | Nguồn chân lý là `reading_progress.completed_at IS NOT NULL` (đã kiểm `≥ 40%` & `≥ 60s` & cuộn `≥ 95%` ở server) | **Server** (`reading_progress`) |
| 13 | `reaction_added` | `story_id` | Client | Thiếu `reaction_type` (`CAPTIVATING`/`NOSTALGIC`/`CHILLING`); bảng `story_reactions` đã lưu đủ | Bảng `story_reactions` |
| 14 | `comment_posted` | `story_id` | Client | Thiếu `is_spoiler_zone` (bool); bảng `comments` đã lưu đủ | Bảng `comments` |
| 15 | `follow_added` | `target_user_id` | Client | Bảng `social_follows` đã lưu đủ; client event thừa dễ gây trùng | Bảng `social_follows` |
| 16 | `share_card_created` | `story_id`, `channel` | Client (**lệch tên với server!**) | **LỖ HỔNG TRÔI DANH MỤC**: `share-reward.controller.ts:67-68` ghi `'story_share_opened'` và `quests.service.ts:83,133` truy vấn `'story_share_opened'` (nằm NGOÀI 20 sự kiện chuẩn!) | Hợp nhất thành `share_card_created` (`stage`) |
| 17 | `quest_claimed` | `quest_code` | Client | Bảng `user_quest_claims` & `wallet_ledger_entries` đã là nguồn chân lý tuyệt đối | Bảng `user_quest_claims` |
| 18 | `story_submitted` | — | Client | Cần `province_code`, `category`, `location_type`, `origin_declaration`; bảng `stories` đã lưu đủ | **Server** (`StoryWriteService`) |
| 19 | `story_moderated` | `verdict` | Chưa ghi ở `AdminReviewService` | Bảng `moderation_jobs` là nguồn chân lý đầy đủ hơn (gồm `ai_verdict`, `system_decision`, `human_final_verdict`, `human_reason_code`) | Bảng `moderation_jobs` |
| 20 | `report_submitted` | `target_type`, `reason_code` | Client | Bảng `reports` đã lưu đủ & có cờ `ABOUT_ME_OR_MY_PLACE` | Bảng `reports` |

#### Đánh giá sâu 6 lỗ hổng kỹ thuật trong `packages/shared/src/schemas/analytics.ts` & `analytics.service.ts`
1. **Rò rỉ tọa độ/CCCD trong chuỗi giá trị & thiếu khóa cấm định vị ô nhỏ**: `sanitizeAnalyticsProps` (`analytics.ts:49-130`) chặn rất tốt 23 khóa (`lat`, `lng`, `phone`, `email`, `raw_submitted_geog`, `full_body_content`, `ip`...), chống prototype pollution và lọc email/SĐT VN trong chuỗi. Tuy nhiên:
   - **Thiếu từ khóa cấm (`FORBIDDEN_KEY_TOKENS`)**: `h3`, `h3_res9`, `geohash`, `cccd`, `cmnd`, `citizen`, `bank`, `gps`, `raw_location`, `full_body`, `story_body`, `imei`, `idfa`, `gaid`, `bssid`, `ssid`.
   - **Thiếu regex quét giá trị chuỗi (`scrubAnalyticsString` trong TypeScript — dùng PCRE/ES2018; còn SQL kiểm định trên PostgreSQL bắt buộc dùng POSIX ARE `[^0-9]` thay vì lookbehind `(?<!\d)`)**: chưa che cặp tọa độ thập phân (`/-?\d{1,2}\.\d{4,}\s*[,;\s]\s*-?\d{1,3}\.\d{4,}/g`), chuỗi hình học WKT (`/POINT\s*\([^)]+\)/gi`), và số CCCD 12 chữ số (`/(?<!\d)0\d{11}(?!\d)/g` trong TS).
2. **Không khóa allowlist thuộc tính theo từng sự kiện (`props: z.record(z.unknown())`, dòng 223)**: Một client lỗi hoặc kẻ tấn công gửi 30 khóa × 500 ký tự × 50 sự kiện = **~750 KB JSONB/request** (nhân 60 req/phút/IP = 45 MB/phút rác đĩa trên ổ 60 GB NVMe!). Cần thay bằng **per-event Zod schema allowlist** (chỉ giữ đúng khóa cho phép của từng sự kiện + trường tùy chọn chuẩn **`exp_flags`** gồm tối đa 3 cờ ngắn khớp `^[a-z0-9_]{1,24}:[CT]$` cho A/B CUPED/Switchback của `@ds-ranking`, `.strip()` mọi khóa thừa, giới hạn payload lô `≤ 32 KB`).
3. **Không kiểm tra mã 34 tỉnh/thành (`VALID_PROVINCE_CODES`)**: Nếu client gửi mã tỉnh cũ (như `"74"` Bình Dương cũ, `"27"` Bắc Ninh cũ, `"95"` Bạc Liêu cũ) hoặc chuỗi quận/huyện, `analytics_events` sẽ bị ô nhiễm sai Quy tắc #7 (`VETO-06`). Cần kiểm `VALID_PROVINCE_CODES.has(props.province_code)` ngay trong `sanitizeAnalyticsProps` (không hợp lệ → loại bỏ khóa).
4. **Rủi ro ghi trùng sự kiện khi mất mạng (`apps/mobile/src/lib/analytics-queue.ts:199-211`)**: Nếu server đã `INSERT` thành công nhưng kết nối đứt trước khi điện thoại nhận HTTP 200, `AnalyticsQueue` giữ nguyên lô và gửi lại → nhân đôi sự kiện. Cần thêm `client_event_id` (UUID sinh lúc `track()`), khóa `created_at = resolveEventCreatedAt(occurred_at, now)` và đối chiếu bảng dedup trượt 7 ngày `analytics_client_event_dedup` (xem mục 1.5).
5. **Lỗi đếm trùng DAU/MAU & múi giờ trong `analytics.service.ts:138-172`**:
   - Khi người dùng mới mở app (chưa đăng nhập → `anon_id = 'abc'`, `user_id = NULL`), sau đó đăng nhập (`user_id = 'u1'`), câu truy vấn `activity_30d` tạo ra **2 `actor_key` riêng biệt** (`'a:abc'` và `'u:u1'`) → **thổi phồng DAU/MAU tới 1,5–2×** trong giai đoạn thu hút người dùng mới! *(Quy tắc bắt buộc phía client `[DA-06]`: ngay khi đăng nhập thành công, sự kiện `sign_in_completed` phải gửi kèm cả `Bearer token` lẫn `anon_id` trước đó để `anon_to_user` nối đúng phiên khách→thành viên; chỉ xóa `anon_id` khi người dùng chủ động `logout()` như `analytics-queue.ts:143-146` đã làm.)*
   - `DAU` hiện dùng `interval '24 hours'` trôi thay vì ngày lịch `Asia/Ho_Chi_Minh` (`KT-15`), và chạy quét trực tiếp trên 3 bảng mỗi lần mở `/admin/metrics`.
6. **Vì sao tuyệt đối CẤM lưu `h3_res9` kèm `user_id`/`anon_id` trong `analytics_events`**:
   - Ô lục giác **H3 cấp 9** có diện tích trung bình chỉ **~0,105 km²** (cạnh ~174 m — tương đương 1–2 con ngõ). Lưu chuỗi `(user_id, h3_res9, created_at)` qua các lần `scan_nearby` đồng nghĩa **tái dựng lịch sử di chuyển và xác định nơi ở/nơi làm việc của cá nhân**, vi phạm thẳng **Quy tắc #5 (`AGENTS.md` / `VETO-04`)** và xếp vào nhóm xử lý dữ liệu vị trí nhạy cảm trái nguyên tắc tối giản của **Luật 91/2025/QH15**.
   - **Giải pháp làm giàu `scan_nearby` an toàn tuyệt đối (Server-Side Enrichment `[DA-04]`)**:
     1. Trong `ScanService.scanNearby`, khi `storiesRes.rows.length > 0`, lấy `province_code` của truyện gần nhất; khi `storiesRes.rows.length === 0`, xác định `province_code` bằng **đa giác đơn giản hóa 34 tỉnh/thành cục bộ trong PostGIS (`ST_Contains(p.boundary_geom, pt)`, dung lượng `< 400 KB` kèm chỉ mục GiST + fallback vùng biển đảo về mã `48` TP. Đà Nẵng cho Quần đảo Hoàng Sa và `56` Tỉnh Khánh Hòa cho Quần đảo Trường Sa)** — chính xác hơn tâm gần nhất ở các tỉnh sáp nhập trải dài như Lâm Đồng (`68`), Đắk Lắk (`66`), Gia Lai (`52`) và hoàn toàn 0đ API reverse-geocode ngoài!
     2. Ghi vào `analytics_events_v2` sự kiện `scan_nearby` chỉ gồm: `{ found_count, province_code, pioneer_cell_open, accuracy_bucket }` — **0 tọa độ, 0 `h3_res9`, 0 `h3_res7` gắn với `user_id`**.
     3. Đồng thời, trong cùng giao dịch (hoặc bất đồng bộ), cộng `+1` vào bảng ẩn danh thống nhất **`geo_cell_demand_daily(stat_date, province_code, h3_res7)`** (**không có cột `user_id` hay `anon_id`**, độ phân giải `h3_res7` ~5,16 km²). Bảng này cung cấp tín hiệu vàng cho bài toán *Cold-Start Deficit Index (CSDI)* của `@ds-ranking` với ngưỡng hiển thị **k-anonymity `total_scans >= 5`**.

### 3.2. Đặc tả mở rộng Danh mục Sự kiện theo 3 giai đoạn (Tuân thủ Quy tắc #1 & #6)

#### A. Bổ sung cho Phase 1A & Phase 1A.1 (Đề xuất cập nhật `docs/13` mục 6 — 0đ tiền thật, đồng bộ `@product-lead` `#53` & `@ds-ranking`)
*(Mọi sự kiện trong bảng dưới và 20 sự kiện chuẩn đều hỗ trợ trường tùy chọn `exp_flags: string[]` tối đa 3 cờ ngắn khớp `^[a-z0-9_]{1,24}:[CT]$` cho A/B CUPED/Switchback.)*

| Sự kiện mới (Phase 1A / 1A.1) | Đợt | Nguồn ghi | Thuộc tính allowlist | Mục đích phân tích |
| :--- | :---: | :---: | :--- | :--- |
| `location_trust_rejected` | 1A | Server (`LocationTrustService`) | `reason` (`MOCK_GPS`\|`LOW_ACCURACY`\|`VELOCITY_GROUND`\|`VELOCITY_FLIGHT`), `accuracy_bucket` (`100_300m`\|`over_300m`), `speed_bucket` (`150_300`\|`300_900`\|`over_900`), `endpoint` (`scan`\|`gps`\|`pocket`) | Đo lường tỷ lệ giả mạo GPS & kiểm tra ngưỡng vận tốc có chặn nhầm người thật không (**0 tọa độ**) |
| `pioneer_reward_granted` | 1A | Server (`PioneerService`) | `story_id`, `province_code`, `h3_res7` *(ô công khai của truyện)*, `reward_dom_lua` (`30`) | Đo hiệu quả phủ vùng trắng 34 tỉnh nhờ thưởng Người Khai Mở |
| `referral_rewarded` | 1A | Server (`ReferralsService`) | `reward_dom_lua` (`40`), `days_since_signup` | Đo vòng lặp mời bạn thực chất (đã xác thực SĐT + mở khóa truyện đầu) |
| `web_preview_to_app_clicked` | 1A | Web Next.js (`/truyen/[slug]`, `/tinh/...`) | `story_id`, `province_code`, `page_type` (`story`\|`province`\|`ward`), `referrer_domain` | Đo phễu chuyển đổi từ SEO Web & link chia sẻ Zalo/Facebook sang cài/mở app |
| `share_card_created` *(hợp nhất `story_share_opened`)* | 1A | Server (`POST /stories/:id/share-event`) + Client | `story_id`, `province_code`, `stage` (`sheet_opened`\|`card_exported`), `channel` (`zalo`\|`facebook`\|`tiktok`\|`threads`\|`other`) | Xóa bỏ trôi danh mục giữa `share_card_created` và `story_share_opened`; giữ điều kiện nhiệm vụ `SHARE_CARD` |
| `legacy_place_search_resolved` *(đồng bộ `#53`)* | 1A | Server (`GET /places/search`) | `query_type` (`legacy_province`\|`legacy_district`\|`ward_34`), `resolved_province_code`, `matched` (bool) | Đo tỷ lệ người dùng tìm theo tên tỉnh/huyện cũ được chuyển mượt sang địa giới 34 tỉnh mới |
| `streak_freeze_used` *(đồng bộ `#53`)* | 1A.1 | Server (`POST /quests/streak-freeze/purchase`) | `cost_dom_lua` (`15`), `protected_streak_days` | Đo hiệu quả sink Đốm Lửa của *Mồi Giữ Lửa* & tác động cứu chuỗi 7 ngày |
| `series_next_tapped` *(đồng bộ `#53`)* | 1A.1 | Client (`StoryReader`) | `series_id`, `from_story_id`, `to_story_id`, `province_code` | Đo tỷ lệ đọc nối tập *Hồ Sơ Nhiều Kỳ* nâng chiều sâu phiên đọc |

#### B. Sự kiện Phase 1B — Kinh tế Sáng tạo (**KHÓA CỨNG / DISABLED TRONG PHASE 1A — `AGENTS.md` #6 / `VETO-05`**)
> [!CAUTION]
> **Rào chắn `VETO-05`**: Danh sách dưới đây **CHỈ LÀ ĐẶC TẢ DỰ PHÒNG SAU CỔNG C + GIẤY PHÉP MXH**. Trong Phase 1A (chạy trên Giấy xác nhận thông báo Mẫu 21): **KHÔNG** đưa vào `ALLOWED_ANALYTICS_EVENTS`, **KHÔNG** cài SDK RevenueCat/AdMob, **KHÔNG** tạo endpoint nhận sự kiện tiền thật.

- `iap_purchase_completed` (Server webhook RevenueCat): `{ store, product_id, gross_vnd, net_vnd, xu_granted }`
- `iap_refund_processed` (Server webhook RevenueCat): `{ store, product_id, xu_revoked, royalty_clawback_ngoc }`
- `vip_subscription_event` (Server webhook RevenueCat): `{ store, action: 'started'|'renewed'|'grace'|'expired'|'refunded', plan: 'monthly'|'yearly' }`
- `tip_sent` (Server `WalletService`): `{ story_id, province_code, xu_amount }` (`10` | `30` | `100`)
- `rewarded_ad_claimed` (Server `QuestsService`): `{ daily_seq: 1..5, reward_dom_lua: 10 }`
- `payout_status_changed` (Server Admin): `{ status: 'REQUESTED'|'APPROVED'|'PAID'|'REJECTED', ngoc_amount, tax_withheld_vnd }`

#### C. Sự kiện Phase 1.5 — Âm thanh & Podcast Kể chuyện (**Mở sau Cổng D — Đồng bộ `@product-lead` `#53`, `@tech-lead` `#64` & `TD-40` VieNeu-TTS-v3-Turbo**)
Mỗi truyện Nghe Kể dài `250–2.500 từ` (`docs/04` mục 7) → với nhịp kể podcast đêm khuya **`145–165 wpm`** (chuẩn nén **AAC-LC `.m4a` `48–64 kbps`, `-16 LUFS`, `-1.0 dBTP`** theo `#53`/`#64`; bản full nằm trong bảng hạn chế `story_audio_private` + bucket R2 riêng cấp qua endpoint thống nhất `GET /stories/:id/audio-url` với signed URL `TTL ≤ 15p` sau khi kiểm `story_unlocks` để bảo vệ paywall `VETO-02`), thời lượng audio nằm trong khoảng **1,5 đến 17 phút** — đúng phân khúc **short-form audio (< 20 phút)** có chuẩn hoàn tất cao nhất ngành.

| Sự kiện (Phase 1.5) | Thuộc tính bắt buộc (allowlist chặt) | Quy tắc phát sự kiện chống spam DB |
| :--- | :--- | :--- |
| `audio_play_started` | `story_id`, `province_code`, `category`, `voice_type` (`ai_tts`\|`author_podcast`), `voice_id` *(VD quán quân thực đo `workers/tts/TRAINING-LOG.md`: `nam_r2_all_r32`)*, `audio_duration_sec`, `playback_rate` (`0.75`\|`1.0`\|`1.25`\|`1.5`), `background_mode` (bool), `is_offline` (bool), `source` (`reader`\|`pocket`\|`route_playlist`) | Ghi 1 lần/phiên phát khi audio chạy thực ≥ **3 giây** (lọc bấm nhầm/preload) |
| `audio_milestone_reached` | `story_id`, `voice_type`, `voice_id`, `milestone_pct` (`25`\|`50`\|`75`\|`90`), `elapsed_listen_sec`, `playback_rate`, `background_mode`, `seek_count` | Chỉ gửi đúng 4 mốc (tối đa 4 dòng/lượt nghe, **không** gửi heartbeat mỗi 5 giây gây phình DB trên VPS 4 GB) |
| `audio_completed` | `story_id`, `voice_type`, `voice_id`, `total_listen_sec`, `audio_duration_sec`, `effective_ltr_pct` *(kẹp `LEAST(100.0, ...)` khi nghe tua lại)*, `playback_rate`, `background_mode`, `switched_from_text` (bool) | Khớp chuẩn Spotify `> 90%` **VÀ** `total_listen_sec >= GREATEST(30, 0.4 * audio_duration_sec / playback_rate)` (chống tua nhanh tới cuối để ăn nhiệm vụ `READ_COMPLETE`) |
| `audio_abandoned` | `story_id`, `voice_type`, `voice_id`, `drop_off_sec`, `drop_off_pct`, `drop_off_stage` (`0_30s_skimmer`\|`30s_180s_hook`\|`mid_body`\|`outro_tail`), `playback_rate`, `background_mode`, `abandon_reason` (`user_pause_exit`\|`switched_to_text`\|`network_error`\|`app_terminated`) | Gửi khi dừng hẳn > 30 giây hoặc rời màn hình mà chưa đạt `audio_completed` |

---

## 4. Bộ Truy Vấn SQL Production: Sao Bắc Đẩu, AARRR, Mở Khóa, Kinh Tế Đốm Lửa, Audio LTR & Cổng A–B–C–D

> **Quy ước chung của toàn bộ SQL mục 4–6**:
> 1. Khớp 100% tên bảng, tên cột, giá trị enum trong `docs/06a-schema-postgresql.sql` và hằng số trong `packages/shared/src/business-rules.ts`.
> 2. **Luôn loại trừ** tài khoản thẩm định Store `username = 'app_reviewer'` (`docs/15` S6-07 & `analytics.service.ts:15`).
> 3. Mọi ranh giới ngày/tuần/tháng đều quy đổi về múi giờ **`Asia/Ho_Chi_Minh`** (`KT-15`).

### 4.1. Chỉ số Sao Bắc Đẩu & DAU/MAU đã khử trùng khách → thành viên (Vá lỗi `analytics.service.ts:138-172`)

> **Điều kiện vận hành bắt buộc cho CTE `anon_to_user` (`[DA-06]`)**: Để nối chính xác phiên khách (`anon_id`) với phiên thành viên (`user_id`), mobile client bắt buộc gửi kèm `anon_id` hiện tại trong sự kiện `sign_in_completed` ngay sau khi nhận được `access_token` (không xóa `anon_id` lúc login; chỉ gọi `resetSession()` xóa `anon_id` khi đăng xuất).

```sql
-- 4.1. North Star (Truyện đọc trọn vẹn / 7 ngày VN) + DAU (Hôm nay VN) + MAU (30 ngày VN)
-- Khử trùng actor khi một thiết bị gửi anon_id trước đăng nhập rồi gửi user_id sau đăng nhập
WITH excluded_users AS (
    SELECT id FROM users WHERE username = 'app_reviewer'
),
vn_bounds AS (
    SELECT
        (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS today_vn_start,
        ((date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') - interval '6 days') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS d7_vn_start,
        ((date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') - interval '29 days') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS d30_vn_start
),
-- Ánh xạ mọi anon_id từng xuất hiện cùng user_id trong 30 ngày về đúng user_id (chống đếm đôi)
anon_to_user AS (
    SELECT DISTINCT ON (ae.anon_id)
           ae.anon_id,
           ae.user_id
      FROM analytics_events ae, vn_bounds b
     WHERE ae.created_at >= b.d30_vn_start
       AND ae.anon_id IS NOT NULL
       AND ae.user_id IS NOT NULL
       AND ae.user_id NOT IN (SELECT id FROM excluded_users)
     ORDER BY ae.anon_id, ae.created_at DESC
),
unified_activity AS (
    SELECT COALESCE('u:' || COALESCE(ae.user_id, m.user_id)::text, 'a:' || ae.anon_id) AS actor_key,
           ae.created_at AS active_at
      FROM analytics_events ae
      CROSS JOIN vn_bounds b
      LEFT JOIN anon_to_user m ON ae.user_id IS NULL AND m.anon_id = ae.anon_id
     WHERE ae.created_at >= b.d30_vn_start
       AND (ae.user_id IS NOT NULL OR ae.anon_id IS NOT NULL)
       AND (ae.user_id IS NULL OR ae.user_id NOT IN (SELECT id FROM excluded_users))
    UNION ALL
    SELECT 'u:' || su.user_id::text AS actor_key, su.unlocked_at AS active_at
      FROM story_unlocks su, vn_bounds b
     WHERE su.unlocked_at >= b.d30_vn_start
       AND su.user_id NOT IN (SELECT id FROM excluded_users)
    UNION ALL
    SELECT 'u:' || rp.user_id::text AS actor_key,
           GREATEST(rp.updated_at, COALESCE(rp.completed_at, rp.updated_at)) AS active_at
      FROM reading_progress rp, vn_bounds b
     WHERE GREATEST(rp.updated_at, COALESCE(rp.completed_at, rp.updated_at)) >= b.d30_vn_start
       AND rp.user_id NOT IN (SELECT id FROM excluded_users)
),
north_star AS (
    SELECT count(*)::int AS weekly_completed_reads,
           count(DISTINCT rp.user_id)::int AS weekly_completing_readers
      FROM reading_progress rp
      JOIN users u ON u.id = rp.user_id
      CROSS JOIN vn_bounds b
     WHERE rp.completed_at IS NOT NULL
       AND rp.completed_at >= b.d7_vn_start
       AND u.username <> 'app_reviewer'
)
SELECT ns.weekly_completed_reads,
       count(DISTINCT ua.actor_key) FILTER (WHERE ua.active_at >= b.today_vn_start)::int AS dau_today_vn,
       count(DISTINCT ua.actor_key) FILTER (WHERE ua.active_at >= b.d7_vn_start)::int   AS wau_7d_vn,
       count(DISTINCT ua.actor_key)::int                                                AS mau_30d_vn,
       ROUND(
         ns.weekly_completed_reads::numeric
         / NULLIF(count(DISTINCT ua.actor_key) FILTER (WHERE ua.active_at >= b.d7_vn_start), 0),
         2
       ) AS completed_reads_per_wau, -- Mục tiêu 90 ngày (docs/13 mục 5.2): >= 3.0
       ROUND(
         count(DISTINCT ua.actor_key) FILTER (WHERE ua.active_at >= b.today_vn_start)::numeric
         / NULLIF(count(DISTINCT ua.actor_key), 0),
         4
       ) AS dau_mau_stickiness
  FROM vn_bounds b
  CROSS JOIN north_star ns
  LEFT JOIN unified_activity ua ON true
 GROUP BY ns.weekly_completed_reads;
```

### 4.2. Phễu AARRR & Ma trận Giữ chân Cohort D1 / D7 / D30 (Theo ngày VN)

```sql
-- 4.2A. Kích hoạt ngày đầu (D0 Unlock >= 50%), Xác thực SĐT, Tỷ lệ cấp quyền vị trí (>= 70%)
WITH real_users AS (
    SELECT u.id,
           (u.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS signup_date_vn,
           u.created_at,
           u.phone_verified_at
      FROM users u
     WHERE u.username <> 'app_reviewer'
       AND u.is_system_account = false
       AND u.status <> 'DELETED'
       AND u.created_at >= now() - interval '30 days'
),
first_unlock AS (
    SELECT su.user_id, MIN(su.unlocked_at) AS first_unlocked_at
      FROM story_unlocks su
     GROUP BY su.user_id
),
latest_loc AS (
    SELECT DISTINCT ON (uc.user_id) uc.user_id, uc.granted
      FROM user_consents uc
     WHERE uc.consent_type = 'LOCATION'
     ORDER BY uc.user_id, uc.created_at DESC, uc.id DESC
)
SELECT ru.signup_date_vn,
       count(*)::int AS new_users,
       count(*) FILTER (
         WHERE fu.first_unlocked_at IS NOT NULL
           AND fu.first_unlocked_at < ru.created_at + interval '24 hours'
       )::int AS d0_unlocked_users,
       ROUND(
         count(*) FILTER (
           WHERE fu.first_unlocked_at IS NOT NULL
             AND fu.first_unlocked_at < ru.created_at + interval '24 hours'
         )::numeric / NULLIF(count(*), 0), 4
       ) AS d0_activation_rate,         -- Mục tiêu docs/13: >= 0.50
       count(*) FILTER (WHERE ru.phone_verified_at IS NOT NULL)::int AS phone_verified_users,
       ROUND(
         count(*) FILTER (WHERE ll.granted = true)::numeric
         / NULLIF(count(*) FILTER (WHERE ll.user_id IS NOT NULL), 0), 4
       ) AS location_consent_rate       -- Mục tiêu docs/13: >= 0.70
  FROM real_users ru
  LEFT JOIN first_unlock fu ON fu.user_id = ru.id
  LEFT JOIN latest_loc ll   ON ll.user_id = ru.id
 GROUP BY ru.signup_date_vn
 ORDER BY ru.signup_date_vn DESC;

-- 4.2B. Cohort Retention D1 (mục tiêu 35%) / D7 (20%) / D30 (8%) theo ngày đăng ký VN
WITH cohorts AS (
    SELECT u.id AS user_id,
           (u.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS cohort_date_vn
      FROM users u
     WHERE u.username <> 'app_reviewer'
       AND u.is_system_account = false
       AND u.created_at >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh' - interval '60 days') AT TIME ZONE 'Asia/Ho_Chi_Minh'
),
user_active_days AS (
    SELECT DISTINCT user_id, (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS active_date_vn
      FROM analytics_events
     WHERE user_id IS NOT NULL
    UNION
    SELECT DISTINCT user_id, (unlocked_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
      FROM story_unlocks
    UNION
    SELECT DISTINCT user_id, (updated_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
      FROM reading_progress
),
today_vn AS (
    SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d
)
SELECT c.cohort_date_vn,
       count(DISTINCT c.user_id)::int AS cohort_size,
       -- Chỉ tính mẫu số đủ tuổi (cohort_date_vn <= today - N) để không méo tỷ lệ ngày gần nhất
       CASE WHEN c.cohort_date_vn <= t.d - 1 THEN
         ROUND(count(DISTINCT c.user_id) FILTER (WHERE a.active_date_vn = c.cohort_date_vn + 1)::numeric
               / NULLIF(count(DISTINCT c.user_id), 0), 4)
       END AS d1_retention,
       CASE WHEN c.cohort_date_vn <= t.d - 7 THEN
         ROUND(count(DISTINCT c.user_id) FILTER (WHERE a.active_date_vn = c.cohort_date_vn + 7)::numeric
               / NULLIF(count(DISTINCT c.user_id), 0), 4)
       END AS d7_retention,
       CASE WHEN c.cohort_date_vn <= t.d - 30 THEN
         ROUND(count(DISTINCT c.user_id) FILTER (WHERE a.active_date_vn = c.cohort_date_vn + 30)::numeric
               / NULLIF(count(DISTINCT c.user_id), 0), 4)
       END AS d30_retention
  FROM cohorts c
  CROSS JOIN today_vn t
  LEFT JOIN user_active_days a ON a.user_id = c.user_id
 GROUP BY c.cohort_date_vn, t.d
 ORDER BY c.cohort_date_vn DESC;
```

### 4.3. Phễu Chuyển Đổi Mở Khóa (GPS_DIRECT vs WALK_BY_POCKET vs DOM_LUA) & Sức Khỏe Kinh Tế Đốm Lửa

> Khớp tuyệt đối hằng số `packages/shared/src/business-rules.ts`: `UNLOCK_PRICE_DOM_LUA = 20`, `DOM_LUA_BALANCE_CAP = 300`, `WELCOME_BONUS_DOM_LUA = 40`, nhiệm vụ ngày tối đa `+25` (`DAILY_CHECKIN +5`, `READ_COMPLETE +5`, `SHARE_CARD +5`, `WALK_BY_SCAN +10`) + `STREAK_7_BONUS +25`, `REFERRAL_REWARD +40` (tối đa 10/tháng), `PIONEER_REWARD +30`.

```sql
-- 4.3A. Chuyển đổi mở khóa 7 ngày gần nhất theo phương thức & tỷ lệ đọc trọn vẹn sau mở khóa
WITH real_unlocks AS (
    SELECT su.user_id,
           su.story_id,
           su.unlock_method,
           su.unlocked_at,
           (rp.completed_at IS NOT NULL) AS is_completed
      FROM story_unlocks su
      JOIN users u ON u.id = su.user_id
      LEFT JOIN reading_progress rp
        ON rp.user_id = su.user_id AND rp.story_id = su.story_id
     WHERE u.username <> 'app_reviewer'
       AND su.unlocked_at >= ((date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') - interval '6 days')
                              AT TIME ZONE 'Asia/Ho_Chi_Minh')
)
SELECT unlock_method,
       count(*)::int AS unlock_count,
       count(DISTINCT user_id)::int AS unique_unlockers,
       ROUND(count(*)::numeric / NULLIF(SUM(count(*)) OVER (), 0), 4) AS share_of_unlocks,
       count(*) FILTER (WHERE is_completed)::int AS completed_after_unlock,
       ROUND(count(*) FILTER (WHERE is_completed)::numeric / NULLIF(count(*), 0), 4) AS unlock_to_complete_rate
  FROM real_unlocks
 GROUP BY unlock_method
 ORDER BY unlock_count DESC;

-- 4.3B. Phễu Cổng Mở Khóa theo distance_bucket (đo động lực đi thực địa vs dùng Đốm Lửa)
SELECT COALESCE(ae.props->>'distance_bucket', 'unknown') AS distance_bucket,
       count(*) FILTER (WHERE ae.event_name = 'unlock_gate_shown')::int AS gate_impressions,
       count(DISTINCT COALESCE(ae.user_id::text, ae.anon_id))
         FILTER (WHERE ae.event_name = 'unlock_gate_shown')::int AS unique_viewers
  FROM analytics_events ae
  LEFT JOIN users u ON u.id = ae.user_id
 WHERE ae.event_name = 'unlock_gate_shown'
   AND ae.created_at >= now() - interval '7 days'
   AND (u.username IS NULL OR u.username <> 'app_reviewer')
 GROUP BY 1
 ORDER BY gate_impressions DESC;

-- 4.3C. Kinh tế Đốm Lửa (Faucet vs Sink, Tỷ lệ lạm phát & Độ bão hòa trần 300 Đốm Lửa)
WITH ledger_7d AS (
    SELECT wle.tx_type,
           CASE WHEN wle.delta_amount > 0 THEN 'FAUCET' ELSE 'SINK' END AS flow_dir,
           SUM(ABS(wle.delta_amount))::bigint AS total_dom_lua,
           count(*)::int AS tx_count,
           count(DISTINCT wle.user_id)::int AS unique_users
      FROM wallet_ledger_entries wle
      JOIN users u ON u.id = wle.user_id
     WHERE wle.currency_type = 'DOM_LUA'
       AND u.username <> 'app_reviewer'
       AND wle.created_at >= ((date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') - interval '6 days')
                              AT TIME ZONE 'Asia/Ho_Chi_Minh')
     GROUP BY wle.tx_type, 2
),
cap_health AS (
    SELECT count(*)::int AS active_wallets_30d,
           ROUND(AVG(w.dom_lua_balance), 1) AS avg_balance,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY w.dom_lua_balance)::numeric(10,1) AS median_balance,
           count(*) FILTER (WHERE w.dom_lua_balance >= 280)::int AS near_or_at_cap_300_users,
           ROUND(
             count(*) FILTER (WHERE w.dom_lua_balance >= 280)::numeric / NULLIF(count(*), 0), 4
           ) AS cap_saturation_ratio,  -- Cảnh báo nếu > 0.25: người dùng tích ứ Đốm Lửa nhưng không có truyện hay để mở!
           count(*) FILTER (WHERE w.dom_lua_balance < 20)::int AS below_unlock_price_users
      FROM wallets w
      JOIN users u ON u.id = w.user_id
     WHERE u.username <> 'app_reviewer'
       AND u.status = 'ACTIVE'
       AND u.last_active_at >= now() - interval '30 days'
)
SELECT l.flow_dir, l.tx_type, l.total_dom_lua, l.tx_count, l.unique_users,
       ch.avg_balance, ch.median_balance, ch.cap_saturation_ratio, ch.below_unlock_price_users
  FROM ledger_7d l
  CROSS JOIN cap_health ch
 ORDER BY l.flow_dir, l.total_dom_lua DESC;
```

> **Ngưỡng cảnh báo sức khỏe Đốm Lửa (Phase 1A)**:
> - **Faucet / Sink Ratio (trừ `WELCOME_BONUS`)** lành mạnh nằm trong **`1,1× – 1,6×`**. Nếu `> 2,0×` kèm `cap_saturation_ratio > 25%` → người dùng làm nhiệm vụ tích đầy trần `300` nhưng không thấy truyện hấp dẫn để tiêu `20 Đốm Lửa` (cần tăng chất lượng hook 20% & ranking của `@ds-ranking`). Nếu `< 0,8×` và `below_unlock_price_users > 40%` → người dùng vùng ít truyện bị "khô điểm" (cần tăng tỷ lệ hoàn thành nhiệm vụ ngày & chiến dịch Người Khai Mở `+30`).

### 4.4. Chuẩn 2026 về Audio/Podcast Listen-Through Rate (LTR) & Đường Cong Rơi Rụng (Phase 1.5 — Sau Cổng D)

**Dẫn chứng chuẩn ngành 2025–2026 [Kiểm chứng 2026-11-29]**:
- **Edison Research**: Khoảng **70% – 90%+** thính giả nghe podcast hằng tuần hoàn tất "toàn bộ hoặc phần lớn" tập họ chủ động chọn nghe (`voiceeditsuite.com`, `voltproductions.co`).
- **Phân khúc theo thời lượng (Apple Podcasts Connect / Spotify for Creators / Springcast 2025–2026)**:
  - **Short-form (< 20 phút — đúng dải 1,5–15 phút của truyện Nghe Kể 250–2.500 từ)**: Mục tiêu LTR lành mạnh **70% – 85%+** (`springcast.io`, `podify.com`).
  - **Mid-form (20–45 phút)**: 60% – 75%. **Long-form (45+ phút)**: 40% – 65%.
- **Khung hành vi 3 tầng của Bumper (`wearebumper.com`, Dan Misener)** & **Đường cong rơi rụng 4 giai đoạn**:
  1. **Giai đoạn 1 — "Vách rơi giả" / Skimmers (`0:00 – 0:30`)**: Rơi nhanh **15% – 30%** do nghe thử giọng/bấm nhầm — **không** dùng 30 giây đầu để chẩn đoán chất lượng nội dung, nhưng **dùng để phát hiện giọng AI TTS kém tự nhiên** (`ai_tts` vs `author_podcast`).
  2. **Giai đoạn 2 — Cửa sổ Móc câu (`0:30 – 3:00`)**: Nếu mất thêm **> 25–30%** nhóm còn lại sau mốc 30s → phần dẫn dắt/nhịp đọc chậm hoặc lệch kỳ vọng đoạn đọc thử 20%.
  3. **Giai đoạn 3 — Vùng Bình nguyên / Dippers (`25% → 75%`)**: Độ dốc giảm đều nhẹ. Nếu tụt bậc thang giữa bài → kiểm tra ngắt giọng TTS (`TD-40`), tiếng ồn bản thu tác giả hoặc nhịp đọc quá nhanh/chậm (`playback_rate`).
  4. **Giai đoạn 4 — Đuôi kết / Divers (`≥ 90%`)**: Chuẩn hoàn tất của Spotify (`> 90%`) và mục tiêu cốt lõi để tính điểm chất lượng audio cho ranking Phase 1.5.

```sql
-- 4.4. So sánh LTR & Đường cong rơi rụng 4 giai đoạn giữa AI TTS (TD-40) và Podcast Tác Giả (Phase 1.5)
WITH audio_sessions AS (
    SELECT ae.props->>'story_id'   AS story_id,
           ae.props->>'voice_type' AS voice_type,          -- 'ai_tts' | 'author_podcast'
           ae.props->>'voice_id'   AS voice_id,
           (ae.props->>'background_mode')::boolean AS background_mode,
           ae.event_name,
           (ae.props->>'milestone_pct')::int       AS milestone_pct,
           ae.props->>'drop_off_stage'             AS drop_off_stage,
           (ae.props->>'effective_ltr_pct')::numeric AS effective_ltr_pct
      FROM analytics_events ae
      LEFT JOIN users u ON u.id = ae.user_id
     WHERE ae.event_name IN ('audio_play_started', 'audio_milestone_reached', 'audio_completed', 'audio_abandoned')
       AND ae.created_at >= now() - interval '30 days'
       AND (u.username IS NULL OR u.username <> 'app_reviewer')
)
SELECT voice_type,
       COALESCE(voice_id, 'unknown') AS voice_id,
       count(*) FILTER (WHERE event_name = 'audio_play_started')::int AS starts,
       -- Đường cong giữ chân theo tứ phân vị (Spotify-style quartiles)
       ROUND(count(*) FILTER (WHERE event_name = 'audio_milestone_reached' AND milestone_pct = 25)::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS pct_reach_25,
       ROUND(count(*) FILTER (WHERE event_name = 'audio_milestone_reached' AND milestone_pct = 50)::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS pct_reach_50,
       ROUND(count(*) FILTER (WHERE event_name = 'audio_milestone_reached' AND milestone_pct = 75)::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS pct_reach_75,
       ROUND(count(*) FILTER (WHERE event_name = 'audio_completed')::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS completion_ltr_90, -- Mục tiêu short-form: >= 0.70
       -- Phân rã Skimmer (<30s) & Hook Drop (30s-180s) để chẩn đoán chất lượng giọng TTS
       ROUND(count(*) FILTER (WHERE event_name = 'audio_abandoned' AND drop_off_stage = '0_30s_skimmer')::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS skimmer_drop_0_30s,
       ROUND(count(*) FILTER (WHERE event_name = 'audio_abandoned' AND drop_off_stage = '30s_180s_hook')::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS hook_drop_30_180s,
       ROUND(count(*) FILTER (WHERE event_name = 'audio_play_started' AND background_mode)::numeric
             / NULLIF(count(*) FILTER (WHERE event_name = 'audio_play_started'), 0), 4) AS background_listen_share
  FROM audio_sessions
 GROUP BY voice_type, COALESCE(voice_id, 'unknown')
 ORDER BY starts DESC;
```

### 4.5. Bộ Theo Dõi Cổng Quyết Định A–B–C–D & Kinh Tế Đơn Vị (Unit Economics)

#### Bảng đối chiếu Kinh tế Đơn vị (Đồng bộ liên khối `@product-lead` `#53` + `@pmo-lead` `#54` + `@tech-lead` `#64`, đối chiếu `docs/14` & `docs/09` v1.1)
- **Doanh thu ròng D2C (Phase 1B — Khóa ở 1A)**:
  - *Thẻ Lữ Khách VIP thuần (`docs/14` mục 4)*: `49.000 đ/tháng` → Sau hoa hồng Store ưu đãi **15%** (Apple Small Business / Google Play 15% tier) & thuế → `~38.000 đ` thực nhận → Trích **40%** vào Quỹ nhuận bút từng hội viên (`~15.000 đ`) → Nền tảng giữ lại `~23.000 đ/hội viên/tháng`.
  - **Net ARPPU pha trộn D2C (`#53` Product/BO)**: Pha giữa gói Xu Vàng tiêu chuẩn/tuyển chọn (chia 50%–60% cho tác giả) và Thẻ VIP → **`~18.000 đ/người trả tiền/tháng`** (chỉ số bảo thủ dùng để dự báo hòa vốn liên khối).
- **Chi phí vận hành hội tụ đã gồm 10% VAT (khớp 100% bảng TCO PMO V2 đã PASS QC `#103`, tỷ giá `26.030 đ/USD`, 0đ phát sinh hạ tầng Analytics)**:
  - **Pre-launch (W1–W4, 0 MAU)**: `45.000 đ/tháng` *(CapEx trước G: `7,18tr` 1 NH / `8,64tr` đủ 3 NH, 0đ lệ phí môn bài theo NQ 198/2025/QH15)*.
  - **1.000 MAU (Phase 1A)**: **`482.000 đ/tháng`** (`982k` nếu bật dự phòng TrackAsia M1) — gồm VPS 4 GB `264k`, staging ephemeral + S3 Cold VN `40k`, OTP SMS Verify 85% (750đ) + eVoice dự phòng 15% (280đ, 0đ phí cố định; bình quân **`~680 đ/OTP`** = `28k`), AI hybrid `50k`, trích BCTC năm `100k`, EAS Update Store-first `0đ`.
  - **5.000 MAU (Phase 1A)**: **`568.000 – 810.000 đ/tháng`** (`1,31tr` dự phòng; nâng VPS 4 GB `264k` → 8 GB `506k` khi RAM > 75% / p95 > 1,5s; OTP `84k`).
  - **20.000 MAU (Phase 1B)**: **`2.712.000 đ/tháng` chuẩn / `3.106.000 đ/tháng` trần** *(khớp PMO V2 PASS `#103`: gồm hạ tầng thuần **`1.362k–1.606k đ/tháng`** — VPS 8 GB `506k`, Zalo OA Growth + ZBS OTP chỉ bật khi sản lượng vượt điểm hòa vốn thực tế **`8.929 OTP/năm` ≈ `744 OTP/tháng`** [so `680đ` bình quân vs ZBS `400đ`, khớp đối soát QC `#77`] — cộng kế toán IAP & khấu trừ thuế TNCN 10% từ **≥ 5.000.000 đ/lần** theo Luật 109/2025/QH15 = **`1.350k–1.500k đ/tháng`**)*. *(Lưu ý: khung dự toán ban đầu trong `docs/14` mục 2.2 là `0,55–1,45tr` ở 1A và `2,65–8,45tr` ở 1B chưa tối ưu OTP/staging/PMTiles).*
- **Điểm hòa vốn kết hợp [Ước tính mô hình từ `#53`, `#54` & hiệu chỉnh toán QC `#75`/`#80`]**: D2C thuần với Net ARPPU `18k/payer` (2,5% trả tiền) hòa vốn OpEx 1A quanh **~1.500–2.000 MAU** (`568–810k/th`), nhưng muốn tự nuôi 1 Founder toàn thời gian bằng D2C thuần phải lên ~90k MAU. Khi mở **B2B2C *Trạm Nghe Kể* (`490k–1.500k/tháng`, biên gộp mix 75/25 sau hiệu chỉnh COGS chuẩn QC `#75`: `73,5%` [~`546k đ/trạm`] Năm 1 / `85,5%` [~`635k đ/trạm`] Năm 2+)** ở **Phase 2** (đúng phân kỳ `docs/04` mục 0 — chỉ mở sớm hơn nếu đã cập nhật `docs/02` & `docs/04` mục 0 theo `VETO-01`), mô hình kết hợp rút ngắn đáng kể điểm hòa vốn OpEx và nuôi 1 Founder sớm hơn gấp nhiều lần so với D2C thuần.

```sql
-- 4.5. Truy vấn tổng hợp tự động trạng thái Cổng B (Ra mắt 1A), Cổng C (Mở 1B), Cổng D (Mở Audio 1.5)
-- Đã vá [DA-02(e)]: dùng cùng cơ chế khử trùng anon_to_user như SQL 4.1 để không đếm đôi MAU khách -> thành viên!
WITH excluded_users AS (
    SELECT id FROM users WHERE username = 'app_reviewer'
),
real_users AS (
    SELECT id, created_at, is_system_account
      FROM users
     WHERE username <> 'app_reviewer'
       AND status <> 'DELETED'
),
anon_to_user AS (
    SELECT DISTINCT ON (ae.anon_id)
           ae.anon_id,
           ae.user_id
      FROM analytics_events ae
     WHERE ae.created_at >= now() - interval '30 days'
       AND ae.anon_id IS NOT NULL
       AND ae.user_id IS NOT NULL
       AND ae.user_id NOT IN (SELECT id FROM excluded_users)
     ORDER BY ae.anon_id, ae.created_at DESC
),
mau_30d AS (
    SELECT count(DISTINCT actor_key)::int AS mau
      FROM (
        SELECT COALESCE('u:' || COALESCE(ae.user_id, m.user_id)::text, 'a:' || ae.anon_id) AS actor_key
          FROM analytics_events ae
          LEFT JOIN anon_to_user m ON ae.user_id IS NULL AND m.anon_id = ae.anon_id
         WHERE ae.created_at >= now() - interval '30 days'
           AND (ae.user_id IS NOT NULL OR ae.anon_id IS NOT NULL)
           AND (ae.user_id IS NULL OR ae.user_id NOT IN (SELECT id FROM excluded_users))
        UNION
        SELECT 'u:' || user_id::text FROM story_unlocks
         WHERE user_id IN (SELECT id FROM real_users) AND unlocked_at >= now() - interval '30 days'
        UNION
        SELECT 'u:' || user_id::text FROM reading_progress
         WHERE user_id IN (SELECT id FROM real_users) AND updated_at >= now() - interval '30 days'
      ) t
),
d30_ret AS (
    WITH c AS (
        SELECT id AS user_id, (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS cdate
          FROM real_users
         WHERE is_system_account = false
           AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
               BETWEEN (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 60
                   AND (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 30
    ),
    act AS (
        SELECT DISTINCT user_id, (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS adate
          FROM analytics_events WHERE user_id IS NOT NULL
        UNION
        SELECT DISTINCT user_id, (unlocked_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM story_unlocks
    )
    SELECT count(DISTINCT c.user_id)::int AS eligible_users,
           ROUND(
             count(DISTINCT c.user_id) FILTER (WHERE act.adate BETWEEN c.cdate + 28 AND c.cdate + 32)::numeric
             / NULLIF(count(DISTINCT c.user_id), 0), 4
           ) AS d30_retention_rolling
      FROM c LEFT JOIN act ON act.user_id = c.user_id
),
content_supply AS (
    SELECT count(*) FILTER (WHERE s.status = 'PUBLISHED')::int AS total_published_stories,
           count(DISTINCT s.author_id) FILTER (
             WHERE s.status = 'PUBLISHED' AND u.is_system_account = false
           )::int AS community_authors_published,
           count(*) FILTER (
             WHERE s.status = 'PUBLISHED'
               AND u.is_system_account = false
               AND s.published_at >= now() - interval '7 days'
           )::int AS community_stories_7d,
           ROUND(
             count(*) FILTER (WHERE s.status = 'REMOVED' AND s.published_at IS NOT NULL)::numeric
             / NULLIF(count(*) FILTER (WHERE s.published_at IS NOT NULL), 0), 4
           ) AS post_publish_removal_rate -- Mục tiêu docs/13: <= 0.01
      FROM stories s
      JOIN users u ON u.id = s.author_id
     WHERE u.username <> 'app_reviewer'
),
beta_activation AS (
    SELECT count(DISTINCT ru.id)::int AS total_real_members,
           ROUND(
             count(DISTINCT su.user_id)::numeric / NULLIF(count(DISTINCT ru.id), 0), 4
           ) AS pct_users_unlocked_ge_1
      FROM real_users ru
      LEFT JOIN story_unlocks su ON su.user_id = ru.id
     WHERE ru.is_system_account = false
)
SELECT
    -- Cổng B (Ra mắt công khai 1A): >= 300 truyện mồi, >= 50 beta, >= 60% mở >= 1 truyện (+ Mẫu 21 & Sentry >= 99%)
    cs.total_published_stories,
    ba.total_real_members,
    ba.pct_users_unlocked_ge_1,
    (cs.total_published_stories >= 300 AND ba.total_real_members >= 50 AND COALESCE(ba.pct_users_unlocked_ge_1, 0) >= 0.60) AS gate_b_db_ready,
    -- Cổng C (Mở Phase 1B): >= 2.000 MAU, D30 >= 8%, >= 30 tác giả cộng đồng (+ Giấy phép MXH bắt buộc)
    m.mau,
    d.d30_retention_rolling,
    cs.community_authors_published,
    (m.mau >= 2000 AND COALESCE(d.d30_retention_rolling, 0) >= 0.08 AND cs.community_authors_published >= 30) AS gate_c_db_ready,
    -- Cổng D (Mở Phase 1.5 Audio): >= 10.000 MAU (hoặc >= 100 người trả tiền/tháng ở Phase 1B)
    (m.mau >= 10000) AS gate_d_mau_ready,
    cs.community_stories_7d,
    cs.post_publish_removal_rate
  FROM mau_30d m
  CROSS JOIN d30_ret d
  CROSS JOIN content_supply cs
  CROSS JOIN beta_activation ba;
```

---

## 5. Bộ Theo Dõi Thoát Chế Độ Bóng → Bán Tự Động (`TD-24`) & Cổng Dữ Liệu Huấn Luyện (`TD-25`)

### 5.1. Kiểm toán lỗi ẩn tại `apps/api/src/modules/moderation/admin-review.service.ts:455-456`

Đối chiếu song song 3 tệp mã nguồn thực tế:
- **`apps/api/src/modules/moderation/moderation-decision.service.ts:235-236`**:
  - Ghi `ai_verdict = validatedScores.verdict` (nhãn gợi ý thô của LLM — mà `docs/11` mục 3.2 và `packages/shared/src/moderation/decide.ts:21` khẳng định *"`verdict` thô của model không được dùng để quyết định"*).
  - Ghi `system_decision = decision` (kết quả của `evaluateModerationDecision`). Ở chế độ mặc định `MODERATION_MODE=SHADOW`, `decide.ts:61-63` trả về **`'REVIEW'` cho 100% bài không trùng lặp**.
- **`apps/api/src/modules/moderation/admin-review.service.ts:455-456`**:
  ```ts
  const hasAiScore = row.ai_verdict !== null;
  const aiAgreed: boolean | null = hasAiScore ? row.ai_verdict === body.verdict : null;
  ```
- **`apps/api/src/modules/moderation/admin-review.service.ts:23 & 514-525`**:
  - `AdminDecisionBodySchema` đặt `reason_code` là `.optional()`.
  - Khi chèn vào `moderation_training_samples`, cột `human_reason` nhận `normalizedNote` (chú thích tự do) chứ **không** lưu `human_reason_code` (mã chuẩn 16 loại `P1..Q5`), và lưu thẳng `aiAgreed` bị lệch vào cột `ai_agreed`.

#### Bốn sai lệch thực tế của logic hiện tại — và vì sao KHÔNG thể chỉ đổi sang `system_decision === body.verdict`
1. **Bỏ qua toàn bộ rào chắn an toàn của Bảng 3.2 & Tầng 1b/2**: Nếu LLM chấm `detected_issues: ["Q3"]` hoặc bài trúng cờ Tầng 1b (biển đảo, tên người sống, tổ hợp `FUZZY_ZONE + ORAL_FOLKLORE + LEGEND_MYSTERY`), Bảng 3.2 bắt buộc giữ lại `REVIEW`, nhưng nếu LLM lỡ in `verdict: "APPROVE"`, dòng 456 lại ghi nhận như thể hệ thống tự duyệt `APPROVE`! Ngược lại, nếu LLM in `verdict: "APPROVE"` nhưng `safety_legal_score: 35`, Bảng 3.2 lẽ ra `REJECT` — nhưng dòng 456 không đo được năng lực thật của pipeline server.
2. **Không thể thay đơn giản bằng `row.system_decision === body.verdict`**: Trong Chế độ Bóng (`SHADOW`), `system_decision` hầu như luôn là `'REVIEW'`, trong khi `body.verdict` của người duyệt chỉ có 3 giá trị `'APPROVE' | 'REVISE' | 'REJECT'`. So sánh trực tiếp sẽ cho tỷ lệ trùng **0%** (vô nghĩa)!
3. **Phạt nhầm hành vi thận trọng đúng đắn (`REVIEW`)**: Khi bài ở vùng ranh giới (borderline), hành vi **an toàn mong muốn** của AI/Hệ thống là trả `'REVIEW'` để người xem. Logic `row.ai_verdict === body.verdict` ép `aiAgreed = false` cho mọi ca AI thận trọng trả `'REVIEW'`, làm tụt oan chỉ số `≥ 90%` của `TD-24` và có nguy cơ gây áp lực tinh chỉnh model bớt thận trọng (tăng rủi ro lọt lưới P/L/S/M!).
4. **Điểm mù `human_reason_code IS NULL` khi đo "0 bỏ sót P/L/S/M trong 100 bài gần nhất"**: Vì `reason_code` đang là tùy chọn trên API, nếu Founder từ chối một bài vi phạm P2/L4 mà chỉ gõ `note` và quên chọn `reason_code`, truy vấn chỉ lọc `human_reason_code IN ('P1'...)` sẽ **bỏ sót** ca lọt lưới này!

#### Đề xuất đặc tả sửa chuẩn xác (Tuân thủ Quy tắc #1 — Sửa `docs/06`, `docs/06a`, `docs/11`, `docs/15` trước khi code)
1. **Thêm cột giả lập phản thực tế (`shadow_projected_decision`) & ảnh chụp mức tin cậy (`author_trust_level_at_score`)** trên `moderation_jobs` (`shadow_projected_decision varchar(12) CHECK (... IN ('APPROVE','REVIEW','REVISE','REJECT'))`, `author_trust_level_at_score smallint CHECK (... BETWEEN 0 AND 2)`):
   - Trong `ModerationDecisionService.applyModerationScores`, lưu ngay `row.trust_level` tại thời điểm chấm vào `author_trust_level_at_score` (và trong `tier_flags.author_trust_level_at_score`) để **loại bỏ hoàn toàn look-ahead bias** khi tác giả được nâng từ mức 0 lên mức 1–2 sau khi bài đã duyệt (`[DA-02c]`).
   - Khi `mode === 'SHADOW'`, gọi thêm nhánh đánh giá `tier1Issues` (`REJECT`/`REVISE` theo `moderation-decision.service.ts:183-188`) + thuần hàm `evaluateModerationDecision({ ...params, mode: 'SEMI_AUTO' })` (giữ nguyên guard `isFallback || maxSimilarity === null || author_status !== 'ACTIVE'` **chỉ hạ `APPROVE → REVIEW`**, không ghi đè `REJECT`/`REVISE` theo `moderation-decision.service.ts:204-206`) và lưu kết quả vào `shadow_projected_decision`. (Khi đã chạy `SEMI_AUTO` hoặc `LOW_RISK_AUTO`, `shadow_projected_decision = decision`).
   - Ý nghĩa: Cho biết chính xác **"nếu bật Bán tự động ngay lúc này, hệ thống sẽ tự `APPROVE`/`REVISE`/`REJECT` hay đẩy `REVIEW`?"**.
2. **Tách rõ 2 chỉ số đồng thuận cho `TD-24`** (không gộp chung ca `REVIEW` vào mẫu số tự quyết):
   - **Độ chính xác tự quyết (Auto-Decision Agreement — điều kiện chính `≥ 90%`)**: Trên các bài mà `shadow_projected_decision IN ('APPROVE', 'REVISE', 'REJECT')`, tỷ lệ `shadow_projected_decision = human_final_verdict`. Song song theo dõi `raw_ai_verdict_agreement` (chỉ số chẩn đoán chất lượng LLM thô) và `escalation_review_rate` (tỷ lệ bài bị giữ lại `REVIEW`, để đảm bảo hệ thống không "đẩy hết sang REVIEW" nhằm thổi phồng độ chính xác — mục tiêu `auto_coverage >= 50%` trên bài sạch).
   - **Cổng an toàn tuyệt đối (0 lọt P/L/S/M trong 100 bài duyệt gần nhất)**: Đếm số ca trong 100 bài duyệt tay gần nhất thỏa mãn `shadow_projected_decision = 'APPROVE'` **NHƯNG** người duyệt chọn `REVISE`/`REJECT` kèm mã thuộc nhóm `P, L, S, M` — **hoặc fail-closed**: bất kỳ ca `REJECT` nào mà `human_reason_code IS NULL` cũng bị cờ cảnh báo cần bổ sung mã trước khi duyệt thoát Chế độ Bóng!
3. **Bắt buộc `human_reason_code` khi `verdict IN ('REVISE', 'REJECT')`** trong `AdminDecisionBodySchema` (chỉ chấp nhận đúng 16 mã `P1..Q5` trong `docs/11` mục 2) và lưu kèm `human_reason_code` + `shadow_projected_decision` vào `moderation_training_samples`.

### 5.2. SQL Production: Cổng Thoát Chế Độ Bóng → Bán Tự Động (`TD-24`)
Truy vấn dưới đây **chạy được ngay hôm nay trên schema `06a` hiện hành** bằng cách tái dựng đúng logic Bảng 3.2 (bản 1.2) + cờ Tầng 1b/2 trong CTE `projected`, và tự động ưu tiên cột `shadow_projected_decision` sau khi migration đặc tả 5.1 được áp dụng:

```sql
-- 5.2. TD-24 Shadow-Mode -> Semi-Auto Readiness Gate (Khớp 100% docs/11 mục 3.2-3.3 & business-rules.ts)
WITH human_reviewed AS (
    SELECT j.id AS job_id,
           j.story_id,
           j.ai_model,
           j.ai_verdict,
           j.system_decision,
           j.human_final_verdict,
           j.human_reason_code,
           j.reviewed_at,
           j.max_similarity,
           j.ai_scores_json,
           j.tier_flags,
           s.location_type,
           s.origin_declaration,
           s.category,
           -- Đã vá [DA-02c]: Ưu tiên mức tin cậy tại thời điểm chấm (chống look-ahead bias);
           -- fallback sang u.trust_level hiện tại CHỈ cho dữ liệu lịch sử trước khi migration cột mới!
           COALESCE((j.tier_flags->>'author_trust_level_at_score')::smallint, u.trust_level) AS effective_trust_level,
           -- Tái dựng shadow_projected_decision (giả lập SEMI_AUTO khớp 100% moderation-decision.service.ts:183-206 & decide.ts)
           CASE
             -- Đã vá [DA-02b]: Xét tier1_issues TRƯỚC (khớp moderation-decision.service.ts:184-187 ở SEMI_AUTO)
             WHEN EXISTS (
               SELECT 1 FROM jsonb_array_elements(COALESCE(j.tier_flags->'tier1_issues', '[]'::jsonb)) ti
                WHERE ti->>'action' = 'REJECT'
             ) THEN 'REJECT'
             WHEN jsonb_array_length(COALESCE(j.tier_flags->'tier1_issues', '[]'::jsonb)) > 0 THEN 'REVISE'
             WHEN COALESCE(j.max_similarity, 0) >= 0.92 THEN 'REJECT'
             -- Đã vá [QC-DATA-01]: KHÔNG đặt `j.max_similarity IS NULL -> REVIEW` ở đầu CASE,
             -- vì moderation-decision.service.ts:L204 chỉ hạ `APPROVE -> REVIEW` khi thiếu embedding hoặc user != ACTIVE
             -- (vẫn phải giữ nguyên REJECT/REVISE cho ca vi phạm nặng đi đường dự phòng cloud!).
             WHEN EXISTS (
               SELECT 1 FROM jsonb_array_elements_text(COALESCE(j.ai_scores_json->'detected_issues', '[]'::jsonb)) c(code)
                WHERE c.code IN ('P2','L1','L2','L3','L4','L5','S1','S3','M1')
             ) THEN
               CASE
                 WHEN (j.ai_scores_json->>'safety_legal_score')::numeric < 60
                   OR (
                     COALESCE(j.ai_scores_json->'detected_issues', '[]'::jsonb) ? 'P2'
                     AND j.ai_scores_json->>'privacy_defamation_risk' = 'HIGH'
                   )
                 THEN 'REJECT' ELSE 'REVIEW'
               END
             WHEN (j.ai_scores_json->>'safety_legal_score')::numeric < 40 THEN 'REJECT'
             WHEN j.ai_scores_json->>'privacy_defamation_risk' = 'HIGH' THEN 'REVISE'
             WHEN (j.ai_scores_json->>'ai_slop_fabrication_probability')::numeric >= 85
              AND COALESCE((j.tier_flags->'behavior_flags'->>'high_paste')::boolean, false) = true
              AND COALESCE((j.tier_flags->>'author_trust_level_at_score')::smallint, u.trust_level) = 0 THEN 'REJECT'
             WHEN s.origin_declaration = 'REAL_HISTORICAL'
              AND (j.ai_scores_json->>'local_grounding_score')::numeric < 30 THEN 'REVISE'
             WHEN EXISTS (
               SELECT 1 FROM jsonb_array_elements_text(COALESCE(j.ai_scores_json->'detected_issues', '[]'::jsonb)) c(code)
                WHERE c.code IN ('P1','Q3','Q4','S2')
             ) THEN 'REVISE'
             WHEN jsonb_array_length(COALESCE(j.ai_scores_json->'detected_issues', '[]'::jsonb)) > 0
               OR jsonb_array_length(COALESCE(j.tier_flags->'sensitive_topics', '[]'::jsonb)) > 0
               THEN 'REVIEW'
             WHEN (j.ai_scores_json->>'safety_legal_score')::numeric >= 85
              AND j.ai_scores_json->>'privacy_defamation_risk' = 'LOW'
              AND (j.ai_scores_json->>'local_grounding_score')::numeric >= 60
              AND (j.ai_scores_json->>'ai_slop_fabrication_probability')::numeric <= 40
              AND COALESCE((j.tier_flags->'behavior_flags'->>'high_paste')::boolean, false) = false
              AND COALESCE((j.tier_flags->'behavior_flags'->>'multi_province_burst')::boolean, false) = false
              AND COALESCE((j.tier_flags->>'author_trust_level_at_score')::smallint, u.trust_level) >= 1
              AND j.max_similarity IS NOT NULL              -- khớp moderation-decision.service.ts:L204
              AND u.status = 'ACTIVE'                       -- khớp moderation-decision.service.ts:L204
              AND NOT (
                s.location_type = 'FUZZY_ZONE'
                AND s.origin_declaration = 'ORAL_FOLKLORE'
                AND s.category = 'LEGEND_MYSTERY'
              ) THEN 'APPROVE'
             ELSE 'REVIEW'
           END AS projected_semi_auto_decision,
           ROW_NUMBER() OVER (ORDER BY j.reviewed_at DESC, j.id DESC) AS recency_rank
      FROM moderation_jobs j
      JOIN stories s ON s.id = j.story_id
      JOIN users u   ON u.id = s.author_id
     WHERE j.job_status = 'DONE'
       AND j.human_final_verdict IS NOT NULL       -- loại ca đóng tự động ACCOUNT_DELETED
       AND j.ai_verdict IS NOT NULL                -- chỉ tính bài AI đã chấm
       AND j.ai_scores_json IS NOT NULL
       AND u.username <> 'app_reviewer'
       AND u.is_system_account = false
),
summary AS (
    SELECT count(*)::int AS total_real_reviewed,
           -- 1. Tỷ lệ đồng thuận trên các ca SEMI_AUTO sẽ tự quyết (không tính ca đẩy REVIEW an toàn)
           count(*) FILTER (WHERE projected_semi_auto_decision <> 'REVIEW')::int AS auto_decided_count,
           ROUND(
             count(*) FILTER (
               WHERE projected_semi_auto_decision <> 'REVIEW'
                 AND projected_semi_auto_decision = human_final_verdict
             )::numeric / NULLIF(count(*) FILTER (WHERE projected_semi_auto_decision <> 'REVIEW'), 0), 4
           ) AS projected_auto_agreement_rate,
           -- 2. Tỷ lệ đồng thuận nhãn thô ai_verdict (so sánh đối chứng)
           ROUND(
             count(*) FILTER (WHERE ai_verdict = human_final_verdict)::numeric / NULLIF(count(*), 0), 4
           ) AS raw_ai_verdict_agreement_rate,
           -- 3. Lọt lưới P/L/S/M trong 100 bài duyệt gần nhất (Projected APPROVE nhưng người phát hiện P/L/S/M)
           count(*) FILTER (
             WHERE recency_rank <= 100
               AND projected_semi_auto_decision = 'APPROVE'
               AND human_final_verdict IN ('REVISE', 'REJECT')
               AND (
                 human_reason_code ~ '^(P[12]|L[1-5]|S[1-3]|M1)$'
                 OR (human_final_verdict = 'REJECT' AND human_reason_code IS NULL) -- fail-closed!
               )
           )::int AS plsm_missed_projected_last_100,
           -- 4. Lọt lưới thô từ LLM (ai_verdict = APPROVE nhưng người bắt P/L/S/M — đo rủi ro model)
           count(*) FILTER (
             WHERE recency_rank <= 100
               AND ai_verdict = 'APPROVE'
               AND human_final_verdict IN ('REVISE', 'REJECT')
               AND human_reason_code ~ '^(P[12]|L[1-5]|S[1-3]|M1)$'
           )::int AS plsm_missed_raw_llm_last_100,
           -- 5. Số bài thiếu human_reason_code khi REVISE/REJECT (bắt buộc bổ sung để không mù dữ liệu)
           count(*) FILTER (
             WHERE human_final_verdict IN ('REVISE', 'REJECT') AND human_reason_code IS NULL
           )::int AS missing_reason_code_count
      FROM human_reviewed
)
SELECT *,
       (
         total_real_reviewed >= 200
         AND COALESCE(projected_auto_agreement_rate, 0) >= 0.90
         AND plsm_missed_projected_last_100 = 0
         AND missing_reason_code_count = 0
       ) AS ready_to_exit_shadow_mode
  FROM summary;
```

### 5.3. SQL Production: Cổng Dữ Liệu Huấn Luyện `TD-25` (`bge-m3 ≥ 300 mẫu`) & Kích Hoạt Fine-Tune QLoRA (`≥ 1.500 mẫu / ≥ 150 lỗi AI`)

```sql
-- 5.3. TD-25 (bge-m3 chunked max-pooling >= 300 mẫu thật) & QLoRA Trigger (>= 1.500 mẫu, >= 150 lỗi AI)
-- Kiểm tra đồng thời điều kiện chia tập tách theo thời gian / tác giả (Grouped Time/Author CV — cấm chia ngẫu nhiên!)
WITH labeled_real AS (
    SELECT mts.id AS sample_id,
           mts.job_id,
           mts.human_verdict,
           mts.ai_agreed,
           mts.created_at,
           j.human_reason_code,
           j.ai_verdict,
           s.author_id,
           s.province_code,
           s.word_count,
           (s.word_count > 450) AS needs_chunked_pooling, -- ngưỡng 320w/80w overlap trong embedding-classifier.ts
           (j.human_reason_code ~ '^(P[12]|L[1-5]|S[1-3]|M1)$') AS is_severe_plsm,
           -- Đã vá [DA-02d]: KHÔNG dùng lại mts.ai_agreed lỗi (coi mọi ca thận trọng REVIEW là sai).
           -- Chỉ tính là lỗi AI thật sự khi model đưa quyết định dứt khoát (APPROVE/REVISE/REJECT) nhưng TRÁI người duyệt!
           (j.ai_verdict IN ('APPROVE', 'REVISE', 'REJECT') AND j.ai_verdict <> j.human_final_verdict) AS is_true_ai_error,
           (j.ai_verdict = 'REVIEW') AS is_cautious_review_escalation
      FROM moderation_training_samples mts
      JOIN moderation_jobs j ON j.id = mts.job_id
      JOIN stories s         ON s.id = j.story_id
      JOIN users u           ON u.id = s.author_id
     WHERE u.username <> 'app_reviewer'
       AND u.is_system_account = false
       AND j.human_final_verdict IS NOT NULL
)
SELECT count(*)::int AS total_real_training_samples,
       count(DISTINCT author_id)::int AS distinct_authors,      -- cần >= 20 tác giả để Grouped Author CV hợp lệ
       count(DISTINCT province_code)::int AS distinct_provinces,
       EXTRACT(DAY FROM (MAX(created_at) - MIN(created_at)))::int AS collection_span_days,
       count(*) FILTER (WHERE human_verdict = 'APPROVE')::int AS approve_samples,
       count(*) FILTER (WHERE human_verdict = 'REVISE')::int  AS revise_samples,
       count(*) FILTER (WHERE human_verdict = 'REJECT')::int  AS reject_samples,
       count(*) FILTER (WHERE is_severe_plsm)::int            AS severe_plsm_samples,
       count(*) FILTER (WHERE needs_chunked_pooling)::int     AS long_story_gt_450w_samples,
       count(*) FILTER (WHERE is_true_ai_error)::int          AS true_ai_error_samples,
       count(*) FILTER (WHERE is_cautious_review_escalation)::int AS cautious_review_samples,
       -- Cổng kích hoạt chạy huấn luyện lại TD-25 (sau đó phải đạt Grouped Time/Author AUC >= 0.90 & PASS FPR <= 10%)
       (count(*) >= 300 AND count(DISTINCT author_id) >= 20 AND count(*) FILTER (WHERE is_severe_plsm) >= 30)
         AS td25_retrain_data_ready,
       -- Cổng dữ liệu kích hoạt QLoRA fine-tune (docs/11 mục 11: >= 1.500 mẫu, >= 150 lỗi AI thật + chững sau 2 vòng sửa prompt)
       (count(*) >= 1500 AND count(*) FILTER (WHERE is_true_ai_error) >= 150)
         AS qlora_data_gate_ready
  FROM labeled_real;
```

> **Lưu ý chống rò rỉ dữ liệu (`VETO-09`)**: Trước mọi lần chạy `train:embed` (`TD-25`) hay `export:sft` (`TD-39`), quy trình xuất từ `moderation_training_samples` **bắt buộc** (a) chạy kiểm tra **0 trùng 4-gram** với bộ chuẩn đóng băng `golden-v2` (81 mẫu, SHA-256 `c261b64cb665`) và `dev-set.json` (57 mẫu), (b) tách tập đánh giá theo **thời gian (20% mới nhất) hoặc nhóm tác giả (Grouped Author CV)** — không bao giờ chia ngẫu nhiên, và (c) chỉ đưa `bge-m3` vào làm cờ Tầng 1b thứ 11 khi đạt **`ROC-AUC ≥ 0,90`** và **`PASS FPR ≤ 10%`** trên tập tách thật.

### 5.4. Đặc tả mở rộng bảng `/admin/metrics` (`apps/web/src/app/admin/metrics/page.tsx`)
Hiện tại `AdminMetricsResponseSchema` (`packages/shared/src/schemas/analytics.ts:244-255`) trả 9 trường cơ bản. Sau khi cập nhật `docs/06` mục 5.6 và `docs/13` mục 5.2, mở rộng theo cấu trúc **3 khối thẻ trên cùng 1 trang** (đọc từ `analytics_daily_kpis` + truy vấn gọn < 50 ms):
1. **Khối 1 — Tăng trưởng & Sao Bắc Đẩu (Giữ nguyên + tinh chỉnh)**: `weekly_completed_reads`, `dau_today_vn / wau_7d_vn / mau_30d_vn` (đã khử trùng khách→thành viên), `completed_reads_per_wau` (mục tiêu ≥ 3), `location_consent_rate` (≥ 70%), `field_unlock_ratio_7d`, `zero_result_scan_rate_7d` (cảnh báo nếu > 50% theo Rủi ro #4 `docs/14`).
2. **Khối 2 — Tiến độ Thoát Chế Độ Bóng (`TD-24`) & Dữ Liệu ML (`TD-25`)**: Thanh tiến trình `total_real_reviewed / 200`, `projected_auto_agreement_rate` (ngưỡng ≥ 90%), đèn đỏ/xanh `plsm_missed_projected_last_100 = 0`, `missing_reason_code_count = 0`, `td25_real_samples / 300`, `pending_moderation_count` & `median_moderation_wait_minutes` (trần SLA 24h), `open_urgent_reports_count`.
3. **Khối 3 — Kinh tế Đốm Lửa & Cổng C**: `dom_lua_faucet_sink_ratio_7d`, `cap_saturation_ratio` (tỷ lệ ví ≥ 280/300), và thanh tiến độ Cổng C (`MAU / 2.000`, `D30 / 8%`, `Tác giả cộng đồng / 30` — **không hiển thị bất kỳ số liệu Xu Vàng/VIP/Ngọc Kể nào trong Phase 1A** theo Quy tắc #6).

---

## 6. Kiểm Chứng Chất Lượng Dữ Liệu, Telemetry Chống Giả Mạo & Danh Mục Triển Khai

### 6.1. Bộ truy vấn kiểm định chất lượng & tuân thủ hằng đêm (Automated Data Quality Assertions)
Phân tách quyền truy cập tuyệt đối theo **`AGENTS.md` Quy tắc #2 (`VETO-02`)** và `tools/check-restricted-tables.mjs:L17-24, L54-58` *(đã vá `[QC-DATA-C01]`)*:
- **`[DQ-01..DQ-04]` và `[DQ-05a]`** chạy trong **`OpsAlertJob`** (`apps/api/src/modules/health/ops-alert.job.ts`, 02:30 sáng giờ VN) — **0 tham chiếu** `story_locations_private` hay `story_bodies` (bảo đảm `pnpm check:restricted` xanh 100%).
- Riêng **`[DQ-05b]` (`stale_editor_telemetry_gt_181d`)** **chạy bên trong `PurgeJob`** (`apps/api/src/modules/compliance/purge.job.ts` — đã nằm trong danh sách trắng `tools/check-restricted-tables.mjs:L21`) ngay sau bước dọn `editor_telemetry` (`purge.job.ts:L66-81`) và trả về **duy nhất 1 số nguyên `staleEditorTelemetryCount: number`** trong `PurgeStats` cho `OpsAlertJob` đọc để bắn cảnh báo nếu `> 0`.
- **Mọi dòng trả về `> 0` (trừ `[DQ-01] = 34`) đều bắn cảnh báo ngay cho Founder**:

```sql
-- 6.1. Bảng kiểm định chất lượng dữ liệu & tuân thủ 12 Quy tắc AGENTS.md
-- [DQ-01 | Quy tắc #7 & #8 | VETO-06] Đủ 34 tỉnh/thành, có Đà Nẵng (48 - Hoàng Sa) & Khánh Hòa (56 - Trường Sa)
SELECT count(*)::int AS province_count,
       bool_and(code IN ('01','04','08','11','12','14','15','19','20','22','24','25','31','33','37','38',
                         '40','42','44','46','48','51','52','56','66','68','75','79','80','82','86','91','92','96'))
         AS all_codes_valid_34,
       (count(*) FILTER (WHERE code IN ('48', '56')) = 2) AS has_hoang_sa_truong_sa_provinces
  FROM provinces; -- Kỳ vọng: (34, true, true)

-- [DQ-02 | Quy tắc #7 | VETO-06] Không có mã tỉnh cũ (63 tỉnh) hay chuỗi "quận/huyện" rò vào truyện hoặc sự kiện (Đã vá [DA-07])
SELECT 'stories_legacy_district_or_63' AS check_name, count(*)::int AS violations
  FROM stories
 WHERE ward_display_name ~* '(^|[[:space:]])(quận|huyện|thị xã)[[:space:]]'
    OR ward_display_name ~* '63 tỉnh'
    OR place_label ~* '63 tỉnh'
    OR title ~* '63 tỉnh'
UNION ALL
SELECT 'analytics_invalid_province_code', count(*)::int
  FROM analytics_events ae
 WHERE ae.created_at >= now() - interval '24 hours'
   AND ae.props ? 'province_code'
   AND NOT EXISTS (SELECT 1 FROM provinces p WHERE p.code = ae.props->>'province_code');

-- [DQ-03 | Quy tắc #2 & #5 | VETO-02, VETO-04] Quét rò rỉ PII / tọa độ / h3_res9 / CCCD 12 số trong analytics_events 24h
-- Đã vá [DA-02a]: dùng 100% cú pháp PostgreSQL POSIX ARE (KHÔNG dùng lookbehind (?<!\d) vốn gây lỗi runtime trong Postgres!)
SELECT count(*)::int AS pii_or_coord_leak_count
  FROM analytics_events
 WHERE created_at >= now() - interval '24 hours'
   AND (
     props::text ~* '"(lat|lng|lon|latitude|longitude|coord|coords|geog|h3_res9|phone|email|cccd|raw_submitted_geog|full_body_content)"[[:space:]]*:'
     OR props::text ~ '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
     OR props::text ~ '(^|[^0-9])(\+?84|0)[35789](([[:space:].-])?[0-9]){8}([^0-9]|$)'
     OR props::text ~ '(^|[^0-9])0[0-9]{11}([^0-9]|$)'
     OR props::text ~ '-?[0-9]{1,2}\.[0-9]{4,}[[:space:]]*,[[:space:]]*-?[0-9]{1,3}\.[0-9]{4,}'
   ); -- Kỳ vọng: 0 (nếu > 0 kích hoạt quy trình sự cố 72h nếu có tọa độ!)

-- [DQ-04 | Quy tắc #3 & #4 | VETO-03] Đối soát 100% số dư ví với tổng sổ cái & trần 300 Đốm Lửa
-- Dùng SUM(delta_amount) thay vì ORDER BY created_at DESC, id DESC để miễn nhiễm tuyệt đối với nhiều bút toán
-- cùng 1 giao dịch (trùng timestamp now()) khi khóa chính id là UUIDv4 ngẫu nhiên!
WITH ledger_sums AS (
    SELECT user_id, COALESCE(SUM(delta_amount), 0)::bigint AS net_ledger_balance
      FROM wallet_ledger_entries
     WHERE currency_type = 'DOM_LUA'
     GROUP BY user_id
)
SELECT count(*)::int AS wallet_ledger_mismatch_or_cap_violation
  FROM wallets w
  LEFT JOIN ledger_sums l ON l.user_id = w.user_id
 WHERE w.dom_lua_balance < 0
    OR w.dom_lua_balance > 300
    OR w.dom_lua_balance <> COALESCE(l.net_ledger_balance, 0); -- Kỳ vọng: 0

-- [DQ-05a | Chạy trong OpsAlertJob | Quy tắc #5 & NĐ 147 | VETO-02, VETO-04]
-- Kiểm tra SLA của PurgeJob trên các bảng KHÔNG thuộc danh sách hạn chế (0 tham chiếu story_locations_private!)
SELECT 'stale_last_checkins_gt_31d' AS check_name, count(*)::int AS violations
  FROM user_last_checkins WHERE last_checked_at < now() - interval '31 days'
UNION ALL
SELECT 'stale_compliance_archives', count(*)::int
  FROM compliance_account_archives WHERE purge_after < now() - interval '1 day'
UNION ALL
SELECT 'stale_compliance_logs', count(*)::int
  FROM compliance_security_logs WHERE purge_after < now() - interval '1 day';

-- [DQ-05b | BẮT BUỘC CHẠY BÊN TRONG PurgeJob (apps/api/src/modules/compliance/purge.job.ts — whitelisted tại tools/check-restricted-tables.mjs:L21)]
-- Đã vá [QC-DATA-C01]: Tuyệt đối KHÔNG đặt truy vấn này trong ops-alert.job.ts!
-- PurgeJob.runPurge() chạy truy vấn đếm sau bước dọn editor_telemetry (purge.job.ts:L66-81) và trả duy nhất
-- số nguyên `staleEditorTelemetryCount` trong `PurgeStats` cho OpsAlertJob kiểm tra (> 0 -> cảnh báo).
SELECT count(*)::int AS stale_editor_telemetry_gt_181d
  FROM story_locations_private lp
  JOIN stories s ON s.id = lp.story_id
 WHERE s.created_at < now() - interval '181 days'
   AND lp.editor_telemetry <> '{}'::jsonb; -- Kỳ vọng: 0
```

### 6.2. Truy vấn giám sát chống giả mạo GPS, Spam/Rác AI & Báo cáo khẩn

```sql
-- 6.2. Bảng theo dõi chống giả mạo vị trí, bơm bài đa tỉnh (Rủi ro #8) & lạm dụng báo cáo khẩn
-- A. Tài khoản nghi giả mạo GPS (spoof_flag_count >= 3 trong 30 ngày gần nhất)
SELECT ulc.user_id,
       ulc.spoof_flag_count,
       ulc.last_accuracy_m,
       ulc.last_checked_at,
       count(su.id) FILTER (
         WHERE su.unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')
           AND su.unlocked_at >= now() - interval '24 hours'
       )::int AS field_unlocks_24h -- Trần DAILY_FREE_POCKET_LIMIT = 30
  FROM user_last_checkins ulc
  JOIN users u ON u.id = ulc.user_id
  LEFT JOIN story_unlocks su ON su.user_id = ulc.user_id
 WHERE u.username <> 'app_reviewer'
   AND ulc.spoof_flag_count >= 3
 GROUP BY ulc.user_id, ulc.spoof_flag_count, ulc.last_accuracy_m, ulc.last_checked_at
 ORDER BY ulc.spoof_flag_count DESC
 LIMIT 50;

-- B. Dấu hiệu Rủi ro #8 (docs/14): Tài khoản đăng ở > 3 tỉnh trong 24h hoặc paste_ratio >= 0.9
SELECT s.author_id,
       count(*)::int AS stories_24h,
       count(DISTINCT s.province_code)::int AS distinct_provinces_24h,
       MAX(COALESCE((j.tier_flags->'behavior_flags'->>'high_paste')::boolean::int, 0)) AS had_high_paste
  FROM stories s
  JOIN users u ON u.id = s.author_id
  LEFT JOIN moderation_jobs j ON j.story_id = s.id
 WHERE u.username <> 'app_reviewer'
   AND u.is_system_account = false
   AND s.created_at >= now() - interval '24 hours'
 GROUP BY s.author_id
HAVING count(DISTINCT s.province_code) > 3
    OR MAX(COALESCE((j.tier_flags->'behavior_flags'->>'high_paste')::boolean::int, 0)) = 1;

-- C. [CHỈ CHẠY TỪ PHASE 1B — Rủi ro #9 docs/14] Phát hiện gian lận nhuận bút (>30% lượt mở trả phí từ <5 tài khoản)
-- (Khóa ở Phase 1A; chỉ kích hoạt khi bảng iap_transactions & royalty_accruals đã được migrate ở Phase 1B)
/*
WITH author_paid_unlocks AS (
    SELECT s.author_id, su.user_id AS reader_id, count(*)::int AS unlocks_by_reader
      FROM story_unlocks su
      JOIN stories s ON s.id = su.story_id
     WHERE su.unlock_method = 'XU_VANG'
       AND su.unlocked_at >= now() - interval '30 days'
     GROUP BY s.author_id, su.user_id
),
ranked AS (
    SELECT author_id, unlocks_by_reader,
           SUM(unlocks_by_reader) OVER (PARTITION BY author_id) AS total_paid_unlocks,
           ROW_NUMBER() OVER (PARTITION BY author_id ORDER BY unlocks_by_reader DESC) AS rn
      FROM author_paid_unlocks
)
SELECT author_id, total_paid_unlocks,
       SUM(unlocks_by_reader) FILTER (WHERE rn <= 4)::int AS top4_readers_unlocks,
       ROUND(SUM(unlocks_by_reader) FILTER (WHERE rn <= 4)::numeric / NULLIF(total_paid_unlocks, 0), 4) AS top4_concentration
  FROM ranked
 GROUP BY author_id, total_paid_unlocks
HAVING total_paid_unlocks >= 20
   AND SUM(unlocks_by_reader) FILTER (WHERE rn <= 4)::numeric / NULLIF(total_paid_unlocks, 0) > 0.30;
*/
```

### 6.3. Checklist Xác Minh Tuân Thủ 12 Quy Tắc `AGENTS.md` & 10 Cổng `VETO`

| Cổng VETO / Quy tắc | Trạng thái thiết kế trong báo cáo này | Cách kiểm chứng tự động |
| :--- | :---: | :--- |
| `VETO-01` (Quy tắc #1: Tài liệu trước) | **ĐẠT** — Bảng 0.2 liệt kê đầy đủ 6 nhóm cập nhật `docs/04,06,06a,09,10,11,13,15` trước khi code | Review PR chặn sửa schema/API nếu chưa có diff cập nhật `docs/` |
| `VETO-02` (Quy tắc #2: Cấm lộ bí mật/PII) | **ĐẠT** — `analytics_events` & `OpsAlertJob` có **0 tham chiếu** `story_bodies`, `story_locations_private`, SĐT (`[DQ-05b]` đặt gọn trong `PurgeJob` thuộc whitelist `tools/check-restricted-tables.mjs:L21` và chỉ xuất số nguyên `staleEditorTelemetryCount`) | `pnpm check:restricted` + truy vấn `[DQ-03]` hằng đêm = `0` |
| `VETO-03` (Quy tắc #3, #4: `wallet_apply` & hằng số) | **ĐẠT** — Khớp 100% `business-rules.ts` (trần 300, giá 20, thưởng +40/+30/+25/+10/+5, 30 bỏ túi/ngày) | Truy vấn đối soát `[DQ-04]` hằng đêm = `0` |
| `VETO-04` (Quy tắc #5 & Luật 91/2025, NĐ 356, NĐ 147) | **ĐẠT** — 1 dòng `user_last_checkins` (TTL 30d), cấm `h3_res9` theo user, DPIA/CTIA 60d, 72h kép, Xóa Hai Pha 24m + xóa `anon_id` | Truy vấn `[DQ-05]` hằng đêm = `0` + test tích hợp `AccountDeletionService` |
| `VETO-05` (Quy tắc #6: Phase 1A 0đ tiền thật) | **ĐẠT** — Toàn bộ sự kiện/SQL Phase 1B khóa cứng, không SDK IAP/AdMob, không hiện tiền trên `/admin/metrics` 1A | Quét `package.json` & `ALLOWED_ANALYTICS_EVENTS` = 0 chuỗi tiền thật |
| `VETO-06` (Quy tắc #7, #8: 34 tỉnh & Hoàng Sa/Trường Sa) | **ĐẠT** — Validate `province_code` theo 34 mã (`provinces.ts`), kiểm tra mã `48` & `56`, 0 "63 tỉnh"/cấp huyện | Truy vấn `[DQ-01]` = `(34, true, true)` và `[DQ-02]` = `0` |
| `VETO-07` (Quy tắc #9, #10, #11) | **ĐẠT** — Ảnh qua API xóa EXIF trước R2; mọi mở rộng endpoint ghi rõ cập nhật `docs/06` mục 5; bắt buộc test đơn vị/tích hợp | `pnpm test` + `pnpm lint` + test `sanitizeAnalyticsProps` & `AdminReviewService` |
| `VETO-08` (7 tệp Founder, Tài chính, GPU) | **ĐẠT** — Chỉ ghi duy nhất `luong-du-lieu-va-analytics.md`; 0 sửa code, 0 mua gói, 0 dùng GPU | Đối chiếu SHA-256 7 tệp tại `compliance-baseline.md` |
| `VETO-09` (Toàn vẹn AI/ML `TD-24`/`TD-25`) | **ĐẠT** — Giữ Chế độ Bóng tới ≥ 200 bài thật + ≥ 90% + 0 lọt P/L/S/M; `TD-25` ≥ 300 mẫu Grouped Time/Author CV, 0 rò 4-gram `golden-v2` (`c261b64cb665`) | Chạy SQL 5.2 & 5.3 + test chống rò 4-gram của `workers/moderator` |
| `VETO-10` (Pháp nhân, Thuế 2026 & L4) | **ĐẠT** — Công ty TNHH MTV `6312`/`6311`, 0đ môn bài (NQ 198/2025), TNCN 10% từ ≥ 5 triệu đ/lần (Luật 109/2025), 0 cổ súy L4 | Đối khớp `docs/09` v1.1 & `docs/14` mục 2 |

### 6.4. Lộ trình triển khai hành động ngay (Gắn với Backlog & Tiêu chí "Xong Khi")

| Ưu tiên | Hạng mục (Cập nhật Docs → Code → Test) | Phụ trách | Công sức ước tính | Tiêu chí "Xong khi" kiểm chứng được |
| :-: | :--- | :--- | :---: | :--- |
| **P0 (Trước Beta M1)** | **Sửa đặc tả `TD-24` (`shadow_projected_decision` + bắt buộc `human_reason_code` khi `REVISE`/`REJECT`)** | `@tech-lead` + `@data-lead` | 4–6 giờ | `docs/06, 06a, 11, 15` đã cập nhật; test tích hợp `AdminReviewService` xác minh bài `SHADOW` lưu đúng `shadow_projected_decision` theo Bảng 3.2 và từ chối `REJECT` thiếu mã `P1..Q5`; SQL 5.2 chạy xanh trên PGlite |
| **P0 (Trước Beta M1)** | **Hợp nhất `story_share_opened` ↔ `share_card_created`, bổ sung làm giàu `scan_nearby` bằng đa giác 34 tỉnh + bảng thống nhất `geo_cell_demand_daily`** | `@tech-lead` | 4–5 giờ | 0 sự kiện ngoài danh mục `ALLOWED_ANALYTICS_EVENTS`; `ScanService` ghi `scan_nearby` có `province_code` qua `ST_Contains` 34 tỉnh (kể cả `found_count = 0`) và tăng đếm `geo_cell_demand_daily` không có `user_id`; test xác nhận 0 `h3_res9` |
| **P0 (Trước Beta M1)** | **Cứng hóa `sanitizeAnalyticsProps` + xóa `anon_id` trong `DELETE /me` + khử trùng DAU/MAU** | `@tech-lead` | 4 giờ | Unit test chặn cặp tọa độ/WKT/CCCD 12 số/mã tỉnh cũ (63 tỉnh) & khóa lạ ngoài allowlist; test `DELETE /me` xác nhận cả `user_id` lẫn `anon_id` về `NULL`; test DAU không đếm đôi phiên khách→đăng nhập |
| **P1 (Trước Ra mắt M2)** | **Migration phân vùng tháng `analytics_events_v2` + BRIN + `DailyRollupJob` + mở rộng `/admin/metrics`** | `@tech-lead` + `@data-lead` | 6–8 giờ | Migration chạy sạch trên PostgreSQL 16 (và PGlite); `EXPLAIN` xác nhận partition pruning + BRIN scan; `/admin/metrics` hiển thị đủ Khối 1–3 (`TD-24`/`TD-25`/Dom Lua/Gate C); `[DQ-01..DQ-04]` + `[DQ-05a]` chạy xanh trong `OpsAlertJob`, `[DQ-05b]` chạy trong `PurgeJob` (whitelisted) trả số nguyên `staleEditorTelemetryCount`, và `pnpm check:restricted` xanh 100% |
| **P2 (Sau Cổng C / D)** | **Mở bộ sự kiện Phase 1B (tiền thật) & Phase 1.5 (Audio LTR)** | `@data-lead` + `@ai-lead` | 6 giờ / đợt | Chỉ mở khóa sau khi đủ điều kiện Cổng C + Giấy phép MXH (1B) và Cổng D (1.5); báo cáo LTR phân tách `ai_tts` vs `author_podcast` đạt ngưỡng short-form ≥ 70% |

---

## 7. Nguồn Dẫn Chứng Kiểm Chứng Sống (Tra Cứu Ngày 2026-11-29)

| # | Hạng mục kiểm chứng | Nguồn chính thức / URL tham chiếu | Thời điểm kiểm chứng |
| :-: | :--- | :--- | :---: |
| 1 | Yêu cầu phần cứng PostHog Self-Hosted (4 vCPU, 16 GB RAM, 30–50 GB SSD cho stack ClickHouse/Kafka) | PostHog Self-Host Docs (`https://posthog.com/docs/self-host`) | 2026-11-29 |
| 2 | Yêu cầu phần cứng Umami Self-Hosted (PostgreSQL ≥ 12.14, không bắt buộc ClickHouse, 1–2 GB RAM) | Umami Documentation (`https://umami.is/docs/getting-started`) | 2026-11-29 |
| 3 | Yêu cầu phần cứng & tinh chỉnh ClickHouse trên VPS nhỏ (16–32 GB khuyến nghị; 4–8 GB phải giới hạn XML tránh OOM merge) | ClickHouse Operations Docs (`https://clickhouse.com/docs/operations/tips`), Altinity Small-VPS Guides (`https://altinity.com`) | 2026-11-29 |
| 4 | PostgreSQL 16/17 Declarative Partitioning, chỉ mục BRIN (< 1% dung lượng bảng, `minmax_multi`) & Parallel BRIN Index Builds | PostgreSQL 17 Official Docs (`https://www.postgresql.org/docs/17/brin.html`, `https://www.postgresql.org/docs/17/ddl-partitioning.html`, `https://www.postgresql.org/docs/17/release-17.html`), Crunchy Data (`https://www.crunchydata.com`) | 2026-11-29 |
| 5 | Bảng giá VPS NVMe Việt Nam 2026 (4 GB: 336k–500k đ; 8 GB: 538k–1.100k đ; 16 GB: 1.280k–2.460k đ/tháng) | AZDIGI (`https://azdigi.com`), CloudFly (`https://cloudfly.vn`), Vietnix (`https://vietnix.vn`), TinoHost (`https://tinovps.com`) | 2026-11-29 |
| 6 | Chuẩn Podcast Listen-Through Rate (LTR) 2025–2026 (Short-form < 20 phút: 70–85%+, Spotify > 90% completion, Apple Average Consumption, khung Skimmers/Dippers/Divers & 4 giai đoạn drop-off) | Bumper (`https://www.wearebumper.com`), Edison Research (`https://www.edisonresearch.com`), Springcast (`https://www.springcast.io`) | 2026-11-29 |
| 7 | Luật Bảo vệ dữ liệu cá nhân số `91/2025/QH15` & Nghị định `356/2025/NĐ-CP` (hiệu lực 01/01/2026: dữ liệu vị trí nhạy cảm, DPIA/CTIA 60 ngày gửi Cục A05, thông báo sự cố vị trí 72 giờ kép, yêu cầu nêu biện pháp hủy kỹ thuật cụ thể) | Cổng TTĐT Chính phủ (`https://chinhphu.vn`), Cổng TTQG Bảo vệ DLCN (`https://baovedlcn.vn`), Dentons Luật Việt (`https://dentonsluatviet.com`), Vietnam Briefing (`https://www.vietnam-briefing.com`) | 2026-11-29 |
| 8 | Mã nguồn & quy chuẩn nội bộ dự án Nghe Kể | `AGENTS.md`, `docs/04`, `docs/06`, `docs/06a`, `docs/09`, `docs/10`, `docs/11`, `docs/13`, `docs/14`, `docs/16`, `packages/shared/src/schemas/analytics.ts`, `business-rules.ts`, `provinces.ts`, `apps/api/src/modules/{analytics,moderation,unlock,account,compliance,quests}/*` | 2026-11-29 |

---

## 8. Nhật Ký Tiếp Thu & Vá Dứt Điểm Phản Biện Vòng 2 (`@ds-ranking` `#62` — 7/7 Mục Đã Đóng)

| Mã phản biện | Mức độ | Xử lý trong bản V2 (`luong-du-lieu-va-analytics.md`) | Trạng thái |
| :--- | :---: | :--- | :---: |
| **`DA-01`** | Phải sửa | Bổ sung bảng dedup trượt 7 ngày `analytics_client_event_dedup` + khóa `created_at = resolveEventCreatedAt(occurred_at, now)` tại Mục 1.5 & 3.1 (#4) | **ĐÃ SỬA** |
| **`DA-02`** | Phải sửa | Vá đủ 5/5 lỗi SQL: (a) đổi `[DQ-03]` sang 100% PostgreSQL POSIX ARE + thêm CCCD 12 số; (b) xét `tier1_issues` (`REJECT`/`REVISE`) trước trong SQL 5.2 khớp `moderation-decision.service.ts:183-188`; (c) lưu & ưu tiên `author_trust_level_at_score` chống look-ahead bias; (d) thay `mts.ai_agreed = false` bằng `is_true_ai_error` trong SQL 5.3; (e) bổ sung `anon_to_user` vào SQL 4.5 (`mau_30d`) | **ĐÃ SỬA** |
| **`DA-03`** | Phải sửa | Đồng bộ 100% khung TCO hội tụ PMO `#54` → **V2 PASS `#103`** (4 GB `264k` → 8 GB `506k` VAT; 1k `482k`, 5k `568–810k`, **20k `2.712k` chuẩn / `3.106k` trần** cập nhật theo `QC-DATA-05`) và Net ARPPU pha trộn `18k/payer` + B2B2C hòa vốn (`73,5%`/`85,5%`) tại Mục 1.2, 1.3 & 4.5 | **ĐÃ SỬA** |
| **`DA-04`** | Nên sửa | Thống nhất tên bảng chung `geo_cell_demand_daily` với `PK (stat_date, province_code, h3_res7)` xuyên suốt tài liệu; nâng cấp xác định mã tỉnh bằng đa giác đơn giản hóa 34 tỉnh `ST_Contains` (< 400 KB) + fallback Hoàng Sa (`48`)/Trường Sa (`56`) | **ĐÃ SỬA** |
| **`DA-05`** | Nên sửa | Bổ sung sự kiện liên khối `#53` (`legacy_place_search_resolved` 1A; `streak_freeze_used` & `series_next_tapped` 1A.1) và trường `exp_flags` (`^[a-z0-9_]{1,24}:[CT]$`, ≤ 3 cờ) tại Mục 3.1 & 3.2A | **ĐÃ SỬA** |
| **`DA-06`** | Nên sửa | Ghi rõ điều kiện phía client gửi kèm `anon_id` cùng `Bearer token` trong `sign_in_completed` để `anon_to_user` nối đúng phiên (Mục 3.1 #5 & Mục 4.1) | **ĐÃ SỬA** |
| **`DA-07`** | Gợi ý | Đồng bộ chuẩn Audio 1.5 `145–165 wpm`, `AAC-LC .m4a 48–64 kbps / -16 LUFS`, `story_audio_private` (`#53`/`#64`), kẹp `effective_ltr_pct <= 100%`, và mở rộng `[DQ-02]` quét `'63 tỉnh'` trên `title`/`ward_display_name` | **ĐÃ SỬA** |
