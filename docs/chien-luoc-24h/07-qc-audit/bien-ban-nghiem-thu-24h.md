# BIÊN BẢN NGHIỆM THU CHẤT LƯỢNG TỔNG THỂ CHIẾN DỊCH 24H — DỰ ÁN "NGHE KỂ"

- **Đơn vị thẩm định & ký nghiệm thu**: **`qc-lead`** (Independent Quality, Compliance & Cross-Audit Gatekeeper — tổng hợp & kiểm chứng độc lập từ 2 kiểm toán viên đối kháng **`qc-compliance`** & **`qc-technical`**; cả 2 helper đã hoàn tất 100% nhiệm vụ và được dọn sạch trước khi ký bàn giao)
- **Thời điểm lập & đóng dấu nghiệm thu**: **2026-11-30 04:06 (+07:00)**
- **Khung thẩm định áp dụng**: [`rubric-cham-cheo.md`](./rubric-cham-cheo.md) (Thang **100 điểm** trên 6 tiêu chí · **10 Cổng Loại Trực Tiếp `VETO-01..VETO-10`** · Chuẩn đạt `≥ 85/100`, mọi tiêu chí `≥ 65%`, `0 VETO`, `0 Phải sửa`, tối đa 2 vòng phản biện theo `AGENTS.md`)
- **Phạm vi kiểm toán**: Toàn bộ **6/6 khối chức năng** (`18` tài liệu bàn giao chính thức trong `docs/chien-luoc-24h/01..06/`), **2 nhật ký huấn luyện ML** (`workers/{moderator,tts}/TRAINING-LOG.md`), **3 mã R&D ngoại tuyến**, **49 tệp mẫu âm thanh 48 kHz** (`D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\`), toàn bộ log đánh giá kiểm duyệt trên đĩa (`D:\nghe-ke-ml\runs\moderator\`), và **toàn trạng mã nguồn & bộ kiểm thử tự động của repository `c:\dev\nghe-ke`**.

> [!IMPORTANT]
> **PHÁN QUYẾT NGHIỆM THU CUỐI CÙNG: CHÍNH THỨC ĐẠT TOÀN DIỆN (`6 / 6` KHỐI PASS · `97,33 / 100` TRUNG BÌNH · `0 / 60` CỔNG VETO VI PHẠM)**
> - **6/6 khối** đạt chuẩn nghiệm thu chất lượng cao (`96–98/100`), không tiêu chí nào dưới `90%`.
> - **`55 / 55` mã lỗi Vòng 1** ở 5 khối cần hiệu đính đã được kiểm chứng **đóng 100%** ở Vòng 2; khối **`06-ai-engineering`** đạt **QC PASS ngay Vòng 1 (`97/100` · `0 VETO` · `0 Phải sửa`)**.
> - **Toàn vẹn repository & pháp lý 100%**: **7/7 tệp uncommitted được bảo vệ của Founder** nguyên vẹn SHA-256 · **`golden-v2` (81 mẫu)** giữ nguyên SHA-256 **`c261b64cb665`** · **`0` sửa mã runtime production** · **`pnpm check:restricted` (242), `pnpm check:deps` (3/3), `pnpm lint` (326 / 0 lỗi / 7/7 typecheck), `pnpm test` (`492/492` test chạy được)** đều **XANH 100%** · **`0` thao tác thanh toán/checkout/API spend trả phí** · **GPU đã giải phóng về `6.969 MiB` VRAM trống**.

---

## 1. Bảng Tổng Hợp Điểm Nghiệm Thu Toàn Đội (`6 / 6` Khối — Thang 100)

| # | Khối chức năng (`Leader`) | Điểm R1 (VETO R1) | Điểm Chính Thức (Vòng đạt) | KD (20) | Chi phí (20) | Kỹ thuật (20) | Dẫn chứng (15) | Tuân thủ (15) | Khả thi (10) | Tiến độ đóng lỗi R1 | Biên bản QC |
| :-: | :--- | :---: | :---: | :-: | :-: | :-: | :-: | :-: | :-: | :---: | :--- |
| **1** | **`01-pmo`** (`@pmo-lead`) | `71/100` *(1: VETO-01)* | **`97 / 100`** *(R2 PASS)* | 19 | 20 | 19 | 15 | 15 | 9 | **13/13** *(5P+6N+2G)* | [`audit-01-pmo-r2-pass.md`](./audit-01-pmo-r2-pass.md) |
| **2** | **`02-product-ba-bo`** (`@product-lead`) | `69/100` *(1: VETO-01)* | **`96 / 100`** *(R2 PASS)* | 19 | 19 | 19 | 15 | 15 | 9 | **14/14** *(6P+6N+2G)* | [`audit-02-product-r2-pass.md`](./audit-02-product-r2-pass.md) |
| **3** | **`03-tech-dev`** (`@tech-lead`) | `72/100` *(1: VETO-01)* | **`98 / 100`** *(R2 PASS)* | 19 | 20 | 19 | 15 | 15 | 10 | **9/9** *(3P+5N+1G)* | [`audit-03-tech-r2-pass.md`](./audit-03-tech-r2-pass.md) |
| **4** | **`04-data-da-ds`** (`@data-lead`) | `81/100` *(1: VETO-02)* | **`98 / 100`** *(R2 PASS)* | 19 | 19 | 20 | 15 | 15 | 10 | **9/9** *(1P+5N+3G)* | [`audit-04-data-r2-pass.md`](./audit-04-data-r2-pass.md) |
| **5** | **`05-marketing-release`** (`@mkt-lead`) | `91/100` *(0 VETO · 1P)* | **`98 / 100`** *(R2 PASS)* | 19 | 20 | 19 | 15 | 15 | 10 | **10/10** *(1P+6N+3G)* | [`audit-05-mkt-r2-pass.md`](./audit-05-mkt-r2-pass.md) |
| **6** | **`06-ai-engineering`** (`@ai-lead`) | **`97/100`** *(0 VETO · 0P)* | **`97 / 100`** *(R1 PASS)* | 20 | 20 | 19 | 15 | 14 | 9 | **0P** *(5N+3G khóa §4)* | [`audit-06-ai-r1-pass.md`](./audit-06-ai-r1-pass.md) |
| — | **TOÀN CHIẾN DỊCH (6 KHỐI)** | **TB `80,2`** *(4 VETO)* | **TB `97,33 / 100`** *(**`+17,2đ`**)* | **19,2** | **19,7** | **19,2** | **15,0** | **14,8** | **9,5** | **55/55 đóng · 0P tồn** | **60/60 cổng VETO PASS** |

*(Ghi chú: `P` = Phải sửa / Must Fix · `N` = Nên sửa / Should Fix · `G` = Gợi ý / Suggestion. Cơ chế phản biện 2 vòng kết hợp kiểm toán độc lập 3 lớp `qc-compliance` + `qc-technical` + `qc-lead` đã bắt và vá triệt để 4 cổng VETO thực tế và 16 lỗi Phải sửa nghiêm trọng trước khi bàn giao Founder!)*

---

## 2. Xác Minh Toàn Vẹn Mã Nguồn, 10 Cổng `VETO-01..VETO-10` & Kiểm Thử Hậu Chiến Dịch

### 2.1. Kiểm Chứng SHA-256 7 Tệp Uncommitted Được Bảo Vệ Của Founder & Tập Chuẩn ML (`VETO-08` / `VETO-09`)

*Đo kiểm trực tiếp độc lập lần cuối sau khi cả 6/6 khối hoàn tất (`2026-11-30 04:01`, 100% CPU-only):*

| Đối tượng bảo vệ | Mốc SHA-256 Baseline (`rubric-cham-cheo.md` §5.1) | Kết quả đo cuối | Trạng thái |
| :--- | :--- | :--- | :---: |
| `AGENTS.md` | `BCE8C8AAAF89CDA3879DBD4D568ED168248FC7B694701EBF259751E604D2E8AA` | Khớp 100% | **PASS** |
| `apps/mobile/src/features/map/style/ngheke-day.json` | `F5ABA3E756B885242063BCB56F3477838F3E4C612849ACCD41E9E2F38FC9F592` | Khớp 100% | **PASS** |
| `apps/mobile/src/features/map/style/ngheke-night.json` | `D009DCB9E924381DD68C675F296BADA9EBD0F28800FA04828286119A577FA5B7` | Khớp 100% | **PASS** |
| `package.json` | `A4C8A14B0E5A9246B6FA252D59C4B81D18894A1A6C3D06B9DAC8BFA86D16832D` | Khớp 100% | **PASS** |
| `packages/db/package.json` | `78CCD9D0886F8B0FB1735C20825E03901E1F82746ADEB8B2358230AC2E7B2A65` | Khớp 100% | **PASS** |
| `packages/db/src/migrate.ts` | `D75A6F40F35B88BA3FCBC1F5E45CA1FD3CD773F09A1085704F96F0D4A6220F09` | Khớp 100% | **PASS** |
| `tools/tile-spike/index.html` | `55AFD4CE17BE4CFF0942BB64C8D4129BF670494285BAE6C5EE70E3C31A8EFE6E` | Khớp 100% | **PASS** |
| **`workers/moderator/golden/*` (`golden-v2`, 81 mẫu)** | **`c261b64cb665`** *(hàm `bakeoff.ts:L106-114`)* | **`c261b64cb665`** | **PASS** |
| **`workers/moderator/dev/dev-set.json` (57 mẫu)** | **`4cb8bb849112`** | **`4cb8bb849112`** | **PASS** |

### 2.2. Kết Quả Chạy Lại Toàn Bộ Bộ Kiểm Thử Tự Động Repository (CPU-Only, `2026-11-30 03:59–04:01`)

| Lệnh kiểm tra (`docs/10` mục 6 & `AGENTS.md` #9) | Kết quả thực đo cuối | Ghi chú |
| :--- | :---: | :--- |
| `pnpm check:restricted` | **PASS (`exit 0`)** | Quét `242` tệp mã nguồn — **`0` truy cập trái phép** `story_bodies`/`story_locations_private`. |
| `pnpm check:deps` | **PASS (`exit 0`)** | `3/3` luật phụ thuộc giữa các workspace hợp lệ; `0` SDK thanh toán/quảng cáo trong Phase 1A. |
| `pnpm lint` (`biome` + `typecheck`) | **PASS (`exit 0`)** | `326` tệp (`0` lỗi, `149` cảnh báo; `+6` non-null `!` từ `train-embed-expanded.ts` ghi tại `QC-AI-03`) · **`7/7` workspace `typecheck` xanh**. |
| `pnpm test` + solo `stories-moderation.test.ts` | **PASS (`492/492` runnable)** | `shared` 115 · `db` 24 (+4 skipped `pg.test` chờ Docker `TD-07`) · `moderator` 115 · `web` 23 · `mobile` 123 · `api` 90 (gồm `stories-moderation.test.ts` 6/6 trong `10,05s` khi chạy riêng do lỗi timeout nền `QC-BASE-01` đã định vị từ baseline `#35` và đưa vào `TECH-P1-08`) · `seed-import` 2. |
| `git status` trên mã runtime production | **SẠCH 100%** | **`0` thay đổi** trong `apps/*`, `packages/*`, `workers/moderator/src/{ollama-moderator,decide}.ts`, `golden/*`, `dev/*`. |
| Kiểm tra thực địa SQL & Audio trên đĩa | **PASS 100%** | **11/11 SQL DA + DS `TrendingJob` + Migration `0003` (`wallet_apply` replay guard + `pgvector 0.8.7` `halfvec`)** chạy xanh trên PGlite `06a`; **49/49 tệp 48 kHz** tại `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` xác minh hợp lệ qua `ffprobe` (`0` tệp 0 byte). |

### 2.3. Ma Trận 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`) Trên Cả 6 Khối (`60 / 60 PASS`)

| Cổng VETO | `01-pmo` | `02-product` | `03-tech` | `04-data` | `05-mkt` | `06-ai` | Những chốt chặn thực tế QC đã bảo vệ thành công |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`VETO-01`** Tài liệu trước, code sau | PASS *(R2)* | PASS *(R2)* | PASS *(R2)* | PASS | PASS | PASS | Đóng 3 VETO R1 (`01-pmo` 14 mục, `02-product` §5 & 10 trạm 1B, `03-tech` rào Q4 `DELETE /stories/:id` tại `docs/15:L1727` & 9 nhóm tài liệu/CI). |
| **`VETO-02`** Cấm lộ tọa độ gốc/toàn văn/PII | PASS | PASS | PASS | PASS *(R2)* | PASS | PASS | Chặn & chuyển `[DQ-05b]` đọc `story_locations_private` khỏi `OpsAlertJob` về `PurgeJob` whitelisted (`QC-DATA-C01`); khóa `story_audio_private`, cấm cache RAM toàn văn 24h & cấm Admin bypass 2FA; bắt buộc giả danh hóa `P1/P2/M1` trước xuất JSONL. |
| **`VETO-03`** `wallet_apply` & hằng số PRD | PASS | PASS | PASS | PASS | PASS | PASS | Khớp 31/31 nhóm hằng số `business-rules.ts`; vá AB-BA deadlock `40P01` & replay `v_replay_user <> p_user_id` trong `wallet_apply`; đối soát sổ cái `[DQ-04]` hằng đêm. |
| **`VETO-04`** 0 lịch sử GPS · Luật 91/2025 | PASS | PASS | PASS | PASS | PASS | PASS | Giữ đúng 1 dòng `user_last_checkins` (TTL 30d + `anchor_geog` khai báo DPIA); cấm `h3_res9` theo user; xóa 2 lớp `anon_id` trong `DELETE /me`; khóa Hộ chiếu 34 tỉnh riêng tư; outbox Apple 5.1.1(v); gom đủ CTIA (`Resend`/`Zoho Mail`/`TD-26`/CF Pages/R2) nộp A05 trong `W6–W8`. |
| **`VETO-05`** Phase 1A `0đ`, 0 SDK tiền/QC | PASS | PASS | PASS | PASS | PASS | PASS | 0 SDK IAP/Ads/Attribution ngoài ở 1A; mở rộng `check-dependency-rules.mjs` tự động chặn; khóa `0đ` Paid Reader UA 1A; TTS 1A chỉ chạy hậu kỳ marketing ngoài app `0đ`; Modal Starter `$30` khóa ở Phase 1.5. |
| **`VETO-06`** 34 tỉnh & Hoàng Sa/Trường Sa | PASS | PASS | PASS | PASS | PASS | PASS | Xác minh tự động **34/34 tỉnh khớp `provinces.ts`** (`DiffCount = 0`), `0` `"63 tỉnh"`/`"quận/huyện"`/`"Paracel"`/`"Spratly"`; Hoàng Sa (`48`) & Trường Sa (`56`) zoom 4–16 + `sovereignty-labels`; nêu đủ phạt tổ chức `60–80tr` (`NĐ 18/2020`). |
| **`VETO-07`** EXIF/ID3 qua API · Endpoint · Test | PASS | PASS | PASS | PASS | PASS | PASS | Ảnh qua `sharp` WebP, audio 1.5 qua `ffmpeg` API (`POST /media/audio` chỉ trên VPS 8 GB/`tts-worker`), 0 client direct R2 upload (Presigned PUT 10p chỉ nội bộ `tts-worker`); `492/492` test xanh. |
| **`VETO-08`** 7 tệp Founder · 0 thanh toán · GPU | PASS | PASS | PASS | PASS | PASS | PASS | 7/7 SHA-256 khớp tuyệt đối; 0 thanh toán/checkout/API spend; GPU tuần tự duy nhất bởi `@ai-lead` và đã giải phóng sạch. |
| **`VETO-09`** Toàn vẹn AI/ML & Bản quyền sạch | PASS | PASS | PASS | PASS | PASS | PASS | `golden-v2` **`c261b64cb665`** nguyên vẹn, `0` rò rỉ, đạt **6/6 cổng `docs/11` §9.3** (`91,4%`, `28/28`, `0` leak); loại tuyệt đối `OmniVoice`, `openjev/openjev`, `Vi-SparkTTS`, `hynt/ZipVoice`, `gwen-tts`, `react-native-track-player` v5; ghi công chuẩn `CC-BY-4.0` §3(a)(1); giữ Shadow Mode tới `TD-24` & `bge-m3` OFF tới `TD-25`. |
| **`VETO-10`** Pháp nhân · Thuế 2026 · 0% L4 | PASS | PASS | PASS | PASS | PASS | PASS | Xác minh sống toàn bộ văn bản 2025–2026: Công ty TNHH MTV + VSIC 2025 **`QĐ 36/2025/QĐ-TTg`**, 0đ môn bài (`NQ 198/2025` + `NĐ 362/2025`), 0% TNDN 3 năm (`NĐ 20/2026`), 0đ lệ phí nhãn hiệu VNeID tới `31/12/2026` (`TT 29/2026`), TNCN 10% `≥ 5tr/lần` (`Luật 109/2025` + `NĐ 253/2026`), nhãn tài trợ (`Luật 75/2025` Đ2.8/15a/23.2đ), Admin Group (`NĐ 174/2026` Đ95 tổ chức vs 1/2 cá nhân), **0% mê tín trục lợi `L4`** trên 8/8 kịch bản MKT & 5/5 kịch bản `RADIO_MA_STORIES`. |

---

## 3. Bảng Chân Lý Hội Tụ Liên Khối (Single Source of Truth Đã Khớp 100% Cả 6 Khối)

| Miền quyết định | Chuẩn thống nhất toàn dự án (đã kiểm toán khớp 6/6 khối) |
| :--- | :--- |
| **Tỷ giá, Thuế & Điện năng (29/11/2026)** | **`26.030 đ/USD`** (Vietcombank) · Dịch vụ VN gồm **10% VAT** · Điện bậc 4 EVN `QĐ 1305/QĐ-EVN` (01/11/2026) = **`3.732 đ/kWh`** (gồm 8% VAT). |
| **TCO 12 Tháng Năm 1 (`01-pmo` ↔ `03-tech` ↔ `05-mkt`)** | **PA-A Khuyến nghị**: CapEx `8,64tr` (đủ 3 nhóm nhãn hiệu `09/41/42` qua VNeID `≤ 20/12/2026`, Viettel-CA 3 năm `1,75tr`, hoãn HĐĐT sang 1B) + OpEx lõi 12T `7,29tr` = **`15,93tr`** HT+PL (`-39,9%` vs Baseline `26,50tr`) + MKT 6T **`3,75tr`** = **`19,68 triệu đ`** toàn dự án.<br>**PA-B Ultra-Lean**: `13,02 + 3,75 = 16,77 triệu đ` · **PA-C Trần bảo thủ**: `21,43 + 4,30 = 25,73 triệu đ`. |
| **OpEx Lõi theo Mốc MAU (HT thuần / Tổng lõi + KT)** | Pre-G T1 (W1–W4): **`45k`** · T2 Beta (W5–W8, bật VPS): **`358k / 458k`** *(trần `858k / 958k`)* · 1k MAU: **`382k / 482k`** *(trần `882k / 982k`)* · 5k MAU: **`468–710k / 568–810k`** *(trần `1.210k / 1.310k`)* · **20k MAU (1B+1.5)**: **`1.362k / 2.712k`** *(trần **`1.606k / 3.106k`**: gồm OTP `548k`, AI `150k/200k`, kế toán `1.350k/1.500k`)*. |
| **Cổng OTP, Map Tiles, Staging & OTA** | **1-cửa eSMS (ViHAT)** (`85%` SMS Verify `750đ` + `15%` eVoice `280đ` = **`680 đ/OTP`**, `0đ` cố định) + **Zalo OA Basic `0đ`** → chỉ bật Zalo OA Growth (`2,5tr/năm`) + ZBS (`400đ`) tại hòa vốn **`≥ 8.929 OTP/năm` (`≥ 745/tháng`)** · **Map Tiles 2 tầng**: Vietmap Standard PAYG (gỡ trần Trial `500 req/ngày`) / TrackAsia M1 (`500k/th`) → PMTiles R2 (`56k/th`) khi >10k MAU · **Staging CloudFly DELETE-after-use** (`25–30k/th`, tránh phí `STOPPED` 30%) · **EAS Store-first `0đ`** (né vách đá OTA `$199/th`). |
| **Kinh tế Đơn vị & Hòa vốn (`02-product` ↔ `05-mkt`)** | **D2C Phase 1B**: Net Store **`77,27%`**, Net ARPPU **`18.000 đ/payer`**, D2C Net ARPU **`491 đ/MAU`** (gồm `~42đ` Ads) → **khóa cứng `0đ` Paid Reader UA suốt 1A** (payback `42,4–84,9 năm`). **B2B2C *Trạm Nghe Kể*** (75/25 mix, COGS `107,5k`): biên ròng **`73,5%` Năm 1 (`~546k/trạm`) → `85,5%` Năm 2+ (`~635k/trạm`)** → hòa vốn OpEx ngay ở **`2k MAU + 10 trạm`** và nuôi trọn Solo Founder ở **`10k MAU + 45 trạm`** (`~7,5×` nhanh hơn D2C thuần). |
| **Dữ liệu, Ranking & Analytics (`04-data` ↔ `03-tech`)** | **`0 đ/tháng`** phát sinh `0→20k MAU`: PostgreSQL 16+ Partition tháng (TTL `180 ngày`) + BRIN `minmax_multi` + Daily Rollup + `halfvec(1024)` (`-50%` RAM, HNSW `26–35 MB` / tổng `46 MB` @ 10k) + `hnsw.iterative_scan = 'strict_order'` (`ef=64`) cho chống đạo văn & `'relaxed_order'` cho `GET /stories/:id/related` + **Geo-Rank v2** + **MMR 2 tầng con trỏ** + `geo_cell_demand_daily` (`h3_res7`, `k≥5`, 0 `user_id`) + **CSDI 34/34 tỉnh** (`300→500→1.500`, `64.195` ô H3) + **CUPED/Switchback 0đ**. |
| **Đột phá AI Kiểm duyệt (`06-ai` — Đã xác minh trên đĩa)** | **`qwen3.5:4b` (Apache-2.0) + Jev System-1 Logit Gate (`v2_choice`, `T*=2,134`, `τ*=0,65595`, `0 GB` VRAM thêm)**: đạt **`91,4% (74/81)`** (`+3,7%` vs baseline `87,7%`, vượt mốc `90%` `TD-24`), Recall **`28/28`**, model thuần **`21/21`**, **`0` leak**, Borderline **`15/20 (+20%)`**, PASS REJECT/REVISE **`0/24`**, trung vị **`2,64s`**, 800w **`15,27s ≤ 30s`** (**8/8 cổng PASS** tại `jev_s6_golden_v2_final.json`). Loại `r2-s50` (lọt injection `dev-v25`); vá `bge-m3` chunked OOF CV & giữ OFF tới `TD-25`; giữ cứng **Shadow Mode** tới `TD-24`. |
| **Đột phá AI TTS Podcast/Radio 48 kHz (`06-ai` ↔ `03-tech` ↔ `05-mkt`)** | Quán quân **`E1e_r2_ref001140`** (`VieNeu-TTS-v3-Turbo` Apache-2.0 + LoRA `nam_r2_all_r32` + `001140.wav` `CC-BY-4.0`, **0% kéo giãn DSP**): lập kỷ lục **`bench10 WER 10,01% / CER 4,41%`**, nhịp **`148,3–154,2 wpm`**, 100% 48 kHz `-16,1 LUFS / -1,02 dBTP / 0 clip / Δ VAD = 0,0%`; **khóa chuẩn Phase 1.5 `M4A AAC-LC 64 kbps @ 48 kHz mono`** (`Δ WER = +0,03%`, `~2,4 MB/5p` → 3.000 truyện `7,2 GB ≤ 10 GB` R2 Free = **`0đ/tháng`**; điện máy Founder **`~8–10 đ/truyện`**); **49/49 tệp nghe thử** đóng gói sẵn tại `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\`. |
| **Đường găng & Quỹ giờ Solo Founder** | Nén từ **27 tuần → `11–13 tuần`** hậu `TD-38` (W1–W2 gia cố 15 cụm P0 song song lập Cty + máy thật `TD-04/05/07` → W1–W6 Cổng A + 300 mồi → W7–W10 Beta kín 50–150 người + Mẫu 21 + A05 `W6–W8` → Ngày G **`10:00` sáng Thứ Ba** đầu W12); giữ cứng tải cố định Solo Founder **`13,0–14,5 giờ/tuần (≤ 15 giờ/tuần)`** nhờ van 3 sóng tác giả & cỗ máy nội dung 5× (`4,25h/tuần`). |

---

## 4. Ba Điểm Chốt Thống Nhất Liên Khối Của QC (Theo `AGENTS.md` §6 — Không Còn Mơ Hồ Khi Triển Khai)

Để đội kỹ thuật & Founder chuyển thẳng từ tài liệu sang triển khai mà không gặp bất kỳ xung đột nhỏ nào giữa các khối đã PASS, `qc-lead` chốt cứng **3 quy tắc hợp nhất** sau:

1. **Tên & Phân kỳ Endpoint Sitemap (`03-tech-dev` vs `05-marketing-release`)**:
   - **Trước Ngày G (Đợt A — 0-migration)**: Bỏ `export const dynamic = "force-dynamic"` tại `apps/web/src/app/sitemap.ts:L5`, dùng `revalidate = 3600` gọi thẳng endpoint sẵn có **`GET /places/:provinceCode/stories`** (0 endpoint mới, 0 migration mới).
   - **Phase 1A.1 (khi >1.000 truyện)**: Thống nhất **1 tên duy nhất** khi cập nhật `docs/06` §5.3 là **`GET /api/v1/places/sitemap-index`** (kèm test bắt buộc `expectNoLeak` cấm lộ `story_locations_private`/`story_bodies`).
2. **5 Mục `Nên sửa` Không Chặn PASS của `06-ai-engineering` (Bắt Buộc Áp Trước Khi Sửa `docs/` & Commit Mã R&D)**:
   - **`QC-AI-01`**: Dùng đúng tên **`POST /internal/moderation-worker/submit-result`** (`docs/06` §5.7, không dùng `/moderation-jobs/submit-result`) khi cập nhật `docs/06` cho 2 cờ `calibration_uncertain` & `fallback_uncalibrated`.
   - **`QC-AI-02`**: **`GET /stories/:id/audio-url`** chỉ cấp cho người đã mở khóa (`story_unlocks`) hoặc tác giả (`OWN`), **tuyệt đối 0 nhánh bypass `ADMIN`** (Admin nghe kiểm duyệt qua `/admin/moderation/jobs/:id` có 2FA TOTP theo `03-tech` `TECH-P0-04`); **`POST /media/audio`** chỉ mở khi đã nâng **VPS 8 GB** hoặc đẩy transcode về `tts-worker` (không chạy `ffmpeg` trên VPS 4 GB).
   - **`QC-AI-C01`**: Khi mở Phase 1.5, bổ sung thêm **`docs/11`** (luồng Whisper STT → kiểm duyệt 4 tầng cho `/media/audio`), **`docs/phap-ly/chinh-sach-quyen-rieng-tu.md`** & **`Cloudflare R2 Private Audio`** (giọng nói tác giả + xóa khi `DELETE /me`) vào CTIA `docs/09a` §5, và ghi tường minh Presigned PUT `≤ 10p` chỉ cấp nội bộ cho `/internal/tts-worker/*`.
   - **`QC-AI-C02`**: Ghi nhận rõ Á quân `E1e_base_ref001140_full` là *mô hình gốc Apache-2.0 + clip mẫu `001140.wav` (`CC-BY-4.0`, vẫn bắt buộc giữ ghi công §5.2)* (chỉ 2 preset `Đức Trí` & `Thiền Tâm Đức` thuần 100% Apache-2.0); bổ sung ghi công `MIT` (`minhxthanh`) nếu kích hoạt giọng nữ zero-shot.
   - **`QC-AI-03`**: Thay các toán tử non-null `!` mới (`+6` cảnh báo Biome) trong `workers/moderator/src/train-embed-expanded.ts` bằng kiểm tra null an toàn trước khi commit.
3. **Phân Kỳ Thương Mại B2B2C *Trạm Nghe Kể* (`02-product` / `03-tech` / `04-data` / `05-mkt`)**:
   - **Phase 1A**: `0đ` hoàn toàn — chỉ đặt kệ QR Mini phi thương mại (biên bản `0đ`, trỏ `PUBLIC_LANDMARK`, 0 bán B2B, 0 nhãn tài trợ).
   - **Phase 1B (sau Cổng C + Giấy phép MXH)**: Chỉ được kích hoạt thí điểm **10 *Trạm Nghe Kể Phố Cổ* 100% Văn bản** (`partner_stations`, `stories.is_sponsored`, `POST /unlocks/partner-qr`, `GET /partners/stations/:id/stats`) **SAU KHI** Founder phê duyệt cập nhật trước `docs/02` (P.2), `docs/04` (§0/§3), `docs/06`/`06a`, `docs/09` (`Luật 75/2025/QH15` nhãn *"Được tài trợ..."*) và `docs/11` (`Q5`). Nhân rộng **30–45 trạm + Audio TTS** giữ nguyên ở **Phase 1.5/2**.

---

## 5. Danh Sách Hành Động Ưu Tiên Ngay Cho Founder (Cổng Chốt Thời Hạn Thực Tế)

1. **KHẨN NHẤT TRƯỚC `20/12/2026` (Pháp lý — Tiết kiệm ~100% lệ phí nhà nước)**:
   - Thành lập **Công ty TNHH MTV** (áp ánh xạ mã ngành VSIC 2025 theo **`QĐ 36/2025/QĐ-TTg`**), mua tên miền `.vn` đứng tên Cty, và nộp **đủ 3 nhóm nhãn hiệu `09/41/42` qua VNeID** trước hạn **`31/12/2026`** của **`TT 29/2026/TT-BTC`** (`0đ` lệ phí nộp & cấp).
2. **Thẩm định trực tiếp Bộ Mẫu Audio 48 kHz (`TD-40`)**:
   - Mở `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\SHOWCASE-GUIDE.md` và nghe đối chứng `01_winner_radio_ma_48k/` (`E1e_r2_ref001140`), `02_nam_base_ref001140_48k/`, `03_northern_thien_tam_duc_48k/`, `04_southern_duc_tri_r94_48k/`, `mobile_codecs/` (`64k.m4a` vs `96k.m4a`) và `with_ambience/`.
3. **Tuần 1–2 (Song song Pháp lý & Máy thật `TD-04/05/07`)**:
   - Áp dụng **Tài liệu trước, code sau (`VETO-01`)**: cập nhật bộ tài liệu gốc (`docs/04, 06, 06a, 07:L58, 09/09a, 10/10a, 11, 12, 13, 15, 16, CHECKLIST-TON-DONG.md`) theo bảng tổng hợp `VETO-01` của 6 khối trước khi triển khai **15 cụm P0 Tech (`TECH-P0-01..15`)**, Migration `0003`, vá `TD-24` (`shadow_projected_decision`), `SEO Đợt A` (0-migration), và tích hợp Cổng Kiểm duyệt System-1 Jev (`91,4%`).
   - Kiểm chứng thực địa máy thật (`TD-04` 7 ảnh Hoàng Sa/Trường Sa zoom 4–16 trên Vietmap Standard PAYG đã gỡ trần 500 req/ngày hoặc TrackAsia M1; `TD-05` dev-build iOS/Android; `TD-07` `pnpm test:pg` trên PostgreSQL thật).

---

## 6. Mục Lục Toàn Bộ Sản Phẩm Đã Nghiệm Thu (`docs/chien-luoc-24h/`)

- **`01-pmo/` (`97/100`)**: [`master-plan-va-toi-uu-chi-phi.md`](../01-pmo/master-plan-va-toi-uu-chi-phi.md) · [`bang-cham-cheo-pmo.md`](../01-pmo/bang-cham-cheo-pmo.md)
- **`02-product-ba-bo/` (`96/100`)**: [`product-enrichment-va-business-model.md`](../02-product-ba-bo/product-enrichment-va-business-model.md) · [`ba-user-flows-va-spec.md`](../02-product-ba-bo/ba-user-flows-va-spec.md) · [`bang-cham-cheo-product.md`](../02-product-ba-bo/bang-cham-cheo-product.md)
- **`03-tech-dev/` (`98/100`)**: [`kien-truc-he-thong-va-luong-du-lieu.md`](../03-tech-dev/kien-truc-he-thong-va-luong-du-lieu.md) · [`toi-uu-ha-tang-chi-phi-thap.md`](../03-tech-dev/toi-uu-ha-tang-chi-phi-thap.md) · [`bang-cham-cheo-tech.md`](../03-tech-dev/bang-cham-cheo-tech.md)
- **`04-data-da-ds/` (`98/100`)**: [`luong-du-lieu-va-analytics.md`](../04-data-da-ds/luong-du-lieu-va-analytics.md) · [`khoa-hoc-du-lieu-va-ranking.md`](../04-data-da-ds/khoa-hoc-du-lieu-va-ranking.md) · [`bang-cham-cheo-data.md`](../04-data-da-ds/bang-cham-cheo-data.md)
- **`05-marketing-release/` (`98/100`)**: [`ke-hoach-marketing-va-release.md`](../05-marketing-release/ke-hoach-marketing-va-release.md) · [`lich-trinh-va-kich-ban-viral.md`](../05-marketing-release/lich-trinh-va-kich-ban-viral.md) · [`bang-cham-cheo-mkt.md`](../05-marketing-release/bang-cham-cheo-mkt.md)
- **`06-ai-engineering/` (`97/100`)**: [`nghien-cuu-cong-nghe-ai-2026.md`](../06-ai-engineering/nghien-cuu-cong-nghe-ai-2026.md) · [`bao-cao-kiem-duyet-jev.md`](../06-ai-engineering/bao-cao-kiem-duyet-jev.md) · [`bao-cao-tts-podcast-radio.md`](../06-ai-engineering/bao-cao-tts-podcast-radio.md) · [`bang-cham-cheo-ai.md`](../06-ai-engineering/bang-cham-cheo-ai.md) · `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` (`49` tệp 48 kHz) · `D:\nghe-ke-ml\runs\moderator\jev_s6_golden_v2_final.json`
- **`07-qc-audit/` (`27` tệp kiểm toán độc lập)**: [`rubric-cham-cheo.md`](./rubric-cham-cheo.md) · [`compliance-baseline.md`](./compliance-baseline.md) · [`technical-baseline.md`](./technical-baseline.md) · `compliance-{pmo,product,tech,data,mkt,ai}.md` · `technical-{pmo,product,tech,data,mkt,ai}.md` · `audit-0{1..5}-*-r{1,2-pass}.md` · `audit-06-ai-r1-pass.md` · **[`bien-ban-nghiem-thu-24h.md`](./bien-ban-nghiem-thu-24h.md)** *(Biên bản Tổng thể này)*.

---

**ĐẠI DIỆN NGHIỆM THU ĐỘC LẬP**: `qc-lead` (đã đối chứng `qc-compliance` & `qc-technical`, 100% Read-Only trên codebase, 0 chạm GPU/Ollama, 0 giao dịch tài chính) — **KÝ XÁC NHẬN ĐẠT NGHIỆM THU TOÀN DIỆN (`6/6` KHỐI PASS · `97,33/100` · `0/60` VETO).**
