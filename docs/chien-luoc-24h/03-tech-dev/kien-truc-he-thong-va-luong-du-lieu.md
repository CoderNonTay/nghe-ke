# KIẾN TRÚC HỆ THỐNG, LUỒNG DỮ LIỆU & KIỂM TOÁN MÃ NGUỒN TOÀN DIỆN — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.1 (29/11/2026) — Tổng hợp bởi **`tech-lead`** sau 2 vòng kiểm toán mã nguồn độc lập và tranh biện đối kháng giữa 3 luồng chuyên sâu (`dev-arch`, `dev-client`, `dev-critic`), đã hiệu đính đóng **100% (9/9 mã)** theo biên bản kiểm toán QC Độc lập Vòng 1 (`audit-03-tech-r1.md`, `#112`).
- **Phạm vi kiểm toán**: Toàn bộ monorepo `c:\dev\nghe-ke` (`apps/api`, `apps/web`, `apps/mobile`, `packages/db`, `packages/shared`, `infra/`, `tools/`) đối chiếu tài liệu chuẩn (`docs/04`, `docs/06`, `docs/06a`, `docs/07`, `docs/09`, `docs/09a`, `docs/10`, `docs/10a`, `docs/11`, `docs/15`, `docs/16`) và dẫn chứng kỹ thuật kiểm chứng sống ngày **29/11/2026**.
- **Tài liệu đồng bộ trong khối `03-tech-dev`**:
  - [toi-uu-ha-tang-chi-phi-thap.md](./toi-uu-ha-tang-chi-phi-thap.md) — Tối ưu hạ tầng VPS VN 4–8 GB, Map Tiles, Audio CDN R2, OTP, bảng TCO khớp 100% `01-pmo`.
  - [bang-cham-cheo-tech.md](./bang-cham-cheo-tech.md) — Ma trận chấm chéo 100 điểm Vòng 1 → Vòng 2, nhật ký phản biện 3 mức và bảng các phương án bị bác.

> [!IMPORTANT]
> **Tóm tắt Điều hành cho Founder & PMO (Hậu `TD-38` — 492/492 test xanh):**
> Mã nguồn Phase 1A đã xây xong khung tính năng và vượt 492/492 test cục bộ (`docs/qa/s6-06-bien-ban-nghiem-thu.md`, xác minh lại bởi `qc-technical` `#35`). Tuy nhiên, kiểm toán sâu toàn chuỗi dữ liệu phát hiện **15 cụm lỗi P0 chặn Go-Live thực tế** (9 cụm Backend/DB/Security/Infra + 6 cụm Mobile Native/Web RAM/Admin Session) — nổi bật là **3 tác vụ nền tuân thủ/cảnh báo/fallback chưa hề được lập lịch**, **chưa có adapter R2 & `sharp` WebP**, **Sentry là no-op**, **AB-BA deadlock `40P01` trên 4 luồng ví/mời bạn**, **lỗ hổng nhảy cóc GPS `4,9 km/giây`**, **rò rỉ toàn văn đã gỡ qua RAM cache 24h**, **thiếu `PATCH`/`DELETE /stories/:id`**, **cả 4 container dùng chung 1 `.env.production`**, **mobile thiếu toàn bộ native SDK cốt lõi (`MapLibre`, `expo-sqlite`, `expo-secure-store`, `expo-location`)**, và **Web container 512 MB có lỗ hổng OOM DoS ở `opengraph-image.tsx` + thiếu `standalone`**.
> Toàn bộ bản vá P0 có thể xử lý gọn trong **1–2 tuần gia cố song song với W1–W2 pháp lý/máy thật** (đã đồng bộ vào Master Plan 11–13 tuần của `01-pmo`), **chỉ cần 1 migration gia cố duy nhất `0003` (tối ưu chỉ mục + tuân thủ Apple 5.1.1(v) + chống spoof 1 dòng, 0 bảng tính năng thương mại mới), giữ 0đ chi phí hạ tầng phát sinh và 0đ tiền thật Phase 1A**.

---

## 1. Kiến Trúc Tổng Thể & Luồng Dữ Liệu End-to-End (Privacy-by-Schema)

### 1.1. Sơ Đồ Kiến Trúc Mục Tiêu (Phase 1A Gia Cố → Sẵn Sàng Cắm Phase 1B & 1.5 Audio)

```mermaid
flowchart TD
    subgraph Clients["Tầng Khách (Mobile & Web)"]
        MOB["Expo SDK 58 / RN 0.88 Mobile\nMapLibre v11 + sovereignty-labels\nexpo-sqlite (WAL) + MMKV + SecureStore\n(1.5: expo-audio + 250MB LRU)"]
        WEB_USR["Trình duyệt Khách (SEO/Share)\n/truyen/[slug] · /tinh/[province]/[ward]\n/phap-ly/* · /xoa-tai-khoan"]
        ADMIN_USR["Trình duyệt Quản trị (Admin 2FA)\n/admin/queue · /admin/reports · /admin/metrics"]
    end

    subgraph EdgeVN["VPS Việt Nam (2vCPU/4GB → 4vCPU/8GB NVMe · IPv4 VN)"]
        CADDY["Caddy 2 (TLS Auto · Port 80/443 duy nhất)\nCSP + HSTS + zstd/gzip\nweb: max_size 512KB · api: 512KB / media 3MB\nChặn public /api/revalidate"]
        WEB["Next.js 15 Standalone (512MB limit · Heap 320m)\nISR + React.cache + OG Semaphore=2 (404 null)\nSingle-flight Admin Refresh Middleware"]
        API["NestJS 11 Modular Monolith (768MB limit · Heap 448m)\n16 Modules · Role DB ngheke_api (ngheke_app)\nCron: PurgeJob · OpsAlertJob · FallbackJob · Trending · MapRefresh\nsharp WebP (cache=false, conc=1) + Zero-dep SigV4 R2"]
        PG[("PostgreSQL 16 → 18 (1800MB limit · shared_buffers 512MB)\nPostGIS 3.5 + pgvector 0.8 (halfvec 1024 + iterative_scan)\n32 bảng 1A + Privacy Split + Append-only Ledger\nAnalytics Partition/BRIN + Outbox")]
    end

    subgraph DomesticVN["Dịch vụ Nội địa VN (Tuân thủ Luật 91/2025 & NĐ 147)"]
        S3VN[("S3 Object Storage VN (Khác NCC VPS)\nBizfly/Viettel Cold ~500đ/GB\nBackup pg_dump mã hóa age")]
        TILES["Vector Tiles VN (TD-04)\nVietmap PAYG / TrackAsia M1\n(Hoàng Sa & Trường Sa)"]
        OTP["eSMS 1-cửa (ViHAT)\n85% SMS Verify + 15% eVoice\n(≥8.929 OTP/năm: Zalo OA Growth + ZBS)"]
    end

    subgraph LocalGPU["Máy Founder Local (RTX 2080S 8GB · SM 7.5 fp16 · Khóa GPU Tuần tự)"]
        MODW["Moderator Pull-Worker\nOllama bge-m3 + Qwen3.5-4B SFT r2 (System-1 Calibrated)\n(Không nhận author_id / raw_geog)"]
        TTSW["Phase 1.5 Batch TTS Worker\nVieNeu-TTS-v3-Turbo 48kHz Apache-2.0\nffmpeg AAC-LC 64kbps -16 LUFS\n(Chạy tuần tự ngoài giờ Moderation)"]
    end

    subgraph CrossBorder["Luồng Xuyên Biên Giới (Khai báo đầy đủ hồ sơ CTIA Cục A05)"]
        R2PUB["Cloudflare R2 Public (cdn.ngheke.vn)\nẢnh WebP đã xóa EXIF · Teaser Audio 1.5\n(>10k MAU: PMTiles lọc chủ quyền)"]
        R2PRIV["Cloudflare R2 Private (ngheke-audio-private)\nPhase 1.5 Full Audio .m4a\nChỉ cấp Presigned GET TTL 15p & PUT TTL 10p"]
        EXT["Google/Apple OAuth · Apple /auth/revoke\nExpo Push · Sentry (sendDefaultPii=false)\nResend · Zoho Mail · OpenRouter ZDR (30p)"]
    end

    MOB -->|"HTTPS /api/v1"| CADDY
    WEB_USR -->|"HTTPS"| CADDY
    ADMIN_USR -->|"HTTPS + HttpOnly Cookie + 2FA"| CADDY
    CADDY --> WEB
    CADDY --> API
    WEB -->|"Docker nội bộ API_INTERNAL_BASE_URL"| API
    API -.->|"Docker nội bộ POST /api/revalidate"| WEB
    API -->|"pg.Pool max=20 (ngheke_app)"| PG
    PG -->|"02:30 VN pg_dump | age | rclone"| S3VN
    API -->|"SigV4 Put/Delete (chỉ ảnh đã re-encode)"| R2PUB
    API -->|"SigV4 Presign GET/PUT (Phase 1.5)"| R2PRIV
    API -->|"OTP & Auth/Push/Fallback"| OTP
    API --> EXT
    MOB -->|"Vector Tiles + cứng sovereignty-labels"| TILES
    MOB -->|"Ảnh công khai & Audio Signed URL"| R2PUB
    MOB -.->|"Phase 1.5 Presigned GET 15p"| R2PRIV
    MODW -->|"HTTPS X-Worker-Secret-Key"| CADDY
    TTSW -.->|"Phase 1.5 Presigned PUT TTL 10p"| R2PRIV
    TTSW -.->|"Phase 1.5 Presigned PUT TTL 10p"| R2PUB
```

### 1.2. Phân Vùng Dữ Liệu Nhạy Cảm & Ràng Buộc Pháp Lý (Privacy-by-Schema)

Hệ thống tách biệt vật lý 5 phân vùng dữ liệu nhằm bảo đảm tuân thủ tuyệt đối **Quy tắc 2, 3, 5, 10 (`AGENTS.md`)**, **Luật 91/2025/QH15 + NĐ 356/2025/NĐ-CP** (hiệu lực 01/01/2026) và **NĐ 147/2024/NĐ-CP**:

| Phân vùng dữ liệu | Bảng / Kho lưu trữ | Quyền truy cập được phép | Vòng đời & Nghĩa vụ pháp lý |
| :--- | :--- | :--- | :--- |
| **1. Dữ liệu công khai & Đọc thử 20%** | `stories` (`display_geog` đã làm mờ, `hook_preview_content`, `media_assets` công khai), `provinces` (34 tỉnh), `map_province_clusters`, `ngheke-public` (R2) | Mọi API công khai + Web SEO + CDN | Giữ khi `PUBLISHED`; khi `HIDDEN_PENDING_REVIEW`/`REMOVED`, API lập tức gọi nội bộ `POST http://web:3000/api/revalidate` xóa cache ISR + OG image. |
| **2. Toàn văn & Audio trả phí (Cấm lộ)** | `story_bodies`, *(Phase 1.5)* `story_audio_private` + R2 bucket riêng tư `ngheke-audio-private` | Duy nhất `StoryBodyReader` / `StoryAudioGate` (chỉ trả sau kiểm `story_unlocks`/`OWN` + `PUBLISHED` + `user_blocks`; Admin chỉ qua `/admin/moderation/jobs/:id` có 2FA) & pipeline kiểm duyệt. Khóa bằng `tools/check-restricted-tables.mjs`. | Không cache trong RAM 24h (`idempotency-cache.ts` chỉ lưu metadata); xóa vật lý `story_bodies` + object R2 khi gỡ bài/xóa tài khoản (nếu chưa có người mở trả phí); dọn bản offline trên máy theo `GET /me/pocket/ids`. |
| **3. Tọa độ gốc & Định danh nhạy cảm** | `story_locations_private`, `users.phone_hash`, `users.phone_encrypted`, `auth_identities.apple_refresh_token_encrypted` | `story_locations_private`: chỉ ghi tại `StoryWriteService`, đọc tọa độ gốc tại `AdminReviewService` (lazy-load 1 bài kèm ghi `admin_audit_logs`), đọc `editor_telemetry` tại `WorkerInternalService` & `FallbackModerationJob`, xóa tại `PurgeJob`. | `editor_telemetry` xóa rỗng sau **180 ngày**; `story_locations_private` truyện `REMOVED` xóa cứng sau **24 tháng**; mã hóa AES-256-GCM tầng ứng dụng (`phone-crypto.ts`). |
| **4. Vị trí người dùng (1 dòng duy nhất)** | `user_last_checkins` (**đúng 1 dòng/user**, ghi đè tại chỗ, thêm cặp `anchor_geog`/`anchor_at` [cửa sổ tối đa 10 phút] + `spoof_cooldown_until` trên chính dòng đó) | Chỉ `LocationTrustService` (mở khóa/quét thực địa) và `PurgeJob`. **Tuyệt đối không đọc từ `FeedService`, `AnalyticsService`, hay hồ sơ công khai.** | **0 lịch sử di chuyển** (`AGENTS.md` #5); mô tả minh bạch `anchor_geog`/`anchor_at` (≤10p, ghi đè 1 dòng) trong DPIA (`docs/09` §4.1–4.2 & `docs/09a` §5); `PurgeJob` xóa dòng quá **30 ngày** & `DELETE /me` xóa cứng toàn bộ dòng ngay lập tức; `GET /me/passport` (34 tỉnh) **100% riêng tư** chỉ chủ tài khoản xem được; rò rỉ dữ liệu vị trí kích hoạt quy trình **báo cáo kép ≤ 72 giờ** (Cục A05 + người dùng theo NĐ 356/2025). |
| **5. Sổ cái tài chính & Kho tuân thủ 24 tháng** | `wallets`, `wallet_ledger_entries` (append-only, duy nhất qua `wallet_apply`), `compliance_account_archives`, `compliance_security_logs` | `wallet_ledger_entries`: `REVOKE UPDATE, DELETE` + trigger `trg_ledger_append_only`. `compliance_*`: role `ngheke_app` chỉ ghi/xóa quá hạn và đọc cột chống lách cooldown 30 ngày; chỉ `ngheke_audit` đọc đầy đủ. | Xóa tài khoản Hai Pha (`DELETE /me`): Pha 1 xóa trắng hồ sơ, gọi outbox **Apple `/auth/revoke`** (Guideline 5.1.1(v)) & xóa ảnh R2; Pha 2 đóng băng tối thiểu **24 tháng** (Điều 27 NĐ 147/2024) và `PurgeJob` tự xóa cứng khi `purge_after < now()`. Sao lưu DB chỉ đặt tại **S3 nội địa VN khác NCC VPS**. |

---

## 2. Kết Quả Kiểm Toán Toàn Diện Codebase (Verified `file:line`)

Mọi phát hiện dưới đây đã được **kiểm chứng trực tiếp trên tệp mã nguồn thật** tại `c:\dev\nghe-ke`, đối chiếu chéo 2 vòng giữa `dev-arch`, `dev-client`, `dev-critic` và loại bỏ toàn bộ nhận định sai (ví dụ: đã rút nhận định `province bbox` sau khi xác minh `map-cache.ts:21-23` bỏ qua `bbox` cho chế độ `province`).

### 2.1. Nhóm P0 — 15 Cụm Lỗi Phải Sửa Trước Khi Mở Beta Máy Thật / Go-Live (`Phải sửa`)

| Mã | Thành phần & `file:line` thực tế | Quy tắc / Cổng | Mô tả lỗ hổng & Tác động thực tế | Giải pháp kỹ thuật đã hội tụ |
| :--- | :--- | :---: | :--- | :--- |
| **`TECH-P0-01`** | `apps/api/src/app.module.ts:196-197,364,395-412`; `purge.job.ts:27-37`; `ops-alert.job.ts:197-220`; `fallback-moderation.job.ts:116-131` | **R5, VETO-04** (Luật 91/2025, NĐ 147) | **3 tác vụ nền cốt lõi không hề được lập lịch chạy**: khác với `TrendingJob` và `MapRefreshScheduler` (có `OnModuleInit` + `setInterval`), cả `PurgeJob`, `OpsAlertJob` và `FallbackModerationJob` có **0 nơi gọi** ngoài unit test. Dữ liệu GPS 30 ngày, `editor_telemetry` 180 ngày và kho 24 tháng không bao giờ tự xóa; cảnh báo SLA/5xx/disk không chạy; kiểm duyệt dự phòng cloud chết khi laptop tắt >30p. | Triển khai `OnModuleInit`/`OnModuleDestroy` (với `setInterval(...).unref()` + lock `inFlight` + skip khi `isTestEnv()`) hoặc `@nestjs/schedule`: `PurgeJob` chạy 03:15 `Asia/Ho_Chi_Minh` hằng đêm (`SET LOCAL statement_timeout='60s'`), `OpsAlertJob` mỗi 15 phút, `FallbackModerationJob` mỗi 5 phút (thêm `j.attempts < MODERATION_MAX_ATTEMPTS` vào `SELECT`). |
| **`TECH-P0-02`** | `remote-unlock.service.ts:71,181,193`; `gps-unlock.service.ts:71,178,188`; `pocket.service.ts:152,289,323`; `phone-verification.service.ts:385,428,466`; `referrals.service.ts:209-216` | **R3, R9** (Toàn vẹn ví / Deadlock `40P01`) | **AB-BA Deadlock có thật trên 4 luồng ví/mời bạn**: (1) 3 service mở khóa giữ khóa `wallets(invitee)` → row lock `stories(storyId)` rồi mới gọi `tryGrantReferralReward` đòi khóa `wallets(inviter)` → xung đột trực diện khi `inviter` bình luận/mở cùng truyện (`comments.service.ts:349,644`) hoặc xóa TK (`account-deletion.service.ts:77,290`); (2) `verifyOtp:385` khóa `users` TRƯỚC `wallets`, ngược chuẩn `wallets → users` của toàn hệ thống. | (1) Tách `ReferralsService.tryGrantReferralReward(inviteeId)` ra **transaction hậu-commit độc lập** (best-effort + retry 1 lần khi `40P01`/`40001`; idempotent qua `referrals.rewarded_at IS NULL` + `wallet_apply`); (2) Đổi `verifyOtp` khóa `wallets` trước `users` → chuẩn hóa 1 thứ tự khóa bất biến toàn hệ thống: **`wallets (user_id ASC) → users (id ASC) → stories`**. Bổ sung test 20 kết nối PG thật gọi trực tiếp các service thật (`CRIT-09`). |
| **`TECH-P0-03`** | `app.module.ts:174-183`; `media-stripper.ts:134-498`; `media-upload.controller.ts:305-308,358-385`; `main.ts:107-113`; `account-deletion.service.ts:296,346` | **R10, VETO-07** | **Upload ảnh chết 100% ở Prod + chưa re-encode thật**: (1) `MEDIA_STORE_TOKEN` trả `DISABLED_MEDIA_OBJECT_STORE` (HTTP 503) ngoài dev/test; (2) `main.ts` tắt JSON parser cho `/api/v1/media/*` khiến nhánh `decodeBase64UploadBody(body)` luôn nhận `undefined` (422); (3) `SafeBinaryMetadataStripper` chỉ lọc chunk binary (lật ngang ảnh chụp dọc do mất EXIF Orientation, không resize `8192×8192`, giữ nguyên scan JPEG/WebP `ALPH`, lỗi biên WebP odd `chunkSize:375`); (4) `/media/cover` thiếu kiểm `phone_verified_at`; (5) `DELETE /me` bỏ rác ảnh khuôn mặt/bìa trên R2. | (1) Viết **`R2MediaObjectStore` zero-dep SigV4** (~100 LOC dùng `node:crypto` + `fetch`, hỗ trợ `PutObject`/`DeleteObject`/`PresignGet`); (2) Thay bằng **`sharp` WebP** với **`sharp.cache(false)` + `sharp.concurrency(1)`** (tránh phân mảnh RAM `musl` Alpine): `sharp(buf, { limitInputPixels: 67_108_864, failOn: 'error' }).rotate().resize(1080, 1080, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80, effort: 4 })`; (3) Đọc raw stream cho nhánh `application/json` (hoặc chuẩn hóa `multipart/form-data`); (4) Bắt buộc `phone_verified_at` cho `/media/cover`; (5) Đưa xóa object R2 vào `account_cleanup_outbox` khi `DELETE /me` hoặc đổi ảnh. |
| **`TECH-P0-04`** | `idempotency-cache.ts:3-4,45-64`; `remote-unlock.service.ts:62-216`; `gps-unlock.service.ts:65-227`; `story-body.reader.ts:87-106`; `reports.service.ts:374-389` | **R2, VETO-02** (Takedown NĐ 147) | **Rò rỉ toàn văn đã gỡ + OOM 300 MB + Admin bypass 2FA + Web không revalidate**: (1) 2 bản `IdempotencyResponseCache` lưu nguyên `story.full_body_content` trong RAM 24 giờ (`10k × 15KB × 2 ≈ 300 MB` trong container 768m!), trả lại toàn văn cũ ngay cả sau khi truyện bị `REMOVED`/`HIDDEN_PENDING_REVIEW` hoặc bị chặn, và không gắn `story_id` vào key; (2) `GET /stories/:id/full` cho `ADMIN` đọc cả truyện `DRAFT`/`REMOVED` chỉ bằng JWT 15p mà không cần 2FA TOTP; (3) `apps/api` có **0 lệnh gọi `POST /api/revalidate`** → truyện tạm ẩn khẩn cấp vẫn nằm trên Web ISR 5 phút. | (1) `IdempotencyResponseCache` chỉ lưu metadata mở khóa (~150 B), gắn `story_id` vào key (tránh trả nhầm truyện), và **luôn gọi `StoryBodyReader.readFor()`** sau khi lấy metadata (giảm 130× RAM, đóng lỗ hổng rò rỉ); (2) Bỏ nhánh bypass `ADMIN` ở `GET /stories/:id/full` (Admin đọc qua `/admin/moderation/jobs/:id` có 2FA); (3) Thêm `WebRevalidateClient` gọi nội bộ `POST http://web:3000/api/revalidate` (đồng bộ 3 path: `/truyen/<slug>`, `/truyen/<slug>/opengraph-image`, `/tinh/<provinceSlug>`) mỗi khi ẩn/gỡ/xuất bản. |
| **`TECH-P0-05`** | `location-trust.service.ts:62-64,146-152,182-214`; `packages/shared/src/velocity-check.ts:52-54` | **R5** (Anti-Spoofing) | **Bypass nhảy cóc GPS `4,9 km/giây` & `spoof_flag_count` vô dụng**: Bước `distKm <= 5` bỏ qua kiểm vận tốc và ghi đè `user_last_checkins.last_geog` ngay → kẻ tấn công nhích `4,9 km/giây` đi xuyên Việt trong 6 phút với `spoof_flag_count = 0`. Nếu chỉ nới về `≤ 0,3 km` vẫn dính micro-hop `290 m/giây` (`1.044 km/h`). Ngoài ra `spoof_flag_count` chỉ ghi, không nơi nào đọc, và `is_mock: true` không tăng cờ. | Giữ đúng **1 dòng `user_last_checkins`** (Rule 5), thêm cặp cột `anchor_geog`, `anchor_at` và `spoof_cooldown_until`: chỉ dời `anchor_geog`/`anchor_at` khi cách neo `> 300 m` hoặc sau `10 phút`; kiểm `(ST_Distance(anchor_geog, new_geog) - 200) / GREATEST(dtSec, 1) <= 42` (~150 km/h, ngoại lệ bay `≥ 2h → 900 km/h`); tăng `spoof_flag_count` cả khi `is_mock === true`; chạm `≥ 5` cờ đặt `spoof_cooldown_until = now() + 24h` (vẫn mở được bằng Đốm Lửa); `DELETE /me` xóa sạch cả dòng và khai báo minh bạch vào DPIA (`docs/09`/`09a`). *(Cập nhật `docs/04` §7 & `business-rules.ts` trước code — `VETO-01`.)* |
| **`TECH-P0-06`** | `infra/docker-compose.production.yml:17,31,53,71`; `infra/scripts/backup.sh:61,118`; `rotate-backups.sh:48-49`; `deploy.sh:68,165`; `infra/caddy/Caddyfile:4-18` | **R2, Bảo mật Hạ tầng** | **Lộ toàn bộ bí mật giữa 4 container + Backup lỗi 100% lúc ra mắt**: (1) Cả 4 container dùng chung `.env.production` → `web`/`caddy` giữ `PHONE_ENCRYPTION_KEY`, `JWT_ACCESS_SECRET`, `ADMIN_TOTP_SECRET`; `api` giữ luôn `MIGRATION_DATABASE_URL` & `POSTGRES_PASSWORD` (phá hủy phân quyền `0002_roles_and_grants.sql`); (2) `backup.sh:61` khóa `MIN_BACKUP_BYTES=1000000` (1 MB) trong khi `pg_dump -Fc` nén 300 truyện lúc đầu chỉ ~80–400 KB → backup lỗi hằng đêm; (3) `rotate-backups.sh` dùng `date -u` (UTC) làm lệch tuần/tháng 1 ngày so với cron 02:30 VN; (4) `deploy.sh:165` im lặng bỏ qua backup trước migration nếu thiếu khóa `age` và `:68` không nạp `POSTGRES_USER` từ env; (5) `Caddyfile` phơi `/api/revalidate` ra Internet, thiếu `CSP` và thiếu `request_body { max_size }` trên `ngheke.vn`. | (1) Tách 4 tệp quyền `600`: `.env.postgres`, `.env.api` (chỉ role `ngheke_api` thuộc `ngheke_app`), `.env.web`, `.env.caddy`, và `.env.migrate` chỉ truyền nhất thời cho `deploy.sh:172`; (2) Hạ `MIN_BACKUP_BYTES=50000` (50 KB), sửa `rotate-backups.sh` sang `TZ=Asia/Ho_Chi_Minh`, khóa `deploy.sh:165` fail-closed ở prod + đọc `POSTGRES_USER` từ `.env.postgres`; (3) Trong `Caddyfile`: giữ nguyên khối redirect `www.`, chặn `/api/revalidate` trả `403` từ Internet, thêm `request_body { max_size 512KB }` cho `ngheke.vn` và header `Content-Security-Policy` đầy đủ (`worker-src 'self' blob:`, origin tile VN `TD-04`, Sentry ingest, `media-src`, `frame-ancestors 'none'`). *(Cập nhật đồng bộ `tools/check-infra-config.mjs:L243,L345,L371,L515`.)* |
| **`TECH-P0-07`** | `admin-totp.controller.ts:40-65`; `admin-totp.guard.ts:307-325`; `admin-{users,reports,metrics}.controller.ts`; `apps/web/src/middleware.ts:11-29`; `zalo-zns-otp.provider.ts:55,71-86` | **Bảo mật Auth/2FA & Chi phí OTP** | **Lỗ hổng 2FA Admin & Hỏng cơ chế OTP**: (1) 0 rate-limit cho TOTP 6 số (cửa sổ ±1 = 3 mã trong 90s); (2) Staging fail-open 2FA nếu `NODE_ENV !== "production"`; (3) `admin-{users,reports,metrics}` cho phép `MODERATOR` (trái `docs/06` §5.6 yêu cầu `ADMIN`) trên cùng 1 `ADMIN_TOTP_SECRET`; (4) `ZaloZnsOtpProvider` đọc token tĩnh (hết hạn sau 25 giờ → rớt 100% sang SMS đắt) và **bỏ qua hoàn toàn công tắc khẩn `OTP_FALLBACK_SMS_ENABLED=false`**. | (1) Thêm rate-limit TOTP `5 lần / 15 phút` theo `userId + IP`; đổi fail-closed sang `!isLocalDevOrTestEnv()`; **tạm khóa vai trò `MODERATOR` suốt Phase 1A Solo Founder** và khóa cứng mọi `/admin/*` đúng `role === 'ADMIN'` + tách `ADMIN_SESSION_SIGNING_KEY` *(chỉ mở lại `MODERATOR` ở Phase 1B kèm bảng `admin_totp_secrets` riêng từng CTV)*; (2) Cài `EsmsOtpProvider` cổng 1-cửa (SMS Verify + eVoice, 0đ phí cố định) cho Phase 1A và gia cố `ZaloZnsOtpProvider` lưu encrypted `refresh_token` trong bảng `integration_tokens` + tôn trọng tuyệt đối `OTP_FALLBACK_SMS_ENABLED` + chuẩn hóa tên biến môi trường khớp `docs/10` §7. |
| **`TECH-P0-08`** | `author-stories.controller.ts:18-59`; `admin-review.service.ts:451-453`; `apps/web/src/lib/admin-moderation.ts:189-191,256` | **R2, R4, R11, VETO-01/07** | **Thiếu 2 endpoint cốt lõi & Lỗ hổng biên vùng mờ 50m**: (1) Thiếu hẳn `PATCH /stories/:id` và `DELETE /stories/:id` (`docs/06` §5.3) → tác giả không thể sửa bài `NEEDS_REVISION` hay tự gỡ truyện; (2) `GET /admin/moderation/jobs/:id` không trả `applied_offset_m`, Web gán cứng `0`, và server không kiểm `adjusted_radius_m >= applied_offset_m + FUZZY_SAFETY_MARGIN_M` → Admin có thể thu bán kính làm lộ điểm gốc. | (1) Triển khai `PATCH /api/v1/stories/:id` (sửa trực tiếp `DRAFT`/`NEEDS_REVISION`, ghi `pending_revision_json` cho `PUBLISHED`, giữ nguyên `display_geog` theo `docs/06:152`) và `DELETE /api/v1/stories/:id` — **bắt buộc rào Q4 bảo vệ người đã mở khóa trả phí (`docs/15:L1727`, `docs/02:L104`)**: kiểm tra `NOT EXISTS (SELECT 1 FROM story_unlocks WHERE story_id = $id AND user_id <> author_id AND unlock_method IN ('DOM_LUA', 'XU_VANG'))` trong transaction; nếu đã có người đọc mở khóa trả phí → từ chối xóa (`409`); nếu chưa → đặt `REMOVED`, xóa `story_bodies`, giữ `story_locations_private` 24 tháng, `markDirty()` + revalidate web; (2) Trả `applied_offset_m` thật và cưỡng chế `adjusted_radius_m >= applied_offset_m + BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M` ở cả API lẫn UI. |
| **`TECH-P0-09`** | `main.ts:94`; `sentry.init.ts:25-43,261-268`; `unified-error.filter.ts:89-96`; `account-deletion.service.ts` | **Quan sát lỗi & Apple Store 5.1.1(v)** | **Sentry no-op + Nuốt lỗi 500 + Thiếu Apple `auth/revoke`**: (1) `main.ts:94` gọi `initSentry()` không truyền `client` → luôn trả `false` (`@sentry/node` chưa cài); `UnifiedErrorFilter:89-96` không log/capture lỗi 500; (2) `DELETE /me` không gọi `POST https://appleid.apple.com/auth/revoke` → **chắc chắn bị Apple App Store từ chối theo Guideline 5.1.1(v)**. | (1) Cài `@sentry/node` + `@sentry/react-native`, truyền client thật với `sendDefaultPii: false`, bổ sung từ khóa scrub `bodycontent`/`editor_telemetry`/`totp`/`otp`/`secret`, và log/capture lỗi 500 có cấu trúc (0 PII) trong `UnifiedErrorFilter`; (2) Lưu mã hóa `apple_refresh_token_encrypted` trong `auth_identities` và tạo bảng nhẹ `account_cleanup_outbox` (xử lý qua timer nền API, retry ≤5 lần) để gọi Apple `/auth/revoke` + xóa object R2 sau commit `DELETE /me`. |
| **`TECH-P0-10`** | `apps/mobile/package.json:15-34`; `app.config.ts:57-70`; `MapScreen.tsx:93,281-482`; `app/(tabs)/index.tsx:82-90` | **R7, R8, VETO-06** | **Mobile thiếu toàn bộ Native SDK & chưa nối MapLibre / Quét quanh đây**: `apps/mobile` mới cài `mmkv`/`nitro`; thiếu `@maplibre/maplibre-react-native` v11, `expo-sqlite`, `expo-secure-store`, `expo-location`, `@sentry/react-native`, Google/Apple Sign-In, `expo-image-picker`, `expo-network`. `MapHomeTab` render hộp CSS giả, chưa nạp 3.321 phường/xã (`wards.json`), và có **0 lời gọi `POST /unlocks/scan-nearby` / `POST /unlocks/pocket-claim`**. | Cài trọn bộ native SDK tương thích Expo SDK 58 / RN 0.88 New Arch (`npx expo install`); gắn `<Map>` MapLibre v11 vào `renderNativeMap` với `<SymbolLayer>` cuối cùng nạp cứng `sovereignty-labels.geojson` (zoom 4–18, Hoàng Sa & Trường Sa); nạp offline `wards.json` (34 tỉnh / 3.321 xã-phường, 0 cấp huyện); bổ sung nút nổi **"Quét quanh đây"** gọi `POST /unlocks/scan-nearby` & `POST /unlocks/pocket-claim`. |
| **`TECH-P0-11`** | `apps/mobile/src/lib/secure-storage.ts:161,179-191`; `useLocationPermission.ts:240-306,565-678`; `SignInSheet.tsx:93-98` (6 route) | **Trải nghiệm lõi & Pin Mobile** | **Mất phiên sau mỗi lần tắt app + Chết GPS + 6 Modal Sign-In trùng**: `secure-storage.ts` & `useLocationPermission.ts` dùng dynamic `require(["expo","..."].join("-"))` mà Metro không đóng gói → `refresh_token` rơi về RAM (mất phiên khi tắt app), GPS luôn báo `denied` và poll `500ms` hao pin; 6 tab cùng mount `<SignInSheet>` nghe chung `signInPromptVisible` gây kẹt Modal iOS và 0/6 truyền handler Google/Apple thật. | Import tĩnh `expo-secure-store` (Keychain/Keystore) & `expo-location` (tách DI cho Vitest); chuyển vòng tinh chỉnh GPS sang `watchPositionAsync` (High, `distanceInterval: 5m`) + mutex 1 phiên; gắn Google/Apple OAuth thật và nhấc **duy nhất 1 `<SignInSheet>`** lên `app/_layout.tsx`. |
| **`TECH-P0-12`** | `apps/mobile/src/offline/app-pocket-repo.ts:9`; `pocket-repo.ts:129-223`; `pocket-sync.ts:156-310`; `app/(tabs)/pocket.tsx:74-158` | **R2, KT-13, VETO-02/04** | **MMKV $O(N^2)$ & Lỗ hổng rò rỉ/ghi đè hậu Đăng xuất / Gỡ bài 24h**: Lưu toàn bộ 50+ truyện full body vào 1 key JSON trong MMKV (`JSON.parse+stringify` 1–2 MB đồng bộ trên mỗi lần cuộn); `syncPocket` không có single-flight mutex, không hủy `AbortController` khi `logout()` (download đang bay của User A ghi ngược xuống đĩa sau khi thoát!), và sync #1 có thể ghi đè truyện vừa bị gỡ theo `GET /me/pocket/ids` ở sync #2. | Chuyển sang **`expo-sqlite` chế độ WAL** (`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;`) theo đúng `KT-13`; thêm single-flight lock + `sessionEpoch` + `AbortController` hủy ngay trong `registerLogoutCleanup()` + kiểm `serverIdSet` trước `UPSERT`; đổi dependency `pocket.tsx` sang `ownerUserId`; nối `expo-network` cho `isDataSaver`. |
| **`TECH-P0-13`** | `ComposeWizard.tsx:273,336-342,419-434` | **NĐ 147, R10, R11** | **Thiếu luồng OTP SĐT, Map Pin Picker & Upload ảnh bìa trên Mobile**: Màn hình soạn truyện chỉ có khung chữ tĩnh (0 lời gọi `POST /me/phone/request-otp`, `POST /me/phone/verify`, `POST /media/avatar`, `POST /media/cover`), ghim cứng mọi bài vào tâm tỉnh (`centerLat/Lng`), và chạy `checkTier1HardRules` đồng bộ trên từng phím gõ bài 2.500 từ gây giật máy Android. | Triển khai `PhoneOtpModal` (`POST /me/phone/request-otp`, `POST /me/phone/verify`), Map Pin Picker ở Bước 1, `expo-image-picker` đẩy qua `POST /media/cover` & `POST /media/avatar` (API `sharp` xóa EXIF), debounce `checkTier1HardRules` `300 ms`. |
| **`TECH-P0-14`** | `apps/web/next.config.ts:3-10`; `apps/web/Dockerfile:49-77`; `apps/api/Dockerfile:77`; `apps/web/src/app/truyen/[slug]/opengraph-image.tsx:12-167`; `api/revalidate/route.ts:62` | **Ổn định RAM 4 GB VPS (Chống OOM-137)** | **OOM DoS Container `web` 512 MB & Vỡ dấu tiếng Việt OG**: (1) `apps/web` thiếu `output: "standalone"`, `cacheMaxMemorySize: 20MB`, `images: { unoptimized: true }`, và cả `api` lẫn `web` thiếu `NODE_OPTIONS=--max-old-space-size`; (2) `opengraph-image.tsx` chạy Satori+Resvg WASM (30–60 MB/req) trả `200 OK` ngay cả khi `story === null` (10 req bot song song → OOM-kill container 512 MB!), thiếu `revalidate`, thiếu font tiếng Việt, và `revalidate/route.ts:62` bỏ sót `/opengraph-image`. | Bật `output: "standalone"` + `cacheMaxMemorySize: 20_971_520` + `images: { unoptimized: true }` + `poweredByHeader: false`; đặt `NODE_OPTIONS="--max-old-space-size=320" UV_THREADPOOL_SIZE=4` (`web`) và `--max-old-space-size=448` (`api`); `opengraph-image.tsx` trả ngay **`404`** khi `story === null`, `export const revalidate = 3600`, **semaphore `MAX_CONCURRENT_OG = 2`** (quá tải `503 Retry-After: 5`), nạp sẵn 1 lần ở module scope font subset `Be Vietnam Pro` + `Lora` (`~45–65 KB`), và revalidate kèm `/opengraph-image`. *(Cập nhật đồng bộ `tools/check-infra-config.mjs`.)* |
| **`TECH-P0-15`** | `apps/web/src/app/api/admin/session/route.ts:16,305`; `apps/web/src/middleware.ts:11-36`; `apps/web/src/app/admin/reports/page.tsx:9,35-50`; `apps/web/src/lib/admin-moderation.ts:309-325` | **Bảo mật & Vận hành Admin 2FA** | **Văng phiên Admin mỗi 15p + Race thu hồi token + Fan-out 50 tọa độ gốc**: (1) Cookie `ngheke_admin_token` đặt `Max-Age=8h` bọc JWT `15 phút` không có cơ chế xoay vòng; nếu đặt `ngheke_admin_refresh` chỉ ở `Path=/api/admin` thì `middleware.ts` (`/admin/*`) không thấy cookie, RSC không phát `Set-Cookie`, và 2 request `401` song song sẽ kích hoạt thu hồi cả họ refresh token; (2) Mở `/admin/queue` bắn 20–50 request `GET /jobs/:id` song song → tải toàn bộ tọa độ gốc lên trình duyệt và xả 50 dòng `accessed_raw_location: true` vào `admin_audit_logs`. | (1) Đặt `ngheke_admin_refresh` trên cả `ADMIN_COOKIE_PATHS = ["/admin", "/api/admin"]` (`HttpOnly; Secure; SameSite=Lax`) cùng `ngheke_admin_token` (`Max-Age=900`) và `ngheke_admin_session` (`Max-Age=28800`); xóa legacy `ADMIN_TOTP_COOKIE`; thực hiện xoay vòng chủ động trong `middleware.ts` + Route Handler với **in-process single-flight `Promise` mutex theo `refreshTokenHash`**; giữ `SameSite=Lax` (không gãy link Telegram → `/admin/reports`) + kiểm bắt buộc **`Origin`/`Host` + `Sec-Fetch-Site: same-origin`** cho mọi `POST`/`DELETE`; (2) **Lazy-load** `GET /admin/moderation/jobs/:id` chỉ khi Admin chọn 1 bài (`selectedId`). |

---

### 2.2. Nhóm P1 — 12 Điểm Nghẽn Hiệu Năng, Bảo Mật Sâu & Chất Lượng Cần Gia Cố (`Nên sửa`)

| Mã | `file:line` thực tế | Nút thắt / Rủi ro | Giải pháp tối ưu đo được |
| :--- | :--- | :--- | :--- |
| **`TECH-P1-01`** | `scan.service.ts:90-94` & `docs/06:208-212` | **PostGIS GiST Index Bypass (chậm ~100×)**: `ST_DWithin(s.display_geog, point, s.unlock_radius_m + $4)` có tham số thứ 3 là cột → PostGIS không mở rộng được bounding box hằng số → **Full Seq Scan** toàn bảng `stories` ở mỗi lần quét GPS. | Thêm điều kiện lọc thô hằng số `AND ST_DWithin(s.display_geog, point, 1030)` (`MAX_UNLOCK_RADIUS_M 1000 + GPS_ACCURACY_BUFFER_M 30`) kích hoạt ngay `idx_stories_display_geog` trước khi tính `ST_Distance` chính xác. |
| **`TECH-P1-02`** | `map.service.ts:102,171,286-296` | **Bypass `MapCache` cho ~95% lưu lượng**: `viewerId !== null` luôn bỏ qua cache cho cả `province` lẫn `cell` (dù không có trường riêng từng user) + `viewerHasBlocks` quét `user_blocks` không có index chiều `blocked_id`. | Cache `userHasBlocks(viewerId)` TTL 60s (xóa khi block/unblock) + thêm index `user_blocks(blocked_id, blocker_id)`; user không có block dùng chung `MapCache` (`province:*`, `cell:*` lượng tử hóa bbox `0,05°`) → nâng tỷ lệ hit `<5% → >90%`. |
| **`TECH-P1-03`** | `0001_phase_1a.sql` (nhiều bảng) + `feed/trending.job.ts:60-83` + `analytics.service.ts:127-202` + `story-write.service.ts:377-409` | **Thiếu 11 chỉ mục cốt lõi & Full Seq Scan định kỳ**: `TrendingJob` và `getAdminMetrics` quét toàn bảng `reading_progress`, `story_unlocks`, `comments`, `story_reactions`, `analytics_events`; `listAuthorStories` không có `LIMIT`/cursor và bắn N+1 LATERAL trên `moderation_jobs`; `stories` GiST chưa partial theo `PUBLISHED`. | Gộp vào **Migration `0003`** (chi tiết SQL ở Mục 3.1): thêm đủ 11 chỉ mục covering/partial + `BRIN(created_at)` + guard `pgvector >= 0.8.0` + chuyển `story_embeddings` sang **`halfvec(1024)`** (-50% RAM) + **`SET LOCAL hnsw.iterative_scan = 'strict_order'; SET LOCAL hnsw.ef_search = 64;`** cho `/similarity` (`worker-internal.service.ts:414,422-433`, ép kiểu `$1::halfvec(1024)`, giữ `relaxed_order` cho `related`) + `LIMIT 100`/cursor cho `listAuthorStories` + cache 5 phút cho `getAdminMetrics`. |
| **`TECH-P1-04`** | `rate-limiter.ts:59-61,100-110`; `ops-alert.job.ts:75-103,339`; `main.ts:133-138` | **CPU/RAM DoS trong bộ đếm RAM**: `InMemoryRateLimiter` khi >10k IP fresh liên tục gọi `sweepExpired` O(N) mỗi request mà không đuổi phần tử cũ; `InMemoryHttpErrorMetricsTracker` dùng `Array.shift()` O(N) + đếm cả Docker `/health` 15s (làm loãng tỷ lệ 5xx) + 1 lỗi gửi Telegram làm rơi các cảnh báo sau. | Thêm trần cứng LRU eviction + throttle `sweepExpired` ≥10s; đổi `InMemoryHttpErrorMetricsTracker` sang **ring buffer 300 ô 1-giây (~5 KB, O(1))**, bỏ qua `/health`, và bọc `alertChannel.send()` trong `try/catch` từng cảnh báo. |
| **`TECH-P1-05`** | `story-read.controller.ts:82`, `map.controller.ts:56`, `feed.controller.ts:82`, `public-profile.controller.ts:214`, `comments.controller.ts:87` | **Cache Poisoning**: 5 endpoint hỗ trợ optional auth đặt `Cache-Control: public, max-age=30|60` khi guest nhưng thiếu `Vary: Authorization`. | Thêm `res.setHeader("Vary", "Authorization")` trên cả 5 endpoint (khóa ranh giới cache giữa khách và user đã đăng nhập). |
| **`TECH-P1-06`** | `moderation-decision.service.ts:209-250`; `worker-internal.service.ts:359-376`; `push.service.ts:137,267-279`; `oauth-verifiers.ts:95-106,265` | **Thiếu hậu xử lý khi thoát Shadow & N+1**: Auto-`APPROVE` không gọi `PioneerService`, `MapRefreshScheduler.markDirty()`, `PushService`, hay revalidate web; `leaseBatch` chạy anti-join backfill trên mỗi lần poll; `PushService` bỏ `ticketId` & chạy N+1 `DELETE`; JWKS thiếu stale-while-revalidate & 0s clock-skew. | Bổ sung side-effects cho auto-`APPROVE`; throttle backfill query mỗi 5 phút; xóa token bằng `= ANY($1::varchar[])` + kiểm Expo receipts; thêm stale-while-revalidate cho JWKS + dung sai `exp` 30s. |
| **`TECH-P1-07`** | `0001_phase_1a.sql:496-501`; `quests.service.ts:244,314-316`; `share-reward.controller.ts:44-73`; `phone-verification.service.ts:160-227`; `auth.service.ts:293`; `tools/check-restricted-tables.mjs:54` | **Hardening Ví / Oracle SĐT / Audit CI**: `wallet_apply` replay thiếu `AND user_id = p_user_id`; `share-reward` thiếu rate-limit (spam `analytics_events`); `phone-verification` trả mã lỗi phân biệt giúp dò SĐT/ngày xóa + tin `device_id` client; `lastIpByFamily` mất sau restart; `check-restricted-tables.mjs` miễn trừ cả thư mục `modules/moderation/` và chưa quét `story_audio_private`/`phone_encrypted`. | Thêm `AND user_id = p_user_id` trong `wallet_apply`; rate-limit `share-reward`; chuẩn hóa thông báo lỗi OTP không lộ oracle + gắn thêm rate-limit theo IP/userId; lưu `last_ip` trên `refresh_tokens`; thu hẹp whitelist `check-restricted-tables.mjs` theo từng tệp cụ thể + thêm `story_audio_private`, `phone_encrypted`, `phone_hash`, `compliance_*`. |
| **`TECH-P1-08`** | `apps/api/test/stories-moderation.test.ts:125` (`QC-BASE-01`); `packages/db/src/pg.ts:28,79-81` | **Test flaky song song & Transaction lồng**: `beforeAll` đặt `30_000 ms` dễ timeout khi chạy song song PGlite (`qc-technical` `#35`); `tx.transaction()` lồng nhau bỏ qua `SAVEPOINT`; `statement_timeout=15s` áp lên cả `PurgeJob`/`TrendingJob`. | Tăng `beforeAll` lên `60_000 ms`; thêm `SAVEPOINT` cho nested tx trong `pg.ts`; đặt `SET LOCAL statement_timeout='60s'` trong background jobs. |
| **`TECH-P1-09`** | `MapScreen.tsx:162,584`; `useMapViewport.ts:447-479`; `circle-polygon.ts:4,148-155`; `place-search.ts:192-195` | **Khựng FPS bản đồ & Rule 4**: Viết cứng `"300"` ở `MapScreen.tsx:584`; `previewAbort` trong `useState`; gọi `setViewport` bên trong `setCamera(prev=>...)` + double-fetch `flyTo`; vẽ 64 cạnh × 300 ghim = 19.500 phép lượng giác mỗi lần kéo; re-index NFD 3.321 phường/xã trên từng phím gõ. | Đưa `MAP_PIN_LIMIT=300` vào `business-rules.ts`; chuyển `previewAbort` sang `useRef`; tách state + dedupe `lastQueryRef`; giảm vòng tròn xuống **28 cạnh** + cache LRU theo `id:lat:lng:r`; pre-index 3.321 phường/xã 1 lần bằng `useMemo`. |
| **`TECH-P1-10`** | `ReaderScreen.tsx:150-165`; `FeedScreen.tsx:263-337`; `feed.tsx:17→truyen/[slug].tsx`; `analytics-queue.ts:69,143-214`; `PocketScreen.tsx:292-385`; `app/story/[id].tsx:163` | **UX/Hiệu năng & Rò rỉ hàng đợi Mobile**: `setScrollProgress` 30Hz re-render cả màn đọc; Feed thiếu `AbortController` & gọi đúp `/preview` + đếm đúp `preview_viewed`; `analytics-queue` bật `SignInSheet` ngoài ý muốn, xóa vĩnh viễn `anonId` sau logout, mất hàng đợi khi kill app và lỗi `splice(0,n)` mất event; `PocketScreen` dùng `ScrollView.map()`, `/story/[id]` chưa fallback SQLite offline. | Dùng `Animated.Value` (0 re-render); thêm `AbortController` ở `FeedScreen` & mở thẳng `/story/[id]`; lưu `analytics-queue` vào MMKV theo `ownerScope` (xóa sạch khi `logout()`), xóa theo ID, sinh lại `anonId` sau logout; đổi `PocketScreen` sang `FlatList` + fallback đọc offline từ `expo-sqlite`. |
| **`TECH-P1-11`** | `apps/web/src/lib/public-api.ts:655,745`; `tinh/[provinceSlug]/[wardSlug]/page.tsx:70-163`; `sitemap.ts:5,16-42`; `layout.tsx:1-20` | **Double-fetch ISR & Soft-404 SEO**: `AbortSignal.timeout(5000)` phá vỡ React/Next.js 15 per-render `fetch` memoization (`generateMetadata` + Page gọi API 2 lần); `[wardSlug]` trả `200 OK` cho URL rác; `sitemap.ts` là `force-dynamic` thiếu toàn bộ `/truyen/[slug]`; thiếu `next/font/google` cho `Be Vietnam Pro`/`Lora`; thiếu banner fallback Zalo/FB WebView trên `/truyen/[slug]` (`#53`). | Bọc `fetchPublicStoryPreview`/`fetchPlaceStories` bằng `React.cache(...)`; xác thực `wardSlug` theo 3.321 phường/xã (sai gọi `notFound()`); thêm `generateStaticParams` 34 tỉnh + `GET /api/v1/places/sitemap-slugs` cho `sitemap.ts` (`revalidate=3600`); nạp `next/font/google` (`subset: ["vietnamese"]`); thêm thanh mở App / hướng dẫn mở trình duyệt ngoài trên Zalo/FB WebView. |
| **`TECH-P1-12`** | `AdminModerationWorkbench.tsx:276-300`; `admin/reports/page.tsx:210-353`; `story-write.service.ts:331`; `moderation-decision.service.ts:154`; `passport.controller.ts:77` | **Thiếu Map Admin, Nút xử lý Báo cáo & Hằng số cứng (R4)**: Cột 2 Admin chưa có bản đồ MapLibre GL JS đối chiếu điểm gốc/vùng mờ; `/admin/reports` chỉ đọc chưa có nút resolve; vài hằng số nghiệp vụ (`3`, `34`, `200`, `50`) còn viết cứng ngoài `business-rules.ts` / `VIETNAM_PROVINCES.length`. | Lazy-load MapLibre GL JS (`ssr: false`, chỉ Admin, CSP mở `worker-src 'self' blob:` + origin tile VN `TD-04`, lọc Sentry URL/DOM, cấm gửi tọa độ gốc đi reverse-geocode bên thứ 3); nối proxy + nút xử lý báo cáo SLA 24h; gom 100% hằng số về `@nghe-ke/shared`. |

---

## 3. Thiết Kế Cải Tiến Cơ Sở Dữ Liệu & Hiệu Năng Truy Vấn

### 3.1. Migration Đề Xuất `0003_perf_indexes_security_and_outbox.sql` *(Cập nhật `docs/06` & `docs/06a` trước khi chạy — `VETO-01`)*

Migration này được tách làm 2 tầng để **giữ Ngày G gọn nhẹ, 0 rủi ro** mà vẫn đóng sạch mọi nút thắt P0/P1 và đồng bộ 100% với khối `04-data-da-ds` (`#52`/`#62`) và `02-product-ba-bo` (`#53`):

```sql
-- =====================================================================
-- 0003 (Tầng 1 — Gia cố P0/P1 trước Beta): Indexes + halfvec + Security + Outbox + wallet_apply
-- Bắt buộc chạy GRANT tương ứng cho role `ngheke_app` (khớp 0002_roles_and_grants.sql)!
-- =====================================================================

-- 0. Guard bắt buộc pgvector >= 0.8.0 (yêu cầu cho hnsw.iterative_scan; đồng thời ghim trong infra/postgres/Dockerfile)
DO $$
DECLARE
    v_ver   text;
    v_parts int[];
BEGIN
    SELECT extversion INTO v_ver FROM pg_extension WHERE extname = 'vector';
    IF v_ver IS NULL THEN
        RAISE EXCEPTION 'Migration 0003 requires pgvector extension (>= 0.8.0)';
    END IF;
    v_parts := string_to_array(regexp_replace(v_ver, '[^0-9.].*$', ''), '.')::int[];
    IF (COALESCE(v_parts[1], 0), COALESCE(v_parts[2], 0), COALESCE(v_parts[3], 0)) < (0, 8, 0) THEN
        RAISE EXCEPTION 'Migration 0003 requires pgvector >= 0.8.0 (found %)', v_ver;
    END IF;
END $$;

-- 1. Chiều ngược user_blocks (khắc phục Seq Scan trên MapService, FeedService, StoryRead, Scan)
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON user_blocks (blocked_id, blocker_id);

-- 2. Partial GiST & Cursor Indexes cho stories (khớp FeedService, MapService, listPlaceStories & tie-break 04-data)
CREATE INDEX IF NOT EXISTS idx_stories_published_geog
    ON stories USING GIST (display_geog)
    WHERE status = 'PUBLISHED';
CREATE INDEX IF NOT EXISTS idx_stories_province_trending
    ON stories (province_code, trending_score DESC, published_at DESC, id DESC)
    WHERE status = 'PUBLISHED' AND published_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stories_trending_id
    ON stories (trending_score DESC, published_at DESC, id DESC)
    WHERE status = 'PUBLISHED' AND published_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stories_province_published_id
    ON stories (province_code, published_at DESC, id DESC)
    WHERE status = 'PUBLISHED' AND published_at IS NOT NULL;

-- 3. Covering Indexes cho TrendingJob (hàng giờ) & getAdminMetrics (xóa Full Seq Scan)
CREATE INDEX IF NOT EXISTS idx_reading_progress_completed
    ON reading_progress (completed_at, story_id, user_id)
    WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reading_progress_updated ON reading_progress (updated_at);
CREATE INDEX IF NOT EXISTS idx_story_unlocks_time_story ON story_unlocks (unlocked_at, story_id, user_id);
CREATE INDEX IF NOT EXISTS idx_comments_visible_time
    ON comments (created_at, story_id, user_id)
    WHERE status = 'VISIBLE';
CREATE INDEX IF NOT EXISTS idx_story_reactions_time ON story_reactions (created_at, story_id, user_id);

-- 4. Moderation & Purge Indexes
CREATE INDEX IF NOT EXISTS idx_moderation_jobs_story_latest ON moderation_jobs (story_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moderation_jobs_pending_ai
    ON moderation_jobs (created_at, lease_until)
    WHERE job_status IN ('QUEUED', 'LEASED') AND ai_scores_json IS NULL;
CREATE INDEX IF NOT EXISTS idx_user_last_checkins_checked ON user_last_checkins (last_checked_at);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires ON refresh_tokens (expires_at);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_revoked ON refresh_tokens (revoked_at) WHERE revoked_at IS NOT NULL;

-- 5. Anti-Spoofing 1 dòng duy nhất (Rule 5 — đóng CRIT-05 & chặn micro-hop 290 m/s)
ALTER TABLE user_last_checkins
    ADD COLUMN IF NOT EXISTS anchor_geog geography(Point, 4326),
    ADD COLUMN IF NOT EXISTS anchor_at timestamptz,
    ADD COLUMN IF NOT EXISTS spoof_cooldown_until timestamptz;

-- 6. pgvector 0.8+: chuyển vector(1024) → halfvec(1024) giảm 50% RAM/Disk HNSW
-- (Ở query /similarity của WorkerInternalService đặt: SET LOCAL hnsw.iterative_scan = 'strict_order'; SET LOCAL hnsw.ef_search = 64; và ép $1::halfvec(1024))
DROP INDEX IF EXISTS idx_story_embeddings_hnsw;
ALTER TABLE story_embeddings
    ALTER COLUMN embedding TYPE halfvec(1024) USING embedding::halfvec(1024);
CREATE INDEX idx_story_embeddings_hnsw
    ON story_embeddings USING hnsw (embedding halfvec_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- 7. Apple auth/revoke (Guideline 5.1.1(v)) + R2 Object Cleanup Outbox + Zalo OA Token Persistence
ALTER TABLE auth_identities
    ADD COLUMN IF NOT EXISTS apple_refresh_token_encrypted bytea;
ALTER TABLE refresh_tokens
    ADD COLUMN IF NOT EXISTS last_ip inet;

CREATE TABLE IF NOT EXISTS account_cleanup_outbox (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    task_type    varchar(32) NOT NULL CHECK (task_type IN ('APPLE_REVOKE', 'R2_DELETE_OBJECT')),
    payload_enc  bytea NOT NULL,              -- mã hóa tầng ứng dụng (không lưu token thô)
    attempts     smallint NOT NULL DEFAULT 0,
    next_run_at  timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    last_error   varchar(300),
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cleanup_outbox_due
    ON account_cleanup_outbox (next_run_at) WHERE completed_at IS NULL;

CREATE TABLE IF NOT EXISTS integration_tokens (
    provider           varchar(32) PRIMARY KEY,  -- 'ZALO_OA_ZBS'
    access_token_enc   bytea NOT NULL,
    refresh_token_enc  bytea NOT NULL,
    expires_at         timestamptz NOT NULL,
    updated_at         timestamptz NOT NULL DEFAULT now()
);

-- 8. Analytics BRIN (đồng bộ 04-data-da-ds: 0đ phát sinh, xóa Seq Scan 7/30 ngày; Partition 6–12 tháng + Rollup bật trước >5k MAU)
CREATE INDEX IF NOT EXISTS idx_analytics_events_created_brin
    ON analytics_events USING brin (created_at) WITH (pages_per_range = 32);

-- 9. BẮT BUỘC cấp quyền cho role ứng dụng `ngheke_app` (đóng CRIT-ARCH-05)
GRANT SELECT, INSERT, UPDATE, DELETE ON account_cleanup_outbox, integration_tokens TO ngheke_app;

-- 10. Vá kiểm tra user_id khi replay idempotency_key trong wallet_apply (đóng TECH-P1-07 / QC-TECH-04)
CREATE OR REPLACE FUNCTION wallet_apply(
    p_user_id         uuid,
    p_currency        varchar,
    p_delta           integer,
    p_tx_type         varchar,
    p_reference_type  varchar,
    p_reference_id    varchar,
    p_idempotency_key varchar
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
    c_dom_lua_cap CONSTANT integer := 300;
    v_current     integer;
    v_new         integer;
    v_replay_user uuid;
    v_replayed    integer;
BEGIN
    IF p_delta = 0 THEN
        RAISE EXCEPTION 'WALLET_ZERO_DELTA';
    END IF;

    SELECT CASE p_currency
               WHEN 'DOM_LUA'         THEN dom_lua_balance
               WHEN 'XU_VANG'         THEN xu_vang_balance
               WHEN 'NGOC_KE'         THEN ngoc_ke_balance
               WHEN 'NGOC_KE_PENDING' THEN ngoc_ke_pending
           END
      INTO v_current
      FROM wallets
     WHERE user_id = p_user_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'WALLET_NOT_FOUND';
    END IF;
    IF v_current IS NULL THEN
        RAISE EXCEPTION 'WALLET_UNKNOWN_CURRENCY';
    END IF;

    SELECT user_id, balance_after INTO v_replay_user, v_replayed
      FROM wallet_ledger_entries
     WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
        IF v_replay_user <> p_user_id THEN
            RAISE EXCEPTION 'WALLET_IDEMPOTENCY_KEY_CONFLICT';
        END IF;
        RETURN v_replayed;
    END IF;

    v_new := v_current + p_delta;
    IF v_new < 0 THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
    END IF;
    IF p_currency = 'DOM_LUA' AND p_delta > 0 AND v_new > c_dom_lua_cap THEN
        v_new := GREATEST(v_current, c_dom_lua_cap);
    END IF;

    UPDATE wallets
       SET dom_lua_balance = CASE WHEN p_currency = 'DOM_LUA'         THEN v_new ELSE dom_lua_balance END,
           xu_vang_balance = CASE WHEN p_currency = 'XU_VANG'         THEN v_new ELSE xu_vang_balance END,
           ngoc_ke_balance = CASE WHEN p_currency = 'NGOC_KE'         THEN v_new ELSE ngoc_ke_balance END,
           ngoc_ke_pending = CASE WHEN p_currency = 'NGOC_KE_PENDING' THEN v_new ELSE ngoc_ke_pending END,
           updated_at      = now()
     WHERE user_id = p_user_id;

    INSERT INTO wallet_ledger_entries
        (user_id, currency_type, delta_amount, balance_after, tx_type,
         reference_type, reference_id, idempotency_key)
    VALUES
        (p_user_id, p_currency, v_new - v_current, v_new, p_tx_type,
         p_reference_type, p_reference_id, p_idempotency_key);

    RETURN v_new;
END;
$$;
```

> [!NOTE]
> **Đồng bộ `04-data-da-ds` (`#91`/`#102`)**: Khi `analytics_events` vượt ~500k dòng (~3k–5k MAU), nâng cấp bảng sang `PARTITION BY RANGE (created_at)` theo tháng + bảng `analytics_client_event_dedup` (7 ngày) + `geo_cell_demand_daily(stat_date, province_code, h3_res7)` (0 `user_id`, 0 `h3_res9`, k≥5) và **bổ sung tác vụ dọn raw `analytics_events` theo TTL `180 ngày`** vào `PurgeJob` (6 phân vùng tháng, giữ vĩnh viễn bảng rollup ngày; có thể rút xuống 90 ngày khi >20k MAU nếu cần tối ưu đĩa — lưu ý `purge.job.ts` hiện chưa có truy vấn tới `analytics_events`). Đồng thời đặt kiểm tra `stale_editor_telemetry_gt_181d` ngay trong **`PurgeJob`** (trả số đếm nguyên thuần cho `OpsAlertJob` cảnh báo) để tuyệt đối không cho `ops-alert.job.ts` truy cập `story_locations_private` (`VETO-02`).

### 3.2. Tối Ưu Truy Vấn Trọng Yếu (`scan-nearby`, `MapService`, `pgvector`)

1. **`POST /unlocks/scan-nearby` (`scan.service.ts:90-94`)**:
   ```sql
   -- GiST pre-filter bằng hằng số 1030m (MAX_UNLOCK_RADIUS_M=1000 + GPS_ACCURACY_BUFFER_M=30)
   -- Giảm thời gian truy vấn ở 10.000 truyện từ ~120–250ms (Seq Scan) xuống ~1,5–4ms (Index Scan).
   WHERE s.status = 'PUBLISHED'
     AND ST_DWithin(s.display_geog, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, 1030)
     AND ST_DWithin(s.display_geog, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, s.unlock_radius_m + $4::int)
   ```
2. **`POST /internal/moderation-worker/similarity` (`worker-internal.service.ts:414,422-433`)**:
   - Đặt **`SET LOCAL hnsw.iterative_scan = 'strict_order';`** và **`SET LOCAL hnsw.ef_search = 64;`** trong transaction và ép kiểu tường minh **`$1::halfvec(1024)`** (khớp 100% `04-data-da-ds` — đảm bảo không bỏ lọt bài trùng biên `≥ 0,92` khi `LIMIT 3` sau lọc `WHERE s.author_id <> $2 AND s.status IN ('PUBLISHED','PENDING_MODERATION')`; chỉ dùng `'relaxed_order'` cho `GET /api/v1/stories/:id/related` ở Phase 1A.1).
3. **Ngân sách RAM HNSW `halfvec(1024)` trên VPS 4 GB** *(kiểm chứng pgvector 0.8+, `tigerdata.com` / `github.com/pgvector/pgvector`, 29/11/2026 — khớp 100% cách bóc tách `04-data-da-ds`)*:
   - `1.000` truyện: chỉ mục HNSW `~2,6–3,5 MB` (tổng bảng + HNSW `~4,6 MB`).
   - `10.000` truyện: chỉ mục HNSW **`~26–35 MB`** (tổng bảng + HNSW **`~46 MB`** — nằm gọn `<9%` của `shared_buffers = 512 MB`, giảm 50% so với `float32`).
   - `100.000` truyện: chỉ mục HNSW **`~255–350 MB`** (tổng bảng + HNSW **`~456 MB`** — vừa khít VPS 8 GB `shared_buffers = 2 GB`).

---

## 4. Kiến Trúc Cắm Sẵn Audio Podcast & Radio Đêm Khuya (Phase 1.5)

Thiết kế này **không tạo nợ kỹ thuật và không phát sinh 1đ chi phí ở Phase 1A**, sẵn sàng kích hoạt ngay sau Cổng D (`docs/04` §0), đồng bộ 100% giữa `02-product-ba-bo` (`#53`), `03-tech-dev` (`#58/#64/#70`) và `06-ai-engineering` (`#56/#71`).

### 4.1. Luồng Dữ Liệu Audio Không Rò Rỉ Paywall (`VETO-02` & `VETO-07`)

```mermaid
sequenceDiagram
    participant W as Local RTX 2080S TTS Worker (fp16)
    participant API as NestJS API (VPS VN)
    participant DB as PostgreSQL (story_audio_private)
    participant R2P as R2 Public (cdn.ngheke.vn)
    participant R2S as R2 Private (ngheke-audio-private)
    participant App as Expo Mobile (expo-audio + SQLite)

    Note over W: Chạy tuần tự ngoài giờ Moderation (khóa GPU @ai-lead)
    W->>API: POST /api/v1/internal/tts-worker/lease-batch (X-Worker-Secret-Key)
    API->>DB: UPDATE tts_jobs ... FOR UPDATE SKIP LOCKED
    API-->>W: job + story text (0 PII/raw_geog) + 2 Presigned PUT URLs (TTL 10p, Content-Length cap)
    Note over W: VieNeu-TTS-v3-Turbo (Apache-2.0, 48kHz, 145–165 wpm)<br/>FFmpeg master: -16 LUFS, -1.0 dBTP → AAC-LC Mono 64kbps 48kHz .m4a (+faststart)
    W->>R2P: PUT preview 20% (30–45s .m4a) qua Presigned PUT (0 lưu khóa R2 trên laptop!)
    W->>R2S: PUT full 100% (.m4a) qua Presigned PUT
    W->>API: POST /api/v1/internal/tts-worker/complete (hash, duration, size)
    API->>DB: Ghi full_audio_key vào story_audio_private + cập nhật cờ công khai stories.media_assets

    Note over App: Khách xem preview → chỉ thấy preview_audio_url (30–45s) trên R2 Public
    App->>API: GET /api/v1/stories/:id/audio-url (JWT, rate-limit 30/phút)
    API->>DB: StoryAudioGate: kiểm story_unlocks / OWN + PUBLISHED + user_blocks (0 bypass Admin!)
    API-->>App: R2 SigV4 Presigned GET URL (TTL 15 phút) + content_hash
    App->>R2S: HTTP Range 206 stream / tải về audio/<storyId>.m4a (relative path, iOS excludeFromBackup)
```

### 4.2. Quyết Định Kỹ Thuật Đã Chốt Cho Phase 1.5

1. **Chuẩn mã hóa duy nhất (đồng bộ 3 khối Tech ↔ Product ↔ AI)**:
   - **1 tệp `AAC-LC Mono 64 kbps, 48 kHz .m4a` (`-movflags +faststart`, `-16,0 ± 0,5 LUFS`, `≤ -1,0 dBTP`)** *(chạy A/B thực nghe 64 vs 96 kbps trên bộ mẫu `RADIO_PODCAST_24H` ở `@ai-lead` `#56/#71`)*.
   - **Vì sao bác Opus-in-M4A và HLS phân mảnh?**: iOS `AVPlayer` kén/lỗi Opus trong container `.mp4`/`.m4a` (đòi `.caf`, gây phải mã hóa đôi), trong khi HLS tạo 60–100× số yêu cầu Class B R2 mà **không tiết kiệm 1đ băng thông** (R2 egress = `$0`) và làm phức tạp tải offline 1 tệp cho *Túi Ký Ức*.
   - **Kích thước thực tế**: 1 truyện 5–6 phút (155 wpm) ≈ **2,4–2,8 MB** → 1.000 truyện ≈ `2,5 GB` (nằm gọn trong **R2 Free 10 GB**); 5.000 truyện ≈ `12,5 GB` (`~$0,04/tháng` lưu trữ, `$0` egress).
2. **Privacy-by-Schema cho Audio (`VETO-02`)**:
   - Cột công khai `stories.media_assets` (đã có sẵn ở `0001_phase_1a.sql:184`, **0 migration ở Phase 1A**): chỉ chứa metadata công khai `{ "has_audio": true, "has_ai_tts": true, "has_author_podcast": false, "preview_audio_url": "https://cdn.ngheke.vn/audio/preview/<id>_<hash>.m4a", "preview_duration_sec": 45, "full_duration_sec": 342, "voice_id": "nam_r2_radio_v1", "codec": "aac_lc_64k", "sample_rate_hz": 48000, "mood_tag": "late_night_mystery", "series": null }`.
   - Bảng bị hạn chế truy cập mới (chỉ tạo ở Phase 1.5): **`story_audio_private (story_id PK, full_audio_key, content_hash, duration_sec, size_bytes, voice_id, source_type, status, updated_at)`** + `tts_jobs` — bắt buộc thêm vào `tools/check-restricted-tables.mjs` và cấp `GRANT` cho `ngheke_app`.
   - **`StoryAudioGate`**: chỉ cấp R2 SigV4 Presigned GET URL (`TTL = 15 phút`, rate-limit `30 req/phút/user`) khi đã có dòng `story_unlocks` hoặc là tác giả `OWN`, truyện `PUBLISHED` và không bị `user_blocks` (tuyệt đối không có nhánh bypass `ADMIN` thiếu 2FA).
   - **Laptop Founder không giữ khóa R2**: `/internal/tts-worker/lease-batch` chỉ cấp 2 Presigned PUT URL có hạn 10 phút gắn cứng `job_id` & `Content-Length`.
3. **Author Voice Studio (`POST /api/v1/media/audio`, Phase 1.5)**:
   - Chỉ mở sau khi nâng **VPS 8 GB** (hoặc đẩy transcode về `tts-worker` — **tuyệt đối không chạy `ffmpeg` transcode trực tiếp trong VPS 4 GB** đã sát 90% RAM!) và có Whisper STT kiểm duyệt tuần tự.
   - Bắt buộc đi qua API (`Caddyfile` route riêng `/api/v1/media/audio` `max_size 10MB`), xác thực SĐT, xóa sạch thẻ ID3/EXIF/GPS, chuẩn hóa `-16 LUFS`, `semaphore = 1`, `-threads 1`, `nice -n 10`, timeout `60s`.
4. **Mobile Player & Offline Cache (`expo-audio` + `expo-sqlite` WAL)**:
   - **Chọn `expo-audio` (0đ OSS)** thay vì `react-native-track-player` (v5 thu phí giấy phép thương mại; v4 lỗi RN 0.88 New Architecture — *expo.dev*, *github.com/doublesymmetry*, 29/11/2026). Hỗ trợ background playback (`enableBackgroundPlayback: true`), lock-screen controls (iOS NowPlaying / Android MediaSession), Sleep Timer `15/30/45p`, playback rate `0,85x–1,5x`.
   - **Lưu đường dẫn tương đối (`rel_path = "audio/<storyId>.m4a"`)** trong bảng `audio_cache` của `expo-sqlite` (tránh gãy đường dẫn khi iOS đổi Container UUID sau cập nhật Store), đặt cờ **`excludeFromBackup` (`NSURLIsExcludedFromBackupKey`)** tuân thủ Apple iOS Data Storage Guidelines, giới hạn **250 MB LRU** (chỉ dọn `is_pinned = 0`, không bao giờ xóa văn bản `pocket_stories`), và **xóa vật lý tức thì** khi `GET /me/pocket/ids` loại bài bị gỡ hoặc khi `authStore.logout()`.

---

## 5. Kiến Trúc Client Hiệu Năng Cao (Expo SDK 58 & Next.js 15)

### 5.1. Mobile Bản Đồ 10.000 Ghim 60 FPS & Cưỡng Chế Chủ Quyền (`VETO-06`)

- **MapLibre React Native v11 (`@maplibre/maplibre-react-native`)**: viết thuần cho New Architecture (Fabric) khớp 100% Expo SDK 58 / RN 0.88 (*maplibre.org*, 2026).
- **Kiến trúc 3 tầng + Supercluster C++**:
  - `zoom < 9`: `GET /map/clusters` trả `mode=province` từ `map_province_clusters` (tâm đất liền 34 tỉnh, cache >90% hit).
  - `zoom 9–13`: trả `mode=cell` gom cụm theo `h3_res7` (cache theo bbox lượng tử hóa `0,05°`).
  - `zoom ≥ 14`: trả `mode=pins` (tối đa `BUSINESS_RULES.MAP_PIN_LIMIT = 300`), vẽ bằng **`<GeoJSONSource cluster clusterRadius={55} clusterMaxZoom={15}>` + `<CircleLayer>` + `<SymbolLayer>`** (C++ Supercluster, 0 dùng `<PointAnnotation>`). Tách 2 `sourceId` tĩnh để tránh lỗi Fabric `bad_variant_access` khi bật/tắt `cluster` động.
- **Tối ưu CPU/RAM bản đồ**:
  - Giảm đa giác vòng mở khóa từ 64 → **28 cạnh** (`circle-polygon.ts`) + cache LRU theo khóa `id:lat:lng:r` (giảm 2,3× số đỉnh và 95% phép lượng giác khi kéo).
  - Pre-index 3.321 phường/xã (`wards.json`, 0 cấp huyện, có bộ alias địa danh cũ → mới 34 tỉnh) đúng 1 lần bằng `useMemo`.
  - **Cưỡng chế lớp Chủ quyền (`VETO-06`)**: Bất kể style nhà cung cấp nào, `<Map>` native luôn nạp cứng `sovereignty-labels.geojson` làm `<SymbolLayer>` cuối cùng (`minzoom: 4`, `maxzoom: 18`, `textAllowOverlap: true`, `textIgnorePlacement: true`) hiển thị rõ **"Quần đảo Hoàng Sa (Việt Nam)"** (`48` Đà Nẵng) và **"Quần đảo Trường Sa (Việt Nam)"** (`56` Khánh Hòa) kèm bộ kiểm chứng 7 ảnh chụp zoom `4, 6, 8, 10, 12, 14, 16` trên máy thật (`TD-04`, `S6-06`).

### 5.2. Cứng Hóa Next.js 15 Standalone Trên Container 512 MB RAM (VPS VN)

- **Giữ Next.js trên VPS Việt Nam — Bác OpenNext / Cloudflare Workers**:
  1. `/api/admin/moderation/*` chuyển tiếp cookie quản trị & toàn văn/tọa độ truyện chưa duyệt qua mạng nội bộ Docker (`API_INTERNAL_BASE_URL`). Đẩy lên Cloudflare Workers đưa dữ liệu nhạy cảm ra Edge nước ngoài (rủi ro CTIA Luật 91/2025 & `VETO-02/04`).
  2. `@cloudflare/next-on-pages` đã ngừng hỗ trợ; `@opennextjs/cloudflare` cần thêm R2+D1+Durable Objects cho `revalidatePath`, đụng trần gói 15 MiB và giới hạn CPU WASM cho `ImageResponse`, trong khi VPS VN đã có sẵn 512 MB RAM (**tiết kiệm 0đ**).
- **Ngân sách RAM xấu nhất của container `web` (512 MB cgroup limit)**:
  - `NODE_OPTIONS="--max-old-space-size=320" UV_THREADPOOL_SIZE=4` + `output: "standalone"` + `cacheMaxMemorySize: 20_971_520` (20 MB) + `images: { unoptimized: true }`.
  - `opengraph-image.tsx`: trả ngay **`404`** khi `story === null` + `export const revalidate = 3600` + **semaphore `MAX_CONCURRENT_OG = 2`** (quá tải `503 Retry-After: 5`) + đọc 1 lần 2 file font subset `Be Vietnam Pro`/`Lora` (`~6 MB`).
  - **Tổng đỉnh RAM xấu nhất**: `320 MB (V8 heap) + 100 MB (2× Resvg WASM + buffers) + 20 MB (ISR) + 6 MB (fonts) = ~446 MB < 512 MB` (dư an toàn ~66 MB; ngưỡng dự phòng hạ `288m` & `MAX_CONCURRENT_OG=1` nếu `docker stats > 420 MB`).

---

## 6. Bảng Đối Khớp Yêu Cầu Liên Khối & Danh Mục Tài Liệu Cập Nhật Trước Code (`VETO-01`)

### 6.1. Đồng Bộ Hợp Đồng API & Schema Với Các Khối (`02-product`, `04-data`, `05-mkt`, `06-ai`)

| Giai đoạn | Endpoint / Thành phần mới (Phải ghi vào `docs/06` §5 trước code) | Khối yêu cầu | Nguyên tắc tuân thủ |
| :--- | :--- | :---: | :--- |
| **Phase 1A (P0/P1 trước G)** | `PATCH /api/v1/stories/:id`, `DELETE /api/v1/stories/:id` *(có rào Q4 `docs/15:L1727`)* · `GET /api/v1/places/search` *(JSON tĩnh 34 tỉnh/3.321 xã-phường + legacy alias, 0đ)* · `GET /api/v1/places/sitemap-slugs` *(SEO `sitemap.ts`)* · `applied_offset_m` trong `GET /admin/moderation/jobs/:id` · `account_cleanup_outbox` *(Apple `/auth/revoke` + xóa R2)* · `integration_tokens` · đồng bộ P0 dữ liệu `04-data`: `DELETE /me` xóa `analytics_events.anon_id = NULL`, kiểm `stale_editor_telemetry_gt_181d` đặt trong **`PurgeJob`** *(trả số đếm cho `OpsAlertJob`, giữ xanh `VETO-02`)*, `shadow_projected_decision` | `02-product` (`#93/#95`), `03-tech`, `04-data` (`#91`), `05-mkt` (`#82`) | **0đ tiền thật** (`VETO-05`), chỉ chạy 1 migration gia cố `0003`, 0 chạm 7 tệp Founder (`VETO-08`). |
| **Phase 1A.1 (G + 3→6 tuần)** | `POST /api/v1/quests/streak-freeze/purchase` (`15` Đốm Lửa qua `wallet_apply`, cooldown 7 ngày, lazy eval `Asia/Ho_Chi_Minh`) · `GET /api/v1/stories/:id/related` (`relaxed_order`) · `media_assets.series` · `analytics_client_event_dedup` (7 ngày) · `provinces.boundary_geom` (34 tỉnh + Hoàng Sa `48` / Trường Sa `56`) · `geo_cell_demand_daily(stat_date, province_code, h3_res7)` + Partition tháng `analytics_events` (TTL 180 ngày) | `02-product` (`#93`), `04-data` (`#91/#102`) | Cập nhật `docs/04` §7, `docs/06`/`06a` & `business-rules.ts` trước code (`VETO-01`, `VETO-03`). |
| **Phase 1B (Hậu Giấy phép MXH + Cổng C)** | `POST /api/v1/unlocks/series` (pro-rata 1 tác giả) · **thí điểm 10 *Trạm Nghe Kể Phố Cổ* 100% Văn bản** (`partner_stations`, `stories.is_sponsored` kèm nhãn *"Được tài trợ..."* Luật `75/2025/QH15` + ngoại lệ `Q5`, `POST /api/v1/unlocks/partner-qr`, `GET /api/v1/partners/stations/:id/stats` 0 PII) · tùy chọn tự nguyện từ bỏ `ngoc_ke_balance/pending` về `0` qua `wallet_apply` trong `DELETE /me` (Apple 5.1.1(v)) · kế thừa `clawback_remaining_ngoc` 24 tháng trong `compliance_account_archives` · mở lại `MODERATOR` với `admin_totp_secrets` riêng từng CTV | `02-product` v2.1 QC-PASS (`#93/#95`) | Chỉ chạy Schema Phần B sau khi có **Giấy phép MXH** (`VETO-05`); cập nhật `docs/02`, `docs/04`, `docs/06`, `docs/06a`, `docs/09`, `docs/11` trước code (`VETO-01`). |
| **Phase 1.5 & 2 (Audio & Nhân rộng B2B2C)** | **Phase 1.5 Audio**: `GET /api/v1/stories/:id/audio-url` (R2 Presigned GET TTL 15p) · `POST /api/v1/media/audio` (chỉ mở ở VPS 8 GB / `tts-worker` + Whisper STT → kiểm duyệt tuần tự) · `POST /api/v1/internal/tts-worker/{lease-batch,complete}` (Presigned PUT TTL 10p) · `story_audio_private` + `tts_jobs` · mở rộng `royalty_accruals.source_type` thêm `'TOUR_PASS'` (`docs/06a:L721`). **Phase 2**: nhân rộng 30–45 *Trạm Nghe Kể* (bổ sung Audio AI TTS `-16 LUFS` & gói Di Sản VN/EN) + Fog of War H3 cục bộ | `02-product` v2.1 (`#93/#95`), `03-tech`, `06-ai` (`#88`) | `story_audio_private` khóa trong `check-restricted-tables.mjs` (`VETO-02`); GPU chạy tuần tự 100% (`VETO-08/09`). |

### 6.2. Danh Mục Tài Liệu Gốc Bắt Buộc Cập Nhật Trước Khi Sửa Code (`AGENTS.md` #1, #11, #12 — `VETO-01`)

1. **`docs/02-chien-luoc-va-mo-hinh-kinh-doanh.md` (Phần 2 & Q4) & `docs/04-prd-dac-ta-san-pham.md` (§0, §1.3, §3, §6.5, §7) & `packages/shared/src/business-rules.ts`**: đồng bộ phân kỳ thí điểm 10 *Trạm Nghe Kể* văn bản từ Phase 1B và nhân rộng + Audio ở Phase 1.5/2; đồng bộ luật Q4 `DELETE /stories/:id` & tùy chọn tự nguyện từ bỏ `ngoc_ke_pending` trong `DELETE /me` (§6.5); bổ sung hằng số chống micro-hop (`VELOCITY_ANCHOR_RESET_M = 300`, `VELOCITY_ANCHOR_WINDOW_SEC = 600`, `SPOOF_COOLDOWN_THRESHOLD = 5`, `SPOOF_COOLDOWN_HOURS = 24`), `MAP_PIN_LIMIT = 300`, `MAX_PROVINCES_24H = 3`; giai đoạn 1A.1 bổ sung `STREAK_FREEZE_*`; giai đoạn 1.5 đồng bộ đặc tả Audio Podcast.
2. **`docs/06-thiet-ke-co-so-du-lieu-va-api.md` (§4–5) & `docs/06a-schema-postgresql.sql`**: thêm Pre-filter `1030m` ở §4.1; cập nhật Migration `0003` (guard `pgvector >= 0.8.0`, 11+ chỉ mục gồm `published_at DESC` trending, `halfvec(1024)`, `user_last_checkins` 3 cột anchor/cooldown, `auth_identities.apple_refresh_token_encrypted`, `refresh_tokens.last_ip`, `account_cleanup_outbox`, `integration_tokens`, `CREATE OR REPLACE FUNCTION wallet_apply` kiểm `user_id`, `GRANT` cho `ngheke_app`); bổ sung `applied_offset_m`, `GET /places/search`, `GET /places/sitemap-slugs`, rào Q4 `DELETE /stories/:id`, `DELETE /me` đặt `analytics_events.anon_id = NULL`, và lộ trình Phase 1A.1/1B/1.5/2 (`POST /quests/streak-freeze/purchase`, `GET /stories/:id/related`, `analytics_client_event_dedup`, `provinces.boundary_geom`, `geo_cell_demand_daily`, `POST /unlocks/series`, `partner_stations`, `stories.is_sponsored`, `POST /unlocks/partner-qr`, `GET /partners/stations/:id/stats`, `story_audio_private`, `tts_jobs`, `GET /stories/:id/audio-url`, `POST /media/audio`, `/internal/tts-worker/*`, và mở rộng `royalty_accruals.source_type` thêm `'TOUR_PASS'` tại `docs/06a:L721`).
3. **`docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` (L58)**: sửa dứt điểm ghi chú sai *"công khai"* thành **Hộ chiếu Vùng Đất 34 tỉnh 100% riêng tư** (khớp `docs/04:L148`).
4. **`docs/09-phap-ly-va-tuan-thu.md` (§4.1–4.2, §4.4), `docs/09a-so-tay-tu-lam-thu-tuc-phap-ly.md` (§5 DPIA/CTIA & VSIC) & `chinh-sach-quyen-rieng-tu.md`**: (a) mô tả minh bạch cặp cột `anchor_geog`/`anchor_at` (≤10p, ghi đè đúng 1 dòng/user, xóa sau 30 ngày & xóa cứng khi `DELETE /me`) trong DPIA Cục A05; (b) liệt kê đầy đủ luồng xuyên biên giới Phase 1A (Cloudflare R2 ảnh, Sentry, Expo Push, OpenRouter ZDR, Google/Apple OAuth, **Resend**, **Zoho Mail**, và biểu mẫu bên ngoài `TD-26` nếu còn dùng sau Beta theo `docs/09a:L134`; ghi rõ **Better Stack** chỉ gọi `/health` 0-PII nên không chuyển DLCN), kèm lộ trình bổ sung R2 Audio (Phase 1.5) & PMTiles (>10k MAU); (c) cập nhật mã ngành kinh tế **VSIC 2025 theo `QĐ 36/2025/QĐ-TTg`** (thay `6312/6311` cũ), nhãn tài trợ theo **Luật Quảng cáo `75/2025/QH15`** và rào `DELETE /me` §4.4.
5. **`docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md` (`KT-03`, `KT-10`, `KT-13`, §7) & `docs/10a`**: ghi nguồn tile chốt từ `TD-04`, bổ sung `OTP_PROVIDER=esms`, đồng bộ tên biến `ZNS_*` / `ZALO_ZNS_*` & `ADMIN_SESSION_SIGNING_KEY`, bổ sung `expo-audio` + `expo-sqlite` WAL + `expo-file-system` relative path 250 MB LRU (`excludeFromBackup`) cho `KT-13`.
6. **`docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` (§2 `Q5`, §5, §9)**: bổ sung ngoại lệ `Q5` cho truyện gắn cờ `stories.is_sponsored = true` kèm nhãn *"Được tài trợ..."* (`Luật 75/2025/QH15`), đồng bộ `tier_flags` (`fallback_uncalibrated`), `shadow_projected_decision` (`04-data`), và chuỗi kiểm duyệt tuần tự Whisper STT → pipeline văn bản cho `POST /media/audio` (Author Voice Studio Phase 1.5, đồng bộ `#84/#86`).
7. **`docs/15-ke-hoach-code-chi-tiet.md` & `docs/16-ke-hoach-golive-chi-tiet.md` (§3.2–3.6)**: cập nhật `output: "standalone"`, `NODE_OPTIONS`, ghim `pgvector >= 0.8.0` trong `infra/postgres/Dockerfile`, tách 4 tệp `.env.<service>`, `sharp.cache(false)` + zero-dep SigV4 R2, `Caddyfile` (giữ `www.` redirect, `max_size 512KB` cho web, chặn public `/api/revalidate`, CSP đầy đủ cho MapLibre Admin & Sentry), `backup.sh` (`50 KB`), `rotate-backups.sh` (`TZ=Asia/Ho_Chi_Minh`), `deploy.sh` fail-closed, `postgresql.conf` (`lz4`, `jit=off`, `autovacuum`), và diễn tập sự cố kép ≤72h (`Mẫu 08 A05`).
8. **`tools/check-infra-config.mjs`, `tools/check-restricted-tables.mjs` & `tools/check-dependency-rules.mjs`**: cập nhật đồng bộ toàn bộ 4 cổng `check-infra-config.mjs` (**`L243`** `wal_compression = lz4`, **`L345`** 3 khối `request_body`, **`L371`** `backup.sh` đọc `.env.postgres`, **`L515`** `standalone` + ghim `pgvector >= 0.8.0`); thu hẹp whitelist `modules/moderation/` theo tệp trong `check-restricted-tables.mjs` và thêm `story_audio_private`, `phone_encrypted`, `phone_hash`, `compliance_*` (giữ nghiêm cấm `ops-alert.job.ts` đọc `story_locations_private`); mở rộng `check-dependency-rules.mjs` chặn tự động SDK thanh toán/quảng cáo (`react-native-purchases`, `react-native-google-mobile-ads`, ...) ở Phase 1A (`VETO-05`, đồng bộ `#93`).
9. **`CHECKLIST-TON-DONG.md`**: mở mã `TD-41..TD-48` theo dõi 15 cụm P0 & 12 cụm P1 kèm tiêu chí *"Xong khi"* kiểm chứng tự động (`AGENTS.md` #9, #12).

---

## 7. Lộ Trình Thực Thi Gia Cố & Tiêu Chí Nghiệm Thu (`Actionability`)

| Đợt | Thời gian (Khớp PMO `01-pmo`) | Các cụm việc | Tiêu chí "Xong khi" kiểm chứng được (`AGENTS.md` #9) |
| :--- | :--- | :--- | :--- |
| **Đợt 1 — P0 Backend, DB & Infra** | **W1** (song song thủ tục lập Cty) | `TECH-P0-01..09`, `TECH-P1-01..04`, `TECH-P1-08` (`QC-BASE-01`), Migration `0003` | `pnpm lint` + `pnpm check:restricted` + `pnpm check:deps` + `pnpm test` + `pnpm test:pg` (20 kết nối đồng thời gọi trực tiếp `RemoteUnlock`/`GpsUnlock`/`PhoneVerification`/`Referrals`) **100% xanh**; test cron `PurgeJob`/`OpsAlertJob`/`FallbackModerationJob`, `sharp` xoay EXIF + xóa GPS, `scan-nearby` `EXPLAIN ANALYZE` dùng `Index Scan` trên GiST, `backup.sh` chạy xanh trên DB 300 truyện, 4 tệp `.env.*` tách sạch. |
| **Đợt 2 — P0 Mobile Native & Web 512 MB** | **W2** (song song `TD-04/05/07`) | `TECH-P0-10..15` | Dev-build cài lên điện thoại thật (`TD-05`): giữ phiên qua cold-start (Keychain/Keystore), bản đồ MapLibre v11 hiện đủ **7 ảnh Hoàng Sa & Trường Sa zoom 4–16** (`TD-04`), mở khóa GPS + Quét quanh đây + OTP eSMS + đăng bài qua `POST /media/cover` xanh; load-test 50 req OG giả trả `404` với RSS container `web < 350 MB`; Admin duyệt xuyên suốt >20 phút không văng phiên và mở `/admin/queue` chỉ gọi 1 request (0 spam audit log). |
| **Đợt 3 — P1 Hiệu Năng, SEO & Hardening** | **W3–W6** (trước mở Beta) | `TECH-P1-05..07`, `TECH-P1-09..12` | Load-test 10.000 truyện trên staging ephemeral đạt `< 1,2s` bản đồ trên 4G và `< 300ms` đọc thử (PRD §5); `sitemap.ts` xuất đủ 34 tỉnh + slug truyện; 0 Soft-404 phường/xã; `Vary: Authorization` trên 5 endpoint public+auth; 0 cảnh báo `check:restricted`. |
| **Đợt 4 — Phase 1.5 Audio Podcast** | **Sau Cổng D** | `story_audio_private`, `tts_jobs`, `GET /stories/:id/audio-url`, `expo-audio`, `audio_cache` SQLite 250 MB LRU, `tts-worker` RTX 2080S | Test bảo mật: user chưa mở khóa gọi `audio-url` trả `403 STORY_LOCKED`; Presigned URL hết hạn sau 15p trả `403`; truyện bị gỡ tự xóa file `.m4a` khỏi máy khi sync `pocket/ids`; phát nền tắt màn hình mượt trên iOS/Android; 0 chạm khóa GPU khi moderation chạy. |
