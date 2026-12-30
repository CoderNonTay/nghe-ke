# BIÊN BẢN KIỂM CHỨNG & NGHIỆM THU ĐỢT 2 (WAVE 2 — THỰC THI KỸ THUẬT, TÍCH HỢP AI & 8 TẬP PILOT AUDIO)

- **Thời điểm chốt**: **2026-11-30 05:25 (+07:00)**
- **Phạm vi Đợt 2 (100% kỹ thuật thuần túy — 0 đổi luật nghiệp vụ `docs/04`, 0 chạm 7 tệp Founder, 0 giao dịch thanh toán, 0 `git push`/gộp `main`)**:
  1. **`w2-ai-mod`** — Tích hợp sản xuất Cổng Kiểm duyệt System-1 Jev (`TD-39 [x]`) + chạy `bakeoff` chính thức trên GPU.
  2. **`w2-api-hardening`** — Gia cố 8 cụm P0/P1 Backend, Security, Deadlock, Analytics, `infra/` & gói cấu hình Cloudflare local miễn phí.
  3. **`w2-web-hardening`** — Gia cố Next.js `apps/web` (`TECH-P0-14/15`, `TECH-P1-11`, `SEO Đợt A`) + kiểm thử HTTP sống 13/13 route.
  4. **`w2-ai-tts`** — Huấn luyện TTS Pha 3A (`nam_r5_radio_slow` phá mốc `< 10%` WER trên `radio5`) + dựng trọn bộ **8 tập Pilot Audio phát sóng (`24` tệp `8×3`)** từ 8 kịch bản QC.
  5. **`w2-reviewer-carbon` (`gemini-4-carbon-high`)** — Phản biện đối kháng độc lập 2 vòng (bắt & vá sạch 3 lỗi liên tầng `[PS-01..03]` + 2 mục `[NS-01..02]` + 2 gợi ý `[GY-02..03]` → **`0 Phải sửa · 0 Nên sửa — PASS`**).

---

## 1. Kết Quả Phản Biện Đối Kháng 2 Vòng (`w2-reviewer-carbon` — `gemini-4-carbon-high`)

| Mã phát hiện | Mức độ | Tóm tắt lỗi liên tầng được bắt | Kết quả kiểm chứng Vòng 2 |
| :--- | :---: | :--- | :---: |
| **`[PS-01]`** | **Phải sửa** | `tier_flags` Pha 2B Jev chưa nối xuyên suốt Worker → API (`ModerationDecisionService`, `AdminReviewService` `TD-24`) → Web (`ModerationFlagsPanel`), và `worker-internal.service.ts` rơi `mapRefresh`/`webRevalidate`. | **ĐÓNG 100%** (hợp đồng `tier_flags.calibration_flags` đồng bộ API ↔ Web + test tích hợp). |
| **`[PS-02]`** | **Phải sửa** | `PATCH /stories/:id` trên truyện `PUBLISHED` tạo `moderation_jobs` `QUEUED` bị kẹt vĩnh viễn do 4 tầng sau lọc cứng `PENDING_MODERATION`. | **ĐÓNG 100%** (đóng job cũ + mở 4 tầng đọc `pending_revision_json` + giữ sống `PUBLISHED` khi `REVISE`/`REJECT` + test trọn vòng). |
| **`[PS-03]`** | **Phải sửa** | Web Admin `/admin/queue` thiếu ô chọn `reason_code` (`P1..Q5`), gây HTTP `422` khi bấm `Trả về sửa`/`Từ chối`. | **ĐÓNG 100%** (thêm `<label>` + `<select>` 16 mã `P1..Q5`, tự gợi ý, chặn fail-closed + unit test). |
| **`[NS-01]`** | **Nên sửa** | `infra/docker-compose.production.yml:19` & `docs/16:195` dùng 1 dấu `$` trong healthcheck `CMD-SHELL`. | **ĐÓNG 100%** (`$${POSTGRES_USER:-postgres}` / `$${POSTGRES_DB:-ngheke}`). |
| **`[NS-02]`** | **Nên sửa** | `infra/cloudflare/pages-_headers:10` thiếu `'unsafe-inline'` trong `script-src` cho Next.js App Router hydration. | **ĐÓNG 100%** (`script-src 'self' 'unsafe-inline'`). |
| **`[GY-02/03]`** | **Gợi ý** | Placeholder `"ADMIN / MODERATOR"` → `"ADMIN"`, tách host động cho `intent://`, dùng `{$API_DOMAIN:api.ngheke.vn}` trong `Caddyfile`. | **ĐÓNG 100%**. |

---

## 2. Xác Minh Tự Động Toàn Repository Hậu Đợt 2

| Hạng mục kiểm tra | Kết quả thực đo | So với Baseline Đợt 1 (`492`) |
| :--- | :---: | :---: |
| **`pnpm test` song song toàn 7/7 workspace** | **`535 / 535` PASS** *(0 fail, 0 flaky, +4 skipped `pg.test` chờ `TD-07`)* | **`+43` test mới** (`shared` 122 · `db` 24 · `moderator` 127 · `web` 29 · `mobile` 123 · `api` 108 · `seed-import` 2) |
| **`pnpm lint` (`biome` + `7/7` typecheck)** | **PASS (`0` lỗi, `134` cảnh báo)** | Giảm `-9` cảnh báo dưới baseline |
| **`pnpm check:restricted`** | **PASS (`7` bảng/cột nhạy cảm, `247` tệp)** | Nâng cấp từ `2` bảng → `7` bảng/cột & bỏ whitelist rộng `modules/moderation/` |
| **`pnpm check:deps`** | **PASS (`3/3`)** | Giữ cứng 0 SDK tiền/QC Phase 1A |
| **`node tools/check-infra-config.mjs`** | **PASS (`36 / 36` ĐẠT)** | Nâng từ `34/34` → `36/36` |
| **`pnpm --filter @nghe-ke/web build`** | **PASS (`44/44` trang tĩnh, Middleware `67,9 kB`)** | Đã bật `standalone` Linux/Docker + `sitemap` ISR 1h |
| **Kiểm thử HTTP sống `next start` (`localhost:3000`)** | **`13 / 13` PASS** | `/`, `/gioi-thieu`, `/lien-he-khan`, `/xoa-tai-khoan`, `/tinh/{ha-noi,ho-chi-minh,khanh-hoa}`, `/admin/login`, `/admin/queue` (`307`), `/sitemap.xml` (41 URL), `/robots.txt`, `/opengraph-image` 404 (`7 ms`), CSRF `POST /api/admin/session` (`403`). *(Lưu ý: Chrome DevTools MCP cần Founder bấm "Allow remote debugging?" trên Chrome khi quay lại máy.)* |
| **Toàn vẹn bảo vệ & GPU** | **PASS 100%** | **7/7 tệp Founder** khớp 100% SHA-256 · `golden-v2` = **`c261b64cb665`** · `dev-set` = **`4cb8bb849112`** · `docs/04` = `0` diff · **GPU VRAM trống `6.994 MiB`** |

---

## 3. Kết Quả AI Đợt 2 Trên GPU Thực (RTX 2080 Super Max-Q 8 GB)

### 3.1. Kiểm duyệt viên (`TD-39 [x]`) — `bakeoff` chính thức trên `golden-v2` (`c261b64cb665`)
- **Cấu hình production**: `ngheke-moderator` (`qwen3.5:4b` Apache-2.0) + Pha 2B System-1 Jev (`v2_choice`, `T* = 2,134`, `τ* = 0,65595`, `M_O ≥ 0,50`, `0 GB` VRAM thêm; nối thông suốt `workers/moderator` → `apps/api` → `apps/web`).
- **Số đo chính thức (`workers/moderator/golden/RESULTS.md`)**: **JSON `100,0% (81/81)`** · **Recall P/L/S/M `100,0% (28/28)`** · **Model thuần `100,0% (21/21, lọt 0)`** · **Trùng nhãn `91,4% (74/81)`** *(+3,7% vs baseline `87,7%`, vượt mốc `90%`)* · **Borderline `75,0% (15/20, +20%)`** · **PASS REJECT/REVISE `0/24`** · **+1/24 Jev REVIEW (`pass-014`)** · **Trung vị `2,61 s`** · **Bài 800 từ `10,40 s ≤ 30 s`** · **Bài 2.500 từ `5,70 s`** → **ĐẠT 8/8 CỔNG**.

### 3.2. TTS Podcast & Radio Ma Pha 3 (`TD-40 [x]`) — Quán Quân Mới & 8 Tập Pilot Sẵn Sàng Đăng
- **Thăm dò Nữ Gold (`tranhieudao/vietnamese-tts` `CC-BY-4.0`)**: Quét đủ `2.890` mẫu (3 split) = `100%` nam (`0` mẫu nữ) → giữ phương án giọng nữ zero-shot sạch (`MIT`, `WER 19,72%`, `0` clip) tới khi tự thu âm kịch bản nữ sạch.
- **Quán quân mới Pha 3 — `E2b_r5_slow_ref000996`** (`nam_r5_radio_slow` trên 194 clip chậm vàng + `000996.wav`, **0% kéo giãn DSP**): **`radio5 WER 9,70%`** *(lần đầu `< 10%` trên `radio5`!)*, `bench10 WER 10,26%` (TB **`9,98%`**), nhịp **`154,3–156,9 wpm`**, **`art_wpm 214,3–221,3 ≤ 225`** *(đạt G3b ở 0% DSP stretch!)*, bám giọng **`0,9210`**, `RTF 0,150`.
- **8 Tập Pilot Phát Sóng (`D:\nghe-ke-ml\samples\tts\PILOT_EPISODES_READY\`)**: **`24/24` tệp `8×3`** (`01_clean_wav_48k/`, `02_mobile_m4a_64k/` tổng `4,47 MB`, `03_broadcast_ambience_48k/`) đều PASS `ffprobe` (`48 kHz`, `-16,01..-16,11 LUFS`, `≤ -1,02 dBTP`, `0` clip), đúng khung thời lượng 8/8 tập (`#01 18,34s` → `#06 Đà Lạt 3p21s` đạt **`6,37%` WER** → `#08 51,54s`), kèm `README-PLAYLIST.md` có sẵn ghi công `CC-BY-4.0` §3(a)(1).
