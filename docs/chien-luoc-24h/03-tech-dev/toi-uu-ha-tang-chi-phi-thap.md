# TỐI ƯU HẠ TẦNG CHI PHÍ THẤP & LỘ TRÌNH MỞ RỘNG (2026) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.1 (29/11/2026) — Tổng hợp bởi **`tech-lead`** từ nghiên cứu thực chứng 2026 và 2 vòng phản biện chéo (`dev-arch` ↔ `dev-client` ↔ `dev-critic`), đã hiệu đính đóng **100% (9/9 mã)** theo biên bản QC Độc lập Vòng 1 (`audit-03-tech-r1.md`, `#112`) và **đối khớp 100% từng đồng VNĐ** với bản QC-PASS v2.1 của **`01-pmo`** ([master-plan-va-toi-uu-chi-phi.md](../01-pmo/master-plan-va-toi-uu-chi-phi.md), `#103`), **`02-product-ba-bo`** (`#95`), **`04-data-da-ds`**, **`05-marketing-release`** và **`06-ai-engineering`**.
- **Tỷ giá chuẩn toàn dự án**: **`26.030 VNĐ/USD`** (Vietcombank bán ra, tra cứu sống 29/11/2026). Mọi dịch vụ Việt Nam đã bao gồm **10% VAT**.
- **Mục tiêu cốt lõi**: Đạt **ROI/VNĐ cao nhất** cho Solo Founder (quỹ vận hành cố định `≤ 15 giờ/tuần`, SLA `99,5%`), tuân thủ tuyệt đối **Luật 91/2025/QH15 + NĐ 356/2025** (dữ liệu cá nhân & backup ở VN, CTIA minh bạch), **NĐ 147/2024** (VPS hợp đồng VAT đứng tên Công ty TNHH MTV) và **NĐ 18/2020** (chủ quyền Hoàng Sa & Trường Sa).

---

## 1. Bốn Quyết Định Kiến Trúc Hạ Tầng Chi Phí Thấp Đã Kiểm Chứng Sống 2026

### 1.1. Bản Đồ & Map Tiles: Vector Tile VN (Phase 1A) → PMTiles trên Cloudflare R2 (>10k MAU)

| Tiêu chí (Tra cứu sống 29/11/2026) | **Vietmap Standard PAYG** *(Ứng viên #1 ở `TD-04`)* | **TrackAsia M1** *(Dự phòng #1 ở `TD-04`)* | **Goong.io** *(Loại)* | **PMTiles tự chủ trên Cloudflare R2** *(Mở rộng >10k MAU hoặc POC ≤1 ngày)* |
| :--- | :--- | :--- | :--- | :--- |
| **Đơn giá niêm yết 2026** *(nguồn kiểm chứng)* | Miễn phí **60.000 tx/th** (`25 tile = 1 tx` ≈ `1,5M` tiles/th); **lưu ý bẫy Trial khóa cứng `500 req/ngày`** (`vietmap.vn`). Vượt 500k tx nhảy 25tr/th. | **`500.000 đ/tháng`** (`100k MapView/ngày`, ~10 tile/MapView, **cache 14 ngày miễn phí**, nạp từ 200k VietQR; `track-asia.com`). | Free chỉ `1.000 map loads`; Basic nạp `2–5tr`, PAYG ~$3/1k loads (`goong.io`). | **R2 Free: 10 GB + 1M Class A + 10M Class B + `$0` egress**; vượt `$0,015/GB` & `$0,36/M` Class B (`cloudflare.com`). Ở 20k MAU (~16M Class B) ≈ **`56k đ/tháng`**. |
| **Tương thích MapLibre RN v11 (iOS/Android)** | Vector MVT chuẩn MapLibre. | Vector MVT chuẩn MapLibre. | Vector/Raster MapLibre. | MapLibre Native hỗ trợ gốc **`pmtiles://https://...`** từ Android `11.7+` / iOS `6.10+` (`maplibre.org`). **Hạn chế**: chưa hỗ trợ Offline Pack Manager mặc định; đổi style liên tục tăng RAM iOS. |
| **Chủ quyền Hoàng Sa & Trường Sa (`VETO-06`, NĐ 18/2020 — phạt tổ chức TNHH MTV `60–80 triệu đồng` theo Khoản 2 Điều 4)** | ✅ Nhà cung cấp VN đã thẩm định + phủ cứng `sovereignty-labels.geojson`. | ✅ Nhà cung cấp VN hỗ trợ địa giới 34 tỉnh mới + phủ cứng `sovereignty-labels.geojson`. | ✅ Nhà cung cấp VN (nhưng đắt hơn TrackAsia). | ⚠️ Chỉ an toàn khi có **script build lọc sạch ranh giới/nhãn Biển Đông** ngay lúc dựng `.pmtiles` (Planetiler/Tippecanoe) + phủ cứng `sovereignty-labels.geojson` + **khai báo CTIA** vì IP/ô bản đồ đi qua Cloudflare Edge. |
| **Phán quyết Tech + PMO** | **Ưu tiên thử trước ở `TD-04`**: bắt buộc xác minh mở **Standard PAYG (gỡ trần 500 req/ngày)** trước Beta → **`0đ/tháng`** tới ~5k MAU. | **Phương án dự phòng chắc chắn (`500k/th`)** nếu Vietmap PAYG không qua `TD-04` hoặc POC PMTiles vượt 1 ngày công. | **Bác bỏ** (đắt hơn TrackAsia ở 1k–10k MAU). | **Mục tiêu dài hạn >10k MAU** (hoặc dùng sớm nếu POC vượt đủ 7 ảnh zoom 4–16 máy thật trong `≤ 1 ngày công` + cập nhật CTIA). |

### 1.2. Audio Podcast Streaming & CDN Zero-Egress (Phase 1.5 — Sẵn Sàng Cắm)

- **Chốt chuẩn lưu trữ & phân phối**: **1 tệp đơn `AAC-LC Mono 64 kbps, 48 kHz .m4a` (`-movflags +faststart`, `-16 LUFS`, `-1.0 dBTP`)** lưu trên **Cloudflare R2** (tách 2 bucket: `ngheke-public` cho teaser 20% 30–45s qua `cdn.ngheke.vn`; `ngheke-audio-private` cho bản 100% chỉ truy cập qua **R2 SigV4 Presigned GET URL TTL 15 phút** từ `GET /api/v1/stories/:id/audio-url`).
- **So sánh hiệu quả chi phí 2026 (`cloudflare.com`, `developer.apple.com`, `soundcloud.com`, 29/11/2026)**:
  - **So với AWS S3/CloudFront**: 20k MAU × 12 truyện/tháng × 2,6 MB = **624 GB egress/tháng** → AWS S3 tốn `~$56/th (~1,46tr/th)` tiền băng thông; **Cloudflare R2 = `$0` egress**.
  - **So với HLS phân mảnh (`.m3u8` + `.m4s`)**: 1 truyện 6 phút cắt chunk 6s tạo `60` segment → 20k MAU × 12 truyện = `14,4M` Class B reads (vượt mức miễn phí 10M!) + 60× Class A PUT; trong khi **1 tệp `.m4a` `+faststart`** chỉ tốn **1 PUT** và **1–2 Byte-Range GET** (`~360k` Class B reads ở 20k MAU = **3,6% mức Free 10M**!).
  - **Chi phí sản xuất âm thanh (đồng bộ `@ai-lead` `#56/#71`)**: Local RTX 2080 Super Max-Q 8 GB chạy `VieNeu-TTS-v3-Turbo` (Apache-2.0, 48 kHz) tốn **~8 VNĐ/truyện 5 phút** tiền điện (EVN QĐ 1305/11-2026), rẻ hơn >100× so với cloud TTS thương mại (~1.000–3.000đ/truyện); burst dùng **Modal `$30/th` free credit** (~87đ/truyện trên L4).
  - **Chi phí tổng R2 Ảnh + Audio 1.5**: **`0đ/tháng`** ở 1k–5k MAU; chỉ **`~16k–20k đ/tháng`** ở 20k MAU (khoảng 3.000–5.000 truyện audio + ảnh WebP).

### 1.3. Tinh Chỉnh Stack VPS Việt Nam 4 GB → 8 GB RAM (`PostgreSQL + PostGIS + pgvector + NestJS + Next.js`)

#### A. Ngân Sách RAM Chính Xác Cho VPS 4 GB NVMe (Phase 1A Launch: `264k–300k đ/th` VAT)

| Thành phần | Container Limit | Giới hạn nội bộ bắt buộc | RSS bình thường | RSS đỉnh xấu nhất | Ghi chú vận hành (Chống OOM-137) |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **Ubuntu 24.04 + Docker + Kernel** | Host OS | `vm.swappiness=10`, **2 GB `/swapfile`** | ~280 MB | ~400 MB | Lưới an toàn khi chạy `pg_dump \| age` lúc 02:30 VN. |
| **`postgres` (PG 16 + PostGIS 3.5 + pgvector 0.8)** | `1800m` (`shm_size: 256m`) | `shared_buffers=512MB`, `work_mem=8MB`, `maintenance_work_mem=128MB`, `max_connections=60`, `halfvec(1024)` | ~650 MB | ~1.450 MB | `halfvec(1024)` giảm 50% RAM (10k truyện: chỉ mục HNSW `~26–35 MB`, tổng bảng + HNSW `~46 MB`). Đặt `jit=off`, `wal_compression=lz4`, `temp_file_limit='512MB'`. |
| **`api` (NestJS 11 + Express + `sharp` + SigV4)** | `768m` | `NODE_OPTIONS="--max-old-space-size=448"`, `sharp.cache(false)`, `sharp.concurrency(1)` | ~140 MB | ~580 MB | Bỏ lưu `story.body` trong `IdempotencyResponseCache` tiết kiệm **~300 MB** heap; zero-dep SigV4 tiết kiệm ~20 MB so với `@aws-sdk/client-s3`. **Không chạy `ffmpeg` transcode ở 4 GB!** |
| **`web` (Next.js 15 Standalone)** | `512m` | `output: "standalone"`, `NODE_OPTIONS="--max-old-space-size=320"`, `cacheMaxMemorySize=20MB`, `OG semaphore=2`, `404` khi `story===null` | ~110 MB | ~446 MB | Chặn hoàn toàn OOM DoS Satori/Resvg WASM; Caddy kẹp `max_size 512KB` cho `ngheke.vn`. |
| **`caddy` (Caddy 2 TLS + zstd/gzip)** | `128m` | Reverse proxy + CSP + chặn public `/api/revalidate` | ~30 MB | ~70 MB | Duy nhất publish cổng `80`/`443`; `docker-compose` bật `logging` max 10m × 5. |
| **TỔNG CỘNG** | **`3.208 MB` limits** | — | **`~1,21 GB`** | **`~2,95 GB`** *(tối đa `3,67 GB` kèm page cache + `pg_dump`)* | **An toàn trong 4 GB RAM + 2 GB swap.** **Ngưỡng nâng 8 GB (`506k đ/th` VAT)**: `RAM > 75%` liên tục 15p, `swap > 512 MB`, hoặc API `p95 > 1,5s` (~5k–8k MAU). |

#### B. Cấu Hình `infra/postgres/postgresql.conf` Chuẩn Hóa (4 GB vs 8 GB VPS)

| Tham số PostgreSQL | **VPS 4 GB (Launch PG 16)** | **VPS 8 GB (≥5k–8k MAU, nâng PG 18)** | Lý do kỹ thuật (2026 Verified) |
| :--- | :---: | :---: | :--- |
| `shared_buffers` | `512MB` | `2GB` | Giữ an toàn dưới cgroup 1800m ở 4 GB; 25% RAM ở 8 GB (`postgresql.org`). |
| `effective_cache_size` | `1536MB` | `5GB` | Phản ánh chính xác page cache thực trên container/host. |
| `work_mem` / `maintenance_work_mem` | `8MB` / `128MB` | `16MB` / `512MB` | Chặn OOM khi nhiều truy vấn HNSW/sort song song; đủ dựng HNSW 50k+ truyện. |
| `max_connections` / `pg.Pool max` | `60` / `20` | `80` / `25` | Đơn instance API dùng thẳng `pg.Pool` (0đ RAM PgBouncer theo `KT-06`); chỉ thêm PgBouncer khi ≥2 replica API (>20k MAU). |
| `wal_compression` | `lz4` | `lz4` | Nhanh hơn `pglz`, giảm I/O NVMe và dung lượng WAL khi `TrendingJob` chạy. |
| `jit` | `off` | `off` | Tránh tốn CPU/RAM biên dịch LLVM vô ích cho truy vấn OLTP ngắn. |
| `temp_file_limit` | `512MB` | `1GB` | Ngăn một truy vấn lỗi làm đầy ổ NVMe 60 GB. |
| `track_io_timing` / `log_lock_waits` | `on` / `on` | `on` / `on` | Dò chính xác khóa deadlock/chậm I/O cùng `pg_stat_statements`. |
| `autovacuum_vacuum_scale_factor` / `analyze` | `0.05` / `0.02` *(hot tables)* | `0.05` / `0.02` | Giữ thống kê planner chính xác cho `stories`, `moderation_jobs`, `user_last_checkins`, `analytics_events`. |
| **Đặc thù PG 18 (tại mốc 8 GB)** | — | `io_method = 'worker'`, `uuidv7()` | Giảm phân mảnh B-tree UUIDv4 và tăng tốc đọc đĩa bất đồng bộ (`postgresql.org`, 2026). |

#### C. NestJS Express vs Fastify & Chiến Lược Không Over-Engineering (`KT-04`, `KT-06`, `KT-11`)

- **Giữ `@nestjs/platform-express` ở Phase 1A → 20k MAU**: Benchmark Node 24 năm 2026 cho thấy Fastify nhanh hơn ~30–45% RPS (idle ~75–100 MB vs Express ~50–65 MB), nhưng ở quy mô <20k MAU (<10–20 RPS đỉnh), Express mới dùng <5% CPU — mọi nút thắt thực sự nằm ở **PostGIS GiST bypass, `MapCache` bypass và thiếu 11 DB indexes**. Viết lại sang Fastify ở 1A tốn công sửa toàn bộ `main.ts`, `MediaUploadController`, middleware & test mà mang lại 0 lợi ích người dùng. **Trigger chuyển Fastify**: chỉ khi >20k MAU và CPU container `api` vượt 50%.
- **Giữ 0 Redis / 0 ClickHouse / 0 PostHog tới 20k MAU**: Hàng đợi kiểm duyệt (`FOR UPDATE SKIP LOCKED`), outbox Apple/R2 (`account_cleanup_outbox`), rate-limiter có LRU cap, và Analytics Postgres Partition + BRIN + Daily Rollup (`04-data-da-ds`) đều chạy gọn trên 1 instance PostgreSQL (**tiết kiệm ~1,5–3tr đ/tháng** và giảm 3 dịch vụ cần trực cho Solo Founder).

### 1.4. Cổng OTP 1-Cửa, Staging Ephemeral & Tránh Vách Đá EAS Update (2026)

1. **OTP 1-Cửa `eSMS (ViHAT)` thay vì Zalo OA Growth sớm hay SMS Brandname riêng** *(xác minh sống `zalo.me`, `esms.vn`, `vihatsolutions.com`, `speedsms.vn`, `stringee.com`, 29/11/2026 — khớp `01-pmo` `#46/#60`)*:
   - **Bác Zalo OA Growth từ Beta**: Từ 01/06/2026, Zalo khóa OpenAPI ở gói Basic (`0đ`) & Standard (`1tr/năm`); gửi ZBS OTP cần gói Growth **`2,5tr/năm` (`1,4tr/6th`)** + `300–400đ/tin`.
   - **Bác SMS Brandname riêng ở 1k MAU**: Phí cấp tên 200k + duy trì **~50k/th × 3 nhà mạng = `1,8–2,4tr/năm`** + `500–800đ/tin`.
   - **Bác Stringee Voice OTP**: Gói Free giới hạn 4 kênh / 1.500p, vượt nhảy vách đá **`15tr/năm`** + rủi ro thuê đầu số.
   - **CHỌN `eSMS (ViHAT)` 1 hợp đồng VAT, 1 ví nạp, 1 `OtpProvider`**: **85% SMS Verify đầu số dùng chung (`~750đ`, `0đ` cố định) + 15% eVoice dùng chung (`~280đ/16s`, `0đ` cuộc nhỡ, `0đ` cố định)** = bình quân **`680 đ/OTP`** (`0,85×750 + 0,15×280 = 679,5đ`), giữ Zalo OA Basic (`0đ`) bảo vệ thương hiệu. Đúng điểm hòa vốn toán học **`2.500.000 / (680 − 400) = 8.929 OTP/năm` (`≥ 745 OTP/tháng`, ~20k+ MAU)** mới nâng Zalo OA Growth + ZBS ngay trên cùng cổng eSMS *(lưu ý: mốc `7.143 OTP/năm` chỉ đúng khi so với 100% SMS `750đ` không pha eVoice)*, kèm auto-refresh token 25h trong `integration_tokens` và công tắc khẩn `OTP_FALLBACK_SMS_ENABLED=false`.
2. **Staging Ephemeral Destroy-After-Use**:
   - **Bác giữ VPS Staging 24/7 (`150k/th`)** và **bác bấm `STOPPED` trên CloudFly** (vẫn bị tính **30% phí/giờ** giữ chỗ tài nguyên!).
   - **CHỌN**: Viết script `cloud-init` dựng Staging CloudFly tự động mỗi khi kiểm thử phát hành hoặc diễn tập `pg_restore` hằng tháng (`docs/16` §3.6), test xong **DELETE hẳn VM** → chi phí chỉ **`~25k–30k đ/tháng`** (tiết kiệm `1,44tr/năm`).
3. **Tránh vách đá Expo EAS Update `1.000 MAU`**:
   - **Store-first (`0đ`)**: Dùng EAS Build Free (`15 iOS + 15 Android builds/tháng`) + Apple Expedited Review / Play Managed Publishing (4–12h). Tuyệt đối không mua EAS Production (`$199/th ≈ 62,16tr/năm`) và không tự viết server `expo-updates` (rủi ro lỗi chữ ký/treo app). Chỉ mở EAS Starter (`$19 ≈ 495k`) nếu vá P0 khẩn khi `≤ 3k MAU` (ở 20k MAU, overage `$0,005/MAU` = `2,71tr/đợt` nên ưu tiên Store-first).

---

## 2. Bảng TCO Hạ Tầng & Lộ Trình Mở Rộng Theo Mốc MAU (Khớp 100% `01-pmo` v2.1 QC-PASS `#103`)

> Mọi con số dưới đây đã gồm **10% VAT**, quy đổi tỷ giá **`26.030 đ/USD`** (29/11/2026), phân tách rạch ròi giữa **OpEx Hạ tầng thuần (khối Tech)** và **Tổng OpEx Lõi (+ Kế toán ở `01-pmo` v2.1 `#103`)** để đối soát chéo liên khối khớp tuyệt đối từng nghìn đồng.

| Hạng mục Hạ tầng / Tháng *(đã VAT 10%)* | **Pre-launch** *(T1: W1–W4, 0 MAU)* | **Triển khai & Beta** *(T2: W5–W8, 0→150)* | **1.000 MAU** *(Phase 1A Launch)* | **5.000 MAU** *(Phase 1A Tăng tốc)* | **20.000 MAU** *(Phase 1B + 1.5 Audio)* | **50.000 MAU** *(Scale-Out Kiến trúc)* |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Kiến trúc máy chủ** | CF Pages tĩnh (0đ) + Staging ephemeral | 1 VPS VN **2vCPU/4GB** NVMe *(khởi chạy đầu W5)* | 1 VPS VN **2vCPU/4GB** NVMe (PG16 + Express + Next.js Standalone) | 1 VPS VN **4GB → 8GB** NVMe *(nâng khi RAM >75% / p95 >1,5s)* | 1 VPS VN **4vCPU/8GB** NVMe (PG18 `uuidv7` + Partition Analytics) | **2 VPS VN** (App 4vCPU/8GB **Fastify** + DB 4vCPU/16GB + **PgBouncer** + **Valkey**) |
| **1. VPS Production VN** *(Bizfly / Vietnix / Viettel IDC)* | `0đ` | **`264k`** *(khởi chạy W5)* | **`264k`** *(Bizfly 4GB; trần `300k`)* | **`264k → 506k`** | **`506k`** *(trần `700k`)* | `1.600k–2.200k` |
| **2. Staging Ephemeral + Backup S3 VN Cold** *(khác NCC VPS)* | `25k` | **`40k`** *(30k + 10k)* | **`40k`** *(30k + 10k)* | **`50k`** *(30k + 20k)* | **`82k`** *(40k + 42k)* | `120k–160k` |
| **3. Map Tiles + Cloudflare R2** *(Ảnh WebP, Audio 1.5, PMTiles)* | `0đ` | **`0đ`** *(trần `+500k` TrackAsia M1)* | **`0đ`** *(Vietmap PAYG; trần `+500k` TrackAsia M1)* | **`0đ`** *(trần `+500k` TrackAsia M1)* | **`76k`** *(PMTiles R2 56k + Ảnh/Audio R2 20k)* | `160k–260k` *(50GB R2 + CF Worker Audio Edge `$5`)* |
| **4. Xác thực OTP SĐT** *(chỉ người đăng/bình luận/mời bạn)* | `0đ` | **`14k`** *(~20 OTP Beta eSMS `680đ`)* | **`28k`** *(~41 OTP eSMS `680đ`)* | **`84k`** *(~124 OTP eSMS `680đ`)* | **`548k`** *(Zalo OA Growth `208k` + `850` ZBS × `400đ` = `340k`; rẻ hơn eSMS `578k`)* | `950k–1.200k` *(Zalo OA Growth + ZBS `400đ` + dự phòng SMS)* |
| **5. AI Hybrid** *(Moderation + Batch TTS 1.5 trên RTX 2080S)* | `20k` | **`40k`** | **`50k`** *(điện local + OpenRouter ZDR)* | **`70k`** | **`150k`** *(trần **`200k`**; + Modal `$30` free / RunPod burst)* | `350k–500k` *(local + RunPod/Modal burst)* |
| **6. Build, Monitoring, Email & IAP SDK** | `0đ` | **`0đ`** | **`0đ`** *(EAS Free, Sentry Free, Better Stack 3p, Zoho/Resend)* | **`0đ`** *(P0 ≤3k: `+495k` nếu cần)* | **`0đ`** *(RevenueCat Free <`$2.5k` MTR; P0 OTA: `2,71tr`)* | `680k` *(Sentry Team `$26`)* |
| **TỔNG OPEX HẠ TẦNG THUẦN / THÁNG** | **`45k`** | **`358k`** *(trần `858k`)* | **`382k`** *(trần `882k` [VPS `264k`+TA `500k`]; `918k` nếu VPS `300k`)* | **`468k–710k`** *(trần `1.210k` [8GB+TA])* | **`1.362k`** *(trần **`1.606k`** = `700+82+76+548+200`)* | **`~3.860k–5.000k`** *(ước tính)* |
| *Đối chiếu Kế toán/Thuế (`01-pmo` v2.1)* | `0đ` | `100k` *(trích BCTC năm)* | `100k` *(trích BCTC năm)* | `100k` *(trích BCTC năm)* | **`1.350k`** *(trần `1.500k`)* | `1.500k–2.000k` |
| **TỔNG OPEX LÕI (KHỚP 100% `01-pmo` v2.1 §3.2)** | **`45k`** | **`458k`** *(trần `958k`)* | **`482k`** *(trần `982k`)* | **`568k–810k`** *(trần `1.310k`)* | **`2.712k`** *(trần **`3.106k`**)* | **`~5,36–7,00 tr`** |

---

## 3. Bộ Cấu Hình Hạ Tầng Khó Phá Vỡ (Ready-to-Apply Blueprints)

### 3.1. Tách 4 Tệp Bí Mật & Phân Quyền Tuyệt Đối (Đóng `TECH-P0-06`)

```text
/opt/ngheke/infra/
├── .env.postgres  (chmod 600) -> POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
├── .env.api       (chmod 600) -> DATABASE_URL=postgres://ngheke_api:***@postgres:5432/ngheke (ROLE ngheke_app, 0 superuser!)
│                                 JWT_ACCESS_SECRET, PHONE_ENCRYPTION_KEY, PHONE_HASH_PEPPER,
│                                 ADMIN_TOTP_SECRET, ADMIN_SESSION_SIGNING_KEY, WORKER_SHARED_SECRET,
│                                 R2_*, ESMS_*, OTP_FALLBACK_SMS_ENABLED, WEB_REVALIDATE_SECRET, SENTRY_DSN
├── .env.web       (chmod 600) -> API_INTERNAL_BASE_URL=http://api:4000/api/v1, WEB_REVALIDATE_SECRET,
│                                 NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_*, SENTRY_DSN (0 bí mật DB/JWT/Phone!)
├── .env.caddy     (chmod 600) -> WEB_DOMAIN=ngheke.vn, API_DOMAIN=api.ngheke.vn
└── .env.migrate   (chmod 600) -> MIGRATION_DATABASE_URL (chỉ truyền nhất thời cho `deploy.sh` bước 3/5!)
```

### 3.2. Cứng Hóa `infra/caddy/Caddyfile` (Giữ Redirect `www.`, Chặn Public Revalidate, Chặn POST OOM, CSP Đầy Đủ Cho MapLibre Admin & Sentry)

```caddyfile
{$WEB_DOMAIN:ngheke.vn} {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "DENY"
		Referrer-Policy "strict-origin-when-cross-origin"
		# Mở đúng worker-src blob: + origin tile VN (cấu hình qua .env.caddy hậu TD-04) + Sentry ingest + media-src R2
		Content-Security-Policy "default-src 'self'; img-src 'self' https://cdn.ngheke.vn {$CSP_TILE_ORIGINS:https://maps.vietmap.vn https://maps.track-asia.com} data: blob:; media-src 'self' https://cdn.ngheke.vn; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' https://api.ngheke.vn {$CSP_TILE_ORIGINS:https://maps.vietmap.vn https://maps.track-asia.com} {$CSP_SENTRY_ORIGIN:https://*.ingest.sentry.io}; frame-ancestors 'none'; base-uri 'self'"
		-Server
	}
	# Khóa cứng webhook ISR chỉ cho mạng nội bộ Docker (http://web:3000/api/revalidate)
	@internal_revalidate path /api/revalidate /api/revalidate/*
	respond @internal_revalidate 403
	request_body {
		max_size 512KB
	}
	reverse_proxy web:3000
}

www.{$WEB_DOMAIN:ngheke.vn} {
	redir https://{$WEB_DOMAIN:ngheke.vn}{uri} permanent
}

{$API_DOMAIN:api.ngheke.vn} {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "DENY"
		-Server
	}
	# Phase 1.5 (khi nâng VPS 8GB): mở riêng /api/v1/media/audio với max_size 10MB
	handle /api/v1/media/* {
		request_body { max_size 3MB }
		reverse_proxy api:4000
	}
	handle {
		request_body { max_size 512KB }
		reverse_proxy api:4000
	}
}
```
*(Ghi chú `VETO-01`: Cập nhật đồng bộ `docs/16` §3.4 và đủ 4 điểm kiểm trong `tools/check-infra-config.mjs`: **`L243`** `wal_compression = lz4`, **`L345`** 3 khối `request_body`, **`L371`** `backup.sh` đọc `.env.postgres`, và **`L515`** `apps/web/Dockerfile` `output: "standalone"` trước khi sửa tệp.)*

### 3.3. Quy Trình Sao Lưu Mã Hóa Nội Địa & Khôi Phục An Toàn (Đóng `TECH-P0-06`)

1. **`infra/scripts/backup.sh`**:
   - Hạ `MIN_BACKUP_BYTES` mặc định từ `1000000` (1 MB) xuống **`50000` (50 KB)** để không báo lỗi giả trên DB 300 truyện mới ra mắt (~80–400 KB nén `-Fc`).
   - Đẩy qua `rclone` lên **S3 nội địa VN khác nhà cung cấp VPS** (Bizfly Cold hoặc Viettel Cold ~500đ/GB/tháng); **tuyệt đối không đẩy backup DB lên Cloudflare R2** (`VETO-02/04`).
   - Ghi `/var/lib/ngheke/backup-status/last_success` để `OpsAlertJob` (đã lập lịch mỗi 15 phút) cảnh báo nếu quá 26 giờ.
2. **`infra/scripts/rotate-backups.sh`**: đổi `date -u` → **`TZ=Asia/Ho_Chi_Minh date`** để giữ đúng 7 bản ngày / 4 bản Chủ nhật / 6 bản mùng 1 theo giờ Việt Nam.
3. **`infra/scripts/deploy.sh`**: nạp `POSTGRES_USER` từ `.env.postgres`; khóa **fail-closed** ở production nếu thiếu `/etc/ngheke/backup-recipient.txt` trước bước chạy migration.

---

## 4. Bảng Ngưỡng Kích Hoạt Mở Rộng Hạ Tầng (Trigger-Based Scaling)

Mọi nâng cấp tốn tiền hoặc tăng độ phức tạp vận hành chỉ được kích hoạt khi chạm đúng **ngưỡng đo thực tế** (chống chi sớm và chống quá tải Solo Founder):

| Nâng cấp hạ tầng | Ngưỡng đo kích hoạt | Tác động OpEx/tháng | Ghi chú tuân thủ & Hoàn tác |
| :--- | :--- | :---: | :--- |
| **VPS 4 GB → 8 GB NVMe + PG 18** | `RAM > 75%` liên tục 15p, hoặc `swap > 512 MB`, hoặc API `p95 > 1,5s` (~5k–8k MAU) | `+242k đ/th` (`264k → 506k`) | Snapshot nâng tại chỗ (downtime <10p); kích hoạt `uuidv7()` & mở điều kiện RAM cho Phase 1.5 Audio upload. |
| **Vietmap PAYG / TrackAsia → PMTiles trên R2** | Vượt **10.000 MAU** hoặc hóa đơn tile vượt `500k đ/th` | `-444k đ/th` (`500k → 56k`) | Bắt buộc script build lọc chủ quyền + 7 ảnh zoom 4–16 máy thật + cập nhật hồ sơ CTIA Cục A05. |
| **eSMS Verify/eVoice → Zalo OA Growth + ZBS** | Sản lượng OTP đạt **`≥ 745 OTP/tháng`** (`≥ 8.929 OTP/năm`, ~20k+ MAU) | Tiết kiệm `280đ/OTP` vượt mốc `8.929 OTP/năm` | Dùng lại đúng hợp đồng eSMS 1-cửa + bảng `integration_tokens` auto-refresh 25h. |
| **1 VPS → 2 VPS + Fastify + PgBouncer + Valkey** | Vượt **20k–50k MAU**, CPU API >50% hoặc DB >20 GB (`KT-06/KT-10`) | `+2,0–3,0 tr/th` | Chỉ mở khi doanh thu Phase 1B đã dương bền vững (đồng bộ lộ trình `01-pmo` & `02-product`). |
| **R2 Presigned GET → CF Worker Audio Edge Cache** | Vượt **50k MAU** (hoặc R2 Class B vượt 10M req/tháng) | `+130k đ/th` (`$5` Workers Paid) | 40 LOC Worker xác minh HMAC-SHA256 + `caches.default`, bảo vệ tuyệt đối paywall Audio 1.5 (`VETO-02`). |

---

## 5. Tổng Hợp Nguồn Dẫn Chứng Thực Tế 2025–2026 (Tra Cứu Sống 29/11/2026)

| Chủ đề | Nguồn kiểm chứng sống (URL 2025–2026) | Mục áp dụng |
| :--- | :--- | :--- |
| **Tỷ giá & Pháp lý VN 2026** | `https://www.vietcombank.com.vn` (26.030 đ/USD); `https://chinhphu.vn`, `https://luatvietnam.vn`, `https://www.vietnam-briefing.com`, `https://www.linklaters.com` (Luật 91/2025/QH15 & NĐ 356/2025 hiệu lực 01/01/2026: DPIA/CTIA 60 ngày Cục A05, báo sự cố ≤72h; NĐ 147/2024; NĐ 18/2020; QĐ 36/2025/QĐ-TTg VSIC 2025; NQ 198/2025 & NĐ 362/2025; Luật 109/2025 & NĐ 253/2026) | Toàn bộ ranh giới lưu trữ VN, CTIA, `PurgeJob`, TCO |
| **VPS & S3 Nội địa VN** | `https://bizflycloud.vn` (VPS Gói 4 `240k`/Gói 8 `460k` chưa VAT, Simple Storage Cold `500đ/GB`, gói 100GB `37,5k`), `https://vietnix.vn`, `https://cloudfly.vn` (chính sách `STOPPED` vẫn tính `30%/giờ`), `https://azdigi.com`, `https://viettelidc.com.vn`, `https://cloudviettel.vn` | Bảng TCO & Staging ephemeral |
| **Map Tiles & MapLibre v11** | `https://track-asia.com` (M1 `500k/th`, cache 14d), `https://maps.vietmap.vn` (60k tx free, Trial `500 req/ngày`), `https://goong.io`, `https://maplibre.org` (v11 Fabric New Arch, `pmtiles://` native Android 11.7+ / iOS 6.10+), `https://docs.protomaps.com` | Chiến lược Tile 2 tầng & 10k ghim 60 fps |
| **Cloudflare R2 & Audio/Next.js** | `https://developers.cloudflare.com/r2/pricing/` (R2 Free 10GB/1M A/10M B/`$0` egress), `https://opennext.js.org/cloudflare`, `https://nextjs.org/docs/app/api-reference/config/next-config-js/output` (15 `standalone`, `React.cache`, `cacheMaxMemorySize`), `https://docs.expo.dev/versions/latest/sdk/audio/` (`expo-audio`, EAS Update 1.000 MAU cliff & `$0,005/MAU`), `https://github.com/doublesymmetry/react-native-track-player` (v5 commercial license), `https://developer.apple.com/app-store/review/guidelines/` (5.1.1(v) `/auth/revoke`, Data Storage `excludeFromBackup`, AVPlayer AAC-LC vs Opus) | Kiến trúc Audio 1.5, Mobile `expo-audio`, Web 512 MB |
| **PostgreSQL / pgvector / Node / Bảo mật** | `https://www.postgresql.org/docs/18/release-18.html` (PG 16/18 `uuidv7()`, `io_method`, `lz4`), `https://github.com/pgvector/pgvector` (`halfvec(1024)` -50% RAM, `hnsw.iterative_scan`), `https://sharp.pixelplumbing.com` (`cache(false)`, `concurrency(1)` Alpine `musl`), `https://pages.nist.gov/800-63-4/` & `https://owasp.org` (TOTP rate-limit & chống replay) | Migration `0003`, `postgresql.conf`, `sharp`, Admin 2FA |
| **OTP Việt Nam 2026** | `https://oa.zalo.me` & `https://zalo.solutions` (khóa OpenAPI gói Basic/Standard từ 01/06/2026; Growth `2,5tr/năm`), `https://esms.vn` & `https://vihatsolutions.com` (SMS Verify `~750đ` + eVoice `~280đ`, `0đ` phí duy trì), `https://speedsms.vn`, `https://stringee.com` (vách đá `15tr/năm`) | Quyết định cổng OTP 1-cửa eSMS → Zalo ZBS |
